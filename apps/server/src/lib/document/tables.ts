import type { RichBlock, RichCellSide, RichInline } from "@3d-maker-suite/core";
import type { Box } from "./flow.ts";
import {
  type Align,
  breakLines,
  drawLine,
  drawStack,
  heightOf,
  richBoxes,
  type TextContext,
  type TextStyle,
} from "./textLayout.ts";

/**
 * Tables drawn by the app (6.5.0 Step 5, ADR-0026), not by PDFKit's `doc.table`, whose cells take
 * one plain style and no image: a cell here holds rich text. A row, or rows a cell spans, is never
 * split over two pages, and the header rows go again at the top of the next page.
 */

type RichTable = Extract<RichBlock, { type: "table" }>;

/** The user's tables until Step 9 styles them: thin grey rules, a little room in each cell. */
const CELL = { padding: 4, border: 0.5, borderColor: "#9a9a9a", headerBackground: "#f2f2f2" };

const ALL_SIDES = ["top", "right", "bottom", "left"] as const;

/** The rules a cell at x, y of w × h draws on `sides` (6.5.0 Step 7), as [x1, y1, x2, y2]. */
export function cellRules(
  x: number,
  y: number,
  w: number,
  h: number,
  sides: readonly RichCellSide[],
): [number, number, number, number][] {
  const at: Record<RichCellSide, [number, number, number, number]> = {
    top: [x, y, x + w, y],
    right: [x + w, y, x + w, y + h],
    bottom: [x, y + h, x + w, y + h],
    left: [x, y, x, y + h],
  };
  return ALL_SIDES.filter((s) => sides.includes(s)).map((s) => at[s]);
}

interface GridCell {
  row: number;
  col: number;
  colspan: number;
  rowspan: number;
  header: boolean;
  background: string | null;
  /** The sides with a rule, in `borderColor`. */
  borders: readonly RichCellSide[];
  borderColor: string;
  boxes: Box[];
  height: number;
}

/** A table of rich text, one box per row (or rows tied by a cell that spans them). */
export function tableBoxes(ctx: TextContext, table: RichTable): Box[] {
  // Where each cell sits, cells spanning rows taking their place in the rows under them.
  const taken: boolean[][] = [];
  const cells: Omit<GridCell, "boxes" | "height">[] = [];
  const widths: (number | null)[] = [];
  for (const [r, row] of table.content.entries()) {
    taken[r] ??= [];
    let c = 0;
    for (const cell of row.content) {
      while (taken[r]?.[c]) c++;
      const colspan = cell.attrs?.colspan ?? 1;
      const rowspan = Math.min(cell.attrs?.rowspan ?? 1, table.content.length - r);
      for (let dr = 0; dr < rowspan; dr++)
        for (let dc = 0; dc < colspan; dc++) {
          taken[r + dr] ??= [];
          (taken[r + dr] as boolean[])[c + dc] = true;
        }
      for (const [k, w] of (cell.attrs?.colwidth ?? []).entries())
        if (w && widths[c + k] == null) widths[c + k] = w;
      cells.push({
        row: r,
        col: c,
        colspan,
        rowspan,
        header: cell.type === "tableHeader",
        background:
          cell.attrs?.backgroundColor ??
          (cell.type === "tableHeader" ? CELL.headerBackground : null),
        borders: cell.attrs?.borders ?? ALL_SIDES,
        borderColor: cell.attrs?.borderColor ?? CELL.borderColor,
      });
      c += colspan;
    }
  }
  const columns = Math.max(1, ...taken.map((r) => r.length));
  // The editor's widths are pixels: their shares count. A column without one gets the average.
  const known = widths.filter((w): w is number => w != null);
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  const shares = Array.from({ length: columns }, (_, i) => widths[i] ?? average);
  const total = shares.reduce((a, b) => a + b, 0);
  const colWidth = shares.map((s) => (ctx.width * s) / total);
  const colX = colWidth.map((_, i) => colWidth.slice(0, i).reduce((a, b) => a + b, 0));

  const laid: GridCell[] = cells.map((c) => {
    const source = table.content[c.row]?.content[cells.filter((x) => x.row === c.row).indexOf(c)];
    const width = colWidth.slice(c.col, c.col + c.colspan).reduce((a, b) => a + b, 0);
    const inner: TextContext = {
      ...ctx,
      width: Math.max(1, width - 2 * CELL.padding),
      base: c.header ? { ...ctx.base, bold: true } : ctx.base,
    };
    const boxes = richBoxes(inner, { type: "doc", content: source?.content ?? [] });
    return { ...c, boxes, height: heightOf(boxes) + 2 * CELL.padding };
  });

  // Each row as high as its highest cell; a cell spanning rows makes the last of them higher.
  const rows = table.content.length;
  const heights = Array.from({ length: rows }, () => 0);
  for (const c of laid.filter((c) => c.rowspan === 1))
    heights[c.row] = Math.max(heights[c.row] ?? 0, c.height);
  for (const c of laid.filter((c) => c.rowspan > 1)) {
    const span = heights.slice(c.row, c.row + c.rowspan).reduce((a, b) => a + b, 0);
    const last = c.row + c.rowspan - 1;
    if (c.height > span) heights[last] = (heights[last] ?? 0) + c.height - span;
  }

  // Rows tied by a cell spanning them go together.
  const groups: number[][] = [];
  let end = -1;
  for (let r = 0; r < rows; r++) {
    const reach = Math.max(r, ...laid.filter((c) => c.row === r).map((c) => c.row + c.rowspan - 1));
    if (r > end) groups.push([r]);
    else groups.at(-1)?.push(r);
    end = Math.max(end, reach);
  }
  const rowY = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
  const doc = ctx.doc;
  const groupBox = (g: number[]): Box => {
    const first = g[0] as number;
    const top = rowY[first] as number;
    const height = g.reduce((n, r) => n + (heights[r] ?? 0), 0);
    return {
      height,
      spaceBefore: 0,
      draw(x, y) {
        for (const c of laid.filter((c) => g.includes(c.row))) {
          const cx = x + (colX[c.col] as number);
          const cy = y + (rowY[c.row] as number) - top;
          const w = colWidth.slice(c.col, c.col + c.colspan).reduce((a, b) => a + b, 0);
          const h = heights.slice(c.row, c.row + c.rowspan).reduce((a, b) => a + b, 0);
          if (c.background) doc.rect(cx, cy, w, h).fillColor(c.background).fill();
          drawStack(c.boxes, cx + CELL.padding, cy + CELL.padding);
          for (const [x1, y1, x2, y2] of cellRules(cx, cy, w, h, c.borders))
            doc
              .moveTo(x1, y1)
              .lineTo(x2, y2)
              .lineWidth(CELL.border)
              .strokeColor(c.borderColor)
              .stroke();
        }
      },
    };
  };
  // The rows at the top whose cells are all headers go again on each page.
  let headerRows = 0;
  while (
    headerRows < rows &&
    laid.filter((c) => c.row === headerRows).every((c) => c.header) &&
    laid.some((c) => c.row === headerRows)
  )
    headerRows++;
  const boxes = groups.map(groupBox);
  const headerGroups = groups.filter((g) => g.every((r) => r < headerRows)).length;
  if (headerGroups && headerGroups < boxes.length) {
    const header = groups.slice(0, headerGroups).flat();
    const repeat = groupBox(header);
    for (let i = 0; i < headerGroups; i++) boxes[i] = { ...(boxes[i] as Box), keepWithNext: true };
    boxes[headerGroups - 1] = { ...(boxes[headerGroups - 1] as Box), repeat };
  }
  return boxes;
}

/** A table of plain values whose look the type gives (the lines table until Step 9). */
export interface PlainTable {
  /** Points; null: what the others leave. */
  columns: { width: number | null; align: Align }[];
  header: string[];
  rows: string[][];
  style: {
    padding: number;
    header: TextStyle;
    body: TextStyle;
    /** Under the header; under each row. */
    headerRule: string;
    rowRule: string;
    rule: number;
  };
}

/** The boxes of a plain table: the header (again on each page), then a box per row. */
export function plainTableBoxes(doc: PDFKit.PDFDocument, t: PlainTable, width: number): Box[] {
  const fixed = t.columns.reduce((n, c) => n + (c.width ?? 0), 0);
  const flexible = t.columns.filter((c) => c.width == null).length;
  const widths = t.columns.map(
    (c) => c.width ?? Math.max(0, width - fixed) / Math.max(1, flexible),
  );
  const pad = t.style.padding;
  const rowBox = (cells: string[], style: TextStyle, rule: string): Box => {
    const lines = widths.map((w, i) => {
      const text = cells[i] ?? "";
      const inline: RichInline[] = text ? [{ type: "text", text }] : [];
      return breakLines(doc, inline, style, w - 2 * pad);
    });
    const inner = Math.max(...lines.map((ls) => ls.reduce((n, l) => n + l.height, 0)));
    const height = inner + 2 * pad;
    return {
      height,
      spaceBefore: 0,
      draw(x, y) {
        let cx = x;
        for (const [i, w] of widths.entries()) {
          const align = t.columns[i]?.align ?? "left";
          let ly = y + pad;
          for (const l of lines[i] ?? []) {
            drawLine(doc, l, cx + pad, ly, w - 2 * pad, align);
            ly += l.height;
          }
          cx += w;
        }
        doc
          .moveTo(x, y + height)
          .lineTo(x + width, y + height)
          .lineWidth(t.style.rule)
          .strokeColor(rule)
          .stroke();
      },
    };
  };
  const header = rowBox(t.header, t.style.header, t.style.headerRule);
  return [
    { ...header, keepWithNext: true, repeat: header },
    ...t.rows.map((r) => rowBox(r, t.style.body, t.style.rowRule)),
  ];
}
