import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUILT_IN_ROLE_IDS,
  type FilamentCatalog,
  filamentCatalogSchema,
  type IntegrationAdapter,
  type RoleBuiltIn,
  type SpoolBatchResult,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "./app.ts";
import { filamentBrandIdFor, filamentMaterialIdFor } from "./lib/catalog.ts";
import { hashPassword } from "./lib/password.ts";

// Several spools at once (Step 23b): one request, one transaction. The database is a test adapter
// with a shipped catalog, as scanLookup.test.ts has it.

const PW = "password123";
const GTIN = "06977252400022";

type Color = FilamentCatalog["colors"][number];
const databaseColor: Color = [
  0,
  "PLA",
  "pla",
  "Basic",
  "basic",
  "Plum",
  "plum",
  "#950051",
  [[GTIN, "11204", 1000, 0]],
];

const catalog: FilamentCatalog = filamentCatalogSchema.parse({
  source: "test",
  version: "2026.12.20",
  license: "",
  notice: "",
  attribution: "",
  url: "",
  brands: [["b", "Bambu Lab", null]],
  colors: [databaseColor],
});

const adapter: IntegrationAdapter = {
  id: "test",
  kind: "host",
  capabilities: [],
  configSchema: z.object({}),
  secretsSchema: z.object({}),
  bundledCatalog: () => catalog,
  create: () => ({
    test: async () => ({ ok: true }),
    filamentCatalog: { version: async () => catalog.version, fetch: async () => catalog },
  }),
};

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let hash: string;
let integrationId: string;

beforeAll(async () => {
  hash = await hashPassword(PW);
});
beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db, false, mkdtempSync(join(tmpdir(), "spool-batch-")), {
    adapters: [adapter],
  });
  integrationId = db
    .insert(schema.integrations)
    .values({ adapterId: "test", enabled: true })
    .returning()
    .get().id;
});

/** A Catalog color of Prusament PLA Galaxy, made straight in the database. */
function galaxy() {
  const material = filamentMaterialIdFor(db, "PLA");
  const brand = filamentBrandIdFor(db, "Prusament");
  const name = db
    .insert(schema.filamentNames)
    .values({ brandId: brand, materialId: material, name: "Galaxy" })
    .returning()
    .get();
  const color = db
    .insert(schema.filamentColors)
    .values({ nameId: name.id, colorName: "Purple", colorHex: "#6a1b9a" })
    .returning()
    .get();
  return { brand, material, name, color };
}

const counts = () => ({
  spools: db.select().from(schema.spools).all().length,
  entries: db.select().from(schema.spoolWeightEntries).all().length,
  brands: db.select().from(schema.filamentBrands).all().length,
  materials: db.select().from(schema.filamentMaterials).all().length,
  names: db.select().from(schema.filamentNames).all().length,
  colors: db.select().from(schema.filamentColors).all().length,
  codes: db.select().from(schema.filamentCodes).all().length,
});

const databaseLine = (quantity: number, extra = {}) => ({
  quantity,
  source: {
    database: {
      integrationId,
      brand: "Bambu Lab",
      material: "PLA",
      name: "Basic",
      colorName: "Plum",
    },
  },
  ...extra,
});

type Cookie = string | undefined;
const post = (body: unknown, cookie?: Cookie) =>
  app.inject({
    method: "POST",
    url: "/api/filament/spools/batch",
    payload: body as Record<string, unknown>,
    headers: cookie ? { cookie } : {},
  });

describe("POST /api/filament/spools/batch (Step 23b)", () => {
  it("saves every line in one go: numbers, opening weights, shared fields and the database color", async () => {
    const { color } = galaxy();
    const res = await post({
      purchasedAt: "2026-12-01T00:00:00.000Z",
      pricePaid: 2199,
      location: "Shelf 2",
      lines: [
        {
          quantity: 3,
          code: { kind: "gtin", code: "6977252427500" },
          source: { colorId: color.id },
        },
        databaseLine(2),
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json() as SpoolBatchResult;
    expect(body.spools).toHaveLength(5);
    expect(body).toMatchObject({ colorsCreated: 1, codesAdded: 1, colorsUpdated: 0 });

    const numbers = body.spools.map((s) => s.number);
    expect(numbers).toEqual([1, 2, 3, 4, 5]);
    for (const s of body.spools)
      expect(s).toMatchObject({
        initialGrams: 1000,
        remainingGrams: 1000,
        purchasedAt: "2026-12-01T00:00:00.000Z",
        pricePaid: 2199,
        location: "Shelf 2",
      });
    expect(body.spools.slice(0, 3).map((s) => s.colorId)).toEqual([color.id, color.id, color.id]);
    expect(body.spools[0]).toMatchObject({
      brand: "Prusament",
      material: "PLA",
      name: "Galaxy",
      colorName: "Purple",
      colorHex: "#6a1b9a",
    });
    const entries = db.select().from(schema.spoolWeightEntries).all();
    expect(entries).toHaveLength(5);
    expect(entries.every((e) => e.deltaGrams === 1000 && e.remainingAfter === 1000)).toBe(true);

    // The scanned code is on the Catalog color now.
    expect(
      db
        .select()
        .from(schema.filamentCodes)
        .where(eq(schema.filamentCodes.colorId, color.id))
        .all(),
    ).toMatchObject([{ kind: "gtin", code: "06977252427500" }]);

    // The database's color was made as a sync would: brand, material, name, color and its codes.
    const made = db
      .select()
      .from(schema.filamentColors)
      .where(eq(schema.filamentColors.colorName, "Plum"))
      .get();
    expect(made).toBeTruthy();
    expect(body.spools[3]?.colorId).toBe(made?.id);
    expect(body.spools[3]).toMatchObject({ brand: "Bambu Lab", name: "Basic", colorName: "Plum" });
    const codes = db
      .select()
      .from(schema.filamentCodes)
      .where(eq(schema.filamentCodes.colorId, made?.id ?? ""))
      .all();
    expect(codes.map((c) => `${c.kind}:${c.code}`).sort()).toEqual([
      `article:11204`,
      `gtin:${GTIN}`,
    ]);
  });

  it("a line's own price and purchased date win over the batch's; null means none", async () => {
    const { color } = galaxy();
    const res = await post({
      purchasedAt: "2026-12-01T00:00:00.000Z",
      pricePaid: 2199,
      lines: [
        { quantity: 2, source: { colorId: color.id } },
        {
          quantity: 1,
          pricePaid: 1850,
          purchasedAt: "2026-12-20T00:00:00.000Z",
          source: { colorId: color.id },
        },
        { quantity: 1, pricePaid: null, purchasedAt: null, source: { colorId: color.id } },
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json() as SpoolBatchResult;
    expect(body.spools).toHaveLength(4);
    for (const s of body.spools.slice(0, 2))
      expect(s).toMatchObject({ pricePaid: 2199, purchasedAt: "2026-12-01T00:00:00.000Z" });
    expect(body.spools[2]).toMatchObject({
      pricePaid: 1850,
      purchasedAt: "2026-12-20T00:00:00.000Z",
    });
    expect(body.spools[3]).toMatchObject({ pricePaid: null, purchasedAt: null });

    const negative = await post({
      lines: [{ quantity: 1, pricePaid: -1, source: { colorId: color.id } }],
    });
    expect(negative.statusCode).toBe(400);
    expect(db.select().from(schema.spools).all()).toHaveLength(4);
  });

  it("a suggested line stamps suggestedAt on the code it adds; PATCH sets it on a saved code", async () => {
    const { color } = galaxy();
    const res = await post({
      lines: [
        {
          quantity: 1,
          code: { kind: "gtin", code: "6977252427500" },
          suggested: true,
          source: { colorId: color.id },
        },
        { quantity: 1, code: { kind: "gtin", code: GTIN }, source: { colorId: color.id } },
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const rows = db
      .select()
      .from(schema.filamentCodes)
      .where(eq(schema.filamentCodes.colorId, color.id))
      .all();
    expect(rows.find((r) => r.code === "06977252427500")?.suggestedAt).toBeTruthy();
    expect(rows.find((r) => r.code === GTIN)?.suggestedAt).toBeNull();

    const plain = rows.find((r) => r.code === GTIN);
    const patch = await app.inject({
      method: "PATCH",
      url: `/api/filament-codes/${plain?.id}`,
      payload: { suggestedAt: "2026-12-23T00:00:00.000Z" },
    });
    expect(patch.statusCode, patch.body).toBe(200);
    expect(patch.json()).toMatchObject({ suggestedAt: "2026-12-23T00:00:00.000Z" });
  });

  it("a scanned code the color already has is not added twice; a bad code refuses the batch", async () => {
    const { color } = galaxy();
    db.insert(schema.filamentCodes)
      .values({ colorId: color.id, kind: "gtin", code: "06977252427500" })
      .run();
    const same = await post({
      lines: [
        {
          quantity: 1,
          code: { kind: "gtin", code: "6977252427500" },
          source: { colorId: color.id },
        },
      ],
    });
    expect(same.statusCode, same.body).toBe(201);
    expect(same.json()).toMatchObject({ codesAdded: 0 });

    const before = counts();
    const bad = await post({
      lines: [
        {
          quantity: 1,
          code: { kind: "gtin", code: "6977252427501" },
          source: { colorId: color.id },
        },
      ],
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("invalid_code");
    expect(counts()).toEqual(before);
  });

  it("an unknown color after a good line saves nothing: no spool, color or code", async () => {
    const { color } = galaxy();
    const before = counts();
    const res = await post({
      lines: [
        databaseLine(2),
        {
          quantity: 1,
          code: { kind: "gtin", code: "6977252427500" },
          source: { colorId: color.id },
        },
        { quantity: 1, source: { colorId: randomUUID() } },
      ],
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("invalid_reference");
    expect(counts()).toEqual(before);
  });

  it("initialGrams null keeps the weight unknown: no ledger entry", async () => {
    const { color } = galaxy();
    const res = await post({
      lines: [{ quantity: 2, source: { colorId: color.id }, spool: { initialGrams: null } }],
    });
    expect(res.statusCode, res.body).toBe(201);
    const { spools } = res.json() as SpoolBatchResult;
    expect(spools.map((s) => [s.initialGrams, s.remainingGrams])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(counts().entries).toBe(0);
  });

  it("a `none` line makes spools from its own fields, with no color and no code", async () => {
    const material = filamentMaterialIdFor(db, "PETG");
    const res = await post({
      lines: [
        {
          quantity: 1,
          code: { kind: "gtin", code: "6977252427500" },
          source: { none: true },
          spool: { materialId: material, name: "Basic", colorName: "Red", colorHex: "#ff0000" },
        },
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const { spools } = res.json() as SpoolBatchResult;
    expect(spools[0]).toMatchObject({ colorId: null, colorName: "Red", colorHex: "#ff0000" });
    expect(counts().codes).toBe(0);

    const noMaterial = await post({ lines: [{ quantity: 1, source: { none: true } }] });
    expect(noMaterial.statusCode).toBe(400);
  });

  it("saveToCatalog keeps an imported color's color name (the next sync finds it by it), saves its hex", async () => {
    await post({ lines: [databaseLine(1)] });
    const res = await post({
      lines: [
        databaseLine(1, {
          saveToCatalog: true,
          spool: { colorName: "Aubergine", colorHex: "#5a0030" },
        }),
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json() as SpoolBatchResult;
    expect(body).toMatchObject({ colorsCreated: 0, colorsUpdated: 1 });
    expect(body.spools[0]).toMatchObject({ colorName: "Aubergine", colorHex: "#5a0030" });
    expect(
      db
        .select()
        .from(schema.filamentColors)
        .where(eq(schema.filamentColors.id, body.spools[0]?.colorId ?? ""))
        .get(),
    ).toMatchObject({ colorName: "Plum", colorHex: "#5a0030" });

    // A synced Catalog color (it has a snapshot), reached by its id: the same.
    const { color } = galaxy();
    db.insert(schema.importSnapshots)
      .values({ integrationId, entity: "filamentColors", rowId: color.id, values: {} })
      .run();
    const synced = await post({
      lines: [
        {
          quantity: 1,
          saveToCatalog: true,
          source: { colorId: color.id },
          spool: { colorName: "Violet", colorHex: "#7b1fa2" },
        },
      ],
    });
    expect(synced.statusCode, synced.body).toBe(201);
    expect(
      db.select().from(schema.filamentColors).where(eq(schema.filamentColors.id, color.id)).get(),
    ).toMatchObject({ colorName: "Purple", colorHex: "#7b1fa2" });
  });

  describe("rights", () => {
    const userApp = async (role: RoleBuiltIn) => {
      const u = db
        .insert(schema.users)
        .values({
          email: `${role}@x.io`,
          displayName: role,
          roleId: BUILT_IN_ROLE_IDS[role],
          passwordHash: hash,
        })
        .returning()
        .get();
      const res = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { email: u.email, password: PW },
      });
      return String(res.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    };

    it("an Editor saves a database line and adds a code, but makes nothing by hand", async () => {
      const { color, brand, material } = galaxy();
      // The first user turns the accounts on.
      const admin = await userApp("admin");
      const editor = await userApp("editor");
      const before = counts();

      const manual = (extra: Record<string, unknown>) => ({
        quantity: 1,
        source: {
          manual: { name: "Galaxy", colorName: "Purple", colorHex: "#6a1b9a", ...extra },
        },
      });

      // A new brand: refused, and the line before it is not kept.
      const newBrand = await post(
        { lines: [databaseLine(1), manual({ brandName: "Acme", materialId: material })] },
        editor,
      );
      expect(newBrand.statusCode).toBe(403);
      expect(newBrand.json().error.code).toBe("catalog_manage_needed");
      expect(counts()).toEqual(before);

      // Existing brand and material, a new color: refused too.
      const newColor = await post(
        { lines: [manual({ brandId: brand, materialId: material, colorName: "Teal" })] },
        editor,
      );
      expect(newColor.statusCode).toBe(403);
      expect(counts()).toEqual(before);

      // A database line passes (it is filament write), with `saveToCatalog` ignored.
      const ok = await post(
        {
          lines: [
            databaseLine(1),
            {
              quantity: 1,
              code: { kind: "article", code: "gal 1" },
              saveToCatalog: true,
              source: { colorId: color.id },
              spool: { colorHex: "#00ff00" },
            },
            // Everything it names exists: only the color is found, nothing is made.
            manual({ brandId: brand, materialId: material }),
          ],
        },
        editor,
      );
      expect(ok.statusCode, ok.body).toBe(201);
      const body = ok.json() as SpoolBatchResult;
      expect(body).toMatchObject({ colorsCreated: 1, codesAdded: 1, colorsUpdated: 0 });
      expect(body.spools[1]).toMatchObject({ colorHex: "#00ff00" });
      expect(
        db.select().from(schema.filamentColors).where(eq(schema.filamentColors.id, color.id)).get(),
      ).toMatchObject({ colorHex: "#6a1b9a" });
      expect(
        db
          .select()
          .from(schema.filamentCodes)
          .where(eq(schema.filamentCodes.colorId, color.id))
          .all(),
      ).toMatchObject([{ kind: "article", code: "GAL1" }]);
      expect(admin).toBeTruthy();
    });

    it("an Admin makes a brand, a name and a color by hand, and saves a changed color to the Catalog", async () => {
      const { color } = galaxy();
      const admin = await userApp("admin");
      const material = filamentMaterialIdFor(db, "PLA");
      const res = await post(
        {
          lines: [
            {
              quantity: 2,
              source: {
                manual: {
                  brandName: "Acme",
                  materialId: material,
                  name: "Silk",
                  colorName: "Gold",
                  colorHex: "#ffd700",
                },
              },
            },
            {
              quantity: 1,
              saveToCatalog: true,
              source: { colorId: color.id },
              spool: { colorName: "Violet", colorHex: "#7b1fa2" },
            },
          ],
        },
        admin,
      );
      expect(res.statusCode, res.body).toBe(201);
      const body = res.json() as SpoolBatchResult;
      expect(body).toMatchObject({ colorsCreated: 1, colorsUpdated: 1 });
      expect(body.spools[0]).toMatchObject({ brand: "Acme", name: "Silk", colorName: "Gold" });
      expect(
        db.select().from(schema.filamentBrands).where(eq(schema.filamentBrands.name, "Acme")).get(),
      ).toBeTruthy();
      expect(
        db.select().from(schema.filamentColors).where(eq(schema.filamentColors.id, color.id)).get(),
      ).toMatchObject({ colorName: "Violet", colorHex: "#7b1fa2" });
    });

    it("a Viewer may not save a batch", async () => {
      const { color } = galaxy();
      await userApp("admin");
      const viewer = await userApp("viewer");
      const res = await post({ lines: [{ quantity: 1, source: { colorId: color.id } }] }, viewer);
      expect(res.statusCode).toBe(403);
    });
  });
});
