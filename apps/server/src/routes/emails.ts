import { createReadStream, existsSync, readFileSync, rmSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import {
  apiErrorSchema,
  type CleanEmailAction,
  cleanEmailsResultSchema,
  cleanEmailsSchema,
  emailsImportResultSchema,
  hasLevel,
  listQuery,
  type PermissionLevel,
  pageOf,
  resendEmailSchema,
  SENT_EMAIL_TYPES,
  type SentEmailType,
  sentEmailDetailSchema,
  sentEmailFilters,
  sentEmailSchema,
  sentEmailSortFields,
  sentEmailStatsSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import {
  and,
  count,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  max,
  min,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { createBackup } from "../backup/backup.ts";
import { HttpError } from "../errors.ts";
import type { Rights } from "../lib/auth.ts";
import { emailFilePath } from "../lib/emailLog.ts";
import { emailsZip, importEmails } from "../lib/emailsFile.ts";
import { listPage, listWhere } from "../lib/list.ts";
import { assertEmailReady, deliverEmail } from "../lib/sendMail.ts";
import { writeHashed } from "../projects/hubFiles.ts";

const { emails, emailAttachments } = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };
const query = listQuery(sentEmailSortFields, {}, sentEmailFilters);
type Query = z.infer<typeof query>;

// The import of an exported zip (6.7.0 Step 5b): a raw body, capped like the slicer's upload.
const ZIP_TYPE = "application/zip";
const MAX_IMPORT = 2 * 1024 ** 3;
const IMPORTS = "email-imports";
const tooLarge = () => new HttpError(413, "file_too_large", "The zip is larger than 2 GB");

/**
 * Who reaches which emails (ADR-0027): alerts and tests are the Emails settings', a quote's and an
 * order's emails need Quotes, orders and clients (Read to see, Write to resend). Cleaning needs the
 * Emails settings right and, for those, Write too. No user (the no-users mode) reaches all.
 */
function reach(user: Rights | undefined) {
  const rights = user?.rights;
  const all = !rights || rights.admin;
  const settings = all || rights.permissions["settings.emails"];
  const costs = (level: PermissionLevel) => all || hasLevel(rights.permissions, "costs", level);
  const ofQuoteOrOrder = (type: SentEmailType) => type === "quote" || type === "order";
  const mayRead = (type: SentEmailType) => (ofQuoteOrOrder(type) ? costs("read") : settings);
  const mayChange = (type: SentEmailType) => (ofQuoteOrOrder(type) ? costs("write") : settings);
  return {
    mayRead,
    mayChange,
    readable: SENT_EMAIL_TYPES.filter(mayRead),
    cleanable: settings ? SENT_EMAIL_TYPES.filter(mayChange) : [],
  };
}

// Written with the table's name: drizzle leaves it out of a column inside a selected expression,
// where `id` would then be the attachment's.
const hasContent = sql`(${emails}.html IS NOT NULL OR ${emails}.text IS NOT NULL)`;
const fileCount = sql<number>`(SELECT count(*) FROM email_attachments a WHERE a.email_id = ${emails}.id AND a.cid IS NULL)`;
const filesRemoved = sql`EXISTS (SELECT 1 FROM email_attachments a WHERE a.email_id = ${emails}.id AND a.cid IS NULL AND a.removed_at IS NOT NULL)`;
const fileBytes = sql<number>`coalesce((SELECT sum(a.size) FROM email_attachments a WHERE a.email_id = ${emails}.id AND a.removed_at IS NULL), 0)`;
const size = sql<number>`(${emails}.content_size + ${fileBytes})`;

/** A list row: the email without its message, and what its files hold. */
function summary() {
  const { html: _html, text: _text, ...columns } = getTableColumns(emails);
  return {
    ...columns,
    hasContent: hasContent.mapWith(Boolean),
    attachmentCount: fileCount,
    attachmentSize: fileBytes,
    attachmentsRemoved: filesRemoved.mapWith(Boolean),
  };
}

/** The list's filters and rights, as the list, its statistics and cleaning share them. */
const filtersOf = (types: SentEmailType[]) => ({
  where: [inArray(emails.type, types)],
  filters: {
    sentAt: emails.sentAt,
    type: emails.type,
    subject: emails.subject,
    to: sql`(${emails}."to" || ${emails}.cc || ${emails}.bcc)`,
    item: emails.itemLabel,
    user: emails.userName,
    size,
    quoteId: emails.quoteId,
    orderId: emails.orderId,
  },
});

/** `column IN values` as one bound value: a history can hold more rows than SQLite takes. */
const among = (column: typeof emails.id | typeof emailAttachments.sha256, values: string[]) =>
  sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(values)}))`;

/** Which of the matched emails an action would touch. */
function targets(db: Db, action: CleanEmailAction, where: SQL | undefined) {
  const touched = {
    emails: undefined,
    content: or(isNotNull(emails.html), isNotNull(emails.text)),
    attachments: inArray(
      emails.id,
      db
        .select({ id: emailAttachments.emailId })
        .from(emailAttachments)
        .where(and(isNull(emailAttachments.cid), isNull(emailAttachments.removedAt))),
    ),
  }[action];
  return db
    .select({ id: emails.id })
    .from(emails)
    .where(and(where, touched))
    .all()
    .map((e) => e.id);
}

export const emailsRoutes =
  (db: Db, dataDir: string, key: Buffer): FastifyPluginAsyncZod =>
  async (app) => {
    /** An email the caller may see; another's is as unknown as a missing one. */
    const get = (id: string, user: Rights | undefined) => {
      const row = db.select().from(emails).where(eq(emails.id, id)).get();
      if (!row || !reach(user).mayRead(row.type))
        throw new HttpError(404, "not_found", "Email not found");
      return row;
    };
    const filesOf = (emailId: string) =>
      db
        .select()
        .from(emailAttachments)
        .where(eq(emailAttachments.emailId, emailId))
        .orderBy(sql`rowid`)
        .all();
    const summaryOf = (id: string) =>
      db.select(summary()).from(emails).where(eq(emails.id, id)).get();
    const whereOf = (q: Query, types: SentEmailType[]) => listWhere(q, filtersOf(types));

    app.get(
      "/",
      { schema: { querystring: query, response: { 200: pageOf(sentEmailSchema) } } },
      async (req) => {
        const page = listPage(db, emails, req.query, {
          ...filtersOf(reach(req.user).readable),
          sort: {
            sentAt: emails.sentAt,
            type: emails.type,
            subject: emails.subject,
            item: emails.itemLabel,
            user: emails.userName,
            size,
          },
          defaultSort: "-sentAt",
          select: summary(),
        });
        return { ...page, items: page.items as unknown as z.infer<typeof sentEmailSchema>[] };
      },
    );

    app.get(
      "/stats",
      { schema: { querystring: query, response: { 200: sentEmailStatsSchema } } },
      async (req) => {
        const { readable, cleanable } = reach(req.user);
        const where = whereOf(req.query, readable);
        const totals = db
          .select({
            emails: count(),
            contentSize: sql<number>`coalesce(sum(${emails.contentSize}), 0)`,
            oldest: min(emails.sentAt),
            newest: max(emails.sentAt),
          })
          .from(emails)
          .where(where)
          .get();
        const there = and(
          inArray(emailAttachments.emailId, db.select({ id: emails.id }).from(emails).where(where)),
          isNull(emailAttachments.removedAt),
        );
        const attachments = db
          .select({ n: count() })
          .from(emailAttachments)
          .where(and(there, isNull(emailAttachments.cid)))
          .get();
        // One row per stored file, however many emails carried it.
        const stored = db
          .select({ size: emailAttachments.size })
          .from(emailAttachments)
          .where(there)
          .groupBy(emailAttachments.sha256)
          .all();
        const mine = and(where, inArray(emails.type, cleanable));
        return {
          emails: totals?.emails ?? 0,
          attachments: attachments?.n ?? 0,
          contentSize: totals?.contentSize ?? 0,
          attachmentSize: stored.reduce((n, f) => n + f.size, 0),
          oldest: totals?.oldest ?? null,
          newest: totals?.newest ?? null,
          cleanable: {
            emails: targets(db, "emails", mine).length,
            contents: targets(db, "content", mine).length,
            attachments: targets(db, "attachments", mine).length,
          },
        };
      },
    );

    app.post(
      "/clean",
      {
        schema: {
          querystring: query,
          body: cleanEmailsSchema,
          response: { 200: cleanEmailsResultSchema, 409: apiErrorSchema },
        },
      },
      async (req) => {
        const { action, expected } = req.body;
        const { cleanable } = reach(req.user);
        // Read, count and delete without a pause in between: nothing is sent meanwhile.
        const ids = targets(db, action, whereOf(req.query, cleanable));
        if (ids.length !== expected)
          throw new HttpError(409, "emails_changed", "The emails changed; check the new count", {
            count: ids.length,
          });
        const theirs = sql`${emailAttachments.emailId} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`;
        // The files that may have no user left afterwards.
        const hashes = db
          .selectDistinct({ sha256: emailAttachments.sha256 })
          .from(emailAttachments)
          .where(theirs)
          .all()
          .map((f) => f.sha256);
        const now = new Date().toISOString();
        const removeFiles = (kind: SQL) =>
          db
            .update(emailAttachments)
            .set({ removedAt: now })
            .where(and(theirs, kind, isNull(emailAttachments.removedAt)))
            .run();
        db.transaction(() => {
          if (action === "emails") db.delete(emails).where(among(emails.id, ids)).run();
          else if (action === "attachments") removeFiles(isNull(emailAttachments.cid));
          else {
            db.update(emails)
              .set({ html: null, text: null, contentSize: 0, contentRemovedAt: now })
              .where(among(emails.id, ids))
              .run();
            removeFiles(isNotNull(emailAttachments.cid));
          }
        });
        const used = new Set(
          db
            .selectDistinct({ sha256: emailAttachments.sha256 })
            .from(emailAttachments)
            .where(and(among(emailAttachments.sha256, hashes), isNull(emailAttachments.removedAt)))
            .all()
            .map((f) => f.sha256),
        );
        for (const sha256 of hashes) {
          if (used.has(sha256) || !dataDir) continue;
          try {
            rmSync(emailFilePath(dataDir, sha256), { force: true });
          } catch (err) {
            req.log.warn({ err }, "a sent email's file can't be deleted");
          }
        }
        req.log.info({ action, count: ids.length, userId: req.user?.id }, "sent emails cleaned");
        return { cleaned: ids.length };
      },
    );

    // The history as one .zip file (6.7.0 Step 5): the emails this caller may see, their messages and
    // their files. No rule of its own in lib/auth.ts: `emails` at Read covers it.
    app.get("/export", async (req, reply) => {
      const { readable } = reach(req.user);
      const n = db.select({ n: count() }).from(emails).where(inArray(emails.type, readable)).get();
      // The count only: an address or a subject would be in the log.
      req.log.info({ count: n?.n ?? 0, userId: req.user?.id }, "the sent emails were exported");
      return reply
        .header("content-disposition", 'attachment; filename="emails.zip"')
        .type("application/zip")
        .send(emailsZip(db, dataDir, readable));
    });

    // The export as one file, added to another server's history (6.7.0 Step 5b): what isn't here goes
    // in, nothing is sent. The zip is written to disk as it arrives (like the slicer's upload), a
    // backup comes first, and the file is removed whatever the answer.
    app.addContentTypeParser(ZIP_TYPE, (_r, payload, done) => done(null, payload));

    app.post(
      "/import",
      {
        schema: {
          response: {
            200: emailsImportResultSchema,
            400: apiErrorSchema,
            413: apiErrorSchema,
            415: apiErrorSchema,
          },
        },
      },
      async (req) => {
        if (!(req.body instanceof Readable))
          throw new HttpError(415, "unsupported_media_type", "Send a .zip file");
        if (Number(req.headers["content-length"] ?? 0) > MAX_IMPORT) throw tooLarge();
        const base = join(dataDir, IMPORTS);
        await mkdir(base, { recursive: true });
        const tmp = join(base, `${crypto.randomUUID()}.zip`);
        try {
          await writeHashed(req.body, tmp, MAX_IMPORT, tooLarge());
          await createBackup(db, dataDir, "auto");
          return await importEmails(db, dataDir, tmp, req.log);
        } finally {
          await rm(tmp, { force: true });
        }
      },
    );

    app.get(
      "/:id",
      { schema: { params, response: { 200: sentEmailDetailSchema, ...notFound } } },
      async (req) => {
        const row = get(req.params.id, req.user);
        const found = summaryOf(row.id) as unknown as z.infer<typeof sentEmailSchema>;
        const files = filesOf(row.id);
        // A sandboxed frame can't ask for `cid:` pictures, so they go in the message itself.
        const pictures = new Map(files.flatMap((f) => (f.cid && !f.removedAt ? [[f.cid, f]] : [])));
        const html = row.html?.replace(/cid:([^"'\s)>]+)/g, (address, cid: string) => {
          const f = pictures.get(cid);
          if (!f) return address;
          const file = emailFilePath(dataDir, f.sha256);
          if (!existsSync(file)) return address;
          return `data:${f.contentType};base64,${readFileSync(file).toString("base64")}`;
        });
        return {
          ...found,
          html: html ?? null,
          text: row.text,
          contentRemovedAt: row.contentRemovedAt,
          attachments: files.filter((f) => !f.cid),
        };
      },
    );

    app.get(
      "/:id/attachments/:attachmentId",
      { schema: { params: params.extend({ attachmentId: z.uuid() }) } },
      async (req, reply) => {
        const row = get(req.params.id, req.user);
        const f = filesOf(row.id).find((a) => a.id === req.params.attachmentId);
        const file = f && !f.removedAt ? emailFilePath(dataDir, f.sha256) : undefined;
        if (!f || !file || !existsSync(file))
          throw new HttpError(404, "not_found", "Attachment not found");
        return reply
          .type(f.contentType)
          .header(
            "content-disposition",
            `attachment; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
          )
          .header("x-content-type-options", "nosniff")
          .send(createReadStream(file));
      },
    );

    app.post(
      "/:id/resend",
      {
        schema: {
          params,
          body: resendEmailSchema,
          response: {
            201: sentEmailSchema,
            403: apiErrorSchema,
            409: apiErrorSchema,
            502: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req, reply) => {
        const row = get(req.params.id, req.user);
        if (!reach(req.user).mayChange(row.type))
          throw new HttpError(403, "forbidden", "Not allowed for your role");
        assertEmailReady(db, key);
        if (row.html === null && row.text === null)
          throw new HttpError(409, "email_content_removed", "The message isn't kept any more");
        const files = filesOf(row.id).map((f) => {
          const file = emailFilePath(dataDir, f.sha256);
          return { ...f, file: !f.removedAt && existsSync(file) ? file : undefined };
        });
        const { to, cc, bcc, withoutAttachments } = req.body;
        if (!withoutAttachments && files.some((f) => !f.cid && !f.file))
          throw new HttpError(
            409,
            "email_attachments_removed",
            "Some of the attachments were deleted",
          );
        const attachments = files.flatMap(({ file, filename, contentType, cid }) =>
          file
            ? [{ filename, contentType, content: readFileSync(file), ...(cid ? { cid } : {}) }]
            : [],
        );
        // The quote's `sentAt` and its status stay: this only sends the same message again.
        const sent = await deliverEmail(
          db,
          key,
          dataDir,
          {
            senderName: row.fromName ?? undefined,
            to,
            cc,
            bcc,
            subject: row.subject,
            text: row.text ?? "",
            html: row.html ?? undefined,
            attachments,
          },
          {
            type: row.type,
            quoteId: row.quoteId,
            orderId: row.orderId,
            itemLabel: row.itemLabel,
            orderStatus: row.orderStatus,
            userId: req.user?.id,
            templateName: row.templateName,
            resentFromId: row.id,
          },
          req.log,
        );
        const carried = attachments.filter((a) => !a.cid);
        return reply.status(201).send({
          ...sent,
          hasContent: true,
          attachmentCount: carried.length,
          attachmentSize: attachments.reduce((n, a) => n + a.content.byteLength, 0),
          attachmentsRemoved: false,
        });
      },
    );
  };
