import { describe, expect, it } from "vitest";
import { accentHex, readableAccent } from "./accent.ts";

describe("accentHex", () => {
  it("maps a name to its hex", () => {
    expect(accentHex("rose")).toBe("#9d4b5a");
    expect(accentHex("teal")).toBe("#007d71");
  });
  it("keeps a #rrggbb as it is", () => {
    expect(accentHex("#aa3300")).toBe("#aa3300");
    expect(accentHex("#AABBCC")).toBe("#AABBCC");
  });
  it("falls back to teal for rubbish", () => {
    expect(accentHex("rubbish")).toBe("#007d71");
    expect(accentHex("")).toBe("#007d71");
  });
});

describe("readableAccent", () => {
  it.each([
    ["#aa3300", "light", "#aa3300"],
    ["#aa3300", "dark", "#c4704d"],
    ["#ffff00", "light", "#737300"],
    ["#ffff00", "dark", "#ffff00"],
    ["#000080", "light", "#000080"],
    ["#000080", "dark", "#8080c0"],
    ["#ffffff", "light", "#737373"],
    ["#ffffff", "dark", "#ffffff"],
    ["#000000", "light", "#000000"],
    ["#000000", "dark", "#8c8c8c"],
  ] as const)("%s in %s becomes %s", (hex, mode, expected) => {
    expect(readableAccent(hex, mode)).toBe(expected);
  });
});
