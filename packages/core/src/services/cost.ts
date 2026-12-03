import type {
  CostBreakdown,
  CostRates,
  QuoteBreakdown,
  QuoteDiscountLine,
  QuoteSettings,
  QuoteTaxLine,
} from "../schemas/cost.ts";
import { type Discount, QUOTE_TARGETS } from "../schemas/discounts.ts";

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

/**
 * Price for a customer. Per print (every plate of the quote once): production cost + labor, plus
 * the failure margin on those two, plus the markup on the production cost only. The total is that
 * times the prints. `production` is `unitCost` by project (and uploaded files), kept as given.
 *
 * Discounts and taxes are per target over all prints (`QUOTE_TARGETS`). Discounts come off the
 * price first, and taxes are worked out on what is left. An included tax leaves the total at that;
 * the others are added to it.
 */
export function computeQuote(
  unitCost: number,
  s: QuoteSettings,
  production: QuoteBreakdown["production"] = [],
): QuoteBreakdown {
  const labor = Math.round(s.laborHours * s.laborRatePerHour);
  const failureMargin = Math.round(((unitCost + labor) * s.failureMarginPct) / 100);
  const subtotal = unitCost + labor + failureMargin;
  const markup = Math.round((unitCost * s.markupPct) / 100);
  const unitPrice = subtotal + markup;
  const price = unitPrice * s.quantity;
  const prices = { production: price - labor * s.quantity, labour: labor * s.quantity };
  const discounts = QUOTE_TARGETS.flatMap((target): QuoteDiscountLine[] => {
    const d = s.discounts?.[target];
    if (!d?.on || !d.value) return [];
    const amount = discountOf(prices[target], d);
    prices[target] -= amount;
    return [{ target, type: d.type, value: d.value, amount }];
  });
  const lines = QUOTE_TARGETS.flatMap((target): QuoteTaxLine[] => {
    const c = s.taxes?.[target];
    if (!c?.on || !c.tax) return [];
    const amount = taxOf(prices[target], c.tax.percent, c.included);
    return [{ ...c.tax, target, included: c.included, amount }];
  });
  const sum = (list: QuoteTaxLine[]) => list.reduce((n, l) => n + l.amount, 0);
  const total = prices.production + prices.labour + sum(lines.filter((l) => !l.included));
  return {
    unitCost,
    labor,
    failureMargin,
    subtotal,
    markup,
    unitPrice,
    quantity: s.quantity,
    total,
    production,
    ...(discounts.length && { discounts }),
    ...(lines.length && { tax: { net: total - sum(lines), lines } }),
  };
}
