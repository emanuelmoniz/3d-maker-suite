import {
  type AiConnection,
  type AiProtocol,
  type AiProvider,
  aiConnectionInputSchema,
  aiConnectionPatchSchema,
  aiConnectionProbeSchema,
  aiConnectionSchema,
  aiModelsProbeSchema,
  aiModelsResultSchema,
  aiStatusSchema,
  aiTestResultSchema,
  apiErrorSchema,
  IntegrationError,
  isLocalAddress,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { encrypt, readStored } from "@3d-maker-suite/host";
import { and, asc, eq, ne } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { aiProvider } from "../integrations/registry.ts";
import { readPreferences } from "../lib/preferences.ts";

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

const originOf = (url: string) => new URL(url).origin;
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
          response: { 200: aiTestResultSchema, 400: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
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
          response: { 200: aiModelsResultSchema, 400: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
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
