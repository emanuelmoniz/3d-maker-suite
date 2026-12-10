import { describe, expect, it } from "vitest";
import { cellRules, columnWidths } from "./tables.ts";

describe("cellRules (6.5.0 Step 7)", () => {
  it("draws each side asked for, and nothing for none", () => {
    expect(cellRules(10, 20, 30, 40, ["top", "right", "bottom", "left"])).toEqual([
      [10, 20, 40, 20],
      [40, 20, 40, 60],
      [10, 60, 40, 60],
      [10, 20, 10, 60],
    ]);
    expect(cellRules(10, 20, 30, 40, ["bottom"])).toEqual([[10, 60, 40, 60]]);
    expect(cellRules(10, 20, 30, 40, [])).toEqual([]);
  });

  it("draws the sides in one order, whatever order they were saved in", () => {
    expect(cellRules(0, 0, 1, 1, ["left", "top"])).toEqual(cellRules(0, 0, 1, 1, ["top", "left"]));
  });
});

describe("columnWidths (6.5.0 Step 9)", () => {
  const fixed = (pt: number) => ({ type: "fixed" as const, pt });
  const share = (n: number) => ({ type: "share" as const, share: n });
  const auto = { type: "auto" as const };

  it("gives the fixed columns their width and splits the rest by share", () => {
    expect(columnWidths([fixed(100), share(1), share(2)], [0, 0, 0], 400)).toEqual([100, 100, 200]);
  });

  it("gives an automatic column its widest cell; with no share, the rest", () => {
    expect(columnWidths([auto, fixed(100), share(1)], [50, 0, 0], 400)).toEqual([50, 100, 250]);
    expect(columnWidths([auto, fixed(100)], [50, 0], 400)).toEqual([300, 100]);
    expect(columnWidths([fixed(100), fixed(100)], [0, 0], 400)).toEqual([100, 100]);
  });

  it("too wide: the automatic columns shrink first, then the fixed ones", () => {
    expect(columnWidths([auto, fixed(200)], [300, 0], 400)).toEqual([200, 200]);
    expect(columnWidths([fixed(300), fixed(300)], [0, 0], 400)).toEqual([200, 200]);
    expect(columnWidths([fixed(400), share(1)], [0, 0], 400)).toEqual([385, 15]);
    const all = columnWidths([fixed(10), fixed(10)], [0, 0], 15);
    expect(all[0] as number).toBeCloseTo(7.5);
  });
});
