import { describe, expect, it } from "vitest";
import type { QuoteBreakdown, QuoteSettings } from "../schemas/cost.ts";
import { QUOTE_TAX_TARGETS } from "../schemas/discounts.ts";
import {
  DOCUMENT_TYPES,
  QUOTE_LINE_COLUMN_KEYS,
  type QuoteLineColumnKey,
} from "../schemas/documentTypes.ts";
import { quoteDocumentState } from "../schemas/quoteDocument.ts";
import { computeQuote, laborTotalOf } from "./cost.ts";
import {
  quoteDocumentLines,
  quoteDocumentTotals,
  quoteLineValues,
  splitByWeight,
} from "./quoteDocument.ts";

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
function expectAddsUp(
  q: QuoteBreakdown,
  labor?: { hours: number; ratePerHour: number },
  priced?: string[],
  projectLabor?: { hours: number; ratePerHour: number },
) {
  const lines = quoteDocumentLines(q, {
    projects,
    ...(labor && { labor }),
    ...(projectLabor && { projectLabor }),
    ...(priced && { priced }),
  });
  const t = quoteDocumentTotals(q);
  const linesSum = sum(lines.map((l) => l.amount));
  // With the quote's own lines (overrides): their amounts and the labour total; else the price
  // per print times the prints plus the project labor.
  expect(linesSum).toBe(
    q.lines
      ? sum(q.lines.map((l) => l.unitPrice * l.quantity)) + laborTotalOf(q)
      : q.unitPrice * q.quantity + (q.projectLabor ?? 0),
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
  // Every value around the price adds up too (6.5.0 Step 6): a calculated line's cost, failure
  // margin and markup give its price; the shares give the quote's margin and markup, each
  // target's discount and tax.
  const calc = lines.filter((l) => l.failureMargin != null);
  for (const l of calc) {
    expect(l.failureMargin).toBeGreaterThanOrEqual(0);
    expect(l.markup).toBeGreaterThanOrEqual(0);
    expect((l.cost?.total ?? 0) + (l.failureMargin ?? 0) + (l.markup ?? 0)).toBe(l.unitPrice);
  }
  if (calc.length) {
    expect(sum(calc.map((l) => l.failureMargin ?? 0))).toBe(q.failureMargin);
    expect(sum(calc.map((l) => l.markup ?? 0))).toBe(q.markup);
  }
  for (const target of QUOTE_TAX_TARGETS) {
    const of = lines.filter((l) => l.target === target);
    const d = q.discounts?.find((x) => x.target === target);
    expect(sum(of.map((l) => l.discount?.amount ?? 0))).toBe(d?.amount ?? 0);
    for (const l of of) expect(l.discount?.amount ?? 0).toBeLessThanOrEqual(l.amount);
    const tx = q.tax?.lines.find((x) => x.target === target);
    expect(sum(of.map((l) => l.tax?.amount ?? 0))).toBe(tx?.amount ?? 0);
  }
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
      ["project", "Lamp", 3, 979],
      ["project", "Vase", 3, 467],
      ["uploads", undefined, 3, 281],
      ["labor", undefined, 4.5, 1500],
    ]);
    // Production per print: cost + the whole failure margin + markup.
    expect(979 + 467 + 281).toBe(q.unitPrice - q.labor);
    expect(lines[3]?.amount).toBe(q.labor * 3);
    expect(lines[3]?.hours).toBe(true);
  });

  it("prices a part printed several times per copy, per copy (6.6.0 Step 25)", () => {
    const s = {
      ...base,
      failureMarginPct: 5,
      markupPct: 30,
      laborHours: 1,
      laborRatePerHour: 1000,
      quantity: 2,
    };
    const production = [
      { projectId: "a", unitCost: 666, quantity: 2 },
      { projectId: null, key: "upload:file1", unitCost: 300, quantity: 3 },
    ];
    const q = computeQuote(966, s, production);
    const lines = quoteDocumentLines(q, { projects, labor: { hours: 1, ratePerHour: 1000 } });
    expect(lines.map((l) => [l.kind, l.quantity, l.unitPrice])).toEqual([
      ["project", 4, 450],
      ["uploads", 6, 135],
      ["labor", 2, 1000],
    ]);
    // The lines add up to the price per print times the prints.
    expect(sum(lines.map((l) => l.amount))).toBe(q.unitPrice * q.quantity);
    // Each line's cost, margin and markup are of one copy and add up to its price.
    for (const l of lines.slice(0, 2))
      expect((l.cost?.total ?? 0) + (l.failureMargin ?? 0) + (l.markup ?? 0)).toBe(l.unitPrice);
    expect(lines[0]).toMatchObject({ cost: { total: 333 }, failureMargin: 17, markup: 100 });
    expect(lines[1]).toMatchObject({ cost: { total: 100 }, failureMargin: 5, markup: 30 });
  });

  it("prices the document's overrides with own quantities (6.6.0 Step 25)", () => {
    const s = { ...base, failureMarginPct: 5, markupPct: 30, quantity: 2 };
    const production = [
      { projectId: "a", unitCost: 666, quantity: 2 },
      { projectId: null, key: "upload:file1", unitCost: 300, quantity: 3 },
    ];
    const q = computeQuote(966, s, production, { prices: { a: 2000 } });
    const lines = quoteDocumentLines(q, { projects, priced: ["a"] });
    expect(lines.map((l) => [l.key, l.kind, l.quantity, l.unitPrice])).toEqual([
      ["a", "project", 1, 2000],
      ["upload:file1", "uploads", 6, 135],
    ]);
    expect(sum(lines.map((l) => l.amount))).toBe(
      sum(q.lines?.map((l) => l.unitPrice * l.quantity) ?? []) + laborTotalOf(q),
    );
    // The file's margin and markup are its part's own, of one copy.
    expect(lines[1]).toMatchObject({ failureMargin: 5, markup: 30, cost: { total: 100 } });
  });

  it("names each uploaded file of its own from the form's uploads (6.6.0 Step 25)", () => {
    const production = [
      { projectId: null, key: "upload:aaa", unitCost: 100 },
      { projectId: null, key: "upload:bbb", unitCost: 200 },
    ];
    const q = computeQuote(300, base, production);
    const lines = quoteDocumentLines(q, {
      projects,
      uploads: [
        { key: "upload:aaa", name: "Bracket" },
        { key: "upload:bbb", name: "Hook" },
      ],
    });
    expect(lines.map((l) => [l.kind, l.name, l.unitPrice])).toEqual([
      ["uploads", "Bracket", 100],
      ["uploads", "Hook", 200],
    ]);
  });

  it("keeps the typed-in print the project's line when alone, a production line beside one", () => {
    const alone = computeQuote(100, base, [{ projectId: null, key: "production", unitCost: 100 }]);
    const lines = quoteDocumentLines(alone, { projects: [{ id: "a", name: "Lamp" }] });
    expect(lines.map((l) => [l.kind, l.key, l.name])).toEqual([["project", "a", "Lamp"]]);

    const beside = computeQuote(400, base, [
      { projectId: "a", unitCost: 300 },
      { projectId: null, key: "production", unitCost: 100 },
    ]);
    const two = quoteDocumentLines(beside, { projects });
    expect(two.map((l) => [l.kind, l.key])).toEqual([
      ["project", "a"],
      ["production", "production"],
    ]);
    expect(
      quoteDocumentLines(beside, { projects, names: { production: "Hand print" } })[1]?.name,
    ).toBe("Hand print");
  });

  it("keeps the typed-in print's figures and typed name on its one project's line (6.6.0 Step 25)", () => {
    const q = {
      ...computeQuote(100, base, [{ projectId: null, key: "production", unitCost: 100 }]),
      details: {
        production: { grams: 42, printTimeSeconds: 3600, plates: null },
        // As the server stamps it on every save.
        a: { project: { name: "Lamp", number: 1, description: null, tags: [], updatedAt: "" } },
      },
    };
    const one = { projects: [{ id: "a", name: "Lamp" }] };
    expect(quoteDocumentLines(q, one)[0]).toMatchObject({
      kind: "project",
      name: "Lamp",
      grams: 42,
      printTimeSeconds: 3600,
      project: { number: 1 },
    });
    expect(quoteDocumentLines(q, { ...one, names: { production: "Hand print" } })[0]).toMatchObject(
      { key: "a", name: "Hand print", grams: 42 },
    );
  });

  it("costs a typed-in print beside a project per copy with overrides too (6.6.0 Step 25)", () => {
    const s = { ...base, failureMarginPct: 5, markupPct: 30, quantity: 2 };
    const production = [
      { projectId: "a", unitCost: 300 },
      { projectId: null, key: "production", unitCost: 200, quantity: 2 },
    ];
    const lines = quoteDocumentLines(computeQuote(500, s, production, { labor: 1000 }), {
      projects,
    });
    expect(lines[1]).toMatchObject({
      kind: "production",
      quantity: 4,
      unitPrice: 135,
      cost: { total: 100 },
      failureMargin: 5,
      markup: 30,
    });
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

  it("adds the project labor to the labor line, in hours when the rates are the same", () => {
    // labor 0.5 h × 10.00 per print (1500 over 3) + project 2 h × 10.00 (2000) = 3500.
    const q = computeQuote(
      100,
      {
        ...base,
        laborHours: 0.5,
        laborRatePerHour: 1000,
        quantity: 3,
        projectLaborHours: 2,
        projectLaborRatePerHour: 1000,
      },
      [{ projectId: "a", unitCost: 100 }],
    );
    const { lines } = expectAddsUp(q, { hours: 0.5, ratePerHour: 1000 }, undefined, {
      hours: 2,
      ratePerHour: 1000,
    });
    // One line: 0.5 × 3 + 2 = 3.5 h at 10.00.
    expect(lines.at(-1)).toMatchObject({
      kind: "labor",
      hours: true,
      quantity: 3.5,
      unitPrice: 1000,
      amount: 3500,
    });
  });

  it("shows one flat labor line when the two rates differ", () => {
    // labor 1500 over 3 prints + project 2 h × 15.00 (3000) = 4500, at two rates: no hours.
    const q = computeQuote(
      100,
      {
        ...base,
        laborHours: 0.5,
        laborRatePerHour: 1000,
        quantity: 3,
        projectLaborHours: 2,
        projectLaborRatePerHour: 1500,
      },
      [{ projectId: "a", unitCost: 100 }],
    );
    const { lines } = expectAddsUp(q, { hours: 0.5, ratePerHour: 1000 }, undefined, {
      hours: 2,
      ratePerHour: 1500,
    });
    expect(lines.at(-1)).toMatchObject({
      kind: "labor",
      hours: false,
      quantity: 1,
      unitPrice: 4500,
      amount: 4500,
    });
  });

  it("shows the project labor alone as its hours", () => {
    const q = computeQuote(
      100,
      {
        ...base,
        laborHours: 0,
        laborRatePerHour: 0,
        quantity: 3,
        projectLaborHours: 2,
        projectLaborRatePerHour: 1500,
      },
      [{ projectId: "a", unitCost: 100 }],
    );
    const { lines } = expectAddsUp(q, undefined, undefined, { hours: 2, ratePerHour: 1500 });
    expect(lines.at(-1)).toMatchObject({
      kind: "labor",
      hours: true,
      quantity: 2,
      unitPrice: 1500,
      amount: 3000,
    });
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

  it("labour alone: no empty production line; one that carries a margin stays (6.5.0 Step 9)", () => {
    const labour = { ...base, laborHours: 2, laborRatePerHour: 1000 };
    const only = expectAddsUp(computeQuote(0, labour), { hours: 2, ratePerHour: 1000 }).lines;
    expect(only.map((l) => l.kind)).toEqual(["labor"]);
    // No margin on labour since 6.5.0 Step 12b, so still no production line.
    const now = computeQuote(0, { ...labour, failureMarginPct: 10 });
    expect(expectAddsUp(now, { hours: 2, ratePerHour: 1000 }).lines.map((l) => l.kind)).toEqual([
      "labor",
    ]);
    // A quote priced before, with the margin on labour: it rides on the production share.
    const margin: QuoteBreakdown = {
      unitCost: 0,
      labor: 2000,
      failureMargin: 200,
      subtotal: 2200,
      markup: 0,
      unitPrice: 2200,
      quantity: 1,
      total: 2200,
      production: [],
    };
    const kept = expectAddsUp(margin, { hours: 2, ratePerHour: 1000 }).lines;
    expect(kept.map((l) => [l.kind, l.amount])).toEqual([
      ["production", 200],
      ["labor", 2000],
    ]);
  });

  it("all costs 0: the whole price on the last line, none below zero", () => {
    const now = computeQuote(
      0,
      { ...base, laborHours: 1, laborRatePerHour: 1000, failureMarginPct: 10 },
      [
        { projectId: "a", unitCost: 0 },
        { projectId: null, unitCost: 0 },
      ],
    );
    expect(expectAddsUp(now).lines.map((l) => l.unitPrice)).toEqual([0, 0, 1000]);
    // Priced before 6.5.0 Step 12b, with the margin on labour: a price over parts that cost 0.
    const q = { ...now, failureMargin: 100, subtotal: 1100, unitPrice: 1100, total: 1100 };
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
    // With its name and the line's share of its amount (6.5.0 Step 6).
    expect(lines.map((l) => l.tax)).toEqual([
      { name: "VAT", percent: 23, included: false, amount: 23 },
      { name: "Reduced", percent: 6, included: true, amount: 57 },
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
      // a is flat; the uploads ride the calculated base (100 + 10 + 20 = 130) over 3 prints. An
      // overridden price keeps the project's name (6.5.0 Step 6; it was left empty before).
      expect(lines.map((l) => [l.kind, l.name, l.quantity, l.unitPrice, l.amount])).toEqual([
        ["project", "Lamp", 1, 5000, 5000],
        ["uploads", undefined, 3, 130, 390],
        ["labor", undefined, 3, 1000, 3000],
      ]);
      expect(lines[2]).toMatchObject({ hours: true });
      expect(q.total).toBe(8390);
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

    it("adds the project labor to the quote's own lines, and a typed labour replaces it", () => {
      const withProject = { ...s, projectLaborHours: 2, projectLaborRatePerHour: 1000 };
      const hours = { hours: 1, ratePerHour: 1000 };
      const q = computeQuote(400, withProject, production, { prices: { a: 5000 } });
      const same = expectAddsUp(q, hours, ["a"], { hours: 2, ratePerHour: 1000 }).lines;
      // 1 h × 3 prints + 2 h for the project.
      expect(same.at(-1)).toMatchObject({
        hours: true,
        quantity: 5,
        unitPrice: 1000,
        amount: 5000,
      });
      // Hours that no longer give the project's amount: flat, at both kinds' total.
      const stale = expectAddsUp(q, hours, ["a"], { hours: 9, ratePerHour: 1000 }).lines;
      expect(stale.at(-1)).toMatchObject({ hours: false, quantity: 1, unitPrice: 5000 });
      const typed = computeQuote(400, withProject, production, { labor: 2500 });
      const flat = expectAddsUp(typed, hours, undefined, { hours: 2, ratePerHour: 1000 }).lines;
      expect(flat.at(-1)).toMatchObject({ hours: false, quantity: 1, unitPrice: 2500 });
    });

    it("puts the manual lines after the production ones", () => {
      const q = computeQuote(400, { ...base, quantity: 2 }, [{ projectId: "a", unitCost: 400 }], {
        manual: [{ id: "m1", price: 900, kind: "production" }],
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
      // One print: only the overrides tell an overridden line from a calculated one.
      const { lines } = expectAddsUp(q, undefined, ["a"]);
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

    it("gives each added line its kind's discount and tax (6.5.0 Step 12b)", () => {
      const q = computeQuote(
        400,
        {
          ...base,
          laborHours: 1,
          laborRatePerHour: 1000,
          quantity: 2,
          discounts: {
            production: { on: true, type: "percent", value: 10 },
            labour: { on: true, type: "amount", value: 300 },
          },
          taxes: {
            production: { on: true, tax: tax("VAT", 23), included: false },
            labour: { on: true, tax: tax("Reduced", 6), included: true },
            other: { on: true, tax: tax("Zero", 5), included: false },
          },
        },
        [{ projectId: "a", unitCost: 400 }],
        {
          manual: [
            { id: "p", price: 600, kind: "production" },
            { id: "l", price: 500, kind: "labour" },
            { id: "o", price: 900, kind: "other" },
          ],
        },
      );
      const { lines, t } = expectAddsUp(q, { hours: 1, ratePerHour: 1000 });
      expect(lines.map((l) => [l.kind, l.key, l.target])).toEqual([
        ["project", "a", "production"],
        ["manual", "p", "production"],
        ["manual", "l", "labour"],
        ["manual", "o", "other"],
        ["labor", "labor", "labour"],
      ]);
      const other = lines.find((l) => l.key === "o");
      // Other: no discount, its own tax on the whole line.
      expect(other).toMatchObject({ discount: null, tax: { name: "Zero", amount: 45 } });
      expect(lines.find((l) => l.key === "l")?.tax?.name).toBe("Reduced");
      // One tax row per rate, the tax on other among them.
      expect(t.taxes.map((r) => r.name)).toEqual(["VAT", "Reduced", "Zero"]);
    });

    it("splits a manual line priced before Step 12b as production", () => {
      const q = computeQuote(
        400,
        {
          ...base,
          taxes: { production: { on: true, tax: tax("VAT", 23), included: false } },
        },
        [{ projectId: "a", unitCost: 400 }],
        { manual: [{ id: "m", price: 600, kind: "production" }] },
      );
      // Stored then: no `target` on the manual line, its amount in the production tax.
      const old = { ...q, lines: q.lines?.map(({ target: _, ...l }) => l) };
      const { lines } = expectAddsUp(old);
      expect(lines.find((l) => l.key === "m")).toMatchObject({
        target: "production",
        tax: { name: "VAT" },
      });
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

describe("every value of a line (6.5.0 Step 6)", () => {
  const s: QuoteSettings = {
    ...base,
    laborHours: 1,
    laborRatePerHour: 1000,
    failureMarginPct: 10,
    markupPct: 20,
    quantity: 2,
    taxes: { production: { on: true, tax: tax("VAT", 23), included: false } },
    discounts: { production: { on: true, type: "percent", value: 10 } },
  };
  const lamp = {
    project: {
      name: "Lamp (saved)",
      number: 7,
      description: "A desk lamp",
      tags: ["Gifts", "Home"],
      updatedAt: "2026-12-01T10:00:00.000Z",
    },
    cost: { material: 400, energy: 100, wear: 150, maintenance: 50 },
    plates: 2,
    printTimeSeconds: 8100,
    grams: 120,
    meters: 40.25,
    materials: [
      { material: "PLA", colorName: "Black", colorHex: "#000000", grams: 100 },
      { material: "PETG", colorName: null, colorHex: "#2f6fd6", grams: 20 },
    ],
  };
  const uploads = {
    cost: { material: 200, energy: 50, wear: 30, maintenance: 20 },
    plates: 1,
    printTimeSeconds: 600,
    grams: 30,
    meters: null,
    materials: [{ material: "PLA", colorName: null, colorHex: null, grams: 30 }],
  };
  const quote = () => ({
    ...computeQuote(1000, s, [
      { projectId: "a", unitCost: 700 },
      { projectId: null, unitCost: 300 },
    ]),
    details: { a: lamp, uploads },
  });

  it("gives each kind of line what applies to it", () => {
    const q = quote();
    const { lines } = expectAddsUp(q, { hours: 1, ratePerHour: 1000 });
    const [project, files, labor] = lines;
    // The project as saved: its name over the live one, its figures and its cost by part.
    expect(project).toMatchObject({
      kind: "project",
      name: "Lamp (saved)",
      project: {
        name: "Lamp (saved)",
        number: 7,
        description: "A desk lamp",
        tags: ["Gifts", "Home"],
      },
      plates: 2,
      printTimeSeconds: 8100,
      grams: 120,
      meters: 40.25,
      cost: { total: 700, parts: lamp.cost },
      discount: { percent: 10 },
      tax: { name: "VAT", percent: 23, included: false },
    });
    // Uploaded files: everything but a project.
    expect(files).toMatchObject({ kind: "uploads", project: null, grams: 30, meters: null });
    expect(files?.cost).toEqual({ total: 300, parts: uploads.cost });
    // Labour: only the money; no discount or tax on its target here.
    expect(labor).toMatchObject({
      kind: "labor",
      project: null,
      cost: null,
      grams: null,
      failureMargin: null,
      markup: null,
      discount: null,
      tax: null,
    });
    // The margin is on the production cost only (6.5.0 Step 12b): 700 + 300.
    expect(sum(lines.map((l) => l.failureMargin ?? 0))).toBe(Math.round((700 + 300) * 0.1));
  });

  it("a typed-in print keeps its figures as `production`; a manual line only its price", () => {
    const typed = {
      ...computeQuote(500, { ...base, quantity: 1 }),
      details: { production: { grams: 50, printTimeSeconds: 3600, plates: null } },
    };
    expect(quoteDocumentLines(typed, { projects: [] })[0]).toMatchObject({
      kind: "production",
      grams: 50,
      printTimeSeconds: 3600,
      plates: null,
    });
    const priced = {
      ...computeQuote(1000, s, [{ projectId: "a", unitCost: 1000 }], {
        prices: { a: 5000 },
        manual: [{ id: "m1", price: 900, kind: "production" }],
      }),
      details: { a: lamp },
    };
    const lines = quoteDocumentLines(priced, { projects, priced: ["a"] });
    // Overridden: a flat total, so no margin or markup; its cost stays.
    expect(lines[0]).toMatchObject({ cost: { total: 1000 }, failureMargin: null, markup: null });
    expect(lines[1]).toMatchObject({ kind: "manual", cost: null, grams: null, project: null });
    expect(sum(lines.map((l) => l.discount?.amount ?? 0))).toBe(priced.discounts?.[0]?.amount);
  });

  it("an older quote: no figures, the live name, the whole print's cost parts on its one line", () => {
    const cost = { material: 300, energy: 100, wear: 70, maintenance: 30, total: 500 };
    const one = computeQuote(500, { ...base, markupPct: 10 }, [{ projectId: "a", unitCost: 500 }]);
    const [line] = quoteDocumentLines(one, { projects, cost });
    expect(line).toMatchObject({
      name: "Lamp",
      project: null,
      grams: null,
      cost: { total: 500, parts: { material: 300, energy: 100, wear: 70, maintenance: 30 } },
      failureMargin: 0,
      markup: 50,
    });
    // Two lines can't share the whole print's parts out.
    const two = computeQuote(500, base, [
      { projectId: "a", unitCost: 300 },
      { projectId: "b", unitCost: 200 },
    ]);
    expect(quoteDocumentLines(two, { projects, cost }).map((l) => l.cost)).toEqual([
      { total: 300, parts: null },
      { total: 200, parts: null },
    ]);
  });

  it("splits the margin, markup, discount and tax without a cent lost, over awkward shares", () => {
    const awkward = computeQuote(
      1001,
      {
        ...base,
        laborHours: 0.33,
        laborRatePerHour: 1777,
        failureMarginPct: 7.7,
        markupPct: 13.3,
        quantity: 3,
        taxes: { production: { on: true, tax: tax("VAT", 23), included: true } },
        discounts: { production: { on: true, type: "amount", value: 101 } },
      },
      [
        { projectId: "a", unitCost: 333 },
        { projectId: "b", unitCost: 334 },
        { projectId: null, unitCost: 334 },
      ],
    );
    expectAddsUp(awkward, { hours: 0.33, ratePerHour: 1777 });
  });

  it("gives every column the lines table offers a value of its declared kind", () => {
    const q = quote();
    const [project, , labor] = quoteDocumentLines(q, {
      projects,
      labor: { hours: 1, ratePerHour: 1000 },
      clientReference: "PO-7",
    });
    const words = {
      production: "Production",
      uploadedFiles: "Uploaded files",
      labor: "Labor",
      other: "Other",
    };
    const columns = DOCUMENT_TYPES.quote.tables.lines.columns;
    expect(columns.map((c) => c.key).sort()).toEqual([...QUOTE_LINE_COLUMN_KEYS].sort());
    if (!project || !labor) throw new Error("no lines");
    const values = quoteLineValues(project, words);
    for (const c of columns) {
      // The project line fills every column, each in its column's kind.
      expect(values[c.key as QuoteLineColumnKey], c.key).toMatchObject({ kind: c.kind });
      expect(c.label, c.key).toMatch(/^costs:document\./);
    }
    expect(values.projectNumber).toEqual({ kind: "text", value: "007" });
    expect(values.materials).toEqual({ kind: "list", value: ["PLA", "PETG"] });
    expect(values.colors).toEqual({
      kind: "colors",
      value: [
        { name: "Black", hex: "#000000" },
        { name: null, hex: "#2f6fd6" },
      ],
    });
    expect(values.clientReference).toEqual({ kind: "text", value: "PO-7" });
    const l = quoteLineValues(labor, words);
    expect(l.description).toEqual({ kind: "text", value: "Labor" });
    // The line's kind (6.5.0 Step 12b): Labor here, Production on a project's line.
    expect(l.kind).toEqual({ kind: "text", value: "Labor" });
    expect(quoteLineValues(project, words).kind).toEqual({ kind: "text", value: "Production" });
    expect(quoteLineValues({ ...project, kind: "manual", target: "other" }, words).kind).toEqual({
      kind: "text",
      value: "Other",
    });
    expect(l.quantity).toEqual({ kind: "number", value: 2, hours: true });
    expect(l.grams).toBeNull();
    expect(l.materialCost).toBeNull();
    // The defaults are the 6.4 document's five columns.
    expect(DOCUMENT_TYPES.quote.tables.lines.defaultColumns).toEqual([
      "description",
      "quantity",
      "unitPrice",
      "tax",
      "amount",
    ]);
  });
});

describe("splitByWeight", () => {
  it("adds up exactly, never below zero, the whole on the last without weights", () => {
    expect(splitByWeight(100, [1, 1, 1])).toEqual([33, 33, 34]);
    expect(splitByWeight(7, [0, 5, 0, 5])).toEqual([0, 3, 0, 4]);
    expect(splitByWeight(9, [0, 0])).toEqual([0, 9]);
    for (const [total, weights] of [
      [101, [333, 334, 334]],
      [1, [1, 1, 1, 1]],
      [0, [5, 7]],
    ] as const) {
      const shares = splitByWeight(total, [...weights]);
      expect(sum(shares)).toBe(total);
      for (const x of shares) expect(x).toBeGreaterThanOrEqual(0);
    }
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
