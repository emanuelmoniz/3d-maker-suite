import { describe, expect, it } from "vitest";
import {
  colorsOf,
  filamentCatalogSchema,
  findByArticle,
  findByCode,
  materialFor,
} from "./filamentCatalog.ts";

const raw = {
  source: "ofd",
  version: "2026-12",
  license: "CC-BY-SA-4.0",
  notice: "",
  attribution: "Open Filament Database",
  url: "https://fileformats.openfilamentdatabase.org",
  brands: [
    ["bambu-lab", "Bambu Lab", null],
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
      [[null, "11204", 1000, 0]],
    ],
    [
      0,
      "PLA",
      "pla",
      "PLA Basic",
      "pla-basic",
      "Black",
      "black",
      "#000000",
      [["06977252400022", "10101", 1000, 0]],
    ],
    [
      1,
      "PLA",
      "pla",
      "PLA Basic",
      "pla-basic",
      "Black",
      "black",
      "#111111",
      [["06977252400022", "10101", 1000, 0]],
    ],
    [
      0,
      "PLA",
      "pla",
      "PLA Basic",
      "pla-basic",
      "White",
      "white",
      "#ffffff",
      [["00012345678905", null, 1000, 0]],
    ],
  ],
};
const catalog = filamentCatalogSchema.parse(raw);

describe("filamentCatalogSchema", () => {
  it("accepts the catalog", () => {
    expect(filamentCatalogSchema.parse(raw)).toEqual(raw);
  });

  it("refuses an upper-case hex", () => {
    const colors = raw.colors.map((c) =>
      c[7] === "#950051" ? c.map((v, i) => (i === 7 ? "#9500AB" : v)) : c,
    );
    expect(() => filamentCatalogSchema.parse({ ...raw, colors })).toThrow();
  });
});

describe("findByCode", () => {
  it("finds the colors holding a barcode, one hit per color, in file order", () => {
    const hits = findByCode(catalog, { kind: "gtin", code: "06977252400022" });
    expect(hits.map((h) => h.brand)).toEqual(["Bambu Lab", "Polymaker"]);
  });

  it("finds one color when only one holds the barcode", () => {
    const hits = findByCode(catalog, { kind: "gtin", code: "00012345678905" });
    expect(hits).toHaveLength(1);
    expect(hits.map((h) => h.colorName)).toEqual(["White"]);
  });

  it("has no hit for other text and for an unknown barcode", () => {
    expect(findByCode(catalog, { kind: "other", code: "11204" })).toEqual([]);
    expect(findByCode(catalog, { kind: "gtin", code: "00000000000000" })).toEqual([]);
  });

  it("gives the matched size's weight and refill, and every code of the color", () => {
    const [hit] = findByCode(catalog, { kind: "gtin", code: "06977252400022" });
    expect(hit).toEqual({
      brand: "Bambu Lab",
      brandSlug: "bambu-lab",
      material: "PLA",
      materialSlug: "pla",
      name: "PLA Basic",
      nameSlug: "pla-basic",
      colorName: "Black",
      colorSlug: "black",
      hex: "#000000",
      grams: 1000,
      refill: false,
      codes: { gtin: ["06977252400022"], articles: ["10101"] },
    });
  });
});

describe("findByArticle", () => {
  it("finds the color by brand and filament code, compared ignoring case and spaces", () => {
    const hits = findByArticle(catalog, "bambu lab", " 11204 ");
    expect(hits.map((h) => h.colorName)).toEqual(["Plum"]);
    expect(hits.map((h) => h.brand)).toEqual(["Bambu Lab"]);
  });

  it("gives one hit per brand for an article both brands have", () => {
    expect(findByArticle(catalog, "bambu lab", "10101").map((h) => h.brand)).toEqual(["Bambu Lab"]);
    expect(findByArticle(catalog, "polymaker", "10101").map((h) => h.brand)).toEqual(["Polymaker"]);
  });

  it("has no hit for an unknown article or brand", () => {
    expect(findByArticle(catalog, "bambu lab", "99999")).toEqual([]);
    expect(findByArticle(catalog, "nope", "11204")).toEqual([]);
  });
});

describe("colorsOf", () => {
  it("lists a brand's names, unique and sorted", () => {
    expect(colorsOf(catalog, "bambu lab")).toEqual(["PLA Basic", "PLA Matte"]);
  });

  it("gives the colors of one name, as hits", () => {
    const hits = colorsOf(catalog, "Bambu Lab", "PLA Matte");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      colorName: "Plum",
      hex: "#950051",
      grams: 1000,
      refill: false,
      codes: { gtin: [], articles: ["11204"] },
    });
  });

  it("has none for an unknown name or brand", () => {
    expect(colorsOf(catalog, "bambu lab", "PETG")).toEqual([]);
    expect(colorsOf(catalog, "nope")).toEqual([]);
  });
});

describe("materialFor", () => {
  const materials = ["PLA", "PA6-CF", "TPU-AMS", "ASA-AERO", "PETG"];

  it("finds the Catalog material of the worked examples", () => {
    expect(materialFor({ brand: "Bambu Lab", material: "PA6", name: "PA6-CF" }, materials)).toEqual(
      {
        name: "PA6-CF",
        exists: true,
      },
    );
    expect(
      materialFor({ brand: "Bambu Lab", material: "PLA", name: "PLA Matte" }, materials),
    ).toEqual({
      name: "PLA",
      exists: true,
    });
    expect(
      materialFor({ brand: "Bambu Lab", material: "TPU", name: "TPU for AMS" }, materials),
    ).toEqual({
      name: "TPU-AMS",
      exists: true,
    });
    expect(
      materialFor({ brand: "Bambu Lab", material: "ASA", name: "ASA Aero" }, materials),
    ).toEqual({
      name: "ASA-AERO",
      exists: true,
    });
    expect(
      materialFor({ brand: "Bambu Lab", material: "PETG", name: "PETG-CF" }, materials),
    ).toEqual({
      name: "PETG",
      exists: true,
    });
  });

  it("drops the leading brand from the name", () => {
    expect(
      materialFor({ brand: "123-3D", material: "PLA", name: "123-3D Filament PLA" }, materials),
    ).toEqual({
      name: "PLA",
      exists: true,
    });
  });

  it("says it is not in the Catalog when nothing matches", () => {
    expect(
      materialFor({ brand: "Bambu Lab", material: "PVA", name: "Support for PLA" }, materials),
    ).toEqual({
      name: "PVA",
      exists: false,
    });
  });
});
