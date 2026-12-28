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
/** A code itself never changes; its weight, refill flag and suggestion mark do. */
export const filamentCodePatchSchema = filamentCodeSchema
  .pick({ grams: true, refill: true, suggestedAt: true })
  .partial()
  .strict();

/**
 * The scan's lookup (ADR-0029, Step 23): a scanned `code` (with its `format`), or a brand and its
 * `article` filament code. The code is compared on this server only; nothing about it is sent
 * anywhere.
 */
export const scanLookupQuerySchema = z.object({
  code: z.string().optional(),
  format: z.string().optional(),
  brand: z.string().optional(),
  article: z.string().optional(),
});

/** What the lookup made of the scan: a barcode, other text, a brand's filament code, or none. */
const scanParsedSchema = z.union([
  z.object({ kind: z.literal("gtin"), code: z.string() }),
  z.object({ kind: z.literal("other"), code: z.string() }),
  z.object({ kind: z.literal("article"), code: z.string() }),
  z.object({ kind: z.literal("invalid") }),
]);

/** A Catalog color holding the code (empty brand = a generic name). */
const scanCatalogHitSchema = z.object({
  colorId: z.string(),
  brandId: z.string().nullable(),
  brand: z.string(),
  materialId: z.string(),
  material: z.string(),
  name: z.string(),
  colorName: z.string(),
  colorHex: z.string(),
  grams: z.number().nullable(),
  refill: z.boolean(),
});

/** A hit in a filament database copy, resolved to the Catalog's rows where it has them. */
const scanDatabaseHitSchema = z.object({
  integrationId: z.string(),
  brand: z.string(),
  brandId: z.string().nullable(),
  material: z.string(),
  materialId: z.string().nullable(),
  name: z.string(),
  colorName: z.string(),
  colorHex: z.string(),
  grams: z.number().nullable(),
  refill: z.boolean(),
  colorId: z.string().nullable(),
  slugs: z.object({ brand: z.string(), material: z.string(), name: z.string(), color: z.string() }),
  codes: z.object({ gtin: z.array(z.string()), articles: z.array(z.string()) }),
});

export const scanLookupSchema = z.object({
  parsed: scanParsedSchema,
  catalog: z.array(scanCatalogHitSchema),
  database: z.array(scanDatabaseHitSchema),
  /** An enabled filament database integration exists. */
  hasDatabase: z.boolean(),
  /** This lookup asked for a newer copy. */
  checkedOnline: z.boolean(),
});

/** The manual color pick (Step 24b): brand names, one brand's names, or its colors. */
export const databaseColorsQuerySchema = z.object({
  brand: z.string().optional(),
  name: z.string().optional(),
});

export const databaseColorsSchema = z.union([
  z.object({ brands: z.array(z.string()) }),
  z.object({ names: z.array(z.string()) }),
  z.object({ colors: z.array(scanDatabaseHitSchema) }),
]);

/**
 * Suggest a missing code to the filament database (Step 26): the brand, material, name and color
 * the user identified, and the code itself to check whether the copy already holds it. The `grams`
 * and `refill` (Step 53) say what the Catalog holds, to answer whether a correction is to suggest:
 * strings, because `suggestCode` drops empty values, so `false` and `0` must not be booleans or
 * numbers. Nothing is sent anywhere: the answer is a link to the database's own editor page.
 */
export const scanSuggestQuerySchema = z.object({
  brand: z.string().optional(),
  material: z.string().optional(),
  name: z.string().optional(),
  color: z.string().optional(),
  code: z.string().optional(),
  grams: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .optional(),
  refill: z.enum(["true", "false"]).optional(),
});

/** The deepest path the copy has slugs for: color, name, material, brand, or none of them. */
export const suggestLevels = ["color", "name", "material", "brand", "brands"] as const;

export const scanSuggestSchema = z.object({
  /** The database's editor page for the deepest path its slugs reach. */
  url: z.string(),
  level: z.enum(suggestLevels),
  /** The copy already holds `code`: the app doesn't offer to suggest. */
  known: z.boolean(),
  /** The copy holds `code` with another weight or refill than the query's: a correction to suggest. */
  differs: z.boolean(),
});

export type ScanLookupQuery = z.infer<typeof scanLookupQuerySchema>;
export type ScanParsed = z.infer<typeof scanParsedSchema>;
export type ScanCatalogHit = z.infer<typeof scanCatalogHitSchema>;
export type ScanDatabaseHit = z.infer<typeof scanDatabaseHitSchema>;
export type ScanLookup = z.infer<typeof scanLookupSchema>;
export type DatabaseColorsQuery = z.infer<typeof databaseColorsQuerySchema>;
export type DatabaseColors = z.infer<typeof databaseColorsSchema>;
export type ScanSuggestQuery = z.infer<typeof scanSuggestQuerySchema>;
export type ScanSuggest = z.infer<typeof scanSuggestSchema>;
export type SuggestLevel = (typeof suggestLevels)[number];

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

/**
 * Several spools at once (Step 23b, the scan list's save): `lines` are saved in order, in one
 * transaction. A line says where its color comes from (`source`), the `code` the scan read (added
 * to that color), how many spools (`quantity`) and what to change on them (`spool`); the batch's
 * purchase date, price (per spool) and location are the default every spool gets, a line's own
 * `pricePaid` and `purchasedAt` win over them, and `null` on a line means none.
 */
const scanSpoolFieldsSchema = z.object({
  brandId: id.nullable().optional(),
  materialId: id.optional(),
  name: spoolSchema.shape.name.optional(),
  colorName: spoolSchema.shape.colorName.optional(),
  colorHex: spoolSchema.shape.colorHex.optional(),
  initialGrams: spoolSchema.shape.initialGrams.optional(),
});

const spoolBatchLineSchema = z.object({
  quantity: z.number().int().min(1).max(50),
  pricePaid: spoolSchema.shape.pricePaid.optional(),
  purchasedAt: spoolSchema.shape.purchasedAt.optional(),
  code: z
    .object({ kind: filamentCodeSchema.shape.kind, code: z.string().trim().min(1).max(200) })
    .optional(),
  source: z.union([
    z.object({ colorId: id }),
    z.object({
      database: z.object({
        integrationId: id,
        brand: z.string().min(1),
        material: z.string().min(1),
        name: z.string().min(1),
        colorName: z.string().min(1),
      }),
    }),
    z.object({
      manual: z.object({
        brandId: id.nullable().optional(),
        brandName: z.string().trim().min(1).optional(),
        materialId: id.optional(),
        materialName: z.string().trim().min(1).optional(),
        name: z.string().trim().min(1),
        colorName: z.string().trim().min(1),
        colorHex: spoolSchema.shape.colorHex,
      }),
    }),
    z.object({ none: z.literal(true) }),
  ]),
  spool: scanSpoolFieldsSchema.default({}),
  saveToCatalog: z.boolean().optional(),
  /** The line's code was suggested to the filament database: stamp `suggestedAt` on it. */
  suggested: z.boolean().optional(),
});

export const spoolBatchSchema = z.object({
  purchasedAt: spoolSchema.shape.purchasedAt.unwrap().optional(),
  pricePaid: spoolSchema.shape.pricePaid.unwrap().optional(),
  location: z.string().trim().min(1).optional(),
  lines: z.array(spoolBatchLineSchema).min(1).max(100),
});

export const spoolBatchResultSchema = z.object({
  spools: z.array(spoolSchema),
  /** Catalog colors this batch created (from the database or by hand). */
  colorsCreated: z.number().int().nonnegative(),
  /** Codes this batch added to a color. */
  codesAdded: z.number().int().nonnegative(),
  /** Catalog colors whose name, color name or hex a line changed (`saveToCatalog`). */
  colorsUpdated: z.number().int().nonnegative(),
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
  "colorName",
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
  number: { kind: "number" },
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
export type SpoolBatch = z.infer<typeof spoolBatchSchema>;
export type SpoolBatchLine = z.infer<typeof spoolBatchLineSchema>;
export type SpoolBatchResult = z.infer<typeof spoolBatchResultSchema>;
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
