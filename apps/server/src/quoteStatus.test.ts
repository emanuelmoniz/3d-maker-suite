import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addDays, emailContentFromMarkdown, localDay } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import { expireQuotes } from "./lib/quotes.ts";
import { DOCUMENT_LABELS as LABELS } from "./testLabels.ts";
import { QUOTE_BODY } from "./testSeed.ts";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn(async (_m: object) => ({})) }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "quote-status-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const send = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const today = localDay(new Date().toISOString());
const yesterday = addDays(today, -1);
const tomorrow = addDays(today, 1);

const STALE_AT = "2020-01-01T12:00:00.000Z";

describe("quote status (6.5.0 Step 6c)", () => {
  const quote = async (extra: object = {}) =>
    (await send("POST", "/api/costs/quotes", { ...QUOTE_BODY, ...extra })).json();
  const statusOf = async (id: string) =>
    (await send("GET", `/api/costs/quotes/${id}`)).json().status;
  const list = async (query = "") =>
    (await send("GET", `/api/costs/quotes${query}`)).json() as {
      items: { id: string; status: string; number: number }[];
      total: number;
    };

  const enableMail = async () => {
    const res = await send("PUT", "/api/alerts/channels/email", {
      enabled: true,
      config: { host: "smtp.example", port: "587", from: "quotes@acme.test" },
      secrets: {},
    });
    expect(res.statusCode).toBe(200);
  };
  const deliver = async (id: string) => {
    const doc = await send("POST", `/api/costs/quotes/${id}/document`, { labels: LABELS });
    expect(doc.statusCode).toBe(200);
    const res = await send("POST", `/api/costs/quotes/${id}/send`, {
      to: ["zoe@client.test"],
      subject: "Your quote",
      content: emailContentFromMarkdown("Hello"),
    });
    expect(res.statusCode, res.body).toBe(201);
  };
  const createOrder = async (quoteId: string) => {
    const project = (await send("POST", "/api/projects", { name: `P ${quoteId}` })).json();
    return send("POST", "/api/orders", { projectIds: [project.id], price: 1, quoteId });
  };
  const age = (id: string, extra: object = {}) =>
    db
      .update(schema.quotes)
      .set({ validUntil: yesterday, statusAt: STALE_AT, ...extra })
      .where(eq(schema.quotes.id, id))
      .run();

  it("starts open, expired past its date, or as given; refuses an unknown status", async () => {
    expect((await quote()).status).toBe("open");
    expect((await quote({ validUntil: yesterday })).status).toBe("expired");
    expect((await quote({ status: "canceled" })).status).toBe("canceled");
    const bad = await send("POST", "/api/costs/quotes", { ...QUOTE_BODY, status: "notSent" });
    expect(bad.statusCode).toBe(400);
  });

  it("a send moves open to sent and leaves accepted alone", async () => {
    await enableMail();
    const open = await quote();
    await deliver(open.id);
    expect(await statusOf(open.id)).toBe("sent");

    const accepted = await quote();
    await send("PATCH", `/api/costs/quotes/${accepted.id}`, { status: "accepted" });
    await deliver(accepted.id);
    expect(await statusOf(accepted.id)).toBe("accepted");
  });

  it("an order made from a quote accepts it, unless canceled", async () => {
    const first = await quote();
    const order = await createOrder(first.id);
    expect(order.statusCode, order.body).toBe(201);
    expect(await statusOf(first.id)).toBe("accepted");

    const canceled = await quote({ status: "canceled" });
    expect((await createOrder(canceled.id)).statusCode).toBe(201);
    expect(await statusOf(canceled.id)).toBe("canceled");

    const second = await quote();
    const relink = await send("PATCH", `/api/orders/${order.json().id}`, { quoteId: second.id });
    expect(relink.statusCode).toBe(200);
    expect(await statusOf(second.id)).toBe("accepted");
    // Unlinked: the first quote keeps its status.
    expect(await statusOf(first.id)).toBe("accepted");
  });

  it("the job expires only open and sent quotes past their date", async () => {
    const fresh = async () => (await quote({ validUntil: tomorrow })).id as string;
    const [open, sent, accepted, canceled, endless] = [
      await fresh(),
      await fresh(),
      await fresh(),
      await fresh(),
      await fresh(),
    ];
    await send("PATCH", `/api/costs/quotes/${accepted}`, { status: "accepted" });
    await send("PATCH", `/api/costs/quotes/${canceled}`, { status: "canceled" });
    age(open);
    age(sent, { status: "sent" });
    age(accepted);
    age(canceled);
    age(endless, { validUntil: null });

    expect(expireQuotes(db, today)).toBe(2);
    expect(await statusOf(open)).toBe("expired");
    expect(await statusOf(sent)).toBe("expired");
    expect(await statusOf(accepted)).toBe("accepted");
    expect(await statusOf(canceled)).toBe("canceled");
    expect(await statusOf(endless)).toBe("open");
    // Nothing left to expire.
    expect(expireQuotes(db, today)).toBe(0);
  });

  it("the job leaves a status set by hand after the date alone", async () => {
    const held = await quote({ validUntil: yesterday, status: "open" });
    expect(held.status).toBe("open");
    expect(expireQuotes(db, today)).toBe(0);
    expect(await statusOf(held.id)).toBe("open");
  });

  it("a new Valid until moves the status", async () => {
    const past = await quote({ validUntil: yesterday });
    const revived = await send("PATCH", `/api/costs/quotes/${past.id}`, { validUntil: tomorrow });
    expect(revived.json().status).toBe("open");

    await enableMail();
    const live = await quote({ validUntil: tomorrow });
    await deliver(live.id);
    await send("PATCH", `/api/costs/quotes/${live.id}`, { validUntil: yesterday });
    expect(await statusOf(live.id)).toBe("expired");
    await send("PATCH", `/api/costs/quotes/${live.id}`, { validUntil: tomorrow });
    expect(await statusOf(live.id)).toBe("sent");

    const won = await quote({ status: "accepted" });
    await send("PATCH", `/api/costs/quotes/${won.id}`, { validUntil: yesterday });
    expect(await statusOf(won.id)).toBe("accepted");
  });

  it("a status set by hand wins over a past date in the same save", async () => {
    const live = await quote({ validUntil: tomorrow });
    const patched = await send("PATCH", `/api/costs/quotes/${live.id}`, {
      status: "open",
      validUntil: yesterday,
    });
    expect(patched.json().status).toBe("open");
  });

  it("a status change alone leaves updatedAt, so the document stays fresh", async () => {
    const live = await quote();
    await new Promise((resolve) => setTimeout(resolve, 10));
    const patched = await send("PATCH", `/api/costs/quotes/${live.id}`, { status: "canceled" });
    expect(patched.json().status).toBe("canceled");
    expect(patched.json().statusAt).not.toBeNull();
    expect(patched.json().updatedAt).toBe(live.updatedAt);
  });

  it("the list filters and sorts by status", async () => {
    const open = await quote();
    const canceled = await quote();
    await send("PATCH", `/api/costs/quotes/${canceled.id}`, { status: "canceled" });
    const expired = await quote({ validUntil: yesterday });
    const ids = async (q: string) => (await list(q)).items.map((row) => row.id);

    expect(await ids("?status=canceled")).toEqual([canceled.id]);
    expect(await ids("?status=open,expired&sort=name")).toEqual([open.id, expired.id]);
    expect(await ids("?sort=status")).toEqual([open.id, canceled.id, expired.id]);
    expect(await ids("?sort=-status")).toEqual([expired.id, canceled.id, open.id]);
  });

  it("an import takes the status, or works it out; an imported order accepts its quote", async () => {
    const labels = { status: "Status", unitCost: "Unit cost", validUntil: "Valid until" };
    const importRows = async (entity: string, rows: object[]) => {
      const preview = await app.inject({
        method: "POST",
        url: `/api/import/${entity}/preview?labels=${encodeURIComponent(JSON.stringify(labels))}`,
        payload: rows,
      });
      expect(preview.statusCode, preview.body).toBe(200);
      const p = preview.json();
      const done = await app.inject({
        method: "POST",
        url: `/api/import/${entity}/apply`,
        payload: {
          uploadId: p.uploadId,
          policy: "overwrite",
          decisions: p.rows.map((r: { row: number }) => ({ row: r.row, action: "create" })),
        },
      });
      expect(done.statusCode, done.body).toBe(200);
    };
    await importRows("quotes", [
      { unitCost: 10, status: "Accepted" },
      { unitCost: 10, validUntil: yesterday },
      { unitCost: 10 },
    ]);
    expect((await list("?sort=name")).items.map((q) => q.status)).toEqual([
      "accepted",
      "expired",
      "open",
    ]);

    const target = (await list("?sort=-name")).items[0] as { id: string; number: number };
    const project = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    await importRows("orders", [
      { quote: `${new Date().getFullYear()}/00${target.number}`, project: project.name, price: 1 },
    ]);
    expect(await statusOf(target.id)).toBe("accepted");
  });
});
