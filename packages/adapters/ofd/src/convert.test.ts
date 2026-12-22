import { filamentCatalogSchema, IntegrationError } from "@3d-maker-suite/core";
import { describe, expect, it } from "vitest";
import { convert, NOTICE } from "./convert.ts";

const base = "https://ofd.test";
const logos = [{ id: "bambu-lab_logo_png_ab12cd34", brand_id: "b1" }];

// A small all.json: two brands, Bambu Lab's PLA Matte (Plum with its article, Two-tone with no
// colour_hex), Polymaker's PLA Basic first in the file (the output must sort by brand name), and
// Plum's sizes: one article-only, one valid 12-digit gtin (twice, kept once), one 13-digit gtin
// whose check digit is wrong (dropped and counted).
const all = {
  version: "2026.12.21",
  license: "MIT",
  attribution: { text: "Filament data from the Open Filament Database" },
  brands: [
    { id: "b1", name: "Bambu Lab", slug: "bambu-lab" },
    { id: "b2", name: "Polymaker", slug: "polymaker" },
  ],
  materials: [
    { id: "m1", slug: "pla" },
    { id: "m2", slug: "pla" },
  ],
  filaments: [
    {
      id: "f1",
      name: "PLA Matte",
      slug: "pla-matte",
      material: "PLA",
      material_id: "m1",
      brand_id: "b1",
    },
    {
      id: "f2",
      name: "PLA Basic",
      slug: "pla-basic",
      material: "PLA",
      material_id: "m2",
      brand_id: "b2",
    },
  ],
  variants: [
    { id: "v3", name: "Black", slug: "black", filament_id: "f2", color_hex: "#000000" },
    { id: "v1", name: "Plum", slug: "plum", filament_id: "f1", color_hex: "#950051" },
    {
      id: "v2",
      name: "Two-tone",
      slug: "two-tone",
      filament_id: "f1",
      color_hex: null,
      color_hexes: ["#112233", "#445566"],
    },
  ],
  sizes: [
    { variant_id: "v1", filament_weight: 1000, spool_refill: false, article_number: "11204" },
    {
      variant_id: "v1",
      filament_weight: 1000,
      spool_refill: true,
      gtin: "012345678905",
      article_number: "11205",
    },
    {
      variant_id: "v1",
      filament_weight: 1000,
      spool_refill: true,
      gtin: "012345678905",
      article_number: "11205",
    },
    { variant_id: "v1", filament_weight: 1000, spool_refill: false, gtin: "6977252427501" },
  ],
};

describe("convert", () => {
  it("turns the file into the catalog format", () => {
    const { catalog, dropped } = convert(all, logos, base);
    expect(catalog).toEqual({
      source: "Open Filament Database",
      version: "2026.12.21",
      license: "MIT",
      notice: NOTICE,
      attribution: "Filament data from the Open Filament Database",
      url: "https://openfilamentdatabase.org",
      brands: [
        ["bambu-lab", "Bambu Lab", `${base}/api/v1/brands/logo/bambu-lab_logo_png_ab12cd34.png`],
        ["polymaker", "Polymaker", null],
      ],
      colors: [
        [
          0,
          "PLA",
          "pla",
          "PLA Matte",
          "pla-matte",
          "Plum",
          "plum",
          "#950051",
          [
            [null, "11204", 1000, 0],
            ["00012345678905", "11205", 1000, 1],
            [null, null, 1000, 0],
          ],
        ],
        [0, "PLA", "pla", "PLA Matte", "pla-matte", "Two-tone", "two-tone", "#112233", []],
        [1, "PLA", "pla", "PLA Basic", "pla-basic", "Black", "black", "#000000", []],
      ],
    });
    // One size's gtin was not a barcode: dropped and counted.
    expect(dropped).toBe(1);
    expect(filamentCatalogSchema.safeParse(catalog).success).toBe(true);
  });

  it("lower-cases a colour's hex", () => {
    const upper = {
      ...all,
      variants: all.variants.map((v) => (v.name === "Plum" ? { ...v, color_hex: "#9500AB" } : v)),
    };
    const { catalog } = convert(upper, [], base);
    expect(catalog.colors.find((c) => c[5] === "Plum")?.[7]).toBe("#9500ab");
  });

  it("throws api_changed on a file without the five tables", () => {
    try {
      convert({ ...all, variants: undefined }, logos, base);
      expect.unreachable("a file without variants must throw");
    } catch (e) {
      expect(e).toBeInstanceOf(IntegrationError);
      expect((e as IntegrationError).code).toBe("api_changed");
    }
  });
});
