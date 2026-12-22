import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  DEFAULT_EMAIL_PAGE,
  documentTemplatesFileSchema,
  EMAIL_CONTENT_VERSION,
  emailContentFromMarkdown,
  emailTemplatesFileSchema,
  newSection,
  TEMPLATES_MAX,
} from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { count, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { saveTemplateImage } from "./lib/templateImages.ts";
import { emailTemplateStore } from "./lib/templates.ts";
import { signedIn } from "./testRealDb.ts";

// Template files (6.7.0 Step 4): one .json file per kind, every template with the built-ins and
// the uploaded pictures they name.

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "template-files-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const get = (url: string, cookie?: string) =>
  app.inject({ method: "GET", url, ...(cookie && { headers: { cookie } }) });

const idsOf = (list: { id: string }[]) => list.map((t) => t.id);

describe("template files (6.7.0 Step 4)", () => {
  it("each kind's export parses with its schema, holds every template with the built-ins, no builtIn or dates", async () => {
    const mailFile = emailTemplatesFileSchema.parse(
      (await get("/api/email-templates/export")).json(),
    );
    expect(mailFile.kind).toBe("email-templates");
    expect(mailFile.templates.map((t) => t.id)).toEqual(
      idsOf((await get("/api/email-templates")).json() as { id: string }[]),
    );
    for (const b of BUILT_IN_EMAIL_TEMPLATES.en) expect(idsOf(mailFile.templates)).toContain(b.id);
    for (const t of mailFile.templates) {
      expect(t).not.toHaveProperty("builtIn");
      expect(t).not.toHaveProperty("createdAt");
      expect(t).not.toHaveProperty("updatedAt");
    }

    const docFile = documentTemplatesFileSchema.parse(
      (await get("/api/document-templates/export")).json(),
    );
    expect(docFile.kind).toBe("document-templates");
    expect(docFile.templates.map((t) => t.id)).toEqual(
      idsOf((await get("/api/document-templates")).json() as { id: string }[]),
    );
    for (const b of BUILT_IN_DOCUMENT_TEMPLATES.en)
      expect(idsOf(docFile.templates)).toContain(b.id);
  });

  it("has the pictures the templates name; not the ones nobody names or whose file is gone", async () => {
    const bytes = Buffer.from("picture bytes");
    const named = saveTemplateImage(dir, "png", bytes);
    const stray = saveTemplateImage(dir, "jpg", Buffer.from("unused"));
    const gone = saveTemplateImage(dir, "svg", Buffer.from("<svg/>"));
    rmSync(join(dir, "photos", `template-${gone.slice("image:".length)}`));
    const made = await app.inject({
      method: "POST",
      url: "/api/email-templates",
      payload: {
        name: "With pictures",
        type: "test",
        subject: "Subject",
        content: {
          version: EMAIL_CONTENT_VERSION,
          page: DEFAULT_EMAIL_PAGE,
          sections: [
            { ...newSection("image", "one", "quote"), source: named },
            { ...newSection("image", "two", "quote"), source: gone },
          ],
        },
      },
    });
    expect(made.statusCode).toBe(201);

    const file = emailTemplatesFileSchema.parse((await get("/api/email-templates/export")).json());
    expect(file.images[named.slice("image:".length)]).toBe(bytes.toString("base64"));
    expect(file.images[stray.slice("image:".length)]).toBeUndefined();
    expect(file.images[gone.slice("image:".length)]).toBeUndefined();
  });

  it("answers only those who may see the templates: Emails, and Quotes at Read", async () => {
    const plain = await signedIn(db, app, "plain", { costs: "none" } as never);
    expect((await get("/api/email-templates/export", plain.cookie)).statusCode).toBe(403);
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    expect((await get("/api/document-templates/export", reader.cookie)).statusCode).toBe(200);
    expect((await get("/api/email-templates/export", reader.cookie)).statusCode).toBe(403);
    const emails = await signedIn(db, app, "emails", { "settings.emails": true } as never);
    expect((await get("/api/email-templates/export", emails.cookie)).statusCode).toBe(200);
  });
});

describe("template import (6.7.0 Step 4b)", () => {
  type App = Awaited<ReturnType<typeof buildApp>>;
  type Row = {
    id: string;
    name: string;
    type: string;
    subject: string;
    isDefault: boolean;
    builtIn: boolean;
    content: { sections: { source?: string }[] };
  };

  /** A second server: its own database and data dir, as one that has never seen a file. */
  const fresh = async () => {
    const d = mkdtempSync(join(tmpdir(), "template-import-"));
    const b = openDb(":memory:");
    const a = await buildApp(b, false, d);
    return { d, b, a };
  };

  const req = (
    a: App,
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    payload?: object,
  ) => a.inject({ method, url, payload });
  const rows = async (a: App) => (await req(a, "GET", "/api/email-templates")).json() as Row[];
  const countOf = (b: ReturnType<typeof openDb>) =>
    b.select({ n: count() }).from(schema.emailTemplates).get()?.n ?? 0;
  const photos = (d: string) =>
    readdirSync(join(d, "photos")).filter((f) => f.startsWith("template-"));
  const mailFile = async () =>
    emailTemplatesFileSchema.parse((await get("/api/email-templates/export")).json());
  const emailInput = (over: object = {}) => ({
    name: "Named",
    type: "test",
    subject: "Subject",
    content: emailContentFromMarkdown("Body"),
    senderName: "",
    to: [],
    cc: [],
    bcc: [],
    ...over,
  });
  /** The same content with every picture's name out: what the import must keep. */
  const shape = (c: unknown) => JSON.stringify(c, (k, v) => (k === "source" ? "image" : v));
  const shippedQuote = BUILT_IN_EMAIL_TEMPLATES.en.find((b) => b.id === "builtin-quote");

  it("imports the worked example: the built-in updated and stays the default, the new one created", async () => {
    await req(app, "PATCH", "/api/email-templates/builtin-quote", { subject: "Changed subject" });
    const made = await req(
      app,
      "POST",
      "/api/email-templates",
      emailInput({ name: "Christmas", subject: "Ho ho ho" }),
    );
    expect(made.statusCode).toBe(201);
    const file = await mailFile();
    const quoteIdx = file.templates.findIndex((t) => t.id === "builtin-quote");
    const xmasIdx = file.templates.findIndex((t) => t.name === "Christmas");
    expect(quoteIdx).toBeGreaterThanOrEqual(0);
    expect(xmasIdx).toBeGreaterThanOrEqual(0);

    const { d, a } = await fresh();
    try {
      const res = await req(a, "POST", "/api/email-templates/import", {
        file,
        choices: [
          { index: quoteIdx, action: "update" },
          { index: xmasIdx, action: "create" },
        ],
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ created: 1, updated: 1 });

      const list = await rows(a);
      const quote = list.find((t) => t.id === "builtin-quote");
      expect(quote?.subject).toBe("Changed subject");
      expect(quote?.isDefault).toBe(true);
      const xmas = list.find((t) => t.name === "Christmas");
      expect(xmas?.subject).toBe("Ho ho ho");
      expect(xmas?.isDefault).toBe(false);
      expect(xmas?.builtIn).toBe(false);
      expect(xmas?.id).not.toBe(made.json().id); // a new id of its own, not the file's
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("the built-in's content as a new, removable template when the choice is create", async () => {
    await req(app, "PATCH", "/api/email-templates/builtin-quote", { subject: "Changed subject" });
    const file = await mailFile();
    const quoteIdx = file.templates.findIndex((t) => t.id === "builtin-quote");

    const { d, a } = await fresh();
    try {
      const res = await req(a, "POST", "/api/email-templates/import", {
        file,
        choices: [{ index: quoteIdx, action: "create", name: "Quote (imported)" }],
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ created: 1, updated: 0 });

      const list = await rows(a);
      expect(list.find((t) => t.id === "builtin-quote")?.subject).toBe(shippedQuote?.subject);
      const imported = list.find((t) => t.name === "Quote (imported)");
      expect(imported?.subject).toBe("Changed subject");
      expect(imported?.builtIn).toBe(false);
      expect((await req(a, "DELETE", `/api/email-templates/${imported?.id}`)).statusCode).toBe(204);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("a file exported from one database imported into another gives the same content, pictures included, with the picture's file on disk", async () => {
    const bytes = Buffer.from("picture bytes");
    const named = saveTemplateImage(dir, "png", bytes);
    const made = await req(app, "POST", "/api/email-templates", {
      ...emailInput({ name: "With a picture" }),
      content: {
        version: EMAIL_CONTENT_VERSION,
        page: DEFAULT_EMAIL_PAGE,
        sections: [{ ...newSection("image", "one", "quote"), source: named }],
      },
    });
    expect(made.statusCode).toBe(201);
    const file = await mailFile();
    const idx = file.templates.findIndex((t) => t.name === "With a picture");
    expect(file.images[named.slice("image:".length)]).toBe(bytes.toString("base64"));

    const { d, a } = await fresh();
    try {
      const res = await req(a, "POST", "/api/email-templates/import", {
        file,
        choices: [{ index: idx, action: "create" }],
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ created: 1, updated: 0 });

      const row = (await rows(a)).find((t) => t.name === "With a picture");
      expect(shape(row?.content)).toBe(shape(made.json().content));
      const source = row?.content.sections[0]?.source ?? "";
      expect(readFileSync(join(d, "photos", `template-${source.slice("image:".length)}`))).toEqual(
        bytes,
      );
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("a picture already here isn't stored twice", async () => {
    const named = saveTemplateImage(dir, "png", Buffer.from("picture bytes"));
    await req(app, "POST", "/api/email-templates", {
      ...emailInput({ name: "With a picture" }),
      content: {
        version: EMAIL_CONTENT_VERSION,
        page: DEFAULT_EMAIL_PAGE,
        sections: [{ ...newSection("image", "one", "quote"), source: named }],
      },
    });
    const file = await mailFile();
    const idx = file.templates.findIndex((t) => t.name === "With a picture");
    const before = photos(dir).length;
    const res = await req(app, "POST", "/api/email-templates/import", {
      file,
      choices: [{ index: idx, action: "update" }],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ created: 0, updated: 1 });
    expect(photos(dir).length).toBe(before);
    expect(
      (await rows(app)).find((t) => t.name === "With a picture")?.content.sections[0]?.source,
    ).toBe(named);
  });

  it("refuses a bad file or choices, and changes nothing", async () => {
    const file = await mailFile();
    const docFile = documentTemplatesFileSchema.parse(
      (await get("/api/document-templates/export")).json(),
    );
    const badBuiltIn = {
      id: "builtin-quote",
      name: "X",
      type: "test",
      subject: "S",
      content: emailContentFromMarkdown("B"),
      senderName: "",
      to: [],
      cc: [],
      bcc: [],
      isDefault: false,
    };
    const cases: object[] = [
      {
        file,
        choices: [
          { index: 0, action: "create" },
          { index: 0, action: "update" },
        ],
      }, // one index twice
      { file: docFile, choices: [{ index: 0, action: "create" }] }, // the other kind
      { file: { ...file, version: 2 }, choices: [{ index: 0, action: "create" }] }, // another version
      { file: { ...file, templates: [badBuiltIn] }, choices: [{ index: 0, action: "create" }] }, // a built-in id with another type
    ];
    for (const body of cases)
      expect((await req(app, "POST", "/api/email-templates/import", body)).statusCode).toBe(400);
    const out = await req(app, "POST", "/api/email-templates/import", {
      file,
      choices: [{ index: 99, action: "create" }], // out of range
    });
    expect(out.statusCode).toBe(400);
    expect(out.json().error.code).toBe("invalid_row");
    expect(countOf(db)).toBe(BUILT_IN_EMAIL_TEMPLATES.en.length);
  });

  it("an update of a template that isn't here is 404 and undoes the creates before it", async () => {
    await req(app, "POST", "/api/email-templates", emailInput({ name: "Christmas" }));
    await req(app, "POST", "/api/email-templates", emailInput({ name: "Winter" }));
    const file = await mailFile();
    const xmasIdx = file.templates.findIndex((t) => t.name === "Christmas");
    const winterIdx = file.templates.findIndex((t) => t.name === "Winter");

    const { d, b, a } = await fresh();
    try {
      const res = await req(a, "POST", "/api/email-templates/import", {
        file,
        choices: [
          { index: xmasIdx, action: "create" },
          { index: winterIdx, action: "update" },
        ],
      });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("not_found");
      expect(countOf(b)).toBe(BUILT_IN_EMAIL_TEMPLATES.en.length);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("over 100 templates is 409 and creates none", async () => {
    const store = emailTemplateStore(db);
    while (countOf(db) < TEMPLATES_MAX) store.create(emailInput() as never);
    const one = {
      id: "imported-one",
      name: "One",
      type: "test",
      subject: "S",
      content: emailContentFromMarkdown("B"),
      senderName: "",
      to: [],
      cc: [],
      bcc: [],
      isDefault: false,
    };
    const res = await req(app, "POST", "/api/email-templates/import", {
      file: {
        app: "3d-maker-suite",
        kind: "email-templates",
        version: 1,
        exportedAt: new Date().toISOString(),
        templates: [one],
        images: {},
      },
      choices: [{ index: 0, action: "create" }],
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("templates_full");
    expect(countOf(db)).toBe(TEMPLATES_MAX);
  });

  it("the default of each type is the same before and after the import", async () => {
    await req(app, "PATCH", "/api/email-templates/builtin-quote", { subject: "Changed subject" });
    await req(app, "POST", "/api/email-templates", emailInput({ name: "Christmas" }));
    const file = await mailFile();
    const quoteIdx = file.templates.findIndex((t) => t.id === "builtin-quote");
    const xmasIdx = file.templates.findIndex((t) => t.name === "Christmas");
    const defaultsOf = (b: ReturnType<typeof openDb>) =>
      Object.fromEntries(
        b
          .select()
          .from(schema.emailTemplates)
          .where(eq(schema.emailTemplates.isDefault, true))
          .all()
          .map((r) => [r.type, r.id]),
      );
    const before = defaultsOf(db);

    const { d, b, a } = await fresh();
    try {
      const res = await req(a, "POST", "/api/email-templates/import", {
        file,
        choices: [
          { index: quoteIdx, action: "update" },
          { index: xmasIdx, action: "create" },
        ],
      });
      expect(res.statusCode).toBe(200);
      expect(defaultsOf(b)).toEqual(before);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("answers only who may edit: 403 without the right", async () => {
    const file = await mailFile();
    const docFile = documentTemplatesFileSchema.parse(
      (await get("/api/document-templates/export")).json(),
    );
    const withCookie = (cookie: string, url: string, body: object) =>
      app.inject({ method: "POST", url, payload: body, headers: { cookie } });
    const plain = await signedIn(db, app, "plain", { costs: "none" } as never);
    expect(
      (
        await withCookie(plain.cookie, "/api/email-templates/import", {
          file,
          choices: [{ index: 0, action: "update" }],
        })
      ).statusCode,
    ).toBe(403);
    const reader = await signedIn(db, app, "reader", { costs: "read" });
    expect(
      (
        await withCookie(reader.cookie, "/api/document-templates/import", {
          file: docFile,
          choices: [{ index: 0, action: "update" }],
        })
      ).statusCode,
    ).toBe(403);
    const emails = await signedIn(db, app, "emails", { "settings.emails": true } as never);
    expect(
      (
        await withCookie(emails.cookie, "/api/email-templates/import", {
          file,
          choices: [{ index: 0, action: "update" }],
        })
      ).statusCode,
    ).toBe(200);
  });
});
