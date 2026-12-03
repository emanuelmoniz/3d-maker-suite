import { z } from "zod";
import { dateRangeQuery, idList } from "./list.ts";

export const STATS_BUCKETS = ["day", "week", "month"] as const;

/** Filters shared by the JSON and CSV endpoints. Date range and ids work like the prints list. */
export const statsQuerySchema = dateRangeQuery.extend({
  printerId: idList.optional(),
  projectId: idList.optional(),
  outcome: idList.optional(),
  tagId: idList.optional(),
  spoolId: idList.optional(),
  /** Filament material (PLA, PETG...): prints that used it, counting only that material's share. */
  materialId: idList.optional(),
  bucket: z.enum(STATS_BUCKETS).default("day"),
});

const minor = z.number().int(); // minor currency units

/** Every metric the page shows, for one group of prints. Money is in minor units. */
export const statsMetricsSchema = z.object({
  prints: z.number().int(),
  successes: z.number().int(),
  /** Prints nobody saw end (`unknown`): left out of the success rate. */
  unknownOutcomes: z.number().int(),
  seconds: z.number().int(),
  /** The part of `seconds` worked out from the grams (`durationEstimated`). */
  estimatedSeconds: z.number().int(),
  energyWh: z.number(),
  grams: z.number(),
  unpricedGrams: z.number(),
  /** Filament slots with unknown grams (Step 8h): left out of grams and material. */
  unknownSlots: z.number(),
  material: minor,
  energy: minor,
  wear: minor,
  maintenance: minor,
  total: minor,
});

const group = statsMetricsSchema.extend({
  key: z.string().nullable(),
  label: z.string().nullable(),
  /** Set when the row's printer or project is archived. They still count. */
  archivedAt: z.string().nullable(),
});

export const statsSchema = z.object({
  totals: statsMetricsSchema,
  /**
   * One row per day/week/month from the first print to the last, empty ones as zeros; `key` is
   * the bucket's first day (UTC).
   */
  series: z.array(statsMetricsSchema.extend({ key: z.string() })),
  breakdowns: z.object({
    printer: z.array(group),
    project: z.array(group),
    outcome: z.array(group),
    /**
     * By filament preset + colour. A print's time, energy, wear and maintenance are split over its
     * filaments by grams, so the rows add up to the totals (give or take a cent of rounding).
     */
    filament: z.array(group),
  }),
});

export type StatsQuery = z.infer<typeof statsQuerySchema>;
export type StatsMetrics = z.infer<typeof statsMetricsSchema>;
export type Stats = z.infer<typeof statsSchema>;
