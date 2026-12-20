import { z } from "zod";
import { addressVarNames, addressVars } from "../services/address.ts";
import type { DocumentVariableGroup } from "./documentTypes.ts";
import {
  DEFAULT_EMAIL_PAGE,
  EMAIL_CONTENT_VERSION,
  type EmailContent,
  type EmailSection,
  emailContentSchema,
  newEmailSection,
} from "./emailSections.ts";
import type { LANGUAGES, Preferences } from "./preferences.ts";
import type { RichBlock, RichInline } from "./richText.ts";
import { withBuiltInsFrom } from "./templates.ts";

/** What an email template is for (6.4.0 Step 19); the order types came in 6.6.0 Step 28. */
export const EMAIL_TEMPLATE_TYPES = [
  "alert",
  "test",
  "quote",
  "order_accepted",
  "order_in_progress",
  "order_done",
  "order_canceled",
  "order",
] as const;
export type EmailTemplateType = (typeof EMAIL_TEMPLATE_TYPES)[number];

/** The type of one order status: the four defaults have their own, any other status is `order`. */
const ORDER_STATUS_TYPES: Partial<Record<string, EmailTemplateType>> = {
  accepted: "order_accepted",
  in_progress: "order_in_progress",
  done: "order_done",
  canceled: "order_canceled",
};
export const orderEmailType = (status: string): EmailTemplateType =>
  ORDER_STATUS_TYPES[status] ?? "order";

/** The variables a sender name takes (6.5.0 Step 3); the rest of a message's are no use there. */
export const SENDER_NAME_VARIABLES = ["app.name", "company.name"] as const;
export const SENDER_NAME_MAX = 100;

/** One email address, trimmed. */
export const emailAddressSchema = z.string().trim().pipe(z.email());
export const isEmailAddress = (s: string) => emailAddressSchema.safeParse(s).success;

/** To, Cc and Bcc of one send together (6.4.0 Step 23), and so of one template. */
export const MAX_RECIPIENTS = 20;

/**
 * Default To, Cc and Bcc (6.5.0 Step 4): only the types sent from a window have them. Each declares
 * the variables that give an address, and what To starts with on a new template.
 */
const QUOTE_RECIPIENTS = {
  variables: ["client.email", "company.email"],
  to: ["{{client.email}}"],
};
export const TEMPLATE_RECIPIENTS: Partial<
  Record<EmailTemplateType, { variables: readonly string[]; to: readonly string[] }>
> = {
  quote: QUOTE_RECIPIENTS,
  // The order types are sent from a window too (6.6.0 Step 28), with the quote's recipients.
  order_accepted: QUOTE_RECIPIENTS,
  order_in_progress: QUOTE_RECIPIENTS,
  order_done: QUOTE_RECIPIENTS,
  order_canceled: QUOTE_RECIPIENTS,
  order: QUOTE_RECIPIENTS,
};
const RECIPIENT_VARIABLES = [
  ...new Set(Object.values(TEMPLATE_RECIPIENTS).flatMap((r) => r.variables)),
];

/** The variable an entry is, when it is one: `client.email` of `{{client.email}}`. */
export const recipientVariable = (entry: string) => /^\{\{([\w.]+)\}\}$/.exec(entry)?.[1];
/** `{{ client.email }}` as `{{client.email}}`, so it stays one entry when a text is split. */
export const normalizeRecipients = (text: string) =>
  text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, "{{$1}}");

/** An address, or one of `variables`. */
export function isTemplateRecipient(entry: string, variables: readonly string[]) {
  const name = recipientVariable(entry);
  return name ? variables.includes(name) : isEmailAddress(entry);
}

/** One entry of a template's To, Cc or Bcc. Which types take any is the server's rule. */
export const templateRecipientSchema = z
  .string()
  .trim()
  .max(254)
  .overwrite(normalizeRecipients)
  .superRefine((entry, ctx) => {
    if (!isTemplateRecipient(entry, RECIPIENT_VARIABLES))
      ctx.addIssue({
        code: "custom",
        message: `"${entry}" is not an email address, ${RECIPIENT_VARIABLES.map((v) => `{{${v}}}`).join(" or ")}`,
      });
  });
const recipientsSchema = z.array(templateRecipientSchema).max(MAX_RECIPIENTS);

/**
 * The name a mailbox shows for the sender (6.5.0 Step 3): plain text on one line, up to
 * `SENDER_NAME_MAX` characters, `{{app.name}}` and `{{company.name}}` its only variables. Empty = the
 * address alone.
 */
export const senderNameSchema = z
  .string()
  .trim()
  .max(SENDER_NAME_MAX)
  .refine((s) => !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(s), "No line breaks")
  .refine(
    (s) =>
      [...s.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].every((m) =>
        (SENDER_NAME_VARIABLES as readonly string[]).includes(m[1] as string),
      ),
    `Only ${SENDER_NAME_VARIABLES.map((v) => `{{${v}}}`).join(", ")} can be used in a name`,
  );

/** The mail server's port, as typed. */
export const smtpPortSchema = z.string().regex(/^\d+$/);
/** The From address alone: the name the mailbox shows is the sender name (6.5.0 Step 3). */
export const smtpFromSchema = z
  .string()
  .min(1)
  .refine((s) => !/[<>\r\n]/.test(s), "Only the address: the name goes in Sender name");

/**
 * A subject with `{{variables}}` and a message built from sections (6.5.0 Step 11, `content`;
 * Markdown before); one default per type. `senderName` is the
 * name the mailbox shows, empty = the mail server's default (6.5.0 Step 3). `to`, `cc` and `bcc`
 * are what a send window starts with (`TEMPLATE_RECIPIENTS`, 6.5.0 Step 4).
 */
export const emailTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  type: z.enum(EMAIL_TEMPLATE_TYPES),
  subject: z.string().max(300),
  content: emailContentSchema,
  senderName: senderNameSchema,
  to: recipientsSchema,
  cc: recipientsSchema,
  bcc: recipientsSchema,
  isDefault: z.boolean(),
});
export type EmailTemplate = z.infer<typeof emailTemplateSchema>;

/** A new or changed template (6.5.0 Step 2); see `documentTemplateInputSchema`. */
const emailTemplateFields = emailTemplateSchema.omit({ id: true, isDefault: true });
/**
 * A new template may leave out the sender name (6.5.0 Step 3: empty, the mail server's) and the
 * recipients (6.5.0 Step 4: none).
 */
export const emailTemplateInputSchema = emailTemplateFields.extend({
  senderName: senderNameSchema.default(""),
  to: recipientsSchema.default([]),
  cc: recipientsSchema.default([]),
  bcc: recipientsSchema.default([]),
});
export type EmailTemplateInput = z.infer<typeof emailTemplateInputSchema>;
// Not from the input schema: its defaults would reset what a patch leaves out.
export const emailTemplatePatchSchema = emailTemplateFields.partial().strict();

/** A template as the API returns it: a row of `email_templates`. */
export const emailTemplateRowSchema = emailTemplateSchema.extend({
  builtIn: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type EmailTemplateRow = z.infer<typeof emailTemplateRowSchema>;

const COMMON = [
  // `appName` until 6.5.0 Step 11: a rich-text variable's name has a dot.
  "app.name",
  "company.name",
  ...addressVarNames("company"),
  "company.email",
  "company.phone",
  "company.website",
  "company.vat",
] as const;

/** The variables the order types share (6.6.0 Step 28). */
const ORDER_VARIABLES = [
  ...COMMON,
  "order.number",
  "order.status",
  "order.price",
  "quote.number",
  "quote.clientReference",
  "client.name",
  "client.email",
  ...addressVarNames("client"),
  "project.names",
  "user.name",
] as const;

/** The variables each type offers, in the order the editor lists them. */
export const EMAIL_VARIABLES: Record<EmailTemplateType, readonly string[]> = {
  alert: [
    ...COMMON,
    "alert.title",
    "alert.message",
    "alert.severity",
    "alert.module",
    "alert.link",
  ],
  test: COMMON,
  quote: [
    ...COMMON,
    "quote.number",
    "quote.total",
    "quote.validUntil",
    "quote.clientReference",
    "client.name",
    "client.email",
    ...addressVarNames("client"),
    "project.names",
    "user.name",
  ],
  // One list for the five order types (6.6.0 Step 28): the order's own, the quote's number and the
  // client's reference, and what the client and project ones need.
  order_accepted: ORDER_VARIABLES,
  order_in_progress: ORDER_VARIABLES,
  order_done: ORDER_VARIABLES,
  order_canceled: ORDER_VARIABLES,
  order: ORDER_VARIABLES,
};

/**
 * The variables of `type` in groups, as the rich-text editor's Variable menu lists them: by the
 * name's first part (`company`, `quote`...), in the list's order.
 */
export function emailVariableGroups(type: EmailTemplateType): DocumentVariableGroup[] {
  const groups: DocumentVariableGroup[] = [];
  for (const name of EMAIL_VARIABLES[type]) {
    const group = name.split(".")[0] as string;
    const at = groups.find((g) => g.group === group);
    if (at) (at.names as string[]).push(name);
    else groups.push({ group, names: [name] });
  }
  return groups;
}

// The built-ins' words, as data (ADR-0025): a text piece, a bold one, a variable, a paragraph.
const txt = (text: string, bold = false): RichInline => ({
  type: "text",
  text,
  ...(bold && { marks: [{ type: "bold" as const }] }),
});
const v = (name: string, bold = false): RichInline => ({
  type: "variable",
  attrs: { name },
  ...(bold && { marks: [{ type: "bold" as const }] }),
});
const br: RichInline = { type: "hardBreak" };
const para = (...content: RichInline[]): RichBlock => ({ type: "paragraph", content });
const text = (id: string, ...blocks: RichBlock[]): EmailSection => ({
  ...newEmailSection("text", id),
  content: { type: "doc", content: blocks },
});
const content = (...sections: EmailSection[]): EmailContent => ({
  version: EMAIL_CONTENT_VERSION,
  page: { ...DEFAULT_EMAIL_PAGE },
  sections,
});

const builtIn = (type: EmailTemplateType, name: string, subject: string, c: EmailContent) => ({
  id: `builtin-${type}`,
  name,
  type,
  subject,
  content: c,
  senderName: "",
  to: [...(TEMPLATE_RECIPIENTS[type]?.to ?? [])],
  cc: [] as string[],
  bcc: [] as string[],
  isDefault: true,
});

/**
 * The shipped templates, per language (ADR-0025: English data a person edits, not translation keys).
 * Their ids are fixed: a list without one gets it back as shipped, which is also how Reset works.
 * 6.5.0 Step 11: the same words as the Markdown ones before, as sections; the alert's link is a
 * button, left out like the link was when the server has no public address.
 */
export const BUILT_IN_EMAIL_TEMPLATES: Record<(typeof LANGUAGES)[number], EmailTemplate[]> = {
  en: [
    builtIn(
      "alert",
      "Alert",
      "{{alert.title}}",
      content(
        text(
          "message",
          para(v("alert.severity", true), txt(" · ", true), v("alert.module", true)),
          para(v("alert.message")),
        ),
        {
          ...newEmailSection("button", "open"),
          label: "Open the alert",
          href: "{{alert.link}}",
        },
        text("signature", para(v("app.name"))),
      ),
    ),
    builtIn(
      "test",
      "Test email",
      "{{app.name}}: test email",
      content(
        text(
          "message",
          para(txt("This is a test email from "), v("app.name"), txt(". Email works.")),
        ),
      ),
    ),
    builtIn(
      "quote",
      "Quote",
      "Quote {{quote.number}} from {{company.name}}",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("Here is quote "),
            v("quote.number", true),
            txt(" for "),
            v("project.names"),
            txt(": "),
            v("quote.total"),
            txt(", valid until "),
            v("quote.validUntil"),
            txt("."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
    builtIn(
      "order_accepted",
      "Order accepted",
      "Order {{order.number}} from {{company.name}}: accepted",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("Thank you. Your order "),
            v("order.number", true),
            txt(" for "),
            v("project.names"),
            txt(" is confirmed. The price is "),
            v("order.price"),
            txt("."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
    builtIn(
      "order_in_progress",
      "Order in progress",
      "Order {{order.number}} from {{company.name}}: in progress",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("We have started on your order "),
            v("order.number", true),
            txt(" for "),
            v("project.names"),
            txt("."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
    builtIn(
      "order_done",
      "Order done",
      "Order {{order.number}} from {{company.name}}: done",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("Your order "),
            v("order.number", true),
            txt(" for "),
            v("project.names"),
            txt(" is done."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
    builtIn(
      "order_canceled",
      "Order canceled",
      "Order {{order.number}} from {{company.name}}: canceled",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("Your order "),
            v("order.number", true),
            txt(" for "),
            v("project.names"),
            txt(" was canceled."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
    builtIn(
      "order",
      "Order, other status",
      "Order {{order.number}} from {{company.name}}: {{order.status}}",
      content(
        text(
          "message",
          para(txt("Hello "), v("client.name"), txt(",")),
          para(
            txt("The status of your order "),
            v("order.number", true),
            txt(" for "),
            v("project.names"),
            txt(" is now "),
            v("order.status"),
            txt("."),
          ),
          para(txt("Best regards,")),
          para(v("user.name"), br, v("company.name")),
        ),
      ),
    ),
  ],
};

/** The stored list plus any built-in it lacks; a type with no default gets its built-in as default. */
export const withBuiltIns = (list: EmailTemplate[], language: (typeof LANGUAGES)[number] = "en") =>
  withBuiltInsFrom(list, BUILT_IN_EMAIL_TEMPLATES[language]);

export const defaultTemplate = (list: EmailTemplate[], type: EmailTemplateType) =>
  withBuiltIns(list).find((x) => x.type === type && x.isDefault) as EmailTemplate;

type Company = Pick<
  Preferences,
  | "appName"
  | "companyName"
  | "companyAddressLine1"
  | "companyAddressLine2"
  | "companyPostalCode"
  | "companyCity"
  | "companyCountry"
  | "companyEmail"
  | "companyPhone"
  | "companyWebsite"
  | "companyVat"
>;

/** `company.addressLine1` and so on, from the five preferences. */
export const companyAddressVars = (p: Company) =>
  addressVars("company", {
    addressLine1: p.companyAddressLine1,
    addressLine2: p.companyAddressLine2,
    postalCode: p.companyPostalCode,
    city: p.companyCity,
    country: p.companyCountry,
  });

/**
 * The variables every type has. The app's name empty = the default name, which the caller
 * translates. `appName` is its name before 6.5.0 Step 11, still filled for a subject written then.
 */
export const companyVars = (p: Company, defaultAppName: string): Record<string, string> => ({
  "app.name": p.appName || defaultAppName,
  appName: p.appName || defaultAppName,
  "company.name": p.companyName,
  ...companyAddressVars(p),
  "company.email": p.companyEmail,
  "company.phone": p.companyPhone,
  "company.website": p.companyWebsite,
  "company.vat": p.companyVat,
});
