import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { BUILT_IN_ROLE_IDS, LOG_LEVELS } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { signedIn } from "./testRealDb.ts";

// ADR-0031 (6.9.0 Step 1b): the AI connections. A local server stands in for the model server, so
// a test sees which key reached it; `localhost` and `127.0.0.1` are the same server, two origins.

const KEY = "sk-secret-key-1b-xyz";
const NEW_KEY = "sk-other-key-1b-abc";

type Seen = { method?: string; url?: string; headers: IncomingMessage["headers"] };
let model: Server;
let base: string;
let other: string;
let seen: Seen[];
let status: number;

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let out: string[];

beforeEach(async () => {
  seen = [];
  status = 200;
  model = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers });
      if (status !== 200) {
        res.writeHead(status, { "content-type": "application/json" });
        res.end("{}");
      } else if (req.url === "/models") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ data: [{ id: "m1" }, { id: "m2" }] }));
      } else {
        res.writeHead(200, { "content-type": "text/event-stream" });
        const chunk = (delta: object, finish: string | null = null) =>
          `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
        res.end(`${chunk({ content: "OK" })}${chunk({}, "stop")}data: [DONE]\n\n`);
      }
    });
  });
  await new Promise<void>((r) => model.listen(0, "127.0.0.1", r));
  const port = (model.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
  other = `http://localhost:${port}`;

  db = openDb(":memory:");
  out = [];
  app = await buildApp(db, { stream: { write: (l: string) => out.push(l) } });
});

afterEach(async () => {
  await app.close();
  model.closeAllConnections();
  await new Promise((r) => model.close(r));
});

type Method = "GET" | "POST" | "PATCH" | "DELETE";
const call = (method: Method, url: string, payload?: object, cookie?: string) =>
  app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
const form = (extra: object = {}) => ({
  name: "Local",
  protocol: "openai",
  baseUrl: base,
  model: "m1",
  readsImages: false,
  ...extra,
});
const add = async (extra: object = {}) => {
  const res = await call("POST", "/api/ai/connections", form(extra));
  expect(res.statusCode).toBe(201);
  return res.json() as { id: string; isDefault: boolean; hasKey: boolean };
};
const list = async () =>
  (await call("GET", "/api/ai/connections")).json() as { id: string; isDefault: boolean }[];
const defaults = async () => (await list()).filter((c) => c.isDefault).map((c) => c.id);
const sentKeys = () => seen.map((s) => s.headers.authorization);

describe("AI connections", () => {
  it("saves, lists, changes and deletes; the first is the default, and only one is", async () => {
    const a = await add({ name: "First" });
    expect(a).toMatchObject({ isDefault: true, hasKey: false });
    const b = await add({ name: "Second", baseUrl: "https://api.example.com/v1" });
    expect(b.isDefault).toBe(false);
    expect(await list()).toEqual([
      expect.objectContaining({ id: a.id, name: "First", local: true }),
      expect.objectContaining({ id: b.id, name: "Second", local: false }),
    ]);

    const made = await call("PATCH", `/api/ai/connections/${b.id}`, { isDefault: true });
    expect(made.json()).toMatchObject({ isDefault: true });
    expect(await defaults()).toEqual([b.id]);
    const renamed = await call("PATCH", `/api/ai/connections/${a.id}`, { model: "m2" });
    expect(renamed.json()).toMatchObject({ model: "m2", isDefault: false });

    // Deleting the default passes it to the oldest one left.
    const c = await add({ name: "Third" });
    expect((await call("DELETE", `/api/ai/connections/${b.id}`)).statusCode).toBe(204);
    expect(await defaults()).toEqual([a.id]);
    expect((await call("DELETE", `/api/ai/connections/${c.id}`)).statusCode).toBe(204);
    expect(await defaults()).toEqual([a.id]);
    expect((await call("DELETE", `/api/ai/connections/${c.id}`)).statusCode).toBe(404);
    expect(
      (await call("PATCH", `/api/ai/connections/${a.id}`, { isDefault: false })).statusCode,
    ).toBe(400);
    expect(
      (await call("POST", "/api/ai/connections", form({ baseUrl: "ftp://x" }))).statusCode,
    ).toBe(400);
  });

  it("the key is encrypted, never answered and never logged; null removes it, left out keeps it", async () => {
    await call("PATCH", "/api/preferences", {
      logActive: true,
      logLevels: [...LOG_LEVELS],
      logDetail: "debug",
    });
    const a = await add({ apiKey: KEY });
    expect(a.hasKey).toBe(true);
    const answers = [
      JSON.stringify(a),
      (await call("GET", "/api/ai/connections")).body,
      (await call("PATCH", `/api/ai/connections/${a.id}`, { name: "Renamed" })).body,
      (await call("POST", "/api/ai/connections/test", { id: a.id, ...form() })).body,
      (await call("POST", "/api/ai/connections/models", { id: a.id, ...form() })).body,
    ];
    expect(sentKeys()).toEqual([`Bearer ${KEY}`, `Bearer ${KEY}`]);
    for (const body of answers) expect(body).not.toContain(KEY);
    const [row] = db.select().from(schema.aiConnections).all();
    expect(row?.secrets).toBeTruthy();
    expect(row?.secrets).not.toContain(KEY);
    const logs = db.select().from(schema.logs).all();
    expect(logs.length).toBeGreaterThan(3);
    expect(JSON.stringify(logs)).not.toContain(KEY);
    expect(out.join("")).not.toContain(KEY);
    expect(out.join("")).toContain("ai/connections");

    expect(
      (await call("PATCH", `/api/ai/connections/${a.id}`, { apiKey: null })).json(),
    ).toMatchObject({
      hasKey: false,
    });
    expect(db.select().from(schema.aiConnections).get()?.secrets).toBeNull();
  });

  it("a stored key only goes to the origin it was saved for: else 400 key_needed", async () => {
    const a = await add({ apiKey: KEY });
    const moved = { ...form(), baseUrl: other };
    for (const url of ["/api/ai/connections/test", "/api/ai/connections/models"]) {
      const res = await call("POST", url, { id: a.id, ...moved });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("key_needed");
    }
    const save = await call("PATCH", `/api/ai/connections/${a.id}`, { baseUrl: other });
    expect(save.statusCode).toBe(400);
    expect(save.json().error.code).toBe("key_needed");
    expect(seen).toEqual([]);

    // The same origin keeps the key; a new key, or none, may go to the new one.
    expect(
      (await call("PATCH", `/api/ai/connections/${a.id}`, { baseUrl: `${base}/v1` })).json(),
    ).toMatchObject({ hasKey: true });
    await call("POST", "/api/ai/connections/models", { id: a.id, ...form() });
    await call("POST", "/api/ai/connections/models", { id: a.id, ...moved, apiKey: null });
    const re = await call("PATCH", `/api/ai/connections/${a.id}`, {
      baseUrl: other,
      apiKey: NEW_KEY,
    });
    expect(re.json()).toMatchObject({ hasKey: true, baseUrl: other });
    await call("POST", "/api/ai/connections/test", { id: a.id, ...moved });
    expect(sentKeys()).toEqual([`Bearer ${KEY}`, undefined, `Bearer ${NEW_KEY}`]);
    // Back to the first address: the new key stays with the new one.
    const back = await call("PATCH", `/api/ai/connections/${a.id}`, { baseUrl: base });
    expect(back.json().error.code).toBe("key_needed");
  });

  it("test and models answer the model server's failure as a code, without detail", async () => {
    expect((await call("POST", "/api/ai/connections/models", form())).json()).toEqual({
      status: "ok",
      models: ["m1", "m2"],
    });
    expect((await call("POST", "/api/ai/connections/test", form())).json()).toEqual({
      status: "ok",
    });
    status = 401;
    expect((await call("POST", "/api/ai/connections/test", form({ apiKey: KEY }))).json()).toEqual({
      status: "error",
      code: "auth_required",
    });
    status = 429;
    expect((await call("POST", "/api/ai/connections/models", form())).json()).toEqual({
      status: "error",
      code: "rate_limited",
    });
    model.closeAllConnections();
    await new Promise((r) => model.close(r));
    expect((await call("POST", "/api/ai/connections/models", form())).json()).toEqual({
      status: "error",
      code: "unreachable",
    });
    model.listen(0, "127.0.0.1");
  });

  it("status: off with AI off; the connections to pick from with it on", async () => {
    const a = await add({ readsImages: true });
    expect((await call("GET", "/api/ai/status")).json()).toEqual({
      enabled: false,
      connections: [],
    });
    await call("PATCH", "/api/preferences", { aiEnabled: true });
    expect((await call("GET", "/api/ai/status")).json()).toEqual({
      enabled: true,
      connections: [
        { id: a.id, name: "Local", model: "m1", local: true, readsImages: true, isDefault: true },
      ],
    });
  });

  it("rights: settings.ai sets up, ai.use reads the status only, an editor gets 403", async () => {
    const admin = (await signedIn(db, app, "admin", {}, BUILT_IN_ROLE_IDS.admin)).cookie;
    const editor = (await signedIn(db, app, "editor", {})).cookie;
    const user = (await signedIn(db, app, "user", { "ai.use": true } as never)).cookie;
    const setup = (await signedIn(db, app, "setup", { "settings.ai": true } as never)).cookie;
    const a = (await call("POST", "/api/ai/connections", form(), admin)).json() as { id: string };
    const routes: [Method, string, object?][] = [
      ["GET", "/api/ai/connections"],
      ["POST", "/api/ai/connections", form()],
      ["PATCH", `/api/ai/connections/${a.id}`, { name: "X" }],
      ["POST", "/api/ai/connections/test", form()],
      ["POST", "/api/ai/connections/models", form()],
      ["DELETE", `/api/ai/connections/${a.id}`],
    ];
    const codes = async (cookie: string) => {
      const got: number[] = [];
      for (const [m, url, body] of routes) got.push((await call(m, url, body, cookie)).statusCode);
      return got;
    };
    expect(await codes(editor)).toEqual([403, 403, 403, 403, 403, 403]);
    expect(await codes(user)).toEqual([403, 403, 403, 403, 403, 403]);
    expect(await codes(setup)).toEqual([200, 201, 200, 200, 200, 204]);
    for (const [cookie, code] of [
      [editor, 403],
      [user, 200],
      [setup, 200],
      [admin, 200],
    ] as const)
      expect((await call("GET", "/api/ai/status", undefined, cookie)).statusCode).toBe(code);
    // `aiEnabled` is Settings → AI's.
    expect((await call("PATCH", "/api/preferences", { aiEnabled: true }, user)).statusCode).toBe(
      403,
    );
    expect((await call("PATCH", "/api/preferences", { aiEnabled: true }, setup)).statusCode).toBe(
      200,
    );
  });
});
