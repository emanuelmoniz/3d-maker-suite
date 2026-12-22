import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  exportedEmailSchema,
  type SentEmailDetail,
  type SentEmailStats,
  type SentEmailSummary,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import { EMAIL_FILES, emailFilePath, recordEmail, type SentEmail } from "./lib/emailLog.ts";
import { signedIn } from "./testRealDb.ts";
import { QUOTE_BODY } from "./testSeed.ts";
import { unzip } from "./testZip.ts";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn(async (_m: object) => ({})) }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;
const logged: string[] = [];

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "emails-"));
  db = openDb(":memory:");
  logged.length = 0;
  app = await buildApp(db, { stream: { write: (line: string) => logged.push(line) } }, dir);
  sendMail.mockReset();
  sendMail.mockImplementation(async () => ({}));
});
afterEach(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

const call = (method: "GET" | "POST" | "PUT", url: string, payload?: object, cookie?: string) =>
  app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });

const smtpOn = () =>
  call("PUT", "/api/alerts/channels/email", {
    enabled: true,
    config: { host: "smtp.example", port: "587", from: "app@acme.test", to: "me@acme.test" },
    secrets: {},
  });

const LOGO = Buffer.alloc(100, 1);
const PDF = Buffer.alloc(1000, 2);
const SHEET = Buffer.alloc(500, 3);
const logo = {
  filename: "logo.png",
  content: LOGO,
  contentType: "image/png",
  cid: "company-logo",
};
const pdf = { filename: "Orçamento 1.pdf", content: PDF, contentType: "application/pdf" };
const sheet = { filename: "sheet.txt", content: SHEET, contentType: "text/plain" };

const keep = (mail: Partial<SentEmail> & Pick<SentEmail, "type" | "subject">) =>
  recordEmail(db, dir, {
    to: ["me@acme.test"],
    cc: [],
    bcc: [],
    text: "hello",
    html: '<p>hello</p><img src="cid:company-logo">',
    from: { name: "Acme", address: "app@acme.test" },
    ...mail,
  }).id;
const BYTES =
  Buffer.byteLength("hello") + Buffer.byteLength('<p>hello</p><img src="cid:company-logo">');

/**
 * Four emails, one of each type, on the 10th of January to April: the quote's and the order's PDF is
 * the same file, and the alert and the quote show the same logo.
 */
async function seed() {
  const quote = (await call("POST", "/api/costs/quotes", QUOTE_BODY)).json() as { id: string };
  const project = (await call("POST", "/api/projects", { name: "Lamp" })).json();
  const order = (
    await call("POST", "/api/orders", { projectIds: [project.id], price: 100 })
  ).json() as { id: string };
  const at = (month: number) => `2026-0${month}-10T10:00:00.000Z`;
  return {
    quoteId: quote.id,
    orderId: order.id,
    alert: keep({ type: "alert", subject: "Spool low", sentAt: at(1), attachments: [logo] }),
    test: keep({ type: "test", subject: "Test email", sentAt: at(2), userName: "Boss" }),
    quote: keep({
      type: "quote",
      subject: "Your quote",
      sentAt: at(3),
      quoteId: quote.id,
      itemLabel: "2026/001",
      userName: "Ana",
      to: ["zoe@client.test"],
      cc: ["books@acme.test"],
      attachments: [pdf, logo],
    }),
    order: keep({
      type: "order",
      subject: "Your order",
      sentAt: at(4),
      orderId: order.id,
      itemLabel: "007",
      to: ["bob@client.test"],
      bcc: ["hidden@client.test"],
      attachments: [pdf, sheet],
    }),
  };
}

type Ids = Awaited<ReturnType<typeof seed>>;
const nameOf = (ids: Ids, id: string) =>
  (["alert", "test", "quote", "order"] as const).find((k) => ids[k] === id) ?? id;
const list = async (ids: Ids, query = "", cookie?: string) => {
  const res = await call("GET", `/api/emails?${query}`, undefined, cookie);
  expect(res.statusCode, res.body).toBe(200);
  return (res.json() as { items: SentEmailSummary[] }).items.map((e) => nameOf(ids, e.id));
};
const stats = async (query = "", cookie?: string) =>
  (await call("GET", `/api/emails/stats?${query}`, undefined, cookie)).json() as SentEmailStats;
const detail = async (id: string) =>
  (await call("GET", `/api/emails/${id}`)).json() as SentEmailDetail;
const clean = (action: string, expected: number, query = "", cookie?: string) =>
  call("POST", `/api/emails/clean?${query}`, { action, expected }, cookie);
const resend = (id: string, over: object = {}, cookie?: string) =>
  call("POST", `/api/emails/${id}/resend`, { to: ["new@client.test"], ...over }, cookie);
const stored = () =>
  existsSync(join(dir, EMAIL_FILES)) ? readdirSync(join(dir, EMAIL_FILES)).length : 0;
const rows = () => db.select().from(schema.emails).all();
const row = (id: string) => db.select().from(schema.emails).where(eq(schema.emails.id, id)).get();
const attachmentsOf = (emailId: string) =>
  db
    .select()
    .from(schema.emailAttachments)
    .where(eq(schema.emailAttachments.emailId, emailId))
    .all();
const fileOf = (emailId: string, filename: string) =>
  attachmentsOf(emailId).find((a) => a.filename === filename) as {
    id: string;
    sha256: string;
    removedAt: string | null;
  };
const gone = (emailId: string, filename: string) => !!fileOf(emailId, filename).removedAt;

describe("the list and its statistics (6.6.0 Step 27b)", () => {
  it("lists the newest first, without the message, with what its files hold", async () => {
    const ids = await seed();
    expect(await list(ids)).toEqual(["order", "quote", "test", "alert"]);
    const res = (await call("GET", "/api/emails?type=quote")).json();
    expect(res.total).toBe(1);
    expect(res.items[0]).toMatchObject({
      subject: "Your quote",
      itemLabel: "2026/001",
      userName: "Ana",
      quoteId: ids.quoteId,
      cc: ["books@acme.test"],
      hasContent: true,
      contentSize: BYTES,
      attachmentCount: 1,
      attachmentSize: PDF.length + LOGO.length,
      attachmentsRemoved: false,
    });
    expect(res.items[0]).not.toHaveProperty("html");
    expect(res.items[0]).not.toHaveProperty("text");
  });

  it("filters by each column", async () => {
    const ids = await seed();
    const found = (query: string) => list(ids, query);
    expect(await found("sentAt=2026-02-01..2026-03-31")).toEqual(["quote", "test"]);
    expect(await found("type=alert,test")).toEqual(["test", "alert"]);
    expect(await found("subject=YOUR q")).toEqual(["quote"]);
    expect(await found("to=zoe")).toEqual(["quote"]);
    expect(await found("to=books@")).toEqual(["quote"]);
    expect(await found("to=hidden")).toEqual(["order"]);
    expect(await found("item=007")).toEqual(["order"]);
    expect(await found("user=an")).toEqual(["quote"]);
    expect(await found(`size=${BYTES + 1000}..`)).toEqual(["order", "quote"]);
    expect(await found(`size=..${BYTES}`)).toEqual(["test"]);
    expect(await found(`quoteId=${ids.quoteId}`)).toEqual(["quote"]);
    expect(await found(`orderId=${ids.orderId}`)).toEqual(["order"]);
  });

  it("sorts by each field", async () => {
    const ids = await seed();
    const sorted = (sort: string) => list(ids, `sort=${sort}`);
    expect(await sorted("sentAt")).toEqual(["alert", "test", "quote", "order"]);
    expect(await sorted("type")).toEqual(["alert", "order", "quote", "test"]);
    expect(await sorted("subject")).toEqual(["alert", "test", "order", "quote"]);
    expect(await sorted("-item")).toEqual(["quote", "order", "alert", "test"]);
    expect(await sorted("-user")).toEqual(["test", "quote", "alert", "order"]);
    expect(await sorted("size")).toEqual(["test", "alert", "quote", "order"]);
    expect(await sorted("-size")).toEqual(["order", "quote", "alert", "test"]);
  });

  it("counts what the filters show, and a file many emails carried once", async () => {
    await seed();
    expect(stored()).toBe(3);
    expect(await stats()).toEqual({
      emails: 4,
      attachments: 3,
      contentSize: 4 * BYTES,
      attachmentSize: LOGO.length + PDF.length + SHEET.length,
      oldest: "2026-01-10T10:00:00.000Z",
      newest: "2026-04-10T10:00:00.000Z",
      cleanable: { emails: 4, contents: 4, attachments: 2 },
    });
    expect(await stats("type=quote")).toMatchObject({
      emails: 1,
      attachments: 1,
      contentSize: BYTES,
      attachmentSize: LOGO.length + PDF.length,
      cleanable: { emails: 1, contents: 1, attachments: 1 },
    });
    expect(await stats("subject=nothing")).toMatchObject({
      emails: 0,
      attachmentSize: 0,
      oldest: null,
      newest: null,
    });
  });
});

describe("an email", () => {
  it("opens with its message, the pictures inside it as data", async () => {
    const ids = await seed();
    const e = await detail(ids.quote);
    expect(e.text).toBe("hello");
    expect(e.html).toBe(`<p>hello</p><img src="data:image/png;base64,${LOGO.toString("base64")}">`);
    expect(e.contentRemovedAt).toBeNull();
    expect(e.attachments).toEqual([
      {
        id: fileOf(ids.quote, pdf.filename).id,
        filename: pdf.filename,
        contentType: "application/pdf",
        size: PDF.length,
        removedAt: null,
      },
    ]);
    expect((await call("GET", `/api/emails/${ids.quoteId}`)).statusCode).toBe(404);
  });

  it("gives a file as a download, and nothing once it is deleted", async () => {
    const ids = await seed();
    const url = `/api/emails/${ids.quote}/attachments/${fileOf(ids.quote, pdf.filename).id}`;
    const res = await call("GET", url);
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload.equals(PDF)).toBe(true);
    expect(res.headers).toMatchObject({
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(pdf.filename)}`,
      "x-content-type-options": "nosniff",
    });
    // Another email's file.
    const other = `/api/emails/${ids.alert}/attachments/${fileOf(ids.quote, pdf.filename).id}`;
    expect((await call("GET", other)).statusCode).toBe(404);
    await clean("attachments", 1, "type=quote");
    expect((await call("GET", url)).statusCode).toBe(404);
  });
});

describe("cleaning", () => {
  it("deletes the attachments of the filtered emails alone, and keeps a file still used", async () => {
    await smtpOn();
    const ids = await seed();
    const quote = () =>
      db.select().from(schema.quotes).where(eq(schema.quotes.id, ids.quoteId)).get();
    const before = quote();
    const res = await clean("attachments", 1, "type=quote");
    expect(res.json()).toEqual({ cleaned: 1 });
    expect(gone(ids.quote, pdf.filename)).toBe(true);
    // The picture inside the message stays.
    expect(gone(ids.quote, logo.filename)).toBe(false);
    expect(gone(ids.order, pdf.filename)).toBe(false);
    expect(row(ids.quote)?.html).not.toBeNull();
    // The order's email carried the same PDF.
    expect(stored()).toBe(3);
    expect((await call("GET", "/api/emails?type=quote")).json().items[0]).toMatchObject({
      attachmentCount: 1,
      attachmentsRemoved: true,
      attachmentSize: LOGO.length,
    });
    expect((await clean("attachments", 1, "type=order")).statusCode).toBe(200);
    expect(stored()).toBe(1);
    expect(quote()).toEqual(before);
  });

  it("deletes the message and the pictures inside it, and keeps the line and its files", async () => {
    const ids = await seed();
    expect((await clean("content", 1, "type=alert")).statusCode).toBe(200);
    expect(row(ids.alert)).toMatchObject({ html: null, text: null, contentSize: 0 });
    expect(row(ids.alert)?.contentRemovedAt).not.toBeNull();
    expect(gone(ids.alert, logo.filename)).toBe(true);
    // The quote's message shows the same logo.
    expect(stored()).toBe(3);
    expect(row(ids.quote)?.text).toBe("hello");
    expect((await stats()).cleanable.contents).toBe(3);

    expect((await clean("content", 1, "type=quote")).statusCode).toBe(200);
    expect(gone(ids.quote, pdf.filename)).toBe(false);
    expect(stored()).toBe(2);
    // Nothing left to delete in either.
    expect((await clean("content", 0, "type=alert,quote")).json()).toEqual({ cleaned: 0 });
  });

  it("deletes the filtered emails, and their files once no other uses them", async () => {
    const ids = await seed();
    expect((await clean("emails", 1, "type=order")).statusCode).toBe(200);
    expect(
      rows()
        .map((e) => nameOf(ids, e.id))
        .sort(),
    ).toEqual(["alert", "quote", "test"]);
    expect(attachmentsOf(ids.order)).toEqual([]);
    expect(stored()).toBe(2);
    expect((await clean("emails", 3)).statusCode).toBe(200);
    expect(rows()).toEqual([]);
    expect(stored()).toBe(0);
  });

  it("deletes nothing when another number matches than was confirmed", async () => {
    const ids = await seed();
    for (const action of ["emails", "content", "attachments"]) {
      const res = await clean(action, 1);
      expect(res.statusCode, action).toBe(409);
      expect(res.json().error.code).toBe("emails_changed");
    }
    expect(rows()).toHaveLength(4);
    expect(row(ids.alert)?.text).toBe("hello");
    expect(gone(ids.quote, pdf.filename)).toBe(false);
    expect(stored()).toBe(3);
  });

  it("logs the action and the count, never an address or a subject", async () => {
    await seed();
    await call("GET", "/api/emails?to=zoe@client.test&subject=Your");
    await clean("emails", 1, "to=zoe@client.test&subject=Your");
    const lines = logged.join("");
    expect(lines).toContain("sent emails cleaned");
    expect(lines).not.toContain("zoe");
    expect(lines).not.toContain("Your");
  });
});

describe("sending an email again", () => {
  it("sends the same message and files, and keeps it as a new email of the same quote", async () => {
    await smtpOn();
    const ids = await seed();
    const quote = () =>
      db.select().from(schema.quotes).where(eq(schema.quotes.id, ids.quoteId)).get();
    const before = quote();
    const res = await resend(ids.quote, { cc: ["books@acme.test"] });
    expect(res.statusCode, res.body).toBe(201);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      from: { name: "Acme", address: "app@acme.test" },
      to: ["new@client.test"],
      cc: ["books@acme.test"],
      subject: "Your quote",
      text: "hello",
      html: '<p>hello</p><img src="cid:company-logo">',
      attachments: [
        { filename: pdf.filename, content: PDF },
        { filename: logo.filename, content: LOGO, cid: "company-logo" },
      ],
    });
    expect(res.json()).toMatchObject({
      type: "quote",
      quoteId: ids.quoteId,
      itemLabel: "2026/001",
      userName: null,
      resentFromId: ids.quote,
      to: ["new@client.test"],
      attachmentCount: 1,
      attachmentSize: PDF.length + LOGO.length,
    });
    expect(row(res.json().id)).toMatchObject({ resentFromId: ids.quote, text: "hello" });
    expect(rows()).toHaveLength(5);
    expect(quote()).toEqual(before);
  });

  it("asks before leaving out deleted files", async () => {
    await smtpOn();
    const ids = await seed();
    await clean("attachments", 1, "type=quote");
    const refused = await resend(ids.quote);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe("email_attachments_removed");
    expect(sendMail).not.toHaveBeenCalled();
    const res = await resend(ids.quote, { withoutAttachments: true });
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json()).toMatchObject({ attachmentCount: 0, attachmentSize: LOGO.length });
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      attachments: [{ filename: logo.filename }],
    });
  });

  it("refuses without the message, without a mail server and when it refuses", async () => {
    const ids = await seed();
    const code = async (id: string) => {
      const res = await resend(id);
      return [res.statusCode, res.json().error.code];
    };
    expect(await code(ids.quote)).toEqual([409, "smtp_missing"]);
    await smtpOn();
    sendMail.mockImplementation(async () => {
      throw new Error("mailbox full");
    });
    expect(await code(ids.quote)).toEqual([502, "send_failed"]);
    await clean("content", 1, "type=quote");
    expect(await code(ids.quote)).toEqual([409, "email_content_removed"]);
    expect(rows()).toHaveLength(4);
    expect((await resend(ids.alert, { to: [] })).statusCode).toBe(400);
  });
});

describe("who reaches which emails", () => {
  const roles = async () => {
    const sign = async (name: string, settings: boolean, costs: string) =>
      (await signedIn(db, app, name, { "settings.emails": settings, costs } as never)).cookie;
    return {
      settings: await sign("settings", true, "none"),
      reader: await sign("reader", false, "read"),
      writer: await sign("writer", false, "write"),
      neither: await sign("neither", false, "none"),
      both: await sign("both", true, "read"),
    };
  };
  const setUp = async () => {
    await smtpOn();
    const ids = await seed();
    return { ids, as: await roles() };
  };
  const statusOf = async (url: string, cookie: string) =>
    (await call("GET", url, undefined, cookie)).statusCode;
  const fileUrl = (id: string, filename: string) =>
    `/api/emails/${id}/attachments/${fileOf(id, filename).id}`;

  it("shows each role its own emails, and the others as unknown", async () => {
    const { ids, as } = await setUp();
    expect(await list(ids, "", as.settings)).toEqual(["test", "alert"]);
    expect(await list(ids, "", as.reader)).toEqual(["order", "quote"]);
    expect(await list(ids, "", as.writer)).toEqual(["order", "quote"]);
    expect(await list(ids, "", as.both)).toEqual(["order", "quote", "test", "alert"]);
    expect(await list(ids, "type=quote", as.settings)).toEqual([]);

    expect(await stats("", as.settings)).toMatchObject({
      emails: 2,
      attachments: 0,
      cleanable: { emails: 2, contents: 2, attachments: 0 },
    });
    expect(await stats("", as.writer)).toMatchObject({
      emails: 2,
      attachments: 3,
      cleanable: { emails: 0, contents: 0, attachments: 0 },
    });

    expect(await statusOf(`/api/emails/${ids.quote}`, as.settings)).toBe(404);
    expect(await statusOf(`/api/emails/${ids.alert}`, as.settings)).toBe(200);
    expect(await statusOf(`/api/emails/${ids.alert}`, as.reader)).toBe(404);
    expect(await statusOf(`/api/emails/${ids.quote}`, as.reader)).toBe(200);
    expect(await statusOf(fileUrl(ids.quote, pdf.filename), as.settings)).toBe(404);
    expect(await statusOf(fileUrl(ids.quote, pdf.filename), as.reader)).toBe(200);
    expect(await statusOf(fileUrl(ids.alert, logo.filename), as.writer)).toBe(404);

    for (const url of [
      "/api/emails",
      "/api/emails/stats",
      `/api/emails/${ids.quote}`,
      fileUrl(ids.quote, pdf.filename),
    ])
      expect(await statusOf(url, as.neither), url).toBe(403);
    expect((await clean("emails", 0, "", as.neither)).statusCode).toBe(403);
    expect((await resend(ids.alert, {}, as.neither)).statusCode).toBe(403);
  });

  it("resends with Write for a quote, the Emails settings for an alert", async () => {
    const { ids, as } = await setUp();
    const status = async (id: string, cookie: string) => (await resend(id, {}, cookie)).statusCode;
    expect(await status(ids.quote, as.settings)).toBe(404);
    expect(await status(ids.quote, as.reader)).toBe(403);
    expect(await status(ids.quote, as.both)).toBe(403);
    expect(await status(ids.alert, as.writer)).toBe(404);
    expect(sendMail).not.toHaveBeenCalled();
    expect(await status(ids.alert, as.settings)).toBe(201);
    const res = await resend(ids.quote, {}, as.writer);
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json().userName).toBe("writer");
  });

  it("cleans with the Emails settings right, a quote's emails with Write too", async () => {
    const { ids, as } = await setUp();
    for (const cookie of [as.reader, as.writer])
      expect((await clean("emails", 0, "", cookie)).statusCode).toBe(403);
    // With Read, the quote's and the order's emails are seen but not cleaned.
    expect((await stats("", as.both)).cleanable.emails).toBe(2);
    expect((await clean("emails", 4, "", as.both)).statusCode).toBe(409);
    expect((await clean("emails", 2, "", as.both)).json()).toEqual({ cleaned: 2 });
    expect(
      rows()
        .map((e) => nameOf(ids, e.id))
        .sort(),
    ).toEqual(["order", "quote"]);
    expect(emailFilePath(dir, fileOf(ids.quote, logo.filename).sha256)).toSatisfy(existsSync);
  });
});

describe("the export as one file (6.7.0 Step 5)", () => {
  /** The zip as its entries, in the order the file has them. */
  const exported = async (cookie?: string) => {
    const res = await call("GET", "/api/emails/export", undefined, cookie);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.headers["content-type"]).toContain("application/zip");
    expect(res.headers["content-disposition"]).toBe('attachment; filename="emails.zip"');
    return unzip(res.rawPayload);
  };
  const entriesOf = (zip: Record<string, string>, prefix: string) =>
    Object.keys(zip).filter((n) => n.startsWith(prefix));
  /** One entry's text; a name the file doesn't have fails the test, not a type. */
  const textOf = (zip: Record<string, string>, name: string) => {
    const text = zip[name];
    if (text === undefined) throw new Error(`${name} isn't in the file`);
    return text;
  };
  /** The emails of the file, each parsed by the schema. */
  const emailsOf = (zip: Record<string, string>) =>
    Object.entries(zip)
      .filter(([name]) => name.startsWith("emails/"))
      .map(([, text]) => exportedEmailSchema.parse(JSON.parse(text)));
  const namesOf = (ids: Ids, zip: Record<string, string>) =>
    emailsOf(zip).map((e) => nameOf(ids, e.id));

  it("writes the manifest, every email oldest first, and each file once", async () => {
    const ids = await seed();
    const zip = await exported();
    expect(entriesOf(zip, "manifest")).toEqual(["manifest.json"]);
    const manifest = JSON.parse(textOf(zip, "manifest.json")) as { exportedAt: string };
    expect(manifest).toMatchObject({ app: "3d-maker-suite", kind: "emails", version: 1 });
    expect(manifest.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(namesOf(ids, zip)).toEqual(["alert", "test", "quote", "order"]);
    const [alert, , quote] = emailsOf(zip);
    expect(alert).toMatchObject({ type: "alert", userName: null, subject: "Spool low" });
    expect(alert?.attachments).toEqual([
      {
        filename: logo.filename,
        contentType: "image/png",
        cid: "company-logo",
        size: LOGO.length,
        sha256: fileOf(ids.alert, logo.filename).sha256,
        removedAt: null,
      },
    ]);
    // The message as it was sent, the picture still by its `cid:`.
    expect(alert?.html).toContain("cid:company-logo");
    expect(quote).toMatchObject({ type: "quote", itemLabel: "2026/001", cc: ["books@acme.test"] });
    // Each stored file once, named by its content: the logo and the PDF are in two emails each.
    const hashes = [...new Set(emailsOf(zip).flatMap((e) => e.attachments.map((a) => a.sha256)))];
    expect(hashes).toHaveLength(3);
    expect(entriesOf(zip, "files/").sort()).toEqual(hashes.map((h) => `files/${h}`).sort());
  });

  it("leaves out the files a clean took", async () => {
    const ids = await seed();
    // The two emails whose files go (their logos are pictures inside the message, kept).
    expect((await clean("attachments", 2)).json()).toEqual({ cleaned: 2 });
    const zip = await exported();
    expect(entriesOf(zip, "files/")).toEqual([`files/${fileOf(ids.alert, logo.filename).sha256}`]);
    expect(zip[`files/${fileOf(ids.quote, pdf.filename).sha256}`]).toBeUndefined();
    expect(gone(ids.quote, pdf.filename)).toBe(true);
    expect(gone(ids.order, sheet.filename)).toBe(true);
    expect(gone(ids.alert, logo.filename)).toBe(false);
    const quote = emailsOf(zip).find((e) => e.type === "quote");
    expect(quote?.attachments.find((a) => a.filename === pdf.filename)?.removedAt).not.toBeNull();
  });

  it("writes only the emails the person may read, and logs the count alone", async () => {
    const ids = await seed();
    const sign = (name: string, settings: boolean, costs: string) =>
      signedIn(db, app, name, { "settings.emails": settings, costs } as never);
    const mail = await sign("mail", true, "none");
    const costs = await sign("costs", false, "read");
    const both = await sign("both", true, "read");
    const neither = await sign("neither", false, "none");
    expect(namesOf(ids, await exported(mail.cookie))).toEqual(["alert", "test"]);
    expect(namesOf(ids, await exported(costs.cookie))).toEqual(["quote", "order"]);
    expect((await call("GET", "/api/emails/export", undefined, neither.cookie)).statusCode).toBe(
      403,
    );

    // The whole history for the one who sees it all, and nothing of it in the log.
    logged.length = 0;
    await exported(both.cookie);
    const log = logged.join("\n");
    expect(log).toContain('"count":4');
    for (const kept of ["me@acme.test", "zoe@client.test", "hidden@client.test", "Your quote"])
      expect(log, kept).not.toContain(kept);
  });
});
