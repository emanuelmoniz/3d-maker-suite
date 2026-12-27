import { describe, expect, it } from "vitest";
import { fitTags } from "./fitTags.ts";

describe("fitTags", () => {
  it("the step's examples: widths 60, 50, 40", () => {
    // All: 60+4+50+4+40 = 158.
    expect(fitTags([60, 50, 40], 158)).toBe(3);
    // Two and "+1": 60+4+50+4+32 = 150.
    expect(fitTags([60, 50, 40], 157)).toBe(2);
    // One and "+2": 60+4+32 = 96.
    expect(fitTags([60, 50, 40], 149)).toBe(1);
    // One cut with "…" (96 > 95, but 40+4+32 = 76 fits): the first tag shrinks.
    expect(fitTags([60, 50, 40], 95)).toBe(1);
    // Under 76 px not even a cut tag fits: none, only "+3".
    expect(fitTags([60, 50, 40], 75)).toBe(0);
  });

  it("one tag alone: shown whole, or cut from 40 px on", () => {
    expect(fitTags([40], 40)).toBe(1);
    expect(fitTags([30], 30)).toBe(1);
    // A tag wider than the room is cut, down to 40 px: alone it needs no "+x".
    expect(fitTags([80], 75)).toBe(1);
    expect(fitTags([60], 40)).toBe(1);
    // Under 40: none, "+1".
    expect(fitTags([60], 39)).toBe(0);
  });

  it("room 0 (a closed section, a test without layout) shows all", () => {
    expect(fitTags([60, 50, 40], 0)).toBe(3);
    expect(fitTags([40], 0)).toBe(1);
  });

  it("no tags: none show", () => {
    expect(fitTags([], 0)).toBe(0);
    expect(fitTags([], 500)).toBe(0);
  });

  it("50 tags: the most that fit, never fewer for more room", () => {
    const widths = Array.from({ length: 50 }, () => 40);
    expect(fitTags(widths, 0)).toBe(50);
    // 50 at full width need 50*40 + 49*4 = 2196.
    expect(fitTags(widths, 2196)).toBe(50);
    // 49 and "+1": 49*40 + 48*4 + 4+32 = 2188.
    expect(fitTags(widths, 2195)).toBe(49);
    expect(fitTags(widths, 76)).toBe(1);
    expect(fitTags(widths, 75)).toBe(0);
    let prev = 0;
    for (let room = 1; room <= 2400; room++) {
      const k = fitTags(widths, room);
      expect(k, `room ${room}`).toBeGreaterThanOrEqual(prev);
      expect(k).toBeLessThanOrEqual(50);
      prev = k;
    }
  });
});
