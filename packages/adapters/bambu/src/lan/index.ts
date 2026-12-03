import { readJobPlate, readJobTotals } from "@3d-maker-suite/3mf";
import {
  type EarlierJob,
  type IntegrationAdapter,
  type IntegrationContext,
  IntegrationError,
  type OpenJob,
  type PrinterSnapshot,
  sameJob,
} from "@3d-maker-suite/core";
import mqtt from "mqtt";
import { z } from "zod";
import { download } from "./ftps.ts";
import {
  endOf,
  isEnd,
  isRunning,
  type Job,
  mergeReport,
  modulesOf,
  notedMapping,
  openJobOf,
  type Report,
  startOf,
  taskOf,
  toSnapshot,
  totalsOnSlots,
  used,
  versionSchema,
} from "./map.ts";
import { type Announce, watchPrinters } from "./ssdp.ts";

// Bambu LAN (ADR-0015): one printer's local MQTT feed over TLS, signed in with its access code.
// Works while the printer stays on the cloud, with LAN Only and Developer mode off (A1, Step 1),
// next to a Bambu Cloud source of the same printer (matched by serial) or alone. Read-only: the
// only requests sent are `get_version` and `pushall`, and the job file is read over FTPS.
// A raw message is never logged: the feed also carries the access code when another client asks
// for it (`system: get_access_code`), and only the `print` and version parts are kept.

const MQTT_PORT = 8883;
/** How long a sign-in may take before the printer counts as unreachable. */
const READY_MS = 10_000;
/** The first status read waits this long for the printer's full report. */
const FIRST_READ_MS = 8_000;
/**
 * A job file that can't be read yet is tried again on a later report, this long after each failed
 * try (the last one repeats), for as long as the job runs. A cloud-sent file is still downloading
 * when the job starts, and the printer sends it at about 180 KB/s while it prints (Step 8h).
 */
const BACKOFF_MS = [10_000, 30_000, 60_000, 300_000];

/** The printer has the whole job file: it says so, or it prints. */
const fileReady = (r: Report) =>
  r.gcode_state === "RUNNING" ||
  r.gcode_state === "PAUSE" ||
  (isRunning(r) && String(r.gcode_file_prepare_percent) === "100");

const isZip = (b: Buffer) => b[0] === 0x50 && b[1] === 0x4b;

// /cache is where a print sent to the printer lands (A1, Steps 1 and 8h); the others are guesses
// for a print started from the SD card.
const pathsOf = (file: string) => [
  ...new Set(
    file.startsWith("/")
      ? [file, file.replace(/^\/(mnt\/)?sdcard/, "")]
      : [`/cache/${file}`, `/${file}`],
  ),
];

const whyOf = (e: unknown) =>
  e instanceof IntegrationError && e.code === "auth_required" ? "refused" : "unreachable";

export const bambuLanConfigSchema = z
  .object({
    /** The printer's IP. Unset: found by its broadcast, which a server in bridged Docker doesn't get. */
    host: z.string().trim().max(255).optional(),
    /** On the printer's screen and in Bambu Studio's device page. Unset: read from the printer. */
    serial: z.string().trim().max(64).optional(),
  })
  .refine((c) => !!c.host || !!c.serial, { message: "host or serial" });
type Config = z.infer<typeof bambuLanConfigSchema>;

/** On the printer's screen (A1: Settings → LAN Only Mode; X1, P1: Settings → Network). */
export const bambuLanSecretsSchema = z.object({ accessCode: z.string().min(1) });

/** The part of mqtt.js's client the adapter uses, so tests can feed it the fixtures. */
export interface MqttLink {
  on(event: "connect", cb: () => void): unknown;
  on(event: "message", cb: (topic: string, payload: Buffer) => void): unknown;
  on(event: "error", cb: (err: Error & { code?: number | string }) => void): unknown;
  on(event: "close" | "offline" | "reconnect", cb: () => void): unknown;
  subscribe(topic: string): unknown;
  publish(topic: string, payload: string): unknown;
  end(force?: boolean): unknown;
  /**
   * The current attempt's socket: it says when TCP connects, and the printer's certificate on it
   * is issued to its serial.
   */
  stream?: unknown;
}

export interface LanDeps {
  connect(url: string, opts: { username: string; password: string }): MqttLink;
  download: typeof download;
  watch: typeof watchPrinters;
}

/** The real MQTT connection; a test points it at a local socket. */
export const connectMqtt: LanDeps["connect"] = (url, opts) =>
  mqtt.connect(url, {
    ...opts,
    // Signed by Bambu's own CA ("BBL CA"), not one Node knows.
    // ponytail: pin Bambu's CA if a printer on a shared network ever needs it.
    rejectUnauthorized: false,
    reconnectPeriod: 5_000,
    connectTimeout: READY_MS,
  }) as unknown as MqttLink;

const realDeps: LanDeps = {
  connect: connectMqtt,
  download,
  watch: watchPrinters,
};

const MODELS: Record<string, string> = {
  N1: "A1 mini",
  N2S: "A1",
  C11: "P1P",
  C12: "P1S",
  C13: "X1E",
  "3DPrinter-X1-Carbon": "X1 Carbon",
  "3DPrinter-X1": "X1",
  O1D: "H2D",
};

/** One connection to the printer, with what it reported so far. */
function link(
  ctx: IntegrationContext,
  deps: LanDeps,
  code: string,
  /** Told when what a read would return changed (not for the read time alone). */
  onChange: () => void = () => {},
  /** The jobs the caller's tracker still follows (`readStatus`). */
  following: () => OpenJob[] = () => [],
) {
  const config = ctx.config as Config;
  const { log } = ctx;
  let serial = config.serial || undefined;
  let announced: Announce | undefined;
  let host = config.host || undefined;
  let client: MqttLink | undefined;
  let connected = false;
  /** TCP answered on this attempt, but the sign-in hasn't gone through. */
  let reached = false;
  let authFailed = false;
  let report: Report = {};
  let model: string | undefined;
  /** Its accessories (an AMS), from `get_version`, asked again on every connect. */
  let modules: PrinterSnapshot["modules"] = [];
  let job: Job = {};
  /** An end the next read must return, even if the printer moved on before it. */
  let pendingEnd: PrinterSnapshot | undefined;
  /**
   * An end that waits for one last read of the job file: the first end a read returns becomes the
   * print. Until then a read returns the job as it was just before it ended.
   */
  let held: { before: PrinterSnapshot; end: Report; at: string } | undefined;
  let endTried = false;
  let reading = false;
  let fails = 0;
  let nextTry = 0;
  /** Counts jobs: a file read late still belongs to the job it was read for, ended or not. */
  let jobNo = 0;
  /** The file of a job the caller still follows and the report no longer shows (Step 15d). */
  let earlier: EarlierJob | undefined;
  /** The download under way: one file at a time, as the printer takes few connections. */
  let queue: Promise<void> | undefined;
  const waiting = new Set<() => void>();
  const changed = () => {
    for (const w of waiting) w();
  };
  const abort = new AbortController();
  /** Full reports seen: a `pushall` is answered by one. */
  let fulls = 0;
  const request = (body: object) =>
    client?.publish(`device/${serial}/request`, JSON.stringify(body));
  const pushall = () => request({ pushing: { sequence_id: "0", command: "pushall" } });
  /** What a read would return, without its time and without using up a pending end. */
  const look = () => {
    if (authFailed) return "refused";
    if (!serial) return "";
    if (pendingEnd) return JSON.stringify({ ...pendingEnd, at: "" });
    if (held) return JSON.stringify({ ...held.before, at: "" });
    if (!connected || typeof report.gcode_state !== "string") return "offline";
    return JSON.stringify(toSnapshot(serial, report, "", job, model, modules));
  };
  const looked = () => look() + (earlier ? JSON.stringify(earlier) : "");
  let signalled = looked();
  /** Calls `onChange` when the snapshot differs from the one last signalled. */
  const signal = () => {
    const now = looked();
    if (now === signalled) return;
    signalled = now;
    onChange();
  };

  function onPrint(print: Report) {
    const start = startOf(print);
    if (start) {
      // A new print sent to the printer: its slots, plate and start come with it.
      release();
      newJob({ start });
      return;
    }
    const before = report;
    report = mergeReport(report, print);
    const [was, now] = [taskOf(before), taskOf(report)];
    const started = job.start && (!job.start.taskId || job.start.taskId === now);
    if (was && now && was !== now && !started) {
      // Another job than the one kept, its start not seen (the connection was down): it starts
      // afresh, without the other's file and totals.
      release();
      newJob({});
    }
    const wasRunning = isRunning(before);
    if (isRunning(report) && !wasRunning && job.end) {
      // Started without a start command we saw (on the printer, or before we were watching).
      release();
      newJob({});
    }
    const file = report.gcode_file;
    if (isRunning(report) && typeof file === "string" && file && file !== job.file)
      job = { ...job, file };
    if (isEnd(report) && before.gcode_state !== report.gcode_state && !job.end) {
      const at = new Date().toISOString();
      // First seen already ended (the app was down): when the tracker still follows this job, its
      // file is read now, by the name it kept, else the job's own (Step 15b). Any other end seen
      // this way is old news, and nothing is downloaded.
      const missed =
        serial && before.gcode_state === undefined
          ? openJobOf(following(), serial, report)
          : undefined;
      if (missed) {
        const name = report.subtask_name;
        job = { ...job, file: missed.file ?? (name ? `${name}.3mf` : undefined) };
      }
      if (serial)
        held = {
          // `offline` keeps the tracker's job open until the end is let go.
          before: missed
            ? { printerExternalId: serial, at, state: "offline", slots: [] }
            : toSnapshot(serial, before, at, job, model, modules),
          end: report,
          at,
        };
      job = { ...job, end: endOf(report) };
      endTried = false;
    }
    readFile();
  }

  function newJob(next: Job) {
    job = next;
    fails = 0;
    nextTry = 0;
    jobNo++;
  }

  /** In the text: a connector's log keeps only that. Never the access code, only why and where. */
  const sayUnread = (why: NonNullable<Job["unread"]>) =>
    log.info(
      { reason: why.reason, paths: why.paths },
      `bambu job file not read (${[why.reason, ...(why.paths ?? [])].join(", ")}): no grams from it`,
    );

  /** Lets a held end go, with whatever the file gave; says once why there are no grams. */
  function release() {
    if (!held || !serial) return;
    if (!job.totals?.length && job.unread) sayUnread(job.unread);
    pendingEnd = toSnapshot(serial, held.end, held.at, job, model, modules);
    held = undefined;
    signal();
  }

  function fetchFile(at: string, path: string) {
    const run = () => deps.download(at, code, path, abort.signal);
    const next = queue ? queue.then(run) : run();
    const done: Promise<void> = next
      .then(
        () => {},
        () => {},
      )
      .then(() => {
        if (queue === done) queue = undefined;
      });
    queue = done;
    return next;
  }

  /** The job file and its totals, from the first path that has it whole. */
  async function jobFile(at: string, paths: string[]) {
    for (const path of paths) {
      const bytes = await fetchFile(at, path);
      // Not there, or not all there yet: a 3MF still downloading doesn't open as a zip.
      if (!bytes || (/\.3mf$/i.test(path) && !isZip(bytes))) continue;
      const totals = await readJobTotals(bytes).catch(() => undefined);
      if (totals) return { bytes, totals };
    }
  }

  /** The mapping in the printer's note beside a job file, only when the note is that job's. */
  async function noteOf(at: string, bytes: Buffer, name: string, id: string) {
    if (!isZip(bytes)) return;
    const plate = await readJobPlate(bytes).catch(() => undefined);
    if (!plate) return;
    const note = await fetchFile(at, `/cache/${plate}_${name}.bbl`);
    return note && notedMapping(note, id);
  }

  /**
   * The job's 3MF from the printer: the grams per filament (ADR-0015, "Grams"). Tried once the
   * printer has the whole file, then again with a backoff until it reads, and one last time when
   * the job ends, by the name kept for it.
   */
  function readFile() {
    if (reading) return;
    if (held) {
      if (endTried || job.totals?.length || job.unread?.reason === "unplaced") return release();
      endTried = true;
    } else if (job.totals?.length || !fileReady(report) || Date.now() < nextTry) return;
    const file = job.file;
    const at = host;
    if (!file || !at) return release();
    reading = true;
    const forJob = jobNo;
    const started = job.start?.mapping;
    const { subtask_id: id, subtask_name: name } = report;
    const active = Number((report.ams as { tray_now?: unknown } | undefined)?.tray_now);
    const paths = pathsOf(file);
    void (async () => {
      let unread: Job["unread"] = { reason: "not_found", paths };
      try {
        const found = await jobFile(at, paths);
        if (found) {
          // Without the start command, the slots are in the printer's own note beside the file.
          const mapping =
            !started && id && id !== "0" && name
              ? await noteOf(at, found.bytes, String(name), String(id))
              : undefined;
          if (mapping && jobNo === forJob) job = { ...job, mapping };
          const totals = totalsOnSlots(found.totals, started ?? mapping, active);
          if (totals.length) {
            unread = undefined;
            if (jobNo === forJob) job = { ...job, totals, unread: undefined };
          } else unread = { reason: "unplaced" };
        }
      } catch (e) {
        unread = { reason: whyOf(e) };
      }
      reading = false;
      if (jobNo !== forJob) return;
      if (unread) {
        job = { ...job, unread };
        nextTry = Date.now() + (BACKOFF_MS[Math.min(fails, BACKOFF_MS.length - 1)] ?? 0);
        fails++;
      }
      if (held) readFile();
      else signal();
    })();
  }

  /**
   * The file of a job the printer no longer shows (Step 15d), read once. It may be another job's by
   * now (the same name printed again), so its totals count only when the note beside it still
   * carries that job's id; the note also says the slots.
   */
  function readEarlier({ id, title, file }: OpenJob & { id: string }) {
    earlier = { id, reading: true };
    const at = host;
    const name = file ?? (title ? `${title}.3mf` : undefined);
    const paths = name ? pathsOf(name) : [];
    void (async () => {
      let result: EarlierJob = { id, fileUnread: { reason: "not_found", paths } };
      try {
        const found = at && title ? await jobFile(at, paths) : undefined;
        const mapping = at && title && found ? await noteOf(at, found.bytes, title, id) : undefined;
        if (found && mapping) {
          const totals = totalsOnSlots(found.totals, mapping);
          result = totals.length
            ? { id, slots: mapping.filter(used), totals }
            : { id, fileUnread: { reason: "unplaced" } };
        }
      } catch (e) {
        result = { id, fileUnread: { reason: whyOf(e) } };
      }
      if (earlier?.id !== id) return;
      earlier = result;
      if (result.fileUnread) sayUnread(result.fileUnread);
      signal();
    })();
  }

  /** The snapshot, with the read of a job the caller follows and this one no longer shows. */
  function withEarlier(snap: PrinterSnapshot): PrinterSnapshot {
    if (snap.state === "offline") return snap;
    const open = following().filter((j) => j.printerExternalId === snap.printerExternalId);
    if (earlier && !open.some((j) => j.id === earlier?.id)) earlier = undefined;
    if (!earlier) {
      // As the tracker decides that a job is gone.
      const lost = open.find((j) => j.id && (snap.state === "idle" || !sameJob(j, snap.job)));
      if (lost?.id) readEarlier({ ...lost, id: lost.id });
    }
    return earlier ? { ...snap, earlier } : snap;
  }

  /** What the printer shows now, using up a pending end. */
  function current(): PrinterSnapshot | undefined {
    if (authFailed) throw new IntegrationError("auth_required");
    if (!serial) return;
    const at = new Date().toISOString();
    if (pendingEnd) {
      // When it ended, not when it was read: a held end waits for the job file (Step 8h).
      const end = pendingEnd;
      pendingEnd = undefined;
      return end;
    }
    if (held) return { ...held.before, at };
    if (!connected || typeof report.gcode_state !== "string")
      return { printerExternalId: serial, at, state: "offline", slots: [] };
    return toSnapshot(serial, report, at, job, model, modules);
  }

  function onMessage(payload: Buffer) {
    let msg: unknown;
    try {
      msg = JSON.parse(payload.toString("utf8"));
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;
    const { print, info } = msg as { print?: unknown; info?: unknown };
    if (print && typeof print === "object") {
      const p = print as Report;
      if (p.command === "push_status" && p.msg === 0) fulls++;
      onPrint(p);
    }
    const v = versionSchema.safeParse(info);
    if (v.success) {
      const name = v.data.module.find((m) => m.name === "ota")?.product_name;
      if (name) model = name.replace(/^Bambu Lab\s+/i, "");
      modules = modulesOf(v.data.module);
    }
    changed();
    signal();
  }

  /**
   * Why there is no connection. A printer takes only a few: at its limit the A1 accepts TCP on 8883
   * and never finishes the TLS handshake (6.4.0 Step 15c).
   */
  const unconnected = () => new IntegrationError(!connected && reached ? "busy" : "unreachable");

  function open(at: string) {
    client?.end(true);
    connected = false;
    modules = [];
    const c = deps.connect(`mqtts://${at}:${MQTT_PORT}`, { username: "bblp", password: code });
    client = c;
    /** Each attempt has its own socket. */
    const attempt = () => {
      if (client !== c) return;
      reached = false;
      (c.stream as { once?(event: "connect", cb: () => void): unknown } | undefined)?.once?.(
        "connect",
        () => {
          if (client === c) reached = true;
        },
      );
    };
    attempt();
    // mqtt.js says so just before it makes the new socket.
    c.on("reconnect", () => queueMicrotask(attempt));
    c.on("connect", () => {
      if (client !== c) return;
      connected = true;
      reached = false;
      authFailed = false;
      const cert = (
        c.stream as { getPeerCertificate?(): { subject?: { CN?: string } } } | undefined
      )?.getPeerCertificate?.();
      serial ??= cert?.subject?.CN || undefined;
      if (!serial) {
        log.warn({}, "bambu printer didn't say its serial: set it in the integration");
        return;
      }
      c.subscribe(`device/${serial}/report`);
      request({ info: { sequence_id: "0", command: "get_version" } });
      pushall();
      signal();
    });
    c.on("message", (_topic, payload) => {
      if (client === c) onMessage(payload);
    });
    c.on("error", (e) => {
      // MQTT 3.1.1 refusals: 4 = bad user name or password, 5 = not authorized.
      if (e.code === 4 || e.code === 5) authFailed = true;
      log.debug({ code: e.code ?? (e as Error).name }, "bambu printer connection failed");
      changed();
      signal();
    });
    for (const event of ["close", "offline"] as const)
      c.on(event, () => {
        if (client !== c) return;
        connected = false;
        changed();
        signal();
      });
  }

  const unwatch = deps.watch(
    (a) => {
      if (serial ? a.serial !== serial : a.host !== config.host) return;
      serial ??= a.serial;
      announced = a;
      // It moved to another IP (DHCP): follow it by its serial.
      if (a.host !== host) {
        log.info({}, "bambu printer found at a new address");
        host = a.host;
        open(a.host);
      }
    },
    (port, err) => log.debug({ port, err }, "bambu printer broadcast not heard"),
  );
  // The broadcast may have placed it already.
  if (host && !client) open(host);

  return {
    code,
    get host() {
      return host;
    },
    get serial() {
      return serial;
    },
    get model() {
      return model ?? (announced?.modelCode && MODELS[announced.modelCode]) ?? undefined;
    },
    get name() {
      return announced?.name || undefined;
    },
    get report() {
      return report;
    },
    /** Waits until `ok` holds or `ms` pass; throws the sign-in's failure. */
    async until(ok: () => boolean, ms: number) {
      const end = Date.now() + ms;
      while (!ok() && !authFailed && Date.now() < end) {
        await new Promise<void>((r) => {
          const done = () => {
            clearTimeout(t);
            waiting.delete(done);
            r();
          };
          const t = setTimeout(done, end - Date.now());
          waiting.add(done);
        });
      }
      if (authFailed) throw new IntegrationError("auth_required");
      return ok();
    },
    ready: () => connected && typeof report.gcode_state === "string",
    unconnected,
    /** Asks for the full report again and waits for it. */
    async readNow() {
      if (authFailed) throw new IntegrationError("auth_required");
      if (!connected) throw unconnected();
      const before = fulls;
      pushall();
      if (!(await this.until(() => fulls > before, READY_MS)))
        throw new IntegrationError("unreachable");
    },
    snapshot(): PrinterSnapshot | undefined {
      const snap = current();
      return snap && withEarlier(snap);
    },
    close() {
      abort.abort();
      unwatch();
      client?.end(true);
      client = undefined;
    },
  };
}

export function bambuLanAdapter(deps: Partial<LanDeps> = {}): IntegrationAdapter {
  const use = { ...realDeps, ...deps };
  /**
   * Every source's live feed. A printer takes only a few connections (the A1 refused a fourth on
   * 2026-12-03, 6.4.0 Step 15): a Test of the same printer and code answers over one of these.
   */
  const feeds = new Set<ReturnType<typeof link>>();
  return {
    id: "bambu-lan",
    kind: "host",
    capabilities: ["printers", "printerStatus"],
    readsNow: true,
    configSchema: bambuLanConfigSchema,
    configAnyOf: ["host", "serial"],
    secretsSchema: bambuLanSecretsSchema,
    create: (ctx) => {
      const code = () => ctx.secrets.get("accessCode");
      /** The live feed, kept for status reads until the source stops. */
      let live: ReturnType<typeof link> | undefined;
      /** The jobs the caller still follows, as its last status read said. */
      let open: OpenJob[] = [];
      const listeners = new Set<() => void>();
      ctx.signal.addEventListener("abort", () => live?.close(), { once: true });

      /** A short connection for a test or a listing: the full report and the model, then closed. */
      async function once<T>(fn: (l: ReturnType<typeof link>) => T): Promise<T> {
        const key = await code();
        if (!key) throw new IntegrationError("auth_required");
        const config = ctx.config as Config;
        const same = [...feeds].find(
          (f) =>
            f.ready() &&
            f.code === key &&
            (!config.host || f.host === config.host) &&
            (!config.serial || f.serial === config.serial),
        );
        if (same) return fn(same);
        const l = link(ctx, use, key);
        try {
          if (!(await l.until(() => l.ready() && !!l.model, READY_MS)) && !l.ready())
            throw l.unconnected();
          return fn(l);
        } finally {
          l.close();
        }
      }

      const printer = (l: ReturnType<typeof link>) => {
        const serial = l.serial ?? "";
        const nozzle = Number(l.report.nozzle_diameter);
        return {
          externalId: serial,
          serial,
          name: l.name || (l.model ? `Bambu Lab ${l.model}` : serial),
          brand: "Bambu Lab",
          model: l.model ?? "",
          ...(nozzle > 0 && { nozzleDiameterMm: nozzle }),
        };
      };

      /** The live feed, opened on first use and its first report waited for. */
      async function watching() {
        if (live) return live;
        const key = await code();
        if (!key) throw new IntegrationError("auth_required");
        // Opened meanwhile by another call: one feed only.
        if (live) return live;
        const l = link(
          ctx,
          use,
          key,
          () => {
            for (const listener of listeners) listener();
          },
          () => open,
        );
        live = l;
        feeds.add(l);
        ctx.signal.addEventListener("abort", () => feeds.delete(l), { once: true });
        if (ctx.signal.aborted) {
          feeds.delete(l);
          l.close();
        }
        await l.until(l.ready, FIRST_READ_MS);
        return l;
      }

      return {
        test: async () => {
          try {
            await once(() => undefined);
            return { ok: true };
          } catch (e) {
            return { ok: false, code: e instanceof IntegrationError ? e.code : "unknown" };
          }
        },
        profile: () => once((l) => ({ name: printer(l).name })),
        printers: { listPrinters: () => once((l) => [printer(l)]) },
        status: {
          readStatus: async (jobs) => {
            open = jobs ?? [];
            const snap = (await watching()).snapshot();
            return snap ? [snap] : [];
          },
          readNow: async () => (await watching()).readNow(),
          onChange: (listener: () => void) => {
            listeners.add(listener);
            return () => void listeners.delete(listener);
          },
        },
      };
    },
  };
}
