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

/**
 * What a table cell holds (6.5.0 Step 6): numbers stay numbers, and the renderer formats them in
 * the user's language, currency and units.
 */
export const DOCUMENT_VALUE_KINDS = [
  "text",
  "number",
  "money",
  "percent",
  "duration",
  "weight",
  "length",
  "list",
  "colors",
] as const;
export type DocumentValueKind = (typeof DOCUMENT_VALUE_KINDS)[number];

/** A filament colour: its name when a spool gives one, its hex when known. */
export interface DocumentColor {
  name: string | null;
  hex: string | null;
}

/** A cell's value, by kind. Money in minor units, durations in seconds, grams, metres. */
export type DocumentValue =
  | { kind: "text"; value: string }
  /** `hours`: a quantity of hours (the labour line), "1.5 h". */
  | { kind: "number"; value: number; hours?: boolean }
  | { kind: "money"; value: number }
  /** `included`: the price holds this tax, "23% incl.". */
  | { kind: "percent"; value: number; included?: boolean }
  | { kind: "duration"; value: number }
  | { kind: "weight"; value: number }
  | { kind: "length"; value: number }
  | { kind: "list"; value: string[] }
  | { kind: "colors"; value: DocumentColor[] };

export interface DocumentTableColumn {
  key: string;
  /** The i18n key of its header; the web app sends the words (`QuoteDocumentLabels.columns`). */
  label: string;
  /** What its cells hold. */
  kind: DocumentValueKind;
  /** Millimetres; null: what the other columns leave. */
  width: number | null;
  align: "left" | "center" | "right";
}

/** The lines table: every column a line can fill, and the ones a template shows until Step 9. */
export interface DocumentLinesTable {
  columns: readonly DocumentTableColumn[];
  defaultColumns: readonly string[];
}

export interface DocumentTypeDeclaration {
  variables: readonly DocumentVariableGroup[];
  /** Filled where the page is known: in the header and the footer. */
  pageVariables: readonly string[];
  tables: { lines: DocumentLinesTable };
  /** The rows the totals section can show, in their order (Step 9 lets the user pick). */
  totals: readonly string[];
  sections: readonly DocumentSectionType[];
}

const PT = 25.4 / 72;

/**
 * Every value a quote line holds (6.5.0 Step 6, agreed with the user), as the lines table's
 * columns. Figures are per print; the amounts are for the line. `quoteLineValues` fills them.
 */
export const QUOTE_LINE_COLUMN_KEYS = [
  "description",
  "quantity",
  "unitPrice",
  "tax",
  "amount",
  "taxName",
  "taxRate",
  "taxAmount",
  "discount",
  "discountPercent",
  "projectName",
  "projectNumber",
  "projectDescription",
  "projectTags",
  "clientReference",
  "plates",
  "materials",
  "colors",
  "grams",
  "length",
  "printTime",
  "productionCost",
  "materialCost",
  "energyCost",
  "wearCost",
  "maintenanceCost",
  "failureMargin",
  "markup",
] as const;
export type QuoteLineColumnKey = (typeof QUOTE_LINE_COLUMN_KEYS)[number];

const column = (
  key: QuoteLineColumnKey,
  label: string,
  kind: DocumentValueKind,
  width: number | null,
  align: DocumentTableColumn["align"] = "right",
): DocumentTableColumn => ({ key, label, kind, width, align });

/** The quote's lines table: the 6.4 document's five columns first, their widths as they were. */
const QUOTE_LINE_COLUMNS: readonly DocumentTableColumn[] = [
  column("description", "costs:document.description", "text", null, "left"),
  column("quantity", "costs:document.quantity", "number", 55 * PT),
  column("unitPrice", "costs:document.unitPrice", "money", 80 * PT),
  column("tax", "costs:document.tax", "percent", 60 * PT),
  column("amount", "costs:document.amount", "money", 85 * PT),
  column("taxName", "costs:document.columns.taxName", "text", null, "left"),
  column("taxRate", "costs:document.columns.taxRate", "percent", 60 * PT),
  column("taxAmount", "costs:document.columns.taxAmount", "money", 80 * PT),
  column("discount", "costs:document.columns.discount", "money", 80 * PT),
  column("discountPercent", "costs:document.columns.discountPercent", "percent", 60 * PT),
  column("projectName", "costs:document.columns.projectName", "text", null, "left"),
  column("projectNumber", "costs:document.columns.projectNumber", "text", 45 * PT, "left"),
  column("projectDescription", "costs:document.columns.projectDescription", "text", null, "left"),
  column("projectTags", "costs:document.columns.projectTags", "list", null, "left"),
  column("clientReference", "costs:document.columns.clientReference", "text", null, "left"),
  column("plates", "costs:document.columns.plates", "number", 45 * PT),
  column("materials", "costs:document.columns.materials", "list", null, "left"),
  column("colors", "costs:document.columns.colors", "colors", null, "left"),
  column("grams", "costs:document.columns.grams", "weight", 60 * PT),
  column("length", "costs:document.columns.length", "length", 60 * PT),
  column("printTime", "costs:document.columns.printTime", "duration", 65 * PT),
  column("productionCost", "costs:document.columns.productionCost", "money", 80 * PT),
  column("materialCost", "costs:document.columns.materialCost", "money", 80 * PT),
  column("energyCost", "costs:document.columns.energyCost", "money", 80 * PT),
  column("wearCost", "costs:document.columns.wearCost", "money", 80 * PT),
  column("maintenanceCost", "costs:document.columns.maintenanceCost", "money", 80 * PT),
  column("failureMargin", "costs:document.columns.failureMargin", "money", 80 * PT),
  column("markup", "costs:document.columns.markup", "money", 80 * PT),
];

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
        names: [
          "quote.number",
          "quote.date",
          "quote.validUntil",
          "quote.total",
          "quote.notes",
          "quote.clientReference",
        ],
      },
      { group: "page", names: ["page.number", "page.count"] },
    ],
    pageVariables: ["page.number", "page.count"],
    // Every value of a line (Step 6); a template shows the 6.4 columns until Step 9 lets it pick.
    tables: {
      lines: {
        columns: QUOTE_LINE_COLUMNS,
        defaultColumns: ["description", "quantity", "unitPrice", "tax", "amount"],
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
