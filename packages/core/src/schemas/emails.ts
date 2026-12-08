import { z } from "zod";
import { addressVarNames, addressVars } from "../services/address.ts";
import type { LANGUAGES, Preferences } from "./preferences.ts";
import { withBuiltInsFrom } from "./templates.ts";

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

/** A new or changed template (6.5.0 Step 2); see `documentTemplateInputSchema`. */
export const emailTemplateInputSchema = emailTemplateSchema.omit({ id: true, isDefault: true });
export type EmailTemplateInput = z.infer<typeof emailTemplateInputSchema>;
export const emailTemplatePatchSchema = emailTemplateInputSchema.partial().strict();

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
