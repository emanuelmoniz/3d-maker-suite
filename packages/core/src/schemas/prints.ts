import { z } from "zod";
import { costBreakdownSchema } from "./cost.ts";
import { id, isoDate, printFilamentUsageSchema, printSchema } from "./entities.ts";
import { PRINT_OUTCOMES } from "./enums.ts";
import type { ColumnFilter } from "./list.ts";

/** Filament taken from one spool. The preset is derived from the spool. Failed prints use partial grams. */
export const printUsageInputSchema = z.object({
  /**
   * The print's line this row edits. Such a row keeps the line's slot, tag, material, colour,
   * source spool and charged-at-source (what the printer read); a changed spool takes the tag.
   * Left out: a new line.
   */
  id: id.optional(),
  spoolId: id,
  grams: z.number().positive(),
  /** The AMS slot (an import's); a row that names an `id` keeps its line's. */
  slot: z.number().int().nonnegative().nullable().optional(),
});

/** A print with its filament rows and its cost (today's prices, see `printCosts` on the server). */
export const printDetailSchema = printSchema.and(
  z.object({ usages: z.array(printFilamentUsageSchema), cost: costBreakdownSchema }),
);

const base = z.object({
  /** Defaults to the next free number. */
  number: z.number().int().positive().optional(),
  printerId: id,
  projectId: id.nullable().optional(),
  /** Needs a project; the server adds the project to the order when it isn't one of its own. */
  orderId: id.nullable().optional(),
  machinePresetId: id.nullable().optional(),
  title: z.string().min(1),
  plate: z.number().int().positive().nullable().optional(),
  startedAt: isoDate,
  durationSec: z.number().int().nonnegative().nullable().optional(),
  /** The duration came from the estimate button; otherwise a changed duration is a real one. */
  durationEstimated: z.boolean().optional(),
  outcome: z.enum(PRINT_OUTCOMES),
  failureReason: z.string().min(1).nullable().optional(),
  notes: z.string().nullable().optional(),
  /** Manual override (stored as "measured"). Empty/null: estimated from printer power x duration. */
  energyWh: z.number().nonnegative().nullable().optional(),
  usages: z.array(printUsageInputSchema).max(16).default([]),
});

const successHasNoReason = {
  path: ["failureReason"],
  error: "failure_reason_not_allowed",
};

export const printInputSchema = base.refine(
  (p) => p.outcome !== "success" || !p.failureReason,
  successHasNoReason,
);

/**
 * Any subset. Sending `usages` replaces the list of lines that have a spool. A line without one
 * (waiting for review, or not tracked) is kept unless a row names it (`id`), which books it on
 * that row's spool, or `removedUsages` does, which deletes it.
 */
export const printPatchSchema = base
  .partial()
  // Without the default: a patch that leaves `usages` out keeps them.
  .extend({
    usages: base.shape.usages.unwrap().optional(),
    /** Ids of lines without a spool to delete; the id of a line with one is ignored. */
    removedUsages: z.array(id).max(64).optional(),
    archived: z.boolean().optional(),
  })
  .strict()
  .refine((p) => p.outcome !== "success" || !p.failureReason, successHasNoReason);

export const printSortFields = [
  "startedAt",
  "number",
  "title",
  "project",
  "outcome",
  "durationSec",
] as const;

/** Prints table column filters (see `listQuery`). */
export const printFilters = {
  title: { kind: "text" },
  number: { kind: "number" },
  startedAt: { kind: "date" },
  printerId: { kind: "entity" },
  projectId: { kind: "entity" },
  /** No column: the order page sets it. */
  orderId: { kind: "select" },
  outcome: { kind: "select", options: PRINT_OUTCOMES },
  tagId: { kind: "entity" },
  /** Prints that took filament from the spool (no column: the spool page sets it). */
  spoolId: { kind: "select" },
  durationSec: { kind: "number" },
} as const satisfies Record<string, ColumnFilter>;

export const filamentReviewSortFields = ["startedAt", "grams", "printTitle", "material"] as const;
export const filamentReviewFilters = {
  printTitle: { kind: "text" },
  startedAt: { kind: "date" },
  material: { kind: "text" },
  grams: { kind: "number" },
} as const satisfies Record<string, ColumnFilter>;

export type PrintUsageInput = z.infer<typeof printUsageInputSchema>;
export type PrintDetail = z.infer<typeof printDetailSchema>;
export type PrintInput = z.input<typeof printInputSchema>;
export type PrintPatch = z.infer<typeof printPatchSchema>;

/** An imported filament slot that has no spool yet. */
export const filamentReviewItemSchema = z.object({
  usageId: id,
  printId: id,
  printNumber: z.number().int(),
  printTitle: z.string(),
  startedAt: isoDate,
  archivedAt: isoDate.nullable(),
  slot: z.number().int().nonnegative().nullable(),
  /** Null: unknown; the assign needs them. */
  grams: z.number().nonnegative().nullable(),
  material: z.string().nullable(),
  colorHex: z.string().nullable(),
  /** Not measured: a person may correct them in the assign. */
  gramsEstimated: z.boolean(),
  /** The spool the match suggests, while it is one that can be assigned. */
  suggestedSpoolId: id.nullable(),
});
/** `grams`: the slot's grams as a person corrected them; left out = as recorded (needed when unknown). */
export const reviewAssignSchema = z
  .object({
    spoolId: id,
    grams: z.number().positive().optional(),
    /** The spools that finished the slot after `spoolId`, in order; every spool but the last gives all it holds and is marked empty. */
    nextSpoolIds: z.array(id).max(9).optional(),
    /** The last spool holds less than its share: its weight is corrected up to it first, a correction entry; never below 0 g. */
    force: z.boolean().optional(),
    /** The last spool, at 0 g after the print, stays in use and on offer instead of empty. */
    keepInUse: z.boolean().optional(),
  })
  .refine(
    (b) =>
      new Set([b.spoolId, ...(b.nextSpoolIds ?? [])]).size === 1 + (b.nextSpoolIds?.length ?? 0),
    {
      message: "Each spool can be named once",
      path: ["nextSpoolIds"],
    },
  );
export const reviewBulkAssignSchema = z.object({
  usageIds: z.array(id).min(1).max(500),
  spoolId: id,
});
/** Also the body of "accept suggestions": each row takes its own suggested spool. */
export const reviewDismissSchema = z.object({ usageIds: z.array(id).min(1).max(500) });

export type FilamentReviewItem = z.infer<typeof filamentReviewItemSchema>;
export type ReviewAssign = z.infer<typeof reviewAssignSchema>;
