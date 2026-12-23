import {
  apiErrorSchema,
  deleteLogsResultSchema,
  deleteLogsSchema,
  LOG_LEVELS,
  listQuery,
  logEntrySchema,
  logFilters,
  logSortFields,
  logStatsSchema,
  pageOf,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { count, max, min, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type { z } from "zod";
import { HttpError } from "../errors.ts";
import { listPage, listWhere } from "../lib/list.ts";

const { logs, users } = schema;

const query = listQuery(logSortFields, {}, logFilters);
type Query = z.infer<typeof query>;

/** The user's name while the account exists, else the id the line was written with. */
const actorName = sql<
  string | null
>`coalesce((select ${users.displayName} from ${users} where ${users.id} = ${logs.actor}), ${logs.actor})`;

/** Sorts by severity, not by name. */
const severity = sql.raw(
  `CASE level ${LOG_LEVELS.map((l, i) => `WHEN '${l}' THEN ${i}`).join(" ")} END`,
);

/** `onDeleted` runs after entries were deleted (the log sink recounts its size for the alert). */
export const logsRoutes =
  (db: Db, onDeleted: () => void = () => {}): FastifyPluginAsyncZod =>
  async (app) => {
    // The list's filters and sorting, as the list, its statistics and the delete share them.
    const options = {
      // Lines are inserted as they happen: id is time order, without same-millisecond ties.
      select: {
        id: logs.id,
        time: logs.time,
        level: logs.level,
        module: logs.module,
        actor: actorName,
        message: logs.message,
        detail: logs.detail,
      },
      sort: {
        time: logs.id,
        level: severity,
        module: logs.module,
        actor: actorName,
        message: logs.message,
      },
      defaultSort: "-time",
      dateColumn: logs.time,
      filters: {
        time: logs.time,
        level: logs.level,
        module: logs.module,
        actor: actorName,
        message: logs.message,
      },
    };
    const whereOf = (q: Query) => listWhere(q, options);

    app.get(
      "/",
      { schema: { querystring: query, response: { 200: pageOf(logEntrySchema) } } },
      async (req) => listPage(db, logs, req.query, options),
    );

    // What the filtered entries hold (6.8.0 Step 46f).
    app.get(
      "/stats",
      { schema: { querystring: query, response: { 200: logStatsSchema } } },
      async (req) => {
        const where = whereOf(req.query);
        const totals = db
          .select({
            entries: count(),
            size: sql<number>`coalesce(sum(${logs.size}), 0)`,
            oldest: min(logs.time),
            newest: max(logs.time),
          })
          .from(logs)
          .where(where)
          .get();
        const counts = db
          .select({ level: logs.level, n: count() })
          .from(logs)
          .where(where)
          .groupBy(logs.level)
          .all();
        return {
          entries: totals?.entries ?? 0,
          size: totals?.size ?? 0,
          oldest: totals?.oldest ?? null,
          newest: totals?.newest ?? null,
          byLevel: Object.fromEntries(
            LOG_LEVELS.map((l) => [l, counts.find((r) => r.level === l)?.n ?? 0]),
          ) as Record<(typeof LOG_LEVELS)[number], number>,
        };
      },
    );

    // Deletes every entry the filters match; the confirmed number guards a change in between.
    app.post(
      "/delete",
      {
        schema: {
          querystring: query,
          body: deleteLogsSchema,
          response: { 200: deleteLogsResultSchema, 409: apiErrorSchema },
        },
      },
      async (req) => {
        const { expected } = req.body;
        // Count and delete without a pause in between: nothing is written meanwhile.
        const where = whereOf(req.query);
        const n = db.select({ n: count() }).from(logs).where(where).get()?.n ?? 0;
        if (n !== expected)
          throw new HttpError(409, "logs_changed", "The logs changed; check the new count", {
            count: n,
          });
        db.delete(logs).where(where).run();
        onDeleted();
        return { deleted: n };
      },
    );
  };
