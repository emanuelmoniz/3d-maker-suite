import {
  apiErrorSchema,
  type FilamentDatabaseStatus,
  filamentDatabaseStatusSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { asc } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import type { FilamentCopies } from "../integrations/filamentCopy.ts";
import type { Syncer } from "../integrations/sync.ts";

const { integrations } = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

/** A refresh's answer: the copy's new state, whether it changed, and why not when it didn't. */
const refreshResultSchema = filamentDatabaseStatusSchema.extend({
  changed: z.boolean(),
  error: z.string().optional(),
});

/**
 * The filament databases' copies (ADR-0029, Step 22): what the app has and where it came from, and
 * the check for a newer one. Brand-agnostic: any integration whose adapter ships a catalog or whose
 * instance can fetch one.
 */
export const filamentDatabaseRoutes =
  (db: Db, syncer: Syncer, copies: FilamentCopies): FastifyPluginAsyncZod =>
  async (app) => {
    /** An integration counts when its adapter ships a catalog, or its instance can fetch one. */
    const hasCatalog = (id: string) => {
      try {
        return !!syncer.instanceOf(id, AbortSignal.timeout(5_000)).filamentCatalog;
      } catch {
        return false;
      }
    };

    app.get(
      "/",
      { schema: { response: { 200: z.array(filamentDatabaseStatusSchema) } } },
      async () => {
        const rows = db.select().from(integrations).orderBy(asc(integrations.createdAt)).all();
        const out: FilamentDatabaseStatus[] = [];
        for (const row of rows) {
          const adapter = syncer.adapters.find((a) => a.id === row.adapterId);
          if (!adapter?.bundledCatalog && !hasCatalog(row.id)) continue;
          out.push(copies.status(row.id));
        }
        return out;
      },
    );

    app.post(
      "/:id/refresh",
      {
        schema: {
          params,
          response: { 200: refreshResultSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const result = await copies.refresh(req.params.id);
        if (result.error === "integration_disabled")
          throw new HttpError(409, "integration_disabled", "Integration is disabled");
        if (result.error === "not_found")
          throw new HttpError(404, "not_found", "Integration not found");
        return { ...copies.status(req.params.id), ...result };
      },
    );
  };
