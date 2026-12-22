import { describe, expect, it } from "vitest";
import { articleKey, gtinCheckOk, parseCode, upcEToUpcA } from "./filamentCodes.ts";

describe("gtinCheckOk", () => {
  it("checks the examples: EAN-13, a wrong check digit, a 12 digit UPC-A, an EAN-8", () => {
    expect(gtinCheckOk("6977252427500")).toBe(true);
    expect(gtinCheckOk("6977252427501")).toBe(false);
    expect(gtinCheckOk("012345678905")).toBe(true);
    expect(gtinCheckOk("96385074")).toBe(true);
  });

  it("refuses other lengths and non digits", () => {
    expect(gtinCheckOk("12345")).toBe(false);
    expect(gtinCheckOk("69772524275000")).toBe(false);
    expect(gtinCheckOk("697725242750a")).toBe(false);
    expect(gtinCheckOk("")).toBe(false);
  });
});

describe("upcEToUpcA", () => {
  it("expands the example (7th digit 6)", () => {
    expect(upcEToUpcA("01234565")).toBe("012345000065");
  });

  it("expands by the 7th digit", () => {
    expect(upcEToUpcA("01234505")).toBe("012000003455"); // d 0
    expect(upcEToUpcA("01234515")).toBe("012100003455"); // d 1
    expect(upcEToUpcA("01234535")).toBe("012300000455"); // d 3
    expect(upcEToUpcA("01234545")).toBe("012340000055"); // d 4
  });

  it("returns null for anything else", () => {
    expect(upcEToUpcA("1234567")).toBeNull();
    expect(upcEToUpcA("21234565")).toBeNull();
    expect(upcEToUpcA("0123456a")).toBeNull();
  });
});

describe("parseCode", () => {
  it("reads a barcode, trimmed and with its separators removed, padded to 14 digits", () => {
    expect(parseCode(" 6977252427500 ")).toEqual({ kind: "gtin", code: "06977252427500" });
    expect(parseCode("6977-2524-27500")).toEqual({ kind: "gtin", code: "06977252427500" });
  });

  it("pads a 12 digit UPC-A and an EAN-8 to 14 digits", () => {
    expect(parseCode("012345678905")).toEqual({ kind: "gtin", code: "00012345678905" });
    expect(parseCode("96385074")).toEqual({ kind: "gtin", code: "00000096385074" });
  });

  it("keeps a 14 digit code as it is", () => {
    expect(parseCode("00012345678905")).toEqual({ kind: "gtin", code: "00012345678905" });
  });

  it("says invalid for a wrong check digit", () => {
    expect(parseCode("6977252427501")).toEqual({ kind: "invalid" });
  });

  it("expands a UPC-E first", () => {
    expect(parseCode("01234565", "UPC-E")).toEqual({ kind: "gtin", code: "00012345000065" });
    expect(parseCode("12345", "UPC-E")).toEqual({ kind: "invalid" });
  });

  it("keeps other text as it is, with inner runs of spaces made one", () => {
    expect(parseCode("A01-R3-1.75-1000-SPLFREE")).toEqual({
      kind: "other",
      code: "A01-R3-1.75-1000-SPLFREE",
    });
    expect(parseCode("12345")).toEqual({ kind: "other", code: "12345" });
    expect(parseCode("  A01   R3  ")).toEqual({ kind: "other", code: "A01 R3" });
  });

  it("returns null for empty or over 200 characters", () => {
    expect(parseCode("   ")).toBeNull();
    expect(parseCode("", "UPC-E")).toBeNull();
    expect(parseCode("a".repeat(201))).toBeNull();
    expect(parseCode("a".repeat(200))).toEqual({ kind: "other", code: "a".repeat(200) });
  });
});

describe("articleKey", () => {
  it("trims, upper cases and removes inner spaces", () => {
    expect(articleKey(" 11204 ")).toBe("11204");
    expect(articleKey("dhm 00001")).toBe("DHM00001");
  });
});
