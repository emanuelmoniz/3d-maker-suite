import {
  articleKey,
  type ImportErrorCode,
  type ImportTarget,
  type ImportValues,
  matchRowsOn,
  parseCode,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { HttpError } from "../errors.ts";
import {
  colorBrand,
  colorFilamentName,
  colorMaterial,
  filamentBrandIdFor,
  filamentMaterialIdFor,
  nameBrand,
  nameKey,
  nameMaterial,
} from "../lib/catalog.ts";
import { archivedByName } from "./catalog.ts";
import type { ImportHandler, StoredRow, WriteRow } from "./review.ts";
import { distinct, names, str } from "./spools.ts";

const { filamentBrands, filamentColors, filamentMaterials, filamentNames, filamentCodes } = schema;

/** A codes cell: codes separated by commas, trimmed, the empty ones left out. */
const list = (v: ImportValues, key: string) =>
  (str(v[key]) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** A gtin as the app shows it: a 14-digit one starting with 0 without that 0 (ADR-0029). */
const shownGtin = (code: string) => (code.startsWith("0") ? code.slice(1) : code);

/** A codes cell sorted, without twins; null when empty, as the targets have it. */
const cell = (codes: Iterable<string>) => [...new Set(codes)].sort().join(", ") || null;

const nameRows = (db: Db, archived: boolean) =>
  db
    .select({
      id: filamentNames.id,
      name: filamentNames.name,
      brand: nameBrand,
      material: nameMaterial,
    })
    .from(filamentNames)
    .where(archived ? isNotNull(filamentNames.archivedAt) : isNull(filamentNames.archivedAt))
    .orderBy(filamentNames.name)
    .all();

/** Active names, or archived ones, in the shape of the import columns. */
const nameTargets = (db: Db, archived = false): ImportTarget[] =>
  nameRows(db, archived).map((n) => ({
    id: n.id,
    label: [n.brand, n.material, n.name].filter(Boolean).join(" "),
    ...(archived && { archived: true }),
    values: { brand: n.brand || null, material: n.material, name: n.name },
  }));

const colorRows = (db: Db, archived: boolean) =>
  db
    .select({
      id: filamentColors.id,
      colorName: filamentColors.colorName,
      colorHex: filamentColors.colorHex,
      name: colorFilamentName,
      brand: colorBrand,
      material: colorMaterial,
    })
    .from(filamentColors)
    .where(archived ? isNotNull(filamentColors.archivedAt) : isNull(filamentColors.archivedAt))
    .orderBy(filamentColors.colorName)
    .all();

/** The codes of every color, grouped by it. */
const codesByColor = (db: Db) => {
  const byColor = new Map<string, { gtin: string[]; articles: string[] }>();
  for (const c of db
    .select({ colorId: filamentCodes.colorId, kind: filamentCodes.kind, code: filamentCodes.code })
    .from(filamentCodes)
    .all()) {
    const e = byColor.get(c.colorId) ?? { gtin: [], articles: [] };
    (c.kind === "gtin" ? e.gtin : e.articles).push(c.code);
    byColor.set(c.colorId, e);
  }
  return byColor;
};

/** Active colors, or archived ones, in the shape of the import columns; codes as the app shows them. */
const colorTargets = (db: Db, archived = false): ImportTarget[] => {
  const codes = codesByColor(db);
  return colorRows(db, archived).map((c) => {
    const k = codes.get(c.id) ?? { gtin: [], articles: [] };
    return {
      id: c.id,
      label: [c.brand, c.material, c.name, c.colorName].filter(Boolean).join(" "),
      ...(archived && { archived: true }),
      values: {
        brand: c.brand || null,
        material: c.material,
        name: c.name,
        colorName: c.colorName,
        colorHex: c.colorHex,
        barcodes: cell(k.gtin.map(shownGtin)),
        articles: cell(k.articles),
      },
    };
  });
};

/** A barcode cell's part as the targets list it; one that isn't a gtin stays as it is (`check`). */
const shownCode = (part: string) => {
  const parsed = parseCode(part);
  return parsed?.kind === "gtin" ? shownGtin(parsed.code) : part;
};

/** The ids of the color a row names, active or archived: one query per row, not a read of every color. */
function colorIdsOf(db: Db, v: ImportValues): string[] {
  const nocase = (column: SQLiteColumn, text: string) => sql`${column} = ${text} COLLATE NOCASE`;
  const brand = str(v.brand);
  return db
    .select({ id: filamentColors.id })
    .from(filamentColors)
    .innerJoin(filamentNames, eq(filamentColors.nameId, filamentNames.id))
    .innerJoin(filamentMaterials, eq(filamentNames.materialId, filamentMaterials.id))
    .leftJoin(filamentBrands, eq(filamentNames.brandId, filamentBrands.id))
    .where(
      and(
        nocase(filamentColors.colorName, str(v.colorName) ?? ""),
        nocase(filamentNames.name, str(v.name) ?? ""),
        nocase(filamentMaterials.name, str(v.material) ?? ""),
        brand ? nocase(filamentBrands.name, brand) : isNull(filamentNames.brandId),
      ),
    )
    .all()
    .map((c) => c.id);
}

/**
 * The row's codes as the targets list them, plus the ones its color has already: an import never
 * removes a code, so a file without a code you added by hand is no change.
 */
function canonCodes(db: Db, v: ImportValues): ImportValues {
  if (v.barcodes == null && v.articles == null) return v;
  const ids = colorIdsOf(db, v);
  const has = ids.length
    ? db
        .select({ kind: filamentCodes.kind, code: filamentCodes.code })
        .from(filamentCodes)
        .where(inArray(filamentCodes.colorId, ids))
        .all()
    : [];
  const out = { ...v };
  if (v.barcodes != null)
    out.barcodes = cell([
      ...list(v, "barcodes").map(shownCode),
      ...has.filter((c) => c.kind === "gtin").map((c) => shownGtin(c.code)),
    ]);
  if (v.articles != null)
    out.articles = cell([
      ...list(v, "articles").map(articleKey),
      ...has.filter((c) => c.kind !== "gtin").map((c) => c.code),
    ]);
  return out;
}

/**
 * The active name row of that brand, material and name (ignoring case), or a new one: brand and
 * material found or created, as the presets do. Null when an archived name has it: the row is
 * offered as a skip against it and nothing is added.
 */
function nameIdFor(db: Db, brand: string, material: string, name: string): string | null {
  const brandId = filamentBrandIdFor(db, brand);
  const materialId = filamentMaterialIdFor(db, material);
  const found = db
    .select({ id: filamentNames.id })
    .from(filamentNames)
    .where(
      and(
        brandId ? eq(filamentNames.brandId, brandId) : isNull(filamentNames.brandId),
        eq(filamentNames.materialId, materialId),
        sql`${filamentNames.name} = ${name} COLLATE NOCASE`,
        isNull(filamentNames.archivedAt),
      ),
    )
    .get();
  if (found) return found.id;
  return (
    db
      .insert(filamentNames)
      .values({ brandId, materialId, name })
      .onConflictDoNothing()
      .returning({ id: filamentNames.id })
      .get()?.id ?? null
  );
}

type Code = { kind: "gtin" | "article"; code: string; grams: number | null; refill: boolean };

/**
 * The codes a row carries: its barcode and article cells (no weight), and a sync row's sizes
 * (Step 19's format). A size's weight and refill win over a cell's empty ones (6.8.0 Step 54);
 * a code in two sizes keeps the first weight it has and is a refill when any of them is.
 */
function codesOf(v: ImportValues, row: Pick<StoredRow, "raw">): Code[] {
  const codes = new Map<string, Code>();
  const sized = new Set<string>();
  for (const part of list(v, "barcodes")) {
    const parsed = parseCode(part);
    if (parsed?.kind === "gtin")
      codes.set(`gtin:${parsed.code}`, {
        kind: "gtin",
        code: parsed.code,
        grams: null,
        refill: false,
      });
  }
  for (const part of list(v, "articles")) {
    const code = articleKey(part);
    if (code) codes.set(`article:${code}`, { kind: "article", code, grams: null, refill: false });
  }
  const put = (kind: Code["kind"], code: string, grams: number | null, refill: boolean) => {
    const key = `${kind}:${code}`;
    const earlier = codes.get(key);
    if (!earlier || !sized.has(key)) codes.set(key, { kind, code, grams, refill });
    else
      codes.set(key, {
        kind,
        code,
        grams: earlier.grams ?? grams,
        refill: earlier.refill || refill,
      });
    sized.add(key);
  };
  const sizes = row.raw.sizes;
  if (Array.isArray(sizes))
    for (const size of sizes) {
      if (!Array.isArray(size)) continue;
      const [gtin, article, grams, refill] = size as [
        string | null,
        string | null,
        number | null,
        0 | 1,
      ];
      const parsed = gtin ? parseCode(gtin) : null;
      if (parsed?.kind === "gtin") put("gtin", parsed.code, grams ?? null, refill === 1);
      if (article) put("article", articleKey(article), grams ?? null, refill === 1);
    }
  return [...codes.values()];
}

/**
 * Adds the codes the color doesn't have yet; an import or a sync never removes one. A stored code
 * without a weight takes the row's weight and refill; one with a weight keeps both (6.8.0 Step 54).
 */
function addCodes(db: Db, colorId: string, v: ImportValues, row: WriteRow) {
  const codes = codesOf(v, row);
  if (!codes.length) return;
  db.insert(filamentCodes)
    .values(
      codes.map((c) => ({ colorId, kind: c.kind, code: c.code, grams: c.grams, refill: c.refill })),
    )
    .onConflictDoUpdate({
      target: [filamentCodes.colorId, filamentCodes.kind, filamentCodes.code],
      set: {
        grams: sql`coalesce(${filamentCodes.grams}, excluded.grams)`,
        refill: sql`CASE WHEN ${filamentCodes.grams} IS NULL AND excluded.grams IS NOT NULL THEN excluded.refill ELSE ${filamentCodes.refill} END`,
      },
    })
    .run();
}

/**
 * The filament database's weight and refill for the codes a color has stored without a weight
 * (an older version dropped them): a sync does this while it reads, as a sync never writes a row
 * it sees no change in. A code with a weight is never touched. Returns how many codes it filled.
 */
export function fillCodeWeights(db: Db, rows: StoredRow[]): number {
  // The codes still without a weight: once they are filled, a run (16k colors with every brand)
  // reads nothing more than this.
  const empty = new Set(
    db
      .select({ kind: filamentCodes.kind, code: filamentCodes.code })
      .from(filamentCodes)
      .where(isNull(filamentCodes.grams))
      .all()
      .map((c) => `${c.kind}:${c.code}`),
  );
  if (!empty.size) return 0;
  // The reads first (one query per row that has such a code), then every write in one transaction.
  const plan: { ids: string[]; code: Code }[] = [];
  for (const row of rows) {
    if (!Array.isArray(row.raw.sizes)) continue;
    const v = row.raw as ImportValues;
    const weighed = codesOf(v, row).filter(
      (c) => c.grams !== null && empty.has(`${c.kind}:${c.code}`),
    );
    if (!weighed.length) continue;
    const ids = colorIdsOf(db, v);
    if (ids.length) for (const code of weighed) plan.push({ ids, code });
  }
  if (!plan.length) return 0;
  return db.transaction((tx) => {
    let filled = 0;
    for (const { ids, code: c } of plan)
      filled += tx
        .update(filamentCodes)
        .set({ grams: c.grams, refill: c.refill })
        .where(
          and(
            inArray(filamentCodes.colorId, ids),
            eq(filamentCodes.kind, c.kind),
            eq(filamentCodes.code, c.code),
            isNull(filamentCodes.grams),
          ),
        )
        .run().changes;
    return filled;
  });
}

/** Writes `set` (keys named like the table's columns); a name another row has is a 409, like the API's. */
function saveRow(
  db: Db,
  table: typeof filamentNames | typeof filamentColors,
  id: string,
  set: Record<string, unknown>,
) {
  if (!Object.keys(set).length) return;
  try {
    // Loosely typed on purpose: one write for two tables.
    const t = table as typeof filamentNames;
    db.update(t)
      .set(set as never)
      .where(eq(t.id, id))
      .run();
  } catch (e) {
    if (String((e as Error).message).includes("UNIQUE"))
      throw new HttpError(409, "duplicate", "This name already exists");
    throw e;
  }
}

/** The brands and materials the rows name that aren't there yet. */
const missingBrandsMaterials = (db: Db, rows: ImportValues[]) => {
  const brands = new Set(names(db, filamentBrands).map((n) => n.toLowerCase()));
  const materials = new Set(names(db, filamentMaterials).map((n) => n.toLowerCase()));
  const lacking = (key: string, have: Set<string>) =>
    distinct(rows.map((r) => str(r[key]) ?? "")).filter((n) => !have.has(n.toLowerCase()));
  return {
    filamentBrands: lacking("brand", brands),
    filamentMaterials: lacking("material", materials),
  };
};

/**
 * Filament names from a file or a source: brand and material found by name or created, the name
 * itself created when missing. A name you archived comes back as a skip against it.
 */
export const filamentNameImport: ImportHandler = {
  targets: (db: Db) => nameTargets(db),

  deletedKey: (v) => nameKey(str(v.brand), str(v.material), str(v.name)),

  // A name made by hand with the same brand, material and name is the row's twin.
  match: matchRowsOn("brand", "material", "name"),

  archived: (db: Db) => archivedByName(nameTargets(db, true), "brand", "material", "name"),

  /** The names the template's dropdowns offer. */
  refs: (db: Db) => ({
    filamentBrands: names(db, filamentBrands, true),
    filamentMaterials: names(db, filamentMaterials, true),
  }),

  missing: missingBrandsMaterials,

  create: (db: Db, v: ImportValues) =>
    nameIdFor(db, str(v.brand) ?? "", str(v.material) ?? "", str(v.name) ?? "") ?? false,

  update(db: Db, target: ImportTarget, patch: ImportValues) {
    const set: Record<string, unknown> = {};
    if ("brand" in patch) set.brandId = filamentBrandIdFor(db, str(patch.brand) ?? "");
    if ("material" in patch) set.materialId = filamentMaterialIdFor(db, str(patch.material) ?? "");
    if ("name" in patch) set.name = str(patch.name) ?? "";
    if (target.archived) set.archivedAt = null;
    saveRow(db, filamentNames, target.id, set);
  },
};

/**
 * Filament colors from a file or a source: the name they hang on is found or created, and every
 * code of the row (cells and a sync's sizes) is added when the color doesn't have it yet. A code
 * you added by hand is never removed by an import or a sync.
 */
export const filamentColorImport: ImportHandler = {
  targets: (db: Db) => colorTargets(db),

  deletedKey: (v) => nameKey(str(v.brand), str(v.material), str(v.name), str(v.colorName)),

  // A color made by hand with the same brand, material, name and color is the row's twin.
  match: matchRowsOn("brand", "material", "name", "colorName"),

  archived: (db: Db) =>
    archivedByName(colorTargets(db, true), "brand", "material", "name", "colorName"),

  /** The names the template's dropdowns offer. */
  refs: (db: Db) => ({
    filamentBrands: names(db, filamentBrands, true),
    filamentMaterials: names(db, filamentMaterials, true),
  }),

  /** A barcode cell that is not a valid gtin. */
  check(_db: Db, v: ImportValues) {
    const errors: { column: string; code: ImportErrorCode }[] = [];
    for (const part of list(v, "barcodes")) {
      const parsed = parseCode(part);
      if (parsed?.kind !== "gtin") errors.push({ column: "barcodes", code: "invalid_code" });
    }
    return errors;
  },

  canon: canonCodes,

  /** Brands, materials and names the rows name that aren't there yet. */
  missing(db: Db, rows: ImportValues[]) {
    const have = new Set(nameRows(db, false).map((n) => nameKey(n.brand, n.material, n.name)));
    const missingNames = distinct(
      rows
        .filter(
          (r) => !have.has(nameKey(str(r.brand) ?? "", str(r.material) ?? "", str(r.name) ?? "")),
        )
        .map((r) => str(r.name) ?? ""),
    );
    return {
      ...missingBrandsMaterials(db, rows),
      ...(missingNames.length && { filamentNames: missingNames }),
    };
  },

  create(db: Db, v: ImportValues, row: WriteRow) {
    const nameId = nameIdFor(db, str(v.brand) ?? "", str(v.material) ?? "", str(v.name) ?? "");
    // An archived name has it: the row is offered as a skip against it, nothing is added.
    if (!nameId) return false;
    const made = db
      .insert(filamentColors)
      .values({ nameId, colorName: str(v.colorName) ?? "", colorHex: str(v.colorHex) ?? "#808080" })
      .onConflictDoNothing()
      .returning({ id: filamentColors.id })
      .get();
    if (!made) return false;
    addCodes(db, made.id, v, row);
    return made.id;
  },

  update(db: Db, target: ImportTarget, patch: ImportValues, row: WriteRow) {
    const cur = db.select().from(filamentColors).where(eq(filamentColors.id, target.id)).get();
    if (!cur) return;
    const set: Record<string, unknown> = {};
    if ("brand" in patch || "material" in patch || "name" in patch) {
      const now = db
        .select({ brand: nameBrand, material: nameMaterial, name: filamentNames.name })
        .from(filamentNames)
        .where(eq(filamentNames.id, cur.nameId))
        .get();
      if (now) {
        const nameId = nameIdFor(
          db,
          "brand" in patch ? (str(patch.brand) ?? "") : now.brand,
          "material" in patch ? (str(patch.material) ?? "") : now.material,
          "name" in patch ? (str(patch.name) ?? "") : now.name,
        );
        if (nameId) set.nameId = nameId;
      }
    }
    if ("colorName" in patch) set.colorName = str(patch.colorName) ?? "";
    if ("colorHex" in patch) set.colorHex = str(patch.colorHex) ?? "#808080";
    if (target.archived) set.archivedAt = null;
    saveRow(db, filamentColors, target.id, set);
    addCodes(db, target.id, patch, row);
  },
};
