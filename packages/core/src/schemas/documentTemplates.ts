import { z } from "zod";
import type { LANGUAGES } from "./preferences.ts";
import { oneDefaultPerType, uniqueIds, withBuiltInsFrom } from "./templates.ts";

/** What a document template is for (6.4.0 Step 22a); `order` comes later. */
export const DOCUMENT_TEMPLATE_TYPES = ["quote"] as const;
export type DocumentTemplateType = (typeof DOCUMENT_TEMPLATE_TYPES)[number];

/** Paper sizes the renderer knows; a document template picks one. */
export const DOCUMENT_FORMATS = ["A4", "LETTER"] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

/** A text block: Markdown (a subset, see `documentText`) with `{{variables}}`. */
const block = z.string().max(5000);

/**
 * How a document looks (ADR-0025, 6.4.0 Step 22a). The page's frame is fixed (the logo, the
 * envelope window, the lines, the totals, the page numbers); the template picks the paper, the
 * title, the colour, and writes the blocks around it.
 */
export const documentTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  type: z.enum(DOCUMENT_TEMPLATE_TYPES),
  isDefault: z.boolean(),
  format: z.enum(DOCUMENT_FORMATS),
  /** One line of plain text with variables: "Quote". */
  title: z.string().trim().max(120),
  showLogo: z.boolean(),
  /** The title, the line under the table's header and the one over the total. */
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** The line with the client's VAT number, email and phone under the quote's details. */
  clientDetails: z.boolean(),
  /** Who the client block names when the quote has no client. */
  genericClient: z.string().trim().min(1).max(120),
  /** Under the logo, left of the envelope window. */
  company: block,
  /** In the envelope window; what doesn't fit is cut. */
  client: block,
  /** Above the lines. */
  intro: block,
  /** At the bottom of every page. */
  footer: z.string().max(1000),
});
export type DocumentTemplate = z.infer<typeof documentTemplateSchema>;

export const documentTemplatesSchema = z
  .array(documentTemplateSchema)
  .max(100)
  .refine(uniqueIds, "Template ids repeat")
  .refine(oneDefaultPerType(DOCUMENT_TEMPLATE_TYPES), "One default per type");

/** The variables each type offers, in the order the editor lists them. */
export const DOCUMENT_VARIABLES: Record<DocumentTemplateType, readonly string[]> = {
  quote: [
    "company.name",
    "company.address",
    "company.vat",
    "company.email",
    "company.phone",
    "company.website",
    "client.name",
    "client.address",
    "client.vat",
    "client.email",
    "client.phone",
    "quote.number",
    "quote.date",
    "quote.validUntil",
    "quote.total",
  ],
};

/**
 * The shipped templates, per language (ADR-0025: English data a person edits, not translation keys).
 * Their ids are fixed: a list without one gets it back as shipped, which is also how Reset works.
 */
export const BUILT_IN_DOCUMENT_TEMPLATES: Record<(typeof LANGUAGES)[number], DocumentTemplate[]> = {
  en: [
    {
      id: "builtin-quote",
      name: "Quote",
      type: "quote",
      isDefault: true,
      format: "A4",
      title: "Quote",
      showLogo: true,
      accent: "#111111",
      clientDetails: true,
      genericClient: "Final consumer",
      company: [
        "**{{company.name}}**",
        "{{company.address}}",
        "VAT: {{company.vat}}",
        "{{company.email}}",
        "{{company.phone}}",
        "{{company.website}}",
      ].join("\n"),
      client: "**{{client.name}}**\n{{client.address}}",
      intro: "",
      footer: "This document is not an invoice.",
    },
  ],
};

export const withBuiltInDocuments = (
  list: DocumentTemplate[],
  language: (typeof LANGUAGES)[number] = "en",
) => withBuiltInsFrom(list, BUILT_IN_DOCUMENT_TEMPLATES[language]);

export const defaultDocumentTemplate = (list: DocumentTemplate[], type: DocumentTemplateType) =>
  withBuiltInDocuments(list).find((x) => x.type === type && x.isDefault) as DocumentTemplate;

/** The template a document of `type` uses: the one picked, if it is still there, else the default. */
export const documentTemplateFor = (
  list: DocumentTemplate[],
  type: DocumentTemplateType,
  id: string | null | undefined,
) =>
  withBuiltInDocuments(list).find((x) => x.id === id && x.type === type) ??
  defaultDocumentTemplate(list, type);
