import { describe, expect, it } from "vitest";
import {
  type CostAccessory,
  type CostContextPrinter,
  quoteBreakdownSchema,
  quoteManualLineSchema,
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
  type QuotePriceOverrides,
  quoteLinePrices,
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
    // labor 500; margin and markup only on the production cost (6.5.0 Step 12b): 40 and 80
    expect(q).toEqual({
      unitCost: 400,
      labor: 500,
      failureMargin: 40,
      subtotal: 940,
      markup: 80,
      unitPrice: 1020,
      quantity: 3,
      total: 3060,
      production: [],
    });
  });

  describe("project labor (6.6.0 Step 20)", () => {
    // Per print: production 400, labor 0.5 h × 10.00 = 500, margin 10 %, markup 20 % (both on
    // production only); over 3 prints the calculated total is 3060. The project: 2 h × 15.00.
    const s = {
      laborHours: 0.5,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
      projectLaborHours: 2,
      projectLaborRatePerHour: 1500,
    };

    it("adds the project labor once, whatever the prints", () => {
      const q = computeQuote(400, s);
      // labor 500 per print; the project labor 3000 is not in `labor` or `unitPrice`.
      expect(q.labor).toBe(500);
      expect(q.projectLabor).toBe(3000);
      expect(q.unitPrice).toBe(1020);
      expect(q.total).toBe(q.unitPrice * 3 + 3000);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("counts the project labor alone when there is no labour per print", () => {
      const q = computeQuote(400, {
        laborHours: 0,
        laborRatePerHour: 0,
        failureMarginPct: 0,
        markupPct: 0,
        quantity: 3,
        projectLaborHours: 2,
        projectLaborRatePerHour: 1500,
      });
      expect(q.labor).toBe(0);
      expect(q.projectLabor).toBe(3000);
      expect(q.total).toBe(1200 + 3000);
    });

    it("counts it in a discount and a tax on labour, and leaves production's alone", () => {
      const vat = { id: "vat", name: "VAT", percent: 23 };
      const q = computeQuote(400, {
        ...s,
        discounts: {
          production: { on: true, type: "percent", value: 10 },
          labour: { on: true, type: "percent", value: 10 },
        },
        taxes: {
          production: { on: true, tax: vat, included: false },
          labour: { on: true, tax: vat, included: false },
        },
      });
      // Labour 1500 + project 3000 = 4500: its 10 % is 450 and its tax on 4050 is 932.
      // Production is 1560 less 10 % (156) and its tax on 1404 is 323; the project labor is not in it.
      expect(q.discounts).toEqual([
        { target: "production", type: "percent", value: 10, amount: 156 },
        { target: "labour", type: "percent", value: 10, amount: 450 },
      ]);
      expect(q.total).toBe(1404 + 4050 + 323 + 932);
    });

    it("keeps both in `laborTotal` with a manual labour line", () => {
      const q = computeQuote(400, s, [], { manual: [{ id: "m1", price: 700, kind: "labour" }] });
      // laborTotal is 1500 + 3000; the manual line joins the labour target on top of it.
      expect(q.laborTotal).toBe(4500);
      expect(q.projectLabor).toBe(3000);
      expect(q.total).toBe(1560 + 4500 + 700);
    });

    it("takes a typed labor total as replacing both kinds of labor", () => {
      const q = computeQuote(400, s, [], { labor: 9000 });
      expect(q.labor).toBe(0);
      expect(q.projectLabor).toBeUndefined();
      expect(q.laborTotal).toBe(9000);
      expect(q.total).toBe(1560 + 9000);
    });

    it("changes nothing without the new settings", () => {
      const q = computeQuote(400, {
        laborHours: 0.5,
        laborRatePerHour: 1000,
        failureMarginPct: 10,
        markupPct: 20,
        quantity: 3,
      });
      expect(q).toEqual({
        unitCost: 400,
        labor: 500,
        failureMargin: 40,
        subtotal: 940,
        markup: 80,
        unitPrice: 1020,
        quantity: 3,
        total: 3060,
        production: [],
      });
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });
  });

  describe("taxes (6.4.0 Step 21)", () => {
    // Per print: production cost 400 + labor 500 + margin 40 + markup 80 = 1020. Over 3 prints
    // the production price is 1560 and labour 1500.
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
        expect(q.total).toBe(3060);
      }
    });

    it("adds one rate on top of its target", () => {
      const q = quote(on(vat));
      expect(q.tax).toEqual({
        net: 3060,
        lines: [{ ...vat, target: "production", included: false, amount: 359 }],
      });
      expect(q.total).toBe(3060 + 359);
      expect(q.unitPrice).toBe(1020);
    });

    it("charges each target its own rate, and adds up equal ones", () => {
      const two = quote(on(vat), on(low));
      expect(two.tax?.lines.map((l) => [l.target, l.amount])).toEqual([
        ["production", 359],
        ["labour", 90],
      ]);
      expect(two.total).toBe(3060 + 359 + 90);
      expect(taxByRate(two.tax?.lines ?? [])).toHaveLength(2);
      expect(taxByRate(quote(on(vat), on(vat)).tax?.lines ?? [])).toEqual([
        { name: "VAT", percent: 23, amount: 359 + 345 },
      ]);
    });

    it("takes an included tax out of the price, per target", () => {
      const both = quote(on(vat, true), on(vat, true));
      // 1560 × 23 / 123 = 291.71; 1500 × 23 / 123 = 280.49
      expect(both.tax).toMatchObject({ net: 3060 - 292 - 280 });
      expect(both.total).toBe(3060);
      const mixed = quote(on(vat, true), on(low));
      expect(mixed.total).toBe(3060 + 90);
      expect(mixed.tax?.net).toBe(3060 - 292);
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
    // As for taxes: over 3 prints the production price is 1560 and labour 1500.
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
        expect(q.total).toBe(3060);
      }
    });

    it("takes a percentage off its target, over all the prints", () => {
      const production = quote(percent(10));
      expect(production.discounts).toEqual([
        { target: "production", type: "percent", value: 10, amount: 156 },
      ]);
      expect(production).toMatchObject({ unitPrice: 1020, total: 3060 - 156 });
      expect(taken(quote(percent(0), percent(10)))).toEqual([["labour", 150]]);
      const both = quote(percent(10), percent(50));
      expect(taken(both)).toEqual([
        ["production", 156],
        ["labour", 750],
      ]);
      expect(both.total).toBe(3060 - 156 - 750);
    });

    it("takes an amount once, however many prints", () => {
      const both = quote(amount(100), amount(200));
      expect(taken(both)).toEqual([
        ["production", 100],
        ["labour", 200],
      ]);
      expect(both.total).toBe(2760);
    });

    it("never takes more than the target", () => {
      const q = quote(amount(5000), percent(0));
      expect(q.discounts).toEqual([
        { target: "production", type: "amount", value: 5000, amount: 1560 },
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
      // Production 1560 − 156 = 1404; labour 1500 − 500 = 1000.
      const one = computeQuote(400, {
        ...settings,
        discounts,
        taxes: { production: on(vat, false), labour: { ...off, on: false } },
      });
      expect(one.tax).toMatchObject({ net: 2404, lines: [{ amount: 323 }] });
      expect(one.total).toBe(2404 + 323);
      const two = computeQuote(400, {
        ...settings,
        discounts,
        taxes: { production: on(vat, true), labour: off },
      });
      // 1404 × 23 / 123 = 262.54, held in the price; 1000 × 6 % = 60 on top.
      expect(two.tax?.lines.map((l) => l.amount)).toEqual([263, 60]);
      expect(two.total).toBe(2404 + 60);
      expect(two.tax?.net).toBe(2404 - 263);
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

  describe("price overrides", () => {
    // Per print: production 400 (project a 300, project b 100), labor 500, margin 10 %, markup
    // 20 % (both on production only); over 3 prints the calculated total is 3060.
    const settings = {
      laborHours: 0.5,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 3,
    };
    const idA = "11111111-1111-4111-8111-111111111111";
    const idB = "22222222-2222-4222-8222-222222222222";
    const production = [
      { projectId: idA, unitCost: 300 },
      { projectId: idB, unitCost: 100 },
    ];
    const quote = (overrides?: QuotePriceOverrides, s = settings) =>
      computeQuote(400, s, production, overrides);

    it("leaves the price as calculated without a price override", () => {
      const q = quote({ prices: {}, labor: null, manual: [] });
      expect(q.lines).toBeUndefined();
      expect(q.laborTotal).toBeUndefined();
      expect(q.total).toBe(3060);
    });

    it("prices an overridden line at its final total, flat, with no margin or markup", () => {
      const q = quote({ prices: { [idA]: 5000 } });
      // b rides on the calculated base: 100 + margin 10 + markup 20 = 130 per print.
      expect(q.lines).toEqual([
        { key: idA, kind: "project", unitPrice: 5000, quantity: 1 },
        { key: idB, kind: "project", unitPrice: 130, quantity: 3 },
      ]);
      expect(q.laborTotal).toBe(1500);
      // 5000 + 3 × 130 + 1500; the prints do not multiply the overridden line.
      expect(q.total).toBe(6890);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("keeps the prints off the overridden line and on the calculated ones", () => {
      const one = quote({ prices: { [idA]: 5000 } }, { ...settings, quantity: 1 });
      const three = quote({ prices: { [idA]: 5000 } });
      expect(one.lines?.[0]).toEqual({ key: idA, kind: "project", unitPrice: 5000, quantity: 1 });
      expect(three.lines?.[0]?.unitPrice).toBe(5000);
      expect(three.lines?.[1]?.quantity).toBe(3);
    });

    it("takes the labor override as the whole quote's final total", () => {
      const q = computeQuote(400, settings, [], { labor: 25000 });
      // The margin is on the production cost: 400 + 40 + 80 = 520 per print, over 3 prints.
      expect(q.lines).toEqual([
        { key: "production", kind: "production", unitPrice: 520, quantity: 3 },
      ]);
      expect(q.laborTotal).toBe(25000);
      expect(q.total).toBe(1560 + 25000);
    });

    it("charges no margin or markup when every part is overridden", () => {
      const q = quote({ prices: { [idA]: 1000, [idB]: 2000 } });
      expect(q.lines).toEqual([
        { key: idA, kind: "project", unitPrice: 1000, quantity: 1 },
        { key: idB, kind: "project", unitPrice: 2000, quantity: 1 },
      ]);
      // Labor is not overridden: it still counts over the prints.
      expect(q.laborTotal).toBe(1500);
      expect(q.total).toBe(3000 + 1500);
    });

    it("groups the uploaded files in one line, overridable like a project", () => {
      const q = computeQuote(500, settings, [...production, { projectId: null, unitCost: 100 }], {
        prices: { uploads: 700 },
      });
      expect(q.lines).toEqual([
        { key: idA, kind: "project", unitPrice: 390, quantity: 3 },
        { key: idB, kind: "project", unitPrice: 130, quantity: 3 },
        { key: "uploads", kind: "uploads", unitPrice: 700, quantity: 1 },
      ]);
      expect(q.total).toBe(1170 + 390 + 700 + 1500);
    });

    it("adds the manual lines after the production ones, at their final totals", () => {
      const q = quote({
        manual: [
          { id: "m1", price: 1200, kind: "production" },
          { id: "m2", price: 0, kind: "other" },
        ],
      });
      expect(q.lines?.map((l) => [l.key, l.kind, l.target, l.unitPrice])).toEqual([
        [idA, "project", undefined, 390],
        [idB, "project", undefined, 130],
        ["m1", "manual", "production", 1200],
        ["m2", "manual", "other", 0],
      ]);
      expect(q.total).toBe(1170 + 390 + 1200 + 1500);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("prices a quote with nothing but a manual line", () => {
      const q = computeQuote(0, { ...settings, laborHours: 0, laborRatePerHour: 0 }, [], {
        manual: [{ id: "m", price: 900, kind: "production" }],
      });
      expect(q.lines).toEqual([
        { key: "m", kind: "manual", target: "production", unitPrice: 900, quantity: 1 },
      ]);
      expect(q.laborTotal).toBe(0);
      expect(q.total).toBe(900);
    });

    it("lets the discounts work on the overridden prices", () => {
      const q = computeQuote(
        400,
        {
          ...settings,
          discounts: { production: { on: true, type: "percent", value: 10 } },
        },
        production,
        { prices: { [idA]: 5000 } },
      );
      // Production 5000 + 3 × 130 = 5390; 10 % off = 539.
      expect(q.discounts).toEqual([
        { target: "production", type: "percent", value: 10, amount: 539 },
      ]);
      expect(q.total).toBe(5390 - 539 + 1500);
    });

    it("adds a tax not included on top of the overridden price", () => {
      const vat = { id: "vat", name: "VAT", percent: 23 };
      const q = computeQuote(
        400,
        { ...settings, taxes: { production: { on: true, tax: vat, included: false } } },
        production,
        { prices: { [idA]: 5000 } },
      );
      // VAT 23 % on 5390 = 1240; labour 1500 has no tax here.
      expect(q.tax?.lines.map((l) => [l.target, l.amount])).toEqual([["production", 1240]]);
      expect(q.total).toBe(5390 + 1240 + 1500);
    });

    it("holds an included tax inside the overridden price", () => {
      const vat = { id: "vat", name: "VAT", percent: 23 };
      const q = computeQuote(
        400,
        { ...settings, taxes: { production: { on: true, tax: vat, included: true } } },
        production,
        { prices: { [idA]: 5000 } },
      );
      // The price stays the total: 5390 + 1500; the tax is taken out of it.
      expect(q.total).toBe(6890);
      expect(q.tax?.lines.map((l) => l.amount)).toEqual([1008]);
    });

    it("splits the calculated price so the lines add up exactly", () => {
      const q = quote(
        { prices: { [idA]: 1000 } },
        {
          ...settings,
          laborHours: 0,
          laborRatePerHour: 0,
          failureMarginPct: 7.5,
          markupPct: 0,
        },
      );
      // Base 100 (b only): margin 7.5 % rounds to 8, so 108 per print over 3 prints.
      expect(q.lines).toEqual([
        { key: idA, kind: "project", unitPrice: 1000, quantity: 1 },
        { key: idB, kind: "project", unitPrice: 108, quantity: 3 },
      ]);
      expect(q.total).toBe(1000 + 324);
    });
  });

  describe("own quantities and removed lines (6.6.0 Step 25)", () => {
    // A project printed twice (333 each) and an uploaded file three times (100 each), Prints 2:
    // unitCost 966. Margin 5 % and markup 30 % per copy: the project 17 and 100, the file 5 and 30.
    const s = {
      laborHours: 0,
      laborRatePerHour: 0,
      failureMarginPct: 5,
      markupPct: 30,
      quantity: 2,
    };
    const idA = "11111111-1111-4111-8111-111111111111";
    const production = [
      { projectId: idA, unitCost: 666, quantity: 2 },
      { projectId: null, key: "upload:file1", unitCost: 300, quantity: 3 },
    ];

    it("prices each part per copy and multiplies it by the prints", () => {
      const q = computeQuote(966, s, production);
      expect(q).toMatchObject({
        unitCost: 966,
        failureMargin: 49,
        markup: 290,
        subtotal: 1015,
        unitPrice: 1305,
        total: 2610,
      });
      expect(q.production).toEqual([
        { projectId: idA, unitCost: 666, quantity: 2, unitPrice: 450, failureMargin: 17 },
        {
          projectId: null,
          key: "upload:file1",
          unitCost: 300,
          quantity: 3,
          unitPrice: 135,
          failureMargin: 5,
        },
      ]);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
      const lines = quoteLinePrices(966, s, production);
      expect(lines).toEqual([
        { key: idA, kind: "project", unitPrice: 450, quantity: 4 },
        { key: "upload:file1", kind: "uploads", unitPrice: 135, quantity: 6 },
      ]);
      // Every line's price × quantity adds up to the production price.
      expect(lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)).toBe(
        (q.unitPrice - q.labor) * s.quantity,
      );
    });

    it("takes a typed price off one part, and the margin rides on the rest", () => {
      const q = computeQuote(966, s, production, { prices: { [idA]: 2000 } });
      expect(q.lines).toEqual([
        { key: idA, kind: "project", unitPrice: 2000, quantity: 1 },
        { key: "upload:file1", kind: "uploads", unitPrice: 135, quantity: 6 },
      ]);
      expect(q.failureMargin).toBe(15);
      expect(q.markup).toBe(90);
      // 2000 flat + 6 × 135; the typed price is not multiplied by the prints.
      expect(q.total).toBe(2810);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("leaves a removed part out, with no line, margin or markup on it", () => {
      const q = computeQuote(966, s, production, { removed: ["upload:file1"] });
      expect(q.lines).toEqual([{ key: idA, kind: "project", unitPrice: 450, quantity: 4 }]);
      expect(q.failureMargin).toBe(34);
      expect(q.markup).toBe(200);
      expect(q.total).toBe(1800);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("takes the labour line off whatever was typed", () => {
      const q = computeQuote(966, { ...s, laborHours: 1, laborRatePerHour: 1000 }, production, {
        removed: ["labor"],
        labor: 5000,
      });
      expect(q.labor).toBe(0);
      expect(q.laborTotal).toBe(0);
      expect(q.projectLabor).toBeUndefined();
      expect(q.total).toBe(2610);
    });

    it("prices everything removed at nothing", () => {
      const q = computeQuote(966, { ...s, laborHours: 1, laborRatePerHour: 1000 }, production, {
        removed: [idA, "upload:file1", "labor"],
      });
      expect(q).toMatchObject({
        labor: 0,
        failureMargin: 0,
        markup: 0,
        unitPrice: 0,
        laborTotal: 0,
        total: 0,
      });
      expect(q.lines).toEqual([]);
    });

    it("brings a line back when it is no longer removed", () => {
      const first = computeQuote(966, s, production);
      const gone = computeQuote(966, s, production, { removed: ["upload:file1"] });
      expect(computeQuote(966, s, production, { removed: [] })).toEqual(first);
      expect(gone.total).toBeLessThan(first.total);
    });

    it("keeps an old breakdown and one with keys but no quantities as today", () => {
      const settings = { ...s, failureMarginPct: 0, markupPct: 0 };
      const old = [
        { projectId: idA, unitCost: 300 },
        { projectId: null, unitCost: 100 },
      ];
      expect(computeQuote(400, settings, old).production).toEqual(old);
      const keyed = [
        { projectId: idA, unitCost: 300 },
        { projectId: null, key: "upload:file1", unitCost: 100 },
      ];
      expect(computeQuote(400, settings, keyed).production).toEqual(keyed);
    });

    it("prices a stored production with prices fed back the same again, and drops them when the quantities go", () => {
      const first = computeQuote(966, s, production);
      expect(computeQuote(966, s, first.production)).toEqual(first);
      const plain = computeQuote(
        966,
        s,
        first.production.map(({ quantity: _q, ...p }) => p),
      );
      expect(plain.production).toEqual([
        { projectId: idA, unitCost: 666 },
        { projectId: null, key: "upload:file1", unitCost: 300 },
      ]);
    });
  });

  describe("added lines with a kind (6.5.0 Step 12b)", () => {
    const vat = { id: "vat", name: "VAT", percent: 23 };
    const low = { id: "low", name: "Reduced", percent: 6 };
    const none = { laborHours: 0, laborRatePerHour: 0, failureMarginPct: 10, markupPct: 0 };

    it("puts the failure margin on the production cost only", () => {
      const q = computeQuote(400, {
        ...none,
        laborHours: 0.5,
        laborRatePerHour: 1000,
        quantity: 1,
      });
      expect(q).toMatchObject({ failureMargin: 40, unitPrice: 940, total: 940 });
    });

    it("charges no margin on a quote with no production", () => {
      const labour = computeQuote(0, {
        ...none,
        laborHours: 2,
        laborRatePerHour: 1000,
        quantity: 1,
      });
      expect(labour).toMatchObject({ failureMargin: 0, total: 2000 });
      const added = computeQuote(
        0,
        { ...none, laborHours: 2, laborRatePerHour: 1000, quantity: 1 },
        [],
        {
          manual: [{ id: "l", price: 500, kind: "labour" }],
        },
      );
      expect(added).toMatchObject({ failureMargin: 0, total: 2500 });
    });

    it("prices each kind with its target's discount and tax", () => {
      const q = computeQuote(
        400,
        {
          laborHours: 0.5,
          laborRatePerHour: 1000,
          failureMarginPct: 10,
          markupPct: 20,
          quantity: 3,
          discounts: {
            production: { on: true, type: "percent", value: 10 },
            labour: { on: true, type: "percent", value: 10 },
          },
          taxes: {
            production: { on: true, tax: vat, included: false },
            labour: { on: true, tax: low, included: true },
            other: { on: true, tax: vat, included: false },
          },
        },
        [],
        {
          manual: [
            { id: "p", price: 1000, kind: "production" },
            { id: "l", price: 1000, kind: "labour" },
            { id: "o", price: 900, kind: "other" },
          ],
        },
      );
      // Production 3 × 520 + 1000 = 2560, 10 % off 256; labour 1500 + 1000 = 2500, 10 % off 250;
      // other 900 with no discount, though production has one.
      expect(q.discounts?.map((d) => [d.target, d.amount])).toEqual([
        ["production", 256],
        ["labour", 250],
      ]);
      // 2304 × 23 % = 529.92; 2250 × 6 / 106 = 127.36, in the price; 900 × 23 % = 207.
      expect(q.tax?.lines.map((l) => [l.target, l.amount, l.included])).toEqual([
        ["production", 530, false],
        ["labour", 127, true],
        ["other", 207, false],
      ]);
      expect(q.laborTotal).toBe(1500);
      expect(q.total).toBe(2304 + 2250 + 900 + 530 + 207);
      expect(q.tax?.net).toBe(q.total - 530 - 127 - 207);
      expect(quoteBreakdownSchema.parse(q)).toEqual(q);
    });

    it("holds an included tax on other inside the line's price", () => {
      const q = computeQuote(
        0,
        { ...none, quantity: 1, taxes: { other: { on: true, tax: vat, included: true } } },
        [],
        {
          manual: [{ id: "o", price: 900, kind: "other" }],
        },
      );
      // 900 × 23 / 123 = 168.29
      expect(q.tax?.lines).toEqual([{ ...vat, target: "other", included: true, amount: 168 }]);
      expect(q.total).toBe(900);
    });

    it("prices a quote with nothing but an Other line", () => {
      const q = computeQuote(
        0,
        { ...none, quantity: 2, taxes: { other: { on: true, tax: vat, included: false } } },
        [],
        {
          manual: [{ id: "o", price: 900, kind: "other" }],
        },
      );
      expect(q.lines).toEqual([
        { key: "o", kind: "manual", target: "other", unitPrice: 900, quantity: 1 },
      ]);
      expect(q.total).toBe(900 + 207);
    });

    it("reads a manual line saved before as production, and a typed one without a kind as Other", () => {
      const old = quoteBreakdownSchema.parse({
        unitCost: 0,
        labor: 0,
        failureMargin: 0,
        subtotal: 0,
        markup: 0,
        unitPrice: 0,
        quantity: 1,
        total: 900,
        lines: [{ key: "m", kind: "manual", unitPrice: 900, quantity: 1 }],
      });
      expect(old.lines?.[0]?.target).toBeUndefined();
      expect(quoteManualLineSchema.parse({ id: "m", name: "Box", price: 9 }).kind).toBe("other");
    });
  });
});
