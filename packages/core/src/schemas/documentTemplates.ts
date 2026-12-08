import { z } from "zod";
import { addressVarNames } from "../services/address.ts";
import type { LANGUAGES } from "./preferences.ts";
import { withBuiltInsFrom } from "./templates.ts";

/** What a document template is for (6.4.0 Step 22a); `order` comes later. */
export const DOCUMENT_TEMPLATE_TYPES = ["quote"] as const;
export type DocumentTemplateType = (typeof DOCUMENT_TEMPLATE_TYPES)[number];

/** Paper sizes the renderer knows; a document template picks one. */
export const DOCUMENT_FORMATS = ["A4", "LETTER"] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

/**
 * Where the branding and the client go (6.4.0 Step 22a, asked by the user): the logo and company
 * on the left with the client in the right window of a European DL envelope, or mirrored, the
 * client in the left window of a US #10 envelope.
 */
export const DOCUMENT_LAYOUTS = ["brandingLeft", "brandingRight"] as const;
export type DocumentLayout = (typeof DOCUMENT_LAYOUTS)[number];

/** The logo's size: one side in millimetres, the other following the logo's shape. */
export const documentLogoSizeSchema = z.object({
  by: z.enum(["width", "height"]),
  mm: z.number().min(5).max(150),
});
export type DocumentLogoSize = z.infer<typeof documentLogoSizeSchema>;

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
  /** A template saved before this field was moved with branding on the left (migration 0168). */
  layout: z.enum(DOCUMENT_LAYOUTS),
  /** One line of plain text with variables: "Quote". */
  title: z.string().trim().max(120),
  showLogo: z.boolean(),
  /** Null: automatic, small and never enlarged. Kept inside the branding's column either way. */
  logoSize: documentLogoSizeSchema.nullable(),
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

/**
 * A new or changed template (6.5.0 Step 2): the server gives the id, and the default changes only
 * through `POST /api/document-templates/:id/default`. No field has a `.default()`, so a PATCH
 * leaves out what it doesn't change.
 */
export const documentTemplateInputSchema = documentTemplateSchema.omit({
  id: true,
  isDefault: true,
});
export type DocumentTemplateInput = z.infer<typeof documentTemplateInputSchema>;
export const documentTemplatePatchSchema = documentTemplateInputSchema.partial().strict();

/** A template as the API returns it: a row of `document_templates`. */
export const documentTemplateRowSchema = documentTemplateSchema.extend({
  /** A shipped template (`builtin-<type>`): it can be reset, not removed, and keeps its type. */
  builtIn: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DocumentTemplateRow = z.infer<typeof documentTemplateRowSchema>;

/** The variables each type offers, in the order the editor lists them. */
export const DOCUMENT_VARIABLES: Record<DocumentTemplateType, readonly string[]> = {
  quote: [
    "company.name",
    ...addressVarNames("company"),
    "company.vat",
    "company.email",
    "company.phone",
    "company.website",
    "client.name",
    ...addressVarNames("client"),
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
      layout: "brandingLeft",
      title: "Quote",
      showLogo: true,
      logoSize: null,
      accent: "#111111",
      clientDetails: true,
      genericClient: "Final consumer",
      company: [
        "**{{company.name}}**",
        "{{company.addressLine1}}",
        "{{company.addressLine2}}",
        "{{company.postalCode}} {{company.city}}",
        "{{company.country}}",
        "VAT: {{company.vat}}",
        "{{company.email}}",
        "{{company.phone}}",
        "{{company.website}}",
      ].join("\n"),
      client: [
        "**{{client.name}}**",
        "{{client.addressLine1}}",
        "{{client.addressLine2}}",
        "{{client.postalCode}} {{client.city}}",
        "{{client.country}}",
      ].join("\n"),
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
