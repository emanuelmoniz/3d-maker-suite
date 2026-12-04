import { existsSync, readFileSync } from "node:fs";
import {
  addDays,
  addressVars,
  companyVars,
  documentTemplateFor,
  formatDayIn,
  formatMinorIn,
  localDay,
  type Quote,
  type QuoteSend,
  type QuoteSendBody,
  type QuoteSendInfo,
  quoteDocumentState,
  renderEmail,
  withBuiltIns,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { desc, eq } from "drizzle-orm";
import { DEFAULT_APP_NAME, emailReady, sendEmail } from "../alerts/channels.ts";
import { HttpError } from "../errors.ts";
import { readPreferences } from "./preferences.ts";
import { quoteParties } from "./quoteDocument.ts";
import { quoteDocPath, quoteFileName, quoteTitle } from "./quotes.ts";

const { quoteSends, users } = schema;

/**
 * A quote's email variables (`EMAIL_VARIABLES.quote`, 6.4.0 Step 23), in the language and formats of
 * `userId`, who is also `user.name`. Valid until is the document's: the quote's own day, else the
 * validity days from the day its PDF was made.
 */
export function quoteEmailVars(db: Db, q: Quote, userId?: string): Record<string, string> {
  const p = readPreferences(db, userId);
  const { projects, client } = quoteParties(db, q);
  const made = localDay(q.documentAt ?? new Date().toISOString());
  const user = userId
    ? db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).get()
    : undefined;
  return {
    ...companyVars(p, DEFAULT_APP_NAME),
    "quote.number": quoteTitle(q),
    "quote.total": formatMinorIn(p.language, q.quote.total, p.currency),
    "quote.validUntil": formatDayIn(
      p.language,
      p.dateFormat,
      q.validUntil ?? addDays(made, p.quoteValidityDays),
    ),
    // As the document names a quote with no client.
    "client.name":
      client?.name ??
      documentTemplateFor(p.documentTemplates, "quote", q.documentTemplateId).genericClient,
    "client.email": client?.email ?? "",
    ...addressVars("client", client ?? {}),
    "project.names": new Intl.ListFormat(p.language, { type: "conjunction" }).format(
      projects.map((x) => x.name),
    ),
    "user.name": user?.name ?? "",
  };
}

/** What the Send quote window opens with. */
export function quoteSendInfo(db: Db, key: Buffer, q: Quote, userId?: string): QuoteSendInfo {
  const p = readPreferences(db, userId);
  const vars = quoteEmailVars(db, q, userId);
  const email = vars["client.email"];
  return {
    smtp: emailReady(db, key),
    vars,
    to: email ? [email] : [],
    templates: withBuiltIns(p.emailTemplates)
      .filter((t) => t.type === "quote")
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map(({ id, name, subject, body, isDefault }) => ({ id, name, subject, body, isDefault })),
    attachment: quoteFileName(q),
  };
}

/** A quote's sends, the last first. */
export const quoteSendsOf = (db: Db, quoteId: string): QuoteSend[] =>
  db
    .select()
    .from(quoteSends)
    .where(eq(quoteSends.quoteId, quoteId))
    .orderBy(desc(quoteSends.sentAt))
    .all();

/**
 * Emails the quote's PDF to everyone at once and logs the send. Only a send the SMTP server took is
 * logged: a refused one throws `send_failed` with its reason and leaves no trace.
 */
export async function sendQuote(
  db: Db,
  key: Buffer,
  dataDir: string,
  q: Quote,
  input: QuoteSendBody,
  userId?: string,
): Promise<QuoteSend> {
  if (!emailReady(db, key))
    throw new HttpError(409, "smtp_missing", "Email isn't set up: see Settings, Emails");
  const file = quoteDocPath(dataDir, q.id);
  if (quoteDocumentState(q) !== "fresh" || !existsSync(file))
    throw new HttpError(409, "document_stale", "Generate the quote's document first");
  // The window filled the template: the text is sent as written.
  const { subject, text, html } = renderEmail({ subject: input.subject, body: input.body }, {});
  try {
    await sendEmail(db, key, {
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject,
      text,
      html,
      attachments: [
        { filename: quoteFileName(q), content: readFileSync(file), contentType: "application/pdf" },
      ],
    });
  } catch (e) {
    throw new HttpError(502, "send_failed", e instanceof Error ? e.message : String(e));
  }
  const p = readPreferences(db, userId);
  const template = withBuiltIns(p.emailTemplates).find(
    (t) => t.type === "quote" && t.id === input.templateId,
  );
  const user = userId
    ? db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).get()
    : undefined;
  return db
    .insert(quoteSends)
    .values({
      quoteId: q.id,
      sentAt: new Date().toISOString(),
      userId: userId ?? null,
      userName: user?.name ?? null,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject,
      templateName: template?.name ?? null,
    })
    .returning()
    .get();
}
