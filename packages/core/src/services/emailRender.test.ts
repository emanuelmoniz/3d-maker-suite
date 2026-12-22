import { describe, expect, it } from "vitest";
import {
  DEFAULT_EMAIL_PAGE,
  EMAIL_CONTENT_VERSION,
  type EmailContent,
  type EmailSection,
  emailContentSchema,
  emptyEmailContent,
  newEmailSection,
} from "../schemas/emailSections.ts";
import { BUILT_IN_EMAIL_TEMPLATES, emailVariableGroups } from "../schemas/emails.ts";
import type { RichBlock, RichInline } from "../schemas/richText.ts";
import {
  addEmailSection,
  duplicateEmailSection,
  moveEmailSection,
  removeEmailSection,
} from "./emailEditing.ts";
import { type EmailImageResolver, fillEmailContent, renderEmail } from "./emailRender.ts";

const content = (...sections: EmailSection[]): EmailContent => ({
  version: EMAIL_CONTENT_VERSION,
  page: { ...DEFAULT_EMAIL_PAGE },
  sections,
});
const txt = (text: string, href?: string): RichInline => ({
  type: "text",
  text,
  ...(href && { marks: [{ type: "link", attrs: { href } }] }),
});
const v = (name: string, href?: string): RichInline => ({
  type: "variable",
  attrs: { name },
  ...(href && { marks: [{ type: "link", attrs: { href } }] }),
});
const p = (...content: RichInline[]): RichBlock => ({ type: "paragraph", content });
const text = (id: string, ...blocks: RichBlock[]): EmailSection => ({
  ...newEmailSection("text", id),
  content: { type: "doc", content: blocks },
});
const button = (label: string, href: string, extra: Partial<EmailSection> = {}) =>
  ({ ...newEmailSection("button", "b"), label, href, ...extra }) as EmailSection;
const logo: EmailImageResolver = (source) =>
  source === "companyLogo"
    ? { src: "cid:company-logo", width: 400, height: 100, alt: "Acme & Co" }
    : null;

describe("emailContentSchema (6.5.0 Step 11)", () => {
  it("accepts the built-ins and refuses unsafe buttons and twice-used ids", () => {
    for (const b of BUILT_IN_EMAIL_TEMPLATES.en)
      expect(emailContentSchema.safeParse(b.content).success).toBe(true);
    expect(emailContentSchema.safeParse(emptyEmailContent()).success).toBe(true);
    const bad = (s: EmailSection) => emailContentSchema.safeParse(content(s)).success;
    expect(bad(button("Go", "javascript:alert(1)"))).toBe(false);
    expect(bad(button("Go", "{{alert.link}}"))).toBe(true);
    expect(bad(button("Go\nnow", "https://x.test"))).toBe(false);
    expect(bad(button("", "https://x.test"))).toBe(false);
    expect(emailContentSchema.safeParse(content(text("a"), text("a"))).success).toBe(false);
  });

  it("groups each type's variables by their first part", () => {
    expect(emailVariableGroups("test").map((g) => g.group)).toEqual(["app", "company"]);
    expect(emailVariableGroups("alert").at(-1)).toEqual({
      group: "alert",
      names: ["alert.title", "alert.message", "alert.severity", "alert.module", "alert.link"],
    });
  });
});

describe("fillEmailContent", () => {
  it("fills text and buttons, leaves out a button without a safe address", () => {
    const c = content(
      text("m", p(txt("Hi "), v("client.name"), txt(" "), v("nope"))),
      button("Open {{x}}", "{{alert.link}}"),
    );
    const withLink = fillEmailContent(c, {
      "client.name": "Ana",
      x: "it",
      "alert.link": " https://h/a ",
    });
    expect(withLink.unknown).toEqual(["nope"]);
    expect(withLink.content.sections[1]).toMatchObject({ label: "Open it", href: "https://h/a" });
    // No public address: no link, as the Markdown left the line out before.
    expect(
      fillEmailContent(c, { "client.name": "Ana", x: "", "alert.link": "" }).content.sections,
    ).toHaveLength(1);
    expect(
      fillEmailContent(content(button("Go", "{{v}}")), { v: "javascript:alert(1)" }).content
        .sections,
    ).toEqual([]);
  });

  it("leaves out a section that hides when its variables are empty", () => {
    const c = content(
      { ...text("m", p(v("quote.clientReference"))), hideWhenEmpty: true } as EmailSection,
      text("n", p(txt("kept"))),
    );
    expect(
      fillEmailContent(c, { "quote.clientReference": "" }).content.sections.map((s) => s.id),
    ).toEqual(["n"]);
  });
});

describe("renderEmail (6.5.0 Step 11)", () => {
  it("escapes values and the template's own text; a value can't add markup", () => {
    const r = renderEmail(
      {
        subject: "{{t}}\nnext",
        content: content(text("m", p(txt("<b>me</b> "), v("t")))),
      },
      { t: `<script>x</script> "q" 'a'` },
    );
    expect(r.subject).toBe(`<script>x</script> "q" 'a' next`);
    expect(r.html).not.toContain("<script>");
    expect(r.html).toContain(
      "&lt;b&gt;me&lt;/b&gt; &lt;script&gt;x&lt;/script&gt; &quot;q&quot; &#39;a&#39;",
    );
    expect(r.html).toContain("<title>&lt;script&gt;");
    expect(r.text).toBe(`<b>me</b> <script>x</script> "q" 'a'`);
  });

  it("keeps a link whose variable gives a safe address and drops an unsafe one", () => {
    const c = content(text("m", p(txt("site", "{{company.website}}")), p(txt("bad", "{{v}}"))));
    const r = renderEmail(
      { subject: "", content: c },
      { "company.website": "https://acme.test", v: "data:x" },
    );
    expect(r.html).toContain('<a href="https://acme.test"');
    expect(r.html).not.toContain("data:x");
    expect(r.text).toBe("site (https://acme.test)\n\nbad");
  });

  it("fills a variable written as text and linked in HTML and plain text, and a button's address from a variable", () => {
    const c = content(
      text("m", p(txt("{{company.website}}", "{{company.website}}"))),
      button("Open", "{{company.website}}"),
    );
    const r = renderEmail({ subject: "", content: c }, { "company.website": "www.acme.test" });
    expect(r.html).toContain('<a href="https://www.acme.test"');
    expect(r.html).toContain(">www.acme.test</a>");
    // The address is written once, with the scheme, not as "www.acme.test (https://www.acme.test)".
    expect(r.text).toContain("https://www.acme.test");
    expect(r.text).not.toContain("www.acme.test (https://www.acme.test)");
    expect(r.text).toContain("Open: https://www.acme.test");
  });

  it("shows an email and a phone link as the address and the number, not the scheme", () => {
    const mail = renderEmail(
      {
        subject: "",
        content: content(
          text(
            "m",
            p(
              txt("mailto:", "mailto:{{company.email}}"),
              v("company.email", "mailto:{{company.email}}"),
            ),
          ),
        ),
      },
      { "company.email": "info@acme.test" },
    );
    expect(mail.html).toContain('<a href="mailto:info@acme.test"');
    expect(mail.html).toContain(">info@acme.test</a>");
    expect(mail.html).not.toContain("mailto:info@acme.test</a>");
    expect(mail.text).toBe("info@acme.test");

    const phone = renderEmail(
      {
        subject: "",
        content: content(
          text(
            "n",
            p(txt("tel:", "tel:{{company.phone}}"), v("company.phone", "tel:{{company.phone}}")),
          ),
        ),
      },
      { "company.phone": "+351 912 345 678" },
    );
    expect(phone.html).toContain('href="tel:+351912345678"');
    expect(phone.html).toContain(">+351 912 345 678</a>");
    expect(phone.html).not.toContain("tel:+351912345678</a>");
  });

  it("draws a button that every client shows, its label readable on its colour", () => {
    const r = renderEmail(
      {
        subject: "",
        content: content(
          button("Open", "https://h/a?x=1&y=2", {
            align: "center",
            color: "#ffeb3b",
          } as Partial<EmailSection>),
        ),
      },
      {},
    );
    expect(r.html).toContain('bgcolor="#ffeb3b"');
    expect(r.html).toContain('href="https://h/a?x=1&amp;y=2"');
    expect(r.html).toContain("color:#111111");
    expect(r.text).toBe("Open: https://h/a?x=1&y=2");
  });

  it("shows the logo by cid with its alt text, sized, and lists it to attach", () => {
    const c = content(
      { ...newEmailSection("image", "logo"), align: "center" },
      { ...newEmailSection("image", "big"), size: { by: "width", mm: 50 } },
    );
    const r = renderEmail({ subject: "", content: c }, {}, { images: logo });
    expect(r.images).toEqual(["companyLogo"]);
    expect(r.html).toContain('src="cid:company-logo" alt="Acme &amp; Co" width="240" height="60"');
    expect(r.html).toContain('width="189" height="47"');
    // Without a logo the image is left out, nothing broken.
    const none = renderEmail({ subject: "", content: c }, {});
    expect(none.images).toEqual([]);
    expect(none.html).not.toContain("<img");
  });

  it("is a table layout for light and dark clients, columns stacking on a phone", () => {
    const cols = newEmailSection("columns", "c");
    const c = content({
      ...cols,
      columns: [
        { share: 2, content: { type: "doc", content: [p(txt("left"))] } },
        { share: 1, content: { type: "doc", content: [p(txt("right"))] } },
      ],
    });
    const r = renderEmail({ subject: "S", content: c }, {}, { lang: "en" });
    expect(r.html).toMatch(/^<!DOCTYPE html><html lang="en">/);
    expect(r.html).toContain('<meta name="color-scheme" content="light dark">');
    expect(r.html).toContain("prefers-color-scheme:dark");
    expect(r.html).toContain('class="em-col" width="67%"');
    expect(r.html).toContain('class="em-col" width="33%"');
    expect(r.html).toContain('class="em-card" width="600"');
    expect(r.text).toBe("left\n\nright");
  });

  it("a page accent of null takes the default accent, and a template's own color wins", () => {
    const nullAccent = {
      ...content(text("m", p(txt("a", "https://x.test"))), button("Go", "https://x.test")),
      page: { ...DEFAULT_EMAIL_PAGE, accent: null },
    };
    // The option's accent colors the link and the button.
    const drawn = renderEmail({ subject: "", content: nullAccent }, {}, { accent: "#aa3300" }).html;
    expect(drawn).toContain('href="https://x.test" style="color:#aa3300');
    expect(drawn).toContain('bgcolor="#aa3300"');
    // No option at all: the old default stays.
    expect(renderEmail({ subject: "", content: nullAccent }, {}).html).toContain("color:#1f4e79");
    // A template's own accent wins over the option.
    const own = {
      ...nullAccent,
      page: { ...nullAccent.page, accent: "#00aa55" },
    };
    const ownDrawn = renderEmail({ subject: "", content: own }, {}, { accent: "#aa3300" }).html;
    expect(ownDrawn).toContain('bgcolor="#00aa55"');
    expect(ownDrawn).toContain("color:#00aa55");
  });

  it("sends the built-in alert with its words and a button", () => {
    const alert = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.type === "alert");
    if (!alert) throw new Error("no alert template");
    const r = renderEmail(alert, {
      "alert.title": "Low filament",
      "alert.severity": "Warning",
      "alert.module": "Filament",
      "alert.message": "PLA black is low.\nOrder more.",
      "alert.link": "http://10.0.0.5:4300/alerts/a1",
      "app.name": "3D Maker Suite",
    });
    expect(r.subject).toBe("Low filament");
    expect(r.unknown).toEqual([]);
    expect(r.text).toBe(
      "Warning · Filament\n\nPLA black is low.\nOrder more.\n\nOpen the alert: http://10.0.0.5:4300/alerts/a1\n\n3D Maker Suite",
    );
    expect(r.html).toContain("<strong>Warning</strong>");
  });
});

describe("email sections (editing)", () => {
  it("adds, duplicates, moves and removes", () => {
    let c = emptyEmailContent();
    const added = addEmailSection(c, "button");
    c = added.content;
    expect(c.sections.map((s) => s.id)).toEqual(["text", "button"]);
    const copy = duplicateEmailSection(c, "text");
    c = copy.content;
    expect(c.sections.map((s) => s.id)).toEqual(["text", "text-2", "button"]);
    c = moveEmailSection(c, "button", 0);
    expect(c.sections.map((s) => s.id)).toEqual(["button", "text", "text-2"]);
    c = removeEmailSection(c, "text");
    expect(c.sections.map((s) => s.id)).toEqual(["button", "text-2"]);
  });
});
