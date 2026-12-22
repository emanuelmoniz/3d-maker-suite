import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  DEFAULT_EMAIL_PAGE,
  documentTemplatesFileSchema,
  EMAIL_CONTENT_VERSION,
  emailTemplatesFileSchema,
  newSection,
} from "@3d-maker-suite/core";
import { openDb } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { saveTemplateImage } from "./lib/templateImages.ts";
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
