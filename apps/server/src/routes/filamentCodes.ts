import {
  apiErrorSchema,
  articleKey,
  type FilamentCodeKind,
  filamentCodeInputSchema,
  filamentCodePatchSchema,
  filamentCodeSchema,
  parseCode,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { asc, eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";

const { filamentCodes } = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

/**
 * A code as it is stored (ADR-0029): a barcode as 14 digits, a filament code trimmed, upper case
 * and without spaces, other text trimmed. A barcode that does not check out, or `gtin` given for
 * text that is no barcode, is refused.
 */
export function normalized(
  kind: FilamentCodeKind,
  raw: string,
): { kind: FilamentCodeKind; code: string } {
  const invalid = () => new HttpError(400, "invalid_code", "This code is not valid");
  if (kind === "article") {
    const code = articleKey(raw);
    if (!code) throw invalid();
    return { kind, code };
  }
  const parsed = parseCode(raw);
  if (!parsed || parsed.kind === "invalid") throw invalid();
  if (kind === "gtin" && parsed.kind !== "gtin") throw invalid();
  return { kind: parsed.kind, code: parsed.code };
}

/** `/api/filament-codes`: the codes on a catalog color's box (ADR-0029). */
export const filamentCodesRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string) => {
      const row = db.select().from(filamentCodes).where(eq(filamentCodes.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Code not found");
      return row;
    };

    app.get(
      "/",
      {
        schema: {
          querystring: z.object({ colorId: z.uuid() }),
          response: { 200: z.array(filamentCodeSchema) },
        },
      },
      async (req) =>
        db
          .select()
          .from(filamentCodes)
          .where(eq(filamentCodes.colorId, req.query.colorId))
          .orderBy(asc(filamentCodes.kind), asc(filamentCodes.code))
          .all(),
    );

    app.post(
      "/",
      {
        schema: {
          body: filamentCodeInputSchema,
          response: { 201: filamentCodeSchema, 400: apiErrorSchema, 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { kind, code } = normalized(req.body.kind, req.body.code);
        try {
          const row = db
            .insert(filamentCodes)
            .values({ ...req.body, kind, code })
            .returning()
            .get();
          return reply.status(201).send(row);
        } catch (e) {
          const msg = String((e as Error).message);
          if (msg.includes("UNIQUE"))
            throw new HttpError(409, "duplicate", "This color already has this code");
          if (msg.includes("FOREIGN KEY"))
            throw new HttpError(400, "invalid_reference", "Unknown color");
          throw e;
        }
      },
    );

    app.patch(
      "/:id",
      {
        schema: {
          params,
          body: filamentCodePatchSchema,
          response: { 200: filamentCodeSchema, ...notFound },
        },
      },
      async (req) => {
        get(req.params.id);
        if (Object.keys(req.body).length)
          db.update(filamentCodes).set(req.body).where(eq(filamentCodes.id, req.params.id)).run();
        return get(req.params.id);
      },
    );

    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        get(req.params.id);
        db.delete(filamentCodes).where(eq(filamentCodes.id, req.params.id)).run();
        return reply.status(204).send(null);
      },
    );
  };
