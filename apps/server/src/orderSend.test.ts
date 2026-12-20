import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emailContentFromMarkdown } from "@3d-maker-suite/core";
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
  dir = mkdtempSync(join(tmpdir(), "order-send-"));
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
    config: { host: "smtp.example", port: "587", from: "orders@acme.test" },
    secrets: {},
  });

/** Two projects, a client with an email, a quote of them, and an order of the same, linked to it. */
async function readyOrder(status = "accepted") {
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
      clientReference: "PO-77",
    })
  ).json();
  const o = (
    await send("POST", "/api/orders", {
      projectIds: [a.id, b.id],
      price: 5000,
      clientId: client.id,
      quoteId: q.id,
      status,
    })
  ).json();
  return o.id as string;
}

const body = (over: object = {}) => ({
  to: ["zoe@client.test"],
  subject: "Your order",
  content: emailContentFromMarkdown("Hello,\n\nHere it is."),
  ...over,
});
type Mail = {
  from: string;
  to: string[];
  subject: string;
  attachments?: { filename: string; content: Buffer; contentType: string; cid?: string }[];
};
const mails = () => (sendMail.mock.calls as unknown as [Mail][]).map(([m]) => m);

describe("send an order's email (6.6.0 Step 28b)", () => {
  it("opens prefilled: the order's variables, the status's templates, the client first", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const mine = (
      await send("POST", "/api/email-templates", {
        name: "Mine",
        type: "order_accepted",
        subject: "{{order.number}}",
        content: emailContentFromMarkdown("x"),
      })
    ).json().id;
    await send("POST", `/api/email-templates/${mine}/default`);
    const id = await readyOrder();
    const info = (await app.inject(`/api/orders/${id}/send?status=accepted`)).json();
    const year = new Date().getFullYear();
    expect(info.smtp).toBe(true);
    // The status's own templates, the default first, then the generic `order` ones.
    expect(info.templates.map((t: { id: string }) => t.id)).toEqual([
      mine,
      "builtin-order_accepted",
      "builtin-order",
    ]);
    expect(info.templates[1]).toMatchObject({ to: ["zoe@client.test"], missing: { to: [] } });
    expect(info.vars).toMatchObject({
      "company.name": "Acme",
      "order.number": "001",
      "order.status": "accepted",
      "order.price": "€50.00",
      "quote.number": `${year}/001`,
      "quote.clientReference": "PO-77",
      "client.name": "Zoë Client",
      "client.email": "zoe@client.test",
      "client.city": "Lisboa",
      "project.names": "Lamp and Vase",
      "user.name": "",
    });
    // Without a status, the order's own.
    const own = (await app.inject(`/api/orders/${id}/send`)).json();
    expect(own.vars["order.status"]).toBe("accepted");
    // Another status: the variable names the status the email is about.
    const done = (await app.inject(`/api/orders/${id}/send?status=done`)).json();
    expect(done.vars["order.status"]).toBe("done");
    expect(done.templates.map((t: { id: string }) => t.id)).toEqual([
      "builtin-order_done",
      "builtin-order",
    ]);
  });

  it("a generic `order` template sent for a status with its own type keeps its name", async () => {
    await smtpOn();
    const id = await readyOrder();
    const res = await send(
      "POST",
      `/api/orders/${id}/send`,
      body({ status: "accepted", templateId: "builtin-order" }),
    );
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json()).toMatchObject({
      orderStatus: "accepted",
      templateName: "Order, other status",
    });
  });

  it("a status without its own type offers the `order` templates only, as stored", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", {
      orderStatuses: ["accepted", "in_progress", "done", "canceled", "shipped"],
    });
    const id = await readyOrder("shipped");
    const info = (await app.inject(`/api/orders/${id}/send?status=shipped`)).json();
    expect(info.templates.map((t: { id: string }) => t.id)).toEqual(["builtin-order"]);
    expect(info.vars).toMatchObject({ "order.status": "shipped", "order.number": "001" });
  });

  it("an order without a client or a quote: those variables are empty", async () => {
    await smtpOn();
    const a = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    const id = (await send("POST", "/api/orders", { projectIds: [a.id], price: 5000 })).json().id;
    const info = (await app.inject(`/api/orders/${id}/send?status=accepted`)).json();
    expect(info.vars).toMatchObject({
      "order.number": "001",
      "client.name": "",
      "client.email": "",
      "quote.number": "",
      "quote.clientReference": "",
      "project.names": "Lamp",
    });
    // The built-in's To has no client address: left out and named.
    expect(info.templates[0]).toMatchObject({ to: [], missing: { to: ["client.email"] } });
  });

  it("sends one email, keeps it in the history, and changes nothing on the order", async () => {
    await smtpOn();
    const id = await readyOrder();
    const before = (await send("GET", `/api/orders/${id}`)).json();
    const res = await send(
      "POST",
      `/api/orders/${id}/send`,
      body({ status: "accepted", templateId: "builtin-order_accepted" }),
    );
    expect(res.statusCode, res.body).toBe(201);
    expect(mails()).toHaveLength(1);
    const m = mails()[0] as Mail;
    expect(m).toMatchObject({
      from: "orders@acme.test",
      to: ["zoe@client.test"],
      subject: "Your order",
    });
    expect(m.attachments ?? []).toHaveLength(0);

    const sent = res.json();
    expect(sent).toMatchObject({
      type: "order",
      orderId: id,
      itemLabel: "001",
      orderStatus: "accepted",
      userName: null,
      templateName: "Order accepted",
      hasContent: true,
    });
    // What the page reads now: the history list, fixed to the order (Step 27e).
    expect((await app.inject(`/api/emails?orderId=${id}`)).json().items).toMatchObject([sent]);
    const after = (await send("GET", `/api/orders/${id}`)).json();
    expect(after).toMatchObject({
      status: before.status,
      number: before.number,
      price: before.price,
    });
  });

  it("without SMTP the window says so and nothing is sent", async () => {
    const id = await readyOrder();
    expect((await app.inject(`/api/orders/${id}/send?status=accepted`)).json().smtp).toBe(false);
    const res = await send("POST", `/api/orders/${id}/send`, body({ status: "accepted" }));
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("smtp_missing");
    expect(sendMail).not.toHaveBeenCalled();
    expect(db.select().from(schema.emails).all()).toEqual([]);
  });

  it("a refused send says why and logs nothing", async () => {
    await smtpOn();
    const id = await readyOrder();
    sendMail.mockRejectedValueOnce(new Error("550 Mailbox unavailable"));
    const res = await send("POST", `/api/orders/${id}/send`, body({ status: "accepted" }));
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toMatchObject({
      code: "send_failed",
      message: "550 Mailbox unavailable",
    });
    expect(db.select().from(schema.emails).all()).toEqual([]);
  });

  it("an unknown status is refused; the order's own is sent even out of the list", async () => {
    await smtpOn();
    await send("PATCH", "/api/preferences", {
      orderStatuses: ["accepted", "in_progress", "done", "canceled", "shipped"],
    });
    const id = await readyOrder("shipped");
    // Out of the list again: the order's own status is still sendable.
    await send("PATCH", "/api/preferences", {
      orderStatuses: ["accepted", "in_progress", "done", "canceled"],
    });
    expect(
      (await send("POST", `/api/orders/${id}/send`, body({ status: "nope" }))).statusCode,
    ).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
    expect(
      (await send("POST", `/api/orders/${id}/send`, body({ status: "shipped" }))).statusCode,
    ).toBe(201);
    expect(db.select().from(schema.emails).all()).toMatchObject([
      { type: "order", orderId: id, orderStatus: "shipped" },
    ]);
  });

  it("logs who sent it; reading needs Orders read, sending Orders write", async () => {
    await smtpOn();
    const id = await readyOrder();
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    const writer = await signedIn(db, app, "writer", { costs: "write" });
    const as = (cookie: string, method: "GET" | "POST", url: string, payload?: object) =>
      app.inject({ method, url, payload, headers: { cookie } });
    expect(
      (await as(reader.cookie, "GET", `/api/orders/${id}/send?status=accepted`)).statusCode,
    ).toBe(200);
    expect(
      (await as(reader.cookie, "POST", `/api/orders/${id}/send`, body({ status: "accepted" })))
        .statusCode,
    ).toBe(403);
    const res = await as(
      writer.cookie,
      "POST",
      `/api/orders/${id}/send`,
      body({ status: "accepted" }),
    );
    expect(res.statusCode).toBe(201);
    expect(res.json().userName).toBe(writer.user.displayName);
    expect((await as(reader.cookie, "GET", `/api/emails?orderId=${id}`)).json().items).toHaveLength(
      1,
    );
  });
});
