import type { ServerResponse } from "node:http";
import {
  AI_TASK_NEEDS,
  type AiConnection,
  type AiPreviewRequest,
  type AiProtocol,
  type AiProvider,
  aiConnectionInputSchema,
  aiConnectionPatchSchema,
  aiConnectionProbeSchema,
  aiConnectionSchema,
  aiModelsProbeSchema,
  aiModelsResultSchema,
  aiPreviewRequestSchema,
  aiPreviewSchema,
  aiRunSchema,
  aiStatusSchema,
  aiTestResultSchema,
  apiErrorSchema,
  hasLevel,
  IntegrationError,
  isLocalAddress,
  type PublishPlatform,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { encrypt, readStored } from "@3d-maker-suite/host";
import { and, asc, eq, ne } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { aiProvider, publishPlatforms } from "../integrations/registry.ts";
import {
  type ListingFacts,
  listingFacts,
  type ProjectFacts,
  projectFacts,
  tagNames,
} from "../lib/ai/facts.ts";
import { promptFor } from "../lib/ai/prompts.ts";
import { projectAccessOf } from "../lib/auth.ts";
import { readPreferences } from "../lib/preferences.ts";
import type { SessionUser } from "../lib/session.ts";

// ADR-0031: the AI connections. The key is encrypted with the address origin it was saved for
// (ADR-0005) and only ever sent there: an answer says `hasKey`, never the key.

const { aiConnections } = schema;
type Row = typeof aiConnections.$inferSelect;
export type AiProviderFactory = (config: {
  protocol: AiProtocol;
  baseUrl: string;
  model: string;
  apiKey?: string;
}) => AiProvider;

const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };
/** A test waits this long for the model's first word (a local model may still be loading). */
const TEST_MS = 120_000;
const MODELS_MS = 30_000;
const TEST_REQUEST = { system: "Answer with one word.", user: "Say OK.", images: [] };

/** A run's answer stops here and ends as `cut`. */
export const MAX_ANSWER_BYTES = 200 * 1024;

/** The first `bytes` of `s` in UTF-8, never half a character. */
const cutTo = (s: string, bytes: number) =>
  Buffer.from(s).subarray(0, Math.max(0, bytes)).toString("utf8").replace(/�+$/, "");

const originOf = (url: string) => new URL(url).origin;
/** The AI switch off (Settings → General): every call to a model server answers 409 first. */
const needAi = (db: Db) => {
  if (!readPreferences(db).aiEnabled) throw new HttpError(409, "ai_off", "AI is off");
};
const keyNeeded = () =>
  new HttpError(400, "key_needed", "The address changed: enter the key again for the new one");

/** The stored key and the origin it belongs to; one that can't be read counts as none (ADR-0005). */
function storedKey(key: Buffer, row: Row): { apiKey?: string; origin?: string } {
  if (!row.secrets) return {};
  const s = readStored(key, JSON.parse(row.secrets));
  return s.apiKey ? { apiKey: s.apiKey, origin: s.origin } : {};
}

const sealKey = (key: Buffer, apiKey: string, baseUrl: string) =>
  JSON.stringify(encrypt(key, { apiKey, origin: originOf(baseUrl) }));

const failure = (e: unknown) => {
  if (e instanceof IntegrationError) return { status: "error" as const, code: e.code };
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError"))
    return { status: "error" as const, code: "unreachable" };
  return { status: "error" as const, code: "unknown" };
};

export const aiRoutes =
  (db: Db, key: Buffer, provider: AiProviderFactory = aiProvider): FastifyPluginAsyncZod =>
  async (app) => {
    /** Whose run is going (a user id; "" in the no-users mode): one at a time each. */
    const running = new Set<string>();
    const open = new Set<ServerResponse>();
    // preClose, as for the printer status stream: a run left going mustn't hold up a restart.
    app.addHook("preClose", async () => {
      for (const res of open) res.end();
    });
    const get = (id: string) => {
      const row = db.select().from(aiConnections).where(eq(aiConnections.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "AI connection not found");
      return row;
    };
    const toApi = (row: Row): AiConnection => ({
      id: row.id,
      name: row.name,
      protocol: row.protocol,
      baseUrl: row.baseUrl,
      model: row.model,
      readsImages: row.readsImages,
      isDefault: row.isDefault,
      hasKey: !!storedKey(key, row).apiKey,
      local: isLocalAddress(row.baseUrl),
    });
    const all = () =>
      db
        .select()
        .from(aiConnections)
        .orderBy(asc(aiConnections.createdAt), asc(aiConnections.id))
        .all();

    /**
     * The key a test or a models list sends: the form's, else the stored one, but only to the
     * origin it was saved for.
     */
    const probeKey = (body: { id?: string; baseUrl: string; apiKey?: string | null }) => {
      if (body.apiKey !== undefined) return body.apiKey?.trim() || undefined;
      if (!body.id) return undefined;
      const stored = storedKey(key, get(body.id));
      if (!stored.apiKey) return undefined;
      if (stored.origin !== originOf(body.baseUrl)) throw keyNeeded();
      return stored.apiKey;
    };

    app.get(
      "/connections",
      { schema: { response: { 200: z.array(aiConnectionSchema) } } },
      async () => all().map(toApi),
    );

    app.post(
      "/connections",
      { schema: { body: aiConnectionInputSchema, response: { 201: aiConnectionSchema } } },
      async (req, reply) => {
        const { apiKey, ...fields } = req.body;
        const secret = apiKey?.trim();
        const row = db
          .insert(aiConnections)
          .values({
            ...fields,
            // The first connection is the default.
            isDefault: !db.select({ id: aiConnections.id }).from(aiConnections).limit(1).get(),
            secrets: secret ? sealKey(key, secret, fields.baseUrl) : null,
          })
          .returning()
          .get();
        return reply.status(201).send(toApi(row));
      },
    );

    app.patch(
      "/connections/:id",
      {
        schema: {
          params,
          body: aiConnectionPatchSchema,
          response: { 200: aiConnectionSchema, 400: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const row = get(req.params.id);
        const { apiKey, isDefault, ...fields } = req.body;
        const baseUrl = fields.baseUrl ?? row.baseUrl;
        let secrets: string | null | undefined;
        if (apiKey === undefined) {
          const stored = storedKey(key, row);
          if (stored.apiKey && stored.origin !== originOf(baseUrl)) throw keyNeeded();
        } else {
          const secret = apiKey?.trim();
          secrets = secret ? sealKey(key, secret, baseUrl) : null;
        }
        db.transaction((tx) => {
          if (isDefault)
            tx.update(aiConnections)
              .set({ isDefault: false })
              .where(and(eq(aiConnections.isDefault, true), ne(aiConnections.id, row.id)))
              .run();
          const set = {
            ...fields,
            ...(secrets !== undefined && { secrets }),
            ...(isDefault && { isDefault }),
          };
          if (Object.keys(set).length)
            tx.update(aiConnections).set(set).where(eq(aiConnections.id, row.id)).run();
        });
        return toApi(get(row.id));
      },
    );

    app.delete(
      "/connections/:id",
      { schema: { params, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        const row = get(req.params.id);
        db.transaction((tx) => {
          tx.delete(aiConnections).where(eq(aiConnections.id, row.id)).run();
          if (!row.isDefault) return;
          // The default passes to the oldest one left.
          const next = tx
            .select({ id: aiConnections.id })
            .from(aiConnections)
            .orderBy(asc(aiConnections.createdAt), asc(aiConnections.id))
            .limit(1)
            .get();
          if (next)
            tx.update(aiConnections)
              .set({ isDefault: true })
              .where(eq(aiConnections.id, next.id))
              .run();
        });
        return reply.status(204).send(null);
      },
    );

    // One short question: the address, the key and the model answer. Only the first word is read.
    app.post(
      "/connections/test",
      {
        schema: {
          body: aiConnectionProbeSchema,
          response: {
            200: aiTestResultSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        needAi(db);
        const { protocol, baseUrl, model } = req.body;
        const apiKey = probeKey(req.body);
        const stop = new AbortController();
        const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(TEST_MS)]);
        try {
          for await (const _ of provider({ protocol, baseUrl, model, apiKey }).run(
            TEST_REQUEST,
            signal,
          ))
            break;
          return { status: "ok" as const };
        } catch (e) {
          return failure(e);
        } finally {
          stop.abort();
        }
      },
    );

    app.post(
      "/connections/models",
      {
        schema: {
          body: aiModelsProbeSchema,
          response: {
            200: aiModelsResultSchema,
            400: apiErrorSchema,
            409: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        needAi(db);
        const { protocol, baseUrl, model = "" } = req.body;
        const apiKey = probeKey(req.body);
        try {
          const models = await provider({ protocol, baseUrl, model, apiKey }).models(
            AbortSignal.timeout(MODELS_MS),
          );
          return { status: "ok" as const, models };
        } catch (e) {
          return failure(e);
        }
      },
    );

    /**
     * What a task sends and to whom (6.9.0 Step 3): the one function behind both the preview and
     * the run, so the preview is exactly what leaves the app.
     */
    const build = (body: AiPreviewRequest, user: SessionUser | undefined) => {
      needAi(db);
      const row = body.connectionId
        ? db.select().from(aiConnections).where(eq(aiConnections.id, body.connectionId)).get()
        : (db.select().from(aiConnections).where(eq(aiConnections.isDefault, true)).get() ??
          all()[0]);
      if (!row) throw new HttpError(409, "ai_no_connection", "No AI connection is set up");
      let facts: ProjectFacts | undefined;
      if (AI_TASK_NEEDS[body.task].includes("project") && body.projectId) {
        // The project is in the body, so the guard of /api/projects/:id doesn't cover it.
        const seen =
          !user ||
          ((user.rights.admin || hasLevel(user.rights.permissions, "projects", "read")) &&
            projectAccessOf(db, user, body.projectId) !== "none");
        const found = seen ? projectFacts(db, body.projectId) : null;
        if (!found) throw new HttpError(404, "not_found", "Project not found");
        facts = found;
      }
      // The listing's tasks (Step 11): its project's access is checked as the other routes do, so
      // a hidden project's listing is a 404, and its platform gives the prompt its limits.
      let listing: ListingFacts | undefined;
      let platform: PublishPlatform | undefined;
      if (AI_TASK_NEEDS[body.task].includes("publication") && body.publicationId) {
        const row = db
          .select({
            projectId: schema.publications.projectId,
            platform: schema.publications.platform,
          })
          .from(schema.publications)
          .where(eq(schema.publications.id, body.publicationId))
          .get();
        const seen =
          !!row &&
          (!user ||
            ((user.rights.admin || hasLevel(user.rights.permissions, "projects", "read")) &&
              projectAccessOf(db, user, row.projectId) !== "none"));
        const found = seen ? listingFacts(db, body.publicationId) : null;
        if (!found) throw new HttpError(404, "not_found", "Listing not found");
        listing = found;
        platform = publishPlatforms().find((p) => p.id === row?.platform);
      }
      const prompt = promptFor({
        task: body.task,
        facts,
        listing,
        platform,
        text: body.text,
        language: body.language,
        existingTags:
          body.task === "projectTags"
            ? tagNames(db)
            : body.task === "listingTags"
              ? listing?.tags
              : undefined,
      });
      const stored = storedKey(key, row);
      return {
        row,
        prompt,
        config: {
          protocol: row.protocol,
          baseUrl: row.baseUrl,
          model: row.model,
          // Only to the origin it was saved for (a save already refuses another one).
          apiKey: stored.origin === originOf(row.baseUrl) ? stored.apiKey : undefined,
        },
      };
    };

    app.post(
      "/preview",
      {
        schema: {
          body: aiPreviewRequestSchema,
          response: { 200: aiPreviewSchema, 404: apiErrorSchema, 409: apiErrorSchema },
        },
      },
      async (req) => {
        const { row, prompt } = build(req.body, req.user);
        const { id, name, model, local } = toApi(row);
        return { ...prompt, connection: { id, name, model, local } };
      },
    );

    // The answer as server-sent events: `{"text"}` pieces, then one `{"end"}` or `{"error"}`.
    app.post(
      "/run",
      {
        schema: {
          body: aiRunSchema,
          response: { 404: apiErrorSchema, 409: apiErrorSchema, 429: apiErrorSchema },
        },
      },
      async (req, reply) => {
        // Every check of the preview comes first, also with a prompt of the person's own; what they
        // edited then goes exactly as it is (ADR-0031, Step 4d).
        const built = build(req.body, req.user);
        const { config } = built;
        const prompt = req.body.prompt ?? built.prompt;
        const who = req.user?.id ?? "";
        if (running.has(who))
          throw new HttpError(429, "ai_busy", "Wait for your other AI run to finish");
        running.add(who);
        const stop = new AbortController();
        reply.hijack();
        const res = reply.raw;
        open.add(res);
        // The browser closing the stream stops the call to the model. Not `req.raw`'s close:
        // that fires once the body has been read.
        res.on("close", () => stop.abort());
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          "x-accel-buffering": "no",
        });
        const send = (data: object) => {
          if (!res.writableEnded) res.write(`data: ${JSON.stringify(data)}\n\n`);
        };
        let size = 0;
        try {
          for await (const ev of provider(config).run({ ...prompt, images: [] }, stop.signal)) {
            if ("end" in ev) {
              send({ end: ev.end });
              break;
            }
            const room = MAX_ANSWER_BYTES - size;
            const bytes = Buffer.byteLength(ev.text);
            if (bytes > room) {
              const head = cutTo(ev.text, room);
              if (head) send({ text: head });
              send({ end: "cut" });
              break;
            }
            size += bytes;
            send({ text: ev.text });
          }
        } catch (e) {
          if (!stop.signal.aborted) send({ error: failure(e).code });
        } finally {
          stop.abort();
          running.delete(who);
          open.delete(res);
          if (!res.writableEnded) res.end();
        }
      },
    );

    // What a page with an AI button asks: AI off, or the connections to pick from.
    app.get("/status", { schema: { response: { 200: aiStatusSchema } } }, async () => {
      const enabled = readPreferences(db).aiEnabled;
      return {
        enabled,
        connections: enabled
          ? all().map((r) => {
              const { id, name, model, local, readsImages, isDefault } = toApi(r);
              return { id, name, model, local, readsImages, isDefault };
            })
          : [],
      };
    });
  };
