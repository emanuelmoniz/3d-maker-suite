import { describe, expect, it } from "vitest";
import { ACCENT_HEX_DARK, accentHex, readableAccent, shownAccent } from "./accent.ts";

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

describe("shownAccent", () => {
  it.each([
    ["rose", "light", "#9d4b5a"],
    ["rose", "dark", "#ed93a1"],
    ["#ffff00", "light", "#737300"],
    ["#aa3300", "dark", "#c4704d"],
    ["red", "dark", "#4dc8ba"],
  ] as const)("%s in %s becomes %s", (accent, mode, expected) => {
    expect(shownAccent(accent, mode)).toBe(expected);
  });
  it("every dark name has its hex", () => {
    for (const name of Object.keys(ACCENT_HEX_DARK)) {
      expect(shownAccent(name, "dark")).toBe(ACCENT_HEX_DARK[name]);
    }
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
