import { z } from "zod";
import { sourceFilter, useFilter } from "./catalog.ts";
import {
  filamentBrandSchema,
  filamentCodeSchema,
  filamentColorSchema,
  filamentMaterialSchema,
  filamentNameSchema,
  filamentPresetSchema,
  id,
  spoolSchema,
} from "./entities.ts";
import { PRINTER_MAX_SLOT, SPOOL_STATUSES } from "./enums.ts";
import type { ColumnFilter } from "./list.ts";

// Filament brands and materials. Fields the user edits; `PATCH` takes any subset, plus `archived`.
export const filamentBrandInputSchema = filamentBrandSchema
  .pick({ name: true, url: true })
  .partial({ url: true });
export const filamentBrandPatchSchema = filamentBrandInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();
export const filamentMaterialInputSchema = filamentMaterialSchema
  .pick({ name: true, nozzleTempC: true, bedTempC: true, densityGcm3: true, pricePerKg: true })
  .partial({ nozzleTempC: true, bedTempC: true, densityGcm3: true, pricePerKg: true });
export const filamentMaterialPatchSchema = filamentMaterialInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();
export const filamentBrandSortFields = ["name", "source", "createdAt"] as const;
export const filamentMaterialSortFields = ["name", "source", "createdAt"] as const;
export const filamentCatalogFilters = {
  name: { kind: "text" },
  source: sourceFilter,
} as const satisfies Record<string, ColumnFilter>;

// Filament names, colors and codes (ADR-0029).
export const filamentNameInputSchema = filamentNameSchema
  .pick({ brandId: true, materialId: true, name: true })
  .partial({ brandId: true });
export const filamentNamePatchSchema = filamentNameInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();
export const filamentColorInputSchema = filamentColorSchema
  .pick({ nameId: true, colorName: true, colorHex: true })
  .partial({ colorHex: true });
export const filamentColorPatchSchema = filamentColorInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();
export const filamentNameSortFields = ["name", "brand", "material", "createdAt"] as const;
export const filamentColorSortFields = [
  "name",
  "colorName",
  "brand",
  "material",
  "createdAt",
] as const;
export const filamentNameFilters = {
  name: { kind: "text" },
  brandId: { kind: "entity" },
  materialId: { kind: "entity" },
  source: sourceFilter,
} as const satisfies Record<string, ColumnFilter>;
export const filamentColorFilters = {
  colorName: { kind: "text" },
  name: { kind: "text" },
  nameId: { kind: "entity" },
  brandId: { kind: "entity" },
  materialId: { kind: "entity" },
  source: sourceFilter,
} as const satisfies Record<string, ColumnFilter>;

export const filamentCodeInputSchema = filamentCodeSchema
  .pick({ colorId: true, kind: true, code: true, grams: true, refill: true })
  .partial({ grams: true, refill: true })
  .extend({ code: z.string().trim().min(1).max(200) });
/** A code itself never changes; its weight and refill flag do. */
export const filamentCodePatchSchema = filamentCodeSchema
  .pick({ grams: true, refill: true })
  .partial()
  .strict();

/**
 * `remainingGrams` defaults to `initialGrams` (a new spool). Afterwards only `adjust` changes it.
 * No `initialGrams` = weight not known yet. `number` defaults to the next free one.
 */
export const spoolInputSchema = spoolSchema
  .pick({
    brandId: true,
    materialId: true,
    name: true,
    number: true,
    colorHex: true,
    colorName: true,
    initialGrams: true,
    remainingGrams: true,
    emptyWeightGrams: true,
    pricePaid: true,
    purchasedAt: true,
    openedAt: true,
    location: true,
    status: true,
    lowGrams: true,
    lowAlert: true,
    presetId: true,
    colorId: true,
  })
  .partial({
    brandId: true,
    name: true,
    number: true,
    colorHex: true,
    colorName: true,
    initialGrams: true,
    remainingGrams: true,
    emptyWeightGrams: true,
    pricePaid: true,
    purchasedAt: true,
    openedAt: true,
    location: true,
    status: true,
    lowGrams: true,
    lowAlert: true,
    presetId: true,
    colorId: true,
  });
export const spoolPatchSchema = spoolInputSchema
  .omit({ remainingGrams: true })
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();

/** Set the remaining weight (e.g. after weighing); the API stores the difference as a ledger entry. */
export const spoolAdjustSchema = z.object({
  kind: z.enum(["manual", "correction"]),
  remainingGrams: spoolSchema.shape.remainingGrams.unwrap(),
  note: z.string().min(1).nullable().optional(),
});

/**
 * Put a spool in a printer slot, or empty it with `null`. Numbered as the printer's live status
 * numbers them: any slot an adapter reports (Bambu's back spool is 254, an AMS HT 128 and up).
 */
export const spoolLoadSchema = z.object({
  slot: z.number().int().nonnegative().max(PRINTER_MAX_SLOT),
  spoolId: id.nullable(),
  /**
   * The spool takes the colour the printer reads in the slot (6.5.0 Step 12d), so it loads by
   * itself the next time; ignored when the slot has no reading.
   */
  useSlotColor: z.boolean().optional(),
  /**
   * The spool takes the Catalog's preset for the filament preset the printer reads in the slot
   * (`presetForCode`, 6.5.0 Step 12f); ignored when the slot has none or the Catalog has none.
   */
  useSlotPreset: z.boolean().optional(),
});

export const filamentPresetSortFields = [
  "brand",
  "material",
  "source",
  "use",
  "createdAt",
  "filament",
] as const;
export const spoolSortFields = [
  "createdAt",
  "remainingGrams",
  "purchasedAt",
  "filament",
  "number",
  "name",
  "status",
] as const;

/** `filament` is the preset label ("brand material name"). */
export const filamentPresetFilters = {
  filament: { kind: "text" },
  brandId: { kind: "entity" },
  materialId: { kind: "entity" },
  source: sourceFilter,
  use: useFilter,
} as const satisfies Record<string, ColumnFilter>;

export const spoolFilters = {
  filament: { kind: "text" },
  brandId: { kind: "entity" },
  name: { kind: "text" },
  remainingGrams: { kind: "number" },
  status: { kind: "select", options: SPOOL_STATUSES },
  tagId: { kind: "entity" },
} as const satisfies Record<string, ColumnFilter>;

export type FilamentBrandInput = z.infer<typeof filamentBrandInputSchema>;
export type FilamentBrandPatch = z.infer<typeof filamentBrandPatchSchema>;
export type FilamentMaterialInput = z.infer<typeof filamentMaterialInputSchema>;
export type FilamentMaterialPatch = z.infer<typeof filamentMaterialPatchSchema>;
export type FilamentNameInput = z.infer<typeof filamentNameInputSchema>;
export type FilamentNamePatch = z.infer<typeof filamentNamePatchSchema>;
export type FilamentColorInput = z.infer<typeof filamentColorInputSchema>;
export type FilamentColorPatch = z.infer<typeof filamentColorPatchSchema>;
export type FilamentCodeInput = z.infer<typeof filamentCodeInputSchema>;
export type FilamentCodePatch = z.infer<typeof filamentCodePatchSchema>;
export type SpoolInput = z.infer<typeof spoolInputSchema>;
export type SpoolPatch = z.infer<typeof spoolPatchSchema>;
export type SpoolAdjust = z.infer<typeof spoolAdjustSchema>;
export type SpoolLoad = z.infer<typeof spoolLoadSchema>;

/** A filament preset read from a slicer's local library (Bambu Studio, ...). */
export const libraryPresetSchema = filamentPresetSchema
  .pick({
    brand: true,
    material: true,
    name: true,
    diameterMm: true,
    densityGcm3: true,
    nozzleTempC: true,
    bedTempC: true,
  })
  .extend({
    /** Stable within one library, e.g. `user/My PLA`. */
    presetId: z.string().min(1),
    scope: z.enum(["user", "system"]),
    /** As `filamentPresetSchema.presetCode`: its own, else the one it inherits. */
    presetCode: z.string().min(1).optional(),
  });

export const librarySourceSchema = z.object({
  id: z.string(),
  /** First default folder that exists on this PC, if any (ignoring the override). */
  detectedDir: z.string().nullable(),
});

/**
 * A spool from an integration's inventory, with the filament it describes. No `colorHex` = the
 * vendor's colour couldn't be read: never a difference, and a new spool waits for a person.
 */
export const librarySpoolSchema = spoolSchema
  .pick({
    colorHex: true,
    colorName: true,
    initialGrams: true,
    remainingGrams: true,
    emptyWeightGrams: true,
    status: true,
  })
  .partial({ colorHex: true, colorName: true })
  .extend({
    /** The vendor's id; the server prefixes it with the adapter id (`bambu-cloud:123`). */
    spoolId: z.string().min(1),
    filament: filamentPresetSchema.pick({ brand: true, material: true, name: true }),
  });

export type LibraryPreset = z.infer<typeof libraryPresetSchema>;
export type LibrarySpool = z.infer<typeof librarySpoolSchema>;
export type LibrarySource = z.infer<typeof librarySourceSchema>;
