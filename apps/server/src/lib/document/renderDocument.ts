import {
  type DocumentContent,
  type DocumentFormat,
  type DocumentLayout,
  type DocumentSection,
  ENVELOPE_WINDOWS,
  fillRichText,
  hasWindow,
  richPlainText,
} from "@3d-maker-suite/core";
import PDFDocument from "pdfkit";
import { type Box, Flow, type Placed } from "./flow.ts";
import { registerFonts } from "./fonts.ts";
import {
  columnsLayout,
  hiddenWhenEmpty,
  MM,
  type SectionContext,
  type SectionData,
  sectionBoxes,
  stack,
  stackHeight,
} from "./sections.ts";

/**
 * A document drawn from its template's sections (6.5.0 Step 5, ADR-0026). The page has three zones:
 * the header from the top margin (beside the envelope's window, in an envelope layout), the body
 * that flows over the pages from under the header and the window, and the footer in the bottom
 * margin. Type-agnostic: the document's type gives its values (`SectionData`), not drawing code.
 */

export interface DocumentInput extends SectionData {
  format: DocumentFormat;
  layout: DocumentLayout;
  content: DocumentContent;
  locale: string;
  info: { title: string; author?: string; name: string };
}

/** Where a section was drawn, per page it is on: for the editor to find it (Step 8). */
export interface SectionBox {
  sectionId: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The PDF, where each section was drawn, the page's size in points (every page is the same), and
 * the envelope's window on the first page, null without one (6.5.0 Step 10).
 */
export interface RenderedDocument {
  pdf: Buffer;
  boxes: SectionBox[];
  page: { width: number; height: number };
  window: { x: number; y: number; width: number; height: number } | null;
}

/** Room between the envelope's window and the header beside it, in points. */
const WINDOW_GAP = 15;
/** The footer never comes closer to the page's bottom edge than this, in points. */
const FOOTER_EDGE = 12;

export function renderDocument(
  input: DocumentInput,
  warn: (message: string) => void = () => {},
): Promise<RenderedDocument> {
  const c = input.content;
  const subject = firstHeading(c, input.vars) || input.info.name;
  const doc = new PDFDocument({
    size: input.format,
    margins: { top: 0, left: 0, right: 0, bottom: 0 },
    bufferPages: true,
    lang: input.locale,
    displayTitle: true,
    info: {
      Title: input.info.title,
      ...(input.info.author && { Author: input.info.author }),
      ...(subject && { Subject: subject }),
    },
  });
  registerFonts(doc);
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const ctx: SectionContext = {
    doc,
    data: input,
    fontSize: c.page.fontSize,
    accent: c.page.accent ?? "#111111",
    warn,
  };
  const W = doc.page.width;
  const H = doc.page.height;
  const m = {
    top: c.page.margins.top * MM,
    right: c.page.margins.right * MM,
    bottom: c.page.margins.bottom * MM,
    left: c.page.margins.left * MM,
  };
  const left = m.left;
  const width = W - m.left - m.right;
  const boxes: SectionBox[] = [];
  const report = (s: DocumentSection, page: number, x: number, y: number, w: number, h: number) =>
    boxes.push({ sectionId: s.id, page, x, y, width: w, height: h });
  const isPlaced = (s: DocumentSection) => "place" in s && !!s.place;
  // What flows in a zone: not hidden, not placed.
  const visible = (sections: DocumentSection[], vars: Record<string, string>) =>
    sections.filter((s) => !isPlaced(s) && !hiddenWhenEmpty(s, vars, input));
  const pageVars = (page: number, count: number) => ({
    ...input.vars,
    "page.number": String(page + 1),
    "page.count": String(count),
  });

  // Placed sections (6.5.0 Step 10) leave their zone's flow: each is drawn on the first page where
  // it was put, as wide as it was set, kept on the page.
  const pinned = [...c.header.sections, ...c.body.sections].flatMap((s) => {
    if (!("place" in s) || !s.place || hiddenWhenEmpty(s, input.vars, input)) return [];
    const x = Math.min(Math.max(0, s.place.x * MM), W - 5 * MM);
    const w = Math.min(s.place.width * MM, W - x);
    const y = Math.min(Math.max(0, s.place.y * MM), H);
    const height = stackHeight(sectionBoxes(ctx, s, w, pageVars(0, 1)));
    return height > 0 ? [{ s, x, y, width: w, height }] : [];
  });

  // The envelope's window, kept inside the margins, and the header's column on its other side.
  const W0 = hasWindow(input.layout) ? ENVELOPE_WINDOWS[input.layout] : null;
  const win = W0 && {
    x: Math.max(W0.x * MM, left),
    y: W0.y * MM,
    width: Math.min(W0.width * MM, left + width - Math.max(W0.x * MM, left)),
    height: W0.height * MM,
  };
  const column = !win
    ? { x: left, width }
    : win.x + win.width / 2 > W / 2
      ? { x: left, width: win.x - left - WINDOW_GAP }
      : {
          x: win.x + win.width + WINDOW_GAP,
          width: left + width - (win.x + win.width + WINDOW_GAP),
        };

  // A zone that stacks (header, footer): its sections one under the other, each laid out once.
  const stackZone = (sections: DocumentSection[], vars: Record<string, string>, w: number) => {
    let pending = 0;
    const laid: { s: DocumentSection; boxes: Box[]; before: number }[] = [];
    for (const s of visible(sections, vars)) {
      if (s.type === "envelopeWindow" || s.type === "pageBreak") continue;
      const b = sectionBoxes(ctx, s, w, vars);
      if (!b.length) continue;
      laid.push({ s, boxes: b, before: (laid.length ? pending : 0) + s.spaceAbove * MM });
      pending = s.spaceBelow * MM;
    }
    const height =
      laid.reduce((n, l) => n + l.before + stackHeight(l.boxes), 0) + (laid.length ? pending : 0);
    return {
      height,
      empty: !laid.length,
      draw(page: number, x: number, y: number) {
        for (const l of laid) {
          y += l.before;
          const h = stackHeight(l.boxes);
          stack(l.boxes, x, y);
          report(l.s, page, x, y, w, h);
          y += h;
        }
      },
    };
  };

  // The footer: measured once (its page numbers don't change its height), in the bottom margin,
  // moving the body's end up when it doesn't fit there.
  const footerAt = (page: number, count: number) =>
    stackZone(c.footer.sections, pageVars(page, count), width);
  const footerHeight = footerAt(0, 1).height;
  const footerGap = c.footer.gap * MM;
  const bodyBottom =
    H - (footerHeight ? Math.max(m.bottom, footerGap + footerHeight + FOOTER_EDGE) : m.bottom);

  // The header, on the first page or on each; an envelope's window and the placed sections on the
  // first page only. Measured here with one page.
  const headerGap = c.header.gap * MM;
  const header0 = stackZone(c.header.sections, pageVars(0, 1), column.width);
  const headerEnd = m.top + header0.height;
  // The body starts under the header, the window and the lowest placed section.
  const ends = [
    ...(header0.empty ? [] : [headerEnd]),
    ...(win ? [win.y + win.height] : []),
    ...pinned.map((p) => p.y + p.height),
  ];
  const firstTop = ends.length ? Math.max(m.top, Math.max(...ends) + headerGap) : m.top;
  const every = c.header.repeat === "every" && !header0.empty;
  const top = (page: number) => (page === 0 ? firstTop : every ? headerEnd + headerGap : m.top);
  const flow = new Flow(
    doc,
    top,
    () => bodyBottom,
    firstTop,
    () => warn("A table row taller than a page was cut at the page's end"),
  );
  // The first page's header, window and placed sections, before the body: the PDF's reading order.
  // When they show the page count, which only the body's end gives, they are drawn last (Step 10).
  const drawFirstPage = (count: number) => {
    doc.switchToPage(0);
    const vars0 = pageVars(0, count);
    stackZone(c.header.sections, vars0, column.width).draw(0, column.x, m.top);
    const windowSection = c.header.sections.find((s) => s.type === "envelopeWindow");
    if (win && windowSection && !hiddenWhenEmpty(windowSection, input.vars)) {
      const content = sectionBoxes(ctx, windowSection, win.width, vars0);
      // What doesn't fit in the window is cut.
      const end = stack(content, win.x, win.y, win.y + win.height);
      report(windowSection, 0, win.x, win.y, win.width, end - win.y);
    }
    for (const at of pinned) {
      const b = sectionBoxes(ctx, at.s, at.width, vars0);
      stack(b, at.x, at.y);
      report(at.s, 0, at.x, at.y, at.width, stackHeight(b));
    }
  };
  const countFirst = JSON.stringify([c.header.sections, pinned.map((p) => p.s)]).includes(
    '"name":"page.count"',
  );
  if (!countFirst) drawFirstPage(1);
  // Placed sections low on the page leave the body no room there: it starts on the next.
  if (bodyBottom - firstTop < 2 * c.page.fontSize && visible(c.body.sections, input.vars).length)
    flow.nextPage();

  // The body: each section where the flow is, over as many pages as it needs.
  let pending = 0;
  const vars = input.vars;
  for (const s of visible(c.body.sections, vars)) {
    if (s.type === "columns") {
      const cols = columnsLayout(ctx, s, width, vars);
      if (cols.every((col) => !col.boxes.length)) continue;
      const before = pending + s.spaceAbove * MM;
      // Side by side from the same place; the flow goes on under the longest.
      const start = { page: flow.page, y: flow.y };
      let end: Placed = start;
      const placedAll: Placed[] = [];
      for (const col of cols) {
        if (!col.boxes.length) continue;
        flow.goTo(start.page, start.y);
        const first = col.boxes[0] as Box;
        const boxesOf = [{ ...first, spaceBefore: before }, ...col.boxes.slice(1)];
        const placed = flow.place(boxesOf);
        flow.drawPlaced(boxesOf, placed, left + col.x);
        placedAll.push(...placed);
        if (flow.end.page > end.page || (flow.end.page === end.page && flow.end.y > end.y))
          end = flow.end;
      }
      flow.goTo(end.page, end.y);
      reportPlaced(
        s,
        placedAll,
        cols.flatMap((col) => col.boxes),
        left,
        width,
        report,
      );
      pending = s.spaceBelow * MM;
      continue;
    }
    let b = sectionBoxes(ctx, s, width, vars);
    if (!b.length) continue;
    if (s.keepTogether && b.length > 1) b = [together(b)];
    b[0] = {
      ...(b[0] as Box),
      spaceBefore: pending + s.spaceAbove * MM + (b[0] as Box).spaceBefore,
    };
    const placed = flow.flow(b, left);
    reportPlaced(s, placed, b, left, width, report);
    pending = s.spaceBelow * MM;
  }

  // On every page: the footer, and the header again if it repeats, with the page's numbers.
  const count = doc.bufferedPageRange().count;
  if (countFirst) drawFirstPage(count);
  for (let p = 0; p < count; p++) {
    doc.switchToPage(p);
    if (p > 0 && every)
      stackZone(c.header.sections, pageVars(p, count), column.width).draw(p, column.x, m.top);
    footerAt(p, count).draw(p, left, bodyBottom + footerGap);
  }
  doc.end();
  return done.then((pdf) => ({ pdf, boxes, page: { width: W, height: H }, window: win }));
}

/** Boxes drawn as one: kept on one page when they fit on one. */
function together(boxes: Box[]): Box {
  return {
    height: stackHeight(boxes),
    spaceBefore: 0,
    draw: (x, y) => {
      stack(boxes, x, y);
    },
  };
}

/** Reports where a flowed section went: one box per page it is on. */
function reportPlaced(
  s: DocumentSection,
  placed: Placed[],
  boxes: Box[],
  x: number,
  width: number,
  report: (s: DocumentSection, page: number, x: number, y: number, w: number, h: number) => void,
) {
  const pages = new Map<number, { top: number; bottom: number }>();
  let k = 0;
  for (const p of placed) {
    if (p.y === -1) continue;
    const box = boxes[k++];
    const h = box?.height ?? 0;
    const at = pages.get(p.page);
    pages.set(p.page, {
      top: Math.min(at?.top ?? p.y, p.y),
      bottom: Math.max(at?.bottom ?? p.y + h, p.y + h),
    });
  }
  for (const [page, b] of pages) report(s, page, x, b.top, width, b.bottom - b.top);
}

/** The text of the body's first heading, filled: the PDF's subject. */
function firstHeading(c: DocumentContent, vars: Record<string, string>) {
  for (const s of c.body.sections) {
    if (s.type !== "text") continue;
    const heading = fillRichText(s.content, vars).doc.content.find((b) => b.type === "heading");
    if (heading) return richPlainText(heading).trim();
  }
  return "";
}
