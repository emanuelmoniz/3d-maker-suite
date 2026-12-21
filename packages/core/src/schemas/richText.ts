import { z } from "zod";

/**
 * Rich text in templates (6.5.0 Step 5, ADR-0026): a restricted ProseMirror document as the Tiptap 3
 * editor writes it (Step 7). Only the nodes and marks the renderers draw are accepted; an attribute
 * the editor adds and no renderer reads (`target`, `rel`, `class`, `fontFamily`...) is dropped, and
 * the editor's `null` for "not set" is taken as unset.
 */

/** Links the documents and emails keep: the web, mail and phone; anything else is refused. */
export const SAFE_LINK = /^(https?:|mailto:|tel:)/i;
/** The schemes a link's text doesn't show twice (6.6.0 Step 29): `mailto:a@b` against `a@b`. */
export const LINK_SCHEME_SHOWN = /^(mailto:|tel:)/i;
/** An address that starts with a variable, checked once it is filled. */
export const VARIABLE_FIRST = /^\{\{\s*[\w.]+\s*\}\}/;
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
/** "12pt": the size the editor's font-size control writes. */
const fontSize = z
  .string()
  .regex(/^\d{1,2}(\.\d{1,2})?pt$/)
  .refine((s) => {
    const n = Number.parseFloat(s);
    return n >= 4 && n <= 72;
  }, "Between 4 and 72 pt");
const align = z.enum(["left", "center", "right"]);

export const RICH_TEXT_LIMITS = {
  /** Characters in one text node. */
  text: 5000,
  /** Nodes in one document, text included. */
  nodes: 4000,
  /** Lists inside lists. */
  listDepth: 4,
  tableColumns: 20,
  tableRows: 200,
} as const;

export const richMarkSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({ type: z.literal("underline") }),
  z.object({ type: z.literal("strike") }),
  z.object({
    type: z.literal("link"),
    attrs: z.object({
      // A variable may give the address (`{{company.website}}`); filled, it must still be safe.
      href: z
        .string()
        .trim()
        .min(1)
        .max(2000)
        .refine(
          (s) => SAFE_LINK.test(s) || VARIABLE_FIRST.test(s),
          "Only http(s), mailto and tel links",
        ),
    }),
  }),
  z.object({
    type: z.literal("textStyle"),
    attrs: z.object({ color: hex.nullish(), fontSize: fontSize.nullish() }),
  }),
]);
export type RichMark = z.infer<typeof richMarkSchema>;

/** A variable's name as `{{name}}` writes it: `client.name`, `page.number`. */
export const VARIABLE_NAME = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;

const marks = z.array(richMarkSchema).max(8).optional();
export const richTextNodeSchema = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(RICH_TEXT_LIMITS.text),
  marks,
});
/** A variable, a chip in the editor; filled when the document is made. */
export const richVariableSchema = z.object({
  type: z.literal("variable"),
  attrs: z.object({
    name: z.string().max(100).regex(VARIABLE_NAME),
    /** Shown when the value is empty ("—"); without one, a line of empty variables is left out. */
    fallback: z.string().max(60).nullish(),
  }),
  marks,
});
export const richHardBreakSchema = z.object({ type: z.literal("hardBreak"), marks });
export const richInlineSchema = z.discriminatedUnion("type", [
  richTextNodeSchema,
  richVariableSchema,
  richHardBreakSchema,
]);
export type RichInline = z.infer<typeof richInlineSchema>;

/** A `{{name}}` written as text: the name must have a dot, as `VARIABLE_NAME` has it. */
const VARIABLE_IN_TEXT = /\{\{\s*([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)\s*\}\}/g;

const piece = (text: string, marks: RichMark[] | undefined): RichInline => ({
  type: "text",
  text,
  ...(marks && { marks }),
});

/**
 * A text node cut at its `{{name}}` text (6.6.0 Step 22): a variable node at each match, the rest
 * text nodes, none empty, each with the node's marks when it has them. A name without a dot
 * (`{{nope}}`) stays text, as today. No match: `[node]`.
 */
export function splitVariables(node: z.infer<typeof richTextNodeSchema>): RichInline[] {
  const out: RichInline[] = [];
  let last = 0;
  for (const m of node.text.matchAll(VARIABLE_IN_TEXT)) {
    const start = m.index ?? 0;
    if (start > last) out.push(piece(node.text.slice(last, start), node.marks));
    out.push({
      type: "variable",
      attrs: { name: m[1] as string },
      ...(node.marks && { marks: node.marks }),
    });
    last = start + m[0].length;
  }
  if (!out.length) return [node];
  if (last < node.text.length) out.push(piece(node.text.slice(last), node.marks));
  return out;
}

const EMAIL_ADDRESS = /^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/;
const BARE_WEB = /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?([/?#]\S*)?$/u;

/**
 * A filled address as a link the app keeps (6.6.0 Step 22): as it is when `SAFE_LINK` fits it,
 * `mailto:` before an email, `https://` before a bare web address (`www.example.com`, the example
 * the settings give); null when no link can be made (`javascript:…`, `data:…`, empty). Since
 * 6.6.0 Step 29 a `tel:` address loses its whitespace, so the link dials (`tel:+351 912 345 678`).
 */
export function linkHref(address: string): string | null {
  const a = address.trim();
  if (!a) return null;
  if (SAFE_LINK.test(a)) return /^tel:/i.test(a) ? a.replace(/\s+/g, "") : a;
  if (EMAIL_ADDRESS.test(a)) return `mailto:${a}`;
  if (BARE_WEB.test(a)) return `https://${a}`;
  return null;
}

const inlines = z.array(richInlineSchema).max(2000).optional();
export const richParagraphSchema = z.object({
  type: z.literal("paragraph"),
  attrs: z.object({ textAlign: align.nullish() }).optional(),
  content: inlines,
});
export const richHeadingSchema = z.object({
  type: z.literal("heading"),
  attrs: z.object({
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    textAlign: align.nullish(),
  }),
  content: inlines,
});

export interface RichListItem {
  type: "listItem";
  content: (RichParagraph | RichBulletList | RichOrderedList)[];
}
export interface RichBulletList {
  type: "bulletList";
  content: RichListItem[];
}
export interface RichOrderedList {
  type: "orderedList";
  attrs?: { start?: number | null | undefined } | undefined;
  content: RichListItem[];
}
export type RichParagraph = z.infer<typeof richParagraphSchema>;
export type RichHeading = z.infer<typeof richHeadingSchema>;

export const richListItemSchema: z.ZodType<RichListItem> = z.object({
  type: z.literal("listItem"),
  get content() {
    return z
      .array(z.union([richParagraphSchema, richBulletListSchema, richOrderedListSchema]))
      .min(1)
      .max(20);
  },
});
export const richBulletListSchema: z.ZodType<RichBulletList> = z.object({
  type: z.literal("bulletList"),
  get content() {
    return z.array(richListItemSchema).min(1).max(500);
  },
});
export const richOrderedListSchema: z.ZodType<RichOrderedList> = z.object({
  type: z.literal("orderedList"),
  attrs: z.object({ start: z.number().int().min(0).max(9999).nullish() }).optional(),
  get content() {
    return z.array(richListItemSchema).min(1).max(500);
  },
});

/** The sides of a table cell that can have a rule. */
export const RICH_CELL_SIDES = ["top", "right", "bottom", "left"] as const;
export type RichCellSide = (typeof RICH_CELL_SIDES)[number];

/** What a table cell holds: text, headings and lists, no table or image. */
const cellBlock = z.union([
  richParagraphSchema,
  richHeadingSchema,
  richBulletListSchema,
  richOrderedListSchema,
]);
export const richTableCellSchema = z.object({
  type: z.enum(["tableCell", "tableHeader"]),
  attrs: z
    .object({
      colspan: z.number().int().min(1).max(RICH_TEXT_LIMITS.tableColumns).nullish(),
      rowspan: z.number().int().min(1).max(RICH_TEXT_LIMITS.tableRows).nullish(),
      /** The editor's column widths, in its pixels: only their shares count. */
      colwidth: z.array(z.number().min(0).max(5000)).max(RICH_TEXT_LIMITS.tableColumns).nullish(),
      backgroundColor: hex.nullish(),
      /** The sides with a rule (6.5.0 Step 7); null: all four, `[]`: none. */
      borders: z.array(z.enum(RICH_CELL_SIDES)).max(4).nullish(),
      /** The rules' colour; null: the renderer's grey. */
      borderColor: hex.nullish(),
    })
    .optional(),
  content: z.array(cellBlock).min(1).max(50),
});
export const richTableRowSchema = z.object({
  type: z.literal("tableRow"),
  content: z.array(richTableCellSchema).min(1).max(RICH_TEXT_LIMITS.tableColumns),
});
export const richTableSchema = z.object({
  type: z.literal("table"),
  content: z.array(richTableRowSchema).min(1).max(RICH_TEXT_LIMITS.tableRows),
});
export type RichTableCell = z.infer<typeof richTableCellSchema>;
export type RichTable = z.infer<typeof richTableSchema>;

/**
 * An image uploaded for templates (6.5.0 Step 10): `image:` and the name the server gave its file,
 * 32 hex characters and its type. The name can't reach outside the server's folder for them.
 */
export const UPLOADED_IMAGE = /^image:[a-f0-9]{32}\.(png|jpg|svg)$/;
/** Every uploaded image named in `text` (a template's content as JSON), once each. */
export const uploadedImagesIn = (text: string) => [
  ...new Set(text.match(/image:[a-f0-9]{32}\.(?:png|jpg|svg)/g) ?? []),
];
/** Where an image comes from: the company logo, or an uploaded image (6.5.0 Step 10). */
export const imageSourceSchema = z.union([
  z.literal("companyLogo"),
  z.string().regex(UPLOADED_IMAGE),
]);
export type ImageSource = z.infer<typeof imageSourceSchema>;

/** An image: the company logo (ADR-0025's rules) or, since 6.5.0 Step 10, an uploaded one. */
export const richImageSchema = z.object({
  type: z.literal("image"),
  attrs: z.object({
    src: imageSourceSchema,
    /** Millimetres; null: the image's automatic size. */
    width: z.number().min(5).max(300).nullish(),
    align: align.nullish(),
  }),
});
export type RichImage = z.infer<typeof richImageSchema>;

export const richBlockSchema = z.union([
  richParagraphSchema,
  richHeadingSchema,
  richBulletListSchema,
  richOrderedListSchema,
  richTableSchema,
  richImageSchema,
]);
export type RichBlock = z.infer<typeof richBlockSchema>;

export interface RichDoc {
  type: "doc";
  content: RichBlock[];
}

/** Any node of a document, to walk it. */
export type RichNode =
  | RichDoc
  | RichBlock
  | RichListItem
  | z.infer<typeof richTableRowSchema>
  | RichTableCell
  | RichInline;

/** Every node of `node`, itself first, depth first; `depth` counts the lists around it. */
export function walkRich(
  node: RichNode,
  visit: (n: RichNode, listDepth: number) => void,
  listDepth = 0,
) {
  visit(node, listDepth);
  const inner =
    node.type === "bulletList" || node.type === "orderedList" ? listDepth + 1 : listDepth;
  if ("content" in node && Array.isArray(node.content))
    for (const child of node.content as RichNode[]) walkRich(child, visit, inner);
}

export const richDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(richBlockSchema).max(500) })
  .superRefine((doc, ctx) => {
    let nodes = 0;
    let depth = 0;
    walkRich(doc as RichDoc, (n, d) => {
      nodes++;
      depth = Math.max(depth, d);
      if (n.type === "tableRow") {
        const span = n.content.reduce((s, c) => s + (c.attrs?.colspan ?? 1), 0);
        if (span > RICH_TEXT_LIMITS.tableColumns)
          ctx.addIssue({
            code: "custom",
            message: `At most ${RICH_TEXT_LIMITS.tableColumns} columns`,
          });
      }
    });
    if (nodes > RICH_TEXT_LIMITS.nodes)
      ctx.addIssue({ code: "custom", message: `At most ${RICH_TEXT_LIMITS.nodes} nodes` });
    if (depth > RICH_TEXT_LIMITS.listDepth)
      ctx.addIssue({ code: "custom", message: `Lists at most ${RICH_TEXT_LIMITS.listDepth} deep` });
  }) as unknown as z.ZodType<RichDoc>;

/** A document of `blocks`; with none, an empty one. */
export const richDoc = (...content: RichBlock[]): RichDoc => ({ type: "doc", content });

/** The names of the variables in `node`, in order, repeated as often as they are used. */
export function richVariables(node: RichNode) {
  const names: string[] = [];
  walkRich(node, (n) => {
    if (n.type === "variable") names.push(n.attrs.name);
  });
  return names;
}

/** The text of `node`, variables as `{{name}}`; blocks and line breaks as new lines. */
export function richPlainText(node: RichNode): string {
  switch (node.type) {
    case "text":
      return node.text;
    case "variable":
      return `{{${node.attrs.name}}}`;
    case "hardBreak":
      return "\n";
    case "image":
      return "";
    case "paragraph":
    case "heading":
      return (node.content ?? []).map(richPlainText).join("");
    case "tableRow":
      return node.content.map(richPlainText).join("\t");
    default:
      return (node.content as RichNode[]).map(richPlainText).join("\n");
  }
}
