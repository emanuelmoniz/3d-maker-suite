import {
  articleKey,
  type CatalogHit,
  colorsOf,
  type DatabaseColors,
  type DatabaseColorsQuery,
  type FilamentCatalog,
  findByArticle,
  findByCode,
  materialFor,
  type ParsedCode,
  parseCode,
  type ScanDatabaseHit,
  type ScanLookup,
  type ScanLookupQuery,
  type ScanSuggest,
  type ScanSuggestQuery,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { HttpError } from "../errors.ts";
import type { FilamentCopies } from "../integrations/filamentCopy.ts";
import type { Syncer } from "../integrations/sync.ts";
import { idByName } from "./catalog.ts";

const {
  filamentBrands,
  filamentColors,
  filamentCodes,
  filamentMaterials,
  filamentNames,
  integrations,
} = schema;

/** The code the lookup works on: a scanned `code`, a brand's `article`, or none (invalid). */
type QueryCode = ParsedCode | { kind: "article"; code: string };

function parsedOf(q: ScanLookupQuery): QueryCode {
  if (q.code) return parseCode(q.code, q.format) ?? { kind: "invalid" };
  if (q.article) return { kind: "article", code: articleKey(q.article) };
  return { kind: "invalid" };
}

/** The enabled integrations with a filament database: a copy, or one their instance can fetch. */
function databaseIntegrations(db: Db, copies: FilamentCopies, syncer: Syncer): string[] {
  const rows = db.select().from(integrations).where(eq(integrations.enabled, true)).all();
  return rows
    .filter((row) => {
      if (copies.current(row.id)) return true;
      try {
        return !!syncer.instanceOf(row.id, AbortSignal.timeout(5_000)).filamentCatalog;
      } catch {
        return false;
      }
    })
    .map((row) => row.id);
}

/** The Catalog's active colors holding the code; for an `article`, of that brand only. */
function catalogHits(db: Db, parsed: QueryCode, brand: string | undefined) {
  if (parsed.kind === "invalid") return [];
  const rows = db
    .select({
      colorId: filamentColors.id,
      brandId: filamentNames.brandId,
      brand: filamentBrands.name,
      materialId: filamentNames.materialId,
      material: filamentMaterials.name,
      name: filamentNames.name,
      colorName: filamentColors.colorName,
      colorHex: filamentColors.colorHex,
      grams: filamentCodes.grams,
      refill: filamentCodes.refill,
    })
    .from(filamentCodes)
    .innerJoin(filamentColors, eq(filamentCodes.colorId, filamentColors.id))
    .innerJoin(filamentNames, eq(filamentColors.nameId, filamentNames.id))
    .leftJoin(filamentBrands, eq(filamentNames.brandId, filamentBrands.id))
    .innerJoin(filamentMaterials, eq(filamentNames.materialId, filamentMaterials.id))
    .where(
      and(
        eq(filamentCodes.kind, parsed.kind),
        eq(filamentCodes.code, parsed.code),
        isNull(filamentColors.archivedAt),
        parsed.kind === "article"
          ? sql`${filamentBrands.name} = ${brand ?? ""} COLLATE NOCASE`
          : undefined,
      ),
    )
    .all();
  return rows.map((r) => ({ ...r, brand: r.brand ?? "" }));
}

/** The Catalog color of that brand, name and color (active) without this code, if there is one. */
function colorWithoutCode(
  db: Db,
  brand: string,
  name: string,
  colorName: string,
  code: QueryCode | undefined,
): string | null {
  const row = db
    .select({ id: filamentColors.id })
    .from(filamentColors)
    .innerJoin(filamentNames, eq(filamentColors.nameId, filamentNames.id))
    .innerJoin(filamentBrands, eq(filamentNames.brandId, filamentBrands.id))
    .where(
      and(
        isNull(filamentColors.archivedAt),
        sql`${filamentBrands.name} = ${brand} COLLATE NOCASE`,
        sql`${filamentNames.name} = ${name} COLLATE NOCASE`,
        sql`${filamentColors.colorName} = ${colorName} COLLATE NOCASE`,
        code && code.kind !== "invalid"
          ? sql`NOT EXISTS (SELECT 1 FROM ${filamentCodes} WHERE ${filamentCodes.colorId} = ${filamentColors.id} AND ${filamentCodes.kind} = ${code.kind} AND ${filamentCodes.code} = ${code.code})`
          : undefined,
      ),
    )
    .get();
  return row?.id ?? null;
}

/** A database hit with the Catalog's brand, material and color ids resolved where it has them. */
function databaseHit(
  db: Db,
  integrationId: string,
  hit: CatalogHit,
  code: QueryCode | undefined,
  materialNames: string[],
): ScanDatabaseHit {
  const material = materialFor(
    { brand: hit.brand, material: hit.material, name: hit.name },
    materialNames,
  );
  return {
    integrationId,
    brand: hit.brand,
    brandId: idByName(db, filamentBrands, hit.brand) ?? null,
    material: hit.material,
    materialId: material.exists ? (idByName(db, filamentMaterials, material.name) ?? null) : null,
    name: hit.name,
    colorName: hit.colorName,
    colorHex: hit.hex,
    grams: hit.grams,
    refill: hit.refill,
    colorId: colorWithoutCode(db, hit.brand, hit.name, hit.colorName, code),
    slugs: {
      brand: hit.brandSlug,
      material: hit.materialSlug,
      name: hit.nameSlug,
      color: hit.colorSlug,
    },
    codes: hit.codes,
  };
}

const materialNamesOf = (db: Db) =>
  db
    .select({ name: filamentMaterials.name })
    .from(filamentMaterials)
    .all()
    .map((r) => r.name);

function searchCopies(
  db: Db,
  copies: FilamentCopies,
  parsed: QueryCode,
  brand: string | undefined,
  ids: string[],
): ScanDatabaseHit[] {
  const materialNames = materialNamesOf(db);
  const hits: ScanDatabaseHit[] = [];
  for (const id of ids) {
    const copy = copies.current(id);
    if (!copy) continue;
    const found =
      parsed.kind === "article"
        ? findByArticle(copy.catalog, brand ?? "", parsed.code)
        : findByCode(copy.catalog, parsed);
    for (const hit of found) hits.push(databaseHit(db, id, hit, parsed, materialNames));
  }
  return hits;
}

/**
 * The scan's lookup (ADR-0029): the Catalog's codes first, then a filament database copy's, then
 * (once a day) a newer copy's. The first that finds something wins; nothing is ever an error, and
 * the code is compared here only — nothing about it is sent anywhere.
 */
export async function lookup(
  db: Db,
  copies: FilamentCopies,
  syncer: Syncer,
  q: ScanLookupQuery,
): Promise<ScanLookup> {
  const parsed = parsedOf(q);
  const ids = databaseIntegrations(db, copies, syncer);
  const hasDatabase = ids.length > 0;
  if (parsed.kind === "invalid")
    return { parsed, catalog: [], database: [], hasDatabase, checkedOnline: false };
  const catalog = catalogHits(db, parsed, q.brand);
  if (catalog.length) return { parsed, catalog, database: [], hasDatabase, checkedOnline: false };
  let database = searchCopies(db, copies, parsed, q.brand, ids);
  let checkedOnline = false;
  if (!database.length && hasDatabase) {
    // Nothing found: ask for a newer copy, at most once a day; offline answers at once with nothing.
    for (const id of ids) {
      // Asked: the check went through (a new `checkedAt`) or failed (offline keeps `checkedAt`).
      const before = copies.status(id).checkedAt;
      const result = await copies.refreshIfDue(id);
      if (result.error || copies.status(id).checkedAt !== before) checkedOnline = true;
    }
    if (checkedOnline) database = searchCopies(db, copies, parsed, q.brand, ids);
  }
  return { parsed, catalog: [], database, hasDatabase, checkedOnline };
}

/** The copy's colors holding the code: a gtin through `findByCode`, a filament code through `findByArticle`. */
function hitsOf(catalog: FilamentCatalog, q: ScanSuggestQuery) {
  if (!q.code) return [];
  const parsed = parseCode(q.code);
  if (!parsed || parsed.kind === "invalid") return [];
  if (parsed.kind === "gtin") return findByCode(catalog, parsed);
  return findByArticle(catalog, q.brand ?? "", parsed.code);
}

/**
 * The copy holds `code` with another weight or refill than the query's (Step 53): a correction the
 * user can suggest. The query without `grams` and `refill` says nothing about them, so nothing
 * differs; a query with them matches a hit when both given values are the same.
 */
function differsFrom(hits: ReturnType<typeof hitsOf>, q: ScanSuggestQuery): boolean {
  if (q.grams === undefined && q.refill === undefined) return false;
  return !hits.some(
    (h) =>
      (q.grams === undefined || h.grams === Number(q.grams)) &&
      (q.refill === undefined || h.refill === (q.refill === "true")),
  );
}

/**
 * The database's own editor page for the identified filament (Step 26): the deepest path whose
 * slugs the first enabled copy has, for that brand (ignoring case), its material (the color whose
 * material name matches, or the name's own color's), name and color; `/brands` when the brand
 * isn't there. Nothing is sent to the database: the user opens the page and submits there.
 */
export function suggest(db: Db, copies: FilamentCopies, q: ScanSuggestQuery): ScanSuggest {
  let catalog: FilamentCatalog | null = null;
  for (const row of db.select().from(integrations).where(eq(integrations.enabled, true)).all()) {
    const copy = copies.current(row.id);
    if (copy) {
      catalog = copy.catalog;
      break;
    }
  }
  if (!catalog) throw new HttpError(404, "no_database", "No filament database copy");

  const hits = hitsOf(catalog, q);
  const known = hits.length > 0;
  const differs = known && differsFrom(hits, q);
  const same = (a: string, b: string | undefined) =>
    b !== undefined && a.toLowerCase() === b.toLowerCase();
  const brand = catalog.brands.find(([, name]) => same(name, q.brand));
  if (!brand) return { url: `${catalog.url}/brands`, level: "brands", known, differs };
  const base = `${catalog.url}/brands/${brand[0]}`;
  const colors = catalog.colors.filter((c) => catalog.brands[c[0]] === brand);
  const material =
    colors.find((c) => same(c[1], q.material)) ?? colors.find((c) => same(c[3], q.name));
  if (!material) return { url: base, level: "brand", known, differs };
  const name = colors.find((c) => same(c[1], material[1]) && same(c[3], q.name));
  if (!name) return { url: `${base}/${material[2]}`, level: "material", known, differs };
  const color = colors.find(
    (c) => same(c[1], name[1]) && same(c[3], name[3]) && same(c[5], q.color),
  );
  if (!color) return { url: `${base}/${material[2]}/${name[4]}`, level: "name", known, differs };
  return { url: `${base}/${material[2]}/${name[4]}/${color[6]}`, level: "color", known, differs };
}

/** The database's brands, one brand's names, or its colors, for picking one by hand (Step 24b). */
export function databaseColors(
  db: Db,
  copies: FilamentCopies,
  q: DatabaseColorsQuery,
): DatabaseColors {
  const rows = db.select().from(integrations).where(eq(integrations.enabled, true)).all();
  for (const row of rows) {
    const copy = copies.current(row.id);
    if (!copy) continue;
    if (!q.brand) return { brands: copy.catalog.brands.map(([, name]) => name) };
    if (!q.name) return { names: colorsOf(copy.catalog, q.brand) };
    const materialNames = materialNamesOf(db);
    return {
      colors: colorsOf(copy.catalog, q.brand, q.name).map((hit) =>
        databaseHit(db, row.id, hit, undefined, materialNames),
      ),
    };
  }
  return q.brand ? (q.name ? { colors: [] } : { names: [] }) : { brands: [] };
}
