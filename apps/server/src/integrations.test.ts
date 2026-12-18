import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fixture,
  type MockState,
  mockAdapter,
  mockLoginAdapter,
} from "@3d-maker-suite/adapter-mock";
import {
  type ExternalPrint,
  type ImportPreview,
  type IntegrationAdapter,
  IntegrationError,
  type IntegrationErrorCode,
  type NewSpoolField,
  SYNC_FREQUENCIES,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { loadKey } from "@3d-maker-suite/host";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { buildApp } from "./app.ts";
import { catalogName } from "./integrations/imports.ts";
import { printerRows, spoolRows } from "./integrations/sourceRows.ts";
import { createSyncer, schedulePattern } from "./integrations/sync.ts";
import { modelIdFor } from "./lib/catalog.ts";
import { reviewer } from "./testReview.ts";
import { insertPreset } from "./testSeed.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let state: MockState;
// Reviews keep their rows (and confirms a backup) in the data folder.
let dataDir: string;

beforeEach(async () => {
  db = openDb(":memory:");
  state = fixture();
  dataDir = mkdtempSync(join(tmpdir(), "integrations-"));
  // The mock vendor plus one with an email-code sign-in: password "pw", then code "123456".
  app = await buildApp(db, false, dataDir, {
    adapters: [mockAdapter(state), mockLoginAdapter(state)],
  });
  // The mock's prints ("Mock print 1") are of this project's file, so a run can import them.
  db.insert(schema.projects)
    .values({
      number: 900,
      name: "mock",
      meta: { files: [{ path: "Mock print.3mf", kind: "model", size: 1 }] },
    })
    .run();
});
afterEach(() => rmSync(dataDir, { recursive: true, force: true }));

const send = (method: "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const firstPrint = () => state.prints[0] as ExternalPrint;
const mockProject = () =>
  db.select().from(schema.projects).where(eq(schema.projects.number, 900)).get()?.id ?? "";
const get = async (url: string) => (await app.inject(url)).json();

const create = async () =>
  (
    await send("POST", "/api/integrations", {
      adapterId: "mock",
      secrets: { token: "s3cr3t-token" },
    })
  ).json();
const syncType = async (id: string, type: string) =>
  (await send("POST", `/api/integrations/${id}/sync`, { type })).json();
/** Printers, then prints (one run each, as the scheduler does); the counts are added up. */
const sync = async (id: string) => {
  const printers = await syncType(id, "printers");
  if (printers.status !== "ok") return printers;
  const prints = await syncType(id, "prints");
  return {
    ...prints,
    created: printers.created + prints.created,
    skipped: printers.skipped + prints.skipped,
  };
};
const setPolicy = (id: string, type: string, policy: object) =>
  send("PATCH", `/api/integrations/${id}`, { policies: [{ type, ...policy }] });
/** A PLA spool; the mock's prints use PLA #ff8800, so one of that colour is their match. */
const spool = async (colorHex = "#ff8800", initialGrams = 1000) => {
  const material =
    (await get("/api/filament-materials")).items[0] ??
    (await send("POST", "/api/filament-materials", { name: "PLA" })).json();
  return (
    await send("POST", "/api/filament/spools", { materialId: material.id, colorHex, initialGrams })
  ).json();
};
const left = async (id: string) => (await get(`/api/filament/spools/${id}`)).remainingGrams;
const review = reviewer(() => app);
const printsReview = async (id: string, q = "") =>
  (await review.open(`/api/import/integration/${id}/prints${q}`)).json() as ImportPreview;
const watermark = () =>
  db.select().from(schema.syncPolicies).where(eq(schema.syncPolicies.type, "prints")).get()
    ?.cursor ?? null;

describe("integrations", () => {
  it("stores secrets encrypted and never returns them", async () => {
    const res = await send("POST", "/api/integrations", {
      adapterId: "mock",
      secrets: { token: "s3cr3t-token" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ hasSecrets: true, status: "new" });
    expect(res.body).not.toContain("s3cr3t");
    const row = db.select().from(schema.integrations).get();
    expect(row?.secrets).toBeTruthy();
    expect(row?.secrets).not.toContain("s3cr3t");
    expect((await send("POST", `/api/integrations/${res.json().id}/test`)).json()).toEqual({
      ok: true,
    });
  });

  it("rejects unknown adapters and invalid config or secrets", async () => {
    const post = (body: object) =>
      send("POST", "/api/integrations", { adapterId: "mock", ...body });
    expect((await post({ adapterId: "nope" })).json().error.code).toBe("unknown_adapter");
    expect((await post({ config: { label: 1 } })).json().error.code).toBe("invalid_config");
    expect((await post({ secrets: {} })).json().error.code).toBe("invalid_secrets");
  });

  it("syncs printers and prints end to end, and re-syncs without duplicates", async () => {
    const { id } = await create();
    const known = modelIdFor(db, "mock ", "m1"); // the adapter sends "Mock"/"M1": reused, any case
    const s = await spool();
    const run = await sync(id);
    expect(run).toMatchObject({ status: "ok", trigger: "manual", created: 4, skipped: 0 });

    const printers = db.select().from(schema.printers).all();
    expect(printers).toHaveLength(1);
    expect(printers[0]).toMatchObject({ origin: "integration", integrationId: id, modelId: known });
    expect(db.select().from(schema.brands).all()).toHaveLength(1);
    const prints = (await get("/api/prints?sort=startedAt")).items;
    expect(prints).toHaveLength(3); // 2 pages from the adapter
    expect(prints[1]).toMatchObject({
      origin: "integration",
      externalId: "job-2",
      outcome: "failed",
      failureReason: "Spaghetti",
      printerId: printers[0]?.id,
    });
    expect(prints[0].usages).toMatchObject([{ grams: 10, slot: 0, spoolId: s.id }]);
    expect(await left(s.id)).toBe(940);
    expect(await get(`/api/integrations/${id}`)).toMatchObject({ status: "ok", lastError: null });

    // Local edits win: a re-sync skips the rows it already imported.
    await send("PATCH", `/api/prints/${prints[0].id}`, { title: "Renamed" });
    // Inside the overlap window, so the adapter returns them again.
    for (const p of state.prints) p.startedAt = new Date().toISOString();
    state.prints.push({ ...firstPrint(), externalId: "job-9", title: "Mock print 9" });
    expect(await sync(id)).toMatchObject({ status: "ok", created: 1, skipped: 4, pending: 0 });
    const after = (await get("/api/prints?sort=startedAt")).items;
    expect(after).toHaveLength(4);
    expect(after[0].title).toBe("Renamed");
    expect((await get(`/api/integrations/${id}/runs`)).items).toHaveLength(4);
  });

  it("a review without a range offers the prints since the last sync, and older ones never imported", async () => {
    const { id } = await create();
    await spool();
    await sync(id);
    // Before the last sync: imported ones stay out, one never imported comes back however old.
    const before = new Date(Date.now() - 3600 * 1000).toISOString();
    for (const p of state.prints) p.startedAt = before;
    const old = new Date(Date.UTC(2020, 0, 1)).toISOString();
    state.prints.push({
      ...firstPrint(),
      externalId: "job-7",
      title: "Mock print 7",
      startedAt: old,
    });
    const later = new Date(Date.now() + 60 * 1000).toISOString();
    state.prints.push(
      { ...firstPrint(), externalId: "job-8", title: "Mock print 8", startedAt: before },
      { ...firstPrint(), externalId: "job-9", title: "Mock print 9", startedAt: later },
    );
    const p = await printsReview(id);
    expect(p.rows.map((r) => [r.values.title, r.status])).toEqual([
      ["Mock print 7", "new"],
      ["Mock print 8", "new"],
      ["Mock print 9", "new"],
    ]);
  });

  it("links a print to the project its title names and fills in a plate sent later", async () => {
    const { id } = await create();
    const file = (path: string) => ({ path, kind: "model", size: 1 });
    let n = 0;
    const project = (name: string, files: string[]) =>
      db
        .insert(schema.projects)
        .values({ number: ++n, name, meta: { files: files.map(file) } })
        .returning()
        .get();
    const boat = project("Boat", ["model/Benchy.3mf"]);
    project("Box A", ["box.3mf"]);
    project("Box B", ["box.3mf"]);
    await spool();
    const [first, second] = state.prints as [ExternalPrint, ExternalPrint];
    first.title = "benchy_plate_2";
    second.title = "box"; // two projects have a box.3mf: recorded without one, never held back
    expect(await sync(id)).toMatchObject({ pending: 0 });
    const row = (p: ExternalPrint) =>
      db.select().from(schema.prints).where(eq(schema.prints.externalId, p.externalId)).get();
    expect(row(first)).toMatchObject({ projectId: boat.id, plate: null });
    // Nobody chose "no project": linking by title may still give it one.
    expect(row(second)).toMatchObject({ projectId: null, noProject: false });

    for (const p of state.prints) p.startedAt = new Date().toISOString();
    first.plate = 2;
    await sync(id);
    expect(row(first)?.plate).toBe(2);
  });

  it("links by the MakerWorld model a 3MF came from, or the folder a file is in", async () => {
    const { id } = await create();
    let n = 0;
    const project = (files: string[], designs: (string | null)[] = []) =>
      db
        .insert(schema.projects)
        .values({
          number: ++n,
          name: `p${n}`,
          meta: {
            files: files.map((path) => ({ path, kind: "model", size: 1 })),
            models: files.map((file, i) => ({ file, designTitle: designs[i] ?? null })),
          },
        })
        .returning()
        .get();
    const azul = project(["03_model/azul.3mf"], ["Azul Tile Pour Box"]);
    project(["a.3mf"], ["Codenames Grid"]);
    project(["b.3mf"], ["Codenames Grid"]);
    const rack = project(["03_model/spice-rack-parametric/printables/spice_rack_rotation.3mf"]);
    await spool();
    await syncType(id, "printers");
    const preset = "0.2mm layer, 2 walls, 15% infill";
    const [a, b, c] = state.prints as [ExternalPrint, ExternalPrint, ExternalPrint];
    // Imported before the adapter titled prints after their model (and before a print needed a
    // project): the preset's name only; `b` renamed by hand since.
    const printerId = db.select().from(schema.printers).get()?.id ?? "";
    for (const [p, title] of [
      [a, preset],
      [b, "my codenames"],
    ] as const)
      db.insert(schema.prints)
        .values({
          number: Number(p.externalId.replace(/\D/g, "")),
          printerId,
          title,
          startedAt: p.startedAt,
          outcome: "success",
          origin: "integration",
          integrationId: id,
          externalId: p.externalId,
        })
        .run();
    Object.assign(a, { title: "Azul Tile Pour Box", profileTitle: preset });
    Object.assign(b, { title: "Codenames Grid", profileTitle: preset });
    Object.assign(c, { title: "spice-rack-parametric_rd_v2_Plate 3" });
    await syncType(id, "prints");
    const row = (p: ExternalPrint) =>
      db.select().from(schema.prints).where(eq(schema.prints.externalId, p.externalId)).get();
    // The title follows the model and the print links; one renamed by hand stays as it is.
    expect(row(a)).toMatchObject({ title: "Azul Tile Pour Box", projectId: azul.id });
    expect(row(b)).toMatchObject({ title: "my codenames", projectId: null });
    expect(row(c)?.projectId).toBe(rack.id);

    // A new print of a model two projects have is recorded without a project.
    const eight = { ...b, externalId: "job-8", startedAt: new Date().toISOString() };
    state.prints.push(eight);
    expect(await syncType(id, "prints")).toMatchObject({ created: 1, pending: 0 });
    expect(row(eight)).toMatchObject({ projectId: null, noProject: false });
  });

  it("records failures as an error code and raises one sync_error per failing streak", async () => {
    const { id } = await create();
    state.fail = "auth_expired";
    expect(await sync(id)).toMatchObject({ status: "error", errorCode: "auth_expired" });
    expect(await get(`/api/integrations/${id}`)).toMatchObject({
      status: "error",
      lastError: "auth_expired",
      lastSyncAt: null,
    });
    await sync(id);
    const open = () =>
      db
        .select()
        .from(schema.alerts)
        .all()
        .filter((a) => a.kind === "sync_error" && a.context.integrationId === id);
    expect(open()).toHaveLength(1);

    state.fail = undefined;
    // A success of another type leaves the printers error alone.
    expect(await syncType(id, "prints")).toMatchObject({ status: "ok" });
    expect(open().filter((a) => !a.resolvedAt)).toHaveLength(1);
    // The same type working again resolves it.
    expect(await syncType(id, "printers")).toMatchObject({ status: "ok" });
    expect(open().filter((a) => !a.resolvedAt)).toHaveLength(0);

    // A later failure raises a new one.
    state.fail = "auth_expired";
    await syncType(id, "printers");
    expect(open().filter((a) => !a.resolvedAt)).toHaveLength(1);
  });

  it("skips prints of unknown printers and keeps imported rows when the integration goes", async () => {
    const { id } = await create();
    await spool();
    firstPrint().printerExternalId = "unknown";
    expect(await sync(id)).toMatchObject({ created: 3, pending: 0 });
    // The review shows why: the printer isn't there.
    expect((await printsReview(id, "?from=2026-01-01T00:00:00.000Z")).rows[0]).toMatchObject({
      status: "invalid",
      errors: [{ column: "printer", code: "unresolved" }],
    });

    expect((await send("DELETE", `/api/integrations/${id}`)).statusCode).toBe(204);
    const prints = db.select().from(schema.prints).all();
    expect(prints).toHaveLength(2);
    expect(prints.every((p) => p.integrationId === null)).toBe(true);
    expect(db.select().from(schema.syncRuns).all()).toHaveLength(0);
  });

  it("patches enabled and secrets; integrations have no name", async () => {
    const { id } = await create();
    const res = await send("PATCH", `/api/integrations/${id}`, {
      enabled: false,
      secrets: { token: "new-token" },
    });
    expect(res.json()).toMatchObject({ enabled: false, hasSecrets: true, capabilities: [] });
    // Disabled = off entirely: no manual sync or test either.
    expect(
      (await send("POST", `/api/integrations/${id}/sync`, { type: "printers" })).statusCode,
    ).toBe(409);
    expect((await send("POST", `/api/integrations/${id}/test`)).statusCode).toBe(409);
    expect(res.json()).not.toHaveProperty("name");
    const row = db.select().from(schema.integrations).where(eq(schema.integrations.id, id)).get();
    // A "-" never occurs in base64, so the ciphertext can't contain it by chance.
    expect(row?.secrets).not.toContain("new-token");
    expect((await send("PATCH", `/api/integrations/${id}`, { name: "x" })).statusCode).toBe(400);
  });

  it("links a hand-added printer with the same serial instead of importing a duplicate", async () => {
    await send("POST", "/api/printers", {
      name: "Mine",
      modelId: modelIdFor(db, "Mock", "M1"),
      serial: "mock0001",
    });
    const { id } = await create();
    await spool();
    expect(await sync(id)).toMatchObject({ status: "ok", created: 4 });
    const printers = db.select().from(schema.printers).all();
    expect(printers).toHaveLength(1);
    expect(printers[0]).toMatchObject({
      name: "Mine",
      origin: "manual",
      integrationId: id,
      externalId: "mock-1",
    });
    expect(db.select().from(schema.prints).all()).toHaveLength(3);
    expect(await sync(id)).toMatchObject({ created: 0, skipped: 1 });
  });

  it("re-syncs printers: a change at the source waits for you, new ones are added", async () => {
    const { id } = await create();
    expect(await syncType(id, "printers")).toMatchObject({ created: 1 });
    db.update(schema.printers).set({ name: "Renamed" }).run();
    // Only your edit differs from the source: nothing to review.
    expect(await syncType(id, "printers")).toMatchObject({ created: 0, pending: 0 });
    const [first] = state.printers;
    if (!first) throw new Error("mock has a printer");
    state.printers = [
      { ...first, name: "Vendor name" },
      { ...first, externalId: "mock-2", serial: "mock0002", name: "Second" },
    ];
    expect(await syncType(id, "printers")).toMatchObject({ created: 1, pending: 1 });
    const names = () =>
      db
        .select({ name: schema.printers.name })
        .from(schema.printers)
        .all()
        .map((p) => p.name)
        .sort();
    expect(names()).toEqual(["Renamed", "Second"]);
    // It waits again on the next run, until you look at it.
    expect(await syncType(id, "printers")).toMatchObject({ pending: 1 });
    const p = (
      await review.open(`/api/import/integration/${id}/printers?waiting=1`)
    ).json() as ImportPreview;
    // "Second" was imported by the run and is unchanged: not in what the run left for you.
    expect(p.rows.map((r) => [r.values.name, r.action, r.auto])).toEqual([
      ["Vendor name", "update", "wait"],
    ]);
    // Skipped in the review: seen, so it doesn't come back until the source changes again.
    expect((await review.confirm(p, [])).statusCode).toBe(200);
    expect(await syncType(id, "printers")).toMatchObject({ pending: 0 });
    expect(names()).toEqual(["Renamed", "Second"]);
    // One you archived isn't imported again.
    db.update(schema.printers).set({ archivedAt: new Date().toISOString() }).run();
    expect(await syncType(id, "printers")).toMatchObject({ created: 0, pending: 0 });
    expect(db.select().from(schema.printers).all()).toHaveLength(2);
  });

  it("a printer or print you deleted doesn't come back on the next run", async () => {
    await spool();
    const { id } = await create();
    await sync(id);
    const { printers, prints, deletedSources } = schema;
    const printRow = db.select().from(prints).get();
    expect(
      (await app.inject({ method: "DELETE", url: `/api/prints/${printRow?.id}` })).statusCode,
    ).toBe(204);
    const before = db.select().from(prints).all().length;
    expect(await syncType(id, "prints")).toMatchObject({ created: 0, pending: 0 });
    expect(db.select().from(prints).all()).toHaveLength(before);

    // A printer with no prints left is free to go, and stays gone.
    for (const p of db.select().from(prints).all())
      await app.inject({ method: "DELETE", url: `/api/prints/${p.id}` });
    db.delete(deletedSources).run();
    const printer = db.select().from(printers).get();
    expect(
      (await app.inject({ method: "DELETE", url: `/api/printers/${printer?.id}` })).statusCode,
    ).toBe(204);
    expect(await syncType(id, "printers")).toMatchObject({ created: 0, pending: 0 });
    expect(db.select().from(printers).all()).toEqual([]);

    const p = (await review.open(`/api/import/integration/${id}/printers`)).json() as ImportPreview;
    expect(p.rows[0]).toMatchObject({ deleted: true, action: "skip" });
    const done = await review.confirm(p, p.rows, { action: "create" });
    expect(done.json()).toMatchObject({ created: 1 });
    expect(db.select().from(printers).all()).toHaveLength(1);
    expect(db.select().from(deletedSources).all()).toEqual([]);
  });

  it("keeps the fields you edited and updates the rest under Keep my edits", async () => {
    const { id } = await create();
    await setPolicy(id, "printers", { merge: "keepEdits" });
    const [first] = state.printers;
    if (!first) throw new Error("mock has a printer");
    state.printers = [{ ...first, nozzleDiameterMm: 0.4 }];
    expect(await syncType(id, "printers")).toMatchObject({ created: 1 });
    db.update(schema.printers).set({ name: "Renamed" }).run();
    state.printers = [{ ...first, name: "Vendor name", nozzleDiameterMm: 0.6 }];
    expect(await syncType(id, "printers")).toMatchObject({ updated: 1, pending: 0 });
    expect(db.select().from(schema.printers).get()).toMatchObject({
      name: "Renamed",
      nozzleDiameterMm: 0.6,
    });
    // Only your edited name differs now: nothing to write, nothing waiting.
    state.printers = [{ ...first, name: "Vendor 2", nozzleDiameterMm: 0.6 }];
    expect(await syncType(id, "printers")).toMatchObject({ updated: 0, pending: 0 });
    // Overwrite takes your edit back to the source's.
    await setPolicy(id, "printers", { merge: "overwrite" });
    expect(await syncType(id, "printers")).toMatchObject({ updated: 1 });
    expect(db.select().from(schema.printers).get()?.name).toBe("Vendor 2");
  });

  it("takes only new printers of a brand you have under Only what I already have", async () => {
    const { id } = await create();
    await setPolicy(id, "printers", { scope: "imported" });
    // No Mock brand yet: nothing is added, and nothing waits.
    expect(await syncType(id, "printers")).toMatchObject({ created: 0, pending: 0 });
    await send("POST", "/api/brands", { name: "Mock" });
    expect(await syncType(id, "printers")).toMatchObject({ created: 1 });
  });

  it("Manual import offers the cloud's printers and links a hand-added twin", async () => {
    await send("POST", "/api/printers", {
      name: "Mine",
      modelId: modelIdFor(db, "Mock", "M1"),
      serial: "mock0001",
    });
    const { id } = await create();
    const p = (await review.open(`/api/import/integration/${id}/printers`)).json() as ImportPreview;
    expect(p.rows.map((r) => [r.values.serial, r.status, r.auto])).toEqual([
      ["MOCK0001", "new", "apply"],
    ]);
    expect((await review.confirm(p)).json()).toMatchObject({ created: 1 });
    expect(db.select().from(schema.printers).all()).toEqual([
      expect.objectContaining({ name: "Mine", origin: "manual", integrationId: id }),
    ]);
    // Linked now. A run leaves your name alone ("Let me review the changes"), while a review opened
    // by hand offers to write the source's, as "Overwrite" would.
    const again = (
      await review.open(`/api/import/integration/${id}/printers`)
    ).json() as ImportPreview;
    expect(again.rows.map((r) => [r.action, r.auto])).toEqual([["update", undefined]]);
  });

  it("scheduled syncs skip errors the user must fix and back off after rate limits", async () => {
    const dir = mkdtempSync(join(tmpdir(), "integrations-"));
    try {
      app = await buildApp(db, false, dir, { adapters: [mockAdapter(state)] });
      const syncer = createSyncer(db, [mockAdapter(state)], loadKey(dir), app.log);
      const { id } = await create();
      const runs = () => db.select().from(schema.syncRuns).all().length;
      const setError = (lastError: IntegrationErrorCode | null) =>
        db.update(schema.integrations).set({ lastError }).run();

      setError("auth_expired");
      await syncer.runAll();
      expect(runs()).toBe(0);

      setError(null);
      state.fail = "rate_limited";
      await syncer.runAll(); // the first type fails: the others are left for later
      expect(runs()).toBe(1);
      await syncer.runAll(); // backing off
      expect(runs()).toBe(1);

      const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
      db.update(schema.syncRuns).set({ startedAt: twoHoursAgo }).run();
      await syncer.runAll();
      expect(runs()).toBe(2);

      // Any other failure is retried after 15 minutes, not on every tick.
      const ago = (ms: number) =>
        db
          .update(schema.syncRuns)
          .set({ startedAt: new Date(Date.now() - ms).toISOString() })
          .run();
      state.fail = "unreachable";
      ago(2 * 3600 * 1000);
      await syncer.runAll();
      expect(runs()).toBe(3);
      await syncer.runAll();
      expect(runs()).toBe(3);
      ago(16 * 60 * 1000);
      await syncer.runAll();
      expect(runs()).toBe(4);

      // Nothing in auto mode (off or manual): left alone.
      state.fail = undefined;
      setError(null);
      await setPolicy(id, "printers", { mode: "off" });
      await setPolicy(id, "prints", { mode: "manual" });
      await syncer.runAll();
      expect(runs()).toBe(4);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("sync by type and date range", () => {
  const syncWith = async (id: string, body: object) =>
    (await send("POST", `/api/integrations/${id}/sync`, body)).json();
  const day = (d: number, end = false) =>
    new Date(Date.UTC(2026, 0, d, end ? 23 : 0, end ? 59 : 0)).toISOString();
  const printCount = () => db.select().from(schema.prints).all().length;

  it("a synced print takes its printer's machine preset", async () => {
    const { id } = await create();
    await spool();
    await syncWith(id, { type: "printers" });
    const printer = db.select().from(schema.printers).get();
    const machine = insertPreset(db, "machinePresets", {
      name: "M",
      printerModelId: printer?.modelId ?? "",
    });
    db.update(schema.printers).set({ machinePresetId: machine.id }).run();
    await syncWith(id, { type: "prints" });
    const made = db.select({ m: schema.prints.machinePresetId }).from(schema.prints).all();
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((p) => p.m === machine.id)).toBe(true);
    // By hand too.
    const res = await send("POST", "/api/prints", {
      printerId: printer?.id,
      title: "Hand",
      startedAt: "2026-01-01T10:00:00.000Z",
      outcome: "success",
    });
    expect(res.json().machinePresetId).toBe(machine.id);
  });

  it("syncs one type alone and logs it", async () => {
    const { id } = await create();
    await spool();
    expect(await syncWith(id, { type: "printers" })).toMatchObject({
      status: "ok",
      type: "printers",
      created: 1,
    });
    expect(printCount()).toBe(0);
    expect(watermark()).toBeNull(); // a printers-only run must not make prints skip history
    expect(await syncWith(id, { type: "prints" })).toMatchObject({ type: "prints", created: 3 });
    expect(watermark()).toBeTruthy();
    // One run is one type.
    expect((await send("POST", `/api/integrations/${id}/sync`)).statusCode).toBe(400);
    expect(
      (await get(`/api/integrations/${id}`)).policies.map(
        (p: { type: string; lastRunAt: string | null }) => [p.type, !!p.lastRunAt],
      ),
    ).toEqual([
      ["printers", true],
      ["prints", true],
      ["spools", false],
      ["slice", false],
      ["printerStatus", false],
    ]);
  });

  it("imports a past range without duplicates and leaves the incremental start alone", async () => {
    const { id } = await create();
    await spool();
    await syncWith(id, { type: "printers" });
    const range = { type: "prints", from: day(2), to: day(2, true) };
    expect(await syncWith(id, range)).toMatchObject({
      created: 1,
      rangeFrom: range.from,
      rangeTo: range.to,
    });
    expect(await syncWith(id, range)).toMatchObject({ created: 0 });
    expect(await syncWith(id, { type: "prints", from: day(1), to: day(3, true) })).toMatchObject({
      created: 2,
    });
    expect(printCount()).toBe(3);
    expect(watermark()).toBeNull();
  });

  it("a range run records a print whose slot waits, and leaves the cursor alone", async () => {
    const { id } = await create();
    await spool();
    await sync(id);
    const synced = watermark();
    // No spool of its colour, so its slot waits; it started before the last sync.
    const startedAt = new Date(Date.UTC(2026, 0, 2, 12)).toISOString();
    const filaments = firstPrint().filaments.map((f) => ({ ...f, colorHex: "#00ff00" }));
    state.prints.push({ ...firstPrint(), externalId: "job-9", startedAt, filaments });
    expect(await syncWith(id, { type: "prints", from: day(2), to: day(2, true) })).toMatchObject({
      created: 1,
      pending: 0,
    });
    expect(watermark()).toBe(synced);
    expect((await get("/api/prints/filament-review")).items).toMatchObject([
      { colorHex: "#00ff00", suggestedSpoolId: null },
    ]);
    // Nothing is left to offer "since the last sync".
    const p = await printsReview(id);
    expect(p.rows.filter((r) => r.status === "new")).toEqual([]);
  });

  it("a confirmed review isn't a sync: a print left out there (not marked Skip) comes with the next sync", async () => {
    const { id } = await create();
    await spool();
    await sync(id);
    const synced = watermark();
    const now = new Date().toISOString();
    state.prints.push(
      { ...firstPrint(), externalId: "job-8", title: "Mock print 8", startedAt: now },
      { ...firstPrint(), externalId: "job-9", title: "Mock print 9", startedAt: now },
    );
    const p = await printsReview(id);
    // Only the prints not imported yet; import one, skip the other.
    expect(p.rows.map((r) => r.values.title)).toEqual(["Mock print 8", "Mock print 9"]);
    const eight = p.rows.filter((r) => r.values.title === "Mock print 8");
    expect((await review.confirm(p, eight)).json()).toMatchObject({ created: 1 });
    // Never on; back to the skipped print at most.
    expect(Date.parse(String(watermark()))).toBeLessThanOrEqual(Date.parse(String(synced)));
    expect(await syncType(id, "prints")).toMatchObject({ created: 1 });
    expect(printCount()).toBe(5);
  });

  it("a new print you skip is remembered: the next sync and review leave it out", async () => {
    const { id } = await create();
    await spool();
    await sync(id);
    state.prints.push({
      ...firstPrint(),
      externalId: "job-8",
      title: "Mock print 8",
      startedAt: new Date().toISOString(),
    });
    const p = await printsReview(id);
    expect(p.rows).toHaveLength(1);
    const before = printCount();
    expect((await review.confirm(p, [], { skipped: p.rows.map((r) => r.row) })).statusCode).toBe(
      200,
    );
    expect(await syncType(id, "prints")).toMatchObject({ created: 0, pending: 0 });
    expect(printCount()).toBe(before);
    expect((await printsReview(id)).rows[0]).toMatchObject({ skipped: true, action: "skip" });
  });

  it("reviews a range and applies it as that range, so the incremental start stays", async () => {
    const { id } = await create();
    await syncWith(id, { type: "printers" });
    // No spool: every print waits for a person.
    const q = `?from=${day(1)}&to=${day(2, true)}`;
    const p = await printsReview(id, q);
    expect(p.rows.map((r) => [r.values.title, r.status, r.auto])).toEqual([
      ["Mock print 1", "new", "wait"],
      ["Mock print 2", "new", "wait"],
    ]);
    expect((await review.confirm(p)).json()).toMatchObject({ created: 2 });
    expect(printCount()).toBe(2);
    expect(watermark()).toBeNull();
    // Their slots wait in the filament queue, with the colour the printer reported.
    expect((await get("/api/prints/filament-review")).items).toMatchObject([
      { material: "PLA", colorHex: "#ff8800", grams: 20, slot: 0 },
      { material: "PLA", colorHex: "#ff8800", grams: 10, slot: 0 },
    ]);
    // The queue sorts and filters like the other tables, and its total follows the filter.
    const sorted = await get("/api/prints/filament-review?sort=grams&grams=15..");
    expect(sorted).toMatchObject({ total: 1, items: [{ grams: 20 }] });
    expect((await get("/api/prints/filament-review?printTitle=nope")).total).toBe(0);
    // The range comes back whole: the prints already imported, skipped and unchanged.
    const again = await printsReview(id, q);
    expect(again.rows).toMatchObject([
      { status: "identical", action: "skip" },
      { status: "identical", action: "skip" },
    ]);
    // A slot waiting for a spool shows what the printer reported, to add the spool from.
    expect(again.targets.map((x) => x.values.filament)).toEqual(["PLA #ff8800", "PLA #ff8800"]);
  });

  it("the review suggests a spool per slot and books the pick", async () => {
    const { id } = await create();
    await syncWith(id, { type: "printers" });

    const match = await spool();
    const other = await spool("#000000");
    const p = await printsReview(id, `?from=${day(1)}&to=${day(2, true)}`);
    expect(p.refsOptional).toContain("spool");
    expect(p.refOptions?.spool?.map((o) => o.id).sort()).toEqual([match.id, other.id].sort());
    const project = mockProject();
    expect(p.rows.map((r) => [r.action, r.refs])).toEqual([
      ["create", { project, spool: match.id }],
      ["create", { project, spool: match.id }],
    ]);
    const apply = (refs: Record<string, string>[]) =>
      send("POST", "/api/import/prints/apply", {
        uploadId: p.uploadId,
        policy: "overwrite",
        decisions: p.rows.map((r, i) => ({ row: r.row, action: "create", refs: refs[i] })),
      });
    // A pick must be a spool you have; one left out is fine. The project can't be left out.
    const unknown = "00000000-0000-4000-8000-000000000000";
    expect((await apply([{ project, spool: unknown }, { project }])).statusCode).toBe(400);
    expect((await apply([{ project, spool: other.id }, {}])).statusCode).toBe(400);
    expect((await apply([{ project, spool: other.id }, { project }])).json()).toMatchObject({
      created: 2,
    });

    // The slot left out waits, and is matched again at once: exactly one spool fits it.
    const prints = (await get("/api/prints?sort=startedAt")).items;
    expect(
      prints.map((x: { usages: { spoolId: string | null }[] }) => x.usages[0]?.spoolId),
    ).toEqual([other.id, match.id]);

    // A print you have comes back as a skip; an update moves its slot to another spool by name,
    // and the slot keeps what the printer reported.
    const again = await printsReview(id, `?from=${day(1)}&to=${day(2, true)}`);
    const row = again.rows.find((r) => r.targetId === prints[0].id);
    expect(row).toMatchObject({ status: "identical", action: "skip" });
    const [usage] = prints[0].usages;
    const moved = await send("POST", "/api/import/prints/apply", {
      uploadId: again.uploadId,
      policy: "overwrite",
      decisions: [
        {
          row: row?.row,
          action: "update",
          targetId: row?.targetId,
          values: {
            spool: again.refOptions?.spool?.find((o) => o.id === match.id)?.label,
            grams: usage.grams,
          },
        },
      ],
    });
    expect(moved.json()).toMatchObject({ updated: 1 });
    expect((await get(`/api/prints/${prints[0].id}`)).usages).toMatchObject([
      { spoolId: match.id, slot: usage.slot, colorHex: usage.colorHex },
    ]);
  });

  it("rejects ranges for other types, backwards ranges and switched-off types", async () => {
    const { id } = await create();
    const code = async (body: object) => await send("POST", `/api/integrations/${id}/sync`, body);
    expect((await code({ type: "printers", from: day(1) })).statusCode).toBe(400);
    expect((await code({ from: day(1) })).statusCode).toBe(400);
    expect((await code({ type: "prints", from: day(3), to: day(1) })).statusCode).toBe(400);
    await setPolicy(id, "prints", { mode: "off" });
    expect((await code({ type: "prints" })).statusCode).toBe(409);
  });

  it("the scheduler runs each auto type at its own frequency", async () => {
    const dir = mkdtempSync(join(tmpdir(), "integrations-"));
    try {
      app = await buildApp(db, false, dir, { adapters: [mockAdapter(state)] });
      const syncer = createSyncer(db, [mockAdapter(state)], loadKey(dir), app.log);
      const { id } = await create();
      const runs = (type: string) =>
        db
          .select()
          .from(schema.syncRuns)
          .all()
          .filter((r) => r.type === type && r.trigger === "scheduled").length;
      const counts = () => ["printers", "prints", "spools"].map(runs);
      // Every type last ran `ms` ago.
      const age = (ms: number) =>
        db
          .update(schema.syncPolicies)
          .set({ lastRunAt: new Date(Date.now() - ms).toISOString() })
          .run();

      await syncer.runAll(); // never ran: both auto types are due, spools are manual
      expect(counts()).toEqual([1, 1, 0]);
      await syncer.runAll(); // just ran
      expect(counts()).toEqual([1, 1, 0]);

      age(2 * 3600 * 1000);
      await syncer.runAll(); // prints are hourly, printers daily
      expect(counts()).toEqual([1, 2, 0]);
      await setPolicy(id, "printers", { frequency: "1h" });
      await syncer.runAll();
      expect(counts()).toEqual([2, 2, 0]);

      // A manual run counts too: the type is not due again right after it.
      age(2 * 3600 * 1000);
      await syncType(id, "prints");
      await syncer.runAll();
      expect(counts()).toEqual([3, 2, 0]);

      await setPolicy(id, "prints", { mode: "manual" });
      await setPolicy(id, "spools", { mode: "auto", frequency: "1w" });
      age(30 * 24 * 3600 * 1000);
      await syncer.runAll();
      expect(counts()).toEqual([4, 2, 1]);
      expect((await setPolicy(id, "prints", { frequency: "fortnightly" })).statusCode).toBe(400);
      expect((await setPolicy(id, "prints", { atHour: 24 })).statusCode).toBe(400);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a type with a time set runs at its slot", async () => {
    const dir = mkdtempSync(join(tmpdir(), "integrations-"));
    try {
      app = await buildApp(db, false, dir, { adapters: [mockAdapter(state)] });
      const syncer = createSyncer(db, [mockAdapter(state)], loadKey(dir), app.log);
      const { id } = await create();
      await setPolicy(id, "printers", { mode: "off" });
      // Daily, at the local minute an hour ago.
      const slot = new Date(Date.now() - 3600 * 1000);
      slot.setSeconds(0, 0);
      await setPolicy(id, "prints", {
        frequency: "1d",
        atHour: slot.getHours(),
        atMinute: slot.getMinutes(),
      });
      const lastRun = (ms: number) =>
        db
          .update(schema.syncPolicies)
          .set({ lastRunAt: new Date(slot.getTime() + ms).toISOString() })
          .run();
      const runs = () => db.select().from(schema.syncRuns).all().length;

      lastRun(60 * 1000); // ran just after the slot: the next one is tomorrow
      await syncer.runAll();
      expect(runs()).toBe(0);
      lastRun(-60 * 1000); // ran just before it: the slot has come since
      await syncer.runAll();
      expect(runs()).toBe(1);
      await syncer.runAll();
      expect(runs()).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("builds the croner pattern for each frequency", () => {
    const none = { atMinute: null, atHour: null, atWeekday: null, atDay: null };
    const at = { atMinute: 35, atHour: 7, atWeekday: 3, atDay: 12 };
    expect(SYNC_FREQUENCIES.map((f) => schedulePattern(f, none))).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(SYNC_FREQUENCIES.map((f) => schedulePattern(f, at))).toEqual([
      "5/15 * * * *",
      "35 * * * *",
      "35 7 * * *",
      "0 7 * * 3",
      "0 7 12 * *",
    ]);
    // A field the frequency doesn't use doesn't count; a missing one it uses is filled in.
    expect(schedulePattern("1h", { ...none, atHour: 7 })).toBeNull();
    expect(schedulePattern("1w", { ...none, atHour: 6 })).toBe("0 6 * * 1");
    expect(schedulePattern("1M", { ...none, atHour: 3 })).toBe("0 3 1 * *");
  });
});

describe("capabilities", () => {
  const caps = async (id: string) => (await get(`/api/integrations/${id}`)).capabilities;

  it("are what the adapter supports, switched on and set up", async () => {
    const { id } = await create();
    // `slice` also needs a slicer program; a printer's status is on like any switch.
    expect(await caps(id)).toEqual(["printers", "prints", "spools", "printerStatus"]);
    const adapters = await get("/api/integrations/adapters");
    expect(adapters[0]).toMatchObject({
      id: "mock",
      capabilities: ["printers", "prints", "spools", "slice", "printerStatus"],
      // No fields of which one must be set.
      configAnyOf: [],
    });

    // Until changed, every type follows its default policy; spools start untracked on a new one.
    const defaults = {
      lastRunAt: null,
      pending: 0,
      alertSeverities: null,
      trackUsage: true,
      recordPrints: true,
      reviewPolicy: null,
      scope: "all",
      merge: "keepEdits",
      newWeight: "import",
      newOpenedAt: "unset",
      atMinute: null,
      atHour: null,
      atWeekday: null,
      atDay: null,
      editorSync: false,
      editorReview: false,
    };
    expect((await get(`/api/integrations/${id}`)).policies).toEqual([
      { type: "printers", mode: "auto", frequency: "1d", ...defaults, merge: "review" },
      { type: "prints", mode: "auto", frequency: "1h", ...defaults },
      {
        type: "spools",
        mode: "manual",
        frequency: "1d",
        ...defaults,
        trackUsage: false,
        merge: "review",
      },
      { type: "slice", mode: "manual", frequency: "1d", ...defaults },
      { type: "printerStatus", mode: "manual", frequency: "1d", ...defaults },
    ]);
    const patched = (await setPolicy(id, "prints", { mode: "off" })).json();
    expect(patched.capabilities).toEqual(["printers", "spools", "printerStatus"]);
    // A printer's status is a switch: on or off, never scheduled.
    expect((await setPolicy(id, "printerStatus", { mode: "auto" })).statusCode).toBe(400);
    const off = (await setPolicy(id, "printerStatus", { mode: "off" })).json();
    expect(off.capabilities).toEqual(["printers", "spools"]);
    expect(patched.policies[1]).toMatchObject({ type: "prints", mode: "off", frequency: "1h" });
    await send("PATCH", `/api/integrations/${id}`, { enabled: false });
    expect(await caps(id)).toEqual([]);
    // Unknown types and ones this adapter doesn't have are refused.
    expect((await setPolicy(id, "nope", { mode: "off" })).statusCode).toBe(400);
    expect((await setPolicy(id, "userMachinePresets", { mode: "off" })).json().error.code).toBe(
      "invalid_policy",
    );
  });

  it("keep the setting of integrations added before spools started off", async () => {
    const { id } = await create();
    db.delete(schema.syncPolicies).where(eq(schema.syncPolicies.integrationId, id)).run();
    expect(await caps(id)).toEqual(["printers", "prints", "spools", "printerStatus"]);
    const spools = (await get(`/api/integrations/${id}`)).policies[2];
    expect(spools).toMatchObject({ type: "spools", mode: "manual", trackUsage: true });
    await setPolicy(id, "spools", { trackUsage: false });
    expect((await get(`/api/integrations/${id}`)).policies[2]).toMatchObject({
      mode: "manual",
      trackUsage: false,
    });
  });

  it("account ones need a sign-in when the adapter has one", async () => {
    const { id } = (await send("POST", "/api/integrations", { adapterId: "mock-login" })).json();
    expect(await caps(id)).toEqual([]);
  });

  it("slicer paths: empty means none, and slice needs a program that exists", async () => {
    const slicer = {
      ...mockAdapter(state),
      id: "slicer",
      kind: "local" as const,
      capabilities: ["slice" as const],
    };
    app = await buildApp(db, false, "", { adapters: [slicer] });
    const { id } = (
      await send("POST", "/api/integrations", {
        adapterId: "slicer",
        secrets: { token: "t" },
      })
    ).json();
    expect(await caps(id)).toEqual([]);
    const set = async (slicerPath: string) =>
      (
        await send("PATCH", `/api/integrations/${id}`, {
          slicerPath,
          slicerConfigDir: import.meta.dirname,
        })
      ).json();
    expect(await set(` ${process.execPath} `)).toMatchObject({
      slicerPath: process.execPath,
      capabilities: ["slice"],
    });
    expect(await set("/no/such/slicer")).toMatchObject({ capabilities: [] });
    expect(await set("")).toMatchObject({ slicerPath: null, capabilities: [] });
    // An action is on (manual) or off, never scheduled.
    expect((await setPolicy(id, "slice", { mode: "auto" })).statusCode).toBe(400);
    await set(process.execPath);
    expect((await setPolicy(id, "slice", { mode: "off" })).json().capabilities).toEqual([]);
  });

  it("finds a local slicer's program: on add and at start, a typed one that exists wins, none says so", async () => {
    const slicer = {
      ...mockAdapter(state),
      id: "slicer",
      kind: "local" as const,
      capabilities: ["slice" as const],
      library: { id: "slicer", defaultDirs: () => [], read: async () => [] },
      desktop: {
        windowsName: "Slicer",
        macApp: "Slicer.app",
        flatpak: "x.Slicer",
        config: "Slicer",
        process: "slicer",
        presetIndent: "  ",
        uploadsDiskEdits: false,
        cloudClockLeadS: 0,
        tombstones: false,
      },
    };
    const exe = join(dataDir, "slicer-a.exe");
    const moved = join(dataDir, "slicer-b.exe");
    writeFileSync(exe, "");
    writeFileSync(moved, "");
    let at: string | null = exe;
    let flatpak = false;
    const find = vi.fn(async () =>
      flatpak
        ? [
            {
              id: "slicer",
              name: "Slicer",
              version: "1",
              path: "x.Slicer",
              cli: { cmd: "flatpak", args: ["run", "x.Slicer"] },
            },
          ]
        : at
          ? [{ id: "slicer", name: "Slicer", version: "1", path: at, cli: { cmd: at, args: [] } }]
          : [],
    );
    const start = async () => {
      await app?.close();
      app = await buildApp(db, false, "", {
        adapters: [slicer],
        findSlicers: find as never,
      });
      await app.ready();
    };
    const path = async (id: string) => (await get(`/api/integrations/${id}`)).slicerPath;
    await start();
    // Found when it is added.
    const made = (
      await send("POST", "/api/integrations", { adapterId: "slicer", secrets: { token: "t" } })
    ).json();
    const { id } = made;
    expect(await path(id)).toBe(exe);
    expect((await get(`/api/integrations/${id}`)).slicerProgramMissing).toBe(false);
    // Its program moved: found again at the next start.
    rmSync(exe);
    at = moved;
    await start();
    expect(await path(id)).toBe(moved);
    // A typed path that exists is kept.
    const typed = join(dataDir, "typed.exe");
    writeFileSync(typed, "");
    await send("PATCH", `/api/integrations/${id}`, { slicerPath: typed });
    await start();
    expect(await path(id)).toBe(typed);
    const typed2 = join(dataDir, "typed2.exe");
    writeFileSync(typed2, "");
    // Not found: the card says so, and slicing stays off.
    rmSync(typed);
    at = null;
    await start();
    const row = await get(`/api/integrations/${id}`);
    expect(row).toMatchObject({ slicerProgramMissing: true, capabilities: [] });
    // A Flatpak install is found as a command (Step 3h) and slices with no path typed.
    flatpak = true;
    await start();
    expect(await get(`/api/integrations/${id}`)).toMatchObject({
      slicerPath: "flatpak",
      slicerArgs: ["run", "x.Slicer"],
      slicerProgramMissing: false,
    });
    // A typed path that exists wins over it, and drops its arguments.
    await send("PATCH", `/api/integrations/${id}`, { slicerPath: typed2 });
    await start();
    expect(await get(`/api/integrations/${id}`)).toMatchObject({
      slicerPath: typed2,
      slicerArgs: null,
    });
    // Uninstalled: it is dropped at the next start and the card says so.
    await send("PATCH", `/api/integrations/${id}`, { slicerPath: "" });
    await start();
    flatpak = false;
    await start();
    expect(await get(`/api/integrations/${id}`)).toMatchObject({
      slicerPath: null,
      slicerArgs: null,
      slicerProgramMissing: true,
    });
  });

  it("a local source is ok when its folder is on this server, else unavailable; only its own types run", async () => {
    const dir = mkdtempSync(join(tmpdir(), "local-"));
    try {
      const local: IntegrationAdapter = {
        id: "local",
        kind: "local",
        capabilities: ["filamentPresets"],
        configSchema: z.object({}),
        secretsSchema: z.object({}),
        library: { id: "local", defaultDirs: () => [join(dir, "missing")], read: async () => [] },
      };
      app = await buildApp(db, false, "", { adapters: [mockAdapter(state), local] });
      const adapters = await get("/api/integrations/adapters");
      expect(adapters.map((a: { id: string; kind: string }) => [a.id, a.kind])).toEqual([
        ["mock", "cloud"],
        ["local", "local"],
      ]);
      expect(await create()).toMatchObject({ kind: "cloud", status: "new" });

      const { id, ...created } = (
        await send("POST", "/api/integrations", { adapterId: "local" })
      ).json();
      expect(created).toMatchObject({ kind: "local", status: "unavailable", capabilities: [] });
      const found = await send("PATCH", `/api/integrations/${id}`, { slicerConfigDir: dir });
      expect(found.json()).toMatchObject({ status: "ok", capabilities: ["filamentPresets"] });

      expect(
        (await send("POST", `/api/integrations/${id}/sync`, { type: "printers" })).statusCode,
      ).toBe(409);
      expect((await send("POST", `/api/integrations/${id}/test`)).statusCode).toBe(409);
      expect(db.select().from(schema.syncRuns).all()).toEqual([]);
      expect(await syncType(id, "filamentPresets")).toMatchObject({ status: "ok", created: 0 });
      expect((await get(`/api/integrations/${id}`)).status).toBe("ok");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a host source (an address and a key) works as an account does, not as a slicer install", async () => {
    // The mock under another kind: a printer reached by its address (ADR-0015).
    const host: IntegrationAdapter = { ...mockAdapter(state), id: "host", kind: "host" };
    app = await buildApp(db, false, "", { adapters: [host] });
    const created = (
      await send("POST", "/api/integrations", {
        adapterId: "host",
        secrets: { token: "key" },
        printer: "new",
      })
    ).json();
    // Not "ok"/"unavailable" as an install is, and it has an account block for its Sources tab.
    expect(created).toMatchObject({ kind: "host", status: "new" });
    expect(created.account).not.toBeNull();
    // A printer on the network is one printer, made at save: it syncs prints, never printers.
    expect(db.select().from(schema.printers).all()).toHaveLength(1);
    expect(created.capabilities).toContain("prints");
    expect(created.capabilities).not.toContain("printers");
    expect(await syncType(created.id, "prints")).toMatchObject({ status: "ok" });
    // Switched off it does nothing; a slicer install keeps working.
    const off = await send("PATCH", `/api/integrations/${created.id}`, { enabled: false });
    expect(off.json().capabilities).toEqual([]);
  });

  it("sync skips switched-off features", async () => {
    const { id } = await create();
    await setPolicy(id, "prints", { mode: "off" });
    expect(await syncType(id, "printers")).toMatchObject({ status: "ok", created: 1 });
    expect((await syncType(id, "prints")).error.code).toBe("capability_unavailable");
    expect(db.select().from(schema.prints).all()).toHaveLength(0);
  });

  it("stops an adapter that keeps handing back the same page", async () => {
    let calls = 0;
    const stuck: IntegrationAdapter = {
      ...mockAdapter(state),
      id: "stuck",
      create: () => ({
        test: async () => ({ ok: true }),
        printHistory: {
          listPrints: async () => {
            calls++;
            return { items: [], nextCursor: "same" };
          },
        },
      }),
    };
    app = await buildApp(db, false, "", { adapters: [stuck] });
    const { id } = (
      await send("POST", "/api/integrations", { adapterId: "stuck", secrets: { token: "t" } })
    ).json();
    expect(await sync(id)).toMatchObject({ status: "error", errorCode: "api_changed" });
    expect(calls).toBe(2);
  });

  it("scheduled syncs wait a couple of minutes after the PC wakes from sleep", async () => {
    let calls = 0;
    const counting: IntegrationAdapter = {
      ...mockAdapter(state),
      id: "counting",
      capabilities: ["printers"],
      create: () => ({
        test: async () => ({ ok: true }),
        printers: {
          listPrinters: async () => {
            calls++;
            return [];
          },
        },
      }),
    };
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    try {
      app = await buildApp(db, false, "", { adapters: [counting], syncSchedule: "* * * * *" });
      await send("POST", "/api/integrations", { adapterId: "counting", secrets: { token: "t" } });
      await vi.advanceTimersByTimeAsync(61_000);
      expect(calls).toBe(1);
      // Asleep for two days: the clock jumps, no timer ran. On waking, the overdue tick waits.
      vi.setSystemTime(Date.now() + 2 * 24 * 3600_000);
      await vi.advanceTimersByTimeAsync(61_000);
      expect(calls).toBe(1);
      await vi.advanceTimersByTimeAsync(2 * 60_000);
      expect(calls).toBe(2);
    } finally {
      await app.close();
      vi.useRealTimers();
    }
  });
});

describe("sign-in", () => {
  const login = (id: string, payload: object) =>
    send("POST", `/api/integrations/${id}/login`, payload);

  it("signs in with a code, stores the token and imports the printers", async () => {
    const adapters = await get("/api/integrations/adapters");
    expect(adapters.map((a: { id: string; login: boolean }) => [a.id, a.login])).toEqual([
      ["mock", false],
      ["mock-login", true],
    ]);
    const created = await send("POST", "/api/integrations", { adapterId: "mock-login" });
    const { id, hasSecrets } = created.json();
    expect(hasSecrets).toBe(false);

    expect((await login(id, { code: "123456" })).json().error.code).toBe("login_not_started");
    expect((await login(id, { email: "a@b.c", password: "nope" })).json()).toEqual({
      status: "error",
      code: "login_failed",
    });
    expect((await login(id, { email: "a@b.c", password: "pw" })).json()).toEqual({
      status: "challenge",
      challenge: "email_code",
    });
    expect((await login(id, { code: "000000" })).json()).toEqual({
      status: "error",
      code: "code_invalid",
    });
    expect((await login(id, { code: "123456" })).json()).toEqual({ status: "ok" });
    // The challenge is used up.
    expect((await login(id, { code: "123456" })).statusCode).toBe(409);

    await vi.waitFor(() => expect(db.select().from(schema.syncRuns).all()).toHaveLength(1));
    expect(await get(`/api/integrations/${id}`)).toMatchObject({ hasSecrets: true, status: "ok" });
    expect(db.select().from(schema.printers).all()).toHaveLength(1);
    const row = db.select().from(schema.integrations).get();
    expect(row?.secrets).not.toContain("token-for");
  });

  it("rejects sign-in for adapters without one", async () => {
    const { id } = await create();
    const res = await login(id, { email: "a@b.c", password: "pw" });
    expect(res.json().error.code).toBe("login_unsupported");
  });
});

// 6.1.0 Step 10c: a new account signs in before it is saved.
describe("sign-in of a new account", () => {
  const start = (email = "a@b.c", password = "pw") =>
    send("POST", "/api/integrations/login", {
      adapterId: "mock-login",
      config: { label: "Workshop" },
      email,
      password,
    });
  const finish = (token: string, code = "123456") =>
    send("POST", "/api/integrations/login", { token, code });
  const rows = () => db.select().from(schema.integrations).all();

  it("challenge, then the code: creates the account with its token, profile and printers", async () => {
    const challenge = await start();
    const body = challenge.json();
    expect(body).toMatchObject({ status: "challenge", challenge: "email_code" });
    expect(body.token).toEqual(expect.any(String));
    // Nothing is saved while the code is asked for.
    expect(rows()).toHaveLength(0);

    const ok = await finish(body.token);
    expect(ok.statusCode).toBe(200);
    const { integration } = ok.json();
    expect(integration).toMatchObject({
      adapterId: "mock-login",
      hasSecrets: true,
      config: { label: "Workshop" },
      account: { email: "token-for-a@b.c@example.com" },
    });
    expect(rows()).toHaveLength(1);
    // Secrets are stored encrypted and never answered.
    expect(rows()[0]?.secrets).not.toContain("token-for");
    expect(ok.body).not.toContain('token-for-a@b.c"');
    expect(ok.body).not.toContain(body.token);
    await vi.waitFor(() => expect(db.select().from(schema.printers).all()).toHaveLength(1));
    // The token is used up.
    expect((await finish(body.token)).json().error.code).toBe("login_not_started");
    expect(rows()).toHaveLength(1);
  });

  it("signs in at once when the vendor asks for no code", async () => {
    app = await buildApp(db, false, dataDir, {
      adapters: [
        {
          ...mockLoginAdapter(state),
          login: async () => ({ secrets: { token: "direct" } }),
        },
      ],
    });
    const res = await start();
    expect(res.json()).toMatchObject({ status: "ok", integration: { hasSecrets: true } });
    expect(rows()).toHaveLength(1);
  });

  it("a wrong password or a wrong code saves nothing; the code can be typed again", async () => {
    expect((await start("a@b.c", "nope")).json()).toEqual({
      status: "error",
      code: "login_failed",
    });
    const { token } = (await start()).json();
    expect((await finish(token, "000000")).json()).toEqual({
      status: "error",
      code: "code_invalid",
    });
    expect(rows()).toHaveLength(0);
    expect((await finish(token)).json().status).toBe("ok");
    expect(rows()).toHaveLength(1);
  });

  it("an expired or unknown token saves nothing", async () => {
    const { token } = (await start()).json();
    const later = Date.now() + 11 * 60 * 1000;
    const now = vi.spyOn(Date, "now").mockReturnValue(later);
    try {
      const res = await finish(token);
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("login_not_started");
    } finally {
      now.mockRestore();
    }
    expect((await finish("made-up")).statusCode).toBe(409);
    expect(rows()).toHaveLength(0);
  });

  it("the same account twice is refused and saves nothing", async () => {
    await finish((await start()).json().token);
    const res = await finish((await start("A@B.C")).json().token);
    // Bambu's email casing differs between sign-ins; the profile's email decides.
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("integration_exists");
    expect(rows()).toHaveLength(1);
    // Another account is fine.
    expect((await finish((await start("x@y.z")).json().token)).json().status).toBe("ok");
    expect(rows()).toHaveLength(2);
  });

  it("refuses an adapter without a sign-in", async () => {
    const res = await send("POST", "/api/integrations/login", {
      adapterId: "mock",
      email: "a@b.c",
      password: "pw",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("login_unsupported");
    expect(rows()).toHaveLength(0);
  });
});

describe("filament matching of imported prints", () => {
  const queue = async () => (await get("/api/prints/filament-review")).items;
  const printCount = () => db.select().from(schema.prints).all().length;
  // Spools exist from "now"; prints an hour later take from them (earlier ones only link them).
  const later = () =>
    state.prints.forEach((p, i) => {
      p.startedAt = new Date(Date.now() + 3600 * 1000 + i * 1000).toISOString();
    });
  const syncNow = async () => {
    later();
    const { id } = await create();
    return { id, run: await sync(id) };
  };
  const printsPolicy = async (id: string) => (await get(`/api/integrations/${id}`)).policies[1];
  const accept = async (usageIds: string[]) =>
    (await send("POST", "/api/prints/filament-review/accept", { usageIds })).json();
  const ids = (items: { usageId: string }[]) => items.map((i) => i.usageId);
  const suggested = async () =>
    (await queue()).map((i: { suggestedSpoolId: string | null }) => i.suggestedSpoolId);

  it("books a unique type + colour match through the ledger, once", async () => {
    const s = await spool();
    await spool("#00ff00"); // other colour: not a candidate
    const { id } = await syncNow();
    expect(await left(s.id)).toBe(1000 - 60);
    expect(await queue()).toEqual([]);
    const usage = (await get("/api/prints?sort=startedAt")).items[0].usages[0];
    expect(usage).toMatchObject({
      spoolId: s.id,
      material: "PLA",
      colorHex: "#ff8800",
    });
    const history = await get(`/api/filament/spools/${s.id}/history`);
    expect(history.filter((e: { kind: string }) => e.kind === "print")).toHaveLength(3);

    await sync(id);
    expect(await left(s.id)).toBe(1000 - 60);
  });

  it("records prints picked from several spools of one colour; their slots wait with the guess", async () => {
    const a = await spool();
    const b = await spool();
    const { id, run } = await syncNow();
    expect(run).toMatchObject({ created: 4, pending: 0 }); // the printer and its three prints
    expect(printCount()).toBe(3);
    expect(await left(a.id)).toBe(1000);
    expect(await left(b.id)).toBe(1000);
    // Nothing is held back, so the cursor is the run's start.
    expect(watermark()).toBe(run.startedAt);
    expect(await printsPolicy(id)).toMatchObject({ pending: 0 });

    // Each slot waits with the oldest spool suggested, to be checked; accepting books it.
    expect(await suggested()).toEqual([a.id, a.id, a.id]);
    const all = ids(await queue());
    expect(await accept(all)).toMatchObject({ done: all, blocked: [] });
    expect(await queue()).toEqual([]);
    expect(await left(a.id)).toBe(1000 - 60);
    expect(await left(b.id)).toBe(1000);
  });

  it("records a print with no spool and no matching project; its slot waits", async () => {
    await spool("#00ff00");
    firstPrint().title = "No project is named like this";
    const { run } = await syncNow();
    expect(run).toMatchObject({ created: 4, pending: 0 });
    const print = db
      .select()
      .from(schema.prints)
      .where(eq(schema.prints.externalId, firstPrint().externalId))
      .get();
    expect(print).toMatchObject({ projectId: null, noProject: false });
    const items = await queue();
    expect(items).toHaveLength(3);
    const item = items.find((i: { printId: string }) => i.printId === print?.id);
    expect(item).toMatchObject({
      material: "PLA",
      colorHex: "#ff8800",
      suggestedSpoolId: null,
      gramsEstimated: false,
    });
    // Nothing to accept without a suggestion.
    expect(await accept([item.usageId])).toMatchObject({
      done: [],
      blocked: [{ id: item.usageId, code: "no_suggestion" }],
    });
  });

  it("only links the spools when the policy says not to track usage", async () => {
    const s = await spool();
    later();
    const { id } = await create();
    await setPolicy(id, "prints", { trackUsage: false });
    expect((await get(`/api/integrations/${id}`)).policies[1]).toMatchObject({ trackUsage: false });
    await sync(id);
    expect(printCount()).toBe(3);
    expect(await left(s.id)).toBe(1000);
    const usage = (await get("/api/prints?sort=startedAt")).items[0].usages[0];
    expect(usage).toMatchObject({ spoolId: s.id, grams: 10 });
  });

  it("a review row ticked off saves its print and leaves the weight alone", async () => {
    const a = await spool();
    await spool();
    later();
    const { id } = await create();
    await syncType(id, "printers");
    const p = await printsReview(id);
    const res = await send("POST", "/api/import/prints/apply", {
      uploadId: p.uploadId,
      policy: "overwrite",
      decisions: p.rows.map((r) => ({
        row: r.row,
        action: "create",
        refs: { project: mockProject(), spool: a.id },
        // The 10 g print isn't tracked; the 20 g and 30 g ones are.
        trackUsage: r.values.grams !== 10,
      })),
    });
    expect(res.json()).toMatchObject({ created: 3 });
    expect(await left(a.id)).toBe(1000 - 50);
    expect(await queue()).toEqual([]);
  });

  it("a print that doesn't fit what the only matching spool has left waits with no suggestion", async () => {
    const s = await spool("#ff8800", 25); // jobs use 10, 20 and 30 g
    const { run } = await syncNow();
    expect(run).toMatchObject({ pending: 0 });
    expect(printCount()).toBe(3);
    expect(await left(s.id)).toBe(15);
    expect((await queue()).map((i: { grams: number }) => i.grams)).toEqual([30, 20]);
    expect(await suggested()).toEqual([null, null]);
  });

  it("matches waiting slots again once a single spool fits, never on a guess", async () => {
    const { id } = await syncNow();
    expect(await queue()).toHaveLength(3);
    const a = await spool();
    const b = await spool();
    await sync(id);
    expect(await queue()).toHaveLength(3);
    await send("PATCH", `/api/filament/spools/${b.id}`, { archived: true });
    await sync(id);
    expect(await queue()).toEqual([]);
    expect(await left(a.id)).toBe(1000 - 60);
  });

  it("tells spools of one colour apart by the one the printer used last", async () => {
    const a = await spool();
    const b = await spool();
    // Both in use, so the oldest would be the first one entered (a): only the history says b.
    await send("PATCH", `/api/filament/spools/${a.id}`, { status: "in_use" });
    const { id } = await syncNow();
    // A guess (a) waits in each slot; a person says it was b.
    await send("POST", "/api/prints/filament-review/assign", {
      usageIds: ids(await queue()),
      spoolId: b.id,
    });
    expect(await left(a.id)).toBe(1000);
    expect(await left(b.id)).toBe(1000 - 60);
    state.prints.push({
      ...firstPrint(),
      externalId: "job-9",
      startedAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    });
    // Still a guess, so its slot waits: with the spool the printer used last.
    expect(await sync(id)).toMatchObject({ created: 1, pending: 0 });
    expect(await suggested()).toEqual([b.id]);
  });

  it("assigns from the queue (ledger) or dismisses, and edits keep waiting slots", async () => {
    const a = await spool("#00ff00"); // no match: every slot waits
    await syncNow();
    const [first, second, third] = await queue();
    expect(first.grams).toBe(30); // newest print first

    expect(
      (await send("POST", `/api/prints/filament-review/${first.usageId}/assign`, { spoolId: a.id }))
        .statusCode,
    ).toBe(204);
    expect(await left(a.id)).toBe(970);
    // The spool's own lists: the prints that used it, and the projects of those.
    expect(
      (await get(`/api/prints?spoolId=${a.id}`)).items.map((p: { id: string }) => p.id),
    ).toEqual([first.printId]);
    expect((await app.inject(`/api/projects?spoolId=${a.id}`)).statusCode).toBe(200);
    expect(
      (await send("POST", `/api/prints/filament-review/${first.usageId}/assign`, { spoolId: a.id }))
        .statusCode,
    ).toBe(404);

    // Editing the print's spools must not drop the slots still waiting in the queue.
    await send("PATCH", `/api/prints/${second.printId}`, { usages: [] });
    expect(await queue()).toHaveLength(2);

    await send("POST", "/api/prints/filament-review/dismiss", {
      usageIds: [second.usageId, third.usageId],
    });
    expect(await queue()).toEqual([]);
    expect((await get(`/api/prints/${second.printId}`)).usages).toMatchObject([
      { grams: 20, spoolId: null, dismissed: true },
    ]);
  });

  it("a print's edit keeps a line without a spool, books it, or removes it", async () => {
    const a = await spool("#00ff00"); // no match: every slot waits
    await syncNow();
    const [first, second] = await queue();
    const lines = async (id: string) => (await get(`/api/prints/${id}`)).usages;
    await send("POST", "/api/prints/filament-review/dismiss", { usageIds: [second.usageId] });

    // Nothing named: both stay as they are.
    for (const q of [first, second])
      await send("PATCH", `/api/prints/${q.printId}`, { usages: [], removedUsages: [] });
    expect(await lines(first.printId)).toMatchObject([{ id: first.usageId, dismissed: false }]);
    expect(await lines(second.printId)).toMatchObject([{ id: second.usageId, dismissed: true }]);

    // A row naming the line books it, as Assign does, and it leaves the queue.
    for (const q of [first, second])
      await send("PATCH", `/api/prints/${q.printId}`, {
        usages: [{ id: q.usageId, spoolId: a.id, grams: q.grams }],
      });
    expect(await left(a.id)).toBe(1000 - first.grams - second.grams);
    expect(await queue()).toHaveLength(1);
    expect(await lines(second.printId)).toMatchObject([
      { spoolId: a.id, grams: second.grams, dismissed: false, material: second.material },
    ]);
    expect(await lines(second.printId)).toHaveLength(1);

    // Removing deletes a line without a spool only: a booked one's id is ignored.
    const [third] = await queue();
    const [booked] = await lines(first.printId);
    await send("PATCH", `/api/prints/${first.printId}`, { removedUsages: [booked.id] });
    expect(await lines(first.printId)).toHaveLength(1);
    await send("PATCH", `/api/prints/${third.printId}`, { removedUsages: [third.usageId] });
    expect(await lines(third.printId)).toEqual([]);
    expect(await left(a.id)).toBe(1000 - first.grams - second.grams);
  });

  it("refuses to assign more than the spool holds", async () => {
    await syncNow();
    const small = await spool("#123456", 1);
    const [item] = await queue();
    const res = await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
      spoolId: small.id,
    });
    expect(res.json().error).toMatchObject({
      code: "insufficient_filament",
      message: expect.stringMatching(/Spool \d{3}-.* has 1 g left, but ".*" needs \d+(\.\d+)? g/),
    });
    expect(await queue()).toHaveLength(3);
  });

  it("splits a slot over spools in order: each but the last is emptied", async () => {
    await syncNow();
    const small = await spool("#123456", 4);
    const big = await spool("#123456", 1000);
    const [item] = await queue();
    expect(
      (
        await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: small.id,
          nextSpoolIds: [big.id],
        })
      ).statusCode,
    ).toBe(204);
    expect(await get(`/api/filament/spools/${small.id}`)).toMatchObject({
      remainingGrams: 0,
      status: "empty",
    });
    expect(await left(big.id)).toBe(1000 - (item.grams - 4));
    expect((await get(`/api/prints/${item.printId}`)).usages).toMatchObject([
      { spoolId: small.id, grams: 4 },
      { spoolId: big.id, grams: item.grams - 4 },
    ]);
    expect(await queue()).toHaveLength(2);

    // A spool at 0 g in the middle gives nothing and ends empty, with no usage row.
    const a = await spool("#123456", 2);
    const z = await spool("#123456", 1);
    await send("POST", `/api/filament/spools/${z.id}/adjust`, {
      kind: "manual",
      remainingGrams: 0,
    });
    await send("PATCH", `/api/filament/spools/${z.id}`, { status: "in_use" });
    const big2 = await spool("#123456", 1000);
    const [next] = await queue();
    expect(
      (
        await send("POST", `/api/prints/filament-review/${next.usageId}/assign`, {
          spoolId: a.id,
          nextSpoolIds: [z.id, big2.id],
        })
      ).statusCode,
    ).toBe(204);
    expect(await get(`/api/filament/spools/${a.id}`)).toMatchObject({
      remainingGrams: 0,
      status: "empty",
    });
    expect((await get(`/api/filament/spools/${z.id}`)).status).toBe("empty");
    expect(await left(big2.id)).toBe(1000 - (next.grams - 2));
    expect((await get(`/api/prints/${next.printId}`)).usages).toMatchObject([
      { spoolId: a.id, grams: 2 },
      { spoolId: big2.id, grams: next.grams - 2 },
    ]);
  });

  it("corrects a short spool's weight first, never below 0 g", async () => {
    await syncNow();
    const small = await spool("#123456", 1);
    const [item] = await queue();
    expect(
      (
        await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: small.id,
          force: true,
        })
      ).statusCode,
    ).toBe(204);
    expect(await left(small.id)).toBe(0);
    expect((await get(`/api/filament/spools/${small.id}`)).status).toBe("empty");
    // Newest first: the print at 0 g, then the correction up to the print's share.
    const history = await get(`/api/filament/spools/${small.id}/history`);
    expect(history[0]).toMatchObject({ kind: "print", remainingAfter: 0 });
    expect(history[1]).toMatchObject({ kind: "correction", remainingAfter: item.grams });
    expect(history[1].note).toBe((await get(`/api/prints/${item.printId}`)).title);
    // keepInUse: the spool stays in use at 0 g, and the next item can be force-assigned to it again.
    const [second] = await queue();
    const tiny = await spool("#123456", 1);
    expect(
      (
        await send("POST", `/api/prints/filament-review/${second.usageId}/assign`, {
          spoolId: tiny.id,
          force: true,
          keepInUse: true,
        })
      ).statusCode,
    ).toBe(204);
    expect((await get(`/api/filament/spools/${tiny.id}`)).status).toBe("in_use");
    const [third] = await queue();
    expect(
      (
        await send("POST", `/api/prints/filament-review/${third.usageId}/assign`, {
          spoolId: tiny.id,
          force: true,
        })
      ).statusCode,
    ).toBe(204);
    expect(await left(tiny.id)).toBe(0);
  });

  it("refuses a split that isn't one and books nothing", async () => {
    await syncNow();
    const full = await spool("#123456", 1000);
    const extra = await spool("#123456", 100);
    const [item] = await queue();
    expect(
      (
        await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: full.id,
          nextSpoolIds: [extra.id],
        })
      ).json().error,
    ).toMatchObject({ code: "split_not_needed" });
    // The last spool is short without force: nothing is booked, the first keeps its weight.
    const a = await spool("#123456", 10);
    const b = await spool("#123456", 2);
    expect(
      (
        await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: a.id,
          nextSpoolIds: [b.id],
        })
      ).json().error,
    ).toMatchObject({ code: "insufficient_filament" });
    // The same spool twice is refused.
    expect(
      (
        await send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: a.id,
          nextSpoolIds: [a.id],
        })
      ).statusCode,
    ).toBe(400);
    expect(await left(full.id)).toBe(1000);
    expect(await left(extra.id)).toBe(100);
    expect(await left(a.id)).toBe(10);
    expect(await queue()).toHaveLength(3);
  });

  describe("review policy (ADR-0015)", () => {
    const setGlobal = (printReview: string) => send("PATCH", "/api/preferences", { printReview });
    const setPrinter = (reviewPolicy: string | null) =>
      send("PATCH", `/api/printers/${db.select().from(schema.printers).get()?.id}`, {
        reviewPolicy,
      });
    /** The vendor's prints one at a time: the first `n` are there. */
    const oneByOne = () => {
      later();
      const all = [...state.prints];
      return (n: number) => {
        state.prints = all.slice(0, n);
      };
    };
    const usages = async () =>
      (await get("/api/prints?sort=startedAt")).items.map((p: { usages: object[] }) => p.usages[0]);

    it("each level overrides the one above it: printer, then source, then global", async () => {
      const s = await spool();
      const upTo = oneByOne();
      const { id } = await create();
      await syncType(id, "printers");
      // Global `always`: the sure spool is only suggested.
      await setGlobal("always");
      upTo(1);
      await syncType(id, "prints");
      expect(await left(s.id)).toBe(1000);
      expect(await suggested()).toEqual([s.id]);
      // The source says `unmatched`: the new print is charged, and the one waiting follows it.
      await setPolicy(id, "prints", { reviewPolicy: "unmatched" });
      expect(await printsPolicy(id)).toMatchObject({ reviewPolicy: "unmatched" });
      upTo(2);
      await syncType(id, "prints");
      expect(await left(s.id)).toBe(1000 - 30);
      expect(await queue()).toEqual([]);
      // The printer says `always`: it beats its source.
      expect((await setPrinter("always")).json()).toMatchObject({ reviewPolicy: "always" });
      upTo(3);
      await syncType(id, "prints");
      expect(await left(s.id)).toBe(1000 - 30);
      expect(await suggested()).toEqual([s.id]);
      // Back to "use the default": the source's level again.
      await setPrinter(null);
      await syncType(id, "prints");
      expect(await left(s.id)).toBe(1000 - 60);
      expect(await queue()).toEqual([]);
      expect(
        (await send("PATCH", "/api/preferences", { printReview: "sometimes" })).statusCode,
      ).toBe(400);
    });

    it("`never`: a guess and no spool are not tracked and nothing waits", async () => {
      await setGlobal("never");
      const [a, b] = [await spool(), await spool()]; // two of one colour: a guess
      const { run } = await syncNow();
      expect(run).toMatchObject({ created: 4, pending: 0 });
      expect(await queue()).toEqual([]);
      expect([await left(a.id), await left(b.id)]).toEqual([1000, 1000]);
      const not = { spoolId: null, dismissed: true, suggestedSpoolId: null };
      expect(await usages()).toMatchObject([not, not, not]);
    });

    it("estimated grams wait under `unmatched`, corrected in the assign; `never` charges them", async () => {
      const s = await spool();
      for (const p of state.prints)
        p.filaments = p.filaments.map((f) => ({ ...f, gramsEstimated: true }));
      const upTo = oneByOne();
      upTo(1);
      const { id } = await create();
      await sync(id);
      expect(await left(s.id)).toBe(1000);
      const [item] = await queue();
      expect(item).toMatchObject({ grams: 10, gramsEstimated: true, suggestedSpoolId: s.id });
      // A person weighed what was used: those grams are booked, and are no estimate any more.
      const assign = (grams: number) =>
        send("POST", `/api/prints/filament-review/${item.usageId}/assign`, {
          spoolId: s.id,
          grams,
        });
      expect((await assign(0)).statusCode).toBe(400);
      expect((await assign(7.5)).statusCode).toBe(204);
      expect(await left(s.id)).toBe(992.5);
      expect(await usages()).toMatchObject([
        { spoolId: s.id, grams: 7.5, gramsEstimated: false, gramsSource: null },
      ]);

      await setGlobal("never");
      upTo(3);
      await sync(id);
      expect(await queue()).toEqual([]);
      expect(await left(s.id)).toBe(992.5 - 50);
    });

    it("`always`: no spool changes until a suggestion is accepted; another spool charges only that one", async () => {
      await setGlobal("always");
      const s = await spool();
      const other = await spool("#00ff00");
      const prints = async (id: string) =>
        (await get(`/api/filament/spools/${id}/history`)).filter(
          (e: { kind: string }) => e.kind === "print",
        );
      const { id } = await syncNow();
      expect(await suggested()).toEqual([s.id, s.id, s.id]);
      // Another run changes nothing: `rematch` only refreshes suggestions.
      await sync(id);
      expect(await suggested()).toEqual([s.id, s.id, s.id]);
      expect(await left(s.id)).toBe(1000);
      expect(await prints(s.id)).toEqual([]);

      const [first, second] = await queue(); // 30 g, 20 g
      expect(await accept([first.usageId])).toMatchObject({ done: [first.usageId], blocked: [] });
      expect(await left(s.id)).toBe(970);
      // The suggestion was wrong: the spool picked is the only one charged.
      await send("POST", `/api/prints/filament-review/${second.usageId}/assign`, {
        spoolId: other.id,
      });
      expect([await left(s.id), await left(other.id)]).toEqual([970, 980]);
      expect(await prints(s.id)).toHaveLength(1);
      expect(await prints(other.id)).toHaveLength(1);
      // Accepted once: a second accept finds nothing waiting.
      expect(await accept([first.usageId])).toMatchObject({
        done: [],
        blocked: [{ id: first.usageId, code: "not_found" }],
      });
    });

    it("a suggestion follows the spools: refreshed by a run, cleared when its spool goes", async () => {
      await setGlobal("always");
      const { id } = await syncNow(); // no spool yet
      expect(await suggested()).toEqual([null, null, null]);
      const s = await spool();
      await sync(id);
      expect(await suggested()).toEqual([s.id, s.id, s.id]);
      expect(await left(s.id)).toBe(1000);
      // An archived spool can't be assigned, so it is no suggestion; a deleted one clears it.
      await send("PATCH", `/api/filament/spools/${s.id}`, { archived: true });
      expect(await suggested()).toEqual([null, null, null]);
      expect((await send("DELETE", `/api/filament/spools/${s.id}`)).statusCode).toBe(204);
      expect(
        db
          .select()
          .from(schema.printFilamentUsages)
          .all()
          .map((u) => u.suggestedSpoolId),
      ).toEqual([null, null, null]);
    });

    it("filament_review: one alert with the count of waiting slots, resolved when the queue is empty", async () => {
      const open = async () => {
        await send("POST", "/api/alerts/evaluate");
        return (await get("/api/alerts")).filter(
          (a: { kind: string }) => a.kind === "filament_review",
        );
      };
      expect(await open()).toEqual([]);
      await syncNow(); // no spool: three slots wait
      expect(await open()).toMatchObject([
        { severity: "warning", module: "filament", context: { count: 3 } },
      ]);
      const [first, ...rest] = ids(await queue());
      await send("POST", "/api/prints/filament-review/dismiss", { usageIds: [first] });
      expect(await open()).toMatchObject([{ context: { count: 2 } }]);
      const s = await spool("#123456");
      await send("POST", "/api/prints/filament-review/assign", { usageIds: rest, spoolId: s.id });
      expect(await open()).toEqual([]);
    });
  });

  describe("bulk assign", () => {
    const bulk = async (usageIds: string[], spoolId: string) =>
      (await send("POST", "/api/prints/filament-review/assign", { usageIds, spoolId })).json();

    it("books the free rows and reports the one the spool is short for", async () => {
      await syncNow();
      const items = await queue(); // 30, 20, 10 g
      const s = await spool("#123456", 45);
      const res = await bulk(
        items.map((i: { usageId: string }) => i.usageId),
        s.id,
      );
      // 30 g fits, then 20 g is short of the 15 g left, and 10 g still fits.
      expect(res.done).toEqual([items[0].usageId, items[2].usageId]);
      expect(res.blocked).toMatchObject([{ id: items[1].usageId, code: "insufficient_filament" }]);
      expect(await left(s.id)).toBe(5);
      expect(await queue()).toHaveLength(1);
    });

    it("refuses a spool opened after the print, here and in the single assign", async () => {
      await syncNow();
      const items = await queue();
      const s = await spool("#123456");
      const opened = await send("PATCH", `/api/filament/spools/${s.id}`, {
        openedAt: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
      });
      expect(opened.statusCode).toBe(200);
      const res = await bulk([items[0].usageId], s.id);
      expect(res).toMatchObject({
        done: [],
        blocked: [{ id: items[0].usageId, code: "spool_not_opened" }],
      });
      const single = await send("POST", `/api/prints/filament-review/${items[0].usageId}/assign`, {
        spoolId: s.id,
      });
      expect(single.json().error.code).toBe("spool_not_opened");
      expect(await left(s.id)).toBe(1000);
    });

    it("reports a row that is already handled, and counts a repeated id once", async () => {
      await syncNow();
      const [first, second] = await queue();
      const s = await spool("#123456");
      await send("POST", "/api/prints/filament-review/dismiss", { usageIds: [second.usageId] });
      const res = await bulk([first.usageId, first.usageId, second.usageId], s.id);
      expect(res.done).toEqual([first.usageId]);
      expect(res.blocked).toMatchObject([{ id: second.usageId, code: "not_found" }]);
      expect(await left(s.id)).toBe(1000 - first.grams);
    });

    it("blocks every row for an unknown spool", async () => {
      await syncNow();
      const [first] = await queue();
      const res = await bulk([first.usageId], crypto.randomUUID());
      expect(res).toMatchObject({
        done: [],
        blocked: [{ code: "invalid_spool" }],
      });
    });
  });
});

describe("spool rows from a vendor", () => {
  const statuses = async (url: string) =>
    ((await review.open(url)).json() as ImportPreview).rows.map((r) => r.status);
  const vendor = (spoolId: string) => ({
    spoolId,
    filament: { brand: "", material: "PLA", name: "PLA" },
    colorHex: "#ff8800",
    colorName: null,
    initialGrams: 1000,
    remainingGrams: 400,
    emptyWeightGrams: null,
    status: "in_use" as const,
  });

  it("one you deleted doesn't come back on the next run", async () => {
    state.spools = [vendor("mock:1")];
    const { id } = await create();
    const open = async () =>
      (await review.open(`/api/import/integration/${id}/spools`)).json() as ImportPreview;
    const first = await open();
    await review.confirm(first, first.rows, { action: "create" });
    const { spools, spoolSources, deletedSources } = schema;
    const row = db.select().from(spools).get();
    expect(db.select().from(spoolSources).get()).toMatchObject({
      spoolId: row?.id,
      library: "mock",
      source: "mock:mock:1",
    });
    expect(
      (await app.inject({ method: "DELETE", url: `/api/filament/spools/${row?.id}` })).statusCode,
    ).toBe(204);

    expect(await syncType(id, "spools")).toMatchObject({ created: 0, pending: 0 });
    expect(db.select().from(spools).all()).toEqual([]);
    const again = await open();
    expect(again.rows[0]).toMatchObject({ deleted: true, action: "skip" });

    await review.confirm(again, again.rows, { action: "create" });
    expect(db.select().from(spools).all()).toHaveLength(1);
    expect(db.select().from(deletedSources).all()).toEqual([]);
  });

  it("a new spool you skip is remembered: never waiting, never created, Create brings it back", async () => {
    state.spools = [vendor("mock:1")];
    const { id } = await create();
    const { spools, deletedSources } = schema;
    const open = async () =>
      (await review.open(`/api/import/integration/${id}/spools`)).json() as ImportPreview;
    const first = await open();
    expect(first.rows[0]).toMatchObject({ status: "new", auto: "apply" });
    // A row you have, or one that isn't new, can't be skipped for good.
    expect((await review.confirm(first, [], { skipped: [99] })).json()).toMatchObject({
      error: { code: "invalid_row" },
    });
    const done = await review.confirm(first, [], { skipped: [first.rows[0]?.row ?? 0] });
    expect(done.statusCode).toBe(200);
    expect(db.select().from(spools).all()).toEqual([]);
    expect(db.select().from(deletedSources).get()).toMatchObject({ reason: "skipped" });

    const again = await open();
    expect(again.rows[0]).toMatchObject({ deleted: true, skipped: true, action: "skip" });
    expect(again.rows[0]?.auto).toBeUndefined();
    // An automatic run neither creates it nor counts it as waiting.
    expect(await syncType(id, "spools")).toMatchObject({ created: 0, pending: 0 });
    expect(db.select().from(spools).all()).toEqual([]);

    // A row already marked can't be marked again, and Create clears the mark.
    expect(
      (await review.confirm(again, [], { skipped: [again.rows[0]?.row ?? 0] })).json(),
    ).toMatchObject({ error: { code: "invalid_row" } });
    await review.confirm(again, again.rows, { action: "create" });
    expect(db.select().from(spools).all()).toHaveLength(1);
    expect(db.select().from(deletedSources).all()).toEqual([]);
  });

  it("a spool whose colour the vendor didn't tell waits until a person fills it in", async () => {
    const { colorHex: _, ...noColour } = vendor("mock:1");
    state.spools = [noColour];
    const { id } = await create();
    const { spools } = schema;
    const url = `/api/import/integration/${id}/spools`;
    // Never created grey: it waits for a person.
    expect(await syncType(id, "spools")).toMatchObject({ created: 0, pending: 1 });
    expect(db.select().from(spools).all()).toEqual([]);
    const p = (await review.open(url)).json() as ImportPreview;
    expect(p.rows[0]).toMatchObject({
      status: "invalid",
      auto: "wait",
      errors: [{ column: "colorHex", code: "required" }],
    });
    // The colour filled in, it is created with it.
    const done = await app.inject({
      method: "POST",
      url: "/api/import/spools/apply",
      payload: {
        uploadId: p.uploadId,
        policy: "overwrite",
        decisions: [{ row: p.rows[0]?.row, action: "create", values: { colorHex: "#00ff00" } }],
      },
    });
    expect(done.json()).toMatchObject({ created: 1 });
    expect(db.select().from(spools).get()?.colorHex).toBe("#00ff00");
    // Linked, a source without a colour is no difference: it never changes yours.
    expect(await statuses(url)).toEqual(["identical"]);
    expect(await syncType(id, "spools")).toMatchObject({ pending: 0 });
    expect(db.select().from(spools).get()?.colorHex).toBe("#00ff00");
  });

  it("a spool brought in grey takes its real colour, unless you changed it (6.5.0 Step 12c)", async () => {
    const { spools } = schema;
    const set = (colorHex: string) => {
      state.spools = [{ ...vendor("mock:1"), colorHex }];
    };
    // As 6.4 read a cloud colour without `#`.
    set("#808080");
    const { id } = await create();
    const url = `/api/import/integration/${id}/spools`;
    expect(await syncType(id, "spools")).toMatchObject({ created: 1 });
    const colour = () => db.select().from(spools).get()?.colorHex;
    expect(colour()).toBe("#808080");

    // Untouched since: the next sync paints it, nothing to review.
    set("#de4343");
    expect(await syncType(id, "spools")).toMatchObject({ pending: 0 });
    expect(colour()).toBe("#de4343");
    expect(await statuses(url)).toEqual(["identical"]);
  });

  it("a spool you coloured yourself is never painted by the grey repair", async () => {
    const { spools } = schema;
    state.spools = [{ ...vendor("mock:1"), colorHex: "#808080" }];
    const { id } = await create();
    const url = `/api/import/integration/${id}/spools`;
    await syncType(id, "spools");
    const recolour = (colorHex: string) => db.update(spools).set({ colorHex }).run();
    const colour = () => db.select().from(spools).get()?.colorHex;

    // The report's spool: matched to a grey import, the same colour as the real one. Not changed.
    recolour("#757575");
    state.spools = [{ ...vendor("mock:1"), colorHex: "#757575" }];
    expect(await statuses(url)).toEqual(["identical"]);

    // Another colour than the source's: yours, offered as a change to review.
    recolour("#123456");
    state.spools = [{ ...vendor("mock:1"), colorHex: "#de4343" }];
    await syncType(id, "spools");
    expect(colour()).toBe("#123456");
    expect(await statuses(url)).toEqual(["changed"]);
  });

  it("spell a short name like the catalog only when one name fits", () => {
    const names = ["Bambu PLA Basic", "Generic PLA Basic", "Bambu PLA Matte"];
    expect(catalogName("pla matte", names)).toBe("Bambu PLA Matte");
    expect(catalogName("Bambu PLA Matte", names)).toBe("Bambu PLA Matte");
    // Two end with it: no guess.
    expect(catalogName("PLA Basic", names)).toBe("PLA Basic");
    expect(catalogName("PLA Silk", names)).toBe("PLA Silk");
    // The same catalog name twice (Studio and Orca) is still one fit.
    expect(catalogName("PLA Matte", [...names, "Bambu PLA Matte"])).toBe("Bambu PLA Matte");
  });

  it("keep the vendor's filament; a printer model takes the catalog's name", () => {
    const basic = {
      ...vendor("mock:3"),
      filament: { brand: "Bambu Lab", material: "PLA", name: "PLA Basic" },
    };
    expect(spoolRows(db, [basic])[0]?.raw).toMatchObject(basic.filament);
    modelIdFor(db, "Bambu Lab", "Bambu Lab A1");
    modelIdFor(db, "Bambu Lab", "Bambu Lab A1 mini");
    const printer = { externalId: "d1", name: "A1", brand: "Bambu Lab", model: "A1" };
    expect(printerRows(db, "i1", [printer])[0]?.raw.model).toBe("Bambu Lab A1");
  });

  it("bring a new spool in the way the spools policy says", () => {
    const sealed = { ...vendor("mock:5"), remainingGrams: 1000, status: "new" as const };
    const rows = (newWeight: NewSpoolField, newOpenedAt: NewSpoolField) =>
      spoolRows(db, [vendor("mock:6"), sealed], { newWeight, newOpenedAt }, "2026-10-23").map(
        ({ raw: { initialGrams, remainingGrams, openedAt, hold } }) => ({
          initialGrams,
          remainingGrams,
          openedAt,
          hold,
        }),
      );
    // Only the spool in use gets the import day as its open date.
    expect(rows("import", "import")).toEqual([
      { initialGrams: 1000, remainingGrams: 400, openedAt: "2026-10-23", hold: undefined },
      { initialGrams: 1000, remainingGrams: 1000, openedAt: undefined, hold: undefined },
    ]);
    expect(rows("unset", "unset")[0]).toEqual({
      initialGrams: undefined,
      remainingGrams: undefined,
      openedAt: undefined,
      hold: undefined,
    });
    expect(rows("review", "unset").map((r) => r.hold)).toEqual([true, true]);
    expect(rows("import", "review").map((r) => r.hold)).toEqual([true, true]);
    // A colour the vendor didn't tell: held whatever the policy.
    const { colorHex: _, ...noColour } = vendor("mock:7");
    expect(spoolRows(db, [noColour])[0]?.raw.hold).toBe(true);
  });
});

describe("accounts (ADR-0021)", () => {
  it("reads who the account is on each sync; a failed read keeps the last and the sync runs", async () => {
    const i = await create();
    expect(i.account).toEqual({
      email: null,
      name: null,
      avatar: false,
    });
    await syncType(i.id, "printers");
    expect((await get(`/api/integrations/${i.id}`)).account.email).toBe("s3cr3t-token@example.com");
    // The profile read fails, the printers still sync.
    let calls = 0;
    const failing = mockAdapter(state);
    const instance = failing.create;
    failing.create = (ctx) => {
      const made = instance?.(ctx);
      if (!made) throw new Error("no instance");
      return {
        ...made,
        profile: async () => {
          calls++;
          throw new IntegrationError("unreachable");
        },
      };
    };
    const syncer = createSyncer(db, [failing], loadKey(dataDir), app.log);
    expect((await syncer.run(i.id, "manual", { type: "printers" })).errorCode).toBeNull();
    expect(calls).toBe(1);
    expect((await get(`/api/integrations/${i.id}`)).account.email).toBe("s3cr3t-token@example.com");
  });

  it("Test connection reads the profile too", async () => {
    const i = await create();
    expect((await send("POST", `/api/integrations/${i.id}/test`)).json()).toEqual({ ok: true });
    expect((await get(`/api/integrations/${i.id}`)).account.email).toBe("s3cr3t-token@example.com");
  });

  it("a new config keeps the server's own fields", async () => {
    const i = await create();
    await syncType(i.id, "printers");
    const patched = (
      await send("PATCH", `/api/integrations/${i.id}`, { config: { label: "x", email: "hack" } })
    ).json();
    expect(patched.account).toMatchObject({ email: "s3cr3t-token@example.com" });
  });

  it("serves the photo through the server, fetched once, images only", async () => {
    const i = await create();
    const row = db.select().from(schema.integrations).where(eq(schema.integrations.id, i.id)).get();
    const setUrl = (avatarUrl: string) =>
      db
        .update(schema.integrations)
        .set({ config: { ...(row?.config as object), avatarUrl } })
        .where(eq(schema.integrations.id, i.id))
        .run();
    setUrl("https://public-cdn.bblmw.com/a.jpg");
    // Bambu's CDN sends the unregistered `image/jpg`.
    const fetchMock = vi.fn(
      async () =>
        new Response(new Uint8Array([255, 216]), { headers: { "content-type": "image/jpg" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      for (const _ of [1, 2]) {
        const res = await app.inject(`/api/integrations/${i.id}/avatar`);
        expect(res.statusCode).toBe(200);
        expect(res.headers["content-type"]).toBe("image/jpeg");
      }
      expect(fetchMock).toHaveBeenCalledTimes(1);
      // Another account whose photo URL answers with a page, not an image: refused.
      await send("DELETE", `/api/integrations/${i.id}`);
      const j = await create();
      const jr = db
        .select()
        .from(schema.integrations)
        .where(eq(schema.integrations.id, j.id))
        .get();
      db.update(schema.integrations)
        .set({ config: { ...(jr?.config as object), avatarUrl: "https://public-cdn.bblmw.com/b" } })
        .where(eq(schema.integrations.id, j.id))
        .run();
      fetchMock.mockImplementationOnce(
        async () => new Response("<html>", { headers: { "content-type": "text/html" } }),
      );
      expect((await app.inject(`/api/integrations/${j.id}/avatar`)).statusCode).toBe(404);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
