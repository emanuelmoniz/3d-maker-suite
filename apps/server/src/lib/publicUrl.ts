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

export function savePublicUrl(db: Db, url: string | null) {
  if (url === null) db.delete(settings).where(eq(settings.key, KEY)).run();
  else
    db.insert(settings)
      .values({ key: KEY, value: url })
      .onConflictDoUpdate({ target: settings.key, set: { value: url } })
      .run();
}

/** Once, after the migrations: the address saved in `config.json` before Step 8b moves in. */
export function movePublicUrl(db: Db, dataDir: string) {
  const { publicUrl, ...rest } = readSavedConfig(dataDir);
  if (!publicUrl) return;
  if (!savedPublicUrl(db)) savePublicUrl(db, publicUrl);
  writeSavedConfig(dataDir, rest);
}
