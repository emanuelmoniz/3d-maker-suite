import { z } from "zod";
import type { ColumnFilter } from "./list.ts";

/** The line's type, lowest first. `success` is a pino custom level between info and warn. */
export const LOG_LEVELS = ["info", "success", "warn", "error"] as const;
/** How much is stored: each level keeps what the one before keeps, and more. */
export const LOG_DETAILS = ["minimum", "normal", "debug"] as const;
export type LogDetail = (typeof LOG_DETAILS)[number];
/** Where a line came from: the API path it served, or the background job that wrote it. */
export const LOG_MODULES = [
  "system",
  "printers",
  "accessories",
  "maintenance",
  "filament",
  "projects",
  "prints",
  "quotes",
  "orders",
  "clients",
  "stats",
  "alerts",
  "import",
  "integrations",
  "backups",
  "settings",
] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
export type LogModule = (typeof LOG_MODULES)[number];

export const logEntrySchema = z.object({
  id: z.number().int(),
  time: z.string(),
  level: z.enum(LOG_LEVELS),
  module: z.string(),
  /** Who made the request: the user's name; null for jobs and the no-users mode. */
  actor: z.string().nullable(),
  message: z.string(),
  detail: z.record(z.string(), z.unknown()).nullable(),
});
export type LogEntry = z.infer<typeof logEntrySchema>;

export const logSortFields = ["time", "level", "module", "actor", "message"] as const;

/** What the filtered entries hold, under the table's statistics (6.8.0 Step 46f). */
export const logStatsSchema = z.object({
  entries: z.number().int(),
  /** Bytes of the stored lines, as the table holds them. */
  size: z.number().int(),
  oldest: z.string().nullable(),
  newest: z.string().nullable(),
  /** Every level, 0 when the filters match none of its entries. */
  byLevel: z.object({
    info: z.number().int(),
    success: z.number().int(),
    warn: z.number().int(),
    error: z.number().int(),
  }),
});
export type LogStats = z.infer<typeof logStatsSchema>;

export const deleteLogsSchema = z.object({
  /** The number of entries the person confirmed; another number now deletes nothing. */
  expected: z.number().int().min(0),
});
export const deleteLogsResultSchema = z.object({ deleted: z.number().int() });
export type DeleteLogsResult = z.infer<typeof deleteLogsResultSchema>;

/** Logs table column filters (see `listQuery`). */
export const logFilters = {
  time: { kind: "date" },
  level: { kind: "select", options: LOG_LEVELS },
  module: { kind: "select", options: LOG_MODULES },
  actor: { kind: "text" },
  message: { kind: "text" },
} as const satisfies Record<string, ColumnFilter>;
