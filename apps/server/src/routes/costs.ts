import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parse3mf, read3mfEntry } from "@3d-maker-suite/3mf";
import {
  apiErrorSchema,
  archivedFilter,
  costContextSchema,
  documentPreviewInputSchema,
  documentPreviewResultSchema,
  type IntegrationAdapter,
  listQuery,
  newQuoteStatus,
  type Page,
  type ProjectModel,
  pageOf,
  projectMetaSchema,
  QUOTE_UPLOAD_PREFIX,
  type Quote,
  type QuoteSlice,
  quoteDocumentInputSchema,
  quoteFilters,
  quoteInputSchema,
  quotePatchSchema,
  quoteSchema,
  quoteSliceInputSchema,
  quoteSliceSchema,
  quoteSortFields,
  quoteStatusOnDateChange,
  quoteUploadSchema,
  type SliceResultInfo,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { presetLibrary } from "../integrations/capabilities.ts";
import { presetsChanged, presetsSeq } from "../integrations/presetLibrary.ts";
import { archivedAtOf, archivedWhere, canReference, canReferenceProject } from "../lib/archive.ts";
import { projectVisible, type Rights } from "../lib/auth.ts";
import { projectLabel, quoteLabel } from "../lib/catalog.ts";
import { costContext } from "../lib/cost.ts";
import { deleteItem } from "../lib/dependents.ts";
import { withEntities } from "../lib/entityFilter.ts";
import { listPage, taggedWith } from "../lib/list.ts";
import {
  quoteDocumentModel,
  renderQuoteDocument,
  renderQuotePdf,
  sampleDocumentModel,
  saveQuoteDoc,
} from "../lib/quoteDocument.ts";
import {
  earnedStatusOf,
  loadQuote,
  nextQuoteNumber,
  outdatedProjects,
  quoteDocPath,
  quoteFileName,
  quoteProjectIdsOf,
  quoteToday,
  quoteYear,
  setQuoteProjects,
  setQuoteStatus,
  withProjectDetails,
  withVisibleDetails,
} from "../lib/quotes.ts";
import { projectFile } from "../projects/rootFs.ts";
import {
  plateResolver,
  type SliceQueue,
  slicedWithOther,
  sliceErrorText,
  slicePlate,
  slicerResolver,
} from "../projects/sliceQueue.ts";

const { quotes, quoteProjects, projects, clients, projectSlicePlates } = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };
/** Uploaded 3MFs, by sha256, in the data folder (backed up with it). */
export const QUOTE_FILES = "quote-files";
const UPLOAD_MAX_BYTES = 256 * 1024 * 1024;
const uploadId = z.string().regex(/^[0-9a-f]{64}$/);
// ponytail: slices of quote plates live in memory (the quote keeps its results once saved);
// the oldest go past this many. A table if they should survive a restart.
const SLICES_KEPT = 500;
const pdfReply = (reply: FastifyReply, name: string) =>
  reply
    .type("application/pdf")
    .header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);

export const costsRoutes =
  (
    db: Db,
    dataDir: string,
    adapters: IntegrationAdapter[],
    queue: SliceQueue,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    const uploadPath = (id: string) => join(dataDir, QUOTE_FILES, `${id}.3mf`);
    // Content-addressed, so a parsed upload never changes.
    const uploads = new Map<string, ProjectModel>();
    const uploadModel = async (id: string) => {
      if (!uploads.has(id) && existsSync(uploadPath(id)))
        uploads.set(id, {
          file: `${QUOTE_UPLOAD_PREFIX}${id}`,
          ...(await parse3mf(uploadPath(id))),
        });
      return uploads.get(id);
    };
    const sliced = new Map<string, { result: SliceResultInfo | null; error: string | null }>();
    const get = (id: string) => {
      const q = loadQuote(db, id);
      if (!q) throw new HttpError(404, "not_found", "Quote not found");
      return q;
    };
    /** A quote as `user` reads it: no saved details of a project hidden from them. */
    const read = (id: string, user: Rights | undefined) =>
      withVisibleDetails(db, user, [get(id)])[0] as Quote;
    /** A project the quote already has stays allowed, even if archived or hidden since. */
    const checkProjects = (user: Rights | undefined, ids?: string[], was: string[] = []) => {
      if (ids?.some((id) => !was.includes(id) && !canReferenceProject(db, user, id)))
        throw new HttpError(400, "invalid_project", "Project not found");
    };
    const checkClient = (clientId?: string | null, was?: string | null) => {
      if (clientId && !canReference(db, clients, clientId, was))
        throw new HttpError(400, "invalid_client", "Client not found");
    };

    app.get("/context", { schema: { response: { 200: costContextSchema } } }, async () =>
      costContext(db),
    );

    app.addContentTypeParser(
      "application/octet-stream",
      { parseAs: "buffer", bodyLimit: UPLOAD_MAX_BYTES },
      (_req, body, done) => done(null, body),
    );

    // A 3MF for the calculator, outside any project. Stored once per content.
    app.post(
      "/files",
      {
        schema: {
          querystring: z.object({ name: z.string().min(1) }),
          response: { 201: quoteUploadSchema, 400: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { name } = req.query;
        if (!name.toLowerCase().endsWith(".3mf") || !Buffer.isBuffer(req.body) || !req.body.length)
          throw new HttpError(400, "invalid_file", "Send a .3mf file");
        const id = createHash("sha256").update(req.body).digest("hex");
        await mkdir(join(dataDir, QUOTE_FILES), { recursive: true });
        if (!existsSync(uploadPath(id))) await writeFile(uploadPath(id), req.body);
        const model = await uploadModel(id).catch(() => undefined);
        if (!model) throw new HttpError(400, "invalid_file", "Not a readable 3MF");
        return reply.status(201).send({ id, name, model });
      },
    );

    // A plate preview inside an uploaded 3MF.
    app.get(
      "/files/:id",
      {
        schema: {
          params: z.object({ id: uploadId }),
          querystring: z.object({ entry: z.string() }),
        },
      },
      async (req, reply) => {
        const model = await uploadModel(req.params.id).catch(() => undefined);
        if (!model?.plates.some((p) => p.thumbnail === req.query.entry))
          throw new HttpError(404, "not_found", "File not found");
        const png = await read3mfEntry(uploadPath(req.params.id), req.query.entry);
        if (!png) throw new HttpError(404, "not_found", "File not found");
        return reply.type("image/png").send(png);
      },
    );

    // Slices of the calculator's plates (a project's or uploaded): reported, and queued on `run`.
    app.post(
      "/slice",
      {
        schema: {
          body: quoteSliceInputSchema,
          response: { 200: quoteSliceSchema, 400: apiErrorSchema },
        },
      },
      async (req): Promise<QuoteSlice> => {
        const { plates, run } = req.body;
        // Slices waiting for their worker try it again.
        if (run) queue.wake();
        // Each plate is found in its own project (6.4.0 Step 20), or among the uploads.
        const ids = [...new Set(plates.flatMap((p) => (p.projectId ? [p.projectId] : [])))];
        // Only projects this user sees (ADR-0014): a hidden one is "not found".
        const rows = ids.length
          ? db
              .select()
              .from(projects)
              .where(and(inArray(projects.id, ids), projectVisible(req.user)))
              .all()
          : [];
        if (rows.length < ids.length)
          throw new HttpError(400, "invalid_project", "Project not found");
        const byId = new Map(
          rows.map((r) => [r.id, { project: r, meta: projectMetaSchema.parse(r.meta ?? {}) }]),
        );
        const resolve = plateResolver(db);
        const slicerOf = slicerResolver(db, adapters);
        const fallback = slicerOf()?.row.id;
        const out: QuoteSlice["plates"] = [];
        for (const p of plates) {
          // Only uploads and files the scanner listed; nothing the client invents is read.
          const upload = p.file.startsWith(QUOTE_UPLOAD_PREFIX)
            ? uploadId.safeParse(p.file.slice(QUOTE_UPLOAD_PREFIX.length)).data
            : undefined;
          const { project, meta } = (!upload && p.projectId && byId.get(p.projectId)) || {};
          const model = upload
            ? await uploadModel(upload).catch(() => undefined)
            : meta?.models.find((m) => m.file === p.file);
          const abs = !model
            ? null
            : upload
              ? uploadPath(upload)
              : project
                ? await projectFile(db, project, p.file)
                : null;
          const s = abs && (await stat(abs).catch(() => null));
          if (!abs || !s || !model?.plates.some((x) => x.index === p.plate))
            throw new HttpError(400, "invalid_reference", `Unknown plate ${p.plate} of ${p.file}`);
          // Same file (size, mtime) and the same printer, presets and slicer once resolved: same slice.
          const slicers = [p.slicerIntegrationId, project?.slicerIntegrationId];
          const found = slicerOf(slicers);
          const slicer = found?.row;
          const { printer, machine, fromFile, presetId } = resolve(
            p,
            model,
            found && presetLibrary(found.adapter),
          );
          const machineId = fromFile ? null : (machine?.id ?? null);
          const key = `quote:${JSON.stringify([abs, s.size, s.mtimeMs, p.plate, printer?.id ?? null, machineId, presetId, p.filaments, slicer?.id ?? null, slicer?.slicerVersion ?? null, presetsSeq(db)])}`;
          // The project's own slice when it sliced exactly this: the slicer's time estimate moves by
          // a few seconds between runs of the same input, so slicing again would not match it.
          const own =
            project && !upload
              ? db
                  .select()
                  .from(projectSlicePlates)
                  .where(
                    and(
                      eq(projectSlicePlates.projectId, project.id),
                      eq(projectSlicePlates.file, p.file),
                      eq(projectSlicePlates.plate, p.plate),
                    ),
                  )
                  .get()
              : undefined;
          const ownResult =
            own?.slicedAt &&
            own.printTimeSeconds != null &&
            own.weightGrams != null &&
            own.fileSize === s.size &&
            own.fileMtimeMs === s.mtimeMs &&
            own.printerId === (printer?.id ?? null) &&
            own.machinePresetId === p.machinePresetId &&
            own.slicedProcessPresetId === presetId &&
            !slicedWithOther(own, slicer, fallback) &&
            !presetsChanged(db)(own) &&
            JSON.stringify(own.filaments) === JSON.stringify(p.filaments)
              ? {
                  printTimeSeconds: own.printTimeSeconds,
                  weightGrams: own.weightGrams,
                  filaments: own.slicedFilaments ?? [],
                  slicedAt: own.slicedAt,
                }
              : null;
          if (ownResult) sliced.set(key, { result: ownResult, error: null });
          let done = sliced.get(key);
          // Run: slices what has no result yet, failed ones again.
          if (run && !done?.result) {
            sliced.delete(key);
            done = undefined;
            queue.add([
              {
                key,
                async run(signal) {
                  let entry: { result: SliceResultInfo | null; error: string | null };
                  try {
                    const { result } = await slicePlate(
                      db,
                      adapters,
                      { ...p, abs, model, slicers },
                      signal,
                    );
                    entry = {
                      result: {
                        printTimeSeconds: result.printTimeSeconds,
                        weightGrams: result.weightGrams,
                        filaments: result.filaments,
                        slicedAt: new Date().toISOString(),
                      },
                      error: null,
                    };
                  } catch (e) {
                    entry = { result: null, error: sliceErrorText(e, app.log, { file: p.file }) };
                  }
                  sliced.set(key, entry);
                  if (sliced.size > SLICES_KEPT)
                    sliced.delete(sliced.keys().next().value as string);
                },
              },
            ]);
          }
          out.push({
            projectId: upload ? null : p.projectId,
            file: p.file,
            plate: p.plate,
            job: queue.state(key),
            result: done?.result ?? null,
            error: done?.error ?? null,
          });
        }
        return { canSlice: !!fallback, plates: out };
      },
    );

    app.get(
      "/quotes",
      {
        schema: {
          querystring: listQuery(quoteSortFields, { archived: archivedFilter }, quoteFilters),
          response: { 200: pageOf(quoteSchema) },
        },
      },
      async (req) => {
        const q = withEntities(db, req.user, req.query, {
          clientId: "client",
          projectId: "project",
          tagId: "tag",
        });
        const page = listPage(db, quotes, q, {
          sort: {
            // "2026/1": by year, then by number in the year.
            name: sql`${quotes.year} * 100000 + ${quotes.number}`,
            client: sql`(SELECT ${clients.name} FROM ${clients} WHERE ${clients.id} = ${quotes.clientId})`,
            // Its first project by name, among those the user may see.
            project: sql`(SELECT min(${projectLabel}) FROM ${quoteProjects} JOIN ${projects} ON ${projects.id} = ${quoteProjects.projectId} WHERE ${quoteProjects.quoteId} = ${quotes.id} AND ${projectVisible(req.user)})`,
            quantity: sql`json_extract(${quotes.quote}, '$.quantity')`,
            total: sql`json_extract(${quotes.quote}, '$.total')`,
            createdAt: quotes.createdAt,
            // In the order the statuses are listed (`QUOTE_STATUSES`), not by name.
            status: sql`CASE ${quotes.status} WHEN 'open' THEN 0 WHEN 'sent' THEN 1 WHEN 'accepted' THEN 2 WHEN 'canceled' THEN 3 ELSE 4 END`,
          },
          defaultSort: "-name",
          filters: {
            name: quoteLabel,
            clientId: quotes.clientId,
            createdAt: quotes.createdAt,
            status: quotes.status,
          },
          where: [
            archivedWhere(quotes.archivedAt, q.archived),
            taggedWith(db, "quote", quotes.id, q.tagId),
            q.projectId &&
              inArray(
                quotes.id,
                db
                  .select({ id: quoteProjects.quoteId })
                  .from(quoteProjects)
                  .where(inArray(quoteProjects.projectId, q.projectId)),
              ),
          ],
        });
        const projectIds = quoteProjectIdsOf(
          db,
          page.items.map((q) => q.id),
        );
        const items = page.items.map((q) => ({ ...q, projectIds: projectIds(q.id) }) as Quote);
        // Outdated only while the quote holds (6.5.0 Step 6b): today on or before Valid until.
        const today = quoteToday();
        const outdated = outdatedProjects(
          db,
          items.filter((q) => q.validUntil && q.validUntil >= today),
        );
        return {
          ...page,
          items: withVisibleDetails(
            db,
            req.user,
            items.map((q) => ({ ...q, outdated: outdated.get(q.id) ?? [] })),
          ),
        } as Page<Quote>;
      },
    );

    app.post(
      "/quotes",
      {
        schema: {
          body: quoteInputSchema,
          response: { 201: quoteSchema, 400: apiErrorSchema, 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { projectIds, ...fields } = req.body;
        checkProjects(req.user, projectIds);
        checkClient(fields.clientId);
        const year = quoteYear();
        const id = db.transaction((tx) => {
          const row = tx
            .insert(quotes)
            .values({
              ...fields,
              // Set by hand, else Open (Expired past its date) (6.5.0 Step 6c).
              status: fields.status ?? newQuoteStatus(fields.validUntil ?? null, quoteToday()),
              statusAt: new Date().toISOString(),
              quote: withProjectDetails(tx, fields.quote, projectIds),
              year,
              number: nextQuoteNumber(year),
            })
            .returning()
            .get();
          setQuoteProjects(tx, row.id, projectIds);
          return row.id;
        });
        return reply.status(201).send(read(id, req.user));
      },
    );

    app.get(
      "/quotes/:id",
      { schema: { params, response: { 200: quoteSchema, ...notFound } } },
      async (req) => read(req.params.id, req.user),
    );

    app.patch(
      "/quotes/:id",
      {
        schema: {
          params,
          body: quotePatchSchema,
          response: { 200: quoteSchema, 400: apiErrorSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const cur = get(req.params.id);
        const { archived, projectIds, status, ...fields } = req.body;
        checkProjects(req.user, projectIds, cur.projectIds);
        checkClient(fields.clientId, cur.clientId);
        // A change to what the quote says makes its document stale (`updatedAt` after
        // `documentAt`), projects too; archiving and the status alone don't.
        const changed = Object.keys(fields).length > 0 || projectIds !== undefined;
        // The status (6.5.0 Step 6c): set by hand wins; else a new Valid until may move it.
        const nextStatus =
          status ??
          (fields.validUntil !== undefined && fields.validUntil !== cur.validUntil
            ? quoteStatusOnDateChange(cur.status, fields.validUntil, quoteToday(), () =>
                earnedStatusOf(db, cur.id),
              )
            : cur.status);
        db.transaction((tx) => {
          if (changed || archived !== undefined)
            tx.update(quotes)
              .set({
                ...fields,
                // A new price carries the projects as they are now (6.5.0 Step 6).
                ...(fields.quote && {
                  quote: withProjectDetails(
                    tx,
                    fields.quote,
                    projectIds ?? cur.projectIds,
                    cur.quote.details ?? {},
                  ),
                }),
                archivedAt: archivedAtOf(archived),
                updatedAt: changed ? new Date().toISOString() : sql`${quotes.updatedAt}`,
              })
              .where(eq(quotes.id, req.params.id))
              .run();
          if (projectIds) setQuoteProjects(tx, req.params.id, projectIds);
          if (nextStatus !== cur.status) setQuoteStatus(tx, req.params.id, nextStatus);
        });
        return read(req.params.id, req.user);
      },
    );

    // The quote document (6.4.0 Step 22): made from the saved quote, kept until the next one.
    app.post(
      "/quotes/:id/document",
      {
        schema: {
          params,
          body: quoteDocumentInputSchema,
          response: { 200: quoteSchema, ...notFound },
        },
      },
      async (req) => {
        // Taken first: a save while it renders leaves the document stale, as it should.
        const at = new Date().toISOString();
        const q = get(req.params.id);
        const model = quoteDocumentModel(db, dataDir, q, req.body.labels, req.user?.id);
        await saveQuoteDoc(dataDir, q.id, await renderQuotePdf(model, (w) => req.log.warn(w)));
        db.update(quotes)
          .set({ documentAt: at, updatedAt: sql`${quotes.updatedAt}` })
          .where(eq(quotes.id, q.id))
          .run();
        return read(q.id, req.user);
      },
    );

    // A document template's preview (6.4.0 Step 22a): the unsaved template on sample data, through
    // the same renderer; nothing is kept. Quotes Manage, like the templates (auth `RULES`). Since
    // 6.5.0 Step 8 it answers JSON: the PDF and where each section was drawn, for the editor.
    app.post(
      "/document-templates/preview",
      {
        schema: {
          body: documentPreviewInputSchema,
          response: { 200: documentPreviewResultSchema },
        },
      },
      async (req, reply) => {
        const model = sampleDocumentModel(db, dataDir, req.body, req.user?.id);
        const { pdf, boxes, page, window } = await renderQuoteDocument(model, (w) =>
          req.log.warn(w),
        );
        reply.header("cache-control", "no-store");
        return { pdf: pdf.toString("base64"), page, window, boxes };
      },
    );

    app.get(
      "/quotes/:id/document",
      { schema: { params, response: notFound } },
      async (req, reply) => {
        const q = get(req.params.id);
        const file = quoteDocPath(dataDir, q.id);
        if (!q.documentAt || !existsSync(file))
          throw new HttpError(404, "document_missing", "The quote has no document");
        return pdfReply(reply, quoteFileName(q)).send(createReadStream(file));
      },
    );

    app.delete(
      "/quotes/:id",
      { schema: { params, response: { 204: z.null(), 409: apiErrorSchema, ...notFound } } },
      async (req, reply) => {
        get(req.params.id);
        deleteItem(db, "quotes", req.params.id, { user: req.user, dataDir });
        return reply.status(204).send(null);
      },
    );
  };
