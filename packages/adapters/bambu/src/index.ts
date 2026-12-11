import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type ExternalPrint,
  glibcAtLeast,
  type IntegrationAdapter,
  IntegrationError,
  type LibrarySpool,
  type Logger,
  type ManagedSlicer,
  pickAsset,
  tagPattern,
  USER_PRESET_TYPES,
  workerConfigSchema,
} from "@3d-maker-suite/core";
import { z } from "zod";

export { bambuLanAdapter } from "./lan/index.ts";
export { bambuStudioLibrary } from "./studio.ts";

import { cliSlicer } from "@3d-maker-suite/slicer-presets";
import { call, parse, REGIONS, type Region, URLS } from "./cloud.ts";
import { bambuStudioLibrary, studioDefaultDirs } from "./studio.ts";

const configSchema = z.object({ region: z.enum(REGIONS).default("global") });
// Optional so the integration can exist before the user signs in. The password is never stored,
// and there is no refresh: the upstream refresh endpoint only answers 401, so an expired token
// (about every 3 months) shows up as `auth_expired` and the user signs in again.
const secretsSchema = z.object({ token: z.string().min(1).optional() });

const loginResponse = z.object({
  accessToken: z.string().optional(),
  loginType: z.string().optional(),
  tfaKey: z.string().optional(),
});
// Unknown keys are dropped, so the LAN access code (`dev_access_code`) never leaves this file.
const bindResponse = z.object({
  devices: z.array(
    z.object({
      dev_id: z.string().min(1),
      name: z.string().nullish(),
      dev_product_name: z.string(),
      nozzle_diameter: z.union([z.string(), z.number()]).nullish(),
    }),
  ),
});
// Task history (OpenBambuAPI cloud-http.md). Only what we need is required, so a harmless extra or
// missing field doesn't break the sync; a missing id/status/time/device is `api_changed`.
const PAGE = 100;
const tasksResponse = z.object({
  total: z.number().nullish(),
  hits: z.array(
    z.object({
      id: z.number(),
      title: z.string().nullish(),
      designTitle: z.string().nullish(),
      designId: z.number().nullish(),
      // 2 = finished, 3 = failed/aborted, 4 = printing now (its endTime is a placeholder a few
      // seconds after startTime). Only 2 and 3 are imported; a running one comes with a later sync.
      status: z.number(),
      startTime: z.string(),
      endTime: z.string().nullish(),
      costTime: z.number().nullish(), // the slicer's estimate, not the real duration
      weight: z.number().nullish(),
      plateIndex: z.number().nullish(), // 1-based plate of the project file
      deviceId: z.string(),
      amsDetailMapping: z
        .array(
          z.object({
            ams: z.number().nullish(),
            filamentType: z.string().nullish(),
            targetColor: z.string().nullish(), // the tray actually used, as RRGGBBAA
            weight: z.number(),
          }),
        )
        .nullish(),
    }),
  ),
});
type Task = z.infer<typeof tasksResponse>["hits"][number];

const OUTCOMES: Record<number, ExternalPrint["outcome"]> = { 2: "success", 3: "failed" };

function toPrint(t: Task, region: Region, log: Logger): ExternalPrint | undefined {
  const outcome = OUTCOMES[t.status];
  const start = Date.parse(t.startTime);
  if (!outcome || Number.isNaN(start)) {
    log.debug({ status: t.status }, "bambu task skipped"); // 4 = still printing
    return;
  }
  const end = t.endTime ? Date.parse(t.endTime) : Number.NaN;
  const durationSec = end > start ? Math.round((end - start) / 1000) : undefined;
  // ponytail: the cloud only has the sliced weight. A failed print is scaled by how far it got
  // (time ratio); a rough guess the user can correct on the print. Add real data if Bambu ever sends it.
  const done =
    outcome === "failed" && durationSec && t.costTime ? Math.min(1, durationSec / t.costTime) : 1;
  const rgb = (c?: string | null) =>
    c && /^[0-9a-f]{6}/i.test(c) ? `#${c.slice(0, 6)}` : undefined;
  const mapped = (t.amsDetailMapping ?? []).map((m) => ({
    slot: m.ams != null && m.ams >= 0 ? m.ams : undefined,
    material: m.filamentType || undefined,
    colorHex: rgb(m.targetColor),
    grams: Math.round(m.weight * done * 100) / 100,
  }));
  const filaments =
    mapped.length || !t.weight ? mapped : [{ grams: Math.round(t.weight * done * 100) / 100 }];
  const host = region === "china" ? "makerworld.com.cn" : "makerworld.com";
  // A MakerWorld print's `title` is its profile's name; the model's name says what was printed.
  const design = t.designId ? t.designTitle?.trim() : undefined;
  return {
    externalId: String(t.id),
    printerExternalId: t.deviceId,
    title: design || t.title || t.designTitle || `Task ${t.id}`,
    profileTitle: (design && t.title) || undefined,
    plate:
      t.plateIndex && Number.isInteger(t.plateIndex) && t.plateIndex > 0 ? t.plateIndex : undefined,
    startedAt: new Date(start).toISOString(),
    durationSec,
    outcome,
    filaments,
    sourceUrl: t.designId ? `https://${host}/models/${t.designId}` : undefined,
  };
}

// The filament manager of Bambu Studio / Handy. The cloud is the source of truth: Studio's local
// copy (filament_inventory/spools.json) can drift from it (BambuStudio#10766).
// Fields per Studio's fila_manager sources; `status` 0 = active, 1 = info needed (both listed).
const SPOOL_PAGE = 100;
// No `total` in the response: a short page is the last one.
const spoolsResponse = z.object({
  hits: z.array(
    z.object({
      id: z.number(),
      filamentVendor: z.string().nullish(),
      filamentType: z.string().nullish(),
      filamentName: z.string().nullish(),
      // Read on a real account (fixtures/cloud): `RRGGBBAA` for a spool the AMS added, else
      // `#RRGGBB` or `#RRGGBBAA`. `colors` holds the same value, or is null.
      color: z.string().nullish(),
      colors: z.array(z.string()).nullish(),
      netWeight: z.number().nullish(), // grams left
      totalNetWeight: z.number().nullish(), // grams on a full spool
    }),
  ),
});

// Your Bambu Studio presets in the cloud (ADR-0019, read on a real account). A kind with none of
// yours is null. Only filament entries were seen, so the other kinds need no field of their own.
const presetEntry = z.object({
  setting_id: z.string().min(1),
  name: z.string().min(1),
  update_time: z.union([z.string(), z.number()]),
});
const presetKind = z.object({ private: z.array(presetEntry).nullish() }).nullable();
const presetsResponse = z.object({ print: presetKind, printer: presetKind, filament: presetKind });
// `setting` only holds what differs from its parent, plus `inherits`; it has no `name`.
const presetResponse = z.object({
  name: z.string().min(1),
  setting: z.record(z.string(), z.unknown()),
});
// Only who the account is (ADR-0021). The photo's host is checked here: the server fetches it.
const profileResponse = z.object({
  account: z.string().nullish(),
  name: z.string().nullish(),
  avatar: z
    .url({ protocol: /^https$/, hostname: /(^|\.)bblmw\.com$/ })
    .nullish()
    .catch(null),
});
const PRESET_KINDS = { print: "process", printer: "machine", filament: "filament" } as const;
// ponytail: the profile version seen on a real account, when no Studio folder tells ours. Whether
// the list depends on it is unknown.
const PROFILE_VERSION = "02.09.00.74";

/** The installed Bambu profiles' version (`system/BBL.json`), else `PROFILE_VERSION`. */
async function profileVersion(dirs: string[]) {
  for (const dir of dirs) {
    try {
      const { version } = JSON.parse(await readFile(join(dir, "system", "BBL.json"), "utf8"));
      if (typeof version === "string" && version) return version;
    } catch {}
  }
  return PROFILE_VERSION;
}

/** Colour names by "filament type|#rrggbb", and by "#rrggbb" alone where a hex has one name. */
type ColorNames = Map<string, string>;
type ColorCode = { fila_type?: string; fila_color?: string[]; fila_color_name?: { en?: string } };

/**
 * Bambu Studio's colour names (system/BBL/filament/filaments_color_codes.json, which Studio keeps
 * up to date), in English. The cloud's spools only carry a hex. No file = no names.
 */
export async function readColorNames(dirs: string[]): Promise<ColorNames> {
  for (const dir of dirs) {
    let data: ColorCode[];
    try {
      const file = join(dir, "system", "BBL", "filament", "filaments_color_codes.json");
      data = JSON.parse(await readFile(file, "utf8")).data;
      if (!Array.isArray(data)) continue;
    } catch {
      continue;
    }
    const names: ColorNames = new Map();
    const byHex = new Map<string, Set<string>>();
    for (const c of data) {
      const name = c.fila_color_name?.en?.trim();
      // ponytail: single-colour entries only; a gradient spool keeps its hex.
      const hex = c.fila_color?.length === 1 ? c.fila_color[0]?.slice(0, 7).toLowerCase() : "";
      if (!name || !hex || !c.fila_type) continue;
      names.set(`${c.fila_type.toLowerCase()}|${hex}`, name);
      byHex.set(hex, (byHex.get(hex) ?? new Set()).add(name));
    }
    for (const [hex, set] of byHex) if (set.size === 1) names.set(hex, [...set][0] ?? "");
    return names;
  }
  return new Map();
}

/** A cloud colour as `#rrggbb`: with or without `#`, 6 or 8 digits (the alpha is dropped). */
const cloudHex = (v?: string | null) => {
  const m = v?.trim().match(/^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i);
  return m?.[1] ? `#${m[1].toLowerCase()}` : undefined;
};

export function toSpool(
  s: z.infer<typeof spoolsResponse>["hits"][number],
  colorNames: ColorNames = new Map(),
): LibrarySpool | undefined {
  const material = s.filamentType?.trim();
  if (!material) return;
  // A colour that can't be read is none, never a made-up grey: the spool then waits for a person.
  const colorHex = cloudHex(s.color) ?? cloudHex(s.colors?.[0]);
  const name = s.filamentName || material;
  const initialGrams = s.totalNetWeight && s.totalNetWeight > 0 ? s.totalNetWeight : 1000;
  const remainingGrams = Math.min(Math.max(s.netWeight ?? 0, 0), initialGrams);
  return {
    spoolId: String(s.id),
    filament: { brand: s.filamentVendor ?? "", material, name },
    ...(colorHex && { colorHex }),
    colorName: colorHex
      ? (colorNames.get(`${name.toLowerCase()}|${colorHex}`) ?? colorNames.get(colorHex) ?? null)
      : null,
    initialGrams,
    remainingGrams,
    emptyWeightGrams: null, // the cloud doesn't keep the empty spool's weight
    status: remainingGrams <= 0 ? "empty" : remainingGrams >= initialGrams ? "new" : "in_use",
  };
}

type LoginState = { email?: string; tfaKey?: string };

/** `colorDirs`: Bambu Studio folders to read colour names from. */
export function bambuCloudAdapter(colorDirs = studioDefaultDirs): IntegrationAdapter {
  return {
    id: "bambu-cloud",
    kind: "cloud",
    capabilities: ["printers", "prints", "spools", ...USER_PRESET_TYPES],
    presetsLibrary: "bambu-studio",
    configSchema,
    secretsSchema,

    async login({ config, log, signal }, input) {
      const { region } = config as { region: Region };
      const base = { region, log, signal };
      // Wrong credentials or codes come back as 400/401/403 JSON.
      const attempt = (url: string, body: unknown) =>
        call(url, { ...base, body, expect: [400, 401, 403] });

      if ("password" in input) {
        const res = await attempt(URLS.login, {
          account: input.email,
          password: input.password,
          apiError: "",
        });
        if (!res.ok) throw new IntegrationError("login_failed");
        const r = await parse(res, loginResponse, log);
        if (r.accessToken) return { secrets: { token: r.accessToken } };
        if (r.loginType === "verifyCode") {
          await call(URLS.emailCode, { ...base, body: { email: input.email, type: "codeLogin" } });
          return { challenge: "email_code", state: JSON.stringify({ email: input.email }) };
        }
        if (r.loginType === "tfa" && r.tfaKey)
          return { challenge: "totp", state: JSON.stringify({ tfaKey: r.tfaKey }) };
        throw new IntegrationError("api_changed");
      }

      const state = JSON.parse(input.state) as LoginState;
      const res = state.tfaKey
        ? await attempt(URLS.tfaLogin, { tfaKey: state.tfaKey, tfaCode: input.code })
        : await attempt(URLS.login, { account: state.email, code: input.code });
      const token = res.ok ? (await parse(res, loginResponse, log)).accessToken : undefined;
      if (!token) throw new IntegrationError("code_invalid");
      return { secrets: { token } };
    },

    create: ({ config, secrets, log, signal }) => {
      const { region } = config as { region: Region };
      const authed = async (url: string) => {
        const token = await secrets.get("token");
        if (!token) throw new IntegrationError("auth_required");
        return call(url, { region, log, signal, token });
      };
      const devices = async () => (await parse(await authed(URLS.bind), bindResponse, log)).devices;
      return {
        // Thrown errors become a failed TestResult in the server.
        test: async () => {
          await devices();
          return { ok: true };
        },
        profile: async () => {
          const p = await parse(await authed(URLS.profile), profileResponse, log);
          return {
            email: p.account || undefined,
            name: p.name || undefined,
            avatarUrl: p.avatar || undefined,
          };
        },
        printers: {
          listPrinters: async () =>
            (await devices()).map((d) => ({
              externalId: d.dev_id,
              serial: d.dev_id,
              name: d.name || d.dev_id,
              brand: "Bambu Lab",
              model: d.dev_product_name,
              nozzleDiameterMm: Number(d.nozzle_diameter) || undefined,
            })),
        },
        printHistory: {
          // Newest first; the cursor is the offset of the next page. The documented `after=<id>` is
          // ignored by the API (it answers with page 1 again), `offset` is what pages.
          listPrints: async ({ since, until, cursor }) => {
            const offset = Number(cursor ?? 0);
            const query = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
            const { hits, total } = await parse(
              await authed(`${URLS.tasks}?${query}`),
              tasksResponse,
              log,
            );
            const last = hits.at(-1);
            const older = last && since && Date.parse(last.startTime) < Date.parse(since);
            const next = offset + hits.length;
            // `total` when the API sends it, else a short page is the last one.
            const more = total != null ? next < total : hits.length === PAGE;
            return {
              items: hits
                .map((t) => toPrint(t, region, log))
                .filter(
                  (p): p is ExternalPrint =>
                    !!p && (!since || p.startedAt >= since) && (!until || p.startedAt <= until),
                ),
              nextCursor: last && more && !older ? String(next) : undefined,
            };
          },
        },
        spools: {
          listSpools: async () => {
            const out: LibrarySpool[] = [];
            const colorNames = await readColorNames(colorDirs());
            // ponytail: capped at 50 pages (5000 spools) in case paging never ends.
            for (let page = 0; page < 50; page++) {
              const query = new URLSearchParams({
                offset: String(page * SPOOL_PAGE),
                limit: String(SPOOL_PAGE),
              });
              const { hits } = await parse(
                await authed(`${URLS.spools}?${query}`),
                spoolsResponse,
                log,
              );
              for (const h of hits) {
                const s = toSpool(h, colorNames);
                if (s) out.push(s);
              }
              if (hits.length < SPOOL_PAGE) break;
            }
            return out;
          },
        },
        userPresets: {
          library: "bambu-studio",
          list: async () => {
            const query = new URLSearchParams({ version: await profileVersion(colorDirs()) });
            const res = await parse(await authed(`${URLS.presets}?${query}`), presetsResponse, log);
            return Object.entries(PRESET_KINDS).flatMap(([key, kind]) =>
              (res[key as keyof typeof PRESET_KINDS]?.private ?? []).map((p) => ({
                id: p.setting_id,
                kind,
                name: p.name,
                updatedAt: String(p.update_time),
              })),
            );
          },
          get: async (id) => {
            const { name, setting } = await parse(
              await authed(`${URLS.presets}/${encodeURIComponent(id)}`),
              presetResponse,
              log,
            );
            // `updated_time` is the cloud's, and moves on a re-upload with no edit.
            const { updated_time: _, ...json } = setting;
            return { ...json, name, from: "User" };
          },
        },
      };
    },
  };
}

// Bambu Studio on the server's disk: its presets and the program itself. It keeps no print history,
// and its spool list (filament_inventory/spools.json, when there is one) is only a copy of the
// cloud's, so those two stay with the cloud adapter.
export function bambuStudioAdapter(): IntegrationAdapter {
  return {
    // Same id as the library, which already prefixes imported presets (`bambu-studio:<preset>`).
    id: "bambu-studio",
    kind: "local",
    // Order = run order: brands, then the models and presets that point at them.
    capabilities: [
      "brands",
      "printerModels",
      "machinePresets",
      "processPresets",
      "filamentBrands",
      "filamentMaterials",
      "filamentPresets",
      ...USER_PRESET_TYPES,
      "slice",
    ],
    library: bambuStudioLibrary(),
    slicer: cliSlicer(),
    desktop: {
      windowsName: "Bambu Studio",
      macApp: "BambuStudio.app",
      flatpak: "com.bambulab.BambuStudio",
      config: "BambuStudio",
      process: "bambu-studio",
      presetIndent: "    ",
      uploadsDiskEdits: true,
      // Its cloud's times run 8 h ahead of real time (seen on a real account, ADR-0017).
      cloudClockLeadS: 9 * 3600,
      // Studio ignores a tombstone and brings the file back (ADR-0019).
      tombstones: false,
    },
    configSchema: z.object({}),
    secretsSchema: z.object({}),
  };
}

const app = "BambuStudio.app/Contents";

/**
 * ADR-0013: portable zip (x64), universal dmg, AppImage (x64; the Ubuntu 22.04 build on glibc
 * < 2.38). Names are matched with the tag's own version: a release can carry another one's dmg.
 */
export const bambuManaged: ManagedSlicer = {
  repo: "bambulab/BambuStudio",
  licenceUrl: "https://github.com/bambulab/BambuStudio/blob/master/LICENSE",
  asset(tag, names, sys) {
    const v = tagPattern(tag);
    const ubuntu = glibcAtLeast(sys, "2.38")
      ? "(?:ubu24|ubuntu-?24\\.04)"
      : "(?:ubu22|ubuntu-?22\\.04)";
    const re =
      sys.platform === "win32" && sys.arch === "x64"
        ? new RegExp(`^Bambu_Studio_win[-_]v${v}-\\d+\\.zip$`)
        : sys.platform === "darwin"
          ? new RegExp(`^Bambu_Studio_mac[-_]v${v}-\\d+\\.dmg$`)
          : sys.platform === "linux" && sys.arch === "x64" && sys.glibc
            ? new RegExp(`^BambuStudio_${ubuntu}[-_]v${v}-\\d+\\.AppImage$`)
            : undefined;
    return pickAsset(names, re);
  },
  exe: (p) =>
    p === "win32"
      ? "bambu-studio.exe"
      : p === "darwin"
        ? `${app}/MacOS/BambuStudio`
        : "squashfs-root/AppRun",
  profiles: (p) =>
    p === "win32"
      ? "resources/profiles"
      : p === "darwin"
        ? `${app}/Resources/profiles`
        : "squashfs-root/resources/profiles",
};

// Bambu Studio downloaded and run by the server: its own system presets are the preset source,
// so it imports like the local one (same library id, so the same presets), but has no GUI to open.
export function bambuStudioServerAdapter(): IntegrationAdapter {
  return {
    id: "bambu-studio-server",
    kind: "server",
    capabilities: [
      "brands",
      "printerModels",
      "machinePresets",
      "processPresets",
      "filamentBrands",
      "filamentMaterials",
      "filamentPresets",
      ...USER_PRESET_TYPES,
      "slice",
    ],
    library: bambuStudioLibrary(() => []),
    slicer: cliSlicer(),
    managed: bambuManaged,
    configSchema: z.object({}),
    secretsSchema: z.object({}),
  };
}

// The same slicer on a slice worker (ADR-0014): installed on the device or downloaded there by the
// hub. Its presets are the hub's (a zip import, or shared by a device), which reach the catalog.
export function bambuStudioWorkerAdapter(): IntegrationAdapter {
  return {
    ...bambuStudioServerAdapter(),
    id: "bambu-studio-worker",
    kind: "worker",
    configSchema: workerConfigSchema,
  };
}
