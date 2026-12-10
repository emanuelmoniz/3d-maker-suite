import { z } from "zod";
import {
  DOCUMENT_CONTENT_VERSION,
  type DocumentContent,
  type DocumentLayout,
  type DocumentLogoSize,
  type DocumentSection,
  documentLogoSizeSchema,
} from "../schemas/documentSections.ts";
import { defaultLinesTable, defaultTotals } from "../schemas/documentTypes.ts";
import {
  type RichBlock,
  type RichDoc,
  type RichInline,
  type RichListItem,
  type RichMark,
  SAFE_LINK,
  VARIABLE_NAME,
} from "../schemas/richText.ts";

/**
 * The 6.4 document templates as sections (6.5.0 Step 5, ADR-0026). A 6.4 template was a fixed frame
 * (logo, company, the envelope's window, title, the quote's details, intro, lines, totals, notes,
 * footer and page number) with four Markdown blocks; `quoteFrame` is that frame as sections, which
 * the built-in quote and every converted template use, so they draw what 6.4 drew.
 */

/** Points in millimetres, the sections' unit. */
const pt = (n: number) => Math.round(((n * 25.4) / 72) * 1000) / 1000;
const INK = "#111111";
const MUTED = "#666666";
const RULE = "#d9d9d9";

/** The 6.4 built-in quote's blocks, what a field missing from a saved 6.4 template falls back to. */
const LEGACY_COMPANY = [
  "**{{company.name}}**",
  "{{company.addressLine1}}",
  "{{company.addressLine2}}",
  "{{company.postalCode}} {{company.city}}",
  "{{company.country}}",
  "VAT: {{company.vat}}",
  "{{company.email}}",
  "{{company.phone}}",
  "{{company.website}}",
].join("\n");
const LEGACY_CLIENT = [
  "**{{client.name}}**",
  "{{client.addressLine1}}",
  "{{client.addressLine2}}",
  "{{client.postalCode}} {{client.city}}",
  "{{client.country}}",
].join("\n");

/** A 6.4 template's fields; one missing or not valid takes the 6.4 built-in's value. */
export const legacyDocumentTemplateSchema = z.object({
  title: z.string().max(120).catch("Quote"),
  showLogo: z.boolean().catch(true),
  logoSize: documentLogoSizeSchema.nullable().catch(null),
  accent: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .catch(INK),
  clientDetails: z.boolean().catch(true),
  genericClient: z.string().trim().min(1).max(120).catch("Final consumer"),
  company: z.string().max(5000).catch(LEGACY_COMPANY),
  client: z.string().max(5000).catch(LEGACY_CLIENT),
  intro: z.string().max(5000).catch(""),
  footer: z.string().max(1000).catch("This document is not an invoice."),
});
export type LegacyDocumentTemplate = z.infer<typeof legacyDocumentTemplateSchema>;

/** The 6.4 layouts: the branding left of a DL window, or right of a US #10 window. */
export const legacyLayout = (layout: unknown): DocumentLayout =>
  layout === "brandingRight" || layout === "usEnvelope" ? "usEnvelope" : "euEnvelope";

const base = (id: string) => ({
  id,
  spaceAbove: 0,
  spaceBelow: 0,
  keepTogether: false,
  hideWhenEmpty: false,
});

/** The parts of the 6.4 frame a template filled in. */
export interface QuoteFrame {
  layout: DocumentLayout;
  accent: string;
  title: RichInline[];
  showLogo: boolean;
  logoSize: DocumentLogoSize | null;
  company: RichDoc;
  client: RichDoc;
  intro: RichDoc;
  footer: RichDoc;
  clientDetails: boolean;
  genericClient: string;
}

const v = (name: string): RichInline => ({ type: "variable", attrs: { name } });
const text = (t: string, marks?: RichMark[]): RichInline => ({
  type: "text",
  text: t,
  ...(marks && { marks }),
});

/** The 6.4 quote document as sections; `f` gives what its template filled in. */
export function quoteFrame(f: QuoteFrame): DocumentContent {
  const right = f.layout === "usEnvelope";
  const header: DocumentSection[] = [
    ...(f.showLogo
      ? [
          {
            ...base("logo"),
            spaceBelow: pt(10),
            type: "image" as const,
            source: "companyLogo" as const,
            size: f.logoSize,
            align: right ? ("right" as const) : ("left" as const),
          },
        ]
      : []),
    {
      ...base("company"),
      type: "text",
      fontSize: 9,
      color: MUTED,
      paragraphSpacing: pt(4.5),
      content: f.company,
    },
    {
      ...base("window"),
      type: "envelopeWindow",
      fontSize: 10,
      color: null,
      paragraphSpacing: pt(5),
      content: f.client,
    },
  ];
  const field = (label: string, name: string) => ({ label, value: [v(name)] });
  return {
    version: DOCUMENT_CONTENT_VERSION,
    page: {
      margins: { top: pt(50), right: pt(50), bottom: pt(72), left: pt(50) },
      fontSize: 9.5,
      accent: f.accent,
    },
    header: { repeat: "first", gap: pt(22), sections: header },
    body: {
      sections: [
        {
          ...base("title"),
          spaceBelow: pt(8),
          type: "text",
          fontSize: null,
          color: null,
          paragraphSpacing: 0,
          content: {
            type: "doc",
            content: [{ type: "heading", attrs: { level: 1 }, content: f.title }],
          },
        },
        {
          ...base("details"),
          spaceBelow: pt(18),
          type: "details",
          labelSize: 8.5,
          headingSize: 9,
          labelColor: MUTED,
          rows: [
            {
              heading: "",
              fields: [
                field("Number", "quote.number"),
                field("Date", "quote.date"),
                field("Valid until", "quote.validUntil"),
              ],
              valueSize: 10.5,
              spaceBelow: pt(12),
            },
            ...(f.clientDetails
              ? [
                  {
                    heading: "Client details",
                    fields: [
                      field("VAT number", "client.vat"),
                      field("Email", "client.email"),
                      field("Phone", "client.phone"),
                    ],
                    valueSize: 9.5,
                    spaceBelow: pt(4),
                  },
                ]
              : []),
          ],
        },
        {
          ...base("intro"),
          spaceBelow: pt(18),
          hideWhenEmpty: true,
          type: "text",
          fontSize: 9.5,
          color: null,
          paragraphSpacing: pt(4.75),
          content: f.intro,
        },
        { ...base("lines"), type: "linesTable", ...defaultLinesTable("quote") },
        { ...base("totals"), spaceAbove: pt(10), type: "totals", ...defaultTotals("quote") },
        {
          ...base("notes"),
          spaceAbove: pt(22),
          hideWhenEmpty: true,
          type: "text",
          fontSize: 9.5,
          color: null,
          paragraphSpacing: pt(2),
          content: {
            type: "doc",
            content: [
              {
                // A heading, so it stays with the notes; in the look 6.4 gave it.
                type: "heading",
                attrs: { level: 3 },
                content: [
                  text("Notes", [{ type: "textStyle", attrs: { color: MUTED, fontSize: "9pt" } }]),
                ],
              },
              { type: "paragraph", content: [v("quote.notes")] },
            ],
          },
        },
      ],
    },
    footer: {
      gap: pt(13.7),
      sections: [
        {
          ...base("rule"),
          spaceBelow: pt(7.7),
          type: "divider",
          color: RULE,
          thickness: 0.6,
        },
        {
          ...base("footer"),
          type: "columns",
          fontSize: 8,
          color: MUTED,
          paragraphSpacing: pt(4),
          gap: pt(10),
          columns: [
            { share: 4, content: f.footer },
            {
              share: 1,
              content: {
                type: "doc",
                content: [
                  {
                    type: "paragraph",
                    attrs: { textAlign: "right" },
                    content: [text("Page "), v("page.number"), text(" of "), v("page.count")],
                  },
                ],
              },
            },
          ],
        },
      ],
    },
    options: { genericClient: f.genericClient },
  };
}

// ---------------------------------------------------------------------------------------------
// Markdown (the subset 6.4's `documentText` read, ADR-0025) to rich text.

type Token =
  | { t: "text"; v: string }
  | { t: "var"; name: string }
  | { t: "strong" }
  | { t: "em" }
  | { t: "link"; label: string; href: string };

const VARIABLE_AT = /^\{\{\s*([\w.]+)\s*\}\}/;
const word = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

function tokens(s: string): Token[] {
  const out: Token[] = [];
  const add = (v: string) => {
    const last = out.at(-1);
    if (last?.t === "text") last.v += v;
    else out.push({ t: "text", v });
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i] as string;
    const variable = c === "{" ? VARIABLE_AT.exec(s.slice(i)) : null;
    if (variable) {
      out.push({ t: "var", name: variable[1] as string });
      i += variable[0].length;
    } else if (c === "\\" && i + 1 < s.length && /[!-/:-@[-`{-~]/.test(s[i + 1] as string)) {
      add(s[i + 1] as string);
      i += 2;
    } else if (c === "[") {
      const m = /^\[((?:\\.|[^\]\\])*)\]\(([^)\s]+)\)/.exec(s.slice(i));
      if (m) {
        out.push({ t: "link", label: m[1] as string, href: m[2] as string });
        i += m[0].length;
      } else {
        add(c);
        i++;
      }
    } else if ((c === "*" || c === "_") && s[i + 1] === c) {
      out.push({ t: "strong" });
      i += 2;
    } else if (c === "*" || (c === "_" && !(word(s[i - 1]) && word(s[i + 1])))) {
      out.push({ t: "em" });
      i++;
    } else {
      add(c);
      i++;
    }
  }
  // A marker without its pair is plain text, as 6.4 read it.
  for (const kind of ["strong", "em"] as const) {
    const at = out.flatMap((x, n) => (x.t === kind ? [n] : []));
    if (at.length % 2) {
      const n = at.at(-1) as number;
      out[n] = { t: "text", v: kind === "strong" ? "**" : "*" };
    }
  }
  // Text pieces next to each other (a marker turned back into text) are one.
  return out.reduce<Token[]>((acc, x) => {
    const last = acc.at(-1);
    if (x.t === "text" && last?.t === "text") last.v += x.v;
    else acc.push(x);
    return acc;
  }, []);
}

interface InlineStyle {
  bold: boolean;
  italic: boolean;
  href?: string;
  /** The colour 6.4 gave bold text and links when it differed from the block's. */
  strong?: string;
}

function marksOf(s: InlineStyle): RichMark[] | undefined {
  const marks: RichMark[] = [];
  if (s.bold) marks.push({ type: "bold" });
  if (s.italic) marks.push({ type: "italic" });
  if (s.href) marks.push({ type: "link", attrs: { href: s.href } });
  if (s.strong && (s.bold || s.href)) marks.push({ type: "textStyle", attrs: { color: s.strong } });
  return marks.length ? marks : undefined;
}

function inline(s: string, style: InlineStyle): RichInline[] {
  const out: RichInline[] = [];
  let { bold, italic } = style;
  const push = (n: RichInline) => {
    const last = out.at(-1);
    if (
      n.type === "text" &&
      last?.type === "text" &&
      JSON.stringify(last.marks) === JSON.stringify(n.marks)
    )
      last.text += n.text;
    else out.push(n);
  };
  for (const tok of tokens(s)) {
    const marks = marksOf({ ...style, bold, italic });
    if (tok.t === "strong") bold = !bold;
    else if (tok.t === "em") italic = !italic;
    else if (tok.t === "var") {
      // A name a variable can't have (`{{appName}}`, `{{x}}`) stays as the text it was.
      if (VARIABLE_NAME.test(tok.name))
        out.push({ type: "variable", attrs: { name: tok.name }, ...(marks && { marks }) });
      else push({ type: "text", text: `{{${tok.name}}}`, ...(marks && { marks }) });
    } else if (tok.t === "link") {
      const href = tok.href.replace(/\\(.)/g, "$1");
      // An address that isn't safe, as 6.4 had it, is shown as its text.
      const safe = SAFE_LINK.test(href) || /^\{\{\s*[\w.]+\s*\}\}/.test(href);
      for (const n of inline(tok.label, { ...style, bold, italic, ...(safe && { href }) })) push(n);
    } else if (tok.v) push({ type: "text", text: tok.v, ...(marks && { marks }) });
  }
  return out;
}

/**
 * A 6.4 text block as rich text: each line a line (a hard break between them), a blank line a new
 * paragraph, `-` items a bullet list, `1.` items a numbered one. `strong`: the colour 6.4 drew bold
 * text and links in, when the block's own differed; `right`: every paragraph aligned right;
 * `headings`: a `#` line is a heading (the emails' Markdown had them, 6.5.0 Step 11; levels past 3
 * are 3).
 */
export function markdownToRichText(
  source: string,
  o: { strong?: string; right?: boolean; headings?: boolean } = {},
): RichDoc {
  const style: InlineStyle = { bold: false, italic: false, ...(o.strong && { strong: o.strong }) };
  const attrs = o.right ? { attrs: { textAlign: "right" as const } } : {};
  const blocks: RichBlock[] = [];
  let paragraph: RichInline[] | null = null;
  let list: { type: "bulletList" | "orderedList"; next: number; items: RichListItem[] } | null =
    null;
  const endList = () => {
    if (!list) return;
    blocks.push(
      list.type === "bulletList"
        ? { type: "bulletList", content: list.items }
        : {
            type: "orderedList",
            attrs: { start: list.next - list.items.length },
            content: list.items,
          },
    );
    list = null;
  };
  const item = (s: string): RichListItem => {
    const content = inline(s, style);
    return { type: "listItem", content: [{ type: "paragraph", ...attrs, content }] };
  };
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim()) {
      paragraph = null;
      endList();
      continue;
    }
    const heading = o.headings ? /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line) : null;
    if (heading) {
      paragraph = null;
      endList();
      const level = Math.min(3, (heading[1] as string).length) as 1 | 2 | 3;
      blocks.push({
        type: "heading",
        attrs: { level, ...(o.right && { textAlign: "right" as const }) },
        content: inline(heading[2] as string, style),
      });
      continue;
    }
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
    const ordered = /^\s*(\d{1,4})[.)]\s+(.*)$/.exec(line);
    if (bullet) {
      paragraph = null;
      if (list?.type !== "bulletList") endList();
      list ??= { type: "bulletList", next: 0, items: [] };
      list.items.push(item(bullet[1] as string));
    } else if (ordered) {
      paragraph = null;
      const n = Number(ordered[1]);
      // A number out of turn starts a new list, so each item keeps the number 6.4 showed.
      if (list?.type !== "orderedList" || list.next !== n) endList();
      list ??= { type: "orderedList", next: n, items: [] };
      list.items.push(item(ordered[2] as string));
      list.next = n + 1;
    } else {
      endList();
      const content = inline(line.trim(), style);
      if (paragraph) paragraph.push({ type: "hardBreak" }, ...content);
      else {
        paragraph = [...content];
        blocks.push({ type: "paragraph", ...attrs, content: paragraph });
      }
    }
  }
  endList();
  return { type: "doc", content: blocks };
}

/** A 6.4 title, one line of plain text with variables, as inline rich text. */
export function titleToRichText(title: string): RichInline[] {
  const out: RichInline[] = [];
  const flat = title.replace(/\s*\r?\n\s*/g, " ").trim();
  let last = 0;
  for (const m of flat.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) {
    // A name a variable can't have stays in the text around it.
    if (!VARIABLE_NAME.test(m[1] as string)) continue;
    if (m.index > last) out.push(text(flat.slice(last, m.index)));
    out.push(v(m[1] as string));
    last = m.index + m[0].length;
  }
  if (last < flat.length) out.push(text(flat.slice(last)));
  return out;
}

/** A 6.4 template's content (`content` as stored, `layout` its column) as sections. */
export function sectionsFromLegacy(content: unknown, layout: unknown): DocumentContent {
  const old = legacyDocumentTemplateSchema.parse(content ?? {});
  const l = legacyLayout(layout);
  const right = l === "usEnvelope";
  return quoteFrame({
    layout: l,
    accent: old.accent,
    title: titleToRichText(old.title),
    showLogo: old.showLogo,
    logoSize: old.logoSize,
    company: markdownToRichText(old.company, { strong: INK, right }),
    client: markdownToRichText(old.client),
    intro: markdownToRichText(old.intro),
    footer: markdownToRichText(old.footer, { strong: INK }),
    clientDetails: old.clientDetails,
    genericClient: old.genericClient,
  });
}
