import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "branding-"));
  app = await buildApp(openDb(":memory:"), false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const put = (kind: string, type: string, payload: string | Buffer = Buffer.from([1, 2, 3])) =>
  app.inject({
    method: "PUT",
    url: `/api/branding/${kind}`,
    headers: { "content-type": type },
    payload,
  });

describe("branding", () => {
  it("logo/favicon: upload, serve, replace, reject, reset", async () => {
    expect((await app.inject("/api/branding")).json()).toEqual({
      logo: null,
      favicon: null,
      "company-logo": null,
    });
    expect((await app.inject("/api/branding/logo")).statusCode).toBe(404);

    expect((await put("logo", "image/png")).json().logo).toEqual(expect.any(Number));
    expect((await app.inject("/api/branding/logo")).headers["content-type"]).toBe("image/png");

    // Every branding image takes the same types (6.4.1): replacing with another leaves a single file.
    await put("logo", "image/svg+xml", "<svg/>");
    expect((await app.inject("/api/branding/logo")).headers["content-type"]).toBe("image/svg+xml");

    // WebP is not accepted anywhere: the PDF quote draws the company logo and pdfkit never embeds WebP.
    expect((await put("logo", "image/webp")).statusCode).toBe(415);
    expect((await put("favicon", "image/webp")).statusCode).toBe(415);
    expect((await put("logo", "text/plain", "x")).statusCode).toBe(415);
    expect((await put("logo", "image/png", Buffer.alloc(5 * 1024 * 1024 + 1))).statusCode).toBe(
      413,
    );
    expect((await put("nope", "image/png")).statusCode).toBe(400);

    expect((await app.inject({ method: "DELETE", url: "/api/branding/logo" })).statusCode).toBe(
      204,
    );
    expect((await app.inject("/api/branding")).json().logo).toBeNull();
  });

  it("a WebP logo uploaded before 6.4.1 still serves and is replaced by a new upload", async () => {
    // The file is the state: a WebP left on disk keeps serving until it is replaced or removed.
    mkdirSync(join(dir, "photos"));
    writeFileSync(join(dir, "photos", "branding-logo.webp"), Buffer.from([1, 2, 3]));
    const old = await app.inject("/api/branding/logo");
    expect(old.statusCode).toBe(200);
    expect(old.headers["content-type"]).toBe("image/webp");
    expect((await app.inject("/api/branding")).json().logo).toEqual(expect.any(Number));

    await put("logo", "image/png");
    expect(readdirSync(join(dir, "photos"))).toEqual(["branding-logo.png"]);
    expect((await app.inject("/api/branding/logo")).headers["content-type"]).toBe("image/png");

    await app.inject({ method: "DELETE", url: "/api/branding/logo" });
    expect(readdirSync(join(dir, "photos"))).toEqual([]);
  });

  it("company logo: PNG, SVG (sandboxed) or JPEG, no WebP; remove", async () => {
    expect((await put("company-logo", "image/webp")).statusCode).toBe(415);

    await put("company-logo", "image/png");
    expect((await put("company-logo", "image/svg+xml", "<svg/>")).statusCode).toBe(200);
    const svg = await app.inject("/api/branding/company-logo");
    expect(svg.headers["content-type"]).toBe("image/svg+xml");
    expect(svg.headers["content-security-policy"]).toContain("sandbox");
    expect(svg.body).toBe("<svg/>");
    // In `photos`, which backups carry.
    expect(readdirSync(join(dir, "photos"))).toEqual(["branding-company-logo.svg"]);

    await app.inject({ method: "DELETE", url: "/api/branding/company-logo" });
    expect((await app.inject("/api/branding")).json()["company-logo"]).toBeNull();
  });

  it("company details: saved and trimmed, empty by default", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/api/preferences",
      payload: { companyName: "  Acme  ", companyAddressLine1: "Rua 1", companyCity: "Porto" },
    });
    expect(res.json().values).toMatchObject({
      companyName: "Acme",
      companyAddressLine1: "Rua 1",
      companyAddressLine2: "",
      companyCity: "Porto",
      companyEmail: "",
    });
  });

  it("public branding: name, show-name and logo version, nothing else", async () => {
    const get = async () => (await app.inject("/api/branding/public")).json();
    expect(await get()).toEqual({ appName: "", showName: true, logo: null });

    await put("logo", "image/png");
    await app.inject({
      method: "PATCH",
      url: "/api/preferences",
      payload: { appName: "My Farm", brandShowName: false },
    });
    expect(await get()).toEqual({ appName: "My Farm", showName: false, logo: expect.any(Number) });
  });

  it("appName preference defaults to empty and is trimmed", async () => {
    const patch = (appName: string) =>
      app.inject({ method: "PATCH", url: "/api/preferences", payload: { appName } });
    expect((await app.inject("/api/preferences")).json().values.appName).toBe("");
    expect((await patch("  My Farm ")).json().values.appName).toBe("My Farm");
    expect((await patch("x".repeat(61))).statusCode).toBe(400);
  });
});
