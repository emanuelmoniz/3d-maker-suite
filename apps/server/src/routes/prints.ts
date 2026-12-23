import {
  apiErrorSchema,
  archivedFilter,
  type BulkResult,
  bulkResultSchema,
  type FilamentReviewItem,
  filamentReviewFilters,
  filamentReviewItemSchema,
  filamentReviewSortFields,
  listQuery,
  NO_PROJECT,
  type Page,
  type PrintDetail,
  pageOf,
  printDetailSchema,
  printFilters,
  printInputSchema,
  printPatchSchema,
  printSortFields,
  type ReviewAssign,
  reviewAssignSchema,
  reviewBulkAssignSchema,
  reviewDismissSchema,
  splitUsage,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { archivedAtOf, archivedWhere, canReference, canReferenceProject } from "../lib/archive.ts";
import { projectVisible, type Rights } from "../lib/auth.ts";
import { printLabel } from "../lib/catalog.ts";
import { printCosts } from "../lib/cost.ts";
import { deleteItem } from "../lib/dependents.ts";
import { withEntities } from "../lib/entityFilter.ts";
import { columnFilter, listPage, orderBy, taggedWith } from "../lib/list.ts";
import { assertNumberFree, nextNumber } from "../lib/numbers.ts";
import { readPreferences } from "../lib/preferences.ts";
import {
  assertOpened,
  energyFor,
  estimatedDuration,
  learnTag,
  printerMachine,
  shortOf,
  syncUsages,
} from "../lib/prints.ts";
import { round, setRemaining, takeFromSpool } from "../lib/spools.ts";

const {
  machinePresets,
  orderProjects,
  orders,
  prints,
  printFilamentUsages,
  printers,
  projects,
  spools,
} = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

export const printsRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const usagesOf = (printIds: string[]) =>
      db
        .select()
        .from(printFilamentUsages)
        .where(inArray(printFilamentUsages.printId, printIds))
        .all();
    const detail = (id: string) => {
      const row = db.select().from(prints).where(eq(prints.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Print not found");
      const usages = usagesOf([id]);
      return { ...row, usages, cost: printCosts(db, [{ ...row, usages }]).get(id) } as PrintDetail;
    };

    /** A print with grams and no duration gets an estimate; a real duration replaces it later. */
    const withEstimate = (
      print: { durationSec?: number | null },
      printerId: string,
      usages: { grams: number | null }[],
    ) => {
      const grams = usages.reduce((t, u) => t + (u.grams ?? 0), 0);
      return print.durationSec || grams <= 0
        ? {}
        : {
            durationSec: estimatedDuration(db, printerId, grams),
            durationEstimated: true,
          };
    };

    const checkRefs = (
      b: {
        printerId?: string;
        projectId?: string | null;
        orderId?: string | null;
        machinePresetId?: string | null;
        failureReason?: string | null;
      },
      /** The print as it is: what it already points at stays allowed, even if archived since. */
      cur: PrintDetail | undefined,
      /** A project it doesn't have yet must be one this user sees (ADR-0014). */
      user: Rights | undefined,
    ) => {
      if (b.orderId && !b.projectId)
        throw new HttpError(400, "print_project_required", "A print in an order needs a project");
      if (b.printerId && !canReference(db, printers, b.printerId, cur?.printerId))
        throw new HttpError(400, "invalid_printer", "Printer not found");
      if (b.projectId && !canReferenceProject(db, user, b.projectId, cur?.projectId))
        throw new HttpError(400, "invalid_project", "Project not found");
      if (b.orderId && !canReference(db, orders, b.orderId, cur?.orderId))
        throw new HttpError(400, "invalid_order", "Order not found");
      if (
        b.machinePresetId &&
        !canReference(db, machinePresets, b.machinePresetId, cur?.machinePresetId)
      )
        throw new HttpError(400, "invalid_machine_preset", "Machine preset not found");
      if (
        b.failureReason &&
        b.failureReason !== cur?.failureReason &&
        !readPreferences(db).failureReasons.includes(b.failureReason)
      )
        throw new HttpError(
          400,
          "invalid_failure_reason",
          `Unknown failure reason "${b.failureReason}"`,
        );
    };

    /** A print's project becomes one of its order's projects, if it wasn't already. */
    const joinOrder = (
      tx: Pick<Db, "insert">,
      p: { orderId?: string | null; projectId?: string | null },
    ) => {
      if (p.orderId && p.projectId)
        tx.insert(orderProjects)
          .values({ orderId: p.orderId, projectId: p.projectId })
          .onConflictDoNothing()
          .run();
    };

    // Imported filament without a spool: assign one (books the ledger) or dismiss it.
    const waiting = and(
      isNull(printFilamentUsages.spoolId),
      eq(printFilamentUsages.dismissed, false),
    );
    /**
     * One waiting slot onto spools, through the ledger: the only place a suggestion turns into a
     * charge. `grams` are the slot's as a person corrected them. Every spool but the last gives all
     * it holds and goes empty; `force` corrects the last spool's weight up to its share first
     * (Step 10). Throws the refusal the single assign gives.
     */
    const assignOne = (usageId: string, body: ReviewAssign) => {
      const row = db
        .select({ usage: printFilamentUsages, title: prints.title, startedAt: prints.startedAt })
        .from(printFilamentUsages)
        .innerJoin(prints, eq(prints.id, printFilamentUsages.printId))
        .where(and(eq(printFilamentUsages.id, usageId), waiting))
        .get();
      if (!row) throw new HttpError(404, "not_found", "Nothing to review here");
      db.transaction((tx) => {
        const chain = [body.spoolId, ...(body.nextSpoolIds ?? [])].map((spoolId) => {
          const spool = tx.select().from(spools).where(eq(spools.id, spoolId)).get();
          if (!spool || spool.archivedAt)
            throw new HttpError(400, "invalid_spool", "Spool not found");
          return spool;
        });
        const take = body.grams ?? row.usage.grams;
        // Unknown grams are never charged as 0 g: a person types them (Step 8h).
        if (take == null) throw new HttpError(400, "grams_required", "Type the grams used first");
        for (const spool of chain) assertOpened(spool, row.startedAt);
        // Every check before the first write, so a refusal books nothing.
        const plan = splitUsage(
          take,
          chain.map((spool) => ({ id: spool.id, remainingGrams: spool.remainingGrams })),
        );
        const last = chain.at(-1);
        const lastPart = plan.parts.at(-1);
        if (!last || !lastPart) throw new HttpError(400, "invalid_spool", "Spool not found");
        if (plan.unknown)
          throw new HttpError(
            400,
            "split_weight_unknown",
            "A spool whose weight isn't known can't give all it holds",
          );
        if (plan.coveredBy)
          throw new HttpError(
            400,
            "split_not_needed",
            "A spool before the last one already holds the rest",
          );
        if (plan.short > 0 && !body.force) throw shortOf(tx, last.id, row.title, lastPart.grams);
        // Every spool but the last gives all it holds: empty at 0 g (Step 10).
        for (const spool of chain.slice(0, -1)) {
          if (spool.remainingGrams != null && spool.remainingGrams > 0)
            setRemaining(tx, spool.id, "print", 0, row.title);
          else tx.update(spools).set({ status: "empty" }).where(eq(spools.id, spool.id)).run();
        }
        // The last takes the rest; `force` corrects its weight up to its share first.
        if (plan.short > 0) setRemaining(tx, last.id, "correction", lastPart.grams, row.title);
        if (!takeFromSpool(tx, last.id, lastPart.grams, row.title))
          throw shortOf(tx, last.id, row.title, lastPart.grams);
        if (body.keepInUse && last.remainingGrams != null) {
          const after = tx.select().from(spools).where(eq(spools.id, last.id)).get();
          if (after?.remainingGrams != null && round(after.remainingGrams) <= 0)
            tx.update(spools).set({ status: "in_use" }).where(eq(spools.id, last.id)).run();
        }
        // One usage row per spool that gave grams, sharing the slot; the tag stays on the first.
        const parts = plan.parts.filter((part) => part.grams > 0);
        const first = parts[0];
        if (!first) throw new HttpError(400, "invalid_spool", "Spool not found");
        // Grams a person typed are theirs: no longer the source's, nor an estimate.
        const typed = take !== row.usage.grams;
        tx.update(printFilamentUsages)
          .set({
            spoolId: first.spoolId,
            suggestedSpoolId: null,
            // A split gives the row its own part's grams.
            ...(typed || parts.length > 1
              ? {
                  grams: parts.length > 1 ? first.grams : take,
                  ...(typed && { gramsSource: null, gramsEstimated: false }),
                }
              : {}),
          })
          .where(eq(printFilamentUsages.id, row.usage.id))
          .run();
        for (const part of parts.slice(1))
          tx.insert(printFilamentUsages)
            .values({
              printId: row.usage.printId,
              spoolId: part.spoolId,
              grams: part.grams,
              slot: row.usage.slot,
              material: row.usage.material,
              colorHex: row.usage.colorHex,
              gramsSource: typed ? null : row.usage.gramsSource,
              gramsEstimated: typed ? false : row.usage.gramsEstimated,
              rfid: null,
              sourceSpool: row.usage.sourceSpool,
              presetCode: row.usage.presetCode,
              chargedAtSource: row.usage.chargedAtSource,
            })
            .run();
        if (row.usage.rfid) learnTag(tx, first.spoolId, row.usage.rfid);
      });
    };

    app.get(
      "/filament-review",
      {
        schema: {
          querystring: listQuery(filamentReviewSortFields, {}, filamentReviewFilters),
          response: { 200: pageOf(filamentReviewItemSchema) },
        },
      },
      async (req): Promise<Page<FilamentReviewItem>> => {
        const { page, pageSize, sort = "-startedAt", ...f } = req.query;
        const where = and(
          waiting,
          columnFilter(prints.title, f.printTitle),
          columnFilter(prints.startedAt, f.startedAt),
          columnFilter(printFilamentUsages.material, f.material),
          columnFilter(printFilamentUsages.grams, f.grams),
        );
        const items = db
          .select({
            usageId: printFilamentUsages.id,
            printId: prints.id,
            printNumber: prints.number,
            printTitle: prints.title,
            startedAt: prints.startedAt,
            archivedAt: prints.archivedAt,
            slot: printFilamentUsages.slot,
            grams: printFilamentUsages.grams,
            material: printFilamentUsages.material,
            colorHex: printFilamentUsages.colorHex,
            gramsEstimated: printFilamentUsages.gramsEstimated,
            // Only while it can be assigned: an archived spool is no suggestion.
            suggestedSpoolId: spools.id,
          })
          .from(printFilamentUsages)
          .innerJoin(prints, eq(prints.id, printFilamentUsages.printId))
          .leftJoin(
            spools,
            and(eq(spools.id, printFilamentUsages.suggestedSpoolId), isNull(spools.archivedAt)),
          )
          .where(where)
          .orderBy(
            orderBy(
              {
                startedAt: prints.startedAt,
                grams: printFilamentUsages.grams,
                printTitle: prints.title,
                material: printFilamentUsages.material,
              },
              sort,
            ),
            printFilamentUsages.slot,
          )
          .limit(pageSize)
          .offset((page - 1) * pageSize)
          .all() as FilamentReviewItem[];
        const total = db
          .select({ n: count() })
          .from(printFilamentUsages)
          .innerJoin(prints, eq(prints.id, printFilamentUsages.printId))
          .where(where)
          .get()?.n;
        return { items, page, pageSize, total: total ?? 0 };
      },
    );

    app.post(
      "/filament-review/:usageId/assign",
      {
        schema: {
          params: z.object({ usageId: z.uuid() }),
          body: reviewAssignSchema,
          response: { 204: z.null(), ...notFound },
        },
      },
      async (req, reply) => {
        assignOne(req.params.usageId, req.body);
        return reply.status(204).send(null);
      },
    );

    // The same assign for many rows: each in its own transaction, so one short row blocks only itself.
    app.post(
      "/filament-review/assign",
      {
        schema: {
          body: reviewBulkAssignSchema,
          response: { 200: bulkResultSchema },
        },
      },
      async (req): Promise<BulkResult> => {
        const result: BulkResult = { done: [], blocked: [] };
        for (const id of new Set(req.body.usageIds)) {
          try {
            assignOne(id, { spoolId: req.body.spoolId });
            result.done.push(id);
          } catch (e) {
            if (!(e instanceof HttpError)) throw e;
            result.blocked.push({ id, code: e.code, message: e.message });
          }
        }
        return result;
      },
    );

    // "Accept suggestions": each row onto its own suggested spool, through the single assign.
    app.post(
      "/filament-review/accept",
      { schema: { body: reviewDismissSchema, response: { 200: bulkResultSchema } } },
      async (req): Promise<BulkResult> => {
        const ids = [...new Set(req.body.usageIds)];
        const suggested = new Map(
          db
            .select({ id: printFilamentUsages.id, spoolId: printFilamentUsages.suggestedSpoolId })
            .from(printFilamentUsages)
            .where(and(inArray(printFilamentUsages.id, ids), waiting))
            .all()
            .map((u) => [u.id, u.spoolId]),
        );
        const result: BulkResult = { done: [], blocked: [] };
        for (const id of ids) {
          try {
            const spoolId = suggested.get(id);
            if (spoolId === undefined)
              throw new HttpError(404, "not_found", "Nothing to review here");
            if (!spoolId) throw new HttpError(400, "no_suggestion", "No spool is suggested for it");
            assignOne(id, { spoolId });
            result.done.push(id);
          } catch (e) {
            if (!(e instanceof HttpError)) throw e;
            result.blocked.push({ id, code: e.code, message: e.message });
          }
        }
        return result;
      },
    );

    // "Don't track this": the grams stay on the print, no spool changes.
    app.post(
      "/filament-review/dismiss",
      { schema: { body: reviewDismissSchema, response: { 204: z.null() } } },
      async (req, reply) => {
        db.update(printFilamentUsages)
          .set({ dismissed: true, suggestedSpoolId: null })
          .where(and(inArray(printFilamentUsages.id, req.body.usageIds), waiting))
          .run();
        return reply.status(204).send(null);
      },
    );

    app.get(
      "/",
      {
        schema: {
          querystring: listQuery(printSortFields, { archived: archivedFilter }, printFilters),
          response: { 200: pageOf(printDetailSchema) },
        },
      },
      async (req) => {
        const q = withEntities(db, req.user, req.query, {
          printerId: "printer",
          projectId: "project",
          tagId: "tag",
        });
        const page = listPage(db, prints, q, {
          sort: {
            startedAt: prints.startedAt,
            // "#" sorts by the number, the Print column by the name alone (6.8.0 Step 58).
            number: prints.number,
            title: sql`${prints.title} COLLATE NOCASE`,
            // By the project's number, so "no project" sorts first.
            project: sql`(select ${projects.number} from ${projects} where ${projects.id} = ${prints.projectId} and ${projectVisible(req.user)})`,
            outcome: prints.outcome,
            durationSec: prints.durationSec,
          },
          defaultSort: "-number",
          dateColumn: prints.startedAt,
          filters: {
            title: printLabel,
            number: prints.number,
            startedAt: prints.startedAt,
            printerId: prints.printerId,
            // NO_PROJECT picks the prints without one.
            projectId: sql`coalesce(${prints.projectId}, ${NO_PROJECT})`,
            orderId: prints.orderId,
            outcome: prints.outcome,
            durationSec: prints.durationSec,
          },
          where: [
            archivedWhere(prints.archivedAt, q.archived),
            taggedWith(db, "print", prints.id, q.tagId),
            q.spoolId &&
              inArray(
                prints.id,
                db
                  .select({ id: printFilamentUsages.printId })
                  .from(printFilamentUsages)
                  .where(inArray(printFilamentUsages.spoolId, q.spoolId)),
              ),
          ],
        });
        const usages = page.items.length ? usagesOf(page.items.map((p) => p.id)) : [];
        const items = page.items.map((p) => ({
          ...p,
          usages: usages.filter((u) => u.printId === p.id),
        }));
        const costs = printCosts(db, items);
        return {
          ...page,
          items: items.map((p) => ({ ...p, cost: costs.get(p.id) })),
        } as Page<PrintDetail>;
      },
    );

    app.get(
      "/estimate-duration",
      {
        schema: {
          querystring: z.object({ printerId: z.uuid(), grams: z.coerce.number().positive() }),
          response: { 200: z.object({ durationSec: z.number().int() }) },
        },
      },
      async (req) => ({
        durationSec: estimatedDuration(db, req.query.printerId, req.query.grams),
      }),
    );

    app.get(
      "/:id",
      { schema: { params, response: { 200: printDetailSchema, ...notFound } } },
      async (req) => detail(req.params.id),
    );

    app.post(
      "/",
      {
        schema: {
          body: printInputSchema,
          response: { 201: printDetailSchema, 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { usages, energyWh, ...fields } = req.body;
        checkRefs(fields, undefined, req.user);
        assertNumberFree(db, prints, "print", fields.number);
        Object.assign(fields, withEstimate(fields, fields.printerId, usages));
        const id = db.transaction((tx) => {
          const row = tx
            .insert(prints)
            .values({
              ...fields,
              machinePresetId: fields.machinePresetId ?? printerMachine(db, fields.printerId),
              number: fields.number ?? nextNumber(prints),
              ...energyFor(db, fields.printerId, fields.durationSec ?? null, energyWh),
            })
            .returning()
            .get();
          syncUsages(tx, row.id, row.title, usages);
          joinOrder(tx, row);
          return row.id;
        });
        return reply.status(201).send(detail(id));
      },
    );

    app.patch(
      "/:id",
      {
        schema: {
          params,
          body: printPatchSchema,
          response: { 200: printDetailSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const cur = detail(req.params.id);
        const { usages, removedUsages, energyWh, archived, ...fields } = req.body;
        // Archiving alone writes nothing else: the estimates below follow today's printer, and
        // the stats must not move (ADR-0018).
        if (
          archived !== undefined &&
          !usages &&
          !removedUsages &&
          energyWh === undefined &&
          !Object.keys(fields).length
        ) {
          db.update(prints)
            .set({ archivedAt: archivedAtOf(archived) })
            .where(eq(prints.id, cur.id))
            .run();
          return detail(cur.id);
        }
        checkRefs({ ...cur, ...fields }, cur, req.user);
        assertNumberFree(db, prints, "print", fields.number, cur.id);
        Object.assign(
          fields,
          withEstimate(
            { ...cur, ...fields },
            fields.printerId ?? cur.printerId,
            usages ?? cur.usages,
          ),
        );
        const merged = { ...cur, ...fields };
        db.transaction((tx) => {
          tx.update(prints)
            .set({
              ...fields,
              archivedAt: archivedAtOf(archived),
              // A duration someone typed in (or cleared) is real.
              ...(fields.durationEstimated === undefined &&
                fields.durationSec !== undefined &&
                fields.durationSec !== cur.durationSec && { durationEstimated: false }),
              failureReason: merged.outcome === "success" ? null : merged.failureReason,
              // Taking the project off by hand is on purpose: linking by title leaves it alone.
              ...(fields.projectId !== undefined &&
                fields.projectId !== cur.projectId && { noProject: fields.projectId === null }),
              // A manual value is kept unless the request replaces it; estimates follow printer/duration.
              ...(energyWh === undefined && cur.energySource === "measured"
                ? {}
                : energyFor(db, merged.printerId, merged.durationSec, energyWh)),
            })
            .where(eq(prints.id, cur.id))
            .run();
          joinOrder(tx, merged);
          if (removedUsages)
            tx.delete(printFilamentUsages)
              .where(
                and(
                  eq(printFilamentUsages.printId, cur.id),
                  isNull(printFilamentUsages.spoolId),
                  inArray(printFilamentUsages.id, removedUsages),
                ),
              )
              .run();
          if (usages) syncUsages(tx, cur.id, merged.title, usages);
          // A new start date can put the print before a spool it keeps was opened.
          else if (fields.startedAt)
            for (const u of cur.usages) {
              const spool =
                u.spoolId && tx.select().from(spools).where(eq(spools.id, u.spoolId)).get();
              if (spool) assertOpened(spool, fields.startedAt);
            }
        });
        return detail(cur.id);
      },
    );

    // Hard delete: the filament goes back to its spools through the ledger.
    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        deleteItem(db, "prints", detail(req.params.id).id, { user: req.user });
        return reply.status(204).send(null);
      },
    );
  };
