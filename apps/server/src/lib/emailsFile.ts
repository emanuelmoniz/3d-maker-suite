import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { Readable } from "node:stream";
import {
  type EmailsManifest,
  type ExportedEmail,
  emailsManifestSchema,
  exportedEmailSchema,
  type SentEmailType,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import yauzl from "yauzl";
import yazl from "yazl";
import { HttpError } from "../errors.ts";
import { emailFilePath, storeFile } from "./emailLog.ts";

const { emailAttachments, emails, orders, quotes } = schema;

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
  const ofTypes = inArray(emails.type, [...types]);
  const ids = db
    .select({ id: emails.id })
    .from(emails)
    .where(ofTypes)
    .orderBy(emails.sentAt, emails.id)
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

  // Once per content, and only what is still on disk. The emails by a subquery, not their ids: a
  // long history would pass SQLite's limit of bound values.
  const stored = db
    .selectDistinct({ sha256: emailAttachments.sha256 })
    .from(emailAttachments)
    .where(
      and(
        inArray(emailAttachments.emailId, db.select({ id: emails.id }).from(emails).where(ofTypes)),
        isNull(emailAttachments.removedAt),
      ),
    )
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

// Limits of an untrusted zip (6.7.0 Step 5b), by `uncompressedSize`; past one, 400.
const MAX_EMAIL_JSON = 25 * 1024 ** 2;
const MAX_ALL_JSON = 500 * 1024 ** 2;
const MAX_FILE = 100 * 1024 ** 2;
const EMAIL_NAME = /^emails\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.json$/;
const FILE_NAME = /^files\/[0-9a-f]{64}$/;

const invalid = () => new HttpError(400, "invalid_file", "The zip isn't a file of sent emails");
const tooLarge = () =>
  new HttpError(400, "zip_too_large", "The zip holds files that are too large");

/** One entry's bytes, capped as they are read (a lying zip can hold more than it says). */
function entryBytes(zip: yauzl.ZipFile, e: yauzl.Entry, cap: number) {
  return new Promise<Buffer>((resolve, reject) => {
    zip.openReadStream(e, (err, stream) => {
      if (err || !stream) return reject(invalid());
      const parts: Buffer[] = [];
      let size = 0;
      stream.on("data", (c: Buffer) => {
        size += c.length;
        if (size > cap) {
          stream.destroy();
          reject(tooLarge());
        } else parts.push(c);
      });
      stream.on("error", () => reject(invalid()));
      stream.on("end", () => resolve(Buffer.concat(parts)));
    });
  });
}

/**
 * Walks the zip's entries one after the other, handing each to `onEntry`; a throw closes the zip and
 * rejects with it (`invalid_file` for anything that isn't an `HttpError`).
 */
function walkZip(zipPath: string, onEntry: (zip: yauzl.ZipFile, e: yauzl.Entry) => Promise<void>) {
  return new Promise<void>((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(invalid());
      const fail = (e: unknown) => {
        zip.close();
        reject(e instanceof HttpError ? e : invalid());
      };
      zip.on("error", fail);
      zip.on("end", () => resolve());
      zip.on("entry", (e: yauzl.Entry) => {
        onEntry(zip, e).then(() => zip.readEntry(), fail);
      });
      zip.readEntry();
    });
  });
}

type EmailsZip = { manifest: EmailsManifest; emails: ExportedEmail[]; files: Set<string> };

/**
 * The zip's manifest and emails, and the sha256 of the files it holds (their bytes are read later,
 * one at a time, by `storeFiles`). Only those three names are read; every other one is ignored, and
 * no name of the zip is used as a path. Every limit is checked here, before anything changes.
 */
async function readZip(zipPath: string): Promise<EmailsZip> {
  let manifest: EmailsManifest | null = null;
  const emails: ExportedEmail[] = [];
  const ids = new Set<string>();
  const files = new Set<string>();
  let jsonBytes = 0;
  const json = async (zip: yauzl.ZipFile, e: yauzl.Entry) =>
    JSON.parse((await entryBytes(zip, e, MAX_EMAIL_JSON)).toString("utf8")) as unknown;
  await walkZip(zipPath, async (zip, e) => {
    const name = e.fileName;
    if (name === "manifest.json") {
      if (e.uncompressedSize > MAX_EMAIL_JSON) throw tooLarge();
      const parsed = emailsManifestSchema.safeParse(await json(zip, e));
      if (!parsed.success) throw invalid();
      manifest = parsed.data;
    } else if (EMAIL_NAME.test(name)) {
      jsonBytes += e.uncompressedSize;
      if (e.uncompressedSize > MAX_EMAIL_JSON || jsonBytes > MAX_ALL_JSON) throw tooLarge();
      const parsed = exportedEmailSchema.safeParse(await json(zip, e));
      // An email is under its own id, once: two with one id would collide on the insert.
      if (!parsed.success || name !== `emails/${parsed.data.id}.json` || ids.has(parsed.data.id))
        throw invalid();
      ids.add(parsed.data.id);
      emails.push(parsed.data);
    } else if (FILE_NAME.test(name)) {
      if (e.uncompressedSize > MAX_FILE) throw tooLarge();
      files.add(name.slice(6));
    }
  });
  if (!manifest) throw invalid();
  return { manifest, emails, files };
}

/** Stores the zip's files that `wanted` names, one at a time, each checked against its name. */
function storeFiles(dataDir: string, zipPath: string, wanted: Set<string>) {
  return walkZip(zipPath, async (zip, e) => {
    const sha = e.fileName.slice(6);
    if (!FILE_NAME.test(e.fileName) || !wanted.has(sha)) return;
    const content = await entryBytes(zip, e, MAX_FILE);
    if (createHash("sha256").update(content).digest("hex") !== sha) throw invalid();
    storeFile(dataDir, sha, content);
    wanted.delete(sha);
  });
}

/**
 * Adds the emails of an exported zip (6.7.0 Step 5b) to the database and the data folder it is
 * given: the emails already here stay as they are, the rest go in with their files, and nothing is
 * sent. A file stored for an import that then fails is harmless: it's named by its content. The bad
 * ones throw `invalid_file` or `zip_too_large` before anything changes.
 */
export async function importEmails(
  db: Db,
  dataDir: string,
  zipPath: string,
  log?: { info: (o: object, m: string) => void },
) {
  const { emails: fromFile, files } = await readZip(zipPath);
  const here = new Set(
    db
      .select({ id: emails.id })
      .from(emails)
      .all()
      .map((e) => e.id),
  );
  const fresh = fromFile.filter((e) => !here.has(e.id));
  // The files the new emails name, stored under their sha256 and checked against their name.
  const wanted = new Set(fresh.flatMap((e) => e.attachments.map((a) => a.sha256)));
  await storeFiles(dataDir, zipPath, new Set([...wanted].filter((sha) => files.has(sha))));
  const quotesHere = new Set(
    db
      .select({ id: quotes.id })
      .from(quotes)
      .all()
      .map((q) => q.id),
  );
  const ordersHere = new Set(
    db
      .select({ id: orders.id })
      .from(orders)
      .all()
      .map((o) => o.id),
  );
  // The originals a resent email may point to: the ones here and the ones in the file itself.
  const known = new Set([...here, ...fresh.map((e) => e.id)]);
  const now = new Date().toISOString();
  const rows: (typeof emails.$inferInsert)[] = [];
  const attachments: (typeof emailAttachments.$inferInsert)[] = [];
  const resends: { id: string; from: string }[] = [];
  for (const e of fresh) {
    rows.push({
      id: e.id,
      type: e.type,
      sentAt: e.sentAt,
      // A quote or order that isn't here leaves its link null; its `itemLabel` keeps its name.
      quoteId: e.quoteId && quotesHere.has(e.quoteId) ? e.quoteId : null,
      orderId: e.orderId && ordersHere.has(e.orderId) ? e.orderId : null,
      itemLabel: e.itemLabel,
      orderStatus: e.orderStatus,
      userId: null,
      userName: e.userName,
      to: e.to,
      cc: e.cc,
      bcc: e.bcc,
      subject: e.subject,
      html: e.html,
      text: e.text,
      contentSize: Buffer.byteLength(e.text ?? "") + Buffer.byteLength(e.html ?? ""),
      contentRemovedAt: e.contentRemovedAt,
      templateName: e.templateName,
      fromName: e.fromName,
      fromAddress: e.fromAddress,
      resentFromId: null,
    });
    for (const a of e.attachments) {
      const has = files.has(a.sha256) || existsSync(emailFilePath(dataDir, a.sha256));
      attachments.push({
        emailId: e.id,
        filename: a.filename,
        contentType: a.contentType,
        cid: a.cid,
        size: a.size,
        sha256: a.sha256,
        // Neither in the file nor here: marked as removed, as cleaning marks them.
        removedAt: a.removedAt ?? (has ? null : now),
      });
    }
    if (e.resentFromId && known.has(e.resentFromId))
      resends.push({ id: e.id, from: e.resentFromId });
  }
  db.transaction((tx) => {
    for (const row of rows) tx.insert(emails).values(row).run();
    if (attachments.length) tx.insert(emailAttachments).values(attachments).run();
    // The link goes in once the emails are: its original may be here or in the file itself.
    for (const { id, from } of resends)
      tx.update(emails).set({ resentFromId: from }).where(eq(emails.id, id)).run();
  });
  const added = fresh.length;
  const skipped = fromFile.length - added;
  log?.info({ added, skipped }, "sent emails imported");
  return { added, skipped };
}
