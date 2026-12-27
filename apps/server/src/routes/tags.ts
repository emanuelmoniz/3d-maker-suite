import {
  apiErrorSchema,
  entityParams,
  setTagsSchema,
  TAGGABLE_TYPES,
  type Tag,
  type TaggableType,
  type Tagging,
  taggingSchema,
  taggingsQuery,
  tagInputSchema,
  tagPatchQuery,
  tagPatchSchema,
  tagSchema,
  tagUsageSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { mayReadTags, projectAccessOf, visibleProjects } from "../lib/auth.ts";

const { tags, taggings, projects, prints, spools, printers, accessories, quotes, orders, users } =
  schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };
const tables = {
  project: projects,
  print: prints,
  spool: spools,
  printer: printers,
  accessory: accessories,
  quote: quotes,
  order: orders,
  user: users,
} as const;

/** Types in the order of `TAGGABLE_TYPES`. */
const inOrder = (types: TaggableType[]) => TAGGABLE_TYPES.filter((type) => types.includes(type));

const isUnique = (e: unknown) => String((e as Error).message).includes("UNIQUE");

// ponytail: tags are few, so lists are unpaginated. Paginate if anyone has thousands.
export const tagsRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const get = (id: string) => {
      const row = db.select().from(tags).where(eq(tags.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Tag not found");
      return row;
    };
    const duplicate = () => new HttpError(409, "duplicate_tag", "A tag with this name exists");
    const isAdminUser = (id: string) =>
      db
        .select({ builtIn: schema.roles.builtIn })
        .from(users)
        .innerJoin(schema.roles, eq(schema.roles.id, users.roleId))
        .where(eq(users.id, id))
        .get()?.builtIn === "admin";

    // A tag whose every type is one the caller can't read is left out (6.9.0 Step 5g).
    app.get("/", { schema: { response: { 200: z.array(tagSchema) } } }, async (req) =>
      (db.select().from(tags).orderBy(asc(tags.name)).all() as Tag[]).filter((t) =>
        t.entityTypes.some((type) => mayReadTags(req.user, type)),
      ),
    );

    // How much each tag is used, per type: archived items and hidden projects too (a number, no
    // names). `tags.manage` (auth rules).
    app.get("/usage", { schema: { response: { 200: z.array(tagUsageSchema) } } }, async () =>
      db
        .select({ tagId: taggings.tagId, entityType: taggings.entityType, count: count() })
        .from(taggings)
        .groupBy(taggings.tagId, taggings.entityType)
        .all(),
    );

    app.post(
      "/",
      { schema: { body: tagInputSchema, response: { 201: tagSchema } } },
      async (req, reply) => {
        try {
          const { entityTypes, ...rest } = req.body;
          const values = { ...rest, entityTypes: entityTypes ? inOrder(entityTypes) : undefined };
          return reply.status(201).send(db.insert(tags).values(values).returning().get() as Tag);
        } catch (e) {
          throw isUnique(e) ? duplicate() : e;
        }
      },
    );

    // Taking away a type the tag is used on: 409 `tag_in_use` with the counts, unless `?detach=true`,
    // which removes those taggings with the change.
    app.patch(
      "/:id",
      {
        schema: {
          params,
          querystring: tagPatchQuery,
          body: tagPatchSchema,
          response: { 200: tagSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const { id } = req.params;
        try {
          return db.transaction((tx) => {
            const row = get(id) as Tag;
            const next = req.body.entityTypes;
            const removed = next ? row.entityTypes.filter((type) => !next.includes(type)) : [];
            const where = and(eq(taggings.tagId, id), inArray(taggings.entityType, removed));
            if (removed.length) {
              const used = tx
                .select({ entityType: taggings.entityType, count: count() })
                .from(taggings)
                .where(where)
                .groupBy(taggings.entityType)
                .all();
              if (used.length && !req.query.detach)
                throw new HttpError(
                  409,
                  "tag_in_use",
                  "The tag is used on a type the change takes away",
                  used,
                );
              if (used.length) tx.delete(taggings).where(where).run();
            }
            const set = next ? { ...req.body, entityTypes: inOrder(next) } : req.body;
            return tx.update(tags).set(set).where(eq(tags.id, id)).returning().get() as Tag;
          });
        } catch (e) {
          throw isUnique(e) ? duplicate() : e;
        }
      },
    );

    // Taggings go with it (FK cascade).
    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        get(req.params.id);
        db.delete(tags).where(eq(tags.id, req.params.id)).run();
        return reply.status(204).send(null);
      },
    );

    app.get(
      "/taggings",
      {
        schema: { querystring: taggingsQuery, response: { 200: z.array(taggingSchema) } },
      },
      async (req) => {
        // Quotes and orders need `costs` read, users `users.manage` (6.9.0 Step 5g).
        if (!mayReadTags(req.user, req.query.entityType)) return [];
        // Not the tags of projects the caller can't see (ADR-0014).
        const visible = req.query.entityType === "project" && visibleProjects(req.user);
        return db
          .select()
          .from(taggings)
          .where(
            and(
              eq(taggings.entityType, req.query.entityType),
              visible
                ? inArray(
                    taggings.entityId,
                    db.select({ id: projects.id }).from(projects).where(visible),
                  )
                : undefined,
            ),
          )
          .all() as Tagging[];
      },
    );

    app.put(
      "/taggings/:type/:id",
      {
        schema: {
          params: entityParams,
          body: setTagsSchema,
          response: {
            200: z.array(taggingSchema),
            400: apiErrorSchema,
            403: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        const { type, id } = req.params;
        const table = tables[type];
        const access = type === "project" ? projectAccessOf(db, req.user, id) : "edit";
        if (
          access === "none" ||
          !db.select({ id: table.id }).from(table).where(eq(table.id, id)).get()
        )
          throw new HttpError(404, "not_found", "Tagged item not found");
        if (access === "read")
          throw new HttpError(403, "forbidden", "This project is download-only for you");
        if (type === "user" && req.user && !req.user.rights.admin && isAdminUser(id))
          throw new HttpError(403, "admin_only", "Only admins change admin accounts");
        const tagIds = [...new Set(req.body.tagIds)];
        const where = and(eq(taggings.entityType, type), eq(taggings.entityId, id));
        return db.transaction((tx) => {
          const picked = tagIds.length
            ? (tx.select().from(tags).where(inArray(tags.id, tagIds)).all() as Tag[])
            : [];
          if (picked.length !== tagIds.length)
            throw new HttpError(400, "invalid_tag", "Tag not found");
          // A tag not allowed for this type yet gets it: tagging an item needs no `tags.manage`.
          for (const t of picked)
            if (!t.entityTypes.includes(type))
              tx.update(tags)
                .set({ entityTypes: inOrder([...t.entityTypes, type]) })
                .where(eq(tags.id, t.id))
                .run();
          tx.delete(taggings).where(where).run();
          if (tagIds.length)
            tx.insert(taggings)
              .values(tagIds.map((tagId) => ({ tagId, entityType: type, entityId: id })))
              .run();
          return tx.select().from(taggings).where(where).all() as Tagging[];
        });
      },
    );
  };
