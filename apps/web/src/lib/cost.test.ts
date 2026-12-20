import type { CostContext, FilamentPreset, PlateSetup, Spool } from "@3d-maker-suite/core";
import { expect, test } from "vitest";
import {
  changePlates,
  currentPlates,
  detailsByProject,
  estimateByProject,
  estimateSlicedPlates,
  filamentMeters,
  keepResults,
  type Plate,
  storedUsage,
  withProjectSlices,
} from "./cost.ts";

const ctx: CostContext = {
  rates: { energyPerKwh: 0 },
  quoteDefaults: {
    laborRatePerHour: 0,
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
    // 200 per hour, plus an AMS at 50 000 over 500 h: 300 per hour.
    {
      id: "dear",
      number: 2,
      name: "Dear",
      powerW: null,
      wearPerHour: 300,
      maintenancePerHour: 0,
      device: device(200000),
      accessories: [
        {
          ...device(50000, 500),
          id: "ams",
          name: "AMS",
          countInCosts: null,
          includeMaintenanceCost: null,
        },
      ],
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
const preset = (id: string, material: string) => ({ id, material }) as FilamentPreset;
const spool = (id: string, material: string, pricePaid: number | null) =>
  ({ id, material, pricePaid, initialGrams: 1000 }) as Spool;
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

test("prices each slot by its spool, else its material, on each plate's printer", () => {
  const presets = [preset("pla", "PLA"), preset("petg", "PETG")];
  const red = spool("red", "PLA", 5000); // 5 €/kg paid
  const unpaid = spool("unpaid", "PETG", null);
  const out = estimateSlicedPlates(
    [
      // 100 g from the spool (5000/kg) + 100 g of the slot preset's PLA (2000/kg), 1 h on "dear".
      plate({ printerId: "dear", spools: ["red"], filaments: ["pla", "pla"] }, [
        [1, 100, "PLA"],
        [2, 100, "PETG"],
      ]),
      // A spool with no price paid: its own material's (PETG, 3000/kg), whatever the slot says.
      plate({ printerId: "dear", spools: ["unpaid"] }, [[1, 100, "PLA"]]),
      // 100 g of the file's PETG: the PETG average (3000/kg), 1 h on the fallback "cheap".
      plate({}, [[1, 100, "PETG"]]),
      // Not sliced: left out.
      { ...plate({}, []), result: null },
    ],
    ctx,
    { spools: [red, unpaid], presets, fallbackPrinterId: "cheap" },
  );
  expect(out.cost.material).toBe(500 + 200 + 300 + 300);
  expect(out.cost.wear).toBe(300 + 300 + 100);
  // Three sliced plates, an hour each; the unsliced one adds nothing.
  expect(out.printTimeSeconds).toBe(3 * 3600);
  expect(out.spools).toEqual([
    { spool: red, grams: 100 },
    { spool: unpaid, grams: 100 },
  ]);
  expect(out.materials).toEqual([
    { material: "PLA", grams: 200 },
    { material: "PETG", grams: 200 },
  ]);
});

test("a plate printed several times counts as many times (Step 24)", () => {
  // PLA 1.24 g/cm³ at 1.75 mm.
  const pla = { id: "pla", material: "PLA", densityGcm3: 1.24, diameterMm: 1.75 } as FilamentPreset;
  const red = spool("red", "PLA", 5000); // 50.00 a kg paid
  const catalog = { spools: [red], presets: [pla], fallbackPrinterId: "cheap" };
  // File A printed 2 times, its two plates 3 times each: 2 × (3a + 3b), six of each.
  const plated = [
    {
      ...plate(
        { printerId: "cheap", filaments: ["pla"], spools: ["red"], quantity: 3, fileQuantity: 2 },
        [[1, 100, "PLA"]],
      ),
      projectId: "a",
    },
    {
      ...plate(
        { printerId: "cheap", filaments: ["pla"], spools: ["red"], quantity: 3, fileQuantity: 2 },
        [[1, 50, "PLA"]],
      ),
      projectId: "a",
    },
  ];
  const out = estimateSlicedPlates(plated, ctx, catalog);
  // a: 100 wear + 500 material; b: 100 + 250; 2 × (3a + 3b): twelve plate-prints.
  expect(out.cost).toMatchObject({ material: 4500, wear: 1200, total: 5700 });
  expect(out.printTimeSeconds).toBe(2 * (3 * 3600 + 3 * 3600));
  expect(out.grams).toBe(2 * (3 * 100 + 3 * 50));
  expect(out.plates).toBe(2 * (3 + 3));
  expect(out.spools).toEqual([{ spool: red, grams: 900 }]);
  expect(out.materials).toEqual([{ material: "PLA", grams: 900 }]);
  const m = filamentMeters(100, 1.24, 1.75) + filamentMeters(50, 1.24, 1.75);
  expect(out.meters).toBeCloseTo(6 * m, 6);
  // Without the fields the result is today's.
  const plain = plated.map(({ quantity: _q, fileQuantity: _f, ...p }) => p);
  expect(estimateSlicedPlates(plain, ctx, catalog)).toEqual({
    cost: {
      material: 750,
      energy: 0,
      wear: 200,
      maintenance: 0,
      total: 950,
      unpricedGrams: 0,
      unknownSlots: 0,
    },
    printTimeSeconds: 2 * 3600,
    spools: [{ spool: red, grams: 150 }],
    materials: [{ material: "PLA", grams: 150 }],
    leftOut: [],
    plates: 2,
    grams: 150,
    meters: m,
    filaments: [{ material: "PLA", colorName: null, colorHex: null, grams: 150 }],
  });
});

test("a quote plate keeps its slice while it slices the same, and loses it when not", () => {
  const setup = {
    file: "a.3mf",
    plate: 1,
    printerId: "dear",
    machinePresetId: null,
    processPresetId: null,
    useDefaultProcessPreset: false,
    filaments: ["pla"],
    spools: [],
    kept: [],
    slicerIntegrationId: null,
  };
  const sliced = { ...setup, result: plate({}, [[1, 10, "PLA"]]).result };
  // Another spool of the same preset: same slice. Another preset, slicer or plate: none.
  expect(keepResults([{ ...setup, spools: ["red"] }], [sliced])[0]?.result).toBe(sliced.result);
  expect(keepResults([{ ...setup, processPresetId: "fine" }], [sliced])[0]?.result).toBeNull();
  expect(keepResults([{ ...setup, slicerIntegrationId: "orca" }], [sliced])[0]?.result).toBeNull();
  expect(keepResults([{ ...setup, plate: 2 }], [sliced])[0]?.result).toBeNull();
  // A changed print count is no change of setup: the slice stays (Step 24).
  expect(keepResults([{ ...setup, quantity: 2, fileQuantity: 3 }], [sliced])[0]?.result).toBe(
    sliced.result,
  );
});

test("a plate ticked again gets back its own setup and slice, not the defaults", () => {
  const saved = {
    file: "a.3mf",
    plate: 1,
    printerId: "dear",
    machinePresetId: null,
    processPresetId: null,
    useDefaultProcessPreset: false,
    filaments: ["pla", null],
    spools: ["red", null],
    kept: [],
    slicerIntegrationId: null,
    result: plate({}, [[1, 10, "PLA"]]).result,
  };
  // What SliceSetup builds for a freshly ticked plate: filaments by name, no spools.
  const defaults = { ...saved, filaments: ["other"], spools: [] };
  const { result: _, ...fresh } = defaults;
  const [back] = changePlates([fresh], [], [saved]);
  expect(back).toEqual(saved);
  // The whole file ticked again: only the plates it had come back.
  const other = { ...fresh, plate: 2 };
  expect(changePlates([fresh, other], [], [saved])).toEqual([saved]);
  // A file never picked before: every plate it ticks.
  expect(changePlates([fresh, other], [], [])).toHaveLength(2);
  // Still ticked and then changed: the change stays, and the slice goes.
  const [changed] = changePlates([{ ...fresh, filaments: ["other"] }], [saved], [saved]);
  expect(changed).toMatchObject({ filaments: ["other"], result: null });
});

test("a plate of a file that is gone is not part of one print", () => {
  const ok = plate({ state: "ok" }, [[1, 100, "PLA"]]);
  const gone = plate({ state: "missing" }, [[1, 100, "PLA"]]);
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  expect(estimateSlicedPlates([ok, gone], ctx, catalog).printTimeSeconds).toBe(2 * 3600);
  const kept = currentPlates([ok, gone]);
  expect(kept).toEqual([ok]);
  expect(estimateSlicedPlates(kept, ctx, catalog).printTimeSeconds).toBe(3600);
});

test("keeps one print's cost per project and for the uploaded files, adding up to the whole", () => {
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const plates = [
    { ...plate({ printerId: "dear" }, [[1, 100, "PLA"]]), projectId: "a" },
    { ...plate({}, [[1, 50, "PETG"]]), projectId: "a" },
    { ...plate({}, [[1, 10, "PLA"]]), projectId: "b" },
    { ...plate({ result: null }, []), projectId: "c" },
    { ...plate({}, [[1, 20, "PLA"]]), projectId: null },
  ];
  const parts = estimateByProject(plates, ["a", "b", "c", null], ctx, catalog);
  // a: 300 wear + 200 PLA, then 100 wear + 150 PETG; b: 100 + 20; c not sliced; uploads: 100 + 40.
  expect(parts).toEqual([
    { projectId: "a", unitCost: 750 },
    { projectId: "b", unitCost: 120 },
    { projectId: "c", unitCost: 0 },
    { projectId: null, unitCost: 140 },
  ]);
  const whole = estimateSlicedPlates(plates, ctx, catalog).cost.total;
  expect(parts.reduce((n, p) => n + p.unitCost, 0)).toBe(whole);
});

test("keeps each line's figures: plates, grams, length and colours (6.5.0 Step 6)", () => {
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
  const out = estimateSlicedPlates([a], ctx, catalog);
  expect(out).toMatchObject({ plates: 1, grams: 120 });
  // 100 g by the preset, 20 g at the 3MF's 0.4 m a gram.
  expect(out.meters).toBeCloseTo(filamentMeters(100, 1.24, 1.75) + 8, 6);
  expect(filamentMeters(1000, 1.24, 1.75)).toBeCloseTo(335.3, 0);
  expect(out.filaments).toEqual([
    { material: "PLA", colorName: "Black", colorHex: "#000000", grams: 100 },
    { material: "PETG", colorName: null, colorHex: "#2f6fd6", grams: 20 },
  ]);
  const details = detailsByProject([a, b], ["a", "b", null], ctx, catalog);
  expect(details.a).toMatchObject({ plates: 1, grams: 120, printTimeSeconds: 3600 });
  expect(details.a?.cost).toEqual({
    material: out.cost.material,
    energy: out.cost.energy,
    wear: out.cost.wear,
    maintenance: out.cost.maintenance,
  });
  // A slot with no preset and no length in its 3MF: the length isn't known.
  expect(details.b).toMatchObject({ grams: 5, meters: null });
  expect(details.uploads).toMatchObject({ plates: 0, grams: 0, materials: [] });
});

test("each plate costs with its own production cost options, on its own printer (Step 23d)", () => {
  // 1 kW for an hour at 30 per kWh: 30 of energy per plate.
  const withEnergy: CostContext = {
    ...ctx,
    rates: { energyPerKwh: 30 },
    printers: ctx.printers.map((p) => ({ ...p, powerW: 1000 })),
  };
  const catalog = { spools: [], presets: [], fallbackPrinterId: "cheap" };
  const plates = [
    // Dear without its AMS and over 2000 h: 100 wear, 30 energy.
    {
      ...plate({ printerId: "dear", cost: { accessoryWear: false, printerHours: 2000 } }, []),
      projectId: "a",
    },
    // Cheap with neither wear nor energy: nothing.
    {
      ...plate({ printerId: "cheap", cost: { printerWear: false, energy: false } }, []),
      projectId: "a",
    },
    // No options (older setups and quotes): as the settings say, 100 wear and 30 energy.
    { ...plate({}, []), projectId: "b" },
  ];
  const out = estimateSlicedPlates(plates, withEnergy, catalog);
  expect(out.cost).toMatchObject({ wear: 100 + 0 + 100, energy: 30 + 0 + 30, total: 260 });
  expect(out.leftOut).toEqual(["printerWear", "accessoryWear", "energy"]);
  expect(estimateByProject(plates, ["a", "b"], withEnergy, catalog)).toEqual([
    { projectId: "a", unitCost: 130 },
    { projectId: "b", unitCost: 130 },
  ]);
  // The same plates without options cost as before: 300 + 100 + 100 wear, 90 energy.
  const plain = plates.map(({ cost: _, ...p }) => p);
  expect(estimateSlicedPlates(plain, withEnergy, catalog)).toMatchObject({
    cost: { wear: 500, energy: 90 },
    leftOut: [],
  });
});

const slice = (printTimeSeconds: number) => ({
  printTimeSeconds,
  weightGrams: 10,
  filaments: [{ slot: 1, grams: 10, material: "PLA" }],
  slicedAt: "2026-01-01T00:00:00.000Z",
});
const quotePlate = (over: object = {}) => ({
  projectId: "p1" as string | null,
  file: "vase.3mf",
  plate: 1,
  printerId: "cheap",
  machinePresetId: null,
  processPresetId: null,
  useDefaultProcessPreset: false,
  filaments: [],
  spools: [],
  kept: [],
  slicerIntegrationId: null,
  cost: {},
  result: slice(600),
  ...over,
});
const projectSetup = (over: object = {}) => ({
  plates: [{ ...quotePlate(), state: "ok", error: null, needsSlicing: false, job: null, ...over }],
});

test("Update takes the project's slice where the plate slices the same", () => {
  const [p] = withProjectSlices([quotePlate()], {
    p1: projectSetup({ result: slice(900) }) as never,
  });
  expect(p?.result?.printTimeSeconds).toBe(900);
});

test("Update takes the project plate's print counts too (Step 24)", () => {
  const [p] = withProjectSlices([quotePlate()], {
    p1: projectSetup({ quantity: 2, fileQuantity: 3 }) as never,
  });
  expect(p).toMatchObject({ quantity: 2, fileQuantity: 3 });
  // Also when its slice isn't taken.
  const [q] = withProjectSlices([quotePlate()], {
    p1: projectSetup({ quantity: 2, fileQuantity: 3, needsSlicing: true }) as never,
  });
  expect(q).toMatchObject({ quantity: 2, fileQuantity: 3 });
});

test("Update keeps the quote's own slice for a plate set up otherwise, or one that needs slicing", () => {
  const tweaked = quotePlate({ printerId: "dear" });
  const own = quotePlate();
  expect(
    withProjectSlices([tweaked], { p1: projectSetup({ result: slice(900) }) as never })[0],
  ).toBe(tweaked);
  expect(
    withProjectSlices([own], {
      p1: projectSetup({ result: slice(900), needsSlicing: true }) as never,
    })[0],
  ).toBe(own);
});

test("Update leaves uploads and projects without a setup alone", () => {
  const upload = quotePlate({ projectId: null, file: "upload:abc" });
  const other = quotePlate({ projectId: "p2" });
  expect(withProjectSlices([upload, other], { p1: projectSetup() as never })).toEqual([
    upload,
    other,
  ]);
});

test("a reopened quote's usage adds up its stored lines' materials", () => {
  const m = (material: string, grams: number) => ({
    material,
    colorName: null,
    colorHex: null,
    grams,
  });
  expect(
    storedUsage({
      a: { materials: [m("PLA", 10), m("PETG", 5)] },
      b: { materials: [m("PLA", 2.5)] },
      c: { materials: null },
      d: {},
    }),
  ).toEqual([
    { material: "PLA", grams: 12.5 },
    { material: "PETG", grams: 5 },
  ]);
  expect(storedUsage(undefined)).toEqual([]);
});
