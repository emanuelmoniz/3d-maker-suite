import { z } from "zod";
import { modelLabel } from "./catalog.ts";
import { id, isoDate } from "./entities.ts";
import { PRINT_MAX_SLOTS } from "./import.ts";

// What a project prints: the plates picked per 3MF file, and per plate the printer, the print
// preset and per slot the filament preset and the spool. Slicing turns this into time and grams.

/** `outdated`: the file changed on disk since the setup was saved. `missing`: file or plate is gone. */
export const PLATE_STATES = ["ok", "outdated", "missing"] as const;
/** A plate's slice job. */
export const SLICE_JOB_STATES = ["queued", "running", "waiting"] as const;

const lifetimeHours = z.number().int().positive();
/**
 * What a plate's production cost counts (6.4.0 Step 23d). A field left out follows the settings
 * (the device's own, else the Costs default), so a plate nobody edited costs as before. Only
 * estimates use it, never recorded prints. See `plateRates`.
 */
export const plateCostSchema = z.object({
  /** On wins over the printer's own Count in costs. */
  printerWear: z.boolean().optional(),
  /** Edited hours only; left out = the printer's lifetime, else Printer lifetime. */
  printerHours: lifetimeHours.optional(),
  /** Off: no accessory. On: those without their own Count in costs too (their own Off wins). */
  accessoryWear: z.boolean().optional(),
  /** Edited hours by accessory id; one left out = its lifetime, else Accessory lifetime. */
  accessoryHours: z.record(z.string(), lifetimeHours).optional(),
  /** On: the logged maintenance of the printer and its accessories (an accessory's own Offs win). */
  maintenance: z.boolean().optional(),
  energy: z.boolean().optional(),
});

/** The most a plate or a whole file can be printed (6.6.0 Step 24). */
export const PLATE_QUANTITY_MAX = 999;

/** How many times a plate is printed in all: its own times its whole file's (6.6.0 Step 24). */
export const platePrints = (p: { quantity?: number; fileQuantity?: number }) =>
  (p.quantity ?? 1) * (p.fileQuantity ?? 1);

export const plateSetupInputSchema = z.object({
  /** A 3MF of the project, relative to its folder (one of `meta.files`). */
  file: z.string().min(1),
  /** 1-based, as `projectPlateSchema.index`. */
  plate: z.number().int().positive(),
  /** How many times the plate is printed; left out = 1 (6.6.0 Step 24). */
  quantity: z.number().int().min(1).max(PLATE_QUANTITY_MAX).optional(),
  /** How many times its whole file is; the same number on every plate of the file; left out = 1. */
  fileQuantity: z.number().int().min(1).max(PLATE_QUANTITY_MAX).optional(),
  /** The printer it slices for: its machine preset and cost rates. Null = `defaultSlicePrinter`. */
  printerId: id.nullable().default(null),
  /** The machine preset. Null = the 3MF's when the printer fits the file, else the printer's. */
  machinePresetId: id.nullable().default(null),
  /**
   * The process preset. Null with `useDefaultProcessPreset`, or when the machine isn't the file's,
   * = the default (see `resolvePlate`); null without = the one saved in the 3MF.
   */
  processPresetId: id.nullable(),
  useDefaultProcessPreset: z.boolean().default(false),
  /** Filament preset per slot (index 0 = slot 1); null = the one saved in the 3MF. */
  filaments: z.array(id.nullable()).max(PRINT_MAX_SLOTS),
  /** Spool per slot, for its price; it never sets the slot's preset (ADR-0020). */
  spools: z.array(id.nullable()).max(PRINT_MAX_SLOTS).default([]),
  /** Per slot, the spool the preset was kept for (Keep): its suggestion or warning stays hidden. */
  kept: z.array(id.nullable()).max(PRINT_MAX_SLOTS).default([]),
  /** The slicer integration; null = the project's, then the default slicer (see `pickSlicer`). */
  slicerIntegrationId: id.nullable().default(null),
  /** Production cost options; left out (older setups and quotes) = all as the settings say. */
  cost: plateCostSchema.optional(),
});

export const projectSlicingInputSchema = z.object({
  plates: z
    .array(plateSetupInputSchema)
    .refine(
      (plates) => new Set(plates.map((p) => `${p.file}#${p.plate}`)).size === plates.length,
      "A plate can only be listed once",
    ),
});

/** The last slice of a plate. Grams per slot; `material` is the 3MF's type for the slot. */
export const sliceResultSchema = z.object({
  printTimeSeconds: z.number().int().nonnegative(),
  weightGrams: z.number().nonnegative(),
  filaments: z.array(
    z.object({ slot: z.number().int(), grams: z.number(), material: z.string().nullable() }),
  ),
  slicedAt: isoDate,
});

export const plateSetupSchema = plateSetupInputSchema.extend({
  state: z.enum(PLATE_STATES),
  /** Kept when outdated, so the estimate still shows; `needsSlicing` says it is stale. */
  result: sliceResultSchema.nullable(),
  /** Why the last slice failed, in the slicer's words (not translated). */
  error: z.string().nullable(),
  /** Never sliced, the file, the presets (incl. the default printer's) or the slicer changed. */
  needsSlicing: z.boolean(),
  /** In the slice queue right now; `waiting`: for its slice worker's device to come online. */
  job: z.enum(SLICE_JOB_STATES).nullable(),
});
export const projectSlicingSchema = z.object({
  plates: z.array(plateSetupSchema),
  /** A slicer is set up (an integration with `slice` switched on). */
  canSlice: z.boolean(),
});

type SlicePrinter = { id: string; model: string; brand?: string | null; nozzleDiameterMm: number };
type SliceFile = { printerModel: string | null; nozzleDiameter: number | null };

/** The printer is the 3MF's: same model (and nozzle, when the file says), so its own settings fit. */
export function printerFitsFile(printer: SlicePrinter, file: SliceFile): boolean {
  const want = file.printerModel?.trim().toLowerCase();
  if (!want) return false;
  const names = [printer.model, modelLabel(printer.brand, printer.model)];
  return (
    names.some((n) => n.trim().toLowerCase() === want) &&
    (file.nozzleDiameter == null || Math.abs(printer.nozzleDiameterMm - file.nozzleDiameter) < 1e-3)
  );
}

/** A new plate's printer: one that fits the file (the default printer first), else the default. */
export function defaultSlicePrinter<P extends SlicePrinter>(
  printers: P[],
  defaultPrinterId: string | null | undefined,
  file: SliceFile,
): P | undefined {
  const fits = printers.filter((p) => printerFitsFile(p, file));
  const preferred = (list: P[]) => list.find((p) => p.id === defaultPrinterId) ?? list[0];
  return preferred(fits) ?? preferred(printers);
}

type PlatePrinter = SlicePrinter & {
  modelId: string | null;
  machinePresetId: string | null;
  processPresetId: string | null;
  archivedAt?: string | null;
};
type PlateMachine = {
  id: string;
  printerModelId: string;
  nozzleDiameterMm: number;
  sourcePreset: string | null;
  defaultProcessPreset: string | null;
  archivedAt: string | null;
};
type PlatePrint = {
  id: string;
  printerModelId: string | null;
  sourcePreset: string | null;
  machinePresets: string[];
  archivedAt: string | null;
};

/**
 * The machine presets a slicer of `library` slices a printer model with: its system ones (ADR-0007),
 * every nozzle (a nozzle swap). Without a library, all of the model's.
 */
export const slicerMachines = <M extends PlateMachine>(
  machines: M[],
  library: string | undefined,
  modelId: string | null | undefined,
) =>
  machines.filter(
    (m) =>
      !m.archivedAt &&
      m.printerModelId === modelId &&
      (!library || !!m.sourcePreset?.startsWith(`${library}:system/`)),
  );

/**
 * The process preset is made for the machine: its `compatible_printers` list it. One read before
 * the list was kept (Step 17) goes by its printer model.
 */
export const fitsMachine = (p: PlatePrint, m: PlateMachine) =>
  p.machinePresets.length
    ? !!m.sourcePreset && p.machinePresets.includes(m.sourcePreset)
    : p.printerModelId === m.printerModelId;

/**
 * How a plate slices, top to bottom as in the slicer; the server and the page both use this.
 * `printer`: its own, else `defaultSlicePrinter`. `machine`: its own, else the printer's when it
 * is one of the slicer's (`machines`), else the one for the printer's nozzle. `fromFile`: the
 * printer fits the file and the plate picked no machine, so the 3MF's own machine settings slice.
 * `presetId`: its own; the 3MF's (null) on the file's machine unless `useDefaultProcessPreset`;
 * else `defaultPresetId`: the printer's default unless its `compatible_printers` name other
 * machines, the machine's default, then the printer's anyway.
 */
export function resolvePlate<P extends PlatePrinter, M extends PlateMachine>(
  plate: Pick<
    PlateSetupInput,
    "printerId" | "machinePresetId" | "processPresetId" | "useDefaultProcessPreset"
  >,
  file: SliceFile,
  ctx: {
    printers: P[];
    defaultPrinterId: string | null | undefined;
    machines: M[];
    prints: PlatePrint[];
    library: string | undefined;
  },
) {
  const printer =
    ctx.printers.find((p) => p.id === plate.printerId) ??
    defaultSlicePrinter(
      ctx.printers.filter((p) => !p.archivedAt),
      ctx.defaultPrinterId,
      file,
    );
  // No printer at all: nothing to compare, so the file's own settings.
  const fits = !printer || printerFitsFile(printer, file);
  const machines = printer ? slicerMachines(ctx.machines, ctx.library, printer.modelId) : [];
  const machine =
    ctx.machines.find((m) => m.id === plate.machinePresetId) ??
    machines.find((m) => m.id === printer?.machinePresetId) ??
    machines.find((m) => m.nozzleDiameterMm === printer?.nozzleDiameterMm);
  const fromFile = fits && !plate.machinePresetId;
  const preferred = ctx.prints.find((p) => p.id === printer?.processPresetId);
  const ofMachine =
    machine?.defaultProcessPreset &&
    ctx.prints.find((p) => !p.archivedAt && p.sourcePreset === machine.defaultProcessPreset);
  // A preset read before its list was kept, or a hand-made one, stays the printer's pick.
  const elsewhere =
    !!machine &&
    !!preferred?.machinePresets.length &&
    !preferred.machinePresets.includes(machine.sourcePreset ?? "");
  const defaultPresetId =
    (preferred && !elsewhere ? preferred : ofMachine || preferred)?.id ?? null;
  const presetId =
    plate.processPresetId ?? (fromFile && !plate.useDefaultProcessPreset ? null : defaultPresetId);
  return { printer, fits, machines, machine, fromFile, defaultPresetId, presetId };
}

/**
 * The slicer a plate slices with: the first of `picks` (plate, project, default slicer) that can
 * slice now, else the first one that can. A removed or switched-off pick is skipped, not cleared.
 */
export const pickSlicer = (capable: string[], picks: (string | null | undefined)[]) =>
  picks.find((p): p is string => !!p && capable.includes(p)) ?? capable[0];

type Preset = { name: string; sourcePreset: string | null };

/**
 * The first of a plate's presets a slicer of `library` can't slice with, as the slice queue
 * checks them (presets are `<library>:<preset>`, so Bambu Studio's mean nothing to OrcaSlicer):
 * the process preset (a hand-made one fits no slicer) and a machine preset for the printer when it
 * isn't the file's (`machines`: its model's and nozzle's; unset when the file's printer slices).
 * Undefined when both fit. Filaments never block: see `foreignFilaments`.
 */
export function presetMisfit(
  library: string,
  p: { print?: Preset; machines?: Preset[]; printer?: string },
): string | undefined {
  const own = (x: Preset) => x.sourcePreset?.startsWith(`${library}:`);
  if (p.print && !own(p.print)) return p.print.name;
  if (p.machines && !p.machines.some(own)) return p.printer ?? "";
}

/** Filaments of another slicer's presets: a slicer of `library` slices them with the 3MF's own. */
export const foreignFilaments = (library: string, filaments: Preset[]) =>
  filaments.filter((f) => f.sourcePreset && !f.sourcePreset.startsWith(`${library}:`));

type SlotPreset = Preset & { id: string; brand: string; material: string };
type SlotSpool = {
  brand: string;
  material: string;
  name: string | null;
  /** The preset kept on the spool (6.4.0 Step 10); none = found by the levels below. */
  presetId?: string | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** A preset's name without its brand, or the brand's first word, as migration 0104 named spools. */
function bareName(name: string, brand: string) {
  const lower = name.toLowerCase();
  for (const prefix of new Set([brand, brand.split(" ")[0] ?? ""]))
    if (prefix && lower.startsWith(`${prefix.toLowerCase()} `))
      return name.slice(prefix.length + 1).trim();
  return name.trim();
}
const userPreset = (p: Preset) => /^[^:]+:user\//.test(p.sourcePreset ?? "");

/**
 * Whether a spool is of a slot's filament profile ("PLA Matte" is not "PLA Basic"): the slot's
 * picked preset (`id`), else the 3MF's preset name, else only its material. Same material, and the
 * profile's brand and name are the spool's (a spool without a name is its material alone), or those
 * of the preset kept on the spool. A "Generic" profile takes spools without a brand too.
 */
export function spoolHasProfile<P extends SlotPreset>(
  spool: SlotSpool,
  slot: { id: string | null; name: string | null; material: string | null },
  presets: P[],
): boolean {
  // The 3MF names its preset for its printer, as in `slotAdvice`.
  const fileName = slot.name?.split(" @")[0];
  const picked = slot.id
    ? presets.find((p) => p.id === slot.id)
    : presets.find((p) => !!fileName && same(p.name, fileName));
  const material = picked?.material ?? slot.material;
  if (!material || !same(spool.material, material)) return false;
  const profile = picked ? picked.name || picked.material : fileName;
  if (!profile) return true;
  const kept = spool.presetId ? presets.find((p) => p.id === spool.presetId) : undefined;
  if (kept && (kept === picked || same(kept.name, profile))) return true;
  const brand = spool.brand || "Generic";
  if (picked && !same(picked.brand || "Generic", brand)) return false;
  // A 3MF's name of another brand keeps that brand in it, so it is no spool's name here.
  return same(bareName(profile, brand), spool.name ?? spool.material);
}

/**
 * The presets for a spool (ADR-0020): the one kept on it when `presets` has it with the spool's
 * material, else its brand, material and name, else its brand and material, else Generic of its
 * material; the first level with any wins, user presets first. `best` only when one leads (the
 * only user preset, else the only one): several head the picker, nothing is guessed. A spool
 * without a name is its material alone ("Bambu PLA").
 */
export function spoolPresets<P extends SlotPreset>(
  spool: SlotSpool,
  presets: P[],
): { level: "own" | "name" | "brand" | "generic"; presets: P[]; best?: P } | undefined {
  // Another slicer's, archived or deleted: not in `presets`, so the levels below decide.
  const own = spool.presetId && presets.find((p) => p.id === spool.presetId);
  if (own && same(own.material, spool.material)) return { level: "own", presets: [own], best: own };
  const ofMaterial = presets.filter((p) => same(p.material, spool.material));
  const ofBrand = spool.brand ? ofMaterial.filter((p) => same(p.brand, spool.brand)) : [];
  const name = spool.name ?? spool.material;
  const levels = [
    ["name", ofBrand.filter((p) => same(bareName(p.name, p.brand), name))],
    ["brand", ofBrand],
    ["generic", ofMaterial.filter((p) => same(p.brand, "Generic"))],
  ] as const;
  for (const [level, found] of levels) {
    if (!found.length) continue;
    const user = found.filter(userPreset);
    const lead = user.length ? user : found;
    return {
      level,
      presets: [...user, ...found.filter((p) => !userPreset(p))],
      best: lead.length === 1 ? lead[0] : undefined,
    };
  }
}

export type SlotAdvice<P> =
  | { kind: "suggest"; preset: P }
  | { kind: "mismatch"; preset?: P; presets: P[] };

/**
 * What a slot with a spool says about its preset (ADR-0020's table); it never changes one.
 * `current`: the slot's preset, or for "From the file" the 3MF's preset name and type. Nothing
 * when the preset already is on the spool's best level (its own, else its name, else its brand), or no brand
 * match exists; a quiet suggestion for a better one ("PLA Matte" over "PLA Pure"); a warning with
 * the best match when the materials differ.
 */
export function slotAdvice<P extends SlotPreset>(
  spool: SlotSpool,
  current: { id: string | null; name: string | null; material: string | null },
  presets: P[],
): SlotAdvice<P> | undefined {
  // The 3MF names its preset for its printer ("Bambu PLA Basic @BBL A1"); the catalog doesn't.
  const fileName = current.name?.split(" @")[0];
  const preset = current.id
    ? presets.find((p) => p.id === current.id)
    : fileName
      ? presets.find((p) => same(p.name, fileName))
      : undefined;
  const material = preset?.material ?? current.material;
  const found = spoolPresets(spool, presets);
  if (material && !same(material, spool.material))
    return { kind: "mismatch", preset: found?.best, presets: found?.presets ?? [] };
  // A preset we can't name (a tuned one saved with the file, another slicer's) may be on purpose.
  // One on the spool's best level already fits; Generic is never suggested over another brand.
  if (!preset || !found || found.level === "generic" || found.presets.includes(preset)) return;
  if (found.best) return { kind: "suggest", preset: found.best };
}

/** A project in the list: no plates picked, some need slicing, or all sliced and current. */
export const PROJECT_SLICING = ["none", "needed", "done"] as const;

export type PlateState = (typeof PLATE_STATES)[number];
export type SliceResultInfo = z.infer<typeof sliceResultSchema>;
export type PlateCost = z.infer<typeof plateCostSchema>;
export type PlateSetupInput = z.infer<typeof plateSetupInputSchema>;
export type PlateSetup = z.infer<typeof plateSetupSchema>;
export type ProjectSlicingInput = z.infer<typeof projectSlicingInputSchema>;
export type ProjectSlicing = z.infer<typeof projectSlicingSchema>;
