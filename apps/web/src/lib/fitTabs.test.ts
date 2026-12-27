import { describe, expect, it } from "vitest";
import { fitTabs } from "./fitTabs.ts";

describe("fitTabs", () => {
  it("the step's examples: widths 60, 40, 90, 110, More 60", () => {
    // All need 60+40+90+110 + 3×24 = 372.
    expect(fitTabs([60, 40, 90, 110], -1, 60, 372)).toEqual([0, 1, 2, 3]);
    // Open tab 0: 60+24+60 = 144, with tab 1 208, with tab 2 322, with tab 3 456.
    expect(fitTabs([60, 40, 90, 110], 0, 60, 371)).toEqual([0, 1, 2]);
    expect(fitTabs([60, 40, 90, 110], 0, 60, 322)).toEqual([0, 1, 2]);
    expect(fitTabs([60, 40, 90, 110], 0, 60, 321)).toEqual([0, 1]);
    // Open tab 3: 110+24+60 = 194, with tab 0 278, with tab 1 342.
    expect(fitTabs([60, 40, 90, 110], 3, 60, 342)).toEqual([0, 1, 3]);
    expect(fitTabs([60, 40, 90, 110], 3, 60, 321)).toEqual([0, 3]);
    // The open tab always shows, even over the room.
    expect(fitTabs([60, 40, 90, 110], 3, 60, 100)).toEqual([3]);
    // No open tab: 60, with tab 0 144.
    expect(fitTabs([60, 40, 90, 110], -1, 60, 322)).toEqual([0, 1, 2]);
    expect(fitTabs([60, 40, 90, 110], -1, 60, 100)).toEqual([]);
    // A wide tab stops the row: tab 1 needs 278, and tab 2 doesn't take its place.
    expect(fitTabs([60, 110, 40], 0, 60, 257)).toEqual([0]);
  });

  it("room 0 or less (a test without layout) shows all", () => {
    expect(fitTabs([60, 40, 90, 110], -1, 60, 0)).toEqual([0, 1, 2, 3]);
    expect(fitTabs([60, 40, 90, 110], 2, 60, -10)).toEqual([0, 1, 2, 3]);
  });

  it("no tabs: none show", () => {
    expect(fitTabs([], -1, 60, 0)).toEqual([]);
    expect(fitTabs([], 0, 60, 500)).toEqual([]);
  });
});
