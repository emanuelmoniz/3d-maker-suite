import {
  type PublishPlatform,
  type PublishPlatformInput,
  publishPlatformSchema,
} from "@3d-maker-suite/core";

/**
 * MakerWorld (Bambu Lab), its upload rules as data (ADR-0032). Plain data, no network: the app
 * never posts to or reads the site; the person uploads the listing by hand. A rule that changes is
 * an edit of this file and its `checkedOn`.
 */

const FILE_TYPES = [
  "3mf",
  "stl",
  "step",
  "stp",
  "obj",
  "amf",
  "f3d",
  "scad",
  "fcstd",
  "ply",
  "zip",
];

const input: PublishPlatformInput = {
  id: "makerworld",
  checkedOn: "2026-12-27",
  sources: [
    {
      title: "Model upload guidelines",
      url: "https://wiki.bambulab.com/en/makerworld/tutorials/model-upload-guidelines",
    },
    {
      title: "How to upload models",
      url: "https://wiki.bambulab.com/en/makerworld/tutorials/how-to-upload-models",
    },
    {
      title: "Print profile upload",
      url: "https://wiki.bambulab.com/en/makerworld/tutorials/print-profile-upload",
    },
    {
      title: "Exclusive model guideline",
      url: "https://wiki.bambulab.com/en/makerworld/tutorials/exclusive-model-guideline",
    },
    { title: "MakerWorld news", url: "https://makerworld.com/en/community/post/1934883" },
    { title: "Community guidelines", url: "https://makerworld.com/en/community-guidelines" },
  ],
  // Free text until the real category list is known.
  categories: null,
  licences: [
    { id: "standard-digital-file-license", name: "Standard Digital File License" },
    { id: "makerworld-exclusive", name: "MakerWorld Exclusive License", onlyWith: "exclusive" },
    { id: "cc0", name: "CC0" },
    { id: "cc-by", name: "CC BY" },
    { id: "cc-by-sa", name: "CC BY-SA" },
    { id: "cc-by-nc", name: "CC BY-NC" },
    { id: "cc-by-nc-sa", name: "CC BY-NC-SA" },
    { id: "cc-by-nd", name: "CC BY-ND" },
    { id: "cc-by-nc-nd", name: "CC BY-NC-ND" },
  ],
  visibilities: ["public", "private"],
  options: [{ id: "exclusive" }, { id: "aiModel" }],
  fileTypes: FILE_TYPES,
  checks: [
    // Required, every listing.
    { id: "titleFilled", kind: "filled", field: "title", level: "required" },
    { id: "categoryFilled", kind: "filled", field: "category", level: "required" },
    { id: "licenceFilled", kind: "filled", field: "licence", level: "required" },
    { id: "visibilityFilled", kind: "filled", field: "visibility", level: "required" },
    { id: "descriptionFilled", kind: "filled", field: "description", level: "required" },
    { id: "titleLength", kind: "textLength", field: "title", max: 50, level: "required" },
    { id: "tagLength", kind: "itemLength", field: "tags", max: 100, level: "required" },
    // The user said 2026-12-27 to assume 10 tags for now; R19 checks it on the real upload form.
    { id: "tagCount", kind: "itemCount", field: "tags", max: 10, level: "required" },
    { id: "modelFileType", kind: "fileType", types: FILE_TYPES, level: "required" },
    { id: "coverCount", kind: "imageCount", role: "cover", min: 1, level: "required" },
    { id: "photoCount", kind: "imageCount", role: "photo", min: 3, level: "required" },
    // The cover shows the complete model and matches the real print.
    { id: "coverMatches", kind: "confirm", level: "required" },
    // Real photos of the person's own print, from different angles. A CC0 model needs photos of
    // the real print too, so this check covers that rule as well.
    { id: "photosReal", kind: "confirm", level: "required" },
    // Finished, complete, sharp, not cropped.
    { id: "photosComplete", kind: "confirm", level: "required" },
    // Required with a print profile.
    {
      id: "profileFileType",
      kind: "fileType",
      field: "profileFile",
      types: ["3mf"],
      level: "required",
      when: { kind: "withProfile" },
    },
    {
      id: "profilePhotoCount",
      kind: "imageCount",
      role: "profilePhoto",
      min: 1,
      level: "required",
      when: { kind: "withProfile" },
    },
    {
      id: "profileTitleFilled",
      kind: "filled",
      field: "profileTitle",
      level: "required",
      when: { kind: "withProfile" },
    },
    {
      id: "profileTitleWords",
      kind: "bannedWords",
      field: "profileTitle",
      words: [
        "fast",
        "faster",
        "quick",
        "instant",
        "better",
        "best",
        "guaranteed",
        "assured",
        "exclusive",
        "privileged",
        "official",
        "verified",
        "top",
        "number one",
        "perfect",
        "100% success",
      ],
      level: "required",
      when: { kind: "withProfile" },
    },
    // The photo shows the file's colors.
    { id: "profileColors", kind: "confirm", level: "required", when: { kind: "withProfile" } },
    // Required when it applies.
    {
      id: "sourceLinkFilled",
      kind: "filled",
      field: "sourceLink",
      level: "required",
      when: { kind: "uploadType", is: "remix" },
    },
    // The source's licence allows the remix, and share-alike keeps the same one.
    {
      id: "remixLicence",
      kind: "confirm",
      level: "required",
      when: { kind: "uploadType", is: "remix" },
    },
    {
      id: "aiLabelled",
      kind: "confirm",
      level: "required",
      when: { kind: "option", id: "aiModel" },
    },
    // 100 prints on the account, not on any other site, not made by AI, not a flat model such as
    // a coaster, keychain or magnet.
    {
      id: "exclusiveRules",
      kind: "confirm",
      level: "required",
      when: { kind: "option", id: "exclusive" },
    },
    // Recommended.
    { id: "tagsFilled", kind: "filled", field: "tags", level: "recommended" },
    { id: "printed", kind: "printed", level: "recommended" },
    { id: "fileOrigin", kind: "fileOrigin", level: "recommended" },
    // The ratio rule isn't confirmed yet, so it counts as recommended whatever its level.
    {
      id: "coverRatio",
      kind: "imageRatio",
      role: "cover",
      ratios: ["4:3", "3:4"],
      level: "recommended",
      confirmed: false,
    },
    // Only Bambu printer and filament presets; under 5 minutes per plate and 15 per file to slice.
    {
      id: "cloudSlice",
      kind: "confirm",
      level: "recommended",
      when: { kind: "withProfile" },
    },
    // Optional: a bill of materials, an assembly guide, a video.
    { id: "extras", kind: "confirm", level: "optional" },
  ],
};

export const makerworld: PublishPlatform = publishPlatformSchema.parse(input);
