import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, schema } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";
import { insertPreset } from "./testSeed.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "printers-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const create = async (payload: Record<string, unknown> = {}) =>
  (
    await app.inject({
      method: "POST",
      url: "/api/printers",
      payload: { name: "P1", modelId: modelIdFor(db, "Bambu Lab", "P1S"), ...payload },
    })
  ).json();

describe("printers", () => {
  it("get the next free number, or the one given; a taken one is a 409", async () => {
    expect((await create()).number).toBe(1);
    expect((await create({ name: "P2", number: 7 })).number).toBe(7);
    expect((await create({ name: "P3" })).number).toBe(8);
    const taken = await app.inject({
      method: "POST",
      url: "/api/printers",
      payload: { name: "P4", number: 7, modelId: modelIdFor(db, "Bambu Lab", "P1S") },
    });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe("printer_number_taken");
    const first = await create({ name: "P5" });
    const patch = (number: number) =>
      app.inject({ method: "PATCH", url: `/api/printers/${first.id}`, payload: { number } });
    expect((await patch(7)).statusCode).toBe(409);
    expect((await patch(first.number)).statusCode).toBe(200); // its own number is free
    expect((await patch(20)).json().number).toBe(20);
    // The display name leads the filter and the sort.
    const list = (q: string) => app.inject(`/api/printers${q}`).then((r) => r.json().items);
    expect(await list("?name=20-p5")).toHaveLength(1);
    expect((await list("?sort=-name")).map((p: { number: number }) => p.number)).toEqual([
      20, 8, 7, 1,
    ]);
  });

  it("the list starts by #: number sorts by the number, name by the name alone", async () => {
    const beta = await create({ name: "beta", number: 1 });
    const alpha = await create({ name: "Alpha", number: 2 });
    const gamma = await create({ name: "gamma", number: 10 });
    const list = async (q: string) =>
      (await app.inject(`/api/printers${q}`)).json().items.map((p: { id: string }) => p.id);
    expect(await list("?sort=number")).toEqual([beta.id, alpha.id, gamma.id]);
    expect(await list("?sort=name")).toEqual([alpha.id, beta.id, gamma.id]);
    expect(await list("?sort=-name")).toEqual([gamma.id, beta.id, alpha.id]);
    expect(await list("")).toEqual([beta.id, alpha.id, gamma.id]);
    // The # filter takes a range; the name search still finds the number and the name.
    expect(await list("?number=2..10")).toEqual([alpha.id, gamma.id]);
    expect(await list("?name=10")).toEqual([gamma.id]);
    expect(await list("?name=gam")).toEqual([gamma.id]);
  });

  it("machine preset: by model and nozzle on its own, a pick sets the nozzle", async () => {
    const p1s = modelIdFor(db, "Bambu Lab", "P1S");
    const x1c = modelIdFor(db, "Bambu Lab", "X1C");
    const machine = (name: string, printerModelId: string, nozzleDiameterMm: number) =>
      insertPreset(db, "machinePresets", { name, printerModelId, nozzleDiameterMm }).id;
    // A user preset sorts after the system one: only system presets slice.
    insertPreset(db, "machinePresets", {
      name: "A mine",
      printerModelId: p1s,
      sourcePreset: "bambu-studio:user/A mine",
    });
    const p04 = machine("P1S 0.4", p1s, 0.4);
    const p06 = machine("P1S 0.6", p1s, 0.6);
    const x04 = machine("X1C 0.4", x1c, 0.4);
    const patch = (id: string, payload: object) =>
      app.inject({ method: "PATCH", url: `/api/printers/${id}`, payload });

    const p = await create();
    expect(p.machinePresetId).toBe(p04);
    // The model changes: its machine preset follows.
    expect((await patch(p.id, { modelId: x1c })).json().machinePresetId).toBe(x04);
    expect((await patch(p.id, { modelId: p1s })).json().machinePresetId).toBe(p04);
    const picked = (await patch(p.id, { machinePresetId: p06 })).json();
    expect(picked).toMatchObject({ machinePresetId: p06, nozzleDiameterMm: 0.6 });
    // Another field leaves a pick alone.
    expect((await patch(p.id, { name: "Renamed" })).json().machinePresetId).toBe(p06);
    // A nozzle with no preset: none.
    expect((await patch(p.id, { nozzleDiameterMm: 0.8 })).json().machinePresetId).toBeNull();
    // Automatic (null) picks again, for the nozzle it has.
    await patch(p.id, { nozzleDiameterMm: 0.4 });
    expect((await patch(p.id, { machinePresetId: null })).json().machinePresetId).toBe(p04);
    const wrong = await patch(p.id, { machinePresetId: x04 });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().error.code).toBe("invalid_machine_preset");
    // No preset for the model: none, and the printer is still added.
    expect((await create({ modelId: modelIdFor(db, "Prusa", "MK4") })).machinePresetId).toBeNull();
  });

  it("CRUD, state validation, archive/restore", async () => {
    const p = await create({ powerW: 120, purchasePrice: 59900 });
    expect(p).toMatchObject({ state: "working", powerW: 120, archivedAt: null });

    const patch = (payload: Record<string, unknown>) =>
      app.inject({ method: "PATCH", url: `/api/printers/${p.id}`, payload });
    expect((await patch({ state: "maintenance" })).json().state).toBe("maintenance");
    const bad = await patch({ state: "exploded" });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("invalid_state");

    const list = async (q = "") => (await app.inject(`/api/printers${q}`)).json();
    expect((await list("?state=maintenance")).total).toBe(1);
    expect((await list("?state=working")).total).toBe(0);

    expect((await patch({ archived: true })).statusCode).toBe(200);
    expect((await list()).total).toBe(0);
    expect((await list("?archived=true")).total).toBe(1);
    expect((await patch({ archived: false })).json().archivedAt).toBeNull();
    expect((await list()).total).toBe(1);

    expect((await app.inject(`/api/printers/${crypto.randomUUID()}`)).statusCode).toBe(404);
  });

  it("stats: period filter, energy fallback to powerW", async () => {
    const p = await create({ powerW: 100 });
    const base = { printerId: p.id, title: "t", outcome: "success" } as const;
    db.insert(schema.prints)
      .values([
        {
          ...base,
          startedAt: "2026-01-10T10:00:00.000Z",
          durationSec: 3600,
          energyWh: 90,
          energySource: "measured",
        },
        {
          ...base,
          startedAt: "2026-02-10T10:00:00.000Z",
          durationSec: 7200,
          outcome: "failed",
          failureReason: "x",
        },
      ])
      .run();
    const stats = async (q = "") => (await app.inject(`/api/printers/${p.id}/stats${q}`)).json();
    expect(await stats()).toMatchObject({
      printCount: 2,
      failedCount: 1,
      totalSec: 10800,
      energyWh: 290,
    });
    expect(await stats("?from=2026-02-01")).toMatchObject({
      printCount: 1,
      totalSec: 7200,
      energyWh: 200,
    });

    // The list shows lifetime usage: corrections plus logged prints; sortable and filterable.
    const old = await create({ name: "Old" });
    db.insert(schema.usageCorrections)
      .values(
        [p, old].map((x) => ({ printerId: x.id, deltaSec: 3600, deltaPrints: 5, note: null })),
      )
      .run();
    const list = async (q: string) => (await app.inject(`/api/printers${q}`)).json().items;
    expect(await list("?sort=-prints")).toMatchObject([
      { id: p.id, prints: 7, runtimeSec: 3600 + 10800 },
      { id: old.id, prints: 5, runtimeSec: 3600 },
    ]);
    expect((await list("?sort=runtimeSec"))[0].id).toBe(old.id);
    expect(await list("?prints=6..10")).toMatchObject([{ id: p.id }]);

    // Success rate = successes / logged prints (as the printer page); null without prints.
    expect(await list("?sort=-successRate")).toMatchObject([
      { id: p.id, successRate: 50 },
      { id: old.id, successRate: null },
    ]);
    expect(await list("?successRate=40..60")).toMatchObject([{ id: p.id }]);
    expect(await list(`?runtimeSec=10000..`)).toMatchObject([{ id: p.id }]);
  });

  it("comments: pinned first, status, delete", async () => {
    const p = await create();
    const url = `/api/printers/${p.id}/comments`;
    const add = async (payload: Record<string, unknown>) =>
      (await app.inject({ method: "POST", url, payload })).json();
    const a = await add({ body: "X axis issue" });
    const b = await add({ body: "Part ordered", pinned: true });
    expect((await app.inject({ method: "POST", url, payload: { body: "  " } })).statusCode).toBe(
      400,
    );

    const bodies = async () => (await app.inject(url)).json().map((c: { body: string }) => c.body);
    expect(await bodies()).toEqual(["Part ordered", "X axis issue"]);

    const resolved = await app.inject({
      method: "PATCH",
      url: `${url}/${a.id}`,
      payload: { status: "resolved", pinned: true },
    });
    expect(resolved.json()).toMatchObject({ status: "resolved", pinned: true });

    expect((await app.inject({ method: "DELETE", url: `${url}/${b.id}` })).statusCode).toBe(204);
    expect(await bodies()).toEqual(["X axis issue"]);
    expect((await app.inject({ method: "DELETE", url: `${url}/${b.id}` })).statusCode).toBe(404);
  });

  it("photo: upload, serve, reject other types, remove", async () => {
    const p = await create();
    const url = `/api/printers/${p.id}/photo`;
    expect((await app.inject(url)).statusCode).toBe(404);

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    const put = await app.inject({
      method: "PUT",
      url,
      headers: { "content-type": "image/png" },
      payload: png,
    });
    expect(put.json().photoPath).toBe(`photos/${p.id}.png`);
    const got = await app.inject(url);
    expect(got.headers["content-type"]).toBe("image/png");
    expect(got.rawPayload.equals(png)).toBe(true);

    const txt = await app.inject({
      method: "PUT",
      url,
      headers: { "content-type": "text/plain" },
      payload: "nope",
    });
    expect(txt.statusCode).toBe(415);

    expect((await app.inject({ method: "DELETE", url })).statusCode).toBe(204);
    expect((await app.inject(url)).statusCode).toBe(404);
  });
});

describe("catalog: brands, printer models, machine presets", () => {
  const send = async (method: "POST" | "PATCH" | "DELETE", url: string, payload?: object) => {
    const res = await app.inject({ method, url, payload });
    return { status: res.statusCode, body: res.statusCode === 204 ? null : res.json() };
  };

  it("CRUD, unique names, unknown parents, delete only when unused", async () => {
    const brand = (await send("POST", "/api/brands", { name: "Acme", url: "https://acme.test" }))
      .body;
    expect((await send("POST", "/api/brands", { name: "ACME" })).body.error.code).toBe("duplicate");
    expect((await send("POST", "/api/brands", { name: "B", url: "nope" })).status).toBe(400);

    const missing = crypto.randomUUID();
    expect(
      (await send("POST", "/api/printer-models", { brandId: missing, model: "X" })).body.error.code,
    ).toBe("invalid_reference");
    const model = (
      await send("POST", "/api/printer-models", { brandId: brand.id, model: "X1", powerW: 300 })
    ).body;
    expect(model).toMatchObject({ powerW: 300, imagePath: null });
    expect((await app.inject("/api/printer-models?model=acme%20x")).json().total).toBe(1);
    // A model named with its brand, as slicers do, isn't searched as "Acme Acme X2".
    await send("POST", "/api/printer-models", { brandId: brand.id, model: "Acme X2" });
    expect((await app.inject("/api/printer-models?model=acme%20x2")).json().total).toBe(1);
    expect((await app.inject("/api/printer-models?model=acme%20acme")).json().total).toBe(0);

    // A preset is a slicer file (ADR-0020): nothing makes or edits one, it archives and restores.
    expect(
      (await send("POST", "/api/machine-presets", { name: "M", printerModelId: model.id })).status,
    ).toBe(404);
    const preset = insertPreset(db, "machinePresets", {
      name: "Acme X1 0.4",
      printerModelId: model.id,
    });
    expect(
      (await send("PATCH", `/api/machine-presets/${preset.id}`, { name: "Mine" })).status,
    ).toBe(400);
    expect(
      (await send("PATCH", `/api/machine-presets/${preset.id}`, { archived: true })).body,
    ).toMatchObject({ nozzleDiameterMm: 0.4, archivedAt: expect.any(String), use: "unused" });
    expect(
      (await send("PATCH", `/api/machine-presets/${preset.id}`, { archived: false })).body,
    ).toMatchObject({ archivedAt: null, source: "bambu-studio:system" });
    // Before 5.5 presets were profiles (ADR-0021): the old paths still answer.
    expect((await app.inject(`/api/machine-profiles/${preset.id}?x=1`)).json()).toMatchObject({
      id: preset.id,
    });
    expect((await app.inject("/api/print-profiles?name=x")).json()).toEqual(
      (await app.inject("/api/process-presets?name=x")).json(),
    );
    expect((await app.inject("/api/filament/profiles")).statusCode).toBe(200);
    // An older one made by hand stays archived: no slicer has its file.
    const byHand = insertPreset(db, "machinePresets", {
      name: "Mine",
      printerModelId: model.id,
      sourcePreset: null,
      archivedAt: "2026-01-01T00:00:00.000Z",
    });
    const restore = await send("PATCH", `/api/machine-presets/${byHand.id}`, { archived: false });
    expect([restore.status, restore.body.error.code]).toEqual([409, "hand_made"]);

    expect((await create({ modelId: missing })).error.code).toBe("invalid_model");
    const printer = await create({ modelId: model.id });
    expect(
      (
        await send("POST", "/api/prints", {
          printerId: printer.id,
          machinePresetId: missing,
          title: "t",
          startedAt: "2026-01-01T00:00:00.000Z",
          outcome: "success",
        })
      ).body.error.code,
    ).toBe("invalid_machine_preset");

    expect((await send("DELETE", `/api/brands/${brand.id}`)).body.error.code).toBe("in_use");
    expect((await send("DELETE", `/api/printer-models/${model.id}`)).status).toBe(409);
    expect((await send("DELETE", `/api/machine-presets/${preset.id}`)).status).toBe(204);
    expect((await send("PATCH", `/api/brands/${brand.id}`, { name: "Acme Inc" })).body.name).toBe(
      "Acme Inc",
    );
  });

  it("presets filter by brand and source; models by slicer", async () => {
    const acme = (await send("POST", "/api/brands", { name: "Acme" })).body;
    const zed = (await send("POST", "/api/brands", { name: "Zed" })).body;
    const model = (await send("POST", "/api/printer-models", { brandId: acme.id, model: "X1" }))
      .body;
    const other = (await send("POST", "/api/printer-models", { brandId: zed.id, model: "Z1" }))
      .body;
    insertPreset(db, "machinePresets", {
      name: "M1",
      printerModelId: model.id,
      sourcePreset: "orca-slicer:system/M1",
    });
    insertPreset(db, "machinePresets", {
      name: "M2",
      printerModelId: other.id,
      sourcePreset: null,
    });
    insertPreset(db, "processPresets", {
      name: "P1",
      printerModelId: other.id,
      sourcePreset: "bambu-studio:user/P1",
    });
    const total = async (url: string) => (await app.inject(url)).json().total;
    expect(await total(`/api/machine-presets?brandId=${acme.id}`)).toBe(1);
    expect(await total("/api/machine-presets?source=orca-slicer:system")).toBe(1);
    expect(await total("/api/machine-presets?source=hand")).toBe(1);
    expect(await total(`/api/process-presets?brandId=${zed.id}`)).toBe(1);
    expect(await total("/api/process-presets?source=orca-slicer:system,bambu-studio:user")).toBe(1);
    // Brands and models weren't imported: by hand.
    expect(await total("/api/brands?source=hand")).toBe(2);
    expect(await total("/api/printer-models?slicer=orca-slicer")).toBe(1);
    expect(await total("/api/printer-models?slicer=orca-slicer,bambu-studio")).toBe(2);
    expect(await total("/api/brands?slicer=bambu-studio")).toBe(1);
    const names = async (url: string) =>
      (await app.inject(url)).json().items.map((i: { name: string }) => i.name);
    expect(await names("/api/brands?sort=-slicer")).toEqual(["Acme", "Zed"]);
    expect(await names("/api/machine-presets?sort=-brand")).toEqual(["M2", "M1"]);
    expect(await names("/api/machine-presets?sort=source")).toEqual(["M2", "M1"]);
    expect(await names("/api/process-presets?sort=source")).toEqual(["P1"]);
  });

  it("model image and brand logo", async () => {
    const brand = (await send("POST", "/api/brands", { name: "Acme" })).body;
    const model = (await send("POST", "/api/printer-models", { brandId: brand.id, model: "X1" }))
      .body;
    const put = (url: string) =>
      app.inject({
        method: "PUT",
        url,
        headers: { "content-type": "image/webp" },
        payload: Buffer.from([1, 2, 3]),
      });
    expect((await put(`/api/printer-models/${model.id}/image`)).json().imagePath).toBe(
      `models/${model.id}.webp`,
    );
    expect((await put(`/api/brands/${brand.id}/logo`)).json().logoPath).toBe(
      `brands/${brand.id}.webp`,
    );
    expect((await app.inject(`/api/brands/${brand.id}/logo`)).headers["content-type"]).toBe(
      "image/webp",
    );
  });
});
