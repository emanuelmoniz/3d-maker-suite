import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUILT_IN_ROLE_IDS,
  defaultTemplate,
  emailContentFromMarkdown,
  type Notification,
  newEmailSection,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendVia } from "./alerts/channels.ts";
import { evaluateAlerts } from "./alerts/evaluate.ts";
import { buildApp } from "./app.ts";
import { EMAIL_FILES, emailFilePath, recordEmail } from "./lib/emailLog.ts";
import { emailTemplatesOf } from "./lib/templates.ts";
import { DOCUMENT_LABELS as LABELS } from "./testLabels.ts";
import { signedIn } from "./testRealDb.ts";
import { QUOTE_BODY } from "./testSeed.ts";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn(async (_m: object) => ({})) }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const PASSWORD = "smtp-secret";
const key = Buffer.alloc(32);
const log = { warn: vi.fn(), info: vi.fn(), debug: vi.fn() };

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "email-log-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
  sendMail.mockReset();
  sendMail.mockImplementation(async () => ({}));
  log.warn.mockReset();
});
afterEach(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

const send = (method: "POST" | "PATCH" | "PUT", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const emailOn = () =>
  send("PUT", "/api/alerts/channels/email", {
    enabled: true,
    config: {
      host: "smtp.example",
      port: "587",
      user: "login",
      from: "app@acme.test",
      fromName: "Acme",
      to: "me@acme.test",
    },
    secrets: { password: PASSWORD },
  });
const rows = () => db.select().from(schema.emails).orderBy(asc(schema.emails.sentAt)).all();
const files = () => db.select().from(schema.emailAttachments).all();
const stored = () =>
  existsSync(join(dir, EMAIL_FILES)) ? readdirSync(join(dir, EMAIL_FILES)) : [];
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
type Mail = { subject: string; text: string; html: string };
const lastMail = () => sendMail.mock.calls.at(-1)?.[0] as Mail;

/** A company logo, and the default templates of the alert and the test email that show it. */
async function logo() {
  mkdirSync(join(dir, "photos"), { recursive: true });
  writeFileSync(join(dir, "photos", "branding-company-logo.png"), PNG);
  for (const type of ["alert", "test"] as const) {
    const { id, content } = defaultTemplate(emailTemplatesOf(db), type);
    const sections = [
      newEmailSection("image", "logo-1"),
      ...content.sections.filter((s) => s.type !== "image"),
    ];
    const res = await send("PATCH", `/api/email-templates/${id}`, {
      content: { ...content, sections },
    });
    expect(res.statusCode, res.body).toBe(200);
  }
}

const event = () =>
  db
    .insert(schema.alerts)
    .values({
      kind: "update_available",
      severity: "warning",
      module: "system",
      task: "t:u1",
      entityType: "x",
      entityId: "u1",
      context: { version: "9.9.9" },
    })
    .run();

async function readyQuote() {
  const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
  await send("POST", `/api/costs/quotes/${q.id}/document`, { labels: LABELS });
  return q.id as string;
}
const sendQuote = (id: string) =>
  send("POST", `/api/costs/quotes/${id}/send`, {
    to: ["zoe@client.test"],
    cc: ["copy@acme.test"],
    subject: "Your quote",
    content: emailContentFromMarkdown("Hello"),
    templateId: "builtin-quote",
  });

describe("the history of sent emails (6.6.0 Step 27)", () => {
  it("a test email leaves one row with its content and files, and who sent it", async () => {
    await emailOn();
    await logo();
    const admin = await signedIn(db, app, "boss", {}, BUILT_IN_ROLE_IDS.admin);
    const res = await app.inject({
      method: "POST",
      url: "/api/alerts/channels/email/test",
      headers: { cookie: admin.cookie },
    });
    expect(res.json()).toEqual({ ok: true });
    const m = lastMail();
    expect(rows()).toEqual([
      expect.objectContaining({
        type: "test",
        quoteId: null,
        orderId: null,
        itemLabel: null,
        userId: admin.user.id,
        userName: admin.user.displayName,
        to: ["me@acme.test"],
        cc: [],
        bcc: [],
        subject: m.subject,
        html: m.html,
        text: m.text,
        contentSize: Buffer.byteLength(m.html) + Buffer.byteLength(m.text),
        contentRemovedAt: null,
        templateName: defaultTemplate(emailTemplatesOf(db), "test").name,
        fromName: "Acme",
        fromAddress: "app@acme.test",
        resentFromId: null,
      }),
    ]);
    // The template's name is for the history only.
    expect(m).not.toHaveProperty("templateName");
    expect(files()).toMatchObject([
      {
        emailId: rows()[0]?.id,
        filename: "logo.png",
        contentType: "image/png",
        cid: "company-logo",
        size: PNG.length,
        sha256: sha(PNG),
        removedAt: null,
      },
    ]);
    expect(readFileSync(emailFilePath(dir, sha(PNG))).equals(PNG)).toBe(true);
    // Nothing of the mail server's login.
    expect(JSON.stringify(rows())).not.toContain(PASSWORD);
    expect(JSON.stringify(rows())).not.toContain("smtp.example");
  });

  it("an alert leaves one row, without a sender; two emails with one logo store one file", async () => {
    await emailOn();
    await logo();
    event();
    // The app's own key reads the channel's password; none is set for this one.
    await send("POST", "/api/alerts/channels/email/test");
    db.update(schema.settings)
      .set({
        value: {
          enabled: true,
          config: { host: "h", port: "587", from: "app@acme.test", to: "me@acme.test" },
          secrets: null,
        },
      })
      .where(eq(schema.settings.key, "channel:email"))
      .run();
    await evaluateAlerts(db, key, log, undefined, new Date(), [], dir);
    const alert = rows().filter((r) => r.type === "alert");
    expect(alert).toMatchObject([
      {
        to: ["me@acme.test"],
        userId: null,
        userName: null,
        subject: lastMail().subject,
        html: lastMail().html,
        text: lastMail().text,
      },
    ]);
    expect(rows()).toHaveLength(2);
    expect(files()).toHaveLength(2);
    expect(stored()).toEqual([sha(PNG)]);
  });

  it("a quote send keeps the message and the PDF, and the quote's document stays fresh", async () => {
    await emailOn();
    const id = await readyQuote();
    const before = (await app.inject(`/api/costs/quotes/${id}`)).json();
    const res = await sendQuote(id);
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json()).not.toHaveProperty("html");
    const [row] = rows();
    expect(row).toMatchObject({
      id: res.json().id,
      type: "quote",
      quoteId: id,
      itemLabel: `${new Date().getFullYear()}/001`,
      to: ["zoe@client.test"],
      cc: ["copy@acme.test"],
      subject: "Your quote",
      html: lastMail().html,
      text: "Hello",
    });
    const pdf = readFileSync(join(dir, "quote-docs", `${id}.pdf`));
    expect(files()).toMatchObject([
      { emailId: row?.id, contentType: "application/pdf", cid: null, sha256: sha(pdf) },
    ]);
    expect(readFileSync(emailFilePath(dir, sha(pdf))).equals(pdf)).toBe(true);
    const after = (await app.inject(`/api/costs/quotes/${id}`)).json();
    expect(after.sentAt).toBe(row?.sentAt);
    expect(after.updatedAt).toBe(before.updatedAt);
  });

  it("a refused send stores nothing", async () => {
    await emailOn();
    await logo();
    const id = await readyQuote();
    sendMail.mockRejectedValue(new Error("550 no"));
    expect((await sendQuote(id)).statusCode).toBe(502);
    expect((await send("POST", "/api/alerts/channels/email/test")).json()).toEqual({ ok: false });
    expect(rows()).toEqual([]);
    expect(files()).toEqual([]);
    expect(stored()).toEqual([]);
  });

  it("a folder that can't be written still sends, once, and keeps the message", async () => {
    await emailOn();
    const id = await readyQuote();
    // A file where the folder should be.
    writeFileSync(join(dir, EMAIL_FILES), "x");
    const res = await sendQuote(id);
    expect(res.statusCode, res.body).toBe(201);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect((await app.inject(`/api/costs/quotes/${id}`)).json()).toMatchObject({
      status: "sent",
      sentAt: res.json().sentAt,
    });
    expect(rows()).toMatchObject([{ text: "Hello" }]);
    expect(files()).toMatchObject([{ removedAt: res.json().sentAt }]);
  });

  it("a history that can't be written never fails the send, and the log has no message in it", () => {
    db.$client.exec("DROP TABLE email_attachments; DROP TABLE emails");
    const row = recordEmail(
      db,
      dir,
      {
        type: "test",
        to: ["private@x.test"],
        cc: [],
        bcc: [],
        subject: "s",
        text: "private words",
        from: { name: "", address: "a@x.test" },
      },
      log,
    );
    expect(row.subject).toBe("s");
    expect(log.warn).toHaveBeenCalledTimes(1);
    const [o] = log.warn.mock.calls[0] as [{ err: Error }];
    expect(`${o.err.message} ${o.err.stack}`).not.toContain("private");
  });

  it("a template that uses the default accent follows the app's accent (6.7.0 Step 3b)", async () => {
    await emailOn();
    const { id, content } = defaultTemplate(emailTemplatesOf(db), "test");
    const res = await send("PATCH", `/api/email-templates/${id}`, {
      content: {
        ...emailContentFromMarkdown("Hi [acme](https://x.test)"),
        page: { ...content.page, accent: null },
      },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await send("PATCH", "/api/preferences", { accent: "#aa3300" })).statusCode).toBe(200);
    expect((await send("POST", "/api/alerts/channels/email/test")).json()).toEqual({ ok: true });
    expect(lastMail().html).toContain('href="https://x.test" style="color:#aa3300');
    // Changing the accent changes the next send.
    await send("PATCH", "/api/preferences", { accent: "#00aa55" });
    await send("POST", "/api/alerts/channels/email/test");
    expect(lastMail().html).toContain('href="https://x.test" style="color:#00aa55');
  });

  it("an email without a template is kept with its text; ntfy isn't an email", async () => {
    await emailOn();
    db.update(schema.settings)
      .set({
        value: {
          enabled: true,
          config: { host: "h", port: "587", from: "app@acme.test" },
          secrets: null,
        },
      })
      .where(eq(schema.settings.key, "channel:email"))
      .run();
    const n: Notification = { title: "Title", body: "Body", detail: ["one"], url: "http://a/1" };
    const ctx = { type: "alert" as const, dataDir: dir, log };
    await sendVia(db, key, "email", n, ctx, { config: { to: "a@x.test, b@x.test" } });
    expect(rows()).toMatchObject([
      {
        to: ["a@x.test", "b@x.test"],
        subject: "Title",
        text: "Body\n\none\n\nhttp://a/1",
        html: null,
        templateName: null,
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    db.insert(schema.settings)
      .values({
        key: "channel:ntfy",
        value: { enabled: true, config: { server: "https://n.test", topic: "t" }, secrets: null },
      })
      .run();
    await sendVia(db, key, "ntfy", n, ctx);
    vi.unstubAllGlobals();
    expect(rows()).toHaveLength(1);
  });
});
