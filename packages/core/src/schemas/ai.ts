import { z } from "zod";
import { id } from "./entities.ts";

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
 * The tasks the app asks a model for (ADR-0031, 6.9.0 Step 3). There is no free prompt: each task
 * sends only its own facts, built by the server.
 */
export const AI_TASKS = ["readme", "improve", "shorten", "translate", "projectTags"] as const;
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
export const AI_TASK_NEEDS: Record<AiTask, readonly ("project" | "text" | "language")[]> = {
  readme: ["project"],
  projectTags: ["project"],
  improve: ["text"],
  shorten: ["text"],
  translate: ["text", "language"],
};

export const AI_TEXT_MAX = 20_000;

/** A preview or a run: the task, and what it needs. `connectionId` left out: the default one. */
export const aiRunSchema = z
  .object({
    task: z.enum(AI_TASKS),
    connectionId: id.optional(),
    projectId: id.optional(),
    text: z.string().max(AI_TEXT_MAX).optional(),
    language: z.enum(AI_LANGUAGES).optional(),
  })
  .superRefine((v, ctx) => {
    const has = { project: !!v.projectId, text: !!v.text?.trim(), language: !!v.language };
    for (const need of AI_TASK_NEEDS[v.task])
      if (!has[need])
        ctx.addIssue({
          code: "custom",
          path: [need === "project" ? "projectId" : need],
          message: `${v.task} needs ${need === "project" ? "a project" : `a ${need}`}`,
        });
  });

/** Exactly what a run sends, and to which connection. */
export const aiPreviewSchema = z.object({
  system: z.string(),
  user: z.string(),
  connection: aiConnectionSchema.pick({ id: true, name: true, model: true, local: true }),
});

export type AiRun = z.infer<typeof aiRunSchema>;
export type AiPreview = z.infer<typeof aiPreviewSchema>;
export type AiConnectionPatch = z.infer<typeof aiConnectionPatchSchema>;
export type AiConnectionProbe = z.infer<typeof aiConnectionProbeSchema>;
export type AiModelsProbe = z.infer<typeof aiModelsProbeSchema>;
export type AiTestResult = z.infer<typeof aiTestResultSchema>;
export type AiModelsResult = z.infer<typeof aiModelsResultSchema>;
export type AiStatus = z.infer<typeof aiStatusSchema>;
