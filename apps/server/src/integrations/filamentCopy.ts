import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import {
  type FilamentCatalog,
  type FilamentDatabaseStatus,
  filamentCatalogSchema,
  type IntegrationAdapter,
  IntegrationError,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { HttpError } from "../errors.ts";
import type { Syncer } from "./sync.ts";

// The newest copy of a filament database (ADR-0029), brand-agnostic: any integration whose adapter
// ships a catalog (`bundledCatalog`) or whose instance can fetch one (`filamentCatalog`) keeps the
// newer of the two in the data folder, so a scan finds colors offline and a sync works without
// asking the source every time. Only the source's public files are ever downloaded.

const DIR = "filament-catalogs";
const RECHECK_MS = 24 * 60 * 60 * 1000;
const VERSION_MS = 5_000;
const FETCH_MS = 60_000;

type State = { version: string | null; checkedAt: string | null };
type Current = { catalog: FilamentCatalog; from: "bundled" | "downloaded" };
export type RefreshResult = { changed: boolean; error?: string };

/** Versions compare numerically segment by segment, so "2026.12.2" is newer than "2026.12.19". */
const newer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export function createFilamentCopies(
  db: Db,
  dataDir: string,
  adapters: IntegrationAdapter[],
  syncer: Syncer,
  log: FastifyBaseLogger,
) {
  const { integrations } = schema;
  const fileOf = (id: string) => join(dataDir, DIR, `${id}.json.gz`);
  const stateOf = (id: string) => join(dataDir, DIR, `${id}.state.json`);
  /** The resolved copy per integration, kept in memory until a refresh replaces the download. */
  const cache = new Map<string, Current>();
  /** One refresh per integration at a time: a second call gets the running one. */
  const running = new Map<string, Promise<RefreshResult>>();

  const adapterOf = (id: string) => {
    const row = db.select().from(integrations).where(eq(integrations.id, id)).get();
    return row ? adapters.find((a) => a.id === row.adapterId) : undefined;
  };

  const readState = (id: string): State => {
    try {
      const s = JSON.parse(readFileSync(stateOf(id), "utf8")) as Partial<State>;
      return { version: s.version ?? null, checkedAt: s.checkedAt ?? null };
    } catch {
      return { version: null, checkedAt: null };
    }
  };

  const writeState = (id: string, s: State) => {
    mkdirSync(join(dataDir, DIR), { recursive: true });
    writeFileSync(stateOf(id), JSON.stringify(s));
  };

  const readDownload = (id: string) => {
    try {
      const text = gunzipSync(readFileSync(fileOf(id))).toString("utf8");
      const parsed = filamentCatalogSchema.safeParse(JSON.parse(text));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  };

  /** The newer of the shipped copy and the downloaded one; after an update the shipped one wins. */
  function current(id: string): Current | undefined {
    const hit = cache.get(id);
    if (hit) return hit;
    const bundled = adapterOf(id)?.bundledCatalog?.() ?? null;
    const downloaded = readDownload(id);
    const pick =
      bundled && downloaded
        ? newer(downloaded.version, bundled.version) >= 0
          ? { catalog: downloaded, from: "downloaded" as const }
          : { catalog: bundled, from: "bundled" as const }
        : bundled
          ? { catalog: bundled, from: "bundled" as const }
          : downloaded
            ? { catalog: downloaded, from: "downloaded" as const }
            : undefined;
    if (pick) cache.set(id, pick);
    return pick;
  }

  function status(id: string): FilamentDatabaseStatus {
    const hit = current(id);
    return {
      integrationId: id,
      version: hit?.catalog.version ?? null,
      from: hit?.from ?? null,
      checkedAt: readState(id).checkedAt,
      colors: hit?.catalog.colors.length ?? 0,
    };
  }

  const codeOf = (err: unknown) =>
    err instanceof IntegrationError || err instanceof HttpError ? err.code : "unknown";

  /** A failure keeps the current copy and logs the code; a refresh never throws. */
  function fail(id: string, code: string): RefreshResult {
    log.warn({ integrationId: id, code }, "filament database refresh failed");
    return { changed: false, error: code };
  }

  async function refreshOne(id: string): Promise<RefreshResult> {
    try {
      const source = syncer.instanceOf(id, AbortSignal.timeout(VERSION_MS)).filamentCatalog;
      if (!source) return fail(id, "capability_unavailable");
      const online = await source.version();
      const hit = current(id);
      if (hit && newer(online, hit.catalog.version) <= 0) {
        // Checked and current: `refreshIfDue` waits a day before asking again.
        writeState(id, { version: readState(id).version, checkedAt: new Date().toISOString() });
        return { changed: false };
      }
      // A fresh instance for the fetch: the version read's 5 s signal is spent, the file gets 60 s.
      const fetched = syncer.instanceOf(id, AbortSignal.timeout(FETCH_MS)).filamentCatalog;
      if (!fetched) return fail(id, "capability_unavailable");
      const parsed = filamentCatalogSchema.safeParse(await fetched.fetch());
      if (!parsed.success) return fail(id, "api_changed");
      mkdirSync(join(dataDir, DIR), { recursive: true });
      const tmp = `${fileOf(id)}.tmp`;
      writeFileSync(tmp, gzipSync(JSON.stringify(parsed.data)));
      renameSync(tmp, fileOf(id));
      writeState(id, { version: parsed.data.version, checkedAt: new Date().toISOString() });
      cache.set(id, { catalog: parsed.data, from: "downloaded" });
      return { changed: true };
    } catch (err) {
      return fail(id, codeOf(err));
    }
  }

  function refresh(id: string): Promise<RefreshResult> {
    const inflight = running.get(id);
    if (inflight) return inflight;
    const p = refreshOne(id).finally(() => running.delete(id));
    running.set(id, p);
    return p;
  }

  /** For the scan's lookup (Step 23): a refresh only when the last check is more than a day old. */
  async function refreshIfDue(id: string): Promise<RefreshResult> {
    const { checkedAt } = readState(id);
    if (checkedAt && Date.now() - new Date(checkedAt).getTime() <= RECHECK_MS)
      return { changed: false };
    return refresh(id);
  }

  function drop(id: string) {
    if (!dataDir) return;
    rmSync(fileOf(id), { force: true });
    rmSync(stateOf(id), { force: true });
    cache.delete(id);
  }

  return { current, status, refresh, refreshIfDue, drop };
}

export type FilamentCopies = ReturnType<typeof createFilamentCopies>;
