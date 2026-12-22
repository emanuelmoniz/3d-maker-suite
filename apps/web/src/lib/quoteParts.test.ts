import type { CostContext, FilamentPreset, PlateSetup, Quote, Spool } from "@3d-maker-suite/core";
import {
  QUOTE_PRODUCTION_LINE_KEY,
  QUOTE_UPLOADS_LINE_KEY,
  type QuoteUpload,
} from "@3d-maker-suite/core";
import { expect, test } from "vitest";
import { estimateSlicedPlates, filamentMeters, type Plate } from "./cost.ts";
import {
  estimateParts,
  liveOverrides,
  type QuotePart,
  quoteParts,
  storedProduction,
  sumEstimates,
  type TypedPrint,
  timesEstimate,
  typedEstimate,
} from "./quoteParts.ts";

const ctx: CostContext = {
  rates: { energyPerKwh: 0 },
  quoteDefaults: {
    laborRatePerHour: 0,
    projectLaborRatePerHour: 0,
    failureMarginPct: 0,
    markupPct: 0,
    taxProductionIncluded: false,
    taxLabourIncluded: false,
    taxOtherIncluded: false,
  },
  printers: [
    // 100 000 over 1000 h: 100 per hour.
    {
      id: "cheap",
      number: 1,
      name: "Cheap",
      powerW: null,
      wearPerHour: 100,
      maintenancePerHour: 0,
      device: device(100000),
      accessories: [],
    },
    // 300 per hour.
    {
      id: "dear",
      number: 2,
      name: "Dear",
      powerW: null,
      wearPerHour: 300,
      maintenancePerHour: 0,
      device: device(300000),
      accessories: [],
    },
  ],
  materialPrices: { PLA: 2000, PETG: 3000 },
};
function device(purchasePrice: number, lifetimeHours = 1000) {
  return {
    purchasePrice,
    lifetimeHours,
    counts: true,
    includesMaintenance: false,
    maintenancePerHour: 0,
  };
}
const plate = (p: Partial<PlateSetup>, grams: [number, number, string][]): PlateSetup =>
  ({
    printerId: null,
    filaments: [],
    spools: [],
    result: {
      printTimeSeconds: 3600,
      weightGrams: 0,
      filaments: grams.map(([slot, g, material]) => ({ slot, grams: g, material })),
      slicedAt: "2026-10-19T00:00:00.000Z",
    },
    ...p,
  }) as PlateSetup;
const spool = (id: string, material: string, pricePaid: number | null) =>
  ({ id, material, pricePaid, initialGrams: 1000 }) as Spool;
const upload = (id: string) => ({ id, name: `${id}.3mf`, model: {} }) as QuoteUpload;
const noTyped: TypedPrint = { printerId: "", powerW: 0, minutes: 0, filaments: [] };

test("the parts come in the quote's order; a project or file with no plate ticked gives none", () => {
  const plates = [
    { ...plate({}, [[1, 10, "PLA"]]), projectId: "a" },
    { ...plate({}, [[1, 10, "PLA"]]), projectId: null, file: "upload:u1" },
    { ...plate({}, [[1, 10, "PLA"]]), projectId: "b" },
  ];
  const parts = quoteParts({
    projectIds: ["a", "b", "c"],
    uploads: [upload("u1"), upload("u2")],
    plates,
    quantities: { a: 2 },
    typed: { ...noTyped, minutes: 60 },
  });
  expect(parts.map((p) => p.key)).toEqual(["a", "b", "upload:u1", QUOTE_PRODUCTION_LINE_KEY]);
  expect(parts.map((p) => p.projectId)).toEqual(["a", "b", null, null]);
  expect(parts.map((p) => p.quantity)).toEqual([2, 1, 1, 1]);
  expect(parts[3]?.typed).toBe(true);
  expect(parts[3]?.plates).toEqual([]);
});

test("quantities multiply cost, time, grams and metres; the detail stays one copy", () => {
  const pla = { id: "pla", material: "PLA", densityGcm3: 1.24, diameterMm: 1.75 } as FilamentPreset;
  const catalog = { spools: [], presets: [pla], fallbackPrinterId: "cheap" };
  // One plate on "cheap": 100 wear, 100 g of PLA at 2000/kg, its length by the preset.
  const a = { ...plate({ filaments: ["pla"] }, [[1, 100, "PLA"]]), projectId: "a" };
  const { production, details, estimate } = estimateParts(
    [{ key: "a", projectId: "a", quantity: 2, plates: [a] }],
    noTyped,
    ctx,
    catalog,
  );
  expect(production).toEqual([{ projectId: "a", quantity: 2, unitCost: 600 }]);
  expect(details.a).toMatchObject({ plates: 1, printTimeSeconds: 3600, grams: 100 });
  expect(details.a?.meters).toBeCloseTo(filamentMeters(100, 1.24, 1.75), 6);
  expect(estimate).toMatchObject({
    printTimeSeconds: 7200,
    grams: 200,
    plates: 2,
    cost: { total: 600 },
  });
  expect(estimate.meters).toBeCloseTo(2 * filamentMeters(100, 1.24, 1.75), 6);
});

test("a project, a file and the typed print add up to the whole print", () => {
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const typed: TypedPrint = {
    printerId: "cheap",
    powerW: 0,
    minutes: 60,
    filaments: [{ label: "PLA", grams: 50, price: 20 }],
  };
  const parts = quoteParts({
    projectIds: ["a"],
    uploads: [upload("u1")],
    plates: [
      { ...plate({}, [[1, 100, "PLA"]]), projectId: "a" },
      { ...plate({}, [[1, 50, "PETG"]]), projectId: null, file: "upload:u1" },
    ],
    typed,
  });
  const { production, details, estimate } = estimateParts(parts, typed, ctx, catalog);
  expect(production.map((p) => p.unitCost)).toHaveLength(3);
  expect(production.reduce((n, p) => n + p.unitCost, 0)).toBe(estimate.cost.total);
  // The typed print's detail has no plates of its own; its figures are what was typed.
  expect(details[QUOTE_PRODUCTION_LINE_KEY]).toMatchObject({
    plates: null,
    printTimeSeconds: 3600,
    grams: 50,
    materials: [{ material: "PLA", grams: 50 }],
  });
});

test("a row with a spool counts in the spool's usage and its colour, and as its material", () => {
  const black = {
    ...spool("black", "PLA", 2000),
    colorName: "Black",
    colorHex: "#000000",
  } as Spool;
  const catalog = { spools: [black], presets: [], fallbackPrinterId: "cheap" };
  const typed: TypedPrint = {
    printerId: "",
    powerW: 0,
    minutes: 60,
    filaments: [{ label: "PLA", grams: 100, price: 20, spoolId: "black" }],
  };
  const { estimate, details } = estimateParts(
    [{ key: QUOTE_PRODUCTION_LINE_KEY, projectId: null, quantity: 1, plates: [], typed: true }],
    typed,
    ctx,
    catalog,
  );
  expect(estimate.spools).toEqual([{ spool: black, grams: 100 }]);
  expect(estimate.materials).toEqual([{ material: "PLA", grams: 100 }]);
  expect(estimate.filaments).toEqual([
    { material: "PLA", colorName: "Black", colorHex: "#000000", grams: 100 },
  ]);
  // The row's own price (20.00 per kg), not the spool's: 100 g is 2.00.
  expect(estimate.cost.material).toBe(200);
  expect(details[QUOTE_PRODUCTION_LINE_KEY]?.materials).toEqual(estimate.filaments);
});

test("a row whose spool is gone counts as its material at its saved price", () => {
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const typed: TypedPrint = {
    printerId: "",
    powerW: 0,
    minutes: 60,
    filaments: [{ label: "PLA", grams: 100, price: 20, spoolId: "gone" }],
  };
  const { estimate } = estimateParts(
    [{ key: QUOTE_PRODUCTION_LINE_KEY, projectId: null, quantity: 1, plates: [], typed: true }],
    typed,
    ctx,
    catalog,
  );
  expect(estimate.spools).toEqual([]);
  expect(estimate.materials).toEqual([{ material: "PLA", grams: 100 }]);
  expect(estimate.filaments).toEqual([
    { material: "PLA", colorName: null, colorHex: null, grams: 100 },
  ]);
  expect(estimate.cost.material).toBe(200);
});

test("two rows of one material add up", () => {
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const typed: TypedPrint = {
    printerId: "",
    powerW: 0,
    minutes: 60,
    filaments: [
      { label: "PLA", grams: 30, price: 20 },
      { label: "PLA", grams: 20, price: 30 },
    ],
  };
  const { estimate } = estimateParts(
    [{ key: QUOTE_PRODUCTION_LINE_KEY, projectId: null, quantity: 1, plates: [], typed: true }],
    typed,
    ctx,
    catalog,
  );
  expect(estimate.materials).toEqual([{ material: "PLA", grams: 50 }]);
  // 30 g at 20.00 plus 20 g at 30.00: 0.60 + 0.60.
  expect(estimate.cost.material).toBe(120);
  expect(estimate.filaments).toEqual([
    { material: "PLA", colorName: null, colorHex: null, grams: 50 },
  ]);
});

test("keeps one print's cost per project and for the uploaded files, adding up to the whole", () => {
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const plates = [
    { ...plate({ printerId: "dear" }, [[1, 100, "PLA"]]), projectId: "a" },
    { ...plate({}, [[1, 50, "PETG"]]), projectId: "a" },
    { ...plate({}, [[1, 10, "PLA"]]), projectId: "b" },
    { ...plate({ result: null }, []), projectId: "c" },
    { ...plate({}, [[1, 20, "PLA"]]), projectId: null, file: "upload:x" },
  ];
  const parts = quoteParts({
    projectIds: ["a", "b", "c"],
    uploads: [upload("x")],
    plates,
    typed: noTyped,
  });
  const { production, estimate } = estimateParts(parts, noTyped, ctx, catalog);
  // a: 300 wear + 200 PLA, then 100 wear + 150 PETG; b: 100 + 20; c not sliced; the file: 100 + 40.
  expect(production).toEqual([
    { projectId: "a", unitCost: 750 },
    { projectId: "b", unitCost: 120 },
    { projectId: "c", unitCost: 0 },
    { projectId: null, key: "upload:x", unitCost: 140 },
  ]);
  expect(production.reduce((n, p) => n + p.unitCost, 0)).toBe(estimate.cost.total);
  expect(estimate.cost.total).toBe(estimateSlicedPlates(plates, ctx, catalog).cost.total);
});

test("keeps each line's figures per copy, by line key (6.5.0 Step 6)", () => {
  // PLA 1.24 g/cm³ at 1.75 mm: about 335 m a kilogram.
  const pla = { id: "pla", material: "PLA", densityGcm3: 1.24, diameterMm: 1.75 } as FilamentPreset;
  const black = {
    ...spool("black", "PLA", 2000),
    colorName: "Black",
    colorHex: "#000000",
  } as Spool;
  // The 3MF's own slots: slot 2 is blue, at 0.4 m a gram; slot 3 tells no length.
  const model = {
    index: 1,
    filaments: [
      { slot: 2, type: "PETG", color: "#2f6fd6", preset: null, grams: 10, meters: 4 },
      { slot: 3, type: "PLA", color: "#ff0000", preset: null, grams: 10, meters: null },
    ],
  } as unknown as Plate;
  const catalog = {
    spools: [black],
    presets: [pla],
    fallbackPrinterId: "cheap",
    plateOf: (p: { file?: string }) => (p.file === "a.3mf" ? model : undefined),
  };
  const a = {
    ...plate({ file: "a.3mf", plate: 1, filaments: ["pla"], spools: ["black"] }, [
      [1, 100, "PLA"],
      [2, 20, "PETG"],
    ]),
    projectId: "a",
  };
  const b = { ...plate({ file: "a.3mf", plate: 1 }, [[3, 5, "PLA"]]), projectId: "b" };
  const parts: QuotePart[] = [
    { key: "a", projectId: "a", quantity: 1, plates: [a] },
    { key: "b", projectId: "b", quantity: 1, plates: [b] },
    { key: QUOTE_UPLOADS_LINE_KEY, projectId: null, quantity: 1, plates: [] },
  ];
  const { details } = estimateParts(parts, noTyped, ctx, catalog);
  const out = estimateSlicedPlates([a], ctx, catalog);
  expect(details.a).toMatchObject({ plates: 1, grams: 120, printTimeSeconds: 3600 });
  expect(details.a?.cost).toEqual({
    material: out.cost.material,
    energy: out.cost.energy,
    wear: out.cost.wear,
    maintenance: out.cost.maintenance,
  });
  // A slot with no preset and no length in its 3MF: the length isn't known.
  expect(details.b).toMatchObject({ grams: 5, meters: null });
  expect(details[QUOTE_UPLOADS_LINE_KEY]).toMatchObject({ plates: 0, grams: 0, materials: [] });
});

test("liveOverrides moves an older quote's uploads line onto today's files", () => {
  const u1 = upload("a");
  const u2 = upload("b");
  const k1 = `upload:${u1.id}`;
  const both = [{ file: k1 }, { file: `upload:${u2.id}` }];
  // A typed price moves with its name to the first file; the other files go in `removed`.
  expect(
    liveOverrides({ names: { uploads: "My files" }, prices: { uploads: 50 } }, [u1, u2], both),
  ).toEqual({ names: { [k1]: "My files" }, prices: { [k1]: 50 }, removed: [`upload:${u2.id}`] });
  // A first file with no plate ticked has no line: the price goes to the one that has.
  expect(liveOverrides({ prices: { uploads: 50 } }, [u1, u2], both.slice(1))).toEqual({
    prices: { [`upload:${u2.id}`]: 50 },
    removed: [],
  });
  // A typed name without a price moves only when there is one file.
  expect(liveOverrides({ names: { uploads: "My files" } }, [u1], both)).toEqual({
    names: { [k1]: "My files" },
  });
  expect(liveOverrides({ labor: 5, names: { uploads: "My files" } }, [u1, u2], both)).toEqual({
    labor: 5,
  });
  // Anything else comes back unchanged.
  const plain = { labor: 5 };
  expect(liveOverrides(plain, [u1, u2], both)).toBe(plain);
  expect(liveOverrides(undefined, [u1], both)).toBeUndefined();
});

test("metres are unknown for the whole when one filament's or one part's length is", () => {
  const pla = { id: "pla", material: "PLA", densityGcm3: 1.24, diameterMm: 1.75 } as FilamentPreset;
  const catalog = { spools: [], presets: [pla], fallbackPrinterId: "cheap" };
  const row = (label: string) => ({ label, grams: 10, price: null });
  const meters = (...labels: string[]) =>
    typedEstimate({ ...noTyped, filaments: labels.map(row) }, ctx, catalog);
  expect(meters("PLA").meters).toBeCloseTo(filamentMeters(10, 1.24, 1.75), 6);
  // The unknown one first, so a known one after it must not bring a partial length back.
  expect(meters("ASA", "PLA").meters).toBeNull();
  expect(sumEstimates([meters("ASA"), meters("PLA")]).meters).toBeNull();
  expect(timesEstimate(meters("ASA"), 2).meters).toBeNull();
});

test("a typed-in print saved with no parts is one typed-in part at its cost", () => {
  const saved = (total: number, production: object[]) =>
    ({ cost: { total }, quote: { production } }) as unknown as Quote;
  expect(storedProduction(saved(200, []))).toEqual([
    { projectId: null, key: QUOTE_PRODUCTION_LINE_KEY, unitCost: 200 },
  ]);
  expect(storedProduction(saved(0, []))).toEqual([]);
  expect(storedProduction(saved(200, [{ projectId: "a", unitCost: 200 }]))).toEqual([
    { projectId: "a", unitCost: 200 },
  ]);
});
