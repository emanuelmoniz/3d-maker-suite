import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UPLOADED_IMAGE, uploadedImagesIn } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";

/**
 * Images uploaded for document and email templates (6.5.0 Step 10, ADR-0026): PNG, JPEG or SVG,
 * each a file `template-<32 hex>.<ext>` in `<dataDir>/photos`, so backups carry them. A template
 * names one as `image:<32 hex>.<ext>`; the name is the file's, so nothing else is stored.
 */

const PREFIX = "template-";
const FILE = /^template-[a-f0-9]{32}\.(png|jpg|svg)$/;
/** An upload no template names is kept this long: the editor that uploaded it may not be saved yet. */
const KEEP_UNUSED_MS = 24 * 60 * 60 * 1000;

const dirOf = (dataDir: string) => join(dataDir, "photos");

/** The file of an uploaded image (`image:<name>`), or null when the source isn't one or it's gone. */
export function templateImageFile(dataDir: string, source: string): string | null {
  if (!dataDir || !UPLOADED_IMAGE.test(source)) return null;
  const file = join(dirOf(dataDir), PREFIX + source.slice("image:".length));
  try {
    return statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

/** Stores an uploaded image under a new name; returns the source a template names it by. */
export function saveTemplateImage(dataDir: string, ext: "png" | "jpg" | "svg", data: Buffer) {
  const name = `${randomBytes(16).toString("hex")}.${ext}`;
  mkdirSync(dirOf(dataDir), { recursive: true });
  writeFileSync(join(dirOf(dataDir), PREFIX + name), data);
  return `image:${name}`;
}

/**
 * At start: removes the uploads no document or email template names, once they are a day old.
 * Returns how many went.
 */
export function pruneTemplateImages(db: Db, dataDir: string, now = Date.now()) {
  if (!dataDir) return 0;
  let files: string[];
  try {
    files = readdirSync(dirOf(dataDir)).filter((f) => FILE.test(f));
  } catch {
    return 0;
  }
  if (!files.length) return 0;
  const named = new Set(
    uploadedImagesIn(
      JSON.stringify([
        db.select({ c: schema.documentTemplates.content }).from(schema.documentTemplates).all(),
        db.select({ c: schema.emailTemplates.content }).from(schema.emailTemplates).all(),
      ]),
    ).map((s) => PREFIX + s.slice("image:".length)),
  );
  let n = 0;
  for (const f of files) {
    if (named.has(f)) continue;
    const file = join(dirOf(dataDir), f);
    try {
      if (now - statSync(file).mtimeMs < KEEP_UNUSED_MS) continue;
      rmSync(file, { force: true });
      n++;
    } catch {
      // Gone already, or locked: the next start tries again.
    }
  }
  return n;
}
