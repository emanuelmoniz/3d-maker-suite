import { z } from "zod";
import {
  discountFields,
  discountSchema,
  percentInRange,
  QUOTE_TARGETS,
  QUOTE_TAX_TARGETS,
} from "./discounts.ts";
import { id, isoDate } from "./entities.ts";
import { QUOTE_STATUSES } from "./enums.ts";
import type { ColumnFilter } from "./list.ts";
import { taxSchema } from "./preferences.ts";
import { plateSetupInputSchema, SLICE_JOB_STATES, sliceResultSchema } from "./projectSlicing.ts";
import { projectModelSchema } from "./projects.ts";

const minor = z.number().int(); // minor currency units

/** What one print (or one estimate) costs, by line. All amounts are minor units. */
export const costBreakdownSchema = z.object({
  material: minor,
  energy: minor,
  /**
   * Purchase price spread over lifetime hours: the printer's, plus each counted accessory's on it
   * when the print started. 0 when not configured.
   */
  wear: minor,
  /** Past maintenance spend spread over runtime, same devices as `wear`. 0 when not enabled. */
  maintenance: minor,
  total: minor,
  /** Filament grams that have no price, so `material` is understated. */
  unpricedGrams: z.number().nonnegative(),
  /** Filament slots whose grams no source gave (Step 8h): left out, so `material` is understated. */
  unknownSlots: z.number().int().nonnegative().optional(),
});

/** Hourly/kWh rates in minor units. Fractions are fine, lines are rounded after multiplying. */
export const costRatesSchema = z.object({
  energyPerKwh: z.number().nonnegative(),
  wearPerHour: z.number().nonnegative(),
  maintenancePerHour: z.number().nonnegative(),
});

/**
 * One target's tax on a quote. `tax` is a copy of the picked one, so editing or removing it in the
 * settings doesn't change the quote. `included`: the price already holds the tax.
 */
export const quoteTaxChoiceSchema = z.object({
  on: z.boolean(),
  tax: taxSchema.nullable(),
  included: z.boolean(),
});

/**
 * `quantity` is the number of prints; labour and the failure margin are per print. The failure
 * margin is on the production cost only (6.5.0 Step 12b; on production and labour before).
 */
export const quoteSettingsSchema = z.object({
  laborHours: z.number().nonnegative(),
  /** Minor units per hour. */
  laborRatePerHour: z.number().int().nonnegative(),
  /**
   * Labor for the whole quote, not multiplied by the prints (6.6.0 Step 20); the rate in minor
   * units per hour. Absent: none.
   */
  projectLaborHours: z.number().nonnegative().optional(),
  projectLaborRatePerHour: z.number().int().nonnegative().optional(),
  failureMarginPct: z.number().nonnegative(),
  markupPct: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  /** Absent: no tax. `other` is the lines added by hand as Other (6.5.0 Step 12b). */
  taxes: z.partialRecord(z.enum(QUOTE_TAX_TARGETS), quoteTaxChoiceSchema).optional(),
  /** Absent: no discount. */
  discounts: z.partialRecord(z.enum(QUOTE_TARGETS), discountSchema).optional(),
});

/** The discount given on one target: what was asked, and the minor units it took off. */
export const quoteDiscountLineSchema = z
  .object({ target: z.enum(QUOTE_TARGETS), ...discountFields, amount: minor })
  .refine(percentInRange, { path: ["value"], message: "A percentage is at most 100" });

/** The tax charged on one target over all prints, with the name and percent it had. */
export const quoteTaxLineSchema = taxSchema.extend({
  target: z.enum(QUOTE_TAX_TARGETS),
  included: z.boolean(),
  amount: minor,
});

/** The line key of the uploaded 3MFs on a quote: every upload is quoted as one line. */
export const QUOTE_UPLOADS_LINE_KEY = "uploads";

/** The line key of the quote's labour line: its name can be typed over "Labor" like a project's. */
export const QUOTE_LABOR_LINE_KEY = "labor";

/** The line key of the print typed in by hand (no files), as `quoteLinePrices` keys it. */
export const QUOTE_PRODUCTION_LINE_KEY = "production";

/**
 * A line the user added to the quote by hand (no project, no file): a name, a final total and its
 * kind (6.5.0 Step 12b), which says the discount and tax it takes: production's, labour's, or none
 * and the tax on other. Lines saved before had none and were made Other by migration 0175; the
 * default only keeps a stray old one from dropping the quote's overrides when read.
 */
export const quoteManualLineSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string(),
  /** Major units; the final total for the line — the prints do not multiply it. */
  price: z.number().nonnegative(),
  kind: z.enum(QUOTE_TAX_TARGETS).default("other"),
});

/**
 * The price overrides typed on the quote form, stored in the quote's `form.overrides` (major
 * units, what people type). A key left out follows the calculated value, and quotes saved before
 * overrides have none (`form` is free JSON). Line keys: a project's id, `QUOTE_UPLOADS_LINE_KEY`,
 * `QUOTE_LABOR_LINE_KEY` (names the labour line), or a manual line's id.
 */
export const quoteOverridesSchema = z.object({
  /** The line's name; absent: its default (the project's, "Uploaded files", or "Labor"). */
  names: z.record(z.string(), z.string()).optional(),
  /** The line's final total, major units; absent: the calculated price. */
  prices: z.record(z.string(), z.number().nonnegative()).optional(),
  /** The final labour total for the whole quote, major units; null or absent: hours × rate × prints. */
  labor: z.number().nonnegative().nullable().optional(),
  /** Lines added by hand, in order. */
  manual: z.array(quoteManualLineSchema).optional(),
  /**
   * The calculated lines taken off the quote, by line key, `QUOTE_LABOR_LINE_KEY` included (6.6.0
   * Step 25): they cost the client nothing and aren't on the document. Their typed name and price
   * stay for a restore.
   */
  removed: z.array(z.string()).optional(),
});

/**
 * One production line's final price in a quote's breakdown (overrides): per print for a calculated
 * line, or the whole line for a manual or price-overridden one (`quantity` 1). The line's amount
 * is `unitPrice` × `quantity`. Names are not stored: they are display data (the project's live
 * name, an override, or the manual line's own).
 */
export const quoteBreakdownLineSchema = z.object({
  key: z.string(),
  kind: z.enum(["project", "uploads", "production", "manual"]),
  /**
   * A manual line's target, its kind as priced (6.5.0 Step 12b). Absent on the other lines
   * (production), and on manual lines priced before: they were production then.
   */
  target: z.enum(QUOTE_TAX_TARGETS).optional(),
  unitPrice: minor,
  quantity: z.number().int().positive(),
});

/**
 * A quote line's project as the quote was saved (6.5.0 Step 6): the server copies it from the
 * project on every save, so the document shows what was quoted. `updatedAt` is the project's.
 */
export const quoteLineProjectSchema = z.object({
  name: z.string(),
  /** Nullable in SQL only, as the project's own. */
  number: z.number().int().positive().nullable(),
  description: z.string().nullable(),
  tags: z.array(z.string()),
  updatedAt: isoDate,
  /**
   * The latest change to the project's plate setup or slices then (6.5.0 Step 6b), null without
   * plates. Absent in quotes saved before.
   */
  setupAt: isoDate.nullable().optional(),
});

/** A material of a quote line, per print: its colour from the spool, else from the 3MF. */
export const quoteLineMaterialSchema = z.object({
  material: z.string(),
  colorName: z.string().nullable(),
  colorHex: z.string().nullable(),
  grams: z.number().nonnegative(),
});

/**
 * What a production line held when the quote was saved (6.5.0 Step 6). The figures are of one copy
 * of the part (6.6.0 Step 25: a part printed several times per print has them per copy). The
 * browser works the figures out with the price; the server adds `project`. Quotes saved before have
 * none.
 */
export const quoteLineDetailSchema = z.object({
  project: quoteLineProjectSchema.nullable().optional(),
  /** The line's production cost by part, minor units; they add up to its `unitCost`. */
  cost: z
    .object({ material: minor, energy: minor, wear: minor, maintenance: minor })
    .nullable()
    .optional(),
  plates: z.number().int().nonnegative().nullable().optional(),
  printTimeSeconds: z.number().nonnegative().nullable().optional(),
  grams: z.number().nonnegative().nullable().optional(),
  /** Filament length; null when no slot's density and diameter are known. */
  meters: z.number().nonnegative().nullable().optional(),
  materials: z.array(quoteLineMaterialSchema).nullable().optional(),
});

export const quoteBreakdownSchema = z.object({
  /** Production cost of one print (material, energy, wear, maintenance). */
  unitCost: minor,
  labor: minor,
  failureMargin: minor,
  subtotal: minor,
  markup: minor,
  unitPrice: minor,
  /** Prints (called "pieces" before Step 18; the key stays for saved quotes). */
  quantity: z.number().int().positive(),
  /** What the client pays for all prints, after discounts, tax included. */
  total: minor,
  /** Discounts (6.4.0 Step 21b), off the price of all prints (`unitPrice` × `quantity`). */
  discounts: z.array(quoteDiscountLineSchema).min(1).optional(),
  /** Taxes (6.4.0 Step 21): `net` plus the lines' amounts is `total`. Absent without any. */
  tax: z.object({ net: minor, lines: z.array(quoteTaxLineSchema).min(1) }).optional(),
  /**
   * `unitCost` by part (6.4.0 Step 20): one per project, in the quote's order, then the uploaded
   * files (`projectId` null). Empty when the print is typed in by hand, and in older quotes.
   */
  production: z
    .array(
      z.object({
        projectId: id.nullable(),
        /**
         * The line key when it isn't the project's id (6.6.0 Step 25): `upload:<id>` for an
         * uploaded file, `QUOTE_PRODUCTION_LINE_KEY` for the print typed in by hand. Absent on an
         * entry without a project: `QUOTE_UPLOADS_LINE_KEY`, one line for all files, as quotes
         * before this step have.
         */
        key: z.string().optional(),
        /**
         * How many of it one print of the quote takes (6.6.0 Step 25); absent: 1. `unitCost`
         * already has it: the cost of all its copies.
         */
        quantity: z.number().int().positive().optional(),
        unitCost: minor,
        /**
         * The price of one copy, written by `computeQuote` when some part has a quantity above 1
         * (6.6.0 Step 25); left out otherwise, also on parts an earlier pricing left them on.
         */
        unitPrice: minor.optional(),
        /** The failure margin of one copy, written by `computeQuote` as `unitPrice` is. */
        failureMargin: minor.optional(),
      }),
    )
    .default([]),
  /**
   * The lines' final prices (overrides): the production lines in the quote's order, the manual
   * lines after them. Absent without a price, labour or manual-line override, and in older quotes;
   * then the price is the calculated one and the fields above describe it.
   */
  lines: z.array(quoteBreakdownLineSchema).optional(),
  /**
   * The labour line's total (`laborTotalOf`); absent: `labor` × `quantity` + `projectLabor`. The
   * labour target is that plus the Labor lines added by hand, before its discount and tax.
   */
  laborTotal: minor.optional(),
  /**
   * Labor for the whole quote, once; absent: none. Part of `laborTotal` when that is there, and
   * never in `labor` or `unitPrice`.
   */
  projectLabor: minor.optional(),
  /**
   * Each production line's values as saved (6.5.0 Step 6), by line key: a project's id,
   * `QUOTE_UPLOADS_LINE_KEY`, or `QUOTE_PRODUCTION_LINE_KEY`. Absent in older quotes.
   */
  details: z.record(z.string(), quoteLineDetailSchema).optional(),
});

/** A quote's status (6.5.0 Step 6c, `QUOTE_STATUSES`). */
export const quoteStatusSchema = z.enum(QUOTE_STATUSES);
export type QuoteStatus = z.infer<typeof quoteStatusSchema>;

/** A saved quote. `form` is the calculator state, restored as-is when the quote is reopened. */
export const quoteSchema = z.object({
  id,
  /**
   * With `year`, what the quote goes by: "2026/1" (`quoteName`). Counts again from 1 each year
   * and is given by the server; it can't be changed (6.4.0 Step 22).
   */
  number: z.number().int().positive(),
  /** The year the quote was made in. */
  year: z.number().int(),
  /** Its projects, in the order added (6.4.0 Step 20; one `projectId` before). */
  projectIds: z.array(id),
  clientId: id.nullable(),
  /** The client's own reference for it, such as their order number (6.5.0 Step 6). */
  clientReference: z.string().nullable(),
  notes: z.string().nullable(),
  /** The last day the offer holds, `YYYY-MM-DD` (6.4.0 Step 22). Null in quotes saved before. */
  validUntil: z.iso.date().nullable(),
  /** Its status (6.5.0 Step 6c). */
  status: quoteStatusSchema,
  /** When the status last changed; null since the backfill. Read only. */
  statusAt: isoDate.nullable(),
  form: z.record(z.string(), z.json()),
  cost: costBreakdownSchema,
  quote: quoteBreakdownSchema,
  /** When its PDF was made (6.4.0 Step 22); null without one. See `quoteDocumentState`. */
  documentAt: isoDate.nullable(),
  /** The document template it picked (6.4.0 Step 22a); null, or one since removed: the default. */
  documentTemplateId: z.string().max(64).nullable(),
  /** Its last send by email (6.4.0 Step 23; a column since 6.6.0 Step 27); null when never sent. Read only. */
  sentAt: isoDate.nullable(),
  /**
   * Its projects changed since their line was stored (6.5.0 Step 6b): the project, its tags, or its
   * plate setup and slices. Read only; the list fills it only while the quote is valid.
   */
  outdated: z.array(id),
  archivedAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
const projectIdList = z.array(id).transform((ids) => [...new Set(ids)]);

/** The server numbers a new quote (`number`, `year`). `PATCH` takes any subset. */
export const quoteInputSchema = z.object({
  notes: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v || null),
  projectIds: projectIdList.default([]),
  clientId: id.nullable().optional(),
  clientReference: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => v || null),
  validUntil: quoteSchema.shape.validUntil.optional(),
  /** Set by hand; left out, a new quote is Open (Expired when Valid until has passed). */
  status: quoteStatusSchema.optional(),
  documentTemplateId: quoteSchema.shape.documentTemplateId.optional(),
  form: quoteSchema.shape.form,
  cost: costBreakdownSchema,
  quote: quoteBreakdownSchema,
});
// Without the input's default: a patch that leaves the projects out keeps them.
export const quotePatchSchema = quoteInputSchema
  .partial()
  .extend({ projectIds: projectIdList.optional(), archived: z.boolean().optional() })
  .strict();

// "name" is the Quote column: its number, sorted by year then number.
export const quoteSortFields = [
  "name",
  "client",
  "project",
  "quantity",
  "total",
  "createdAt",
  "status",
] as const;

/** Quotes table column filters (see `listQuery`). */
export const quoteFilters = {
  name: { kind: "text" },
  clientId: { kind: "entity" },
  projectId: { kind: "entity" },
  tagId: { kind: "entity" },
  createdAt: { kind: "date" },
  status: { kind: "select", options: QUOTE_STATUSES },
} as const satisfies Record<string, ColumnFilter>;

/**
 * A printer or accessory as its wear and maintenance are worked out (6.4.0 Step 23d), so a plate
 * can switch them and change the hours (`plateRates`). `counts` and `includesMaintenance` are what
 * the settings say (the device's own, else the Costs default).
 */
export const costDeviceSchema = z.object({
  /** Minor units; null: none, so no wear. */
  purchasePrice: z.number().nullable(),
  /** Its own lifetime, else the default; 0: no wear. */
  lifetimeHours: z.number().nonnegative(),
  counts: z.boolean(),
  includesMaintenance: z.boolean(),
  /** What was logged on its maintenance over its runtime, counted or not. */
  maintenancePerHour: z.number().nonnegative(),
});
export const costAccessorySchema = costDeviceSchema.extend({
  id,
  name: z.string(),
  /** Its own Count in costs; null: the default. Off wins over a plate's Accessory wear. */
  countInCosts: z.boolean().nullable(),
  /** Its own maintenance switch; null: the default. Off wins over a plate's Maintenance. */
  includeMaintenanceCost: z.boolean().nullable(),
});

/** Everything the calculator needs from the server. Prices are per kg, minor units. */
export const costContextSchema = z.object({
  rates: z.object({ energyPerKwh: z.number() }),
  quoteDefaults: z.object({
    laborRatePerHour: z.number().int(),
    projectLaborRatePerHour: z.number().int(),
    failureMarginPct: z.number(),
    markupPct: z.number(),
    taxProductionIncluded: z.boolean(),
    taxLabourIncluded: z.boolean(),
    taxOtherIncluded: z.boolean(),
  }),
  printers: z.array(
    z.object({
      id,
      number: z.number().int(),
      name: z.string(),
      powerW: z.number().nullable(),
      /** As the settings say: the printer's plus those of the accessories on it now. */
      wearPerHour: z.number(),
      maintenancePerHour: z.number(),
      /** The printer alone, and each accessory on it now, for a plate's options (Step 23d). */
      device: costDeviceSchema,
      accessories: z.array(costAccessorySchema),
    }),
  ),
  /** Average price per kg of each material: your (non-archived) spools', else its default. */
  materialPrices: z.record(z.string(), z.number()),
});

/** `upload:<sha256>`: a 3MF uploaded to the calculator, as a plate's `file`. */
export const QUOTE_UPLOAD_PREFIX = "upload:";

/** A 3MF uploaded to the calculator; `model.file` is `upload:<id>`. */
export const quoteUploadSchema = z.object({
  /** sha256 of the file. */
  id: z.string().regex(/^[0-9a-f]{64}$/),
  name: z.string(),
  model: projectModelSchema,
});

/**
 * A plate on a quote: of one of its projects (`file` relative to that project's folder), or of an
 * uploaded file (`projectId` null, `file` `upload:<id>`).
 */
export const quotePlateInputSchema = plateSetupInputSchema.extend({ projectId: id.nullable() });

/** Plates for a quote. `run` queues those without a result; without it, only reports. */
export const quoteSliceInputSchema = z.object({
  plates: z.array(quotePlateInputSchema),
  run: z.boolean().default(false),
});
export const quoteSliceSchema = z.object({
  canSlice: z.boolean(),
  plates: z.array(
    z.object({
      projectId: id.nullable(),
      file: z.string(),
      plate: z.number().int(),
      job: z.enum(SLICE_JOB_STATES).nullable(),
      result: sliceResultSchema.nullable(),
      error: z.string().nullable(),
    }),
  ),
});

export type CostBreakdown = z.infer<typeof costBreakdownSchema>;
export type CostRates = z.infer<typeof costRatesSchema>;
export type QuoteSettings = z.infer<typeof quoteSettingsSchema>;
export type QuoteDiscountLine = z.infer<typeof quoteDiscountLineSchema>;
export type QuoteTaxChoice = z.infer<typeof quoteTaxChoiceSchema>;
export type QuoteTaxLine = z.infer<typeof quoteTaxLineSchema>;
export type QuoteBreakdown = z.infer<typeof quoteBreakdownSchema>;
export type QuoteLineDetail = z.infer<typeof quoteLineDetailSchema>;
export type QuoteLineMaterial = z.infer<typeof quoteLineMaterialSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type QuoteInput = z.input<typeof quoteInputSchema>;
export type QuotePatch = z.input<typeof quotePatchSchema>;
export type CostContext = z.infer<typeof costContextSchema>;
export type CostContextPrinter = CostContext["printers"][number];
export type CostDevice = z.infer<typeof costDeviceSchema>;
export type CostAccessory = z.infer<typeof costAccessorySchema>;
export type QuoteUpload = z.infer<typeof quoteUploadSchema>;
export type QuoteManualLine = z.infer<typeof quoteManualLineSchema>;
export type QuoteOverrides = z.infer<typeof quoteOverridesSchema>;
export type QuoteBreakdownLine = z.infer<typeof quoteBreakdownLineSchema>;
export type QuotePlateInput = z.infer<typeof quotePlateInputSchema>;
export type QuoteSliceInput = z.input<typeof quoteSliceInputSchema>;
export type QuoteSlice = z.infer<typeof quoteSliceSchema>;
