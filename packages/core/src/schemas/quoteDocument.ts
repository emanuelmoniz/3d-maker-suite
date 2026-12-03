import { z } from "zod";
import type { Quote } from "./cost.ts";

const label = z.string().max(300);

/**
 * The quote document's words (6.4.0 Step 22), in the language of whoever makes it. The web app fills
 * them from its translation keys (`costs:document.*`), since the server keeps none. `{{name}}`
 * variables are filled on the server with `fillTemplate`.
 */
export const quoteDocumentLabelsSchema = z
  .object({
    title: label,
    number: label,
    date: label,
    validUntil: label,
    /** "VAT: {{vat}}" */
    vat: label,
    /** The line under the quote's details: the client's VAT number, email and phone. */
    clientDetails: label,
    clientVat: label,
    email: label,
    phone: label,
    description: label,
    quantity: label,
    unitPrice: label,
    tax: label,
    amount: label,
    /** Production of a print typed in by hand, with no project. */
    production: label,
    uploadedFiles: label,
    labor: label,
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
    notes: label,
    /** "Page {{page}} of {{pages}}" */
    page: label,
  })
  .strict();

export const quoteDocumentInputSchema = z.object({ labels: quoteDocumentLabelsSchema });

/** Paper sizes the renderer knows. Only A4 is used until document templates (Step 22a). */
export const DOCUMENT_FORMATS = ["A4", "LETTER"] as const;

/** Whether a quote has a document, and whether a save came after it. */
export function quoteDocumentState(q: Pick<Quote, "documentAt" | "updatedAt">) {
  if (!q.documentAt) return "none" as const;
  return q.updatedAt > q.documentAt ? ("stale" as const) : ("fresh" as const);
}

export type QuoteDocumentLabels = z.infer<typeof quoteDocumentLabelsSchema>;
export type QuoteDocumentInput = z.infer<typeof quoteDocumentInputSchema>;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];
