import { z } from "zod";
import type { Quote } from "./cost.ts";
import { documentTemplateSchema } from "./documentTemplates.ts";
import { QUOTE_LINE_COLUMN_KEYS } from "./documentTypes.ts";

const label = z.string().max(300);

/**
 * The quote document's words (6.4.0 Step 22), in the language of whoever makes it. The web app fills
 * them from its translation keys (`costs:document.*`; the columns' from `DOCUMENT_TYPES`), since
 * the server keeps none. `{{name}}`
 * variables are filled on the server with `fillTemplate`. Since 6.5.0 Step 5 the words around the
 * lines and totals (the details' labels, "Notes", the page number) are the template's own text.
 */
export const quoteDocumentLabelsSchema = z
  .object({
    /** The lines table's headers, one per column the type offers (6.5.0 Step 6). */
    columns: z.record(z.enum(QUOTE_LINE_COLUMN_KEYS), label),
    /** Production of a print typed in by hand, with no project. */
    production: label,
    uploadedFiles: label,
    labor: label,
    /** A line added by hand as Other, in the lines table's Type column (6.5.0 Step 12b). */
    other: label,
    /** "{{hours}} h": the labor line's quantity. */
    hours: label,
    subtotal: label,
    discountProduction: label,
    discountLabour: label,
    /** "{{label}} ({{percent}})" */
    discountPercent: label,
    net: label,
    /** "{{name}} ({{percent}})" */
    taxLine: label,
    /** "{{percent}} incl.": a line whose price holds its tax. */
    taxIncluded: label,
    total: label,
  })
  .strict();

export const quoteDocumentInputSchema = z.object({ labels: quoteDocumentLabelsSchema });

const sample = z.string().trim().max(300);

/**
 * A template's preview (6.4.0 Step 22a): the template being edited, and the made-up client, projects
 * and notes in the language of whoever looks, since the server keeps no words of its own.
 */
export const documentPreviewInputSchema = z.object({
  template: documentTemplateSchema,
  labels: quoteDocumentLabelsSchema,
  sample: z.object({
    client: z.object({
      name: sample,
      addressLine1: sample,
      addressLine2: sample,
      postalCode: sample,
      city: sample,
      country: sample,
      vat: sample,
      email: sample,
      phone: sample,
    }),
    projects: z.array(sample).min(1).max(5),
    notes: z.string().max(2000),
  }),
});

const points = z.number();
const rect = z.object({ x: points, y: points, width: points, height: points });

/**
 * The preview's answer (6.5.0 Step 8): the PDF in base64, the page's size and where each section was
 * drawn, in points from the page's top left, one box per page a section is on. The editor outlines
 * the selected section with them and selects the one clicked. Since Step 10, also the envelope's
 * window on the first page (null in Blank), which the editor shows and keeps clear.
 */
export const documentPreviewResultSchema = z.object({
  pdf: z.string(),
  page: z.object({ width: points, height: points }),
  window: rect.nullable(),
  boxes: z.array(
    z.object({
      sectionId: z.string(),
      /** From 0. */
      page: z.number().int().min(0),
      x: points,
      y: points,
      width: points,
      height: points,
    }),
  ),
});

/** Whether a quote has a document, and whether a save came after it. */
export function quoteDocumentState(q: Pick<Quote, "documentAt" | "updatedAt">) {
  if (!q.documentAt) return "none" as const;
  return q.updatedAt > q.documentAt ? ("stale" as const) : ("fresh" as const);
}

export type QuoteDocumentLabels = z.infer<typeof quoteDocumentLabelsSchema>;
export type QuoteDocumentInput = z.infer<typeof quoteDocumentInputSchema>;
export type DocumentPreviewInput = z.infer<typeof documentPreviewInputSchema>;
export type DocumentPreviewResult = z.infer<typeof documentPreviewResultSchema>;
export type DocumentSectionBox = DocumentPreviewResult["boxes"][number];
export type DocumentRect = z.infer<typeof rect>;
