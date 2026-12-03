import type { ServerResponse } from "node:http";
import {
  apiErrorSchema,
  IntegrationError,
  type PrinterStatus,
  printerStatusSchema,
} from "@3d-maker-suite/core";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import type { PrinterStatusRunner } from "../integrations/printerStatus.ts";

/** A comment line now and then, so a proxy doesn't close a stream that has nothing to say. */
const KEEP_ALIVE_MS = 25_000;

/**
 * What each printer is doing now (ADR-0015), read with `printers` read (ADR-0012): the list, and
 * the same list again over SSE whenever a printer's status changes. `POST /:printerId/read` has
 * one report again now, with the Load spools right (ADR-0016).
 */
export const printerStatusRoutes =
  (status: PrinterStatusRunner): FastifyPluginAsyncZod =>
  async (app) => {
    const open = new Set<ServerResponse>();
    // preClose, not onClose: Fastify runs onClose only after in-flight requests end, and these
    // streams never do, so a page left open held up every restart and update (6.3.0 Step 9).
    app.addHook("preClose", async () => {
      for (const res of open) res.end();
    });

    app.get("/", { schema: { response: { 200: z.array(printerStatusSchema) } } }, async () =>
      status.all(),
    );

    app.post(
      "/:printerId/read",
      {
        schema: {
          params: z.object({ printerId: z.uuid() }),
          response: { 204: z.null(), 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        let can: boolean;
        try {
          can = await status.readNow(req.params.printerId);
        } catch (e) {
          if (!(e instanceof IntegrationError)) throw e;
          if (e.code === "busy")
            throw new HttpError(409, "printer_busy", "The printer takes no more connections");
          throw e.code === "unreachable"
            ? new HttpError(409, "printer_offline", "The printer can't be reached")
            : new HttpError(409, "read_failed", "The printer couldn't be read");
        }
        if (!can) throw new HttpError(409, "read_unsupported", "This printer can't be read now");
        return reply.status(204).send(null);
      },
    );

    app.get("/events", async (req, reply) => {
      reply.hijack();
      const res = reply.raw;
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        "x-accel-buffering": "no",
      });
      const send = (all: PrinterStatus[]) => res.write(`data: ${JSON.stringify(all)}\n\n`);
      send(status.all());
      open.add(res);
      const off = status.subscribe(send);
      const ping = setInterval(() => res.write(": ping\n\n"), KEEP_ALIVE_MS).unref();
      req.raw.on("close", () => {
        clearInterval(ping);
        off();
        open.delete(res);
      });
    });
  };
