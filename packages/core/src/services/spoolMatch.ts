export type SpoolCandidate = {
  id: string;
  number: number | null;
  material: string;
  /** `#rrggbb` of the spool. */
  colorHex: string;
  status: "new" | "in_use" | "empty";
  /** When it was bought, if known. */
  purchasedAt: string | null;
  openedAt: string | null;
  /** When it was entered in the app: an older print only links it, so needs none of its grams. */
  createdAt: string;
  /** Null = not known yet: the spool can take any slot. */
  initialGrams: number | null;
  remainingGrams: number | null;
  /** The tag a printer read on it (Bambu's AMS), learned when a slot with it was charged to it. */
  rfid?: string | null;
  /** The spool libraries' spools it is linked to (`<adapter>:<id>`), one per library. */
  sources?: string[];
  /** Its filament preset's `presetCode` (6.5.0 Step 12f); unset = no preset or not known. */
  presetCode?: string | null;
};

export type SlotToMatch = {
  material?: string;
  colorHex?: string;
  /** Null: unknown (Step 8h); any spool can hold them. */
  grams: number | null;
  startedAt: string;
  /** The tag the printer read on the slot's spool. */
  rfid?: string | null;
  /** The spool library's spool the printer named (Moonraker's Spoolman spool), as in `sources`. */
  spoolId?: string | null;
  /** The filament preset the printer had set for the slot (`presetCode`). */
  presetCode?: string | null;
};

/** The spool picked for a slot; `sure` = the only one that fits, else a person should check it. */
export type SpoolMatch = { id: string | null; sure: boolean };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Whether a spool's filament preset is the one set for a slot (6.5.0 Step 12f): equal when both
 * are known. A Generic slot (`GFL99`) doesn't fit a spool of Bambu PLA Basic (`GFA00`); a spool
 * with no preset, or one whose code isn't known, is matched on material and colour alone.
 */
export const samePreset = (a?: string | null, b?: string | null) => !a || !b || same(a, b);

/**
 * Whether a print that started at `startedAt` can have used the spool: not before the day it was
 * opened. By day, as the opening date is entered without a time. A spool not opened yet (no date)
 * can take any print.
 */
export const usableOn = (spool: { openedAt: string | null }, startedAt: string) =>
  !spool.openedAt || localDay(startedAt) >= spool.openedAt.slice(0, 10);

/**
 * The calendar day a moment falls on where the user lives (`YYYY-MM-DD`). A date typed without a
 * time is stored at noon UTC, so its first 10 characters are the day as typed; a print's start
 * is a real moment, and 00:31 on the 5th in Lisbon is still the 4th in UTC.
 */
export const localDay = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

type Age = Pick<
  SpoolCandidate,
  "number" | "status" | "purchasedAt" | "openedAt" | "initialGrams" | "remainingGrams"
>;
const opened = (s: Age) =>
  s.status === "in_use" ||
  (s.remainingGrams != null && s.initialGrams != null && s.remainingGrams < s.initialGrams);
/** Missing dates last. */
const byDate = (a: string | null, b: string | null) =>
  a === b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b);
/** The oldest first: opened before new, then by opening date, purchase date and number. */
const oldest = (a: Age, b: Age) =>
  Number(opened(b)) - Number(opened(a)) ||
  byDate(a.openedAt, b.openedAt) ||
  byDate(a.purchasedAt, b.purchasedAt) ||
  (a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER);

/**
 * Picks the spool an imported print's slot used. It needs the vendor's material and colour, and a
 * spool with that exact material + colour (and filament preset, when both are known) that was there on the print's day (not bought or opened
 * later) and holds the slot's grams. One such spool is a sure match. Several: the first of them in `recent` (the spools the
 * printer used before, most likely first: a spool stays in the AMS until swapped), else the oldest;
 * not sure, so a person checks it. Pass active spools only (not archived or empty).
 */
export function matchSpool(
  slot: SlotToMatch,
  spools: SpoolCandidate[],
  recent: string[] = [],
): SpoolMatch {
  const { material, colorHex, startedAt } = slot;
  if (!material || !colorHex) return { id: null, sure: false };
  const day = localDay(startedAt);
  const hits = spools.filter(
    (s) =>
      (!s.purchasedAt || s.purchasedAt.slice(0, 10) <= day) &&
      usableOn(s, startedAt) &&
      (s.remainingGrams == null || s.remainingGrams >= (slot.grams ?? 0)) &&
      same(s.material, material) &&
      same(s.colorHex, colorHex) &&
      samePreset(s.presetCode, slot.presetCode),
  );
  if (hits.length === 1) return { id: hits[0]?.id ?? null, sure: true };
  const last = recent.find((id) => hits.some((s) => s.id === id));
  return { id: last ?? [...hits].sort(oldest)[0]?.id ?? null, sure: false };
}

/** The spool whose tag the printer read, or that was imported from the library spool it named. */
function taggedIn<T extends SpoolCandidate>(
  s: { rfid?: string | null; spoolId?: string | null },
  spools: T[],
): T | undefined {
  const { rfid, spoolId } = s;
  return (
    (rfid ? spools.find((c) => !!c.rfid && c.rfid === rfid) : undefined) ??
    (spoolId ? spools.find((c) => !!c.sources?.includes(spoolId)) : undefined)
  );
}

/**
 * What a printer reads in a slot, as one key (6.5.0 Step 12d): material, colour, tag, library
 * spool and filament preset (Step 12f). The same key is the same reading; a spool you load keeps
 * the key it was loaded under.
 */
export const readingOf = (s: {
  material?: string | null;
  colorHex?: string | null;
  rfid?: string | null;
  spoolId?: string | null;
  presetCode?: string | null;
}) =>
  [s.material, s.colorHex, s.rfid, s.spoolId, s.presetCode]
    .map((v) => v?.trim() ?? "")
    .join("|")
    .toLowerCase();

/**
 * Whether a spool loaded under `loadedUnder` is still under the reading `now`. A reading stored
 * before Step 12f has 4 parts, no preset: it is compared on those, so an upgrade unloads nothing.
 */
export const sameReading = (loadedUnder: string, now: string) => {
  const was = loadedUnder.split("|");
  return was.length < 5
    ? now.split("|").slice(0, was.length).join("|") === loadedUnder
    : now === loadedUnder;
};

/**
 * Whether a spool is what a printer reads in a slot: exactly the same material and colour (no near
 * colour: a spool without a tag is known by these two alone), and its filament preset when both
 * are known (`samePreset`). What the printer doesn't say isn't held against it.
 */
export const fitsReading = (
  spool: { material: string; colorHex?: string | null; presetCode?: string | null },
  r: { material?: string | null; colorHex?: string | null; presetCode?: string | null },
) =>
  (!r.material || same(spool.material, r.material)) &&
  (!r.colorHex || !spool.colorHex || same(spool.colorHex, r.colorHex)) &&
  samePreset(spool.presetCode, r.presetCode);

/**
 * The Catalog's preset for a slicer's filament id (`presetCode`), for a slot's spool to take: the
 * slicer's own (system) preset first, as user presets that inherit it share its id; else the oldest.
 */
export function presetForCode<
  P extends { presetCode: string | null; sourcePreset: string | null; createdAt: string },
>(presets: P[], code?: string | null): P | undefined {
  if (!code) return;
  const system = (p: P) => Number(!!p.sourcePreset?.includes(":system/"));
  return presets
    .filter((p) => !!p.presetCode && same(p.presetCode, code))
    .sort((a, b) => system(b) - system(a) || a.createdAt.localeCompare(b.createdAt))[0];
}

/** A slot as the printer reports it now, in its live status. */
export type LoadedSlot = {
  material?: string;
  colorHex?: string;
  rfid?: string | null;
  spoolId?: string | null;
  presetCode?: string | null;
  /** What is physically in the slot (`physicalSlots`), not the job file's filament (Moonraker). */
  physical?: boolean;
};

/**
 * The spool in a slot the printer reports now, for the app to load by itself (Step 19b). The spool
 * whose tag the printer read, or the library spool it named, as in `matchPrint`: sure, `tagged`,
 * wherever it is loaded now. Else, for a `physical` slot only, `matchSpool`'s material + colour
 * match as of today (no grams) among the spools not loaded `elsewhere`: a job file's colour says
 * nothing of the spool. Pass active spools only; `recent` as `matchSpool`.
 */
export function matchLoaded(
  slot: LoadedSlot,
  spools: (SpoolCandidate & { elsewhere?: boolean })[],
  recent: string[] = [],
  now = new Date().toISOString(),
): SpoolMatch & { tagged: boolean } {
  const t = taggedIn(slot, spools);
  if (t) return { id: t.id, sure: true, tagged: true };
  if (!slot.physical) return { id: null, sure: false, tagged: false };
  const free = spools.filter((s) => !s.elsewhere);
  return { ...matchSpool({ ...slot, grams: 0, startedAt: now }, free, recent), tagged: false };
}

/**
 * `matchSpool` for every slot of one print. A spool goes to one slot only. Two slots of the same
 * material + colour are two spools (the AMS switched to a second roll when the first ran out), so
 * none of them is sure. `recent` gives the printer's recent spools for a slot (its AMS position).
 * The spool whose tag the printer read, or that was imported from the library spool it named, comes
 * first (ADR-0015): sure, or only a guess when it can't hold the grams (the app's count is off; a
 * person checks). Then a slot's `loaded` spool, when it
 * is one of `spools`: sure when it fits what the printer read for the slot at the print's start
 * (`fitsReading`), or when that is the reading a person loaded it under (6.5.0 Step 12d); else only
 * a guess a person checks. Nothing is picked when it can't hold the grams. A spool loaded with no
 * reading (a printer that doesn't read its slots) is held to the material only, as a job file's
 * colour says nothing of the spool.
 */
export function matchPrint(
  slots: (SlotToMatch & { slot?: number | null })[],
  spools: SpoolCandidate[],
  recent: (slot: number | null | undefined) => string[] = () => [],
  loaded: (
    slot: number | null | undefined,
  ) => { id: string; reading?: string | null } | undefined = () => undefined,
): SpoolMatch[] {
  const taggedOf = (s: SlotToMatch) => taggedIn(s, spools);
  const loadedOf = (s: { slot?: number | null }) => {
    const l = loaded(s.slot);
    const spool = l && spools.find((c) => c.id === l.id);
    return spool && { spool, reading: l.reading ?? null };
  };
  const fits = (s: SlotToMatch, l: NonNullable<ReturnType<typeof loadedOf>>) =>
    (!s.material || same(l.spool.material, s.material)) &&
    (!l.reading ||
      sameReading(l.reading, readingOf(s)) ||
      fitsReading(l.spool, { colorHex: s.colorHex, presetCode: s.presetCode }));
  const taken = new Set(slots.flatMap((s) => (taggedOf(s) ?? loadedOf(s)?.spool)?.id ?? []));
  const key = (s: SlotToMatch) =>
    `${s.material?.toLowerCase()}|${s.colorHex?.toLowerCase()}|${s.presetCode?.toLowerCase() ?? ""}`;
  return slots.map((s, i) => {
    const t = taggedOf(s);
    if (t)
      return { id: t.id, sure: t.remainingGrams == null || t.remainingGrams >= (s.grams ?? 0) };
    const l = loadedOf(s);
    if (l)
      return l.spool.remainingGrams == null || l.spool.remainingGrams >= (s.grams ?? 0)
        ? { id: l.spool.id, sure: fits(s, l) }
        : { id: null, sure: false };
    const m = matchSpool(
      s,
      spools.filter((c) => !taken.has(c.id)),
      recent(s.slot),
    );
    if (m.id) taken.add(m.id);
    const twin = slots.some((o, j) => j !== i && key(o) === key(s));
    return twin ? { ...m, sure: false } : m;
  });
}

/** A spool you can print from: not archived and not empty. */
export const usableSpool = (s: { archivedAt: string | null; status: SpoolCandidate["status"] }) =>
  !s.archivedAt && s.status !== "empty";

/** `#rrggbb` (an alpha after it is ignored) in OKLab, where distances follow what the eye sees. */
function oklab(hex: string): [number, number, number] | undefined {
  const rgb = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!rgb) return;
  const [r = 0, g = 0, b = 0] = rgb.slice(1).map((x) => {
    const c = Number.parseInt(x, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * How **Apply** picks a slot's spool: only the slot's color on its filament profile, the nearest
 * color on its profile, or the best of any spool.
 */
export type SpoolMatchMode = "exact" | "material" | "approximate";

/**
 * The spool to print a slot with, by color (Step 23c), of the spools you can print from
 * (`usableSpool`). `ofProfile` says whether a spool is of the slot's filament profile
 * (`spoolHasProfile`). `exact`: of the profile and of exactly the slot's color. `material`: of the
 * profile, the nearest color. `approximate`: those of the profile first, else of the slot's
 * material, else any; the nearest color. On a tie the one in use, as in `oldest`. Undefined: the
 * slot has no color, or there is no such spool.
 */
export function closestSpool<
  S extends Age & { material: string; colorHex: string; archivedAt: string | null },
>(
  slot: { material?: string | null; colorHex?: string | null },
  spools: S[],
  mode: SpoolMatchMode,
  ofProfile: (spool: S) => boolean,
): S | undefined {
  const want = slot.colorHex ? oklab(slot.colorHex) : undefined;
  if (!want) return;
  const ranked = spools.filter(usableSpool).flatMap((spool) => {
    const has = oklab(spool.colorHex);
    if (!has) return [];
    const distance = Math.hypot(has[0] - want[0], has[1] - want[1], has[2] - want[2]);
    const tier = ofProfile(spool)
      ? 0
      : slot.material && same(spool.material, slot.material)
        ? 1
        : 2;
    if (mode !== "approximate" && tier > 0) return [];
    // An equal hex is a distance of exactly 0.
    if (mode === "exact" && distance > 0) return [];
    return [{ spool, distance, tier }];
  });
  ranked.sort((a, b) => a.tier - b.tier || a.distance - b.distance || oldest(a.spool, b.spool));
  return ranked[0]?.spool;
}
