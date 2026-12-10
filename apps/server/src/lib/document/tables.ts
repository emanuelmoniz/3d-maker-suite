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

/** A lines table column's width in points (6.5.0 Step 9). */
export type ColumnWidth =
  | { type: "auto" }
  | { type: "fixed"; pt: number }
  | { type: "share"; share: number };

/** No column gets narrower than this when the table has to shrink, while there is room for it. */
const MIN_COLUMN = 15;

/**
 * The columns' widths in `room` (6.5.0 Step 9): fixed ones as set, automatic ones as wide as their
 * widest cell (`natural`), and the shares split what those leave. With no share, the automatic
 * columns take the rest by their width. Too wide: the automatic columns shrink first, then the
 * fixed ones (none under `MIN_COLUMN`), and if that isn't enough, all of them alike.
 */
export function columnWidths(specs: ColumnWidth[], natural: number[], room: number): number[] {
  const w = specs.map((s, i) =>
    s.type === "fixed" ? s.pt : s.type === "auto" ? (natural[i] ?? 0) : 0,
  );
  const sum = () => w.reduce((a, b) => a + b, 0);
  const shares = specs.flatMap((s, i) => (s.type === "share" ? [i] : []));
  let over = sum() + shares.length * MIN_COLUMN - room;
  for (const kind of ["auto", "fixed"] as const) {
    if (over <= 0) break;
    const at = specs.flatMap((s, i) => (s.type === kind ? [i] : []));
    const slack = at.reduce((n, i) => n + Math.max(0, (w[i] as number) - MIN_COLUMN), 0);
    if (slack <= 0) continue;
    const cut = Math.min(over, slack);
    for (const i of at)
      w[i] = (w[i] as number) - (cut * Math.max(0, (w[i] as number) - MIN_COLUMN)) / slack;
    over -= cut;
  }
  const left = Math.max(0, room - sum());
  if (shares.length) {
    const total = shares.reduce((n, i) => n + (specs[i] as { share: number }).share, 0);
    for (const i of shares) w[i] = (left * (specs[i] as { share: number }).share) / total;
  } else if (left > 0) {
    const autos = specs.flatMap((s, i) => (s.type === "auto" ? [i] : []));
    const base = autos.reduce((n, i) => n + (w[i] as number), 0);
    for (const i of autos)
      w[i] = (w[i] as number) + (base > 0 ? (left * (w[i] as number)) / base : left / autos.length);
  }
  const all = sum();
  return all > room ? w.map((x) => (x * room) / all) : w;
}

/** The lines table as the template draws it (6.5.0 Step 9): rich text in cells, the user's look. */
export interface LinesTableLayout {
  columns: { width: ColumnWidth; align: Align }[];
  header: RichInline[][];
  rows: RichInline[][][];
  style: {
    /** Points. */
    padding: number;
    header: TextStyle;
    body: TextStyle;
    headerBackground: string | null;
    /** Every other row's background. */
    stripe: string | null;
    borders: "rows" | "grid" | "none";
    borderColor: string;
    borderWidth: number;
    /** The line under the header; null: none. */
    headerRule: string | null;
  };
}

/** The boxes of a lines table: the header (again on each page), then a box per row, never split. */
export function linesTableBoxes(
  doc: PDFKit.PDFDocument,
  t: LinesTableLayout,
  width: number,
): Box[] {
  const pad = t.style.padding;
  const st = t.style;
  const natural = t.columns.map(
    (_, i) =>
      Math.max(
        0,
        ...[
          { cells: t.header[i], style: st.header },
          ...t.rows.map((r) => ({ cells: r[i], style: st.body })),
        ].flatMap(({ cells, style }) =>
          breakLines(doc, cells ?? [], style, Number.MAX_SAFE_INTEGER).map((l) => l.width),
        ),
      ) +
      2 * pad +
      0.5,
  );
  const widths = columnWidths(
    t.columns.map((c) => c.width),
    natural,
    width,
  );
  const full = widths.reduce((a, b) => a + b, 0);
  const line = (x1: number, y1: number, x2: number, y2: number, color: string) =>
    doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(st.borderWidth).strokeColor(color).stroke();
  const rowBox = (
    cells: RichInline[][],
    style: TextStyle,
    background: string | null,
    header: boolean,
  ): Box => {
    const lines = widths.map((w, i) =>
      breakLines(doc, cells[i] ?? [], style, Math.max(1, w - 2 * pad)),
    );
    const inner = Math.max(0, ...lines.map((ls) => ls.reduce((n, l) => n + l.height, 0)));
    const height = inner + 2 * pad;
    return {
      height,
      spaceBefore: 0,
      draw(x, y) {
        if (background) doc.rect(x, y, full, height).fillColor(background).fill();
        let cx = x;
        for (const [i, w] of widths.entries()) {
          const align = t.columns[i]?.align ?? "left";
          let ly = y + pad;
          for (const l of lines[i] ?? []) {
            drawLine(doc, l, cx + pad, ly, Math.max(1, w - 2 * pad), align);
            ly += l.height;
          }
          cx += w;
        }
        if (st.borders === "grid") {
          if (header) line(x, y, x + full, y, st.borderColor);
          let vx = x;
          for (const w of [0, ...widths]) {
            vx += w;
            line(vx, y, vx, y + height, st.borderColor);
          }
        }
        const under = header
          ? (st.headerRule ?? (st.borders === "none" ? null : st.borderColor))
          : st.borders === "none"
            ? null
            : st.borderColor;
        if (under) line(x, y + height, x + full, y + height, under);
      },
    };
  };
  const header = rowBox(t.header, st.header, st.headerBackground, true);
  return [
    { ...header, keepWithNext: true, repeat: header },
    ...t.rows.map((r, i) => rowBox(r, st.body, i % 2 === 1 ? st.stripe : null, false)),
  ];
}
