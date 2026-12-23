import { z } from "zod";
import { accessoryInstallSchema, accessorySchema } from "./entities.ts";
import type { ColumnFilter } from "./list.ts";

/**
 * Fields the user edits. `PATCH` takes any subset, plus `archived` to archive/restore.
 * `number` defaults to the next free one.
 */
export const accessoryInputSchema = accessorySchema
  .pick({
    number: true,
    name: true,
    type: true,
    serial: true,
    purchasedAt: true,
    purchasePrice: true,
    warrantyEndsAt: true,
    warrantyNotes: true,
    state: true,
    powerW: true,
    lifetimeHours: true,
    includeMaintenanceCost: true,
    countInCosts: true,
  })
  .partial({
    number: true,
    serial: true,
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
/** Create only: put the new accessory on a printer at once (an Add from an alert, Step 13). */
export const accessoryCreateSchema = accessoryInputSchema.extend({
  install: accessoryInstallSchema.pick({ printerId: true, installedAt: true }).optional(),
});
export const accessoryPatchSchema = accessoryInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() })
  .strict();

/** Put an accessory on a printer; with `removedAt`, record a past period. */
export const installInputSchema = accessoryInstallSchema
  .pick({ printerId: true, installedAt: true, removedAt: true })
  .partial({ removedAt: true })
  // Moves it: its current install ends on `installedAt` (Step 13).
  .extend({ move: z.boolean().optional() });
/** Take it off (or correct the removal date). */
export const installPatchSchema = z.object({ removedAt: accessoryInstallSchema.shape.installedAt });

export const accessorySortFields = [
  "number",
  "name",
  "type",
  "state",
  "printer",
  "powerW",
  "runtimeSec",
  "prints",
  "createdAt",
] as const;

/** Accessories table column filters (see `listQuery`). */
export const accessoryFilters = {
  name: { kind: "text" },
  number: { kind: "number" },
  type: { kind: "text" },
  state: { kind: "select" },
  printerId: { kind: "entity" },
  tagId: { kind: "entity" },
  powerW: { kind: "number" },
  prints: { kind: "number" },
} as const satisfies Record<string, ColumnFilter>;

export type AccessoryInput = z.infer<typeof accessoryInputSchema>;
export type AccessoryCreate = z.infer<typeof accessoryCreateSchema>;
export type AccessoryPatch = z.infer<typeof accessoryPatchSchema>;
export type InstallInput = z.infer<typeof installInputSchema>;
export type InstallPatch = z.infer<typeof installPatchSchema>;
