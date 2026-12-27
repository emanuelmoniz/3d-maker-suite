import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { BUILT_IN_ROLE_IDS, LOG_LEVELS } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import { signedIn } from "./testRealDb.ts";

// ADR-0031 (6.9.0 Step 1b): the AI connections. A local server stands in for the model server, so
// a test sees which key reached it; `localhost` and `127.0.0.1` are the same server, two origins.

const KEY = "sk-secret-key-1b-xyz";
const NEW_KEY = "sk-other-key-1b-abc";

type Seen = {
  method?: string;
  url?: string;
  headers: IncomingMessage["headers"];
  body: string;
};
let model: Server;
let base: string;
let other: string;
let seen: Seen[];
let status: number;
/** How the fake model answers a run: at once, one piece and then nothing (held open), or a lot. */
let mode: "ok" | "hold" | "big";
/** What the fake model says in `ok` mode. */
let answer: string;
/** A held run's request was closed by the app. */
let modelClosed: boolean;

const chunk = (delta: object, finish: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let out: string[];

beforeEach(async () => {
  seen = [];
  status = 200;
  mode = "ok";
  answer = "OK";
  modelClosed = false;
  model = createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (d: string) => {
      body += d;
    });
    req.on("end", () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      if (status !== 200) {
        res.writeHead(status, { "content-type": "application/json" });
        res.end("{}");
      } else if (req.url === "/models") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ data: [{ id: "m1" }, { id: "m2" }] }));
      } else if (mode === "hold") {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.write(chunk({ content: "Hel" }));
        res.on("close", () => {
          modelClosed = true;
        });
      } else if (mode === "big") {
        res.writeHead(200, { "content-type": "text/event-stream" });
        const piece = chunk({ content: "é".repeat(5000) });
        for (let i = 0; i < 30; i++) res.write(piece);
        res.end(`${chunk({}, "stop")}data: [DONE]\n\n`);
      } else {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.end(`${chunk({ content: answer })}${chunk({}, "stop")}data: [DONE]\n\n`);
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
  // The stop test's aborted fetch can leave the client a spare connection with no request on it,
  // which Node 22's `close` waits for.
  app.server.closeAllConnections();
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
  // The switch is in Settings → General (Step 5d); `test` and `models` need it on.
  beforeEach(async () => {
    await call("PATCH", "/api/preferences", { aiEnabled: true });
  });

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
    await call("PATCH", "/api/preferences", { aiEnabled: false });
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

  it("with AI off, test and models answer 409 ai_off and nothing reaches the model server; the connections stay", async () => {
    await call("PATCH", "/api/preferences", { aiEnabled: false });
    const a = await add({ name: "Kept" });
    for (const url of ["/api/ai/connections/test", "/api/ai/connections/models"]) {
      const res = await call("POST", url, form());
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("ai_off");
    }
    expect(seen).toEqual([]);
    expect(await list()).toEqual([expect.objectContaining({ id: a.id, name: "Kept" })]);
    expect((await call("PATCH", `/api/ai/connections/${a.id}`, { model: "m2" })).statusCode).toBe(
      200,
    );
    expect((await call("DELETE", `/api/ai/connections/${a.id}`)).statusCode).toBe(204);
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

// 6.9.0 Step 3: the tasks. What a task sends is built from a fixed list of facts; the preview is
// exactly what the model server receives.

/** Values that must never leave the app, put in every place a project touches. */
const SECRETS = {
  client: "SECRET-CLIENT-Ana",
  clientMobile: "+351-SECRET-999",
  quoteNote: "SECRET-QUOTE-NOTE",
  clientRef: "SECRET-CLIENT-REF",
  cost: 987_654_321,
  orderNote: "SECRET-ORDER-NOTE",
  owner: "SECRET-OWNER-Bruno",
  rootPath: "C:/SECRET-ROOT-PATH",
  folder: "SECRET-FOLDER",
  file: "SECRET-FILE.3mf",
  preset: "SECRET-PRESET",
  designTitle: "SECRET-DESIGN",
  sourceUrl: "https://example.com/SECRET-SOURCE",
  sourceLink: "https://example.com/SECRET-SOURCELINK",
  url: "https://example.com/SECRET-URL",
  imagePath: "SECRET-IMAGE.png",
};

const PLATE = {
  index: 1,
  name: "Base",
  sliced: true,
  slicedOnSave: true,
  printTimeSeconds: 5400,
  weightGrams: 42.37,
  filaments: [
    { slot: 1, type: "PLA", color: "#FF0000", preset: SECRETS.preset, grams: 40, meters: 13 },
    { slot: 2, type: "PETG", color: "#000000", preset: null, grams: 2.37, meters: 1 },
  ],
  multicolor: true,
  objects: ["SECRET-OBJECT"],
  items: [0],
  thumbnail: `${SECRETS.folder}/thumb.png`,
};

function seedProject(name = "Desk Organizer") {
  const owner = db
    .insert(schema.users)
    .values({
      email: "secret-owner@x.io",
      displayName: SECRETS.owner,
      roleId: BUILT_IN_ROLE_IDS.editor,
      passwordHash: "x",
      permissions: {},
    })
    .returning()
    .get();
  const root = db
    .insert(schema.roots)
    .values({ name: "Projects", path: SECRETS.rootPath, position: 0 })
    .returning()
    .get();
  const project = db
    .insert(schema.projects)
    .values({
      number: 7,
      name,
      description: "A desk organizer with three trays.",
      rootId: root.id,
      folder: SECRETS.folder,
      filePath: `${SECRETS.folder}/${SECRETS.file}`,
      sourceUrl: SECRETS.sourceUrl,
      thumbnailPath: `thumbs/${SECRETS.folder}.png`,
      ownerId: owner.id,
      meta: {
        files: [{ path: `${SECRETS.folder}/${SECRETS.file}`, kind: "model", size: 1 }],
        models: [
          {
            file: SECRETS.file,
            slicer: { name: "SECRET-SLICER", version: "9.9" },
            printerModel: "SECRET-PRINTER-MODEL",
            processPreset: SECRETS.preset,
            machinePreset: SECRETS.preset,
            nozzleDiameter: 0.4,
            sliced: true,
            multicolor: true,
            plates: [PLATE],
            partColors: [],
            designTitle: SECRETS.designTitle,
          },
        ],
        materials: ["PLA", "PETG"],
        multicolor: true,
      },
    })
    .returning()
    .get();
  const tag = db.insert(schema.tags).values({ name: "Office", color: "#00f" }).returning().get();
  db.insert(schema.tags).values({ name: "Kitchen", color: "#0f0" }).run();
  db.insert(schema.taggings)
    .values({ tagId: tag.id, entityType: "project", entityId: project.id })
    .run();
  const client = db
    .insert(schema.clients)
    .values({ name: SECRETS.client, mobile: SECRETS.clientMobile, notes: "SECRET-CLIENT-NOTE" })
    .returning()
    .get();
  const quote = db
    .insert(schema.quotes)
    .values({
      number: 1,
      year: 2026,
      clientId: client.id,
      clientReference: SECRETS.clientRef,
      notes: SECRETS.quoteNote,
      form: {},
      cost: { total: SECRETS.cost },
      quote: { price: SECRETS.cost },
    })
    .returning()
    .get();
  db.insert(schema.quoteProjects).values({ quoteId: quote.id, projectId: project.id }).run();
  const order = db
    .insert(schema.orders)
    .values({
      number: 1,
      clientId: client.id,
      price: SECRETS.cost,
      status: "new",
      notes: SECRETS.orderNote,
    })
    .returning()
    .get();
  db.insert(schema.orderProjects).values({ orderId: order.id, projectId: project.id }).run();
  return { project, owner };
}

/** The `data:` events of a stream, parsed. */
const events = (body: string) =>
  body
    .split("\n\n")
    .filter((b) => b.startsWith("data: "))
    .map((b) => JSON.parse(b.slice(6)) as Record<string, unknown>);

const sentBody = () => {
  const last = seen.filter((s) => s.url === "/chat/completions").at(-1);
  return JSON.parse(last?.body ?? "{}") as { messages: { role: string; content: string }[] };
};

describe("AI tasks", () => {
  let projectId: string;
  let publicationId: string;
  const runs = () => [
    { task: "readme", projectId },
    { task: "projectTags", projectId },
    { task: "improve", text: "my desk organiser, has tray" },
    { task: "shorten", text: "A long text about the organizer." },
    { task: "translate", text: "A desk organizer.", language: "pt" },
    // The listing's tasks (Step 11): its facts are the project's plus the listing's own.
    { task: "listingTitles", publicationId },
    { task: "listingDescription", publicationId },
    { task: "listingTags", publicationId },
    { task: "profileText", publicationId },
  ];
  // The project's owner is a user, so accounts are on: the tests call as an admin.
  let admin: string;
  const ask = (method: Method, url: string, payload?: object, cookie = admin) =>
    call(method, url, payload, cookie);

  beforeEach(async () => {
    await add();
    await call("PATCH", "/api/preferences", { aiEnabled: true });
    projectId = seedProject().project.id;
    // A listing on MakerWorld with its own texts; the profile file is the project's model, so the
    // profile's plates are in the facts and the file's name is not (Step 11).
    publicationId = db
      .insert(schema.publications)
      .values({
        projectId,
        platform: "makerworld",
        title: "Organizer listing",
        description: "Three trays for the desk.",
        tags: ["Office"],
        category: "Organizers",
        uploadType: "original",
        sourceLink: SECRETS.sourceLink,
        url: SECRETS.url,
        withProfile: true,
        profileFile: SECRETS.file,
      })
      .returning()
      .get().id;
    db.insert(schema.publicationImages)
      .values({ publicationId, path: `${SECRETS.folder}/${SECRETS.imagePath}`, role: "cover" })
      .run();
    admin = (await signedIn(db, app, "admin", {}, BUILT_IN_ROLE_IDS.admin)).cookie;
  });

  it("no client, quote, cost, note, owner, folder or file path is in any task's preview", async () => {
    for (const body of runs()) {
      const res = await ask("POST", "/api/ai/preview", body);
      expect(res.statusCode, body.task).toBe(200);
      for (const [what, value] of Object.entries(SECRETS))
        expect(res.body, `${body.task}: ${what}`).not.toContain(String(value));
      expect(res.body).not.toContain("SECRET");
    }
    // The facts that are allowed do go.
    const readme = (await ask("POST", "/api/ai/preview", runs()[0])).json();
    for (const fact of [
      "Desk Organizer",
      "three trays",
      "Office",
      "PLA",
      "PETG",
      "Base",
      "1 h 30 min",
    ])
      expect(readme.user).toContain(fact);
    expect((await ask("POST", "/api/ai/preview", runs()[1])).json().user).toContain("Kitchen");
    // The listing's own facts go too (Step 11): its texts, category, upload type and the profile's
    // plates; its link, source link, file names and image paths are in SECRETS above, never here.
    const listing = (await ask("POST", "/api/ai/preview", runs()[5])).json();
    for (const fact of [
      "Desk Organizer",
      "Organizer listing",
      "Three trays for the desk.",
      "Organizers",
      "Upload: original",
      "Base",
      "1 h 30 min",
    ])
      expect(listing.user).toContain(fact);
  });

  it("projectTags sends only the tags that can be used on projects (6.9.0 Step 5g)", async () => {
    const tag = (name: string, entityTypes: string[]) =>
      ask("POST", "/api/tags", { name, color: "#123456", entityTypes });
    expect((await tag("Wholesale buyer", ["user"])).statusCode).toBe(201);
    expect((await tag("Garden decor", ["project", "quote"])).statusCode).toBe(201);
    const user = (await ask("POST", "/api/ai/preview", runs()[1])).json().user;
    expect(user).toContain("Garden decor");
    expect(user).not.toContain("Wholesale buyer");
  });

  it("the preview is exactly what the model server receives, and the run streams the answer", async () => {
    for (const body of runs()) {
      const preview = (await ask("POST", "/api/ai/preview", body)).json();
      expect(preview.connection).toMatchObject({ name: "Local", model: "m1", local: true });
      const run = await ask("POST", "/api/ai/run", body);
      expect(run.statusCode).toBe(200);
      expect(run.headers["content-type"]).toContain("text/event-stream");
      expect(events(run.body)).toEqual([{ text: "OK" }, { end: "done" }]);
      expect(sentBody().messages).toEqual([
        { role: "system", content: preview.system },
        { role: "user", content: preview.user },
      ]);
      expect(JSON.stringify(sentBody())).not.toContain("SECRET");
    }
  });

  it("a run with a prompt sends exactly its system and user, not trimmed or completed", async () => {
    await call("PATCH", "/api/preferences", {
      logActive: true,
      logLevels: [...LOG_LEVELS],
      logDetail: "debug",
    });
    const edited = { system: "", user: "  EDITED-PROMPT-TEXT with my own words.\n\n" };
    for (const body of runs()) {
      const run = await ask("POST", "/api/ai/run", { ...body, prompt: edited });
      expect(run.statusCode, body.task).toBe(200);
      expect(events(run.body)).toEqual([{ text: "OK" }, { end: "done" }]);
      // An empty system is left out; the user text arrives to the letter.
      expect(sentBody().messages).toEqual([{ role: "user", content: edited.user }]);
    }
    const withRules = { system: "  My rules.\n", user: "Something else." };
    await ask("POST", "/api/ai/run", { ...runs()[0], prompt: withRules });
    expect(sentBody().messages).toEqual([
      { role: "system", content: withRules.system },
      { role: "user", content: withRules.user },
    ]);
    // The preview doesn't take a prompt, and answers as before.
    const preview = await ask("POST", "/api/ai/preview", { ...runs()[2], prompt: edited });
    expect(preview.json().user).not.toContain("EDITED-PROMPT-TEXT");
    // No log line holds the prompt.
    expect(JSON.stringify(db.select().from(schema.logs).all())).not.toContain("EDITED-PROMPT-TEXT");
    expect(out.join("")).not.toContain("EDITED-PROMPT-TEXT");
  });

  it("a prompt doesn't skip any check: blank or too long is 400, a hidden project 404, AI off 409", async () => {
    const prompt = { system: "S", user: "Hello" };
    const sent = () => seen.filter((s) => s.url === "/chat/completions").length;
    for (const bad of [
      { system: "S", user: "" },
      { system: "S", user: "   \n" },
      { system: "S", user: "x".repeat(200_001) },
      { system: "x".repeat(10_001), user: "Hello" },
      { user: "Hello" },
      "text",
    ])
      expect(
        (await ask("POST", "/api/ai/run", { ...runs()[2], prompt: bad })).statusCode,
        JSON.stringify(bad).slice(0, 40),
      ).toBe(400);
    // The task's own needs still count.
    expect((await ask("POST", "/api/ai/run", { task: "readme", prompt })).statusCode).toBe(400);
    expect(sent()).toBe(0);

    // A project the caller doesn't see is a 404, with a prompt too.
    const user = await signedIn(db, app, "seer", { "ai.use": true } as never);
    db.update(schema.users)
      .set({ projectRights: { "projects.seeAll": false } })
      .where(eq(schema.users.id, user.user.id))
      .run();
    const hidden = await ask(
      "POST",
      "/api/ai/run",
      { task: "readme", projectId, prompt },
      user.cookie,
    );
    expect(hidden.statusCode).toBe(404);
    // No ai.use: 403.
    const editor = (await signedIn(db, app, "editor2", {})).cookie;
    expect((await ask("POST", "/api/ai/run", { ...runs()[2], prompt }, editor)).statusCode).toBe(
      403,
    );

    // AI off is 409, and no connection is 409.
    await ask("PATCH", "/api/preferences", { aiEnabled: false });
    const off = await ask("POST", "/api/ai/run", { ...runs()[2], prompt });
    expect(off.statusCode).toBe(409);
    expect(off.json().error.code).toBe("ai_off");
    await ask("PATCH", "/api/preferences", { aiEnabled: true });
    const conns = (await ask("GET", "/api/ai/connections")).json() as { id: string }[];
    for (const c of conns) await ask("DELETE", `/api/ai/connections/${c.id}`);
    const none = await ask("POST", "/api/ai/run", { ...runs()[2], prompt });
    expect(none.json().error.code).toBe("ai_no_connection");
    expect(sent()).toBe(0);
  });

  it("what a task needs is checked: a missing project, text or language is a 400", async () => {
    for (const body of [
      { task: "readme" },
      { task: "projectTags" },
      { task: "improve" },
      { task: "shorten", text: "  " },
      { task: "translate", text: "x" },
      { task: "translate", text: "x", language: "xx" },
      { task: "chat", text: "x" },
      { task: "improve", text: "x".repeat(20_001) },
      { task: "listingTitles" },
      { task: "listingDescription" },
      { task: "listingTags" },
      { task: "profileText" },
    ]) {
      for (const url of ["/api/ai/preview", "/api/ai/run"])
        expect((await ask("POST", url, body)).statusCode, JSON.stringify(body)).toBe(400);
    }
    expect(seen.filter((s) => s.url === "/chat/completions")).toEqual([]);
  });

  it("409 ai_off with AI off, 409 ai_no_connection without one, 404 for an unknown project", async () => {
    const unknown = { task: "readme", projectId: "00000000-0000-4000-8000-000000000000" };
    expect((await ask("POST", "/api/ai/preview", unknown)).statusCode).toBe(404);
    await ask("PATCH", "/api/preferences", { aiEnabled: false });
    for (const url of ["/api/ai/preview", "/api/ai/run"]) {
      const res = await ask("POST", url, runs()[0]);
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("ai_off");
    }
    await ask("PATCH", "/api/preferences", { aiEnabled: true });
    const conns = (await ask("GET", "/api/ai/connections")).json() as { id: string }[];
    for (const c of conns) await ask("DELETE", `/api/ai/connections/${c.id}`);
    for (const url of ["/api/ai/preview", "/api/ai/run"]) {
      const res = await ask("POST", url, runs()[2]);
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("ai_no_connection");
    }
    expect(seen.filter((s) => s.url === "/chat/completions")).toEqual([]);
  });

  it("an answer over 200 KB stops there and ends as cut", async () => {
    mode = "big";
    const run = await ask("POST", "/api/ai/run", runs()[2]);
    const got = events(run.body);
    expect(got.at(-1)).toEqual({ end: "cut" });
    const text = got.map((e) => (typeof e.text === "string" ? e.text : "")).join("");
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(200 * 1024);
    expect(Buffer.byteLength(text)).toBeGreaterThan(200 * 1024 - 4);
    expect(text).toMatch(/^é+$/);
  });

  it("a model failure ends the stream with its code", async () => {
    status = 401;
    expect(events((await ask("POST", "/api/ai/run", runs()[2])).body)).toEqual([
      { error: "auth_required" },
    ]);
  });

  it("closing the stream stops the call to the model; one run at a time per user", async () => {
    mode = "hold";
    const url = await app.listen({ port: 0, host: "127.0.0.1" });
    const stop = new AbortController();
    const res = await fetch(`${url}/api/ai/run`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: admin },
      body: JSON.stringify(runs()[2]),
      signal: stop.signal,
    });
    const reader = res.body?.getReader();
    const first = new TextDecoder().decode((await reader?.read())?.value);
    expect(events(first)).toEqual([{ text: "Hel" }]);

    const busy = await ask("POST", "/api/ai/run", runs()[3]);
    expect(busy.statusCode).toBe(429);
    expect(busy.json().error.code).toBe("ai_busy");

    stop.abort();
    await vi.waitFor(() => expect(modelClosed).toBe(true));
    mode = "ok";
    await vi.waitFor(async () =>
      expect(events((await ask("POST", "/api/ai/run", runs()[3])).body)).toEqual([
        { text: "OK" },
        { end: "done" },
      ]),
    );
  });

  it("rights: 403 without ai.use; a project the caller doesn't see is a 404", async () => {
    const editor = (await signedIn(db, app, "editor", {})).cookie;
    const user = await signedIn(db, app, "user", { "ai.use": true } as never);
    for (const url of ["/api/ai/preview", "/api/ai/run"]) {
      expect((await ask("POST", url, runs()[2], editor)).statusCode).toBe(403);
      expect((await ask("POST", url, runs()[0], editor)).statusCode).toBe(403);
    }
    expect((await ask("POST", "/api/ai/preview", runs()[0], admin)).statusCode).toBe(200);
    expect((await ask("POST", "/api/ai/preview", runs()[0], user.cookie)).statusCode).toBe(200);

    // Only their own projects: someone else's is hidden, so it is a 404, as it is on its own page.
    db.update(schema.users)
      .set({ projectRights: { "projects.seeAll": false } })
      .where(eq(schema.users.id, user.user.id))
      .run();
    expect(
      (await ask("GET", `/api/projects/${projectId}`, undefined, user.cookie)).statusCode,
    ).toBe(404);
    for (const url of ["/api/ai/preview", "/api/ai/run"]) {
      for (const task of ["readme", "projectTags"]) {
        const res = await ask("POST", url, { task, projectId }, user.cookie);
        expect(res.statusCode).toBe(404);
        expect(res.body).not.toContain("Desk Organizer");
      }
      // A hidden project's listing is a 404 too (Step 11).
      const listing = await ask("POST", url, { task: "listingTitles", publicationId }, user.cookie);
      expect(listing.statusCode).toBe(404);
      expect(listing.body).not.toContain("Organizer listing");
    }
    // A text task needs no project.
    expect((await ask("POST", "/api/ai/preview", runs()[2], user.cookie)).statusCode).toBe(200);
    // No projects right at all: no project either.
    const noProjects = await signedIn(db, app, "blind", {
      "ai.use": true,
      projects: "none",
    } as never);
    expect((await ask("POST", "/api/ai/preview", runs()[0], noProjects.cookie)).statusCode).toBe(
      404,
    );
  });

  describe("photoCheck (6.9.0 Step 12)", () => {
    /** A JPEG's start and a scan marker; `exif` adds a camera-data segment before it. */
    const jpeg = (exif = false, size = 0) => {
      const head = [
        0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
      ];
      const camera = exif ? [0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 0, 0] : [];
      const body = [...head, ...camera, 0xff, 0xda, 0, 2, 0xff, 0xd9];
      return Buffer.concat([Buffer.from(body), Buffer.alloc(Math.max(0, size - body.length))]);
    };
    const shot = (extra: object = {}, image: Buffer = jpeg()) => ({
      publicationId,
      role: "cover",
      image: image.toString("base64"),
      ...extra,
    });
    const modelCalls = () => seen.filter((s) => s.url === "/chat/completions").length;
    let eyes: string;
    const conns = async () => (await ask("GET", "/api/ai/connections")).json() as { id: string }[];
    beforeEach(async () => {
      // The default one (from the outer beforeEach) doesn't read images.
      const res = await ask(
        "POST",
        "/api/ai/connections",
        form({ name: "Eyes", readsImages: true }),
      );
      expect(res.statusCode).toBe(201);
      eyes = res.json().id;
    });

    it("the prompt asks four questions with the file's filament colors, and nothing private", async () => {
      const preview = await ask("POST", "/api/ai/preview", { task: "photoCheck", publicationId });
      expect(preview.statusCode).toBe(200);
      const p = preview.json();
      // The default doesn't read images: the first one that does is shown.
      expect(p.connection).toMatchObject({ id: eyes, name: "Eyes" });
      for (const fact of ["PLA #FF0000", "PETG #000000", "Desk Organizer"])
        expect(p.user).toContain(fact);
      expect(preview.body).not.toContain("SECRET");
    });

    it("the default connection is used when it reads images", async () => {
      const first = (await conns())[0];
      await ask("PATCH", `/api/ai/connections/${first?.id}`, { readsImages: true });
      const p = (
        await ask("POST", "/api/ai/preview", { task: "photoCheck", publicationId })
      ).json();
      expect(p.connection.id).toBe(first?.id);
    });

    it("answers yes, no or unsure for each question, and sends the picture as an image", async () => {
      answer = "yes\nno\nunsure\nmaybe";
      const res = await ask("POST", "/api/ai/photo-check", shot());
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({
        render: "yes",
        blurry: "no",
        cropped: "unsure",
        colors: "unsure",
      });
      const sent = seen.filter((s) => s.url === "/chat/completions").at(-1)?.body ?? "";
      expect(sent).toContain("data:image/jpeg;base64,");
      expect(sent).not.toContain("SECRET");
      // Nothing is saved: the listing's images are as they were.
      expect(db.select().from(schema.publicationImages).all()).toHaveLength(1);
    });

    it("an answer that can't be read is unsure; a prompt of the person's own goes as it is", async () => {
      answer = "I think this is a nice photo.";
      const res = await ask(
        "POST",
        "/api/ai/photo-check",
        shot({ prompt: { system: "", user: "EDITED-PHOTO-PROMPT" } }),
      );
      expect(res.json()).toEqual({
        render: "unsure",
        blurry: "unsure",
        cropped: "unsure",
        colors: "unsure",
      });
      expect(seen.filter((s) => s.url === "/chat/completions").at(-1)?.body).toContain(
        "EDITED-PHOTO-PROMPT",
      );
    });

    it("refuses what is not one small JPEG without camera data, before the model sees it", async () => {
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
      const bad = [
        [shot({}, png), 400, "image_not_jpeg"],
        [shot({ image: "not base64 at all!!" }), 400, "image_not_jpeg"],
        [shot({}, jpeg(true)), 400, "image_has_exif"],
        [shot({}, jpeg(false, 1_500_001)), 413, "image_too_big"],
      ] as const;
      for (const [body, status, code] of bad) {
        const res = await ask("POST", "/api/ai/photo-check", body);
        expect([res.statusCode, res.json().error.code]).toEqual([status, code]);
      }
      // A JPEG of exactly the limit passes.
      expect(
        (await ask("POST", "/api/ai/photo-check", shot({}, jpeg(false, 1_500_000)))).statusCode,
      ).toBe(200);
      expect(modelCalls()).toBe(1);
      // An odd role or a missing picture is a 400 of the schema.
      for (const extra of [{ role: "banner" }, { image: "" }, { publicationId: "nope" }])
        expect((await ask("POST", "/api/ai/photo-check", shot(extra))).statusCode).toBe(400);
    });

    it("without a connection that reads images: 409 ai_no_images, and nothing is sent", async () => {
      await ask("DELETE", `/api/ai/connections/${eyes}`);
      for (const [url, body] of [
        ["/api/ai/preview", { task: "photoCheck", publicationId }],
        ["/api/ai/photo-check", shot()],
        ["/api/ai/photo-check", shot({ connectionId: (await conns())[0]?.id })],
      ] as const) {
        const res = await ask("POST", url, body);
        expect([res.statusCode, res.json().error.code]).toEqual([409, "ai_no_images"]);
      }
      expect(modelCalls()).toBe(0);
    });

    it("keeps the other checks: AI off 409, a hidden listing 404, no ai.use 403, a model failure 502", async () => {
      const editor = (await signedIn(db, app, "editor3", {})).cookie;
      expect((await ask("POST", "/api/ai/photo-check", shot(), editor)).statusCode).toBe(403);
      const user = await signedIn(db, app, "seer2", { "ai.use": true } as never);
      db.update(schema.users)
        .set({ projectRights: { "projects.seeAll": false } })
        .where(eq(schema.users.id, user.user.id))
        .run();
      const hidden = await ask("POST", "/api/ai/photo-check", shot(), user.cookie);
      expect(hidden.statusCode).toBe(404);
      expect(hidden.body).not.toContain("Organizer listing");
      expect(modelCalls()).toBe(0);

      status = 401;
      const failed = await ask("POST", "/api/ai/photo-check", shot());
      expect([failed.statusCode, failed.json().error.code]).toEqual([502, "auth_required"]);
      status = 200;

      await ask("PATCH", "/api/preferences", { aiEnabled: false });
      const off = await ask("POST", "/api/ai/photo-check", shot());
      expect([off.statusCode, off.json().error.code]).toEqual([409, "ai_off"]);
    });
  });
});
