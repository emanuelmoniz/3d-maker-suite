import { describe, expect, it } from "vitest";
import {
  type PublicationForChecks,
  type PublicationImage,
  type PublishCheck,
  type PublishPlatformInput,
  publicationFieldsSchema,
  publishCheckSchema,
  publishPlatformSchema,
} from "../schemas/publishing.ts";
import {
  bannedWordHits,
  matchesRatio,
  type PublishFacts,
  publicationStatus,
  runChecks,
} from "./publishChecks.ts";

const listing = (
  fields: Partial<PublicationForChecks> = {},
  images: PublicationImage[] = [],
): PublicationForChecks => ({ ...publicationFieldsSchema.parse({}), images, ...fields });

const facts = (f: Partial<PublishFacts> = {}): PublishFacts => ({
  files: [],
  models: [],
  successfulPrints: 0,
  ...f,
});

const img = (
  path: string,
  role: PublicationImage["role"],
  width: number | null = 1600,
  height: number | null = 1200,
): PublicationImage => ({ path, role, width, height });

/** Runs one check (given as written in a platform) and returns its result. */
const one = (
  check: Record<string, unknown>,
  p: PublicationForChecks,
  f: PublishFacts = facts(),
) => {
  const parsed: PublishCheck = publishCheckSchema.parse({ id: "c", level: "required", ...check });
  const [result] = runChecks({ checks: [parsed] }, p, f);
  if (!result) throw new Error("the check didn't apply");
  return result;
};

const platform: PublishPlatformInput = {
  id: "test-site",
  checkedOn: "2026-12-27",
  sources: [{ title: "Rules", url: "https://example.com/rules" }],
  categories: null,
  licences: [
    { id: "cc0", name: "CC0" },
    { id: "exclusive", name: "Exclusive", onlyWith: "exclusive" },
  ],
  visibilities: ["public", "private"],
  options: [{ id: "exclusive" }],
  fileTypes: ["3mf", "stl"],
  checks: [{ id: "title", kind: "filled", field: "title", level: "required" }],
};

describe("publishing schemas", () => {
  it("parses a platform and refuses duplicate ids, unknown options and http sources", () => {
    expect(publishPlatformSchema.parse(platform).id).toBe("test-site");
    const bad = (p: Partial<PublishPlatformInput>) =>
      publishPlatformSchema.safeParse({ ...platform, ...p }).success;
    expect(bad({ checks: [...platform.checks, ...platform.checks] })).toBe(false);
    expect(
      bad({
        checks: [
          { id: "x", kind: "confirm", level: "required", when: { kind: "option", id: "nope" } },
        ],
      }),
    ).toBe(false);
    expect(
      bad({
        checks: [
          { id: "x", kind: "confirm", level: "required", when: { kind: "licence", is: ["nope"] } },
        ],
      }),
    ).toBe(false);
    expect(bad({ licences: [{ id: "a", name: "A", onlyWith: "nope" }] })).toBe(false);
    expect(bad({ sources: [{ title: "Rules", url: "http://example.com" }] })).toBe(false);
    expect(bad({ checkedOn: "27/12/2026" })).toBe(false);
  });

  it("refuses a kind outside the closed list", () => {
    expect(
      publishCheckSchema.safeParse({ id: "x", kind: "regex", level: "required" }).success,
    ).toBe(false);
    expect(
      publishCheckSchema.safeParse({
        id: "x",
        kind: "textLength",
        level: "required",
        field: "tags",
        max: 5,
      }).success,
    ).toBe(false);
  });

  it("fills a new listing's defaults", () => {
    const p = publicationFieldsSchema.parse({});
    expect(p.uploadType).toBe("original");
    expect(p.tags).toEqual([]);
    expect(p.withProfile).toBe(false);
  });
});

describe("check kinds", () => {
  it("filled: a text or a list with something in it", () => {
    expect(one({ kind: "filled", field: "title" }, listing({ title: "Tray" })).state).toBe("ok");
    expect(one({ kind: "filled", field: "title" }, listing({ title: "  " })).state).toBe("todo");
    expect(one({ kind: "filled", field: "category" }, listing()).state).toBe("todo");
    expect(one({ kind: "filled", field: "tags" }, listing({ tags: ["desk"] })).state).toBe("ok");
    expect(one({ kind: "filled", field: "tags" }, listing({ tags: [] })).state).toBe("todo");
  });

  it("textLength: at most max characters", () => {
    const check = { kind: "textLength", field: "title", max: 50 };
    expect(one(check, listing({ title: "a".repeat(50) })).state).toBe("ok");
    expect(one(check, listing({ title: "a".repeat(51) }))).toMatchObject({
      state: "todo",
      detail: { have: 51, need: 50 },
    });
    expect(one(check, listing({ title: "🙂".repeat(50) })).state).toBe("ok");
    expect(one({ kind: "textLength", field: "profileTitle", max: 5 }, listing()).state).toBe("ok");
  });

  it("itemLength: names the items that are too long", () => {
    const check = { kind: "itemLength", field: "tags", max: 5 };
    expect(one(check, listing({ tags: ["desk", "12345"] })).state).toBe("ok");
    expect(one(check, listing({ tags: ["desk", "123456", "toolong"] }))).toMatchObject({
      state: "todo",
      detail: { items: ["123456", "toolong"], need: 5 },
    });
  });

  it("itemCount: at most max items", () => {
    const check = { kind: "itemCount", field: "tags", max: 2 };
    expect(one(check, listing({ tags: ["a", "b"] })).state).toBe("ok");
    expect(one(check, listing({ tags: ["a", "b", "c"] }))).toMatchObject({
      state: "todo",
      detail: { have: 3, need: 2 },
    });
  });

  it("bannedWords: whole words in any case, and a hit the person confirmed is ok", () => {
    const check = {
      kind: "bannedWords",
      field: "profileTitle",
      words: ["fast", "top", "100% success"],
    };
    expect(one(check, listing({ profileTitle: "Breakfast tray" })).state).toBe("ok");
    expect(one(check, listing({ profileTitle: "Laptop stand" })).state).toBe("ok");
    expect(one(check, listing({ profileTitle: "Fast print" }))).toMatchObject({
      state: "todo",
      detail: { items: ["fast"] },
    });
    expect(one(check, listing({ profileTitle: "FAST, cheap" })).state).toBe("todo");
    expect(one(check, listing({ profileTitle: "Top plate" })).state).toBe("todo");
    expect(one(check, listing({ profileTitle: "Top plate", confirmations: ["c"] })).state).toBe(
      "ok",
    );
    expect(one(check, listing({ profileTitle: "100% success!" })).state).toBe("todo");
    expect(one(check, listing()).state).toBe("ok");
    expect(bannedWordHits("Number   One seller", ["number one"])).toEqual(["number one"]);
  });

  it("imageCount: a render never counts as a photo, and the cover doesn't either", () => {
    const check = { kind: "imageCount", role: "photo", min: 3 };
    const images = [
      img("a.jpg", "photo"),
      img("b.jpg", "photo"),
      img("r1.png", "render"),
      img("r2.png", "render"),
      img("r3.png", "render"),
    ];
    expect(one(check, listing({}, images))).toMatchObject({
      state: "todo",
      detail: { have: 2, need: 3 },
    });
    const withCover = [...images, img("c.jpg", "cover"), img("c.jpg", "photo")];
    expect(one(check, listing({}, withCover)).detail).toEqual({ have: 2, need: 3 });
    const renderAsPhoto = [...images, img("r1.png", "photo")];
    expect(one(check, listing({}, renderAsPhoto)).detail).toEqual({ have: 2, need: 3 });
    expect(one(check, listing({}, [...images, img("d.jpg", "photo")])).state).toBe("ok");
    // A real photo can be the profile's too.
    const profile = { kind: "imageCount", role: "profilePhoto", min: 1 };
    expect(
      one(profile, listing({}, [img("a.jpg", "photo"), img("a.jpg", "profilePhoto")])).state,
    ).toBe("ok");
    expect(one({ kind: "imageCount", role: "cover", min: 1 }, listing()).state).toBe("todo");
  });

  it("imageRatio: within 2 %", () => {
    expect(matchesRatio(1600, 1200, "4:3")).toBe(true);
    expect(matchesRatio(1600, 1190, "4:3")).toBe(true);
    expect(matchesRatio(1600, 1000, "4:3")).toBe(false);
    const check = { kind: "imageRatio", role: "cover", ratios: ["4:3", "3:4"] };
    expect(one(check, listing({}, [img("c.jpg", "cover", 1200, 1600)])).state).toBe("ok");
    expect(one(check, listing({}, [img("c.jpg", "cover", 1600, 1000)]))).toMatchObject({
      state: "todo",
      detail: { items: ["c.jpg"] },
    });
    expect(one(check, listing({}, [img("c.jpg", "cover", null, null)])).state).toBe("ok");
    expect(one(check, listing()).state).toBe("ok");
  });

  it("fileType: every model file of an allowed type, or the profile's file", () => {
    const check = { kind: "fileType", types: ["3mf", "stl"] };
    expect(one(check, listing({ files: ["a/Tray.3MF", "b.stl"] })).state).toBe("ok");
    expect(one(check, listing({ files: [] })).state).toBe("todo");
    expect(one(check, listing({ files: ["a.3mf", "notes.txt"] }))).toMatchObject({
      state: "todo",
      detail: { items: ["notes.txt"] },
    });
    const profile = { kind: "fileType", field: "profileFile", types: ["3mf"] };
    expect(one(profile, listing({ profileFile: "p.3mf", files: ["a.stl"] })).state).toBe("ok");
    expect(one(profile, listing({ profileFile: "p.stl" })).state).toBe("todo");
    expect(one(profile, listing()).state).toBe("todo");
  });

  it("printed: at least one successful print", () => {
    expect(one({ kind: "printed" }, listing(), facts({ successfulPrints: 1 })).state).toBe("ok");
    expect(one({ kind: "printed" }, listing(), facts())).toMatchObject({
      state: "todo",
      detail: { have: 0, need: 1 },
    });
  });

  it("fileOrigin: asks when an original's model names a design it came from", () => {
    const models = [
      { file: "a.3mf", designTitle: "Someone's tray" },
      { file: "b.3mf", designTitle: null },
    ];
    const f = facts({ models });
    expect(one({ kind: "fileOrigin" }, listing({ files: ["a.3mf"] }), f)).toMatchObject({
      state: "confirm",
      detail: { items: ["Someone's tray"] },
    });
    expect(one({ kind: "fileOrigin" }, listing({ files: ["b.3mf"] }), f).state).toBe("ok");
    expect(
      one({ kind: "fileOrigin" }, listing({ files: ["b.3mf"], profileFile: "a.3mf" }), f).state,
    ).toBe("confirm");
    expect(
      one({ kind: "fileOrigin" }, listing({ files: ["a.3mf"], uploadType: "remix" }), f).state,
    ).toBe("ok");
    expect(
      one({ kind: "fileOrigin" }, listing({ files: ["a.3mf"], confirmations: ["c"] }), f).state,
    ).toBe("ok");
  });

  it("confirm: asks until the person confirms it", () => {
    expect(one({ kind: "confirm" }, listing()).state).toBe("confirm");
    expect(one({ kind: "confirm" }, listing({ confirmations: ["c"] })).state).toBe("ok");
  });
});

describe("when a check applies", () => {
  const checks = (when: Record<string, unknown>) =>
    publishPlatformSchema.parse({
      ...platform,
      checks: [{ id: "x", kind: "confirm", level: "required", when }],
    });
  const applies = (when: Record<string, unknown>, p: PublicationForChecks) =>
    runChecks(checks(when), p, facts()).length === 1;

  it("with a print profile", () => {
    expect(applies({ kind: "withProfile" }, listing({ withProfile: true }))).toBe(true);
    expect(applies({ kind: "withProfile" }, listing())).toBe(false);
  });

  it("licence is", () => {
    expect(applies({ kind: "licence", is: ["cc0"] }, listing({ licence: "cc0" }))).toBe(true);
    expect(applies({ kind: "licence", is: ["cc0"] }, listing({ licence: "exclusive" }))).toBe(
      false,
    );
    expect(applies({ kind: "licence", is: ["cc0"] }, listing())).toBe(false);
  });

  it("upload type is", () => {
    expect(applies({ kind: "uploadType", is: "remix" }, listing({ uploadType: "remix" }))).toBe(
      true,
    );
    expect(applies({ kind: "uploadType", is: "remix" }, listing())).toBe(false);
  });

  it("option is on", () => {
    expect(applies({ kind: "option", id: "exclusive" }, listing({ options: ["exclusive"] }))).toBe(
      true,
    );
    expect(applies({ kind: "option", id: "exclusive" }, listing())).toBe(false);
  });

  it("without when, always", () => {
    expect(runChecks(publishPlatformSchema.parse(platform), listing(), facts())).toHaveLength(1);
  });
});

describe("publication status", () => {
  const site = publishPlatformSchema.parse({
    ...platform,
    checks: [
      { id: "title", kind: "filled", field: "title", level: "required" },
      { id: "tags", kind: "filled", field: "tags", level: "recommended" },
      { id: "ratio", kind: "confirm", level: "required", confirmed: false },
      { id: "photosReal", kind: "confirm", level: "required" },
    ],
  });

  it("an unconfirmed rule counts as recommended and never holds back ready", () => {
    const results = runChecks(
      site,
      listing({ title: "Tray", confirmations: ["photosReal"] }),
      facts(),
    );
    expect(results.find((r) => r.id === "ratio")).toMatchObject({
      level: "recommended",
      state: "confirm",
    });
    expect(publicationStatus(results, null, false)).toBe("ready");
  });

  it("preparing while a required check is open, a confirm included", () => {
    expect(publicationStatus(runChecks(site, listing(), facts()), null, false)).toBe("preparing");
    const unconfirmed = runChecks(site, listing({ title: "Tray" }), facts());
    expect(publicationStatus(unconfirmed, null, false)).toBe("preparing");
  });

  it("published, and changed once a published file changed", () => {
    const at = "2026-12-27T10:00:00.000Z";
    expect(publicationStatus([], at, false)).toBe("published");
    expect(publicationStatus([], at, true)).toBe("changed");
    expect(publicationStatus([], null, true)).toBe("ready");
    expect(publicationStatus([{ level: "required", state: "todo" }], at, false)).toBe("published");
  });
});
