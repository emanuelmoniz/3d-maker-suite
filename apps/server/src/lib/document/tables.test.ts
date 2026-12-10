import { describe, expect, it } from "vitest";
import { cellRules } from "./tables.ts";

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
