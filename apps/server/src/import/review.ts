import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  autoOf,
  diffValues,
  editedKeys,
  IMPORT_COLUMNS,
  type ImportApplyDecision,
  type ImportErrorCode,
  type ImportPreview,
  type ImportPreviewRow,
  type ImportTarget,
  type ImportValues,
  isUserPresetType,
  type MergePolicy,
  mergeOf,
  mergeValues,
  parseRow,
  type ReviewEntity,
  type ReviewedType,
  suggest,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq } from "drizzle-orm";
import { HttpError } from "../errors.ts";
import { policyOf } from "../integrations/capabilities.ts";
import { clearDeleted } from "../lib/catalog.ts";
import { catalogImport } from "./catalog.ts";
import { clientImport, orderImport, quoteImport } from "./commerce.ts";
import { filamentColorImport, filamentNameImport } from "./filamentColors.ts";
import { filamentPresetImport } from "./filamentPresets.ts";
import { installImport } from "./installs.ts";
import { maintenanceImport, maintenanceTypeImport } from "./maintenance.ts";
import { orderProjectImport } from "./orderProjects.ts";
import { accessoryImport, printerImport } from "./printers.ts";
import { printImport } from "./prints.ts";
import { projectImport } from "./projects.ts";
import { spoolImport } from "./spools.ts";

/** The library of a preset key (`bambu-studio:` of `bambu-studio:system/…`); null without one. */
export const keyLibrary = (key: string | null | undefined) =>
  key?.slice(0, key.indexOf(":") + 1) || null;

/** One row to review: a file's line, or what an integration or a zip offers, still unparsed. */
export type StoredRow = {
  n: number;
  raw: Record<string, unknown>;
  /** The vendor's key for the row (`sourceSpool`, `sourcePreset`); kept on the row it becomes. */
  source?: string;
  /** A picture on this server to copy along (a printer model's thumbnail). */
  image?: string | null;
};

/** Rows kept from the preview until they are applied. */
export type Stored = {
  entity: ReviewEntity;
  /** The sync type whose settings apply, when it isn't the entity's own: a user preset type. */
  type?: ReviewedType;
  fileName?: string;
  ignoredHeaders: string[];
  rows: StoredRow[];
  /** Set when the rows were read from an integration or a zip instead of a file. */
  from?: { kind: "integration"; integrationId: string } | { kind: "zip"; integrationIds: string[] };
  dir?: string;
  /** The date range the rows were read for (prints), so applying them runs the same range. */
  range?: { from?: string; to?: string };
  /** A file's column keys in its order. */
  columns?: string[];
  /** The rows were picked by hand: new ones count whatever the type's `scope` says. */
  picked?: boolean;
  /**
   * The source already left out what the type's `scope` doesn't take (a filament database keeps
   * the brands you have, 6.8.0 Step 22c): every new row counts.
   */
  scoped?: boolean;
};

/** The row a write is for, with the references the user picked for it. */
export type WriteRow = StoredRow & {
  refs?: Record<string, string>;
  /** Projects: see `importApplySchema`. */
  fromFolder?: boolean;
  prints?: string[];
};

/** What an entity adds to the review: its existing rows, its matcher and its writes. */
export type ImportHandler = {
  /** Existing rows a row can update, in the shape of the import columns. */
  targets: (db: Db) => ImportTarget[];
  /**
   * Per row: the targets that fit and the one to suggest (pure, in core). `elsewhere`: targets
   * another library of the same kind brought in (`exclusive`), which fit more loosely.
   */
  match: (
    rows: ImportValues[],
    targets: ImportTarget[],
    elsewhere?: ReadonlySet<string>,
  ) => { candidates: string[]; targetId: string | null }[];
  /** A valid row's ref cells in the spelling the targets use, before matching and diffing. */
  canon?: (db: Db, values: ImportValues) => ImportValues;
  /** By `ref`: the names the template's dropdowns offer. */
  refs?: (db: Db) => Record<string, string[]>;
  /** By `ref`: names in the rows that apply would create. */
  missing: (db: Db, rows: ImportValues[]) => Record<string, string[]>;
  /**
   * Errors a valid-looking row still has, e.g. a name that must exist and doesn't. `file`: the row
   * is from a file, not from an integration or a zip.
   */
  check?: (
    db: Db,
    values: ImportValues,
    file: boolean,
  ) => { column: string; code: ImportErrorCode }[];
  /** Per valid row, in order: errors it has because of the other rows of the file. */
  checkFile?: (db: Db, rows: ImportValues[]) => { column: string; code: ImportErrorCode }[][];
  /** What the review shows about a valid row besides its values (a project's missing folder). */
  flags?: (db: Db, values: ImportValues) => Partial<ImportPreviewRow>;
  // The rest is for rows with a `source` (from an integration or a zip).
  /** The existing row each source key was imported as. A hit beats the matcher. */
  bySource?: (db: Db) => Map<string, string>;
  /**
   * Rows can be in several libraries of one kind (a spool in Bambu Cloud and in Spoolman), one link
   * each; keys are `<library>:<id>`. Given a library, the rows that are never one of its source
   * rows' match: linked to it already (two rolls of one filament), or unlinked from it by you. A
   * row another library brought in still matches, as one to link that a person confirms.
   */
  exclusive?: (db: Db, library: string) => Set<string>;
  /** A source row is only ever the row its key names; `create` links one entered by hand. */
  sourceOnly?: boolean;
  /**
   * Keys are `<library>:<preset>`: a source row never matches a row another slicer library
   * imported (Bambu Studio's "Bambu ABS" isn't OrcaSlicer's); a slicer's local and server kinds
   * share theirs. Rows entered by hand still match.
   */
  sameLibrary?: boolean;
  /** A row you imported is yours: a change at the source is offered, never suggested. */
  handsOff?: boolean;
  /**
   * Columns a new source row must have before it is created, though a file may leave them out: a
   * spool's colour the vendor's data didn't tell (6.5.0 Step 12c). Without one the row is invalid
   * until a person fills it in.
   */
  requiredNew?: readonly string[];
  /**
   * Every row is a new one: not even an export's `id` makes it an update (quotes, numbered by the
   * server, 6.4.0 Step 22).
   */
  addOnly?: boolean;
  /**
   * Rows you archived (`archived: true`) and the one a source row is, if any: the row is offered
   * as a skip against it, never written by a run, and an update restores it.
   */
  archived?: (db: Db) => {
    targets: ImportTarget[];
    of: (source: string | undefined, values: ImportValues) => string | null;
  };
  /** What `deleted_sources` knows a row by, for a type that matches by name; else its source key. */
  deletedKey?: (values: ImportValues) => string;
  /**
   * References the user picks instead of having them created, and the suggestion for a row; a run
   * with nobody watching leaves a row it isn't `sure` of for a person. A row is offered the keys
   * its suggestion's `refs` name; the `optional` ones may stay empty.
   */
  picks?: (db: Db) => {
    options: Record<string, { id: string; label: string; from?: string; empty?: boolean }[]>;
    /**
     * `raw` is the stored row; `unsure` names the suggested refs a person should check, `first`
     * the options that fit each ref best.
     */
    suggest: (
      v: ImportValues,
      raw: StoredRow["raw"],
    ) => {
      refs: Record<string, string | null>;
      sure: boolean;
      unsure?: string[];
      first?: Record<string, string[]>;
    };
    optional?: string[];
  };
  /** Rows from a file get the `picks` too (a print's spools), not only rows from a source. */
  filePicks?: boolean;
  /** Returns false when the row was there already and nothing was added; may return the new id. */
  create: (db: Db, values: ImportValues, row: WriteRow) => unknown;
  update: (db: Db, target: ImportTarget, patch: ImportValues, row: WriteRow) => void;
};

const { brands, deletedSources, filamentBrands, importSnapshots } = schema;
/** Where "Only already imported" looks up a new row's brand. Types not listed take no new rows. */
// Slicer presets aren't here: a slicer ships hundreds per brand, so "imported" takes no new one.
const BRAND_OF: Partial<Record<ReviewEntity, typeof brands | typeof filamentBrands>> = {
  printers: brands,
  printerModels: brands,
  spools: filamentBrands,
};

const UPLOADS = "imports";
/** A review leaves out the ones of these already imported and unchanged (`preview`). */
const DEVICES = new Set<ReviewEntity>(["printers", "spools"]);
/** A spool's weight and the status that follows from it. */
const USAGE_KEYS = new Set(["initialGrams", "remainingGrams", "status"]);
const DAY = 24 * 60 * 60 * 1000;

/** Prints saved with their filament but none of it taken from the spools (`trackUsage` "no"). */
export const untracked = (stored: Stored): Stored =>
  stored.entity === "prints"
    ? { ...stored, rows: stored.rows.map((r) => ({ ...r, raw: { ...r.raw, trackUsage: "no" } })) }
    : stored;

const deletedKeyOf = (handler: ImportHandler, values: ImportValues, source?: string) =>
  handler.deletedKey?.(values) ?? source;

/** A stored cell as the review shows it: text or a number. */
const shown = (v: unknown) =>
  v == null || typeof v === "string" || typeof v === "number" ? (v ?? null) : String(v);

/**
 * The rows with the cells edited in the review in place of the file's. The identity of a row
 * that updates (its number, any row's id) is never edited: that would be another row.
 */
export function edited(stored: Stored, decisions: ImportApplyDecision[]): Stored {
  const keys = new Set(IMPORT_COLUMNS[stored.entity].map((c) => c.key));
  const edits = new Map<number, ImportValues>();
  for (const d of decisions) {
    if (!d.values) continue;
    for (const k of Object.keys(d.values)) {
      if (k === "id" || (k === "number" && d.action === "update"))
        throw new HttpError(400, "identity_locked", `Row ${d.row}: ${k} can't be changed`);
      if (!keys.has(k)) throw new HttpError(400, "unknown_column", `Row ${d.row}: no column ${k}`);
    }
    edits.set(d.row, d.values);
  }
  if (!edits.size) return stored;
  return {
    ...stored,
    rows: stored.rows.map((r) =>
      edits.has(r.n) ? { ...r, raw: { ...r.raw, ...edits.get(r.n) } } : r,
    ),
  };
}

/** Preview and apply for every reviewed import, whatever the rows came from. */
export function createReview(db: Db, dataDir: string) {
  const dir = join(dataDir, UPLOADS);
  // `id` is a validated uuid, so it can't leave the folder.
  const file = (id: string) => join(dir, `${id}.json`);
  const handlers: Record<ReviewEntity, ImportHandler> = {
    spools: spoolImport,
    printers: printerImport,
    accessories: accessoryImport,
    accessoryInstalls: installImport,
    projects: projectImport,
    prints: printImport,
    clients: clientImport,
    quotes: quoteImport,
    orders: orderImport,
    maintenanceTypes: maintenanceTypeImport,
    maintenance: maintenanceImport,
    orderProjects: orderProjectImport,
    filamentPresets: filamentPresetImport,
    filamentNames: filamentNameImport,
    filamentColors: filamentColorImport,
    ...catalogImport(dataDir),
  };

  /** Keeps the rows for the apply that follows a preview. */
  function save(stored: Stored) {
    mkdirSync(dir, { recursive: true });
    // Uploads nobody confirmed don't pile up.
    for (const f of readdirSync(dir))
      if (Date.now() - statSync(join(dir, f)).mtimeMs > DAY) rmSync(join(dir, f));
    const uploadId = crypto.randomUUID();
    writeFileSync(file(uploadId), JSON.stringify(stored));
    return uploadId;
  }
  const load = (uploadId: string) =>
    existsSync(file(uploadId))
      ? (JSON.parse(readFileSync(file(uploadId), "utf8")) as Stored)
      : null;
  const drop = (uploadId: string) => rmSync(file(uploadId), { force: true });

  /**
   * The sync options of the integration the rows are from (not for prints: they never change once
   * imported) and what it last imported per row.
   */
  function syncOf(stored: Stored) {
    if (stored.from?.kind !== "integration" || stored.entity === "prints") return undefined;
    const { integrationId } = stored.from;
    const type = stored.type ?? (stored.entity as ReviewedType);
    const policy = policyOf(db, integrationId, type);
    const { trackUsage } = policy;
    const merge = mergeOf(type, policy.merge);
    const scope = stored.picked || stored.scoped ? "all" : policy.scope;
    const where = and(
      eq(importSnapshots.integrationId, integrationId),
      eq(importSnapshots.entity, stored.entity),
    );
    const seen = new Map(
      db
        .select()
        .from(importSnapshots)
        .where(where)
        .all()
        .map((s) => [s.rowId, s.values]),
    );
    const table = BRAND_OF[stored.entity];
    const brands =
      scope === "imported" && table
        ? new Set(
            db
              .select({ name: table.name })
              .from(table)
              .all()
              .map((b) => b.name.trim().toLowerCase()),
          )
        : undefined;
    return {
      integrationId,
      merge,
      trackUsage,
      seen,
      /** A new row this type takes: always under `all`, else when you have its brand (`BRAND_OF`). */
      inScope: (v: ImportValues) =>
        scope === "all" ||
        !!brands?.has(
          String(v.brand ?? "")
            .trim()
            .toLowerCase(),
        ),
    };
  }

  /**
   * Validates and matches the stored rows against the database as it is now. For a source's review
   * screen, `view`: `waiting` (opened for what a sync left) leaves out devices you have that are
   * unchanged; `all` (opened by hand) shows every row and offers every change to write, under
   * "Let me review the changes" too ("Keep my edits" still leaves yours). None: as a run sees it.
   */
  function preview(stored: Stored, view?: "waiting" | "all") {
    const all = previewAll(stored, view === "all");
    if (view !== "waiting") return all;
    return { ...all, rows: all.rows.filter((r) => !r.imported) };
  }

  function previewAll(
    stored: Stored,
    byHand = false,
  ): Omit<ImportPreview, "uploadId" | "rows"> & {
    rows: (ImportPreview["rows"][number] & { imported?: boolean })[];
  } {
    const columns = IMPORT_COLUMNS[stored.entity];
    const handler = handlers[stored.entity];
    const targets = handler.targets(db);
    const sourced = !!stored.from;
    const sync = syncOf(stored);
    const gone = (sourced && handler.archived?.(db)) || undefined;
    const byId = new Map([...targets, ...(gone?.targets ?? [])].map((t) => [t.id, t]));
    const bySource = (sourced && handler.bySource?.(db)) || new Map<string, string>();
    const picks = sourced || handler.filePicks ? handler.picks?.(db) : undefined;
    const marks = new Map(
      sourced
        ? db
            .select({ source: deletedSources.source, reason: deletedSources.reason })
            .from(deletedSources)
            .where(eq(deletedSources.entity, stored.entity))
            .all()
            .map((m) => [m.source, m.reason] as const)
        : [],
    );
    const parsed = stored.rows.map((r) => {
      const p = parseRow(columns, r.raw);
      if (!p.errors.length) p.errors.push(...(handler.check?.(db, p.values, !sourced) ?? []));
      if (!p.errors.length && handler.canon) p.values = handler.canon(db, p.values);
      // A row from an export carries its id, one from an integration its source key: both beat
      // the matcher.
      const id = String(r.raw.id ?? "").trim();
      const hit = handler.addOnly
        ? null
        : byId.has(id)
          ? id
          : (r.source && bySource.get(r.source)) || null;
      // One you archived is the row only when nothing you have is.
      const archived = (!hit && !p.errors.length && gone?.of(r.source, p.values)) || null;
      return {
        hit: hit ?? archived,
        archived: !!archived,
        raw: r.raw,
        source: r.source,
        row: r.n,
        ...p,
      };
    });
    // Only the columns (and the id) go to the review, not what a vendor's row carries besides.
    const cells = (raw: StoredRow["raw"]) =>
      Object.fromEntries(
        ["id", ...columns.map((c) => c.key)].flatMap((k) => (k in raw ? [[k, shown(raw[k])]] : [])),
      );
    // Errors rows have only together (an install overlapping another row of the file).
    const clean = parsed.filter((p) => !p.errors.length);
    handler
      .checkFile?.(
        db,
        clean.map((p) => p.values),
      )
      .forEach((errors, i) => {
        clean[i]?.errors.push(...errors);
      });
    const valid = parsed.filter((p) => !p.errors.length);
    const open = valid.filter((p) => !p.hit);
    // One review is one source, so one library.
    const library = (sourced && keyLibrary(stored.rows[0]?.source)) || null;
    const foreign = new Set(
      library ? [...bySource].filter(([k]) => keyLibrary(k) !== library).map(([, id]) => id) : [],
    );
    // Rows this library holds are no match; the other libraries' ones are, to link (`exclusive`).
    const held =
      handler.exclusive && library ? handler.exclusive(db, library.slice(0, -1)) : undefined;
    const matches = handler.match(
      open.map((p) => p.values),
      sourced && handler.sourceOnly
        ? []
        : held
          ? targets.filter((t) => !held.has(t.id))
          : sourced && handler.sameLibrary
            ? targets.filter((t) => !foreign.has(t.id))
            : targets,
      held && foreign,
    );
    const matchOf = new Map(open.map((p, i) => [p.row, matches[i]]));
    return {
      entity: stored.entity,
      dir: stored.dir,
      ...(stored.from?.kind === "integration" && { rememberSkips: true }),
      rows: parsed.map(({ hit, archived, raw, source, ...p }) => {
        const m = hit
          ? { candidates: [hit], targetId: hit }
          : (matchOf.get(p.row) ?? { candidates: [], targetId: null });
        const target = (m.targetId && byId.get(m.targetId)?.values) || null;
        if (sourced && !m.candidates.length && !p.errors.length)
          for (const column of handler.requiredNew ?? [])
            if (p.values[column] == null) p.errors.push({ column, code: "required" });
        // Spools without "Track usage": one you have (linked or matched) keeps its weight and
        // usage, so they are never a change to review or write.
        if (target && sync && !sync.trackUsage && stored.entity === "spools")
          p.values = Object.fromEntries(
            Object.entries(p.values).filter(([k]) => !USAGE_KEYS.has(k)),
          );
        // A spool you have, not linked to this library yet: an update links it, so it waits for
        // a person even when nothing else differs (one twice in a library is two spools).
        const link = !!held && !hit && !!m.targetId;
        const suggested = suggest(columns, p, { candidates: m.candidates, target });
        const s = link ? { ...suggested, action: "update" as const } : suggested;
        // A row that matched something you have is an update: it needs no pick.
        const pick =
          hit || m.targetId || p.errors.length ? undefined : picks?.suggest(p.values, raw);
        const picked = pick && {
          refs: pick.refs,
          ...(pick.unsure?.length && { refsUnsure: pick.unsure }),
          ...(pick.first && { refsFirst: pick.first }),
        };
        const flags = !p.errors.length && handler.flags?.(db, p.values);
        if (!sourced) return { ...p, raw: cells(raw), ...m, ...s, ...picked, ...flags };
        // A mark only counts when nothing you have or archived is the row.
        // A name key needs valid cells; a source key is there whatever the row holds.
        const key =
          p.errors.length && handler.deletedKey
            ? undefined
            : deletedKeyOf(handler, p.values, source);
        const deleted = !!key && !m.candidates.length && marks.has(key);
        const skippedByYou = deleted && marks.get(key) === "skipped";
        const yours = (!!hit && !!handler.handsOff) || archived || deleted;
        // A row that has only required picks is skipped until picked (a vendor's spool); one with
        // optional ones too stays a create, so a missing required pick shows (a print's project).
        const unpicked = !!pick && !picks?.optional && Object.values(pick.refs).some((v) => !v);
        const outOfScope = !!sync && s.status === "new" && !sync.inScope(p.values);
        const last = (m.targetId && sync?.seen.get(m.targetId)) || undefined;
        const edited = last && target ? editedKeys(columns, last, target) : undefined;
        // The source is where it was at the last import: only your edits differ. Nothing imported
        // yet, a review of changes starts from the source as it is now.
        const sameSource = !!last && !diffValues(columns, p.values, last).length;
        const keep = !!sync && sync.merge !== "overwrite";
        // A review opened by hand writes what you see unless it is yours (`keepEdits`).
        const skipSeen = byHand ? sync?.merge === "keepEdits" : keep;
        // Keeping your edits leaves nothing to write: the source only changed fields you edited
        // (or, filling, only fields you have).
        const kept = sync?.merge === "keepEdits" || sync?.merge === "fill" ? sync.merge : null;
        const nothing =
          !!kept &&
          !!target &&
          !Object.keys(mergeValues(columns, kept, p.values, target, edited)).length;
        const seen = nothing || (keep && !!target && (last ? sameSource : sync.merge === "review"));
        return {
          ...p,
          raw: cells(raw),
          ...m,
          ...s,
          // A device you have already, the same as the source has it (imported, or entered by
          // hand): nothing to review. Catalog rows and a range of prints are shown whole.
          ...(DEVICES.has(stored.entity) &&
            !archived &&
            !link &&
            s.status === "identical" && { imported: true }),
          ...((yours ||
            (unpicked && s.action === "create") ||
            outOfScope ||
            (!link && s.status === "changed" && ((skipSeen && sameSource) || nothing))) && {
            action: "skip" as const,
          }),
          ...picked,
          ...(edited && { edited }),
          ...(deleted && { deleted }),
          ...(skippedByYou && { skipped: true }),
          ...(link && { link }),
          auto: link
            ? ("wait" as const)
            : autoOf({
                status: s.status,
                // Without a source key the name is the identity, so a match is the row itself.
                linked: !!hit || (!handler.bySource && !!m.targetId),
                // `hold`: the source row asks for a person (a new spool to fill in).
                held: raw.hold === true || (!!pick && !pick.sure),
                optional: yours,
                outOfScope,
                seen,
                review: sync?.merge === "review",
                // Once filled in and linked it has nothing more to ask.
                waits: raw.hold === true && !hit,
                // No new preset of yours goes unnoticed, whatever the card's scope.
                newWaits: !!stored.type && isUserPresetType(stored.type),
              }),
        };
      }),
      targets: [...targets, ...(gone?.targets ?? [])],
      // Required picks are never created, so nothing is announced for them.
      missing:
        picks && !picks.optional
          ? {}
          : handler.missing(
              db,
              valid.map((p) => p.values),
            ),
      ignoredHeaders: stored.ignoredHeaders,
      columns: stored.columns,
      refNames: handler.refs?.(db) ?? {},
      refOptions: picks?.options,
      ...(picks?.optional && { refsOptional: picks.optional }),
      ...(sync && {
        policy: sync.merge === "keepEdits" || sync.merge === "fill" ? sync.merge : "overwrite",
      }),
    };
  }

  /**
   * After a write: the rows written, all rows a person looked at (a confirmed review) and rows never
   * seen before are now as the source has them. A row a run left waiting keeps its last import, so
   * it waits again.
   */
  function snapshot(stored: Stored, wrote: Set<number>, reviewed: boolean) {
    // A zip filled the `config/user` of these server slicers (ADR-0013): what it brought is their
    // last import, so a preset missing from a newer zip is a removal for them (ADR-0019).
    if (stored.from?.kind === "zip") {
      const { integrationIds } = stored.from;
      // Only the user presets: the zip's system folder is not what those slicers read.
      const user = new Set(
        stored.rows.filter((r) => /^[^:]*:user\//.test(r.source ?? "")).map((r) => r.n),
      );
      if (!integrationIds.length || !user.size) return;
      db.transaction(() => {
        for (const r of preview(stored).rows) {
          if (!r.targetId || r.status === "invalid" || !wrote.has(r.row) || !user.has(r.row))
            continue;
          for (const integrationId of integrationIds)
            db.insert(importSnapshots)
              .values({ integrationId, entity: stored.entity, rowId: r.targetId, values: r.values })
              .onConflictDoUpdate({
                target: [
                  importSnapshots.integrationId,
                  importSnapshots.entity,
                  importSnapshots.rowId,
                ],
                set: { values: r.values },
              })
              .run();
        }
      });
      return;
    }
    const sync = syncOf(stored);
    if (!sync) return;
    const rows = preview(stored).rows;
    db.transaction(() => {
      for (const r of rows) {
        if (!r.targetId || r.status === "invalid") continue;
        if (!(wrote.has(r.row) || reviewed || (!sync.seen.has(r.targetId) && r.auto !== "wait")))
          continue;
        const row = { integrationId: sync.integrationId, entity: stored.entity, rowId: r.targetId };
        db.insert(importSnapshots)
          .values({ ...row, values: r.values })
          .onConflictDoUpdate({
            target: [importSnapshots.integrationId, importSnapshots.entity, importSnapshots.rowId],
            set: { values: r.values },
          })
          .run();
      }
    });
  }

  /** The writes the decisions ask for. Anything wrong rejects them all. */
  function plan(
    original: Stored,
    decisions: ImportApplyDecision[],
    policy: MergePolicy,
    forGood: number[] = [],
  ) {
    const handler = handlers[original.entity];
    // Edited rows are read, checked and canonised again. The target stays the decision's.
    const stored = edited(original, decisions);
    const current = preview(stored);
    const rows = new Map(current.rows.map((r) => [r.row, r]));
    const targets = new Map(current.targets.map((t) => [t.id, t]));
    const source = new Map(stored.rows.map((r) => [r.n, r]));
    const used = new Set<string | number>();
    const ops = decisions.map((d) => {
      const row = rows.get(d.row);
      const from = source.get(d.row);
      const [error] = row?.errors ?? [];
      if (!row || !from || error)
        throw new HttpError(
          400,
          "invalid_row",
          `Row ${d.row} can't be imported${error ? `: ${error.column} ${error.code}` : ""}`,
        );
      const target = d.action === "update" ? targets.get(d.targetId ?? "") : undefined;
      if (d.action === "update" && !target)
        throw new HttpError(400, "target_not_found", `Row ${d.row} has no row to update`);
      // One decision per row, one row per existing row.
      for (const key of target ? [d.row, target.id] : [d.row]) {
        if (used.has(key))
          throw new HttpError(400, "duplicate_decision", `Row ${d.row} is used twice`);
        used.add(key);
      }
      // A picked reference is never created: it has to be one of the offered rows. An optional
      // one may be left out, and one the row isn't offered is never asked for.
      if (!target)
        for (const [column, options] of Object.entries(current.refOptions ?? {})) {
          const asked = !!row.refs && column in row.refs;
          const optional = current.refsOptional?.includes(column);
          if (d.refs?.[column] === undefined && (!asked || optional)) continue;
          if (!options.some((o) => o.id === d.refs?.[column]))
            throw new HttpError(400, "ref_not_found", `Row ${d.row} needs a ${column} you have`);
        }
      // A print's tick replaces the row's track-usage cell (`useFilament` reads it).
      const track =
        stored.entity !== "prints" || d.trackUsage === undefined
          ? undefined
          : d.trackUsage
            ? "yes"
            : "no";
      let values = track ? { ...row.values, trackUsage: track } : row.values;
      // A project's folder picked in the review replaces its cell and is checked like one. One to
      // create has no path until the route made it, just before the write.
      if (stored.entity === "projects" && d.folder !== undefined) {
        values = { ...values, folder: d.folder && "path" in d.folder ? d.folder.path : null };
        if (handler.canon) values = handler.canon(db, values);
        const [error] = handler.check?.(db, values, !stored.from) ?? [];
        if (error)
          throw new HttpError(400, "invalid_row", `Row ${d.row}: ${error.column} ${error.code}`);
      }
      return {
        values,
        target,
        policy: d.policy ?? policy,
        columnPolicies: d.columnPolicies,
        row: {
          ...from,
          refs: d.refs,
          fromFolder: d.fromFolder,
          prints: d.prints,
          ...(track && { raw: { ...from.raw, trackUsage: track } }),
        },
      };
    });
    // New rows you chose to skip are remembered: only a new row of a source, not already a mark.
    const marks = [...new Set(forGood)].map((n) => {
      const row = rows.get(n);
      const from = source.get(n);
      const key = row && from && deletedKeyOf(handler, row.values, from.source);
      if (
        !stored.from ||
        !row ||
        !key ||
        used.has(n) ||
        row.status !== "new" ||
        row.candidates.length ||
        row.deleted
      )
        throw new HttpError(400, "invalid_row", `Row ${n} can't be skipped for good`);
      return key;
    });
    return { current, ops, marks };
  }

  /**
   * Applies the decisions in one transaction. `backup` names the backup a confirmed import took
   * first; a run with nobody watching has none and is only logged when it wrote something.
   */
  function write(
    stored: Stored,
    decisions: ImportApplyDecision[],
    policy: MergePolicy,
    backup: string | null,
    forGood: number[] = [],
  ) {
    const columns = IMPORT_COLUMNS[stored.entity];
    const handler = handlers[stored.entity];
    const { current, ops, marks } = plan(stored, decisions, policy, forGood);
    const editedOf = new Map(current.rows.map((r) => [r.row, r.edited]));
    // Prints oldest first, whatever order the file or the vendor lists them in: numbers and spool
    // bookings follow time. Same start keeps the row order.
    if (stored.entity === "prints") {
      const at = (op: (typeof ops)[number]) => Date.parse(String(op.values.startedAt));
      ops.sort((a, b) => at(a) - at(b));
    }
    // What is linked to its source already: per library when a row can be in several.
    const pair = (id: string, source?: string) =>
      handler.exclusive ? `${keyLibrary(source)}${id}` : id;
    const linked = new Set([...(handler.bySource?.(db) ?? [])].map(([k, id]) => pair(id, k)));
    const linking = (id: string, source?: string) => !!source && !linked.has(pair(id, source));
    // The rows written, for a sync run's log and a projects import's follow-up (by file row).
    const written: {
      event: "created" | "updated";
      values: (typeof ops)[number]["values"];
      row: number;
      id?: string;
    }[] = [];
    db.transaction(() => {
      for (const source of marks)
        db.insert(deletedSources)
          .values({ entity: stored.entity, source, reason: "skipped" })
          .onConflictDoNothing()
          .run();
      for (const op of ops) {
        const row = op.row.n;
        if (!op.target) {
          const made = handler.create(db, op.values, op.row);
          const key = stored.from && deletedKeyOf(handler, op.values, op.row.source);
          if (key) clearDeleted(db, stored.entity, key);
          if (made !== false)
            written.push({
              event: "created",
              values: op.values,
              row,
              ...(typeof made === "string" && { id: made }),
            });
          continue;
        }
        const patch = mergeValues(
          columns,
          op.policy,
          op.values,
          op.target.values,
          editedOf.get(row),
          op.columnPolicies,
        );
        // Prints picked in the review, names taken from the folder, or a row you archived coming
        // back are a change of their own, and so is linking a row to its source for the first time
        // (else "keep my edits" with nothing to write leaves it unlinked and offered again).
        const first = linking(op.target.id, op.row.source);
        if (
          !Object.keys(patch).length &&
          !op.row.prints &&
          !op.row.fromFolder &&
          !op.target.archived &&
          !first
        )
          continue;
        handler.update(db, op.target, patch, op.row);
        // Linked by you: a mark of it (deleted, or unlinked from a spool) is gone.
        const key = first && handler.exclusive && deletedKeyOf(handler, op.values, op.row.source);
        if (key) clearDeleted(db, stored.entity, key);
        written.push({ event: "updated", values: op.values, row, id: op.target.id });
      }
    });
    const created = written.filter((w) => w.event === "created").length;
    const updated = written.length - created;
    const invalid = current.rows.filter((r) => r.status === "invalid");
    const skipped = current.rows.length - invalid.length - created - updated;
    if (backup || created || updated)
      db.insert(schema.importRuns)
        .values({
          source: stored.from?.kind ?? "file",
          type: stored.entity,
          fileName: stored.fileName ?? null,
          created,
          updated,
          skipped,
          invalid: invalid.length,
          errors: invalid
            .slice(0, 50)
            .flatMap((r) => r.errors.map((e) => ({ row: r.row, ...e })))
            .slice(0, 50),
          backup,
        })
        .run();
    snapshot(stored, new Set(written.map((w) => w.row)), !!backup);
    // What is still there for a person (or the next run) once this one is done.
    const left = stored.from ? preview(stored).rows.filter((r) => r.auto) : [];
    return { created, updated, skipped, pending: left.length, left, written, invalid };
  }

  return { handlers, save, load, drop, preview, plan, write };
}

export type Review = ReturnType<typeof createReview>;
