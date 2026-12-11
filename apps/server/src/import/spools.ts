import {
  type ImportCell,
  type ImportTarget,
  type ImportValues,
  matchSpoolRows,
  type SpoolStatus,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, isNotNull, isNull } from "drizzle-orm";
import {
  filamentBrandIdFor,
  filamentMaterialIdFor,
  presetLabel,
  spoolColumns,
  spoolName,
} from "../lib/catalog.ts";
import { assertNumberFree, freeNumber, numberCell } from "../lib/numbers.ts";
import { heldBy, linkSpool, spoolsByKey } from "../lib/spoolSources.ts";
import { createSpool, setRemaining } from "../lib/spools.ts";
import { find, type RefRow, refOf } from "./prints.ts";
import type { WriteRow } from "./review.ts";

const { filamentBrands, filamentMaterials, filamentPresets, spools } = schema;

export const num = (c: ImportCell | undefined) => (typeof c === "number" ? c : null);
export const str = (c: ImportCell | undefined) => (typeof c === "string" ? c : null);
// Date-only values are stored as noon UTC, like the spool form does.
const noon = (c: ImportCell | undefined) =>
  typeof c === "string" ? new Date(`${c}T12:00:00Z`).toISOString() : null;
const day = (iso: string | null) => iso?.slice(0, 10) ?? null;
/** A spool's filament columns as its row's fields; a name that is only the material is none. */
function filament(db: Db, v: ImportValues) {
  const material = str(v.material) ?? "";
  const name = str(v.name)?.trim() || null;
  return {
    brandId: filamentBrandIdFor(db, str(v.brand) ?? ""),
    materialId: filamentMaterialIdFor(db, material),
    name: name?.toLowerCase() === material.trim().toLowerCase() ? null : name,
  };
}
/** One spelling per name, the first one seen. */
export const distinct = (names: string[]) => [
  ...new Map(names.filter(Boolean).map((n) => [n.toLowerCase(), n])).values(),
];

export const names = (
  db: Db,
  table: typeof filamentBrands | typeof filamentMaterials,
  /** For what a template offers; a name match still finds an archived row (ADR-0018). */
  activeOnly = false,
) =>
  db
    .select({ name: table.name })
    .from(table)
    .where(activeOnly ? isNull(table.archivedAt) : undefined)
    .orderBy(table.name)
    .all()
    .map((r) => r.name);

/** Every spool's display name, archived ones too. */
export const spoolLabels = (db: Db) =>
  new Map(
    db
      .select({ id: spools.id, name: spoolName })
      .from(spools)
      .all()
      .map((s) => [s.id, s.name] as const),
  );

/**
 * Filament presets a spool's Filament preset cell can name: by name, or by source key
 * (`bambu-studio:system/Bambu PLA Basic`), which tells apart two slicers' presets of one name.
 * `cell`: what an export writes, the name unless another preset answers to it too.
 */
function presetRefs(db: Db) {
  const rows: (RefRow & { archivedAt: string | null })[] = db
    .select({
      id: filamentPresets.id,
      label: presetLabel,
      source: filamentPresets.sourcePreset,
      archivedAt: filamentPresets.archivedAt,
    })
    .from(filamentPresets)
    .orderBy(presetLabel)
    .all()
    .map((p) => ({
      id: p.id,
      number: null,
      archivedAt: p.archivedAt,
      keys: p.source ? [p.label, p.source] : [p.label],
    }));
  const ref = refOf(rows);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cell = (id: string | null) => {
    const r = id ? byId.get(id) : undefined;
    if (!r) return null;
    return find(ref, r.keys[0]) === r.id ? r.keys[0] : (r.keys[1] ?? r.keys[0]);
  };
  return { ref, rows, cell };
}

/** Active spools, or the vendor's spools you archived, in the shape of the import columns. */
const spoolTargets = (db: Db, archived = false): ImportTarget[] => {
  const presets = presetRefs(db);
  return db
    .select({ spool: spoolColumns, label: spoolName })
    .from(spools)
    .where(archived ? isNotNull(spools.archivedAt) : isNull(spools.archivedAt))
    .orderBy(spools.number)
    .all()
    .filter(({ spool: s }) => !archived || s.sources.length > 0)
    .map(({ spool: s, label }) => ({
      id: s.id,
      label,
      ...(archived && { archived: true }),
      values: {
        number: s.number,
        brand: s.brand || null,
        material: s.material,
        name: s.name,
        colorHex: s.colorHex.toLowerCase(),
        colorName: s.colorName,
        initialGrams: s.initialGrams,
        remainingGrams: s.remainingGrams,
        emptyWeightGrams: s.emptyWeightGrams,
        pricePaid: s.pricePaid,
        purchasedAt: day(s.purchasedAt),
        openedAt: day(s.openedAt),
        location: s.location,
        status: s.status,
        preset: presets.cell(s.presetId),
      },
    }));
};

/** Spools from a file or an integration: the brand and material are found by name or created. */
export const spoolImport = {
  /** Active spools, in the shape of the import columns. */
  targets: (db: Db) => spoolTargets(db),

  match: matchSpoolRows,

  /** The names the template's dropdowns offer. */
  refs: (db: Db) => {
    const presets = presetRefs(db);
    return {
      filamentBrands: names(db, filamentBrands, true),
      filamentMaterials: names(db, filamentMaterials, true),
      filamentPresets: presets.rows
        .filter((r) => !r.archivedAt)
        .map((r) => presets.cell(r.id) ?? ""),
    };
  },

  /** A preset is never created by an import: the one a cell names must exist, and only once. */
  check(db: Db, v: ImportValues) {
    return v.preset != null && !find(presetRefs(db).ref, v.preset)
      ? [{ column: "preset", code: "unresolved" as const }]
      : [];
  },

  /** Brands and materials the rows name that aren't there yet. */
  missing(db: Db, rows: ImportValues[]) {
    const lacking = (key: string, table: typeof filamentBrands | typeof filamentMaterials) => {
      const have = new Set(names(db, table).map((n) => n.toLowerCase()));
      return distinct(rows.map((r) => str(r[key]) ?? "")).filter((n) => !have.has(n.toLowerCase()));
    };
    return {
      filamentBrands: lacking("brand", filamentBrands),
      filamentMaterials: lacking("material", filamentMaterials),
    };
  },

  /** Every link of every spool: one spool can be in several libraries. */
  bySource: (db: Db) => spoolsByKey(db),
  /** A vendor's spool you archived comes back by its source key. */
  archived(db: Db) {
    const bySource = spoolsByKey(db, true);
    return {
      targets: spoolTargets(db, true),
      of: (source: string | undefined) => (source && bySource.get(source)) || null,
    };
  },
  // Two spools of one library are two rolls; a spool another library brought in can be this one.
  // A change to a spool you have follows the sync type's `merge` (default: you review it).
  exclusive: heldBy,
  // A spool from a library whose colour couldn't be read is never created grey: a person fills it.
  requiredNew: ["colorHex"],

  create(db: Db, v: ImportValues, row: WriteRow) {
    // No weight = not known yet (a synced spool you weigh later).
    const initialGrams = num(v.initialGrams);
    createSpool(db, {
      ...filament(db, v),
      source: row.source,
      // A number another spool has ("import as new" of an exported row) gets the next free one.
      number: freeNumber(db, spools, numberCell(v.number)),
      colorHex: str(v.colorHex) ?? undefined,
      colorName: str(v.colorName),
      initialGrams,
      remainingGrams: num(v.remainingGrams) ?? initialGrams,
      emptyWeightGrams: num(v.emptyWeightGrams),
      pricePaid: num(v.pricePaid),
      purchasedAt: noon(v.purchasedAt),
      openedAt: noon(v.openedAt),
      location: str(v.location),
      status: (str(v.status) as SpoolStatus | null) ?? undefined,
      presetId: v.preset == null ? null : find(presetRefs(db).ref, v.preset),
    });
  },

  /** Writes `patch` (only the values that change) to the spool. */
  update(db: Db, target: ImportTarget, patch: ImportValues, row: WriteRow) {
    const { brand, material, name, remainingGrams, purchasedAt, openedAt, preset, ...fields } =
      patch;
    // The other keys are named like the table's columns.
    const set: Record<string, unknown> = { ...fields };
    if ("number" in set) set.number = numberCell(fields.number) ?? undefined;
    assertNumberFree(db, spools, "spool", numberCell(fields.number), target.id);
    if (target.archived) set.archivedAt = null;
    if (purchasedAt != null) set.purchasedAt = noon(purchasedAt);
    if (openedAt != null) set.openedAt = noon(openedAt);
    // A vendor names a filament its own way: its spool never changes yours.
    if (!row.source && [brand, material, name].some((n) => n !== undefined))
      Object.assign(set, filament(db, { ...target.values, ...patch }));
    // Nor its preset: a library has none (6.4.0 Step 10).
    if (!row.source && preset != null) set.presetId = find(presetRefs(db).ref, preset);
    if (Object.keys(set).length) db.update(spools).set(set).where(eq(spools.id, target.id)).run();
    // A spool entered by hand, or another library brought in, is linked to this library's spool,
    // so the next run knows it.
    if (row.source) linkSpool(db, target.id, row.source);
    // The remaining weight only ever changes through the ledger.
    if (typeof remainingGrams === "number")
      setRemaining(db, target.id, "correction", remainingGrams);
  },
};
