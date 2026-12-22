import { createReadStream, existsSync } from "node:fs";
import { Readable } from "node:stream";
import type { EmailsManifest, SentEmailType } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import yazl from "yazl";
import { emailFilePath } from "./emailLog.ts";

const { emailAttachments, emails } = schema;

type EmailRow = typeof emails.$inferSelect;
type AttachmentRow = typeof emailAttachments.$inferSelect;

/** One email as the file writes it, with its files as they were sent. No `userId`. */
const exportedEmail = (row: EmailRow, files: AttachmentRow[]) => ({
  id: row.id,
  type: row.type,
  sentAt: row.sentAt,
  quoteId: row.quoteId,
  orderId: row.orderId,
  itemLabel: row.itemLabel,
  orderStatus: row.orderStatus,
  userName: row.userName,
  to: row.to,
  cc: row.cc,
  bcc: row.bcc,
  subject: row.subject,
  html: row.html,
  text: row.text,
  contentRemovedAt: row.contentRemovedAt,
  templateName: row.templateName,
  fromName: row.fromName,
  fromAddress: row.fromAddress,
  resentFromId: row.resentFromId,
  attachments: files.map((f) => ({
    filename: f.filename,
    contentType: f.contentType,
    cid: f.cid,
    size: f.size,
    sha256: f.sha256,
    removedAt: f.removedAt,
  })),
});

/**
 * The history as one `.zip` stream (6.7.0 Step 5), for the emails of those types: `manifest.json`,
 * then `emails/<id>.json` oldest first, then `files/<sha256>` once per stored file those emails still
 * have (`removedAt` null and the file there), the pictures inside the messages included. A file two
 * emails carry is in it once.
 *
 * Only the ids are read up front: each email's JSON is made when its turn comes, and its files are
 * opened the same way, one at a time, so a long history isn't held in memory. The files go in the zip
 * as they are (pictures and PDFs already are); the JSON is compressed.
 */
export function emailsZip(db: Db, dataDir: string, types: readonly SentEmailType[]): Readable {
  const zip = new yazl.ZipFile();
  const out = zip.outputStream as Readable;
  zip.on("error", (e) => out.destroy(e));
  const ids = db
    .select({ id: emails.id })
    .from(emails)
    .where(inArray(emails.type, [...types]))
    .orderBy(emails.sentAt)
    .all()
    .map((e) => e.id);
  const manifest: EmailsManifest = {
    app: "3d-maker-suite",
    kind: "emails",
    version: 1,
    exportedAt: new Date().toISOString(),
  };
  zip.addBuffer(Buffer.from(JSON.stringify(manifest)), "manifest.json");

  const filesOf = (id: string) =>
    db
      .select()
      .from(emailAttachments)
      .where(eq(emailAttachments.emailId, id))
      .orderBy(sql`rowid`)
      .all();
  for (const id of ids)
    zip.addReadStreamLazy(`emails/${id}.json`, (cb) => {
      const row = db.select().from(emails).where(eq(emails.id, id)).get();
      // Gone meanwhile: the download fails rather than write a file without its email.
      if (!row) return cb(new Error(`Email ${id} is gone`), undefined as never);
      cb(null, Readable.from([JSON.stringify(exportedEmail(row, filesOf(id)))]));
    });

  // Once per content, and only what is still on disk.
  const stored = db
    .selectDistinct({ sha256: emailAttachments.sha256 })
    .from(emailAttachments)
    .where(and(inArray(emailAttachments.emailId, ids), isNull(emailAttachments.removedAt)))
    .all()
    .map((f) => f.sha256);
  for (const sha256 of stored) {
    const file = emailFilePath(dataDir, sha256);
    if (!existsSync(file)) continue;
    zip.addReadStreamLazy(`files/${sha256}`, { compress: false }, (cb) =>
      cb(null, createReadStream(file)),
    );
  }
  zip.end();
  return out;
}
