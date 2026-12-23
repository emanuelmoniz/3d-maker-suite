import { cpSync, existsSync, lstatSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import {
  compareVersions,
  type InstallableRelease,
  type IntegrationAdapter,
  installable,
  type Release,
  type SlicerInstallStatus,
  type SlicerRelease,
  type SlicerSystem,
  slicingSupported,
  workerConfigSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import {
  cleanPartials,
  InstallError,
  installSlicer,
  PHASE_ERRORS,
  removeSlicer,
  smokeTest,
  systemInfo,
} from "@3d-maker-suite/host";
import { and, eq, isNull } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { raise } from "../alerts/evaluate.ts";
import { HttpError } from "../errors.ts";
import { success } from "../lib/logSink.ts";
import { readPreferences } from "../lib/preferences.ts";
import { fetchReleases, repoReleasesUrl } from "../updates/updates.ts";
import { libraryDir, mergeUserPresets, type SavedBy } from "./presetLibrary.ts";
import { programExists } from "./slicerProgram.ts";

// Server integrations download their slicer from the vendor's GitHub releases (ADR-0013):
// <dataDir>/slicers/<integrationId>/<version>/ holds the program (packages/host installs it),
// config/system points at its presets and config/user keeps the user presets of an imported zip
// (on a hub, it points at the preset library, ADR-0017).

const { alerts, devices, integrations } = schema;
const RELEASES_TTL_MS = 60 * 60_000; // GitHub allows 60 unauthenticated requests an hour

const idle = (): SlicerInstallStatus => ({
  state: "idle",
  phase: null,
  tag: null,
  received: 0,
  total: 0,
  error: null,
  detail: null,
  startedAt: null,
  finishedAt: null,
});

/** The server and worker slicers of a slicer library (e.g. Bambu Studio (server) for "bambu-studio"). */
const managedOf = (db: Db, adapters: IntegrationAdapter[], library?: string) =>
  db
    .select()
    .from(integrations)
    .all()
    .flatMap((row) => {
      const adapter = adapters.find((a) => a.id === row.adapterId);
      return adapter?.managed && (!library || adapter.library?.id === library)
        ? [{ row, adapter, managed: adapter.managed }]
        : [];
    });

/**
 * The server and worker slicers whose `config/user` a zip of `library` fills (see `keepPresets`):
 * none on a hub, where the library's folder holds the user presets.
 */
export const zipFilled = (db: Db, adapters: IntegrationAdapter[], library: string) =>
  readPreferences(db).hubEnabled ? [] : managedOf(db, adapters, library).map((m) => m.row.id);

/** A worker's device's system (`X-Connector-System`); null before it reported one. */
export function workerSystem(db: Db, row: typeof integrations.$inferSelect) {
  const deviceId = workerConfigSchema.safeParse(row.config).data?.deviceId;
  return deviceId
    ? (db.select({ system: devices.system }).from(devices).where(eq(devices.id, deviceId)).get()
        ?.system ?? null)
    : null;
}

/**
 * Hub only (ADR-0017): every server and worker slicer's `config/user` becomes a junction to its
 * library's folder. A real folder there (a zip kept before 0090) is merged into the library first.
 */
export function linkLibraries(db: Db, dataDir: string, adapters: IntegrationAdapter[]) {
  if (!dataDir) return;
  for (const { row, adapter } of managedOf(db, adapters)) {
    if (!adapter.library) continue;
    const config = join(dataDir, "slicers", row.id, "config");
    const user = join(config, "user");
    const target = libraryDir(dataDir, adapter.library.id);
    mkdirSync(target, { recursive: true });
    const st = lstatSync(user, { throwIfNoEntry: false });
    if (st?.isSymbolicLink()) continue;
    if (st) {
      mergeUserPresets(db, dataDir, adapter.library.id, user);
      rmSync(user, { recursive: true, force: true });
    }
    mkdirSync(config, { recursive: true });
    symlinkSync(target, user, "junction");
  }
}

/**
 * A slicer zip's presets go to every server and worker slicer of its library, in
 * `<dataDir>/slicers/<integrationId>/config`, so slicing finds them; installed or not yet. A server
 * slicer takes its user presets (`<root>/user`; its system ones are its install's). A worker takes
 * the whole config, system and user, since the hub slices its presets for it (ADR-0014). With the
 * hub on, user presets merge into the library instead (ADR-0017), which both read through `linkLibraries`.
 */
export function keepPresets(
  db: Db,
  dataDir: string,
  adapters: IntegrationAdapter[],
  library: string,
  root: string,
  by: SavedBy = {},
) {
  if (!dataDir) return;
  const hub = readPreferences(db).hubEnabled;
  if (hub) {
    // Older folders first, so the zip's content is the newest version.
    linkLibraries(db, dataDir, adapters);
    mergeUserPresets(db, dataDir, library, join(root, "user"), by);
  }
  for (const { row, adapter } of managedOf(db, adapters, library)) {
    const config = join(dataDir, "slicers", row.id, "config");
    const parts = (adapter.kind === "worker" ? ["system", "user"] : ["user"]).filter(
      (p) => !hub || p !== "user",
    );
    for (const part of parts) {
      if (!existsSync(join(root, part))) continue;
      rmSync(join(config, part), { recursive: true, force: true });
      cpSync(join(root, part), join(config, part), { recursive: true });
    }
    if (adapter.kind === "worker" && existsSync(join(config, "system")))
      db.update(integrations)
        .set({ slicerConfigDir: config, updatedAt: new Date().toISOString() })
        .where(eq(integrations.id, row.id))
        .run();
  }
}

/**
 * At start (6.3.0 Step 8i): a worker's presets folder is always its own in this data folder
 * (`keepPresets`, `deviceCatalog.receive`), so a row naming another one came with a restore or a move.
 * A zip's copy is in the backup; a source device's copy is sent again on sync.
 */
export function repointWorkers(db: Db, dataDir: string, adapters: IntegrationAdapter[]) {
  if (!dataDir) return;
  for (const { row, adapter } of managedOf(db, adapters)) {
    const own = join(dataDir, "slicers", row.id, "config");
    if (adapter.kind === "worker" && row.slicerConfigDir && row.slicerConfigDir !== own)
      db.update(integrations)
        .set({ slicerConfigDir: own, updatedAt: new Date().toISOString() })
        .where(eq(integrations.id, row.id))
        .run();
  }
}

export function createSlicerInstaller(
  db: Db,
  dataDir: string,
  adapters: IntegrationAdapter[],
  log: FastifyBaseLogger,
  {
    releases: fetchAll = fetchReleases,
    download = fetch,
    smoke = smokeTest,
    system = systemInfo(),
    onInstalled = () => {},
  }: {
    releases?: (url: string) => Promise<Release[]>;
    download?: typeof fetch;
    smoke?: (exe: string) => Promise<unknown>;
    system?: SlicerSystem;
    /** After a version replaced the old one (its slices are then outdated). */
    onInstalled?: (id: string) => void;
  } = {},
) {
  const root = join(dataDir, "slicers");
  const dirOf = (id: string) => join(root, id);
  const cache = new Map<string, { at: number; list: Release[] }>();
  // ponytail: one install at a time, server-wide; they're 0.5 GB each.
  let job: SlicerInstallStatus & { id: string | null } = { ...idle(), id: null };

  const managedRow = (id: string) => {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    if (!row) throw new HttpError(404, "not_found", "Integration not found");
    const adapter = adapters.find((a) => a.id === row.adapterId);
    if (!adapter?.managed)
      throw new HttpError(400, "not_managed", "This integration has no managed slicer");
    return { row, adapter, managed: adapter.managed };
  };
  const running = () => job.state === "running";
  const busy = () => {
    if (running()) throw new HttpError(409, "install_running", "A slicer install is running");
  };

  /** The system a slicer runs on: the server's, or a worker's device's. */
  const systemOf = (id: string) => {
    const { row, adapter } = managedRow(id);
    return adapter.kind === "worker" ? workerSystem(db, row) : system;
  };

  async function list(id: string, pre: boolean): Promise<InstallableRelease[]> {
    const { managed } = managedRow(id);
    const sys = systemOf(id);
    if (!sys) return [];
    let hit = cache.get(managed.repo);
    if (!hit || Date.now() - hit.at > RELEASES_TTL_MS) {
      const all = await fetchAll(repoReleasesUrl(managed.repo)).catch((err) => {
        log.warn({ err, repo: managed.repo }, "slicer releases check failed");
        throw new HttpError(502, "fetch_failed", "Could not read the slicer's releases");
      });
      hit = { at: Date.now(), list: all };
      cache.set(managed.repo, hit);
    }
    return installable(hit.list, managed, sys, pre);
  }

  /** Resolves the integration's open alerts of `kind` whose version `stale` says is no news. */
  function resolveAlerts(
    id: string,
    stale: (version: string) => boolean,
    kind: "slicer_update" | "slicer_reinstall_failed" = "slicer_update",
  ) {
    const now = new Date().toISOString();
    for (const a of db
      .select({ id: alerts.id, context: alerts.context })
      .from(alerts)
      .where(and(eq(alerts.kind, kind), isNull(alerts.resolvedAt)))
      .all())
      if (a.context.integrationId === id && stale(String(a.context.version)))
        db.update(alerts).set({ resolvedAt: now, updatedAt: now }).where(eq(alerts.id, a.id)).run();
  }

  /** A version is in place: its update and reinstall alerts are done, its slices outdated. */
  function installed(id: string, version: string) {
    resolveAlerts(id, (v) => compareVersions(v, version) <= 0);
    resolveAlerts(id, () => true, "slicer_reinstall_failed");
    onInstalled(id);
  }

  async function run(id: string, rel: InstallableRelease) {
    const startedAt = Date.now();
    const { managed } = managedRow(id);
    const dir = dirOf(id);
    const version = rel.tag.replace(/^v/i, "");
    try {
      const exe = await installSlicer(
        dir,
        { version, asset: rel.asset, exe: managed.exe(system.platform) },
        {
          download,
          smoke,
          keep: ["config"],
          onProgress: (p) => Object.assign(job, p),
        },
      );
      const config = join(dir, "config");
      const systemLink = join(config, "system");
      mkdirSync(config, { recursive: true });
      rmSync(systemLink, { recursive: true, force: true }); // the link only, never its target
      symlinkSync(join(dir, version, managed.profiles(system.platform)), systemLink, "junction");
      if (readPreferences(db).hubEnabled) linkLibraries(db, dataDir, adapters);
      db.update(integrations)
        .set({
          slicerPath: exe,
          slicerConfigDir: config,
          slicerVersion: version,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(integrations.id, id))
        .run();
      Object.assign(job, { state: "done", phase: null, finishedAt: new Date().toISOString() });
      installed(id, version);
      success(
        log,
        { integrationId: id, tag: rel.tag, ms: Date.now() - startedAt },
        "slicer installed",
      );
    } catch (err) {
      log.error({ err, integrationId: id, tag: rel.tag }, "slicer install failed");
      const e =
        err instanceof InstallError
          ? err
          : new InstallError(PHASE_ERRORS[job.phase ?? "download"], String((err as Error).message));
      Object.assign(job, {
        state: "failed",
        error: e.code,
        detail: e.detail ?? null,
        phase: null,
        finishedAt: new Date().toISOString(),
      });
    }
  }

  /** Takes the job; the caller checked `busy` after its last await. */
  function start(id: string, rel: InstallableRelease) {
    job = {
      ...idle(),
      id,
      state: "running",
      phase: "download",
      tag: rel.tag,
      total: rel.asset.size,
      startedAt: new Date().toISOString(),
    };
    return run(id, rel);
  }

  if (dataDir) cleanPartials(root);

  return {
    /**
     * The daily check: a newer release of an installed slicer (pre-releases only when one is
     * installed, as the card's Update) raises one alert per version; older ones resolve.
     */
    async check() {
      for (const { row } of managedOf(db, adapters)) {
        const installed = row.slicerVersion;
        if (!installed) {
          resolveAlerts(row.id, () => true);
          continue;
        }
        const newest = await list(row.id, installed.includes("-")).then(
          (l) => l[0],
          () => null, // logged by `list`; its alerts stay as they are
        );
        if (newest === null) continue;
        const version = newest?.tag.replace(/^v/i, "");
        resolveAlerts(row.id, (v) => v !== version);
        if (version && compareVersions(version, installed) > 0)
          raise(db, {
            kind: "slicer_update",
            severity: "success",
            module: "integrations",
            task: `slicer:${row.id}`,
            entityType: "integration",
            entityId: `${row.id}:${version}`,
            context: { integrationId: row.id, adapterId: row.adapterId, version },
          });
      }
    },

    /** Its installable releases (a worker's: for its device), newest first, with their assets. */
    installable: list,
    systemOf,
    installed,
    resolveAlerts,

    /** Installable releases of this integration's slicer, newest first. */
    releases: async (id: string, pre: boolean): Promise<SlicerRelease[]> =>
      (await list(id, pre)).map((r) => ({
        tag: r.tag,
        prerelease: r.prerelease,
        url: r.url,
        size: r.asset.size,
      })),

    status: (id: string): SlicerInstallStatus => {
      const { id: owner, ...s } = job;
      return owner === id ? s : idle();
    },

    /** This server can run a managed slicer (not Linux ARM, ADR-0024). */
    supported: slicingSupported(system),

    /** Starts the job and returns at once; poll `status`. */
    install: async (id: string, tag: string) => {
      busy();
      const { adapter } = managedRow(id);
      if (adapter.kind !== "worker" && !slicingSupported(system))
        throw new HttpError(
          409,
          "slicing_unsupported",
          "This server can't slice: Bambu Studio and OrcaSlicer have no build for Linux on ARM",
        );
      const rel = (await list(id, true)).find((r) => r.tag === tag);
      if (!rel) throw new HttpError(404, "unknown_release", "No such release for this system");
      busy(); // the list may have taken a while
      void start(id, rel);
      const { id: _, ...s } = job;
      return s;
    },

    /**
     * At start (6.3.0 Step 8b): a server slicer installed from the app whose program is missing here
     * (slicers stay out of a backup, so after a restore or a move) is installed again, same version,
     * one at a time. One that can't be raises an alert. Nothing on a system that can't slice: its
     * card says why.
     */
    async reinstallMissing() {
      if (!slicingSupported(system)) return;
      for (const { row, adapter } of managedOf(db, adapters)) {
        const version = row.slicerVersion;
        if (adapter.kind === "worker" || !version || programExists(row)) continue;
        const rel = await list(row.id, true).then(
          (l) => l.find((r) => r.tag.replace(/^v/i, "") === version),
          () => undefined, // logged by `list`
        );
        if (running()) continue; // someone installs one now
        if (rel) {
          await start(row.id, rel);
          if (job.state === "done") continue;
        }
        raise(db, {
          kind: "slicer_reinstall_failed",
          severity: "error",
          module: "integrations",
          task: `slicer:${row.id}`,
          entityType: "integration",
          entityId: `${row.id}:${version}`,
          context: { integrationId: row.id, adapterId: row.adapterId, version },
        });
      }
    },

    /**
     * Deletes the slicer; `forget` (Remove, not integration delete) also clears the row and keeps
     * the user presets for the next install.
     */
    remove: (id: string, forget = true) => {
      if (job.id === id) busy();
      const dir = dirOf(id);
      resolveAlerts(id, () => true);
      resolveAlerts(id, () => true, "slicer_reinstall_failed");
      if (!forget) rmSync(dir, { recursive: true, force: true });
      else {
        removeSlicer(dir, ["config"]);
        rmSync(join(dir, "config", "system"), { recursive: true, force: true }); // the link only
      }
      if (forget)
        db.update(integrations)
          .set({
            slicerPath: null,
            slicerConfigDir: null,
            slicerVersion: null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(integrations.id, id))
          .run();
    },
  };
}

export type SlicerInstaller = ReturnType<typeof createSlicerInstaller>;
