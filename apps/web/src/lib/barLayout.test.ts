import { describe, expect, it } from "vitest";
import { barLayout } from "./barLayout.ts";

describe("barLayout", () => {
  it("gives the layouts the step measures", () => {
    // The controls and Order fit on one line (600 + 24 + 180 = 804 ≤ 901).
    expect(barLayout({ room: 900, filters: 600, order: 180 })).toBe("one");
    // Exactly the line's width, and a pixel of rounding is not an overflow.
    expect(barLayout({ room: 804, filters: 600, order: 180 })).toBe("one");
    expect(barLayout({ room: 803, filters: 600, order: 180 })).toBe("one");
    // Order no longer fits: it moves to the next line.
    expect(barLayout({ room: 802, filters: 600, order: 180 })).toBe("below");
    // Order below, the controls still fit on one line.
    expect(barLayout({ room: 600, filters: 600, order: 180 })).toBe("below");
    // The controls don't fit alone either: they wrap.
    expect(barLayout({ room: 598, filters: 600, order: 180 })).toBe("wrap");
    // No Filters group: Order alone.
    expect(barLayout({ room: 300, filters: 0, order: 180 })).toBe("one");
    // No Order group, the controls don't fit: wrap.
    expect(barLayout({ room: 500, filters: 600, order: 0 })).toBe("wrap");
    // No Order group, the controls fit: one.
    expect(barLayout({ room: 700, filters: 600, order: 0 })).toBe("one");
  });

  it("never goes back to a wider layout as the room shrinks", () => {
    const bad: string[] = [];
    for (const filters of [0, 300, 600, 900])
      for (const order of [0, 180, 285]) {
        let prev = -1;
        for (let room = 1200; room >= 100; room--) {
          const now = ["one", "below", "wrap"].indexOf(barLayout({ room, filters, order }));
          if (now < prev) bad.push(`filters=${filters} order=${order} room=${room}`);
          prev = now;
        }
      }
    expect(bad).toEqual([]);
  });

  it("moves Order before the filters wrap", () => {
    const bad: string[] = [];
    for (let room = 100; room <= 1200; room++) {
      const layout = barLayout({ room, filters: 600, order: 180 });
      // Every room that gives `wrap` is < 599.
      if (layout === "wrap" && room >= 599) bad.push(`wrap at ${room}`);
      // Every room from 599 to 802 gives `below`.
      if (room >= 599 && room <= 802 && layout !== "below") bad.push(`${room} is ${layout}`);
    }
    expect(bad).toEqual([]);
  });
});
