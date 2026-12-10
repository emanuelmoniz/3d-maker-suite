import { z } from "zod";
import type { Quote } from "./cost.ts";
import { emailContentSchema } from "./emailSections.ts";
import { emailAddressSchema, MAX_RECIPIENTS, senderNameSchema } from "./emails.ts";
import { id, isoDate } from "./entities.ts";

const addresses = z.array(emailAddressSchema);

/**
 * A quote sent by email (6.4.0 Step 23): the subject and message as the window shows them, already
 * filled from a template (6.5.0 Step 11: the message's sections, their text as the person edited
 * it), and the template picked, for the log.
 */
export const quoteSendInputSchema = z
  .object({
    to: addresses.min(1),
    cc: addresses.default([]),
    bcc: addresses.default([]),
    subject: z.string().trim().min(1).max(300),
    content: emailContentSchema,
    templateId: z.string().max(64).nullable().default(null),
    /**
     * The sender name for this send (6.5.0 Step 3), never saved to the template. Left out = the
     * template's, else the mail server's; empty = none, the address alone.
     */
    senderName: senderNameSchema.optional(),
  })
  .refine((s) => s.to.length + s.cc.length + s.bcc.length <= MAX_RECIPIENTS, {
    message: `At most ${MAX_RECIPIENTS} recipients`,
    path: ["to"],
  });

/** A send the SMTP server accepted: one row of a quote's history. */
export const quoteSendSchema = z.object({
  id,
  quoteId: id,
  sentAt: isoDate,
  /** Who sent it, as named then; null without users. */
  userName: z.string().nullable(),
  to: z.array(z.string()),
  cc: z.array(z.string()),
  bcc: z.array(z.string()),
  subject: z.string(),
  /** The template it started from, as named then; null when it's gone. */
  templateName: z.string().nullable(),
  /** The sender it went out from (6.5.0 Step 3): the name, "" when none, and the address; null before 6.5.0. */
  fromName: z.string().nullable(),
  fromAddress: z.string().nullable(),
});

/** What the Send quote window opens with. */
export const quoteSendInfoSchema = z.object({
  /** Whether the email channel is on and set up. */
  smtp: z.boolean(),
  /** The quote's email variables, filled (`EMAIL_VARIABLES.quote`). */
  vars: z.record(z.string(), z.string()),
  /** What the email goes out from unless the template names a sender: the mail server's (6.5.0 Step 3). */
  from: z.object({
    /** The default sender name, filled; "" = none. */
    name: z.string(),
    /** The SMTP From address; "" while email isn't set up. */
    address: z.string(),
  }),
  /** The `quote` email templates, the default first. */
  templates: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      subject: z.string(),
      /** The message's sections, not filled: the window fills them with `vars`. */
      content: emailContentSchema,
      /** The template's sender name, filled; "" = use the default one. */
      senderName: z.string(),
      /** The template's recipients with its variables filled (6.5.0 Step 4). */
      to: z.array(z.string()),
      cc: z.array(z.string()),
      bcc: z.array(z.string()),
      /** The variables of each left out because the quote has no value for them. */
      missing: z.object({
        to: z.array(z.string()),
        cc: z.array(z.string()),
        bcc: z.array(z.string()),
      }),
      isDefault: z.boolean(),
    }),
  ),
  /** The PDF's file name: "2026-001.pdf". */
  attachment: z.string(),
});

/** Never sent, sent, or saved again after its last send: the document is stale then. */
export function quoteSendState(q: Pick<Quote, "sentAt" | "updatedAt">) {
  if (!q.sentAt) return "never" as const;
  return q.updatedAt > q.sentAt ? ("changed" as const) : ("sent" as const);
}

export type QuoteSendInput = z.input<typeof quoteSendInputSchema>;
export type QuoteSendBody = z.infer<typeof quoteSendInputSchema>;
export type QuoteSend = z.infer<typeof quoteSendSchema>;
export type QuoteSendInfo = z.infer<typeof quoteSendInfoSchema>;
