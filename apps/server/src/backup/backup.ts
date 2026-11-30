import {
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { type Db, newerDatabase } from "@3d-maker-suite/db";
import { extract } from "@3d-maker-suite/host";
import yauzl from "yauzl";
import yazl from "yazl";
import { readPreferences } from "../lib/preferences.ts";
import { VERSION } from "../lib/version.ts";

/**
 * Backup zip layout, version 1:
 *   manifest.json   { format, app, createdAt, version } (version: the app that made it, from 6.3.0)
 *   app.sqlite      consistent snapshot (SQLite online backup)
 *   secret.key      encrypts the integration tokens inside app.sqlite
 *   photos/ thumbnails/ quote-files/ versions/ models/ brands/ filament-brands/   files the database points at
 *   slicers/<id>/config/user/   a slicer's user presets from a zip, hub off (not in the database)
 * Bump FORMAT when the layout changes and add the step to UPGRADES (runs on a staged restore).
 */
export const FORMAT = 1;
const APP = "3d-maker-suite";
// A new folder needs no FORMAT bump: older backups just don't have it.
export const DIRS = [
  "photos",
  "thumbnails",
  "quote-files",
  "versions",
  "models",
  "brands",
  "filament-brands",
];
export const FILES = ["app.sqlite", "secret.key"];
/**
 * Every other entry the server writes in the data folder, and why it stays out (6.3.0 Step 8b; the
 * guard in backup.test.ts fails for one in neither list). Host and port (`config.json`) belong to the
 * machine: a PC's 127.0.0.1 restored into Docker would lock the user out.
 */
export const NOT_BACKED_UP: Record<string, "rebuilt" | "machine"> = {
  presets: "rebuilt", // from the database at start
  "cloud-presets": "rebuilt", // fetched again on sync
  avatars: "rebuilt", // fetched again when shown
  "slicer-zips": "rebuilt", // temporary, a day
  imports: "rebuilt", // temporary, a day
  cache: "rebuilt", // size-capped copies of connector files
  slicers: "machine", // installed again at start; only real `config/user` folders are backed up
  "config.json": "machine",
  "updates.json": "machine",
  "update-seen.json": "machine",
  "last-run.json": "machine",
  backups: "machine",
  "catalog-backups": "machine",
  "preset-backups": "machine",
  "restore-pending": "machine",
  "pre-restore": "machine",
  "rollback.json": "machine",
  "update-undo": "machine",
};
const SLICERS = "slicers";
/** A slicer's user presets: a real folder with the hub off, a junction to the library with it on. */
const userPresets = (dataDir: string, id: string) => join(dataDir, SLICERS, id, "config", "user");
const USER_PRESETS = /^slicers\/[\w-]+\/config\/user\//;
/** format N → function that turns the staged files of format N into format N+1. */
const UPGRADES: Record<number, (stagedDir: string) => void> = {};

export const BACKUP_NAME = /^[\w-]+\.zip$/;
const BACKUPS = "backups";
const STAGED = "restore-pending";
const PREVIOUS = "pre-restore";
/** Docker: the staged restore waits for this version (Plan 6.3.0 Step 8). Outside STAGED on purpose. */
const ROLLBACK = "rollback.json";

export const backupsDir = (dataDir: string) => join(dataDir, BACKUPS);

export type BackupInfo = { name: string; size: number; createdAt: string; auto: boolean };

function addDir(zip: yazl.ZipFile, abs: string, rel: string) {
  if (!existsSync(abs)) return;
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    if (e.isDirectory()) addDir(zip, join(abs, e.name), `${rel}/${e.name}`);
    else zip.addFile(join(abs, e.name), `${rel}/${e.name}`);
  }
}

/**
 * Snapshots the live database (safe while the app runs) and zips it with the data files.
 * `auto` ones are pruned by retention; `update` ones by the update history (ADR-0009); `undo`
 * ones by the updater once staged (ADR-0011).
 */
export async function createBackup(
  db: Db,
  dataDir: string,
  kind: "backup" | "auto" | "update" | "undo" = "backup",
): Promise<BackupInfo> {
  const createdAt = new Date().toISOString();
  const auto = kind === "auto";
  const name = `${kind}-${createdAt.replace(/\D/g, "").slice(0, 14)}.zip`;
  const dir = backupsDir(dataDir);
  await mkdir(dir, { recursive: true });
  const snapshot = join(dir, `${name}.sqlite.tmp`);
  const tmp = join(dir, `${name}.tmp`);
  try {
    await db.$client.backup(snapshot);
    const zip = new yazl.ZipFile();
    zip.addBuffer(
      Buffer.from(JSON.stringify({ format: FORMAT, app: APP, createdAt, version: VERSION })),
      "manifest.json",
    );
    zip.addFile(snapshot, "app.sqlite");
    if (existsSync(join(dataDir, "secret.key")))
      zip.addFile(join(dataDir, "secret.key"), "secret.key");
    for (const d of DIRS) addDir(zip, join(dataDir, d), d);
    if (existsSync(join(dataDir, SLICERS)))
      for (const id of readdirSync(join(dataDir, SLICERS))) {
        const user = userPresets(dataDir, id);
        const st = lstatSync(user, { throwIfNoEntry: false });
        if (st?.isDirectory() && !st.isSymbolicLink())
          addDir(zip, user, `${SLICERS}/${id}/config/user`);
      }
    zip.end();
    await pipeline(zip.outputStream, createWriteStream(tmp));
    renameSync(tmp, join(dir, name));
  } finally {
    rmSync(snapshot, { force: true });
    rmSync(tmp, { force: true });
  }
  return { name, size: statSync(join(dir, name)).size, createdAt, auto };
}

/** Whether the zip holds the hub's file versions (a backup made before them, or with none, has not). */
export const hasVersions = (file: string) =>
  new Promise<boolean>((resolve) =>
    yauzl.open(file, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return resolve(false);
      zip.on("end", () => resolve(false));
      zip.on("error", () => resolve(false));
      zip.on("entry", (e: yauzl.Entry) => {
        if (e.fileName.startsWith("versions/")) {
          zip.close();
          resolve(true);
        } else zip.readEntry();
      });
      zip.readEntry();
    }),
  );

export function listBackups(dataDir: string): BackupInfo[] {
  const dir = backupsDir(dataDir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => BACKUP_NAME.test(n))
    .map((name) => {
      const s = statSync(join(dir, name));
      return {
        name,
        size: s.size,
        createdAt: s.mtime.toISOString(),
        auto: name.startsWith("auto-"),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Scheduled run: does nothing when switched off, then drops the oldest automatic backups. */
export async function runAutoBackup(db: Db, dataDir: string) {
  const prefs = readPreferences(db);
  if (!prefs.backupAuto) return;
  await createBackup(db, dataDir, "auto");
  for (const old of listBackups(dataDir)
    .filter((b) => b.auto)
    .slice(prefs.backupKeep))
    rmSync(join(backupsDir(dataDir), old.name), { force: true });
}

/** Whitelisted, traversal-safe destination for a zip entry, or null to skip it. */
const allowed = (entry: string) =>
  entry === "manifest.json" ||
  FILES.includes(entry) ||
  ((DIRS.some((d) => entry.startsWith(`${d}/`)) || USER_PRESETS.test(entry)) &&
    !entry.split("/").includes(".."));

export class BackupError extends Error {
  readonly code: string;
  readonly details?: unknown;
  constructor(message: string, code = "invalid_backup", details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

/** Where a restore waits for the next start. */
export const stagedDir = (dataDir: string) => join(dataDir, STAGED);

export type StagedRollback = { version: string; from: string; backup: string };

/** A Docker rollback: the staged restore is for `version` only (the image the user starts next). */
export function readRollback(dataDir: string): StagedRollback | null {
  try {
    const r = JSON.parse(readFileSync(join(dataDir, ROLLBACK), "utf8"));
    return typeof r.version === "string" ? r : null;
  } catch {
    return null;
  }
}
export const writeRollback = (dataDir: string, r: StagedRollback) =>
  writeFileSync(join(dataDir, ROLLBACK), JSON.stringify(r));
export const dropRollback = (dataDir: string) => rmSync(join(dataDir, ROLLBACK), { force: true });

/** Which backup a restore came from (`source`, written at staging since 6.3.0 Step 8d) and when it was made. */
export type RestoreInfo = { backup: string | null; createdAt: string | null };
function readStaged(dataDir: string): RestoreInfo | null {
  try {
    const m = JSON.parse(readFileSync(join(stagedDir(dataDir), "manifest.json"), "utf8"));
    const str = (v: unknown) => (typeof v === "string" ? v : null);
    return { backup: str(m.source), createdAt: str(m.createdAt) };
  } catch {
    return null;
  }
}
/** A restore that waits for the next start of this version; a Docker rollback (Step 8) has its own banner. */
export const waitingRestore = (dataDir: string) =>
  readRollback(dataDir) ? null : readStaged(dataDir);

export function discardStaged(dataDir: string) {
  rmSync(stagedDir(dataDir), { recursive: true, force: true });
  dropRollback(dataDir);
}

/**
 * Unpacks and validates a backup into `<dataDir>/restore-pending`; it replaces the live data at the
 * next start (the open database can't be swapped under the running server).
 */
export async function stageRestore(dataDir: string, file: string) {
  const staged = join(dataDir, STAGED);
  discardStaged(dataDir); // a new restore is for whichever version starts next
  try {
    await extract(file, staged, allowed).catch(() => {
      throw new BackupError("Not a valid backup file");
    });
    let m: { format?: unknown; app?: unknown; version?: unknown };
    try {
      m = JSON.parse(await readFile(join(staged, "manifest.json"), "utf8"));
    } catch {
      throw new BackupError("Not a 3D Maker Suite backup");
    }
    if (m.app !== APP || typeof m.format !== "number" || !existsSync(join(staged, "app.sqlite")))
      throw new BackupError("Not a 3D Maker Suite backup");
    // A migration this app doesn't know: made by a newer version, whatever its version says (Step 8c).
    if (m.format > FORMAT || newerDatabase(join(staged, "app.sqlite"))) {
      const by = typeof m.version === "string" ? m.version : undefined;
      throw new BackupError(
        `Made by ${by ?? "a newer version"}. This app is ${VERSION}. Update the app first.`,
        "newer_backup",
        { version: by, app: VERSION },
      );
    }
    for (let f = m.format; f < FORMAT; f++) UPGRADES[f]?.(staged);
    // Named for the message after the restart; the manifest isn't moved into the data folder.
    writeFileSync(join(staged, "manifest.json"), JSON.stringify({ ...m, source: basename(file) }));
  } catch (e) {
    rmSync(staged, { recursive: true, force: true });
    throw e;
  }
}

/**
 * Called before the database opens. Swaps in a staged restore, keeping the old data in `pre-restore`.
 * A Docker rollback staged for another version stays staged (that version applies it).
 * Returns what it applied, or null.
 */
export function applyPendingRestore(dataDir: string, version?: string): RestoreInfo | null {
  const staged = join(dataDir, STAGED);
  const info = readStaged(dataDir);
  if (!info) return null;
  const r = readRollback(dataDir);
  if (r && version && r.version !== version) return null;
  const prev = join(dataDir, PREVIOUS);
  rmSync(prev, { recursive: true, force: true });
  mkdirSync(prev, { recursive: true });
  const live = readdirSync(dataDir).filter(
    (n) => n.startsWith("app.sqlite") || FILES.includes(n) || DIRS.includes(n),
  );
  for (const n of live) renameSync(join(dataDir, n), join(prev, n));
  // Slicers stay (this machine's installs): only the user presets the backup holds are swapped.
  const slicers = join(staged, SLICERS);
  if (existsSync(slicers))
    for (const id of readdirSync(slicers)) {
      const user = userPresets(dataDir, id);
      if (lstatSync(user, { throwIfNoEntry: false })) {
        mkdirSync(dirname(userPresets(prev, id)), { recursive: true });
        renameSync(user, userPresets(prev, id));
      }
      mkdirSync(dirname(user), { recursive: true });
      renameSync(userPresets(staged, id), user);
    }
  for (const n of readdirSync(staged).filter((n) => n !== "manifest.json" && n !== SLICERS))
    renameSync(join(staged, n), join(dataDir, n));
  rmSync(staged, { recursive: true, force: true });
  return info;
}
