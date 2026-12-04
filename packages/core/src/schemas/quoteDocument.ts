import { z } from "zod";
import type { Quote } from "./cost.ts";
import { documentTemplateSchema } from "./documentTemplates.ts";

const label = z.string().max(300);

/**
 * The quote document's words (6.4.0 Step 22), in the language of whoever makes it. The web app fills
 * them from its translation keys (`costs:document.*`), since the server keeps none. `{{name}}`
 * variables are filled on the server with `fillTemplate`.
 */
export const quoteDocumentLabelsSchema = z
  .object({
    number: label,
    date: label,
    validUntil: label,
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

/** Whether a quote has a document, and whether a save came after it. */
export function quoteDocumentState(q: Pick<Quote, "documentAt" | "updatedAt">) {
  if (!q.documentAt) return "none" as const;
  return q.updatedAt > q.documentAt ? ("stale" as const) : ("fresh" as const);
}

export type QuoteDocumentLabels = z.infer<typeof quoteDocumentLabelsSchema>;
export type QuoteDocumentInput = z.infer<typeof quoteDocumentInputSchema>;
export type DocumentPreviewInput = z.infer<typeof documentPreviewInputSchema>;
