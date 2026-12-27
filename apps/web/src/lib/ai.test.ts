import { describe, expect, it } from "vitest";
import { aiLines } from "./ai.ts";

describe("aiLines", () => {
  it("splits an answer into trimmed names, without bullets, numbers, # or quotes, no doubles", () => {
    expect(aiLines("- Vase\n2. #home decor\nvase")).toEqual(["Vase", "home decor"]);
  });

  it("empty text gives nothing", () => {
    expect(aiLines("")).toEqual([]);
    expect(aiLines("\n  \n")).toEqual([]);
  });

  it("drops a line over 40 characters", () => {
    expect(aiLines(`${"x".repeat(41)}\nshort`)).toEqual(["short"]);
  });
});
