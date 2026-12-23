import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type FilamentCatalog,
  filamentCatalogSchema,
  type IntegrationAdapter,
  IntegrationError,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { buildApp } from "./app.ts";

// A filament database's four Catalog lines (6.8.0 Step 22c): a test adapter with a shipped catalog
// (as filamentCopy.test.ts has, inline), so the server never talks to OFD by name.

const catalog: FilamentCatalog = filamentCatalogSchema.parse({
  source: "test",
  version: "2026.12.20",
  license: "CC-BY-SA-4.0",
  notice: "",
  attribution: "",
  url: "",
  brands: [
    ["bambu-lab", "Bambu Lab", "https://logos.test/bambu.png"],
    ["other", "Other Brand", "https://logos.test/other.svg"],
  ],
  colors: [
    [
      0,
      "PLA",
      "pla",
      "PLA Matte",
      "pla-matte",
      "Matte Plum",
      "matte-plum",
      "#950051",
      [["00012345678905", "11204", 1000, 0]],
    ],
    [0, "PA6", "pa6", "PA6-CF", "pa6-cf", "Black", "black", "#000000", []],
    [1, "PLA", "pla", "PLA Basic", "pla-basic", "White", "white", "#ffffff", []],
  ],
});

const state = { versions: 0, fail: false };

const adapter: IntegrationAdapter = {
  id: "testdb",
  kind: "host",
  capabilities: ["filamentBrands", "filamentMaterials", "filamentNames", "filamentColors"],
  configSchema: z.object({}),
  secretsSchema: z.object({}),
  bundledCatalog: () => catalog,
  create: () => ({
    test: async () => ({ ok: true }),
    filamentCatalog: {
      version: async () => {
        state.versions++;
        if (state.fail) throw new IntegrationError("unreachable");
        return catalog.version;
      },
      fetch: async () => catalog,
    },
  }),
};

/** The logo server: a PNG, a 404, and a count of what was asked. */
const asked: string[] = [];
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
let logoStatus = 200;

type App = Awaited<ReturnType<typeof buildApp>>;
let app: App;
let db: ReturnType<typeof openDb>;
let dataDir: string;
let id: string;
let bambu: string;

beforeEach(async () => {
  state.versions = 0;
  state.fail = false;
  asked.length = 0;
  logoStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      asked.push(String(url));
      return logoStatus === 200
        ? new Response(PNG, { headers: { "content-type": "image/png" } })
        : new Response("no", { status: logoStatus });
    }),
  );
  db = openDb(":memory:");
  dataDir = mkdtempSync(join(tmpdir(), "ofd-sync-"));
  app = await buildApp(db, false, dataDir, { adapters: [adapter] });
  bambu = db.insert(schema.filamentBrands).values({ name: "Bambu Lab" }).returning().get().id;
  db.insert(schema.filamentMaterials).values({ name: "PA6-CF" }).run();
  const res = await app.inject({
    method: "POST",
    url: "/api/integrations",
    payload: { adapterId: "testdb", config: {}, secrets: {} },
  });
  expect(res.statusCode).toBe(201);
  id = res.json().id;
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await app?.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const sync = async (type: string) => {
  const res = await app.inject({
    method: "POST",
    url: `/api/integrations/${id}/sync`,
    payload: { type },
  });
  expect(res.statusCode).toBe(200);
  return res.json() as { status: string; created: number; errorCode: string | null };
};

/** Every color as "Brand / Material / Name / Color". */
const colors = () =>
  db
    .select({
      brand: schema.filamentBrands.name,
      material: schema.filamentMaterials.name,
      name: schema.filamentNames.name,
      color: schema.filamentColors.colorName,
    })
    .from(schema.filamentColors)
    .innerJoin(schema.filamentNames, eq(schema.filamentColors.nameId, schema.filamentNames.id))
    .innerJoin(
      schema.filamentMaterials,
      eq(schema.filamentNames.materialId, schema.filamentMaterials.id),
    )
    .leftJoin(schema.filamentBrands, eq(schema.filamentNames.brandId, schema.filamentBrands.id))
    .all()
    .map((c) => [c.brand, c.material, c.name, c.color].join(" / "))
    .sort();

const plum = () =>
  db
    .select()
    .from(schema.filamentColors)
    .where(eq(schema.filamentColors.colorName, "Matte Plum"))
    .get();

const brandRow = (name: string) =>
  db.select().from(schema.filamentBrands).where(eq(schema.filamentBrands.name, name)).get();

describe("a filament database's Catalog lines (6.8.0 Step 22c)", () => {
  it("its four lines default to only the brands you have", async () => {
    const res = await app.inject({ method: "GET", url: "/api/integrations" });
    const policies = (res.json() as { id: string; policies: { type: string; scope: string }[] }[])
      .find((i) => i.id === id)
      ?.policies.map((p) => `${p.type} ${p.scope}`);
    expect(policies).toEqual([
      "filamentBrands imported",
      "filamentMaterials imported",
      "filamentNames imported",
      "filamentColors imported",
    ]);
  });

  it("a colors run adds only your brands' names and colors, with codes, PA6-CF under its material", async () => {
    const run = await sync("filamentColors");
    expect(run.status).toBe("ok");
    expect(colors()).toEqual([
      "Bambu Lab / PA6-CF / PA6-CF / Black",
      "Bambu Lab / PLA / PLA Matte / Matte Plum",
    ]);
    const codes = db
      .select({ kind: schema.filamentCodes.kind, code: schema.filamentCodes.code })
      .from(schema.filamentCodes)
      .where(eq(schema.filamentCodes.colorId, plum()?.id ?? ""))
      .all()
      .map((c) => `${c.kind} ${c.code}`)
      .sort();
    expect(codes).toEqual(["article 11204", "gtin 00012345678905"]);
    expect(brandRow("Other Brand")).toBeUndefined();

    // A second run: nothing new.
    expect((await sync("filamentColors")).created).toBe(0);
    expect(colors()).toHaveLength(2);
  });

  it("your edit of a color is kept, its locked name refused, and a deleted color stays away", async () => {
    await sync("filamentColors");
    const colorId = plum()?.id ?? "";
    // The next import finds an imported color by its name: that can't change.
    const renamed = await app.inject({
      method: "PATCH",
      url: `/api/filament-colors/${colorId}`,
      payload: { colorName: "Plum" },
    });
    expect(renamed.statusCode).toBe(409);
    const edited = await app.inject({
      method: "PATCH",
      url: `/api/filament-colors/${colorId}`,
      payload: { colorHex: "#123456" },
    });
    expect(edited.statusCode).toBe(200);
    await sync("filamentColors");
    expect(plum()?.colorHex).toBe("#123456");

    const black = db
      .select()
      .from(schema.filamentColors)
      .where(eq(schema.filamentColors.colorName, "Black"))
      .get();
    const gone = await app.inject({ method: "DELETE", url: `/api/filament-colors/${black?.id}` });
    expect(gone.statusCode).toBe(204);
    expect((await sync("filamentColors")).created).toBe(0);
    expect(colors()).toEqual(["Bambu Lab / PLA / PLA Matte / Matte Plum"]);
  });

  it("Choose brands lists every brand and adds Other Brand with its material, name and color", async () => {
    const list = await app.inject({ method: "GET", url: `/api/import/catalog/${id}` });
    expect(list.json()).toEqual({
      brands: [],
      filamentBrands: [
        { name: "Bambu Lab", have: true },
        { name: "Other Brand", have: false },
      ],
    });
    const pick = await app.inject({
      method: "POST",
      url: `/api/import/catalog/${id}`,
      payload: { brands: [], filamentBrands: ["Other Brand"] },
    });
    expect(pick.statusCode).toBe(200);
    expect(brandRow("Other Brand")).toBeDefined();
    expect(colors()).toEqual(["Other Brand / PLA / PLA Basic / White"]);
    const materials = db
      .select({ name: schema.filamentMaterials.name })
      .from(schema.filamentMaterials)
      .all()
      .map((m) => m.name)
      .sort();
    // Only the picked brand's materials: not Bambu Lab's (PA6-CF was there already).
    expect(materials).toEqual(["PA6-CF", "PLA"]);
    // An SVG logo is never fetched.
    expect(asked.some((u) => u.endsWith(".svg"))).toBe(false);
    expect(brandRow("Other Brand")?.logoPath).toBeNull();
  });

  it("a brand without a logo gets the database's one; yours is kept; one you removed stays removed", async () => {
    expect((await sync("filamentBrands")).status).toBe("ok");
    const path = `filament-brands/${bambu}.png`;
    expect(brandRow("Bambu Lab")?.logoPath).toBe(path);
    expect(existsSync(join(dataDir, path))).toBe(true);
    expect(asked).toEqual(["https://logos.test/bambu.png"]);

    // Removed by hand: the next run doesn't fetch it again.
    const removed = await app.inject({
      method: "DELETE",
      url: `/api/filament-brands/${bambu}/logo`,
    });
    expect(removed.statusCode).toBe(204);
    await sync("filamentBrands");
    await sync("filamentBrands");
    expect(brandRow("Bambu Lab")?.logoPath).toBeNull();
    expect(asked).toHaveLength(1);
  });

  it("a logo you uploaded is never replaced", async () => {
    db.update(schema.filamentBrands)
      .set({ logoPath: "filament-brands/mine.webp" })
      .where(eq(schema.filamentBrands.id, bambu))
      .run();
    await sync("filamentBrands");
    expect(brandRow("Bambu Lab")?.logoPath).toBe("filament-brands/mine.webp");
    expect(asked).toEqual([]);
  });

  it("a logo that answers 404 leaves the run ok", async () => {
    logoStatus = 404;
    const run = await sync("filamentBrands");
    expect(run.status).toBe("ok");
    expect(brandRow("Bambu Lab")?.logoPath).toBeNull();
  });

  it("each run refreshes the copy once, and a failing refresh doesn't fail the run", async () => {
    await sync("filamentNames");
    expect(state.versions).toBe(1);
    state.fail = true;
    const run = await sync("filamentColors");
    expect(run.status).toBe("ok");
    expect(state.versions).toBe(2);
    expect(colors()).toHaveLength(2);
  });
});
