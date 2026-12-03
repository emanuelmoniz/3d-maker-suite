import { z } from "zod";
import { id, isoDate } from "./entities.ts";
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
 * What a quote discounts and charges tax on (6.4.0 Steps 21 and 21b): `production` is the price
 * less labour (production cost, failure margin and markup), `labour` is hours × rate.
 */
export const QUOTE_TARGETS = ["production", "labour"] as const;

export const DISCOUNT_TYPES = ["percent", "amount"] as const;

const discountFields = {
  type: z.enum(DISCOUNT_TYPES),
  /** A percent (0 to 100), or an amount in minor units. */
  value: z.number().nonnegative(),
};
const percentInRange = (d: { type: string; value: number }) =>
  d.type !== "percent" || d.value <= 100;

/**
 * One target's discount (6.4.0 Step 21b). An amount comes off the whole quote, not each print, and
 * never more than its target.
 */
export const discountSchema = z
  .object({ on: z.boolean(), ...discountFields })
  .refine(percentInRange, { path: ["value"], message: "A percentage is at most 100" });

export const NO_DISCOUNT: Discount = { on: false, type: "percent", value: 0 };

/**
 * One target's tax on a quote. `tax` is a copy of the picked one, so editing or removing it in the
 * settings doesn't change the quote. `included`: the price already holds the tax.
 */
export const quoteTaxChoiceSchema = z.object({
  on: z.boolean(),
  tax: taxSchema.nullable(),
  included: z.boolean(),
});

/** `quantity` is the number of prints; labour and the failure margin are per print. */
export const quoteSettingsSchema = z.object({
  laborHours: z.number().nonnegative(),
  /** Minor units per hour. */
  laborRatePerHour: z.number().int().nonnegative(),
  failureMarginPct: z.number().nonnegative(),
  markupPct: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  /** Absent: no tax. */
  taxes: z.partialRecord(z.enum(QUOTE_TARGETS), quoteTaxChoiceSchema).optional(),
  /** Absent: no discount. */
  discounts: z.partialRecord(z.enum(QUOTE_TARGETS), discountSchema).optional(),
});

/** The discount given on one target: what was asked, and the minor units it took off. */
export const quoteDiscountLineSchema = z
  .object({ target: z.enum(QUOTE_TARGETS), ...discountFields, amount: minor })
  .refine(percentInRange, { path: ["value"], message: "A percentage is at most 100" });

/** The tax charged on one target over all prints, with the name and percent it had. */
export const quoteTaxLineSchema = taxSchema.extend({
  target: z.enum(QUOTE_TARGETS),
  included: z.boolean(),
  amount: minor,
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
  production: z.array(z.object({ projectId: id.nullable(), unitCost: minor })).default([]),
});

/** A saved quote. `form` is the calculator state, restored as-is when the quote is reopened. */
export const quoteSchema = z.object({
  id,
  /** Short unique number the quote goes by ("001-Vase"). */
  number: z.number().int().positive(),
  /** Its projects, in the order added (6.4.0 Step 20; one `projectId` before). */
  projectIds: z.array(id),
  clientId: id.nullable(),
  name: z.string().min(1),
  notes: z.string().nullable(),
  form: z.record(z.string(), z.json()),
  cost: costBreakdownSchema,
  quote: quoteBreakdownSchema,
  archivedAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
const projectIdList = z.array(id).transform((ids) => [...new Set(ids)]);

/** `number` defaults to the next free one. `PATCH` takes any subset. */
export const quoteInputSchema = z.object({
  number: quoteSchema.shape.number.optional(),
  name: z.string().trim().min(1),
  notes: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v || null),
  projectIds: projectIdList.default([]),
  clientId: id.nullable().optional(),
  form: quoteSchema.shape.form,
  cost: costBreakdownSchema,
  quote: quoteBreakdownSchema,
});
// Without the input's default: a patch that leaves the projects out keeps them.
export const quotePatchSchema = quoteInputSchema
  .partial()
  .extend({ projectIds: projectIdList.optional(), archived: z.boolean().optional() })
  .strict();

export const quoteSortFields = [
  "name",
  "client",
  "project",
  "quantity",
  "total",
  "createdAt",
] as const;

/** Quotes table column filters (see `listQuery`). */
export const quoteFilters = {
  name: { kind: "text" },
  clientId: { kind: "select" },
  projectId: { kind: "select" },
  createdAt: { kind: "date" },
} as const satisfies Record<string, ColumnFilter>;

/** Everything the calculator needs from the server. Prices are per kg, minor units. */
export const costContextSchema = z.object({
  rates: z.object({ energyPerKwh: z.number() }),
  quoteDefaults: z.object({
    laborRatePerHour: z.number().int(),
    failureMarginPct: z.number(),
    markupPct: z.number(),
    taxProductionIncluded: z.boolean(),
    taxLabourIncluded: z.boolean(),
  }),
  printers: z.array(
    z.object({
      id,
      number: z.number().int(),
      name: z.string(),
      powerW: z.number().nullable(),
      wearPerHour: z.number(),
      maintenancePerHour: z.number(),
    }),
  ),
  /** Average price per kg of the (non-archived) presets of each material, upper-case key. */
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
export type QuoteTarget = (typeof QUOTE_TARGETS)[number];
export type Discount = z.infer<typeof discountSchema>;
export type QuoteDiscountLine = z.infer<typeof quoteDiscountLineSchema>;
export type QuoteTaxChoice = z.infer<typeof quoteTaxChoiceSchema>;
export type QuoteTaxLine = z.infer<typeof quoteTaxLineSchema>;
export type QuoteBreakdown = z.infer<typeof quoteBreakdownSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type QuoteInput = z.input<typeof quoteInputSchema>;
export type QuotePatch = z.input<typeof quotePatchSchema>;
export type CostContext = z.infer<typeof costContextSchema>;
export type QuoteUpload = z.infer<typeof quoteUploadSchema>;
export type QuotePlateInput = z.infer<typeof quotePlateInputSchema>;
export type QuoteSliceInput = z.input<typeof quoteSliceInputSchema>;
export type QuoteSlice = z.infer<typeof quoteSliceSchema>;
