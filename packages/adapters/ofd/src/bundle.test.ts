import { type FilamentCatalog, filamentCatalogSchema } from "@3d-maker-suite/core";
import { describe, expect, it } from "vitest";
import { keepOrReplace } from "../scripts/update.ts";
import { bundledCatalog } from "./index.ts";

// Step 21b: the shipped copy. keepOrReplace decides with a fake catalog; bundledCatalog checks
// the real file the repo ships (later steps' tests use their own fixtures, never this file).

/** A valid catalog with `colors` colors, one brand. */
function catalog(colors: number, version = "1"): FilamentCatalog {
  return filamentCatalogSchema.parse({
    source: "Open Filament Database",
    version,
    license: "MIT",
    notice: "",
    attribution: "",
    url: "https://openfilamentdatabase.org",
    brands: [["bambu", "Bambu Lab", null]],
    colors: Array.from({ length: colors }, (_, i) => [
      0,
      "PLA",
      "pla",
      "Filament",
      "filament",
      "Black",
      `black-${i}`,
      "#000000",
      [],
    ]),
  });
}

describe("keepOrReplace", () => {
  it("keeps when the download failed", () => {
    expect(keepOrReplace(catalog(100), null)).toBe("keep");
  });

  it("keeps when the download does not fit the format", () => {
    expect(keepOrReplace(catalog(100), { version: "2" } as FilamentCatalog)).toBe("keep");
  });

  it("keeps when the download holds fewer than 90 % of the colors", () => {
    expect(keepOrReplace(catalog(100), catalog(89))).toBe("keep");
  });

  it("replaces when the download holds 90 % or more", () => {
    expect(keepOrReplace(catalog(100), catalog(90))).toBe("replace");
    expect(keepOrReplace(catalog(100), catalog(95))).toBe("replace");
  });

  it("replaces a valid download when there is no shipped file", () => {
    expect(keepOrReplace(null, catalog(5))).toBe("replace");
  });
});

describe("bundledCatalog", () => {
  it("ships a catalog that passes the schema, with over 1,000 colors and Bambu Lab", () => {
    const shipped = bundledCatalog();
    expect(shipped).not.toBeNull();
    expect(filamentCatalogSchema.safeParse(shipped).success).toBe(true);
    expect(shipped?.colors.length).toBeGreaterThan(1_000);
    expect(shipped?.brands.some((b) => b[1] === "Bambu Lab")).toBe(true);
  });
});
