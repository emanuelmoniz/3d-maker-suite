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
