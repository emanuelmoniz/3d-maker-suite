import { z } from "zod";
import { id, isoDate } from "./entities.ts";

/**
 * Publishing (ADR-0032): a listing per project and platform, and a platform described as data.
 * A platform's rules are a closed list of check kinds (below), so a platform package is plain data
 * and core names no platform.
 */

/** What an image of a listing is. A render is never a photo, and the cover isn't either. */
export const IMAGE_ROLES = ["cover", "photo", "profilePhoto", "render"] as const;
export type ImageRole = (typeof IMAGE_ROLES)[number];

export const UPLOAD_TYPES = ["original", "remix"] as const;
export type UploadType = (typeof UPLOAD_TYPES)[number];

export const PUBLICATION_STATUSES = ["preparing", "ready", "published", "changed"] as const;
export const publicationStatusSchema = z.enum(PUBLICATION_STATUSES);
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

/** Text fields of a listing a check can name. */
export const PUBLICATION_TEXT_FIELDS = [
  "title",
  "description",
  "sourceLink",
  "category",
  "licence",
  "visibility",
  "profileFile",
  "profileTitle",
  "profileDescription",
] as const;
/** List fields of a listing a check can name. */
export const PUBLICATION_LIST_FIELDS = ["tags", "files"] as const;
export type PublicationTextField = (typeof PUBLICATION_TEXT_FIELDS)[number];
export type PublicationListField = (typeof PUBLICATION_LIST_FIELDS)[number];

const nullableText = z.string().nullable();
const idList = z.array(z.string().min(1));

/** The fields a person fills in a listing (Step 7 stores them in `publications`). */
export const publicationFieldsSchema = z.object({
  uploadType: z.enum(UPLOAD_TYPES).default("original"),
  /** The design a remix comes from. */
  sourceLink: z.httpUrl().nullable().default(null),
  title: z.string().default(""),
  /** Markdown. */
  description: nullableText.default(null),
  tags: z.array(z.string()).default([]),
  category: nullableText.default(null),
  licence: nullableText.default(null),
  visibility: nullableText.default(null),
  /** Model files, relative to the project folder (`/`). */
  files: z.array(z.string()).default([]),
  withProfile: z.boolean().default(false),
  /** The 3MF that holds the print profile (relative, `/`). */
  profileFile: nullableText.default(null),
  profileTitle: nullableText.default(null),
  profileDescription: nullableText.default(null),
  /** Ids of the platform's options that are on (`exclusive`). */
  options: idList.default([]),
  /** Ids of the checks the person confirmed (a `confirm`, a banned word that is fine). */
  confirmations: idList.default([]),
  /** Where it is published. */
  url: z.httpUrl().nullable().default(null),
});
export type PublicationFields = z.infer<typeof publicationFieldsSchema>;

/** One image of a listing; the same file can hold several roles (a real photo and the profile's). */
export const publicationImageSchema = z.object({
  /** Relative to the project folder (`/`). */
  path: z.string().min(1),
  role: z.enum(IMAGE_ROLES),
  /** Pixels; null while not known. */
  width: z.number().int().positive().nullable().default(null),
  height: z.number().int().positive().nullable().default(null),
});
export type PublicationImage = z.infer<typeof publicationImageSchema>;

/** What the checks read: the fields and the images. */
export type PublicationForChecks = PublicationFields & { images: PublicationImage[] };

export const CHECK_LEVELS = ["required", "recommended", "optional"] as const;
export type CheckLevel = (typeof CHECK_LEVELS)[number];

/** When a check applies. Without `when` it always does. */
export const checkWhenSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("withProfile") }),
  z.object({ kind: z.literal("licence"), is: z.array(z.string().min(1)).min(1) }),
  z.object({ kind: z.literal("uploadType"), is: z.enum(UPLOAD_TYPES) }),
  z.object({ kind: z.literal("option"), id: z.string().min(1) }),
]);
export type CheckWhen = z.infer<typeof checkWhenSchema>;

const textField = z.enum(PUBLICATION_TEXT_FIELDS);
const listField = z.enum(PUBLICATION_LIST_FIELDS);
const count = z.number().int().positive();
/** `w:h`, e.g. `4:3`. */
const ratio = z.string().regex(/^[1-9]\d*:[1-9]\d*$/);
/** A file extension in lower case, without the dot. */
const fileType = z.string().regex(/^[a-z0-9]+$/);

const base = {
  /** Unique in the platform; what `confirmations` and the UI's labels name. */
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
  level: z.enum(CHECK_LEVELS),
  when: checkWhenSchema.optional(),
  /** `false`: the rule isn't sure yet, so it counts as recommended whatever its level. */
  confirmed: z.boolean().optional(),
};

/** The closed list of check kinds (ADR-0032: no rule engine). */
export const publishCheckSchema = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.literal("filled"), field: z.union([textField, listField]) }),
  z.object({ ...base, kind: z.literal("textLength"), field: textField, max: count }),
  z.object({ ...base, kind: z.literal("itemLength"), field: listField, max: count }),
  z.object({ ...base, kind: z.literal("itemCount"), field: listField, max: count }),
  z.object({
    ...base,
    kind: z.literal("bannedWords"),
    field: textField,
    words: z.array(z.string().trim().min(1)).min(1),
  }),
  z.object({ ...base, kind: z.literal("imageCount"), role: z.enum(IMAGE_ROLES), min: count }),
  z.object({
    ...base,
    kind: z.literal("imageRatio"),
    role: z.enum(IMAGE_ROLES),
    ratios: z.array(ratio).min(1),
  }),
  z.object({
    ...base,
    kind: z.literal("fileType"),
    /** `files`: every model file; `profileFile`: the print profile's file. */
    field: z.enum(["files", "profileFile"]).default("files"),
    types: z.array(fileType).min(1),
  }),
  z.object({ ...base, kind: z.literal("printed") }),
  z.object({ ...base, kind: z.literal("fileOrigin") }),
  z.object({ ...base, kind: z.literal("confirm") }),
]);
export type PublishCheck = z.infer<typeof publishCheckSchema>;
export type PublishCheckKind = PublishCheck["kind"];

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);

export const publishPlatformSchema = z
  .object({
    id: slug,
    /** The day the rules were last compared with the sources. */
    checkedOn: z.iso.date(),
    sources: z
      .array(
        z.object({
          title: z.string().min(1),
          url: z.httpUrl().refine((u) => u.startsWith("https://"), "https only"),
        }),
      )
      .min(1),
    /** Null: the category is free text. */
    categories: z.array(z.string().min(1)).nullable(),
    licences: z
      .array(
        z.object({
          id: slug,
          name: z.string().min(1),
          /** Offered only while this option is on. */
          onlyWith: z.string().min(1).optional(),
        }),
      )
      .min(1),
    visibilities: z.array(slug).min(1),
    /** Switches of a listing (`exclusive`, `aiModel`). */
    options: z.array(z.object({ id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/) })),
    fileTypes: z.array(fileType).min(1),
    checks: z.array(publishCheckSchema),
  })
  .superRefine((p, ctx) => {
    const unique = (ids: string[], path: string) => {
      const seen = new Set<string>();
      ids.forEach((id, i) => {
        if (seen.has(id))
          ctx.addIssue({ code: "custom", message: "duplicate id", path: [path, i] });
        seen.add(id);
      });
    };
    unique(
      p.checks.map((c) => c.id),
      "checks",
    );
    unique(
      p.options.map((o) => o.id),
      "options",
    );
    unique(
      p.licences.map((l) => l.id),
      "licences",
    );
    const options = new Set(p.options.map((o) => o.id));
    p.checks.forEach((c, i) => {
      if (c.when?.kind === "option" && !options.has(c.when.id))
        ctx.addIssue({ code: "custom", message: "unknown option", path: ["checks", i, "when"] });
      if (c.when?.kind === "licence")
        for (const l of c.when.is)
          if (!p.licences.some((x) => x.id === l))
            ctx.addIssue({
              code: "custom",
              message: "unknown licence",
              path: ["checks", i, "when"],
            });
    });
    p.licences.forEach((l, i) => {
      if (l.onlyWith && !options.has(l.onlyWith))
        ctx.addIssue({ code: "custom", message: "unknown option", path: ["licences", i] });
    });
  });
export type PublishPlatform = z.infer<typeof publishPlatformSchema>;
/** A platform as written in its package, before the defaults are filled in. */
export type PublishPlatformInput = z.input<typeof publishPlatformSchema>;

/** What a check found that the UI shows next to it. */
export const publishCheckDetailSchema = z.object({
  have: z.number().int().optional(),
  need: z.number().int().optional(),
  /** List items, words, design titles or image paths the result is about. */
  items: z.array(z.string()).optional(),
});
export type PublishCheckDetail = z.infer<typeof publishCheckDetailSchema>;

export const publishCheckResultSchema = z.object({
  id: z.string(),
  /** The level it counts at: an unconfirmed rule is `recommended`. */
  level: z.enum(CHECK_LEVELS),
  state: z.enum(["ok", "todo", "confirm"]),
  detail: publishCheckDetailSchema.optional(),
});
export type PublishCheckResult = z.infer<typeof publishCheckResultSchema>;

/** A file as it was when the listing was published: a change since makes it `changed`. */
export const publishedFileSchema = z.object({
  path: z.string(),
  size: z.number().int().nonnegative(),
  mtime: z.number(),
  sha256: z.string(),
});
export type PublishedFile = z.infer<typeof publishedFileSchema>;

/** A listing's image as stored, in its order. */
export const publicationImageRowSchema = publicationImageSchema.extend({
  sort: z.number().int().nonnegative(),
});

/** One listing as `GET /api/publications/:id` answers it. */
export const publicationSchema = publicationFieldsSchema.extend({
  id,
  projectId: id,
  platform: z.string(),
  publishedAt: isoDate.nullable(),
  publishedFiles: z.array(publishedFileSchema),
  images: z.array(publicationImageRowSchema),
  checks: z.array(publishCheckResultSchema),
  status: publicationStatusSchema,
  canEdit: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type Publication = z.infer<typeof publicationSchema>;

/** A row of `GET /api/publications`. */
export const publicationListItemSchema = z.object({
  id,
  projectId: id,
  projectNumber: z.number().int().nullable(),
  projectName: z.string(),
  platform: z.string(),
  title: z.string(),
  status: publicationStatusSchema,
  /** Required checks still open. */
  todo: z.number().int().nonnegative(),
  url: z.string().nullable(),
  publishedAt: isoDate.nullable(),
  updatedAt: isoDate,
  canEdit: z.boolean(),
});
export type PublicationListItem = z.infer<typeof publicationListItemSchema>;

/** `POST /api/publications`: a listing on `platform` for each project that has none yet. */
export const publicationCreateSchema = z.object({
  platform: z.string().min(1),
  projectIds: z.array(id).min(1).max(500),
});
export const publicationCreateResultSchema = z.object({
  /** The new listings' ids. */
  created: z.array(id),
  /** The projects that already had one. */
  skipped: z.array(id),
});

/**
 * `PATCH /api/publications/:id`: any field; `images` is the whole list, in order. `published` true
 * marks it published now (and takes the files' fingerprints), false makes it unpublished again.
 */
export const publicationPatchSchema = z
  .object({
    uploadType: z.enum(UPLOAD_TYPES),
    sourceLink: z.httpUrl().nullable(),
    title: z.string().max(1000),
    description: z.string().max(100_000).nullable(),
    tags: z.array(z.string().trim().min(1).max(200)).max(200),
    category: z.string().max(200).nullable(),
    licence: z.string().max(200).nullable(),
    visibility: z.string().max(200).nullable(),
    files: z.array(z.string().min(1)).max(500),
    withProfile: z.boolean(),
    profileFile: z.string().min(1).nullable(),
    profileTitle: z.string().max(1000).nullable(),
    profileDescription: z.string().max(100_000).nullable(),
    options: idList,
    confirmations: idList,
    url: z.httpUrl().nullable(),
    published: z.boolean(),
    images: z
      .array(publicationImageSchema)
      .max(200)
      .refine(
        (list) => new Set(list.map((i) => `${i.role}:${i.path}`)).size === list.length,
        "An image holds a role once",
      ),
  })
  .partial();
export type PublicationPatch = z.infer<typeof publicationPatchSchema>;
