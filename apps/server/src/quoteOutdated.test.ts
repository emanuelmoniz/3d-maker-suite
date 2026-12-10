import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

// Outdated quotes (6.5.0 Step 6b): a quote's project changed since its line was stored.

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db);
});

const send = (method: "POST" | "PATCH" | "PUT", url: string, payload?: object) =>
  app.inject({ method, url, payload });
// Timestamps are to the millisecond: a change right after a save must land later.
const tick = () => new Promise((r) => setTimeout(r, 5));

const quote = {
  production: [],
  unitCost: 100,
  labor: 0,
  failureMargin: 0,
  subtotal: 100,
  markup: 0,
  unitPrice: 100,
  quantity: 1,
  total: 100,
};
const cost = { material: 100, energy: 0, wear: 0, maintenance: 0, total: 100, unpricedGrams: 0 };

async function project(name = "Vase") {
  return (await send("POST", "/api/projects", { name })).json().id as string;
}
async function saveQuote(projectId: string, fields: object = {}) {
  const res = await send("POST", "/api/costs/quotes", {
    projectIds: [projectId],
    validUntil: "2999-12-31",
    form: {},
    cost,
    quote: { ...quote, details: { [projectId]: { grams: 10 } } },
    ...fields,
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json() as {
    id: string;
    outdated: string[];
    quote: { details: Record<string, { project?: unknown }> };
  };
}
async function outdated(id: string) {
  const res = await app.inject(`/api/costs/quotes/${id}`);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().outdated as string[];
}
const listed = async () =>
  Object.fromEntries(
    (await app.inject("/api/costs/quotes"))
      .json()
      .items.map((q: { id: string; outdated: string[] }) => [q.id, q.outdated]),
  );
const addPlate = (projectId: string) =>
  db
    .insert(schema.projectSlicePlates)
    .values({ projectId, file: "vase.3mf", plate: 1, fileSize: 1, fileMtimeMs: 1, fileSha256: "x" })
    .run();

describe("outdated quotes", () => {
  it("marks a renamed project, and a save that takes it again clears it", async () => {
    const p = await project();
    const q = await saveQuote(p);
    expect(q.outdated).toEqual([]);
    expect(q.quote.details[p]?.project).toMatchObject({ name: "Vase", setupAt: null });
    await tick();
    await send("PATCH", `/api/projects/${p}`, { name: "Tall vase" });
    expect(await outdated(q.id)).toEqual([p]);

    // A save that keeps the line (its `project` sent back) keeps the old stamp.
    const kept = await send("PATCH", `/api/costs/quotes/${q.id}`, {
      quote: { ...quote, details: { [p]: { grams: 10, project: null } } },
    });
    expect(kept.json()).toMatchObject({
      outdated: [p],
      quote: { details: { [p]: { project: { name: "Vase" } } } },
    });
    // One without it (Update) takes the project as it is now.
    const taken = await send("PATCH", `/api/costs/quotes/${q.id}`, {
      quote: { ...quote, details: { [p]: { grams: 12 } } },
    });
    expect(taken.json()).toMatchObject({
      outdated: [],
      quote: { details: { [p]: { project: { name: "Tall vase" } } } },
    });
  });

  it("marks a plate setup saved again or sliced again, and a tag change", async () => {
    const p = await project();
    addPlate(p);
    const q = await saveQuote(p);
    expect(q.quote.details[p]?.project).toMatchObject({ setupAt: expect.any(String) });
    await tick();
    db.update(schema.projectSlicePlates)
      .set({ printTimeSeconds: 600, slicedAt: new Date().toISOString() })
      .where(eq(schema.projectSlicePlates.projectId, p))
      .run();
    expect(await outdated(q.id)).toEqual([p]);

    const other = await project("Lid");
    const r = await saveQuote(other);
    await tick();
    addPlate(other);
    expect(await outdated(r.id)).toEqual([other]);

    const s = await saveQuote(other);
    const tag = (await send("POST", "/api/tags", { name: "Gift", color: "#22c55e" })).json().id;
    const put = await send("PUT", `/api/tags/taggings/project/${other}`, { tagIds: [tag] });
    expect(put.statusCode, put.body).toBe(200);
    expect(await outdated(s.id)).toEqual([other]);
  });

  it("doesn't count spool prices, uploads or the typed-in print", async () => {
    const p = await project();
    const q = await saveQuote(p, {
      quote: {
        ...quote,
        details: { [p]: { grams: 10 }, uploads: { grams: 1 }, production: { grams: 2 } },
      },
    });
    await tick();
    db.update(schema.spools).set({ pricePaid: 9999 }).run();
    expect(await outdated(q.id)).toEqual([]);
  });

  it("lists it only while the quote is valid", async () => {
    const p = await project();
    const valid = await saveQuote(p);
    const past = await saveQuote(p, { validUntil: "2000-01-01" });
    const none = await saveQuote(p, { validUntil: null });
    await tick();
    await send("PATCH", `/api/projects/${p}`, { name: "Tall vase" });
    expect(await listed()).toMatchObject({ [valid.id]: [p], [past.id]: [], [none.id]: [] });
    // Its own page still says so.
    expect(await outdated(past.id)).toEqual([p]);
  });

  it("never marks a quote saved before Step 6, and falls back for one without setupAt", async () => {
    const p = await project();
    addPlate(p);
    const old = await saveQuote(p);
    const step6 = await saveQuote(p);
    const at = new Date().toISOString();
    // Before Step 6: no stored project. Step 6: no setupAt, a setup changed before the quote.
    const stamp = (await app.inject(`/api/costs/quotes/${step6.id}`)).json().quote.details[p]
      .project;
    const { setupAt: _, ...withoutSetup } = stamp;
    db.update(schema.quotes)
      .set({ quote: { ...quote, details: { [p]: { grams: 10 } } } })
      .where(eq(schema.quotes.id, old.id))
      .run();
    db.update(schema.quotes)
      .set({ quote: { ...quote, details: { [p]: { project: withoutSetup } } }, updatedAt: at })
      .where(eq(schema.quotes.id, step6.id))
      .run();
    await tick();
    expect(await outdated(step6.id)).toEqual([]);
    db.update(schema.projectSlicePlates)
      .set({ printTimeSeconds: 900 })
      .where(eq(schema.projectSlicePlates.projectId, p))
      .run();
    expect(await outdated(step6.id)).toEqual([p]);
    expect(await outdated(old.id)).toEqual([]);
  });
});
