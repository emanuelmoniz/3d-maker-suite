import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  type FilamentCatalog,
  filamentCatalogSchema,
  type IntegrationAdapter,
  type IntegrationContext,
  IntegrationError,
} from "@3d-maker-suite/core";
import yauzl from "yauzl";
import { z } from "zod";
import { convert, type LogoEntry } from "./convert.ts";

export { NOTICE } from "./convert.ts";

// The Open Filament Database (ADR-0029): a read-only source of filament brands, colors and their
// box codes. The app downloads OFD's public files and nothing else: no code a user scanned ever
// reaches OFD, and no sign-in exists.

const REQUEST_MS = 5_000;
/** The whole catalog file: 16,674 colors today, a few MB gzipped. */
const FETCH_MS = 60_000;

export const ofdConfigSchema = z.object({
  /** "api.openfilamentdatabase.org" or an "http://..." address. */
  host: z.string().trim().min(1).max(255).default("api.openfilamentdatabase.org"),
});
type Config = z.infer<typeof ofdConfigSchema>;
/** The context with its config read (the server validates it with `configSchema` first). */
type Scope = IntegrationContext & { config: Config };

/** OFD has no sign-in and nothing secret. */
export const ofdSecretsSchema = z.object({});

/** The origin: https:// unless the host says http://, no trailing slash. */
export const baseUrl = (host: string) =>
  (/^https?:\/\//i.test(host) ? host : `https://${host}`).replace(/\/+$/, "");

const indexSchema = z.object({ version: z.string() });
const logoIndexSchema = z.object({
  logos: z.array(z.object({ id: z.string(), brand_id: z.string() })),
});

/** A GET; network trouble is `unreachable`, a bad answer `api_changed`. Nothing is ever sent. */
async function request(scope: Scope, path: string, ms: number): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl(scope.config.host)}${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.any([scope.signal, AbortSignal.timeout(ms)]),
    });
  } catch (err) {
    scope.log.debug({ path, err: (err as Error).name }, "ofd unreachable");
    throw new IntegrationError("unreachable");
  }
  if (!res.ok) {
    scope.log.debug({ path, status: res.status }, "ofd request rejected");
    throw new IntegrationError(res.status >= 500 ? "unreachable" : "api_changed");
  }
  return res;
}

async function versionOf(scope: Scope): Promise<string> {
  const res = await request(scope, "/api/v1/index.json", REQUEST_MS);
  const r = indexSchema.safeParse(await res.json().catch(() => undefined));
  if (!r.success) throw new IntegrationError("api_changed");
  return r.data.version;
}

/** A preset file in the zip is a few KB; one over this is not one. */
const MAX_PRESET_BYTES = 1024 * 1024;
const CACHE_MS = 60_000;

const presetIndexSchema = z.object({ version: z.string() });

/** Every `.json` of the zip as parsed JSON, by file name. Anything unreadable is `api_changed`. */
function readPresets(bytes: Buffer): Promise<Map<string, Record<string, unknown>>> {
  return new Promise((resolve, reject) => {
    const files = new Map<string, Record<string, unknown>>();
    const fail = () => reject(new IntegrationError("api_changed"));
    yauzl.fromBuffer(bytes, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return fail();
      zip.on("error", fail);
      zip.on("end", () => resolve(files));
      zip.on("entry", (entry: yauzl.Entry) => {
        if (/\/$/.test(entry.fileName) || !/\.json$/i.test(entry.fileName)) return zip.readEntry();
        if (entry.uncompressedSize > MAX_PRESET_BYTES) return fail();
        zip.openReadStream(entry, (e, stream) => {
          if (e || !stream) return fail();
          const chunks: Buffer[] = [];
          stream.on("data", (c: Buffer) => chunks.push(c));
          stream.on("error", fail);
          stream.on("end", () => {
            try {
              const json: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
              if (!json || typeof json !== "object" || Array.isArray(json)) return fail();
              files.set(entry.fileName, json as Record<string, unknown>);
              zip.readEntry();
            } catch {
              fail();
            }
          });
        });
      });
      zip.readEntry();
    });
  });
}

/** `filament_vendor` is a list in a preset ("Bambu Lab"), sometimes plain text. */
const vendorOf = (json: Record<string, unknown>) => {
  const v = Array.isArray(json.filament_vendor) ? json.filament_vendor[0] : json.filament_vendor;
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
};

/** The copy of the catalog shipped with the app (Step 21b): read once, kept in memory; missing or
 * invalid gives null and a warning, never a crash. `pnpm filaments:update` refreshes the file. */
let bundled: FilamentCatalog | null | undefined;
export function bundledCatalog(): FilamentCatalog | null {
  if (bundled === undefined) {
    try {
      const text = readFileSync(new URL("../bundle/ofd-filaments.json", import.meta.url), "utf8");
      const parsed = filamentCatalogSchema.safeParse(JSON.parse(text));
      bundled = parsed.success ? parsed.data : null;
      if (!parsed.success) console.warn("ofd bundle unreadable; the app has no bundled catalog");
    } catch {
      bundled = null;
      console.warn("ofd bundle missing; the app has no bundled catalog");
    }
  }
  return bundled;
}

export function ofdAdapter(): IntegrationAdapter {
  return {
    id: "ofd",
    kind: "host",
    bundledCatalog,
    // The Catalog lines, synced from the copy the server keeps (6.8.0 Step 22c).
    capabilities: [
      "filamentBrands",
      "filamentMaterials",
      "filamentNames",
      "filamentColors",
      // OrcaSlicer filament presets, imported as they are (6.8.0 Step 22e).
      "userFilamentPresets",
    ],
    configSchema: ofdConfigSchema,
    secretsSchema: ofdSecretsSchema,
    create: (ctx) => {
      const scope = ctx as Scope;
      const { log } = scope;
      // The zip of every preset, read once per run and kept for `get` (a minute).
      let loaded: { at: number; version: string; files: Map<string, Record<string, unknown>> };
      const presets = async () => {
        if (loaded && Date.now() - loaded.at < CACHE_MS) return loaded;
        const index = presetIndexSchema.safeParse(
          await (await request(scope, "/orcaslicer/index.json", REQUEST_MS))
            .json()
            .catch(() => undefined),
        );
        if (!index.success) throw new IntegrationError("api_changed");
        const res = await request(scope, "/orcaslicer/bundles/all.zip", FETCH_MS);
        let bytes: Buffer;
        try {
          bytes = Buffer.from(await res.arrayBuffer());
        } catch {
          throw new IntegrationError("unreachable");
        }
        loaded = {
          at: Date.now(),
          version: index.data.version,
          files: await readPresets(bytes),
        };
        return loaded;
      };
      return {
        test: async () => {
          try {
            await versionOf(scope);
            return { ok: true };
          } catch (e) {
            return { ok: false, code: e instanceof IntegrationError ? e.code : "unknown" };
          }
        },
        filamentCatalog: {
          version: () => versionOf(scope),
          fetch: async (): Promise<FilamentCatalog> => {
            const res = await request(scope, "/json/all.json.gz", FETCH_MS);
            const bytes = Buffer.from(await res.arrayBuffer());
            // Gunzipped when the bytes start with the gzip magic, whatever the headers say.
            const text =
              bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
                ? gunzipSync(bytes).toString("utf8")
                : bytes.toString("utf8");
            let all: unknown;
            try {
              all = JSON.parse(text);
            } catch {
              throw new IntegrationError("api_changed");
            }
            // A failed logo read gives no logos, never a failed fetch.
            let logos: LogoEntry[] = [];
            try {
              const logoRes = await request(scope, "/api/v1/brands/logo/index.json", REQUEST_MS);
              const parsed = logoIndexSchema.safeParse(await logoRes.json().catch(() => undefined));
              if (parsed.success) logos = parsed.data.logos;
              else
                log.warn(
                  { path: "/api/v1/brands/logo/index.json" },
                  "ofd logo index unreadable; the catalog has no logos",
                );
            } catch (e) {
              log.warn(
                { err: e instanceof IntegrationError ? e.code : "unknown" },
                "ofd logo index unreadable; the catalog has no logos",
              );
            }
            const { catalog, dropped } = convert(all, logos, baseUrl(scope.config.host));
            // The count only, never the data.
            log.info({ dropped }, "ofd catalog converted");
            return catalog;
          },
        },
        userPresets: {
          library: "orca-slicer",
          list: async () => {
            const { version, files } = await presets();
            return [...files].flatMap(([id, json]) =>
              typeof json.name === "string" && json.name
                ? [
                    {
                      id,
                      kind: "filament" as const,
                      name: json.name,
                      updatedAt: version,
                      brand: vendorOf(json),
                    },
                  ]
                : [],
            );
          },
          get: async (id) => {
            const json = (await presets()).files.get(id);
            if (!json) throw new IntegrationError("api_changed");
            return json;
          },
        },
      };
    },
  };
}
