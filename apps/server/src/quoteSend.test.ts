import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addDays, emailContentFromMarkdown, localDay, newEmailSection } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
// The document's words: their values don't matter here.
import { DOCUMENT_LABELS as LABELS } from "./testLabels.ts";
import { signedIn } from "./testRealDb.ts";
import { QUOTE_BODY } from "./testSeed.ts";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn(async (_m: object) => ({})) }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "quote-send-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
  sendMail.mockReset();
  sendMail.mockImplementation(async () => ({}));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const send = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });

const smtpOn = () =>
  send("PUT", "/api/alerts/channels/email", {
    enabled: true,
    config: { host: "smtp.example", port: "587", from: "quotes@acme.test" },
    secrets: {},
  });

/** A quote for a client with an email, two projects and its document made. */
async function readyQuote(extra: object = {}) {
  const a = (await send("POST", "/api/projects", { name: "Lamp" })).json();
  const b = (await send("POST", "/api/projects", { name: "Vase" })).json();
  const client = (
    await send("POST", "/api/clients", {
      name: "Zoë Client",
      mobile: "+351 900 000 001",
      email: "zoe@client.test",
      city: "Lisboa",
    })
  ).json();
  const q = (
    await send("POST", "/api/costs/quotes", {
      ...QUOTE_BODY,
      clientId: client.id,
      projectIds: [a.id, b.id],
      ...extra,
    })
  ).json();
  expect(
    (await send("POST", `/api/costs/quotes/${q.id}/document`, { labels: LABELS })).statusCode,
  ).toBe(200);
  return q.id as string;
}

const body = (over: object = {}) => ({
  to: ["zoe@client.test"],
  subject: "Your quote",
  content: emailContentFromMarkdown("Hello,\n\nHere it is."),
  ...over,
});
type Mail = {
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text: string;
  html: string;
  attachments: { filename: string; content: Buffer; contentType: string; cid?: string }[];
};
const mails = () => (sendMail.mock.calls as unknown as [Mail][]).map(([m]) => m);
const getQuote = async (id: string) => (await app.inject(`/api/costs/quotes/${id}`)).json();

describe("send a quote (6.4.0 Step 23)", () => {
  it("opens prefilled: the client's email, the quote's variables, the default template first", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const mine = (
      await send("POST", "/api/email-templates", {
        name: "Mine",
        type: "quote",
        subject: "{{quote.number}}",
        content: emailContentFromMarkdown("x"),
      })
    ).json().id;
    await send("POST", `/api/email-templates/${mine}/default`);
    const id = await readyQuote({ validUntil: "2027-01-31", clientReference: "PO-77" });
    const info = (await app.inject(`/api/costs/quotes/${id}/send`)).json();
    const year = new Date().getFullYear();
    expect(info).toMatchObject({ smtp: true, attachment: `${year}-001.pdf` });
    expect(info.templates.map((t: { id: string }) => t.id)).toEqual([mine, "builtin-quote"]);
    expect(info.vars).toMatchObject({
      "company.name": "Acme",
      "quote.number": `${year}/001`,
      "quote.clientReference": "PO-77",
      "client.name": "Zoë Client",
      "client.email": "zoe@client.test",
      "client.city": "Lisboa",
      "project.names": "Lamp and Vase",
      "user.name": "",
    });
    expect(info.vars["quote.validUntil"]).toMatch(/2027/);
  });

  it("fills each template's To, Cc and Bcc from the quote (6.5.0 Step 4)", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", { companyEmail: "desk@acme.test" });
    await send("POST", "/api/email-templates", {
      name: "Copies",
      type: "quote",
      subject: "s",
      content: emailContentFromMarkdown("b"),
      to: ["{{client.email}}", "books@acme.test"],
      cc: ["{{ company.email }}"],
      bcc: ["DESK@acme.test"],
    });
    const none = { to: [], cc: [], bcc: [] };
    const infoOf = async (id: string) =>
      (await app.inject(`/api/costs/quotes/${id}/send`)).json().templates;

    expect(await infoOf(await readyQuote())).toMatchObject([
      // The built-in one: the client, as before.
      { id: "builtin-quote", to: ["zoe@client.test"], cc: [], bcc: [], missing: none },
      {
        name: "Copies",
        to: ["zoe@client.test", "books@acme.test"],
        cc: ["desk@acme.test"],
        bcc: ["DESK@acme.test"],
        missing: none,
      },
    ]);

    // No client, so no address of theirs: left out and named.
    const alone = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json().id;
    expect(await infoOf(alone)).toMatchObject([
      { to: [], missing: { ...none, to: ["client.email"] } },
      { to: ["books@acme.test"], missing: { ...none, to: ["client.email"] } },
    ]);
  });

  it("Valid until without a date of its own: the validity days from the day its PDF was made", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", { quoteValidityDays: 10, dateFormat: "YYYY-MM-DD" });
    const id = await readyQuote();
    const made = localDay((await getQuote(id)).documentAt);
    const info = (await app.inject(`/api/costs/quotes/${id}/send`)).json();
    expect(info.vars["quote.validUntil"]).toBe(addDays(made, 10));
  });

  it("sends one email to every To, Cc and Bcc with the PDF attached, and logs it", async () => {
    await smtpOn();
    const id = await readyQuote();
    const res = await send(
      "POST",
      `/api/costs/quotes/${id}/send`,
      body({
        to: ["zoe@client.test", "boss@client.test"],
        cc: ["sales@acme.test"],
        bcc: ["archive@acme.test", "me@acme.test"],
        content: emailContentFromMarkdown("Hi **Zoë**,\n\nSam\nAcme"),
        templateId: "builtin-quote",
      }),
    );
    expect(res.statusCode, res.body).toBe(201);
    expect(mails()).toHaveLength(1);
    const m = mails()[0] as Mail;
    expect(m).toMatchObject({
      from: "quotes@acme.test",
      to: ["zoe@client.test", "boss@client.test"],
      cc: ["sales@acme.test"],
      bcc: ["archive@acme.test", "me@acme.test"],
      subject: "Your quote",
    });
    // The message's sections as the window sent them (6.5.0 Step 11), the name and the company on
    // two lines.
    expect(m.html).toMatch(/>Hi <strong>Zoë<\/strong>,<\/p><p [^>]+>Sam<br>Acme<\/p>/);
    expect(m.text).toBe("Hi Zoë,\n\nSam\nAcme");
    const year = new Date().getFullYear();
    expect(m.attachments).toHaveLength(1);
    expect(m.attachments[0]).toMatchObject({
      filename: `${year}-001.pdf`,
      contentType: "application/pdf",
    });
    expect(m.attachments[0]?.content.subarray(0, 5).toString()).toBe("%PDF-");

    const sent = res.json();
    expect(sent).toMatchObject({
      quoteId: id,
      userName: null,
      to: ["zoe@client.test", "boss@client.test"],
      cc: ["sales@acme.test"],
      bcc: ["archive@acme.test", "me@acme.test"],
      subject: "Your quote",
      templateName: "Quote",
    });
    expect((await getQuote(id)).sentAt).toBe(sent.sentAt);
    // What the page reads now: the history list, fixed to the quote (Step 27e).
    expect((await app.inject(`/api/emails?quoteId=${id}`)).json().items).toMatchObject([sent]);
  });

  it("attaches the company logo the message shows, by cid (6.5.0 Step 11)", async () => {
    await smtpOn();
    mkdirSync(join(dir, "photos"), { recursive: true });
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64",
    );
    writeFileSync(join(dir, "photos", "branding-company-logo.png"), png);
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const id = await readyQuote();
    const words = emailContentFromMarkdown("Hello");
    const content = { ...words, sections: [newEmailSection("image", "logo"), ...words.sections] };
    expect((await send("POST", `/api/costs/quotes/${id}/send`, body({ content }))).statusCode).toBe(
      201,
    );
    const m = mails()[0] as Mail;
    expect(m.html).toContain('src="cid:company-logo" alt="Acme" width="1" height="1"');
    expect(m.attachments.map((a) => [a.filename, a.contentType, a.cid])).toEqual([
      [expect.stringMatching(/\.pdf$/), "application/pdf", undefined],
      ["logo.png", "image/png", "company-logo"],
    ]);
    expect(m.attachments[1]?.content.equals(png)).toBe(true);
    // A message without it sends the PDF alone.
    await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect(mails()[1]?.attachments).toHaveLength(1);
  });

  it("refuses a message with a link that isn't safe", async () => {
    await smtpOn();
    const id = await readyQuote();
    const words = emailContentFromMarkdown("Hello");
    const content = {
      ...words,
      sections: [
        ...words.sections,
        { ...newEmailSection("button", "go"), label: "Go", href: "javascript:alert(1)" },
      ],
    };
    expect((await send("POST", `/api/costs/quotes/${id}/send`, body({ content }))).statusCode).toBe(
      400,
    );
    expect(mails()).toEqual([]);
  });

  it("refuses a wrong address, no To, or more than 20 recipients, and sends nothing", async () => {
    await smtpOn();
    const id = await readyQuote();
    const many = Array.from({ length: 21 }, (_, i) => `p${i}@x.test`);
    for (const over of [
      { to: ["zoe@client.test", "not-an-address"] },
      { cc: ["a@b"] },
      { to: [] },
      { to: many.slice(0, 10), cc: many.slice(10, 20), bcc: many.slice(20) },
    ])
      expect((await send("POST", `/api/costs/quotes/${id}/send`, body(over))).statusCode).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
    expect((await getQuote(id)).sentAt).toBeNull();
  });

  it("a refused send says why and logs nothing", async () => {
    await smtpOn();
    const id = await readyQuote();
    sendMail.mockRejectedValueOnce(new Error("550 Mailbox unavailable"));
    const res = await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toMatchObject({
      code: "send_failed",
      message: "550 Mailbox unavailable",
    });
    expect((await getQuote(id)).sentAt).toBeNull();
    expect(db.select().from(schema.emails).all()).toEqual([]);
  });

  it("without SMTP the window says so and nothing is sent", async () => {
    const id = await readyQuote();
    expect((await app.inject(`/api/costs/quotes/${id}/send`)).json().smtp).toBe(false);
    const res = await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("smtp_missing");
    // Switched off: the same.
    await send("PUT", "/api/alerts/channels/email", {
      enabled: false,
      config: { host: "smtp.example", port: "587", from: "quotes@acme.test" },
      secrets: {},
    });
    expect((await send("POST", `/api/costs/quotes/${id}/send`, body())).statusCode).toBe(409);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("changed since sent: the document is stale and must be made again first", async () => {
    await smtpOn();
    const id = await readyQuote();
    expect((await send("POST", `/api/costs/quotes/${id}/send`, body())).statusCode).toBe(201);
    await new Promise((r) => setTimeout(r, 5));
    await send("PATCH", `/api/costs/quotes/${id}`, { notes: "Changed" });
    const q = await getQuote(id);
    expect(q.updatedAt > q.sentAt).toBe(true);
    const stale = await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect(stale.statusCode).toBe(409);
    expect(stale.json().error.code).toBe("document_stale");

    await send("POST", `/api/costs/quotes/${id}/document`, { labels: LABELS });
    expect((await send("POST", `/api/costs/quotes/${id}/send`, body())).statusCode).toBe(201);
    const listed = (await app.inject(`/api/emails?quoteId=${id}`)).json().items;
    expect(listed).toHaveLength(2);
    expect(listed[0].sentAt > listed[1].sentAt).toBe(true);
  });

  it("no document yet: nothing to attach", async () => {
    await smtpOn();
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const res = await send("POST", `/api/costs/quotes/${q.id}/send`, body());
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("document_stale");
  });

  it("the list: a send makes the quote Sent, for the Status column", async () => {
    await smtpOn();
    const sentId = await readyQuote();
    const other = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    await send("POST", `/api/costs/quotes/${sentId}/send`, body());
    const ids = async (q: string) =>
      (await app.inject(`/api/costs/quotes?${q}`))
        .json()
        .items.map((x: { id: string; status: string }) => [x.id, x.status]);
    expect(await ids("status=sent")).toEqual([[sentId, "sent"]]);
    expect(await ids("status=open")).toEqual([[other.id, "open"]]);
    expect(await ids("sort=status")).toEqual([
      [other.id, "open"],
      [sentId, "sent"],
    ]);
  });

  it("logs who sent it; reading needs Quotes read, sending Quotes write", async () => {
    await smtpOn();
    const id = await readyQuote();
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    const writer = await signedIn(db, app, "writer", { costs: "write" });
    const as = (cookie: string, method: "GET" | "POST", url: string, payload?: object) =>
      app.inject({ method, url, payload, headers: { cookie } });
    expect((await as(reader.cookie, "GET", `/api/costs/quotes/${id}/send`)).statusCode).toBe(200);
    expect(
      (await as(reader.cookie, "POST", `/api/costs/quotes/${id}/send`, body())).statusCode,
    ).toBe(403);
    const info = (await as(writer.cookie, "GET", `/api/costs/quotes/${id}/send`)).json();
    expect(info.vars["user.name"]).toBe(writer.user.displayName);
    const res = await as(writer.cookie, "POST", `/api/costs/quotes/${id}/send`, body());
    expect(res.statusCode).toBe(201);
    expect(res.json().userName).toBe(writer.user.displayName);
    expect((await as(reader.cookie, "GET", `/api/emails?quoteId=${id}`)).json().items).toHaveLength(
      1,
    );
  });

  it("stays in the history when its quote is deleted, without the link (6.6.0 Step 27)", async () => {
    await smtpOn();
    const id = await readyQuote();
    await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect((await send("DELETE", `/api/costs/quotes/${id}`)).statusCode).toBe(204);
    expect(db.select().from(schema.emails).all()).toMatchObject([
      { type: "quote", quoteId: null, itemLabel: `${new Date().getFullYear()}/001` },
    ]);
  });

  it("the quotes export shows the last send, and an import leaves it out", async () => {
    await smtpOn();
    const id = await readyQuote();
    await send("POST", `/api/costs/quotes/${id}/send`, body({ to: ["a@x.test", "b@x.test"] }));
    const last = (
      await send("POST", `/api/costs/quotes/${id}/send`, body({ to: ["c@x.test"] }))
    ).json();
    const template = {
      labels: { sentAt: "Last sent", sentTo: "Last sent to" },
      sheets: { data: "Quotes", lists: "Lists", instructions: "Instructions" },
      instructions: [],
    };
    const rows = (await send("POST", "/api/import/quotes/export?format=json", template)).json();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ sentAt: last.sentAt, sentTo: "c@x.test", status: "sent" });
    const preview = await app.inject({
      method: "POST",
      url: `/api/import/quotes/preview?labels=${encodeURIComponent(JSON.stringify(template.labels))}`,
      payload: rows,
    });
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json().ignoredHeaders).toEqual([]);
    expect(preview.json().columns).not.toContain("sentAt");

    // Without its last email the date stays, and no older email's recipients stand in for it.
    db.delete(schema.emails).where(eq(schema.emails.id, last.id)).run();
    const [cleaned] = (
      await send("POST", "/api/import/quotes/export?format=json", template)
    ).json();
    expect(cleaned.sentAt).toBe(last.sentAt);
    expect(cleaned.sentTo ?? null).toBeNull();
    expect((await getQuote(id)).sentAt).toBe(last.sentAt);
  });
});

describe("sender name (6.5.0 Step 3)", () => {
  const smtp = (config: Record<string, string> = {}) =>
    send("PUT", "/api/alerts/channels/email", {
      enabled: true,
      config: { host: "smtp.example", port: "587", from: "quotes@acme.test", ...config },
      secrets: {},
    });
  const quoteTemplate = async (senderName: string) =>
    (
      await send("POST", "/api/email-templates", {
        name: `Named ${senderName}`,
        type: "quote",
        subject: "s",
        content: emailContentFromMarkdown("b"),
        senderName,
      })
    ).json().id as string;
  const post = (id: string, over: object = {}) =>
    send("POST", `/api/costs/quotes/${id}/send`, body(over));
  const info = async (id: string) => (await app.inject(`/api/costs/quotes/${id}/send`)).json();
  const lastFrom = () => mails().at(-1)?.from;
  const logged = () =>
    db
      .select({ n: schema.emails.fromName, a: schema.emails.fromAddress })
      .from(schema.emails)
      .all();

  it("the window opens with the default sender and each template's name", async () => {
    await smtp({ fromName: "{{company.name}} Quotes" });
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const named = await quoteTemplate("Sales desk");
    const appNamed = await quoteTemplate("{{app.name}} Quotes");
    const empty = await quoteTemplate("");
    const id = await readyQuote();
    const i = await info(id);
    expect(i.from).toEqual({ name: "Acme Quotes", address: "quotes@acme.test" });
    const names = Object.fromEntries(
      i.templates.map((t: { id: string; senderName: string }) => [t.id, t.senderName]),
    );
    expect(names).toMatchObject({
      [named]: "Sales desk",
      [appNamed]: "3D Maker Suite Quotes",
      [empty]: "",
      "builtin-quote": "",
    });
  });

  it("without SMTP the window has no sender address", async () => {
    const id = await readyQuote();
    expect((await info(id)).from).toEqual({ name: "", address: "" });
  });

  it("sends from the template's name, else the default, else the address alone, and logs it", async () => {
    await smtp();
    const named = await quoteTemplate("Sales desk");
    const id = await readyQuote();

    // No name anywhere: the bare address, as before.
    expect((await post(id, { templateId: "builtin-quote" })).json()).toMatchObject({
      fromName: "",
      fromAddress: "quotes@acme.test",
    });
    expect(lastFrom()).toBe("quotes@acme.test");

    // The template's name.
    expect((await post(id, { templateId: named })).statusCode).toBe(201);
    expect(lastFrom()).toEqual({ name: "Sales desk", address: "quotes@acme.test" });

    // The default, once there is one; a template without a name uses it.
    await smtp({ fromName: "BEKKAS" });
    await post(id, { templateId: "builtin-quote" });
    expect(lastFrom()).toEqual({ name: "BEKKAS", address: "quotes@acme.test" });
    await post(id, { templateId: named });
    expect(lastFrom()).toEqual({ name: "Sales desk", address: "quotes@acme.test" });

    expect(logged()).toEqual([
      { n: "", a: "quotes@acme.test" },
      { n: "Sales desk", a: "quotes@acme.test" },
      { n: "BEKKAS", a: "quotes@acme.test" },
      { n: "Sales desk", a: "quotes@acme.test" },
    ]);
    expect(
      (await app.inject(`/api/emails?quoteId=${id}`))
        .json()
        .items.map((s: { fromName: string }) => s.fromName),
    ).toHaveLength(4);
  });

  it("the window's name wins for that send only, even an empty one, and the template keeps its own", async () => {
    await smtp({ fromName: "BEKKAS" });
    const named = await quoteTemplate("Sales desk");
    const id = await readyQuote();

    await post(id, { templateId: named, senderName: "Zoë's desk" });
    expect(lastFrom()).toEqual({ name: "Zoë's desk", address: "quotes@acme.test" });
    await post(id, { templateId: named, senderName: "{{company.name}} Team" });
    expect(lastFrom()).toEqual({ name: "Team", address: "quotes@acme.test" });
    await post(id, { templateId: named, senderName: "{{app.name}} Team" });
    expect(lastFrom()).toEqual({ name: "3D Maker Suite Team", address: "quotes@acme.test" });
    // Empty = the address alone, not the template's or the default.
    await post(id, { templateId: named, senderName: "" });
    expect(lastFrom()).toBe("quotes@acme.test");
    expect(logged().at(-1)).toEqual({ n: "", a: "quotes@acme.test" });

    expect((await send("GET", `/api/email-templates/${named}`)).json().senderName).toBe(
      "Sales desk",
    );
    await post(id, { templateId: named });
    expect(lastFrom()).toEqual({ name: "Sales desk", address: "quotes@acme.test" });
  });

  it("refuses a name with a line break, too long, or another variable, and sends nothing", async () => {
    await smtp();
    const id = await readyQuote();
    for (const senderName of ["a\r\nBcc: x@y.test", "x".repeat(101), "{{client.name}}"])
      expect((await post(id, { senderName })).statusCode, senderName).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
