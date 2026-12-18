import type { OpenJob } from "../integrations/index.ts";
import type { PrintOutcome } from "../schemas/enums.ts";
import type { EarlierJob, ExternalPrint, PrinterSnapshot } from "../schemas/integrations.ts";

// Turns what a printer is doing into the prints it made (ADR-0015). Pure: the state of one printer
// and its next snapshot in, the new state and the prints that ended out. The state is plain JSON,
// so whoever calls it can keep it across a restart.

/** A slot as a job keeps it: not whether it feeds now, nor the unit it sits in (live status only). */
type Slot = Omit<PrinterSnapshot["slots"][number], "active" | "unit">;

/** What the tracker remembers of a running job. */
export interface TrackedJob {
  // The first value seen is kept: the snapshot that ends a job often has no file and no ids.
  id?: string;
  peerId?: string;
  file?: string;
  title?: string;
  plate?: number;
  /** The slots the printer said up front the job uses. */
  planned?: number[];
  /** The printer's own start, else when the job was first seen minus what it had printed by then. */
  startedAt: string;
  /** First seen while already printing: the start is a guess and a slot may be missing. */
  partial: boolean;
  /** The last snapshot that showed it. */
  lastAt: string;
  // The highest seen: a printer may reset them in the snapshot that ends the job.
  elapsedSec?: number;
  progress?: number;
  layer?: number;
  totalLayers?: number;
  /** The job file's slicer totals, when the source read them (it may take a few snapshots). */
  totals?: { slot?: number; grams: number }[];
  /** Why the source couldn't read the totals, as it said at the end. */
  fileUnread?: NonNullable<PrinterSnapshot["job"]>["fileUnread"];
  /** The slots it used, as first described; `gramsUsed` is the latest. */
  slots: Slot[];
}

/**
 * `unknown`: not watching (nothing seen yet, or the printer went out of sight with no job).
 * `idle`: watching and no job runs; the printer may still show one that ended. An end state only
 * makes a print out of an `active` job, so two end events for one job are one print.
 */
export type TrackerState = (
  | { phase: "unknown" | "idle" }
  | { phase: "active"; job: TrackedJob }
) & {
  /**
   * A job that is gone and whose file the source still reads (`PrinterSnapshot.earlier`, 6.4.0
   * Step 15d): it becomes its print once the source has. Whatever the phase.
   * ponytail: one per printer; a second one before the first is read records the first without.
   */
  earlier?: TrackedJob;
  /**
   * Each slot as the printer last described it, also between jobs: a tray that runs empty doesn't
   * erase it (6.6.0 Step 11). Fills a slot a job used but never saw described. Sorted by `slot`.
   */
  seen?: Slot[];
};

export interface TrackedPrint {
  /** A slot's `grams` only when the printer measured them. */
  print: ExternalPrint;
  /** The job was first seen while already printing: its duration is a guess, its slots unsure. */
  partial: boolean;
  /** False: the job was gone with no end state: `unknown` unless it had reached the end. */
  endSeen: boolean;
  /** How far it got and its file, for the grams the printer didn't report. */
  job: Pick<TrackedJob, "file" | "progress" | "layer" | "totalLayers" | "totals" | "fileUnread">;
}

/**
 * How often a printer status source is read (ADR-0015: a few seconds while printing, slower when
 * idle), by the server and by a connector that reaches the printer for it.
 * ponytail: one pace for every adapter. Give `PrinterStatusSource` its own if a printer can't take it.
 */
export const PRINTER_POLL_MS = { busy: 3_000, idle: 15_000 };
/** States read at the busy pace. */
export const PRINTER_BUSY_STATES: ReadonlySet<PrinterSnapshot["state"]> = new Set([
  "preparing",
  "printing",
  "paused",
]);

const OUTCOMES: Partial<Record<PrinterSnapshot["state"], PrintOutcome>> = {
  finished: "success",
  cancelled: "cancelled",
  error: "failed",
};

const seconds = (from: string, to: string) =>
  Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));
const highest = (a?: number, b?: number) => (a == null || b == null ? (a ?? b) : Math.max(a, b));

/**
 * The same job unless both name an id, or (without two ids) both a file, and they differ. In doubt
 * it is one job: two prints of one job would charge a spool twice.
 */
export function sameJob(job: Pick<TrackedJob, "id" | "file">, next: PrinterSnapshot["job"]) {
  if (job.id && next?.id) return job.id === next.id;
  return !(job.file && next?.file && job.file !== next.file);
}

function withSlots(job: TrackedJob, snap: PrinterSnapshot): Slot[] {
  const slots = [...job.slots];
  for (const { active, unit, ...s } of snap.slots) {
    const i = slots.findIndex((x) => x.slot === s.slot);
    const known = slots[i];
    const used = job.planned ? job.planned.includes(s.slot) : active || !!s.gramsUsed;
    if (known) slots[i] = { ...s, ...known, gramsUsed: s.gramsUsed ?? known.gramsUsed };
    else if (used) slots.push(s);
  }
  return slots;
}

/** The job with what this snapshot adds. */
function merge(job: TrackedJob, snap: PrinterSnapshot): TrackedJob {
  const j = snap.job ?? {};
  const next: TrackedJob = {
    ...job,
    id: job.id ?? j.id,
    peerId: job.peerId ?? j.peerId,
    file: job.file ?? j.file,
    title: job.title ?? j.title,
    plate: job.plate ?? j.plate,
    planned: job.planned ?? j.slots,
    // The printer's own start is the truth whenever it comes.
    startedAt: j.startedAt ?? job.startedAt,
    lastAt: snap.at,
    elapsedSec: highest(job.elapsedSec, j.elapsedSec),
    progress: highest(job.progress, j.progress),
    layer: highest(job.layer, j.layer),
    totalLayers: job.totalLayers ?? j.totalLayers,
    totals: job.totals ?? j.totals,
    fileUnread: j.fileUnread ?? job.fileUnread,
  };
  return { ...next, slots: withSlots(next, snap) };
}

function start(snap: PrinterSnapshot, partial: boolean): TrackedJob {
  const startedAt = new Date(
    Date.parse(snap.at) - (snap.job?.elapsedSec ?? 0) * 1000,
  ).toISOString();
  return merge({ startedAt, partial, lastAt: snap.at, slots: [] }, snap);
}

/** "/usb/Tablet Stand.gcode.3mf" -> "Tablet Stand". */
const fileTitle = (file?: string) =>
  file
    ?.split(/[\\/]/)
    .pop()
    ?.replace(/(\.gcode)?\.[^.]+$/i, "");

/** A slot the printer said something about, beyond its number and grams. */
const described = (s: Slot) => !!(s.material || s.colorHex || s.rfid || s.presetCode || s.spoolId);

/**
 * What each slot held, after this snapshot: a slot it describes replaces the one remembered, a
 * missing or bare one keeps it.
 */
export function remember(seen: Slot[] = [], snap: PrinterSnapshot): Slot[] {
  const next = [...seen];
  for (const { active, unit, gramsUsed, ...s } of snap.slots) {
    if (!described(s)) continue;
    const i = next.findIndex((x) => x.slot === s.slot);
    if (i >= 0) next[i] = s;
    else next.push(s);
  }
  return next.sort((a, b) => a.slot - b.slot);
}

function toPrint(
  printerExternalId: string,
  job: TrackedJob,
  end: { at: string; outcome: PrintOutcome; seen: boolean; failureReason?: string },
  seen: Slot[] = [],
): TrackedPrint {
  // Never rfid or spoolId from the memory: a slot the job never saw waits in the review with its
  // colour shown, never charged as a sure tag match on a memory.
  const fill = (s: Slot) => {
    if (described(s)) return s;
    const m = seen.find((x) => x.slot === s.slot);
    return m
      ? {
          ...s,
          ...(m.material && { material: m.material }),
          ...(m.colorHex && { colorHex: m.colorHex }),
          ...(m.presetCode && { presetCode: m.presetCode }),
        }
      : s;
  };
  const slots = (
    job.planned
      ? job.planned.map((slot) => job.slots.find((s) => s.slot === slot) ?? { slot })
      : [...job.slots].sort((a, b) => a.slot - b.slot)
  ).map(fill);
  return {
    print: {
      // No id from the printer: the start tells two prints of one file apart.
      externalId: job.id ?? job.startedAt,
      ...(job.peerId && { peerId: job.peerId }),
      printerExternalId,
      title: job.title ?? (fileTitle(job.file) || job.id || job.startedAt),
      ...(job.plate && { plate: job.plate }),
      startedAt: job.startedAt,
      // ponytail: an end first seen long after it happened (the app was off) makes this too long
      // on a printer that doesn't report its own time; record when the state was last seen if it
      // matters.
      durationSec: job.elapsedSec ?? seconds(job.startedAt, end.at),
      outcome: end.outcome,
      ...(end.outcome !== "success" && end.failureReason && { failureReason: end.failureReason }),
      filaments: slots.map(({ gramsUsed, ...s }) => ({
        ...s,
        ...(gramsUsed != null && { grams: gramsUsed }),
      })),
    },
    partial: job.partial,
    endSeen: end.seen,
    job: {
      file: job.file,
      progress: job.progress,
      layer: job.layer,
      totalLayers: job.totalLayers,
      ...(job.totals && { totals: job.totals }),
      ...(!job.totals && job.fileUnread && { fileUnread: job.fileUnread }),
    },
  };
}

/** How far apart two reads of a job watched until it went. */
const WATCHED_MS = 60_000;

/**
 * A job that is gone with no end state: done if it had reached the end, else nobody knows how it
 * ended (6.4.0 Step 15d), nor what it had extruded by then, nor (unwatched) how long it ran.
 */
function gone(printerExternalId: string, job: TrackedJob, at: string, seen: Slot[]) {
  const done = (job.progress ?? 0) >= 100;
  const out = toPrint(
    printerExternalId,
    done ? job : { ...job, slots: job.slots.map(({ gramsUsed, ...s }) => s) },
    { at: job.lastAt, outcome: done ? "success" : "unknown", seen: false },
    seen,
  );
  if (!done && Date.parse(at) - Date.parse(job.lastAt) > WATCHED_MS) delete out.print.durationSec;
  return out;
}

/** A gone job with what the source read of its file since. */
function withRead(job: TrackedJob, said: EarlierJob | undefined): TrackedJob {
  if (!said || said.id !== job.id) return job;
  return {
    ...job,
    planned: job.planned ?? said.slots,
    totals: job.totals ?? said.totals,
    fileUnread: said.fileUnread ?? job.fileUnread,
  };
}

/** The jobs a source's tracker still follows that have no grams yet, for its next read. */
export function openJobs(
  trackers: ReadonlyMap<string, TrackerState>,
  integrationId: string,
): OpenJob[] {
  const prefix = `${integrationId}:`;
  return [...trackers].flatMap(([key, s]) => {
    if (!key.startsWith(prefix)) return [];
    return [s.earlier, s.phase === "active" ? s.job : undefined].flatMap((job) => {
      if (!job || job.totals) return [];
      const { id, title, file } = job;
      return [{ printerExternalId: key.slice(prefix.length), id, title, file }];
    });
  });
}

/**
 * What of a state can't be read off the printer again: whoever keeps the trackers saves them when
 * this changes (a job, its file's grams, a slot first described), not on every read.
 */
export const trackerMark = (s: TrackerState) =>
  JSON.stringify([
    s.phase,
    s.phase === "active" && [
      s.job.startedAt,
      s.job.id,
      s.job.totals,
      s.job.slots.map(({ gramsUsed, ...d }) => d),
    ],
    s.earlier?.startedAt,
    s.seen,
  ]);

export function track(
  state: TrackerState,
  snap: PrinterSnapshot,
): { state: TrackerState; prints: TrackedPrint[] } {
  // The memory is updated before anything reads it: the snapshot that ends a job can't erase a
  // slot, and an empty tray in it fills nothing.
  const seen = remember(state.seen, snap);
  const said = snap.earlier;
  const stillRead = (job: TrackedJob) => !!said?.reading && said.id === job.id;
  const prints: TrackedPrint[] = [];
  const record = (job: TrackedJob) =>
    prints.push(gone(snap.printerExternalId, withRead(job, said), snap.at, seen));
  let waiting = state.earlier;
  // The read it waited for is done, or its source no longer speaks of it.
  if (waiting && snap.state !== "offline" && !stillRead(waiting)) {
    record(waiting);
    waiting = undefined;
  }
  const next = step(state, snap, seen);
  if (next.lost && stillRead(next.lost)) {
    if (waiting) record(waiting);
    waiting = next.lost;
  } else if (next.lost) record(next.lost);
  prints.push(...next.prints);
  return {
    state: { ...next.state, ...(waiting && { earlier: waiting }), ...(seen.length && { seen }) },
    prints,
  };
}

/** The running job's step; `lost` is one that went with no end state. */
function step(
  state: TrackerState,
  snap: PrinterSnapshot,
  seen: Slot[],
): { state: TrackerState; prints: TrackedPrint[]; lost?: TrackedJob } {
  const id = snap.printerExternalId;
  const outcome = OUTCOMES[snap.state];
  const running = !outcome && snap.state !== "idle" && snap.state !== "offline";
  // First seen while printing, by a tracker that wasn't watching it start.
  const begin = (watched: boolean): TrackerState => ({
    phase: "active",
    job: start(snap, !watched && snap.state !== "preparing"),
  });

  if (state.phase !== "active") {
    if (running) return { state: begin(state.phase !== "unknown"), prints: [] };
    // An end state with no job watched is an old job's: never a print.
    const phase = snap.state === "offline" ? "unknown" : "idle";
    return { state: { phase }, prints: [] };
  }

  const { job } = state;
  // Out of sight during a job: it is still the job when the printer is back.
  if (snap.state === "offline") return { state: { phase: "active", job }, prints: [] };
  if (snap.state === "idle") return { state: { phase: "idle" }, prints: [], lost: job };
  if (!sameJob(job, snap.job))
    return { state: running ? begin(false) : { phase: "idle" }, prints: [], lost: job };
  const now = merge(job, snap);
  if (!outcome) return { state: { phase: "active", job: now }, prints: [] };
  const end = { at: snap.at, outcome, seen: true, failureReason: snap.job?.failureReason };
  return { state: { phase: "idle" }, prints: [toPrint(id, now, end, seen)] };
}
