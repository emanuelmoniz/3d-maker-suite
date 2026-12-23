import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  effectiveRights,
  type FilamentCatalog,
  filamentCatalogSchema,
  type IntegrationAdapter,
  IntegrationError,
  type ScanLookup,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "./app.ts";
import { can } from "./lib/auth.ts";
import { filamentBrandIdFor, filamentMaterialIdFor } from "./lib/catalog.ts";

// The scan's lookup (Step 23): a test adapter with a shipped catalog and a fake online one (as
// filamentCopy.test.ts is), so the server never talks to a database by name.

type Color = FilamentCatalog["colors"][number];
const color = (
  brandIdx: number,
  name: string,
  colorName: string,
  hex: string,
  sizes: Color[8],
): Color => [
  brandIdx,
  "PLA",
  "pla",
  name,
  name.toLowerCase(),
  colorName,
  colorName.toLowerCase(),
  hex,
  sizes,
];
const gtinColor = (gtin: string): Color =>
  color(0, "Basic", "Plum", "#950051", [[gtin, null, 1000, 0]]);
const articleColor = (article: string): Color =>
  color(0, "Basic", "Plum", "#950051", [[null, article, 1000, 0]]);

const catalogOf = (version: string, colors: Color[]): FilamentCatalog =>
  filamentCatalogSchema.parse({
    source: "test",
    version,
    license: "",
    notice: "",
    attribution: "",
    url: "",
    brands: [["b", "Brand", null]],
    colors,
  });

const state: {
  bundled: FilamentCatalog | null;
  online: string;
  onlineCatalog: FilamentCatalog | null;
  versions: number;
  fetches: number;
  fail?: IntegrationError;
} = { bundled: null, online: "", onlineCatalog: null, versions: 0, fetches: 0 };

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
        return state.onlineCatalog as FilamentCatalog;
      },
    },
  }),
};

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dataDir: string;

beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "scan-lookup-"));
  db = openDb(":memory:");
  state.bundled = catalogOf("2026.12.20", [gtinColor("00012345678905")]);
  state.online = "2026.12.20";
  state.onlineCatalog = state.bundled;
  state.versions = 0;
  state.fetches = 0;
  state.fail = undefined;
  app = await buildApp(db, false, dataDir, { adapters: [adapter] });
});

const seedIntegration = (enabled: boolean) =>
  db.insert(schema.integrations).values({ adapterId: "test", enabled }).returning().get().id;

const brand = (name: string) => filamentBrandIdFor(db, name);
const material = (name: string) => filamentMaterialIdFor(db, name);
const nameRow = (brandId: string | null, materialId: string, name: string) =>
  db.insert(schema.filamentNames).values({ brandId, materialId, name }).returning().get();
const colorRow = (nameId: string, colorName: string, colorHex: string) =>
  db.insert(schema.filamentColors).values({ nameId, colorName, colorHex }).returning().get();
const codeRow = (
  colorId: string,
  kind: "gtin" | "article" | "other",
  code: string,
  grams: number | null,
  refill: boolean,
) =>
  db.insert(schema.filamentCodes).values({ colorId, kind, code, grams, refill }).returning().get();

const lookup = async (query: string) => {
  const res = await app.inject({ method: "GET", url: `/api/filament/scan/lookup?${query}` });
  return { status: res.statusCode, body: res.json() as ScanLookup };
};

describe("the scan's lookup (Step 23)", () => {
  it("a code on a Catalog color is found there, and the database is not read", async () => {
    seedIntegration(true);
    const b = brand("Prusament");
    const m = material("PLA");
    const n = nameRow(b, m, "Galaxy");
    const c = colorRow(n.id, "Purple", "#950051");
    codeRow(c.id, "gtin", "06977252427500", 1000, false);
    const { status, body } = await lookup("code=6977252427500");
    expect(status).toBe(200);
    expect(body.catalog).toHaveLength(1);
    expect(body.catalog[0]).toMatchObject({
      colorId: c.id,
      brand: "Prusament",
      material: "PLA",
      name: "Galaxy",
      colorName: "Purple",
      colorHex: "#950051",
      grams: 1000,
      refill: false,
    });
    expect(body.database).toEqual([]);
    expect(body.checkedOnline).toBe(false);
    expect(state.versions).toBe(0);
    expect(state.fetches).toBe(0);
  });

  it("a code nowhere is empty, asks for a newer copy once, and not again the same day", async () => {
    seedIntegration(true);
    state.bundled = catalogOf("2026.12.20", [gtinColor("00012345678905")]);
    state.online = "2026.12.21";
    state.onlineCatalog = catalogOf("2026.12.21", [gtinColor("00012345678905")]);
    const { body } = await lookup("code=6977252427500");
    expect(body.catalog).toEqual([]);
    expect(body.database).toEqual([]);
    expect(body.checkedOnline).toBe(true);
    expect(state.versions).toBe(1);
    expect(state.fetches).toBe(1);
    const again = await lookup("code=6977252427500");
    expect(again.body.checkedOnline).toBe(false);
    expect(state.versions).toBe(1);
  });

  it("a newer copy that holds the code is found after the refresh", async () => {
    const id = seedIntegration(true);
    state.bundled = catalogOf("2026.12.20", [gtinColor("00012345678905")]);
    state.online = "2026.12.21";
    // The copy stores the barcode as `parseCode` gives it: padded to 14 digits.
    state.onlineCatalog = catalogOf("2026.12.21", [gtinColor("06977252427500")]);
    const { body } = await lookup("code=6977252427500");
    expect(body.catalog).toEqual([]);
    expect(body.checkedOnline).toBe(true);
    expect(body.database).toHaveLength(1);
    expect(body.database[0]).toMatchObject({
      integrationId: id,
      codes: { gtin: ["06977252427500"] },
    });
  });

  it("a brand and article code resolve to the database's color with the Catalog's ids", async () => {
    seedIntegration(true);
    const bambuId = brand("Bambu Lab");
    const plaId = material("PLA");
    state.bundled = filamentCatalogSchema.parse({
      source: "test",
      version: "2026.12.20",
      license: "",
      notice: "",
      attribution: "",
      url: "",
      brands: [["bambu", "Bambu Lab", null]],
      colors: [articleColor("11204")],
    });
    const { body } = await lookup(`brand=${encodeURIComponent("Bambu Lab")}&article=11204`);
    expect(body.parsed).toEqual({ kind: "article", code: "11204" });
    expect(body.database).toHaveLength(1);
    const hit = body.database[0];
    expect(hit).toMatchObject({
      brand: "Bambu Lab",
      material: "PLA",
      name: "Basic",
      colorName: "Plum",
      colorHex: "#950051",
      grams: 1000,
      refill: false,
      slugs: { brand: "bambu", material: "pla", name: "basic", color: "plum" },
      codes: { gtin: [], articles: ["11204"] },
    });
    expect(hit?.brandId).toBe(bambuId);
    expect(hit?.materialId).toBe(plaId);
    expect(hit?.colorId).toBeNull();
  });

  it("a brand and article code on a Catalog color is found there, for that brand only", async () => {
    const m = material("PLA");
    const bambu = colorRow(nameRow(brand("Bambu Lab"), m, "Basic").id, "Plum", "#950051");
    const other = colorRow(nameRow(brand("Other"), m, "Basic").id, "Plum", "#950051");
    codeRow(bambu.id, "article", "11204", 1000, false);
    codeRow(other.id, "article", "11204", 1000, false);
    const { body } = await lookup("brand=bambu%20lab&article=11204");
    expect(body.catalog.map((h) => h.colorId)).toEqual([bambu.id]);
    expect(body.database).toEqual([]);
  });

  it("a code on two colors answers two hits", async () => {
    const b = brand("Prusament");
    const m = material("PLA");
    const n = nameRow(b, m, "Galaxy");
    const c1 = colorRow(n.id, "Purple", "#950051");
    const c2 = colorRow(n.id, "Blue", "#0000ff");
    codeRow(c1.id, "gtin", "06977252427500", 1000, false);
    codeRow(c2.id, "gtin", "06977252427500", 1000, false);
    const { body } = await lookup("code=6977252427500");
    expect(body.catalog).toHaveLength(2);
    expect(body.catalog.map((h) => h.colorId)).toEqual([c1.id, c2.id]);
  });

  it("a disabled integration is not read and hasDatabase is false", async () => {
    seedIntegration(false);
    const { body } = await lookup("code=6977252427500");
    expect(body.hasDatabase).toBe(false);
    expect(body.database).toEqual([]);
    expect(state.versions).toBe(0);
  });

  it("an offline refresh answers empty without an error", async () => {
    seedIntegration(true);
    state.bundled = catalogOf("2026.12.20", [gtinColor("00012345678905")]);
    state.online = "2026.12.21";
    state.onlineCatalog = catalogOf("2026.12.21", [gtinColor("00012345678905")]);
    state.fail = new IntegrationError("unreachable");
    const { status, body } = await lookup("code=6977252427500");
    expect(status).toBe(200);
    expect(body.catalog).toEqual([]);
    expect(body.database).toEqual([]);
    expect(body.checkedOnline).toBe(true);
  });

  it("an invalid code answers parsed invalid and empty lists", async () => {
    seedIntegration(true);
    const { body } = await lookup("code=12345678");
    expect(body.parsed).toEqual({ kind: "invalid" });
    expect(body.catalog).toEqual([]);
    expect(body.database).toEqual([]);
  });

  it("a text code saved by hand is found in the Catalog", async () => {
    const b = brand("Prusament");
    const m = material("PLA");
    const n = nameRow(b, m, "Galaxy");
    const c = colorRow(n.id, "Purple", "#950051");
    codeRow(c.id, "other", "A01-R3-1.75-1000-SPLFREE", null, false);
    const { body } = await lookup("code=A01-R3-1.75-1000-SPLFREE");
    expect(body.parsed).toEqual({ kind: "other", code: "A01-R3-1.75-1000-SPLFREE" });
    expect(body.catalog).toHaveLength(1);
    expect(body.catalog[0]).toMatchObject({ colorId: c.id, grams: null, refill: false });
  });

  it("a Viewer with filament read can look up", () => {
    const viewer = effectiveRights({ builtIn: "viewer", permissions: { filament: "read" } });
    expect(can(viewer, "/api/filament/scan/lookup", "GET")).toBe(true);
    expect(can(viewer, "/api/filament/scan/database-colors", "GET")).toBe(true);
  });
});

describe("the suggest link (Step 26)", () => {
  // The copy as OFD has it: real slugs, and one size with the color's barcode and filament code
  // (1000 g, a refill) — the color's weight and refill (Step 53).
  const ofd = filamentCatalogSchema.parse({
    source: "test",
    version: "2026.12.20",
    license: "",
    notice: "",
    attribution: "",
    url: "https://ofd.test",
    brands: [["bambu_lab", "Bambu Lab", null]],
    colors: [
      [
        0,
        "PLA",
        "PLA",
        "PLA Matte",
        "matte",
        "Plum",
        "plum",
        "#950051",
        [["06975337030089", "11204", 1000, 1]],
      ],
    ],
  });

  const suggest = async (query: string) => {
    const res = await app.inject({ method: "GET", url: `/api/filament/scan/suggest?${query}` });
    return { status: res.statusCode, body: res.json() };
  };

  it("a color the copy has links to its editor page, level color", async () => {
    seedIntegration(true);
    state.bundled = ofd;
    const { status, body } = await suggest(
      "brand=Bambu%20Lab&material=PLA&name=PLA%20Matte&color=Plum",
    );
    expect(status).toBe(200);
    expect(body).toEqual({
      url: "https://ofd.test/brands/bambu_lab/PLA/matte/plum",
      level: "color",
      known: false,
      differs: false,
    });
  });

  it("an unknown color of a known name links to the name's page, level name", async () => {
    seedIntegration(true);
    state.bundled = ofd;
    const { body } = await suggest("brand=Bambu%20Lab&material=PLA&name=PLA%20Matte&color=Maroon");
    expect(body).toEqual({
      url: "https://ofd.test/brands/bambu_lab/PLA/matte",
      level: "name",
      known: false,
      differs: false,
    });
  });

  it("an unknown brand links to /brands", async () => {
    seedIntegration(true);
    state.bundled = ofd;
    const { body } = await suggest("brand=Acme&material=PLA&name=Silk&color=Gold");
    expect(body).toEqual({
      url: "https://ofd.test/brands",
      level: "brands",
      known: false,
      differs: false,
    });
  });

  it("known: the copy's filament code is known, a barcode it lacks is not", async () => {
    seedIntegration(true);
    state.bundled = ofd;
    const article = await suggest("brand=Bambu%20Lab&code=11204");
    expect(article.body.known).toBe(true);
    const gtin = await suggest("brand=Bambu%20Lab&code=6977252427500");
    expect(gtin.body.known).toBe(false);
  });

  it("differs: the copy's weight and refill say whether a correction is to suggest (Step 53)", async () => {
    seedIntegration(true);
    state.bundled = ofd;
    // No grams, no refill: nothing to compare, so nothing differs.
    const plain = await suggest("brand=Bambu%20Lab&code=6975337030089");
    expect(plain.body).toMatchObject({ known: true, differs: false });
    // The copy's weight and refill, given the same: nothing differs.
    const same = await suggest("brand=Bambu%20Lab&code=6975337030089&grams=1000&refill=true");
    expect(same.body).toMatchObject({ known: true, differs: false });
    // Another weight: the correction differs.
    const weight = await suggest("brand=Bambu%20Lab&code=6975337030089&grams=750&refill=true");
    expect(weight.body).toMatchObject({ known: true, differs: true });
    // Another refill: the correction differs.
    const kind = await suggest("brand=Bambu%20Lab&code=6975337030089&refill=false");
    expect(kind.body).toMatchObject({ known: true, differs: true });
    // A code the copy lacks: nothing to suggest, and nothing differs.
    const missing = await suggest("brand=Bambu%20Lab&code=6977252427500&grams=750&refill=false");
    expect(missing.body).toMatchObject({ known: false, differs: false });
  });

  it("no database answers 404 no_database", async () => {
    const { status, body } = await suggest("brand=Bambu%20Lab");
    expect(status).toBe(404);
    expect(body.error.code).toBe("no_database");
  });
});
