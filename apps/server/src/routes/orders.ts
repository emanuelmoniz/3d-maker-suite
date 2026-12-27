import {
  apiErrorSchema,
  archivedFilter,
  listQuery,
  type Order,
  type OrderDetail,
  orderDetailSchema,
  orderFilters,
  orderInputSchema,
  orderPatchSchema,
  orderSchema,
  orderSortFields,
  type Page,
  pageOf,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, inArray, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { archivedAtOf, archivedWhere, canReference, canReferenceProject } from "../lib/archive.ts";
import type { Rights } from "../lib/auth.ts";
import { printCosts } from "../lib/cost.ts";
import { deleteItem } from "../lib/dependents.ts";
import { withEntities } from "../lib/entityFilter.ts";
import { listPage, taggedWith } from "../lib/list.ts";
import { assertNumberFree, nextNumber } from "../lib/numbers.ts";
import { setProjects } from "../lib/orders.ts";
import { readPreferences } from "../lib/preferences.ts";
import { acceptQuote } from "../lib/quotes.ts";

const { orders, orderProjects, clients, quotes, prints, printFilamentUsages } = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

/** Each order's project ids, in one query. */
const projectIdsOf = (db: Db, orderIds: string[]) => {
  const rows = orderIds.length
    ? db.select().from(orderProjects).where(inArray(orderProjects.orderId, orderIds)).all()
    : [];
  return (orderId: string) => rows.filter((r) => r.orderId === orderId).map((r) => r.projectId);
};

export const ordersRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string): OrderDetail => {
      const row = db.select().from(orders).where(eq(orders.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Order not found");
      const list = db.select().from(prints).where(eq(prints.orderId, id)).all();
      const usages = list.length
        ? db
            .select()
            .from(printFilamentUsages)
            .where(
              inArray(
                printFilamentUsages.printId,
                list.map((p) => p.id),
              ),
            )
            .all()
        : [];
      const costs = printCosts(
        db,
        list.map((p) => ({ ...p, usages: usages.filter((u) => u.printId === p.id) })),
      );
      return {
        ...row,
        projectIds: projectIdsOf(db, [id])(id),
        printCount: list.length,
        printsCost: [...costs.values()].reduce((n, c) => n + c.total, 0),
      };
    };

    const checkRefs = (
      b: {
        clientId?: string | null;
        quoteId?: string | null;
        projectIds?: string[];
        status?: string;
      },
      /** The order as it is: what it already points at stays allowed, even if archived since. */
      cur: OrderDetail | undefined,
      /** A project it doesn't have yet must be one this user sees (ADR-0014). */
      user: Rights | undefined,
    ) => {
      if (b.clientId && !canReference(db, clients, b.clientId, cur?.clientId))
        throw new HttpError(400, "invalid_client", "Client not found");
      if (b.quoteId && !canReference(db, quotes, b.quoteId, cur?.quoteId))
        throw new HttpError(400, "invalid_quote", "Quote not found");
      if (
        b.projectIds?.some(
          (id) => !cur?.projectIds.includes(id) && !canReferenceProject(db, user, id),
        )
      )
        throw new HttpError(400, "invalid_project", "Project not found");
      if (b.status !== undefined && !readPreferences(db).orderStatuses.includes(b.status))
        throw new HttpError(400, "invalid_status", `Unknown order status "${b.status}"`);
    };

    app.get(
      "/",
      {
        schema: {
          querystring: listQuery(orderSortFields, { archived: archivedFilter }, orderFilters),
          response: { 200: pageOf(orderSchema) },
        },
      },
      async (req): Promise<Page<Order>> => {
        const q = withEntities(db, req.user, req.query, {
          clientId: "client",
          projectId: "project",
          tagId: "tag",
        });
        const page = listPage(db, orders, q, {
          sort: {
            number: orders.number,
            client: sql`(SELECT ${clients.name} FROM ${clients} WHERE ${clients.id} = ${orders.clientId})`,
            status: orders.status,
            price: orders.price,
            createdAt: orders.createdAt,
          },
          defaultSort: "-number",
          filters: {
            number: sql`cast(${orders.number} as text)`,
            clientId: orders.clientId,
            status: orders.status,
            createdAt: orders.createdAt,
          },
          where: [
            archivedWhere(orders.archivedAt, q.archived),
            taggedWith(db, "order", orders.id, q.tagId),
            q.projectId &&
              inArray(
                orders.id,
                db
                  .select({ id: orderProjects.orderId })
                  .from(orderProjects)
                  .where(inArray(orderProjects.projectId, q.projectId)),
              ),
          ],
        });
        const projectIds = projectIdsOf(
          db,
          page.items.map((o) => o.id),
        );
        return { ...page, items: page.items.map((o) => ({ ...o, projectIds: projectIds(o.id) })) };
      },
    );

    app.post(
      "/",
      {
        schema: {
          body: orderInputSchema,
          response: { 201: orderDetailSchema, 400: apiErrorSchema, 409: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const { projectIds, ...fields } = req.body;
        checkRefs(req.body, undefined, req.user);
        assertNumberFree(db, orders, "order", fields.number);
        const id = db.transaction((tx) => {
          const row = tx
            .insert(orders)
            .values({
              ...fields,
              number: fields.number ?? nextNumber(orders),
              status: fields.status ?? (readPreferences(db).orderStatuses[0] as string),
            })
            .returning()
            .get();
          setProjects(tx, row.id, projectIds);
          // Made from a quote: the quote is Accepted, unless Canceled (6.5.0 Step 6c).
          if (row.quoteId) acceptQuote(tx, row.quoteId);
          return row.id;
        });
        return reply.status(201).send(get(id));
      },
    );

    app.get(
      "/:id",
      { schema: { params, response: { 200: orderDetailSchema, ...notFound } } },
      async (req) => get(req.params.id),
    );

    app.patch(
      "/:id",
      {
        schema: {
          params,
          body: orderPatchSchema,
          response: {
            200: orderDetailSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        const { id } = req.params;
        const cur = get(id);
        const { projectIds, archived, ...fields } = req.body;
        checkRefs(req.body, cur, req.user);
        assertNumberFree(db, orders, "order", fields.number, id);
        db.transaction((tx) => {
          if (Object.keys(fields).length || archived !== undefined)
            tx.update(orders)
              .set({ ...fields, archivedAt: archivedAtOf(archived) })
              .where(eq(orders.id, id))
              .run();
          if (projectIds) setProjects(tx, id, projectIds);
          // Linked to another quote: that one is Accepted (6.5.0 Step 6c). Unlinking changes nothing.
          if (fields.quoteId && fields.quoteId !== cur.quoteId) acceptQuote(tx, fields.quoteId);
        });
        return get(id);
      },
    );

    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), 409: apiErrorSchema, ...notFound } } },
      async (req, reply) => {
        get(req.params.id);
        deleteItem(db, "orders", req.params.id, { user: req.user });
        return reply.status(204).send(null);
      },
    );
  };
