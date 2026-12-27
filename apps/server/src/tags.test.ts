import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUILT_IN_ROLE_IDS } from "@3d-maker-suite/core";
import { migrateDb, openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";
import { signedIn } from "./testRealDb.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db);
});

const send = (method: "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const tag = async (name: string) =>
  (await send("POST", "/api/tags", { name, color: "#ff0000" })).json();

describe("tags", () => {
  it("names are unique ignoring case", async () => {
    await tag("Gift");
    expect((await send("POST", "/api/tags", { name: "gift", color: "#00ff00" })).statusCode).toBe(
      409,
    );
  });

  it("tags printers, filters lists by tag, and cascades on tag delete", async () => {
    const mk = async (name: string) =>
      (
        await send("POST", "/api/printers", { name, modelId: modelIdFor(db, "Bambu Lab", "P1S") })
      ).json();
    const [a, b] = [await mk("A"), await mk("B")];
    const t = await tag("Workhorse");

    const set = await send("PUT", `/api/tags/taggings/printer/${a.id}`, { tagIds: [t.id, t.id] });
    expect(set.json()).toHaveLength(1);
    const names = async (q = "") =>
      (await app.inject(`/api/printers${q}`)).json().items.map((p: { name: string }) => p.name);
    expect(await names()).toEqual(["A", "B"]);
    expect(await names(`?tagId=${t.id}`)).toEqual(["A"]);

    // Replace, not append.
    await send("PUT", `/api/tags/taggings/printer/${a.id}`, { tagIds: [] });
    expect(await names(`?tagId=${t.id}`)).toEqual([]);

    await send("PUT", `/api/tags/taggings/printer/${b.id}`, { tagIds: [t.id] });
    expect((await app.inject("/api/tags/taggings?entityType=printer")).json()).toHaveLength(1);
    await send("DELETE", `/api/tags/${t.id}`);
    expect((await app.inject("/api/tags/taggings?entityType=printer")).json()).toEqual([]);
  });

  it("rejects unknown items and tags", async () => {
    const t = await tag("X");
    const none = "00000000-0000-4000-8000-000000000000";
    expect(
      (await send("PUT", `/api/tags/taggings/spool/${none}`, { tagIds: [t.id] })).statusCode,
    ).toBe(404);
    const p = (
      await send("POST", "/api/printers", { name: "A", modelId: modelIdFor(db, "x", "y") })
    ).json();
    expect(
      (await send("PUT", `/api/tags/taggings/printer/${p.id}`, { tagIds: [none] })).statusCode,
    ).toBe(400);
  });
});

const quoteBody = {
  name: "Quote",
  form: {},
  cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
  quote: {
    unitCost: 2,
    labor: 0,
    failureMargin: 0,
    subtotal: 2,
    markup: 0,
    unitPrice: 2,
    quantity: 1,
    total: 2,
  },
};
const ALL = ["project", "print", "spool", "printer", "accessory", "quote", "order", "user"];

describe("where a tag can be used (6.9.0 Step 5g)", () => {
  const printer = async (name: string) =>
    (
      await send("POST", "/api/printers", { name, modelId: modelIdFor(db, "Bambu Lab", "A1") })
    ).json().id as string;
  const put = (type: string, id: string, tagIds: string[], cookie?: string) =>
    app.inject({
      method: "PUT",
      url: `/api/tags/taggings/${type}/${id}`,
      payload: { tagIds },
      headers: cookie ? { cookie } : {},
    });

  it("a new tag can be used everywhere unless it says where; no type twice, at least one", async () => {
    expect((await tag("All")).entityTypes).toEqual(ALL);
    const some = await send("POST", "/api/tags", {
      name: "Some",
      color: "#ff0000",
      entityTypes: ["user", "project"],
    });
    expect(some.json().entityTypes).toEqual(["project", "user"]);
    for (const entityTypes of [[], ["print", "print"], ["client"]])
      expect(
        (await send("POST", "/api/tags", { name: "X", color: "#ff0000", entityTypes })).statusCode,
      ).toBe(400);
  });

  it("usage: one row per tag and type, archived items counted", async () => {
    const [a, b] = [await printer("A"), await printer("B")];
    db.update(schema.printers)
      .set({ archivedAt: "2026-01-01" })
      .where(eq(schema.printers.id, b))
      .run();
    const t = await tag("Used");
    await tag("Unused");
    await put("printer", a, [t.id]);
    await put("printer", b, [t.id]);
    const quote = (await send("POST", "/api/costs/quotes", quoteBody)).json();
    await put("quote", quote.id, [t.id]);
    const usage = (await app.inject("/api/tags/usage")).json();
    expect(usage).toHaveLength(2);
    expect(usage).toEqual(
      expect.arrayContaining([
        { tagId: t.id, entityType: "printer", count: 2 },
        { tagId: t.id, entityType: "quote", count: 1 },
      ]),
    );
  });

  it("taking away a type in use: 409 tag_in_use with the counts and nothing changes; detach saves and removes them", async () => {
    const [a, b] = [await printer("A"), await printer("B")];
    const t = await tag("Workhorse");
    await put("printer", a, [t.id]);
    await put("printer", b, [t.id]);
    const patch = (entityTypes: string[], q = "") =>
      send("PATCH", `/api/tags/${t.id}${q}`, { entityTypes, name: "Renamed" });
    // A type nobody uses goes freely.
    expect((await patch(ALL.filter((x) => x !== "user"))).statusCode).toBe(200);
    const refused = await patch(["project"]);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error).toMatchObject({
      code: "tag_in_use",
      details: [{ entityType: "printer", count: 2 }],
    });
    const now = (await app.inject("/api/tags")).json()[0];
    expect(now).toMatchObject({ name: "Renamed", entityTypes: ALL.filter((x) => x !== "user") });
    expect((await app.inject("/api/tags/taggings?entityType=printer")).json()).toHaveLength(2);
    const done = await patch(["project"], "?detach=true");
    expect(done.statusCode).toBe(200);
    expect(done.json().entityTypes).toEqual(["project"]);
    expect((await app.inject("/api/tags/taggings?entityType=printer")).json()).toEqual([]);
  });

  it("tagging an item with a tag not allowed for its type adds the type; quotes, orders and users can be tagged", async () => {
    const t = (
      await send("POST", "/api/tags", { name: "Only", color: "#ff0000", entityTypes: ["printer"] })
    ).json();
    const quote = (await send("POST", "/api/costs/quotes", quoteBody)).json();
    expect((await put("quote", quote.id, [t.id])).json()).toEqual([
      { tagId: t.id, entityType: "quote", entityId: quote.id },
    ]);
    expect((await app.inject("/api/tags")).json()[0].entityTypes).toEqual(["printer", "quote"]);
    const project = (await send("POST", "/api/projects", { name: "P" })).json();
    const order = (
      await send("POST", "/api/orders", { projectIds: [project.id], price: 5 })
    ).json();
    expect((await put("order", order.id, [t.id])).statusCode).toBe(200);
    expect((await app.inject("/api/tags/taggings?entityType=order")).json()).toHaveLength(1);
  });

  it("rights: quotes need costs write, users users.manage, and an Admin-role user's tags only an admin", async () => {
    const quote = (await send("POST", "/api/costs/quotes", quoteBody)).json();
    const t = await tag("Vip");
    const admin = await signedIn(db, app, "admin", {}, BUILT_IN_ROLE_IDS.admin);
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    const manager = await signedIn(db, app, "manager", { "users.manage": true } as never);
    expect((await put("quote", quote.id, [t.id], reader.cookie)).statusCode).toBe(403);
    expect((await put("user", reader.user.id, [t.id], reader.cookie)).statusCode).toBe(403);
    expect((await put("user", reader.user.id, [t.id], manager.cookie)).statusCode).toBe(200);
    const own = await put("user", admin.user.id, [t.id], manager.cookie);
    expect(own.statusCode).toBe(403);
    expect(own.json().error.code).toBe("admin_only");
    expect((await put("user", admin.user.id, [t.id], admin.cookie)).statusCode).toBe(200);
  });

  it("reading: quotes, orders and users' tags only for who reads them; a tag only for those is left out", async () => {
    const quote = (await send("POST", "/api/costs/quotes", quoteBody)).json();
    const mk = async (name: string, entityTypes: string[]) =>
      (await send("POST", "/api/tags", { name, color: "#ff0000", entityTypes })).json();
    const [forQuotes, forUsers, mixed] = [
      await mk("Quotes", ["quote", "order"]),
      await mk("Users", ["user"]),
      await mk("Mixed", ["quote", "project"]),
    ];
    await put("quote", quote.id, [forQuotes.id, mixed.id]);
    // No-users mode reads everything.
    expect((await app.inject("/api/tags")).json()).toHaveLength(3);
    expect((await app.inject("/api/tags/taggings?entityType=quote")).json()).toHaveLength(2);
    const admin = await signedIn(db, app, "admin", {}, BUILT_IN_ROLE_IDS.admin);
    const { user } = await signedIn(db, app, "staff", {});
    await put("user", user.id, [forUsers.id], admin.cookie);
    const blind = await signedIn(db, app, "blind", { costs: "none" });
    const as = (url: string, cookie: string) => app.inject({ url, headers: { cookie } });
    const names = async (cookie: string) =>
      (await as("/api/tags", cookie)).json().map((x: { name: string }) => x.name);
    expect(await names(blind.cookie)).toEqual(["Mixed"]);
    expect((await as("/api/tags/taggings?entityType=quote", blind.cookie)).json()).toEqual([]);
    expect((await as("/api/tags/taggings?entityType=user", blind.cookie)).json()).toEqual([]);
    const seer = await signedIn(db, app, "seer", { "users.manage": true } as never);
    expect(await names(seer.cookie)).toEqual(["Mixed", "Quotes", "Users"]);
    expect((await as("/api/tags/taggings?entityType=user", seer.cookie)).json()).toHaveLength(1);
    expect((await as("/api/tags/taggings?entityType=quote", seer.cookie)).json()).toHaveLength(2);
  });
});

describe("tags from before 6.9.0 Step 5g, read through the API", () => {
  let dir: string;
  afterEach(() => {
    if (db.$client.open) db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps every tag and tagging, and each tag in use knows where it is used", async () => {
    const AT = "2026-01-01T10:00:00.000Z";
    dir = mkdtempSync(join(tmpdir(), "tags-old-"));
    const migrations = join(dir, "migrations");
    cpSync(fileURLToPath(new URL("../../../packages/db/migrations", import.meta.url)), migrations, {
      recursive: true,
    });
    const journalFile = join(migrations, "meta/_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8"));
    journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= 184);
    writeFileSync(journalFile, JSON.stringify(journal));
    db = openDb(join(dir, "app.sqlite"), false);
    migrate(db, { migrationsFolder: migrations });
    db.$client.exec(`
      insert into tags (id, name, color, created_at, updated_at) values
        ('00000000-0000-4000-8000-0000000000a1', 'Gift', '#ff0000', '${AT}', '${AT}'),
        ('00000000-0000-4000-8000-0000000000a2', 'Spare', '#00ff00', '${AT}', '${AT}');
      insert into taggings (tag_id, entity_type, entity_id) values
        ('00000000-0000-4000-8000-0000000000a1', 'project', '00000000-0000-4000-8000-0000000000b1'),
        ('00000000-0000-4000-8000-0000000000a1', 'project', '00000000-0000-4000-8000-0000000000b2'),
        ('00000000-0000-4000-8000-0000000000a1', 'spool', '00000000-0000-4000-8000-0000000000b3');
    `);
    migrateDb(db);
    app = await buildApp(db);
    expect((await app.inject("/api/tags")).json()).toMatchObject([
      { name: "Gift", color: "#ff0000", entityTypes: ["project", "spool"] },
      { name: "Spare", color: "#00ff00", entityTypes: ALL },
    ]);
    expect((await app.inject("/api/tags/taggings?entityType=spool")).json()).toHaveLength(1);
    expect((await app.inject("/api/tags/usage")).json()).toEqual(
      expect.arrayContaining([
        { tagId: "00000000-0000-4000-8000-0000000000a1", entityType: "project", count: 2 },
        { tagId: "00000000-0000-4000-8000-0000000000a1", entityType: "spool", count: 1 },
      ]),
    );
  });
});
