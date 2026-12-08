import { describe, expect, it } from "vitest";
import {
  BUILT_IN_EMAIL_TEMPLATES,
  defaultTemplate,
  emailTemplateInputSchema,
  emailTemplatePatchSchema,
  withBuiltIns,
} from "../schemas/emails.ts";
import { fillEmail, fillTemplate, renderEmail } from "./email.ts";

describe("fillTemplate", () => {
  it("fills known variables and reports unknown ones as written", () => {
    expect(
      fillTemplate("Hi {{ client.name }}, {{nope}} {{appName}}", {
        "client.name": "Ana",
        appName: "X",
      }),
    ).toEqual({
      text: "Hi Ana, {{nope}} X",
      unknown: ["nope"],
    });
  });

  it("escapes values as literal Markdown", () => {
    expect(fillTemplate("{{v}}", { v: "*a* <b>\nc" }, { markdown: true }).text).toBe(
      "\\*a\\* \\<b\\>\\\nc",
    );
  });
});

describe("renderEmail", () => {
  it("keeps values from adding HTML or formatting, and links still work", () => {
    const r = renderEmail(
      { subject: "{{t}}\nnext", body: "**{{t}}**\n\n[Open]({{link}})" },
      { t: "<script>x</script> *y*", link: "http://host:1/alerts/a_b" },
    );
    expect(r.subject).toBe("<script>x</script> *y* next");
    expect(r.text).toBe("**<script>x</script> *y***\n\n[Open](http://host:1/alerts/a_b)");
    expect(r.html).toBe(
      '<p><strong>&lt;script&gt;x&lt;/script&gt; *y*</strong></p>\n<p><a href="http://host:1/alerts/a_b">Open</a></p>',
    );
    expect(r.unknown).toEqual([]);
  });

  it("leaves out a line of empty variables and keeps variable lines apart", () => {
    const r = renderEmail(
      { subject: "From {{none}}", body: "{{a}}\n{{none}}\n{{b}} {{c}}\n{{none}} {{none}}" },
      { a: "Street 1", b: "1000", c: "Porto", none: "" },
    );
    expect(r.subject).toBe("From");
    expect(r.text).toBe("Street 1\n1000 Porto");
    expect(r.html).toBe("<p>Street 1<br />\n1000 Porto</p>");
  });

  it("keeps a line break inside a value", () => {
    expect(renderEmail({ subject: "", body: "{{a}}" }, { a: "one\ntwo" }).html).toBe(
      "<p>one<br />\ntwo</p>",
    );
  });
});

describe("fillEmail (6.4.0 Step 23)", () => {
  it("fills the quote template as plain text to edit, which renders as the template would", () => {
    const quote = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.type === "quote");
    if (!quote) throw new Error("no quote template");
    const vars = {
      "quote.number": "2026/001",
      "quote.total": "€12.30",
      "quote.validUntil": "31/12/2026",
      "client.name": "Zoë *VIP*",
      "project.names": "Lamp and Vase",
      "user.name": "Sam",
      "company.name": "Acme",
    };
    const f = fillEmail(quote, vars);
    expect(f.subject).toBe("Quote 2026/001 from Acme");
    // Values as they are: the person sees and edits the text itself.
    expect(f.body).toBe(
      "Hello Zoë *VIP*,\n\nHere is quote **2026/001** for Lamp and Vase: €12.30, valid until 31/12/2026.\n\nBest regards,\n\nSam  \nAcme",
    );
    // Sent as written, the name and the company stay on two lines, as from the template.
    const sent = renderEmail({ subject: f.subject, body: f.body }, {});
    expect(sent.html).toContain("<p>Sam<br />\nAcme</p>");
    expect(renderEmail(quote, vars).html).toContain("<p>Sam<br />\nAcme</p>");
  });

  it("leaves out a line whose variables are all empty", () => {
    expect(
      fillEmail(
        { subject: "Hi", body: "{{user.name}}\n{{company.name}}" },
        {
          "user.name": "",
          "company.name": "Acme",
        },
      ).body,
    ).toBe("Acme");
  });
});

describe("built-in templates", () => {
  it("come back as shipped when removed (reset) and are the default when a type has none", () => {
    const own = {
      id: "x",
      name: "Mine",
      type: "alert" as const,
      subject: "s",
      body: "b",
      isDefault: false,
    };
    const list = withBuiltIns([own]);
    expect(list.map((x) => x.id)).toEqual(["x", "builtin-alert", "builtin-test", "builtin-quote"]);
    expect(defaultTemplate([own], "alert")).toEqual(BUILT_IN_EMAIL_TEMPLATES.en[0]);
    expect(defaultTemplate([{ ...own, isDefault: true }], "alert").id).toBe("x");
  });

  it("input and patch (6.5.0 Step 2): no id or default from the client", () => {
    for (const x of BUILT_IN_EMAIL_TEMPLATES.en)
      expect(emailTemplateInputSchema.safeParse(x).success).toBe(true);
    expect(emailTemplatePatchSchema.parse({ subject: "s" })).toEqual({ subject: "s" });
    expect(emailTemplatePatchSchema.safeParse({ isDefault: true }).success).toBe(false);
    expect(emailTemplateInputSchema.safeParse({ name: "", type: "alert" }).success).toBe(false);
  });
});
