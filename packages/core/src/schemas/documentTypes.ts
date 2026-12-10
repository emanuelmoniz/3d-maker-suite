import { addressVarNames } from "../services/address.ts";
import { DOCUMENT_SECTION_TYPES, type DocumentSectionType } from "./documentSections.ts";

/**
 * What each type of document offers its templates (6.5.0 Step 5, ADR-0026): its variables, its
 * data tables and their columns, its totals, the sections it takes. The renderer reads these and
 * knows no type: `order` comes as a declaration, not as rendering code.
 */

/** What a document template is for (6.4.0 Step 22a); `order` comes later. */
export const DOCUMENT_TEMPLATE_TYPES = ["quote"] as const;
export type DocumentTemplateType = (typeof DOCUMENT_TEMPLATE_TYPES)[number];

export interface DocumentVariableGroup {
  /** `company`, `client`, `quote`, `page`: the editor's menu groups them (Step 7). */
  group: string;
  names: readonly string[];
}

export interface DocumentTableColumn {
  key: string;
  /** Millimetres; null: what the other columns leave. */
  width: number | null;
  align: "left" | "center" | "right";
}

export interface DocumentTypeDeclaration {
  variables: readonly DocumentVariableGroup[];
  /** Filled where the page is known: in the header and the footer. */
  pageVariables: readonly string[];
  tables: { lines: { columns: readonly DocumentTableColumn[] } };
  /** The rows the totals section can show, in their order (Step 9 lets the user pick). */
  totals: readonly string[];
  sections: readonly DocumentSectionType[];
}

const PT = 25.4 / 72;

export const DOCUMENT_TYPES: Record<DocumentTemplateType, DocumentTypeDeclaration> = {
  quote: {
    variables: [
      {
        group: "company",
        names: [
          "company.name",
          ...addressVarNames("company"),
          "company.vat",
          "company.email",
          "company.phone",
          "company.website",
        ],
      },
      {
        group: "client",
        names: [
          "client.name",
          ...addressVarNames("client"),
          "client.vat",
          "client.email",
          "client.phone",
        ],
      },
      {
        group: "quote",
        names: ["quote.number", "quote.date", "quote.validUntil", "quote.total", "quote.notes"],
      },
      { group: "page", names: ["page.number", "page.count"] },
    ],
    pageVariables: ["page.number", "page.count"],
    // The 6.4 document's columns (Step 6 adds every value of a line, Step 9 lets the user build it).
    tables: {
      lines: {
        columns: [
          { key: "description", width: null, align: "left" },
          { key: "quantity", width: 55 * PT, align: "right" },
          { key: "unitPrice", width: 80 * PT, align: "right" },
          { key: "tax", width: 60 * PT, align: "right" },
          { key: "amount", width: 85 * PT, align: "right" },
        ],
      },
    },
    totals: ["subtotal", "discounts", "net", "taxes", "total"],
    sections: DOCUMENT_SECTION_TYPES,
  },
};

/** The variables each type offers, in the order the editor lists them. */
export const DOCUMENT_VARIABLES: Record<DocumentTemplateType, readonly string[]> = {
  quote: DOCUMENT_TYPES.quote.variables.flatMap((g) => g.names),
};
