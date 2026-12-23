import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  compareVersions,
  type InstallType,
  pickRelease,
  RELEASE_TAG,
  REPO_URL,
  type Release,
  type UpdateHistoryEntry,
  type UpdatesResponse,
  updateHistoryEntrySchema,
} from "@3d-maker-suite/core";
import { type Db, pendingMigrations, schema } from "@3d-maker-suite/db";
import { BundleError, bundleAsset, fetchBundle as downloadBundle } from "@3d-maker-suite/host";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { raise } from "../alerts/evaluate.ts";
import {
  BackupError,
  backupsDir,
  createBackup,
  discardStaged,
  dropRollback,
  readRollback,
  stagedDir,
  stageRestore,
  writeRollback,
} from "../backup/backup.ts";
import { HttpError } from "../errors.ts";
import { readPreferences } from "../lib/preferences.ts";
import { ROOT, VERSION } from "../lib/version.ts";

// In lib/ so backup.ts reads the version without importing this module, which imports it.
export { ROOT, VERSION };

// APP_RELEASES_URL: a stand-in for GitHub, to test bundle updates against local builds.
const RELEASES =
  process.env.APP_RELEASES_URL ??
  `${REPO_URL.replace("github.com/", "api.github.com/repos/")}/releases?per_page=30`;
// ponytail: fixed; make it a preference if anyone asks.
const KEEP = 5;
/** Bundles: the data as it was right before an update or rollback; the launcher restores it if that fails. */
const UNDO = "update-undo";
/** The Node major a package.json asks for in `engines.node` (">=22"), or 0. */
const nodeNeeded = (pkg: { engines?: { node?: string } }) =>
  Number(/>=\s*(\d+)/.exec(pkg.engines?.node ?? "")?.[1] ?? 0);

const githubReleases = z.array(
  z.object({
    tag_name: z.string(),
    prerelease: z.boolean(),
    draft: z.boolean(),
    html_url: z.string(),
    assets: z
      .array(
        z.object({
          name: z.string(),
          size: z.number(),
          digest: z.string().nullish(),
          browser_download_url: z.string(),
        }),
      )
      .default([]),
  }),
);
const history = z.array(updateHistoryEntrySchema);
/** The version that last opened this data folder; `backupFor`: the in-app update already backed up for it. */
const LAST_RUN = "last-run.json";
const lastRun = z.object({ version: z.string(), backupFor: z.string().optional() });
/** Installs with Roll back in the app: through the launcher, or staged for the user's image (Docker). */
const CAN_ROLL_BACK: InstallType[] = ["git", "bundle", "docker"];

const historyFile = (dataDir: string) => join(dataDir, "updates.json");
function readHistory(dataDir: string): UpdateHistoryEntry[] {
  try {
    return history.parse(JSON.parse(readFileSync(historyFile(dataDir), "utf8")));
  } catch {
    return [];
  }
}
/** Newest first, the last KEEP; update backups belong to their entry and go with it. */
function addHistory(dataDir: string, entry: UpdateHistoryEntry) {
  const all = [entry, ...readHistory(dataDir)];
  const kept = all.slice(0, KEEP);
  for (const e of all.slice(KEEP))
    if (e.backup.startsWith("update-") && !kept.some((k) => k.backup === e.backup))
      rmSync(join(backupsDir(dataDir), e.backup), { force: true });
  writeFileSync(historyFile(dataDir), `${JSON.stringify(kept, null, 2)}\n`);
}
const writeLastRun = (dataDir: string, r: z.infer<typeof lastRun>) =>
  writeFileSync(join(dataDir, LAST_RUN), JSON.stringify(r));
function readLastRun(dataDir: string) {
  try {
    return lastRun.parse(JSON.parse(readFileSync(join(dataDir, LAST_RUN), "utf8")));
  } catch {
    return undefined;
  }
}

/** Exit code for a database from a newer version: the launchers don't start it again (Step 8c). */
export const NEWER_DATA = 78;
const IMAGE = "ghcr.io/emanuelmoniz/3d-maker-suite";

/**
 * Said at start instead of opening a database from a newer version (Plan 6.3.0 Step 8c): the version
 * that last ran on this data folder to go back to; in Docker its image tag, or the staged rollback's.
 */
export function newerDataMessage(
  dataDir: string,
  version = VERSION,
  install = installType(),
  suffix = process.env.APP_IMAGE_TAG_SUFFIX ?? "",
) {
  const ran = readLastRun(dataDir)?.version;
  const last = ran !== version ? ran : undefined;
  const head = `This database was used by a newer version${last ? ` (${last})` : ""}: it has changes ${version} doesn't know, so the app won't open it.`;
  if (install !== "docker")
    return `${head} Install ${last ?? "the newer version"} or a later one, then start the app.`;
  const r = existsSync(stagedDir(dataDir)) ? readRollback(dataDir) : null;
  if (r)
    return `${head} A rollback to ${r.version} is waiting: set the image to ${IMAGE}:${r.version}${suffix} and run docker compose up -d. That version restores the backup made before the update.`;
  if (!last)
    return `${head} Set the image to ${IMAGE}:latest${suffix}, then run docker compose pull and docker compose up -d.`;
  return `${head} Set the image back to ${IMAGE}:${last}${suffix} and run docker compose up -d.`;
}

/**
 * At start, before migrations run (Plan 6.3.0 Step 8): a new version on a database with pending
 * migrations backs it up first and joins the update history, on every install. The in-app
 * update's own backup counts. A Docker rollback applied since the last start joins the history too.
 */
export async function backupBeforeMigrations(db: Db, dataDir: string, version = VERSION) {
  const rec = readLastRun(dataDir);
  let last = rec?.version;
  const r = readRollback(dataDir);
  if (r && !existsSync(stagedDir(dataDir))) {
    // Applied by its version: this one, or an older one that doesn't know the marker.
    addHistory(dataDir, {
      action: "rollback",
      at: new Date().toISOString(),
      fromVersion: r.from,
      toVersion: r.version,
      fromSha: r.from,
      backup: r.backup,
      ok: true,
    });
    dropRollback(dataDir);
    last = r.version;
  }
  if (rec?.backupFor !== version && last !== version && pendingMigrations(db)) {
    const b = await createBackup(db, dataDir, "update");
    // No record: the first start of a version that keeps one. The old version is unknown.
    addHistory(dataDir, {
      action: "update",
      at: b.createdAt,
      fromVersion: last ?? "",
      toVersion: version,
      fromSha: last ?? "",
      backup: b.name,
      ok: true,
    });
  }
  // Before migrating: a migration that fails and is retried doesn't back up again.
  writeLastRun(dataDir, { version });
}

/** Which kind of install this is decides what Update does (ADR-0009, ADR-0011). */
export function installType(root = ROOT, env = process.env): InstallType {
  if (env.APP_INSTALL === "docker") return "docker";
  if (env.APP_INSTALL === "bundle") return "bundle";
  if (env.npm_lifecycle_event === "dev") return "dev";
  return env.APP_LAUNCHER && existsSync(join(root, ".git")) ? "git" : "other";
}

/** A GitHub releases list (newest 30, no drafts): this app's, or a managed slicer's (ADR-0013). */
export const fetchReleases = async (url = RELEASES): Promise<Release[]> => {
  const res = await fetch(url, {
    headers: { accept: "application/vnd.github+json", "user-agent": "3d-maker-suite" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return githubReleases
    .parse(await res.json())
    .filter((r) => !r.draft)
    .map((r) => ({
      tag: r.tag_name,
      prerelease: r.prerelease,
      url: r.html_url,
      assets: r.assets.map((a) => ({
        name: a.name,
        size: a.size,
        digest: a.digest ?? undefined,
        url: a.browser_download_url,
      })),
    }));
};

export const repoReleasesUrl = (repo: string) =>
  `https://api.github.com/repos/${repo}/releases?per_page=30`;

/**
 * Checks GitHub releases and prepares updates and rollbacks for the launcher (scripts/update.mjs,
 * or packaging/launcher.mjs on bundles): it backs up, fetches, writes .update/pending.json, and the
 * caller restarts. History lives in `<dataDir>/updates.json`, outside the DB a rollback restores.
 */
export function createUpdater(
  db: Db,
  dataDir: string,
  log: { warn: (o: object, m: string) => void; info: (o: object, m: string) => void },
  {
    root = ROOT,
    version = VERSION,
    install = installType(root),
    releases: fetchAll = () => fetchReleases(),
    installDir = process.env.APP_INSTALL_DIR ?? "",
    shipped = process.env.APP_SHIPPED_VERSION,
    download = fetch,
    imageTagSuffix = process.env.APP_IMAGE_TAG_SUFFIX ?? "",
  }: {
    root?: string;
    version?: string;
    install?: InstallType;
    releases?: () => Promise<Release[]>;
    /** Bundles: the folder with versions/ and .update/ (ADR-0011). */
    installDir?: string;
    /** macOS: the version inside the .app, which is never deleted. */
    shipped?: string;
    download?: typeof fetch;
    /** Docker: `-slicer` on the slicer image, whose tags are `X.Y.Z-slicer`. */
    imageTagSuffix?: string;
  } = {},
) {
  const bundle = install === "bundle";
  const updateDir = join(bundle ? installDir : root, ".update");
  const versionsDir = join(installDir, "versions");
  const undoDir = join(dataDir, UNDO);
  let releases: Release[] | null = null;
  let checkedAt: string | null = null;
  let checkFailed = false;
  let busy = false;

  const git = async (...args: string[]) =>
    (await promisify(execFile)("git", args, { cwd: root })).stdout.trim();

  const canRollBack = (e: UpdateHistoryEntry) =>
    CAN_ROLL_BACK.includes(install) &&
    e.action === "update" &&
    e.ok &&
    e.fromVersion !== "" &&
    existsSync(join(backupsDir(dataDir), e.backup)) &&
    compareVersions(e.fromVersion, version) < 0 &&
    // A bundle goes back to a version folder it still has.
    (!bundle || e.fromVersion === shipped || existsSync(join(versionsDir, e.fromVersion)));

  /** The launcher's result of the last update or rollback joins the history, newest first. */
  function collectResult() {
    const file = join(updateDir, "result.json");
    if (!dataDir || !existsSync(file)) return;
    try {
      const r = JSON.parse(readFileSync(file, "utf8"));
      addHistory(
        dataDir,
        updateHistoryEntrySchema.parse({ ...r, at: new Date().toISOString(), fromSha: r.from }),
      );
    } catch (err) {
      log.warn({ err }, "could not read the last update's result");
    } finally {
      rmSync(file, { force: true });
    }
  }

  /** Resolves the open "update available" alerts whose release `stale` says is no longer news. */
  function resolveAlerts(stale: (tag: string) => boolean) {
    const now = new Date().toISOString();
    const { alerts } = schema;
    for (const a of db
      .select({ id: alerts.id, tag: alerts.entityId })
      .from(alerts)
      .where(and(eq(alerts.kind, "update_available"), isNull(alerts.resolvedAt)))
      .all())
      if (stale(a.tag))
        db.update(alerts).set({ resolvedAt: now, updatedAt: now }).where(eq(alerts.id, a.id)).run();
  }

  const latest = () =>
    releases && pickRelease(releases, readPreferences(db).updateChannel, version);

  /** The newest version a manual check already showed the user: the schedule doesn't alert for it. */
  const seenFile = dataDir && join(dataDir, "update-seen.json");
  const readSeen = (): string => {
    try {
      return z.string().parse(JSON.parse(readFileSync(seenFile, "utf8")));
    } catch {
      return "";
    }
  };
  let seen = readSeen();
  const markSeen = (tag: string) => {
    if (seen && compareVersions(tag, seen) <= 0) return;
    seen = tag;
    if (seenFile) writeFileSync(seenFile, JSON.stringify(tag));
  };

  /**
   * Reads GitHub. From the schedule, a newer release on the channel raises one alert per version
   * (none for one the user already saw); from the user (Settings → About) it raises none.
   */
  async function check(source: "schedule" | "user" = "schedule") {
    try {
      releases = await fetchAll();
      checkFailed = false;
    } catch (err) {
      checkFailed = true;
      log.warn({ err }, "update check failed");
    }
    checkedAt = new Date().toISOString();
    if (!releases) return;
    const l = latest();
    resolveAlerts((tag) => tag !== l?.tag);
    if (l && source === "user") markSeen(l.tag);
    else if (l && !(seen && compareVersions(l.tag, seen) <= 0)) {
      log.info({ version: l.tag.slice(1) }, "update available");
      raise(db, {
        kind: "update_available",
        severity: "success",
        module: "system",
        task: "update",
        entityType: "release",
        entityId: l.tag,
        context: { version: l.tag.slice(1) },
      });
    }
  }

  /**
   * Common to update and rollback: one at a time, clean tree (git), then hand over to the launcher.
   * `after` runs once pending.json exists (a bundle's new folder may only appear then).
   */
  async function prepare(
    make: () => Promise<{ action: string; ref: string; toVersion: string; backup: string }>,
    after?: () => void,
  ) {
    if (install !== "git" && !bundle)
      throw new HttpError(
        409,
        "not_git",
        "Updates run only on an installed app or a git install started by pnpm start",
      );
    if (busy) throw new HttpError(409, "busy", "An update is already running");
    busy = true;
    // A result nobody read yet would be overwritten by this hand-over's.
    if (bundle) collectResult();
    try {
      let from = version;
      if (!bundle) {
        const dirty = await git("status", "--porcelain", "--untracked-files=no").catch(() => {
          throw new HttpError(500, "git_failed", "git did not run");
        });
        if (dirty) throw new HttpError(409, "dirty", "The app's folder has local changes");
        from = await git("rev-parse", "HEAD");
      }
      const pending = { ...(await make()), from, fromVersion: version };
      // An update's backup is made: the next version's start doesn't make a second one.
      if (pending.action === "update" && dataDir)
        writeLastRun(dataDir, { version, backupFor: pending.toVersion });
      mkdirSync(updateDir, { recursive: true });
      writeFileSync(join(updateDir, "pending.json"), JSON.stringify(pending, null, 2));
      after?.();
    } catch (e) {
      busy = false;
      throw e;
    }
    // Stays busy: the server restarts next.
  }

  /** Bundles: backs up and stages that backup as the launcher's undo; returns the backup's name. */
  async function stageUndo(kind: "update" | "undo") {
    const backup = await createBackup(db, dataDir, kind);
    rmSync(undoDir, { recursive: true, force: true });
    await stageRestore(dataDir, join(backupsDir(dataDir), backup.name));
    renameSync(stagedDir(dataDir), undoDir);
    return backup.name;
  }

  /**
   * Bundles: downloads this platform's app zip for `tag`, checks it against SHA256SUMS and unpacks
   * it to versions/<v>.partial. Returns that folder.
   */
  async function fetchBundle(tag: string) {
    const fail = () => new HttpError(502, "fetch_failed", "Could not download the release");
    const release = (releases ?? (await fetchAll().catch(() => []))).find((r) => r.tag === tag);
    if (!release) throw fail();
    const base = release.url.replace("/releases/tag/", "/releases/download/");
    const asset = bundleAsset("3d-maker-suite", tag);
    const partial = join(versionsDir, `${tag.slice(1)}.partial`);
    await downloadBundle(base, asset, partial, download).catch((e) => {
      throw e instanceof BundleError && e.code === "bad_checksum"
        ? new HttpError(502, "bad_checksum", "The download does not match its checksum")
        : fail();
    });
    try {
      const pkg = JSON.parse(readFileSync(join(partial, "package.json"), "utf8"));
      if (nodeNeeded(pkg) > Number(process.versions.node.split(".")[0]))
        throw new HttpError(409, "needs_installer", "This release needs the new installer");
    } catch (e) {
      rmSync(partial, { recursive: true, force: true });
      throw e instanceof HttpError ? e : fail();
    }
    return partial;
  }

  const find = (backup: string) => {
    const e = readHistory(dataDir).find((h) => h.backup === backup && canRollBack(h));
    if (!e) throw new HttpError(404, "not_found", "Nothing to roll back to with that backup");
    return e;
  };
  const stage = async (backup: string) => {
    try {
      await stageRestore(dataDir, join(backupsDir(dataDir), backup));
    } catch (err) {
      if (err instanceof BackupError) throw new HttpError(400, "invalid_backup", err.message);
      throw err;
    }
  };

  // At start: record what the launcher did, and drop alerts for versions already running.
  if (install === "git" || bundle) collectResult();
  resolveAlerts((tag) => !RELEASE_TAG.test(tag) || compareVersions(tag, version) <= 0);

  return {
    install,
    check,
    view: (): UpdatesResponse => {
      // A bundle's launcher writes its result once the new version answers, after this started.
      if (bundle) collectResult();
      const l = latest();
      const r = dataDir ? readRollback(dataDir) : null;
      return {
        version,
        install,
        latest: l ? { tag: l.tag, url: l.url } : null,
        checkedAt,
        checkFailed,
        history: dataDir
          ? readHistory(dataDir).map((e) => ({ ...e, canRollBack: canRollBack(e) }))
          : [],
        rollback:
          r && existsSync(stagedDir(dataDir))
            ? { version: r.version, backup: r.backup, tag: `${r.version}${imageTagSuffix}` }
            : null,
      };
    },

    apply: (tag: string) => {
      let partial = "";
      return prepare(
        async () => {
          if (!RELEASE_TAG.test(tag)) throw new HttpError(400, "bad_tag", "Not a release tag");
          if (compareVersions(tag, version) <= 0)
            throw new HttpError(409, "not_newer", "That version is not newer");
          const pending = { action: "update", ref: tag, toVersion: tag.slice(1) };
          if (bundle) {
            partial = await fetchBundle(tag);
            const backup = await stageUndo("update");
            return { ...pending, backup, undo: undoDir, restoreDir: stagedDir(dataDir) };
          }
          await git("fetch", "origin", "tag", tag, "--no-tags").catch(() => {
            throw new HttpError(502, "fetch_failed", "Could not download the release");
          });
          const backup = await createBackup(db, dataDir, "update");
          return { ...pending, backup: backup.name };
        },
        // Only now the newest folder: the launcher always finds pending.json beside it.
        () => {
          if (!partial) return;
          const to = join(versionsDir, tag.slice(1));
          rmSync(to, { recursive: true, force: true });
          renameSync(partial, to);
        },
      );
    },

    /** Docker: the restore waits for the image of that version, which the user starts (ADR-0009). */
    rollback: async (backup: string) => {
      if (install === "docker") {
        const e = find(backup);
        await stage(backup);
        writeRollback(dataDir, { version: e.fromVersion, from: version, backup });
        return;
      }
      return prepare(async () => {
        const e = find(backup);
        let undo: string | undefined;
        if (bundle) {
          // The undo only needs its staged copy (its own prefix: never the target's name).
          rmSync(join(backupsDir(dataDir), await stageUndo("undo")), { force: true });
          undo = undoDir;
        }
        await stage(backup);
        return {
          action: "rollback",
          ref: e.fromSha,
          toVersion: e.fromVersion,
          backup,
          // The launcher drops it if the rollback fails, so this version never opens the old DB.
          restoreDir: stagedDir(dataDir),
          ...(undo && { undo }),
        };
      });
    },

    cancelRollback: () => discardStaged(dataDir),
  };
}

export type Updater = ReturnType<typeof createUpdater>;
