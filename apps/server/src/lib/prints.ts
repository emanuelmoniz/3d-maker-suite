import {
  estimateDurationSec,
  type GramsSource,
  gramsPerHour,
  type PrintUsageInput,
  usableOn,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, gt, inArray, isNotNull, ne, or, sum } from "drizzle-orm";
import { HttpError } from "../errors.ts";
import { spoolName } from "./catalog.ts";
import { readPreferences } from "./preferences.ts";
import { round, setRemaining, takeFromSpool } from "./spools.ts";

const { printFilamentUsages, printers, prints, spools } = schema;

/** A new print that names no machine preset takes its printer's, whatever brought it in. */
export const printerMachine = (db: Db, printerId: string) =>
  db.select({ id: printers.machinePresetId }).from(printers).where(eq(printers.id, printerId)).get()
    ?.id ?? null;

/** An explicit energy value is "measured". Otherwise estimate from printer power x duration. */
export const energyFor = (
  db: Db,
  printerId: string,
  durationSec: number | null,
  override: number | null | undefined,
) => {
  if (override != null) return { energyWh: override, energySource: "measured" as const };
  const powerW = db.select().from(printers).where(eq(printers.id, printerId)).get()?.powerW;
  return powerW && durationSec
    ? { energyWh: (powerW * durationSec) / 3600, energySource: "estimated" as const }
    : { energyWh: null, energySource: null };
};

/**
 * A duration for a print that has grams but none: its grams at the pace of your own prints
 * (`gramsPerHour`). Estimates are never learned from.
 */
// ponytail: reads every timed print per call; cache per import run if bulk imports get slow.
export function estimatedDuration(db: Db, printerId: string, grams: number) {
  const samples = db
    .select({
      printerId: prints.printerId,
      durationSec: prints.durationSec,
      grams: sum(printFilamentUsages.grams).mapWith(Number),
    })
    .from(prints)
    .innerJoin(printFilamentUsages, eq(printFilamentUsages.printId, prints.id))
    .where(and(gt(prints.durationSec, 0), eq(prints.durationEstimated, false)))
    .groupBy(prints.id)
    .all();
  const pace = gramsPerHour(
    samples.map((s) => ({ ...s, durationSec: s.durationSec ?? 0 })),
    printerId,
    readPreferences(db).gramsPerHour,
  );
  return estimateDurationSec(grams, pace);
}

type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** The refusal for a print that needs more than the spool holds; names the spool to find it. */
export function shortOf(tx: Tx, spoolId: string, title: string, grams: number) {
  const row = tx
    .select({ name: spoolName, left: spools.remainingGrams })
    .from(spools)
    .where(eq(spools.id, spoolId))
    .get();
  return new HttpError(
    400,
    "insufficient_filament",
    `Spool ${row?.name ?? spoolId} has ${Math.round(row?.left ?? 0)} g left, but "${title}" needs ${Math.round(grams)} g`,
  );
}

/**
 * Refuses a print from before the spool was opened. The opening date is only ever the user's: one
 * filled in from a print would refuse the older prints a later import brings.
 */
export function assertOpened(spool: { openedAt: string | null }, startedAt: string) {
  if (!usableOn(spool, startedAt))
    throw new HttpError(400, "spool_not_opened", "The spool was opened after the print started");
}

/**
 * One imported slot onto a spool: takes the grams through the ledger. Returns the spool's preset
 * id, or `null` with nothing booked when the spool holds less.
 * Throws for a print from before the spool was opened (`assertOpened`).
 */
export const bookOrLink = (
  tx: Tx,
  spool: { id: string; openedAt: string | null },
  grams: number,
  title: string,
  startedAt: string,
) => {
  assertOpened(spool, startedAt);
  return takeFromSpool(tx, spool.id, grams, title);
};

/**
 * Replaces a print's filament rows and books the net difference per spool in the ledger
 * (append-only: an edit or delete adds a "print" entry, it never rewrites history).
 * With `ledger` false (a backlog import whose spools are already up to date) the rows are saved
 * but no spool weight is touched.
 * A line without a spool (waiting or not tracked) stays unless a row names its `id`.
 * Throws inside the caller's transaction, which rolls everything back.
 */
export const syncUsages = (
  tx: Tx,
  printId: string,
  title: string,
  /** `material` / `colorHex`: what an import reported for the slot, kept on the row. */
  next: (PrintUsageInput & {
    material?: string | null;
    colorHex?: string | null;
    gramsSource?: GramsSource | null;
    gramsEstimated?: boolean;
    /** The tag the printer read; unset keeps the one the slot had. */
    rfid?: string | null;
    /** As `rfid`: what the printer named and whether its host charged it; unset keeps the slot's. */
    sourceSpool?: string | null;
    chargedAtSource?: boolean;
    /** The filament preset the printer had set for the slot; unset keeps the slot's. */
    presetCode?: string | null;
  })[],
  ledger = true,
) => {
  const old = tx
    .select()
    .from(printFilamentUsages)
    .where(eq(printFilamentUsages.printId, printId))
    .all();
  const net = new Map<string, number>(); // spoolId -> grams to give back (+) or take (-)
  if (ledger)
    // A booked slot always has grams; only a waiting one may not (Step 8h).
    for (const u of old)
      if (u.spoolId) net.set(u.spoolId, (net.get(u.spoolId) ?? 0) + (u.grams ?? 0));
  for (const u of next) net.set(u.spoolId, (net.get(u.spoolId) ?? 0) - (ledger ? u.grams : 0));

  const print = tx.select().from(prints).where(eq(prints.id, printId)).get();
  const using = new Set(next.map((u) => u.spoolId));
  for (const [spoolId, grams] of net) {
    const spool = tx.select().from(spools).where(eq(spools.id, spoolId)).get();
    if (!spool) throw new HttpError(400, "invalid_spool", "Spool not found");
    if (print && using.has(spoolId)) assertOpened(spool, print.startedAt);
    // Weight not known yet: the print is linked, nothing is booked.
    // ponytail: a print booked before the weight was set gives back grams it never took when
    // edited later; store "booked" per usage if that ever matters.
    if (spool.remainingGrams == null) continue;
    const remaining = round(spool.remainingGrams + grams);
    if (remaining < 0) throw shortOf(tx, spoolId, title, -grams);
    if (round(grams) !== 0) setRemaining(tx, spoolId, "print", remaining, title);
  }
  // A line without a spool goes only when a row names it: that row is the line, now on a spool.
  const named = next.flatMap((u) => u.id ?? []);
  tx.delete(printFilamentUsages)
    .where(
      and(
        eq(printFilamentUsages.printId, printId),
        or(isNotNull(printFilamentUsages.spoolId), inArray(printFilamentUsages.id, named)),
      ),
    )
    .run();
  // An edit form doesn't carry what the printer read: a row naming its line (`id`, never the slot,
  // which two lines can share) keeps the line's slot, tag, material and colour, and what its spool
  // library already holds. A changed spool takes the tag (the latest charge wins, ADR-0015).
  // Saved without taking the grams (spools already up to date), the library's spools are up to
  // date too: never written back (`spoolUsage`).
  const taken = new Set<string>();
  const tagged = next.map((u) => {
    const was = u.id && !taken.has(u.id) ? old.find((o) => o.id === u.id) : undefined;
    if (was) taken.add(was.id);
    const sameGrams = was?.grams === u.grams;
    return {
      ...u,
      slot: was ? was.slot : (u.slot ?? null),
      material: u.material ?? was?.material ?? null,
      colorHex: u.colorHex ?? was?.colorHex ?? null,
      // Grams typed in are a person's: where the old ones came from no longer holds.
      gramsSource: u.gramsSource ?? (sameGrams ? was.gramsSource : null),
      gramsEstimated: u.gramsEstimated ?? (sameGrams ? was.gramsEstimated : false),
      rfid: u.rfid ?? was?.rfid ?? null,
      sourceSpool: u.sourceSpool ?? was?.sourceSpool ?? null,
      presetCode: u.presetCode ?? was?.presetCode ?? null,
      chargedAtSource: u.chargedAtSource ?? was?.chargedAtSource ?? !ledger,
    };
  });
  for (const u of tagged) if (u.rfid) learnTag(tx, u.spoolId, u.rfid);
  if (next.length)
    tx.insert(printFilamentUsages)
      .values(
        tagged.map((u) => ({
          printId,
          spoolId: u.spoolId,
          grams: u.grams,
          slot: u.slot,
          material: u.material,
          colorHex: u.colorHex,
          gramsSource: u.gramsSource,
          gramsEstimated: u.gramsEstimated,
          rfid: u.rfid,
          sourceSpool: u.sourceSpool,
          presetCode: u.presetCode,
          chargedAtSource: u.chargedAtSource || !ledger,
        })),
      )
      .run();
};

/**
 * The spool a slot with this tag was charged to carries the tag from now on (ADR-0015): the next
 * print naming it is that spool for sure. The latest charge wins, so a wrong pick is mended by the
 * next one.
 */
export function learnTag(tx: Tx, spoolId: string, rfid: string) {
  tx.update(spools)
    .set({ rfid: null })
    .where(and(eq(spools.rfid, rfid), ne(spools.id, spoolId)))
    .run();
  tx.update(spools).set({ rfid }).where(eq(spools.id, spoolId)).run();
}
