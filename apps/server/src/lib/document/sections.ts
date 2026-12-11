import {
  allVariablesEmpty,
  type DocumentSection,
  type DocumentSectionOf,
  fillInlines,
  fillRichText,
  type RichDoc,
  type RichInline,
  richHasContent,
} from "@3d-maker-suite/core";
import { type Box, spaceBox } from "./flow.ts";
import { faceOf } from "./fonts.ts";
import { type Logo, logoImageBox } from "./logo.ts";
import { linesTableBoxes, tableBoxes } from "./tables.ts";
import {
  type Align,
  breakLines,
  drawLine,
  drawStack,
  heightOf,
  LINE_GAP,
  richBoxes,
  type TextContext,
} from "./textLayout.ts";

/** One function per section type (6.5.0 Step 5, ADR-0026), each giving the boxes it draws. */

export const MM = 72 / 25.4;
export const INK = "#111111";
export const MUTED = "#666666";
export const RULE = "#d9d9d9";

/** A totals row, in words: "Net", "€111.66"; the type worked out which show, in what order. */
export interface TotalsRow {
  label: string;
  value: string;
  bold: boolean;
  /** The document's total: drawn with the totals' emphasis. */
  total: boolean;
}

/** What the sections draw from: the document's words and values, worked out by its type. */
export interface SectionData {
  vars: Record<string, string>;
  /**
   * An image by its source (core `imageSourceSchema`): the company logo or an uploaded one (6.5.0
   * Step 10); null when there is none.
   */
  image: (source: string) => Logo | null;
  /**
   * The lines table's cells in the order of the template's columns (6.5.0 Step 9): the header's,
   * then each line's, written out by the type (values formatted, text columns filled).
   */
  lines: { header: RichInline[][]; rows: RichInline[][][] };
  totals: TotalsRow[];
}

export interface SectionContext {
  doc: PDFKit.PDFDocument;
  data: SectionData;
  /** The page's text size and accent. */
  fontSize: number;
  accent: string;
  warn: (message: string) => void;
}

/** The text context of a section that writes rich text. */
function textContext(
  ctx: SectionContext,
  s: { fontSize: number | null; color: string | null; paragraphSpacing: number },
  width: number,
): TextContext {
  return {
    doc: ctx.doc,
    width,
    base: { size: s.fontSize ?? ctx.fontSize, color: s.color ?? INK, bold: false, italic: false },
    accent: ctx.accent,
    paragraphSpacing: s.paragraphSpacing * MM,
    image: (source, widthMm, align, w) => {
      const img = ctx.data.image(source);
      return img
        ? logoImageBox(
            ctx.doc,
            img,
            widthMm == null ? null : { by: "width", mm: widthMm },
            align,
            w,
            ctx.warn,
          )
        : null;
    },
  };
}

/** Rich text filled with `vars`, or null when nothing of it shows. */
function filled(rich: RichDoc, vars: Record<string, string>) {
  const { doc } = fillRichText(rich, vars);
  return richHasContent(doc) ? doc : null;
}

/** The boxes of rich text in a section's style; empty when it shows nothing. */
export function richSectionBoxes(
  ctx: SectionContext,
  s: DocumentSectionOf<"text" | "envelopeWindow">,
  width: number,
  vars: Record<string, string>,
): Box[] {
  const rich = filled(s.content, vars);
  return rich ? richBoxes(textContext(ctx, s, width), rich, tableBoxes) : [];
}

/** Each column's boxes and where it starts, from the section's left edge. */
export function columnsLayout(
  ctx: SectionContext,
  s: DocumentSectionOf<"columns">,
  width: number,
  vars: Record<string, string>,
) {
  const gap = s.gap * MM;
  const room = width - gap * (s.columns.length - 1);
  const total = s.columns.reduce((n, c) => n + c.share, 0);
  let x = 0;
  return s.columns.map((c) => {
    const w = (room * c.share) / total;
    const rich = filled(c.content, vars);
    const column = {
      x,
      width: w,
      boxes: rich ? richBoxes(textContext(ctx, s, w), rich, tableBoxes) : [],
    };
    x += w + gap;
    return column;
  });
}

/**
 * The details' rows (6.5.0 Step 5): each field's label over its value; the first starts on the
 * left, the last ends on the right, the ones between start together in every row with as many
 * fields, centred on the widest value. A row whose values are all empty is left out; an empty value
 * in a row that shows reads "—", so no label stands alone.
 */
export function detailsBoxes(
  ctx: SectionContext,
  s: DocumentSectionOf<"details">,
  width: number,
  vars: Record<string, string>,
): Box[] {
  const doc = ctx.doc;
  const rows = s.rows.flatMap((row) => {
    if (row.fields.every((f) => allVariablesEmpty(f.value, vars) || !f.value.length)) return [];
    const values = row.fields.map((f) => {
      const inl = fillInlines(f.value, vars) ?? [];
      return inl.some((n) => n.type === "text" && n.text.trim()) ? inl : null;
    });
    return [{ row, values }];
  });
  if (!rows.length) return [];
  const valueStyle = (size: number) => ({ size, color: INK, bold: true, italic: false });
  const lineOf = (inl: ReturnType<typeof fillInlines>, size: number, w: number) =>
    breakLines(doc, inl ?? [{ type: "text", text: "—" }], valueStyle(size), w);
  // The middle fields' widest value, per number of fields and place.
  const widest = new Map<string, number>();
  for (const { row, values } of rows)
    for (const [i, v] of values.entries()) {
      const n = row.fields.length;
      if (i === 0 || i === n - 1) continue;
      const [line] = lineOf(v, row.valueSize, Number.POSITIVE_INFINITY);
      const key = `${n}:${i}`;
      widest.set(key, Math.max(widest.get(key) ?? 0, line?.width ?? 0));
    }
  const label = (text: string, size: number, bold: boolean) =>
    breakLines(
      doc,
      text ? [{ type: "text", text }] : [],
      { size, color: s.labelColor, bold, italic: false },
      width,
    );
  return rows.map(({ row, values }) => {
    const n = row.fields.length;
    const slot = width / n;
    const heading = row.heading ? label(row.heading, s.headingSize, true) : [];
    const headingHeight = heading.reduce((h, l) => h + l.height, 0) + (heading.length ? 3 : 0);
    const cells = row.fields.map((f, i) => {
      const last = i === n - 1 && n > 1;
      const middle = i > 0 && !last;
      const x = middle
        ? slot * (i + 0.5) - Math.min(widest.get(`${n}:${i}`) ?? 0, slot) / 2
        : i * slot;
      const w = middle ? slot * (i + 1) - x : slot;
      const align: Align = last ? "right" : "left";
      const labels = breakLines(
        doc,
        f.label ? [{ type: "text", text: f.label }] : [],
        { size: s.labelSize, color: s.labelColor, bold: false, italic: false },
        w,
      );
      const value = lineOf(values[i] ?? null, row.valueSize, w);
      const height =
        labels.reduce((h, l) => h + l.height, 0) + 1 + value.reduce((h, l) => h + l.height, 0);
      return { x, w, align, labels, value, height };
    });
    const height = headingHeight + Math.max(...cells.map((c) => c.height)) + row.spaceBelow * MM;
    return {
      height,
      spaceBefore: 0,
      draw(x, y) {
        let hy = y;
        for (const l of heading) {
          drawLine(doc, l, x, hy, width, "left");
          hy += l.height;
        }
        const top = y + headingHeight;
        for (const c of cells) {
          let cy = top;
          for (const l of c.labels) {
            drawLine(doc, l, x + c.x, cy, c.w, c.align);
            cy += l.height;
          }
          cy += 1;
          for (const l of c.value) {
            drawLine(doc, l, x + c.x, cy, c.w, c.align);
            cy += l.height;
          }
        }
      },
    };
  });
}

/** The lines table in the template's columns and look (6.5.0 Step 9). */
export function linesBoxes(
  ctx: SectionContext,
  s: DocumentSectionOf<"linesTable">,
  width: number,
): Box[] {
  const st = s.style;
  const text = (color: string, bold: boolean) => ({
    size: st.fontSize,
    color,
    bold,
    italic: false,
  });
  return linesTableBoxes(
    ctx.doc,
    {
      columns: s.columns.map((c) => ({
        width:
          c.width.type === "fixed"
            ? { type: "fixed", pt: c.width.mm * MM }
            : c.width.type === "share"
              ? { type: "share", share: c.width.share }
              : { type: "auto" },
        align: c.align,
      })),
      header: ctx.data.lines.header,
      rows: ctx.data.lines.rows,
      style: {
        padding: st.padding * MM,
        header: text(st.headerColor, st.headerBold),
        body: text(st.color, false),
        headerBackground: st.headerBackground,
        stripe: st.stripe,
        borders: st.borders,
        borderColor: st.borderColor,
        borderWidth: st.borderWidth,
        headerRule: st.headerRule ? (st.headerRule.color ?? ctx.accent) : null,
      },
    },
    width,
  );
}

/**
 * The totals, kept together in a block of the set width (6.5.0 Step 9): labels on its left, values
 * on its right; the total in its own size and colour, under a line in the accent when asked.
 */
export function totalsBox(ctx: SectionContext, s: DocumentSectionOf<"totals">, width: number): Box {
  const doc = ctx.doc;
  const rows = ctx.data.totals;
  const block = Math.min(width, s.width * MM);
  const value = Math.min(100, block / 2);
  const pad = 5;
  // A row is its text's size and 7.5 pt (17 pt at 9.5 pt, as 6.4 had it); the line takes 5.
  const step = (r: TotalsRow) => (r.total ? s.total.fontSize : s.fontSize) + 7.5;
  const rule = (r: TotalsRow) => (r.total && s.total.rule ? 5 : 0);
  const height = rows.reduce((n, r) => n + step(r) + rule(r), 0);
  const left = s.align === "left" ? 0 : s.align === "center" ? (width - block) / 2 : width - block;
  return {
    height,
    spaceBefore: 0,
    draw(x, y) {
      const bx = x + left;
      for (const r of rows) {
        if (rule(r)) {
          doc
            .moveTo(bx, y)
            .lineTo(bx + block, y)
            .lineWidth(0.6)
            .strokeColor(ctx.accent)
            .stroke();
          y += rule(r);
        }
        const style = {
          size: r.total ? s.total.fontSize : s.fontSize,
          color: (r.total ? s.total.color : null) ?? s.color,
          bold: r.bold,
          italic: false,
        };
        const [labelLine] = breakLines(
          doc,
          [{ type: "text", text: r.label }],
          style,
          block - value,
        );
        const [valueLine] = breakLines(doc, [{ type: "text", text: r.value }], style, value - pad);
        if (labelLine) drawLine(doc, labelLine, bx, y, block - value, "left");
        if (valueLine) drawLine(doc, valueLine, bx + block - value, y, value - pad, "right");
        y += step(r);
      }
    },
  };
}

/** A line across, as thick as it is drawn. */
export function dividerBox(
  ctx: SectionContext,
  s: DocumentSectionOf<"divider">,
  width: number,
): Box {
  return {
    height: s.thickness,
    spaceBefore: 0,
    draw(x, y) {
      ctx.doc
        .moveTo(x, y + s.thickness / 2)
        .lineTo(x + width, y + s.thickness / 2)
        .lineWidth(s.thickness)
        .strokeColor(s.color)
        .stroke();
    },
  };
}

/**
 * The boxes of a section that stacks (every type but columns, whose columns flow side by side);
 * empty when it shows nothing: hidden when empty, no logo, no text.
 */
export function sectionBoxes(
  ctx: SectionContext,
  s: DocumentSection,
  width: number,
  vars: Record<string, string>,
): Box[] {
  switch (s.type) {
    case "text":
    case "envelopeWindow":
      return richSectionBoxes(ctx, s, width, vars);
    case "columns": {
      const cols = columnsLayout(ctx, s, width, vars);
      if (cols.every((c) => !c.boxes.length)) return [];
      const height = Math.max(...cols.map((c) => heightOf(c.boxes)));
      return [
        {
          height,
          spaceBefore: 0,
          draw(x, y) {
            for (const c of cols) drawStack(c.boxes, x + c.x, y);
          },
        },
      ];
    }
    case "details":
      return detailsBoxes(ctx, s, width, vars);
    case "image": {
      const img = ctx.data.image(s.source);
      if (!img) return [];
      const box = logoImageBox(ctx.doc, img, s.size, s.align, width, ctx.warn);
      return box ? [box] : [];
    }
    case "linesTable":
      return linesBoxes(ctx, s, width);
    case "totals":
      return ctx.data.totals.length ? [totalsBox(ctx, s, width)] : [];
    case "spacer":
      return [spaceBox(s.height * MM)];
    case "divider":
      return [dividerBox(ctx, s, width)];
    case "pageBreak":
      return [{ ...spaceBox(0), breakBefore: true }];
  }
}

/**
 * Whether a section asks to be left out: it hides when empty, and its variables all are; a lines
 * table, when the document has no lines (6.5.0 Step 10).
 */
export function hiddenWhenEmpty(
  s: DocumentSection,
  vars: Record<string, string>,
  data?: Pick<SectionData, "lines">,
) {
  if (!s.hideWhenEmpty) return false;
  switch (s.type) {
    case "linesTable":
      return !!data && !data.lines.rows.length;
    case "text":
    case "envelopeWindow":
      return allVariablesEmpty(s.content, vars);
    case "columns":
      return allVariablesEmpty(
        s.columns.map((c) => c.content),
        vars,
      );
    case "details":
      return allVariablesEmpty(
        s.rows.flatMap((r) => r.fields.flatMap((f) => f.value)),
        vars,
      );
    default:
      return false;
  }
}

export { drawStack as stack, faceOf, heightOf as stackHeight, LINE_GAP };
