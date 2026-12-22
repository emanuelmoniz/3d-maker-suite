import { z } from "zod";
import {
  type DocumentSectionType,
  type DocumentTemplateType,
  defaultLinesTable,
  defaultTotals,
} from "./documentTypes.ts";
import {
  imageSourceSchema,
  type RichDoc,
  type RichInline,
  richDoc,
  richDocSchema,
  richInlineSchema,
} from "./richText.ts";

/**
 * A document template built from sections (6.5.0 Step 5, ADR-0026): the page, then three zones
 * (a header, the body that flows over the pages, a footer) holding the sections the user adds,
 * orders and styles. Lengths are millimetres, font sizes points.
 */

/**
 * Where the client's address goes, if anywhere (ADR-0026): the right window of a European DL
 * envelope, the left window of a US #10 envelope, or no window at all.
 */
export const DOCUMENT_LAYOUTS = ["euEnvelope", "usEnvelope", "blank"] as const;
export type DocumentLayout = (typeof DOCUMENT_LAYOUTS)[number];

/**
 * The envelope windows, from the page's top left corner, in mm (6.4.0 Step 22 and 22a): DL 110 mm
 * in, 50 mm down, 85 × 40 mm; #10, the page folded in three, 7/8 in in, 2 in down, 4 1/2 × 1 1/8 in.
 */
export const ENVELOPE_WINDOWS: Record<
  Exclude<DocumentLayout, "blank">,
  { x: number; y: number; width: number; height: number }
> = {
  euEnvelope: { x: 110, y: 50, width: 85, height: 40 },
  usEnvelope: { x: 0.875 * 25.4, y: 2 * 25.4, width: 4.5 * 25.4, height: 1.125 * 25.4 },
};
export const hasWindow = (layout: DocumentLayout): layout is "euEnvelope" | "usEnvelope" =>
  layout !== "blank";

/** The sections that only the body takes: they flow with the document. */
export const BODY_ONLY_SECTIONS: readonly DocumentSectionType[] = [
  "linesTable",
  "totals",
  "pageBreak",
];

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const mm = (max: number) => z.number().min(0).max(max);
const points = z.number().min(4).max(72);

/** The logo's size: one side in millimetres, the other following the logo's shape. */
export const documentLogoSizeSchema = z.object({
  by: z.enum(["width", "height"]),
  mm: z.number().min(5).max(150),
});
export type DocumentLogoSize = z.infer<typeof documentLogoSizeSchema>;

const base = {
  /** Unique in the template; the editor (Step 8) finds the section drawn at a place by it. */
  id: z.string().regex(/^[\w-]{1,64}$/),
  spaceAbove: mm(200),
  spaceBelow: mm(200),
  /** Moved to the next page whole rather than split, when it fits on one. */
  keepTogether: z.boolean(),
  /** Left out when it has variables and all of them are empty. */
  hideWhenEmpty: z.boolean(),
};
/**
 * Where a placed section goes on the first page (6.5.0 Step 10): its top left corner from the
 * page's, and its width, in mm. A section without one flows in its zone.
 */
export const sectionPlaceSchema = z.object({
  x: mm(400),
  y: mm(400),
  width: z.number().min(5).max(400),
});
export type SectionPlacement = z.infer<typeof sectionPlaceSchema>;
/** Absent: the section flows. */
const place = { place: sectionPlaceSchema.optional() };

/** The sections that can be placed: the ones that draw something of their own. */
export const PLACEABLE_SECTIONS: readonly DocumentSectionType[] = [
  "text",
  "columns",
  "details",
  "image",
  "divider",
];

/** How text sections write: null takes the page's size and the ink colour. */
const textStyle = {
  fontSize: points.nullable(),
  color: hex.nullable(),
  /** Between two paragraphs, a paragraph and a list, or a list and a paragraph. */
  paragraphSpacing: mm(50),
};

export const textSectionSchema = z.object({
  ...base,
  ...place,
  type: z.literal("text"),
  ...textStyle,
  content: richDocSchema,
});
export const columnsSectionSchema = z.object({
  ...base,
  ...place,
  type: z.literal("columns"),
  ...textStyle,
  gap: mm(100),
  columns: z
    .array(
      z.object({
        /** The column's share of the width: 2 and 1 give two thirds and one third. */
        share: z.number().min(1).max(12),
        content: richDocSchema,
      }),
    )
    .min(2)
    .max(3),
});

/** A labelled value: "Number" over "2026/001". */
export const detailsFieldSchema = z.object({
  label: z.string().max(120),
  value: z.array(richInlineSchema).max(50),
});
export const detailsRowSchema = z.object({
  /** Over the row ("Client details"); empty: none. */
  heading: z.string().max(120),
  fields: z.array(detailsFieldSchema).min(1).max(4),
  valueSize: points,
  spaceBelow: mm(100),
});
/**
 * Rows of labelled values (asked in 6.5.0 Step 5 planning): the first field starts on the left, the
 * last ends on the right, the ones between share a start across the rows, centred on the widest.
 * A row whose values are all empty is left out; an empty value in a row that shows reads "—".
 */
export const detailsSectionSchema = z.object({
  ...base,
  ...place,
  type: z.literal("details"),
  labelSize: points,
  headingSize: points,
  /** The labels and headings; the values are in ink. */
  labelColor: hex,
  rows: z.array(detailsRowSchema).min(1).max(10),
});

export const imageSectionSchema = z.object({
  ...base,
  ...place,
  type: z.literal("image"),
  /** The company logo, or an uploaded image (6.5.0 Step 10). */
  source: imageSourceSchema,
  /** Null: automatic, never enlarging a picture, within 180 × 70 pt. */
  size: documentLogoSizeSchema.nullable(),
  align: z.enum(["left", "center", "right"]),
});
/** The client's address where the envelope's window shows it; what doesn't fit is cut. */
export const envelopeWindowSectionSchema = z.object({
  ...base,
  type: z.literal("envelopeWindow"),
  ...textStyle,
  content: richDocSchema,
});
const align = z.enum(["left", "center", "right"]);

/** A lines table holds up to this many columns (6.5.0 Step 9). */
export const LINES_COLUMNS_MAX = 12;

/**
 * A column of the lines table (6.5.0 Step 9): one of the line's values (a key of the type's
 * declaration, checked with the type), or a text with variables (`line.<key>` and the document's).
 */
export const linesColumnSchema = z.object({
  /** Unique in the table; the editor keys its fields by it. */
  id: z.string().regex(/^[\w-]{1,64}$/),
  source: z.discriminatedUnion("type", [
    z.object({ type: z.literal("value"), key: z.string().min(1).max(64) }),
    z.object({ type: z.literal("text"), content: z.array(richInlineSchema).max(50) }),
  ]),
  /** Empty: the value's name in the reader's language (a text column: no header). */
  header: z.string().max(120),
  /**
   * Automatic: as wide as its widest cell; fixed in mm; or a share of what the others leave
   * (2 and 1 give two thirds and one third).
   */
  width: z.discriminatedUnion("type", [
    z.object({ type: z.literal("auto") }),
    z.object({ type: z.literal("fixed"), mm: z.number().min(3).max(300) }),
    z.object({ type: z.literal("share"), share: z.number().min(1).max(12) }),
  ]),
  align,
  /** Null: the value's own (money as the currency has it); on a duration, hours with decimals. */
  decimals: z.number().int().min(0).max(4).nullable(),
});
export type LinesColumn = z.infer<typeof linesColumnSchema>;

export const linesTableStyleSchema = z.object({
  /** Points, the header and the rows. */
  fontSize: points,
  /** In each cell, mm. */
  padding: mm(10),
  /** Null: none. */
  headerBackground: hex.nullable(),
  headerColor: hex,
  headerBold: z.boolean(),
  color: hex,
  /** Under each row, around every cell, or none. */
  borders: z.enum(["rows", "grid", "none"]),
  borderColor: hex,
  /** Points, the borders and the line under the header. */
  borderWidth: z.number().min(0.1).max(5),
  /** The line under the header, its colour null for the page's accent; null: no line. */
  headerRule: z.object({ color: hex.nullable() }).nullable(),
  /** The background of every other row; null: none. */
  stripe: hex.nullable(),
});

const linesTableSettings = {
  columns: z
    .array(linesColumnSchema)
    .min(1)
    .max(LINES_COLUMNS_MAX)
    .refine((cs) => new Set(cs.map((c) => c.id)).size === cs.length, "Column ids are unique"),
  style: linesTableStyleSchema,
};
/**
 * The document's lines (6.5.0 Step 9: the user's columns and style); the header goes again at the
 * top of each page, and a row is never split.
 */
export const linesTableSectionSchema = z.object({
  ...base,
  type: z.literal("linesTable"),
  ...linesTableSettings,
});
export type DocumentLinesTableSettings = z.infer<z.ZodObject<typeof linesTableSettings>>;

/** A row of the totals: shown or not, its label (empty: the app's words), bold or not. */
export const totalsRowSchema = z.object({
  /** One of the type's totals (`DOCUMENT_TYPES[type].totals`), checked with the type. */
  key: z.string().min(1).max(64),
  show: z.boolean(),
  label: z.string().max(120),
  bold: z.boolean(),
});
export type TotalsRowSettings = z.infer<typeof totalsRowSchema>;

const totalsSettings = {
  /** In the order they are drawn; each of the type's rows once. */
  rows: z
    .array(totalsRowSchema)
    .min(1)
    .max(12)
    .refine((rs) => new Set(rs.map((r) => r.key)).size === rs.length, "Each row once"),
  /** Where the block sits across the page. */
  align,
  /** The block's width, mm. */
  width: z.number().min(30).max(300),
  fontSize: points,
  color: hex,
  /** The total's emphasis: its size, a line above it in the accent, its colour (null: `color`). */
  total: z.object({ fontSize: points, rule: z.boolean(), color: hex.nullable() }),
};
/** The subtotal, discounts, net, taxes and total, kept together (6.5.0 Step 9: the user's rows). */
export const totalsSectionSchema = z.object({
  ...base,
  type: z.literal("totals"),
  ...totalsSettings,
});
export type DocumentTotalsSettings = z.infer<z.ZodObject<typeof totalsSettings>>;
export const spacerSectionSchema = z.object({
  ...base,
  type: z.literal("spacer"),
  height: mm(300),
});
export const dividerSectionSchema = z.object({
  ...base,
  ...place,
  type: z.literal("divider"),
  color: hex,
  /** Points. */
  thickness: z.number().min(0.1).max(5),
});
export const pageBreakSectionSchema = z.object({ ...base, type: z.literal("pageBreak") });

export const documentSectionSchema = z.discriminatedUnion("type", [
  textSectionSchema,
  columnsSectionSchema,
  detailsSectionSchema,
  imageSectionSchema,
  envelopeWindowSectionSchema,
  linesTableSectionSchema,
  totalsSectionSchema,
  spacerSectionSchema,
  dividerSectionSchema,
  pageBreakSectionSchema,
]);
export type DocumentSection = z.infer<typeof documentSectionSchema>;
export type DocumentSectionOf<T extends DocumentSectionType> = Extract<
  DocumentSection,
  { type: T }
>;

const sections = (max: number) => z.array(documentSectionSchema).max(max);

/** 2 since 6.5.0 Step 9: the lines table and the totals hold their settings. */
export const DOCUMENT_CONTENT_VERSION = 2;

/** A template's content: everything but its name, type, paper and layout, which are columns. */
export const documentContentSchema = z.object({
  version: z.literal(DOCUMENT_CONTENT_VERSION),
  page: z.object({
    margins: z.object({ top: mm(60), right: mm(60), bottom: mm(60), left: mm(60) }),
    /** The text's size where a section doesn't set its own. */
    fontSize: z.number().min(6).max(16),
    /** Headings, the line under the lines' header and the one over the total. Null: the default accent (`defaultAccent`, 6.7.0 Step 3c). */
    accent: hex.nullable(),
  }),
  header: z.object({
    /** On the first page only, or on every page. */
    repeat: z.enum(["first", "every"]),
    /** Between the header (or the envelope's window, if lower) and the body. */
    gap: mm(100),
    sections: sections(30),
  }),
  body: z.object({ sections: sections(80) }),
  /**
   * In the bottom margin, `gap` under where the body ends; a footer too tall for the margin moves
   * the body's end up rather than being cut.
   */
  footer: z.object({ gap: mm(100), sections: sections(20) }),
  /** What the template's type asks for besides its sections (the quote: the generic client). */
  options: z.object({
    /** Who `{{client.name}}` names when the quote has no client. */
    genericClient: z.string().trim().min(1).max(120),
  }),
});
export type DocumentContent = z.infer<typeof documentContentSchema>;
export type DocumentZone = "header" | "body" | "footer";
export const DOCUMENT_ZONES: readonly DocumentZone[] = ["header", "body", "footer"];

/**
 * What `content` breaks with `layout`: an envelope layout has one window, in the header; Blank has
 * none; the lines table, totals and page breaks are in the body, at most one lines table and one
 * totals; a placed section isn't in the footer; ids are unique. Empty when it fits.
 */
export function documentContentProblems(layout: DocumentLayout, content: DocumentContent) {
  const problems: string[] = [];
  const ids = new Set<string>();
  const count: Partial<Record<DocumentSectionType, number>> = {};
  for (const zone of DOCUMENT_ZONES)
    for (const s of content[zone].sections) {
      if (ids.has(s.id)) problems.push(`Section id ${s.id} is used twice`);
      ids.add(s.id);
      count[s.type] = (count[s.type] ?? 0) + 1;
      if (zone !== "body" && BODY_ONLY_SECTIONS.includes(s.type))
        problems.push(`A ${s.type} section goes in the body`);
      if (zone !== "header" && s.type === "envelopeWindow")
        problems.push("The envelope window goes in the header");
      // The footer is on every page; a placed section is on the first (6.5.0 Step 10).
      if (zone === "footer" && "place" in s && s.place)
        problems.push("A placed section is in the header or the body");
    }
  if (hasWindow(layout) && count.envelopeWindow !== 1)
    problems.push("An envelope layout has one envelope window");
  if (!hasWindow(layout) && count.envelopeWindow)
    problems.push("A blank layout has no envelope window");
  if ((count.linesTable ?? 0) > 1) problems.push("At most one lines table");
  if ((count.totals ?? 0) > 1) problems.push("At most one totals section");
  return problems;
}

const sectionBase = (id: string) => ({
  id,
  spaceAbove: 0,
  spaceBelow: 0,
  keepTogether: false,
  hideWhenEmpty: false,
});

/**
 * A new section of `type` with nothing in it yet; a lines table and totals as the document type
 * `of` has them by default.
 */
export function newSection<T extends DocumentSectionType>(
  type: T,
  id: string,
  of: DocumentTemplateType = "quote",
): DocumentSectionOf<T> {
  const b = sectionBase(id);
  const text = { fontSize: null, color: null, paragraphSpacing: 1.5 };
  const made: Record<DocumentSectionType, DocumentSection> = {
    text: { ...b, type: "text", ...text, content: richDoc() },
    columns: {
      ...b,
      type: "columns",
      ...text,
      gap: 5,
      columns: [
        { share: 1, content: richDoc() },
        { share: 1, content: richDoc() },
      ],
    },
    details: {
      ...b,
      type: "details",
      labelSize: 8.5,
      headingSize: 9,
      labelColor: "#666666",
      rows: [{ heading: "", fields: [{ label: "", value: [] }], valueSize: 10.5, spaceBelow: 0 }],
    },
    image: { ...b, type: "image", source: "companyLogo", size: null, align: "left" },
    envelopeWindow: { ...b, type: "envelopeWindow", ...text, content: richDoc() },
    linesTable: { ...b, type: "linesTable", ...defaultLinesTable(of) },
    totals: { ...b, type: "totals", ...defaultTotals(of) },
    spacer: { ...b, type: "spacer", height: 5 },
    divider: { ...b, type: "divider", color: "#d9d9d9", thickness: 0.6 },
    pageBreak: { ...b, type: "pageBreak" },
  };
  return made[type] as DocumentSectionOf<T>;
}

/** An id no section of `content` has yet, from `prefix`. */
export function freeSectionId(content: DocumentContent, prefix: string) {
  const used = new Set(DOCUMENT_ZONES.flatMap((z) => content[z].sections.map((s) => s.id)));
  if (!used.has(prefix)) return prefix;
  let n = 2;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

/**
 * `content` for `layout`: going from one envelope to the other keeps the window as it is; to Blank,
 * the window's text becomes a text section at the top of the header, so nothing is lost; from Blank
 * to an envelope, an empty window is added to the header.
 */
export function applyLayout(content: DocumentContent, layout: DocumentLayout): DocumentContent {
  const header = content.header.sections;
  const window = header.find((s) => s.type === "envelopeWindow");
  if (hasWindow(layout)) {
    if (window) return content;
    return {
      ...content,
      header: {
        ...content.header,
        sections: [...header, newSection("envelopeWindow", freeSectionId(content, "window"))],
      },
    };
  }
  if (!window) return content;
  const { type: _, content: text, ...rest } = window;
  const kept: DocumentSection[] = text.content.length
    ? [{ ...rest, type: "text", content: text }]
    : [];
  return {
    ...content,
    header: {
      ...content.header,
      sections: [...kept, ...header.filter((s) => s !== window)],
    },
  };
}

/** What `applyLayout` does to the window, for the editor to say (6.5.0 Step 10). */
export type LayoutChange = "windowMoves" | "windowAdded" | "windowToText" | "windowRemoved";

/**
 * What going from layout `from` to `to` does to `content`, as `applyLayout` does it: between the
 * envelopes the window moves with its content; to Blank its text becomes a text section (or it goes,
 * when empty); from Blank an empty window is added. Null when the layout stays.
 */
export function layoutChange(
  content: DocumentContent,
  from: DocumentLayout,
  to: DocumentLayout,
): LayoutChange | null {
  if (from === to) return null;
  if (hasWindow(to)) return hasWindow(from) ? "windowMoves" : "windowAdded";
  const window = content.header.sections.find((s) => s.type === "envelopeWindow");
  if (!window) return null;
  return window.content.content.length ? "windowToText" : "windowRemoved";
}

/**
 * Content saved before 6.5.0 Step 9 (version 1) as version 2: its lines table and totals get the
 * type's defaults, which draw them as before. Anything else is kept as it is.
 */
export function upgradeDocumentContent(
  content: { version: 1 } & Record<string, unknown>,
  of: DocumentTemplateType,
): DocumentContent {
  const zone = (z: unknown) => {
    const x = z as { sections: Record<string, unknown>[] };
    return {
      ...x,
      sections: x.sections.map((s) =>
        s.type === "linesTable"
          ? { ...defaultLinesTable(of), ...s }
          : s.type === "totals"
            ? { ...defaultTotals(of), ...s }
            : s,
      ),
    };
  };
  return {
    ...content,
    version: DOCUMENT_CONTENT_VERSION,
    header: zone(content.header),
    body: zone(content.body),
    footer: zone(content.footer),
  } as unknown as DocumentContent;
}

export type { RichDoc, RichInline };
