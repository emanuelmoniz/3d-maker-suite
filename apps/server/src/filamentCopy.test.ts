import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type FilamentCatalog,
  filamentCatalogSchema,
  type IntegrationAdapter,
  IntegrationError,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import type { FastifyBaseLogger } from "fastify";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createFilamentCopies } from "./integrations/filamentCopy.ts";
import { createSyncer } from "./integrations/sync.ts";

// The newest copy of a filament database (Step 22): a test adapter with a shipped catalog and a
// fake online one (as mockAdapter is, inline), so the server never talks to OFD by name.

const color = (i: number): FilamentCatalog["colors"][number] => [
  0,
  "PLA",
  "pla",
  "Matte",
  "matte",
  `Color ${i}`,
  `color-${i}`,
  "#950051",
  [["00012345678905", null, 1000, 0]],
];
const catalog = (version: string): FilamentCatalog =>
  filamentCatalogSchema.parse({
    source: "test",
    version,
    license: "CC-BY-SA-4.0",
    notice: "",
    attribution: "",
    url: "",
    brands: [["b", "Brand", null]],
    colors: [color(0)],
  });

const state: {
  bundled: FilamentCatalog | null;
  online: string;
  onlineCatalog: FilamentCatalog;
  versions: number;
  fetches: number;
  fail?: IntegrationError;
  invalid?: boolean;
} = { bundled: null, online: "", onlineCatalog: catalog("2026.12.20"), versions: 0, fetches: 0 };

const adapter: IntegrationAdapter = {
  id: "test",
  kind: "host",
  capabilities: [],
  configSchema: z.object({}),
  secretsSchema: z.object({}),
  bundledCatalog: () => state.bundled,
  create: () => ({
    test: async () => ({ ok: true }),
    filamentCatalog: {
      version: async () => {
        state.versions++;
        if (state.fail) throw state.fail;
        return state.online;
      },
      fetch: async () => {
        state.fetches++;
        if (state.invalid) return { nope: true } as unknown as FilamentCatalog;
        return state.onlineCatalog;
      },
    },
  }),
};

const log: FastifyBaseLogger = {
  warn() {},
  error() {},
  info() {},
  child: () => log,
} as unknown as FastifyBaseLogger;

let db: ReturnType<typeof openDb>;
let dataDir: string;
let id: string;
let syncer: ReturnType<typeof createSyncer>;
let copies: ReturnType<typeof createFilamentCopies>;

beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), "filament-copies-"));
  db = openDb(":memory:");
  state.bundled = catalog("2026.12.20");
  state.online = "2026.12.21";
  state.onlineCatalog = catalog("2026.12.21");
  state.versions = 0;
  state.fetches = 0;
  state.fail = undefined;
  state.invalid = undefined;
  syncer = createSyncer(db, [adapter], randomBytes(32), log, dataDir);
  id = db.insert(schema.integrations).values({ adapterId: "test" }).returning().get().id;
  copies = createFilamentCopies(db, dataDir, [adapter], syncer, log);
});

const file = (name: string) => join(dataDir, "filament-catalogs", name);

describe("the filament database's copy (Step 22)", () => {
  it("a newer online copy is downloaded, and a new store over the folder reads it back", async () => {
    expect(await copies.refresh(id)).toEqual({ changed: true });
    expect(copies.status(id)).toMatchObject({
      integrationId: id,
      version: "2026.12.21",
      from: "downloaded",
      colors: 1,
    });
    expect(existsSync(file(`${id}.json.gz`))).toBe(true);
    expect(JSON.parse(readFileSync(file(`${id}.state.json`), "utf8"))).toMatchObject({
      version: "2026.12.21",
    });
    const fresh = createFilamentCopies(db, dataDir, [adapter], syncer, log);
    expect(fresh.status(id)).toMatchObject({ version: "2026.12.21", from: "downloaded" });
  });

  it("the same version does not fetch", async () => {
    state.online = "2026.12.20";
    state.onlineCatalog = catalog("2026.12.20");
    expect(await copies.refresh(id)).toEqual({ changed: false });
    expect(state.fetches).toBe(0);
    expect(copies.status(id)).toMatchObject({ from: "bundled", version: "2026.12.20" });
    // The check counts: refreshIfDue waits a day before asking again.
    expect(copies.status(id).checkedAt).not.toBeNull();
    expect(await copies.refreshIfDue(id)).toEqual({ changed: false });
    expect(state.versions).toBe(1);
  });

  it("a version read that fails keeps the bundled copy", async () => {
    state.fail = new IntegrationError("unreachable");
    expect(await copies.refresh(id)).toEqual({ changed: false, error: "unreachable" });
    expect(copies.status(id)).toMatchObject({ from: "bundled", version: "2026.12.20" });
    expect(state.fetches).toBe(0);
  });

  it("an invalid file is kept out, and the copy stays", async () => {
    state.invalid = true;
    const res = await copies.refresh(id);
    expect(res.changed).toBe(false);
    expect(res.error).toBe("api_changed");
    expect(copies.status(id)).toMatchObject({ from: "bundled", version: "2026.12.20" });
    expect(existsSync(file(`${id}.json.gz`))).toBe(false);
  });

  it("two refreshes at once fetch once", async () => {
    const [a, b] = await Promise.all([copies.refresh(id), copies.refresh(id)]);
    expect(state.fetches).toBe(1);
    expect(a).toEqual({ changed: true });
    expect(b).toEqual({ changed: true });
  });

  it("refreshIfDue checks once a day", async () => {
    await copies.refreshIfDue(id);
    expect(state.versions).toBe(1);
    expect(await copies.refreshIfDue(id)).toEqual({ changed: false });
    expect(state.versions).toBe(1);
  });

  it("a newer shipped copy wins over the download, which stays", async () => {
    state.bundled = null;
    state.online = "2026.12.20";
    state.onlineCatalog = catalog("2026.12.20");
    expect(await copies.refresh(id)).toEqual({ changed: true });
    expect(copies.status(id)).toMatchObject({ from: "downloaded", version: "2026.12.20" });
    state.bundled = catalog("2026.12.21");
    const fresh = createFilamentCopies(db, dataDir, [adapter], syncer, log);
    expect(fresh.status(id)).toMatchObject({ version: "2026.12.21", from: "bundled" });
    expect(existsSync(file(`${id}.json.gz`))).toBe(true);
  });

  it("drop removes both files and the memory copy", async () => {
    await copies.refresh(id);
    copies.drop(id);
    expect(existsSync(file(`${id}.json.gz`))).toBe(false);
    expect(existsSync(file(`${id}.state.json`))).toBe(false);
    expect(copies.status(id)).toMatchObject({ from: "bundled", version: "2026.12.20" });
  });
});
