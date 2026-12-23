import { z } from "zod";
import { MONITORING_FILTERS } from "../services/monitoring.ts";
import { printerSchema } from "./entities.ts";
import { COMMENT_STATUSES } from "./enums.ts";
import type { ColumnFilter } from "./list.ts";

/**
 * Fields the user edits. `PATCH` takes any subset, plus `archived` to archive/restore.
 * `number` defaults to the next free one. `machinePresetId`: null or left out = by model and
 * nozzle; a picked one sets the nozzle to its own.
 */
export const printerInputSchema = printerSchema
  .pick({
    machinePresetId: true,
    number: true,
    name: true,
    modelId: true,
    serial: true,
    nozzleDiameterMm: true,
    purchasedAt: true,
    purchasePrice: true,
    warrantyEndsAt: true,
    warrantyNotes: true,
    state: true,
    powerW: true,
    lifetimeHours: true,
    includeMaintenanceCost: true,
    countInCosts: true,
    processPresetId: true,
    reviewPolicy: true,
  })
  .partial({
    machinePresetId: true,
    processPresetId: true,
    reviewPolicy: true,
    number: true,
    serial: true,
    nozzleDiameterMm: true,
    purchasedAt: true,
    purchasePrice: true,
    warrantyEndsAt: true,
    warrantyNotes: true,
    state: true,
    powerW: true,
    lifetimeHours: true,
    includeMaintenanceCost: true,
    countInCosts: true,
  });
export const printerPatchSchema = printerInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();

export const commentInputSchema = z.object({
  body: z.string().trim().min(1),
  pinned: z.boolean().default(false),
});
export const commentPatchSchema = z
  .object({ body: z.string().trim().min(1), pinned: z.boolean(), status: z.enum(COMMENT_STATUSES) })
  .partial()
  .strict();

/**
 * Correct a printer's or accessory's usage: the real totals now (e.g. read off the machine). The
 * API stores the difference from the current totals.
 */
export const usageCorrectionInputSchema = z.object({
  runtimeSec: z.number().int().nonnegative(),
  prints: z.number().int().nonnegative(),
  note: z.string().trim().min(1).nullable().optional(),
});
/** A printer's or accessory's usage now (corrections + logged prints). */
export const usageTotalsSchema = usageCorrectionInputSchema.pick({
  runtimeSec: true,
  prints: true,
});

/** Totals for a set of prints (one printer, one period). Reusable by the Stats module. */
export const printStatsSchema = z.object({
  printCount: z.number().int(),
  successCount: z.number().int(),
  failedCount: z.number().int(),
  cancelledCount: z.number().int(),
  /** Nobody saw how they ended: left out of the success rate. */
  unknownCount: z.number().int(),
  totalSec: z.number().int(),
  energyWh: z.number(),
});

/** A row of the printers list: the printer plus its lifetime usage (offsets + logged prints). */
export const printerRowSchema = printerSchema.extend({
  runtimeSec: z.number().int().nonnegative(),
  prints: z.number().int().nonnegative(),
  successRate: z.number().int().min(0).max(100).nullable(),
  /** Its enabled sources only sync it, none gives a live status (Monitoring: "Synced only"). */
  syncOnly: z.boolean(),
});

export const printerSortFields = [
  "number",
  "name",
  "createdAt",
  "model",
  "state",
  "monitoring",
  "powerW",
  "runtimeSec",
  "prints",
  "successRate",
] as const;

/** Printers table column filters (see `listQuery`). States are user-defined, so not an enum. */
export const printerFilters = {
  name: { kind: "text" },
  number: { kind: "number" },
  model: { kind: "text" },
  state: { kind: "select" },
  monitoring: { kind: "select", options: MONITORING_FILTERS },
  tagId: { kind: "entity" },
  powerW: { kind: "number" },
  prints: { kind: "number" },
  runtimeSec: { kind: "number" },
  successRate: { kind: "number" },
} as const satisfies Record<string, ColumnFilter>;

export type PrinterRow = z.infer<typeof printerRowSchema>;
export type PrinterInput = z.infer<typeof printerInputSchema>;
export type PrinterPatch = z.infer<typeof printerPatchSchema>;
export type CommentInput = z.infer<typeof commentInputSchema>;
export type UsageCorrectionInput = z.infer<typeof usageCorrectionInputSchema>;
export type UsageTotals = z.infer<typeof usageTotalsSchema>;
export type CommentPatch = z.infer<typeof commentPatchSchema>;
export type PrintStats = z.infer<typeof printStatsSchema>;
