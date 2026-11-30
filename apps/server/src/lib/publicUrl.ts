import { type Db, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { parsePublicUrl, readSavedConfig, writeSavedConfig } from "../config.ts";

const KEY = "publicUrl";
const { settings } = schema;

/**
 * The Public address saved in Settings, kept in the database since 6.3.0 Step 8b so a backup, restore
 * and move carry it. `APP_PUBLIC_URL` still wins (`publicUrlOf`).
 */
export const savedPublicUrl = (db: Db) =>
  parsePublicUrl(db.select().from(settings).where(eq(settings.key, KEY)).get()?.value);

function writeRow(db: Db, url: string | undefined) {
  if (url === undefined) db.delete(settings).where(eq(settings.key, KEY)).run();
  else
    db.insert(settings)
      .values({ key: KEY, value: url })
      .onConflictDoUpdate({ target: settings.key, set: { value: url } })
      .run();
}

function writeFileCopy(dataDir: string, url: string | undefined) {
  const { publicUrl, ...rest } = readSavedConfig(dataDir);
  if (publicUrl !== url) writeSavedConfig(dataDir, url ? { ...rest, publicUrl: url } : rest);
}

/** The row, and a copy in `config.json` for a rollback to a version before 6.3.0 (Step 8j). */
export function savePublicUrl(db: Db, dataDir: string, url: string | null) {
  writeRow(db, url ?? undefined);
  writeFileCopy(dataDir, url ?? undefined);
}

/**
 * At start, after the migrations: a missing row takes the file's copy (a backup from before 6.3.0, or
 * the first start after an update); a row wins over the file, which then follows it (Step 8j).
 */
export function syncPublicUrl(db: Db, dataDir: string) {
  const row = savedPublicUrl(db);
  if (row) writeFileCopy(dataDir, row);
  else {
    const file = readSavedConfig(dataDir).publicUrl;
    if (file) writeRow(db, file);
  }
}
