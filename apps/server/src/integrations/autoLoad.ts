import {
  fitsReading,
  matchLoaded,
  type PrinterStatus,
  readingOf,
  sameReading,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { isNotNull } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { loadSpool } from "../lib/spoolLoad.ts";
import { activeSpools, spoolHistory } from "./sourceRows.ts";

// Loaded spools from the printer (Step 19b, ADR-0015): a printer that says what is in each slot
// gets the spool loaded with no click. Run on every live status change (`printerStatus.subscribe`),
// against the database each time: nothing to diff, so a restart or a missed change is fine.
// Per online printer and slot:
// - the spool whose tag the printer read, or the library spool it named: loaded by the printer,
//   moved from any other slot, replacing whatever is there, also a spool you set;
// - for a slot the printer physically reads (`physicalSlots`), a loaded spool stays while the slot
//   reads what it was loaded under (`loadedReading`, 6.5.0 Step 12d: material, colour, tag, library
//   spool and, since Step 12f, the slot's filament preset), also one you set; one loaded with no
//   reading stays if it fits the reading (`fitsReading`) and takes it, and one loaded under a
//   reading of before Step 12f (no preset) takes the full one. Another reading unloads it, and the
//   slot is matched like an empty one:
// - one sure material + colour (+ filament preset, when the slot and the spool both have one)
//   match among spools not loaded elsewhere: loaded by the printer;
// - several fit: a suggestion, kept here and sent with the live status, never loaded by itself;
// - a tray that went empty unloads a spool loaded under a reading there, and any the printer loaded.
// A slot the printer reads with no spool loaded for `SLOT_ALERT_MS` raises `slot_without_spool`.
// A tag is learned when a slot is charged, and when a fitting spool is loaded into a slot read
// by its tag (the route), not here.

const { spools } = schema;

/** How long a slot read with no spool waits before its alert: the tag read, the match, an Accept. */
export const SLOT_ALERT_MS = 2 * 60_000;
/** A printer's slots that the printer reads and that have no spool, for `slot_without_spool`. */
export type EmptySlots = { printerId: string; count: number };

type Suggestion = { slot: number; spoolId: string };
type Slot = PrinterStatus["snapshot"]["slots"][number];

const keyOf = (s: Slot) =>
  `${s.material?.toLowerCase()}|${s.colorHex?.toLowerCase()}|${s.presetCode?.toLowerCase() ?? ""}`;
const sameTag = (a?: string | null, b?: string | null) => !a || !b || a === b;

export function createAutoLoad(db: Db, log: FastifyBaseLogger, onAlerts: () => void = () => {}) {
  /** By printer id, as last worked out. */
  let suggested = new Map<string, Suggestion[]>();
  /**
   * Slots you emptied while the printer read a spool there, by `<printerId>:<slot>`: left empty
   * until the printer reads something else in them. Memory only: a restart fills them again.
   */
  const emptied = new Map<string, string>();
  /** Slots read with no spool, by `<printerId>:<slot>`, since when. Memory only. */
  const waiting = new Map<string, { printerId: string; since: number }>();
  /** The due `unloaded()` last told about, and the timer for the next one. */
  let alerted = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The latest statuses seen, for `cleared` and `slotAt`. */
  let latest: PrinterStatus[] = [];

  const loadedRows = () =>
    db
      .select({
        id: spools.id,
        printerId: spools.loadedPrinterId,
        slot: spools.loadedSlot,
        by: spools.loadedBy,
        reading: spools.loadedReading,
      })
      .from(spools)
      .where(isNotNull(spools.loadedPrinterId))
      .all();

  /** Works out every online printer's slots; true when a spool was loaded or a suggestion changed. */
  function watch(all: PrinterStatus[]): boolean {
    latest = all;
    const live = all.filter(
      (s) =>
        !s.pending &&
        !s.failing &&
        s.snapshot.state !== "offline" &&
        (s.snapshot.physicalSlots || s.snapshot.slots.some((r) => r.rfid || r.spoolId)),
    );
    const next = new Map<string, Suggestion[]>();
    /** Physical slots read with no spool after this pass: key → printer. */
    const empty = new Map<string, string>();
    let wrote = false;
    if (live.length) {
      const active = activeSpools(db);
      let loaded = loadedRows();
      let history: ReturnType<typeof spoolHistory> | undefined;
      const now = new Date().toISOString();
      const load = (printerId: string, slot: number, spoolId: string | null, reading?: string) => {
        if (!loadSpool(db, printerId, slot, spoolId, "printer", reading ?? null)) return;
        log.info(
          { printerId, slot, spoolId },
          spoolId ? "spool loaded by the printer" : "spool unloaded by the printer",
        );
        loaded = loadedRows();
        wrote = true;
      };
      for (const { printerId, snapshot } of live) {
        const physical = !!snapshot.physicalSlots;
        const mine: Suggestion[] = next.get(printerId) ?? [];
        for (const r of snapshot.slots) {
          const here = loaded.find((l) => l.printerId === printerId && l.slot === r.slot);
          const key = `${printerId}:${r.slot}`;
          const reading = readingOf(r);
          if (emptied.has(key)) {
            if (!here && emptied.get(key) === reading) continue;
            emptied.delete(key);
          }
          const candidates = active.map((s) => ({
            ...s,
            elsewhere: loaded.some(
              (l) => l.id === s.id && (l.printerId !== printerId || l.slot !== r.slot),
            ),
          }));
          const slot = { ...r, physical };
          let m = matchLoaded(slot, candidates, [], now);
          if (m.id && !m.sure && !m.tagged) {
            history ??= spoolHistory(db);
            m = matchLoaded(slot, candidates, history.before(printerId, r.slot, now), now);
          }
          if (m.tagged) {
            if (m.id !== here?.id) load(printerId, r.slot, m.id, reading);
            continue;
          }
          if (!physical) continue;
          if (here) {
            const spool = active.find((s) => s.id === here.id);
            const stays = here.reading
              ? sameReading(here.reading, reading)
              : !!spool && fitsReading(spool, r) && sameTag(spool.rfid, r.rfid);
            if (stays) {
              // Loaded before it was read, or under an older, shorter reading: it takes the
              // reading, so the next one is compared (`loadSpool` keeps who loaded it).
              if (here.reading !== reading)
                loadSpool(db, printerId, r.slot, here.id, "printer", reading);
              continue;
            }
          }
          // Two trays of one material + colour (+ preset) are two spools: neither is sure.
          const twin = snapshot.slots.some((o) => o.slot !== r.slot && keyOf(o) === keyOf(r));
          if (m.id && m.sure && !twin) load(printerId, r.slot, m.id, reading);
          else {
            if (here) load(printerId, r.slot, null);
            if (m.id) mine.push({ slot: r.slot, spoolId: m.id });
          }
          if (!loaded.some((l) => l.printerId === printerId && l.slot === r.slot))
            empty.set(key, printerId);
        }
        if (physical) {
          const trays = new Set(snapshot.slots.map((r) => r.slot));
          // An emptied tray: the next spool in it is a new reading.
          for (const key of emptied.keys())
            if (
              key.startsWith(`${printerId}:`) &&
              !trays.has(Number(key.slice(printerId.length + 1)))
            )
              emptied.delete(key);
          // A spool loaded under a reading leaves with it; one you set on an empty tray waits for
          // the spool to go in.
          for (const l of [...loaded])
            if (
              l.printerId === printerId &&
              (l.by === "printer" || l.reading) &&
              !trays.has(l.slot ?? -1)
            )
              load(printerId, l.slot ?? 0, null);
        }
        if (mine.length) next.set(printerId, mine);
      }
    }
    const at = Date.now();
    for (const key of [...waiting.keys()]) if (!empty.has(key)) waiting.delete(key);
    for (const [key, printerId] of empty)
      if (!waiting.has(key)) waiting.set(key, { printerId, since: at });
    checkWaiting(at);
    const changed = JSON.stringify([...next]) !== JSON.stringify([...suggested]);
    suggested = next;
    return wrote || changed;
  }

  /** Printers with slots read with no spool for `SLOT_ALERT_MS` or more, and how many. */
  function unloaded(now = Date.now()): EmptySlots[] {
    const count = new Map<string, number>();
    for (const w of waiting.values())
      if (now - w.since >= SLOT_ALERT_MS) count.set(w.printerId, (count.get(w.printerId) ?? 0) + 1);
    return [...count].map(([printerId, n]) => ({ printerId, count: n }));
  }

  /** Tells the alerts when `unloaded` changed, and comes back when the next slot is due. */
  function checkWaiting(now = Date.now()) {
    clearTimeout(timer);
    timer = undefined;
    const due = unloaded(now)
      .map((e) => `${e.printerId}:${e.count}`)
      .sort()
      .join();
    if (due !== alerted) {
      alerted = due;
      onAlerts();
    }
    const soonest = Math.min(
      ...[...waiting.values()].map((w) => w.since + SLOT_ALERT_MS).filter((t) => t > now),
    );
    if (Number.isFinite(soonest)) timer = setTimeout(checkWaiting, soonest - now).unref();
  }

  /** What an online printer physically reads in a slot now; none for a printer that doesn't. */
  function slotAt(printerId: string, slot: number): Slot | undefined {
    return latest
      .filter(
        (s) =>
          s.printerId === printerId && s.snapshot.state !== "offline" && s.snapshot.physicalSlots,
      )
      .flatMap((s) => s.snapshot.slots)
      .find((s) => s.slot === slot);
  }

  /**
   * You emptied a slot (`PUT /printers/:id/slots` with no spool): what the printer reads there now
   * isn't loaded again, nor suggested, until it reads something else.
   */
  function cleared(printerId: string, slot: number) {
    const r = latest
      .filter((s) => s.printerId === printerId && s.snapshot.state !== "offline")
      .flatMap((s) => s.snapshot.slots)
      .find((s) => s.slot === slot);
    if (r) emptied.set(`${printerId}:${slot}`, readingOf(r));
  }

  /**
   * You asked it to report again now (`POST /printers/status/:id/read`): its emptied slots are read
   * again, so the read places or replaces what it can.
   */
  function release(printerId: string) {
    for (const key of [...emptied.keys()]) if (key.startsWith(`${printerId}:`)) emptied.delete(key);
  }

  /** What a printer's live status carries of its spools: who loaded what, and the suggestions. */
  function annotate() {
    const loaded = loadedRows();
    return (printerId: string): Pick<PrinterStatus, "loaded" | "suggestions"> => {
      const mine = loaded
        .filter((l) => l.printerId === printerId)
        .map((l) => ({ slot: l.slot ?? 0, spoolId: l.id, by: l.by ?? ("user" as const) }))
        .sort((a, b) => a.slot - b.slot);
      const ideas = suggested.get(printerId);
      return {
        ...(mine.length && { loaded: mine }),
        ...(ideas?.length && { suggestions: ideas }),
      };
    };
  }

  return {
    watch,
    annotate,
    cleared,
    release,
    slotAt,
    unloaded,
    close: () => clearTimeout(timer),
  };
}

export type AutoLoad = ReturnType<typeof createAutoLoad>;
