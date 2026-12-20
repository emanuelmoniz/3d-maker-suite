import { type Db, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { emailReady, type OutgoingMail, sendEmail } from "../alerts/channels.ts";
import { HttpError } from "../errors.ts";
import { type EmailRow, recordEmail, type SentEmail } from "./emailLog.ts";

/**
 * A send a person asked for (a quote, an email sent again): what is around the send itself, its
 * errors and the history.
 */
export function assertEmailReady(db: Db, key: Buffer) {
  if (!emailReady(db, key))
    throw new HttpError(409, "smtp_missing", "Email isn't set up: see Settings, Emails");
}

/** What the history keeps besides the message: what it is about and who sends it. */
export type EmailOrigin = Pick<
  SentEmail,
  | "type"
  | "quoteId"
  | "orderId"
  | "itemLabel"
  | "orderStatus"
  | "userId"
  | "templateName"
  | "resentFromId"
>;

/**
 * Sends `mail` and keeps it in the history. Only a send the SMTP server took is kept: a refused one
 * throws `send_failed` with its reason and leaves no trace. `sent` runs between the two, for what
 * the send changes elsewhere.
 */
export async function deliverEmail(
  db: Db,
  key: Buffer,
  dataDir: string,
  mail: OutgoingMail,
  origin: EmailOrigin,
  log?: { warn: (o: object, m: string) => void },
  sent?: (sentAt: string) => void,
): Promise<EmailRow> {
  assertEmailReady(db, key);
  let from: { name: string; address: string };
  try {
    from = await sendEmail(db, key, mail);
  } catch (e) {
    throw new HttpError(502, "send_failed", e instanceof Error ? e.message : String(e));
  }
  const { users } = schema;
  const user = origin.userId
    ? db.select({ name: users.displayName }).from(users).where(eq(users.id, origin.userId)).get()
    : undefined;
  const sentAt = new Date().toISOString();
  sent?.(sentAt);
  const { to, cc, bcc, subject, text, html, attachments } = mail;
  return recordEmail(
    db,
    dataDir,
    {
      ...origin,
      userName: user?.name,
      sentAt,
      to,
      cc,
      bcc,
      subject,
      text,
      html,
      from,
      attachments,
    },
    log,
  );
}
