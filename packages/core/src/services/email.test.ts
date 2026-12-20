import { describe, expect, it } from "vitest";
import { emptyEmailContent } from "../schemas/emailSections.ts";
import {
  BUILT_IN_EMAIL_TEMPLATES,
  defaultTemplate,
  EMAIL_TEMPLATE_TYPES,
  EMAIL_VARIABLES,
  emailTemplateInputSchema,
  emailTemplatePatchSchema,
  isTemplateRecipient,
  MAX_RECIPIENTS,
  orderEmailType,
  senderNameSchema,
  smtpFromSchema,
  smtpPortSchema,
  templateRecipientSchema,
  withBuiltIns,
} from "../schemas/emails.ts";
import { fillRecipients, fillTemplate, fromOf, resolveSenderName } from "./email.ts";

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
});

describe("built-in templates", () => {
  it("come back as shipped when removed (reset) and are the default when a type has none", () => {
    const own = {
      id: "x",
      name: "Mine",
      type: "alert" as const,
      subject: "s",
      content: emptyEmailContent(),
      senderName: "",
      to: [],
      cc: [],
      bcc: [],
      isDefault: false,
    };
    const list = withBuiltIns([own]);
    expect(list.map((x) => x.id)).toEqual([
      "x",
      "builtin-alert",
      "builtin-test",
      "builtin-quote",
      "builtin-order_accepted",
      "builtin-order_in_progress",
      "builtin-order_done",
      "builtin-order_canceled",
      "builtin-order",
    ]);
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

describe("order templates (6.6.0 Step 28)", () => {
  it("maps the four default statuses to their type, and any other status to `order`", () => {
    expect(orderEmailType("accepted")).toBe("order_accepted");
    expect(orderEmailType("in_progress")).toBe("order_in_progress");
    expect(orderEmailType("done")).toBe("order_done");
    expect(orderEmailType("canceled")).toBe("order_canceled");
    expect(orderEmailType("shipped")).toBe("order");
    expect(orderEmailType("")).toBe("order");
  });

  it("every variable a built-in uses is one of its type's", () => {
    const names = (value: unknown): string[] =>
      Array.isArray(value)
        ? value.flatMap(names)
        : value && typeof value === "object"
          ? "type" in value && (value as { type?: string }).type === "variable"
            ? [(value as { attrs?: { name?: string } }).attrs?.name ?? ""]
            : Object.values(value).flatMap(names)
          : [];
    const inText = (s: string) =>
      [...s.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1] as string);
    for (const b of BUILT_IN_EMAIL_TEMPLATES.en) {
      const allowed = EMAIL_VARIABLES[b.type];
      const hrefs = b.content.sections
        .filter((s) => s.type === "button")
        .flatMap((s) => inText((s as { href: string }).href));
      for (const name of [...names(b.content), ...inText(b.subject), ...hrefs])
        expect(allowed, `${b.id} uses ${name}`).toContain(name);
    }
  });

  it("each type has exactly one default in the shipped list", () => {
    const list = withBuiltIns([]);
    for (const type of EMAIL_TEMPLATE_TYPES)
      expect(
        list.filter((x) => x.type === type && x.isDefault),
        type,
      ).toHaveLength(1);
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
      "{{app.name}}",
      "{{app.name}} by {{company.name}}",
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
    const base = { name: "N", type: "quote" as const, subject: "s", content: emptyEmailContent() };
    expect(emailTemplateInputSchema.parse(base).senderName).toBe("");
    expect(emailTemplateInputSchema.parse({ ...base, senderName: "BEKKAS" }).senderName).toBe(
      "BEKKAS",
    );
    expect(emailTemplatePatchSchema.parse({ subject: "s" })).toEqual({ subject: "s" });
    expect(emailTemplatePatchSchema.safeParse({ senderName: "a\nb" }).success).toBe(false);
    for (const x of BUILT_IN_EMAIL_TEMPLATES.en) expect(x.senderName).toBe("");
  });

  it("resolves the first name that is something, filling the company name", () => {
    const vars = { "app.name": "Print Lab", "company.name": "Acme" };
    expect(resolveSenderName(["Sales", "BEKKAS"], vars)).toBe("Sales");
    expect(resolveSenderName(["", undefined, "BEKKAS"], vars)).toBe("BEKKAS");
    expect(resolveSenderName(["{{company.name}} Sales"], vars)).toBe("Acme Sales");
    expect(resolveSenderName(["{{app.name}} by {{company.name}}"], vars)).toBe("Print Lab by Acme");
    // A name that is empty once filled falls through to the next one; none at all is "".
    expect(resolveSenderName(["{{company.name}}", "BEKKAS"], { ...vars, "company.name": "" })).toBe(
      "BEKKAS",
    );
    expect(resolveSenderName(["{{company.name}}"], { ...vars, "company.name": "  " })).toBe("");
    expect(resolveSenderName([], vars)).toBe("");
  });

  it("drops line breaks a company name brings, and cuts at 100 characters", () => {
    const vars = { "app.name": "Print Lab", "company.name": "Acme" };
    expect(
      resolveSenderName(["{{company.name}}"], { ...vars, "company.name": "Acme\r\nBcc: x@y.test" }),
    ).toBe("Acme Bcc: x@y.test");
    expect(
      resolveSenderName(["{{app.name}}"], { ...vars, "app.name": "Lab\r\nBcc: x@y.test" }),
    ).toBe("Lab Bcc: x@y.test");
    expect(
      resolveSenderName(["{{company.name}}"], { ...vars, "company.name": "x".repeat(150) }),
    ).toHaveLength(100);
  });

  it("builds nodemailer's from: the address alone without a name", () => {
    expect(fromOf("a@b.test", "")).toBe("a@b.test");
    expect(fromOf("a@b.test", "BEKKAS")).toEqual({ name: "BEKKAS", address: "a@b.test" });
  });
});

describe("default recipients (6.5.0 Step 4)", () => {
  const quote = { name: "Q", type: "quote" as const, subject: "s", content: emptyEmailContent() };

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

  it("ships the quote and order templates to the client, and nothing for alert and test", () => {
    expect(BUILT_IN_EMAIL_TEMPLATES.en.map((x) => [x.type, x.to, x.cc, x.bcc])).toEqual([
      ["alert", [], [], []],
      ["test", [], [], []],
      ["quote", ["{{client.email}}"], [], []],
      ["order_accepted", ["{{client.email}}"], [], []],
      ["order_in_progress", ["{{client.email}}"], [], []],
      ["order_done", ["{{client.email}}"], [], []],
      ["order_canceled", ["{{client.email}}"], [], []],
      ["order", ["{{client.email}}"], [], []],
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

describe("mail server fields (6.6.0 Step 15)", () => {
  it("the port is digits only", () => {
    expect(smtpPortSchema.safeParse("25").success).toBe(true);
    expect(smtpPortSchema.safeParse("587").success).toBe(true);
    for (const bad of ["", "abc", "58 7", "-1"]) {
      expect(smtpPortSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("the From address is the address alone", () => {
    expect(smtpFromSchema.safeParse("app@x.io").success).toBe(true);
    for (const bad of ["", "BEKKAS <app@x.io>", "app@x.io\nBcc: a@b.test"]) {
      expect(smtpFromSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});
