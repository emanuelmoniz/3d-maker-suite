import { fromOf } from "@3d-maker-suite/core";
import nodemailer from "nodemailer";
import { describe, expect, it } from "vitest";

// The From header nodemailer really builds (6.5.0 Step 3). Other tests mock nodemailer and check the
// `from` we pass; this one checks that what we pass comes out as a header a mailbox reads right.
const ADDRESS = "no-reply@bekkas.test";

async function fromHeader(name: string) {
  const mailer = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const info = await mailer.sendMail({
    from: fromOf(ADDRESS, name),
    to: "client@x.test",
    subject: "Quote",
    text: "Hello",
  });
  const raw = (info as unknown as { message: Buffer }).message.toString("utf8");
  // A header may be folded onto continuation lines.
  return /^From: (.*(?:\r?\n[ \t].*)*)/m.exec(raw)?.[1]?.replace(/\r?\n[ \t]+/g, " ") ?? "";
}

/** The text of a header value, with RFC 2047 encoded words (B or Q) decoded. */
const decoded = (value: string) =>
  value.replace(/=\?UTF-8\?([BQ])\?([^?]*)\?=/gi, (_, kind: string, text: string) =>
    kind.toUpperCase() === "B"
      ? Buffer.from(text, "base64").toString("utf8")
      : Buffer.from(
          text
            .replace(/_/g, " ")
            .replace(/=([0-9A-F]{2})/gi, (_m, h: string) =>
              String.fromCharCode(Number.parseInt(h, 16)),
            ),
          "latin1",
        ).toString("utf8"),
  );

describe("the From header of an email with a sender name (6.5.0 Step 3)", () => {
  it("no name: the address alone, as before", async () => {
    expect(await fromHeader("")).toBe(ADDRESS);
  });

  it("a plain name shows before the address", async () => {
    expect(await fromHeader("BEKKAS")).toBe(`BEKKAS <${ADDRESS}>`);
  });

  it("a name with a comma or quotes is quoted, so it stays one name", async () => {
    expect(await fromHeader("Acme, Inc.")).toBe(`"Acme, Inc." <${ADDRESS}>`);
    expect(await fromHeader('Acme "Quotes"')).toBe(`"Acme \\"Quotes\\"" <${ADDRESS}>`);
    expect(await fromHeader("Sales <boss@evil.test>")).toBe(
      `"Sales <boss@evil.test>" <${ADDRESS}>`,
    );
  });

  it("a non-ASCII name is encoded and reads back the same", async () => {
    const header = await fromHeader("Café ☕ Ltd.");
    expect(header).toMatch(/^=\?UTF-8\?[BQ]\?/);
    expect(header.endsWith(`<${ADDRESS}>`)).toBe(true);
    expect(decoded(header)).toBe(`Café ☕ Ltd. <${ADDRESS}>`);
  });
});
