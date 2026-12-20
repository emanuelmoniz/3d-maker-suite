import {
  apiErrorSchema,
  quoteSendInfoSchema,
  quoteSendInputSchema,
  quoteSendSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { quoteSendInfo, quoteSendsOf, sendQuote } from "../lib/quoteSend.ts";
import { loadQuote } from "../lib/quotes.ts";

const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

/**
 * Sending a quote by email (6.4.0 Step 23), under `/api/costs` beside the quotes: reading needs
 * Quotes read, sending Quotes write (auth `RULES`). Apart from them as only these need the key
 * the SMTP password is stored with.
 */
export const quoteSendRoutes =
  (db: Db, dataDir: string, key: Buffer): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string) => {
      const q = loadQuote(db, id);
      if (!q) throw new HttpError(404, "not_found", "Quote not found");
      return q;
    };

    app.get(
      "/quotes/:id/send",
      { schema: { params, response: { 200: quoteSendInfoSchema, ...notFound } } },
      async (req) => quoteSendInfo(db, key, get(req.params.id), req.user?.id),
    );

    app.post(
      "/quotes/:id/send",
      {
        schema: {
          params,
          body: quoteSendInputSchema,
          response: {
            201: quoteSendSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            502: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req, reply) => {
        const q = get(req.params.id);
        const sent = await sendQuote(db, key, dataDir, q, req.body, req.user?.id, req.log);
        return reply.status(201).send(sent);
      },
    );

    app.get(
      "/quotes/:id/sends",
      { schema: { params, response: { 200: z.array(quoteSendSchema), ...notFound } } },
      async (req) => quoteSendsOf(db, get(req.params.id).id),
    );
  };
