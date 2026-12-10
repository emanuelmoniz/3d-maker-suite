import { z } from "zod";
import { addressVarNames, addressVars } from "../services/address.ts";
import type { LANGUAGES, Preferences } from "./preferences.ts";
import { withBuiltInsFrom } from "./templates.ts";

/** What an email template is for (6.4.0 Step 19); `order` comes later. */
export const EMAIL_TEMPLATE_TYPES = ["alert", "test", "quote"] as const;
export type EmailTemplateType = (typeof EMAIL_TEMPLATE_TYPES)[number];

/** The variables a sender name takes (6.5.0 Step 3); the rest of a message's are no use there. */
export const SENDER_NAME_VARIABLES = ["company.name"] as const;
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
export const TEMPLATE_RECIPIENTS: Partial<
  Record<EmailTemplateType, { variables: readonly string[]; to: readonly string[] }>
> = {
  quote: { variables: ["client.email", "company.email"], to: ["{{client.email}}"] },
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
 * `SENDER_NAME_MAX` characters, `{{company.name}}` its only variable. Empty = the address alone.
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

/**
 * A subject and a Markdown message with `{{variables}}`; one default per type. `senderName` is the
 * name the mailbox shows, empty = the mail server's default (6.5.0 Step 3). `to`, `cc` and `bcc`
 * are what a send window starts with (`TEMPLATE_RECIPIENTS`, 6.5.0 Step 4).
 */
export const emailTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  type: z.enum(EMAIL_TEMPLATE_TYPES),
  subject: z.string().max(300),
  body: z.string().max(20_000),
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
  "appName",
  "company.name",
  ...addressVarNames("company"),
  "company.email",
  "company.phone",
  "company.website",
  "company.vat",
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
};

const builtIn = (type: EmailTemplateType, name: string, subject: string, body: string) => ({
  id: `builtin-${type}`,
  name,
  type,
  subject,
  body,
  senderName: "",
  to: [...(TEMPLATE_RECIPIENTS[type]?.to ?? [])],
  cc: [] as string[],
  bcc: [] as string[],
  isDefault: true,
});

/**
 * The shipped templates, per language (ADR-0025: English data a person edits, not translation keys).
 * Their ids are fixed: a list without one gets it back as shipped, which is also how Reset works.
 */
export const BUILT_IN_EMAIL_TEMPLATES: Record<(typeof LANGUAGES)[number], EmailTemplate[]> = {
  en: [
    builtIn(
      "alert",
      "Alert",
      "{{alert.title}}",
      "**{{alert.severity}} · {{alert.module}}**\n\n{{alert.message}}\n\n[Open the alert]({{alert.link}})\n\n{{appName}}",
    ),
    builtIn(
      "test",
      "Test email",
      "{{appName}}: test email",
      "This is a test email from {{appName}}. Email works.",
    ),
    builtIn(
      "quote",
      "Quote",
      "Quote {{quote.number}} from {{company.name}}",
      "Hello {{client.name}},\n\nHere is quote **{{quote.number}}** for {{project.names}}: {{quote.total}}, valid until {{quote.validUntil}}.\n\nBest regards,\n\n{{user.name}}\n{{company.name}}",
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

/** The variables every type has. `appName` empty = the default name, which the caller translates. */
export const companyVars = (p: Company, defaultAppName: string): Record<string, string> => ({
  appName: p.appName || defaultAppName,
  "company.name": p.companyName,
  ...companyAddressVars(p),
  "company.email": p.companyEmail,
  "company.phone": p.companyPhone,
  "company.website": p.companyWebsite,
  "company.vat": p.companyVat,
});
