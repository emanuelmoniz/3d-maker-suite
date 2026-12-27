import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUILT_IN_RIGHTS, BUILT_IN_ROLE_IDS } from "@3d-maker-suite/core";
import Database from "better-sqlite3";
import { count, eq, getTableColumns, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { type Db, migrateDb, openDb, pendingMigrations } from "./index.ts";
import * as s from "./schema.ts";
import { seed } from "./seed.ts";

let db: Db;
let brandId: string;
let modelId: string;
let printerId: string;
let spoolId: string;

const startedAt = "2026-01-01T10:00:00.000Z";
const total = (table: typeof s.printFilamentUsages | typeof s.taggings) =>
  db.select({ n: count() }).from(table).get()?.n;

beforeEach(() => {
  db = openDb(":memory:");
  brandId = db.insert(s.brands).values({ name: "B" }).returning().get().id;
  modelId = db.insert(s.printerModels).values({ brandId, model: "M" }).returning().get().id;
  printerId = db.insert(s.printers).values({ name: "P", modelId }).returning().get().id;
  const materialId = db.insert(s.filamentMaterials).values({ name: "PLA" }).returning().get().id;
  spoolId = db
    .insert(s.spools)
    .values({ materialId, initialGrams: 1000, remainingGrams: 1000 })
    .returning()
    .get().id;
});

const insertPrint = (values: Partial<typeof s.prints.$inferInsert> = {}) =>
  db
    .insert(s.prints)
    .values({ printerId, title: "T", startedAt, outcome: "success", ...values })
    .returning()
    .get();

describe("schema", () => {
  it("pendingMigrations: none on a new or migrated database, some when one is missing", () => {
    const fresh = openDb(":memory:", false);
    expect(pendingMigrations(fresh)).toBe(false);
    migrateDb(fresh);
    expect(pendingMigrations(fresh)).toBe(false);
    fresh.$client.exec(
      "DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)",
    );
    expect(pendingMigrations(fresh)).toBe(true);
  });

  it("stores a multi-spool print", () => {
    const print = insertPrint({ energyWh: 120, energySource: "estimated" });
    db.insert(s.printFilamentUsages)
      .values([
        { printId: print.id, spoolId, grams: 12.5, slot: 0 },
        { printId: print.id, spoolId: null, material: "PLA", grams: 3, slot: 1 },
      ])
      .run();
    expect(total(s.printFilamentUsages)).toBe(2);
  });

  it("rejects a failure reason on a successful print", () => {
    expect(() => insertPrint({ failureReason: "Spaghetti" })).toThrow(/CHECK/);
    expect(insertPrint({ outcome: "failed", failureReason: "Spaghetti" }).id).toBeTruthy();
  });

  it("requires energy and its source together", () => {
    expect(() => insertPrint({ energyWh: 100 })).toThrow(/CHECK/);
    expect(() => insertPrint({ energySource: "measured" })).toThrow(/CHECK/);
  });

  it("deleting a print removes its usages and taggings", () => {
    const print = insertPrint();
    db.insert(s.printFilamentUsages).values({ printId: print.id, spoolId, grams: 5 }).run();
    const tag = db.insert(s.tags).values({ name: "x", color: "#ffffff" }).returning().get();
    db.insert(s.taggings).values({ tagId: tag.id, entityType: "print", entityId: print.id }).run();

    db.delete(s.prints).where(eq(s.prints.id, print.id)).run();
    expect(total(s.printFilamentUsages)).toBe(0);
    expect(total(s.taggings)).toBe(0);
  });

  it("refuses to hard-delete a spool with history", () => {
    const print = insertPrint();
    db.insert(s.printFilamentUsages).values({ printId: print.id, spoolId, grams: 5 }).run();
    expect(() => db.delete(s.spools).where(eq(s.spools.id, spoolId)).run()).toThrow(/FOREIGN KEY/);
  });

  it("allows one unresolved alert per entity", () => {
    const alert = {
      kind: "spool_low" as const,
      severity: "warning" as const,
      module: "filament" as const,
      task: `spool:${spoolId}`,
      entityType: "spool",
      entityId: spoolId,
    };
    const first = db.insert(s.alerts).values(alert).returning().get();
    expect(() => db.insert(s.alerts).values(alert).run()).toThrow(/UNIQUE/);

    db.update(s.alerts).set({ resolvedAt: startedAt }).where(eq(s.alerts.id, first.id)).run();
    expect(() => db.insert(s.alerts).values(alert).run()).not.toThrow();
  });

  it("dedupes imported rows by (integrationId, externalId)", () => {
    const integrationId = db
      .insert(s.integrations)
      .values({ adapterId: "test" })
      .returning()
      .get().id;
    const imported = { origin: "integration" as const, integrationId, externalId: "job-1" };
    insertPrint(imported);
    expect(() => insertPrint(imported)).toThrow(/UNIQUE/);
  });

  it("tag names are unique ignoring case", () => {
    db.insert(s.tags).values({ name: "Gift", color: "#ffffff" }).run();
    expect(() => db.insert(s.tags).values({ name: "gift", color: "#ffffff" }).run()).toThrow(
      /UNIQUE/,
    );
  });
});

describe("printer catalog", () => {
  it("brand names and models per brand are unique ignoring case", () => {
    const brand = db.insert(s.brands).values({ name: "Acme" }).returning().get();
    expect(() => db.insert(s.brands).values({ name: "ACME" }).run()).toThrow(/UNIQUE/);
    db.insert(s.printerModels).values({ brandId: brand.id, model: "X1" }).run();
    expect(() =>
      db.insert(s.printerModels).values({ brandId: brand.id, model: "x1" }).run(),
    ).toThrow(/UNIQUE/);
  });

  it("refuses to delete a brand or model in use", () => {
    expect(() => db.delete(s.printerModels).where(eq(s.printerModels.id, modelId)).run()).toThrow(
      /FOREIGN KEY/,
    );
    expect(() => db.delete(s.brands).where(eq(s.brands.id, brandId)).run()).toThrow(/FOREIGN KEY/);
  });
});

/**
 * Migrates up to `lastIdx`, lets `fill` add old-shape rows, then applies the rest (up to
 * `untilIdx`, for a test whose rows a later migration changes again).
 */
function migrateAcross(
  lastIdx: number,
  fill: (sqlite: Database.Database) => void,
  untilIdx = Number.POSITIVE_INFINITY,
) {
  const real = fileURLToPath(new URL("../migrations", import.meta.url));
  const upTo = (idx: number) => {
    const dir = mkdtempSync(join(tmpdir(), "mig-"));
    cpSync(real, dir, { recursive: true });
    const journal = JSON.parse(readFileSync(join(dir, "meta/_journal.json"), "utf8"));
    journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= idx);
    writeFileSync(join(dir, "meta/_journal.json"), JSON.stringify(journal));
    return dir;
  };
  const [before, after] = [upTo(lastIdx), upTo(untilIdx)];

  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const old = drizzle({ client: sqlite, casing: "snake_case" });
  migrate(old, { migrationsFolder: before });
  fill(sqlite);
  migrate(old, { migrationsFolder: after });
  for (const dir of [before, after]) rmSync(dir, { recursive: true, force: true });
  return drizzle({ client: sqlite, schema: s, casing: "snake_case" });
}

/** Sync policy columns as of 0025, for tests that stop before later ones. */
const policyColumns = {
  integrationId: s.syncPolicies.integrationId,
  type: s.syncPolicies.type,
  mode: s.syncPolicies.mode,
  frequency: s.syncPolicies.frequency,
  lastRunAt: s.syncPolicies.lastRunAt,
  cursor: s.syncPolicies.cursor,
  pending: s.syncPolicies.pending,
};

/** What `disabled_features` held before 0025: the types switched off for one integration. */
const offTypes = (now: ReturnType<typeof migrateAcross>, integrationId: string) =>
  now
    .select(policyColumns)
    .from(s.syncPolicies)
    .all()
    .filter((p) => p.integrationId === integrationId && p.mode === "off")
    .map((p) => p.type)
    .sort();

describe("migration 0017", () => {
  it("moves free-text brand/model into the catalog", () => {
    const now = migrateAcross(16, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      const printer = sqlite.prepare(
        "INSERT INTO printers (id, name, brand, model, power_w, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      const rows: [string, string, string, number | null][] = [
        ["a", "Bambu Lab", "P1S", 120],
        ["b", "bambu lab ", "p1s", 150],
        ["c", "Bambu Lab", "X1C", null],
        ["d", "Prusa", "MK4", null],
        ["e", "", "", null],
      ];
      for (const [n, brand, model, w] of rows)
        printer.run(crypto.randomUUID(), n, brand, model, w, at, at);
      sqlite
        .prepare(
          "INSERT INTO maintenance_types (id, name, applies_to_models, created_at, updated_at) VALUES (?, 'T', ?, ?, ?)",
        )
        .run(crypto.randomUUID(), JSON.stringify(["p1s", "Nope"]), at, at);
    });
    const brands = now.select().from(s.brands).all();
    expect(brands.map((b) => b.name).sort()).toEqual(["Bambu Lab", "Prusa", "Unknown"]);
    const models = now.select().from(s.printerModels).all();
    expect(models.map((m) => m.model).sort()).toEqual(["MK4", "P1S", "Unknown", "X1C"]);
    const p1s = models.find((m) => m.model === "P1S");
    expect(p1s?.powerW).toBe(150);
    const printers = now.select().from(s.printers).all();
    expect(printers.every((p) => p.modelId)).toBe(true);
    expect(printers.filter((p) => p.modelId === p1s?.id).map((p) => p.name)).toEqual(["a", "b"]);
    expect(now.select().from(s.maintenanceTypes).get()?.appliesToModelIds).toEqual([p1s?.id]);
  });
});

describe("migration 0019", () => {
  const at = "2026-01-01T00:00:00.000Z";
  const setting = (sqlite: Database.Database, key: string, value: unknown) =>
    sqlite
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?)")
      .run(key, JSON.stringify(value));
  const cloud = (sqlite: Database.Database, id: string, createdAt: string) =>
    sqlite
      .prepare(
        "INSERT INTO integrations (id, adapter_id, name, config, created_at, updated_at) VALUES (?, 'bambu-cloud', ?, '{}', ?, ?)",
      )
      .run(id, id, createdAt, createdAt);
  const prefsLeft = (now: ReturnType<typeof migrateAcross>) =>
    now
      .select()
      .from(s.settings)
      .all()
      .map((r) => r.key);

  it("moves the slicer paths onto the oldest Bambu integration, all features on", () => {
    const now = migrateAcross(18, (sqlite) => {
      cloud(sqlite, "newer", "2026-02-01T00:00:00.000Z");
      cloud(sqlite, "older", at);
      setting(sqlite, "slicerPath", "C:/Bambu/bambu-studio.exe");
      setting(sqlite, "libraryPaths", { "bambu-studio": "D:/Studio" });
      setting(sqlite, "currency", "USD");
    });
    // 0024 then moves them onto each row's Bambu Studio twin (same created_at).
    const twins = now
      .select()
      .from(s.integrations)
      .all()
      .filter((r) => r.adapterId === "bambu-studio");
    expect(twins).toHaveLength(2);
    expect(twins.find((r) => r.createdAt === at)).toMatchObject({
      slicerPath: "C:/Bambu/bambu-studio.exe",
      slicerConfigDir: "D:/Studio",
    });
    expect(twins.flatMap((r) => offTypes(now, r.id))).toEqual([]);
    expect(twins.find((r) => r.createdAt !== at)?.slicerPath).toBeNull();
    expect(prefsLeft(now)).toEqual(["currency"]);
  });

  it("creates a slicer-only Bambu integration when Studio was used without the cloud", () => {
    const now = migrateAcross(18, (sqlite) => {
      setting(sqlite, "slicerPath", "");
      sqlite
        .prepare(
          "INSERT INTO filament_profiles (id, brand, material, name, density_gcm3, source_preset, created_at, updated_at) VALUES (?, 'B', 'PLA', 'N', 1.24, 'bambu-studio:x', ?, ?)",
        )
        .run(crypto.randomUUID(), at, at);
    });
    // Created as a Bambu row with the cloud parts off; 0024 makes it the Bambu Studio one.
    const rows = now.select().from(s.integrations).all();
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row).toMatchObject({
      adapterId: "bambu-studio",
      enabled: true,
      slicerPath: null,
      slicerConfigDir: null,
    });
    expect(offTypes(now, row?.id ?? "")).toEqual([]);
    expect(row?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(prefsLeft(now)).toEqual([]);
  });

  it("adds nothing when no slicer was set up", () => {
    const now = migrateAcross(18, (sqlite) => setting(sqlite, "libraryPaths", {}));
    expect(now.select().from(s.integrations).all()).toEqual([]);
    expect(prefsLeft(now)).toEqual([]);
  });
});

describe("migration 0024", () => {
  const at = "2026-01-01T00:00:00.000Z";
  const row = (
    sqlite: Database.Database,
    id: string,
    o: { adapter?: string; secrets?: string; off?: string[]; dir?: string; path?: string } = {},
  ) =>
    sqlite
      .prepare(
        `INSERT INTO integrations (id, adapter_id, config, secrets, disabled_features, slicer_config_dir, slicer_path, created_at, updated_at)
         VALUES (?, ?, '{"region":"china"}', ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        o.adapter ?? "bambu-cloud",
        o.secrets ?? null,
        JSON.stringify(o.off ?? []),
        o.dir ?? null,
        o.path ?? null,
        at,
        at,
      );

  it("splits a Bambu row: the cloud half keeps id, token and log, the twin gets the folders", () => {
    const now = migrateAcross(
      23,
      (sqlite) => {
        row(sqlite, "acct", {
          secrets: "blob",
          off: ["prints", "openInSlicer"],
          dir: "D:/Studio",
          path: "C:/bs.exe",
        });
        row(sqlite, "other", { adapter: "mock", off: ["prints"], path: "C:/x.exe" });
        sqlite
          .prepare(
            "INSERT INTO sync_runs (id, integration_id, trigger, started_at, finished_at, status) VALUES ('run', 'acct', 'manual', ?, ?, 'ok')",
          )
          .run(at, at);
        sqlite
          .prepare("INSERT INTO settings (key, value) VALUES ('defaultSlicerId', ?)")
          .run(JSON.stringify("acct"));
      },
      63, // 0064 turns off data types into manual
    );
    // Only the columns that exist at 0064 (slicer_version came with 0071, catalog_fingerprint with
    // 0096, catalog_receive and catalog_install with 0115, the preset_* ones with 0118, device_id with
    // 0134, slicer_args with 0143).
    const {
      slicerVersion: _,
      catalogFingerprint: __,
      catalogReceive: ___,
      catalogInstall: ____,
      presetReceive: _____,
      presetInstall: ______,
      presetState: _______,
      deviceId: ________,
      slicerArgs: _________,
      ...columns
    } = getTableColumns(s.integrations);
    const rows = now.select(columns).from(s.integrations).all();
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.id === "acct")).toMatchObject({
      adapterId: "bambu-cloud",
      secrets: "blob",
      config: { region: "china" },
      slicerConfigDir: null,
      slicerPath: null,
    });
    expect(offTypes(now, "acct")).toEqual(["prints"]);
    const studio = rows.find((r) => r.adapterId === "bambu-studio");
    expect(studio).toMatchObject({
      enabled: true,
      secrets: null,
      config: {},
      slicerConfigDir: "D:/Studio",
      slicerPath: "C:/bs.exe",
      createdAt: at,
    });
    expect(offTypes(now, studio?.id ?? "")).toEqual(["openInSlicer"]);
    expect(studio?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(now.select().from(s.syncRuns).get()?.integrationId).toBe("acct");
    expect(now.select().from(s.settings).get()?.value).toBe(studio?.id);
    expect(rows.find((r) => r.id === "other")).toMatchObject({
      adapterId: "mock",
      slicerPath: "C:/x.exe",
    });
    expect(offTypes(now, "other")).toEqual(["prints"]);
  });

  it("turns a slicer-only Bambu row into Bambu Studio in place", () => {
    const now = migrateAcross(23, (sqlite) =>
      row(sqlite, "studio", { off: ["printers", "prints", "spools"], path: "C:/bs.exe" }),
    );
    expect(now.select().from(s.integrations).all()).toMatchObject([
      {
        id: "studio",
        adapterId: "bambu-studio",
        config: {},
        slicerPath: "C:/bs.exe",
      },
    ]);
    expect(offTypes(now, "studio")).toEqual([]);
  });
});

describe("migration 0025", () => {
  it("carries the frequency, the switched-off features and the prints cursor into sync policies", () => {
    const at = "2026-01-01T00:00:00.000Z";
    const synced = "2026-03-01T00:00:00.000Z";
    const printsAt = "2026-02-01T00:00:00.000Z";
    const now = migrateAcross(
      24,
      (sqlite) => {
        const row = sqlite.prepare(
          `INSERT INTO integrations (id, adapter_id, config, disabled_features, sync_frequency, last_sync_at, last_prints_sync_at, created_at, updated_at)
         VALUES (?, 'mock', '{}', ?, ?, ?, ?, ?, ?)`,
        );
        row.run("hourly", JSON.stringify(["prints", "spools"]), "1h", synced, printsAt, at, at);
        row.run("manual", "[]", "off", null, null, at, at);
      },
      63,
    );
    const of = (integrationId: string) =>
      now
        .select(policyColumns)
        .from(s.syncPolicies)
        .all()
        .filter((p) => p.integrationId === integrationId)
        .sort((a, b) => a.type.localeCompare(b.type));
    // The one frequency goes to both; a switched-off type stays off but keeps its cursor.
    expect(of("hourly")).toMatchObject([
      { type: "printers", mode: "auto", frequency: "1h", lastRunAt: synced, cursor: null },
      { type: "prints", mode: "off", frequency: "1h", lastRunAt: printsAt, cursor: printsAt },
      { type: "spools", mode: "off", frequency: "1d", lastRunAt: null, pending: 0 },
    ]);
    // "off" was manual-only: each type gets its default frequency for when it is switched to auto.
    expect(of("manual")).toMatchObject([
      { type: "printers", mode: "manual", frequency: "1d", lastRunAt: null },
      { type: "prints", mode: "manual", frequency: "1h", cursor: null },
    ]);
    // Deleting the integration takes its policies along.
    now.delete(s.integrations).run();
    expect(now.select(policyColumns).from(s.syncPolicies).all()).toEqual([]);
  });
});

describe("migration 0064", () => {
  it("turns off data types into manual, spools untracked; actions keep off", () => {
    const at = "2026-01-01T00:00:00.000Z";
    const now = migrateAcross(63, (sqlite) => {
      sqlite
        .prepare(
          "INSERT INTO integrations (id, adapter_id, config, created_at, updated_at) VALUES ('i', 'mock', '{}', ?, ?)",
        )
        .run(at, at);
      const policy = sqlite.prepare(
        "INSERT INTO sync_policies (integration_id, type, mode, frequency) VALUES ('i', ?, ?, '1d')",
      );
      for (const [type, mode] of [
        ["printers", "auto"],
        ["prints", "off"],
        ["spools", "off"],
        ["slice", "off"],
      ])
        policy.run(type, mode);
    });
    const policies = now
      .select()
      .from(s.syncPolicies)
      .all()
      .map(({ type, mode, trackUsage }) => ({ type, mode, trackUsage }));
    expect(policies).toEqual([
      { type: "printers", mode: "auto", trackUsage: true },
      { type: "prints", mode: "manual", trackUsage: true },
      { type: "spools", mode: "manual", trackUsage: false },
      { type: "slice", mode: "off", trackUsage: true },
    ]);
  });
});

describe("migration 0065", () => {
  it("keeps every row in scope; printers and spools review changes, the rest keeps your edits", () => {
    const at = "2026-01-01T00:00:00.000Z";
    const now = migrateAcross(64, (sqlite) => {
      sqlite
        .prepare(
          "INSERT INTO integrations (id, adapter_id, config, created_at, updated_at) VALUES ('i', 'mock', '{}', ?, ?)",
        )
        .run(at, at);
      const policy = sqlite.prepare(
        "INSERT INTO sync_policies (integration_id, type, mode, frequency) VALUES ('i', ?, 'manual', '1d')",
      );
      for (const type of ["printers", "spools", "brands"]) policy.run(type);
    });
    expect(
      now
        .select()
        .from(s.syncPolicies)
        .all()
        .map(({ type, scope, merge }) => ({ type, scope, merge })),
    ).toEqual([
      { type: "printers", scope: "all", merge: "review" },
      { type: "spools", scope: "all", merge: "review" },
      { type: "brands", scope: "all", merge: "keepEdits" },
    ]);
  });
});

describe("migration 0046", () => {
  it("adds print profiles; deleting one unsets printers and plates; a project takes its plates", () => {
    const at = "2026-01-01T00:00:00.000Z";
    const now = migrateAcross(45, (sqlite) => {
      sqlite
        .prepare("INSERT INTO brands (id, name, created_at, updated_at) VALUES ('b', 'B', ?, ?)")
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO printer_models (id, brand_id, model, created_at, updated_at) VALUES ('m', 'b', 'M', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO printers (id, name, model_id, created_at, updated_at) VALUES ('p', 'P', 'm', ?, ?)",
        )
        .run(at, at);
    });
    expect(now.select().from(s.printers).get()?.processPresetId).toBeNull();

    const profile = now
      .insert(s.processPresets)
      .values({ name: "0.20mm Standard" })
      .returning()
      .get();
    now.update(s.printers).set({ processPresetId: profile.id }).run();
    const project = now.insert(s.projects).values({ name: "X" }).returning().get();
    const plate = { file: "a.3mf", fileSize: 1, fileMtimeMs: 1, fileSha256: "h" };
    now
      .insert(s.projectSlicePlates)
      .values({ ...plate, projectId: project.id, plate: 1, processPresetId: profile.id })
      .run();
    expect(() =>
      now
        .insert(s.projectSlicePlates)
        .values({ ...plate, projectId: project.id, plate: 1 })
        .run(),
    ).toThrow(/UNIQUE/);

    now.delete(s.processPresets).run();
    expect(now.select().from(s.printers).get()?.processPresetId).toBeNull();
    expect(now.select().from(s.projectSlicePlates).get()?.processPresetId).toBeNull();
    now.delete(s.projects).run();
    expect(now.select().from(s.projectSlicePlates).all()).toEqual([]);
  });
});

describe("migration 0051", () => {
  it("numbers existing quotes 1..n by creation date", () => {
    const now = migrateAcross(50, (sqlite) => {
      const quote = sqlite.prepare(
        "INSERT INTO quotes (id, name, form, cost, quote, created_at, updated_at) VALUES (?, ?, '{}', '{}', '{}', ?, ?)",
      );
      for (const [name, day] of [
        ["b", "02"],
        ["c", "03"],
        ["a", "01"],
      ])
        quote.run(crypto.randomUUID(), name, `2026-01-${day}T00:00:00.000Z`, "x");
    });
    // The name is the notes since 0160.
    const rows = now.select().from(s.quotes).all();
    expect(rows.map((q) => [q.notes, q.number]).sort()).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    expect(rows.every((q) => q.clientId === null)).toBe(true);
  });
});

describe("migrations 0160 and 0161", () => {
  it("give quotes the year they were made in and move the name to the top of the notes", () => {
    const now = migrateAcross(159, (sqlite) => {
      const quote = sqlite.prepare(
        "INSERT INTO quotes (id, number, name, notes, form, cost, quote, created_at, updated_at) VALUES (?, ?, ?, ?, '{}', '{}', '{}', ?, 'x')",
      );
      quote.run("q1", 1, "Vase", null, "2025-06-15T12:00:00.000Z");
      quote.run("q2", 2, "Lid", "Rush\nby Friday", "2026-06-15T12:00:00.000Z");
      quote.run("q3", 3, "Box", "  ", "2026-06-16T12:00:00.000Z");
      sqlite.exec(`
        insert into projects (id, number, name, created_at, updated_at) values ('pr', 1, 'P', 'x', 'x');
        insert into quote_projects (quote_id, project_id) values ('q1', 'pr');
        insert into orders (id, number, quote_id, price, status, created_at, updated_at) values
          ('o', 1, 'q1', 100, 'new', 'x', 'x');
      `);
    });
    // The quote's projects and orders stay linked.
    expect(now.select().from(s.quoteProjects).all()).toEqual([{ quoteId: "q1", projectId: "pr" }]);
    expect(now.select().from(s.orders).all()).toMatchObject([{ id: "o", quoteId: "q1" }]);
    const rows = now.select().from(s.quotes).orderBy(s.quotes.number).all();
    expect(rows.map((q) => [q.id, q.year, q.number, q.notes])).toEqual([
      ["q1", 2025, 1, "Vase"],
      ["q2", 2026, 2, "Lid\n\nRush\nby Friday"],
      ["q3", 2026, 3, "Box"],
    ]);
    // A number is unique in its year only.
    const row = { form: {}, cost: {}, quote: {} };
    now
      .insert(s.quotes)
      .values({ ...row, year: 2027, number: 1 })
      .run();
    expect(() =>
      now
        .insert(s.quotes)
        .values({ ...row, year: 2026, number: 2 })
        .run(),
    ).toThrow(/UNIQUE/);
  });
});

describe("migration 0054", () => {
  it("gives every alert a severity, module and task; open ones keep their state", () => {
    const at = "2026-10-01T00:00:00.000Z";
    const sync = { integrationId: "i1", adapterId: "mock", type: "prints" };
    const old: [string, string, string, object, string | null][] = [
      ["maintenance_due", "maintenance", "p1:t1", { printer: "P", task: "T", overdue: 1 }, null],
      ["maintenance_due", "maintenance", "p1:t2", { printer: "P", task: "U", overdue: 0 }, null],
      ["spool_low", "spool", "s1", { name: "S", grams: 20 }, null],
      ["warranty_ending", "printer", "p1", { name: "P", days: 3 }, null],
      ["sync_pending", "integration", "i1:spools", { ...sync, type: "spools", count: 2 }, null],
      ["sync_success", "sync_run", "r1", { ...sync, created: 1, updated: 0 }, null],
      ["sync_error", "sync_run", "r2", { ...sync, code: "unreachable" }, null],
      ["sync_failed", "integration", "i1", {}, null],
      ["sync_failed", "integration", "i1", {}, at],
      ["print_failed", "print", "x", {}, null],
    ];
    const now = migrateAcross(53, (sqlite) => {
      const insert = sqlite.prepare(
        "INSERT INTO alerts (id, kind, entity_type, entity_id, context, created_at, read_at, notified_at, snoozed_until, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      );
      for (const [kind, type, entity, context, resolved] of old)
        insert.run(
          crypto.randomUUID(),
          kind,
          type,
          entity,
          JSON.stringify(context),
          at,
          at,
          at,
          at,
          resolved,
        );
    });
    const rows = now.select().from(s.alerts).all();
    const by = (entityId: string) =>
      rows
        .filter((r) => r.entityId === entityId)
        .map(({ kind, severity, module, task, context }) => ({
          kind,
          severity,
          module,
          task,
          context,
        }));

    expect(by("p1:t1")).toEqual([
      {
        kind: "maintenance_due",
        severity: "error",
        module: "maintenance",
        task: "maintenance:p1:t1",
        context: { printer: "P", task: "T" },
      },
    ]);
    expect(by("p1:t2")[0]).toMatchObject({ severity: "warning" });
    expect(by("s1")[0]).toMatchObject({
      severity: "warning",
      module: "filament",
      task: "spool:s1",
    });
    expect(by("p1")[0]).toMatchObject({
      severity: "warning",
      module: "printers",
      task: "printer:p1",
    });
    expect(by("i1:spools")[0]).toMatchObject({ severity: "warning", task: "sync:i1:spools" });
    expect(by("r1")[0]).toMatchObject({
      severity: "success",
      module: "integrations",
      task: "sync:i1:prints",
    });
    expect(by("r2")[0]).toMatchObject({ severity: "error", task: "sync:i1:prints" });
    // Old sync_failed: a resolved sync_error. print_failed was never raised: gone.
    expect(rows.filter((r) => r.entityId === "i1").map((r) => [r.kind, !!r.resolvedAt])).toEqual([
      ["sync_error", true],
      ["sync_error", true],
    ]);
    expect(rows.some((r) => r.entityId === "x")).toBe(false);
    // Open alerts keep their state, so nothing is sent again; none has a detail yet.
    const open = rows.filter((r) => !r.resolvedAt);
    expect(open).toHaveLength(7);
    expect(open.every((r) => r.readAt === at && r.notifiedAt === at && r.snoozedUntil === at)).toBe(
      true,
    );
    expect(rows.every((r) => r.detail === null)).toBe(true);
  });
});

describe("migration 0059", () => {
  const prefs = (fill: (set: (key: string, value: unknown) => void) => void) =>
    Object.fromEntries(
      migrateAcross(
        58,
        (sqlite) => {
          const insert = sqlite.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
          fill((key, value) => insert.run(key, JSON.stringify(value)));
        },
        // 0074 moves the roots into their own table.
        73,
      )
        .select()
        .from(s.settings)
        .all()
        .map((r) => [r.key, r.value]),
    );

  it("moves the depth and auto slice onto each root, files depth all", () => {
    expect(
      prefs((set) => {
        set("projectRoots", ["C:\\a", "/b"]);
        set("projectScanDepth", 2);
        set("autoSliceOffRoots", ["/b", "/gone"]);
      }),
    ).toEqual({
      projectRoots: [
        { path: "C:\\a", projectDepth: 2, filesDepth: null, autoSlice: true },
        { path: "/b", projectDepth: 2, filesDepth: null, autoSlice: false },
      ],
    });
  });

  it("uses depth 1 when none was saved", () => {
    expect(prefs((set) => set("projectRoots", ["/a"]))).toEqual({
      projectRoots: [{ path: "/a", projectDepth: 1, filesDepth: null, autoSlice: true }],
    });
    expect(prefs((set) => set("projectRoots", []))).toEqual({ projectRoots: [] });
  });
});

describe("seed", () => {
  it("fills an empty DB once", () => {
    const empty = openDb(":memory:");
    seed(empty);
    expect(empty.select({ n: count() }).from(s.prints).get()?.n).toBe(40);
    expect(() => seed(empty)).toThrow(/not empty/);
  });
});

describe("users", () => {
  const user = (email: string, roleId = BUILT_IN_ROLE_IDS.viewer) =>
    db.insert(s.users).values({ email, displayName: "U", passwordHash: "x", roleId }).run();

  it("keeps emails unique ignoring case", () => {
    user("me@example.com");
    expect(() => user("ME@example.com")).toThrow(/UNIQUE/);
  });

  it("takes only a stored role, and a role with users can't be deleted", () => {
    expect(() => user("a@b.c", crypto.randomUUID())).toThrow(/FOREIGN KEY/);
    user("a@b.c", BUILT_IN_ROLE_IDS.editor);
    expect(() => db.delete(s.roles).where(eq(s.roles.id, BUILT_IN_ROLE_IDS.editor)).run()).toThrow(
      /FOREIGN KEY/,
    );
  });

  it("seeds Admin, Editor and Viewer with core's rights", () => {
    const seeded = db.select().from(s.roles).all();
    expect(seeded.map((r) => [r.id, r.name, r.builtIn])).toEqual([
      [BUILT_IN_ROLE_IDS.admin, "Admin", "admin"],
      [BUILT_IN_ROLE_IDS.editor, "Editor", "editor"],
      [BUILT_IN_ROLE_IDS.viewer, "Viewer", "viewer"],
    ]);
    for (const r of seeded)
      expect({ permissions: r.permissions, projectRights: r.projectRights }).toEqual(
        BUILT_IN_RIGHTS[r.builtIn as "admin"],
      );
  });
});

describe("migrations 0086 and 0087", () => {
  it("moves roles and the old switches to role ids and overrides; nothing else is touched", () => {
    const now = migrateAcross(85, (sqlite) => {
      const user = (
        id: string,
        role: string,
        seeAll: number,
        editOthers: number,
        devices: number,
      ) =>
        sqlite
          .prepare(
            "insert into users (id, email, display_name, password_hash, role, projects_see_all, projects_edit_others, edit_other_devices, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, ?, ?, 'x', 'x')",
          )
          .run(id, `${id}@x.io`, id, role, seeAll, editOthers, devices);
      user("admin", "admin", 1, 1, 1);
      user("adminNoDev", "admin", 0, 0, 0); // only the device switch counts for an admin
      user("ed", "editor", 1, 1, 0);
      user("edAll", "editor", 0, 0, 1);
      user("view", "viewer", 1, 1, 1); // editOthers and devices had no effect for a viewer
      user("viewOwn", "viewer", 0, 0, 0);
      const run = (q: string) => sqlite.prepare(q).run();
      run("insert into sessions (id, user_id, expires_at) values ('s', 'ed', 'x')");
      run("insert into user_settings (user_id, key, value) values ('ed', 'units', '\"metric\"')");
      run("insert into pairing_codes (id, user_id, expires_at) values ('c', 'ed', 'x')");
      run(
        "insert into devices (id, name, user_id, token_hash, created_at, updated_at) values ('dev', 'WS', 'ed', 't', 'x', 'x')",
      );
      run(
        "insert into hub_events (device_id, type, data, created_at) values ('dev', 'x', '{}', 'x')",
      );
      run(
        "insert into roots (id, name, location, path, position, created_at, updated_at) values ('r', 'r', 'hub', '/r', 0, 'x', 'x')",
      );
      run("insert into root_editors (root_id, user_id) values ('r', 'ed')");
      run(
        "insert into projects (id, name, owner_id, created_at, updated_at) values ('p', 'p', 'ed', 'x', 'x')",
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'spool_low', 'warning', 'filament', 't', 'spool', 's1', 'x')",
      );
      run("insert into alert_states (alert_id, user_id, read_at) values ('a', 'ed', 'x')");
    });
    const users = Object.fromEntries(
      now
        .select()
        .from(s.users)
        .all()
        .map((u) => [u.id, [u.roleId, u.projectRights]]),
    );
    const { admin, editor, viewer } = BUILT_IN_ROLE_IDS;
    expect(users).toEqual({
      admin: [admin, {}],
      adminNoDev: [admin, { "projects.editOtherDevices": false }],
      ed: [editor, {}],
      edAll: [
        editor,
        {
          "projects.seeAll": false,
          "projects.editOthers": false,
          "projects.editOtherDevices": true,
        },
      ],
      view: [viewer, {}],
      viewOwn: [viewer, { "projects.seeAll": false }],
    });
    for (const t of [
      s.sessions,
      s.userSettings,
      s.pairingCodes,
      s.devices,
      s.hubEvents,
      s.rootEditors,
      s.alertStates,
    ])
      expect(now.select({ n: count() }).from(t).get()?.n).toBe(1);
    expect(now.select({ ownerId: s.projects.ownerId }).from(s.projects).get()).toEqual({
      ownerId: "ed",
    });
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
    // The email index came back.
    expect(() =>
      now
        .insert(s.users)
        .values({
          email: "ED@x.io",
          displayName: "x",
          passwordHash: "x",
          roleId: viewer,
        })
        .run(),
    ).toThrow(/UNIQUE/);
  });
});

describe("migration 0088", () => {
  const kinds = (on: { price?: boolean; openDate?: boolean }) => {
    const now = migrateAcross(87, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      if (on.price) run("insert into settings (key, value) values ('spoolNoPriceAlert', 'true')");
      run(
        `insert into settings (key, value) values ('spoolNoOpenDateAlert', '${on.openDate ? "true" : "false"}')`,
      );
      run(
        `insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('nf', 'No filament', '{"filament":"none"}', '{}', 'x', 'x')`,
      );
    });
    const keys = now
      .select({ key: s.settings.key })
      .from(s.settings)
      .all()
      .map((r) => r.key);
    expect(keys.filter((k) => k.startsWith("spoolNo"))).toEqual([]);
    return Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, r.alertKinds]),
    );
  };

  it("the Admin role notifies every kind; the old spool switches become role defaults, then go", () => {
    const off = kinds({});
    expect(off.admin).toMatchObject({
      maintenance_due: "notify",
      hub_mass_delete: "notify",
      spool_no_price: "off",
      spool_no_open_date: "off",
    });
    // The 15 kinds of 0088, the two preset kinds 0090 adds and 0101's, 0127's three printer kinds,
    // 0130's filament_review, 0134's printer_unreachable, 0147's slicer_reinstall_failed,
    // 0152's accessory_found, 0153's print_cancelled, 0155's print_unknown, 0176's
    // slot_without_spool and 0183's logs_large.
    expect(Object.keys(off.admin ?? {})).toHaveLength(29);
    expect([off.editor, off.viewer, off.nf]).toEqual([{}, {}, {}]);

    const on = kinds({ price: true, openDate: true });
    expect(on.admin).toMatchObject({ spool_no_price: "notify", spool_no_open_date: "notify" });
    const both = { spool_no_price: "app", spool_no_open_date: "app" };
    // A role that can't read filament gets nothing it couldn't see.
    expect([on.editor, on.viewer, on.nf]).toEqual([both, both, {}]);

    expect(kinds({ price: true }).viewer).toEqual({ spool_no_price: "app" });
  });
});

describe("migration 0104", () => {
  // ADR-0020: a spool takes its profile's brand, material and name; prices move to the material.
  const migrated = () =>
    migrateAcross(103, (sqlite) => {
      const run = (q: string, ...args: unknown[]) => sqlite.prepare(q).run(...args);
      const at = "2026-01-01T00:00:00.000Z";
      for (const [id, name] of [
        ["bambu", "Bambu Lab"],
        ["generic", "Generic"],
      ])
        run(
          "insert into filament_brands (id, name, created_at, updated_at) values (?, ?, ?, ?)",
          id,
          name,
          at,
          at,
        );
      for (const [id, name] of [
        ["pla", "PLA"],
        ["petg", "PETG"],
      ])
        run(
          "insert into filament_materials (id, name, created_at, updated_at) values (?, ?, ?, ?)",
          id,
          name,
          at,
          at,
        );
      const profile = (
        id: string,
        brand: string | null,
        material: string,
        name: string,
        price: number | null,
      ) =>
        run(
          "insert into filament_profiles (id, brand_id, material_id, name, density_gcm3, price_per_kg, created_at, updated_at) values (?, ?, ?, ?, 1.24, ?, ?, ?)",
          id,
          brand,
          material,
          name,
          price,
          at,
          at,
        );
      profile("basic", "bambu", "pla", "Bambu PLA Basic", 2000);
      profile("matte", "bambu", "pla", "Bambu Lab PLA Matte", 3000);
      profile("gpla", "generic", "pla", "Generic PLA", null);
      profile("own", null, "petg", "Silk Blue", null);
      const spool = (id: string, profileId: string, initial: number | null, paid: number | null) =>
        run(
          "insert into spools (id, profile_id, number, initial_grams, remaining_grams, price_paid, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
          id,
          profileId,
          id.length,
          initial,
          initial,
          paid,
          at,
          at,
        );
      spool("a", "basic", 500, null);
      spool("bb", "matte", 1000, 1500);
      spool("ccc", "gpla", 1000, null);
      spool("dddd", "own", null, null);
      spool("eeeee", "basic", null, null);
      run(
        "insert into printers (id, name, created_at, updated_at) values ('p', 'P', ?, ?)",
        at,
        at,
      );
      run(
        "insert into prints (id, printer_id, title, started_at, outcome, created_at, updated_at) values ('x', 'p', 'T', ?, 'success', ?, ?)",
        at,
        at,
        at,
      );
      run(
        "insert into print_filament_usages (id, print_id, spool_id, profile_id, grams) values ('u1', 'x', 'a', 'basic', 5)",
      );
      run(
        "insert into print_filament_usages (id, print_id, profile_id, grams, material) values ('u2', 'x', 'own', 3, 'PLA')",
      );
    });

  it("gives each spool its profile's brand, material and name, and keeps its cost", () => {
    const now = migrated();
    const spools = Object.fromEntries(
      now
        .select()
        .from(s.spools)
        .all()
        .map((r) => [r.id, [r.brandId, r.materialId, r.name, r.pricePaid]]),
    );
    expect(spools).toEqual({
      // The brand's first word leads: dropped. 2000/kg × 500 g.
      a: ["bambu", "pla", "PLA Basic", 1000],
      // The whole brand name leads: dropped. A price paid stays.
      bb: ["bambu", "pla", "PLA Matte", 1500],
      // Only the material is left: no name. No profile price: no price.
      ccc: ["generic", "pla", null, null],
      // No brand to drop.
      dddd: [null, "petg", "Silk Blue", null],
      // Weight unknown: nothing to work the price out from.
      eeeee: ["bambu", "pla", "PLA Basic", null],
    });
  });

  it("prices each material by its profiles' average and keeps usages' material", () => {
    const now = migrated();
    const prices = Object.fromEntries(
      now
        .select()
        .from(s.filamentMaterials)
        .all()
        .map((m) => [m.name, m.pricePerKg]),
    );
    expect(prices).toEqual({ PLA: 2500, PETG: null });
    const usages = Object.fromEntries(
      now
        .select()
        .from(s.printFilamentUsages)
        .all()
        .map((u) => [u.id, [u.spoolId, u.material]]),
    );
    // Without a spool, the profile's material.
    expect(usages).toEqual({ u1: ["a", null], u2: [null, "PETG"] });
    const columns = (table: string) =>
      (now.$client.pragma(`table_info(${table})`) as { name: string }[]).map((c) => c.name);
    expect(columns("spools")).not.toContain("profile_id");
    expect(columns("print_filament_usages")).not.toContain("profile_id");
    for (const c of ["price_per_kg", "origin", "integration_id", "external_id"])
      expect(columns("filament_profiles")).not.toContain(c);
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0103", () => {
  // ADR-0020: catalog from printers, filament and presets.manage; users on their effective values.
  const migrated = () =>
    migrateAcross(
      102,
      (sqlite) => {
        const run = (q: string, ...args: unknown[]) => sqlite.prepare(q).run(...args);
        const role = (id: string, permissions: object) =>
          run(
            "insert into roles (id, name, permissions, project_rights, created_at, updated_at) values (?, ?, ?, '{}', 'x', 'x')",
            id,
            id,
            JSON.stringify(permissions),
          );
        role("bothManage", { printers: "manage", filament: "manage", "presets.manage": false });
        role("oneManage", { printers: "manage", filament: "write", "presets.manage": false });
        role("presetsOnly", { printers: "read", filament: "none", "presets.manage": true });
        role("bothRead", { printers: "read", filament: "read", "presets.manage": false });
        role("empty", {});
        const user = (id: string, roleId: string, permissions: object) =>
          run(
            "insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, 'x', 'x')",
            id,
            `${id}@x.io`,
            id,
            roleId,
            JSON.stringify(permissions),
          );
        const { admin, editor, viewer } = BUILT_IN_ROLE_IDS;
        user("raised", viewer, { printers: "manage", filament: "manage", "hub.manage": true });
        user("noPresets", editor, { "presets.manage": false });
        user("same", editor, { printers: "read" });
        user("admin", admin, { "presets.manage": false, "projects.editOtherDevices": false });
      },
      116,
    );

  it("gives each role catalog by the rules and drops presets.manage", () => {
    const roles = Object.fromEntries(
      migrated()
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, r.permissions]),
    );
    expect(Object.fromEntries(Object.entries(roles).map(([k, p]) => [k, p.catalog]))).toEqual({
      admin: "manage",
      editor: "write",
      viewer: "read",
      // Gains preset housekeeping.
      bothManage: "manage",
      // Drops to read for catalog edits.
      oneManage: "read",
      presetsOnly: "write",
      bothRead: "read",
      empty: "none",
    });
    for (const p of Object.values(roles)) expect(p).not.toHaveProperty("presets.manage");
  });

  it("keeps a user's catalog override only where it differs from the role's", () => {
    const users = Object.fromEntries(
      migrated()
        .select()
        .from(s.users)
        .all()
        .map((u) => [u.id, u.permissions]),
    );
    // 0111 copies each catalog override to presets.
    expect(users).toEqual({
      raised: {
        printers: "manage",
        filament: "manage",
        "hub.manage": true,
        catalog: "manage",
        presets: "manage",
      },
      noPresets: { catalog: "read", presets: "read" },
      same: { printers: "read" },
      admin: { "projects.editOtherDevices": false },
    });
  });
});

describe("migration 0111", () => {
  it("gives roles and users `presets` at their `catalog` level", () => {
    const now = migrateAcross(
      110,
      (sqlite) => {
        const run = (q: string, ...args: unknown[]) => sqlite.prepare(q).run(...args);
        run(
          "insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('custom', 'custom', ?, '{}', 'x', 'x')",
          JSON.stringify({ catalog: "write", printers: "read" }),
        );
        const user = (id: string, permissions: object) =>
          run(
            "insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, 'x', 'x')",
            id,
            `${id}@x.io`,
            id,
            BUILT_IN_ROLE_IDS.viewer,
            JSON.stringify(permissions),
          );
        user("raised", { catalog: "manage" });
        user("same", { printers: "write" });
      },
      116,
    );
    const roles = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, (r.permissions as Record<string, unknown>).presets]),
    );
    expect(roles).toEqual({ admin: "manage", editor: "write", viewer: "read", custom: "write" });
    const users = Object.fromEntries(
      now
        .select()
        .from(s.users)
        .all()
        .map((u) => [u.id, u.permissions]),
    );
    expect(users).toEqual({
      raised: { catalog: "manage", presets: "manage" },
      same: { printers: "write" },
    });
  });
});

describe("migration 0101", () => {
  it("keeps presets, versions and alert states; owners start empty and go with their user", () => {
    const now = migrateAcross(100, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into slicer_presets (id, library, kind, name, json, sha256, version, seq, saved_at) values ('p', 'bambu-studio', 'filament', 'P', '{}', 's', 2, 1, 'x')",
      );
      run(
        "insert into slicer_preset_versions (id, preset_id, version, json, sha256, saved_at) values ('v', 'p', 1, '{}', 's1', 'x')",
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'preset_conflict', 'warning', 'hub', 't', 'preset', 'p', 'x')",
      );
      run(
        `insert into alert_states (alert_id, user_id, read_at, updated_at) values ('a', 'u', 'r', 'x')`,
      );
    });
    expect(now.select().from(s.slicerPresets).get()).toMatchObject({
      ownerUserId: null,
      heldBy: null,
      heldReason: null,
    });
    expect(now.select().from(s.slicerPresetVersions).all()).toHaveLength(1);
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r" }),
    ]);
    const admin = now
      .select()
      .from(s.roles)
      .all()
      .find((r) => r.builtIn === "admin");
    expect(admin?.alertKinds.preset_held).toBe("notify");

    // A deleted owner leaves the preset with none, so only catalog write deletes it.
    now.update(s.slicerPresets).set({ ownerUserId: "u" }).run();
    now.delete(s.users).run();
    expect(now.select().from(s.slicerPresets).get()?.ownerUserId).toBeNull();
  });
});

describe("migration 0090", () => {
  it("sets presets.manage on Admin and Editor only, and keeps alert states through the rebuild", () => {
    // Up to 0090: 0103 turns presets.manage into catalog.
    const now = migrateAcross(
      89,
      (sqlite) => {
        const run = (q: string) => sqlite.prepare(q).run();
        run(
          `insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('c', 'Custom', '{"hub.manage":true}', '{}', 'x', 'x')`,
        );
        run(
          `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
        );
        run(
          "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'hub_conflict', 'warning', 'hub', 't', 'file', 'f', 'x')",
        );
        run(
          `insert into alert_states (alert_id, user_id, read_at, updated_at, notified_at) values ('a', 'u', 'r', 'x', '{"email":"n"}')`,
        );
      },
      90,
    );
    const manage = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [
          r.builtIn ?? r.id,
          (r.permissions as Record<string, unknown>)["presets.manage"],
        ]),
    );
    expect(manage).toEqual({ admin: true, editor: true, viewer: false, c: undefined });
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r", notifiedAt: { email: "n" } }),
    ]);
  });
});

describe("migration 0130", () => {
  it("rebuilds alerts for filament_review, keeps alert states, and the Admin role notifies it", () => {
    const now = migrateAcross(129, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'printer_offline', 'warning', 'printers', 't', 'printer', 'p', 'x')",
      );
      run(
        `insert into alert_states (alert_id, user_id, read_at, updated_at, notified_at) values ('a', 'u', 'r', 'x', '{"email":"n"}')`,
      );
    });
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r", notifiedAt: { email: "n" } }),
    ]);
    const kinds = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn, r.alertKinds.filament_review]),
    );
    expect(kinds).toEqual({ admin: "notify", editor: undefined, viewer: undefined });
    now
      .insert(s.alerts)
      .values({
        kind: "filament_review",
        severity: "warning",
        module: "filament",
        task: "filament-review",
        entityType: "filament_review",
        entityId: "queue",
      })
      .run();
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0089", () => {
  const token = { v: 1, iv: "iv", tag: "tag", data: "data" };
  const migrated = (channels: { to?: string; topic?: string }) =>
    migrateAcross(88, (sqlite) => {
      const run = (q: string, ...args: unknown[]) => sqlite.prepare(q).run(...args);
      const user = (id: string, role: string, disabled: number, at: string) =>
        run(
          "insert into users (id, email, display_name, password_hash, role_id, disabled, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, ?, ?)",
          id,
          `${id}@x.io`,
          id,
          BUILT_IN_ROLE_IDS[role as "admin"],
          disabled,
          at,
          at,
        );
      user("gone", "admin", 1, "2026-01-01");
      user("first", "admin", 0, "2026-02-01");
      user("later", "admin", 0, "2026-03-01");
      user("ed", "editor", 0, "2026-01-01");
      const setting = (key: string, value: object) =>
        run("insert into settings (key, value) values (?, ?)", key, JSON.stringify(value));
      if (channels.to !== undefined)
        setting("channel:email", {
          enabled: true,
          config: { host: "h", port: "25", from: "f", to: channels.to },
          secrets: null,
        });
      if (channels.topic !== undefined)
        setting("channel:ntfy", {
          enabled: false,
          config: { server: "https://ntfy.sh", topic: channels.topic },
          secrets: token,
        });
      const alert = (id: string, notifiedAt: string | null, resolvedAt: string | null) =>
        run(
          "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at, notified_at, resolved_at, read_at) values (?, 'spool_low', 'warning', 'filament', 't', 'spool', ?, 'x', ?, ?, 'r')",
          id,
          id,
          notifiedAt,
          resolvedAt,
        );
      alert("sent", "2026-04-01", null);
      alert("unsent", null, null);
      alert("closed", "2026-04-01", "2026-04-02");
    });
  const deliveries = (now: ReturnType<typeof migrated>) =>
    Object.fromEntries(
      now
        .select({ id: s.users.id, delivery: s.users.delivery })
        .from(s.users)
        .all()
        .map((u) => [u.id, u.delivery]),
    );

  it("gives today's recipient and topic to the oldest enabled admin; sent alerts count as sent to them", () => {
    const now = migrated({ to: "FIRST@x.io", topic: "shop" });
    expect(deliveries(now)).toEqual({
      gone: {},
      // The account email: no own address.
      first: { email: true, ntfyTopic: "shop", ntfyToken: token },
      later: {},
      ed: {},
    });
    expect(now.select().from(s.alertStates).all()).toEqual([
      {
        alertId: "sent",
        userId: "first",
        readAt: "r",
        snoozedUntil: null,
        dismissedAt: null,
        updatedAt: null,
        notifiedAt: { email: "2026-04-01", ntfy: "2026-04-01" },
      },
    ]);
  });

  it("keeps another address; no recipient or topic leaves delivery off", () => {
    expect(deliveries(migrated({ to: "shop@y.io" })).first).toEqual({
      email: true,
      emailTo: "shop@y.io",
    });
    expect(deliveries(migrated({ to: "", topic: "" })).first).toEqual({});
    expect(deliveries(migrated({})).first).toEqual({});
  });
});

describe("migration 0073", () => {
  it("rebuilds alerts for slicer_update and keeps each user's alert state", () => {
    const now = migrateAcross(72, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      sqlite
        .prepare(
          "INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES ('u1', 'a@b.c', 'A', 'x', 'admin', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) VALUES ('a1', 'spool_low', 'warning', 'filament', 't', 'spool', 's1', ?)",
        )
        .run(at);
      sqlite
        .prepare("INSERT INTO alert_states (alert_id, user_id, read_at) VALUES ('a1', 'u1', ?)")
        .run(at);
    });
    expect(now.select().from(s.alertStates).all()).toMatchObject([{ alertId: "a1", userId: "u1" }]);
    now
      .insert(s.alerts)
      .values({
        kind: "slicer_update",
        severity: "success",
        module: "integrations",
        task: "t",
        entityType: "integration",
        entityId: "i1",
      })
      .run();
  });
});

describe("migration 0081", () => {
  it("rebuilds alerts for hub_mass_delete and keeps each user's alert state", () => {
    const now = migrateAcross(80, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      sqlite
        .prepare(
          "INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES ('u1', 'a@b.c', 'A', 'x', 'admin', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) VALUES ('a1', 'spool_low', 'warning', 'filament', 't', 'spool', 's1', ?)",
        )
        .run(at);
      sqlite
        .prepare("INSERT INTO alert_states (alert_id, user_id, read_at) VALUES ('a1', 'u1', ?)")
        .run(at);
    });
    expect(now.select().from(s.alertStates).all()).toMatchObject([{ alertId: "a1", userId: "u1" }]);
    now
      .insert(s.alerts)
      .values({
        kind: "hub_mass_delete",
        severity: "warning",
        module: "hub",
        task: "t",
        entityType: "device",
        entityId: "d1",
      })
      .run();
  });
});

describe("migration 0080", () => {
  it("rebuilds alerts for hub_conflict and keeps each user's alert state", () => {
    const now = migrateAcross(79, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      sqlite
        .prepare(
          "INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES ('u1', 'a@b.c', 'A', 'x', 'admin', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) VALUES ('a1', 'spool_low', 'warning', 'filament', 't', 'spool', 's1', ?)",
        )
        .run(at);
      sqlite
        .prepare("INSERT INTO alert_states (alert_id, user_id, read_at) VALUES ('a1', 'u1', ?)")
        .run(at);
    });
    expect(now.select().from(s.alertStates).all()).toMatchObject([{ alertId: "a1", userId: "u1" }]);
    now
      .insert(s.alerts)
      .values({
        kind: "hub_conflict",
        severity: "warning",
        module: "hub",
        task: "t",
        entityType: "hub_file",
        entityId: "f1",
      })
      .run();
  });
});

describe("migration 0079", () => {
  it("rebuilds alerts for connector_outdated and keeps each user's alert state", () => {
    const now = migrateAcross(78, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      sqlite
        .prepare(
          "INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES ('u1', 'a@b.c', 'A', 'x', 'admin', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) VALUES ('a1', 'spool_low', 'warning', 'filament', 't', 'spool', 's1', ?)",
        )
        .run(at);
      sqlite
        .prepare("INSERT INTO alert_states (alert_id, user_id, read_at) VALUES ('a1', 'u1', ?)")
        .run(at);
    });
    expect(now.select().from(s.alertStates).all()).toMatchObject([{ alertId: "a1", userId: "u1" }]);
    now
      .insert(s.alerts)
      .values({
        kind: "connector_outdated",
        severity: "warning",
        module: "hub",
        task: "t",
        entityType: "device",
        entityId: "d1",
      })
      .run();
  });
});

describe("migration 0074", () => {
  const at = "2026-01-01T00:00:00.000Z";
  const migrated = (
    roots: {
      path: string;
      projectDepth?: number;
      filesDepth?: number | null;
      autoSlice?: boolean;
    }[],
    projects: { id: string; folder?: string; unlinked?: string; file?: string }[],
  ) =>
    migrateAcross(73, (sqlite) => {
      sqlite
        .prepare("INSERT INTO settings (key, value) VALUES ('projectRoots', ?)")
        .run(JSON.stringify(roots));
      const insert = sqlite.prepare(
        "INSERT INTO projects (id, number, name, folder_path, unlinked_folder, file_path, created_at, updated_at) VALUES (?, ?, 'P', ?, ?, ?, ?, ?)",
      );
      for (const [i, p] of projects.entries())
        insert.run(p.id, i + 1, p.folder ?? null, p.unlinked ?? null, p.file ?? null, at, at);
      if (!projects[0]) return;
      // Rows that point at a project and would go with it if `projects` were rebuilt.
      sqlite
        .prepare(
          "INSERT INTO project_slice_plates (id, project_id, file, plate, file_size, file_mtime_ms, file_sha256, created_at, updated_at) VALUES ('pl', ?, 'a.3mf', 1, 1, 1, 'x', ?, ?)",
        )
        .run(projects[0]?.id, at, at);
      sqlite
        .prepare(
          "INSERT INTO collections (id, name, created_at, updated_at) VALUES ('c', 'C', ?, ?)",
        )
        .run(at, at);
      sqlite
        .prepare(
          "INSERT INTO collection_projects (collection_id, project_id, position) VALUES ('c', ?, 0)",
        )
        .run(projects[0]?.id);
    });

  it("moves the roots into a table, in order, named after their last folder", () => {
    const now = migrated(
      [
        { path: "C:\\Models\\\\", projectDepth: 2, filesDepth: 1, autoSlice: false },
        { path: "/srv/prints", projectDepth: 1, filesDepth: null, autoSlice: true },
        { path: "C:\\\\" },
      ],
      [],
    );
    expect(now.select().from(s.roots).orderBy(s.roots.position).all()).toMatchObject([
      {
        name: "Models",
        location: "hub",
        path: "C:\\Models\\\\",
        projectDepth: 2,
        filesDepth: 1,
        autoSlice: false,
        position: 0,
      },
      {
        name: "prints",
        location: "hub",
        path: "/srv/prints",
        projectDepth: 1,
        filesDepth: null,
        autoSlice: true,
        position: 1,
      },
      { name: "C:", path: "C:\\\\", projectDepth: 1, autoSlice: true, position: 2 },
    ]);
    expect(now.select().from(s.roots).all()[0]?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(now.select().from(s.settings).all()).toEqual([]);
  });

  it("points each project at the deepest root it is below, with relative paths", () => {
    const now = migrated(
      [{ path: "C:\\3D\\projects" }, { path: "C:\\3D\\projects\\test4" }, { path: "/srv/a/" }],
      [
        {
          id: "outer",
          folder: "C:\\3D\\projects\\001_x",
          file: "C:\\3D\\projects\\001_x\\m\\a.3mf",
        },
        { id: "nested", folder: "C:\\3D\\projects\\test4\\002_y" },
        { id: "root4", folder: "C:\\3D\\projects\\test4" },
        { id: "case", folder: "c:\\3d\\Projects\\003_z" },
        { id: "posix", folder: "/srv/a/sub/004_w", file: "/srv/a/sub/004_w/b.stl" },
        { id: "gone", folder: "D:\\old\\005_v", file: "D:\\old\\005_v\\c.3mf" },
        { id: "prefix", folder: "C:\\3D\\projects2\\006_u" },
        { id: "kept", unlinked: "C:\\3D\\projects\\007_t" },
        { id: "keptGone", unlinked: "E:\\x\\008_s" },
        { id: "none" },
      ],
    );
    const roots = Object.fromEntries(
      now
        .select()
        .from(s.roots)
        .all()
        .map((r) => [r.name, r.id]),
    );
    const rows = Object.fromEntries(
      now
        .select({
          id: s.projects.id,
          rootId: s.projects.rootId,
          folder: s.projects.folder,
          unlinkedRootId: s.projects.unlinkedRootId,
          unlinkedFolder: s.projects.unlinkedFolder,
          filePath: s.projects.filePath,
        })
        .from(s.projects)
        .all()
        .map(({ id, ...r }) => [id, r]),
    );
    const linked = (
      root: string | null,
      folder: string | null,
      filePath: string | null = null,
    ) => ({
      rootId: root && roots[root],
      folder,
      unlinkedRootId: null,
      unlinkedFolder: null,
      filePath,
    });
    expect(rows).toEqual({
      outer: linked("projects", "001_x", "m/a.3mf"),
      nested: linked("test4", "002_y"),
      root4: linked("projects", "test4"),
      case: linked("projects", "003_z"),
      posix: linked("a", "sub/004_w", "b.stl"),
      // In no root: kept, unlinked.
      gone: linked(null, null, "c.3mf"),
      prefix: linked(null, null),
      kept: { ...linked(null, null), unlinkedRootId: roots.projects, unlinkedFolder: "007_t" },
      keptGone: linked(null, null),
      none: linked(null, null),
    });
    // Nothing that points at a project went with the column change.
    expect(now.select().from(s.projectSlicePlates).all()).toHaveLength(1);
    // The collection it was filled with has become a tag since (migration 0142).
    expect(now.select().from(s.taggings).all()).toHaveLength(1);
  });
});

describe("migration 0078", () => {
  it("gives projects their device's user or the oldest enabled admin, and admins the device right", () => {
    const now = migrateAcross(
      77,
      (sqlite) => {
        const user = (id: string, role: string, disabled: number, at: string) =>
          sqlite
            .prepare(
              "insert into users (id, email, display_name, password_hash, role, disabled, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, ?, ?)",
            )
            .run(id, `${id}@x.io`, id, role, disabled, at, at);
        user("gone", "admin", 1, "2026-01-01");
        user("first", "admin", 0, "2026-02-01");
        user("later", "admin", 0, "2026-03-01");
        user("ed", "editor", 0, "2026-01-01");
        sqlite
          .prepare(
            "insert into devices (id, name, user_id, token_hash, created_at, updated_at) values ('dev', 'WS', 'ed', 't', 'x', 'x')",
          )
          .run();
        const root = (id: string, location: string) =>
          sqlite
            .prepare(
              "insert into roots (id, name, location, path, position, created_at, updated_at) values (?, ?, ?, ?, 0, 'x', 'x')",
            )
            .run(id, id, location, `/${id}`);
        root("hub", "hub");
        root("ws", "dev");
        root("lost", "6f1c3f5e-7d4c-4c1e-9b1a-1a2b3c4d5e6f");
        const project = (id: string, rootId: string | null) =>
          sqlite
            .prepare(
              "insert into projects (id, name, root_id, folder, created_at, updated_at) values (?, ?, ?, ?, 'x', 'x')",
            )
            .run(id, id, rootId, rootId && id);
        project("onHub", "hub");
        project("onWs", "ws");
        project("onLost", "lost");
        project("none", null);
      },
      85,
    );
    const owners = Object.fromEntries(
      now
        .select({ id: s.projects.id, ownerId: s.projects.ownerId })
        .from(s.projects)
        .all()
        .map((p) => [p.id, p.ownerId]),
    );
    expect(owners).toEqual({ onHub: "first", onWs: "ed", onLost: "first", none: "first" });
    const rights = now.$client
      .prepare('select id, edit_other_devices "dev", projects_see_all "all" from users')
      .all();
    expect(rights).toEqual(
      expect.arrayContaining([
        { id: "first", dev: 1, all: 1 },
        { id: "ed", dev: 0, all: 1 },
      ]),
    );
    expect(now.select({ editBy: s.roots.editBy }).from(s.roots).all()).toEqual([
      { editBy: "roles" },
      { editBy: "roles" },
      { editBy: "roles" },
    ]);
  });

  it("leaves projects without an owner when no users exist", () => {
    const now = migrateAcross(77, (sqlite) => {
      sqlite
        .prepare(
          "insert into projects (id, name, created_at, updated_at) values ('p', 'p', 'x', 'x')",
        )
        .run();
    });
    expect(now.select({ ownerId: s.projects.ownerId }).from(s.projects).all()).toEqual([
      { ownerId: null },
    ]);
  });
});

describe("upgrading from 5.1.0", () => {
  it("keeps the rows; nothing starts archived; a pairing code has no device", () => {
    const now = migrateAcross(92, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into clients (id, name, mobile, created_at, updated_at) values ('c', 'Ana', '91', 'x', 'x');
      `);
    });
    expect(
      now.select({ name: s.brands.name, at: s.brands.archivedAt }).from(s.brands).all(),
    ).toEqual([{ name: "Acme", at: null }]);
    expect(now.select({ at: s.clients.archivedAt }).from(s.clients).all()).toEqual([{ at: null }]);
    expect(now.select().from(s.deletedSources).all()).toEqual([]);
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0106", () => {
  it("archives hand-made profiles; their printers and plates slice from the file", () => {
    const now = migrateAcross(105, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into printer_models (id, brand_id, model, created_at, updated_at) values ('m', 'b', 'X1', 'x', 'x');
        insert into print_profiles (id, name, source_preset, created_at, updated_at) values
          ('hand', 'Mine', null, 'x', 'x'), ('file', 'Fine', 'bambu-studio:system/Fine', 'x', 'x');
        insert into machine_profiles (id, name, printer_model_id, nozzle_diameter_mm, created_at, updated_at)
          values ('mHand', 'M', 'm', 0.4, 'x', 'x');
        insert into filament_materials (id, name, created_at, updated_at) values ('pla', 'PLA', 'x', 'x');
        insert into filament_profiles (id, material_id, name, density_gcm3, source_preset, created_at, updated_at) values
          ('fHand', 'pla', 'Cheap', 1.24, null, 'x', 'x'), ('fFile', 'pla', 'Basic', 1.24, 'bambu-studio:system/Basic', 'x', 'x');
        insert into printers (id, number, name, model_id, state, print_profile_id, created_at, updated_at)
          values ('p1', 1, 'A', 'm', 'working', 'hand', 'x', 'x'), ('p2', 2, 'B', 'm', 'working', 'file', 'x', 'x');
        insert into projects (id, name, created_at, updated_at) values ('pr', 'Vase', 'x', 'x');
        insert into project_slice_plates (id, project_id, file, plate, file_size, file_mtime_ms, file_sha256, print_profile_id, filaments, sliced_at, created_at, updated_at)
          values ('pl', 'pr', 'a.3mf', 1, 1, 1, 'x', 'hand', '["fFile",null,"fHand"]', '2026-01-01', 'x', 'x');
      `);
    });
    const archived = (
      t: typeof s.processPresets | typeof s.machinePresets | typeof s.filamentPresets,
    ) =>
      Object.fromEntries(
        now
          .select({ id: t.id, at: t.archivedAt })
          .from(t)
          .all()
          .map((r) => [r.id, r.at !== null]),
      );
    expect(archived(s.processPresets)).toEqual({ hand: true, file: false });
    expect(archived(s.machinePresets)).toEqual({ mHand: true });
    expect(archived(s.filamentPresets)).toEqual({ fHand: true, fFile: false });
    expect(
      now.select({ id: s.printers.id, p: s.printers.processPresetId }).from(s.printers).all(),
    ).toEqual([
      { id: "p1", p: null },
      { id: "p2", p: "file" },
    ]);
    // The slice stays: a hand-made profile never sliced.
    expect(
      now
        .select({
          p: s.projectSlicePlates.processPresetId,
          f: s.projectSlicePlates.filaments,
          at: s.projectSlicePlates.slicedAt,
        })
        .from(s.projectSlicePlates)
        .all(),
    ).toEqual([{ p: null, f: ["fFile", null, null], at: "2026-01-01" }]);
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0107", () => {
  it("gives each printer its machine profile by model and nozzle, a system preset first", () => {
    const now = migrateAcross(106, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into printer_models (id, brand_id, model, created_at, updated_at) values
          ('x1', 'b', 'X1', 'x', 'x'), ('p1', 'b', 'P1', 'x', 'x');
        insert into machine_profiles (id, name, printer_model_id, nozzle_diameter_mm, source_preset, archived_at, created_at, updated_at) values
          ('aUser', 'A mine', 'x1', 0.4, 'bambu-studio:user/A mine', null, 'x', 'x'),
          ('sys', 'Acme X1 0.4 nozzle', 'x1', 0.4, 'bambu-studio:system/Acme X1 0.4 nozzle', null, 'x', 'x'),
          ('old', 'Acme X1 0.4 nozzle', 'x1', 0.4, 'bambu-studio:system/Acme X1 0.4 nozzle', '2026-01-01', 'x', 'x'),
          ('six', 'Acme X1 0.6 nozzle', 'x1', 0.6, 'bambu-studio:system/Acme X1 0.6 nozzle', null, 'x', 'x');
        insert into printers (id, number, name, model_id, nozzle_diameter_mm, state, created_at, updated_at) values
          ('a', 1, 'A', 'x1', 0.4, 'working', 'x', 'x'), ('b', 2, 'B', 'x1', 0.6, 'working', 'x', 'x'),
          ('c', 3, 'C', 'x1', 0.8, 'working', 'x', 'x'), ('d', 4, 'D', 'p1', 0.4, 'working', 'x', 'x');
      `);
    });
    expect(
      now
        .select({ id: s.printers.id, m: s.printers.machinePresetId })
        .from(s.printers)
        .orderBy(s.printers.number)
        .all(),
    ).toEqual([
      { id: "a", m: "sys" },
      { id: "b", m: "six" },
      { id: "c", m: null },
      { id: "d", m: null },
    ]);
    // The printer's machine profile clears with it; the printer stays.
    now.delete(s.machinePresets).where(eq(s.machinePresets.id, "six")).run();
    expect(
      now.select().from(s.printers).where(eq(s.printers.id, "b")).get()?.machinePresetId,
    ).toBeNull();
  });
});

describe("migration 0109", () => {
  it("carries a device's two switches over to each slicer it reports", () => {
    const now = migrateAcross(
      108,
      (sqlite) => {
        sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x');
        insert into devices (id, name, user_id, token_hash, slicers, share_presets, install_presets, created_at, updated_at) values
          ('both', 'A', 'u', 't1', '[{"id":"bambu-studio","version":null,"path":"a"},{"id":"orca-slicer","version":null,"path":"b"}]', 1, 0, 'x', 'x'),
          ('off', 'B', 'u', 't2', '[{"id":"bambu-studio","version":null,"path":"a"}]', 0, 0, 'x', 'x'),
          ('none', 'C', 'u', 't3', '[]', 1, 1, 'x', 'x');
      `);
      },
      111,
    );
    const libs = Object.fromEntries(
      now
        .select({ id: s.devices.id, l: s.devices.presetLibraries })
        .from(s.devices)
        .all()
        .map((d) => [d.id, d.l]),
    );
    expect(libs).toEqual({
      both: {
        "bambu-studio": { send: true, install: false },
        "orca-slicer": { send: true, install: false },
      },
      off: {},
      none: {},
    });
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0110", () => {
  it("renames profiles to presets and keeps every link, id and stored type", () => {
    const now = migrateAcross(109, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into printer_models (id, brand_id, model, created_at, updated_at) values ('m', 'b', 'X1', 'x', 'x');
        insert into machine_profiles (id, name, printer_model_id, default_print_preset, created_at, updated_at)
          values ('mp', 'Acme X1 0.4', 'm', 'lib:system/Fine', 'x', 'x');
        insert into print_profiles (id, name, created_at, updated_at) values ('pp', 'Fine', 'x', 'x');
        insert into printers (id, number, name, model_id, state, print_profile_id, machine_profile_id, created_at, updated_at)
          values ('p', 1, 'A', 'm', 'working', 'pp', 'mp', 'x', 'x');
        insert into projects (id, name, meta, created_at, updated_at) values ('pr', 'Vase',
          '{"models":[{"printProfile":"0.20mm","machineProfile":"A1","plates":[{"filaments":[{"profile":"PLA \\"profile\\": x"}]}]}]}', 'x', 'x');
        insert into project_slice_plates (id, project_id, file, plate, file_size, file_mtime_ms, file_sha256, printer_id, machine_profile_id, print_profile_id, use_default_print_profile, sliced_print_profile_id, slice_error, created_at, updated_at)
          values ('pl', 'pr', 'a.3mf', 1, 1, 1, 'x', 'p', 'mp', 'pp', 1, 'pp', 'no_printer_profile: A', 'x', 'x');
        insert into integrations (id, adapter_id, config, created_at, updated_at) values ('i', 'bambu-studio', '{}', 'x', 'x');
        insert into sync_policies (integration_id, type, mode, frequency) values
          ('i', 'userPrintProfiles', 'auto', '1d'), ('i', 'machineProfiles', 'manual', '1d'), ('i', 'printers', 'manual', '1d');
        insert into import_snapshots (integration_id, entity, row_id, "values") values ('i', 'machineProfiles', 'mp', '{"name":"A","defaultPrintProfile":"Fine"}');
        insert into deleted_sources (entity, source, deleted_at) values ('filamentProfiles', 'lib:user/X', 'x');
        insert into alerts (id, kind, severity, module, task, entity_type, entity_id, context, created_at) values
          ('a', 'sync_pending', 'warning', 'integrations', 'sync:i:userFilamentProfiles', 'integration', 'i:userFilamentProfiles', '{"integrationId":"i","type":"userFilamentProfiles","count":2}', 'x');
      `);
    });
    expect(now.select().from(s.printers).get()).toMatchObject({
      processPresetId: "pp",
      machinePresetId: "mp",
    });
    expect(now.select().from(s.machinePresets).get()?.defaultProcessPreset).toBe("lib:system/Fine");
    expect(now.select().from(s.projectSlicePlates).get()).toMatchObject({
      machinePresetId: "mp",
      processPresetId: "pp",
      useDefaultProcessPreset: true,
      slicedProcessPresetId: "pp",
      sliceError: "no_printer_preset: A",
    });
    // Only keys are renamed, not a quoted "profile": inside a value.
    expect(now.select().from(s.projects).get()?.meta).toEqual({
      models: [
        {
          processPreset: "0.20mm",
          machinePreset: "A1",
          plates: [{ filaments: [{ preset: 'PLA "profile": x' }] }],
        },
      ],
    });
    expect(
      now
        .select({ t: s.syncPolicies.type })
        .from(s.syncPolicies)
        .all()
        .map((r) => r.t)
        .sort(),
    ).toEqual(["machinePresets", "printers", "userProcessPresets"]);
    expect(now.select().from(s.importSnapshots).get()).toMatchObject({
      entity: "machinePresets",
      values: { name: "A", defaultProcessPresetName: "Fine" },
    });
    expect(now.select().from(s.deletedSources).get()).toMatchObject({
      entity: "filamentPresets",
      reason: "deleted",
    });
    expect(now.select().from(s.alerts).get()).toMatchObject({
      task: "sync:i:userFilamentPresets",
      entityId: "i:userFilamentPresets",
      context: { type: "userFilamentPresets", count: 2 },
    });
    // RENAME rewrote the references: deleting a preset still clears what pointed at it.
    now.delete(s.processPresets).run();
    expect(now.select().from(s.printers).get()?.processPresetId).toBeNull();
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0112", () => {
  const kinds = ["machine", "process", "filament"];
  it("splits a machine's switches into Catalog and Presets, and adds Receive and Share projects", () => {
    const now = migrateAcross(
      111,
      (sqlite) => {
        sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x');
        insert into devices (id, name, user_id, token_hash, preset_libraries, created_at, updated_at) values
          ('a', 'A', 'u', 't1', '{"bambu-studio":{"send":true,"install":false,"sentAt":"2026-11-01T00:00:00.000Z"},"orca-slicer":{"send":false,"install":true}}', 'x', 'x'),
          ('src', 'B', 'u', 't2', '{}', 'x', 'x'),
          ('none', 'C', 'u', 't3', '{}', 'x', 'x');
        insert into roots (id, name, location, path, position, created_at, updated_at) values ('r', 'r', 'a', 'D:/m', 0, 'x', 'x');
        insert into settings (key, value) values ('catalogSources', '{"bambu-studio":{"deviceId":"src"},"orca-slicer":{"deviceId":"a"},"x":{"integrationId":"i"}}');
        insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('custom', 'custom', '{"printers":"read"}', '{}', 'x', 'x');
      `);
      },
      113,
    );
    // Only the columns it had then: later ones (shared_folders, 0119) aren't there yet.
    const devices = Object.fromEntries(
      now
        .select({
          id: s.devices.id,
          presetLibraries: s.devices.presetLibraries,
          receiveProjects: s.devices.receiveProjects,
          shareProjects: s.devices.shareProjects,
        })
        .from(s.devices)
        .all()
        .map((d) => [d.id, d]),
    );
    const lib = (receive: boolean, share: boolean, catalogShare = false) => ({
      catalog: { receive: false, share: catalogShare },
      presets: { receive, share, receiveKinds: kinds, shareKinds: kinds },
    });
    expect(devices.a?.presetLibraries).toEqual({
      "bambu-studio": { ...lib(false, true), sentAt: "2026-11-01T00:00:00.000Z" },
      "orca-slicer": lib(true, false, true),
    });
    expect(devices.src?.presetLibraries).toEqual({ "bambu-studio": lib(false, false, true) });
    expect(devices.none?.presetLibraries).toEqual({});
    expect(Object.values(devices).map((d) => [d.id, d.receiveProjects, d.shareProjects])).toEqual([
      ["a", true, true],
      ["src", true, false],
      ["none", true, false],
    ]);
    const machine = (r: { permissions: Record<string, unknown> }) =>
      Object.fromEntries(Object.entries(r.permissions).filter(([k]) => k.startsWith("machine.")));
    const roles = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, machine(r)]),
    );
    const all = (on: boolean) => ({
      "machine.connection": on,
      "machine.slicers": on,
      "machine.catalog": on,
      "machine.presets": on,
      "machine.projects": on,
    });
    expect(roles).toEqual({ admin: all(true), editor: all(false), viewer: all(false), custom: {} });
  });
});

describe("migration 0114", () => {
  const kinds = ["machine", "process", "filament"];
  it("gives each library one hub's slicer and a machine's switches Use as slicer, system and user", () => {
    const now = migrateAcross(
      113,
      (sqlite) => {
        const lib = (receive: boolean, share: boolean) =>
          `{"catalog":{"receive":${receive},"share":${share}},"presets":{"receive":true,"share":false,"receiveKinds":["machine"],"shareKinds":${JSON.stringify(kinds)}}}`;
        sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x');
        insert into devices (id, name, user_id, token_hash, preset_libraries, created_at, updated_at) values
          ('a', 'A', 'u', 't1', '{"bambu-studio":${lib(true, true)},"orca-slicer":${lib(false, false).replace("}}", '},"sentAt":"2026-11-01T00:00:00.000Z"}')}}', 'x', 'x'),
          ('b', 'B', 'u', 't2', '{}', 'x', 'x'),
          ('c', 'C', 'u', 't3', '{}', 'x', 'x');
        insert into integrations (id, adapter_id, config, created_at, updated_at) values
          ('wa', 'bambu-studio-worker', '{"deviceId":"a","source":"installed"}', '1', 'x'),
          ('wb', 'orca-slicer-worker', '{"deviceId":"b","source":"installed"}', '2', 'x'),
          ('wc', 'orca-slicer-worker', '{"deviceId":"c","source":"installed"}', '3', 'x'),
          ('srv', 'bambu-studio-server', '{}', '4', 'x');
        insert into sync_policies (integration_id, type, mode, frequency) values ('wc', 'slice', 'off', '1d');
        insert into settings (key, value) values ('catalogSources', '{"bambu-studio":{"integrationId":"srv"},"orca-slicer":{"deviceId":"b"},"gone":{"deviceId":"c"}}');
      `);
      },
      116,
    );
    const libs = Object.fromEntries(
      now
        .select({ id: s.devices.id, l: s.devices.presetLibraries })
        .from(s.devices)
        .all()
        .map((d) => [d.id, d.l]),
    );
    const empty = { receive: false, share: false, receiveKinds: kinds, shareKinds: kinds };
    expect(libs).toEqual({
      // Its worker row slices: Use as slicer on; Catalog Receive stays, Share goes.
      a: {
        "bambu-studio": {
          slicer: true,
          system: { receive: true },
          user: { receive: true, share: false, receiveKinds: ["machine"], shareKinds: kinds },
        },
        "orca-slicer": {
          slicer: false,
          system: { receive: false },
          user: { receive: true, share: false, receiveKinds: ["machine"], shareKinds: kinds },
          sentAt: "2026-11-01T00:00:00.000Z",
        },
      },
      // Its worker row slices, and it is the picked catalog source: a new entry, Use as slicer on.
      b: { "orca-slicer": { slicer: true, system: { receive: false }, user: empty } },
      // Its worker row's slicing is off, and `gone` has no worker row: only that pick's entry.
      c: { gone: { slicer: true, system: { receive: false }, user: empty } },
    });
    const settings = Object.fromEntries(
      now
        .select()
        .from(s.settings)
        .all()
        .map((r) => [r.key, r.value]),
    );
    // A machine pick becomes its worker row; one without a worker row has none.
    expect(settings.hubSlicers).toEqual({ "bambu-studio": "srv", "orca-slicer": "wb" });
    expect(settings.catalogSources).toBeUndefined();
  });

  it("stores no hubSlicers without a catalog source pick", () => {
    const now = migrateAcross(113, () => {});
    expect(now.select().from(s.settings).where(eq(s.settings.key, "hubSlicers")).get()).toBe(
      undefined,
    );
  });
});

describe("migration 0116", () => {
  it("turns a slicer's manual catalog and system preset lines automatic; off and others stay", () => {
    const at = "2026-01-01T00:00:00.000Z";
    const now = migrateAcross(115, (sqlite) => {
      sqlite
        .prepare(
          "INSERT INTO integrations (id, adapter_id, config, created_at, updated_at) VALUES ('i', 'bambu-studio', '{}', ?, ?)",
        )
        .run(at, at);
      const policy = sqlite.prepare(
        "INSERT INTO sync_policies (integration_id, type, mode, frequency) VALUES ('i', ?, ?, '1d')",
      );
      for (const [type, mode] of [
        ["brands", "manual"],
        ["machinePresets", "manual"],
        ["filamentPresets", "off"],
        ["userMachinePresets", "manual"],
        ["slice", "manual"],
      ])
        policy.run(type, mode);
    });
    const modes = Object.fromEntries(
      now
        .select()
        .from(s.syncPolicies)
        .all()
        .map(({ type, mode }) => [type, mode]),
    );
    expect(modes).toEqual({
      brands: "auto",
      machinePresets: "auto",
      filamentPresets: "off",
      userMachinePresets: "manual",
      slice: "manual",
    });
  });
});

describe("migration 0117", () => {
  it("merges `presets` into `catalog` and `machine.presets` into `machine.catalog`, at the higher value", () => {
    const now = migrateAcross(
      116,
      (sqlite) => {
        const run = (q: string, ...args: unknown[]) => sqlite.prepare(q).run(...args);
        const role = (id: string, permissions: object) =>
          run(
            "insert into roles (id, name, permissions, project_rights, created_at, updated_at) values (?, ?, ?, '{}', 'x', 'x')",
            id,
            id,
            JSON.stringify(permissions),
          );
        role("up", {
          catalog: "read",
          presets: "manage",
          "machine.catalog": false,
          "machine.presets": true,
        });
        role("down", {
          catalog: "write",
          presets: "none",
          "machine.catalog": true,
          "machine.presets": false,
        });
        role("bare", { printers: "read" });
        const user = (id: string, roleId: string, permissions: object) =>
          run(
            "insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values (?, ?, ?, 'x', ?, ?, 'x', 'x')",
            id,
            `${id}@x.io`,
            id,
            roleId,
            JSON.stringify(permissions),
          );
        // `down` merges to catalog write: a presets manage override raises it, a catalog write one is the role's.
        user("raised", "down", { presets: "manage", printers: "read" });
        user("asRole", "down", { catalog: "write", presets: "read" });
        // `up` merges to manage: a user with read on both keeps read.
        user("lowered", "up", { catalog: "read", presets: "read" });
        user("switch", "bare", { "machine.presets": true });
        user("switchAsRole", "up", { "machine.catalog": false });
        user("none", "bare", {});
        run(
          "insert into devices (id, name, user_id, token_hash, preset_libraries, created_at, updated_at) values ('d', 'D', 'none', 't', ?, 'x', 'x'), ('e', 'E', 'none', 't2', '{}', 'x', 'x')",
          JSON.stringify({
            "bambu-studio": {
              slicer: true,
              system: { receive: true },
              user: {
                receive: true,
                share: false,
                receiveKinds: ["machine"],
                shareKinds: ["filament"],
              },
              sentAt: "2026-11-01T00:00:00.000Z",
            },
          }),
        );
      },
      117,
    );
    const pick = ({ permissions: p }: { permissions: Record<string, unknown> }) =>
      Object.fromEntries(
        Object.entries(p).filter(([k]) =>
          ["catalog", "presets", "machine.catalog", "machine.presets"].includes(k),
        ),
      );
    const roles = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, pick(r)]),
    );
    expect(roles).toEqual({
      admin: { catalog: "manage", "machine.catalog": true },
      editor: { catalog: "write", "machine.catalog": false },
      viewer: { catalog: "read", "machine.catalog": false },
      up: { catalog: "manage", "machine.catalog": true },
      down: { catalog: "write", "machine.catalog": true },
      bare: {},
    });
    const users = Object.fromEntries(
      now
        .select()
        .from(s.users)
        .all()
        .map((u) => [u.id, u.permissions]),
    );
    expect(users).toEqual({
      raised: { catalog: "manage", printers: "read" },
      asRole: {},
      lowered: { catalog: "read" },
      switch: { "machine.catalog": true },
      switchAsRole: {},
      none: {},
    });
    const libs = Object.fromEntries(
      now
        .select({ id: s.devices.id, l: s.devices.presetLibraries })
        .from(s.devices)
        .all()
        .map((d) => [d.id, d.l]),
    );
    expect(libs).toEqual({
      d: {
        "bambu-studio": {
          slicer: true,
          system: { receive: true },
          user: { receive: true, share: false, shareKinds: ["filament"] },
          sentAt: "2026-11-01T00:00:00.000Z",
        },
      },
      e: {},
    });
  });
});

describe("migrations 0120 and 0121", () => {
  it("turns sync modes into picks at edit; devices and their events stay", () => {
    const now = migrateAcross(119, (sqlite) =>
      sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values
          ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x'),
          ('v', 'v@x.io', 'v', 'x', '${BUILT_IN_ROLE_IDS.editor}', 'x', 'x');
        insert into devices (id, name, user_id, token_hash, sync_mode, created_at, updated_at) values
          ('all', 'A', 'u', 't1', 'all', 'x', 'x'),
          ('sel', 'S', 'v', 't2', 'selected', 'x', 'x'),
          ('none', 'N', 'v', 't3', 'selected', 'x', 'x');
        insert into roots (id, name, location, path, position, created_at, updated_at) values
          ('h1', 'h1', 'hub', '/h1', 0, 'x', 'x'),
          ('h2', 'h2', 'hub', '/h2', 1, 'x', 'x'),
          ('d', 'd', 'all', 'D:/m', 2, 'x', 'x');
        insert into projects (id, name, root_id, folder, created_at, updated_at) values
          ('p1', 'p1', 'h2', 'clients/acme', 'x', 'x'),
          ('p2', 'p2', 'd', 'x', 'x', 'x');
        insert into device_projects (device_id, project_id) values ('sel', 'p1'), ('sel', 'p2');
        insert into hub_events (device_id, type, data, created_at) values ('all', 'roots.changed', '{}', 'x');
      `),
    );
    // Through 0121: each at Edit for the device's user.
    const picks = now
      .select({
        device: s.devicePicks.deviceId,
        root: s.devicePicks.rootId,
        path: s.devicePicks.path,
        level: s.devicePicks.level,
        paused: s.devicePicks.paused,
      })
      .from(s.devicePicks)
      .all()
      .sort((a, b) => `${a.device}${a.root}`.localeCompare(`${b.device}${b.root}`));
    const pick = (device: string, root: string, path: string) =>
      ({ device, root, path, level: "edit", paused: false }) as const;
    expect(picks).toEqual([
      pick("all", "h1", ""),
      pick("all", "h2", ""),
      // A device root's project isn't the hub's: no pick.
      pick("sel", "h2", "clients/acme"),
    ]);
    const ids = now.select({ id: s.devices.id }).from(s.devices).all();
    expect(ids.map((d) => d.id).sort()).toEqual(["all", "none", "sel"]);
    expect(now.select({ n: count() }).from(s.hubEvents).get()?.n).toBe(1);
  });
});

describe("migration 0121", () => {
  it("gives each pick what its list gave the machine's user; a pick without them stays off", () => {
    const now = migrateAcross(120, (sqlite) =>
      sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values
          ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.editor}', 'x', 'x'),
          ('o', 'o@x.io', 'o', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x');
        insert into devices (id, name, user_id, token_hash, created_at, updated_at) values ('d', 'D', 'u', 't', 'x', 'x');
        insert into roots (id, name, location, path, position, created_at, updated_at) values ('r', 'r', 'hub', '/r', 0, 'x', 'x');
        insert into device_picks (id, device_id, root_id, path, paused, created_at, updated_at) values
          ('direct', 'd', 'r', 'a', 0, 'x', 'x'),
          ('role', 'd', 'r', 'b', 0, 'x', 'x'),
          ('both', 'd', 'r', 'c', 1, 'x', 'x'),
          ('other', 'd', 'r', 'e', 0, 'x', 'x');
        insert into device_pick_access (id, pick_id, user_id, role_id, level) values
          ('1', 'direct', 'u', null, 'edit'),
          ('2', 'role', null, '${BUILT_IN_ROLE_IDS.editor}', 'read'),
          ('3', 'both', 'u', null, 'read'),
          ('4', 'both', null, '${BUILT_IN_ROLE_IDS.editor}', 'edit'),
          ('5', 'other', 'o', null, 'edit');
      `),
    );
    const picks = now
      .select({ id: s.devicePicks.id, level: s.devicePicks.level, paused: s.devicePicks.paused })
      .from(s.devicePicks)
      .all()
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(picks).toEqual([
      { id: "both", level: "edit", paused: true },
      { id: "direct", level: "edit", paused: false },
      { id: "other", level: "read", paused: true },
      { id: "role", level: "read", paused: false },
    ]);
  });
});

describe("migration 0122", () => {
  it("drops the openInSlicer policies and the machine.slicers right, and nothing else", () => {
    const now = migrateAcross(121, (sqlite) => {
      sqlite.exec(`
        insert into integrations (id, adapter_id, config, created_at, updated_at) values ('i', 'mock', '{}', 'x', 'x');
        insert into sync_policies (integration_id, type, mode, frequency) values ('i', 'openInSlicer', 'manual', '1h'), ('i', 'slice', 'manual', '1h');
      `);
      sqlite
        .prepare(
          "insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', ?, ?, 'x', 'x')",
        )
        .run(
          BUILT_IN_ROLE_IDS.editor,
          JSON.stringify({ "machine.slicers": true, "machine.catalog": true }),
        );
    });
    expect(now.select({ type: s.syncPolicies.type }).from(s.syncPolicies).all()).toEqual([
      { type: "slice" },
    ]);
    expect(now.select({ p: s.users.permissions }).from(s.users).get()?.p).toEqual({
      "machine.catalog": true,
    });
    const roles = now.select({ p: s.roles.permissions }).from(s.roles).all();
    expect(roles.some((r) => "machine.slicers" in r.p)).toBe(false);
  });
});

describe("migration 0123", () => {
  it("drops the locks and their settings, keeps the files' versions", () => {
    const now = migrateAcross(122, (sqlite) =>
      sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.editor}', 'x', 'x');
        insert into devices (id, user_id, name, token_hash, created_at, updated_at) values ('d', 'u', 'Desk', 'h', 'x', 'x');
        insert into roots (id, name, location, path, position, created_at, updated_at) values ('r', 'r', 'hub', '/r', 0, 'x', 'x');
        insert into hub_files (id, root_id, path, size, mtime_ms, sha256, version, seq, lock_device_id, locked_at, lock_touched_at, saved_user, saved_device, saved_at)
          values ('f', 'r', 'a/m.3mf', 1, 1, 'h', 2, 1, 'd', 'x', 'x', 'u', 'Desk', 'x');
        insert into hub_file_versions (id, file_id, version, size, saved_at) values ('v', 'f', 1, 1, 'x');
        insert into settings (key, value) values ('hubLocks', '"strict"'), ('hubLockIdleMin', '60'), ('hubVersions', 'true');
      `),
    );
    const cols = now.all<{ name: string }>(sql`select name from pragma_table_info('hub_files')`);
    expect(cols.map((c) => c.name).filter((n) => n.startsWith("lock"))).toEqual([]);
    expect(now.select().from(s.hubFiles).get()).toMatchObject({
      savedUser: "u",
      savedDevice: "Desk",
    });
    expect(now.select({ id: s.hubFileVersions.id }).from(s.hubFileVersions).all()).toEqual([
      { id: "v" },
    ]);
    expect(now.select({ key: s.settings.key }).from(s.settings).all()).toEqual([
      { key: "hubVersions" },
    ]);
  });
});

describe("migration 0125", () => {
  it("moves a printer's offsets into a starting usage correction", () => {
    const now = migrateAcross(124, (sqlite) =>
      sqlite.exec(`
        insert into printers (id, name, runtime_offset_sec, prints_offset, purchased_at, created_at, updated_at)
          values ('a', 'Used', 3600, 5, '2025-01-01', '2026-01-01T00:00:00.000Z', 'x'),
                 ('b', 'New', 0, 0, null, '2026-01-01T00:00:00.000Z', 'x');
      `),
    );
    const cols = now.all<{ name: string }>(sql`select name from pragma_table_info('printers')`);
    expect(cols.map((c) => c.name)).not.toContain("prints_offset");
    expect(now.select().from(s.usageCorrections).all()).toEqual([
      {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        printerId: "a",
        accessoryId: null,
        deltaSec: 3600,
        deltaPrints: 5,
        note: null,
        createdAt: "2025-01-01",
      },
    ]);
  });
});

describe("migration 0133", () => {
  it("moves each spool's one link into its links, one per library", () => {
    const now = migrateAcross(132, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        "insert into filament_materials (id, name, created_at, updated_at) values ('m', 'PLA', 'x', 'x')",
      );
      const spool = (id: string, n: number, source: string | null, at: string | null) =>
        sqlite
          .prepare(
            "insert into spools (id, material_id, number, source_spool, source_linked_at, created_at, updated_at) values (?, 'm', ?, ?, ?, 'x', 'x')",
          )
          .run(id, n, source, at);
      spool("a", 1, "bambu-cloud:812", null);
      spool("b", 2, "spoolman:15", "2026-11-16T10:00:00.000Z");
      spool("c", 3, null, null);
    });
    expect(now.select().from(s.spoolSources).orderBy(s.spoolSources.spoolId).all()).toEqual([
      {
        spoolId: "a",
        library: "bambu-cloud",
        source: "bambu-cloud:812",
        linkedAt: null,
        unlinkedAt: null,
      },
      {
        spoolId: "b",
        library: "spoolman",
        source: "spoolman:15",
        linkedAt: "2026-11-16T10:00:00.000Z",
        unlinkedAt: null,
      },
    ]);
    expect(now.select().from(s.spools).all()).toHaveLength(3);
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0134", () => {
  it("adds printer_unreachable, keeps alert states, and a deleted device leaves its printer to the server", () => {
    const now = migrateAcross(133, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'printer_offline', 'warning', 'printers', 't', 'printer', 'p', 'x')",
      );
      run(
        `insert into alert_states (alert_id, user_id, read_at, updated_at, notified_at) values ('a', 'u', 'r', 'x', '{"email":"n"}')`,
      );
      run(
        "insert into integrations (id, adapter_id, config, created_at, updated_at) values ('i', 'moonraker', '{}', 'x', 'x')",
      );
    });
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r" }),
    ]);
    const kinds = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn, r.alertKinds.printer_unreachable]),
    );
    expect(kinds).toEqual({ admin: "notify", editor: undefined, viewer: undefined });
    const run = (q: string) => now.$client.prepare(q).run();
    run(
      "insert into devices (id, name, user_id, token_hash, created_at, updated_at) values ('dev', 'WS', 'u', 't', 'x', 'x')",
    );
    run("update integrations set device_id = 'dev' where id = 'i'");
    run("delete from devices where id = 'dev'");
    expect(now.select().from(s.integrations).get()?.deviceId).toBeNull();
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0135", () => {
  it("turns each Reach switch on for a machine that already reaches a source of that kind", () => {
    const now = migrateAcross(134, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      for (const d of ["printers", "spools", "both", "none"])
        run(
          `insert into devices (id, name, user_id, token_hash, created_at, updated_at) values ('${d}', '${d}', 'u', '${d}', 'x', 'x')`,
        );
      const source = (id: string, adapter: string, device: string) =>
        run(
          `insert into integrations (id, adapter_id, config, device_id, created_at, updated_at) values ('${id}', '${adapter}', '{}', '${device}', 'x', 'x')`,
        );
      source("i1", "moonraker", "printers");
      source("i2", "spoolman", "spools");
      source("i3", "bambu-lan", "both");
      source("i4", "spoolman", "both");
      // A source the server reaches itself changes nothing.
      run(
        "insert into integrations (id, adapter_id, config, created_at, updated_at) values ('i5', 'moonraker', '{}', 'x', 'x')",
      );
    });
    const reach = Object.fromEntries(
      now
        .select()
        .from(s.devices)
        .all()
        .map((d) => [d.id, [d.reachPrinters, d.reachSpoolLibraries]]),
    );
    expect(reach).toEqual({
      printers: [true, false],
      spools: [false, true],
      both: [true, true],
      none: [false, false],
    });
  });
});

describe("migration 0136", () => {
  it("switches off a network printer's printers line and moves Bambu LAN's serial to its printer", () => {
    const now = migrateAcross(135, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into printer_models (id, brand_id, model, created_at, updated_at) values ('m', 'b', 'X1', 'x', 'x');
        insert into integrations (id, adapter_id, config, created_at, updated_at) values
          ('klipper', 'moonraker', '{"host":"k.lan"}', 'x', 'x'),
          ('cloud', 'bambu-cloud', '{}', 'x', 'x'),
          ('lanOwn', 'bambu-lan', '{"host":"a.lan","serial":"SA"}', 'x', 'x'),
          ('lanLinked', 'bambu-lan', '{"serial":"SB"}', 'x', 'x'),
          ('lanKept', 'bambu-lan', '{"host":"c.lan","serial":"SC"}', 'x', 'x'),
          ('lanNone', 'bambu-lan', '{"serial":"SD"}', 'x', 'x');
        insert into sync_policies (integration_id, type, mode, frequency, last_run_at) values
          ('klipper', 'printers', 'auto', '1d', 'r'), ('klipper', 'prints', 'auto', '1h', null),
          ('cloud', 'printers', 'auto', '1d', null), ('lanOwn', 'printers', 'manual', '1d', null);
        insert into printers (id, number, name, model_id, state, serial, origin, integration_id, external_id, created_at, updated_at) values
          ('pa', 1, 'A', 'm', 'working', null, 'integration', 'lanOwn', 'SA', 'x', 'x'),
          ('pb', 2, 'B', 'm', 'working', 'SB', 'integration', 'cloud', 'SB', 'x', 'x'),
          ('pc', 3, 'C', 'm', 'working', 'sc', 'manual', null, null, 'x', 'x');
        insert into printer_sources (id, printer_id, integration_id, external_id, created_at, updated_at) values
          ('l1', 'pb', 'lanLinked', 'SB', 'x', 'x'), ('l2', 'pc', 'lanKept', 'SC', 'x', 'x');
      `);
    });
    const modes = now
      .select({
        id: s.syncPolicies.integrationId,
        type: s.syncPolicies.type,
        mode: s.syncPolicies.mode,
      })
      .from(s.syncPolicies)
      .all();
    expect(modes).toEqual(
      expect.arrayContaining([
        { id: "klipper", type: "printers", mode: "off" },
        { id: "klipper", type: "prints", mode: "auto" },
        { id: "cloud", type: "printers", mode: "auto" },
        { id: "lanOwn", type: "printers", mode: "off" },
      ]),
    );
    // The data stays.
    expect(
      now
        .select()
        .from(s.syncPolicies)
        .all()
        .find((p) => p.integrationId === "klipper" && p.type === "printers")?.lastRunAt,
    ).toBe("r");
    const serials = Object.fromEntries(
      now
        .select()
        .from(s.printers)
        .all()
        .map((p) => [p.id, p.serial]),
    );
    // Moved where the printer had none; a printer's own serial stays.
    expect(serials).toEqual({ pa: "SA", pb: "SB", pc: "sc" });
    const configs = Object.fromEntries(
      now
        .select()
        .from(s.integrations)
        .all()
        .map((i) => [i.id, i.config]),
    );
    expect(configs).toEqual({
      klipper: { host: "k.lan" },
      cloud: {},
      lanOwn: { host: "a.lan" },
      lanLinked: {},
      lanKept: { host: "c.lan" },
      // No printer yet: it keeps it until one is linked.
      lanNone: { serial: "SD" },
    });
  });
});

describe("migration 0138", () => {
  it("removes a network source's printer name once it is linked, and keeps an unlinked one's", () => {
    const now = migrateAcross(137, (sqlite) => {
      sqlite.exec(`
        insert into brands (id, name, created_at, updated_at) values ('b', 'Acme', 'x', 'x');
        insert into printer_models (id, brand_id, model, created_at, updated_at) values ('m', 'b', 'X1', 'x', 'x');
        insert into integrations (id, adapter_id, config, created_at, updated_at) values
          ('own', 'moonraker', '{"host":"a.lan","name":"Voron"}', 'x', 'x'),
          ('linked', 'octoprint', '{"host":"b.lan","name":"Ender"}', 'x', 'x'),
          ('none', 'prusalink', '{"host":"c.lan","name":"Mk4"}', 'x', 'x'),
          ('spoolman', 'spoolman', '{"name":"Keep"}', 'x', 'x');
        insert into printers (id, number, name, model_id, state, origin, integration_id, external_id, created_at, updated_at) values
          ('pa', 1, 'A', 'm', 'working', 'integration', 'own', 'e', 'x', 'x'),
          ('pb', 2, 'B', 'm', 'working', 'manual', null, null, 'x', 'x');
        insert into printer_sources (id, printer_id, integration_id, external_id, created_at, updated_at) values
          ('l1', 'pb', 'linked', 'e2', 'x', 'x');
      `);
    });
    const configs = Object.fromEntries(
      now
        .select()
        .from(s.integrations)
        .all()
        .map((i) => [i.id, i.config]),
    );
    expect(configs).toEqual({
      own: { host: "a.lan" },
      linked: { host: "b.lan" },
      none: { host: "c.lan", name: "Mk4" },
      spoolman: { name: "Keep" },
    });
  });
});

describe("migration 0139", () => {
  it("keeps every existing source recording its prints", () => {
    const now = migrateAcross(138, (sqlite) => {
      sqlite.exec(`
        insert into integrations (id, adapter_id, config, created_at, updated_at) values
          ('p', 'prusalink', '{"host":"a.lan"}', 'x', 'x');
        insert into sync_policies (integration_id, type, mode, frequency) values
          ('p', 'printerStatus', 'manual', '1d');
      `);
    });
    expect(now.select().from(s.syncPolicies).all()).toMatchObject([
      { integrationId: "p", type: "printerStatus", recordPrints: true },
    ]);
  });
});
describe("migration 0142", () => {
  const setup = `
    insert into projects (id, number, name, created_at, updated_at) values
      ('p1', 1, 'A', 'x', 'x'), ('p2', 2, 'B', 'x', 'x');
  `;
  const tagged = (now: ReturnType<typeof migrateAcross>) =>
    now
      .select({ name: s.tags.name, color: s.tags.color, entityId: s.taggings.entityId })
      .from(s.taggings)
      .innerJoin(s.tags, eq(s.tags.id, s.taggings.tagId))
      .all()
      .sort((a, b) => a.entityId.localeCompare(b.entityId));
  const enabled = (now: ReturnType<typeof migrateAcross>) =>
    now.select().from(s.settings).where(eq(s.settings.key, "tagsEnabled")).get()?.value;

  it("makes a new tag of a collection, on the same projects, and turns tags on", () => {
    const now = migrateAcross(141, (sqlite) => {
      sqlite.exec(`${setup}
        insert into settings (key, value) values ('tagsEnabled', 'false');
        insert into collections (id, name, description, created_at, updated_at) values ('c', 'Gifts', 'd', 'x', 'x');
        insert into collection_projects (collection_id, project_id, position) values ('c', 'p1', 0), ('c', 'p2', 1);
      `);
    });
    expect(tagged(now)).toEqual([
      { name: "Gifts", color: "#3b82f6", entityId: "p1" },
      { name: "Gifts", color: "#3b82f6", entityId: "p2" },
    ]);
    expect(enabled(now)).toBe(true);
  });

  it("reuses a tag of the same name, whatever the case, and keeps its color", () => {
    const now = migrateAcross(141, (sqlite) => {
      sqlite.exec(`${setup}
        insert into tags (id, name, color, created_at, updated_at) values ('t', 'gifts', '#ff0000', 'x', 'x');
        insert into taggings (tag_id, entity_type, entity_id) values ('t', 'project', 'p1');
        insert into collections (id, name, created_at, updated_at) values ('c', 'Gifts', 'x', 'x');
        insert into collection_projects (collection_id, project_id, position) values ('c', 'p1', 0), ('c', 'p2', 1);
      `);
    });
    expect(now.select().from(s.tags).all()).toHaveLength(1);
    expect(tagged(now)).toEqual([
      { name: "gifts", color: "#ff0000", entityId: "p1" },
      { name: "gifts", color: "#ff0000", entityId: "p2" },
    ]);
  });

  it("turns tags on when none is stored and a collection exists", () => {
    const now = migrateAcross(141, (sqlite) => {
      sqlite.exec(
        "insert into collections (id, name, created_at, updated_at) values ('c', 'Empty', 'x', 'x')",
      );
    });
    expect(enabled(now)).toBe(true);
    expect(now.select().from(s.tags).all()).toMatchObject([{ name: "Empty" }]);
  });

  it("leaves tags off when there was no collection", () => {
    const now = migrateAcross(141, (sqlite) => {
      sqlite.exec("insert into settings (key, value) values ('tagsEnabled', 'false')");
    });
    expect(enabled(now)).toBe(false);
    expect(now.select().from(s.tags).all()).toHaveLength(0);
  });
});

describe("migration 0144", () => {
  it("keeps unused codes: the old id becomes the hash, each gets an id, desktop kind", () => {
    const now = migrateAcross(143, (sqlite) => {
      sqlite.exec(`
        insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at)
          values ('u', 'a@x.io', 'A', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x');
        insert into pairing_codes (id, user_id, expires_at) values ('hash-1', 'u', '2099-01-01T00:00:00.000Z');
      `);
    });
    const [code] = now.select().from(s.pairingCodes).all();
    expect(code).toMatchObject({
      codeHash: "hash-1",
      userId: "u",
      kind: "desktop",
      deviceId: null,
    });
    expect(code?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(Date.parse(code?.createdAt ?? "")).not.toBeNaN();
    expect(now.select({ install: s.devices.install }).from(s.devices).all()).toEqual([]);
  });
});

describe("migration 0147", () => {
  it("adds slicer_reinstall_failed, notify for Admin, and keeps alert states", () => {
    const now = migrateAcross(146, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'slicer_update', 'success', 'integrations', 't', 'integration', 'i', 'x')",
      );
      run(
        "insert into alert_states (alert_id, user_id, read_at, updated_at) values ('a', 'u', 'r', 'x')",
      );
    });
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r" }),
    ]);
    const kinds = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn, r.alertKinds.slicer_reinstall_failed]),
    );
    expect(kinds).toEqual({ admin: "notify", editor: undefined, viewer: undefined });
    now.$client
      .prepare(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('b', 'slicer_reinstall_failed', 'error', 'integrations', 't', 'integration', 'i:1', 'x')",
      )
      .run();
  });
});

describe("migration 0148", () => {
  it("makes usage grams nullable: an integration slot that waited at 0 g is unknown", () => {
    const now = migrateAcross(147, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run("insert into printers (id, name, created_at, updated_at) values ('p', 'P', 'x', 'x')");
      run(
        "insert into filament_materials (id, name, created_at, updated_at) values ('m', 'PLA', 'x', 'x')",
      );
      run(
        "insert into spools (id, number, material_id, remaining_grams, created_at, updated_at) values ('s', 1, 'm', 900, 'x', 'x')",
      );
      for (const [id, origin] of [
        ["auto", "integration"],
        ["hand", "manual"],
      ])
        run(
          `insert into prints (id, number, printer_id, title, started_at, outcome, origin, created_at, updated_at) values ('${id}', ${id === "auto" ? 1 : 2}, 'p', 'T', 'x', 'success', '${origin}', 'x', 'x')`,
        );
      const usage = (id: string, print: string, spool: string | null, grams: number, src = "") =>
        run(
          `insert into print_filament_usages (id, print_id, spool_id, grams, grams_source, dismissed) values ('${id}', '${print}', ${spool ? `'${spool}'` : "null"}, ${grams}, ${src ? `'${src}'` : "null"}, ${id === "gone" ? 1 : 0})`,
        );
      usage("waits", "auto", null, 0);
      usage("gone", "auto", null, 0);
      usage("booked", "auto", "s", 12, "printer");
      usage("zero", "auto", null, 0, "printer");
      usage("typed", "hand", null, 0);
    });
    const grams = Object.fromEntries(
      now
        .select()
        .from(s.printFilamentUsages)
        .all()
        .map((u) => [u.id, u.grams]),
    );
    expect(grams).toEqual({ waits: null, gone: null, booked: 12, zero: 0, typed: 0 });
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("migration 0151", () => {
  it("gives roles and Printers overrides Load spools where Printers is Write or more", () => {
    const now = migrateAcross(150, (sqlite) => {
      sqlite.exec(`
        insert into roles (id, name, permissions, project_rights, created_at, updated_at) values
          ('w', 'Writes', '{"printers":"write"}', '{}', 'x', 'x'),
          ('r', 'Reads', '{"printers":"read"}', '{}', 'x', 'x');
        insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values
          ('up', 'up@x.io', 'up', 'x', '${BUILT_IN_ROLE_IDS.viewer}', '{"printers":"manage"}', 'x', 'x'),
          ('down', 'down@x.io', 'down', 'x', '${BUILT_IN_ROLE_IDS.editor}', '{"printers":"read"}', 'x', 'x'),
          ('same', 'same@x.io', 'same', 'x', '${BUILT_IN_ROLE_IDS.editor}', '{}', 'x', 'x'),
          ('adm', 'adm@x.io', 'adm', 'x', '${BUILT_IN_ROLE_IDS.admin}', '{"printers":"read"}', 'x', 'x');
      `);
    });
    const load = (rows: { id: string; builtIn?: string | null; permissions: object }[]) =>
      Object.fromEntries(
        rows.map((r) => [
          r.builtIn ?? r.id,
          (r.permissions as Record<string, unknown>)["printers.loadSpools"],
        ]),
      );
    expect(load(now.select().from(s.roles).all())).toEqual({
      admin: true,
      editor: true,
      viewer: false,
      w: true,
      r: false,
    });
    expect(load(now.select().from(s.users).all())).toEqual({
      up: true,
      down: false,
      same: undefined,
      adm: undefined,
    });
  });
});

describe("migration 0156", () => {
  it("gives Emails settings to roles and overrides that have Alerts settings (6.4.0 Step 19)", () => {
    const now = migrateAcross(155, (sqlite) => {
      sqlite.exec(`
        insert into roles (id, name, permissions, project_rights, created_at, updated_at) values
          ('on', 'On', '{"settings.alerts":true}', '{}', 'x', 'x'),
          ('off', 'Off', '{"settings.alerts":false}', '{}', 'x', 'x');
        insert into users (id, email, display_name, password_hash, role_id, permissions, created_at, updated_at) values
          ('up', 'up@x.io', 'up', 'x', '${BUILT_IN_ROLE_IDS.viewer}', '{"settings.alerts":true}', 'x', 'x'),
          ('down', 'down@x.io', 'down', 'x', '${BUILT_IN_ROLE_IDS.editor}', '{"settings.alerts":false}', 'x', 'x'),
          ('same', 'same@x.io', 'same', 'x', '${BUILT_IN_ROLE_IDS.editor}', '{}', 'x', 'x'),
          ('adm', 'adm@x.io', 'adm', 'x', '${BUILT_IN_ROLE_IDS.admin}', '{"settings.alerts":false}', 'x', 'x');
      `);
    });
    const emails = (rows: { id: string; builtIn?: string | null; permissions: object }[]) =>
      Object.fromEntries(
        rows.map((r) => [
          r.builtIn ?? r.id,
          (r.permissions as Record<string, unknown>)["settings.emails"],
        ]),
      );
    expect(emails(now.select().from(s.roles).all())).toEqual({
      admin: true,
      editor: false,
      viewer: false,
      on: true,
      off: false,
    });
    expect(emails(now.select().from(s.users).all())).toEqual({
      up: true,
      down: false,
      same: undefined,
      adm: undefined,
    });
  });
});

describe("migration 0155", () => {
  it("rebuilds prints for the outcome Unknown without losing a usage or a tag (6.4.0 Step 15d)", () => {
    const now = migrateAcross(154, (sqlite) => {
      sqlite.exec(`
        insert into printers (id, name, created_at, updated_at) values ('p', 'P', 'x', 'x');
        insert into filament_materials (id, name, created_at, updated_at) values ('m', 'PLA', 'x', 'x');
        insert into spools (id, number, material_id, remaining_grams, created_at, updated_at) values ('s', 1, 'm', 900, 'x', 'x');
        insert into prints (id, number, printer_id, title, started_at, outcome, origin, created_at, updated_at) values ('r', 1, 'p', 'T', 'x', 'success', 'manual', 'x', 'x');
        insert into print_filament_usages (id, print_id, spool_id, grams, dismissed) values ('u', 'r', 's', 12, 0);
        insert into tags (id, name, color, created_at, updated_at) values ('t', 'T', '#ff0000', 'x', 'x');
        insert into taggings (tag_id, entity_type, entity_id) values ('t', 'print', 'r');
      `);
    });
    expect(now.select().from(s.printFilamentUsages).all()).toMatchObject([
      { id: "u", printId: "r", spoolId: "s", grams: 12 },
    ]);
    expect(now.select().from(s.taggings).all()).toHaveLength(1);
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
    now.$client.prepare("update prints set outcome = 'unknown'").run();
    // The trigger on prints is back.
    now.$client.prepare("delete from prints").run();
    expect(now.select().from(s.taggings).all()).toEqual([]);
    expect(now.select().from(s.printFilamentUsages).all()).toEqual([]);
  });
});

describe("migration 0157", () => {
  it("moves each quote's project into quote_projects and keeps its orders (6.4.0 Step 20)", () => {
    const now = migrateAcross(156, (sqlite) => {
      sqlite.exec(`
        insert into projects (id, number, name, created_at, updated_at) values ('pr', 1, 'Vase', 'x', 'x');
        insert into quotes (id, number, project_id, name, form, cost, quote, created_at, updated_at) values
          ('q1', 1, 'pr', 'A', '{"projectId":"pr","quantity":2}', '{}', '{}', 'x', 'x'),
          ('q2', 2, null, 'B', '{"projectId":"","quantity":1}', '{}', '{}', 'x', 'x');
        insert into orders (id, number, quote_id, price, status, created_at, updated_at) values
          ('o', 1, 'q1', 100, 'new', 'x', 'x');
        insert into order_projects (order_id, project_id) values ('o', 'pr');
      `);
    });
    expect(now.select().from(s.quoteProjects).all()).toEqual([{ quoteId: "q1", projectId: "pr" }]);
    expect(now.select().from(s.orders).all()).toMatchObject([{ id: "o", quoteId: "q1" }]);
    expect(now.select({ id: s.quotes.id, form: s.quotes.form }).from(s.quotes).all()).toEqual([
      { id: "q1", form: { quantity: 2 } },
      { id: "q2", form: { quantity: 1 } },
    ]);
    const columns = now.$client.pragma("table_info(quotes)") as { name: string }[];
    expect(columns.map((c) => c.name)).not.toContain("project_id");
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
    // A project a quote uses can't go; a deleted quote takes its links along.
    expect(() => now.$client.prepare("delete from projects").run()).toThrow(/FOREIGN KEY/);
    now.$client.prepare("delete from quotes where id = 'q1'").run();
    expect(now.select().from(s.quoteProjects).all()).toEqual([]);
    expect(now.select().from(s.orders).all()).toMatchObject([{ id: "o", quoteId: null }]);
  });
});

describe("migration 0163", () => {
  it("splits a client's address and rewrites saved templates (6.4.0 Step 22a)", () => {
    const now = migrateAcross(
      162,
      (sqlite) => {
        sqlite.exec(`
        insert into clients (id, name, mobile, address, created_at, updated_at) values
          ('a', 'A', '1', 'Rua 1' || char(13) || char(10) || char(10) || '2nd floor' || char(10) || '1000 Porto', 'x', 'x'),
          ('b', 'B', '2', 'Rua 2', 'x', 'x'),
          ('c', 'C', '3', null, 'x', 'x');
        insert into settings (key, value) values
          ('emailTemplates', '[{"body":"{{company.address}}"}]'),
          ('documentTemplates', '[{"client":"{{client.address}}"}]');
      `);
        // 0168 moves the (partial, here) template lists into their own tables.
      },
      163,
    );
    expect(
      now
        .select({ one: s.clients.addressLine1, two: s.clients.addressLine2 })
        .from(s.clients)
        .all(),
    ).toEqual([
      { one: "Rua 1", two: "2nd floor, 1000 Porto" },
      { one: "Rua 2", two: null },
      { one: null, two: null },
    ]);
    expect(
      now.select({ v: s.settings.value }).from(s.settings).orderBy(s.settings.key).all(),
    ).toEqual([
      {
        v: [
          {
            client:
              "{{client.addressLine1}}\n{{client.addressLine2}}\n{{client.postalCode}} {{client.city}}\n{{client.country}}",
          },
        ],
      },
      {
        v: [
          {
            body: "{{company.addressLine1}}\n{{company.addressLine2}}\n{{company.postalCode}} {{company.city}}\n{{company.country}}",
          },
        ],
      },
    ]);
  });
});

describe("migration 0162", () => {
  it("adds a quote's document template and drops the moved settings (6.4.0 Step 22a)", () => {
    const now = migrateAcross(161, (sqlite) => {
      sqlite.exec(`
        insert into settings (key, value) values
          ('quoteFooter', '"Old footer"'), ('quoteGenericClient', '"Walk-in"'), ('quoteValidityDays', '15');
        insert into quotes (id, number, year, form, cost, quote, created_at, updated_at) values
          ('q', 1, 2026, '{}', '{}', '{}', 'x', 'x');
      `);
    });
    expect(now.select({ key: s.settings.key }).from(s.settings).all()).toEqual([
      { key: "quoteValidityDays" },
    ]);
    expect(now.select({ t: s.quotes.documentTemplateId }).from(s.quotes).all()).toEqual([
      { t: null },
    ]);
  });
});

describe("migration 0167", () => {
  it("gives quotes saved before the cost by project an empty one, and keeps the others'", () => {
    const part = { projectId: null, unitCost: 5 };
    const now = migrateAcross(148, (sqlite) => {
      const add = sqlite.prepare(
        "INSERT INTO quotes (id, number, name, form, cost, quote, created_at, updated_at) VALUES (?, ?, 'Vase', '{}', '{}', ?, ?, ?)",
      );
      const at = "2026-11-01T10:00:00.000Z";
      add.run("a", 1, JSON.stringify({ total: 110 }), at, at);
      add.run("b", 2, JSON.stringify({ total: 5, production: [part] }), at, at);
    });
    const rows = now
      .select({ quote: s.quotes.quote })
      .from(s.quotes)
      .orderBy(s.quotes.number)
      .all();
    expect(rows.map((r) => r.quote)).toEqual([
      { total: 110, production: [] },
      { total: 5, production: [part] },
    ]);
  });
});

describe("migration 0168", () => {
  // A document template as 6.4.0 saved it in the `documentTemplates` preference.
  const doc = {
    id: "builtin-quote",
    name: "Quote",
    type: "quote",
    isDefault: false,
    format: "A4",
    layout: "brandingLeft",
    title: "Offer",
    showLogo: true,
    logoSize: null,
    accent: "#111111",
    clientDetails: true,
    genericClient: "Final consumer",
    company: "**{{company.name}}**",
    client: "{{client.name}}",
    intro: "",
    footer: "Not an invoice.",
  };
  const fill = (key: string, list: object[]) => (sqlite: Database.Database) =>
    sqlite
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?)")
      .run(key, JSON.stringify(list));
  /** What the `content` column holds: the fields the list doesn't sort on. */
  const contentOf = (t: Record<string, unknown>) => {
    const { id: _i, name: _n, type: _t, isDefault: _d, format: _f, layout: _l, ...content } = t;
    return content;
  };

  it("moves nothing when no list was saved, and leaves the other settings (6.5.0 Step 2)", () => {
    const now = migrateAcross(167, (sqlite) => {
      sqlite.exec(`insert into settings (key, value) values ('currency', '"USD"');`);
    });
    expect(now.select().from(s.documentTemplates).all()).toEqual([]);
    expect(now.select().from(s.emailTemplates).all()).toEqual([]);
    expect(now.select({ key: s.settings.key }).from(s.settings).all()).toEqual([
      { key: "currency" },
    ]);
  });

  it("keeps every document template, one saved before the layout as branding left", () => {
    const letter = {
      ...doc,
      id: "letter",
      name: "Letter",
      isDefault: true,
      format: "LETTER",
      layout: "brandingRight",
      logoSize: { by: "width", mm: 40 },
      footer: "F",
    };
    const { layout: _, logoSize: __, ...old } = { ...doc, id: "old", name: "Old" };
    // Up to 0170: 0171 renames the layouts (6.5.0 Step 5).
    const now = migrateAcross(
      167,
      (sqlite) => {
        fill("documentTemplates", [doc, letter, old])(sqlite);
        sqlite.exec(`
        insert into quotes (id, number, year, document_template_id, form, cost, quote, created_at, updated_at)
          values ('q', 1, 2026, 'letter', '{}', '{}', '{}', 'x', 'x');
      `);
      },
      170,
    );
    const rows = now.select().from(s.documentTemplates).orderBy(s.documentTemplates.id).all();
    expect(rows).toEqual([
      expect.objectContaining({
        id: "builtin-quote",
        isDefault: false,
        format: "A4",
        layout: "brandingLeft",
        content: contentOf(doc),
      }),
      expect.objectContaining({
        id: "letter",
        name: "Letter",
        isDefault: true,
        format: "LETTER",
        layout: "brandingRight",
        content: contentOf(letter),
      }),
      expect.objectContaining({ id: "old", layout: "brandingLeft", content: contentOf(old) }),
    ]);
    expect(rows[2]?.content).not.toHaveProperty("logoSize");
    expect(now.select({ key: s.settings.key }).from(s.settings).all()).toEqual([]);
    expect(now.select({ t: s.quotes.documentTemplateId }).from(s.quotes).all()).toEqual([
      { t: "letter" },
    ]);
  });

  it("keeps every email template's subject, message and default", () => {
    const mine = {
      id: "mine",
      name: "Mine",
      type: "quote",
      subject: "Q",
      body: "B",
      isDefault: true,
    };
    const alert = {
      id: "builtin-alert",
      name: "Alert",
      type: "alert",
      subject: "{{alert.title}}",
      body: "Edited",
      isDefault: true,
    };
    const now = migrateAcross(167, fill("emailTemplates", [mine, alert]));
    expect(
      now
        .select({
          id: s.emailTemplates.id,
          name: s.emailTemplates.name,
          type: s.emailTemplates.type,
          subject: s.emailTemplates.subject,
          // Since 0174 the message waits in `content` for the server to turn it into sections.
          content: s.emailTemplates.content,
          isDefault: s.emailTemplates.isDefault,
        })
        .from(s.emailTemplates)
        .orderBy(s.emailTemplates.id)
        .all(),
    ).toEqual([alert, mine].map(({ body, ...x }) => ({ ...x, content: { markdown: body } })));
    expect(now.select({ key: s.settings.key }).from(s.settings).all()).toEqual([]);
  });
});

describe("migration 0169", () => {
  const channel = (config: Record<string, string>) =>
    JSON.stringify({ enabled: true, config, secrets: { iv: "x", data: "y" } });
  const saved = (sqlite: Database.Database, value: string, key = "channel:email") =>
    sqlite.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(key, value);
  const email = (now: ReturnType<typeof migrateAcross>) => {
    const row = now
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(eq(s.settings.key, "channel:email"))
      .get();
    if (!row) throw new Error("no email channel row");
    return (row.value as unknown as { config: Record<string, string> }).config;
  };

  it("splits a saved `Name <address>` From into the address and a sender name (6.5.0 Step 3)", () => {
    const now = migrateAcross(168, (sqlite) =>
      saved(sqlite, channel({ host: "h", port: "587", from: "BEKKAS <no-reply@bekkas.test>" })),
    );
    expect(email(now)).toEqual({
      host: "h",
      port: "587",
      from: "no-reply@bekkas.test",
      fromName: "BEKKAS",
    });
  });

  it("unquotes a quoted name, keeps its comma, and leaves the secrets alone", () => {
    const now = migrateAcross(168, (sqlite) =>
      saved(sqlite, channel({ from: '"Acme, \\"Inc\\"" <a@acme.test>' })),
    );
    expect(email(now)).toEqual({ from: "a@acme.test", fromName: 'Acme, "Inc"' });
    const value = now.select().from(s.settings).get()?.value as unknown as { secrets: object };
    expect(value.secrets).toEqual({ iv: "x", data: "y" });
  });

  it("caps the name at 100 characters", () => {
    const now = migrateAcross(168, (sqlite) =>
      saved(sqlite, channel({ from: `${"N".repeat(150)} <a@b.test>` })),
    );
    expect(email(now).fromName).toHaveLength(100);
  });

  it("leaves a bare address, a bracket-only address, a broken one and other settings as they were", () => {
    for (const from of ["no-reply@x.test", "no-reply", "<a@b.test>", "Name <>", "Name >a@b< "]) {
      const now = migrateAcross(168, (sqlite) => {
        saved(sqlite, channel({ from }));
        saved(sqlite, '"USD"', "currency");
      });
      const kept = from === "<a@b.test>" ? { from: "a@b.test", fromName: "" } : { from };
      expect(email(now)).toEqual(kept);
      expect(
        now
          .select({ v: s.settings.value })
          .from(s.settings)
          .where(eq(s.settings.key, "currency"))
          .get(),
      ).toEqual({ v: "USD" });
    }
  });

  it("does nothing without the email channel, and adds the new columns", () => {
    const now = migrateAcross(168, (sqlite) => {
      saved(sqlite, JSON.stringify({ enabled: false, config: {}, secrets: null }), "channel:ntfy");
      sqlite.exec(`insert into email_templates (id, name, type, subject, body, created_at, updated_at)
        values ('t', 'T', 'quote', 's', 'b', 'x', 'x')`);
    });
    expect(now.select({ k: s.settings.key }).from(s.settings).all()).toEqual([
      { k: "channel:ntfy" },
    ]);
    expect(now.select({ n: s.emailTemplates.senderName }).from(s.emailTemplates).all()).toEqual([
      { n: "" },
    ]);
  });
});

describe("migration 0170", () => {
  it("starts every quote template's To with the client's email, the user's own too (6.5.0 Step 4)", () => {
    const now = migrateAcross(169, (sqlite) =>
      sqlite.exec(`insert into email_templates
        (id, name, type, subject, body, is_default, created_at, updated_at) values
        ('builtin-alert', 'Alert', 'alert', 's', 'b', 1, 'x', 'x'),
        ('builtin-quote', 'Quote', 'quote', 's', 'b', 1, 'x', 'x'),
        ('builtin-test', 'Test', 'test', 's', 'b', 1, 'x', 'x'),
        ('mine', 'Mine', 'quote', 's', 'b', 0, 'x', 'x')`),
    );
    const t = s.emailTemplates;
    const client = ["{{client.email}}"];
    expect(
      now.select({ id: t.id, to: t.to, cc: t.cc, bcc: t.bcc }).from(t).orderBy(t.id).all(),
    ).toEqual([
      { id: "builtin-alert", to: [], cc: [], bcc: [] },
      { id: "builtin-quote", to: client, cc: [], bcc: [] },
      { id: "builtin-test", to: [], cc: [], bcc: [] },
      { id: "mine", to: client, cc: [], bcc: [] },
    ]);
  });
});

describe("migration 0171", () => {
  it("names the layouts for their envelope, the content left for the server (6.5.0 Step 5)", () => {
    const content = '{"title":"Quote","company":"**{{company.name}}**"}';
    const now = migrateAcross(170, (sqlite) => {
      const add = sqlite.prepare(`insert into document_templates
        (id, name, type, is_default, format, layout, content, created_at, updated_at)
        values (?, ?, 'quote', 0, 'A4', ?, ?, 'x', 'x')`);
      add.run("left", "Left", "brandingLeft", content);
      add.run("right", "Right", "brandingRight", content);
      add.run("odd", "Odd", "sideways", content);
    });
    const t = s.documentTemplates;
    expect(
      now.select({ id: t.id, layout: t.layout, content: t.content }).from(t).orderBy(t.id).all(),
    ).toEqual([
      { id: "left", layout: "euEnvelope", content: JSON.parse(content) },
      { id: "odd", layout: "euEnvelope", content: JSON.parse(content) },
      { id: "right", layout: "usEnvelope", content: JSON.parse(content) },
    ]);
  });
});

describe("migration 0174", () => {
  it("keeps each email template's Markdown in its content for the server (6.5.0 Step 11)", () => {
    const now = migrateAcross(173, (sqlite) =>
      sqlite.exec(`insert into email_templates
        (id, name, type, subject, body, sender_name, "to", is_default, created_at, updated_at) values
        ('builtin-test', 'Test', 'test', '{{appName}}: test', 'Hi **there** "q"', '', '[]', 1, 'x', 'old'),
        ('mine', 'Mine', 'quote', 's', '', 'Shop', '["a@b.test"]', 0, 'x', 'old')`),
    );
    const t = s.emailTemplates;
    expect(
      now
        .select({
          id: t.id,
          subject: t.subject,
          content: t.content,
          senderName: t.senderName,
          to: t.to,
          updatedAt: t.updatedAt,
        })
        .from(t)
        .orderBy(t.id)
        .all(),
    ).toEqual([
      {
        id: "builtin-test",
        subject: "{{appName}}: test",
        content: { markdown: 'Hi **there** "q"' },
        senderName: "",
        to: [],
        updatedAt: "old",
      },
      {
        id: "mine",
        subject: "s",
        content: { markdown: "" },
        senderName: "Shop",
        to: ["a@b.test"],
        updatedAt: "old",
      },
    ]);
    const columns = (now.$client as Database.Database)
      .prepare("select name from pragma_table_info('email_templates')")
      .all()
      .map((c) => (c as { name: string }).name);
    expect(columns).not.toContain("body");
  });
});

describe("migration 0173", () => {
  it("gives every quote a status from its orders, sends and date (6.5.0 Step 6c)", () => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const now = migrateAcross(172, (sqlite) => {
      const quote = sqlite.prepare(`insert into quotes
        (id, number, year, form, cost, quote, valid_until, created_at, updated_at)
        values (?, ?, 2026, '{}', '{}', '{}', ?, 'x', 'x')`);
      quote.run("ordered", 1, day(-5)); // an order wins over the date
      quote.run("sentOld", 2, day(-1)); // sent, but past its date
      quote.run("sent", 3, day(3));
      quote.run("old", 4, day(-1));
      quote.run("today", 5, day(0)); // still valid today
      quote.run("noDate", 6, null);
      sqlite
        .prepare(`insert into orders (id, number, quote_id, price, status, created_at, updated_at)
          values ('o1', 1, 'ordered', 1, 'New', 'x', 'x')`)
        .run();
      const sent = sqlite.prepare(`insert into quote_sends (id, quote_id, sent_at, "to", subject)
        values (?, ?, 'x', '[]', 's')`);
      sent.run("s1", "sentOld");
      sent.run("s2", "sent");
    });
    const q = s.quotes;
    expect(
      now.select({ id: q.id, status: q.status, at: q.statusAt }).from(q).orderBy(q.number).all(),
    ).toEqual([
      { id: "ordered", status: "accepted", at: null },
      { id: "sentOld", status: "expired", at: null },
      { id: "sent", status: "sent", at: null },
      { id: "old", status: "expired", at: null },
      { id: "today", status: "open", at: null },
      { id: "noDate", status: "open", at: null },
    ]);
  });
});

describe("migration 0182", () => {
  it("drops the debug log type, fills each line's size and resets the kept types (6.8.0 Step 46)", () => {
    const now = migrateAcross(181, (sqlite) => {
      const log = sqlite.prepare(
        "insert into logs (id, time, level, module, actor, message, detail) values (?, ?, ?, ?, ?, ?, ?)",
      );
      log.run(1, "2026-01-01T00:00:00.000Z", "debug", "system", null, "GET /api/x 200", null);
      log.run(2, "2026-01-01T00:00:01.000Z", "info", "printers", "Zoë", "Ünï", '{"a":1}');
      sqlite
        .prepare("insert into settings (key, value) values (?, ?)")
        .run("logLevels", '["debug","info"]');
      sqlite.prepare("insert into settings (key, value) values (?, ?)").run("logActive", "true");
    });
    const raw = now.$client as Database.Database;
    const rows = raw.prepare("select id, size from logs order by id").all();
    const bytes = (...p: string[]) => Buffer.byteLength(p.join(""));
    expect(rows).toEqual([
      {
        id: 2,
        size: bytes("2026-01-01T00:00:01.000Z", "info", "printers", "Zoë", "Ünï", '{"a":1}'),
      },
    ]);
    const keys = raw.prepare("select key from settings").all();
    expect(keys).toEqual([{ key: "logActive" }]);
    expect(() =>
      raw
        .prepare(
          "insert into logs (time, level, module, message) values ('t', 'debug', 'system', 'm')",
        )
        .run(),
    ).toThrow(/CHECK/);
  });
});

describe("migration 0179", () => {
  it("moves the quote sends into the emails and keeps each quote's last send (6.6.0 Step 27)", () => {
    const now = migrateAcross(178, (sqlite) => {
      const at = "2026-01-01T00:00:00.000Z";
      sqlite
        .prepare("insert into projects (id, name, created_at, updated_at) values ('p1', 'P', ?, ?)")
        .run(at, at);
      const quote = sqlite.prepare(`insert into quotes
        (id, number, year, form, cost, quote, created_at, updated_at)
        values (?, ?, 2026, '{}', '{}', '{}', 'x', 'saved')`);
      const link = sqlite.prepare(
        "insert into quote_projects (quote_id, project_id) values (?, 'p1')",
      );
      for (const [i, id] of ["twice", "once", "never"].entries()) {
        quote.run(id, i + 1);
        link.run(id);
      }
      const sent = sqlite.prepare(`insert into quote_sends
        (id, quote_id, sent_at, user_name, "to", cc, bcc, subject, template_name, from_name, from_address)
        values (?, ?, ?, 'Sam', ?, '["c@x.test"]', '["b@x.test"]', ?, 'Quote', 'Shop', 'shop@x.test')`);
      sent.run("s1", "twice", "2026-02-01T00:00:00.000Z", '["old@x.test"]', "First");
      sent.run("s2", "twice", "2026-03-01T00:00:00.000Z", '["new@x.test","two@x.test"]', "Again");
      sent.run("s3", "once", "2026-02-15T00:00:00.000Z", '["one@x.test"]', "Only");
    });
    const moved = {
      type: "quote",
      orderId: null,
      orderStatus: null,
      userId: null,
      userName: "Sam",
      cc: ["c@x.test"],
      bcc: ["b@x.test"],
      html: null,
      text: null,
      contentSize: 0,
      contentRemovedAt: null,
      templateName: "Quote",
      fromName: "Shop",
      fromAddress: "shop@x.test",
      resentFromId: null,
    };
    expect(now.select().from(s.emails).orderBy(s.emails.id).all()).toEqual([
      {
        ...moved,
        id: "s1",
        quoteId: "twice",
        itemLabel: "2026/001",
        sentAt: "2026-02-01T00:00:00.000Z",
        to: ["old@x.test"],
        subject: "First",
      },
      {
        ...moved,
        id: "s2",
        quoteId: "twice",
        itemLabel: "2026/001",
        sentAt: "2026-03-01T00:00:00.000Z",
        to: ["new@x.test", "two@x.test"],
        subject: "Again",
      },
      {
        ...moved,
        id: "s3",
        quoteId: "once",
        itemLabel: "2026/002",
        sentAt: "2026-02-15T00:00:00.000Z",
        to: ["one@x.test"],
        subject: "Only",
      },
    ]);
    const q = s.quotes;
    expect(
      now
        .select({ id: q.id, sentAt: q.sentAt, updatedAt: q.updatedAt })
        .from(q)
        .orderBy(q.number)
        .all(),
    ).toEqual([
      { id: "twice", sentAt: "2026-03-01T00:00:00.000Z", updatedAt: "saved" },
      { id: "once", sentAt: "2026-02-15T00:00:00.000Z", updatedAt: "saved" },
      { id: "never", sentAt: null, updatedAt: "saved" },
    ]);
    expect(now.select().from(s.quoteProjects).all()).toHaveLength(3);
    const tables = (now.$client as Database.Database)
      .prepare("select name from sqlite_master where name = 'quote_sends'")
      .all();
    expect(tables).toEqual([]);
  });
});

describe("migration 0175", () => {
  it("makes the lines added by hand Other and copies the production tax to other (6.5.0 Step 12b)", () => {
    const vat = { on: true, tax: { id: "vat", name: "VAT", percent: 23 }, included: true };
    const breakdown = {
      total: 2130,
      lines: [{ key: "m1", kind: "manual", unitPrice: 900, quantity: 1 }],
    };
    const now = migrateAcross(174, (sqlite) => {
      const quote = sqlite.prepare(`insert into quotes
        (id, number, year, form, cost, quote, created_at, updated_at)
        values (?, ?, 2026, ?, '{}', ?, 'x', 'saved')`);
      quote.run(
        "lines",
        1,
        JSON.stringify({
          quantity: 2,
          taxes: { production: vat, labour: { on: false, tax: null, included: false } },
          overrides: {
            names: { a: "Lamp" },
            manual: [
              { id: "m1", name: "Box", price: 9 },
              { id: "m2", name: "Setup", price: 3 },
            ],
          },
        }),
        JSON.stringify(breakdown),
      );
      quote.run("plain", 2, JSON.stringify({ quantity: 1 }), "{}");
      quote.run("noLines", 3, JSON.stringify({ overrides: { manual: [] } }), "{}");
    });
    const q = s.quotes;
    const rows = now
      .select({ form: q.form, quote: q.quote, updatedAt: q.updatedAt })
      .from(q)
      .orderBy(q.number)
      .all();
    expect(rows[0]?.form).toEqual({
      quantity: 2,
      taxes: {
        production: vat,
        labour: { on: false, tax: null, included: false },
        other: vat,
      },
      overrides: {
        names: { a: "Lamp" },
        manual: [
          { id: "m1", name: "Box", price: 9, kind: "other" },
          { id: "m2", name: "Setup", price: 3, kind: "other" },
        ],
      },
    });
    // The stored prices and the Updated date stay as saved.
    expect(rows[0]?.quote).toEqual(breakdown);
    expect(rows.map((r) => r.updatedAt)).toEqual(["saved", "saved", "saved"]);
    expect(rows[1]?.form).toEqual({ quantity: 1 });
    expect(rows[2]?.form).toEqual({ overrides: { manual: [] } });
  });
});

describe("migration 0176", () => {
  it("adds slot_without_spool, notify for Admin, keeps alert states and loaded spools (6.5.0 Step 12d)", () => {
    const now = migrateAcross(175, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'filament_review', 'warning', 'filament', 't', 'filament_review', 'queue', 'x')",
      );
      run(
        "insert into alert_states (alert_id, user_id, read_at, updated_at) values ('a', 'u', 'r', 'x')",
      );
      run("insert into printers (id, name, created_at, updated_at) values ('p', 'P', 'x', 'x')");
      run(
        "insert into filament_materials (id, name, created_at, updated_at) values ('m', 'PLA', 'x', 'x')",
      );
      run(
        "insert into spools (id, number, material_id, loaded_printer_id, loaded_slot, loaded_at, loaded_by, created_at, updated_at) values ('s', 1, 'm', 'p', 3, 'x', 'user', 'x', 'x')",
      );
    });
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", readAt: "r" }),
    ]);
    const kinds = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn, r.alertKinds.slot_without_spool]),
    );
    expect(kinds).toEqual({ admin: "notify", editor: undefined, viewer: undefined });
    // A spool loaded before has no reading: it stays if it fits the next one.
    expect(now.select().from(s.spools).get()).toMatchObject({
      loadedPrinterId: "p",
      loadedSlot: 3,
      loadedBy: "user",
      loadedReading: null,
    });
    now.$client
      .prepare(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('b', 'slot_without_spool', 'warning', 'printers', 't', 'printer', 'p', 'x')",
      )
      .run();
  });
});

describe("migration 0177", () => {
  it("adds the filament id to presets and print lines, and keeps a spool's stored reading (6.5.0 Step 12f)", () => {
    const now = migrateAcross(176, (sqlite) => {
      sqlite.exec(`
        insert into printers (id, name, created_at, updated_at) values ('p', 'P', 'x', 'x');
        insert into filament_materials (id, name, created_at, updated_at) values ('m', 'PLA', 'x', 'x');
        insert into filament_presets (id, material_id, name, density_gcm3, source_preset, created_at, updated_at) values ('f', 'm', 'Generic PLA', 1.24, 'bambu-studio:system/Generic PLA', 'x', 'x');
        insert into spools (id, number, material_id, preset_id, loaded_printer_id, loaded_slot, loaded_at, loaded_by, loaded_reading, created_at, updated_at) values ('s', 1, 'm', 'f', 'p', 0, 'x', 'user', 'pla|#000000||', 'x', 'x');
        insert into prints (id, number, printer_id, title, started_at, outcome, origin, created_at, updated_at) values ('r', 1, 'p', 'T', 'x', 'success', 'integration', 'x', 'x');
        insert into print_filament_usages (id, print_id, spool_id, grams, slot, material, color_hex, rfid, dismissed) values ('u', 'r', 's', 12, 0, 'PLA', '#000000', 'T1', 0);
      `);
    });
    // Not known until the slicer's presets are read again (the catalog check's catch-up).
    expect(now.select().from(s.filamentPresets).all()).toMatchObject([
      { id: "f", sourcePreset: "bambu-studio:system/Generic PLA", presetCode: null },
    ]);
    expect(now.select().from(s.printFilamentUsages).all()).toMatchObject([
      { id: "u", spoolId: "s", slot: 0, rfid: "T1", presetCode: null },
    ]);
    // A reading of 4 parts: compared on those (`sameReading`), so the spool stays loaded.
    expect(now.select().from(s.spools).get()).toMatchObject({
      presetId: "f",
      loadedSlot: 0,
      loadedBy: "user",
      loadedReading: "pla|#000000||",
    });
  });
});

describe("migration 0183", () => {
  it("adds logs_large, app for Admin, and keeps alerts and their states (6.8.0 Step 46g)", () => {
    const now = migrateAcross(182, (sqlite) => {
      const run = (q: string) => sqlite.prepare(q).run();
      run(
        `insert into users (id, email, display_name, password_hash, role_id, created_at, updated_at) values ('u', 'u@x.io', 'u', 'x', '${BUILT_IN_ROLE_IDS.admin}', 'x', 'x')`,
      );
      run(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('a', 'slot_without_spool', 'warning', 'printers', 't', 'printer', 'p', 'x')",
      );
      run(
        "insert into alert_states (alert_id, user_id, read_at, dismissed_at, updated_at) values ('a', 'u', 'r', 'd', 'x')",
      );
    });
    expect(now.select().from(s.alerts).all()).toEqual([
      expect.objectContaining({ id: "a", kind: "slot_without_spool" }),
    ]);
    expect(now.select().from(s.alertStates).all()).toEqual([
      expect.objectContaining({ alertId: "a", userId: "u", readAt: "r", dismissedAt: "d" }),
    ]);
    expect(
      Object.fromEntries(
        now
          .select()
          .from(s.roles)
          .all()
          .map((r) => [r.builtIn, r.alertKinds.logs_large]),
      ),
    ).toEqual({ admin: "app", editor: undefined, viewer: undefined });
    now.$client
      .prepare(
        "insert into alerts (id, kind, severity, module, task, entity_type, entity_id, created_at) values ('b', 'logs_large', 'warning', 'system', 'logs-size', 'logs', '100', 'x')",
      )
      .run();
  });
});

describe("migration 0184", () => {
  it("adds ai_connections with one default, and both AI rights: Admin on, every other role off (6.9.0 Step 1b)", () => {
    const now = migrateAcross(183, (sqlite) => {
      sqlite.exec(
        "insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('own', 'Own', '{\"settings.server\":true}', '{}', 'x', 'x')",
      );
    });
    const ai = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => {
          const p = r.permissions as Record<string, unknown>;
          return [r.builtIn ?? r.id, [p["settings.ai"], p["ai.use"]]];
        }),
    );
    expect(ai).toEqual({
      admin: [true, true],
      editor: [false, false],
      viewer: [false, false],
      own: [false, false],
    });
    const add = (id: string, isDefault: boolean) =>
      now
        .insert(s.aiConnections)
        .values({ id, name: id, protocol: "openai", baseUrl: "http://x", model: "m", isDefault })
        .run();
    add("a", true);
    add("b", false);
    expect(() => add("c", true)).toThrow(/UNIQUE/);
    expect(() =>
      now.$client
        .prepare(
          "insert into ai_connections (id, name, protocol, base_url, model, created_at, updated_at) values ('d', 'd', 'gemini', 'http://x', 'm', 'x', 'x')",
        )
        .run(),
    ).toThrow(/CHECK/);
  });
});

describe("migration 0185", () => {
  it("lets quotes, orders and users be tagged, sets each tag in use to its types, and adds tags.manage for Admin (6.9.0 Step 5g)", () => {
    const now = migrateAcross(184, (sqlite) => {
      sqlite.exec(`
        insert into printers (id, name, created_at, updated_at) values ('p', 'P', 'x', 'x');
        insert into prints (id, number, printer_id, title, started_at, outcome, origin, created_at, updated_at) values ('r', 1, 'p', 'T', 'x', 'success', 'manual', 'x', 'x');
        insert into tags (id, name, color, created_at, updated_at) values ('two', 'Two', '#ff0000', 'x', 'x'), ('none', 'None', '#00ff00', 'x', 'x'), ('all', 'All', '#0000ff', 'x', 'x');
        insert into taggings (tag_id, entity_type, entity_id) values
          ('two', 'print', 'r'), ('two', 'project', 'p1'), ('two', 'project', 'p2'),
          ('all', 'project', 'p1'), ('all', 'print', 'r'), ('all', 'spool', 's1'), ('all', 'printer', 'p'), ('all', 'accessory', 'a1');
        insert into roles (id, name, permissions, project_rights, created_at, updated_at) values ('own', 'Own', '{"settings.server":true}', '{}', 'x', 'x');
      `);
    });
    const types = Object.fromEntries(
      now
        .select()
        .from(s.tags)
        .all()
        .map((t) => [t.id, t.entityTypes]),
    );
    expect(types).toEqual({
      two: ["project", "print"],
      none: ["project", "print", "spool", "printer", "accessory", "quote", "order", "user"],
      all: ["project", "print", "spool", "printer", "accessory"],
    });
    // Every tagging of the five old types is kept, with its index.
    expect(now.select().from(s.taggings).all()).toHaveLength(8);
    expect(
      now.$client
        .prepare("select name from sqlite_master where type = 'index' and tbl_name = 'taggings'")
        .all(),
    ).toContainEqual({ name: "taggings_entity_idx" });
    expect(now.$client.pragma("foreign_key_check")).toEqual([]);
    const tag = (type: string) =>
      now.$client
        .prepare(`insert into taggings (tag_id, entity_type, entity_id) values ('none', ?, 'x')`)
        .run(type);
    for (const type of ["quote", "order", "user"]) tag(type);
    expect(() => tag("client")).toThrow(/CHECK/);
    // The trigger on prints is back.
    now.$client.prepare("delete from prints").run();
    expect(
      now.$client.prepare("select count(*) as n from taggings where entity_type = 'print'").get(),
    ).toEqual({ n: 0 });
    const manage = Object.fromEntries(
      now
        .select()
        .from(s.roles)
        .all()
        .map((r) => [r.builtIn ?? r.id, (r.permissions as Record<string, unknown>)["tags.manage"]]),
    );
    expect(manage).toEqual({ admin: true, editor: false, viewer: false, own: false });
  });
});
