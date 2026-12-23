import { type FilamentCatalog, materialFor, parseCode } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import type { StoredRow } from "../import/review.ts";
import { nameKey } from "../lib/catalog.ts";

// What a filament database (ADR-0029) offers for the Catalog's four filament lines, read from the
// copy the server keeps (`filamentCopy.ts`), as the rows a file upload would hold: the review does
// the rest. Brand-agnostic: any catalog in the bundled format.

export type FilamentCatalogType =
  | "filamentBrands"
  | "filamentMaterials"
  | "filamentNames"
  | "filamentColors";

const FILAMENT_CATALOG_TYPES: readonly string[] = [
  "filamentBrands",
  "filamentMaterials",
  "filamentNames",
  "filamentColors",
] satisfies FilamentCatalogType[];

/** One of the four lines a filament database syncs. */
export const isFilamentCatalogType = (type: string): type is FilamentCatalogType =>
  FILAMENT_CATALOG_TYPES.includes(type);

/**
 * The codes of a color's sizes, one cell each: barcodes and filament codes. A barcode that isn't a
 * valid gtin is left out, so one bad code in the database doesn't make its color invalid.
 */
const cells = (sizes: FilamentCatalog["colors"][number][8]) => {
  const join = (codes: (string | null)[]) =>
    [...new Set(codes.filter((c): c is string => !!c))].join(", ") || null;
  const gtin = (c: string | null) => (c && parseCode(c)?.kind === "gtin" ? c : null);
  return { barcodes: join(sizes.map((s) => gtin(s[0]))), articles: join(sizes.map((s) => s[1])) };
};

/**
 * The rows a filament database offers for one type. Materials go to the Catalog's material of the
 * same name (`materialFor`: OFD "PA6" + "PA6-CF" lands on your "PA6-CF"). `brands` (lower-case
 * names) keeps only those brands' rows, and only the materials their colors use.
 */
export function filamentCatalogRows(
  db: Db,
  catalog: FilamentCatalog,
  type: FilamentCatalogType,
  opts: { brands?: Set<string> } = {},
): StoredRow[] {
  const keep = (brand: string) => !opts.brands || opts.brands.has(brand.trim().toLowerCase());
  const rows: Omit<StoredRow, "n">[] = [];
  if (type === "filamentBrands") {
    // `logo`: not a column; the run fetches it for a brand without one (`brandLogos`).
    for (const [, name, logo] of catalog.brands)
      if (keep(name)) rows.push({ raw: { name, ...(logo && { logo }) } });
  } else {
    const materials = db
      .select({ name: schema.filamentMaterials.name })
      .from(schema.filamentMaterials)
      .all()
      .map((m) => m.name);
    const seen = new Set<string>();
    for (const color of catalog.colors) {
      const brand = catalog.brands[color[0]]?.[1] ?? "";
      if (!brand || !keep(brand)) continue;
      const [, , , name, , colorName, , colorHex, sizes] = color;
      const material = materialFor({ brand, material: color[1], name }, materials).name;
      const key =
        type === "filamentMaterials"
          ? nameKey(material)
          : type === "filamentNames"
            ? nameKey(brand, material, name)
            : nameKey(brand, material, name, colorName);
      // One row per material, per name, per color: a catalog may list a color twice.
      if (seen.has(key)) continue;
      seen.add(key);
      if (type === "filamentMaterials") rows.push({ raw: { name: material } });
      else if (type === "filamentNames") rows.push({ raw: { brand, material, name } });
      else
        rows.push({
          // `sizes` carries each code's weight and refill (`filamentColorImport`); the cells let the
          // review see a new code on a color you have.
          raw: { brand, material, name, colorName, colorHex, ...cells(sizes), sizes },
        });
    }
  }
  return rows.map((r, i) => ({ n: i + 1, ...r }));
}
