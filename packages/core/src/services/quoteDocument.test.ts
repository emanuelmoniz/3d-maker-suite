import { describe, expect, it } from "vitest";
import type { QuoteBreakdown, QuoteSettings } from "../schemas/cost.ts";
import { quoteDocumentState } from "../schemas/quoteDocument.ts";
import { computeQuote } from "./cost.ts";
import { quoteDocumentLines, quoteDocumentTotals } from "./quoteDocument.ts";

const base: QuoteSettings = {
  laborHours: 0,
  laborRatePerHour: 0,
  failureMarginPct: 0,
  markupPct: 0,
  quantity: 1,
};
const tax = (name: string, percent: number) => ({ id: name, name, percent });
const projects = [
  { id: "a", name: "Lamp" },
  { id: "b", name: "Vase" },
];
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** The document's own arithmetic, whatever the quote: the lines, the discounts, the taxes. */
function expectAddsUp(q: QuoteBreakdown, labor?: { hours: number; ratePerHour: number }) {
  const lines = quoteDocumentLines(q, { projects, ...(labor && { labor }) });
  const t = quoteDocumentTotals(q);
  const linesSum = sum(lines.map((l) => l.amount));
  // With the quote's own lines (overrides): their amounts and the labour total; else the price
  // per print times the prints.
  expect(linesSum).toBe(
    q.lines
      ? sum(q.lines.map((l) => l.unitPrice * l.quantity)) + (q.laborTotal ?? q.labor * q.quantity)
      : q.unitPrice * q.quantity,
  );
  for (const l of lines) {
    expect(l.amount).toBeGreaterThanOrEqual(0);
    if (l.kind !== "labor") expect(l.amount).toBe(l.unitPrice * l.quantity);
  }
  const added = sum(q.tax?.lines.filter((l) => !l.included).map((l) => l.amount) ?? []);
  expect(linesSum - sum(t.discounts.map((d) => d.amount)) + added).toBe(t.total);
  if (t.net != null) expect(t.net + sum(t.taxes.map((r) => r.amount))).toBe(t.total);
  if (t.discounts.length) expect(t.subtotal).toBe(linesSum);
  else expect(t.subtotal).toBeUndefined();
  return { lines, t };
}

describe("quoteDocumentLines", () => {
  it("splits the production price by each part's cost; the last line takes the rest", () => {
    const s = {
      ...base,
      failureMarginPct: 10,
      markupPct: 30,
      laborHours: 1.5,
      laborRatePerHour: 1500,
      quantity: 3,
    };
    const production = [
      { projectId: "a", unitCost: 700 },
      { projectId: "b", unitCost: 334 },
      { projectId: null, unitCost: 200 },
    ];
    const q = computeQuote(1234, s, production);
    const { lines } = expectAddsUp(q, { hours: 1.5, ratePerHour: 1500 });
    expect(lines.map((l) => [l.kind, l.name, l.quantity, l.unitPrice])).toEqual([
      ["project", "Lamp", 3, 1107],
      ["project", "Vase", 3, 528],
      ["uploads", undefined, 3, 317],
      ["labor", undefined, 4.5, 1500],
    ]);
    // Production per print: cost + the whole failure margin + markup.
    expect(1107 + 528 + 317).toBe(q.unitPrice - q.labor);
    expect(lines[3]?.amount).toBe(q.labor * 3);
    expect(lines[3]?.hours).toBe(true);
  });

  it("puts any rounding of hours × rate on the labor line", () => {
    // 1/3 h at 1000: 333.33…, the quote's labor is 333.
    const q = computeQuote(
      100,
      { ...base, laborHours: 1 / 3, laborRatePerHour: 1000, quantity: 2 },
      [{ projectId: "a", unitCost: 100 }],
    );
    const { lines } = expectAddsUp(q, { hours: 1 / 3, ratePerHour: 1000 });
    expect(lines.at(-1)).toMatchObject({ kind: "labor", hours: true, amount: 666 });
  });

  it("falls back to prints × labor when the form's hours don't give it", () => {
    const q = computeQuote(100, { ...base, laborHours: 2, laborRatePerHour: 1000 });
    const { lines } = expectAddsUp(q, { hours: 3, ratePerHour: 1000 });
    expect(lines.at(-1)).toMatchObject({
      kind: "labor",
      hours: false,
      quantity: 1,
      unitPrice: 2000,
    });
    expect(expectAddsUp(q).lines.at(-1)).toMatchObject({ hours: false, unitPrice: 2000 });
  });

  it("one line when typed in by hand or saved before projects were split", () => {
    const q = computeQuote(500, { ...base, markupPct: 20 });
    expect(quoteDocumentLines(q, { projects: [] })).toEqual([
      expect.objectContaining({ kind: "production", unitPrice: 600, amount: 600 }),
    ]);
    expect(quoteDocumentLines(q, { projects: [{ id: "a", name: "Lamp" }] })).toEqual([
      expect.objectContaining({ kind: "project", name: "Lamp", unitPrice: 600 }),
    ]);
    expect(quoteDocumentLines(q, { projects })[0]?.kind).toBe("production");
  });

  it("all costs 0: the whole price on the last line, none below zero", () => {
    const q = computeQuote(
      0,
      { ...base, laborHours: 1, laborRatePerHour: 1000, failureMarginPct: 10 },
      [
        { projectId: "a", unitCost: 0 },
        { projectId: null, unitCost: 0 },
      ],
    );
    const { lines } = expectAddsUp(q, { hours: 1, ratePerHour: 1000 });
    expect(lines.map((l) => l.unitPrice)).toEqual([0, 100, 1000]);
  });

  it("rounds down so each share stays under its exact value", () => {
    const q = computeQuote(300, { ...base, markupPct: 33.333 }, [
      { projectId: "a", unitCost: 100 },
      { projectId: "b", unitCost: 100 },
      { projectId: null, unitCost: 100 },
    ]);
    const { lines } = expectAddsUp(q);
    expect(lines.map((l) => l.unitPrice)).toEqual([133, 133, 134]);
  });

  it.each([
    ["none", {}],
    [
      "one rate added",
      { taxes: { production: { on: true, tax: tax("VAT", 23), included: false } } },
    ],
    [
      "two rates, one included",
      {
        taxes: {
          production: { on: true, tax: tax("VAT", 23), included: false },
          labour: { on: true, tax: tax("Reduced", 6), included: true },
        },
      },
    ],
    [
      "same rate on both",
      {
        taxes: {
          production: { on: true, tax: tax("VAT", 23), included: true },
          labour: { on: true, tax: tax("VAT", 23), included: true },
        },
      },
    ],
  ])("discounts by percent and amount with taxes: %s", (_, extra) => {
    for (const discounts of [
      { production: { on: true, type: "percent" as const, value: 12.5 } },
      { labour: { on: true, type: "amount" as const, value: 999 } },
      {
        production: { on: true, type: "amount" as const, value: 100_000 },
        labour: { on: true, type: "percent" as const, value: 100 },
      },
    ]) {
      const q = computeQuote(
        777,
        {
          ...base,
          laborHours: 0.75,
          laborRatePerHour: 1333,
          failureMarginPct: 7,
          markupPct: 15,
          quantity: 4,
          ...extra,
          discounts,
        },
        [
          { projectId: "a", unitCost: 377 },
          { projectId: "b", unitCost: 400 },
        ],
      );
      const { lines, t } = expectAddsUp(q, { hours: 0.75, ratePerHour: 1333 });
      expect(t.discounts.length).toBeGreaterThan(0);
      // The lines stay at full price.
      expect(sum(lines.map((l) => l.amount))).toBe(q.unitPrice * 4);
    }
  });

  it("each line carries its target's tax", () => {
    const q = computeQuote(100, {
      ...base,
      laborHours: 1,
      laborRatePerHour: 1000,
      taxes: {
        production: { on: true, tax: tax("VAT", 23), included: false },
        labour: { on: true, tax: tax("Reduced", 6), included: true },
      },
    });
    const lines = quoteDocumentLines(q, { projects: [] });
    expect(lines.map((l) => l.tax)).toEqual([
      { percent: 23, included: false },
      { percent: 6, included: true },
    ]);
    expect(quoteDocumentTotals(q).taxes.map((r) => r.name)).toEqual(["VAT", "Reduced"]);
  });

  describe("with price overrides", () => {
    const s: QuoteSettings = {
      ...base,
      laborHours: 1,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
    };
    const production = [
      { projectId: "a", unitCost: 300 },
      { projectId: null, unitCost: 100 },
    ];

    it("shows the quote's own lines, at their final prices", () => {
      const q = computeQuote(400, s, production, { prices: { a: 5000 } });
      const { lines } = expectAddsUp(q, { hours: 1, ratePerHour: 1000 });
      // a is flat; the uploads ride the calculated base (100 + 110 + 20 = 230) over 3 prints.
      expect(lines.map((l) => [l.kind, l.name, l.quantity, l.unitPrice, l.amount])).toEqual([
        ["project", undefined, 1, 5000, 5000],
        ["uploads", undefined, 3, 230, 690],
        ["labor", undefined, 3, 1000, 3000],
      ]);
      expect(lines[2]).toMatchObject({ hours: true });
      expect(q.total).toBe(8690);
    });

    it("names the lines by their overrides, over the project's and the uploads'", () => {
      const q = computeQuote(400, s, production, { prices: { a: 5000 } });
      const lines = quoteDocumentLines(q, {
        projects,
        names: { a: "Table lamp", uploads: "Gifts", labor: "Setup fee" },
      });
      expect(lines.map((l) => l.name)).toEqual(["Table lamp", "Gifts", "Setup fee"]);
    });

    it("shows an overridden labour as one flat line, not hours", () => {
      const q = computeQuote(400, s, [], { labor: 2500 });
      const { lines } = expectAddsUp(q, { hours: 1, ratePerHour: 1000 });
      expect(lines.at(-1)).toMatchObject({
        kind: "labor",
        quantity: 1,
        hours: false,
        unitPrice: 2500,
        amount: 2500,
      });
    });

    it("puts the manual lines after the production ones", () => {
      const q = computeQuote(400, { ...base, quantity: 2 }, [{ projectId: "a", unitCost: 400 }], {
        manual: [{ id: "m1", price: 900 }],
      });
      const { lines } = expectAddsUp(q);
      expect(lines.map((l) => [l.kind, l.unitPrice, l.quantity])).toEqual([
        ["project", 400, 2],
        ["manual", 900, 1],
      ]);
    });

    it("charges each overridden line the production tax", () => {
      const q = computeQuote(
        400,
        {
          ...base,
          quantity: 1,
          taxes: { production: { on: true, tax: tax("VAT", 23), included: false } },
        },
        [{ projectId: "a", unitCost: 400 }],
        { prices: { a: 1000 } },
      );
      const { lines } = expectAddsUp(q);
      expect(lines[0]).toMatchObject({ tax: { percent: 23, included: false } });
      expect(q.total).toBe(1230);
    });

    it("keeps the subtotal at the lines' own sum with a discount", () => {
      const q = computeQuote(
        400,
        {
          ...base,
          quantity: 2,
          discounts: { production: { on: true, type: "percent", value: 10 } },
        },
        [{ projectId: "a", unitCost: 400 }],
        { prices: { a: 1000 } },
      );
      const { lines, t } = expectAddsUp(q);
      expect(t.subtotal).toBe(sum(lines.map((l) => l.amount)));
      expect(t.discounts).toEqual([
        { target: "production", type: "percent", value: 10, amount: 100 },
      ]);
      expect(q.total).toBe(900);
    });
  });

  it("names the calculated lines by a name-only override: the project, the uploads and labour", () => {
    // A name alone changes no price, so the quote keeps no lines; the document still uses the names.
    const q = computeQuote(400, { ...base, laborHours: 1, laborRatePerHour: 1000 }, [
      { projectId: "a", unitCost: 300 },
      { projectId: null, unitCost: 100 },
    ]);
    expect(q.lines).toBeUndefined();
    const lines = quoteDocumentLines(q, {
      projects,
      labor: { hours: 1, ratePerHour: 1000 },
      names: { a: "Table lamp", uploads: "Gifts", labor: "Setup fee" },
    });
    expect(lines.map((l) => [l.kind, l.name])).toEqual([
      ["project", "Table lamp"],
      ["uploads", "Gifts"],
      ["labor", "Setup fee"],
    ]);
  });
});

describe("quoteDocumentState", () => {
  it("none, fresh, or stale once saved after", () => {
    const at = "2026-12-03T10:00:00.000Z";
    expect(quoteDocumentState({ documentAt: null, updatedAt: at })).toBe("none");
    expect(quoteDocumentState({ documentAt: at, updatedAt: at })).toBe("fresh");
    expect(quoteDocumentState({ documentAt: at, updatedAt: "2026-12-03T10:00:00.001Z" })).toBe(
      "stale",
    );
  });
});
