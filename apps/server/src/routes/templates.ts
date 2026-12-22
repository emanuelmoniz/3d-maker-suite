import {
  apiErrorSchema,
  documentTemplateInputSchema,
  documentTemplatePatchSchema,
  documentTemplateRowSchema,
  documentTemplatesFileSchema,
  documentTemplatesImportSchema,
  emailTemplateInputSchema,
  emailTemplatePatchSchema,
  emailTemplateRowSchema,
  emailTemplatesFileSchema,
  emailTemplatesImportSchema,
  templatesImportResultSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { createBackup } from "../backup/backup.ts";
import { importTemplates, templatesFile } from "../lib/templateFiles.ts";
import { documentTemplateStore, emailTemplateStore, type TemplateStore } from "../lib/templates.ts";

// `/api/document-templates` and `/api/email-templates` (6.5.0 Step 2): each change saves on its
// own. Rights in lib/auth.ts; the rules in lib/templates.ts.

const params = z.object({ id: z.string().min(1).max(64) });
const errors = { 404: apiErrorSchema, 409: apiErrorSchema };

const templateRoutes =
  (
    db: Db,
    store: TemplateStore,
    row: z.ZodType,
    input: z.ZodType,
    patch: z.ZodType,
    file: {
      kind: "email-templates" | "document-templates";
      schema: z.ZodType;
      importBody: z.ZodType;
      dataDir: string;
    },
  ): FastifyPluginAsyncZod =>
  async (app) => {
    app.get("/", { schema: { response: { 200: z.array(row) } } }, async () => store.list());

    app.post(
      "/",
      { schema: { body: input, response: { 201: row, ...errors } } },
      async (req, reply) => reply.status(201).send(store.create(req.body as never)),
    );

    // One .json file with every template and its pictures (6.7.0 Step 4).
    app.get("/export", { schema: { response: { 200: file.schema } } }, async (_req, reply) =>
      reply
        .header("content-disposition", `attachment; filename="${file.kind}.json"`)
        .send(templatesFile(file.kind, store.list(), file.dataDir)),
    );

    // A file exported above, imported with a choice per template (6.7.0 Step 4b): a backup first,
    // then one transaction for the writes. The pictures are saved by the import itself.
    app.post(
      "/import",
      {
        bodyLimit: 64 * 1024 * 1024,
        schema: {
          body: file.importBody,
          response: { 200: templatesImportResultSchema, 400: apiErrorSchema, ...errors },
        },
      },
      async (req) => {
        if (file.dataDir) await createBackup(db, file.dataDir, "auto");
        return importTemplates(store, file.dataDir, req.body as never);
      },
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

export const documentTemplatesRoutes = (db: Db, dataDir: string) =>
  templateRoutes(
    db,
    documentTemplateStore(db),
    documentTemplateRowSchema,
    documentTemplateInputSchema,
    documentTemplatePatchSchema,
    {
      kind: "document-templates",
      schema: documentTemplatesFileSchema,
      importBody: documentTemplatesImportSchema,
      dataDir,
    },
  );

export const emailTemplatesRoutes = (db: Db, dataDir: string) =>
  templateRoutes(
    db,
    emailTemplateStore(db),
    emailTemplateRowSchema,
    emailTemplateInputSchema,
    emailTemplatePatchSchema,
    {
      kind: "email-templates",
      schema: emailTemplatesFileSchema,
      importBody: emailTemplatesImportSchema,
      dataDir,
    },
  );
