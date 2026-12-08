import {
  apiErrorSchema,
  documentTemplateInputSchema,
  documentTemplatePatchSchema,
  documentTemplateRowSchema,
  emailTemplateInputSchema,
  emailTemplatePatchSchema,
  emailTemplateRowSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { documentTemplateStore, emailTemplateStore, type TemplateStore } from "../lib/templates.ts";

// `/api/document-templates` and `/api/email-templates` (6.5.0 Step 2): each change saves on its
// own. Rights in lib/auth.ts; the rules in lib/templates.ts.

const params = z.object({ id: z.string().min(1).max(64) });
const errors = { 404: apiErrorSchema, 409: apiErrorSchema };

const templateRoutes =
  (
    store: TemplateStore,
    row: z.ZodType,
    input: z.ZodType,
    patch: z.ZodType,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    app.get("/", { schema: { response: { 200: z.array(row) } } }, async () => store.list());

    app.post(
      "/",
      { schema: { body: input, response: { 201: row, ...errors } } },
      async (req, reply) => reply.status(201).send(store.create(req.body as never)),
    );

    app.get("/:id", { schema: { params, response: { 200: row, ...errors } } }, async (req) =>
      store.get(req.params.id),
    );

    app.patch(
      "/:id",
      { schema: { params, body: patch, response: { 200: row, ...errors } } },
      async (req) => store.patch(req.params.id, req.body as never),
    );

    app.post(
      "/:id/default",
      { schema: { params, response: { 200: row, ...errors } } },
      async (req) => store.makeDefault(req.params.id),
    );

    app.post("/:id/reset", { schema: { params, response: { 200: row, ...errors } } }, async (req) =>
      store.reset(req.params.id),
    );

    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), ...errors } } },
      async (req, reply) => {
        store.remove(req.params.id);
        return reply.status(204).send(null);
      },
    );
  };

export const documentTemplatesRoutes = (db: Db) =>
  templateRoutes(
    documentTemplateStore(db),
    documentTemplateRowSchema,
    documentTemplateInputSchema,
    documentTemplatePatchSchema,
  );

export const emailTemplatesRoutes = (db: Db) =>
  templateRoutes(
    emailTemplateStore(db),
    emailTemplateRowSchema,
    emailTemplateInputSchema,
    emailTemplatePatchSchema,
  );
