import { describe, expect, it } from "vitest";
import { emptyEmailContent } from "./emailSections.ts";
import { isEmailAddress, MAX_RECIPIENTS } from "./emails.ts";
import { quoteSendInputSchema, quoteSendState } from "./quoteSend.ts";

const ok = { to: ["a@x.test"], subject: "Quote", content: emptyEmailContent() };

describe("sending a quote (6.4.0 Step 23)", () => {
  it("checks every address", () => {
    expect(isEmailAddress(" zoe@client.test ")).toBe(true);
    for (const bad of ["", "zoe", "zoe@", "@client.test", "a b@x.test", "a@b"])
      expect(isEmailAddress(bad), bad).toBe(false);
  });

  it("needs a To, valid addresses and at most 20 recipients in all", () => {
    expect(quoteSendInputSchema.parse(ok)).toEqual({ ...ok, cc: [], bcc: [], templateId: null });
    expect(quoteSendInputSchema.safeParse({ ...ok, to: [] }).success).toBe(false);
    expect(quoteSendInputSchema.safeParse({ ...ok, cc: ["nope"] }).success).toBe(false);
    expect(quoteSendInputSchema.safeParse({ ...ok, subject: " " }).success).toBe(false);
    // The message is sections since 6.5.0 Step 11: the Markdown body is gone.
    const { content: _c, ...noContent } = ok;
    expect(quoteSendInputSchema.safeParse({ ...noContent, body: "Hi" }).success).toBe(false);
    const n = (k: number) => Array.from({ length: k }, (_, i) => `p${i}@x.test`);
    expect(
      quoteSendInputSchema.safeParse({ ...ok, to: n(10), cc: n(5), bcc: n(MAX_RECIPIENTS - 15) })
        .success,
    ).toBe(true);
    expect(
      quoteSendInputSchema.safeParse({ ...ok, to: n(10), cc: n(5), bcc: n(MAX_RECIPIENTS - 14) })
        .success,
    ).toBe(false);
  });

  it("knows a quote changed after it was sent", () => {
    const at = "2026-12-04T10:00:00.000Z";
    expect(quoteSendState({ sentAt: null, updatedAt: at })).toBe("never");
    expect(quoteSendState({ sentAt: at, updatedAt: at })).toBe("sent");
    expect(quoteSendState({ sentAt: at, updatedAt: "2026-12-04T10:00:01.000Z" })).toBe("changed");
  });
});
