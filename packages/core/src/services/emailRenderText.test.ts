import { describe, expect, it } from "vitest";
import type { EmailContent, EmailSection } from "../schemas/emailSections.ts";
import {
  DEFAULT_EMAIL_PAGE,
  EMAIL_CONTENT_VERSION,
  newEmailSection,
} from "../schemas/emailSections.ts";
import { renderEmailText } from "./emailRender.ts";

// `renderEmailText` (6.5.0 Step 11): the plain-text part, from the same filled sections as the HTML.
// Drafted by the local model, reviewed.

const content = (...sections: EmailSection[]): EmailContent => ({
  version: EMAIL_CONTENT_VERSION,
  page: { ...DEFAULT_EMAIL_PAGE },
  sections,
});
const asSection = (s: unknown) => s as EmailSection;
const doc = (...blocks: unknown[]) => ({ type: "doc", content: blocks }) as unknown;
const text = (id: string, ...blocks: unknown[]): EmailSection =>
  asSection({ ...newEmailSection("text", id), content: doc(...blocks) });
const inline = (t: string, href?: string) => ({
  type: "text",
  text: t,
  ...(href ? { marks: [{ type: "link", attrs: { href } }] } : {}),
});
const br = () => ({ type: "hardBreak" });
const p = (...inlines: unknown[]) => ({ type: "paragraph", content: inlines });
const heading = (level: number, t: string) => ({
  type: "heading",
  attrs: { level },
  content: [inline(t)],
});
const item = (...blocks: unknown[]) => ({ type: "listItem", content: blocks });
const bullet = (...items: unknown[]) => ({ type: "bulletList", content: items });
const ordered = (start: number, ...items: unknown[]) => ({
  type: "orderedList",
  attrs: { start },
  content: items,
});
const cell = (...blocks: unknown[]) => ({ type: "tableCell", content: blocks });
const row = (...cells: unknown[]) => ({ type: "tableRow", content: cells });
const table = (...rows: unknown[]) => ({ type: "table", content: rows });

function columns(id: string, docs: unknown[]): EmailSection {
  const s = newEmailSection("columns", id);
  return asSection({
    ...s,
    columns: s.columns.map((c, i) => ({ ...c, content: docs[i] ?? doc() })),
  });
}

describe("renderEmailText (6.5.0 Step 11)", () => {
  it("joins paragraphs with a blank line and keeps a hard break as a newline", () => {
    const c = content(
      text("body", p(inline("Dear Ann"), br(), inline("there")), p(inline("Yours"))),
    );
    expect(renderEmailText(c)).toBe("Dear Ann\nthere\n\nYours");
  });

  it("writes a link as its label and address, a mailto address the label already is as itself", () => {
    const c = content(
      text(
        "links",
        p(inline("Open the portal", "https://x.test/login")),
        p(inline("ann@x.test", "mailto:ann@x.test")),
      ),
    );
    expect(renderEmailText(c)).toBe("Open the portal (https://x.test/login)\n\nann@x.test");
  });

  it("marks lists, starts an ordered list where it says, and indents a nested list", () => {
    const c = content(
      text(
        "lists",
        bullet(item(p(inline("a"))), item(p(inline("b")))),
        ordered(3, item(p(inline("x"))), item(p(inline("y")))),
        bullet(item(p(inline("a")), bullet(item(p(inline("b")))))),
      ),
    );
    expect(renderEmailText(c)).toBe("- a\n- b\n\n3. x\n4. y\n\n- a\n  - b");
  });

  it("writes a table as its rows, one line each, the cells joined by a bar", () => {
    const c = content(
      text(
        "sizes",
        table(
          row(cell(p(inline("Part"))), cell(p(inline("Size")))),
          row(cell(p(inline("Bracket"))), cell(p(inline("20 mm")))),
        ),
      ),
    );
    expect(renderEmailText(c)).toBe("Part | Size\nBracket | 20 mm");
  });

  it("writes a button with its address, a divider as a rule, nothing for a spacer or an image", () => {
    const c = content(
      asSection({ ...newEmailSection("button", "cta"), label: "Open", href: "https://x.test/a" }),
      newEmailSection("divider", "rule"),
      newEmailSection("spacer", "gap"),
      newEmailSection("image", "logo"),
    );
    expect(renderEmailText(c)).toBe("Open: https://x.test/a\n\n----------");
  });

  it("joins the columns' text with a blank line", () => {
    const c = content(
      columns("two", [
        doc(p(inline("By post")), p(inline("4 Long Lane"))),
        doc(p(inline("By email"))),
      ]),
    );
    expect(renderEmailText(c)).toBe("By post\n\n4 Long Lane\n\nBy email");
  });

  it("collapses more than one blank line to one and trims the ends", () => {
    const c = content(
      newEmailSection("spacer", "top"),
      text("greeting", p(inline("Hello"), br(), br(), br(), inline("there")), heading(1, "Order")),
      newEmailSection("spacer", "bottom"),
    );
    expect(renderEmailText(c)).toBe("Hello\n\nthere\n\nOrder");
  });
});
