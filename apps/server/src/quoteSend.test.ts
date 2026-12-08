import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addDays, localDay, type QuoteDocumentLabels } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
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

// The document's words: their values don't matter here.
const LABELS = Object.fromEntries(
  [
    "number",
    "date",
    "validUntil",
    "clientDetails",
    "clientVat",
    "email",
    "phone",
    "description",
    "quantity",
    "unitPrice",
    "tax",
    "amount",
    "production",
    "uploadedFiles",
    "labor",
    "hours",
    "subtotal",
    "discountProduction",
    "discountLabour",
    "discountPercent",
    "net",
    "taxLine",
    "taxIncluded",
    "total",
    "notes",
    "page",
  ].map((k) => [k, k]),
) as QuoteDocumentLabels;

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
  body: "Hello,\n\nHere it is.",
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
  attachments: { filename: string; content: Buffer; contentType: string }[];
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
        body: "x",
      })
    ).json().id;
    await send("POST", `/api/email-templates/${mine}/default`);
    const id = await readyQuote({ validUntil: "2027-01-31" });
    const info = (await app.inject(`/api/costs/quotes/${id}/send`)).json();
    const year = new Date().getFullYear();
    expect(info).toMatchObject({
      smtp: true,
      to: ["zoe@client.test"],
      attachment: `${year}-001.pdf`,
    });
    expect(info.templates.map((t: { id: string }) => t.id)).toEqual([mine, "builtin-quote"]);
    expect(info.vars).toMatchObject({
      "company.name": "Acme",
      "quote.number": `${year}/001`,
      "client.name": "Zoë Client",
      "client.email": "zoe@client.test",
      "client.city": "Lisboa",
      "project.names": "Lamp and Vase",
      "user.name": "",
    });
    expect(info.vars["quote.validUntil"]).toMatch(/2027/);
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
        body: "Hi **Zoë**,\n\nSam  \nAcme",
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
    // The two trailing spaces the window puts after a name keep it on its own line.
    expect(m.html).toBe("<p>Hi <strong>Zoë</strong>,</p>\n<p>Sam<br />\nAcme</p>");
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
    expect((await app.inject(`/api/costs/quotes/${id}/sends`)).json()).toEqual([sent]);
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
    expect(db.select().from(schema.quoteSends).all()).toEqual([]);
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
    const sends = (await app.inject(`/api/costs/quotes/${id}/sends`)).json();
    expect(sends).toHaveLength(2);
    expect(sends[0].sentAt > sends[1].sentAt).toBe(true);
  });

  it("no document yet: nothing to attach", async () => {
    await smtpOn();
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const res = await send("POST", `/api/costs/quotes/${q.id}/send`, body());
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("document_stale");
  });

  it("the list: a Sent column, sorted and filtered", async () => {
    await smtpOn();
    const sentId = await readyQuote();
    const other = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    await send("POST", `/api/costs/quotes/${sentId}/send`, body());
    const ids = async (q: string) =>
      (await app.inject(`/api/costs/quotes?${q}`))
        .json()
        .items.map((x: { id: string; sentAt: string | null }) => [x.id, !!x.sentAt]);
    expect(await ids("sent=sent")).toEqual([[sentId, true]]);
    expect(await ids("sent=notSent")).toEqual([[other.id, false]]);
    expect(await ids("sort=sent")).toEqual([
      [other.id, false],
      [sentId, true],
    ]);
    expect(await ids("sort=-sent")).toEqual([
      [sentId, true],
      [other.id, false],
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
    expect((await as(reader.cookie, "GET", `/api/costs/quotes/${id}/sends`)).json()).toHaveLength(
      1,
    );
  });

  it("goes with its quote", async () => {
    await smtpOn();
    const id = await readyQuote();
    await send("POST", `/api/costs/quotes/${id}/send`, body());
    expect((await send("DELETE", `/api/costs/quotes/${id}`)).statusCode).toBe(204);
    expect(db.select().from(schema.quoteSends).all()).toEqual([]);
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
    expect(rows[0]).toMatchObject({ sentAt: last.sentAt, sentTo: "c@x.test" });
    const preview = await app.inject({
      method: "POST",
      url: `/api/import/quotes/preview?labels=${encodeURIComponent(JSON.stringify(template.labels))}`,
      payload: rows,
    });
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json().ignoredHeaders).toEqual([]);
    expect(preview.json().columns).not.toContain("sentAt");
  });
});
