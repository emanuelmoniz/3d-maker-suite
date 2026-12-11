import { describe, expect, it } from "vitest";
import {
  closestSpool,
  fitsReading,
  matchLoaded,
  matchPrint,
  matchSpool,
  presetForCode,
  readingOf,
  type SpoolCandidate,
  type SpoolMatchMode,
  sameReading,
  usableOn,
} from "./spoolMatch.ts";

const spool = (
  id: string,
  over: Partial<SpoolCandidate & { elsewhere: boolean }> = {},
): SpoolCandidate & { elsewhere?: boolean } => ({
  id,
  number: null,
  material: "PLA",
  colorHex: "#ff8800",
  status: "new",
  purchasedAt: "2026-01-01T12:00:00.000Z",
  openedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  initialGrams: 1000,
  remainingGrams: 1000,
  ...over,
});
const slot = {
  material: "pla",
  colorHex: "#FF8800",
  grams: 50,
  startedAt: "2026-02-01T08:00:00.000Z",
};
const sure = (id: string) => ({ id, sure: true });
const guess = (id: string | null) => ({ id, sure: false });

describe("matchSpool", () => {
  it("matches a unique type + colour for sure, ignoring case", () => {
    expect(matchSpool(slot, [spool("a"), spool("b", { material: "PETG" })])).toEqual(sure("a"));
  });

  it("picks the oldest of several, not for sure: opened first, then by date and number", () => {
    expect(matchSpool(slot, [spool("a"), spool("b", { status: "in_use" })])).toEqual(guess("b"));
    expect(matchSpool(slot, [spool("a"), spool("b", { remainingGrams: 400 })])).toEqual(guess("b"));
    const open = { status: "in_use" as const };
    expect(
      matchSpool(slot, [
        spool("a", { ...open, openedAt: "2026-01-20T12:00:00.000Z" }),
        spool("b", { ...open, openedAt: "2026-01-10T12:00:00.000Z" }),
        spool("c", open),
      ]),
    ).toEqual(guess("b"));
    expect(
      matchSpool(slot, [
        spool("a", { purchasedAt: "2026-01-05T12:00:00.000Z" }),
        spool("b", { purchasedAt: "2026-01-02T12:00:00.000Z" }),
      ]),
    ).toEqual(guess("b"));
    expect(matchSpool(slot, [spool("a", { number: 7 }), spool("b", { number: 3 })])).toEqual(
      guess("b"),
    );
  });

  it("breaks a tie with the spool the printer last used, still not for sure", () => {
    const two = [spool("a", { status: "in_use" }), spool("b")];
    expect(matchSpool(slot, two, ["b", "a"])).toEqual(guess("b"));
    // Spools that aren't candidates (other colour, archived) are skipped.
    expect(matchSpool(slot, two, ["x", "b"])).toEqual(guess("b"));
    expect(matchSpool(slot, two, ["x"])).toEqual(guess("a"));
    // A single match stays the match, whatever was used last.
    expect(matchSpool(slot, [spool("a")], ["x"])).toEqual(sure("a"));
  });

  it("finds nothing without a material or colour, or on a near colour", () => {
    expect(matchSpool({ ...slot, colorHex: undefined }, [spool("a")])).toEqual(guess(null));
    expect(matchSpool({ ...slot, material: undefined }, [spool("a")])).toEqual(guess(null));
    expect(matchSpool(slot, [spool("a", { colorHex: "#ff8801" })])).toEqual(guess(null));
  });

  it("ignores spools bought or opened after the print's day", () => {
    const later = "2026-03-01T00:00:00.000Z";
    expect(matchSpool(slot, [spool("a", { purchasedAt: later })])).toEqual(guess(null));
    expect(matchSpool(slot, [spool("a", { purchasedAt: "2026-02-01T12:00:00.000Z" })])).toEqual(
      sure("a"),
    );
    expect(matchSpool(slot, [spool("a", { purchasedAt: null })])).toEqual(sure("a"));
    expect(matchSpool(slot, [spool("a", { openedAt: "2026-02-02T12:00:00.000Z" })])).toEqual(
      guess(null),
    );
    expect(matchSpool(slot, [spool("a", { openedAt: "2026-02-01T12:00:00.000Z" })])).toEqual(
      sure("a"),
    );
    // A spool bought later doesn't make an older one ambiguous.
    expect(matchSpool(slot, [spool("a"), spool("b", { purchasedAt: later })])).toEqual(sure("a"));
  });

  it("needs a spool that holds the grams", () => {
    const low = spool("a", { remainingGrams: 40 });
    expect(matchSpool(slot, [low])).toEqual(guess(null));
    expect(matchSpool(slot, [low, spool("b")])).toEqual(sure("b"));
  });
});

describe("matchPrint", () => {
  it("gives two slots of one colour two spools, none of them for sure", () => {
    const spools = [spool("a", { status: "in_use" }), spool("b")];
    expect(matchPrint([slot, { ...slot, grams: 20 }], spools)).toEqual([guess("a"), guess("b")]);
    // Only one spool: the second roll is left for a person.
    expect(matchPrint([slot, slot], [spool("a")])).toEqual([guess("a"), guess(null)]);
  });

  it("matches other colours on their own, with each slot's own history", () => {
    const blue = { ...slot, colorHex: "#0000ff", slot: 2 };
    const spools = [
      spool("a"),
      spool("b", { colorHex: "#0000ff" }),
      spool("c", { colorHex: "#0000ff" }),
    ];
    expect(matchPrint([{ ...slot, slot: 1 }, blue], spools, (s) => (s === 2 ? ["c"] : []))).toEqual(
      [sure("a"), guess("c")],
    );
  });

  it("takes a slot's loaded spool for sure; as a guess when the printer reported another material", () => {
    const loaded = (s: number | null | undefined) => (s === 0 ? { id: "b" } : undefined);
    const two = [spool("a"), spool("b")];
    // Two of one colour would be a guess; the loaded one is sure, and no other slot takes it (the
    // slot without a loaded spool stays a guess).
    expect(
      matchPrint(
        [
          { ...slot, slot: 0 },
          { ...slot, slot: 1 },
        ],
        two,
        () => [],
        loaded,
      ),
    ).toEqual([sure("b"), guess("a")]);
    // The printer didn't say the material: the loaded spool still counts.
    expect(
      matchPrint([{ grams: 5, startedAt: slot.startedAt, slot: 0 }], two, () => [], loaded),
    ).toEqual([sure("b")]);
    // A PLA spool on a slot the printer calls PETG: only a guess, and no colour match instead.
    const petg = [spool("b"), spool("c", { material: "PETG" })];
    expect(matchPrint([{ ...slot, material: "PETG", slot: 0 }], petg, () => [], loaded)).toEqual([
      guess("b"),
    ]);
    // Too little left on it: a person checks the weight.
    expect(
      matchPrint([{ ...slot, slot: 0 }], [spool("b", { remainingGrams: 10 })], () => [], loaded),
    ).toEqual([guess(null)]);
    // Not an active spool (archived, empty): the colour match as before.
    expect(matchPrint([{ ...slot, slot: 0 }], [spool("a")], () => [], loaded)).toEqual([sure("a")]);
  });

  it("a spool loaded under a reading is sure only for its colour or that reading (6.5.0 Step 12d)", () => {
    const at0 = { ...slot, slot: 0 };
    const two = [spool("a"), spool("b")];
    const under = (reading: string) => (s: number | null | undefined) =>
      s === 0 ? { id: "b", reading } : undefined;
    // Loaded under an earlier reading of the same colour: sure.
    expect(matchPrint([at0], two, () => [], under("pla|#ff8800||"))).toEqual([sure("b")]);
    // The slot now reads another colour (the spool was swapped): a guess a person checks.
    const blue = { ...at0, colorHex: "#00ccff" };
    expect(matchPrint([blue], two, () => [], under("pla|#ff8800||"))).toEqual([guess("b")]);
    // Another colour, but the very reading a person loaded it under: their word, sure.
    expect(matchPrint([blue], two, () => [], under(readingOf(blue)))).toEqual([sure("b")]);
    // Loaded with no reading (a printer that doesn't read its slots): the material alone.
    const none = (s: number | null | undefined) => (s === 0 ? { id: "b" } : undefined);
    expect(matchPrint([blue], two, () => [], none)).toEqual([sure("b")]);
  });

  it("takes the spool that carries the slot's tag first, before the loaded one", () => {
    const loaded = () => ({ id: "b" });
    const spools = [spool("a", { rfid: "T1" }), spool("b"), spool("c")];
    expect(matchPrint([{ ...slot, slot: 0, rfid: "T1" }], spools, () => [], loaded)).toEqual([
      sure("a"),
    ]);
    // The app's count says it can't hold the grams: still that spool, for a person to check.
    const low = [spool("a", { rfid: "T1", remainingGrams: 10 })];
    expect(matchPrint([{ ...slot, rfid: "T1" }], low)).toEqual([guess("a")]);
    // A tag no spool carries yet: matched as before (a guess: two slots of one colour), and the
    // tagged spool isn't taken by the other slot.
    expect(
      matchPrint(
        [
          { ...slot, slot: 0, rfid: "T9" },
          { ...slot, slot: 1, rfid: "T1" },
        ],
        [spool("a", { rfid: "T1" }), spool("b")],
      ),
    ).toEqual([guess("b"), sure("a")]);
  });

  it("takes the spool imported from the library spool the printer named, like a tag", () => {
    const spools = [spool("a", { sources: ["bambu-cloud:9", "spoolman:3"] }), spool("b")];
    expect(
      matchPrint(
        [{ ...slot, slot: 0, spoolId: "spoolman:3" }],
        spools,
        () => [],
        () => ({ id: "b" }),
      ),
    ).toEqual([sure("a")]);
    // One the app doesn't have: the colour match, and the named one isn't taken by another slot.
    expect(matchPrint([{ ...slot, spoolId: "spoolman:9" }], [spool("b")])).toEqual([sure("b")]);
  });
});

describe("fitsReading and readingOf", () => {
  it("fits only the exact material and colour, ignoring case and what isn't read", () => {
    const pla = { material: "PLA", colorHex: "#FF8800" };
    expect(fitsReading(pla, { material: "pla", colorHex: "#ff8800" })).toBe(true);
    expect(fitsReading(pla, { material: "PLA", colorHex: "#ff8801" })).toBe(false);
    expect(fitsReading(pla, { material: "PETG", colorHex: "#ff8800" })).toBe(false);
    expect(fitsReading(pla, { material: "PLA" })).toBe(true);
    expect(fitsReading(pla, {})).toBe(true);
  });

  it("one key per reading, the same whatever the case", () => {
    expect(readingOf({ material: "PLA", colorHex: "#FF8800", rfid: "T1" })).toBe(
      "pla|#ff8800|t1||",
    );
    expect(readingOf({ material: "pla", colorHex: "#ff8800", rfid: "t1", spoolId: null })).toBe(
      "pla|#ff8800|t1||",
    );
    expect(readingOf({ material: "PLA", colorHex: "#ff8800" })).not.toBe(
      readingOf({ material: "PLA", colorHex: "#00ccff" }),
    );
  });
});

describe("matchLoaded", () => {
  const now = "2026-02-01T08:00:00.000Z";
  const tray = { material: "PLA", colorHex: "#ff8800", physical: true };
  const tagged = (id: string | null) => ({ id, sure: true, tagged: true });
  const match = (m: { id: string | null; sure: boolean }) => ({ ...m, tagged: false });

  it("the tagged or named spool for sure, also one loaded elsewhere, any material", () => {
    const spools = [spool("a"), spool("b", { rfid: "T1", material: "PETG", elsewhere: true })];
    expect(matchLoaded({ ...tray, rfid: "T1" }, spools, [], now)).toEqual(tagged("b"));
    const named = [spool("a"), spool("b", { sources: ["spoolman:9"] })];
    expect(matchLoaded({ spoolId: "spoolman:9" }, named, [], now)).toEqual(tagged("b"));
  });

  it("one material + colour match among the spools not loaded elsewhere is sure", () => {
    const spools = [spool("a", { elsewhere: true }), spool("b")];
    expect(matchLoaded(tray, spools, [], now)).toEqual(match(sure("b")));
  });

  it("several: the last used in the slot, else the oldest; not sure", () => {
    const spools = [spool("a"), spool("b", { status: "in_use" })];
    expect(matchLoaded(tray, spools, [], now)).toEqual(match(guess("b")));
    expect(matchLoaded(tray, spools, ["a"], now)).toEqual(match(guess("a")));
  });

  it("a job file's colour (not physical) loads nothing", () => {
    expect(matchLoaded({ ...tray, physical: false }, [spool("a")], [], now)).toEqual(
      match(guess(null)),
    );
  });

  it("a spool bought after today doesn't fit", () => {
    const later = spool("a", { purchasedAt: "2026-03-01T12:00:00.000Z" });
    expect(matchLoaded(tray, [later], [], now)).toEqual(match(guess(null)));
  });
});

describe("filament presets (6.5.0 Step 12f)", () => {
  const black = { ...slot, colorHex: "#000000" };
  const blackSpool = (id: string, presetCode?: string, over: Partial<SpoolCandidate> = {}) =>
    spool(id, { colorHex: "#000000", presetCode, ...over });

  it("a slot's known preset picks the spool of that preset alone", () => {
    const two = [blackSpool("a", "GFA00"), blackSpool("b", "GFL99")];
    expect(matchSpool({ ...black, presetCode: "GFA00" }, two)).toEqual(sure("a"));
    expect(matchSpool({ ...black, presetCode: "gfl99" }, two)).toEqual(sure("b"));
    // A slot set to Generic doesn't fit a spool of Bambu PLA Basic.
    expect(matchSpool({ ...black, presetCode: "GFL99" }, [blackSpool("a", "GFA00")])).toEqual(
      guess(null),
    );
  });

  it("a preset not known on either side is matched on material and colour alone", () => {
    // A spool with no preset fits any slot's preset.
    expect(matchSpool({ ...black, presetCode: "GFL99" }, [blackSpool("a")])).toEqual(sure("a"));
    // A slot with no preset fits both: the oldest, not for sure.
    const two = [blackSpool("a", "GFA00", { number: 7 }), blackSpool("b", "GFL99", { number: 3 })];
    expect(matchSpool(black, two)).toEqual(guess("b"));
  });

  it("fitsReading needs the same preset when both are known", () => {
    const pla = { material: "PLA", colorHex: "#FF8800", presetCode: "GFA00" };
    const read = { material: "pla", colorHex: "#ff8800" };
    expect(fitsReading(pla, { ...read, presetCode: "gfa00" })).toBe(true);
    expect(fitsReading(pla, { ...read, presetCode: "GFL99" })).toBe(false);
    expect(fitsReading(pla, read)).toBe(true);
    expect(fitsReading({ material: "PLA", colorHex: "#FF8800" }, { presetCode: "GFL99" })).toBe(
      true,
    );
  });

  it("a reading's fifth part is the preset; one stored before it is compared on four", () => {
    const now = readingOf({ ...slot, presetCode: "GFA00" });
    expect(now).toBe("pla|#ff8800|||gfa00");
    expect(sameReading("pla|#ff8800||", now)).toBe(true);
    expect(sameReading("pla|#ff8800||", readingOf({ ...slot, colorHex: "#00ccff" }))).toBe(false);
    expect(sameReading(now, now)).toBe(true);
    expect(sameReading(now, readingOf({ ...slot, presetCode: "GFL99" }))).toBe(false);
    expect(sameReading(now, readingOf(slot))).toBe(false);
  });

  it("two slots of one colour and other presets are no twins: each spool is sure", () => {
    expect(
      matchPrint(
        [
          { ...black, slot: 0, presetCode: "GFA00" },
          { ...black, slot: 1, presetCode: "GFL99" },
        ],
        [blackSpool("a", "GFA00"), blackSpool("b", "GFL99")],
      ),
    ).toEqual([sure("a"), sure("b")]);
  });

  it("a loaded spool of another preset than the slot's at the print is a guess", () => {
    const at0 = { ...slot, slot: 0, presetCode: "GFA00" };
    const spools = [spool("a"), spool("b", { presetCode: "GFL99" })];
    const under = (reading: string) => (s: number | null | undefined) =>
      s === 0 ? { id: "b", reading } : undefined;
    expect(matchPrint([at0], spools, () => [], under("pla|#ff8800|||gfl99"))).toEqual([guess("b")]);
    // The very reading a person loaded it under: their word, sure.
    expect(matchPrint([at0], spools, () => [], under(readingOf(at0)))).toEqual([sure("b")]);
    // Loaded under a reading of before Step 12f that the slot still reads: sure, as it was.
    expect(matchPrint([at0], spools, () => [], under("pla|#ff8800||"))).toEqual([sure("b")]);
  });

  it("presetForCode: the slicer's own preset first, else the oldest", () => {
    const p = (id: string, presetCode: string | null, sourcePreset: string | null, at: string) => ({
      id,
      presetCode,
      sourcePreset,
      createdAt: `2026-01-0${at}T00:00:00.000Z`,
    });
    const presets = [
      p("mine", "GFA00", "bambu-studio:user/Bambu PLA Basic - Test", "1"),
      p("basic", "GFA00", "bambu-studio:system/Bambu PLA Basic", "3"),
      p("old", "GFL99", "bambu-studio:user/Generic PLA A", "2"),
      p("new", "GFL99", null, "4"),
    ];
    expect(presetForCode(presets, "gfa00")?.id).toBe("basic");
    expect(presetForCode(presets, "GFL99")?.id).toBe("old");
    expect(presetForCode(presets, "GFB00")).toBeUndefined();
    expect(presetForCode(presets, undefined)).toBeUndefined();
  });
});

describe("usableOn", () => {
  it("allows the opening day and later, or any day when not opened", () => {
    const at = "2026-02-01T08:00:00.000Z";
    expect(usableOn({ openedAt: null }, at)).toBe(true);
    expect(usableOn({ openedAt: "2026-02-01T12:00:00.000Z" }, at)).toBe(true);
    expect(usableOn({ openedAt: "2026-02-02T12:00:00.000Z" }, at)).toBe(false);
  });

  it("counts the day where the print happened: 00:31 on the opening day is that day", () => {
    // Built in local time, so it is 23:31 UTC the day before wherever the zone is ahead of UTC.
    const early = new Date(2026, 8, 5, 0, 31).toISOString();
    const opened = { openedAt: "2026-09-05T12:00:00.000Z" };
    expect(usableOn(opened, early)).toBe(true);
    expect(usableOn(opened, new Date(2026, 8, 4, 23, 59).toISOString())).toBe(false);
    // The same goes for the purchase day when matching.
    const bought = spool("a", { purchasedAt: "2026-09-05T12:00:00.000Z" });
    expect(matchSpool({ ...slot, startedAt: early }, [bought]).id).toBe("a");
  });
});

describe("closestSpool", () => {
  const rack = (id: string, colorHex: string, over: Partial<SpoolCandidate> = {}) => ({
    ...spool(id, { colorHex, ...over }),
    archivedAt: null as string | null,
  });
  const red = { material: "PLA", colorHex: "#FF0000FF" };
  const ofProfile = (s: SpoolCandidate) => s.id.startsWith("matte");
  const pick = (spools: ReturnType<typeof rack>[], mode: SpoolMatchMode = "approximate") =>
    closestSpool(red, spools, mode, ofProfile)?.id;

  it("takes the same color, else the one that looks nearest", () => {
    expect(pick([rack("blue", "#0000ff"), rack("red", "#ff0000")])).toBe("red");
    expect(pick([rack("blue", "#0000ff"), rack("dark", "#cc1111"), rack("green", "#00ff00")])).toBe(
      "dark",
    );
  });

  it("takes the slot's material first, then any", () => {
    const petg = rack("petg", "#ff0000", { material: "PETG" });
    expect(pick([petg, rack("pla", "#0000ff", { material: "pla" })])).toBe("pla");
    expect(pick([petg])).toBe("petg");
  });

  it("takes the slot's profile before another of its material", () => {
    const spools = [rack("basic", "#ff0000"), rack("matte", "#cc1111")];
    expect(pick(spools)).toBe("matte");
    expect(pick(spools, "material")).toBe("matte");
  });

  it("can keep to the profile, or to the profile and the exact color", () => {
    const basic = rack("basic", "#ff0000");
    const near = rack("matte-near", "#cc1111");
    expect(pick([basic, near], "exact")).toBeUndefined();
    expect(pick([basic, near, rack("matte", "#FF0000")], "exact")).toBe("matte");
    expect(pick([basic, rack("matte-blue", "#0000ff")], "material")).toBe("matte-blue");
    expect(pick([basic], "material")).toBeUndefined();
  });

  it("on a tie takes the spool in use before a new one", () => {
    expect(pick([rack("new", "#ff0000"), rack("used", "#ff0000", { status: "in_use" })])).toBe(
      "used",
    );
  });

  it("leaves empty and archived spools out, and finds nothing without a spool or a color", () => {
    const empty = rack("empty", "#ff0000", { status: "empty" });
    const archived = { ...rack("old", "#ff0000"), archivedAt: "2026-01-01T00:00:00.000Z" };
    expect(pick([empty, archived, rack("blue", "#0000ff")])).toBe("blue");
    expect(pick([empty, archived])).toBeUndefined();
    expect(
      closestSpool(
        { material: "PLA", colorHex: null },
        [rack("a", "#ff0000")],
        "approximate",
        ofProfile,
      ),
    ).toBeUndefined();
  });
});
