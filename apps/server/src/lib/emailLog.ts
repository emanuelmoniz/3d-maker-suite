import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Db, schema } from "@3d-maker-suite/db";

const { emailAttachments, emails } = schema;

/**
 * The history of the emails sent (6.6.0 Step 27, ADR-0027): a row in `emails` with the message, and
 * the files it carried in the data folder, named by their content, so the logo of a thousand
 * alerts is one file.
 */
export const EMAIL_FILES = "email-files";
export const emailFilePath = (dataDir: string, sha256: string) =>
  join(dataDir, EMAIL_FILES, sha256);

export type EmailRow = typeof emails.$inferSelect;

/** An email the mail server took. Never put the server's settings or password in it. */
export type SentEmail = Pick<
  typeof emails.$inferInsert,
  "quoteId" | "orderId" | "itemLabel" | "orderStatus" | "userId" | "userName" | "resentFromId"
> &
  Pick<EmailRow, "type" | "to" | "cc" | "bcc" | "subject"> & {
    html?: string | null;
    text: string;
    templateName?: string | null;
    from: { name: string; address: string };
    attachments?: { filename: string; content: Uint8Array; contentType: string; cid?: string }[];
    /** When it was sent; left out = now. */
    sentAt?: string;
  };

type Log = { warn: (o: object, m: string) => void };

/** Writes the bytes unless their file is there already; by a rename, so a file is never half one. */
export function storeFile(dataDir: string, sha256: string, content: Uint8Array) {
  if (!dataDir) throw new Error("no data folder");
  const file = emailFilePath(dataDir, sha256);
  if (statSync(file, { throwIfNoEntry: false })?.size === content.byteLength) return;
  mkdirSync(join(dataDir, EMAIL_FILES), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmp, content);
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
}

/** Drizzle's error quotes the query's values, so the message and addresses: log what caused it. */
const causeOf = (e: unknown) => (e instanceof Error && e.cause ? e.cause : e);

/**
 * Keeps an email in the history. Call it only once the mail server took the email. It never throws:
 * the email is out, so what can't be kept is logged and the send stands. A file that can't be
 * written leaves its row marked as removed. Returns the row, also when it couldn't be stored.
 */
export function recordEmail(db: Db, dataDir: string, mail: SentEmail, log?: Log): EmailRow {
  const { from, attachments = [] } = mail;
  const html = mail.html ?? null;
  const row: EmailRow = {
    id: randomUUID(),
    type: mail.type,
    sentAt: mail.sentAt ?? new Date().toISOString(),
    quoteId: mail.quoteId ?? null,
    orderId: mail.orderId ?? null,
    itemLabel: mail.itemLabel ?? null,
    orderStatus: mail.orderStatus ?? null,
    userId: mail.userId ?? null,
    userName: mail.userName ?? null,
    to: mail.to,
    cc: mail.cc,
    bcc: mail.bcc,
    subject: mail.subject,
    html,
    text: mail.text,
    contentSize: Buffer.byteLength(mail.text) + Buffer.byteLength(html ?? ""),
    contentRemovedAt: null,
    templateName: mail.templateName ?? null,
    fromName: from.name,
    fromAddress: from.address,
    resentFromId: mail.resentFromId ?? null,
  };
  try {
    const files = attachments.map(({ filename, contentType, cid, content }) => {
      const sha256 = createHash("sha256").update(content).digest("hex");
      let removedAt: string | null = null;
      try {
        storeFile(dataDir, sha256, content);
      } catch (err) {
        removedAt = row.sentAt;
        log?.warn({ err, emailId: row.id }, "a sent email's file can't be kept");
      }
      return {
        emailId: row.id,
        filename,
        contentType,
        cid: cid ?? null,
        size: content.byteLength,
        sha256,
        removedAt,
      };
    });
    db.transaction((tx) => {
      tx.insert(emails).values(row).run();
      if (files.length) tx.insert(emailAttachments).values(files).run();
    });
  } catch (e) {
    log?.warn({ err: causeOf(e), emailId: row.id }, "a sent email can't be kept in the history");
  }
  return row;
}
