import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export { seed } from "./seed.ts";
export { schema };

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

/**
 * Opens the SQLite file (or `:memory:`) and applies pragmas from ADR-0002. Pending migrations run
 * too, unless `runMigrations` is false: the server backs up first, then calls `migrateDb`.
 */
export function openDb(file: string, runMigrations = true) {
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle({ client: sqlite, schema, casing: "snake_case" });
  if (runMigrations) migrateDb(db);
  return db;
}

export type Db = ReturnType<typeof openDb>;

export const migrateDb = (db: Db) => migrate(db, { migrationsFolder });

/**
 * Whether an existing database has migrations to apply: drizzle's own rule (a migration newer than
 * the last one recorded). A new, empty database has none to protect, so it says false.
 */
export function pendingMigrations(db: Db): boolean {
  const c = db.$client;
  if (!c.prepare("SELECT 1 FROM sqlite_master WHERE name = '__drizzle_migrations'").get())
    return false;
  const last = c.prepare("SELECT max(created_at) AS at FROM __drizzle_migrations").get() as {
    at: number | null;
  };
  const newest = Math.max(...readMigrationFiles({ migrationsFolder }).map((m) => m.folderMillis));
  return Number(last.at ?? 0) < newest;
}

/**
 * Whether the SQLite `file` holds a migration this app doesn't ship: a newer version used it, and
 * this one would run on a database that doesn't match its code (6.3.0 Step 8c). Opened read-only;
 * a missing file or one never migrated says false.
 */
export function newerDatabase(file: string): boolean {
  if (!existsSync(file)) return false;
  const c = new Database(file, { readonly: true });
  try {
    if (!c.prepare("SELECT 1 FROM sqlite_master WHERE name = '__drizzle_migrations'").get())
      return false;
    const known = new Set(readMigrationFiles({ migrationsFolder }).map((m) => m.folderMillis));
    const rows = c.prepare("SELECT created_at AS at FROM __drizzle_migrations").all() as {
      at: number;
    }[];
    return rows.some((r) => !known.has(Number(r.at)));
  } finally {
    c.close();
  }
}
