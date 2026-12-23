import {
  apiErrorSchema,
  databaseColorsQuerySchema,
  databaseColorsSchema,
  scanLookupQuerySchema,
  scanLookupSchema,
  scanSuggestQuerySchema,
  scanSuggestSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type { FilamentCopies } from "../integrations/filamentCopy.ts";
import type { Syncer } from "../integrations/sync.ts";
import { databaseColors, lookup, suggest } from "../lib/scanLookup.ts";

/**
 * The scan's lookup (ADR-0029, Step 23), under the `filament` rule's read: a code found in the
 * Catalog first, then in a filament database copy, and the database's colors for picking one by
 * hand. The code is compared on this server only; nothing about it is sent anywhere.
 */
export const filamentScanRoutes =
  (db: Db, syncer: Syncer, copies: FilamentCopies): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(
      "/lookup",
      { schema: { querystring: scanLookupQuerySchema, response: { 200: scanLookupSchema } } },
      async (req) => lookup(db, copies, syncer, req.query),
    );
    app.get(
      "/database-colors",
      {
        schema: { querystring: databaseColorsQuerySchema, response: { 200: databaseColorsSchema } },
      },
      async (req) => databaseColors(db, copies, req.query),
    );
    // The database's editor page for the identified filament (Step 26); nothing is sent to it.
    app.get(
      "/suggest",
      {
        schema: {
          querystring: scanSuggestQuerySchema,
          response: { 200: scanSuggestSchema, 404: apiErrorSchema },
        },
      },
      async (req) => suggest(db, copies, req.query),
    );
  };
