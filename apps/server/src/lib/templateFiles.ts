import { readFileSync } from "node:fs";
import {
  type DocumentTemplateRow,
  type DocumentTemplatesFile,
  type EmailTemplateRow,
  type EmailTemplatesFile,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { templateImageFile } from "./templateImages.ts";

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
