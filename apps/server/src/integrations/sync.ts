import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  accountConfigOf,
  autoDecisions,
  defaultPolicy,
  type ExternalPrint,
  type ExternalPrinter,
  externalPrinterSchema,
  externalPrintSchema,
  fillGrams,
  type GramTotal,
  type ImportApplyDecision,
  type ImportGone,
  type ImportPreviewRow,
  type IntegrationAdapter,
  IntegrationError,
  type IntegrationErrorCode,
  type IntegrationInstance,
  isAction,
  isSlicerKind,
  isUserPresetType,
  type LibrarySpool,
  librarySpoolSchema,
  type MergePolicy,
  matchPrint,
  mergeOf,
  NO_PROJECT,
  printsLineOf,
  REVIEWED_TYPES,
  type ReviewedType,
  SLICER_PRESET_TYPES,
  type SyncFrequency,
  type SyncLogEntry,
  type SyncMerge,
  type SyncPolicy,
  type SyncRequest,
  type SyncResult,
  type SyncRun,
  type SyncTrigger,
  type SyncType,
  slotOutcome,
  spoolFilament,
  type TestResult,
  type TrackedPrint,
  type TypeSyncResult,
  USER_PRESET_ENTITY,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { presetFileName } from "@3d-maker-suite/host";
import { Cron } from "croner";
import { and, asc, desc, eq, isNull, like, notInArray, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { raise } from "../alerts/evaluate.ts";
import { HttpError } from "../errors.ts";
import { fillCodeWeights } from "../import/filamentColors.ts";
import { missingPresetCodes, storePresetCodes } from "../import/filamentPresets.ts";
import { freedRows, goneRows, isPresetKind, PRESET_KINDS } from "../import/gone.ts";
import { createReview, type Stored, untracked } from "../import/review.ts";
import type { Rights } from "../lib/auth.ts";
import { clearDeleted } from "../lib/catalog.ts";
import { deleteItem } from "../lib/dependents.ts";
import { NORMAL, success } from "../lib/logSink.ts";
import { readPreferences } from "../lib/preferences.ts";
import { bookOrLink, learnTag } from "../lib/prints.ts";
import { linkPrints, projectMatcher } from "../projects/linkPrints.ts";
import { avatar, dropAvatar, fetchImage } from "./avatar.ts";
import {
  activeCapabilities,
  capableRow,
  catalogDir,
  policyOf,
  raisesSeverity,
  slicerCatalogType,
  slicerConfigDir,
  slicerFileType,
  switchedOn,
  working,
} from "./capabilities.ts";
import { filamentCatalogRows, isFilamentCatalogType } from "./catalogRows.ts";
import { catalogCards, catalogSource } from "./catalogSource.ts";
import { deleteCloudCopy, fetchCloudPresets, placeCloudPresets } from "./cloudPresets.ts";
import type { FilamentCopies } from "./filamentCopy.ts";
import { libraryOf } from "./imports.ts";
import { linkLibraries } from "./managedSlicer.ts";
import { bridgeable, type SourceBridge } from "./sourceBridge.ts";

/** What the syncer needs of the printer bridge (`Pick` is a core type here). */
type SyncBridge = { instance: SourceBridge["instance"]; online: SourceBridge["online"] };

import { mergeUserPresets, userPresetFiles } from "./presetLibrary.ts";
import { ownRows, releaseRoute } from "./presetRoutes.ts";
import { linkSourcePrinters, sourceConfig } from "./printerSources.ts";
import { secretStore } from "./secrets.ts";
import {
  activeSpools,
  type LibraryType,
  libraryRows,
  loadedSpools,
  printerRows,
  printRows,
  repairGreySpools,
  reviewLevels,
  spoolHistory,
  spoolRows,
} from "./sourceRows.ts";

const {
  deletedSources,
  importSnapshots,
  integrations,
  prints,
  printFilamentUsages,
  syncPolicies,
  syncRuns,
} = schema;

/** The dates a prints read is limited to; none = since the last run. */
type Range = { from?: string; to?: string };

/** A confirmed review: the rows it showed and what the user decided for them. */
export type Pick = {
  stored: Stored;
  decisions: ImportApplyDecision[];
  /** New rows the person chose to skip: remembered (`deleted_sources`). */
  skipped?: number[];
  policy: MergePolicy;
  /** The backup taken before the confirm. */
  backup: string;
};

const REVIEWED = new Set<string>(REVIEWED_TYPES);
/** How a run with nobody watching writes: `review` writes like `overwrite`, as its changes wait. */
const runPolicy = (type: string, merge: SyncMerge) => {
  const m = mergeOf(type, merge);
  return m === "keepEdits" || m === "fill" ? m : "overwrite";
};
// ponytail: re-fetch a 7-day window so prints that finished after the last run aren't missed;
// insert-only dedupe makes the overlap free. Widen if a vendor reports later than that.
const OVERLAP_MS = 7 * 24 * 3600 * 1000;
const TIMEOUT_MS = 5 * 60 * 1000;
const KEEP_RUNS = 200;
// Lines per run log; the rest is counted in one `truncated` line (ADR-0008).
const MAX_LOG = 200;
// ponytail: a row's name for the log is its title or name column; per-entity labels if one shows blank.
const labelOf = (v: Record<string, unknown>) => {
  // A spool is named by its filament and colour ("Bambu Lab PLA Silk Green").
  const spool = () =>
    [spoolFilament({ ...v, material: String(v.material ?? "") }), v.colorName ?? v.colorHex]
      .filter(Boolean)
      .join(" ");
  const s = "colorHex" in v ? spool() : String(v.title ?? v.name ?? v.model ?? "");
  return s ? { label: s } : {};
};
/** A row waiting for a person, for a run's log. */
const leftEntry = (r: ImportPreviewRow): SyncLogEntry => ({
  event: "left",
  ...labelOf(r.values),
  reason: Object.values(r.refs ?? {}).some((v) => !v)
    ? "pick"
    : r.refsUnsure?.length
      ? "unsure"
      : "review",
});
/** A catalog row whose preset is gone from the slicer, for a run's log. */
const goneEntry = (g: { label: string }): SyncLogEntry => ({
  event: "left",
  label: g.label,
  reason: "removed",
});
/** Gone rows in use: asked again once free (`checkFreed`). */
const inUse = (gone: ImportGone[]) => gone.filter((g) => g.dependents.length).map((g) => g.id);
// The scheduler ticks every minute (main.ts). An `auto` type with a time set runs at its
// `schedulePattern`; without one, when its frequency has passed since the last run.
// ponytail: "1M" is 30 days, not a calendar month.
const FREQUENCY_MS: Record<SyncFrequency, number> = {
  "15m": 15 * 60 * 1000,
  "1h": 3600 * 1000,
  "1d": 24 * 3600 * 1000,
  "1w": 7 * 24 * 3600 * 1000,
  "1M": 30 * 24 * 3600 * 1000,
};
// Cron fires a little after its slot, so a run isn't "early" by a few seconds of jitter.
const DUE_SLACK_MS = 60 * 1000;
// Scheduled runs skip errors only the user can fix, and back off after rate limits / blocks.
const NEEDS_USER = new Set(["auth_required", "auth_expired", "login_failed", "code_invalid"]);
const BACK_OFF = new Set(["rate_limited", "blocked"]);
// ponytail: fixed 1 h pause after a rate limit; make it exponential if vendors keep throttling.
const BACK_OFF_MS = 3600 * 1000;
// Any other failure is retried after this, not on every tick.
const RETRY_MS = 15 * 60 * 1000;

// Not `Pick<>`: this file's `Pick` is a confirmed review.
type At = { [K in "atMinute" | "atHour" | "atWeekday" | "atDay"]: SyncPolicy[K] };

/**
 * The croner pattern (server local time) an `auto` type runs at, or null when none of the fields
 * its frequency uses is set. A missing one is minute 0, hour 0, Monday, the 1st.
 */
export function schedulePattern(frequency: SyncFrequency, at: At): string | null {
  const { atMinute: m, atHour: h, atWeekday: wd, atDay: d } = at;
  const [used, pattern] =
    frequency === "15m"
      ? [[m], `${(m ?? 0) % 15}/15 * * * *`]
      : frequency === "1h"
        ? [[m], `${m ?? 0} * * * *`]
        : frequency === "1d"
          ? [[h, m], `${m ?? 0} ${h ?? 0} * * *`]
          : frequency === "1w"
            ? [[wd, h], `0 ${h ?? 0} * * ${wd ?? 1}`]
            : [[d, h], `0 ${h ?? 0} ${d ?? 1} * *`];
  return used.some((v) => v != null) ? pattern : null;
}

/** Is a type due: never ran, its next slot after the last run has come, or (no time set) its frequency has passed. */
export function isDue(
  p: At & { frequency: SyncFrequency; lastRunAt: string | null },
  now = Date.now(),
) {
  if (!p.lastRunAt) return true;
  const pattern = schedulePattern(p.frequency, p);
  if (!pattern) return now - Date.parse(p.lastRunAt) >= FREQUENCY_MS[p.frequency] - DUE_SLACK_MS;
  const next = new Cron(pattern).nextRun(p.lastRunAt);
  return !!next && next.getTime() <= now;
}

/**
 * Runs adapters and stores what they return, through the review. Which rows a run takes and what
 * it does with a change to a row you have follow the type's `scope` and `merge`; prints are
 * insert-only.
 */
/**
 * The slice result of the project plate a print names: the project its title matches
 * (`projectMatcher`), the print's plate, or the only sliced one. Undefined when none is sure.
 */
export function plateTotals(db: Db, title: string, plate?: number): GramTotal[] | undefined {
  const projectId = projectMatcher(db)(title);
  if (!projectId) return undefined;
  const rows = db
    .select()
    .from(schema.projectSlicePlates)
    .where(eq(schema.projectSlicePlates.projectId, projectId))
    .all()
    .filter((r) => r.slicedFilaments && (plate == null || r.plate === plate));
  const [row] = rows;
  // Two files with the same plate, or no plate said and several sliced: not sure which it was.
  if (rows.length !== 1 || !row?.slicedFilaments) return undefined;
  // ponytail: the plate's slot n is the printer's slot n - 1, true until the AMS mapping moves it.
  return row.slicedFilaments.map((f) => ({ slot: f.slot - 1, grams: f.grams }));
}

export function createSyncer(
  db: Db,
  adapters: IntegrationAdapter[],
  key: Buffer,
  log: FastifyBaseLogger,
  /** Where model thumbnails are copied to; empty (tests) = none. */
  dataDir = "",
) {
  const running = new Set<string>();
  const review = createReview(db, dataDir);
  /** Printers reached through a connector (ADR-0015, LAN reach); set by the app (`useBridge`). */
  let bridge: SyncBridge | undefined;
  /** The filament databases' copies (Step 22); set by the app (`useCopies`). */
  let copies:
    | { current: FilamentCopies["current"]; refresh: FilamentCopies["refresh"] }
    | undefined;

  const rowOf = (id: string) => {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    if (!row) throw new HttpError(404, "not_found", "Integration not found");
    // A disabled account is switched off entirely: no sync, no test, no capabilities. A slicer
    // install's switch only takes it out of the hub's slicer's choices.
    if (
      !working(
        row,
        adapters.find((a) => a.id === row.adapterId),
      )
    )
      throw new HttpError(409, "integration_disabled", "Integration is disabled");
    return row;
  };

  const adapterOf = (row: ReturnType<typeof rowOf>) => {
    const adapter = adapters.find((a) => a.id === row.adapterId);
    // The adapter is gone (e.g. the mock flag is off): report it like any other failure.
    if (!adapter) throw new IntegrationError("unknown");
    return adapter;
  };

  const instanceFor = (row: ReturnType<typeof rowOf>, signal: AbortSignal) => {
    const adapter = adapterOf(row);
    const { deviceId } = row;
    if (deviceId && bridge && bridgeable(adapter))
      return bridge.instance({ ...row, deviceId }, adapter);
    if (!adapter.create) throw new HttpError(409, "capability_unavailable", "No account to reach");
    return adapter.create({
      config: adapter.configSchema.parse(sourceConfig(db, row, adapter)),
      secrets: secretStore(db, key, row.id),
      log: log.child({ integrationId: row.id, adapterId: row.adapterId }),
      signal,
    });
  };

  /**
   * Where a source keeps the settings of the prints it records (review level, track usage): its
   * `prints` policy, or, for a source with no print history (PrusaLink, OctoPrint), its
   * `printerStatus` one. A source with both reads `prints`.
   */
  const printsPolicy = (id: string) => {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    const caps = adapters.find((a) => a.id === row?.adapterId)?.capabilities ?? [];
    return policyOf(db, id, printsLineOf(caps) ?? "prints");
  };
  const levelsOf = (id: string) => reviewLevels(db, printsPolicy(id).reviewPolicy);

  const codeOf = (e: unknown): IntegrationErrorCode =>
    e instanceof IntegrationError ? e.code : "unknown";

  async function test(id: string): Promise<TestResult> {
    try {
      const instance = instanceFor(rowOf(id), AbortSignal.timeout(TIMEOUT_MS));
      const result = await instance.test();
      // A working account is read again, so its card shows who it is without waiting for a sync.
      if (result.ok) await refreshProfile(id, instance);
      return result;
    } catch (e) {
      if (e instanceof HttpError) throw e;
      return { ok: false, code: codeOf(e) };
    }
  }

  /**
   * Who the account is (ADR-0021), into its `config`. Best effort: a failed read keeps the last
   * values and never fails the caller.
   */
  async function refreshProfile(id: string, instance?: IntegrationInstance) {
    try {
      const row = rowOf(id);
      const read = instance ?? instanceFor(row, AbortSignal.timeout(TIMEOUT_MS));
      if (!read.profile) return;
      const { email, name, avatarUrl } = await read.profile();
      const photoChanged = avatarUrl !== accountConfigOf(row.config).avatarUrl;
      if (photoChanged) dropAvatar(dataDir, id);
      db.update(integrations)
        .set({
          config: { ...(row.config as object), email, name, avatarUrl },
          // The photo's URL in the browser carries it, so a new photo isn't served from its cache.
          ...(photoChanged && { updatedAt: new Date().toISOString() }),
        })
        .where(eq(integrations.id, id))
        .run();
    } catch (e) {
      log.warn({ integrationId: id, code: codeOf(e) }, "account profile not read");
    }
  }

  /** The account's photo: cached, else fetched by the server. */
  const avatarOf = (id: string) => {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    if (!row) throw new HttpError(404, "not_found", "Integration not found");
    return avatar(dataDir, id, accountConfigOf(row.config).avatarUrl).catch(() => undefined);
  };

  /**
   * A filament database (ADR-0029): its adapter ships a catalog, or its instance fetches one. Its
   * Catalog lines are read from the copy the server keeps, not from a slicer's folder.
   */
  function filamentDatabase(row: ReturnType<typeof rowOf>, instance?: IntegrationInstance) {
    const adapter = adapterOf(row);
    if (adapter.bundledCatalog) return true;
    if (!adapter.create) return false;
    try {
      return !!(instance ?? instanceFor(row, AbortSignal.timeout(TIMEOUT_MS))).filamentCatalog;
    } catch {
      return false;
    }
  }

  /**
   * What each brand's snapshot of this source says of its logo: `set` once a run fetched it,
   * `none` once you removed that one (so it is never fetched again).
   */
  const logoMarksOf = (id: string) =>
    new Map(
      db
        .select({ rowId: importSnapshots.rowId, values: importSnapshots.values })
        .from(importSnapshots)
        .where(
          and(eq(importSnapshots.integrationId, id), eq(importSnapshots.entity, "filamentBrands")),
        )
        .all()
        .flatMap((s) => (typeof s.values.logo === "string" ? [[s.rowId, s.values.logo]] : [])),
    );

  /** Keeps a brand's logo mark in its snapshot of this source, whatever the write left there. */
  function markLogo(id: string, brandId: string, name: string, logo: string) {
    const key = and(
      eq(importSnapshots.integrationId, id),
      eq(importSnapshots.entity, "filamentBrands"),
      eq(importSnapshots.rowId, brandId),
    );
    const cur = db.select().from(importSnapshots).where(key).get();
    if (cur?.values.logo === logo) return;
    const values = { ...(cur?.values ?? { name }), logo };
    db.insert(importSnapshots)
      .values({ integrationId: id, entity: "filamentBrands", rowId: brandId, values })
      .onConflictDoUpdate({
        target: [importSnapshots.integrationId, importSnapshots.entity, importSnapshots.rowId],
        set: { values },
      })
      .run();
  }

  /**
   * After a filament database's brands run: each brand of it with no logo gets the database's one
   * (`fetchImage`), saved as the brand form's upload saves it. A logo you uploaded is kept, and one
   * you removed is never fetched again. A failed download is a warning, never a failed run.
   */
  async function brandLogos(id: string, stored: Stored, marks: Map<string, string>) {
    if (!dataDir) return;
    const { filamentBrands } = schema;
    const byName = new Map(
      db
        .select()
        .from(filamentBrands)
        .all()
        .map((b) => [b.name.trim().toLowerCase(), b]),
    );
    for (const r of stored.rows) {
      const name = String(r.raw.name ?? "");
      const brand = byName.get(name.trim().toLowerCase());
      const url = typeof r.raw.logo === "string" ? r.raw.logo : null;
      if (!brand || !url) continue;
      const mark = marks.get(brand.id);
      if (brand.logoPath) {
        if (mark) markLogo(id, brand.id, name, mark);
        continue;
      }
      // Fetched by a run before and gone now: you removed it.
      if (mark) {
        markLogo(id, brand.id, name, "none");
        continue;
      }
      try {
        // SVG is never fetched: it is served from the app's own origin and could carry script.
        const image = /\.svg(\?|#|$)/i.test(url) ? undefined : await fetchImage(url);
        if (!image) {
          log.warn({ integrationId: id, brandId: brand.id }, "brand logo not an image; skipped");
          continue;
        }
        const path = `filament-brands/${brand.id}.${image.ext}`;
        mkdirSync(join(dataDir, "filament-brands"), { recursive: true });
        writeFileSync(join(dataDir, path), image.body);
        db.update(filamentBrands)
          .set({ logoPath: path })
          .where(eq(filamentBrands.id, brand.id))
          .run();
        markLogo(id, brand.id, name, "set");
      } catch (e) {
        log.warn(
          { integrationId: id, brandId: brand.id, err: (e as Error).name },
          "brand logo not read",
        );
      }
    }
  }

  /**
   * One run syncs one type. A `from`/`to` range (prints only) re-reads that window instead of
   * continuing from the cursor, and never moves it. Reviewed types apply what `pick` decided, or
   * without one only the rows that need no decision; the rest is counted as pending. Prints with
   * no `pick` are automatic: every new one is written (`writeAutomatic`), and nothing is pending.
   */
  async function run(
    id: string,
    trigger: SyncTrigger,
    req: SyncRequest,
    pick?: Pick,
  ): Promise<SyncResult> {
    const row = rowOf(id);
    const { type } = req;
    const adapter = adapters.find((a) => a.id === row.adapterId);
    if (!(adapter && switchedOn(db, row, adapter, type)))
      throw new HttpError(409, "capability_unavailable", `Integration doesn't sync "${type}"`);
    if (running.has(id)) throw new HttpError(409, "sync_running", "A sync is already running");
    running.add(id);
    const startedAt = new Date().toISOString();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let pending = 0;
    // A slicer's presets gone from it: set by a run nobody confirmed (ADR-0019).
    let gone: ImportGone[] | undefined;
    let errorCode: IntegrationErrorCode | null = null;
    const runLog = log.child({ integrationId: id });
    runLog.info({ ...NORMAL, type, trigger }, "sync started");
    // What the run did, for its alert. Codes and row names only; raw errors go to `runLog`.
    const lines: SyncLogEntry[] = [];
    let cut = 0;
    const note = (e: SyncLogEntry) => {
      runLog.debug({ ...e }, `sync item ${e.event}`);
      return lines.length < MAX_LOG ? lines.push(e) : cut++;
    };
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      // Only an account has an instance; a local source is read from its folder.
      const instance = adapter.create && instanceFor(row, signal);
      if (instance) await refreshProfile(id, instance);
      const ranged = !!(req.from || req.to);
      // A filament database's sync is when its copy is renewed; offline, the run goes on with the
      // copy it has (a refresh never throws).
      const database = isFilamentCatalogType(type) && filamentDatabase(row, instance);
      if (database && !pick) await copies?.refresh(id);
      // A brand's logo marks (`brandLogos`), read before the write renews its snapshot.
      const logoMarks = database && type === "filamentBrands" ? logoMarksOf(id) : undefined;
      // An account's user presets: copied for slicing, and gone ones counted like a slicer's.
      const cloud =
        isUserPresetType(type) && instance?.userPresets
          ? { type, library: instance.userPresets.library }
          : undefined;

      if (REVIEWED.has(type)) {
        const offer = async () => {
          const rows = await offered(row, type as ReviewedType, instance, req, signal);
          // A run with nobody watching follows the policy; a confirmed review decided already.
          return policyOf(db, id, type).trackUsage ? rows : untracked(rows);
        };
        const stored = pick?.stored ?? (await offer());
        if (cloud) await placeCloudPresets(db, dataDir, adapters, row, cloud, note);
        // A run with nobody watching writes changes the way the type's `merge` says; under
        // `review` it writes none (they wait), so the policy only matters for new rows.
        const done =
          type === "prints" && !pick
            ? writeAutomatic(stored)
            : review.write(
                stored,
                pick?.decisions ?? autoDecisions(review.preview(stored).rows),
                pick?.policy ?? runPolicy(type, policyOf(db, id, type).merge),
                pick?.backup ?? null,
                pick?.skipped,
              );
        ({ created, updated, pending } = done);
        for (const w of done.written) note({ event: w.event, ...labelOf(w.values) });
        for (const r of done.invalid) note({ event: "invalid", ...labelOf(r.values) });
        for (const r of done.left) note(leftEntry(r));
        if (logoMarks) await brandLogos(id, stored, logoMarks);
        // The sync log counts what was there already; rows left for review are not "skipped".
        skipped = Math.max(0, done.skipped - pending);
        // No run follows until the slicer's files change: what a review left out stays out, or its
        // alert would never close.
        if (pick && slicerFileType(adapter, type)) pending = 0;
        // Never deleted by a run: each waits for a person, whatever the card's mode.
        if (!pick && (slicerFileType(adapter, type) || cloud)) {
          gone = goneRows(db, review, stored);
          pending += gone.length;
          for (const g of gone) note(goneEntry(g));
        }
      }

      if (type === "prints") {
        rematch();
        linkPrints(db);
      }

      // Only a sync (scheduled or "Sync now") of prints without a range moves the cursor on. A
      // past-range run must not make the next one skip prints, and a confirmed review is an import,
      // not a sync: a print skipped there still comes in with the next sync (inside its overlap).
      const cursor = type === "prints" && !ranged && !pick ? startedAt : null;
      const done = {
        pending,
        ...(!pick && { lastRunAt: startedAt }),
        ...(cursor && { cursor }),
        ...(gone && { goneInUse: inUse(gone) }),
      };
      db.insert(syncPolicies)
        .values({ integrationId: id, type, ...defaultPolicy(type, adapter), ...done })
        .onConflictDoUpdate({ target: [syncPolicies.integrationId, syncPolicies.type], set: done })
        .run();
      db.update(integrations)
        .set({ status: "ok", lastSyncAt: startedAt, lastError: null })
        .where(eq(integrations.id, id))
        .run();
    } catch (e) {
      // Not set up (e.g. no slicer folder) is the caller's problem, not a failed run.
      if (e instanceof HttpError) throw e;
      // A run cut off by the timeout is a slow vendor, whatever the interrupted call threw.
      errorCode = signal.aborted ? "unreachable" : codeOf(e);
      // Only the code is stored; the raw error (possibly a vendor message) goes to the local log.
      runLog.error(
        { err: e, code: errorCode, type, trigger, ms: Date.now() - Date.parse(startedAt) },
        "sync failed",
      );
      note({ event: "failed", code: errorCode });
      db.update(integrations)
        .set({ status: "error", lastError: errorCode })
        .where(eq(integrations.id, id))
        .run();
    } finally {
      running.delete(id);
    }

    const previous = db
      .select({ status: syncRuns.status })
      .from(syncRuns)
      .where(and(eq(syncRuns.integrationId, id), eq(syncRuns.type, type)))
      .orderBy(desc(syncRuns.startedAt))
      .get();
    const saved = db
      .insert(syncRuns)
      .values({
        integrationId: id,
        trigger,
        type,
        rangeFrom: req.from ?? null,
        rangeTo: req.to ?? null,
        startedAt,
        finishedAt: new Date().toISOString(),
        status: errorCode ? "error" : "ok",
        errorCode,
        created,
        skipped,
        log: cut ? [...lines, { event: "truncated", count: cut }] : lines,
      })
      .returning()
      .get();
    if (!errorCode) {
      success(
        runLog,
        { type, trigger, created, updated, skipped, ms: Date.now() - Date.parse(startedAt) },
        "sync done",
      );
      // The sync works again: its open error alerts leave everyone's list (another type's stay).
      const now = new Date().toISOString();
      db.update(schema.alerts)
        .set({ resolvedAt: now, updatedAt: now })
        .where(
          and(
            eq(schema.alerts.kind, "sync_error"),
            eq(schema.alerts.task, `sync:${id}:${type}`),
            isNull(schema.alerts.resolvedAt),
          ),
        )
        .run();
    }
    // A sync's result is an alert; a confirmed review (`pick`) isn't, the person is looking at it.
    // A type that keeps failing alerts once, until a run goes through again.
    const severity = errorCode ? "error" : "success";
    if (!pick && raisesSeverity(policyOf(db, id, type), severity)) {
      const about = { integrationId: id, adapterId: row.adapterId, type };
      const context = errorCode
        ? previous?.status !== "error" && { ...about, code: errorCode }
        : created + updated > 0 && { ...about, created, updated };
      if (context)
        raise(db, {
          kind: errorCode ? "sync_error" : "sync_success",
          severity,
          module: "integrations",
          task: `sync:${id}:${type}`,
          entityType: "sync_run",
          entityId: saved.id,
          context,
          // A copy: runs get pruned, the alert stays until dismissed.
          detail: { runId: saved.id, log: saved.log },
        });
    }
    const keep = db
      .select({ id: syncRuns.id })
      .from(syncRuns)
      .where(eq(syncRuns.integrationId, id))
      .orderBy(desc(syncRuns.startedAt))
      .limit(KEEP_RUNS);
    db.delete(syncRuns)
      .where(and(eq(syncRuns.integrationId, id), notInArray(syncRuns.id, keep)))
      .run();
    return { ...(saved as SyncRun), updated, pending };
  }

  /**
   * Scheduled job: in every working integration (an account while enabled), each set-up type in `auto` mode whose frequency
   * has passed since its last successful run, one after another (see NEEDS_USER / BACK_OFF). What a
   * slicer's files feed has no schedule: see `checkCatalogs` and `checkUserPresets`.
   */
  async function runAll() {
    const rows = db
      .select()
      .from(integrations)
      .all()
      .filter((r) =>
        working(
          r,
          adapters.find((a) => a.id === r.adapterId),
        ),
      );
    for (const row of rows) await runDueRow(row);
  }

  /** One integration's due types, as the scheduled job runs them. */
  async function runDueRow(row: typeof integrations.$inferSelect) {
    const { id, lastError } = row;
    // Reached through a connector that is offline: nothing to read, and no error to keep. Its
    // connect runs what is due (`runDue`), the history it missed with it.
    if (row.deviceId && bridge && !bridge.online(row.deviceId)) return;
    if (lastError && NEEDS_USER.has(lastError)) return;
    if (lastError) {
      const latest = db
        .select({ startedAt: syncRuns.startedAt })
        .from(syncRuns)
        .where(eq(syncRuns.integrationId, id))
        .orderBy(desc(syncRuns.startedAt))
        .get();
      const wait = BACK_OFF.has(lastError) ? BACK_OFF_MS : RETRY_MS;
      // Unreachable because its connector was away isn't the vendor failing: try it at once.
      const away = !!row.deviceId && lastError === "unreachable";
      if (!away && latest && Date.now() - Date.parse(latest.startedAt) < wait) return;
    }
    const adapter = adapters.find((a) => a.id === row.adapterId);
    // Adapter order: printers come before the prints that point at them.
    for (const type of activeCapabilities(db, adapters, row)) {
      if (isAction(type) || slicerFileType(adapter, type)) continue;
      const p = policyOf(db, id, type);
      // A failed run leaves `lastRunAt` alone, so it is retried after RETRY_MS.
      if (p.mode !== "auto" || !isDue(p)) continue;
      // A manual run in progress (409) or a deleted row is fine to skip; failures are already stored.
      const done = await run(id, "scheduled", { type }).catch(() => null);
      // The vendor is failing: leave this integration's other types for a later tick.
      if (done?.errorCode) break;
    }
  }

  /**
   * A page's Sync: `types` now, due or not, in every working integration (oldest first) where the
   * type is set up, on `auto`, and `may` lets the caller sync it; types in adapter order (catalog:
   * brands before models before presets). A failed run skips the rest of its source's types, as
   * the scheduler does, but never the other sources.
   */
  async function runTypes(
    types: SyncType[],
    may: (integrationId: string, type: SyncType) => boolean,
  ): Promise<TypeSyncResult[]> {
    const wanted = new Set(types);
    const rows = db.select().from(integrations).orderBy(asc(integrations.createdAt)).all();
    const results: TypeSyncResult[] = [];
    for (const row of rows) {
      const { id } = row;
      if (
        !working(
          row,
          adapters.find((a) => a.id === row.adapterId),
        )
      )
        continue;
      const due = activeCapabilities(db, adapters, row).filter(
        (t): t is SyncType =>
          !isAction(t) &&
          wanted.has(t as SyncType) &&
          policyOf(db, id, t).mode === "auto" &&
          may(id, t as SyncType),
      );
      let failed: IntegrationErrorCode | null = null;
      for (const type of due) {
        const base = { integrationId: id, type, updated: 0, pending: 0 };
        if (failed) {
          results.push({ ...base, status: "skipped", code: failed });
          continue;
        }
        if (running.has(id)) {
          results.push({ ...base, status: "skipped", code: "sync_running" });
          continue;
        }
        try {
          const r = await run(id, "manual", { type });
          failed = r.errorCode;
          results.push(
            r.errorCode
              ? { ...base, status: "error", code: r.errorCode }
              : { ...base, status: "ok", updated: r.created + r.updated, pending: r.pending },
          );
        } catch (e) {
          // Switched off or removed meanwhile: nothing ran.
          if (!(e instanceof HttpError)) throw e;
          const code = e.code === "sync_running" ? "sync_running" : undefined;
          results.push({ ...base, status: "skipped", ...(code && { code }) });
        }
      }
    }
    return results;
  }

  /** Runs what is due of one working integration now (a connector came back). */
  async function runDue(id: string) {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    if (
      row &&
      working(
        row,
        adapters.find((a) => a.id === row.adapterId),
      )
    )
      await runDueRow(row);
  }

  /**
   * Rows wait for a person: their count, and the run that names them. In a transaction with what
   * marks the change as seen, or the alert would be lost for good.
   */
  function holdForReview(
    row: ReturnType<typeof rowOf>,
    type: SyncType,
    rows: ImportPreviewRow[],
    gone: ImportGone[],
    at: string,
  ) {
    const integrationId = row.id;
    const set = { pending: rows.length + gone.length, goneInUse: inUse(gone) };
    db.insert(syncPolicies)
      .values({ integrationId, type, ...defaultPolicy(type, adapterOf(row)), ...set })
      .onConflictDoUpdate({ target: [syncPolicies.integrationId, syncPolicies.type], set })
      .run();
    logLeft(integrationId, type, [...rows.map(leftEntry), ...gone.map(goneEntry)], at);
  }

  /** A run that only names rows left for a person, so the alert's detail lists them. */
  function logLeft(integrationId: string, type: SyncType, left: SyncLogEntry[], at: string) {
    if (!left.length) return;
    // The alert's detail comes from the latest run: without this, an older run's rows.
    const cut = left.length - MAX_LOG;
    db.insert(syncRuns)
      .values({
        integrationId,
        trigger: "scheduled",
        type,
        startedAt: at,
        finishedAt: at,
        status: "ok",
        log: [
          ...left.slice(0, MAX_LOG),
          ...(cut > 0 ? [{ event: "truncated" as const, count: cut }] : []),
        ],
      })
      .run();
  }

  /**
   * On the scheduler's tick and after a managed install (ADR-0019), when a slicer's system presets
   * changed: an `auto` type runs. A `manual` type imported from it before writes nothing and counts
   * what waits for a person, and `sync_pending` leads to the review. The first sight of a folder is
   * only recorded, and a type never imported stays silent: someone who only slices has nothing to
   * review.
   */
  /** Libraries read once since the start for filament ids (`missingPresetCodes`). */
  const codesRead = new Set<string>();
  async function checkCatalogs() {
    const rows = db.select().from(integrations).orderBy(asc(integrations.createdAt)).all();
    for (const row of rows) {
      const adapter = adapters.find((a) => a.id === row.adapterId);
      const lib = adapter?.library;
      const types = activeCapabilities(db, adapters, row).filter((t): t is LibraryType =>
        slicerCatalogType(adapter, t),
      );
      if (!lib || !adapter || !types.length) continue;
      // A library's catalog comes from its source (ADR-0020): this row's folder, or the copy a
      // source device sent into its cards row (deviceCatalog.ts).
      const source = catalogSource(db, adapters, lib.id);
      if (!source || catalogCards(db, adapters, lib.id)?.row.id !== row.id) continue;
      const dir =
        "integrationId" in source
          ? slicerConfigDir(row, adapter)
          : adapter.kind === "worker" && catalogDir(db, dataDir, row, adapter);
      if (!dir) continue;
      if (running.has(row.id)) continue;
      try {
        // Presets imported before their filament id was read (6.5.0 Step 12f) get it from one
        // read of the library, once per start: the fingerprint below only moves when it changes.
        if (
          types.includes("filamentPresets") &&
          !codesRead.has(lib.id) &&
          missingPresetCodes(db, lib.id)
        ) {
          codesRead.add(lib.id);
          storePresetCodes(db, await libraryRows(lib, dir, "filamentPresets", { dataDir }));
        }
        const now = await lib.catalogFingerprint?.(dir);
        if (!now || now === row.catalogFingerprint) continue;
        const seenBefore = row.catalogFingerprint ? types : [];
        const manual = seenBefore.filter((t) => policyOf(db, row.id, t).mode !== "auto");
        let failed = false;
        const waiting: { type: LibraryType; left: ImportPreviewRow[]; gone: ImportGone[] }[] = [];
        for (const type of seenBefore.filter((t) => !manual.includes(t))) {
          const stored = await offered(row, type);
          // Nothing to do logs nothing: the sync log only shows real changes. A preset gone from
          // the slicer only waits.
          if (!review.preview(stored).rows.some((r) => r.auto))
            waiting.push({ type, left: [], gone: goneRows(db, review, stored) });
          else if ((await run(row.id, "scheduled", { type })).errorCode) failed = true;
        }
        // The fingerprint stays, so the next check tries again.
        if (failed) continue;
        const imported = new Set(
          db
            .select({ entity: importSnapshots.entity })
            .from(importSnapshots)
            .where(eq(importSnapshots.integrationId, row.id))
            .all()
            .map((s) => s.entity),
        );
        for (const type of manual) {
          if (!imported.has(type)) continue;
          // ponytail: every new system row of a partly imported type counts, wanted or not; the
          // brand pick narrows it.
          const stored: Stored = {
            entity: type,
            ignoredHeaders: [],
            from: { kind: "integration", integrationId: row.id },
            dir,
            rows: await libraryRows(lib, dir, type, { dataDir, scope: "system" }),
          };
          if (type === "filamentPresets") storePresetCodes(db, stored.rows);
          const { rows: read } = review.preview(stored);
          const gone = goneRows(db, review, stored);
          // A user preset's row marks its type imported too: none of these rows being yours, the
          // system presets never were. Unless the update took every one away.
          const yours = read.some((r) => r.targetId);
          if (!yours && !gone.length) continue;
          waiting.push({ type, left: yours ? read.filter((r) => r.auto) : [], gone });
        }
        const at = new Date().toISOString();
        db.transaction(() => {
          for (const { type, left, gone } of waiting) holdForReview(row, type, left, gone, at);
          db.update(integrations)
            .set({ catalogFingerprint: now })
            .where(eq(integrations.id, row.id))
            .run();
        });
      } catch (err) {
        // The fingerprint stays, so the next check tries again.
        log.warn({ err, integrationId: row.id }, "catalog check failed");
      }
    }
  }

  /**
   * A preset you deleted from the catalog is wanted again once it's edited (ADR-0019). ponytail: by
   * file time, so a slicer rewriting a file with no edit brings the row back too, and it can be
   * deleted again. Comparing content would need the sha kept with the mark.
   */
  function clearEdited(library: string, files: ReturnType<typeof userPresetFiles>) {
    const prefix = `${library}:user/`;
    const marks = db
      .select()
      .from(deletedSources)
      .where(like(deletedSources.source, `${prefix}%`))
      .all();
    for (const m of marks) {
      const name = presetFileName(m.source.slice(prefix.length));
      const kind = isPresetKind(m.entity) && PRESET_KINDS[m.entity];
      const file = files.find((f) => f.kind === kind && f.file === name);
      if (file && file.mtimeMs > Date.parse(m.deletedAt)) clearDeleted(db, m.entity, m.source);
    }
  }

  /**
   * Each slicer folder's user presets, per kind, follow their card when a file changes (ADR-0019):
   * `auto` runs it, and what needs a person waits; `manual` writes nothing and everything waits. Only
   * the files' times and sizes are looked at until one changes, so it can run every minute. What was
   * last seen is the type's `cursor`.
   */
  async function scanUserPresets() {
    const hub = !!dataDir && readPreferences(db).hubEnabled;
    if (hub) linkLibraries(db, dataDir, adapters);
    const folders = new Set<string>();
    // Oldest first, and a row with system presets first (its own folder, or a source device's copy):
    // of the rows sharing the hub's library, one that can read them resolves the parents.
    const hasSystem = (row: typeof integrations.$inferSelect) => {
      const adapter = adapters.find((a) => a.id === row.adapterId);
      const dir = adapter && catalogDir(db, dataDir, row, adapter);
      return !!dir && existsSync(join(dir, "system"));
    };
    const rows = db
      .select()
      .from(integrations)
      .orderBy(asc(integrations.createdAt))
      .all()
      .sort((a, b) => Number(!hasSystem(a)) - Number(!hasSystem(b)));
    // The libraries a hub's managed slicer reads into the catalog: a route of their own.
    const readLibrary = new Set(
      rows.flatMap((row) => {
        const adapter = adapters.find((a) => a.id === row.adapterId);
        return hub &&
          adapter?.managed &&
          adapter.library &&
          activeCapabilities(db, adapters, row).some(isUserPresetType)
          ? [adapter.library.id]
          : [];
      }),
    );
    for (const row of rows) {
      const adapter = adapters.find((a) => a.id === row.adapterId);
      const lib = adapter?.library;
      const dir = adapter && catalogDir(db, dataDir, row, adapter);
      const types = activeCapabilities(db, adapters, row).filter(isUserPresetType);
      if (!lib || !dir || !types.length || running.has(row.id)) continue;
      const user = join(dir, "user");
      if (!existsSync(user)) continue;
      const folder = realpathSync(user);
      if (folders.has(folder)) continue;
      folders.add(folder);
      try {
        const files = userPresetFiles(user);
        const filesOf = (type: (typeof types)[number]) =>
          files.filter((f) => f.kind === PRESET_KINDS[USER_PRESET_ENTITY[type]]);
        const cursorOf = (type: (typeof types)[number]) =>
          filesOf(type)
            .map((f) => `${f.path}:${f.mtimeMs}:${f.size}`)
            .sort()
            .join(";");
        const seeAt = (type: (typeof types)[number], now: string) =>
          db
            .update(syncPolicies)
            .set({ cursor: now })
            .where(and(eq(syncPolicies.integrationId, row.id), eq(syncPolicies.type, type)))
            .run();
        // A hub PC's own slicer shares into the library, with no owner (ADR-0019). Where a managed
        // slicer reads the library, that is these presets' one route: one review, count and alert.
        if (hub && !adapter?.managed) {
          const due = types.filter((t) => cursorOf(t) !== (policyOf(db, row.id, t).cursor ?? ""));
          // The library's own check sees the change at the latest on the next tick.
          if (due.length) mergeUserPresets(db, dataDir, lib.id, user);
          if (readLibrary.has(lib.id)) {
            for (const t of due) seeAt(t, cursorOf(t));
            continue;
          }
        }
        for (const type of types) {
          const mine = filesOf(type);
          const now = cursorOf(type);
          const policy = policyOf(db, row.id, type);
          if (now === (policy.cursor ?? "")) continue;
          clearEdited(lib.id, mine);
          const stored = await offered(row, type);
          const left = review.preview(stored).rows.filter((r) => r.auto);
          const see = () => seeAt(type, now);
          // Nothing to do logs nothing: the sync log only shows real changes. A preset gone from
          // the slicer only waits.
          if (policy.mode === "auto" && left.length) {
            // A failed run keeps the cursor, so the next check tries again.
            if (!(await run(row.id, "scheduled", { type })).errorCode) see();
          } else {
            const gone = goneRows(db, review, stored);
            db.transaction(() => {
              holdForReview(row, type, left, gone, new Date().toISOString());
              see();
            });
          }
        }
      } catch (err) {
        // The cursor stays, so the next check tries again.
        log.warn({ err, integrationId: row.id }, "user presets check failed");
      }
    }
  }

  // One at a time: the scheduler's tick and a hub's saved preset can overlap.
  let userPresetsCheck = Promise.resolve();
  const checkUserPresets = () =>
    (userPresetsCheck = userPresetsCheck
      .then(scanUserPresets)
      .catch((err) => log.warn({ err }, "user presets check failed")));

  /**
   * On the scheduler's tick: a row gone from its slicer that was in use waits for a person again once
   * nothing uses it (ADR-0019). Only if nothing of its type waits: then it's counted already, or its
   * alert was ignored, and that doesn't ask again until the slicer's files change.
   */
  function checkFreed() {
    const held = db
      .select()
      .from(syncPolicies)
      .where(sql`json_array_length(${syncPolicies.goneInUse}) > 0`)
      .all();
    for (const p of held) {
      const entity = isUserPresetType(p.type) ? USER_PRESET_ENTITY[p.type] : p.type;
      if (!isPresetKind(entity)) continue;
      const row = db.select().from(integrations).where(eq(integrations.id, p.integrationId)).get();
      const adapter = adapters.find((a) => a.id === row?.adapterId);
      const dir = row && adapter ? catalogDir(db, dataDir, row, adapter) : null;
      const { still, free } = freedRows(db, entity, p.goneInUse, dir);
      const at = new Date().toISOString();
      const ask = !p.pending && free.length > 0;
      db.transaction(() => {
        db.update(syncPolicies)
          .set({ goneInUse: still, ...(ask && { pending: free.length }) })
          .where(
            and(eq(syncPolicies.integrationId, p.integrationId), eq(syncPolicies.type, p.type)),
          )
          .run();
        if (ask)
          logLeft(
            p.integrationId,
            p.type as SyncType,
            free.map((label) => goneEntry({ label })),
            at,
          );
      });
    }
  }

  /**
   * A person's Delete in the review of a row gone from its slicer (ADR-0019): read the slicer again,
   * and only a row still gone and free goes. One with your edits is archived instead, so the typed
   * value isn't lost. The caller takes the backup.
   */
  async function deleteGone(id: string, type: ReviewedType, rowId: string, user?: Rights) {
    const stored = await offer(id, type);
    const gone = goneRows(db, review, stored, user).find((g) => g.id === rowId);
    if (!gone || !isPresetKind(stored.entity))
      throw new HttpError(404, "not_found", "No row of a preset gone from the slicer");
    if (gone.dependents.length)
      throw new HttpError(409, "in_use", "Still used by other records", {
        dependents: gone.dependents,
      });
    const t = schema[stored.entity] as typeof schema.machinePresets;
    const source = db.select({ s: t.sourcePreset }).from(t).where(eq(t.id, rowId)).get()?.s;
    deleteItem(db, stored.entity, rowId, { user, dataDir });
    if (source) {
      releaseRoute(db, stored.entity, source);
      // An account's preset: its copy for slicing goes with the row, held or not.
      const row = rowOf(id);
      const [, library, name] = /^([^:]*):user\/(.+)$/.exec(source) ?? [];
      const adapter = adapters.find((a) => a.id === row.adapterId);
      const cloud = !!adapter && !isSlicerKind(adapter.kind);
      if (cloud && isUserPresetType(type) && library && name)
        deleteCloudCopy(db, dataDir, adapters, row, type, library, name);
    }
    // ponytail: one less waiting, whatever it was counted for; the next change in the slicer's
    // files counts afresh.
    const p = policyOf(db, id, type);
    db.update(syncPolicies)
      .set({
        pending: Math.max(p.pending - 1, 0),
        goneInUse: p.goneInUse.filter((g) => g !== rowId),
      })
      .where(and(eq(syncPolicies.integrationId, id), eq(syncPolicies.type, type)))
      .run();
    return { result: "deleted" as const };
  }

  /** The printers of one integration's account, read live; invalid ones are logged and left out. */
  async function readPrinters(id: string, instance: IntegrationInstance) {
    const out: ExternalPrinter[] = [];
    for (const raw of (await instance.printers?.listPrinters()) ?? []) {
      const p = externalPrinterSchema.safeParse(raw);
      if (p.success) out.push(p.data);
      else
        log.warn(
          { integrationId: id, debug: { issues: p.error.issues } },
          "invalid printer from adapter",
        );
    }
    return out;
  }

  /** The spools one integration keeps, read live; ids become `<adapterId>:<id>`. */
  const readSpools = async (
    row: ReturnType<typeof rowOf>,
    instance: IntegrationInstance,
  ): Promise<LibrarySpool[]> =>
    ((await instance.spools?.listSpools()) ?? []).map((s) =>
      librarySpoolSchema.parse({ ...s, spoolId: `${row.adapterId}:${s.spoolId}` }),
    );

  /**
   * The vendor's prints in the range, or since the last run (minus an overlap) without one.
   * A review without a range reads the whole history but keeps only prints never imported (left
   * for review, skipped, or missed): nothing already done shows up again. A review with a range
   * shows every print in it, imported or not.
   * A print already imported only gets a plate that was never known, and its model's name for a
   * title that is still the process preset's.
   */
  async function readPrints(
    id: string,
    instance: IntegrationInstance,
    range: Range,
    signal: AbortSignal,
    review = false,
  ): Promise<ExternalPrint[]> {
    if (!instance.printHistory) return [];
    const last = policyOf(db, id, "prints").cursor;
    const since =
      range.from || range.to
        ? range.from
        : last && !review
          ? new Date(Date.parse(last) - OVERLAP_MS).toISOString()
          : undefined;
    // ponytail: a review pages through the whole history; fine for a person's print count.
    const until = range.to;
    const out: ExternalPrint[] = [];
    let cursor: string | undefined;
    do {
      signal.throwIfAborted();
      const page = await instance.printHistory.listPrints({ since, until, cursor });
      // An adapter stuck on one page would re-read it until the timeout; stop at once instead.
      if (page.nextCursor && page.nextCursor === cursor) throw new IntegrationError("api_changed");
      for (const raw of page.items) {
        const p = externalPrintSchema.safeParse(raw);
        if (!p.success) {
          log.warn(
            { integrationId: id, debug: { issues: p.error.issues } },
            "invalid print from adapter",
          );
          continue;
        }
        // The adapter's `until` is only a hint to stop early; the range is enforced here.
        if ((until && p.data.startedAt > until) || (since && p.data.startedAt < since)) continue;
        out.push(p.data);
      }
      cursor = page.nextCursor;
    } while (cursor);
    // ponytail: a write while reading, but idempotent and only ever filling a blank or replacing
    // the vendor's own old title.
    for (const p of out) {
      const same = and(eq(prints.integrationId, id), eq(prints.externalId, p.externalId));
      if (p.plate)
        db.update(prints)
          .set({ plate: p.plate })
          .where(and(same, isNull(prints.plate)))
          .run();
      // Imported when the title was the preset's name; one the user renamed stays theirs.
      if (p.profileTitle)
        db.update(prints)
          .set({ title: p.title })
          .where(and(same, eq(prints.title, p.profileTitle)))
          .run();
    }
    if (!review || range.from || range.to) return out;
    const imported = new Set(
      db
        .select({ externalId: prints.externalId })
        .from(prints)
        .where(eq(prints.integrationId, id))
        .all()
        .map((p) => p.externalId),
    );
    return out.filter((p) => !imported.has(p.externalId));
  }

  /**
   * Slots waiting in the review queue are matched again, under their print's review level
   * (ADR-0015): one to charge gets its spool, one that waits gets today's suggestion. It never
   * discards: under `never` a slot that already waits stays for a person. A print no source
   * recorded (a file import) keeps the old rule: charged once `matchPrint` is sure.
   */
  function rematch() {
    // Copies: the weights follow the bookings below.
    const active = activeSpools(db).map((s) => ({ ...s }));
    const byId = new Map(active.map((s) => [s.id, s]));
    const history = spoolHistory(db);
    // A slot whose loaded spool contradicts the printer stays for a person, not matched by colour.
    const loaded = loadedSpools(db);
    const waiting = db
      .select({
        usage: printFilamentUsages,
        title: prints.title,
        startedAt: prints.startedAt,
        durationSec: prints.durationSec,
        printerId: prints.printerId,
        integrationId: prints.integrationId,
        outcome: prints.outcome,
      })
      .from(printFilamentUsages)
      .innerJoin(prints, eq(prints.id, printFilamentUsages.printId))
      .where(and(isNull(printFilamentUsages.spoolId), eq(printFilamentUsages.dismissed, false)))
      // Oldest first, so a print follows the spools picked for the ones before it.
      .orderBy(prints.startedAt, printFilamentUsages.slot)
      .all();
    const byPrint = new Map<string, typeof waiting>();
    for (const w of waiting)
      byPrint.set(w.usage.printId, [...(byPrint.get(w.usage.printId) ?? []), w]);
    const levels = new Map<string, ReturnType<typeof reviewLevels>>();
    const levelOf = (integrationId: string | null, printerId: string | null) => {
      if (!integrationId) return "unmatched";
      if (!levels.has(integrationId)) levels.set(integrationId, levelsOf(integrationId));
      return levels.get(integrationId)?.(printerId) ?? "unmatched";
    };
    db.transaction((tx) => {
      for (const rows of byPrint.values()) {
        const first = rows[0];
        if (!first) continue;
        const { title, startedAt, durationSec, printerId, integrationId, outcome: ended } = first;
        const slots = rows.map(({ usage: u }) => ({
          material: u.material ?? undefined,
          colorHex: u.colorHex ?? undefined,
          grams: u.grams,
          slot: u.slot,
          startedAt,
          rfid: u.rfid,
          spoolId: u.sourceSpool,
          presetCode: u.presetCode,
        }));
        const matches = matchPrint(
          slots,
          active,
          (slot) => history.before(printerId, slot, startedAt),
          loaded(printerId ?? undefined, startedAt, durationSec),
        );
        for (const [i, { usage: u }] of rows.entries()) {
          const m = matches[i];
          const outcome = slotOutcome(levelOf(integrationId, printerId), {
            spoolId: (m?.id && byId.get(m.id)?.id) || null,
            sure: !!m?.sure,
            // As when it was written: an Unknown print's slots wait under every level.
            grams:
              ended === "unknown" || u.grams == null
                ? "none"
                : u.gramsEstimated
                  ? "estimated"
                  : "real",
          });
          const spool = outcome.action === "charge" ? byId.get(outcome.spoolId) : undefined;
          // A charge always has grams: `slotOutcome` never charges a slot without.
          const grams = u.grams ?? 0;
          if (spool && bookOrLink(tx, spool, grams, title, startedAt)) {
            if (spool.remainingGrams != null) spool.remainingGrams -= grams;
            tx.update(printFilamentUsages)
              .set({ spoolId: spool.id, suggestedSpoolId: null })
              .where(eq(printFilamentUsages.id, u.id))
              .run();
            if (u.rfid) learnTag(tx, spool.id, u.rfid);
            history.add({ printerId, slot: u.slot, startedAt, spoolId: spool.id });
          } else if (outcome.action === "wait" && outcome.suggestedSpoolId !== u.suggestedSpoolId)
            tx.update(printFilamentUsages)
              .set({ suggestedSpoolId: outcome.suggestedSpoolId })
              .where(eq(printFilamentUsages.id, u.id))
              .run();
        }
      }
    });
  }

  /** What one reviewed type of an integration offers right now, as rows for the review. */
  async function offered(
    row: ReturnType<typeof rowOf>,
    type: ReviewedType,
    instance?: IntegrationInstance,
    range: Range = {},
    signal = AbortSignal.timeout(TIMEOUT_MS),
    review = false,
    /**
     * A filament database's rows of these brands only (lower-case names), or (`all`) of every
     * brand whatever the scope: Choose brands' pick and its list.
     */
    pick: { brands?: Set<string>; all?: boolean } = {},
  ): Promise<Stored> {
    const from = { kind: "integration" as const, integrationId: row.id };
    if (isFilamentCatalogType(type) && filamentDatabase(row, instance)) {
      const catalog = copies?.current(row.id)?.catalog;
      // "Only what I have" (the default): the brands the Catalog has; a pick names its own.
      const brands =
        pick.brands ??
        (!pick.all && policyOf(db, row.id, type, adapterOf(row)).scope === "imported"
          ? new Set(
              db
                .select({ name: schema.filamentBrands.name })
                .from(schema.filamentBrands)
                .all()
                .map((b) => b.name.trim().toLowerCase()),
            )
          : undefined);
      const rows = catalog ? filamentCatalogRows(db, catalog, type, { brands }) : [];
      // Codes stored before 6.8.0 Step 54 have no weight: the sync never writes a row it sees no
      // change in, so they are filled here, while it reads.
      if (type === "filamentColors") {
        const filled = fillCodeWeights(db, rows);
        if (filled)
          log.info(
            { ...NORMAL, integrationId: row.id, filled },
            "filament codes took the database's weight and refill",
          );
      }
      // The scope is applied here already: every new row of these counts.
      return { entity: type, ignoredHeaders: [], from, rows, scoped: true };
    }
    if (type === "printers") {
      const items = instance ? await readPrinters(row.id, instance) : [];
      return {
        entity: type,
        ignoredHeaders: [],
        from,
        // A printer another source of the same serial brought in is that printer, not a new one.
        rows: printerRows(db, row.id, linkSourcePrinters(db, row.id, items)),
      };
    }
    if (type === "spools") {
      const policy = policyOf(db, row.id, "spools");
      const items = instance ? await readSpools(row, instance) : [];
      const fixed = repairGreySpools(db, row.id, items);
      if (fixed)
        log.info({ ...NORMAL, integrationId: row.id, fixed }, "grey spools took their real colour");
      const rows = spoolRows(db, items, policy);
      return { entity: type, ignoredHeaders: [], from, rows };
    }
    if (type === "prints") {
      const items = instance ? await readPrints(row.id, instance, range, signal, review) : [];
      // Read for a review: a person decides. Else the rows are automatic and follow the level.
      const rows = printRows(db, row.id, items, review ? undefined : levelsOf(row.id));
      const kept = range.from || range.to ? { from: range.from, to: range.to } : undefined;
      return { entity: type, ignoredHeaders: [], from, rows, range: kept };
    }
    if (isUserPresetType(type)) {
      const entity = USER_PRESET_ENTITY[type];
      // An account's presets are read into a folder of their own; a slicer's are its folder's.
      const cloud = instance?.userPresets;
      const { lib, dir } = cloud
        ? await fetchCloudPresets(db, dataDir, adapters, row, type, cloud)
        : libraryOf(db, adapters, row.id, type, dataDir);
      const read = await libraryRows(lib, dir, entity, { dataDir, scope: "user" });
      if (entity === "filamentPresets") storePresetCodes(db, read);
      // One route per preset (ADR-0019): an account takes the ones it lists.
      const rows = ownRows(db, row.id, entity, read, { take: !!cloud });
      return { entity, type, ignoredHeaders: [], from, dir, rows };
    }
    // Filament names and colors come only from a filament database (above): a slicer never
    // offers them.
    if (type === "filamentNames" || type === "filamentColors")
      return { entity: type, ignoredHeaders: [], from, rows: [] };
    const { lib, dir } = libraryOf(db, adapters, row.id, type, dataDir);
    // Catalog rows read both: a user preset's brand is one to pick too.
    const scope = (SLICER_PRESET_TYPES as readonly string[]).includes(type) ? "system" : undefined;
    const rows = await libraryRows(lib, dir, type, { dataDir, scope });
    if (type === "filamentPresets") storePresetCodes(db, rows);
    return { entity: type, ignoredHeaders: [], from, dir, rows };
  }

  /** For the review: a vendor failure comes back as a 502 with its code. `pick`: see `offered`. */
  async function offer(
    id: string,
    type: ReviewedType,
    range: Range = {},
    pick: { all?: boolean } = {},
  ): Promise<Stored> {
    const { row, adapter } = capableRow(db, adapters, id, type);
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      const instance =
        type === "printers" ||
        type === "spools" ||
        type === "prints" ||
        (isUserPresetType(type) && !isSlicerKind(adapter.kind))
          ? instanceFor(row, signal)
          : undefined;
      return await offered(row, type, instance, range, signal, true, pick);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(502, codeOf(e), "Couldn't read the source");
    }
  }

  /**
   * The card's brand pick: adds what the slicer offers for these printer and filament brands
   * (brands, models, machine and process presets; filament brands, materials, filament presets),
   * or a filament database for these filament brands (brands, materials, names, colors), one
   * manual run per type after the one `backup`. It only adds: rows you have change in the review.
   */
  async function importBrands(
    id: string,
    pick: { brands: string[]; filamentBrands: string[] },
    backup: string,
  ) {
    const row = rowOf(id);
    const adapter = adapterOf(row);
    const lower = (names: string[]) => new Set(names.map((n) => n.trim().toLowerCase()));
    const [printer, filament] = [lower(pick.brands), lower(pick.filamentBrands)];
    // A filament database offers only the picked brands' materials (`offered` with `brands`).
    const database = filamentDatabase(row);
    // The column that holds a row's brand; materials name none, so a filament pick takes them all.
    // In this order: a color needs its name, a name its brand and material.
    const types: [LibraryType | "filamentNames" | "filamentColors", Set<string>, string | null][] =
      [
        ["brands", printer, "name"],
        ["printerModels", printer, "brand"],
        ["machinePresets", printer, "brand"],
        ["processPresets", printer, "brand"],
        ["filamentBrands", filament, "name"],
        ["filamentMaterials", filament, null],
        ["filamentPresets", filament, "brand"],
        ["filamentNames", filament, "brand"],
        ["filamentColors", filament, "brand"],
      ];
    let created = 0;
    for (const [type, names, column] of types) {
      if (!names.size || !switchedOn(db, row, adapter, type)) continue;
      const all = database
        ? await offered(row, type, undefined, {}, undefined, false, { brands: filament })
        : await offered(row, type);
      // `picked`: past the type's `scope`, a pick is a decision whatever "only what I already have" says.
      const stored: Stored = {
        ...all,
        picked: true,
        rows: all.rows.filter(
          (r) =>
            !column ||
            names.has(
              String(r.raw[column] ?? "")
                .trim()
                .toLowerCase(),
            ),
        ),
      };
      const rows = review.preview(stored).rows.filter((r) => r.action === "create");
      const decisions = autoDecisions(rows.map((r) => ({ ...r, auto: "apply" as const })));
      if (!decisions.length) continue;
      const done = await run(
        id,
        "manual",
        { type },
        { stored, decisions, policy: "keepEdits", backup },
      );
      created += done.created;
    }
    return created;
  }

  /**
   * A print the job tracker saw end (ADR-0015): written at once, never held back for a person. Its
   * project is the one its title names, else none; a slot without a sure spool waits in Filament to
   * review. False when nothing was written: it is there already, its printer isn't imported, or
   * the source's Record prints is off (a connector's print is dropped here too).
   */
  function recordPrint(
    id: string,
    tracked: TrackedPrint,
    /** The job file's slicer totals (`readJobTotals`), when the caller could read the file. */
    file?: GramTotal[],
  ) {
    if (!printsPolicy(id).recordPrints) {
      log.debug({ integrationId: id }, "tracked print not written: Record prints is off");
      return false;
    }
    const parsed = externalPrintSchema.safeParse(tracked.print);
    if (!parsed.success) {
      log.warn(
        { integrationId: id, issues: parsed.error.issues },
        "invalid print from the job tracker",
      );
      return false;
    }
    // Grams the printer didn't report: the file's totals (read here, or by the source itself),
    // else the plate of the project it names.
    const p = {
      ...parsed,
      data: fillGrams(parsed.data, tracked.job, {
        file: file ?? tracked.job.totals,
        plate: plateTotals(db, parsed.data.title, parsed.data.plate),
      }),
    };
    const from = { kind: "integration" as const, integrationId: id };
    const rows = printRows(db, id, [p.data], levelsOf(id));
    const read: Stored = { entity: "prints", ignoredHeaders: [], from, rows };
    const stored = printsPolicy(id).trackUsage ? read : untracked(read);
    const { created } = writeAutomatic(stored);
    if (!created)
      log.debug({ integrationId: id }, "tracked print not written: known, or its printer isn't");
    linkPrints(db);
    return created > 0;
  }

  /**
   * Prints nobody reviews (a run, the job tracker) are written at once, never held back (ADR-0015).
   * Their slots already follow the review level (`printRows` with levels); the project is the one
   * the title names, else none, and that isn't a choice (`printImport.create`): a project named
   * like it later still gets the print (`linkPrints`).
   */
  function writeAutomatic(stored: Stored) {
    const decisions = review.preview(stored).rows.flatMap((r) => {
      if (r.status !== "new" || r.action !== "create") return [];
      const refs = Object.fromEntries(
        Object.entries(r.refs ?? {}).flatMap(([k, v]) => (v ? [[k, v]] : [])),
      );
      // The review asks a print's project of a person; none is an answer it takes.
      return [{ row: r.row, action: "create" as const, refs: { project: NO_PROJECT, ...refs } }];
    });
    return review.write(stored, decisions, "overwrite", null);
  }

  /** The source of a working integration, for its printers' live status; one per caller. */
  const statusSource = (id: string, signal: AbortSignal) => instanceFor(rowOf(id), signal).status;

  /** Where a working integration writes usage back to its spools (`spoolUsage`). */
  const usageTarget = (id: string, signal: AbortSignal) =>
    instanceFor(rowOf(id), signal).spoolUsage;

  /** A working integration's instance for a one-off read (the filament database's copy, Step 22);
   * a missing or disabled integration throws, as it does for a sync. */
  const instanceOf = (id: string, signal: AbortSignal) => instanceFor(rowOf(id), signal);

  /** False while the connector a source is reached through is offline (ADR-0015, LAN reach). */
  function reachable(id: string) {
    const row = rowOf(id);
    const adapter = adapters.find((a) => a.id === row.adapterId);
    return !(row.deviceId && bridge && bridgeable(adapter) && !bridge.online(row.deviceId));
  }

  /**
   * The app spools one of the library's spools is suggested for and not linked to yet (another
   * library brought them in, or you entered them): its review waits for a person to link them, so
   * the write-back doesn't make them there meanwhile. None while its spools line is off: the app
   * doesn't read the library's spools then. A library that can't be read throws.
   */
  async function suggestedSpools(id: string) {
    if (!activeCapabilities(db, adapters, rowOf(id)).includes("spools")) return new Set<string>();
    const rows = review.preview(await offer(id, "spools")).rows;
    return new Set(rows.flatMap((r) => (r.link && r.targetId ? [r.targetId] : [])));
  }

  return {
    run,
    runTypes,
    runAll,
    runDue,
    /** The filament databases' copies, which their Catalog lines read (Step 22); the app sets it once. */
    useCopies: (c: NonNullable<typeof copies>) => {
      copies = c;
    },
    /** How a source reached through a connector is read (ADR-0015); the app sets it once. */
    useBridge: (b: SyncBridge) => {
      bridge = b;
    },
    recordPrint,
    printsPolicy,
    statusSource,
    usageTarget,
    instanceOf,
    reachable,
    suggestedSpools,
    checkCatalogs,
    checkUserPresets,
    checkFreed,
    deleteGone,
    importBrands,
    test,
    refreshProfile,
    avatar: avatarOf,
    dropAvatar: (id: string) => dropAvatar(dataDir, id),
    offer,
    running,
    adapters,
  };
}

export type Syncer = ReturnType<typeof createSyncer>;
