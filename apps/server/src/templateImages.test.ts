import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUILT_IN_DOCUMENT_TEMPLATES, newSection } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { pruneTemplateImages } from "./lib/templateImages.ts";

// Images uploaded for templates (6.5.0 Step 10): stored as files in `photos`, served with the
// company logo's rules, and removed at start once no template names them.

let app: Awaited<ReturnType<typeof buildApp>>;
let db: ReturnType<typeof openDb>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "template-images-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const post = (type: string, payload: string | Buffer = Buffer.from([1, 2, 3])) =>
  app.inject({
    method: "POST",
    url: "/api/template-images",
    headers: { "content-type": type },
    payload,
  });

describe("template images (6.5.0 Step 10)", () => {
  it("uploads PNG, JPEG or SVG under a new name, and serves it; nothing else", async () => {
    const png = await post("image/png");
    expect(png.statusCode).toBe(201);
    const { source } = png.json() as { source: string };
    expect(source).toMatch(/^image:[a-f0-9]{32}\.png$/);
    const name = source.slice("image:".length);
    const got = await app.inject(`/api/template-images/${name}`);
    expect(got.statusCode).toBe(200);
    expect(got.headers["content-type"]).toBe("image/png");
    expect(readdirSync(join(dir, "photos"))).toEqual([`template-${name}`]);

    const svg = (await post("image/svg+xml", "<svg/>")).json() as { source: string };
    const served = await app.inject(`/api/template-images/${svg.source.slice(6)}`);
    expect(served.headers["content-security-policy"]).toContain("sandbox");
    expect(served.body).toBe("<svg/>");
    expect((await post("image/jpeg")).json().source).toMatch(/\.jpg$/);

    expect((await post("image/webp")).statusCode).toBe(415);
    expect((await post("text/plain", "x")).statusCode).toBe(415);
    expect((await post("image/png", Buffer.alloc(5 * 1024 * 1024 + 1))).statusCode).toBe(413);
    expect((await app.inject(`/api/template-images/${"0".repeat(32)}.png`)).statusCode).toBe(404);
    expect((await app.inject("/api/template-images/..%2Fapp.sqlite")).statusCode).toBe(400);
  });

  it("at start, removes a day-old upload no template names; keeps the named and the new", async () => {
    const photos = join(dir, "photos");
    mkdirSync(photos, { recursive: true });
    const file = (hex: string) => {
      const f = join(photos, `template-${hex.repeat(16)}.png`);
      writeFileSync(f, "x");
      return f;
    };
    const old = new Date(Date.now() - 2 * 24 * 3600 * 1000);
    const named = file("aa");
    const unused = file("bb");
    // Just uploaded: its editor may not have saved yet.
    file("cc");
    writeFileSync(join(photos, "branding-company-logo.png"), "x");
    for (const f of [named, unused]) utimesSync(f, old, old);
    utimesSync(join(photos, "branding-company-logo.png"), old, old);

    const built = BUILT_IN_DOCUMENT_TEMPLATES.en[0];
    if (!built) throw new Error("no built-in");
    const content = {
      ...built.content,
      body: {
        sections: [
          ...built.content.body.sections,
          { ...newSection("image", "pic"), source: `image:${"aa".repeat(16)}.png` },
        ],
      },
    };
    db.update(schema.documentTemplates)
      .set({ content: content as unknown as Record<string, unknown> })
      .where(eq(schema.documentTemplates.id, built.id))
      .run();

    expect(pruneTemplateImages(db, dir)).toBe(1);
    expect(readdirSync(photos).sort()).toEqual(
      [
        "branding-company-logo.png",
        `template-${"aa".repeat(16)}.png`,
        `template-${"cc".repeat(16)}.png`,
      ].sort(),
    );
    expect(pruneTemplateImages(db, dir)).toBe(0);
  });
});
