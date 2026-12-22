import {
  addressVars,
  companyVars,
  fillRecipients,
  formatMinorIn,
  type Order,
  type OrderSendBody,
  type OrderSendInfo,
  orderEmailType,
  renderEmail,
  resolveSenderName,
  type SentEmailSummary,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { asc, eq, sql } from "drizzle-orm";
import { DEFAULT_APP_NAME, defaultSender, emailReady } from "../alerts/channels.ts";
import { HttpError } from "../errors.ts";
import { defaultAccent } from "./accent.ts";
import { loadEmailImages } from "./emailImages.ts";
import { PAD, padded } from "./numbers.ts";
import { readPreferences } from "./preferences.ts";
import { quoteParties } from "./quoteDocument.ts";
import { quoteTitle } from "./quotes.ts";
import { assertEmailReady, deliverEmail } from "./sendMail.ts";
import { emailTemplatesOf } from "./templates.ts";

const { orders, orderProjects, quotes, users } = schema;

/** An order with its project ids, as the API gives it, or undefined. */
export const loadOrder = (db: Db, id: string): Order | undefined => {
  const row = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!row) return undefined;
  // In the order they were added, as `quoteProjectIdsOf` does.
  const projectIds = db
    .select({ projectId: orderProjects.projectId })
    .from(orderProjects)
    .where(eq(orderProjects.orderId, id))
    .orderBy(asc(sql`rowid`))
    .all()
    .map((r) => r.projectId);
  return { ...row, projectIds };
};

/**
 * A status an order's email may be sent for: one of the `orderStatuses` preference, or the order's
 * own (a status left out of the list after an order took it). Another answers 400 `invalid_status`.
 */
export function assertSendableStatus(db: Db, o: Order, status: string) {
  if (!readPreferences(db).orderStatuses.includes(status) && status !== o.status)
    throw new HttpError(400, "invalid_status", `Unknown order status "${status}"`);
}

/**
 * An order's email variables (`EMAIL_VARIABLES.order`, 6.6.0 Step 28), in the language and formats
 * of `userId`, who is also `user.name`. `order.status` is the status the email is about (by default
 * the order's own), as stored; the window puts the translated name in (Step 28c). The quote's number
 * and reference are empty without a quote.
 */
export function orderEmailVars(
  db: Db,
  o: Order,
  status: string = o.status,
  userId?: string,
): Record<string, string> {
  const p = readPreferences(db, userId);
  const { projects, client } = quoteParties(db, o);
  const user = userId
    ? db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).get()
    : undefined;
  const quote = o.quoteId
    ? db.select().from(quotes).where(eq(quotes.id, o.quoteId)).get()
    : undefined;
  return {
    ...companyVars(p, DEFAULT_APP_NAME),
    "order.number": padded(o.number, PAD.order),
    "order.status": status,
    "order.price": formatMinorIn(p.language, o.price, p.currency),
    "quote.number": quote ? quoteTitle(quote) : "",
    "quote.clientReference": quote?.clientReference ?? "",
    "client.name": client?.name ?? "",
    "client.email": client?.email ?? "",
    ...addressVars("client", client ?? {}),
    "project.names": new Intl.ListFormat(p.language, { type: "conjunction" }).format(
      projects.map((x) => x.name),
    ),
    "user.name": user?.name ?? "",
  };
}

/** What the Send order window opens with, for one status. */
export function orderSendInfo(
  db: Db,
  key: Buffer,
  o: Order,
  status: string,
  userId?: string,
): OrderSendInfo {
  const vars = orderEmailVars(db, o, status, userId);
  const company = companyVars(readPreferences(db), DEFAULT_APP_NAME);
  const type = orderEmailType(status);
  const byDefault = (a: { isDefault: boolean }, b: { isDefault: boolean }) =>
    Number(b.isDefault) - Number(a.isDefault);
  const own = emailTemplatesOf(db)
    .filter((t) => t.type === type)
    .sort(byDefault);
  // The generic `order` templates too, when the status has its own type (6.6.0 Step 28).
  const generic =
    type === "order"
      ? []
      : emailTemplatesOf(db)
          .filter((t) => t.type === "order")
          .sort(byDefault);
  return {
    smtp: emailReady(db, key),
    vars,
    from: defaultSender(db, key),
    templates: [...own, ...generic].map(
      ({ id, name, subject, content, senderName, isDefault, ...t }) => {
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
      },
    ),
  };
}

/**
 * Sends an order's email for one status and keeps it in the history; it changes nothing on the
 * order. Only a send the SMTP server took is kept: a refused one throws `send_failed` with its
 * reason and leaves no trace. Answers the stored email's list row.
 */
export async function sendOrderEmail(
  db: Db,
  key: Buffer,
  dataDir: string,
  o: Order,
  input: OrderSendBody,
  userId?: string,
  log?: { warn: (o: object, m: string) => void },
): Promise<SentEmailSummary> {
  assertSendableStatus(db, o, input.status);
  assertEmailReady(db, key);
  const prefs = readPreferences(db, userId);
  const images = await loadEmailImages(dataDir, {
    alt: prefs.companyName || prefs.appName || DEFAULT_APP_NAME,
    sources: uploadedImagesIn(JSON.stringify(input.content)),
  });
  // The window filled the template: the text is sent as written (6.5.0 Step 11: its sections), the
  // company logo attached when the email shows it. An order has no PDF to attach.
  const out = renderEmail(
    { subject: input.subject, content: input.content },
    {},
    { images: images.resolve, lang: prefs.language, accent: defaultAccent(db) },
  );
  const { subject, text, html } = out;
  // One of the templates the window offered: the status's own or a generic `order` one.
  const types = new Set([orderEmailType(input.status), "order"]);
  const template = emailTemplatesOf(db).find((t) => types.has(t.type) && t.id === input.templateId);
  // The window's name, even an empty one, wins; else the template's; else (left undefined) the
  // mail server's default (6.5.0 Step 3).
  const company = companyVars(readPreferences(db), DEFAULT_APP_NAME);
  const senderName =
    input.senderName !== undefined
      ? resolveSenderName([input.senderName], company)
      : resolveSenderName([template?.senderName], company) || undefined;
  const attachments = images.attachments(out.images).map((a) => ({
    ...a,
    content: Buffer.from(a.content),
  }));
  const sent = await deliverEmail(
    db,
    key,
    dataDir,
    { senderName, to: input.to, cc: input.cc, bcc: input.bcc, subject, text, html, attachments },
    {
      type: "order",
      orderId: o.id,
      itemLabel: padded(o.number, PAD.order),
      orderStatus: input.status,
      userId,
      templateName: template?.name,
    },
    log,
  );
  return {
    ...sent,
    hasContent: true,
    attachmentCount: attachments.length,
    attachmentSize: attachments.reduce((n, a) => n + a.content.byteLength, 0),
    attachmentsRemoved: false,
  };
}
