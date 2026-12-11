import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixture, mockAdapter } from "@3d-maker-suite/adapter-mock";
import {
  type FilamentLibrary,
  type ImportPreview,
  type IntegrationAdapter,
  type LibraryPreset,
  type SlicerCatalog,
  USER_PRESET_TYPES,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { loadKey } from "@3d-maker-suite/host";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { createSyncer } from "./integrations/sync.ts";
import { type PresetKind, presetInUse } from "./lib/dependents.ts";
import { insertPreset } from "./testSeed.ts";

// ADR-0019 (Plan 5.4.0 Step 7): a preset gone from a slicer raises an alert, and its catalog row
// goes only when a person deletes it and nothing uses it.

const { filamentPresets, machinePresets, processPresets, syncPolicies, syncRuns } = schema;

const state: { catalog: SlicerCatalog; presets: LibraryPreset[]; fingerprint: string } = {
  catalog: null as never,
  presets: [],
  fingerprint: "",
};
const machine = (name: string, scope: "system" | "user" = "system") => ({
  presetId: `${scope}/${name}`,
  scope,
  brand: "Acme",
  model: "Acme X",
  name,
  nozzleDiameterMm: 0.4,
  defaultProcessPreset: null,
});
const filament = (name: string, scope: "system" | "user" = "system"): LibraryPreset => ({
  presetId: `${scope}/${name}`,
  scope,
  brand: "Acme",
  material: "PLA",
  name,
  diameterMm: 1.75,
  densityGcm3: 1.24,
  nozzleTempC: 220,
  bedTempC: 55,
});

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dataDir: string;
let id: string;
let slicer: IntegrationAdapter;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "gone-"));
  state.catalog = {
    models: [{ brand: "Acme", model: "Acme X", image: null }],
    machines: [machine("Acme X 0.4"), machine("Acme X 0.6")],
    processes: [],
  };
  state.presets = [filament("A"), filament("B")];
  state.fingerprint = "Acme=1";
  const library: FilamentLibrary = {
    id: "fake",
    defaultDirs: () => [dataDir],
    read: async () => state.presets,
    readCatalog: async () => state.catalog,
    catalogFingerprint: async () => state.fingerprint,
  };
  slicer = {
    ...mockAdapter(fixture()),
    id: "slicer",
    kind: "local",
    capabilities: [
      "brands",
      "printerModels",
      "machinePresets",
      "processPresets",
      "filamentBrands",
      "filamentMaterials",
      "filamentPresets",
      ...USER_PRESET_TYPES,
    ],
    library,
  } as IntegrationAdapter;
  db = openDb(":memory:");
  app = await buildApp(db, false, dataDir, { adapters: [slicer] });
  id = (
    await app.inject({
      method: "POST",
      url: "/api/integrations",
      payload: { adapterId: "slicer", secrets: { token: "t" } },
    })
  ).json().id;
});

const syncer = () => createSyncer(db, [slicer], loadKey(dataDir), app.log, dataDir);
const run = (type: string) =>
  app.inject({ method: "POST", url: `/api/integrations/${id}/sync`, payload: { type } });
const open = async (type: string) =>
  (
    await app.inject({ method: "POST", url: `/api/import/integration/${id}/${type}` })
  ).json() as ImportPreview;
const remove = (type: string, rowId: string) =>
  app.inject({ method: "DELETE", url: `/api/import/integration/${id}/${type}/gone/${rowId}` });
const pendingOf = (type: string) =>
  db
    .select()
    .from(syncPolicies)
    .all()
    .find((p) => p.type === type)?.pending ?? 0;
const alerts = async () => {
  await app.inject({ method: "POST", url: "/api/alerts/evaluate" });
  return (await app.inject("/api/alerts"))
    .json()
    .filter((a: { kind: string }) => a.kind === "sync_pending");
};
const lastLog = () =>
  db
    .select()
    .from(syncRuns)
    .all()
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .at(-1)?.log;
const machineOf = (name: string) =>
  db.select().from(machinePresets).where(eq(machinePresets.name, name)).get();
const made = async (url: string, payload: object): Promise<string> => {
  const res = await app.inject({ method: "POST", url, payload });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().id;
};

/** Both machine presets imported and the folder seen; then the slicer drops "Acme X 0.6". */
const dropMachine = async () => {
  for (const type of ["brands", "printerModels", "machinePresets"]) await run(type);
  await syncer().checkCatalogs();
  state.catalog.machines = [machine("Acme X 0.4")];
  state.fingerprint = "Acme=2";
};

describe("a preset gone from the slicer", () => {
  it("raises an alert and deletes nothing; Delete removes an unused row after a person confirms", async () => {
    await dropMachine();
    await syncer().checkCatalogs();

    const gone = machineOf("Acme X 0.6");
    expect(gone?.archivedAt).toBeNull();
    expect(pendingOf("machinePresets")).toBe(1);
    expect(await alerts()).toMatchObject([{ context: { type: "machinePresets", count: 1 } }]);
    expect(lastLog()).toEqual([{ event: "left", label: "Acme X 0.6", reason: "removed" }]);

    const preview = await open("machinePresets");
    expect(preview.gone).toEqual([{ id: gone?.id, label: "Acme X 0.6", dependents: [] }]);
    const res = await remove("machinePresets", gone?.id ?? "");
    expect(res.json()).toEqual({ result: "deleted" });
    expect(machineOf("Acme X 0.6")).toBeUndefined();
    expect(machineOf("Acme X 0.4")).toBeDefined();
    expect(pendingOf("machinePresets")).toBe(0);
    expect(await alerts()).toEqual([]);
    expect((await open("machinePresets")).gone).toBeUndefined();
  });

  it("a used row can't be deleted and says why; once free, the alert asks again", async () => {
    await dropMachine();
    const used = machineOf("Acme X 0.6")?.id ?? "";
    const modelId = db.select().from(schema.printerModels).get()?.id;
    const printerId = await made("/api/printers", { name: "P1", modelId, state: "working" });
    const printId = await made("/api/prints", {
      printerId,
      machinePresetId: used,
      title: "Benchy",
      startedAt: "2026-01-01T10:00:00.000Z",
      outcome: "success",
    });
    await syncer().checkCatalogs();
    expect(pendingOf("machinePresets")).toBe(1);

    const [why] = (await open("machinePresets")).gone ?? [];
    expect(why?.dependents).toMatchObject([
      { type: "print", total: 1, items: [{ id: printId, label: expect.stringMatching(/Benchy/) }] },
    ]);
    const refused = await remove("machinePresets", used);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe("in_use");
    expect(machineOf("Acme X 0.6")).toBeDefined();

    // Kept: no Delete to offer, so the review closes and doesn't ask while it's used.
    const preview = await open("machinePresets");
    const kept = await app.inject({
      method: "POST",
      url: "/api/import/machinePresets/apply",
      payload: { uploadId: preview.uploadId, policy: "keepEdits", decisions: [] },
    });
    expect(kept.statusCode).toBe(200);
    expect(pendingOf("machinePresets")).toBe(0);
    syncer().checkFreed();
    expect(pendingOf("machinePresets")).toBe(0);
    expect(await alerts()).toEqual([]);

    expect((await app.inject({ method: "DELETE", url: `/api/prints/${printId}` })).statusCode).toBe(
      204,
    );
    syncer().checkFreed();
    expect(pendingOf("machinePresets")).toBe(1);
    expect(await alerts()).toHaveLength(1);
    expect(lastLog()).toEqual([{ event: "left", label: "Acme X 0.6", reason: "removed" }]);
    // Asked once: the next tick doesn't count it again.
    syncer().checkFreed();
    expect(pendingOf("machinePresets")).toBe(1);
    expect((await remove("machinePresets", used)).json()).toEqual({ result: "deleted" });
  });

  it("a preset that comes back closes its alert", async () => {
    await dropMachine();
    await syncer().checkCatalogs();
    expect(await alerts()).toHaveLength(1);

    state.catalog.machines = [machine("Acme X 0.4"), machine("Acme X 0.6")];
    state.fingerprint = "Acme=3";
    await syncer().checkCatalogs();
    expect(pendingOf("machinePresets")).toBe(0);
    expect(await alerts()).toEqual([]);
    expect((await open("machinePresets")).gone).toBeUndefined();
  });

  it("an Automatic card deletes nothing either; Delete is refused while it is still there", async () => {
    await app.inject({
      method: "PATCH",
      url: `/api/integrations/${id}`,
      payload: { policies: [{ type: "machinePresets", mode: "auto" }] },
    });
    await dropMachine();
    await syncer().checkCatalogs();
    expect(machineOf("Acme X 0.6")).toBeDefined();
    expect(pendingOf("machinePresets")).toBe(1);
    // Not gone: nothing to delete.
    const kept = machineOf("Acme X 0.4")?.id ?? "";
    expect((await remove("machinePresets", kept)).statusCode).toBe(404);
  });

  it("a slicer that reads empty counts nothing gone", async () => {
    await dropMachine();
    state.catalog.machines = [];
    await syncer().checkCatalogs();
    expect(pendingOf("machinePresets")).toBe(0);
    expect((await open("machinePresets")).gone).toBeUndefined();
  });

  it("a user preset gone from the folder waits for a person, with the presets that inherit from it", async () => {
    const dir = join(dataDir, "user", "default", "filament");
    mkdirSync(dir, { recursive: true });
    const save = (name: string, inherits?: string) =>
      writeFileSync(join(dir, `${name}.json`), JSON.stringify({ name, inherits }));
    state.presets = [filament("A"), filament("Mine", "user"), filament("Other", "user")];
    save("Mine");
    save("Other");
    await syncer().checkUserPresets();
    expect(
      db
        .select()
        .from(filamentPresets)
        .all()
        .map((p) => p.name)
        .sort(),
    ).toEqual(["Mine", "Other"]);

    // "Mine" goes in the slicer, "Child" still inherits from it.
    state.presets = [filament("A"), filament("Other", "user"), filament("Child", "user")];
    rmSync(join(dir, "Mine.json"));
    save("Child", "Mine");
    await syncer().checkUserPresets();

    expect(
      db
        .select()
        .from(filamentPresets)
        .all()
        .map((p) => p.name),
    ).toContain("Mine");
    expect(pendingOf("userFilamentPresets")).toBe(1);
    const [mine] = (await open("userFilamentPresets")).gone ?? [];
    expect(mine).toMatchObject({
      label: "Acme PLA Mine",
      dependents: [{ type: "preset", total: 1, items: [{ label: "Child" }] }],
    });
    expect((await remove("userFilamentPresets", mine?.id ?? "")).statusCode).toBe(409);
  });
});

describe("in use, by ADR-0019's stricter rule", () => {
  let n = 0;
  const unique = (name: string) => `${name} ${++n}`;
  const model = async () =>
    made("/api/printer-models", {
      brandId: await made("/api/brands", { name: unique("Brand") }),
      model: unique("X"),
    });
  const printer = async (fields: object = {}) =>
    made("/api/printers", {
      name: unique("P"),
      modelId: await model(),
      state: "working",
      ...fields,
    });
  const print = async (fields: object = {}) =>
    made("/api/prints", {
      printerId: await printer(),
      title: unique("Body"),
      startedAt: "2026-01-01T10:00:00.000Z",
      outcome: "success",
      ...fields,
    });
  const plate = async (fields: object) =>
    db
      .insert(schema.projectSlicePlates)
      .values({
        projectId: await made("/api/projects", { name: unique("Vase") }),
        file: "a.3mf",
        plate: 1,
        fileSize: 1,
        fileMtimeMs: 1,
        fileSha256: "x",
        ...fields,
      })
      .run();
  const items = {
    machinePresets: async () =>
      insertPreset(db, "machinePresets", { name: unique("M"), printerModelId: await model() }).id,
    processPresets: async () => insertPreset(db, "processPresets", { name: unique("Fine") }).id,
    filamentPresets: async () =>
      insertPreset(db, "filamentPresets", {
        materialId: await made("/api/filament-materials", { name: unique("PLA") }),
        name: unique("Basic"),
      }).id,
  };
  const LISTS = {
    machinePresets: "/api/machine-presets",
    processPresets: "/api/process-presets",
    filamentPresets: "/api/filament/presets",
  };
  /** The list's In use filter: the ids it lists as used. */
  const listedUsed = async (kind: PresetKind) =>
    ((await app.inject(`${LISTS[kind]}?use=used`)).json().items as { id: string }[]).map(
      (r) => r.id,
    );
  const TABLES = { machinePresets, processPresets, filamentPresets };
  /** An archived row of the same preset: what prints of an older version point at. */
  const version = (kind: PresetKind) => async (rowId: string) => {
    const t = TABLES[kind] as typeof machinePresets;
    db.update(t).set({ sourcePreset: "fake:system/P" }).where(eq(t.id, rowId)).run();
    const row = db.select().from(t).where(eq(t.id, rowId)).get();
    const {
      id: _,
      createdAt: __,
      updatedAt: ___,
      ...copy
    } = row as typeof machinePresets.$inferSelect;
    db.insert(t)
      .values({ ...copy, archivedAt: "2026-01-01T00:00:00.000Z" })
      .run();
  };

  const uses: [PresetKind, string, (rowId: string) => Promise<unknown>][] = [
    ["machinePresets", "print", (m) => print({ machinePresetId: m })],
    [
      "machinePresets",
      "printer",
      async (m) =>
        db
          .update(schema.printers)
          .set({ machinePresetId: m })
          .where(eq(schema.printers.id, await printer()))
          .run(),
    ],
    ["machinePresets", "machinePreset", version("machinePresets")],
    ["processPresets", "printer", (p) => printer({ processPresetId: p })],
    ["processPresets", "plate", (p) => plate({ processPresetId: p })],
    ["processPresets", "processPreset", version("processPresets")],
    ["filamentPresets", "plate", (f) => plate({ filaments: [null, f] })],
    ["filamentPresets", "filamentPreset", version("filamentPresets")],
  ];

  it.each(uses)("%s: a %s counts", async (kind, type, use) => {
    const rowId = await items[kind]();
    expect(presetInUse(db, undefined, kind, rowId)).toEqual([]);
    expect(await listedUsed(kind)).toEqual([]);
    await use(rowId);
    expect(presetInUse(db, undefined, kind, rowId)).toMatchObject([{ type, total: 1 }]);
    expect(await listedUsed(kind)).toEqual([rowId]);
  });

  it("a preset that inherits from it counts, by name", async () => {
    const rowId = await items.filamentPresets();
    expect(presetInUse(db, undefined, "filamentPresets", rowId, ["Child"])).toEqual([
      {
        type: "preset",
        total: 1,
        archived: 0,
        items: [{ id: "Child", label: "Child", archived: false }],
      },
    ]);
  });

  it("a plate links to its project", async () => {
    const rowId = await items.processPresets();
    await plate({ processPresetId: rowId });
    const projectId = db.select().from(schema.projects).get()?.id;
    expect(presetInUse(db, undefined, "processPresets", rowId)).toMatchObject([
      {
        type: "plate",
        items: [{ id: projectId, label: expect.stringMatching(/^Vase \d+ · a\.3mf #1$/) }],
      },
    ]);
  });
});

describe("a filament preset's filament id (6.5.0 Step 12f)", () => {
  const codes = () =>
    Object.fromEntries(
      db
        .select()
        .from(filamentPresets)
        .all()
        .map((p) => [p.name, p.presetCode]),
    );

  it("is stored on import and kept up to date, never as a change to review", async () => {
    state.presets = [{ ...filament("A"), presetCode: "GFA00" }, filament("B")];
    expect((await run("filamentPresets")).json()).toMatchObject({ created: 2 });
    expect(codes()).toEqual({ A: "GFA00", B: null });
    state.presets = [{ ...filament("A"), presetCode: "GFA01" }, filament("B")];
    expect((await run("filamentPresets")).json()).toMatchObject({ created: 0, updated: 0 });
    expect(codes()).toEqual({ A: "GFA01", B: null });
    expect((await open("filamentPresets")).rows.map((r) => r.status)).toEqual([
      "identical",
      "identical",
    ]);
  });

  it("a preset imported before it was read gets it at the next check, once per start", async () => {
    await run("filamentPresets");
    await syncer().checkCatalogs();
    expect(codes()).toEqual({ A: null, B: null });
    // The slicer's files are the same (same fingerprint): only the catch-up reads them.
    state.presets = [{ ...filament("A"), presetCode: "GFA00" }, filament("B")];
    const s = syncer();
    await s.checkCatalogs();
    expect(codes()).toEqual({ A: "GFA00", B: null });
    // B has none to give: read again only after a restart.
    state.presets = [
      { ...filament("A"), presetCode: "GFA00" },
      { ...filament("B"), presetCode: "GFL99" },
    ];
    await s.checkCatalogs();
    expect(codes()).toEqual({ A: "GFA00", B: null });
    await syncer().checkCatalogs();
    expect(codes()).toEqual({ A: "GFA00", B: "GFL99" });
    expect(pendingOf("filamentPresets")).toBe(0);
  });
});
