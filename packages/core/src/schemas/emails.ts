import { z } from "zod";
import type { LANGUAGES, Preferences } from "./preferences.ts";

/** What an email template is for (6.4.0 Step 19); `order` comes later. */
export const EMAIL_TEMPLATE_TYPES = ["alert", "test", "quote"] as const;
export type EmailTemplateType = (typeof EMAIL_TEMPLATE_TYPES)[number];

/** A subject and a Markdown message with `{{variables}}`; one default per type. */
export const emailTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  type: z.enum(EMAIL_TEMPLATE_TYPES),
  subject: z.string().max(300),
  body: z.string().max(20_000),
  isDefault: z.boolean(),
});
export type EmailTemplate = z.infer<typeof emailTemplateSchema>;

export const emailTemplatesSchema = z
  .array(emailTemplateSchema)
  .max(100)
  .refine((list) => new Set(list.map((x) => x.id)).size === list.length, "Template ids repeat")
  .refine(
    (list) =>
      EMAIL_TEMPLATE_TYPES.every(
        (t) => list.filter((x) => x.type === t && x.isDefault).length <= 1,
      ),
    "One default per type",
  );

const COMMON = [
  "appName",
  "company.name",
  "company.address",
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
    "quote.name",
    "quote.total",
    "quote.validUntil",
    "client.name",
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

export const isBuiltInTemplate = (id: string) => id.startsWith("builtin-");

/** The stored list plus any built-in it lacks; a type with no default gets its built-in as default. */
export function withBuiltIns(list: EmailTemplate[], language: (typeof LANGUAGES)[number] = "en") {
  const out = [...list];
  for (const b of BUILT_IN_EMAIL_TEMPLATES[language])
    if (!out.some((x) => x.id === b.id)) out.push({ ...b, isDefault: false });
  return out.map((x) =>
    isBuiltInTemplate(x.id) && !out.some((y) => y.type === x.type && y.isDefault)
      ? { ...x, isDefault: true }
      : x,
  );
}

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

/** The variables every type has. `appName` empty = the default name, which the caller translates. */
export const companyVars = (p: Company, defaultAppName: string): Record<string, string> => ({
  appName: p.appName || defaultAppName,
  "company.name": p.companyName,
  "company.address": [
    p.companyAddressLine1,
    p.companyAddressLine2,
    `${p.companyPostalCode} ${p.companyCity}`.trim(),
    p.companyCountry,
  ]
    .filter(Boolean)
    .join("\n"),
  "company.email": p.companyEmail,
  "company.phone": p.companyPhone,
  "company.website": p.companyWebsite,
  "company.vat": p.companyVat,
});
