import { describe, expect, it } from "vitest";
import {
  computeCost,
  computeQuote,
  estimateEnergyWh,
  maintenancePerHour,
  spoolPricePerKg,
  sumCosts,
  toMinor,
  wearPerHour,
} from "./cost.ts";

const rates = { energyPerKwh: 25, wearPerHour: 10, maintenancePerHour: 5 };

describe("rates", () => {
  it("converts and derives", () => {
    expect(toMinor(0.285)).toBe(29);
    expect(estimateEnergyWh(120, 3600)).toBe(120);
    expect(estimateEnergyWh(null, 3600)).toBeNull();
    expect(wearPerHour(60000, 3000)).toBe(20);
    expect(wearPerHour(60000, 0)).toBe(0);
    expect(wearPerHour(null, 3000)).toBe(0);
    expect(maintenancePerHour(1000, 36000)).toBe(100);
    expect(maintenancePerHour(1000, 0)).toBe(0);
  });

  it("prefers the price paid for the spool over its material's default", () => {
    const material = { pricePerKg: 3000 };
    expect(spoolPricePerKg({ pricePaid: 1500, initialGrams: 750 }, material)).toBe(2000);
    expect(spoolPricePerKg({ pricePaid: null, initialGrams: 1000 }, material)).toBe(3000);
    expect(
      spoolPricePerKg({ pricePaid: null, initialGrams: 1000 }, { pricePerKg: null }),
    ).toBeNull();
  });
});

describe("computeCost", () => {
  it("splits a print into lines that add up", () => {
    const c = computeCost(
      {
        durationSec: 7200,
        energyWh: 400,
        filaments: [
          { grams: 100, pricePerKg: 2000 },
          { grams: 50, pricePerKg: 3000 },
        ],
      },
      rates,
    );
    expect(c).toEqual({
      material: 350,
      energy: 10,
      wear: 20,
      maintenance: 10,
      total: 390,
      unpricedGrams: 0,
      unknownSlots: 0,
    });
  });

  it("flags filament without a price instead of guessing", () => {
    const c = computeCost(
      { durationSec: null, energyWh: null, filaments: [{ grams: 80, pricePerKg: null }] },
      rates,
    );
    expect(c).toMatchObject({ material: 0, total: 0, unpricedGrams: 80 });
  });

  it("leaves a slot with unknown grams out, and counts it (Step 8h)", () => {
    const c = computeCost(
      {
        durationSec: null,
        energyWh: null,
        filaments: [
          { grams: null, pricePerKg: 2000 },
          { grams: 50, pricePerKg: 2000 },
        ],
      },
      rates,
    );
    expect(c).toMatchObject({ material: 100, unpricedGrams: 0, unknownSlots: 1 });
    expect(sumCosts([c, c]).unknownSlots).toBe(2);
  });

  it("sums breakdowns", () => {
    const a = computeCost({ durationSec: 3600, energyWh: 0, filaments: [] }, rates);
    expect(sumCosts([a, a]).total).toBe(2 * a.total);
    expect(sumCosts([]).total).toBe(0);
  });
});

describe("computeQuote", () => {
  it("adds labor, failure margin and markup per print, times the prints", () => {
    const q = computeQuote(400, {
      laborHours: 0.5,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
    });
    // labor 500, base 900, failure 90, subtotal 990; markup only on the production cost: 80
    expect(q).toEqual({
      unitCost: 400,
      labor: 500,
      failureMargin: 90,
      subtotal: 990,
      markup: 80,
      unitPrice: 1070,
      quantity: 3,
      total: 3210,
      production: [],
    });
  });

  it("keeps the production cost per project and for the uploaded files (6.4.0 Step 20)", () => {
    const production = [
      { projectId: "a", unitCost: 300 },
      { projectId: "b", unitCost: 50 },
      { projectId: null, unitCost: 50 },
    ];
    const settings = { laborHours: 0, laborRatePerHour: 0, failureMarginPct: 0, markupPct: 10 };
    const q = computeQuote(400, { ...settings, quantity: 2 }, production);
    expect(q.production).toEqual(production);
    expect(q).toMatchObject({ unitCost: 400, markup: 40, total: 880 });
  });

  it("prices one print of every plate (each on its own printer) plus the typed-in part", () => {
    const plateA = computeCost(
      { durationSec: 3600, energyWh: 100, filaments: [{ grams: 100, pricePerKg: 2000 }] },
      rates,
    );
    const plateB = computeCost(
      { durationSec: 1800, energyWh: null, filaments: [{ grams: 20, pricePerKg: null }] },
      { energyPerKwh: 25, wearPerHour: 0, maintenancePerHour: 0 },
    );
    const typed = computeCost({ durationSec: 0, energyWh: null, filaments: [] }, rates);
    const onePrint = sumCosts([plateA, plateB, typed]);
    expect(onePrint).toMatchObject({ total: plateA.total, unpricedGrams: 20 });
    const q = computeQuote(onePrint.total, {
      laborHours: 1,
      laborRatePerHour: 1000,
      failureMarginPct: 0,
      markupPct: 0,
      quantity: 4,
    });
    // Labour is per print, so it counts once per print.
    expect(q.total).toBe(4 * (onePrint.total + 1000));
  });

  it("with no extras the price is the cost", () => {
    const none = { laborHours: 0, laborRatePerHour: 0, failureMarginPct: 0, markupPct: 0 };
    expect(computeQuote(123, { ...none, quantity: 1 }).total).toBe(123);
  });
});
