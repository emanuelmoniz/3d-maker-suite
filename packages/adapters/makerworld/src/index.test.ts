import {
  type PublicationForChecks,
  type PublishFacts,
  publicationFieldsSchema,
  publicationStatus,
  publishPlatformSchema,
  runChecks,
} from "@3d-maker-suite/core";
import { describe, expect, it } from "vitest";
import { makerworld } from "./index.ts";

const facts: PublishFacts = { files: [], models: [], successfulPrints: 1 };

/** A listing with every field at its default, plus no images; tests change what they need. */
const listing = (over: Partial<PublicationForChecks> = {}): PublicationForChecks => ({
  ...publicationFieldsSchema.parse({}),
  images: [],
  ...over,
});

const cover = { path: "cover.png", role: "cover" as const, width: 1600, height: 1200 };
const photo = (name: string) => ({ path: name, role: "photo" as const, width: 1600, height: 1200 });

/** A complete original listing: every required check ok. */
const complete = listing({
  title: "Gridfinity bin",
  description: "A bin for the workshop.",
  tags: ["gridfinity", "storage"],
  category: "Storage",
  licence: "cc-by-sa",
  visibility: "public",
  files: ["bin.3mf", "lid.stl"],
  images: [cover, photo("front.png"), photo("back.png"), photo("side.png")],
  confirmations: ["coverMatches", "photosReal", "photosComplete"],
});

const statusOf = (l: PublicationForChecks) =>
  publicationStatus(runChecks(makerworld, l, facts), null, false);

/** The required checks that aren't ok. */
const missing = (l: PublicationForChecks) =>
  runChecks(makerworld, l, facts)
    .filter((r) => r.level === "required" && r.state !== "ok")
    .map((r) => r.id);

describe("the data", () => {
  it("parses with publishPlatformSchema", () => {
    expect(publishPlatformSchema.safeParse(makerworld).success).toBe(true);
    expect(makerworld.id).toBe("makerworld");
    expect(makerworld.checkedOn).toBe("2026-12-27");
    expect(makerworld.sources.length).toBeGreaterThanOrEqual(1);
    expect(makerworld.licences.map((l) => l.id)).toContain("makerworld-exclusive");
    expect(makerworld.fileTypes).toContain("3mf");
  });

  it("is ready when complete", () => {
    expect(statusOf(complete)).toBe("ready");
  });
});

describe("required items", () => {
  const fails: [string, Partial<PublicationForChecks>][] = [
    ["titleFilled", { title: "" }],
    ["categoryFilled", { category: null }],
    ["licenceFilled", { licence: null }],
    ["visibilityFilled", { visibility: null }],
    ["descriptionFilled", { description: null }],
    ["titleLength", { title: "a".repeat(51) }],
    ["tagLength", { tags: ["b".repeat(101)] }],
    ["tagCount", { tags: Array.from({ length: 11 }, (_, i) => `tag${i}`) }],
    ["modelFileType", { files: ["bin.xyz"] }],
    ["coverCount", { images: complete.images.filter((i) => i.role !== "cover") }],
    ["photoCount", { images: complete.images.slice(0, 3) }],
    ["coverMatches", { confirmations: ["photosReal", "photosComplete"] }],
    ["photosReal", { confirmations: ["coverMatches", "photosComplete"] }],
    ["photosComplete", { confirmations: ["coverMatches", "photosReal"] }],
  ];

  it.each(fails)("taking away one item makes it preparing and names %s", (checkId, over) => {
    const l = listing({ ...complete, ...over });
    expect(statusOf(l)).toBe("preparing");
    expect(missing(l)).toEqual([checkId]);
  });

  it("lets the lengths pass at the limit and fail one over", () => {
    expect(statusOf(listing({ ...complete, title: "a".repeat(50) }))).toBe("ready");
    expect(statusOf(listing({ ...complete, tags: ["c".repeat(100)] }))).toBe("ready");
    expect(
      statusOf(listing({ ...complete, tags: Array.from({ length: 10 }, (_, i) => `tag${i}`) })),
    ).toBe("ready");
  });
});

describe("a print profile, a remix, an exclusive", () => {
  it("with a profile needs its file, photo, title and colors", () => {
    const withProfile = listing({
      ...complete,
      withProfile: true,
      profileFile: "profile.3mf",
      profileTitle: "Prints in place",
      images: [
        ...complete.images,
        { path: "profile.png", role: "profilePhoto", width: 1600, height: 1200 },
      ],
      confirmations: [...complete.confirmations, "profileColors"],
    });
    expect(statusOf(withProfile)).toBe("ready");
    // Without a profile, none of its checks apply.
    expect(missing(listing({ ...complete, profileFile: "profile.stl" }))).toEqual([]);

    const takenAway: [string, Partial<PublicationForChecks>][] = [
      ["profileFileType", { profileFile: "profile.stl" }],
      ["profileFileType", { profileFile: null }],
      ["profilePhotoCount", { images: complete.images }],
      ["profileTitleFilled", { profileTitle: "" }],
      ["profileTitleWords", { profileTitle: "The best print ever" }],
      ["profileColors", { confirmations: complete.confirmations }],
    ];
    for (const [checkId, over] of takenAway) {
      const l = listing({ ...withProfile, ...over });
      expect(statusOf(l)).toBe("preparing");
      expect(missing(l)).toEqual([checkId]);
    }
    // A banned word the person confirmed as fine doesn't hold it back.
    const confirmedWord = listing({
      ...withProfile,
      profileTitle: "Top plate",
      confirmations: [...withProfile.confirmations, "profileTitleWords"],
    });
    expect(statusOf(confirmedWord)).toBe("ready");
  });

  it("a remix needs its source link and its licence", () => {
    const remix = listing({ ...complete, uploadType: "remix" });
    expect(statusOf(remix)).toBe("preparing");
    expect(missing(remix)).toEqual(["sourceLinkFilled", "remixLicence"]);

    const ok = listing({
      ...remix,
      sourceLink: "https://makerworld.com/en/models/1",
      confirmations: [...remix.confirmations, "remixLicence"],
    });
    expect(statusOf(ok)).toBe("ready");
    expect(missing(listing({ ...ok, sourceLink: null }))).toEqual(["sourceLinkFilled"]);
    expect(missing(listing({ ...ok, confirmations: complete.confirmations }))).toEqual([
      "remixLicence",
    ]);
  });

  it("an exclusive and an AI model confirm their rules", () => {
    const exclusive = listing({ ...complete, options: ["exclusive"] });
    expect(missing(exclusive)).toEqual(["exclusiveRules"]);
    expect(
      statusOf(
        listing({ ...exclusive, confirmations: [...complete.confirmations, "exclusiveRules"] }),
      ),
    ).toBe("ready");

    const ai = listing({ ...complete, options: ["aiModel"] });
    expect(missing(ai)).toEqual(["aiLabelled"]);
    expect(
      statusOf(listing({ ...ai, confirmations: [...complete.confirmations, "aiLabelled"] })),
    ).toBe("ready");
  });

  it("an unconfirmed rule does not hold a listing back", () => {
    // coverRatio (4:3 or 3:4, not confirmed yet) counts as recommended: a square cover stays ready.
    const square = listing({
      ...complete,
      images: [
        { ...cover, width: 1000, height: 1000 },
        ...complete.images.filter((i) => i.role === "photo"),
      ],
    });
    expect(statusOf(square)).toBe("ready");
    expect(runChecks(makerworld, square, facts).find((r) => r.id === "coverRatio")).toMatchObject({
      level: "recommended",
    });
  });
});
