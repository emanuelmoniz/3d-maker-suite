import type { QuoteDocumentLabels } from "@3d-maker-suite/core";

/** What the web app sends from `costs:document.*` to make a quote's document. */
export const DOCUMENT_LABELS: QuoteDocumentLabels = {
  description: "Description",
  quantity: "Qty",
  unitPrice: "Unit price",
  tax: "Tax",
  amount: "Amount",
  production: "Production",
  uploadedFiles: "Uploaded files",
  labor: "Labor",
  hours: "{{hours}} h",
  subtotal: "Subtotal",
  discountProduction: "Discount on production",
  discountLabour: "Discount on labor",
  discountPercent: "{{label}} ({{percent}})",
  net: "Net",
  taxLine: "{{name}} ({{percent}})",
  taxIncluded: "{{percent}} incl.",
  total: "Total",
};
