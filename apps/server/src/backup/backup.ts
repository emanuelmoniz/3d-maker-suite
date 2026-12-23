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
import { FROM_DEVICE } from "../integrations/slicerZip.ts";
import { readPreferences } from "../lib/preferences.ts";
import { VERSION } from "../lib/version.ts";

/**
 * Backup zip layout, version 1:
 *   manifest.json   { format, app, createdAt, version } (version: the app that made it, from 6.3.0)
 *   app.sqlite      consistent snapshot (SQLite online backup)
 *   secret.key      encrypts the integration tokens inside app.sqlite
 *   photos/ thumbnails/ quote-files/ quote-docs/ email-files/ versions/ models/ brands/ filament-brands/   files the database points at
 *   slicers/<id>/config/user/   a slicer's user presets from a zip, hub off (not in the database)
 *   slicers/<id>/config/system/ a worker's system presets from a zip (6.3.0 Step 8i)
 * Bump FORMAT when the layout changes and add the step to UPGRADES (runs on a staged restore).
 */
export const FORMAT = 1;
const APP = "3d-maker-suite";
// A new folder needs no FORMAT bump: older backups just don't have it.
export const DIRS = [
  "photos",
  "thumbnails",
  "quote-files",
  "quote-docs",
  "email-files",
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
  "filament-catalogs": "rebuilt", // the database's copy, fetched again when checked
  "slicer-zips": "rebuilt", // temporary, a day
  imports: "rebuilt", // temporary, a day
  "email-imports": "rebuilt", // temporary, removed after the import
  cache: "rebuilt", // size-capped copies of connector files
  // Installed again at start; only real `config/user` folders and a worker's zip `config/system` are backed up.
  slicers: "machine",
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
/**
 * A slicer's presets. `user`: a real folder with the hub off, a junction to the library with it on.
 * `system`: a junction into a server slicer's install, or a worker's copy of a zip's (Step 8i).
 */
const PARTS = ["user", "system"] as const;
const presetsDir = (dataDir: string, id: string, part: string) =>
  join(dataDir, SLICERS, id, "config", part);
const PRESETS = /^slicers\/[\w-]+\/config\/(user|system)\//;
/** A real folder (not a junction), and not a source device's copy (rebuilt on sync). */
const backedUp = (dir: string) => {
  const st = lstatSync(dir, { throwIfNoEntry: false });
  return !!st?.isDirectory() && !st.isSymbolicLink() && !existsSync(join(dir, FROM_DEVICE));
};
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
      for (const id of readdirSync(join(dataDir, SLICERS)))
        for (const part of PARTS)
          if (backedUp(presetsDir(dataDir, id, part)))
            addDir(zip, presetsDir(dataDir, id, part), `${SLICERS}/${id}/config/${part}`);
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

/**
 * Scheduled run: does nothing when switched off, then drops the oldest automatic backups.
 * Returns the backup's file name (nothing when Auto backup is off), for the caller's log line.
 */
export async function runAutoBackup(db: Db, dataDir: string): Promise<string | undefined> {
  const prefs = readPreferences(db);
  if (!prefs.backupAuto) return;
  const { name } = await createBackup(db, dataDir, "auto");
  for (const old of listBackups(dataDir)
    .filter((b) => b.auto)
    .slice(prefs.backupKeep))
    rmSync(join(backupsDir(dataDir), old.name), { force: true });
  return name;
}

/** Whitelisted, traversal-safe destination for a zip entry, or null to skip it. */
const allowed = (entry: string) =>
  entry === "manifest.json" ||
  FILES.includes(entry) ||
  ((DIRS.some((d) => entry.startsWith(`${d}/`)) || PRESETS.test(entry)) &&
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

/**
 * Which backup a restore came from (`source`, written at staging since 6.3.0 Step 8d), when it was
 * made, and whether it is an Undo restore (Step 8f: the `pre-restore` data put back).
 */
export type RestoreInfo = { backup: string | null; createdAt: string | null; undo: boolean };
const MANIFEST = "manifest.json";
const readManifest = (dir: string) => JSON.parse(readFileSync(join(dir, MANIFEST), "utf8"));
const str = (v: unknown) => (typeof v === "string" ? v : null);
function readStaged(dataDir: string): RestoreInfo | null {
  try {
    const m = readManifest(stagedDir(dataDir));
    return { backup: str(m.source), createdAt: str(m.createdAt), undo: m.undo === true };
  } catch {
    return null;
  }
}
/** A restore that waits for the next start of this version; a Docker rollback (Step 8) has its own banner. */
export const waitingRestore = (dataDir: string) =>
  readRollback(dataDir) ? null : readStaged(dataDir);

/** Drops a staged restore; a staged Undo restore goes back to `pre-restore`, so nothing is lost. */
export function discardStaged(dataDir: string) {
  const staged = stagedDir(dataDir);
  if (readStaged(dataDir)?.undo && !existsSync(join(dataDir, PREVIOUS))) {
    const m = readManifest(staged);
    delete m.undo;
    writeFileSync(join(staged, MANIFEST), JSON.stringify(m));
    renameSync(staged, join(dataDir, PREVIOUS));
  } else rmSync(staged, { recursive: true, force: true });
  dropRollback(dataDir);
}

/** How long `pre-restore` (the data from right before a restore) is kept (6.3.0 Step 8f). */
export const KEEP_PREVIOUS_MS = 7 * 86_400_000;

export type PreviousData = {
  /** The backup that replaced this data. */
  backup: string | null;
  restoredAt: string;
  /** When it is deleted. */
  until: string;
  /** False when it is a newer version's data (a failed update's undo, a Docker rollback). */
  canUndo: boolean;
  /** The last restore was an Undo restore: this is the restored backup's data. */
  undo: boolean;
};

/** The data kept from before the last restore, or null. */
export function previousData(dataDir: string): PreviousData | null {
  const prev = join(dataDir, PREVIOUS);
  const st = statSync(prev, { throwIfNoEntry: false });
  if (!st?.isDirectory()) return null;
  let m: { source?: unknown; restoredAt?: unknown; undo?: unknown } = {};
  try {
    m = readManifest(prev);
  } catch {} // a pre-restore from before 6.3.0 Step 8f has no manifest: the folder's date stands in
  const at = Date.parse(str(m.restoredAt) ?? "") || st.mtimeMs;
  const db = join(prev, "app.sqlite");
  return {
    backup: str(m.source),
    restoredAt: new Date(at).toISOString(),
    until: new Date(at + KEEP_PREVIOUS_MS).toISOString(),
    canUndo: existsSync(db) && !newerDatabase(db),
    undo: m.undo === true,
  };
}

/** Deletes `pre-restore` once it is older than KEEP_PREVIOUS_MS. */
export function prunePrevious(dataDir: string, now = Date.now()) {
  const p = previousData(dataDir);
  if (p && Date.parse(p.until) <= now)
    rmSync(join(dataDir, PREVIOUS), { recursive: true, force: true });
}

/**
 * Undo restore: `pre-restore` becomes the staged restore (a rename, no copy), applied at the next
 * start like any restore, which keeps the data it replaces in a new `pre-restore`.
 */
export function stageUndoRestore(dataDir: string) {
  const p = previousData(dataDir);
  if (!p?.canUndo) throw new BackupError("Nothing to undo", "no_previous");
  discardStaged(dataDir);
  const staged = stagedDir(dataDir);
  renameSync(join(dataDir, PREVIOUS), staged);
  writeFileSync(
    join(staged, MANIFEST),
    JSON.stringify({ format: FORMAT, app: APP, source: p.backup, undo: true }),
  );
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
 * Called before the database opens. Swaps in a staged restore, keeping the old data in `pre-restore`
 * for KEEP_PREVIOUS_MS, with the staged manifest and the time (Undo restore, Step 8f).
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
  // Slicers stay (this machine's installs): only the preset folders the backup holds are swapped.
  const slicers = join(staged, SLICERS);
  if (existsSync(slicers))
    for (const id of readdirSync(slicers))
      for (const part of PARTS) {
        const from = presetsDir(staged, id, part);
        if (!existsSync(from)) continue;
        const live = presetsDir(dataDir, id, part);
        if (lstatSync(live, { throwIfNoEntry: false })) {
          mkdirSync(dirname(presetsDir(prev, id, part)), { recursive: true });
          renameSync(live, presetsDir(prev, id, part));
        }
        mkdirSync(dirname(live), { recursive: true });
        renameSync(from, live);
      }
  for (const n of readdirSync(staged).filter((n) => n !== MANIFEST && n !== SLICERS))
    renameSync(join(staged, n), join(dataDir, n));
  // What replaced the kept data and when: its 7 days count from here (Step 8f).
  writeFileSync(
    join(prev, MANIFEST),
    JSON.stringify({ ...readManifest(staged), restoredAt: new Date().toISOString() }),
  );
  rmSync(staged, { recursive: true, force: true });
  return info;
}
