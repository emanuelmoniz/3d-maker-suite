import {
  articleKey,
  type CatalogColor,
  type CatalogSize,
  type FilamentCatalog,
  filamentCatalogSchema,
  IntegrationError,
  parseCode,
} from "@3d-maker-suite/core";
import { z } from "zod";

// OFD's `all.json` (https://openfilamentdatabase.org) turned into the app's filament catalog
// format (ADR-0029, Step 19). Pure: no fetch, no log. A file without the five tables, or one whose
// result no longer fits the format, throws `api_changed`.

/** OFD's licence notice, copied in full from its LICENSE (MIT, 2025). */
export const NOTICE = `Copyright © 2025 SimplyPrint ApS and the Open Filament Database contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

const SOURCE = "Open Filament Database";
const SITE_URL = "https://openfilamentdatabase.org";
/** A color whose file gives no readable hex keeps this one (the Catalog's default). */
const FALLBACK_HEX = "#808080";
const HEX = /^#[0-9a-f]{6}$/i;

const brandRow = z.object({ id: z.string(), name: z.string(), slug: z.string() });
const materialRow = z.object({ id: z.string(), slug: z.string() });
const filamentRow = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  material: z.string(),
  material_id: z.string().nullable().optional(),
  brand_id: z.string(),
});
const variantRow = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  filament_id: z.string(),
  color_hex: z.string().nullable().optional(),
  color_hexes: z.array(z.string()).optional(),
});
const sizeRow = z.object({
  variant_id: z.string(),
  filament_weight: z.number().nullable().optional(),
  spool_refill: z.boolean().optional(),
  gtin: z.string().nullable().optional(),
  article_number: z.string().nullable().optional(),
});

/** The five tables the conversion reads; anything else throws `api_changed`. */
const allSchema = z.object({
  version: z.string(),
  license: z.string(),
  attribution: z.object({ text: z.string().optional() }).optional(),
  brands: z.array(brandRow),
  materials: z.array(materialRow),
  filaments: z.array(filamentRow),
  variants: z.array(variantRow),
  sizes: z.array(sizeRow),
});

export type LogoEntry = { id: string; brand_id: string };

/** A color's hex: `color_hex` lower-cased when it is `#rrggbb`, else the first valid of
 * `color_hexes` (a multi-color filament keeps its first color), else the fallback. */
function hexOf(v: z.infer<typeof variantRow>): string {
  for (const candidate of [v.color_hex, ...(v.color_hexes ?? [])]) {
    if (candidate && HEX.test(candidate)) return candidate.toLowerCase();
  }
  return FALLBACK_HEX;
}

/** One size of a color. A gtin that is not a barcode (16 digits today) is dropped and counted;
 * a missing gtin or article is null, not counted. */
function sizeOf(s: z.infer<typeof sizeRow>, dropped: { count: number }): CatalogSize {
  let gtin: string | null = null;
  if (s.gtin) {
    const parsed = parseCode(s.gtin);
    if (parsed?.kind === "gtin") gtin = parsed.code;
    else if (parsed?.kind === "invalid") {
      gtin = null;
      dropped.count++;
    }
  }
  return [
    gtin,
    s.article_number ? articleKey(s.article_number) : null,
    s.filament_weight ?? null,
    s.spool_refill ? 1 : 0,
  ];
}

type Color = { color: CatalogColor; by: [string, string, string] };

export function convert(
  all: unknown,
  logos: LogoEntry[],
  base: string,
): { catalog: FilamentCatalog; dropped: number } {
  const parsed = allSchema.safeParse(all);
  if (!parsed.success) throw new IntegrationError("api_changed");
  const file = parsed.data;

  // Brands sorted by name (ignoring case), so the file changes little from one version to the
  // next; a color names its brand by the position in this sorted list.
  const brands = [...file.brands].sort((a, b) =>
    a.name.toLowerCase() < b.name.toLowerCase()
      ? -1
      : a.name.toLowerCase() > b.name.toLowerCase()
        ? 1
        : 0,
  );
  const position = new Map(brands.map((b, i) => [b.id, i]));
  const logoOf = (brandId: string): string | null => {
    const logo = logos.find((l) => l.brand_id === brandId);
    // The id carries the extension: `123-3D_logo_png_1029dafb` → `.png`.
    const ext = logo?.id.split("_logo_")[1]?.split("_")[0];
    return logo && ext ? `${base}/api/v1/brands/logo/${logo.id}.${ext}` : null;
  };

  const filaments = new Map(file.filaments.map((f) => [f.id, f]));
  const materials = new Map(file.materials.map((m) => [m.id, m]));
  const sizesOf = new Map<string, z.infer<typeof sizeRow>[]>();
  for (const s of file.sizes) {
    const list = sizesOf.get(s.variant_id);
    if (list) list.push(s);
    else sizesOf.set(s.variant_id, [s]);
  }

  const dropped = { count: 0 };
  const colors: Color[] = [];
  for (const v of file.variants) {
    const filament = filaments.get(v.filament_id);
    const brandAt = filament && position.get(filament.brand_id);
    if (!filament || brandAt === undefined) continue;
    const sizes: CatalogSize[] = [];
    const seen = new Set<string>();
    for (const s of sizesOf.get(v.id) ?? []) {
      const size = sizeOf(s, dropped);
      const key = JSON.stringify(size);
      if (seen.has(key)) continue;
      seen.add(key);
      sizes.push(size);
    }
    colors.push({
      color: [
        brandAt,
        filament.material,
        materials.get(filament.material_id ?? "")?.slug ?? filament.material,
        filament.name,
        filament.slug,
        v.name,
        v.slug,
        hexOf(v),
        sizes,
      ],
      by: [brands[brandAt]?.name ?? "", filament.name, v.name],
    });
  }
  // Sorted by brand, filament and color name (ignoring case), so the file changes little.
  colors.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      const x = a.by[i]?.toLowerCase() ?? "";
      const y = b.by[i]?.toLowerCase() ?? "";
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  });

  const catalog = filamentCatalogSchema.safeParse({
    source: SOURCE,
    version: file.version,
    license: file.license,
    notice: NOTICE,
    attribution: file.attribution?.text ?? "",
    url: SITE_URL,
    brands: brands.map((b) => [b.slug, b.name, logoOf(b.id)]),
    colors: colors.map((c) => c.color),
  });
  if (!catalog.success) throw new IntegrationError("api_changed");
  return { catalog: catalog.data, dropped: dropped.count };
}
