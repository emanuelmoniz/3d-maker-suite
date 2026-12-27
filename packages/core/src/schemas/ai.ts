import { z } from "zod";
import { id } from "./entities.ts";
import { IMAGE_ROLES } from "./publishing.ts";

// The AI connection (ADR-0031): the two protocols a model server speaks. A connection is the
// address, the model and (for a cloud one) a key; the key is never part of what comes back.

export const AI_PROTOCOLS = ["openai", "anthropic"] as const;
export type AiProtocol = (typeof AI_PROTOCOLS)[number];

/** http or https, a host, and no user info, query or hash (a key must never ride in the address). */
export const aiBaseUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    if (!/^https?:\/\/[^/\s]/i.test(v) || !URL.canParse(v)) return false;
    const u = new URL(v);
    return !u.username && !u.password && !u.search && !u.hash && !/[?#]/.test(v);
  });

export const aiConnectionInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  protocol: z.enum(AI_PROTOCOLS),
  baseUrl: aiBaseUrlSchema,
  model: z.string().trim().min(1).max(200),
  /** The model takes pictures as well as text. */
  readsImages: z.boolean(),
  apiKey: z.string().max(2000).optional(),
});

export const aiConnectionSchema = aiConnectionInputSchema.omit({ apiKey: true }).extend({
  id,
  isDefault: z.boolean(),
  hasKey: z.boolean(),
  /** The address is on this machine or its network (`isLocalAddress`): a label, never access. */
  local: z.boolean(),
});

export type AiConnectionInput = z.infer<typeof aiConnectionInputSchema>;
export type AiConnection = z.infer<typeof aiConnectionSchema>;

/**
 * A change: a field left out stays. `apiKey` left out keeps the stored key, `null` (or "") removes
 * it. `isDefault: true` makes this one the default and clears the other.
 */
export const aiConnectionPatchSchema = aiConnectionInputSchema
  .partial()
  .extend({
    apiKey: z.string().max(2000).nullable().optional(),
    isDefault: z.literal(true).optional(),
  })
  .strict();

/**
 * Test or list models with the form's values. `id` uses that connection's stored key when no
 * `apiKey` came, and only for the origin it was saved for (else 400 `key_needed`).
 */
export const aiConnectionProbeSchema = aiConnectionInputSchema
  .pick({ protocol: true, baseUrl: true, model: true })
  .extend({ id: id.optional(), apiKey: z.string().max(2000).nullable().optional() });
export const aiModelsProbeSchema = aiConnectionProbeSchema.partial({ model: true });

/** A test or a models list that reached no answer gives the `IntegrationError` code, never detail. */
const aiProbeError = z.object({ status: z.literal("error"), code: z.string() });
export const aiTestResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok") }),
  aiProbeError,
]);
export const aiModelsResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), models: z.array(z.string()) }),
  aiProbeError,
]);

/** What a page asks before it shows an AI button: off, or the connections it may pick. */
export const aiStatusSchema = z.object({
  enabled: z.boolean(),
  connections: z.array(
    aiConnectionSchema.pick({
      id: true,
      name: true,
      model: true,
      local: true,
      readsImages: true,
      isDefault: true,
    }),
  ),
});

/**
 * The tasks the app asks a model for (ADR-0031, 6.9.0 Step 3). The app writes each task's prompt
 * from its own facts, built by the server; whoever runs it may change it before it goes (Step 4d).
 * There is no free chat: one question, one answer.
 */
export const AI_TASKS = [
  "readme",
  "improve",
  "shorten",
  "translate",
  "projectTags",
  "listingTitles",
  "listingDescription",
  "listingTags",
  "profileText",
  "photoCheck",
] as const;
export type AiTask = (typeof AI_TASKS)[number];

/** The languages `translate` writes in (ISO 639-1). */
export const AI_LANGUAGES = [
  "en",
  "pt",
  "es",
  "fr",
  "de",
  "it",
  "nl",
  "da",
  "sv",
  "no",
  "fi",
  "pl",
  "cs",
  "ja",
  "ko",
  "zh",
] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];

/** What each task needs; a run without it is a 400. */
export const AI_TASK_NEEDS: Record<
  AiTask,
  readonly ("project" | "publication" | "text" | "language")[]
> = {
  readme: ["project"],
  projectTags: ["project"],
  listingTitles: ["publication"],
  listingDescription: ["publication"],
  listingTags: ["publication"],
  profileText: ["publication"],
  photoCheck: ["publication"],
  improve: ["text"],
  shorten: ["text"],
  translate: ["text", "language"],
};

export const AI_TEXT_MAX = 20_000;

/** The task, and what it needs. `connectionId` left out: the default one. */
const aiRunBase = z.object({
  task: z.enum(AI_TASKS),
  connectionId: id.optional(),
  projectId: id.optional(),
  /** A listing's id: the four listing tasks' facts come from it (Step 11). */
  publicationId: id.optional(),
  text: z.string().max(AI_TEXT_MAX).optional(),
  language: z.enum(AI_LANGUAGES).optional(),
});

/** A task that is missing what it needs is a 400 (shared by the preview and the run). */
function checkNeeds(v: z.infer<typeof aiRunBase>, ctx: z.RefinementCtx) {
  const has = {
    project: !!v.projectId,
    publication: !!v.publicationId,
    text: !!v.text?.trim(),
    language: !!v.language,
  };
  for (const need of AI_TASK_NEEDS[v.task])
    if (!has[need])
      ctx.addIssue({
        code: "custom",
        path: [need === "project" ? "projectId" : need === "publication" ? "publicationId" : need],
        message: `${v.task} needs ${
          need === "project" ? "a project" : need === "publication" ? "a listing" : `a ${need}`
        }`,
      });
}

/**
 * What a run sends, to the letter (ADR-0031, amended by Step 4d). The app writes the first version
 * from the task's facts; whoever runs it may change it before it goes. `system` may be empty.
 */
export const aiPromptSchema = z.object({
  system: z.string().max(10_000),
  user: z
    .string()
    .max(200_000)
    .refine((v) => v.trim().length > 0),
});

/** A preview: the task, and what it needs. */
export const aiPreviewRequestSchema = aiRunBase.superRefine(checkNeeds);

/** A run: the same, and optionally the prompt the person edited (sent as it is, not completed). */
export const aiRunSchema = aiRunBase
  .extend({ prompt: aiPromptSchema.optional() })
  .superRefine(checkNeeds);

/** Exactly what a run sends, and to which connection. */
export const aiPreviewSchema = z.object({
  system: z.string(),
  user: z.string(),
  connection: aiConnectionSchema.pick({ id: true, name: true, model: true, local: true }),
});

/** The most a photo sent to a model may be (a JPEG, after the browser shrank it; Step 12). */
export const AI_PHOTO_MAX_BYTES = 1_500_000;

/**
 * One photo of a listing sent to a model (6.9.0 Step 12): the task's own prompt, as edited, and the
 * picture as base64 JPEG. The server checks the first bytes and the size, not the field's name.
 */
export const aiPhotoCheckSchema = z.object({
  publicationId: id,
  role: z.enum(IMAGE_ROLES),
  connectionId: id.optional(),
  prompt: aiPromptSchema.optional(),
  image: z
    .string()
    .min(1)
    .max(Math.ceil((AI_PHOTO_MAX_BYTES * 4) / 3) + 1024),
});

/** What the model said to one question: a line it couldn't read is `unsure`. */
export const photoAnswerSchema = z.enum(["yes", "no", "unsure"]);
export const photoCheckResultSchema = z.object({
  /** Looks like a computer render. */
  render: photoAnswerSchema,
  /** Blurry or too dark. */
  blurry: photoAnswerSchema,
  /** The object is cut off or unfinished. */
  cropped: photoAnswerSchema,
  /** The colors differ from the file's filament colors. */
  colors: photoAnswerSchema,
});

export type AiPhotoCheck = z.infer<typeof aiPhotoCheckSchema>;
export type PhotoAnswer = z.infer<typeof photoAnswerSchema>;
export type PhotoCheckResult = z.infer<typeof photoCheckResultSchema>;
export type AiRun = z.infer<typeof aiRunSchema>;
export type AiPreviewRequest = z.infer<typeof aiPreviewRequestSchema>;
export type AiPrompt = z.infer<typeof aiPromptSchema>;
export type AiPreview = z.infer<typeof aiPreviewSchema>;
export type AiConnectionPatch = z.infer<typeof aiConnectionPatchSchema>;
export type AiConnectionProbe = z.infer<typeof aiConnectionProbeSchema>;
export type AiModelsProbe = z.infer<typeof aiModelsProbeSchema>;
export type AiTestResult = z.infer<typeof aiTestResultSchema>;
export type AiModelsResult = z.infer<typeof aiModelsResultSchema>;
export type AiStatus = z.infer<typeof aiStatusSchema>;
