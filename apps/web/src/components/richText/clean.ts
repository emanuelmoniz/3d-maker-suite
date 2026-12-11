import {
  RICH_CELL_SIDES,
  RICH_TEXT_LIMITS,
  type RichDoc,
  richDocSchema,
  SAFE_LINK,
  UPLOADED_IMAGE,
  VARIABLE_FIRST,
  VARIABLE_NAME,
} from "@3d-maker-suite/core";

/**
 * The editor's JSON brought to what core's rich-text schema accepts (6.5.0 Step 7): what the
 * schema refuses is dropped and the text kept. Pasted content goes through it before it lands, and
 * so does every document the editor hands out.
 */

/** A node of Tiptap's JSON: loose, as it comes from the editor or from pasted HTML. */
export interface JsonNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: JsonNode[];
  content?: JsonNode[];
  [key: string]: unknown;
}

/** `#abc`, `#AABBCC` and `rgb(…)` as `#aabbcc`; anything else (names, `transparent`) null. */
export function cleanColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${[...s.slice(1)].map((c) => c + c).join("")}`;
  const rgb =
    /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(s);
  if (!rgb) return null;
  // A see-through colour isn't one the PDF can draw as it looks.
  if (rgb[4] !== undefined && Number.parseFloat(rgb[4]) < (rgb[4].endsWith("%") ? 100 : 1))
    return null;
  const parts = rgb.slice(1, 4).map(Number);
  if (parts.some((n) => n > 255)) return null;
  return `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/** A size in pt as the schema writes it ("10.5pt"); px are converted, other units dropped. */
export function cleanFontSize(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(pt|px)\s*$/i.exec(value);
  if (!m) return null;
  const pt =
    Math.round(Number(m[1]) * ((m[2] ?? "").toLowerCase() === "px" ? 0.75 : 1) * 100) / 100;
  return pt >= 4 && pt <= 72 ? `${pt}pt` : null;
}

const ALIGN = new Set(["left", "center", "right"]);
const align = (v: unknown) => (typeof v === "string" && ALIGN.has(v) ? v : null);

function cleanMarks(marks: JsonNode[] | undefined): JsonNode[] | undefined {
  const out: JsonNode[] = [];
  for (const m of marks ?? []) {
    switch (m.type) {
      case "bold":
      case "italic":
      case "underline":
      case "strike":
        out.push({ type: m.type });
        break;
      case "link": {
        const href = typeof m.attrs?.href === "string" ? m.attrs.href.trim() : "";
        if (href && href.length <= 2000 && (SAFE_LINK.test(href) || VARIABLE_FIRST.test(href)))
          out.push({ type: "link", attrs: { href } });
        break;
      }
      case "textStyle": {
        const color = cleanColor(m.attrs?.color);
        const fontSize = cleanFontSize(m.attrs?.fontSize);
        if (color || fontSize) out.push({ type: "textStyle", attrs: { color, fontSize } });
        break;
      }
    }
  }
  return out.length ? out.slice(0, 8) : undefined;
}

const withMarks = (node: JsonNode, marks: JsonNode[] | undefined): JsonNode =>
  marks ? { ...node, marks } : node;

function cleanInline(node: JsonNode): JsonNode[] {
  const marks = cleanMarks(node.marks);
  switch (node.type) {
    case "text": {
      const text = node.text ?? "";
      // One text node holds at most `RICH_TEXT_LIMITS.text` characters: a longer one is split.
      const out: JsonNode[] = [];
      for (let i = 0; i < text.length; i += RICH_TEXT_LIMITS.text)
        out.push(
          withMarks({ type: "text", text: text.slice(i, i + RICH_TEXT_LIMITS.text) }, marks),
        );
      return out;
    }
    case "variable": {
      const name = node.attrs?.name;
      if (typeof name !== "string" || name.length > 100 || !VARIABLE_NAME.test(name))
        return typeof name === "string" && name
          ? [withMarks({ type: "text", text: `{{${name}}}` }, marks)]
          : [];
      const fallback =
        typeof node.attrs?.fallback === "string" && node.attrs.fallback
          ? node.attrs.fallback.slice(0, 60)
          : null;
      return [withMarks({ type: "variable", attrs: { name, fallback } }, marks)];
    }
    case "hardBreak":
      return [withMarks({ type: "hardBreak" }, marks)];
    default:
      // An inline node the schema doesn't have: its text, if any.
      return (node.content ?? []).flatMap(cleanInline);
  }
}

const inlines = (node: JsonNode) => {
  const content = (node.content ?? []).flatMap(cleanInline);
  return content.length ? { content } : {};
};

function cleanCell(node: JsonNode): JsonNode {
  const a = node.attrs ?? {};
  const int = (v: unknown, max: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= max ? v : null;
  const colwidth = Array.isArray(a.colwidth)
    ? a.colwidth.filter((w): w is number => typeof w === "number" && w >= 0 && w <= 5000)
    : null;
  const borders = Array.isArray(a.borders)
    ? RICH_CELL_SIDES.filter((s) => (a.borders as unknown[]).includes(s))
    : null;
  const content = (node.content ?? []).flatMap((c) => cleanBlock(c, "cell"));
  return {
    type: node.type,
    attrs: {
      colspan: int(a.colspan, RICH_TEXT_LIMITS.tableColumns) ?? 1,
      rowspan: int(a.rowspan, RICH_TEXT_LIMITS.tableRows) ?? 1,
      colwidth: colwidth?.length ? colwidth.slice(0, RICH_TEXT_LIMITS.tableColumns) : null,
      backgroundColor: cleanColor(a.backgroundColor),
      borders,
      borderColor: cleanColor(a.borderColor),
    },
    content: content.length ? content : [{ type: "paragraph" }],
  };
}

/** Where a block sits: the document, a list item or a table cell take different blocks. */
type Place = "doc" | "listItem" | "cell";

function cleanList(node: JsonNode): JsonNode[] {
  const items = (node.content ?? [])
    .filter((i) => i.type === "listItem")
    .map((i) => {
      const content = (i.content ?? []).flatMap((c) => cleanBlock(c, "listItem"));
      return { type: "listItem", content: content.length ? content : [{ type: "paragraph" }] };
    });
  if (!items.length) return [];
  if (node.type === "bulletList") return [{ type: "bulletList", content: items }];
  const start = node.attrs?.start;
  return [
    {
      type: "orderedList",
      attrs: {
        start:
          typeof start === "number" && Number.isInteger(start) && start >= 0 && start <= 9999
            ? start
            : 1,
      },
      content: items,
    },
  ];
}

function cleanBlock(node: JsonNode, place: Place): JsonNode[] {
  switch (node.type) {
    case "paragraph":
      return [
        { type: "paragraph", attrs: { textAlign: align(node.attrs?.textAlign) }, ...inlines(node) },
      ];
    case "heading": {
      // A heading in a list item is a paragraph there.
      const level = node.attrs?.level;
      if (place === "listItem" || (level !== 1 && level !== 2 && level !== 3))
        return [
          {
            type: "paragraph",
            attrs: { textAlign: align(node.attrs?.textAlign) },
            ...inlines(node),
          },
        ];
      return [
        {
          type: "heading",
          attrs: { level, textAlign: align(node.attrs?.textAlign) },
          ...inlines(node),
        },
      ];
    }
    case "bulletList":
    case "orderedList":
      return cleanList(node);
    case "table": {
      if (place !== "doc") return tableText(node);
      const rows = (node.content ?? [])
        .filter((r) => r.type === "tableRow")
        .map((r) => ({
          type: "tableRow",
          content: (r.content ?? [])
            .filter((c) => c.type === "tableCell" || c.type === "tableHeader")
            .map(cleanCell),
        }))
        .filter((r) => r.content.length);
      return rows.length ? [{ type: "table", content: rows }] : [];
    }
    case "image": {
      const src = node.attrs?.src;
      // The logo or an uploaded image only: a picture from elsewhere isn't one the documents keep.
      if (
        place !== "doc" ||
        typeof src !== "string" ||
        (src !== "companyLogo" && !UPLOADED_IMAGE.test(src))
      )
        return [];
      const w = node.attrs?.width;
      return [
        {
          type: "image",
          attrs: {
            src,
            width: typeof w === "number" && w >= 5 && w <= 300 ? w : null,
            align: align(node.attrs?.align),
          },
        },
      ];
    }
    case "text":
    case "variable":
    case "hardBreak": {
      // Inline content where a block belongs: wrapped in a paragraph.
      const content = cleanInline(node);
      return content.length ? [{ type: "paragraph", content }] : [];
    }
    default:
      // A block the schema doesn't have (a quote, a code block, a rule): its blocks, or its text.
      if (!node.content?.length) return [];
      if (
        node.content.every(
          (c) => c.type === "text" || c.type === "hardBreak" || c.type === "variable",
        )
      )
        return [{ type: "paragraph", ...inlines(node) }];
      return node.content.flatMap((c) => cleanBlock(c, place));
  }
}

/** A table where none may be (in a cell): a paragraph per cell. */
function tableText(node: JsonNode): JsonNode[] {
  const out: JsonNode[] = [];
  for (const row of node.content ?? [])
    for (const cell of row.content ?? [])
      for (const block of cell.content ?? []) out.push(...cleanBlock(block, "listItem"));
  return out;
}

/** Attributes left unset (null) are left out, and an empty `attrs` with them. */
function compact(node: JsonNode): JsonNode {
  const out: JsonNode = { ...node };
  if (out.attrs) {
    const attrs = Object.fromEntries(Object.entries(out.attrs).filter(([, v]) => v != null));
    if (Object.keys(attrs).length || out.type === "textStyle") out.attrs = attrs;
    else delete out.attrs;
  }
  if (out.marks) out.marks = out.marks.map(compact);
  if (out.content) out.content = out.content.map(compact);
  return out;
}

/**
 * A document as the schema takes it, without the attributes left unset, and without the empty
 * paragraphs at its end (the editor keeps one after a table so the cursor can leave it).
 */
export function cleanDoc(json: JsonNode): JsonNode {
  const content = (json.content ?? []).flatMap((c) => cleanBlock(c, "doc"));
  while (content.at(-1)?.type === "paragraph" && !content.at(-1)?.content) content.pop();
  return compact({ type: "doc", content });
}

/**
 * Pasted content (a slice's `content`, open at its ends): blocks are cleaned like a document's,
 * inline content (a slice inside a paragraph) like a paragraph's.
 */
export function cleanFragment(nodes: JsonNode[]): JsonNode[] {
  return nodes.flatMap<JsonNode>((n) =>
    n.type === "text" || n.type === "variable" || n.type === "hardBreak"
      ? cleanInline(n)
      : n.type === "listItem"
        ? cleanList({ type: "bulletList", content: [n] }).flatMap((l) => l.content ?? [])
        : n.type === "tableRow" || n.type === "tableCell" || n.type === "tableHeader"
          ? [
              n.type === "tableRow"
                ? { ...n, content: (n.content ?? []).map(cleanCell) }
                : cleanCell(n),
            ]
          : cleanBlock(n, "doc"),
  );
}

export type RichDocResult = { ok: true; doc: RichDoc } | { ok: false; issues: string[] };

/** The editor's document, cleaned and checked against core's schema (its limits included). */
export function toRichDoc(json: JsonNode): RichDocResult {
  const parsed = richDocSchema.safeParse(cleanDoc(json));
  if (parsed.success) return { ok: true, doc: parsed.data };
  return { ok: false, issues: parsed.error.issues.map((i) => i.message) };
}
