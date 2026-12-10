import { z } from "zod";
import { quoteFrame } from "../services/legacyTemplate.ts";
import {
  DOCUMENT_LAYOUTS,
  type DocumentContent,
  documentContentProblems,
  documentContentSchema,
} from "./documentSections.ts";
import {
  DOCUMENT_TEMPLATE_TYPES,
  DOCUMENT_TYPES,
  type DocumentTemplateType,
} from "./documentTypes.ts";
import type { LANGUAGES } from "./preferences.ts";
import type { RichBlock, RichInline, RichMark } from "./richText.ts";
import { withBuiltInsFrom } from "./templates.ts";

/** Paper sizes the renderer knows; a document template picks one. */
export const DOCUMENT_FORMATS = ["A4", "LETTER"] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

/**
 * A document template (ADR-0025, ADR-0026): its name and type, the paper, the layout (where the
 * envelope's window is, if anywhere) and its content, the sections it is built from (6.5.0 Step 5).
 */
const templateShape = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(100),
  type: z.enum(DOCUMENT_TEMPLATE_TYPES),
  isDefault: z.boolean(),
  format: z.enum(DOCUMENT_FORMATS),
  layout: z.enum(DOCUMENT_LAYOUTS),
  content: documentContentSchema,
});

/**
 * What `content` breaks with its document type (6.5.0 Step 9): a lines table column shows a value
 * the type's lines have, the totals hold each of the type's rows once and no other. Empty when it fits.
 */
export function documentTypeProblems(type: DocumentTemplateType, content: DocumentContent) {
  const declared = DOCUMENT_TYPES[type];
  const values = new Set(declared.tables.lines.columns.map((c) => c.key));
  const problems: string[] = [];
  for (const s of [
    ...content.header.sections,
    ...content.body.sections,
    ...content.footer.sections,
  ]) {
    if (s.type === "linesTable")
      for (const c of s.columns)
        if (c.source.type === "value" && !values.has(c.source.key))
          problems.push(`A ${type} line has no value ${c.source.key}`);
    if (s.type === "totals") {
      const keys = s.rows.map((r) => r.key);
      if (keys.length !== declared.totals.length || declared.totals.some((k) => !keys.includes(k)))
        problems.push(`The totals hold the rows ${declared.totals.join(", ")}, each once`);
    }
  }
  return problems;
}

/**
 * The content has to fit the layout (an envelope's window, or none on a blank page) and the type
 * (the lines' values and totals it has).
 */
const fitsLayout = (
  t: {
    type?: DocumentTemplateType;
    layout?: (typeof DOCUMENT_LAYOUTS)[number];
    content?: DocumentContent;
  },
  ctx: z.RefinementCtx,
) => {
  if (!t.content) return;
  const problems = [
    ...(t.layout ? documentContentProblems(t.layout, t.content) : []),
    ...(t.type ? documentTypeProblems(t.type, t.content) : []),
  ];
  for (const message of problems) ctx.addIssue({ code: "custom", path: ["content"], message });
};

export const documentTemplateSchema = templateShape.superRefine(fitsLayout);
export type DocumentTemplate = z.infer<typeof templateShape>;

/**
 * A new or changed template (6.5.0 Step 2): the server gives the id, and the default changes only
 * through `POST /api/document-templates/:id/default`. No field has a `.default()`, so a PATCH
 * leaves out what it doesn't change; a PATCH's `content` replaces the whole content, and one that
 * changes only the layout gets the content fitted to it (`applyLayout`).
 */
const inputShape = templateShape.omit({ id: true, isDefault: true });
export const documentTemplateInputSchema = inputShape.superRefine(fitsLayout);
export type DocumentTemplateInput = z.infer<typeof inputShape>;
export const documentTemplatePatchSchema = inputShape.partial().strict();

/** A template as the API returns it: a row of `document_templates`. */
export const documentTemplateRowSchema = templateShape.extend({
  /** A shipped template (`builtin-<type>`): it can be reset, not removed, and keeps its type. */
  builtIn: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DocumentTemplateRow = z.infer<typeof documentTemplateRowSchema>;

// The built-in quote's text, written out (ADR-0025: English data a person edits, not translation
// keys); the frame around it is the 6.4 document's (`quoteFrame`).
const v = (name: string, marks?: RichMark[]): RichInline => ({
  type: "variable",
  attrs: { name },
  ...(marks && { marks }),
});
const txt = (text: string, marks?: RichMark[]): RichInline => ({
  type: "text",
  text,
  ...(marks && { marks }),
});
const br: RichInline = { type: "hardBreak" };
const lines = (...rows: RichInline[][]): RichInline[] =>
  rows.flatMap((r, i) => (i ? [br, ...r] : r));
const paragraph = (content: RichInline[]): RichBlock => ({ type: "paragraph", content });
const strong: RichMark[] = [{ type: "bold" }, { type: "textStyle", attrs: { color: "#111111" } }];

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
      layout: "euEnvelope",
      content: quoteFrame({
        layout: "euEnvelope",
        accent: "#111111",
        title: [txt("Quote")],
        showLogo: true,
        logoSize: null,
        company: {
          type: "doc",
          content: [
            paragraph(
              lines(
                [v("company.name", strong)],
                [v("company.addressLine1")],
                [v("company.addressLine2")],
                [v("company.postalCode"), txt(" "), v("company.city")],
                [v("company.country")],
                [txt("VAT: "), v("company.vat")],
                [v("company.email")],
                [v("company.phone")],
                [v("company.website")],
              ),
            ),
          ],
        },
        client: {
          type: "doc",
          content: [
            paragraph(
              lines(
                [v("client.name", [{ type: "bold" }])],
                [v("client.addressLine1")],
                [v("client.addressLine2")],
                [v("client.postalCode"), txt(" "), v("client.city")],
                [v("client.country")],
              ),
            ),
          ],
        },
        intro: { type: "doc", content: [] },
        footer: { type: "doc", content: [paragraph([txt("This document is not an invoice.")])] },
        clientDetails: true,
        genericClient: "Final consumer",
      }),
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
