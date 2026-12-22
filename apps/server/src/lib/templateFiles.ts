import { readFileSync } from "node:fs";
import {
  type DocumentTemplateRow,
  type DocumentTemplatesFile,
  type DocumentTemplatesImport,
  type EmailTemplateRow,
  type EmailTemplatesFile,
  type EmailTemplatesImport,
  type TemplatesImportResult,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { HttpError } from "../errors.ts";
import { IMAGE_MAX_BYTES } from "./images.ts";
import { saveTemplateImage, templateImageFile } from "./templateImages.ts";

/**
 * The email or document templates as one file (6.7.0 Step 4): every template, the built-ins
 * included, without `builtIn` and the dates, and each uploaded picture they name as base64 by its
 * name without `image:`. A picture whose file is gone is left out. The company logo isn't in the
 * file: it belongs to the company, not the template.
 */
export function templatesFile(
  kind: "email-templates" | "document-templates",
  rows: readonly (EmailTemplateRow | DocumentTemplateRow)[],
  dataDir: string,
): EmailTemplatesFile | DocumentTemplatesFile {
  const templates = rows.map(({ builtIn: _, createdAt: __, updatedAt: ___, ...rest }) => rest);
  const images: Record<string, string> = {};
  for (const source of uploadedImagesIn(JSON.stringify(rows))) {
    const file = templateImageFile(dataDir, source);
    if (!file) continue; // Gone: the template names it, its file isn't there.
    images[source.slice("image:".length)] = readFileSync(file).toString("base64");
  }
  return {
    app: "3d-maker-suite",
    kind,
    version: 1,
    exportedAt: new Date().toISOString(),
    templates,
    images,
  } as EmailTemplatesFile | DocumentTemplatesFile;
}

/**
 * Imports the templates of a file (6.7.0 Step 4b): each choice picks one template of the file, to
 * create a new one or to update the one with its id here. The default never moves: a new template
 * isn't the default, an updated one stays what it was.
 *
 * The pictures come first, outside the transaction: a source a template names whose file is here
 * keeps its name; one only the file has is saved under a new name and written into the content;
 * one neither has stays (the template shows no picture there, as today). A picture over
 * `IMAGE_MAX_BYTES` is refused. The writes are one transaction (`store.importAll`): any error
 * changes nothing, and a picture saved for an import that then fails goes with
 * `pruneTemplateImages` a day later.
 */
/** The store's `importAll`, typed for the file's loose inputs; either kind's store fits. */
type ImportStore = {
  importAll(
    items: { action: "create" | "update"; id: string; input: Record<string, unknown> }[],
  ): TemplatesImportResult;
};

export function importTemplates(
  store: ImportStore,
  dataDir: string,
  body: EmailTemplatesImport | DocumentTemplatesImport,
) {
  const { file, choices } = body;
  /** Source a template names (`image:<name>`) to the new source it was saved under. */
  const renames = new Map<string, string>();
  const items: { action: "create" | "update"; id: string; input: Record<string, unknown> }[] = [];
  for (const choice of choices) {
    const template = file.templates[choice.index];
    if (!template) throw new HttpError(400, "invalid_row", `No template at index ${choice.index}`);
    const { id, isDefault: _, ...fields } = template;
    const input: Record<string, unknown> = { ...fields, name: choice.name ?? fields.name };
    for (const source of uploadedImagesIn(JSON.stringify(input.content))) {
      if (templateImageFile(dataDir, source) || !dataDir) continue; // Here already, or nowhere to save.
      if (renames.has(source)) continue; // Saved already for another template of this import.
      const b64 = file.images[source.slice("image:".length)];
      if (!b64) continue; // Not in the file either: the template shows no picture there.
      const data = Buffer.from(b64, "base64");
      if (data.length > IMAGE_MAX_BYTES)
        throw new HttpError(400, "file_too_large", `A picture is over ${IMAGE_MAX_BYTES} bytes`);
      const name = source.slice("image:".length);
      renames.set(source, saveTemplateImage(dataDir, name.split(".").pop() as "png", data));
    }
    if (renames.size) {
      let json = JSON.stringify(input.content);
      for (const [old, next] of renames) json = json.replaceAll(old, next);
      input.content = JSON.parse(json);
    }
    items.push({ action: choice.action, id, input });
  }
  return store.importAll(items);
}
