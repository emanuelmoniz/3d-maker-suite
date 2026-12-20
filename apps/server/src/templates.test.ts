import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  type DocumentTemplate,
  emailContentFromMarkdown,
  LEGACY_BUILT_IN_EMAILS,
  sectionsFromLegacy,
  TEMPLATES_MAX,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import {
  ensureBuiltInTemplates,
  upgradeDocumentTemplates,
  upgradeEmailTemplates,
} from "./lib/templates.ts";
import { LEGACY_BUILT_IN } from "./testDocumentGolden.ts";
import { signedIn } from "./testRealDb.ts";

// Templates in their own tables (6.5.0 Step 2, ADR-0025): the built-ins are there from the start,
// each type keeps one default, and a built-in can be reset but never removed.

const DOCS = "/api/document-templates";
const MAIL = "/api/email-templates";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db);
});

const req = (
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  payload?: object,
  cookie?: string,
) => app.inject({ method, url, payload, ...(cookie && { headers: { cookie } }) });
const codeOf = (res: { statusCode: number; json: () => { error: { code: string } } }) => [
  res.statusCode,
  res.json().error.code,
];

const QUOTE = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
/** The shipped document template's fields, without the id and default the server keeps. */
const documentInput = (over: Partial<DocumentTemplate> = {}) => {
  const { id: _, isDefault: __, ...fields } = QUOTE;
  return { ...fields, ...over };
};
const emailInput = (over: object = {}) => ({
  name: "Named",
  type: "test",
  subject: "Subject",
  content: emailContentFromMarkdown("Body with {{app.name}}"),
  ...over,
});
const shippedMail = (id: string) => BUILT_IN_EMAIL_TEMPLATES.en.find((b) => b.id === id);

type Listed = { id: string; type: string; isDefault: boolean };
/** The ids of the defaults of `type`. */
const defaultsOf = (list: Listed[], type: string) =>
  list.filter((t) => t.type === type && t.isDefault).map((t) => t.id);

describe("document and email templates (6.5.0 Step 2)", () => {
  it("start with the built-ins, each the default of its type", async () => {
    const docs = (await req("GET", DOCS)).json();
    expect(docs).toEqual([
      { ...QUOTE, builtIn: true, createdAt: expect.any(String), updatedAt: expect.any(String) },
    ]);
    const mails = (await req("GET", MAIL)).json();
    expect(mails).toHaveLength(BUILT_IN_EMAIL_TEMPLATES.en.length);
    for (const shipped of BUILT_IN_EMAIL_TEMPLATES.en)
      expect(mails).toContainEqual({
        ...shipped,
        builtIn: true,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
  });

  it("a database without the five order built-ins gets them at start, and a second start adds nothing (6.6.0 Step 28)", async () => {
    const { emailTemplates } = schema;
    const orderIds = [
      "order_accepted",
      "order_in_progress",
      "order_done",
      "order_canceled",
      "order",
    ].map((type) => `builtin-${type}`);
    db.delete(emailTemplates).where(inArray(emailTemplates.id, orderIds)).run();
    expect((await req("GET", MAIL)).json()).toHaveLength(3);
    ensureBuiltInTemplates(db);
    expect((await req("GET", MAIL)).json()).toHaveLength(BUILT_IN_EMAIL_TEMPLATES.en.length);
    // A second start adds nothing and leaves an edited one alone.
    await req("PATCH", `${MAIL}/builtin-order_done`, { name: "Done, renamed" });
    ensureBuiltInTemplates(db);
    const list = (await req("GET", MAIL)).json();
    expect(list).toHaveLength(BUILT_IN_EMAIL_TEMPLATES.en.length);
    expect(list.find((t: Listed) => t.id === "builtin-order_done")).toMatchObject({
      name: "Done, renamed",
    });
    expect(defaultsOf(list, "order_done")).toEqual(["builtin-order_done"]);
  });

  it("create one; a change writes only the fields it was sent", async () => {
    const created = await req("POST", DOCS, documentInput({ name: "Colour", format: "LETTER" }));
    expect(created.statusCode).toBe(201);
    const made = created.json();
    expect(made).toMatchObject({ name: "Colour", isDefault: false, builtIn: false });
    expect(made.id).not.toBe(QUOTE.id);

    const patched = (await req("PATCH", `${DOCS}/${made.id}`, { name: "Offer" })).json();
    expect(patched).toEqual({ ...made, name: "Offer", updatedAt: expect.any(String) });
  });

  it("make default: one default per type", async () => {
    const made = (await req("POST", DOCS, documentInput({ name: "Second" }))).json();
    const res = await req("POST", `${DOCS}/${made.id}/default`);
    expect(res.json()).toMatchObject({ id: made.id, isDefault: true });
    expect(defaultsOf((await req("GET", DOCS)).json(), "quote")).toEqual([made.id]);
  });

  it("removing the default gives the default back to the built-in", async () => {
    const made = (await req("POST", DOCS, documentInput({ name: "Temp" }))).json();
    await req("POST", `${DOCS}/${made.id}/default`);
    expect((await req("DELETE", `${DOCS}/${made.id}`)).statusCode).toBe(204);
    const list = (await req("GET", DOCS)).json();
    expect(list.map((t: Listed) => t.id)).toEqual([QUOTE.id]);
    expect(defaultsOf(list, "quote")).toEqual([QUOTE.id]);
  });

  it("a built-in can't be removed and keeps its type", async () => {
    expect(codeOf(await req("DELETE", `${DOCS}/${QUOTE.id}`))).toEqual([409, "template_builtin"]);
    expect(codeOf(await req("PATCH", `${MAIL}/builtin-alert`, { type: "quote" }))).toEqual([
      409,
      "template_builtin",
    ]);
    expect((await req("GET", MAIL)).json()).toHaveLength(BUILT_IN_EMAIL_TEMPLATES.en.length);
  });

  it("reset puts a built-in back as shipped and keeps whether it is the default", async () => {
    await req("PATCH", `${MAIL}/builtin-test`, { name: "Ping", subject: "Pong" });
    const other = (await req("POST", MAIL, emailInput())).json();
    await req("POST", `${MAIL}/${other.id}/default`);

    const res = await req("POST", `${MAIL}/builtin-test/reset`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      ...shippedMail("builtin-test"),
      isDefault: false,
      builtIn: true,
    });
    expect(codeOf(await req("POST", `${MAIL}/${other.id}/reset`))).toEqual([
      409,
      "template_not_builtin",
    ]);
  });

  it("a default moved to another type hands its old type back the built-in", async () => {
    const alert = (await req("POST", MAIL, emailInput({ type: "alert" }))).json();
    await req("POST", `${MAIL}/${alert.id}/default`);
    const moved = (await req("PATCH", `${MAIL}/${alert.id}`, { type: "test" })).json();
    expect(moved).toMatchObject({ type: "test", isDefault: false });
    const list = (await req("GET", MAIL)).json();
    expect(defaultsOf(list, "alert")).toEqual(["builtin-alert"]);
    expect(defaultsOf(list, "test")).toEqual(["builtin-test"]);
  });

  it(`keeps up to ${TEMPLATES_MAX} of a kind, the built-ins counted`, async () => {
    for (let i = 1; i < TEMPLATES_MAX; i++)
      await req("POST", DOCS, documentInput({ name: `Quote ${i}` }));
    expect((await req("GET", DOCS)).json()).toHaveLength(TEMPLATES_MAX);
    expect(codeOf(await req("POST", DOCS, documentInput()))).toEqual([409, "templates_full"]);
  });

  it("rights: Quotes Read lists document templates, Manage changes them; emails are Emails'", async () => {
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    const manager = await signedIn(db, app, "manager", { costs: "manage" });
    const mailer = await signedIn(db, app, "mailer", { "settings.emails": true } as never);

    expect((await req("GET", DOCS, undefined, reader.cookie)).statusCode).toBe(200);
    expect((await req("POST", DOCS, documentInput(), reader.cookie)).statusCode).toBe(403);
    expect((await req("POST", DOCS, documentInput(), manager.cookie)).statusCode).toBe(201);
    expect((await req("GET", MAIL, undefined, mailer.cookie)).statusCode).toBe(200);
    expect((await req("POST", MAIL, emailInput(), mailer.cookie)).statusCode).toBe(201);
    expect((await req("GET", MAIL, undefined, manager.cookie)).statusCode).toBe(403);
  });

  it("an unknown id is not found", async () => {
    expect(codeOf(await req("GET", `${DOCS}/missing`))).toEqual([404, "not_found"]);
    expect((await req("PATCH", `${DOCS}/missing`, { name: "x" })).statusCode).toBe(404);
    expect((await req("POST", `${DOCS}/missing/default`)).statusCode).toBe(404);
    expect((await req("POST", `${MAIL}/missing/reset`)).statusCode).toBe(404);
    expect((await req("DELETE", `${MAIL}/missing`)).statusCode).toBe(404);
  });
});

describe("templates built from sections (6.5.0 Step 5)", () => {
  const { documentTemplates } = schema;
  const OLD = "2026-01-02T03:04:05.000Z";
  /** The 6.4 built-in's content, as a 6.4 database holds it (format and layout are columns). */
  const { format: _, layout: __, ...legacyContent } = LEGACY_BUILT_IN;
  const edited = {
    ...legacyContent,
    title: "Offer {{quote.number}}",
    accent: "#aa3300",
    clientDetails: false,
    company: "**{{company.name}}**\n- one\n- two",
    footer: "Thanks, [us](https://example.test)",
  };

  it("converts the 6.4 templates at start, keeping their Updated date", async () => {
    db.update(documentTemplates)
      .set({ content: legacyContent, updatedAt: OLD })
      .where(eq(documentTemplates.id, QUOTE.id))
      .run();
    // 0171 has already renamed the layout; content saved before some 6.4 fields keeps their default.
    db.insert(documentTemplates)
      .values({
        id: "old",
        name: "Old",
        type: "quote",
        format: "LETTER",
        layout: "usEnvelope",
        content: edited,
        createdAt: OLD,
        updatedAt: OLD,
      })
      .run();
    db.insert(documentTemplates)
      .values({
        id: "bare",
        name: "Bare",
        type: "quote",
        format: "A4",
        layout: "euEnvelope",
        content: {},
      })
      .run();

    expect(upgradeDocumentTemplates(db)).toBe(3);
    expect(upgradeDocumentTemplates(db)).toBe(0);

    const list: (DocumentTemplate & { updatedAt: string })[] = (await req("GET", DOCS)).json();
    const byId = (id: string) => list.find((t) => t.id === id);
    expect(byId(QUOTE.id)).toMatchObject({ content: QUOTE.content, updatedAt: OLD });
    expect(byId("old")).toMatchObject({
      layout: "usEnvelope",
      content: sectionsFromLegacy(edited, "usEnvelope"),
      updatedAt: OLD,
    });
    expect(byId("bare")?.content).toEqual(QUOTE.content);
    expect(byId("old")?.content.body.sections.find((s) => s.id === "details")).toMatchObject({
      rows: [expect.anything()],
    });
  });

  it("gives content saved by Steps 5 to 8 the lines table's and totals' settings (6.5.0 Step 9)", async () => {
    // As 6.5.0-alpha builds saved it: version 1, a lines table and totals with no settings.
    const bare = (x: Record<string, unknown>) =>
      x.type === "linesTable" || x.type === "totals"
        ? Object.fromEntries(
            ["id", "type", "spaceAbove", "spaceBelow", "keepTogether", "hideWhenEmpty"].map((k) => [
              k,
              x[k],
            ]),
          )
        : x;
    const v1 = {
      ...QUOTE.content,
      version: 1,
      body: { sections: QUOTE.content.body.sections.map((x) => bare(x)) },
    };
    db.insert(documentTemplates)
      .values({
        id: "v1",
        name: "Alpha",
        type: "quote",
        format: "A4",
        layout: "euEnvelope",
        content: v1,
        createdAt: OLD,
        updatedAt: OLD,
      })
      .run();
    expect(upgradeDocumentTemplates(db)).toBe(1);
    const got = (await req("GET", `${DOCS}/v1`)).json();
    expect(got).toMatchObject({ content: QUOTE.content, updatedAt: OLD });
    // The built-in's content, which draws as 6.4 did (`documentGolden.test.ts`).
    expect(got.content.version).toBe(2);
  });

  it("refuses a lines table value or totals the type doesn't have (6.5.0 Step 9)", async () => {
    const withBody = (
      map: (x: DocumentTemplate["content"]["body"]["sections"][number]) => object,
    ) =>
      documentInput({
        content: {
          ...QUOTE.content,
          body: { sections: QUOTE.content.body.sections.map(map) },
        } as DocumentTemplate["content"],
      });
    const badColumn = withBody((x) =>
      x.type === "linesTable"
        ? {
            ...x,
            columns: [{ ...x.columns[0], source: { type: "value", key: "nope" } }],
          }
        : x,
    );
    expect((await req("POST", DOCS, badColumn)).statusCode).toBe(400);
    const missingRow = withBody((x) =>
      x.type === "totals" ? { ...x, rows: x.rows.filter((r) => r.key !== "net") } : x,
    );
    expect((await req("POST", DOCS, missingRow)).statusCode).toBe(400);
  });

  it("a change of layout alone fits the content to it; content that doesn't fit is refused", async () => {
    const url = `${DOCS}/${QUOTE.id}`;
    const blank = (await req("PATCH", url, { layout: "blank" })).json();
    const header = blank.content.header.sections;
    expect(header.map((s: { id: string; type: string }) => [s.id, s.type])).toEqual([
      ["window", "text"],
      ["logo", "image"],
      ["company", "text"],
    ]);
    // Back to an envelope: the text stays, an empty window is added.
    const eu = (await req("PATCH", url, { layout: "euEnvelope" })).json();
    expect(eu.content.header.sections.at(-1)).toMatchObject({
      id: "window-2",
      type: "envelopeWindow",
      content: { type: "doc", content: [] },
    });
    // US keeps the window as it is.
    const us = (await req("PATCH", url, { layout: "usEnvelope" })).json();
    expect(us.content).toEqual(eu.content);

    expect(codeOf(await req("PATCH", url, { layout: "blank", content: QUOTE.content }))).toEqual([
      400,
      "template_content",
    ]);
    const twice = {
      ...QUOTE.content,
      body: {
        sections: [...QUOTE.content.body.sections, ...QUOTE.content.body.sections.slice(0, 1)],
      },
    };
    const res = await req("POST", DOCS, documentInput({ content: twice }));
    // A whole template is checked by its schema, the reason with the field.
    expect(codeOf(res)).toEqual([400, "validation_error"]);
    expect(JSON.stringify(res.json().error.details)).toContain("is used twice");

    const reset = (await req("POST", `${url}/reset`)).json();
    expect(reset).toMatchObject({ layout: QUOTE.layout, content: QUOTE.content });
  });
});

describe("email templates built from sections (6.5.0 Step 11)", () => {
  const { emailTemplates } = schema;
  const OLD = "2026-01-02T03:04:05.000Z";
  /** A row as migration 0174 leaves a 6.4 template: its Markdown in `content.markdown`. */
  const legacy = (id: string, set: Partial<typeof emailTemplates.$inferInsert>) =>
    db
      .update(emailTemplates)
      .set({ updatedAt: OLD, ...set })
      .where(eq(emailTemplates.id, id))
      .run();

  it("converts the Markdown messages at start, keeping names, recipients and the Updated date", async () => {
    for (const type of ["alert", "test"] as const)
      legacy(`builtin-${type}`, {
        subject: LEGACY_BUILT_IN_EMAILS[type].subject,
        content: { markdown: LEGACY_BUILT_IN_EMAILS[type].body },
      });
    legacy("builtin-quote", {
      subject: LEGACY_BUILT_IN_EMAILS.quote.subject,
      content: { markdown: "Edited for {{client.name}}" },
      senderName: "Desk",
    });
    db.insert(emailTemplates)
      .values({
        id: "mine",
        name: "Mine",
        type: "quote",
        subject: "{{appName}}: {{quote.number}}",
        content: { markdown: "Hi **{{client.name}}**,\n\n- one\n- two\n\n{{appName}}" },
        senderName: "{{company.name}}",
        to: ["{{client.email}}"],
        bcc: ["books@x.test"],
        createdAt: OLD,
        updatedAt: OLD,
      })
      .run();

    expect(upgradeEmailTemplates(db)).toBe(4);
    expect(upgradeEmailTemplates(db)).toBe(0);

    const list = (await req("GET", MAIL)).json() as Record<string, unknown>[];
    const byId = (id: string) => list.find((t) => t.id === id);
    for (const id of ["builtin-alert", "builtin-test"])
      expect(byId(id)).toMatchObject({
        subject: shippedMail(id)?.subject,
        content: shippedMail(id)?.content,
        updatedAt: OLD,
      });
    expect(byId("builtin-quote")).toMatchObject({
      subject: LEGACY_BUILT_IN_EMAILS.quote.subject,
      content: emailContentFromMarkdown("Edited for {{client.name}}"),
      senderName: "Desk",
      to: ["{{client.email}}"],
      updatedAt: OLD,
    });
    expect(byId("mine")).toMatchObject({
      subject: "{{app.name}}: {{quote.number}}",
      content: emailContentFromMarkdown("Hi **{{client.name}}**,\n\n- one\n- two\n\n{{app.name}}"),
      senderName: "{{company.name}}",
      to: ["{{client.email}}"],
      cc: [],
      bcc: ["books@x.test"],
      updatedAt: OLD,
    });
  });

  it("refuses a message with a button to an unsafe address", async () => {
    const content = emailContentFromMarkdown("x");
    const bad = {
      ...content,
      sections: [
        ...content.sections,
        {
          id: "b",
          type: "button",
          spaceAbove: 0,
          spaceBelow: 0,
          hideWhenEmpty: false,
          label: "Go",
          href: "javascript:alert(1)",
          align: "left",
          color: null,
        },
      ],
    };
    expect(codeOf(await req("PATCH", `${MAIL}/builtin-test`, { content: bad }))).toEqual([
      400,
      "validation_error",
    ]);
  });
});

describe("default recipients (6.5.0 Step 4)", () => {
  const quoteInput = (over: object = {}) => emailInput({ type: "quote", ...over });
  const empty = { to: [], cc: [], bcc: [] };

  it("saves a quote template's lists, a patch changing only the ones it sends", async () => {
    const made = (
      await req("POST", MAIL, quoteInput({ to: ["{{ client.email }}"], cc: ["a@x.test"] }))
    ).json();
    expect(made).toMatchObject({ to: ["{{client.email}}"], cc: ["a@x.test"], bcc: [] });
    const patched = (await req("PATCH", `${MAIL}/${made.id}`, { bcc: ["b@x.test"] })).json();
    expect(patched).toMatchObject({ to: made.to, cc: made.cc, bcc: ["b@x.test"] });
    const bad = await req("PATCH", `${MAIL}/${made.id}`, { to: ["{{client.name}}"] });
    expect(bad.statusCode).toBe(400);
    // The reason is with the field it belongs to.
    expect(JSON.stringify(bad.json().error.details)).toContain("is not an email address");
  });

  it("takes none on an alert or test email, and drops them when a template moves there", async () => {
    expect(codeOf(await req("POST", MAIL, emailInput({ to: ["a@x.test"] })))).toEqual([
      409,
      "recipients_not_offered",
    ]);
    expect(codeOf(await req("PATCH", `${MAIL}/builtin-alert`, { cc: ["a@x.test"] }))).toEqual([
      409,
      "recipients_not_offered",
    ]);
    const made = (await req("POST", MAIL, quoteInput({ to: ["a@x.test"] }))).json();
    const moved = (await req("PATCH", `${MAIL}/${made.id}`, { type: "test" })).json();
    expect(moved).toMatchObject({ type: "test", ...empty });
  });

  it("counts To, Cc and Bcc together", async () => {
    const some = (n: number, at: string) => Array.from({ length: n }, (_, i) => `${i}@${at}.test`);
    const made = (await req("POST", MAIL, quoteInput({ to: some(15, "a") }))).json();
    expect(codeOf(await req("PATCH", `${MAIL}/${made.id}`, { cc: some(6, "b") }))).toEqual([
      409,
      "too_many_recipients",
    ]);
    expect((await req("PATCH", `${MAIL}/${made.id}`, { cc: some(5, "b") })).statusCode).toBe(200);
  });

  it("reset puts the built-in's recipients back", async () => {
    await req("PATCH", `${MAIL}/builtin-quote`, { to: [], bcc: ["a@x.test"] });
    const reset = (await req("POST", `${MAIL}/builtin-quote/reset`)).json();
    expect(reset).toMatchObject({ to: ["{{client.email}}"], cc: [], bcc: [] });
  });
});
