import { describe, expect, it } from "vitest";
import {
  BUILT_IN_EMAIL_TEMPLATES,
  defaultTemplate,
  emailTemplateInputSchema,
  emailTemplatePatchSchema,
  isTemplateRecipient,
  MAX_RECIPIENTS,
  senderNameSchema,
  templateRecipientSchema,
  withBuiltIns,
} from "../schemas/emails.ts";
import {
  fillEmail,
  fillRecipients,
  fillTemplate,
  fromOf,
  renderEmail,
  resolveSenderName,
} from "./email.ts";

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
      senderName: "",
      to: [],
      cc: [],
      bcc: [],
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

describe("sender name (6.5.0 Step 3)", () => {
  it("accepts plain, non-ASCII, quoted and {{company.name}} names, and trims", () => {
    for (const name of [
      "",
      "BEKKAS",
      "Café ☕ Ltd.",
      'Acme, "Inc"',
      "{{company.name}} Sales",
      "x".repeat(100),
    ])
      expect(senderNameSchema.safeParse(name).success).toBe(true);
    expect(senderNameSchema.parse("  BEKKAS  ")).toBe("BEKKAS");
    expect(senderNameSchema.parse("{{ company.name }}")).toBe("{{ company.name }}");
  });

  it("refuses more than 100 characters, line breaks and other variables", () => {
    for (const name of [
      "x".repeat(101),
      "a\nb",
      "a\r\nBcc: x@y.test",
      "a\u2028b",
      "{{client.name}}",
      "{{company.name}} {{appName}}",
    ])
      expect(senderNameSchema.safeParse(name).success, name).toBe(false);
  });

  it("a template's sender name is empty unless given; a patch without it leaves it alone", () => {
    const base = { name: "N", type: "quote" as const, subject: "s", body: "b" };
    expect(emailTemplateInputSchema.parse(base).senderName).toBe("");
    expect(emailTemplateInputSchema.parse({ ...base, senderName: "BEKKAS" }).senderName).toBe(
      "BEKKAS",
    );
    expect(emailTemplatePatchSchema.parse({ subject: "s" })).toEqual({ subject: "s" });
    expect(emailTemplatePatchSchema.safeParse({ senderName: "a\nb" }).success).toBe(false);
    for (const x of BUILT_IN_EMAIL_TEMPLATES.en) expect(x.senderName).toBe("");
  });

  it("resolves the first name that is something, filling the company name", () => {
    expect(resolveSenderName(["Sales", "BEKKAS"], "Acme")).toBe("Sales");
    expect(resolveSenderName(["", undefined, "BEKKAS"], "Acme")).toBe("BEKKAS");
    expect(resolveSenderName(["{{company.name}} Sales"], "Acme")).toBe("Acme Sales");
    // A name that is empty once filled falls through to the next one; none at all is "".
    expect(resolveSenderName(["{{company.name}}", "BEKKAS"], "")).toBe("BEKKAS");
    expect(resolveSenderName(["{{company.name}}"], "  ")).toBe("");
    expect(resolveSenderName([], "Acme")).toBe("");
  });

  it("drops line breaks a company name brings, and cuts at 100 characters", () => {
    expect(resolveSenderName(["{{company.name}}"], "Acme\r\nBcc: x@y.test")).toBe(
      "Acme Bcc: x@y.test",
    );
    expect(resolveSenderName(["{{company.name}}"], "x".repeat(150))).toHaveLength(100);
  });

  it("builds nodemailer's from: the address alone without a name", () => {
    expect(fromOf("a@b.test", "")).toBe("a@b.test");
    expect(fromOf("a@b.test", "BEKKAS")).toEqual({ name: "BEKKAS", address: "a@b.test" });
  });
});

describe("default recipients (6.5.0 Step 4)", () => {
  const quote = { name: "Q", type: "quote" as const, subject: "s", body: "b" };

  it("takes addresses and the declared variables, trimmed, a spaced variable closed up", () => {
    expect(templateRecipientSchema.parse("  client@x.test ")).toBe("client@x.test");
    expect(templateRecipientSchema.parse("{{client.email}}")).toBe("{{client.email}}");
    expect(templateRecipientSchema.parse(" {{ company.email }} ")).toBe("{{company.email}}");
    expect(isTemplateRecipient("{{client.email}}", ["company.email"])).toBe(false);
  });

  it("refuses anything else, naming what it refused", () => {
    for (const bad of ["nope", "{{client.name}}", "a@x.test {{client.email}}", ""]) {
      const parsed = templateRecipientSchema.safeParse(bad);
      expect(parsed.success, bad).toBe(false);
      expect(parsed.error?.issues[0]?.message).toContain(`"${bad}" is not an email address`);
    }
  });

  it("a new template has none unless given, at most MAX_RECIPIENTS in a list", () => {
    expect(emailTemplateInputSchema.parse(quote)).toMatchObject({ to: [], cc: [], bcc: [] });
    const many = Array.from({ length: MAX_RECIPIENTS + 1 }, (_, i) => `u${i}@x.test`);
    expect(emailTemplateInputSchema.safeParse({ ...quote, to: many }).success).toBe(false);
    expect(emailTemplateInputSchema.safeParse({ ...quote, cc: many.slice(1) }).success).toBe(true);
    // A patch without them leaves them alone.
    expect(emailTemplatePatchSchema.parse({ subject: "s" })).toEqual({ subject: "s" });
  });

  it("ships the quote template to the client, and nothing for alert and test", () => {
    expect(BUILT_IN_EMAIL_TEMPLATES.en.map((x) => [x.type, x.to, x.cc, x.bcc])).toEqual([
      ["alert", [], [], []],
      ["test", [], [], []],
      ["quote", ["{{client.email}}"], [], []],
    ]);
  });

  it("fills the variables, naming the ones with no value", () => {
    expect(
      fillRecipients(["{{client.email}}", "b@x.test"], { "client.email": "a@x.test" }),
    ).toEqual({ addresses: ["a@x.test", "b@x.test"], missing: [] });
    expect(
      fillRecipients(["{{client.email}}", "{{company.email}}"], { "client.email": "  " }),
    ).toEqual({ addresses: [], missing: ["client.email", "company.email"] });
  });

  it("lists an address once whatever its case, and keeps a wrong value to be fixed", () => {
    expect(
      fillRecipients(["A@x.test", "{{company.email}}", "o@x.test"], {
        "company.email": "a@x.test",
      }).addresses,
    ).toEqual(["A@x.test", "o@x.test"]);
    expect(fillRecipients(["{{client.email}}"], { "client.email": "not one" }).addresses).toEqual([
      "not one",
    ]);
  });
});
