import {
  LOG_DETAILS,
  type LogDetail,
  type LogLevel,
  type LogModule,
  type Preferences,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { lt, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { readPreferences } from "./preferences.ts";

const { logs } = schema;

/** Pino level numbers (`success` is our custom one) -> stored level. trace (10) is never kept. */
const LEVELS: Record<number, LogLevel> = {
  20: "info",
  30: "info",
  35: "success",
  40: "warn",
  50: "error",
  60: "error",
};
export const CUSTOM_LEVELS = { success: 35 };

/** Logs the end of a piece of work at the `success` level (info without the custom level, e.g. tests). */
export function success(log: FastifyBaseLogger, obj: object, msg: string) {
  const l = log as FastifyBaseLogger & { success?: FastifyBaseLogger["info"] };
  (l.success ?? l.info).call(l, obj, msg);
}

/** `/api/<prefix>/...` -> module. Unknown prefixes are `system`. */
const PREFIXES: Record<string, LogModule> = {
  printers: "printers",
  brands: "printers",
  "printer-models": "printers",
  "machine-presets": "printers",
  accessories: "accessories",
  maintenance: "maintenance",
  filament: "filament",
  "filament-brands": "filament",
  "filament-materials": "filament",
  "filament-names": "filament",
  "filament-colors": "filament",
  "filament-codes": "filament",
  "process-presets": "filament",
  projects: "projects",
  prints: "prints",
  costs: "quotes",
  "document-templates": "quotes",
  orders: "orders",
  clients: "clients",
  stats: "stats",
  alerts: "alerts",
  import: "import",
  integrations: "integrations",
  "slicer-zip": "integrations",
  backups: "backups",
  preferences: "settings",
  "email-templates": "settings",
  "server-config": "settings",
  branding: "settings",
};
export const moduleOf = (url: string): LogModule =>
  PREFIXES[/^\/api\/([^/?]+)/.exec(url)?.[1] ?? ""] ?? "system";

type Filter = Pick<Preferences, "logActive" | "logLevels" | "logDetail" | "logModules">;

/**
 * Spreads for the line's detail tier. A line without one is `minimum`: kept at every detail level,
 * with no fields stored. `NORMAL` lines are kept at Normal and Debug (their fields stored from
 * Normal up); `DEBUG` lines only at Debug. Use: `log.info({ ...NORMAL, count }, "sync started")`.
 * A pino `debug` call is always tier debug.
 */
export const NORMAL = { tier: "normal" } as const;
export const DEBUG = { tier: "debug" } as const;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The console copy of a line, without its `debug` fields (a request's body, query, address and
 * browser): those are stored only at Debug detail, and the console ignores the Logs settings.
 */
const consoleCopy = (line: string) => {
  if (!line.includes('"debug":')) return line;
  try {
    const { debug: _, ...rest } = JSON.parse(line);
    return `${JSON.stringify(rest)}\n`;
  } catch {
    return line;
  }
};

/**
 * A pino destination: every line goes to `out` (info and up, as before), and lines that pass
 * the Logs settings are inserted into `logs`. `configure` swaps the settings in memory.
 * `bytes()` is the stored entries' size, a running total kept for the "Logs are large" alert
 * (6.8.0 Step 46g): read once, grown by each insert, read again after `recount()` (a delete or prune).
 */
export function createLogSink(db: Db, out: { write(line: string): unknown }) {
  let f: Filter = { logActive: false, logLevels: [], logDetail: "minimum", logModules: [] };
  let total: number | null = null;
  const insert = (line: string) => {
    const {
      level,
      time,
      msg,
      module = "system",
      actor = null,
      tier: lineTier,
      pid: _,
      hostname: __,
      ...rest
    } = JSON.parse(line);
    const lvl = LEVELS[level];
    if (!lvl || !f.logLevels.includes(lvl) || !f.logModules.includes(module)) return;
    const tier: LogDetail =
      level === 20 ? "debug" : lineTier === "normal" || lineTier === "debug" ? lineTier : "minimum";
    if (LOG_DETAILS.indexOf(tier) > LOG_DETAILS.indexOf(f.logDetail)) return;
    let message = String(msg ?? "");
    const errMessage = isRecord(rest.err) ? rest.err.message : undefined;
    if (typeof errMessage === "string" && errMessage && !message.includes(errMessage))
      message = `${message}: ${errMessage}`;
    let fields: Record<string, unknown> | null = null;
    if (f.logDetail !== "minimum") {
      const { debug, ...normal } = rest;
      fields = f.logDetail === "debug" ? { ...rest } : normal;
      if (f.logDetail === "normal" && isRecord(normal.err)) {
        const { stack: ___, ...err } = normal.err;
        fields = { ...normal, err };
      }
    }
    const detail = fields && Object.keys(fields).length ? fields : null;
    const stamp = new Date(time).toISOString();
    const size = Buffer.byteLength(
      stamp + lvl + module + (actor ?? "") + message + (detail ? JSON.stringify(detail) : ""),
    );
    db.insert(logs).values({ time: stamp, level: lvl, module, actor, message, detail, size }).run();
    if (total !== null) total += size;
  };
  return {
    configure: (p: Filter) => {
      f = p;
    },
    /** The stored entries' size in bytes. */
    bytes: () => {
      total ??= db.get<{ n: number }>(sql`SELECT coalesce(sum(size), 0) AS n FROM logs`).n;
      return total;
    },
    /** Entries were removed: the next `bytes()` reads the sum again. */
    recount: () => {
      total = null;
    },
    write(line: string) {
      // Pino writes the level first; debug (20) and tier-debug lines stay out of the console.
      if (!line.startsWith('{"level":2') && !line.includes('"tier":"debug"'))
        out.write(consoleCopy(line));
      if (!f.logActive) return;
      try {
        insert(line);
      } catch {
        // Dropped: logging the failure would come straight back here.
      }
    },
  };
}

/** Removes lines older than the retention, then the oldest beyond the max; returns how many went. */
export function pruneLogs(
  db: Db,
  p: Pick<Preferences, "logRetentionDays" | "logMaxEntries">,
): number {
  const cutoff = new Date(Date.now() - p.logRetentionDays * 86_400_000).toISOString();
  const old = db.delete(logs).where(lt(logs.time, cutoff)).run().changes;
  db.run(
    sql`DELETE FROM logs WHERE id <= (SELECT id FROM logs ORDER BY id DESC LIMIT 1 OFFSET ${p.logMaxEntries})`,
  );
  const beyond = db.get<{ removed: number }>(sql`SELECT changes() AS removed`).removed;
  return old + beyond;
}

/** The hourly prune: skipped while Log rotation is off (nothing is removed then). */
export function pruneIfRotating(db: Db): number {
  const p = readPreferences(db);
  return p.logRotation ? pruneLogs(db, p) : 0;
}
