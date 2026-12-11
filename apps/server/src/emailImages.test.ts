import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emailContentFromMarkdown, newEmailSection, renderEmail } from "@3d-maker-suite/core";
import nodemailer from "nodemailer";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { imageSize, loadEmailImages } from "./lib/emailImages.ts";

// The company logo in an email (6.5.0 Step 11): attached inline and named by `cid:` in the HTML,
// an SVG sent as a PNG.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#1f4e79"/><text x="10" y="28" font-size="20" fill="#fff">Acme</text></svg>',
);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "email-images-"));
  mkdirSync(join(dir, "photos"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const logo = (ext: string, data: Buffer) =>
  writeFileSync(join(dir, "photos", `branding-company-logo.${ext}`), data);

describe("email images (6.5.0 Step 11)", () => {
  it("reads a PNG's and a JPEG's size from its header", () => {
    expect(imageSize(PNG)).toEqual({ width: 1, height: 1 });
    // A JPEG's start of frame after an APP0 segment: 300 wide, 200 high.
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0xc8,
      0x01, 0x2c, 0x03, 0x00, 0x00, 0x00, 0x00,
    ]);
    expect(imageSize(jpeg)).toEqual({ width: 300, height: 200 });
    expect(imageSize(Buffer.from("not an image"))).toBeNull();
  });

  it("without a logo, nothing to show or attach", async () => {
    const images = await loadEmailImages(dir, { alt: "Acme" });
    expect(images.resolve("companyLogo")).toBeNull();
    expect(images.attachments(["companyLogo"])).toEqual([]);
    expect((await loadEmailImages("", { alt: "Acme" })).resolve("companyLogo")).toBeNull();
  });

  it("sends a PNG as it is, only when the email shows it", async () => {
    logo("png", PNG);
    const images = await loadEmailImages(dir, { alt: "Acme" });
    expect(images.resolve("companyLogo")).toEqual({
      src: "cid:company-logo",
      width: 1,
      height: 1,
      alt: "Acme",
    });
    expect(images.attachments([])).toEqual([]);
    const [a] = images.attachments(["companyLogo"]);
    expect(a).toMatchObject({
      filename: "logo.png",
      contentType: "image/png",
      cid: "company-logo",
    });
    expect(Buffer.from(a?.content ?? []).equals(PNG)).toBe(true);
  });

  it("sends an SVG as a PNG twice its size, with the SVG's own size in the HTML", async () => {
    logo("svg", SVG);
    const images = await loadEmailImages(dir, { alt: "Acme" });
    expect(images.resolve("companyLogo")).toMatchObject({ width: 120, height: 40 });
    const [a] = images.attachments(["companyLogo"]);
    const png = Buffer.from(a?.content ?? []);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(imageSize(png)).toEqual({ width: 240, height: 80 });
    expect(a).toMatchObject({ filename: "logo.png", contentType: "image/png" });
  });

  it("an SVG it can't draw leaves the logo out, and the email still goes", async () => {
    logo("svg", Buffer.from("<svg"));
    const warned: string[] = [];
    const images = await loadEmailImages(dir, {
      alt: "Acme",
      log: { warn: (_o, m) => warned.push(m) },
    });
    expect(images.resolve("companyLogo")).toBeNull();
    expect(warned).toHaveLength(1);
  });

  it("nodemailer sends it inline, with the Content-ID the HTML names", async () => {
    logo("png", PNG);
    const images = await loadEmailImages(dir, { alt: "Acme" });
    const words = emailContentFromMarkdown("Hello");
    const out = renderEmail(
      {
        subject: "Hi",
        content: { ...words, sections: [newEmailSection("image", "logo"), ...words.sections] },
      },
      {},
      { images: images.resolve },
    );
    const mailer = nodemailer.createTransport({ streamTransport: true, buffer: true });
    const info = await mailer.sendMail({
      from: "a@x.test",
      to: "b@x.test",
      subject: out.subject,
      text: out.text,
      html: out.html,
      attachments: images
        .attachments(out.images)
        .map((x) => ({ ...x, content: Buffer.from(x.content) })),
    });
    const raw = (info as unknown as { message: Buffer }).message.toString("utf8");
    expect(raw).toMatch(/Content-Type: multipart\/related/);
    expect(raw).toMatch(/Content-ID: <company-logo>/);
    expect(raw).toMatch(/Content-Disposition: inline; filename=logo\.png/);
    expect(raw).toMatch(/Content-Type: text\/plain/);
    expect(raw).toContain("cid:company-logo");
  });
});

describe("uploaded images in emails (6.5.0 Step 10)", () => {
  const source = `image:${"cd".repeat(16)}.png`;
  const upload = (data: Buffer) =>
    writeFileSync(join(dir, "photos", `template-${"cd".repeat(16)}.png`), data);

  it("attaches each uploaded image the email shows, by its own Content-ID, with an empty alt", async () => {
    upload(PNG);
    const images = await loadEmailImages(dir, { alt: "Acme", sources: [source] });
    expect(images.resolve(source)).toEqual({
      src: `cid:image-${"cd".repeat(16)}`,
      width: 1,
      height: 1,
      alt: "",
    });
    const image = { ...newEmailSection("image", "pic"), source };
    const out = renderEmail(
      { subject: "Hi", content: { ...emailContentFromMarkdown("Hello"), sections: [image] } },
      {},
      { images: images.resolve },
    );
    expect(out.images).toEqual([source]);
    expect(out.html).toContain(`cid:image-${"cd".repeat(16)}`);
    expect(images.attachments(out.images)).toEqual([
      expect.objectContaining({
        filename: `image-${"cd".repeat(16)}.png`,
        cid: `image-${"cd".repeat(16)}`,
        contentType: "image/png",
      }),
    ]);
  });

  it("an image not loaded, gone or not an upload shows nothing", async () => {
    upload(PNG);
    expect((await loadEmailImages(dir, { alt: "Acme" })).resolve(source)).toBeNull();
    const gone = `image:${"ef".repeat(16)}.png`;
    const images = await loadEmailImages(dir, { alt: "Acme", sources: [gone, "../x.png"] });
    expect(images.resolve(gone)).toBeNull();
    expect(images.resolve("../x.png")).toBeNull();
  });
});
