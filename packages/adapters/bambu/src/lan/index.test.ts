import { EventEmitter, once } from "node:events";
import { readFileSync } from "node:fs";
import { type AddressInfo, createServer, type Socket } from "node:net";
import {
  fillGrams,
  IntegrationError,
  type IntegrationInstance,
  openJobs,
  printerSnapshotSchema,
  type TrackedJob,
  type TrackedPrint,
  type TrackerState,
  track,
} from "@3d-maker-suite/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { download } from "./ftps.ts";
import { bambuLanAdapter, connectMqtt, type LanDeps, type MqttLink } from "./index.ts";
import { modulesOf, toSnapshot, totalsOnSlots, versionSchema } from "./map.ts";
import { type Announce, parseNotify } from "./ssdp.ts";

// The Step 1 fixtures (fixtures/lan/SOURCE.md) played through a fake MQTT link, as the A1 sent
// them, with the job tracker reading the status after each message.

const fixture = (name: string) =>
  readFileSync(new URL(`../../fixtures/lan/${name}`, import.meta.url), "utf8");
const json = (name: string) => JSON.parse(fixture(name));
type Recorded = { at: string; msg: unknown }[];
const SERIAL = "00M00A000000001";
const CODE = "12345678";
/** Bambu Studio's job file of `single_color.3mf`: one filament, 18.73 g (its 4th filament). */
const JOB_3MF = readFileSync(
  new URL("../../../../3mf/fixtures/job-headers/bambu-studio.gcode.3mf", import.meta.url),
);

class FakeLink extends EventEmitter implements MqttLink {
  subscribed: string[] = [];
  published: { topic: string; body: unknown }[] = [];
  ended = false;
  stream = Object.assign(new EventEmitter(), {
    getPeerCertificate: () => ({ subject: { CN: SERIAL } }),
  });
  url: string;
  constructor(url: string) {
    super();
    this.url = url;
  }
  subscribe(topic: string) {
    this.subscribed.push(topic);
  }
  publish(topic: string, payload: string) {
    this.published.push({ topic, body: JSON.parse(payload) });
  }
  end() {
    this.ended = true;
  }
  send(msg: unknown) {
    this.emit("message", `device/${SERIAL}/report`, Buffer.from(JSON.stringify(msg)));
  }
}

function setup(
  opts: {
    config?: Record<string, unknown>;
    /** What the printer does once it is connected; default: connect, version, full report. */
    onConnect?: (l: FakeLink) => void;
    file?: Buffer;
    /** What the printer's FTPS gives for a path; default: the job file in /cache. */
    download?: (path: string) => Promise<Buffer | undefined>;
  } = {},
) {
  const links: FakeLink[] = [];
  // As the real one: a new listener hears the latest announces first.
  const announces: Announce[] = [];
  const listeners = new Set<(a: Announce) => void>();
  const announce = (a: Announce) => {
    announces.push(a);
    for (const l of listeners) l(a);
  };
  const downloads: string[] = [];
  /** When each download was asked for. */
  const triedAt: number[] = [];
  const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const deps: LanDeps = {
    connect: (url) => {
      const l = new FakeLink(url);
      links.push(l);
      queueMicrotask(() =>
        (
          opts.onConnect ??
          ((x) => {
            x.emit("connect");
            x.send(json("version.json"));
            x.send(json("pushall-idle.json"));
          })
        )(l),
      );
      return l;
    },
    download: async (_host, code, path) => {
      expect(code).toBe(CODE);
      downloads.push(path);
      triedAt.push(Date.now());
      if (opts.download) return opts.download(path);
      return path.startsWith("/cache/") ? (opts.file ?? JOB_3MF) : undefined;
    },
    watch: (l) => {
      listeners.add(l);
      for (const a of announces) l(a);
      return () => listeners.delete(l);
    },
  };
  const adapter = bambuLanAdapter(deps);
  const abort = new AbortController();
  const create = adapter.create;
  if (!create) throw new Error("no create");
  const make = (config: Record<string, unknown> = {}, key = CODE) =>
    create({
      config: adapter.configSchema.parse({ host: "192.0.2.10", ...config }),
      secrets: {
        get: async (k) => (k === "accessCode" ? key : undefined),
        set: async () => {},
        delete: async () => {},
      },
      log,
      signal: abort.signal,
    });
  const src: IntegrationInstance = make(opts.config);
  return { src, make, links, downloads, triedAt, log, abort, announce };
}

/** Plays a recorded print, reading the status after every message (or only where `readAt` says). */
async function play(
  name: string,
  readAt: (i: number) => boolean = () => true,
  opts: Parameters<typeof setup>[0] = {},
) {
  vi.useFakeTimers({ toFake: ["Date"] });
  const s = setup(opts);
  const prints: TrackedPrint[] = [];
  let state: TrackerState = { phase: "idle" };
  const read = async () => {
    for (const snap of (await s.src.status?.readStatus()) ?? []) {
      const out = track(state, printerSnapshotSchema.parse(snap));
      state = out.state;
      prints.push(...out.prints);
    }
  };
  await read(); // connects, reads the idle printer
  const link = s.links[0];
  if (!link) throw new Error("not connected");
  for (const [i, m] of (json(name) as Recorded).entries()) {
    vi.setSystemTime(new Date(m.at));
    const before = s.downloads.length;
    link.send(m.msg);
    // The job file is read in the background: give it the time it takes.
    await new Promise((r) => setTimeout(r, s.downloads.length > before ? 100 : 0));
    if (readAt(i)) await read();
  }
  return { ...s, link, prints };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Bambu LAN, the A1 fixtures through the job tracker", () => {
  it("records the finished print with the cloud's task id, plate, slot, tag and the file's grams", async () => {
    const { prints, downloads, link } = await play("print-1-finish.json");
    expect(link.url).toBe("mqtts://192.0.2.10:8883");
    expect(link.subscribed).toEqual([`device/${SERIAL}/report`]);
    // Only the two read requests.
    expect(link.published.map((p) => Object.values(p.body as object)[0].command)).toEqual([
      "get_version",
      "pushall",
    ]);
    expect(downloads).toEqual(["/cache/test-print.3mf"]);
    expect(prints).toHaveLength(1);
    const [p] = prints;
    expect(p?.print).toEqual({
      externalId: "100000001",
      peerId: "100000001",
      printerExternalId: SERIAL,
      title: "test-print",
      plate: 3,
      // The start command's time: the cloud's own start, to the second.
      startedAt: "2026-11-14T11:25:04.000Z",
      durationSec: 1200,
      outcome: "success",
      filaments: [
        {
          slot: 0,
          material: "PLA",
          colorHex: "#f7d959",
          rfid: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB1",
          // The filament preset set for the tray (6.5.0 Step 12f).
          presetCode: "GFA01",
        },
      ],
    });
    expect(p?.partial).toBe(false);
    // One filament on one slot: the file's total lands on it.
    expect(p?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
    expect(
      fillGrams(p?.print ?? ({} as never), p?.job ?? {}, { file: p?.job.totals }).filaments[0],
    ).toMatchObject({ grams: 18.73, gramsSource: "file" });
  });

  it("records the cancel as cancelled, its grams the file's total by the layer it reached", async () => {
    const { prints } = await play("print-2-failed.json");
    expect(prints).toHaveLength(1);
    const [p] = prints;
    expect(p?.print).toMatchObject({
      externalId: "100000005",
      peerId: "100000005",
      outcome: "cancelled",
      startedAt: "2026-11-14T11:49:26.000Z",
    });
    expect(p?.print.failureReason).toBeUndefined();
    expect(p?.job).toMatchObject({ layer: 6, totalLayers: 45 });
    // The printer's 40% counts time: the layer gives the share of the material (ADR-0015).
    const filled = fillGrams(p?.print ?? ({} as never), p?.job ?? {}, { file: p?.job.totals });
    expect(filled.filaments[0]).toMatchObject({
      grams: 2.5,
      gramsEstimated: true,
      gramsSource: "file",
    });
  });

  it("still says cancelled when the printer reset its error code before the read", async () => {
    // Reads only before the job and after the last message: `print_error` is back to 0 by then.
    const messages = json("print-2-failed.json") as Recorded;
    const failed = messages.findIndex(
      (m) => (m.msg as { print?: { gcode_state?: string } }).print?.gcode_state === "FAILED",
    );
    const { prints } = await play(
      "print-2-failed.json",
      (i) => i < failed || i === messages.length - 1,
    );
    expect(prints.map((p) => p.print.outcome)).toEqual(["cancelled"]);
  });
});

describe("Bambu LAN, reading the job file (Step 8h)", () => {
  const at = (iso: string) => Date.parse(iso);
  const cacheTries = (s: { downloads: string[]; triedAt: number[] }) =>
    s.triedAt.filter((_, i) => s.downloads[i]?.startsWith("/cache/"));
  /** The job file appears at `from` (a cloud-sent file still downloading before). */
  const appearsAt = (from: string, early?: Buffer) => async (path: string) =>
    path.startsWith("/cache/") ? (Date.now() >= at(from) ? JOB_3MF : early) : undefined;

  it("reads a file that was missing on the first tries later in the job, with a backoff", async () => {
    const s = await play("print-1-finish.json", undefined, {
      download: appearsAt("2026-11-14T11:30:00.000Z"),
    });
    expect(s.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
    expect(s.prints[0]?.job.fileUnread).toBeUndefined();
    const tries = cacheTries(s);
    // 10 s, 30 s, 1 min, then every 5 min: never two tries closer than the backoff.
    const gaps = tries.slice(1).map((t, i) => t - (tries[i] ?? 0));
    for (const [i, gap] of gaps.entries())
      expect(gap).toBeGreaterThanOrEqual([10_000, 30_000, 60_000, 300_000][Math.min(i, 3)] ?? 0);
    expect(tries.at(-1)).toBeGreaterThanOrEqual(at("2026-11-14T11:30:00.000Z"));
    expect(s.log.info).not.toHaveBeenCalled();
  });

  it("tries nothing before the printer has the whole file", async () => {
    // print-2: PREPARE at 11:49:30 says 0 % of the file, RUNNING comes at 11:49:39.
    const s = await play("print-2-failed.json");
    expect(cacheTries(s)[0]).toBeGreaterThanOrEqual(at("2026-11-14T11:49:39.264Z"));
    expect(s.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
  });

  it("tries once more after the end, by the name it kept, and the print has its grams", async () => {
    // There only once the job ended: the end message clears `gcode_file`.
    const s = await play("print-1-finish.json", undefined, {
      download: appearsAt("2026-11-14T11:45:03.932Z"),
    });
    expect(s.downloads.at(-1)).toBe("/cache/test-print.3mf");
    expect(s.prints).toHaveLength(1);
    expect(s.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
    // Ended when the printer said so, not when the file was read.
    expect(s.prints[0]?.print.durationSec).toBe(1200);
  });

  it("counts a 3MF that isn't a whole zip yet as not there", async () => {
    const s = await play("print-1-finish.json", undefined, {
      download: appearsAt("2026-11-14T11:30:00.000Z", Buffer.from("partial download")),
    });
    expect(s.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
    expect(cacheTries(s).length).toBeGreaterThan(1);
  });

  it.each([
    [
      "not_found",
      async (): Promise<Buffer | undefined> => undefined,
      { reason: "not_found", paths: ["/cache/test-print.3mf", "/test-print.3mf"] },
    ],
    [
      "refused",
      async (): Promise<Buffer | undefined> => {
        throw new IntegrationError("auth_required");
      },
      { reason: "refused" },
    ],
    [
      "unreachable",
      async (): Promise<Buffer | undefined> => {
        throw new IntegrationError("unreachable");
      },
      { reason: "unreachable" },
    ],
    [
      "unplaced",
      async (): Promise<Buffer | undefined> =>
        readFileSync(new URL("../../../../3mf/fixtures/unsliced.3mf", import.meta.url)),
      { reason: "unplaced" },
    ],
  ] as const)(
    "says once per job why the grams weren't read: %s",
    async (reason, download, unread) => {
      const s = await play("print-1-finish.json", undefined, { download });
      expect(s.prints).toHaveLength(1);
      expect(s.prints[0]?.job.totals).toBeUndefined();
      expect(s.prints[0]?.job.fileUnread).toEqual(unread);
      expect(s.log.info).toHaveBeenCalledTimes(1);
      const [fields, text] = s.log.info.mock.calls[0] ?? [];
      expect(fields).toMatchObject({ reason });
      expect(text).toContain(reason);
      expect(JSON.stringify(s.log.info.mock.calls)).not.toContain(CODE);
    },
  );
});

describe("Bambu LAN connection", () => {
  it("reads the serial from the printer's certificate and lists the printer", async () => {
    const { src, announce } = setup();
    announce({ serial: SERIAL, host: "192.0.2.10", modelCode: "N2S", name: "Becas" });
    expect(await src.printers?.listPrinters()).toEqual([
      {
        externalId: SERIAL,
        serial: SERIAL,
        name: "Becas",
        brand: "Bambu Lab",
        model: "A1",
        nozzleDiameterMm: 0.4,
      },
    ]);
    expect(await src.test()).toEqual({ ok: true });
  });

  // A printer allows only a few connections at once (6.4.0 Step 15): a Test while the source is
  // live answers over the connection that is already open.
  it("tests over the live connection, unless the address or the code differs", async () => {
    const s = setup();
    await s.src.status?.readStatus();
    expect(s.links).toHaveLength(1);
    expect(await s.make().test()).toEqual({ ok: true });
    expect(await s.make({ serial: SERIAL }).test()).toEqual({ ok: true });
    expect(s.links).toHaveLength(1);
    await s.make({ host: "192.0.2.11" }).test();
    expect(s.links).toHaveLength(2);
    await s.make({ serial: "00M00A000000002" }).test();
    expect(s.links).toHaveLength(3);
    await s.make({}, "00000000").test();
    expect(s.links).toHaveLength(4);
    s.abort.abort();
    await s.make().test();
    expect(s.links).toHaveLength(5);
  });

  it("follows the printer to a new address by its serial", async () => {
    const { src, links, announce } = setup({ config: { serial: SERIAL } });
    await src.status?.readStatus();
    announce({ serial: "OTHER", host: "192.0.2.99" });
    announce({ serial: SERIAL, host: "192.0.2.10" });
    expect(links).toHaveLength(1);
    announce({ serial: SERIAL, host: "192.0.2.20" });
    expect(links.map((l) => l.url)).toEqual(["mqtts://192.0.2.10:8883", "mqtts://192.0.2.20:8883"]);
    expect(links[0]?.ended).toBe(true);
  });

  it("finds the printer by its broadcast when only the serial is set", async () => {
    const { src, links, announce } = setup({ config: { host: undefined, serial: SERIAL } });
    expect(links).toHaveLength(0);
    const reading = src.status?.readStatus();
    announce({ serial: SERIAL, host: "192.0.2.30" });
    const [snap] = (await reading) ?? [];
    expect(links[0]?.url).toBe("mqtts://192.0.2.30:8883");
    expect(snap).toMatchObject({ printerExternalId: SERIAL, state: "idle" });
    expect(snap?.slots.map((s) => s.slot)).toEqual([0, 1, 2, 3]);
  });

  it("a wrong access code is the source's failure, not an offline printer", async () => {
    const refuse = (l: FakeLink) =>
      l.emit("error", Object.assign(new Error("Not authorized"), { code: 5 }));
    const { src } = setup({ onConnect: refuse });
    await expect(src.status?.readStatus()).rejects.toMatchObject({ code: "auth_required" });
    const other = setup({ onConnect: refuse });
    expect(await other.src.test()).toEqual({ ok: false, code: "auth_required" });
  });

  // The real MQTT client against a local socket (6.4.0 Step 15c): a printer at its connection
  // limit accepts TCP and never answers TLS; one that is off or elsewhere refuses TCP.
  it.each([
    ["busy", true],
    ["unreachable", false],
  ] as const)("says %s when TCP answers: %s, and TLS never does", async (code, listening) => {
    const held: Socket[] = [];
    const server = createServer((s) => held.push(s.on("error", () => {})));
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    if (!listening) server.close();
    let tried: (() => void) | undefined;
    const answered = new Promise<void>((r) => {
      tried = r;
    });
    const adapter = bambuLanAdapter({
      connect: (_url, opts) => {
        const link = connectMqtt(`mqtts://127.0.0.1:${port}`, opts);
        (link.stream as EventEmitter).once(listening ? "connect" : "error", () => tried?.());
        return link;
      },
      watch: () => () => {},
    });
    const src = adapter.create?.({
      config: { host: "127.0.0.1" },
      secrets: { get: async () => CODE, set: async () => {}, delete: async () => {} },
      log: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      signal: new AbortController().signal,
    });
    // The 10 s a sign-in gets are skipped; the socket is real.
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    try {
      const result = src?.test();
      await answered;
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await result).toEqual({ ok: false, code });
    } finally {
      for (const s of held) s.destroy();
      server.close();
    }
  });

  it("Read from printer says busy once TCP answers again but the sign-in doesn't", async () => {
    const { src, links } = setup();
    await src.status?.readStatus();
    const [link] = links;
    link?.emit("close");
    await expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "unreachable" });
    link?.stream.emit("connect");
    // Not this attempt's socket any more once it tries again.
    link?.emit("reconnect");
    await expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "unreachable" });
    link?.stream.emit("connect");
    await expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "busy" });
  });

  it("is offline when the connection drops, and closes when the source stops", async () => {
    const { src, links, abort } = setup();
    await src.status?.readStatus();
    links[0]?.emit("close");
    expect((await src.status?.readStatus())?.[0]?.state).toBe("offline");
    abort.abort();
    expect(links[0]?.ended).toBe(true);
  });

  it("never logs what the printer sends, the access code it broadcasts included", async () => {
    const { src, links, log } = setup();
    await src.status?.readStatus();
    links[0]?.send({ system: { command: "get_access_code", access_code: "SECRET99" } });
    links[0]?.emit("message", "x", Buffer.from("not json SECRET99"));
    links[0]?.emit("error", Object.assign(new Error("boom SECRET99"), { code: "ECONNRESET" }));
    await src.status?.readStatus();
    const logged = JSON.stringify(Object.values(log).flatMap((f) => f.mock.calls));
    expect(logged).not.toContain("SECRET99");
    expect(logged).not.toContain(CODE);
  });
});

describe("toSnapshot's slots", () => {
  it("are what is loaded, the back spool 254 and an AMS HT by its id; complete once reported", () => {
    const report = {
      gcode_state: "IDLE",
      ams: {
        ams: [
          { id: 0, tray: [{ id: 0, tray_type: "PLA", tray_color: "FF8800FF" }, { id: 1 }] },
          { id: 128, tray: [{ id: 0, tray_type: "PETG", tray_color: "000000FF" }] },
        ],
      },
      vt_tray: { tray_type: "TPU", tray_color: "FFFFFFFF" },
    };
    const s = toSnapshot(SERIAL, report, "2026-11-17T10:00:00.000Z", {});
    expect(s.physicalSlots).toBe(true);
    expect(s.slots.map((t) => t.slot)).toEqual([0, 128, 254]);
    // Each AMS's trays are in that unit (6.4.0 Step 15); the back spool is in none.
    expect(s.slots.map((t) => t.unit)).toEqual([0, 128, undefined]);
    // A report without its trays yet says nothing of them.
    expect(toSnapshot(SERIAL, { gcode_state: "IDLE" }, s.at, {}).physicalSlots).toBeUndefined();
  });

  it("carry the filament preset set for each tray, none when it is empty (6.5.0 Step 12f)", () => {
    const at = "2026-12-11T10:00:00.000Z";
    const { slots } = toSnapshot(SERIAL, json("pushall-drying.json").print, at, {});
    expect(slots.map((t) => [t.slot, t.presetCode])).toEqual([
      [0, "GFA01"],
      [2, "GFA19"],
      [3, "GFA01"],
    ]);
    const back = { vt_tray: { tray_type: "PLA", tray_color: "FFFFFFFF", tray_info_idx: "" } };
    expect(toSnapshot(SERIAL, back, at, {}).slots).toEqual([
      { slot: 254, material: "PLA", colorHex: "#ffffff" },
    ]);
  });
});

describe("toSnapshot's units (6.4.0 Step 12)", () => {
  const of = (print: Record<string, unknown>) =>
    printerSnapshotSchema.parse(toSnapshot(SERIAL, print, "2026-12-02T10:00:00.000Z", {})).units;
  /** As the A1's AMS 2 Pro reported on 2026-12-02 (fixtures/lan/SOURCE.md). */
  const pro = { id: "0", humidity: "2", humidity_raw: "39", temp: "21.8", info: "2003", tray: [] };

  it("an AMS that measures gives its percent and temperature; an AMS HT by its id", () => {
    expect(of({ ams: { ams: [pro, { ...pro, id: "128", humidity_raw: "18" }] } })).toEqual([
      { id: 0, humidityPct: 39, temperature: 21.8 },
      { id: 128, humidityPct: 18, temperature: 21.8 },
    ]);
  });
  it("without a percent, the level (1 wet to 5 dry)", () => {
    expect(of({ ams: { ams: [{ id: "1", humidity: "4", temp: "25.3" }] } })).toEqual([
      { id: 1, humidityLevel: 4, temperature: 25.3 },
    ]);
  });
  it('an AMS Lite measures nothing: its "5", "0" and "0.0" are not values', () => {
    expect(of(json("pushall-idle.json").print)).toBeUndefined();
  });

  // 6.5.0 Step 12.
  const drying = (extra: Record<string, unknown>) =>
    of({ ams: { ams: [{ ...pro, info: "2023", ...extra }] } })?.[0]?.drying;

  it("an AMS drying on the A1 gives the minutes left and no target", () => {
    expect(of(json("pushall-drying.json").print)).toEqual([
      { id: 0, humidityPct: 39, temperature: 40.9, drying: { remainingMin: 715 } },
    ]);
  });
  it("an AMS that isn't drying says nothing of it", () => {
    expect(of(json("pushall-finish.json").print)?.[0]?.drying).toBeUndefined();
  });
  // Not from the A1: where Bambu Studio and ha-bambulab read the target from.
  it("the target comes from dry_setting, when the printer tells one", () => {
    expect(drying({ dry_time: 719, dry_setting: { dry_temperature: 55 } })).toEqual({
      remainingMin: 719,
      targetTemperature: 55,
    });
    expect(drying({ dry_time: 719, dry_setting: { dry_temperature: -1 } })).toEqual({
      remainingMin: 719,
    });
  });
  it.each([0, 1441, 71582, 715827, -5, 12.5, "abc"])("dry_time %s is no time left", (dryTime) => {
    expect(drying({ dry_time: dryTime })).toBeUndefined();
  });
});

describe("the printer's modules (6.4.0 Step 13)", () => {
  it("the AMS Lite of the version fixture, in the live status; its boards and itself are left out", async () => {
    const { src } = setup();
    const [snap] = (await src.status?.readStatus()) ?? [];
    expect(printerSnapshotSchema.parse(snap).modules).toEqual([
      {
        type: "AMS",
        name: "AMS Lite",
        serial: "00M00A000000004",
        firmware: "00.00.08.15",
        unit: 0,
      },
    ]);
  });
  it("an AMS 2 Pro, as the A1 reported it on 2026-12-02, without its unit number", () => {
    const { module } = versionSchema.parse({
      command: "get_version",
      module: [
        ...json("version.json").info.module.slice(0, 4),
        {
          name: "n3f/0",
          sw_ver: "04.01.21.95",
          hw_ver: "N3F05",
          loader_ver: "00.00.00.00",
          sn: "00M00A000000005",
          product_name: "AMS 2 Pro (1)",
          visible: true,
          flag: 0,
        },
      ],
    });
    expect(modulesOf(module)).toEqual([
      {
        type: "AMS",
        name: "AMS 2 Pro",
        serial: "00M00A000000005",
        firmware: "04.01.21.95",
        unit: 0,
      },
    ]);
  });
  it("an offline printer reports none", () => {
    expect(
      toSnapshot(SERIAL, { gcode_state: "IDLE" }, "2026-12-02T10:00:00.000Z", {}).modules,
    ).toBeUndefined();
  });
});

describe("totalsOnSlots", () => {
  it("places each of the file's filaments on the slot the start command gave it", () => {
    expect(
      totalsOnSlots(
        [
          { slot: 0, grams: 10 },
          { slot: 2, grams: 5 },
        ],
        [3, -1, 1],
      ),
    ).toEqual([
      { slot: 3, grams: 10 },
      { slot: 1, grams: 5 },
    ]);
  });
  it("one filament on one slot needs no mapping; several without one are dropped", () => {
    expect(totalsOnSlots([{ slot: 3, grams: 18.73 }], [0])).toEqual([{ slot: 0, grams: 18.73 }]);
    expect(totalsOnSlots([{ grams: 4 }], undefined, 2)).toEqual([{ slot: 2, grams: 4 }]);
    expect(
      totalsOnSlots(
        [
          { slot: 0, grams: 1 },
          { slot: 1, grams: 2 },
        ],
        undefined,
        2,
      ),
    ).toEqual([]);
    expect(totalsOnSlots([{ grams: 4 }], undefined, 255)).toEqual([]);
  });
});

describe("Bambu LAN, a print that ended while the app was down (6.4.0 Step 15b)", () => {
  // The A1 about 45 min after a finished print (fixtures/lan/SOURCE.md, "After a print ended"):
  // the report names no file and no tray, and keeps the job's id and name.
  const finished = (x: FakeLink) => {
    x.emit("connect");
    x.send(json("version.json"));
    x.send(json("pushall-finish.json"));
  };
  const BBL = fixture("job.bbl");
  const TWO = readFileSync(new URL("../../fixtures/lan/two-filaments.3mf", import.meta.url));
  /** The files in the printer's /cache; a name that isn't there gives nothing. */
  const cache = (files: Record<string, Buffer>) => async (path: string) =>
    files[path.replace("/cache/", "")];
  const bbl = (text: string) => Buffer.from(text);

  /** A tracker that still follows the job, as stored before the restart, read until a print comes. */
  async function resume(opts: Parameters<typeof setup>[0], job: Partial<TrackedJob> = {}) {
    const s = setup({ onConnect: finished, ...opts });
    const at = "2026-11-14T11:25:04.000Z";
    let state: TrackerState = {
      phase: "active",
      job: {
        id: "100000001",
        title: "test-print",
        file: "test-print.3mf",
        startedAt: at,
        lastAt: at,
        partial: false,
        slots: [],
        ...job,
      },
    };
    const prints: TrackedPrint[] = [];
    // The reads of a zip take a few turns of the event loop.
    for (let i = 0; i < 100 && !prints.length; i++) {
      const open = openJobs(new Map([[`it:${SERIAL}`, state]]), "it");
      for (const snap of (await s.src.status?.readStatus(open)) ?? []) {
        const out = track(state, printerSnapshotSchema.parse(snap));
        state = out.state;
        prints.push(...out.prints);
      }
      await new Promise((r) => setTimeout(r, 5));
    }
    return { ...s, prints, state };
  }

  it("reads the job file for the open job and places its grams by the .bbl's mapping", async () => {
    const s = await resume({
      download: cache({ "test-print.3mf": JOB_3MF, "1_test-print.bbl": bbl(BBL) }),
    });
    expect(s.downloads).toEqual(["/cache/test-print.3mf", "/cache/1_test-print.bbl"]);
    expect(s.prints).toHaveLength(1);
    const p = s.prints[0] as TrackedPrint;
    expect(p.print.outcome).toBe("success");
    expect(p.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
    expect(fillGrams(p.print, p.job, { file: p.job.totals }).filaments).toEqual([
      expect.objectContaining({ slot: 0, material: "PLA", grams: 18.73 }),
    ]);
  });

  it("names the file after the job when the tracker kept no name", async () => {
    const s = await resume(
      { download: cache({ "test-print.3mf": JOB_3MF, "1_test-print.bbl": bbl(BBL) }) },
      { file: undefined },
    );
    expect(s.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
  });

  it("charges every slot of a multicolour job, though the tracker saw only one", async () => {
    const s = await resume(
      {
        download: cache({
          "test-print.3mf": TWO,
          "3_test-print.bbl": bbl(BBL.replace("[0]", "[0, 2]")),
        }),
      },
      { slots: [{ slot: 0, material: "PLA" }] },
    );
    const p = s.prints[0] as TrackedPrint;
    expect(fillGrams(p.print, p.job, { file: p.job.totals }).filaments).toEqual([
      expect.objectContaining({ slot: 0, grams: 1.66 }),
      expect.objectContaining({ slot: 2, grams: 0.12 }),
    ]);
  });

  it.each([
    ["there is none", undefined],
    ["it is another job's", fixture("job.bbl").replace('"100000001"', '"100000009"')],
  ])("places nothing it can't: no .bbl, as %s", async (_why, other) => {
    const s = await resume({
      download: cache({
        "test-print.3mf": TWO,
        ...(other && { "3_test-print.bbl": bbl(other) }),
      }),
    });
    expect(s.prints).toHaveLength(1);
    expect(s.prints[0]?.job.totals).toBeUndefined();
    expect(s.prints[0]?.job.fileUnread).toEqual({ reason: "unplaced" });
  });

  it("records the print without grams when the file can't be read", async () => {
    const s = await resume({ download: async () => undefined });
    expect(s.prints).toHaveLength(1);
    expect(s.prints[0]?.print.outcome).toBe("success");
    expect(s.prints[0]?.job.fileUnread?.reason).toBe("not_found");
  });

  it("keeps the job open while the file reads", async () => {
    let done = (_: Buffer | undefined) => {};
    const s = await resume({
      download: () => new Promise<Buffer | undefined>((r) => (done = r)),
    });
    expect(s.prints).toEqual([]);
    expect(s.state.phase).toBe("active");
    expect((await s.src.status?.readStatus([]))?.[0]?.state).toBe("offline");
    done(undefined);
  });

  it("reads nothing for a printer that sits finished with no open job", async () => {
    const s = setup({ onConnect: finished });
    for (let i = 0; i < 3; i++)
      await s.src.status?.readStatus(
        openJobs(new Map([[`it:${SERIAL}`, { phase: "idle" }]]), "it"),
      );
    expect(s.downloads).toEqual([]);
  });

  it("takes nothing from another job's note, and reads nothing for a job that has its grams", async () => {
    // Another job than the one that ended: gone, and the file of its name has no note of its own.
    const other = await resume({}, { id: "100000009" });
    expect(other.prints[0]?.print.outcome).toBe("unknown");
    expect(other.prints[0]?.job.totals).toBeUndefined();
    const known = await resume({}, { totals: [{ slot: 0, grams: 5 }] });
    expect(known.downloads).toEqual([]);
    expect(known.prints[0]?.job.totals).toEqual([{ slot: 0, grams: 5 }]);
  });

  it("takes the mapping from the .bbl for a job first seen while printing", async () => {
    const running = (x: FakeLink) => {
      x.emit("connect");
      const { print } = json("pushall-finish.json");
      x.send({ print: { ...print, gcode_state: "RUNNING", gcode_file: "test-print.3mf" } });
    };
    const s = setup({
      onConnect: running,
      download: cache({
        "test-print.3mf": TWO,
        "3_test-print.bbl": bbl(BBL.replace("[0]", "[0, 2]")),
      }),
    });
    await vi.waitFor(async () => {
      const [snap] = (await s.src.status?.readStatus()) ?? [];
      expect(snap?.job?.slots).toEqual([0, 2]);
      expect(snap?.job?.totals).toEqual([
        { slot: 0, grams: 1.66 },
        { slot: 2, grams: 0.12 },
      ]);
    });
  });
});

describe("Bambu LAN, a job gone with the next one on the printer (6.4.0 Step 15d)", () => {
  const BBL = fixture("job.bbl");
  const cache = (files: Record<string, Buffer>) => async (path: string) =>
    files[path.replace("/cache/", "")];
  const bbl = (text: string) => Buffer.from(text);
  const ITS_FILES = { "test-print.3mf": JOB_3MF, "1_test-print.bbl": bbl(BBL) };
  const NEXT = {
    task_id: "100000002",
    subtask_id: "100000002",
    subtask_name: "next",
    gcode_file: "next.3mf",
  };
  /** A full report of the next job, in `state`. */
  const showing = (state: string) => (x: FakeLink) => {
    x.emit("connect");
    x.send(json("version.json"));
    const { print } = json("pushall-finish.json");
    x.send({ print: { ...print, ...NEXT, gcode_state: state } });
  };
  const at = "2026-11-14T11:25:04.000Z";
  const stored = (job: Partial<TrackedJob> = {}): TrackerState => ({
    phase: "active",
    job: {
      id: "100000001",
      title: "test-print",
      file: "test-print.3mf",
      startedAt: at,
      lastAt: at,
      partial: false,
      slots: [],
      ...job,
    },
  });
  function follow(s: ReturnType<typeof setup>, from: TrackerState) {
    const out = { state: from, prints: [] as TrackedPrint[] };
    const read = async () => {
      const open = openJobs(new Map([[`it:${SERIAL}`, out.state]]), "it");
      for (const snap of (await s.src.status?.readStatus(open)) ?? []) {
        const next = track(out.state, printerSnapshotSchema.parse(snap));
        out.state = next.state;
        out.prints.push(...next.prints);
      }
    };
    /** Reads until a print comes. */
    const recorded = async () => {
      for (let i = 0; i < 100 && !out.prints.length; i++) {
        await read();
        await new Promise((r) => setTimeout(r, 5));
      }
      return out.prints[0] as TrackedPrint;
    };
    return { out, read, recorded };
  }

  it.each(["RUNNING", "FINISH"])(
    "records it with its own file's grams when the next one is %s",
    async (state) => {
      const s = setup({ onConnect: showing(state), download: cache(ITS_FILES) });
      const f = follow(s, stored());
      const p = await f.recorded();
      expect(p.print).toMatchObject({ externalId: "100000001", outcome: "unknown" });
      expect(p.job.totals).toEqual([{ slot: 0, grams: 18.73 }]);
      expect(s.downloads).toContain("/cache/1_test-print.bbl");
      expect(f.out.prints).toHaveLength(1);
    },
  );

  it("tracks the next job at once, one file read at a time", async () => {
    let done = (_: Buffer | undefined) => {};
    const s = setup({
      onConnect: showing("RUNNING"),
      download: () => new Promise<Buffer | undefined>((r) => (done = r)),
    });
    const f = follow(s, stored());
    await f.read();
    expect(f.out.state).toMatchObject({
      phase: "active",
      job: { id: "100000002" },
      earlier: { id: "100000001" },
    });
    expect(f.out.prints).toEqual([]);
    expect(s.downloads).toHaveLength(1);
    done(undefined);
    await vi.waitFor(() => expect(s.downloads.length).toBeGreaterThan(1));
  });

  it.each([
    ["there is no note", undefined],
    ["the note is now another job's", BBL.replace('"100000001"', '"100000009"')],
  ])("takes no grams from a file it can't prove is its own: %s", async (_why, note) => {
    const s = setup({
      onConnect: showing("RUNNING"),
      download: cache({
        "test-print.3mf": JOB_3MF,
        ...(note && { "1_test-print.bbl": bbl(note) }),
      }),
    });
    const p = await follow(s, stored()).recorded();
    expect(p.job.totals).toBeUndefined();
    expect(p.job.fileUnread?.reason).toBe("not_found");
  });

  it("never reads for a job the printer gave no id", async () => {
    const s = setup({ onConnect: showing("RUNNING"), download: cache(ITS_FILES) });
    const p = await follow(s, stored({ id: undefined })).recorded();
    expect(p.print.outcome).toBe("unknown");
    expect(p.job.totals).toBeUndefined();
    expect(s.downloads).not.toContain("/cache/test-print.3mf");
  });

  it("a job that changed while the connection was down doesn't inherit the one before", async () => {
    const running = (x: FakeLink) => {
      x.emit("connect");
      const { print } = json("pushall-finish.json");
      x.send({ print: { ...print, gcode_state: "RUNNING", gcode_file: "test-print.3mf" } });
    };
    const s = setup({ onConnect: running, download: cache(ITS_FILES) });
    const read = async () => (await s.src.status?.readStatus())?.[0];
    await vi.waitFor(async () => expect((await read())?.job?.totals).toHaveLength(1));
    s.links[0]?.send({ print: NEXT });
    const snap = await read();
    expect(snap?.job?.id).toBe("100000002");
    expect(snap?.job?.totals).toBeUndefined();
    expect(snap?.job?.slots).toBeUndefined();
  });

  it("keeps the start command when the report takes the new job's id after it", async () => {
    const s = setup({ onConnect: showing("FINISH") });
    await s.src.status?.readStatus();
    s.links[0]?.send({
      print: { command: "project_file", task_id: "100000003", plate_idx: "2", ams_mapping: [1] },
    });
    s.links[0]?.send({ print: { gcode_state: "PREPARE", task_id: "100000003" } });
    const [snap] = (await s.src.status?.readStatus()) ?? [];
    expect(snap?.job).toMatchObject({ id: "100000003", plate: 2, slots: [1] });
  });
});

// The name comes from the report, a model's title included: never a second FTP command.
it("asks the printer for no file whose name breaks the line", async () => {
  const path = "/cache/1_x\r\nDELE y.bbl";
  await expect(download("127.0.0.1", CODE, path, new AbortController().signal)).resolves.toBe(
    undefined,
  );
});

it("parses the printer's broadcast", () => {
  expect(parseNotify(fixture("ssdp-notify.txt"))).toEqual({
    serial: SERIAL,
    host: "192.0.2.10",
    modelCode: "N2S",
    name: "Printer",
  });
  expect(parseNotify("NOTIFY * HTTP/1.1\r\nNT: upnp:rootdevice\r\n")).toBeUndefined();
});

it("tells the setup form that the IP or the serial is needed, and checks it", () => {
  const adapter = bambuLanAdapter();
  expect(adapter.configAnyOf).toEqual(["host", "serial"]);
  expect(adapter.configSchema.safeParse({ name: "Becas" }).success).toBe(false);
  expect(adapter.configSchema.safeParse({ serial: SERIAL }).success).toBe(true);
});

describe("Bambu LAN onChange (Step 19c)", () => {
  it("tells when the snapshot changed, not for a report that changes nothing", async () => {
    const { src, links } = setup();
    const changed = vi.fn();
    const off = src.status?.onChange?.(changed);
    await src.status?.readStatus(); // connects, full report
    const link = links[0];
    if (!link) throw new Error("not connected");
    expect(changed).toHaveBeenCalled();
    changed.mockClear();
    link.send(json("pushall-idle.json")); // the same again
    link.send({ print: { command: "push_status", wifi_signal: "-40dBm" } });
    expect(changed).not.toHaveBeenCalled();
    link.send({ print: { command: "push_status", gcode_state: "PAUSE" } });
    expect(changed).toHaveBeenCalledTimes(1);
    link.emit("close");
    expect(changed).toHaveBeenCalledTimes(2);
    off?.();
    link.emit("connect");
    link.send({ print: { command: "push_status", gcode_state: "IDLE" } });
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("tells when the key is refused", async () => {
    const { src, links } = setup({
      onConnect: (l) => l.emit("error", Object.assign(new Error("no"), { code: 5 })),
    });
    const changed = vi.fn();
    src.status?.onChange?.(changed);
    await src.status?.readStatus().catch(() => {});
    expect(links).toHaveLength(1);
    expect(changed).toHaveBeenCalled();
  });
});

describe("Bambu LAN read now (6.4.0 Step 11)", () => {
  const asked = (link: FakeLink) =>
    link.published.filter((p) => (p.body as { pushing?: unknown }).pushing).length;

  it("asks for a full report and resolves once it came; a change alone doesn't count", async () => {
    const { src, links } = setup();
    await src.status?.readStatus(); // connects, full report
    const link = links[0];
    if (!link) throw new Error("not connected");
    let done = false;
    const reading = src.status?.readNow?.().then(() => {
      done = true;
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(asked(link)).toBe(2);
    link.send({ print: { command: "push_status", msg: 1, wifi_signal: "-40dBm" } });
    await new Promise((r) => setTimeout(r, 0));
    expect(done).toBe(false);
    const full = json("pushall-idle.json");
    full.print.vt_tray = { ...full.print.vt_tray, tray_type: "PETG", tray_color: "112233FF" };
    link.send(full);
    await reading;
    expect((await src.status?.readStatus())?.[0]?.slots).toContainEqual(
      expect.objectContaining({ slot: 254, material: "PETG", colorHex: "#112233" }),
    );
  });

  it("is unreachable when the printer doesn't answer, or the connection is down", async () => {
    const { src, links } = setup();
    await src.status?.readStatus();
    vi.useFakeTimers();
    const silent = expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "unreachable" });
    await vi.advanceTimersByTimeAsync(11_000);
    await silent;
    links[0]?.emit("close");
    await expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "unreachable" });
  });

  it("says a refused access code is the source's failure", async () => {
    const { src } = setup({
      onConnect: (l) => l.emit("error", Object.assign(new Error("no"), { code: 5 })),
    });
    await expect(src.status?.readNow?.()).rejects.toMatchObject({ code: "auth_required" });
  });
});
