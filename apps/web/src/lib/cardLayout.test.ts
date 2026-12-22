import { describe, expect, it } from "vitest";
import { fieldsPerRow, nextLayout, shellBonus } from "./cardLayout.ts";

describe("fieldsPerRow", () => {
  it("spreads the fields evenly over the rows they need", () => {
    // 8 fields in 964 px: 5 fit, so 2 rows of 4.
    expect(fieldsPerRow(8, 964)).toBe(4);
    // 6 in 332 px: under 600 px a field needs 130 px, so 2 per row.
    expect(fieldsPerRow(6, 332)).toBe(2);
    // 9 in 964 px: 5 fit, 2 rows of 5 and 4.
    expect(fieldsPerRow(9, 964)).toBe(5);
  });

  it("puts at least one field on a row", () => {
    expect(fieldsPerRow(3, 50)).toBe(1);
    expect(fieldsPerRow(0, 964)).toBe(1);
  });

  it("gives 4 fields per row at 600 and 680 px (Step 55)", () => {
    expect(fieldsPerRow(4, 599)).toBe(4);
    expect(fieldsPerRow(4, 600)).toBe(4);
    expect(fieldsPerRow(4, 679)).toBe(4);
    expect(fieldsPerRow(4, 680)).toBe(4);
    expect(fieldsPerRow(5, 679)).toBe(3);
    expect(fieldsPerRow(5, 680)).toBe(3);
    expect(fieldsPerRow(4, 579)).toBe(2);
    expect(fieldsPerRow(4, 580)).toBe(4);
  });

  it("never gives fewer fields per row to a wider card", () => {
    const bad: string[] = [];
    for (let n = 1; n <= 12; n++)
      for (let w = 1; w <= 1600; w++)
        if (fieldsPerRow(n, w) < fieldsPerRow(n, w - 1)) bad.push(`n=${n} w=${w}`);
    expect(bad).toEqual([]);
  });
});

describe("shellBonus", () => {
  it("gives back the sidebar's px in each window range", () => {
    expect(shellBonus(1400)).toBe(0);
    expect(shellBonus(1024)).toBe(0);
    expect(shellBonus(1023)).toBe(167);
    expect(shellBonus(900)).toBe(44);
    expect(shellBonus(856)).toBe(0);
    expect(shellBonus(800)).toBe(0);
    expect(shellBonus(768)).toBe(0);
    expect(shellBonus(767)).toBe(87);
    expect(shellBonus(700)).toBe(20);
    expect(shellBonus(680)).toBe(0);
    expect(shellBonus(390)).toBe(0);
  });

  it("the list's judged width never grows as the window narrows", () => {
    const listWidth = (w: number) => (w >= 1024 ? w - 288 : w >= 768 ? w - 120 : w - 32);
    for (let w = 1600; w > 320; w -= 1)
      expect(listWidth(w) - shellBonus(w)).toBeLessThanOrEqual(
        listWidth(w + 1) - shellBonus(w + 1),
      );
  });
});

describe("nextLayout", () => {
  const line = { layout: "line" as const, need: 0 };

  it("turns several when line is wider than its box, and keeps that width", () => {
    expect(nextLayout(line, { box: 800, lineWidth: 1100 })).toEqual({
      layout: "several",
      need: 1100,
    });
  });

  it("stays line when it fits, a pixel of rounding included", () => {
    expect(nextLayout(line, { box: 800, lineWidth: 800 })).toEqual(line);
    expect(nextLayout(line, { box: 800, lineWidth: 801 })).toEqual(line);
  });

  it("goes back to line once the box holds what line needed", () => {
    const several = { layout: "several" as const, need: 1100 };
    expect(nextLayout(several, { box: 1000 })).toEqual(several);
    // A box that grows to exactly `need`.
    expect(nextLayout(several, { box: 1100 })).toEqual(line);
    expect(nextLayout(several, { box: 1300 })).toEqual(line);
  });

  it("measures line again when the content changes", () => {
    const several = { layout: "several" as const, need: 1100 };
    expect(nextLayout(several, { box: 800, lineWidth: 700 })).toEqual(line);
    expect(nextLayout(several, { box: 800, lineWidth: 900 })).toEqual({
      layout: "several",
      need: 900,
    });
  });
});
