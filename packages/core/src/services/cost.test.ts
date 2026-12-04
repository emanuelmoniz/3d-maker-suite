import { describe, expect, it } from "vitest";
import {
  type CostAccessory,
  type CostContextPrinter,
  quoteBreakdownSchema,
  quoteSettingsSchema,
} from "../schemas/cost.ts";
import type { Discount } from "../schemas/discounts.ts";
import { plateSetupInputSchema } from "../schemas/projectSlicing.ts";
import {
  computeCost,
  computeQuote,
  discountOf,
  estimateEnergyWh,
  maintenancePerHour,
  plateCostLeftOut,
  plateCostOnPrinter,
  plateCostView,
  plateRates,
  spoolPricePerKg,
  sumCosts,
  taxByRate,
  taxOf,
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

describe("plateRates (6.4.0 Step 23d)", () => {
  const accessory = (over: Partial<CostAccessory>): CostAccessory => ({
    id: "ams",
    name: "AMS",
    purchasePrice: 30000,
    lifetimeHours: 3000, // 10 per hour
    counts: true,
    includesMaintenance: true,
    maintenancePerHour: 4,
    countInCosts: null,
    includeMaintenanceCost: null,
    ...over,
  });
  // Printer 60000 over 3000 h (20/h) and 6/h maintenance; AMS 10/h and 4/h; a hotend 2.5/h and
  // 1/h that the settings leave out (its own Count in costs off).
  const printer: CostContextPrinter = {
    id: "p1",
    number: 1,
    name: "P1S",
    powerW: 100,
    wearPerHour: 30,
    maintenancePerHour: 10,
    device: {
      purchasePrice: 60000,
      lifetimeHours: 3000,
      counts: true,
      includesMaintenance: true,
      maintenancePerHour: 6,
    },
    accessories: [
      accessory({}),
      accessory({
        id: "hotend",
        name: "Hotend",
        purchasePrice: 2000,
        lifetimeHours: 800,
        counts: false,
        countInCosts: false,
        maintenancePerHour: 1,
      }),
    ],
  };
  const oneHour = (cost?: Parameters<typeof plateRates>[2], p = printer) =>
    computeCost({ durationSec: 3600, energyWh: 1000, filaments: [] }, plateRates(p, 25, cost));

  it("without options costs as the settings say", () => {
    expect(plateRates(printer, 25)).toEqual({
      energyPerKwh: 25,
      wearPerHour: printer.wearPerHour,
      maintenancePerHour: printer.maintenancePerHour,
    });
    expect(oneHour({})).toMatchObject({ energy: 25, wear: 30, maintenance: 10, total: 65 });
    // No printer: energy only, as before.
    expect(plateRates(undefined, 25)).toEqual({
      energyPerKwh: 25,
      wearPerHour: 0,
      maintenancePerHour: 0,
    });
  });

  it("leaves each item out on its own", () => {
    expect(oneHour({ printerWear: false })).toMatchObject({ wear: 10, maintenance: 10 });
    expect(oneHour({ accessoryWear: false })).toMatchObject({ wear: 20, maintenance: 10 });
    expect(oneHour({ maintenance: false })).toMatchObject({ wear: 30, maintenance: 0 });
    expect(oneHour({ energy: false })).toMatchObject({ energy: 0, wear: 30, total: 40 });
    expect(
      oneHour({ printerWear: false, accessoryWear: false, maintenance: false, energy: false }),
    ).toMatchObject({ total: 0 });
  });

  it("uses edited hours for the printer and each accessory", () => {
    // Printer 60000 / 1000 = 60, AMS 30000 / 600 = 50; the hotend stays out.
    expect(oneHour({ printerHours: 1000, accessoryHours: { ams: 600, hotend: 100 } }).wear).toBe(
      110,
    );
  });

  it("switches in what the settings leave out, except an accessory's own Off", () => {
    const off: CostContextPrinter = {
      ...printer,
      wearPerHour: 0,
      maintenancePerHour: 0,
      device: { ...printer.device, counts: false, includesMaintenance: false },
      accessories: [
        accessory({ counts: false, includesMaintenance: false }),
        printer.accessories[1] as CostAccessory,
      ],
    };
    expect(oneHour({}, off)).toMatchObject({ wear: 0, maintenance: 0 });
    // The printer's own Off loses to the plate; the AMS follows the plate; the hotend's own Off wins.
    expect(oneHour({ printerWear: true, accessoryWear: true }, off).wear).toBe(30);
    expect(oneHour({ maintenance: true }, off).maintenance).toBe(6 + 4);
    const hotendOn = {
      ...off,
      accessories: [accessory({ id: "h", includeMaintenanceCost: false })],
    };
    expect(oneHour({ maintenance: true }, hotendOn).maintenance).toBe(6);
  });

  it("shows each option as the plate or the settings set it", () => {
    expect(plateCostView(printer)).toMatchObject({
      printerWear: true,
      printerHours: 3000,
      accessoryWear: true,
      maintenance: true,
      energy: true,
      accessories: [
        { id: "ams", hours: 3000, counts: true },
        { id: "hotend", hours: 800, counts: false },
      ],
    });
    expect(
      plateCostView(printer, { accessoryWear: false, accessoryHours: { ams: 600 } }),
    ).toMatchObject({
      accessoryWear: false,
      accessories: [{ hours: 600, counts: false }, { counts: false }],
    });
  });

  it("keeps the options on another printer, but not hours of accessories it lacks", () => {
    const cost = { energy: false, printerHours: 900, accessoryHours: { ams: 600, gone: 100 } };
    expect(plateCostOnPrinter(cost, printer)).toEqual({
      energy: false,
      printerHours: 900,
      accessoryHours: { ams: 600 },
    });
    expect(plateCostOnPrinter(cost, { ...printer, accessories: [] })).toEqual({
      energy: false,
      printerHours: 900,
    });
    expect(plateCostOnPrinter(undefined, printer)).toBeUndefined();
  });

  it("names what a plate left out", () => {
    expect(plateCostLeftOut(undefined)).toEqual([]);
    expect(plateCostLeftOut({ energy: false, printerWear: false, maintenance: true })).toEqual([
      "printerWear",
      "energy",
    ]);
  });

  it("keeps a setup without options (older setups and quotes)", () => {
    const plate = plateSetupInputSchema.parse({
      file: "a.3mf",
      plate: 1,
      processPresetId: null,
      filaments: [],
    });
    expect(plate.cost).toBeUndefined();
    expect(() => plateSetupInputSchema.parse({ ...plate, cost: { printerHours: 0 } })).toThrow();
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

  describe("taxes (6.4.0 Step 21)", () => {
    // Per print: production cost 400 + labor 500 + margin 90 + markup 80 = 1070. Over 3 prints
    // the production price is 1710 and labour 1500.
    const settings = {
      laborHours: 0.5,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
    };
    const vat = { id: "vat", name: "VAT", percent: 23 };
    const low = { id: "low", name: "Reduced", percent: 6 };
    const off = { on: false, tax: vat, included: false };
    const on = (tax: typeof vat, included = false) => ({ on: true, tax, included });
    const quote = (production = off, labour = off) =>
      computeQuote(400, { ...settings, taxes: { production, labour } });

    it("has none with the switches off or no tax picked", () => {
      for (const q of [quote(), quote({ on: true, tax: null, included: false } as never)]) {
        expect(q.tax).toBeUndefined();
        expect(q.total).toBe(3210);
      }
    });

    it("adds one rate on top of its target", () => {
      const q = quote(on(vat));
      expect(q.tax).toEqual({
        net: 3210,
        lines: [{ ...vat, target: "production", included: false, amount: 393 }],
      });
      expect(q.total).toBe(3210 + 393);
      expect(q.unitPrice).toBe(1070);
    });

    it("charges each target its own rate, and adds up equal ones", () => {
      const two = quote(on(vat), on(low));
      expect(two.tax?.lines.map((l) => [l.target, l.amount])).toEqual([
        ["production", 393],
        ["labour", 90],
      ]);
      expect(two.total).toBe(3210 + 393 + 90);
      expect(taxByRate(two.tax?.lines ?? [])).toHaveLength(2);
      expect(taxByRate(quote(on(vat), on(vat)).tax?.lines ?? [])).toEqual([
        { name: "VAT", percent: 23, amount: 393 + 345 },
      ]);
    });

    it("takes an included tax out of the price, per target", () => {
      const both = quote(on(vat, true), on(vat, true));
      // 1710 × 23 / 123 = 319.76; 1500 × 23 / 123 = 280.49
      expect(both.tax).toMatchObject({ net: 3210 - 320 - 280 });
      expect(both.total).toBe(3210);
      const mixed = quote(on(vat, true), on(low));
      expect(mixed.total).toBe(3210 + 90);
      expect(mixed.tax?.net).toBe(3210 - 320);
    });

    it("rounds to minor units", () => {
      expect(taxOf(10000, 23, true)).toBe(1870);
      expect(taxOf(10000, 23, false)).toBe(2300);
      // Half a cent rounds up, also where floats would fall short.
      expect(taxOf(100, 14.5, false)).toBe(15);
      expect(taxOf(1000, 0.35, false)).toBe(4);
      expect(taxOf(1000, 13.125, false)).toBe(131);
      expect(taxOf(500, 0, true)).toBe(0);
    });
  });

  describe("discounts (6.4.0 Step 21b)", () => {
    // As for taxes: over 3 prints the production price is 1710 and labour 1500.
    const settings = {
      laborHours: 0.5,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
    };
    const percent = (value: number): Discount => ({ on: true, type: "percent", value });
    const amount = (value: number): Discount => ({ on: true, type: "amount", value });
    const quote = (production = percent(0), labour = percent(0)) =>
      computeQuote(400, { ...settings, discounts: { production, labour } });
    const taken = (q: ReturnType<typeof quote>) => q.discounts?.map((d) => [d.target, d.amount]);

    it("has none with the switches off or nothing typed", () => {
      for (const q of [quote(), quote({ ...percent(10), on: false }, amount(0))]) {
        expect(q.discounts).toBeUndefined();
        expect(q.total).toBe(3210);
      }
    });

    it("takes a percentage off its target, over all the prints", () => {
      const production = quote(percent(10));
      expect(production.discounts).toEqual([
        { target: "production", type: "percent", value: 10, amount: 171 },
      ]);
      expect(production).toMatchObject({ unitPrice: 1070, total: 3210 - 171 });
      expect(taken(quote(percent(0), percent(10)))).toEqual([["labour", 150]]);
      const both = quote(percent(10), percent(50));
      expect(taken(both)).toEqual([
        ["production", 171],
        ["labour", 750],
      ]);
      expect(both.total).toBe(3210 - 171 - 750);
    });

    it("takes an amount once, however many prints", () => {
      const both = quote(amount(100), amount(200));
      expect(taken(both)).toEqual([
        ["production", 100],
        ["labour", 200],
      ]);
      expect(both.total).toBe(2910);
    });

    it("never takes more than the target", () => {
      const q = quote(amount(5000), percent(0));
      expect(q.discounts).toEqual([
        { target: "production", type: "amount", value: 5000, amount: 1710 },
      ]);
      expect(q.total).toBe(1500);
      expect(quote(percent(100), amount(9999)).total).toBe(0);
      expect(quote(percent(100), percent(100)).total).toBe(0);
    });

    it("rounds to minor units", () => {
      expect(discountOf(1710, percent(12.5))).toBe(214); // 213.75
      expect(discountOf(100, percent(14.5))).toBe(15);
      expect(discountOf(1000, percent(0.35))).toBe(4);
    });

    it("works the taxes out on the discounted prices, with one rate and two", () => {
      const vat = { id: "vat", name: "VAT", percent: 23 };
      const low = { id: "low", name: "Reduced", percent: 6 };
      const on = (tax: typeof vat, included: boolean) => ({ on: true, tax, included });
      const off = on(low, false);
      const discounts = { production: percent(10), labour: amount(500) };
      // Production 1710 − 171 = 1539; labour 1500 − 500 = 1000.
      const one = computeQuote(400, {
        ...settings,
        discounts,
        taxes: { production: on(vat, false), labour: { ...off, on: false } },
      });
      expect(one.tax).toMatchObject({ net: 2539, lines: [{ amount: 354 }] });
      expect(one.total).toBe(2539 + 354);
      const two = computeQuote(400, {
        ...settings,
        discounts,
        taxes: { production: on(vat, true), labour: off },
      });
      // 1539 × 23 / 123 = 287.78, held in the price; 1000 × 6 % = 60 on top.
      expect(two.tax?.lines.map((l) => l.amount)).toEqual([288, 60]);
      expect(two.total).toBe(2539 + 60);
      expect(two.tax?.net).toBe(2539 - 288);
    });

    it("takes no percentage over 100", () => {
      expect(
        quoteSettingsSchema.safeParse({ ...settings, discounts: { labour: percent(101) } }).success,
      ).toBe(false);
      expect(
        quoteSettingsSchema.safeParse({ ...settings, discounts: { labour: amount(101) } }).success,
      ).toBe(true);
      const q = quote(percent(10));
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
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
