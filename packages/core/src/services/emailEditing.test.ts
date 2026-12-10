import { describe, expect, it } from "vitest";
import {
  EMAIL_SECTIONS_MAX,
  type EmailContent,
  emailContentSchema,
  emailSectionSchema,
  emptyEmailContent,
  newEmailSection,
} from "../schemas/emailSections.ts";
import {
  addEmailSection,
  canAddEmailSection,
  duplicateEmailSection,
  moveEmailSection,
  removeEmailSection,
} from "./emailEditing.ts";

// An email's sections (6.5.0 Step 11): what the schema takes, and the editor's add, copy, remove
// and move on the flat list.

const button = (over: Record<string, unknown> = {}) => ({
  ...newEmailSection("button", "b"),
  label: "Open",
  href: "https://example.com",
  ...over,
});
const ids = (c: EmailContent) => c.sections.map((s) => s.id);

describe("email sections", () => {
  it("starts empty with one text section, and takes the email's own button", () => {
    const c = emptyEmailContent();
    expect(c.sections.map((s) => s.type)).toEqual(["text"]);
    expect(emailContentSchema.safeParse(c).success).toBe(true);
    expect(emailSectionSchema.safeParse(button()).success).toBe(true);
    expect(emailSectionSchema.safeParse(button({ href: "{{alert.link}}" })).success).toBe(true);
    expect(emailSectionSchema.safeParse(button({ href: "mailto:a@b.test" })).success).toBe(true);
  });

  it("refuses a button with no text, one on two lines, or a link that isn't safe", () => {
    expect(emailSectionSchema.safeParse(button({ label: "" })).success).toBe(false);
    expect(emailSectionSchema.safeParse(button({ label: "a\nb" })).success).toBe(false);
    for (const href of ["javascript:alert(1)", "data:text/html,x", "x{{alert.link}}"])
      expect(emailSectionSchema.safeParse(button({ href })).success, href).toBe(false);
    expect(emailSectionSchema.safeParse(button({ color: "red" })).success).toBe(false);
  });

  it("has no document-only sections or settings", () => {
    for (const type of ["linesTable", "totals", "envelopeWindow", "details", "pageBreak"])
      expect(emailSectionSchema.safeParse({ ...button(), type }).success, type).toBe(false);
    expect("keepTogether" in newEmailSection("text", "t")).toBe(false);
  });

  it("keeps ids unique and at most 50 sections", () => {
    const c = emptyEmailContent();
    const twice = { ...c, sections: [...c.sections, ...c.sections] };
    expect(emailContentSchema.safeParse(twice).success).toBe(false);
    let full = c;
    while (canAddEmailSection(full)) full = addEmailSection(full, "spacer").content;
    expect(full.sections).toHaveLength(EMAIL_SECTIONS_MAX);
    expect(emailContentSchema.safeParse(full).success).toBe(true);
    const over = addEmailSection(full, "spacer").content;
    expect(emailContentSchema.safeParse(over).success).toBe(false);
  });
});

describe("editing an email's sections", () => {
  it("adds after the selected section, or last, with a free id", () => {
    const start = emptyEmailContent();
    const a = addEmailSection(start, "divider");
    expect(ids(a.content)).toEqual(["text", "divider"]);
    const b = addEmailSection(a.content, "text", "text");
    expect(b.id).toBe("text-2");
    expect(ids(b.content)).toEqual(["text", "text-2", "divider"]);
    expect(start.sections).toHaveLength(1); // the input is left as it was
  });

  it("copies under the original, removes and moves", () => {
    const c = addEmailSection(emptyEmailContent(), "button").content;
    const copy = duplicateEmailSection(c, "button");
    expect(ids(copy.content)).toEqual(["text", "button", "button-2"]);
    expect(copy.id).toBe("button-2");
    expect(duplicateEmailSection(c, "nope").content).toBe(c);
    expect(ids(removeEmailSection(copy.content, "button"))).toEqual(["text", "button-2"]);
    expect(ids(moveEmailSection(copy.content, "button-2", 0))).toEqual([
      "button-2",
      "text",
      "button",
    ]);
    expect(ids(moveEmailSection(copy.content, "text", 99))).toEqual(["button", "button-2", "text"]);
    expect(moveEmailSection(copy.content, "nope", 0)).toBe(copy.content);
  });
});
