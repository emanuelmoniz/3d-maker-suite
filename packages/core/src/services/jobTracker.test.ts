import { describe, expect, it } from "vitest";
import { type PrinterSnapshot, printerSnapshotSchema } from "../schemas/integrations.ts";
import {
  openJobs,
  type TrackedPrint,
  type TrackerState,
  track,
  trackerMark,
} from "./jobTracker.ts";

// Each sequence is what an adapter makes of a recorded one (Plan 6.0.0 Step 1, the `fixtures`
// folder of its adapter): the same states in the same order at the same times, and the same fields
// missing where the printer leaves them out. Reading the raw messages is the adapter's job.

type Snap = Omit<PrinterSnapshot, "printerExternalId" | "slots"> & {
  slots?: PrinterSnapshot["slots"];
};
const day = (time: string) => `2026-11-14T${time}Z`;

/** Runs the snapshots through the tracker, each one checked against the schema first. */
function run(snaps: Snap[], from: TrackerState = { phase: "unknown" }) {
  let state = from;
  const prints: TrackedPrint[] = [];
  for (const s of snaps) {
    const out = track(state, printerSnapshotSchema.parse({ printerExternalId: "p1", ...s }));
    state = out.state;
    prints.push(...out.prints);
  }
  return { state, prints };
}

describe("Bambu LAN (bambu/fixtures/lan)", () => {
  const ams = (active?: boolean) => [
    { slot: 0, material: "PLA", colorHex: "#F7D959", rfid: "AAAAAAA100000100", active },
    { slot: 1, material: "PLA", colorHex: "#F7CED7", rfid: "AAAAAAA200000100" },
  ];
  // The cloud's start command, echoed on the LAN: task id, plate, AMS mapping, start to the second.
  const started = (id: string, startedAt: string) => ({
    id,
    peerId: id,
    file: "test-print.3mf",
    title: "test-print",
    plate: 3,
    startedAt,
    slots: [0],
  });

  it("print-1-finish: one finished print; the FINISH message has no file", () => {
    const job = started("100000001", day("11:25:04.000"));
    const { state, prints } = run([
      { at: day("11:25:00.000"), state: "idle", slots: ams() },
      { at: day("11:25:08.734"), state: "preparing", job, slots: ams() },
      {
        at: day("11:25:23.845"),
        state: "printing",
        job: { ...job, etaSec: 1140, totalLayers: 45 },
        slots: ams(),
      },
      {
        at: day("11:35:00.000"),
        state: "printing",
        job: { id: job.id, progress: 60, layer: 20, totalLayers: 45 },
        slots: ams(true),
      },
      // `gcode_file` is empty and the tray is unloaded (`tray_now` 255).
      {
        at: day("11:45:03.932"),
        state: "finished",
        job: { id: job.id, title: "test-print", progress: 100, layer: 45, totalLayers: 45 },
        slots: ams(),
      },
      { at: day("11:45:05.990"), state: "finished", job: { progress: 100 }, slots: ams() },
    ]);
    expect(state).toEqual({
      phase: "idle",
      seen: [
        { slot: 0, material: "PLA", colorHex: "#F7D959", rfid: "AAAAAAA100000100" },
        { slot: 1, material: "PLA", colorHex: "#F7CED7", rfid: "AAAAAAA200000100" },
      ],
    });
    expect(prints).toEqual([
      {
        print: {
          externalId: "100000001",
          peerId: "100000001",
          printerExternalId: "p1",
          title: "test-print",
          plate: 3,
          startedAt: day("11:25:04.000"),
          durationSec: 1200,
          outcome: "success",
          filaments: [{ slot: 0, material: "PLA", colorHex: "#F7D959", rfid: "AAAAAAA100000100" }],
        },
        partial: false,
        endSeen: true,
        job: { file: "test-print.3mf", progress: 100, layer: 45, totalLayers: 45 },
      },
    ]);
  });

  it("print-2-failed: a cancel is one cancelled print, with the layer it reached", () => {
    const job = started("100000005", day("11:49:26.000"));
    const { prints } = run([
      { at: day("11:49:00.000"), state: "finished", slots: ams() },
      { at: day("11:49:30.429"), state: "preparing", job, slots: ams() },
      { at: day("11:49:39.264"), state: "printing", job: { ...job, progress: 0 }, slots: ams() },
      {
        at: day("11:55:52.206"),
        state: "printing",
        job: { id: job.id, progress: 40, layer: 6, totalLayers: 45, etaSec: 660 },
        slots: ams(true),
      },
      // FAILED with `print_error` 0x0300400C: the adapter reads it as a cancel.
      {
        at: day("11:55:55.498"),
        state: "cancelled",
        job: { id: job.id, progress: 40, layer: 6, totalLayers: 45 },
        slots: ams(true),
      },
      // Four seconds later the percent is back to 0, still FAILED.
      { at: day("11:55:59.594"), state: "cancelled", job: { progress: 0 }, slots: ams() },
    ]);
    expect(prints).toHaveLength(1);
    expect(prints[0]).toMatchObject({
      print: {
        externalId: "100000005",
        startedAt: day("11:49:26.000"),
        durationSec: 389,
        outcome: "cancelled",
        filaments: [{ slot: 0, rfid: "AAAAAAA100000100" }],
      },
      partial: false,
      endSeen: true,
      job: { file: "test-print.3mf", progress: 40, layer: 6, totalLayers: 45 },
    });
  });
});

describe("Moonraker (moonraker/fixtures/ws-sequence.json, status-error.json)", () => {
  const tool = (gramsUsed?: number) => [
    { slot: 0, material: "PLA", colorHex: "#F2754E", spoolId: "3", active: true, gramsUsed },
  ];

  it("a cancelled and a completed job: two prints, the cancelled one with what it really used", () => {
    const { prints } = run([
      { at: day("10:54:31.726"), state: "idle", slots: tool() },
      {
        at: day("10:54:34.981"),
        state: "printing",
        job: { file: "cube_orca.gcode", elapsedSec: 0, progress: 0.6 },
        slots: tool(0),
      },
      // The history job arrives right after: its id.
      {
        at: day("11:00:07.046"),
        state: "printing",
        job: { id: "000002", file: "cube_orca.gcode", elapsedSec: 332, progress: 16 },
        slots: tool(0.22),
      },
      // After a cancel `virtual_sdcard` is reset: no file, progress 0.
      {
        at: day("11:00:10.303"),
        state: "cancelled",
        job: { id: "000002", elapsedSec: 335, progress: 0 },
        slots: tool(0.23),
      },
      {
        at: day("11:00:36.619"),
        state: "cancelled",
        job: { file: "cube_orca.gcode", elapsedSec: 335 },
        slots: tool(0.23),
      },
      {
        at: day("11:00:40.125"),
        state: "printing",
        job: { file: "tile_orca.gcode", elapsedSec: 0, progress: 1.5 },
        slots: tool(0),
      },
      {
        at: day("11:03:33.058"),
        state: "finished",
        job: { id: "000003", elapsedSec: 173, progress: 100 },
        slots: tool(0.07),
      },
    ]);
    expect(prints.map((p) => p.print)).toEqual([
      {
        externalId: "000002",
        printerExternalId: "p1",
        title: "cube_orca",
        startedAt: day("10:54:34.981"),
        durationSec: 335,
        outcome: "cancelled",
        filaments: [{ slot: 0, material: "PLA", colorHex: "#F2754E", spoolId: "3", grams: 0.23 }],
      },
      {
        externalId: "000003",
        printerExternalId: "p1",
        title: "tile_orca",
        startedAt: day("11:00:40.125"),
        durationSec: 173,
        outcome: "success",
        filaments: [{ slot: 0, material: "PLA", colorHex: "#F2754E", spoolId: "3", grams: 0.07 }],
      },
    ]);
    // The reset at the cancel doesn't take back how far it got.
    expect(prints[0]?.job).toEqual({ file: "cube_orca.gcode", progress: 16 });
  });

  it("a job that ends in error is a failed print with the printer's reason", () => {
    const { prints } = run([
      { at: day("02:49:51.000"), state: "idle" },
      { at: day("02:49:51.100"), state: "printing", job: { file: "cube_orca.gcode" } },
      {
        at: day("02:49:51.136"),
        state: "error",
        job: {
          file: "cube_orca.gcode",
          elapsedSec: 0,
          failureReason: "Must home axis first: 158.814 158.814 0.000 [-0.800]",
        },
      },
    ]);
    expect(prints.map((p) => p.print)).toMatchObject([
      { outcome: "failed", failureReason: "Must home axis first: 158.814 158.814 0.000 [-0.800]" },
    ]);
  });
});

describe("OctoPrint (octoprint/fixtures/push-sequence.json)", () => {
  it("a finished print, then a cancel that raises two end events: two prints", () => {
    const job = { file: "cube_marlin.gcode" };
    const { state, prints } = run([
      { at: day("02:50:31.877"), state: "idle" },
      { at: day("02:50:33.877"), state: "printing", job: { ...job, progress: 1, elapsedSec: 0 } },
      // PrintDone.
      { at: day("02:51:08.902"), state: "finished", job: { ...job, elapsedSec: 37 } },
      // The next print starts before the state is Operational again.
      { at: day("02:51:11.887"), state: "printing", job: { ...job, progress: 7, elapsedSec: 1 } },
      // PrintCancelled, then PrintFailed with `reason: "cancelled"` 14 ms later.
      {
        at: day("02:51:20.761"),
        state: "cancelled",
        job: { ...job, progress: 47, elapsedSec: 10 },
      },
      { at: day("02:51:20.775"), state: "error", job: { ...job, failureReason: "cancelled" } },
      { at: day("02:51:21.888"), state: "idle" },
    ]);
    expect(state).toEqual({ phase: "idle" });
    expect(prints.map((p) => [p.print.outcome, p.print.startedAt, p.print.durationSec])).toEqual([
      ["success", day("02:50:33.877"), 37],
      ["cancelled", day("02:51:10.887"), 10],
    ]);
    // No id from the printer: the start tells two prints of one file apart.
    expect(prints.map((p) => p.print.externalId)).toEqual([
      day("02:50:33.877"),
      day("02:51:10.887"),
    ]);
    expect(prints[1]?.print.failureReason).toBeUndefined();
  });
});

describe("PrusaLink (prusalink/fixtures/status-printing.json, job-printing.json)", () => {
  // No history and no push: the fixture is a print first seen at 37%, 12 hours in.
  const seen: Snap = {
    at: day("12:13:07.000"),
    state: "printing",
    job: { id: "129", file: "/usb/TabletStand3~4.BGC", title: "TabletStand3", progress: 37 },
    slots: [{ slot: 0, material: "PLA", active: true }],
  };
  const withTime = { ...seen, job: { ...seen.job, elapsedSec: 43987, etaSec: 73020 } };

  it("a print first seen half-way is partial; its start comes from the printer's own clock", () => {
    const { prints } = run([
      withTime,
      { at: day("12:20:00.000"), state: "finished", job: { id: "129", elapsedSec: 44400 } },
    ]);
    expect(prints).toMatchObject([
      {
        print: {
          externalId: "129",
          title: "TabletStand3",
          startedAt: day("00:00:00.000"),
          durationSec: 44400,
          outcome: "success",
          filaments: [{ slot: 0, material: "PLA" }],
        },
        partial: true,
        endSeen: true,
      },
    ]);
  });

  it("without the printer's clock the start is when it was first seen", () => {
    const { prints } = run([seen, { at: day("12:20:00.000"), state: "finished" }]);
    expect(prints).toMatchObject([
      { print: { startedAt: day("12:13:07.000"), durationSec: 413 }, partial: true },
    ]);
  });

  it("the job is gone with no end state (HTTP 204): recorded, the end not seen", () => {
    const gone = run([withTime, { at: day("12:20:00.000"), state: "idle" }]);
    expect(gone.prints).toMatchObject([{ print: { outcome: "unknown" }, endSeen: false }]);
    const done = run([
      { ...withTime, job: { ...withTime.job, progress: 100 } },
      { at: day("12:20:00.000"), state: "idle" },
    ]);
    expect(done.prints).toMatchObject([{ print: { outcome: "success" }, endSeen: false }]);
  });
});

describe("the tracker's states", () => {
  const job = { id: "7", file: "a.gcode" };
  const printing = (time: string, progress: number): Snap => ({
    at: day(time),
    state: "printing",
    job: { ...job, progress },
  });

  it("an end state nobody watched is an old job: nothing is recorded", () => {
    for (const state of ["finished", "cancelled", "error"] as const) {
      const out = run([{ at: day("10:00:00.000"), state, job }]);
      expect(out).toEqual({ state: { phase: "idle" }, prints: [] });
      expect(run([{ at: day("10:01:00.000"), state: "idle" }], out.state).prints).toEqual([]);
      // Nor one that shows up between two reads of an idle printer.
      const missed = run([
        { at: day("10:00:00.000"), state: "idle" },
        { at: day("10:00:05.000"), state, job },
      ]);
      expect(missed).toEqual({ state: { phase: "idle" }, prints: [] });
    }
  });

  it("says why the source read no totals, as the end said; not once it read them (Step 8h)", () => {
    const unread = { reason: "not_found" as const, paths: ["/cache/a.3mf"] };
    const end = (extra: object): Snap => ({
      at: day("10:05:00.000"),
      state: "finished",
      job: { ...job, progress: 100, ...extra },
    });
    const [p] = run([printing("10:00:00.000", 50), end({ fileUnread: unread })]).prints;
    expect(p?.job.fileUnread).toEqual(unread);
    const totals = [{ slot: 0, grams: 3 }];
    const [read] = run([printing("10:00:00.000", 50), end({ totals, fileUnread: unread })]).prints;
    expect(read?.job).toMatchObject({ totals });
    expect(read?.job.fileUnread).toBeUndefined();
  });

  it("a restart during a print: the stored state carries the job on", () => {
    const before = run([
      { at: day("10:00:00.000"), state: "idle" },
      { at: day("10:00:10.000"), state: "preparing", job },
      printing("10:05:00.000", 20),
    ]);
    expect(before.prints).toEqual([]);
    // What the server keeps is plain JSON.
    const stored: TrackerState = JSON.parse(JSON.stringify(before.state));
    const after = run(
      [printing("10:20:00.000", 80), { at: day("10:30:00.000"), state: "finished" }],
      stored,
    );
    expect(after.prints).toMatchObject([
      {
        print: { externalId: "7", startedAt: day("10:00:10.000"), durationSec: 1790 },
        partial: false,
        endSeen: true,
      },
    ]);
    // Without it, the same print is one first seen half-way.
    const fresh = run([
      printing("10:20:00.000", 80),
      { at: day("10:30:00.000"), state: "finished" },
    ]);
    expect(fresh.prints).toMatchObject([
      { print: { startedAt: day("10:20:00.000") }, partial: true },
    ]);
  });

  it("a restart that slept through the end: the stored job ends as the printer shows it", () => {
    const before = run([{ at: day("10:00:00.000"), state: "idle" }, printing("10:05:00.000", 20)]);
    const after = run([{ at: day("12:00:00.000"), state: "cancelled", job }], before.state);
    expect(after.prints).toMatchObject([{ print: { outcome: "cancelled" }, endSeen: true }]);
    // Another job's end: the stored one is gone, and the other was never watched.
    const other = run(
      [{ at: day("12:00:00.000"), state: "finished", job: { id: "8" } }],
      before.state,
    );
    expect(other.prints).toMatchObject([
      { print: { externalId: "7", outcome: "unknown" }, endSeen: false },
    ]);
    expect(other.prints[0]?.print.durationSec).toBeUndefined();
    expect(other.state).toEqual({ phase: "idle" });
  });

  it("offline during a print keeps the job; offline while idle stops watching", () => {
    const { prints } = run([
      { at: day("10:00:00.000"), state: "idle" },
      printing("10:00:10.000", 1),
      { at: day("10:10:00.000"), state: "offline" },
      { at: day("10:10:10.000"), state: "offline" },
      printing("10:20:00.000", 60),
      { at: day("10:30:00.000"), state: "finished" },
    ]);
    expect(prints).toMatchObject([{ print: { durationSec: 1790 }, partial: false }]);
    // The printer was out of sight when this one started.
    const unseen = run([
      { at: day("10:00:00.000"), state: "idle" },
      { at: day("10:01:00.000"), state: "offline" },
      printing("10:20:00.000", 60),
      { at: day("10:30:00.000"), state: "finished" },
    ]);
    expect(unseen.prints).toMatchObject([{ partial: true }]);
  });

  it("another job while one is active: the first is closed, its end not seen", () => {
    const { state, prints } = run([
      { at: day("10:00:00.000"), state: "idle" },
      printing("10:00:10.000", 1),
      printing("10:10:00.000", 50),
      { at: day("10:30:00.000"), state: "printing", job: { id: "8", file: "a.gcode" } },
    ]);
    // Not watched since 10:10: how long it ran isn't known either.
    expect(prints).toMatchObject([{ print: { externalId: "7", outcome: "unknown" } }]);
    expect(prints[0]?.print.durationSec).toBeUndefined();
    expect(state).toMatchObject({ phase: "active", job: { id: "8", partial: true } });
  });

  it("one job unless both snapshots name an id, or both a file, and they differ", () => {
    const { prints } = run([
      { at: day("10:00:00.000"), state: "idle" },
      { at: day("10:00:10.000"), state: "printing", job: { file: "a.gcode" } },
      { at: day("10:01:00.000"), state: "printing", job: { id: "7" } },
      { at: day("10:02:00.000"), state: "paused", job: { id: "7", file: "a.gcode" } },
      { at: day("10:03:00.000"), state: "printing" },
      { at: day("10:04:00.000"), state: "printing", job: { file: "b.gcode" } },
    ]);
    expect(prints.map((p) => p.print.externalId)).toEqual(["7"]);
  });

  it("slots: the printer's plan, else every slot seen feeding; a planned slot it never showed", () => {
    const slots = (active: number) =>
      [0, 1, 2].map((slot) => ({ slot, material: `M${slot}`, active: slot === active }));
    const fed = run([
      { at: day("10:00:00.000"), state: "idle", slots: slots(-1) },
      { at: day("10:00:10.000"), state: "printing", job, slots: slots(2) },
      { at: day("10:10:00.000"), state: "printing", job, slots: slots(0) },
      { at: day("10:30:00.000"), state: "finished", job, slots: slots(-1) },
    ]);
    expect(fed.prints[0]?.print.filaments).toEqual([
      { slot: 0, material: "M0" },
      { slot: 2, material: "M2" },
    ]);
    const planned = run([
      { at: day("10:00:00.000"), state: "idle", slots: slots(-1) },
      {
        at: day("10:00:10.000"),
        state: "printing",
        job: { ...job, slots: [1, 5] },
        slots: slots(2),
      },
      { at: day("10:30:00.000"), state: "finished", job, slots: slots(-1) },
    ]);
    expect(planned.prints[0]?.print.filaments).toEqual([{ slot: 1, material: "M1" }, { slot: 5 }]);
  });

  it("a print with no title is named after its file, else after its id or start", () => {
    const title = (j: NonNullable<Snap["job"]>) =>
      run([
        { at: day("10:00:00.000"), state: "idle" },
        { at: day("10:00:10.000"), state: "printing", job: j },
        { at: day("10:30:00.000"), state: "finished" },
      ]).prints[0]?.print.title;
    expect(title({ file: "/usb/Tablet Stand.gcode.3mf" })).toBe("Tablet Stand");
    expect(title({ file: "C:\\jobs\\benchy.bgcode" })).toBe("benchy");
    expect(title({ id: "42" })).toBe("42");
    expect(title({})).toBe(day("10:00:10.000"));
  });
});

describe("a slot that runs empty during a job (6.6.0 Step 11)", () => {
  const tray = (slot: number, colorHex: string, active = false) => ({
    slot,
    material: "PLA",
    colorHex,
    rfid: `TAG${slot}`,
    active,
  });
  const job = { id: "9", title: "tray", slots: [0, 2] };

  it("a planned slot seen only before the job keeps its colour, not its tag", () => {
    const { prints } = run([
      { at: day("10:00:00.000"), state: "idle", slots: [tray(0, "#111111"), tray(2, "#a3d8e1")] },
      { at: day("10:00:10.000"), state: "printing", job, slots: [tray(0, "#111111", true)] },
      { at: day("10:30:00.000"), state: "finished", job, slots: [tray(0, "#111111")] },
    ]);
    expect(prints[0]?.print.filaments).toEqual([
      { slot: 0, material: "PLA", colorHex: "#111111", rfid: "TAG0" },
      { slot: 2, material: "PLA", colorHex: "#a3d8e1" },
    ]);
  });

  it("across a restart mid-print the remembered slot survives", () => {
    const before = run([
      { at: day("10:00:00.000"), state: "idle", slots: [tray(2, "#a3d8e1")] },
      { at: day("10:00:10.000"), state: "printing", job, slots: [tray(2, "#a3d8e1", true)] },
    ]).state;
    const { prints } = run(
      [
        { at: day("10:00:20.000"), state: "printing", job },
        { at: day("10:30:00.000"), state: "finished", job, slots: [tray(2, "#a3d8e1")] },
      ],
      JSON.parse(JSON.stringify(before)),
    );
    expect(prints[0]?.print.filaments).toEqual([
      { slot: 0 },
      { slot: 2, material: "PLA", colorHex: "#a3d8e1", rfid: "TAG2" },
    ]);
  });

  it("the job's own description wins over the memory", () => {
    const { state, prints } = run([
      { at: day("10:00:00.000"), state: "idle", slots: [tray(2, "#a3d8e1")] },
      { at: day("10:00:10.000"), state: "printing", job, slots: [tray(2, "#a3d8e1", true)] },
      // Slot 2 runs empty: the printer no longer describes it.
      { at: day("10:00:20.000"), state: "printing", job },
      // A new spool takes its place.
      { at: day("10:00:30.000"), state: "printing", job, slots: [tray(2, "#ffffff", true)] },
      { at: day("10:30:00.000"), state: "finished", job, slots: [tray(2, "#ffffff")] },
    ]);
    expect(prints[0]?.print.filaments).toEqual([
      { slot: 0 },
      { slot: 2, material: "PLA", colorHex: "#a3d8e1", rfid: "TAG2" },
    ]);
    expect(state.seen).toEqual([{ slot: 2, material: "PLA", colorHex: "#ffffff", rfid: "TAG2" }]);
  });

  it("an empty tray doesn't erase the memory; a bare slot doesn't replace it", () => {
    const { state } = run([
      { at: day("10:00:00.000"), state: "idle", slots: [tray(1, "#222222")] },
      { at: day("10:00:10.000"), state: "idle", slots: [] },
      { at: day("10:00:20.000"), state: "idle", slots: [{ slot: 1, gramsUsed: 3 }] },
    ]);
    expect(state.seen).toEqual([{ slot: 1, material: "PLA", colorHex: "#222222", rfid: "TAG1" }]);
  });
});

describe("a job lost with the next one running (6.4.0 Step 15d)", () => {
  const a = { id: "7", file: "a.3mf", title: "a" };
  const b = { id: "8", file: "b.3mf", title: "b" };
  const on = (time: string, job: object, extra: Partial<Snap> = {}): Snap => ({
    at: day(time),
    state: "printing",
    job,
    ...extra,
  });
  /** The stored state a restart finds: job A, its file not read yet. */
  const stored = () =>
    run([
      { at: day("10:00:00.000"), state: "idle" },
      on(
        "10:00:10.000",
        { ...a, progress: 5 },
        { slots: [{ slot: 1, gramsUsed: 0.4, active: true }] },
      ),
    ]).state;
  const reading = { id: "7", reading: true };
  const read = { id: "7", slots: [1], totals: [{ slot: 1, grams: 22 }] };

  it("is unknown, with no partial grams and no duration it didn't see", () => {
    const { prints } = run([on("12:00:00.000", b)], stored());
    expect(prints).toMatchObject([{ print: { externalId: "7", outcome: "unknown" } }]);
    expect(prints[0]?.print.filaments).toEqual([{ slot: 1 }]);
    expect(prints[0]?.print.durationSec).toBeUndefined();
  });

  it("watched until just before, it keeps its duration", () => {
    const { prints } = run([{ at: day("10:00:20.000"), state: "idle" }], stored());
    expect(prints).toMatchObject([{ print: { outcome: "unknown", durationSec: 0 } }]);
    expect(prints[0]?.print.durationSec).toBe(0);
  });

  it("at 100% it reached the end: success, as before", () => {
    const done = run([on("10:00:30.000", { ...a, progress: 100 })], stored()).state;
    expect(run([on("12:00:00.000", b)], done).prints).toMatchObject([
      { print: { outcome: "success" } },
    ]);
  });

  it("waits for its file while the new job is tracked, then is recorded with the totals", () => {
    const first = run([on("12:00:00.000", b, { earlier: reading })], stored());
    expect(first.prints).toEqual([]);
    expect(first.state).toMatchObject({ phase: "active", job: { id: "8" }, earlier: { id: "7" } });
    expect(openJobs(new Map([["i:p1", first.state]]), "i").map((j) => j.id)).toEqual(["7", "8"]);
    // Out of sight, and across a restart: it keeps waiting.
    const away = run(
      [{ at: day("12:00:05.000"), state: "offline" }],
      JSON.parse(JSON.stringify(first.state)),
    );
    expect(away.prints).toEqual([]);
    const done = run([on("12:01:00.000", b, { earlier: read })], away.state);
    expect(done.prints).toMatchObject([
      { print: { externalId: "7", filaments: [{ slot: 1 }] }, job: { totals: read.totals } },
    ]);
    expect(done.state).not.toHaveProperty("earlier");
    expect(done.state).toMatchObject({ phase: "active", job: { id: "8" } });
    expect(done.state.phase === "active" && done.state.job.totals).toBeFalsy();
  });

  it("the new job ends first: both are recorded, the earlier one once its file is read", () => {
    const first = run([on("12:00:00.000", b, { earlier: reading })], stored());
    const ended = run(
      [{ at: day("12:00:30.000"), state: "finished", job: b, earlier: reading }],
      first.state,
    );
    expect(ended.prints.map((p) => p.print.externalId)).toEqual(["8"]);
    expect(ended.state).toMatchObject({ phase: "idle", earlier: { id: "7" } });
    const done = run([{ at: day("12:01:00.000"), state: "idle", earlier: read }], ended.state);
    expect(done.prints.map((p) => p.print.externalId)).toEqual(["7"]);
    expect(done.state).toEqual({ phase: "idle" });
  });

  it("a file that couldn't be read, or a source that stops speaking of it: recorded without", () => {
    const first = run([on("12:00:00.000", b, { earlier: reading })], stored());
    const fileUnread = { reason: "not_found" as const };
    const failed = run([on("12:01:00.000", b, { earlier: { id: "7", fileUnread } })], first.state);
    expect(failed.prints).toMatchObject([{ job: { fileUnread } }]);
    const silent = run([on("12:01:00.000", b)], first.state);
    expect(silent.prints.map((p) => p.print.externalId)).toEqual(["7"]);
  });

  it("is saved when the job changes under the same phase, and while it waits", () => {
    const before = stored();
    const after = run([on("12:00:00.000", b, { earlier: reading })], before).state;
    expect(trackerMark(after)).not.toBe(trackerMark(before));
    const done = run([on("12:01:00.000", b, { earlier: read })], after).state;
    expect(trackerMark(done)).not.toBe(trackerMark(after));
    expect(trackerMark(run([on("12:02:00.000", { ...b, progress: 9 })], done).state)).toBe(
      trackerMark(done),
    );
    // A slot the printer first describes saves; its grams rising on every read does not.
    const said = run(
      [on("12:03:00.000", b, { slots: [{ slot: 1, gramsUsed: 4, material: "PLA" }] })],
      done,
    ).state;
    expect(trackerMark(said)).not.toBe(trackerMark(done));
    const grams = run(
      [on("12:04:00.000", b, { slots: [{ slot: 1, gramsUsed: 9, material: "PLA" }] })],
      said,
    ).state;
    expect(trackerMark(grams)).toBe(trackerMark(said));
  });
});
