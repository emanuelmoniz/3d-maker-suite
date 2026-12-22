import { z } from "zod";
import { articleKey, type ParsedCode } from "./filamentCodes.ts";
import { lower } from "./importMatch.ts";

/**
 * The filament catalog format (ADR-0029): what a database source hands over and the copy the app
 * bundles. One entry per color of one brand: its material and name with their slugs, the color and
 * its hex, and its sizes (the box's barcode, its filament code, its weight, refill or not).
 */

/** One size of a color: barcode (14 digits), filament code, box weight, refill (0 or 1). */
const sizeSchema = z.tuple([
  z.string().nullable(),
  z.string().nullable(),
  z.number().nullable(),
  z.union([z.literal(0), z.literal(1)]),
]);

/** A color: brand index, material, material slug, name, name slug, color name, color slug, hex, sizes. */
const colorSchema = z.tuple([
  z.number().int().nonnegative(),
  z.string(),
  z.string(),
  z.string(),
  z.string(),
  z.string(),
  z.string(),
  z.string().regex(/^#[0-9a-f]{6}$/),
  z.array(sizeSchema),
]);

/** A brand: slug, name, logo url or null. */
const brandSchema = z.tuple([z.string(), z.string(), z.string().nullable()]);

export const filamentCatalogSchema = z.object({
  source: z.string(),
  version: z.string(),
  license: z.string(),
  notice: z.string(),
  attribution: z.string(),
  url: z.string(),
  brands: z.array(brandSchema),
  colors: z.array(colorSchema),
});

export type FilamentCatalog = z.infer<typeof filamentCatalogSchema>;
export type CatalogColor = z.infer<typeof colorSchema>;
export type CatalogSize = z.infer<typeof sizeSchema>;

/**
 * A color as the scan and the manual pick show it: where it is (brand, material, name, color), its
 * hex, the weight and refill of the size that matched, and every code the color has.
 */
export type CatalogHit = {
  brand: string;
  brandSlug: string;
  material: string;
  materialSlug: string;
  name: string;
  nameSlug: string;
  colorName: string;
  colorSlug: string;
  hex: string;
  grams: number | null;
  refill: boolean;
  codes: { gtin: string[]; articles: string[] };
};

type Ref = { color: CatalogColor; size: CatalogSize };
type Index = {
  byGtin: Map<string, Ref[]>;
  byArticle: Map<string, Ref[]>;
  byBrand: Map<string, CatalogColor[]>;
};

/** The color's brand; a schema-valid catalog always has one, the empty tuple only for bad data. */
function brandOf(catalog: FilamentCatalog, color: CatalogColor): [string, string, string | null] {
  return catalog.brands[color[0]] ?? ["", "", null];
}

const indexes = new WeakMap<object, Index>();

/** The lookups of one catalog object, built once: a scan list must not scan every color per code. */
function indexOf(catalog: FilamentCatalog): Index {
  const cached = indexes.get(catalog);
  if (cached) return cached;
  const index: Index = { byGtin: new Map(), byArticle: new Map(), byBrand: new Map() };
  const push = <T>(map: Map<string, T[]>, key: string, item: T) => {
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  };
  for (const color of catalog.colors) {
    const brandKey = lower(brandOf(catalog, color)[1]);
    push(index.byBrand, brandKey, color);
    for (const size of color[8]) {
      const ref = { color, size };
      if (size[0] != null) push(index.byGtin, size[0], ref);
      if (size[1] != null) push(index.byArticle, `${brandKey}|${articleKey(size[1])}`, ref);
    }
  }
  indexes.set(catalog, index);
  return index;
}

function hitOf(
  catalog: FilamentCatalog,
  color: CatalogColor,
  grams: number | null,
  refill: boolean,
): CatalogHit {
  const [brandSlug, brandName] = brandOf(catalog, color);
  const codes = { gtin: [] as string[], articles: [] as string[] };
  for (const [gtin, article] of color[8]) {
    if (gtin != null) codes.gtin.push(gtin);
    if (article != null) codes.articles.push(article);
  }
  return {
    brand: brandName,
    brandSlug,
    material: color[1],
    materialSlug: color[2],
    name: color[3],
    nameSlug: color[4],
    colorName: color[5],
    colorSlug: color[6],
    hex: color[7],
    grams,
    refill,
    codes,
  };
}

/** One hit per color, in the file's order: the first size that matched gives the weight and refill. */
function hitsFor(catalog: FilamentCatalog, refs: Ref[]): CatalogHit[] {
  const seen = new Set<CatalogColor>();
  const hits: CatalogHit[] = [];
  for (const { color, size } of refs) {
    if (seen.has(color)) continue;
    seen.add(color);
    hits.push(hitOf(catalog, color, size[2], size[3] === 1));
  }
  return hits;
}

/** The colors holding a code: for a `gtin`, the sizes whose barcode is it; `other` has none. */
export function findByCode(catalog: FilamentCatalog, parsed: ParsedCode): CatalogHit[] {
  return parsed.kind === "gtin"
    ? hitsFor(catalog, indexOf(catalog).byGtin.get(parsed.code) ?? [])
    : [];
}

/** The colors of that brand (name compared ignoring case) with a size whose filament code is it. */
export function findByArticle(
  catalog: FilamentCatalog,
  brand: string,
  article: string,
): CatalogHit[] {
  const key = `${lower(brand)}|${articleKey(article)}`;
  return hitsFor(catalog, indexOf(catalog).byArticle.get(key) ?? []);
}

/** For the manual pick: a brand's names (unique, sorted), or the colors of one of its names. */
export function colorsOf(catalog: FilamentCatalog, brand: string): string[];
export function colorsOf(catalog: FilamentCatalog, brand: string, name: string): CatalogHit[];
export function colorsOf(
  catalog: FilamentCatalog,
  brand: string,
  name?: string,
): string[] | CatalogHit[] {
  const colors = indexOf(catalog).byBrand.get(lower(brand)) ?? [];
  if (name === undefined) return [...new Set(colors.map((c) => c[3]))].sort();
  const wanted = lower(name);
  return colors
    .filter((c) => lower(c[3]) === wanted)
    .map((c) => hitOf(catalog, c, c[8][0]?.[2] ?? null, c[8][0]?.[3] === 1));
}

/**
 * The Catalog material a color goes to: its name without the leading brand (then the material
 * itself), compared ignoring case with the word "for" dropped and every other character removed.
 * The first Catalog material whose norm equals the candidate's, written as the Catalog has it;
 * none: the color's own material, `exists: false`.
 */
export function materialFor(
  hit: { brand: string; material: string; name: string },
  catalog: string[],
): { name: string; exists: boolean } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/\bfor\b/g, "")
      .replace(/[^a-z0-9]/g, "");
  const brand = hit.brand.trim();
  const withoutBrand = lower(hit.name).startsWith(lower(brand))
    ? hit.name.slice(brand.length).trim()
    : hit.name;
  for (const candidate of [withoutBrand, hit.material]) {
    const n = norm(candidate);
    for (const material of catalog)
      if (norm(material) === n) return { name: material, exists: true };
  }
  return { name: hit.material, exists: false };
}
