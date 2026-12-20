import { z } from "zod";
import { emailAddressSchema, MAX_RECIPIENTS } from "./emails.ts";
import { id, isoDate } from "./entities.ts";
import type { ColumnFilter } from "./list.ts";

// The history of the emails sent (6.6.0 Step 27b, ADR-0027), under `/api/emails`.

export const SENT_EMAIL_TYPES = ["alert", "test", "quote", "order"] as const;
export type SentEmailType = (typeof SENT_EMAIL_TYPES)[number];

const count = z.number().int().nonnegative();

/** A row of the history, without the message. */
export const sentEmailSchema = z.object({
  id,
  type: z.enum(SENT_EMAIL_TYPES),
  sentAt: isoDate,
  /** null once the quote or order is deleted; `itemLabel` stays. */
  quoteId: id.nullable(),
  orderId: id.nullable(),
  /** What the quote or order was called: "2026/001", "007". */
  itemLabel: z.string().nullable(),
  orderStatus: z.string().nullable(),
  /** Who sent it, as named then; null for alerts and without users. */
  userName: z.string().nullable(),
  to: z.array(z.string()),
  cc: z.array(z.string()),
  bcc: z.array(z.string()),
  subject: z.string(),
  templateName: z.string().nullable(),
  fromName: z.string().nullable(),
  fromAddress: z.string().nullable(),
  /** The email this one sent again; null once that one is deleted. */
  resentFromId: id.nullable(),
  /** Whether the message is kept. */
  hasContent: z.boolean(),
  /** Bytes of the message; 0 without it. */
  contentSize: count,
  /** Its files, deleted ones too; the pictures inside the message aren't counted. */
  attachmentCount: count,
  /** Bytes of the files still there, the pictures inside the message included. */
  attachmentSize: count,
  /** Some of its files were deleted. */
  attachmentsRemoved: z.boolean(),
});

export const sentEmailDetailSchema = sentEmailSchema.extend({
  /** As sent, the pictures inside it as `data:` addresses. */
  html: z.string().nullable(),
  text: z.string().nullable(),
  contentRemovedAt: isoDate.nullable(),
  attachments: z.array(
    z.object({
      id,
      filename: z.string(),
      contentType: z.string(),
      size: count,
      removedAt: isoDate.nullable(),
    }),
  ),
});

export const sentEmailSortFields = ["sentAt", "type", "subject", "item", "user", "size"] as const;

/**
 * The history's column filters (see `listQuery`). `to` looks in To, Cc and Bcc; it takes the place
 * of the date range's `to`, which this list doesn't have.
 */
export const sentEmailFilters = {
  sentAt: { kind: "date" },
  type: { kind: "select", options: SENT_EMAIL_TYPES },
  subject: { kind: "text" },
  to: { kind: "text" },
  item: { kind: "text" },
  user: { kind: "text" },
  /** Bytes: the message and the files. */
  size: { kind: "number" },
  quoteId: { kind: "select" },
  orderId: { kind: "select" },
} as const satisfies Record<string, ColumnFilter>;

/** What the filtered emails hold, and how many of them each clean action would touch. */
export const sentEmailStatsSchema = z.object({
  emails: count,
  /** Files still there; the pictures inside messages aren't counted. */
  attachments: count,
  contentSize: count,
  /** Bytes on disk, pictures included: a file used by many emails counts once. */
  attachmentSize: count,
  oldest: isoDate.nullable(),
  newest: isoDate.nullable(),
  /** For this caller. */
  cleanable: z.object({ emails: count, contents: count, attachments: count }),
});

export const CLEAN_EMAIL_ACTIONS = ["attachments", "content", "emails"] as const;
export type CleanEmailAction = (typeof CLEAN_EMAIL_ACTIONS)[number];

export const cleanEmailsSchema = z.object({
  action: z.enum(CLEAN_EMAIL_ACTIONS),
  /** The number of emails the person confirmed; another number now deletes nothing. */
  expected: count,
});
export const cleanEmailsResultSchema = z.object({ cleaned: count });

const addresses = z.array(emailAddressSchema);

export const resendEmailSchema = z
  .object({
    to: addresses.min(1),
    cc: addresses.default([]),
    bcc: addresses.default([]),
    /** Send it although some of its files were deleted, with those still there. */
    withoutAttachments: z.boolean().default(false),
  })
  .refine((s) => s.to.length + s.cc.length + s.bcc.length <= MAX_RECIPIENTS, {
    message: `At most ${MAX_RECIPIENTS} recipients`,
    path: ["to"],
  });

export type SentEmailSummary = z.infer<typeof sentEmailSchema>;
export type SentEmailDetail = z.infer<typeof sentEmailDetailSchema>;
export type SentEmailStats = z.infer<typeof sentEmailStatsSchema>;
export type CleanEmailsInput = z.infer<typeof cleanEmailsSchema>;
export type CleanEmailsResult = z.infer<typeof cleanEmailsResultSchema>;
export type ResendEmailInput = z.input<typeof resendEmailSchema>;
