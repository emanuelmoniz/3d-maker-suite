import { gzipSync } from "node:zlib";
import {
  type FilamentCatalogSource,
  filamentCatalogSchema,
  type IntegrationInstance,
} from "@3d-maker-suite/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { baseUrl, ofdAdapter } from "./index.ts";

// The faked fetch serves OFD's three paths: the index, the gzipped catalog and the logo index.
// `mode` answers the catalog gzipped, plain, or gzipped under a JSON content type (the bytes'
// magic decides, never the headers); `down`, `badIndex` and `logoFail` break one read at a time.

const all = {
  version: "2026.12.21",
  license: "MIT",
  attribution: { text: "Filament data from the Open Filament Database" },
  brands: [{ id: "b1", name: "Bambu Lab", slug: "bambu-lab" }],
  materials: [{ id: "m1", slug: "pla" }],
  filaments: [
    {
      id: "f1",
      name: "PLA Matte",
      slug: "pla-matte",
      material: "PLA",
      material_id: "m1",
      brand_id: "b1",
    },
  ],
  variants: [
    { id: "v1", name: "Plum", slug: "plum", filament_id: "f1", color_hex: "#950051" },
    {
      id: "v2",
      name: "Two-tone",
      slug: "two-tone",
      filament_id: "f1",
      color_hex: null,
      color_hexes: ["#112233"],
    },
  ],
  sizes: [
    { variant_id: "v1", filament_weight: 1000, spool_refill: false, article_number: "11204" },
    { variant_id: "v1", filament_weight: 1000, spool_refill: false, gtin: "6977252427501" },
  ],
};

let mode: "gzip" | "plain" | "gzip-as-json" = "gzip";
let down = false;
let badIndex = false;
let logoFail = false;
const calls: { method: string; path: string }[] = [];
const infos: (object | string)[] = [];

const log = {
  debug() {},
  info: (obj: object | string) => {
    infos.push(obj);
  },
  warn() {},
  error() {},
};

async function handle(input: string, init: RequestInit = {}): Promise<Response> {
  if (down) throw new TypeError("fetch failed");
  const url = new URL(input);
  const method = init.method ?? "GET";
  calls.push({ method, path: url.pathname });
  if (url.pathname === "/api/v1/index.json")
    return Response.json(badIndex ? {} : { version: "2026.12.21" });
  if (url.pathname === "/json/all.json.gz") {
    const text = JSON.stringify(all);
    const gzipped = mode !== "plain";
    return new Response(gzipped ? gzipSync(Buffer.from(text)) : Buffer.from(text), {
      headers: {
        "content-type": mode === "gzip-as-json" ? "application/json" : "application/gzip",
      },
    });
  }
  if (url.pathname === "/api/v1/brands/logo/index.json") {
    if (logoFail) return new Response("nope", { status: 500 });
    return Response.json({
      count: 1,
      logos: [{ id: "bambu-lab_logo_png_ab12cd34", brand_id: "b1" }],
    });
  }
  return new Response("nope", { status: 404 });
}

beforeEach(() => {
  mode = "gzip";
  down = false;
  badIndex = false;
  logoFail = false;
  calls.length = 0;
  infos.length = 0;
  vi.stubGlobal("fetch", vi.fn(handle));
});
afterEach(() => vi.unstubAllGlobals());

function instance(): IntegrationInstance {
  const adapter = ofdAdapter();
  const create = adapter.create;
  if (!create) throw new Error("no create");
  return create({
    config: adapter.configSchema.parse({}),
    secrets: { get: async () => undefined, set: async () => {}, delete: async () => {} },
    log,
    signal: new AbortController().signal,
  });
}
const catalogSource = (): FilamentCatalogSource => {
  const c = instance().filamentCatalog;
  if (!c) throw new Error("no filamentCatalog");
  return c;
};

describe("ofdAdapter", () => {
  it("has the address filled in and adds https:// unless the host says http://", () => {
    expect(ofdAdapter().configSchema.parse({}).host).toBe("api.openfilamentdatabase.org");
    expect(baseUrl("api.openfilamentdatabase.org")).toBe("https://api.openfilamentdatabase.org");
    expect(baseUrl("http://ofd.local:8080/")).toBe("http://ofd.local:8080");
  });

  it("tests the connection", async () => {
    expect(await instance().test()).toEqual({ ok: true });
    expect(await catalogSource().version()).toBe("2026.12.21");
    down = true;
    expect(await instance().test()).toEqual({ ok: false, code: "unreachable" });
    down = false;
    badIndex = true;
    expect(await instance().test()).toEqual({ ok: false, code: "api_changed" });
  });

  it("fetches the catalog, gzipped or plain whatever the headers say", async () => {
    for (const m of ["gzip", "plain", "gzip-as-json"] as const) {
      mode = m;
      const catalog = await catalogSource().fetch();
      expect(filamentCatalogSchema.safeParse(catalog).success).toBe(true);
      expect(catalog.brands).toEqual([
        [
          "bambu-lab",
          "Bambu Lab",
          "https://api.openfilamentdatabase.org/api/v1/brands/logo/bambu-lab_logo_png_ab12cd34.png",
        ],
      ]);
      expect(catalog.colors).toHaveLength(2);
    }
    // The dropped count goes to the log, never the data.
    expect(infos).toContainEqual({ dropped: 1 });
  });

  it("a failed logo read still returns a catalog, without logos", async () => {
    logoFail = true;
    const catalog = await catalogSource().fetch();
    expect(catalog.brands).toEqual([["bambu-lab", "Bambu Lab", null]]);
  });

  it("sends only GETs, only to the three paths", async () => {
    await instance().test();
    await catalogSource().fetch();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "GET /api/v1/index.json",
      "GET /json/all.json.gz",
      "GET /api/v1/brands/logo/index.json",
    ]);
  });
});
