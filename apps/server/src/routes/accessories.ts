import {
  type Accessory,
  type AccessoryInstall,
  accessoryCommentSchema,
  accessoryCreateSchema,
  accessoryFilters,
  accessoryInstallSchema,
  accessoryPatchSchema,
  accessorySchema,
  accessorySortFields,
  apiErrorSchema,
  archivedFilter,
  installInputSchema,
  installPatchSchema,
  listQuery,
  type Page,
  pageOf,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { type AnyColumn, and, asc, desc, eq, getTableColumns, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import {
  alertTasks,
  archivedAtOf,
  archivedWhere,
  canReference,
  resolveItemAlerts,
} from "../lib/archive.ts";
import { accessoryLabel, printerLabel } from "../lib/catalog.ts";
import { commentRoutes } from "../lib/comments.ts";
import { deleteItem } from "../lib/dependents.ts";
import { withEntities } from "../lib/entityFilter.ts";
import { imageRoutes } from "../lib/images.ts";
import { assertPeriod } from "../lib/installs.ts";
import { listPage, taggedWith } from "../lib/list.ts";
import { accessoryUsageColumns, usageRoutes } from "../lib/maintenance.ts";
import { assertNumberFree, nextNumber } from "../lib/numbers.ts";
import { readPreferences } from "../lib/preferences.ts";

const { accessories, accessoryComments, accessoryInstalls: installs, printers } = schema;
const params = z.object({ id: z.uuid() });
const installParams = params.extend({ installId: z.uuid() });
const notFound = { 404: apiErrorSchema };

/** The printer the accessory is on now (its open install). */
// Drizzle leaves single-table columns unqualified, and a bare "id" here would be the install's.
const outerId = sql`${accessories}.${sql.identifier("id")}`;
const openInstall = (column: AnyColumn) =>
  sql<
    string | null
  >`(SELECT ${column} FROM ${installs} WHERE ${installs.accessoryId} = ${outerId} AND ${installs.removedAt} IS NULL)`;
const currentPrinter = openInstall(installs.printerId);
const usage = accessoryUsageColumns(outerId);
const withPrinter = {
  ...getTableColumns(accessories),
  printerId: currentPrinter,
  installId: openInstall(installs.id),
  installedAt: openInstall(installs.installedAt),
  ...usage,
};
const installColumns = {
  ...getTableColumns(installs),
  printerLabel: sql<string>`(SELECT ${printerLabel} FROM ${printers} WHERE ${printers.id} = ${installs.printerId})`,
};

export const accessoriesRoutes =
  (db: Db, dataDir: string): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string) => {
      const row = db.select(withPrinter).from(accessories).where(eq(accessories.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Accessory not found");
      return row as Accessory;
    };
    const checkState = (state?: string) => {
      if (state !== undefined && !readPreferences(db).printerStates.includes(state))
        throw new HttpError(400, "invalid_state", `Unknown state "${state}"`);
    };
    const archive = (id: string, archived: boolean) => {
      if (archived && get(id).printerId)
        throw new HttpError(
          409,
          "accessory_installed",
          "Remove the accessory from its printer first",
        );
      db.transaction((tx) => {
        tx.update(accessories)
          .set({ archivedAt: archivedAtOf(archived) })
          .where(eq(accessories.id, id))
          .run();
        if (archived) resolveItemAlerts(tx, alertTasks.accessory(id));
      });
    };
    const getInstall = (accessoryId: string, installId: string) => {
      const row = db
        .select()
        .from(installs)
        .where(and(eq(installs.id, installId), eq(installs.accessoryId, accessoryId)))
        .get();
      if (!row) throw new HttpError(404, "not_found", "Install record not found");
      return row;
    };
    const assertNoOverlap = (
      accessoryId: string,
      start: string,
      end: string | null,
      exceptId?: string,
    ) => assertPeriod(db, accessoryId, start, end, exceptId);
    const getFull = (installId: string) =>
      db
        .select(installColumns)
        .from(installs)
        .where(eq(installs.id, installId))
        .get() as AccessoryInstall;

    app.get(
      "/",
      {
        schema: {
          querystring: listQuery(
            accessorySortFields,
            { archived: archivedFilter },
            accessoryFilters,
          ),
          response: { 200: pageOf(accessorySchema) },
        },
      },
      async (req) => {
        const q = withEntities(db, req.user, req.query, {
          printerId: "printer",
          tagId: "tag",
        });
        return listPage(db, accessories, q, {
          select: withPrinter,
          sort: {
            // "#" sorts by the number, the name column by the name alone (6.8.0 Step 56).
            number: accessories.number,
            name: sql`${accessories.name} COLLATE NOCASE`,
            type: accessories.type,
            state: accessories.state,
            printer: sql`(SELECT ${printerLabel} FROM ${printers} WHERE ${printers.id} = ${currentPrinter})`,
            powerW: accessories.powerW,
            runtimeSec: usage.runtimeSec,
            prints: usage.prints,
            createdAt: accessories.createdAt,
          },
          defaultSort: "number",
          dateColumn: accessories.createdAt,
          filters: {
            name: accessoryLabel,
            number: accessories.number,
            type: accessories.type,
            state: accessories.state,
            printerId: currentPrinter,
            powerW: accessories.powerW,
            prints: usage.prints,
          },
          where: [
            taggedWith(db, "accessory", accessories.id, q.tagId),
            archivedWhere(accessories.archivedAt, q.archived),
          ],
        }) as Page<Accessory>;
      },
    );

    // Types already in use, for the form's suggestions.
    app.get("/types", { schema: { response: { 200: z.array(z.string()) } } }, async () =>
      db
        .selectDistinct({ type: accessories.type })
        .from(accessories)
        .orderBy(asc(accessories.type))
        .all()
        .map((r) => r.type),
    );

    app.post(
      "/",
      {
        schema: {
          body: accessoryCreateSchema,
          response: { 201: accessorySchema, 400: apiErrorSchema, 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { install, ...fields } = req.body;
        checkState(fields.state);
        assertNumberFree(db, accessories, "accessory", fields.number);
        if (install && !canReference(db, printers, install.printerId))
          throw new HttpError(400, "invalid_printer", "Unknown printer");
        // With `install` it goes on that printer at once (an Add from an alert, 6.4.0 Step 13).
        const id = db.transaction((tx) => {
          const row = tx
            .insert(accessories)
            .values({ ...fields, number: fields.number ?? nextNumber(accessories) })
            .returning()
            .get();
          if (install)
            tx.insert(installs)
              .values({ accessoryId: row.id, ...install })
              .run();
          return row.id;
        });
        return reply.status(201).send(get(id));
      },
    );

    app.get(
      "/:id",
      { schema: { params, response: { 200: accessorySchema, ...notFound } } },
      async (req) => get(req.params.id),
    );

    // `archived` archives/restores.
    app.patch(
      "/:id",
      {
        schema: {
          params,
          body: accessoryPatchSchema,
          response: { 200: accessorySchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        get(req.params.id);
        const { archived, ...fields } = req.body;
        checkState(fields.state);
        assertNumberFree(db, accessories, "accessory", fields.number, req.params.id);
        if (archived !== undefined) archive(req.params.id, archived);
        if (Object.keys(fields).length)
          db.update(accessories).set(fields).where(eq(accessories.id, req.params.id)).run();
        return get(req.params.id);
      },
    );

    // An accessory with history (installs, maintenance) can only be archived.
    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), 409: apiErrorSchema, ...notFound } } },
      async (req, reply) => {
        get(req.params.id);
        deleteItem(db, "accessories", req.params.id, { user: req.user, dataDir });
        return reply.status(204).send(null);
      },
    );

    // --- Install history, newest first. Checks and writes are synchronous, so nothing interleaves.
    app.get(
      "/:id/installs",
      { schema: { params, response: { 200: z.array(accessoryInstallSchema), ...notFound } } },
      async (req) => {
        get(req.params.id);
        return db
          .select(installColumns)
          .from(installs)
          .where(eq(installs.accessoryId, req.params.id))
          .orderBy(desc(installs.installedAt))
          .all() as AccessoryInstall[];
      },
    );

    app.post(
      "/:id/installs",
      {
        schema: {
          params,
          body: installInputSchema,
          response: {
            201: accessoryInstallSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req, reply) => {
        if (get(req.params.id).archivedAt)
          throw new HttpError(409, "accessory_archived", "Restore the accessory first");
        const { printerId, installedAt, removedAt = null, move } = req.body;
        if (!canReference(db, printers, printerId))
          throw new HttpError(400, "invalid_printer", "Unknown printer");
        // A move ends the install it has on the day the new one starts (6.4.0 Step 13).
        const id = db.transaction(() => {
          const open = get(req.params.id).installId;
          if (move && open && removedAt === null) {
            const row = getInstall(req.params.id, open);
            assertNoOverlap(req.params.id, row.installedAt, installedAt, row.id);
            db.update(installs).set({ removedAt: installedAt }).where(eq(installs.id, open)).run();
          }
          assertNoOverlap(req.params.id, installedAt, removedAt);
          return db
            .insert(installs)
            .values({ accessoryId: req.params.id, printerId, installedAt, removedAt })
            .returning()
            .get().id;
        });
        return reply.status(201).send(getFull(id));
      },
    );

    // Sets (or corrects) the removal date.
    app.patch(
      "/:id/installs/:installId",
      {
        schema: {
          params: installParams,
          body: installPatchSchema,
          response: {
            200: accessoryInstallSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        const row = getInstall(req.params.id, req.params.installId);
        assertNoOverlap(req.params.id, row.installedAt, req.body.removedAt, row.id);
        db.update(installs)
          .set({ removedAt: req.body.removedAt })
          .where(eq(installs.id, row.id))
          .run();
        return getFull(row.id);
      },
    );

    app.delete(
      "/:id/installs/:installId",
      { schema: { params: installParams, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        getInstall(req.params.id, req.params.installId);
        db.delete(installs).where(eq(installs.id, req.params.installId)).run();
        return reply.status(204).send(null);
      },
    );

    imageRoutes(app, dataDir, {
      name: "photo",
      dir: "photos",
      response: accessorySchema,
      get: (id) => get(id).photoPath,
      set: (id, photoPath) => {
        db.update(accessories).set({ photoPath }).where(eq(accessories.id, id)).run();
        return get(id);
      },
    });

    commentRoutes(app, db, {
      table: accessoryComments,
      parentKey: "accessoryId",
      response: accessoryCommentSchema,
      getParent: get,
    });

    usageRoutes(app, db, { target: "accessoryId", get });
  };
