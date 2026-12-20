import {
  type CostAccessory,
  type CostBreakdown,
  type CostContextPrinter,
  type CostRates,
  QUOTE_LABOR_LINE_KEY,
  QUOTE_PRODUCTION_LINE_KEY,
  QUOTE_UPLOADS_LINE_KEY,
  type QuoteBreakdown,
  type QuoteBreakdownLine,
  type QuoteDiscountLine,
  type QuoteSettings,
  type QuoteTaxLine,
} from "../schemas/cost.ts";
import {
  type Discount,
  QUOTE_TARGETS,
  QUOTE_TAX_TARGETS,
  type QuoteTaxTarget,
} from "../schemas/discounts.ts";
import type { PlateCost } from "../schemas/projectSlicing.ts";

/** Money in preferences is in major units (0.25 EUR); everything computed is minor units. */
// "e2" shifts the decimal point as text: 0.285 * 100 is 28.499999... in floats.
export const toMinor = (major: number) => Math.round(Number(`${major}e2`));

export interface CostFilament {
  /** Null: unknown (Step 8h); left out of the cost and counted in `unknownSlots`. */
  grams: number | null;
  /** Minor units per kg; null when unknown. */
  pricePerKg: number | null;
}

export interface CostInput {
  durationSec: number | null;
  /** Measured or estimated. Null when the print has none. */
  energyWh: number | null;
  filaments: CostFilament[];
}

export const estimateEnergyWh = (powerW: number | null, durationSec: number | null) =>
  powerW && durationSec ? (powerW * durationSec) / 3600 : null;

/** Purchase price over the hours the printer is expected to last. Off (0) without both numbers. */
export const wearPerHour = (purchasePrice: number | null, lifetimeHours: number) =>
  purchasePrice && lifetimeHours > 0 ? purchasePrice / lifetimeHours : 0;

/** Maintenance spend so far over the runtime so far. */
export const maintenancePerHour = (totalCost: number, runtimeSec: number) =>
  runtimeSec > 0 ? totalCost / (runtimeSec / 3600) : 0;

/** The production cost items a plate can switch (6.4.0 Step 23d), in the order shown. */
export const PLATE_COST_ITEMS = ["printerWear", "accessoryWear", "maintenance", "energy"] as const;
export type PlateCostItem = (typeof PLATE_COST_ITEMS)[number];

/**
 * Whether an accessory's wear, or its maintenance, counts on a plate. Untouched: as the settings
 * say. Off on the plate wins; so does the accessory's own Off (Count in costs leaves both out).
 */
const accessoryCounts = (a: CostAccessory, cost: PlateCost) =>
  cost.accessoryWear === undefined ? a.counts : cost.accessoryWear && a.countInCosts !== false;
const accessoryMaintenance = (a: CostAccessory, cost: PlateCost) =>
  cost.maintenance === undefined
    ? a.counts && a.includesMaintenance
    : cost.maintenance && a.countInCosts !== false && a.includeMaintenanceCost !== false;

/**
 * A plate's production cost options as they apply on a printer: each switch and hours field, the
 * plate's where it set one, else what the settings say. `accessories` are those on the printer
 * now, each with its hours and whether its wear counts.
 */
export function plateCostView(printer: CostContextPrinter, cost: PlateCost = {}) {
  const d = printer.device;
  return {
    printerWear: cost.printerWear ?? d.counts,
    printerHours: cost.printerHours ?? d.lifetimeHours,
    accessoryWear: cost.accessoryWear ?? printer.accessories.some((a) => accessoryCounts(a, cost)),
    accessories: printer.accessories.map((a) => ({
      ...a,
      hours: cost.accessoryHours?.[a.id] ?? a.lifetimeHours,
      counts: accessoryCounts(a, cost),
    })),
    maintenance:
      cost.maintenance ??
      ((d.counts && d.includesMaintenance) ||
        printer.accessories.some((a) => accessoryMaintenance(a, cost))),
    energy: cost.energy ?? true,
  };
}

/**
 * The rates of a plate on a printer with its options (6.4.0 Step 23d). Without options it gives
 * what the settings give (`printer.wearPerHour`, `maintenancePerHour`): accessories are added
 * before the printer, as the server does. No printer: energy only.
 */
export function plateRates(
  printer: CostContextPrinter | undefined,
  energyPerKwh: number,
  cost: PlateCost = {},
): CostRates {
  const rates = { energyPerKwh: cost.energy === false ? 0 : energyPerKwh };
  if (!printer) return { ...rates, wearPerHour: 0, maintenancePerHour: 0 };
  let wear = 0;
  let maintenance = 0;
  for (const a of printer.accessories) {
    if (accessoryCounts(a, cost))
      wear += wearPerHour(a.purchasePrice, cost.accessoryHours?.[a.id] ?? a.lifetimeHours);
    if (accessoryMaintenance(a, cost)) maintenance += a.maintenancePerHour;
  }
  const d = printer.device;
  if (cost.printerWear ?? d.counts)
    wear += wearPerHour(d.purchasePrice, cost.printerHours ?? d.lifetimeHours);
  if (cost.maintenance ?? (d.counts && d.includesMaintenance)) maintenance += d.maintenancePerHour;
  return { ...rates, wearPerHour: wear, maintenancePerHour: maintenance };
}

/**
 * A plate's options once it moves to another printer: hours typed for accessories that printer
 * doesn't have go; the rest stays (unedited hours follow the new printer on their own).
 */
export function plateCostOnPrinter(
  cost: PlateCost | undefined,
  printer: CostContextPrinter | undefined,
): PlateCost | undefined {
  if (!cost?.accessoryHours) return cost;
  const on = new Set(printer?.accessories.map((a) => a.id));
  const { accessoryHours, ...rest } = cost;
  const kept = Object.entries(accessoryHours).filter(([id]) => on.has(id));
  return kept.length ? { ...rest, accessoryHours: Object.fromEntries(kept) } : rest;
}

/** The items a plate switched off itself, in `PLATE_COST_ITEMS` order. */
export const plateCostLeftOut = (cost: PlateCost | undefined): PlateCostItem[] =>
  PLATE_COST_ITEMS.filter((item) => cost?.[item] === false);

/** What a spool really cost per kg: its own price when known, else its material's default. */
export function spoolPricePerKg(
  spool: { pricePaid: number | null; initialGrams: number | null },
  material: { pricePerKg: number | null } | undefined,
): number | null {
  if (spool.pricePaid != null && spool.initialGrams != null && spool.initialGrams > 0)
    return (spool.pricePaid / spool.initialGrams) * 1000;
  return material?.pricePerKg ?? null;
}

/** Each line is rounded on its own, so the lines always add up to the total shown. */
export function computeCost(input: CostInput, rates: CostRates): CostBreakdown {
  const hours = (input.durationSec ?? 0) / 3600;
  let material = 0;
  let unpricedGrams = 0;
  let unknownSlots = 0;
  for (const f of input.filaments) {
    if (f.grams == null) unknownSlots++;
    else if (f.pricePerKg == null) unpricedGrams += f.grams;
    else material += (f.grams / 1000) * f.pricePerKg;
  }
  const line = {
    material: Math.round(material),
    energy: Math.round(((input.energyWh ?? 0) / 1000) * rates.energyPerKwh),
    wear: Math.round(hours * rates.wearPerHour),
    maintenance: Math.round(hours * rates.maintenancePerHour),
  };
  return {
    ...line,
    total: line.material + line.energy + line.wear + line.maintenance,
    unpricedGrams,
    unknownSlots,
  };
}

/** Sums breakdowns (a list of prints, a project). */
export const sumCosts = (list: CostBreakdown[]): CostBreakdown =>
  list.reduce(
    (a, c) => ({
      material: a.material + c.material,
      energy: a.energy + c.energy,
      wear: a.wear + c.wear,
      maintenance: a.maintenance + c.maintenance,
      total: a.total + c.total,
      unpricedGrams: a.unpricedGrams + c.unpricedGrams,
      unknownSlots: (a.unknownSlots ?? 0) + (c.unknownSlots ?? 0),
    }),
    {
      material: 0,
      energy: 0,
      wear: 0,
      maintenance: 0,
      total: 0,
      unpricedGrams: 0,
      unknownSlots: 0,
    },
  );

/**
 * The tax on a price in minor units: taken out of it when `included`, else on top. A percent has
 * up to three decimals, so the sum is done in integers.
 */
export function taxOf(price: number, percent: number, included: boolean): number {
  const milli = Math.round(percent * 1000);
  return Math.round((price * milli) / (included ? 100_000 + milli : 100_000));
}

/** What a discount takes off a price in minor units: never more than the price. */
export function discountOf(price: number, { type, value }: Pick<Discount, "type" | "value">) {
  if (type === "amount") return Math.min(Math.round(value), price);
  // Integers, as in `taxOf`: a percent has up to three decimals.
  return Math.round((price * Math.round(Math.min(value, 100) * 1000)) / 100_000);
}

/** One row per rate: targets charging the same tax (name and percent) are added up. */
export function taxByRate(lines: QuoteTaxLine[]) {
  const rates = new Map<string, { name: string; percent: number; amount: number }>();
  for (const { name, percent, amount } of lines) {
    const key = JSON.stringify([name, percent]);
    rates.set(key, { name, percent, amount: (rates.get(key)?.amount ?? 0) + amount });
  }
  return [...rates.values()];
}

type QuotePart = QuoteBreakdown["production"][number];

/** A part's line key: its `key`, else its project's id, else the uploads line (6.6.0 Step 25). */
export const quotePartKey = (p: Pick<QuotePart, "projectId" | "key">) =>
  p.key ?? p.projectId ?? QUOTE_UPLOADS_LINE_KEY;

/** A part's kind as its line is: a project's, the print typed in by hand, else the uploads. */
export const quotePartKind = (p: Pick<QuotePart, "projectId" | "key">) =>
  p.projectId
    ? "project"
    : quotePartKey(p) === QUOTE_PRODUCTION_LINE_KEY
      ? "production"
      : "uploads";

/** The cost of one copy of a part (6.6.0 Step 25); `unitCost` holds all of its copies. */
export const quotePieceCost = (p: QuotePart) => Math.round(p.unitCost / (p.quantity ?? 1));

/**
 * Price overrides for `computeQuote`, in minor units: the quote form stores them in major units
 * (what people type) and converts. A line key left out of `prices` follows its calculated price.
 */
export interface QuotePriceOverrides {
  /** A line's final total by line key; the prints do not multiply it. */
  prices?: Record<string, number>;
  /**
   * The final labour total for the whole quote, replacing both kinds of labor; null or absent:
   * hours × rate × prints plus the project labor.
   */
  labor?: number | null;
  /** Lines added by hand, in order, each at its final total, priced by its kind (Step 12b). */
  manual?: { id: string; price: number; kind: QuoteTaxTarget }[];
  /**
   * The calculated lines taken off the quote, by line key, `QUOTE_LABOR_LINE_KEY` included (6.6.0
   * Step 25): no line, no cost, no margin or markup, and none on the document.
   */
  removed?: string[];
}

/** Whether the overrides change the price (a name alone does not). */
const hasPriceOverrides = (o: QuotePriceOverrides | undefined) =>
  !!o &&
  (Object.keys(o.prices ?? {}).length > 0 ||
    o.labor != null ||
    (o.manual?.length ?? 0) > 0 ||
    (o.removed?.length ?? 0) > 0);

/** The cost of the parts of `production` that have no price override and are not removed. */
const overriddenCost = (
  unitCost: number,
  production: QuoteBreakdown["production"],
  overrides: QuotePriceOverrides | undefined,
) => {
  const removed = overrides?.removed ?? [];
  if (!production.length)
    // The print typed in by hand: removing its line leaves nothing (6.6.0 Step 25).
    return removed.includes(QUOTE_PRODUCTION_LINE_KEY) ? 0 : unitCost;
  return (
    unitCost -
    production.reduce(
      (n, p) =>
        overrides?.prices?.[quotePartKey(p)] != null || removed.includes(quotePartKey(p))
          ? n + p.unitCost
          : n,
      0,
    )
  );
};

/**
 * The production lines' final prices (overrides), in the quote's order: one per part of
 * `production`, at its override when the key has one; the print typed in by hand as one line when
 * there are no parts; the manual lines after them, each with its kind as `target`. A part in
 * `removed` gets no line (6.6.0 Step 25).
 *
 * With no part printed more than once per print, a calculated line's `unitPrice` is its share of
 * the production price per print — the production cost, and the failure margin and the markup on
 * the calculated part only (an overridden line carries neither) — split by cost, rounded down with
 * the rest on the last line, so they add up exactly. With a part printed several times per print,
 * each calculated part is priced per copy — its cost, its margin and its markup on it — and its
 * line is that price at `s.quantity` × its own quantity; overridden lines stay at their typed
 * total with `quantity` 1. With every part overridden there is nothing to charge a margin on.
 */
export function quoteLinePrices(
  unitCost: number,
  s: QuoteSettings,
  production: QuoteBreakdown["production"],
  overrides?: QuotePriceOverrides,
): QuoteBreakdownLine[] {
  const removed = overrides?.removed ?? [];
  const gone = (p: Pick<QuotePart, "projectId" | "key">) => removed.includes(quotePartKey(p));
  const overrideOf = (p: QuotePart) => overrides?.prices?.[quotePartKey(p)];
  const calc = production.filter((p) => overrideOf(p) == null && !gone(p));
  const base = overriddenCost(unitCost, production, overrides);
  const perPrint =
    base + Math.round((base * s.failureMarginPct) / 100) + Math.round((base * s.markupPct) / 100);
  const own = production.some((p) => (p.quantity ?? 1) > 1);
  const lines: QuoteBreakdownLine[] = [];
  if (production.length) {
    if (own) {
      // Each calculated part at its own per-copy price; the prints multiply it (6.6.0 Step 25).
      for (const p of production) {
        if (gone(p)) continue;
        const piece = quotePieceCost(p);
        const price =
          piece +
          Math.round((piece * s.failureMarginPct) / 100) +
          Math.round((piece * s.markupPct) / 100);
        const override = overrideOf(p);
        lines.push({
          key: quotePartKey(p),
          kind: quotePartKind(p),
          unitPrice: override ?? price,
          quantity: override == null ? s.quantity * (p.quantity ?? 1) : 1,
        });
      }
    } else {
      // The per-print price split over the calculated parts by their cost; the last takes the rest.
      const total = calc.reduce((n, p) => n + p.unitCost, 0);
      const shares: number[] = [];
      let left = perPrint;
      for (const p of calc) {
        const share = total > 0 ? Math.floor((perPrint * p.unitCost) / total) : 0;
        shares.push(share);
        left -= share;
      }
      const last = shares.length - 1;
      if (last >= 0) shares[last] = (shares[last] ?? 0) + left;
      let i = 0;
      for (const p of production) {
        if (gone(p)) continue;
        const override = overrideOf(p);
        lines.push({
          key: quotePartKey(p),
          kind: quotePartKind(p),
          unitPrice: override ?? shares[i++] ?? 0,
          quantity: override == null ? s.quantity : 1,
        });
      }
    }
  } else if (unitCost > 0 && !gone({ projectId: null, key: QUOTE_PRODUCTION_LINE_KEY })) {
    // The print typed in by hand: one line at the whole production price per print.
    lines.push({
      key: QUOTE_PRODUCTION_LINE_KEY,
      kind: "production",
      unitPrice: perPrint,
      quantity: s.quantity,
    });
  }
  for (const m of overrides?.manual ?? [])
    lines.push({ key: m.id, kind: "manual", target: m.kind, unitPrice: m.price, quantity: 1 });
  return lines;
}

/** The labour line's total for the whole quote. */
export const laborTotalOf = (
  q: Pick<QuoteBreakdown, "labor" | "quantity" | "laborTotal" | "projectLabor">,
) => q.laborTotal ?? q.labor * q.quantity + (q.projectLabor ?? 0);

/**
 * Price for a customer. Per print (every plate of the quote once): production cost + labor, plus
 * the failure margin and the markup, both on the production cost only (6.5.0 Step 12b: the margin
 * was on labour too). The total is that times the prints. The project labor (`projectLaborHours` ×
 * `projectLaborRatePerHour`) is for the whole quote, not multiplied by the prints, and joins the
 * labour total only (6.6.0 Step 20). `production` is `unitCost` by project (and uploaded files),
 * kept as given.
 *
 * With a part printed several times per print (6.6.0 Step 25), each calculated part is priced per
 * copy — `quotePieceCost`, and the margin and the markup on that — and the quote's failure margin
 * and markup are the sums of those over the calculated parts, each times its own quantity. The
 * breakdown's `production` then carries `unitPrice` and `failureMargin` of one copy on every part;
 * with no part above 1 they are left out, also from a stored `production` an earlier pricing left
 * them on.
 *
 * With price overrides (`QuotePriceOverrides`), the overridden and manual lines are at their final
 * totals — no failure margin, no markup, and the prints do not multiply them — and the margin and
 * markup ride on the calculated part only. A part in `removed` costs nothing, gets no line and
 * carries no margin or markup; `QUOTE_LABOR_LINE_KEY` removed leaves `labor`, `projectLabor` and
 * the labour total 0, whatever was typed. A typed labour total replaces both kinds of labor. The
 * breakdown then carries the lines and the labour total; without them it is the calculated price as
 * before.
 *
 * A manual line joins the target of its kind: Production the production price, Labor the labour
 * price, Other a price of its own with no discount and the tax on other. Discounts are per target
 * over all prints (`QUOTE_TARGETS`), taxes per tax target (`QUOTE_TAX_TARGETS`). Discounts come off
 * the price first, and taxes are worked out on what is left. An included tax leaves the total at
 * that; the others are added to it.
 */
export function computeQuote(
  unitCost: number,
  s: QuoteSettings,
  production: QuoteBreakdown["production"] = [],
  overrides?: QuotePriceOverrides,
): QuoteBreakdown {
  const priced = hasPriceOverrides(overrides);
  const laborGone = overrides?.removed?.includes(QUOTE_LABOR_LINE_KEY) ?? false;
  const labor =
    laborGone || overrides?.labor != null ? 0 : Math.round(s.laborHours * s.laborRatePerHour);
  const projectLabor =
    laborGone || overrides?.labor != null
      ? 0
      : Math.round((s.projectLaborHours ?? 0) * (s.projectLaborRatePerHour ?? 0));
  // The margin and markup ride on the calculated part: the whole cost without overrides.
  const base = priced ? overriddenCost(unitCost, production, overrides) : unitCost;
  const own = production.some((p) => (p.quantity ?? 1) > 1);
  const marginOf = (p: QuotePart) => Math.round((quotePieceCost(p) * s.failureMarginPct) / 100);
  const markupOf = (p: QuotePart) => Math.round((quotePieceCost(p) * s.markupPct) / 100);
  const kept = priced
    ? production.filter(
        (p) =>
          overrides?.prices?.[quotePartKey(p)] == null &&
          !(overrides?.removed ?? []).includes(quotePartKey(p)),
      )
    : production;
  const failureMargin = own
    ? kept.reduce((n, p) => n + marginOf(p) * (p.quantity ?? 1), 0)
    : Math.round((base * s.failureMarginPct) / 100);
  const markup = own
    ? kept.reduce((n, p) => n + markupOf(p) * (p.quantity ?? 1), 0)
    : Math.round((base * s.markupPct) / 100);
  const subtotal = base + labor + failureMargin;
  const unitPrice = subtotal + markup;
  const lines = priced ? quoteLinePrices(unitCost, s, production, overrides) : undefined;
  const laborTotal = laborGone
    ? 0
    : overrides?.labor != null
      ? overrides.labor
      : labor * s.quantity + projectLabor;
  const parts = own
    ? production.map((p) => ({
        ...p,
        unitPrice: quotePieceCost(p) + marginOf(p) + markupOf(p),
        failureMargin: marginOf(p),
      }))
    : production.map(({ unitPrice: _u, failureMargin: _f, ...rest }) => rest);
  // Each line's amount by the target it joins: a manual line by its kind, the rest production.
  const sumOf = (target: QuoteTaxTarget) =>
    (lines ?? [])
      .filter((l) => (l.kind === "manual" ? (l.target ?? "production") : "production") === target)
      .reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const prices: Record<QuoteTaxTarget, number> = {
    production: lines ? sumOf("production") : unitPrice * s.quantity - labor * s.quantity,
    labour: laborTotal + sumOf("labour"),
    other: sumOf("other"),
  };
  const discounts = QUOTE_TARGETS.flatMap((target): QuoteDiscountLine[] => {
    const d = s.discounts?.[target];
    if (!d?.on || !d.value) return [];
    const amount = discountOf(prices[target], d);
    prices[target] -= amount;
    return [{ target, type: d.type, value: d.value, amount }];
  });
  const taxLines = QUOTE_TAX_TARGETS.flatMap((target): QuoteTaxLine[] => {
    const c = s.taxes?.[target];
    if (!c?.on || !c.tax) return [];
    const amount = taxOf(prices[target], c.tax.percent, c.included);
    return [{ ...c.tax, target, included: c.included, amount }];
  });
  const sum = (list: QuoteTaxLine[]) => list.reduce((n, l) => n + l.amount, 0);
  const total =
    prices.production + prices.labour + prices.other + sum(taxLines.filter((l) => !l.included));
  return {
    unitCost,
    labor,
    failureMargin,
    subtotal,
    markup,
    unitPrice,
    quantity: s.quantity,
    total,
    production: parts,
    ...(projectLabor && { projectLabor }),
    ...(lines && { lines, laborTotal }),
    ...(discounts.length && { discounts }),
    ...(taxLines.length && { tax: { net: total - sum(taxLines), lines: taxLines } }),
  };
}
