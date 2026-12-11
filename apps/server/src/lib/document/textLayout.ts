import type { RichBlock, RichDoc, RichInline, RichListItem, RichMark } from "@3d-maker-suite/core";
import type { Box } from "./flow.ts";
import { faceOf, metricsOf } from "./fonts.ts";

/**
 * Rich text laid out on PDFKit (6.5.0 Step 5, ADR-0026): words measured in their own font and
 * size, broken into lines, each line a box. PDFKit's own `continued` text misplaces runs under a
 * centred or right alignment and can't share a baseline between sizes, so lines are built here and
 * each run of one style is drawn where it belongs.
 */

/** What text looks like before its marks change it. */
export interface TextStyle {
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
}

export interface TextContext {
  doc: PDFKit.PDFDocument;
  width: number;
  base: TextStyle;
  /** Headings' colour, when they don't set one. */
  accent: string;
  /** Points, above a paragraph or heading that follows another block. */
  paragraphSpacing: number;
  /** A paragraph's alignment when it doesn't say. */
  align?: Align;
  /**
   * An image of the rich text (the company logo, Step 5; an uploaded one, Step 10): its box, or
   * null when there is none.
   */
  image?: (source: string, widthMm: number | null, align: Align, width: number) => Box | null;
}

export type Align = "left" | "center" | "right";

/** Points between lines, as the 6.4 documents had them. */
export const LINE_GAP = 1.5;
/** The headings' sizes, in points; they're in the semibold face and the accent colour. */
export const HEADING_SIZES = { 1: 20, 2: 14, 3: 11.5 } as const;
/** A list's indent, in multiples of its text's size. */
const LIST_INDENT = 1.4;

interface RunStyle extends TextStyle {
  underline: boolean;
  strike: boolean;
  link?: string;
}
interface Fragment {
  text: string;
  style: RunStyle;
  /** From the line's start. */
  x: number;
  width: number;
}
export interface Line {
  fragments: Fragment[];
  /** Without the spaces it ends with. */
  width: number;
  height: number;
  ascent: number;
}

const styled = (base: TextStyle, marks: RichMark[] | undefined): RunStyle => {
  const s: RunStyle = { ...base, underline: false, strike: false };
  for (const m of marks ?? []) {
    if (m.type === "bold") s.bold = true;
    else if (m.type === "italic") s.italic = true;
    else if (m.type === "underline") s.underline = true;
    else if (m.type === "strike") s.strike = true;
    else if (m.type === "link") {
      s.link = m.attrs.href;
      s.underline = true;
    } else if (m.type === "textStyle") {
      if (m.attrs.color) s.color = m.attrs.color;
      if (m.attrs.fontSize) s.size = Number.parseFloat(m.attrs.fontSize);
    }
  }
  return s;
};
const sameStyle = (a: RunStyle, b: RunStyle) =>
  a.size === b.size &&
  a.color === b.color &&
  a.bold === b.bold &&
  a.italic === b.italic &&
  a.underline === b.underline &&
  a.strike === b.strike &&
  a.link === b.link;

/** The places a line may break: after spaces, and after a hyphen before a letter. */
function tokens(text: string) {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    const next = text[i + 1];
    const endsSpace = /\s/.test(c) && (next === undefined || !/\s/.test(next));
    const endsHyphen = c === "-" && next !== undefined && /\p{L}/u.test(next);
    if (endsSpace || endsHyphen) {
      out.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length) out.push(text.slice(start));
  return out;
}

/** Measures in a run's face and size. */
function measurer(doc: PDFKit.PDFDocument) {
  return (s: RunStyle, text: string) => {
    doc.font(faceOf(s.bold, s.italic)).fontSize(s.size);
    return doc.widthOfString(text);
  };
}

/**
 * Breaks `inlines` (filled: no variables left) into lines of at most `width`; a hard break ends a
 * line. A word wider than the line is broken between its letters.
 */
export function breakLines(
  doc: PDFKit.PDFDocument,
  inlines: RichInline[],
  base: TextStyle,
  width: number,
  lead: Fragment[] = [],
): Line[] {
  const measure = measurer(doc);
  const lines: Line[] = [];
  let frags: Fragment[] = [...lead];
  let x = lead.reduce((n, f) => n + f.width, 0);
  const endLine = (fallback: RunStyle) => {
    const last = frags.at(-1);
    const trailing = last
      ? measure(last.style, last.text) - measure(last.style, last.text.trimEnd())
      : 0;
    const styles = frags.length ? frags.map((f) => f.style) : [fallback];
    let height = 0;
    let ascent = 0;
    for (const s of styles) {
      const m = metricsOf(doc, faceOf(s.bold, s.italic), s.size);
      height = Math.max(height, m.height + LINE_GAP);
      ascent = Math.max(ascent, m.ascent);
    }
    lines.push({ fragments: frags, width: Math.max(0, x - trailing), height, ascent });
    frags = [];
    x = 0;
  };
  const add = (text: string, style: RunStyle) => {
    const w = measure(style, text);
    const last = frags.at(-1);
    if (last && sameStyle(last.style, style)) {
      last.text += text;
      last.width += w;
    } else frags.push({ text, style, x, width: w });
    x += w;
  };
  let style = styled(base, undefined);
  for (const node of inlines) {
    if (node.type === "hardBreak") {
      endLine(style);
      continue;
    }
    if (node.type !== "text") continue;
    style = styled(base, node.marks);
    for (const token of tokens(node.text)) {
      // At a line's start, the spaces a break left are dropped.
      const word = x === 0 ? token.trimStart() : token;
      if (!word) continue;
      const fits = measure(style, word.trimEnd());
      if (x > 0 && x + fits > width + 0.01) {
        endLine(style);
        const again = word.trimStart();
        if (!again) continue;
        placeWord(again);
      } else placeWord(word);
    }
  }
  function placeWord(word: string) {
    if (measure(style, word.trimEnd()) <= width + 0.01 || x > 0) return add(word, style);
    // Wider than a line: as many letters as fit, line after line.
    let rest = word;
    while (rest) {
      let n = 1;
      while (n < rest.length && measure(style, rest.slice(0, n + 1)) <= width) n++;
      add(rest.slice(0, n), style);
      rest = rest.slice(n);
      if (rest) endLine(style);
    }
  }
  if (frags.length || !lines.length) endLine(style);
  return lines;
}

/** Draws a laid-out line at its alignment within `width`, its runs on one baseline. */
export function drawLine(
  doc: PDFKit.PDFDocument,
  line: Line,
  x: number,
  y: number,
  width: number,
  align: Align,
) {
  const start =
    x +
    (align === "right" ? width - line.width : align === "center" ? (width - line.width) / 2 : 0);
  for (const f of line.fragments) {
    const s = f.style;
    const m = metricsOf(doc, faceOf(s.bold, s.italic), s.size);
    doc.fillColor(s.color);
    doc.text(f.text, start + f.x, y + line.ascent - m.ascent, {
      lineBreak: false,
      underline: s.underline,
      strike: s.strike,
      ...(s.link && { link: s.link }),
    } as PDFKit.Mixins.TextOptions);
  }
}

/** A line as a box, drawn at its alignment within `width`. */
function lineBox(
  doc: PDFKit.PDFDocument,
  line: Line,
  width: number,
  align: Align,
  spaceBefore: number,
  indent = 0,
): Box {
  return {
    height: line.height,
    spaceBefore,
    draw: (x, y) => drawLine(doc, line, x + indent, y, width - indent, align),
  };
}

/**
 * The boxes of a paragraph or heading: one per line. A paragraph's first line stays with its second
 * (no line left alone at a page's foot); a heading stays with what follows it.
 */
function paragraphBoxes(
  ctx: TextContext,
  inlines: RichInline[],
  base: TextStyle,
  align: Align,
  spaceBefore: number,
  width: number,
  lead?: Fragment[],
  indent = 0,
  heading = false,
) {
  const lines = breakLines(ctx.doc, inlines, base, width - indent, lead);
  return lines.map((l, i) => ({
    ...lineBox(ctx.doc, l, width, align, i ? 0 : spaceBefore, indent),
    ...((heading || (i === 0 && lines.length > 1)) && { keepWithNext: true }),
  }));
}

/** A box drawn `dx` further right. */
const shifted = (box: Box, dx: number): Box => ({ ...box, draw: (x, y) => box.draw(x + dx, y) });

function listBoxes(
  ctx: TextContext,
  list: {
    type: "bulletList" | "orderedList";
    attrs?: { start?: number | null | undefined } | undefined;
    content: RichListItem[];
  },
  width: number,
): Box[] {
  const out: Box[] = [];
  const indent = ctx.base.size * LIST_INDENT;
  const start = list.type === "orderedList" ? (list.attrs?.start ?? 1) : 1;
  const markerStyle: RunStyle = { ...ctx.base, underline: false, strike: false };
  for (const [i, item] of list.content.entries()) {
    const marker = list.type === "bulletList" ? "•" : `${start + i}.`;
    for (const [j, block] of item.content.entries()) {
      if (block.type !== "paragraph") {
        // A list in a list item: further in.
        out.push(...listBoxes(ctx, block, width - indent).map((b) => shifted(b, indent)));
        continue;
      }
      const align = block.attrs?.textAlign ?? ctx.align ?? "left";
      const spaceBefore = j ? ctx.paragraphSpacing : 0;
      if (j === 0 && align === "right") {
        // Right-aligned: the marker goes before the text, as the 6.4 documents had it.
        ctx.doc.font(faceOf(false, false)).fontSize(ctx.base.size);
        const text = `${marker} `;
        const lead: Fragment = {
          text,
          style: markerStyle,
          x: 0,
          width: ctx.doc.widthOfString(text),
        };
        out.push(
          ...paragraphBoxes(ctx, block.content ?? [], ctx.base, align, spaceBefore, width, [lead]),
        );
        continue;
      }
      const boxes = paragraphBoxes(
        ctx,
        block.content ?? [],
        ctx.base,
        align,
        spaceBefore,
        width,
        undefined,
        indent,
      );
      if (j === 0 && boxes[0]) {
        const first = boxes[0];
        boxes[0] = {
          ...first,
          draw(x, y) {
            const doc = ctx.doc;
            doc.font(faceOf(false, false)).fontSize(ctx.base.size).fillColor(ctx.base.color);
            doc.text(marker, x, y, { lineBreak: false });
            first.draw(x, y);
          },
        };
      }
      out.push(...boxes);
    }
  }
  return out;
}

/**
 * The boxes of `doc`'s blocks (filled: no variables left), one per line; a paragraph or heading that
 * follows another block gets `paragraphSpacing` above it, lists don't (as the 6.4 text blocks did).
 */
export function richBoxes(ctx: TextContext, rich: RichDoc, table?: TableLayout): Box[] {
  const out: Box[] = [];
  for (const [i, block] of rich.content.entries())
    out.push(...blockBoxes(ctx, block, i > 0, table));
  return out;
}

/** Lays out a table of the rich text; given by `tables.ts`, which needs `richBoxes` for its cells. */
export type TableLayout = (ctx: TextContext, table: Extract<RichBlock, { type: "table" }>) => Box[];

function blockBoxes(
  ctx: TextContext,
  block: RichBlock,
  after: boolean,
  table?: TableLayout,
): Box[] {
  const spacing = after ? ctx.paragraphSpacing : 0;
  switch (block.type) {
    case "paragraph":
      return paragraphBoxes(
        ctx,
        block.content ?? [],
        ctx.base,
        block.attrs?.textAlign ?? ctx.align ?? "left",
        spacing,
        ctx.width,
      );
    case "heading":
      return paragraphBoxes(
        ctx,
        block.content ?? [],
        { ...ctx.base, size: HEADING_SIZES[block.attrs.level], bold: true, color: ctx.accent },
        block.attrs.textAlign ?? ctx.align ?? "left",
        spacing,
        ctx.width,
        undefined,
        0,
        true,
      );
    case "bulletList":
    case "orderedList":
      return listBoxes(ctx, block, ctx.width);
    case "table": {
      const boxes = table?.(ctx, block) ?? [];
      if (boxes[0]) boxes[0] = { ...boxes[0], spaceBefore: spacing };
      return boxes;
    }
    case "image": {
      const box = ctx.image?.(
        block.attrs.src,
        block.attrs.width ?? null,
        block.attrs.align ?? ctx.align ?? "left",
        ctx.width,
      );
      return box ? [{ ...box, spaceBefore: spacing }] : [];
    }
  }
}

/** The height of boxes placed one after the other, with the room between them. */
export const heightOf = (boxes: Box[]) =>
  boxes.reduce((n, b, i) => n + b.height + (i ? b.spaceBefore : 0), 0);

/** Draws boxes one under the other from (x, y), none past `limit`; returns the y under the last. */
export function drawStack(boxes: Box[], x: number, y: number, limit = Number.POSITIVE_INFINITY) {
  for (const [i, b] of boxes.entries()) {
    const top = y + (i ? b.spaceBefore : 0);
    if (top + b.height > limit + 0.5) break;
    b.draw(x, top);
    y = top + b.height;
  }
  return y;
}
