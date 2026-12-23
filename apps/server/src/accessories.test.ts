import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "accessories-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const req = (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const create = async (payload: Record<string, unknown> = {}) =>
  (await req("POST", "/api/accessories", { name: "AMS", type: "AMS", ...payload })).json();
const printer = async (name: string) =>
  (
    await req("POST", "/api/printers", { name, modelId: modelIdFor(db, "Bambu Lab", "P1S") })
  ).json();
const day = (d: number) => new Date(Date.UTC(2026, 0, d)).toISOString();

describe("accessories", () => {
  it("the list starts by #: number sorts by the number, name by the name alone", async () => {
    const beta = await create({ name: "beta", number: 1 });
    const alpha = await create({ name: "Alpha", number: 2 });
    const gamma = await create({ name: "gamma", number: 10 });
    const list = async (q: string) =>
      (await req("GET", `/api/accessories${q}`)).json().items.map((a: { id: string }) => a.id);
    expect(await list("?sort=number")).toEqual([beta.id, alpha.id, gamma.id]);
    expect(await list("?sort=name")).toEqual([alpha.id, beta.id, gamma.id]);
    expect(await list("")).toEqual([beta.id, alpha.id, gamma.id]);
    // The # filter takes a range; the name search still finds the number and the name.
    expect(await list("?number=2..10")).toEqual([alpha.id, gamma.id]);
    expect(await list("?name=10")).toEqual([gamma.id]);
  });

  it("numbers, CRUD, state validation, types, archive/restore", async () => {
    const a = await create();
    expect(a).toMatchObject({ number: 1, state: "working", printerId: null, archivedAt: null });
    expect((await create({ name: "Hotend", type: "Hotend", number: 5 })).number).toBe(5);
    const taken = await req("POST", "/api/accessories", { name: "X", type: "AMS", number: 5 });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe("accessory_number_taken");
    expect((await req("PATCH", `/api/accessories/${a.id}`, { state: "nope" })).statusCode).toBe(
      400,
    );
    expect((await req("PATCH", `/api/accessories/${a.id}`, { serial: "S1" })).json().serial).toBe(
      "S1",
    );
    expect((await req("GET", "/api/accessories/types")).json()).toEqual(["AMS", "Hotend"]);
    expect((await req("GET", "/api/accessories?name=01-ams")).json().items).toHaveLength(1);
    expect((await req("PATCH", `/api/accessories/${a.id}`, { powerW: 25 })).json().powerW).toBe(25);
    expect((await req("GET", "/api/accessories?powerW=20..30")).json().items).toHaveLength(1);
    expect((await req("GET", "/api/accessories?sort=-powerW")).json().items[0].id).toBe(a.id);

    expect((await req("PATCH", `/api/accessories/${a.id}`, { archived: true })).statusCode).toBe(
      200,
    );
    expect((await req("GET", "/api/accessories")).json().total).toBe(1);
    expect((await req("GET", "/api/accessories?archived=true")).json().total).toBe(1);
    await req("PATCH", `/api/accessories/${a.id}`, { archived: false });
    expect((await req("GET", "/api/accessories")).json().total).toBe(2);
  });

  it("an archived accessory can't be put on a printer until it is restored", async () => {
    const a = await create();
    const p = await printer("P1");
    await req("PATCH", `/api/accessories/${a.id}`, { archived: true });
    const body = { printerId: p.id, installedAt: day(1), removedAt: null };
    const refused = await req("POST", `/api/accessories/${a.id}/installs`, body);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe("accessory_archived");
    await req("PATCH", `/api/accessories/${a.id}`, { archived: false });
    expect((await req("POST", `/api/accessories/${a.id}/installs`, body)).statusCode).toBe(201);
  });

  it("install, remove, install again; overlaps and bad dates are refused", async () => {
    const a = await create();
    const [p1, p2] = [await printer("A"), await printer("B")];
    const base = `/api/accessories/${a.id}/installs`;
    const install = (printerId: string, d: number) =>
      req("POST", base, { printerId, installedAt: day(d) });

    const first = await install(p1.id, 10);
    expect(first.statusCode).toBe(201);
    expect(first.json()).toMatchObject({ removedAt: null, printerLabel: "01-A" });
    expect((await req("GET", `/api/accessories/${a.id}`)).json().printerId).toBe(p1.id);
    expect((await req("GET", `/api/accessories?printerId=${p1.id}`)).json().total).toBe(1);
    // Still on p1: a second install anywhere overlaps.
    expect((await install(p2.id, 20)).json().error.code).toBe("install_overlap");
    // Still installed: archiving is refused.
    expect((await req("PATCH", `/api/accessories/${a.id}`, { archived: true })).statusCode).toBe(
      409,
    );

    const remove = (id: string, d: number) => req("PATCH", `${base}/${id}`, { removedAt: day(d) });
    expect((await remove(first.json().id, 5)).statusCode).toBe(400);
    expect((await remove(first.json().id, 15)).json().removedAt).toBe(day(15));
    expect((await req("GET", `/api/accessories/${a.id}`)).json().printerId).toBeNull();

    // Inside the closed period: overlap. On its removal day: fine.
    expect((await install(p2.id, 12)).statusCode).toBe(409);
    const second = await install(p2.id, 15);
    expect(second.statusCode).toBe(201);
    // Moving the first period's end past the second's start overlaps.
    expect((await remove(first.json().id, 16)).statusCode).toBe(409);
    // An open period started earlier would cover the closed one.
    await remove(second.json().id, 20);
    expect((await install(p1.id, 1)).statusCode).toBe(409);

    const history = (await req("GET", base)).json();
    expect(history.map((h: { printerLabel: string }) => h.printerLabel)).toEqual(["02-B", "01-A"]);
    expect((await req("DELETE", `${base}/${first.json().id}`)).statusCode).toBe(204);
    expect((await req("GET", base)).json()).toHaveLength(1);
    expect((await install(p1.id, 1)).statusCode).toBe(409); // still covers the 15th-20th
    expect((await install(p1.id, 21)).statusCode).toBe(201);
  });

  it("a past period in one go; a printer with an accessory on it can't be archived", async () => {
    const a = await create();
    const p = await printer("A");
    const base = `/api/accessories/${a.id}/installs`;
    const past = (from: number, to: number) =>
      req("POST", base, { printerId: p.id, installedAt: day(from), removedAt: day(to) });
    expect((await past(1, 5)).json()).toMatchObject({ removedAt: day(5) });
    expect((await past(3, 8)).json().error.code).toBe("install_overlap");
    expect((await past(9, 8)).statusCode).toBe(400);
    expect((await req("GET", `/api/accessories/${a.id}`)).json().printerId).toBeNull();
    expect((await req("PATCH", `/api/printers/${p.id}`, { archived: true })).statusCode).toBe(200);
    await req("PATCH", `/api/printers/${p.id}`, { archived: false });

    const open = (await req("POST", base, { printerId: p.id, installedAt: day(10) })).json();
    const archive = await req("PATCH", `/api/printers/${p.id}`, { archived: true });
    expect(archive.json().error.code).toBe("printer_has_accessories");
    await req("PATCH", `${base}/${open.id}`, { removedAt: day(11) });
    expect((await req("PATCH", `/api/printers/${p.id}`, { archived: true })).statusCode).toBe(200);
  });

  it("created on a printer in one go; an unknown printer creates nothing (6.4.0 Step 13)", async () => {
    const p = await printer("A1");
    const made = await req("POST", "/api/accessories", {
      name: "AMS Lite",
      type: "AMS",
      serial: "SN1",
      install: { printerId: p.id, installedAt: day(5) },
    });
    expect(made.statusCode).toBe(201);
    expect(made.json()).toMatchObject({ serial: "SN1", printerId: p.id, installedAt: day(5) });
    const bad = await req("POST", "/api/accessories", {
      name: "X",
      type: "AMS",
      install: { printerId: "00000000-0000-4000-8000-000000000000", installedAt: day(5) },
    });
    expect(bad.statusCode).toBe(400);
    expect((await req("GET", "/api/accessories")).json().total).toBe(1);
  });

  it("a move ends its install the day the new one starts; not before it began", async () => {
    const a = await create();
    const [p1, p2] = [await printer("A"), await printer("B")];
    const base = `/api/accessories/${a.id}/installs`;
    await req("POST", base, { printerId: p1.id, installedAt: day(10) });
    // Without `move` it is still an overlap.
    expect((await req("POST", base, { printerId: p2.id, installedAt: day(20) })).statusCode).toBe(
      409,
    );
    const early = await req("POST", base, { printerId: p2.id, installedAt: day(5), move: true });
    expect(early.statusCode).toBe(400);
    expect(early.json().error.code).toBe("invalid_dates");
    const moved = await req("POST", base, { printerId: p2.id, installedAt: day(20), move: true });
    expect(moved.statusCode).toBe(201);
    const installs = (await req("GET", base)).json();
    expect(installs).toMatchObject([
      { printerId: p2.id, installedAt: day(20), removedAt: null },
      { printerId: p1.id, installedAt: day(10), removedAt: day(20) },
    ]);
  });

  it("photo and tags", async () => {
    const a = await create();
    const put = await app.inject({
      method: "PUT",
      url: `/api/accessories/${a.id}/photo`,
      headers: { "content-type": "image/png" },
      payload: Buffer.from([137, 80, 78, 71]),
    });
    expect(put.json().photoPath).toBe(`photos/${a.id}.png`);
    expect((await req("GET", `/api/accessories/${a.id}/photo`)).statusCode).toBe(200);
    expect((await req("DELETE", `/api/accessories/${a.id}/photo`)).statusCode).toBe(204);
    expect((await req("GET", `/api/accessories/${a.id}`)).json().photoPath).toBeNull();

    await create({ name: "Other" });
    const tag = (await req("POST", "/api/tags", { name: "Spare", color: "#ff0000" })).json();
    expect(
      (await req("PUT", `/api/tags/taggings/accessory/${a.id}`, { tagIds: [tag.id] })).statusCode,
    ).toBeLessThan(300);
    const items = (await req("GET", `/api/accessories?tagId=${tag.id}`)).json().items;
    expect(items.map((x: { id: string }) => x.id)).toEqual([a.id]);
  });

  it("notes timeline", async () => {
    const a = await create();
    const base = `/api/accessories/${a.id}/comments`;
    const c = (await req("POST", base, { body: "Cleaned the feeder" })).json();
    await req("POST", base, { body: "Second" });
    await req("PATCH", `${base}/${c.id}`, { pinned: true });
    expect((await req("GET", base)).json().map((x: { body: string }) => x.body)).toEqual([
      "Cleaned the feeder",
      "Second",
    ]);
    expect((await req("DELETE", `${base}/${c.id}`)).statusCode).toBe(204);
    expect((await req("GET", base)).json()).toHaveLength(1);
  });
});
