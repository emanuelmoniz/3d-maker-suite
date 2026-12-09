import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  type DocumentTemplate,
  TEMPLATES_MAX,
} from "@3d-maker-suite/core";
import { openDb } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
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
  body: "Body with {{appName}}",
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

  it("create one; a change writes only the fields it was sent", async () => {
    const created = await req("POST", DOCS, documentInput({ name: "Colour", footer: "F" }));
    expect(created.statusCode).toBe(201);
    const made = created.json();
    expect(made).toMatchObject({ name: "Colour", isDefault: false, builtIn: false });
    expect(made.id).not.toBe(QUOTE.id);

    const patched = (await req("PATCH", `${DOCS}/${made.id}`, { title: "Offer" })).json();
    expect(patched).toEqual({ ...made, title: "Offer", updatedAt: expect.any(String) });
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
    expect((await req("GET", MAIL)).json()).toHaveLength(3);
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
    expect((await req("PATCH", `${DOCS}/missing`, { title: "x" })).statusCode).toBe(404);
    expect((await req("POST", `${DOCS}/missing/default`)).statusCode).toBe(404);
    expect((await req("POST", `${MAIL}/missing/reset`)).statusCode).toBe(404);
    expect((await req("DELETE", `${MAIL}/missing`)).statusCode).toBe(404);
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
