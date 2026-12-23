import type { FilamentCode } from "@3d-maker-suite/core";
import { describe, expect, it } from "vitest";
import { firstCode, newCodes } from "./filamentCodes.ts";

const code = (kind: "gtin" | "article", code: string): FilamentCode => ({
  id: `code-${kind}-${code}`,
  colorId: "color-1",
  kind,
  code,
  grams: null,
  refill: false,
  suggestedAt: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

describe("firstCode", () => {
  it("shows a stored barcode without its first digit when that is 0", () => {
    expect(firstCode([code("gtin", "06977252427500")], "gtin")).toBe("6977252427500");
  });

  it("shows a stored filament code as it is", () => {
    expect(firstCode([code("article", "11204")], "article")).toBe("11204");
  });

  it("is empty when the color has none of the kind", () => {
    expect(firstCode([], "gtin")).toBe("");
    expect(firstCode([code("article", "11204")], "gtin")).toBe("");
  });
});

describe("newCodes", () => {
  // Stored: a barcode 06977252427500 and a filament code 11204.
  const stored = [code("gtin", "06977252427500"), code("article", "11204")];

  it("is empty when the typed codes are the color's own", () => {
    expect(newCodes({ gtin: "6977252427500", article: "11204" }, stored)).toEqual([]);
  });

  it("offers a new barcode and skips a filament code the color has", () => {
    expect(newCodes({ gtin: "6975337030089", article: " 11204 " }, stored)).toEqual([
      { kind: "gtin", code: "06975337030089" },
    ]);
  });

  it("offers a typed filament code, trimmed and upper case", () => {
    expect(newCodes({ gtin: "", article: "11205 a" }, stored)).toEqual([
      { kind: "article", code: "11205A" },
    ]);
  });

  it("offers both when the color has none, gtin first", () => {
    expect(newCodes({ gtin: "6977252427500", article: "11204" }, [])).toEqual([
      { kind: "gtin", code: "06977252427500" },
      { kind: "article", code: "11204" },
    ]);
  });

  it("ignores a barcode with a wrong check digit", () => {
    expect(newCodes({ gtin: "6977252427501", article: "" }, stored)).toEqual([]);
  });
});
