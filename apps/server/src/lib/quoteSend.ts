import { existsSync, readFileSync } from "node:fs";
import {
  addDays,
  addressVars,
  companyVars,
  documentTemplateFor,
  fillRecipients,
  formatDayIn,
  formatMinorIn,
  localDay,
  type Quote,
  type QuoteSend,
  type QuoteSendBody,
  type QuoteSendInfo,
  quoteDocumentState,
  quoteStatusOnSend,
  renderEmail,
  resolveSenderName,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { DEFAULT_APP_NAME, defaultSender, emailReady, sendEmail } from "../alerts/channels.ts";
import { HttpError } from "../errors.ts";
import { loadEmailImages } from "./emailImages.ts";
import { recordEmail } from "./emailLog.ts";
import { readPreferences } from "./preferences.ts";
import { quoteParties } from "./quoteDocument.ts";
import { quoteDocPath, quoteFileName, quoteTitle, quoteToday, setQuoteStatus } from "./quotes.ts";
import { documentTemplatesOf, emailTemplatesOf } from "./templates.ts";

const { emails, quotes, users } = schema;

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
    "quote.clientReference": q.clientReference ?? "",
    // As the document names a quote with no client.
    "client.name":
      client?.name ??
      documentTemplateFor(documentTemplatesOf(db), "quote", q.documentTemplateId).content.options
        .genericClient,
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
  const vars = quoteEmailVars(db, q, userId);
  const company = companyVars(readPreferences(db), DEFAULT_APP_NAME);
  return {
    smtp: emailReady(db, key),
    vars,
    from: defaultSender(db, key),
    templates: emailTemplatesOf(db)
      .filter((t) => t.type === "quote")
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
      .map(({ id, name, subject, content, senderName, isDefault, ...t }) => {
        const to = fillRecipients(t.to, vars);
        const cc = fillRecipients(t.cc, vars);
        const bcc = fillRecipients(t.bcc, vars);
        return {
          id,
          name,
          subject,
          content,
          senderName: resolveSenderName([senderName], company),
          to: to.addresses,
          cc: cc.addresses,
          bcc: bcc.addresses,
          missing: { to: to.missing, cc: cc.missing, bcc: bcc.missing },
          isDefault,
        };
      }),
    attachment: quoteFileName(q),
  };
}

/** A quote's sends, the last first: its emails in the history (6.6.0 Step 27), without the message. */
export const quoteSendsOf = (db: Db, quoteId: string): QuoteSend[] =>
  db
    .select({
      id: emails.id,
      sentAt: emails.sentAt,
      userName: emails.userName,
      to: emails.to,
      cc: emails.cc,
      bcc: emails.bcc,
      subject: emails.subject,
      templateName: emails.templateName,
      fromName: emails.fromName,
      fromAddress: emails.fromAddress,
    })
    .from(emails)
    .where(and(eq(emails.type, "quote"), eq(emails.quoteId, quoteId)))
    .orderBy(desc(emails.sentAt))
    .all()
    .map((e) => ({ ...e, quoteId }));

/**
 * Emails the quote's PDF to everyone at once and keeps the email in the history. Only a send the
 * SMTP server took is kept: a refused one throws `send_failed` with its reason and leaves no trace.
 */
export async function sendQuote(
  db: Db,
  key: Buffer,
  dataDir: string,
  q: Quote,
  input: QuoteSendBody,
  userId?: string,
  log?: { warn: (o: object, m: string) => void },
): Promise<QuoteSend> {
  if (!emailReady(db, key))
    throw new HttpError(409, "smtp_missing", "Email isn't set up: see Settings, Emails");
  const file = quoteDocPath(dataDir, q.id);
  if (quoteDocumentState(q) !== "fresh" || !existsSync(file))
    throw new HttpError(409, "document_stale", "Generate the quote's document first");
  // The window filled the template: the text is sent as written (6.5.0 Step 11: its sections), the
  // company logo attached when the email shows it.
  const prefs = readPreferences(db, userId);
  const images = await loadEmailImages(dataDir, {
    alt: prefs.companyName || prefs.appName || DEFAULT_APP_NAME,
    sources: uploadedImagesIn(JSON.stringify(input.content)),
  });
  const out = renderEmail(
    { subject: input.subject, content: input.content },
    {},
    { images: images.resolve, lang: prefs.language },
  );
  const { subject, text, html } = out;
  const template = emailTemplatesOf(db).find(
    (t) => t.type === "quote" && t.id === input.templateId,
  );
  // The window's name, even an empty one, wins; else the template's; else (left undefined) the
  // mail server's default (6.5.0 Step 3).
  const company = companyVars(readPreferences(db), DEFAULT_APP_NAME);
  const senderName =
    input.senderName !== undefined
      ? resolveSenderName([input.senderName], company)
      : resolveSenderName([template?.senderName], company) || undefined;
  const attachments = [
    { filename: quoteFileName(q), content: readFileSync(file), contentType: "application/pdf" },
    ...images.attachments(out.images).map((a) => ({ ...a, content: Buffer.from(a.content) })),
  ];
  let from: { name: string; address: string };
  try {
    from = await sendEmail(db, key, {
      senderName,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject,
      text,
      html,
      attachments,
    });
  } catch (e) {
    throw new HttpError(502, "send_failed", e instanceof Error ? e.message : String(e));
  }
  const user = userId
    ? db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).get()
    : undefined;
  const sentAt = new Date().toISOString();
  db.transaction((tx) => {
    // `updatedAt` stays, so the document stays fresh.
    tx.update(quotes)
      .set({ sentAt, updatedAt: sql`${quotes.updatedAt}` })
      .where(eq(quotes.id, q.id))
      .run();
    // An Open quote is Sent now (6.5.0 Step 6c); Accepted and Canceled stay.
    const status = quoteStatusOnSend(q.status, q.validUntil, quoteToday());
    if (status !== q.status) setQuoteStatus(tx, q.id, status);
  });
  const { to, cc, bcc } = input;
  const sent = recordEmail(
    db,
    dataDir,
    {
      type: "quote",
      sentAt,
      quoteId: q.id,
      itemLabel: quoteTitle(q),
      userId,
      userName: user?.name,
      to,
      cc,
      bcc,
      subject,
      html,
      text,
      templateName: template?.name,
      from,
      attachments,
    },
    log,
  );
  return { ...sent, quoteId: q.id };
}
