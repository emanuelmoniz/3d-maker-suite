import {
  apiErrorSchema,
  orderSendInfoSchema,
  orderSendInputSchema,
  sentEmailSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import {
  assertSendableStatus,
  loadOrder,
  orderSendInfo,
  sendOrderEmail,
} from "../lib/orderSend.ts";

const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

/**
 * Sending an order's email, one per status (6.6.0 Step 28b), under `/api/orders` beside the orders:
 * reading needs Orders read, sending Orders write (auth `RULES`). Apart from them as only these
 * need the key the SMTP password is stored with. A send changes nothing on the order.
 */
export const orderSendRoutes =
  (db: Db, dataDir: string, key: Buffer): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string) => {
      const o = loadOrder(db, id);
      if (!o) throw new HttpError(404, "not_found", "Order not found");
      return o;
    };

    app.get(
      "/:id/send",
      {
        schema: {
          params,
          querystring: z.object({ status: z.string().min(1).optional() }),
          response: { 200: orderSendInfoSchema, 400: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const o = get(req.params.id);
        const status = req.query.status ?? o.status;
        assertSendableStatus(db, o, status);
        return orderSendInfo(db, key, o, status, req.user?.id);
      },
    );

    app.post(
      "/:id/send",
      {
        schema: {
          params,
          body: orderSendInputSchema,
          response: {
            201: sentEmailSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            502: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req, reply) => {
        const o = get(req.params.id);
        const sent = await sendOrderEmail(db, key, dataDir, o, req.body, req.user?.id, req.log);
        return reply.status(201).send(sent);
      },
    );
  };
