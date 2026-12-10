/**
 * The page flow of a document (6.5.0 Step 5, ADR-0026). What is drawn is first laid out as boxes
 * (a line of text, a table's row, an image) of known height; placing them decides the page breaks,
 * and only then are they drawn. So a section can be measured before it is drawn (keep together,
 * the envelope window's cut), and columns can flow side by side over pages.
 */

export interface Box {
  height: number;
  /** Room above it, left out at the top of a page. */
  spaceBefore: number;
  /** Draws it with its top left corner at (x, y). */
  draw(x: number, y: number): void;
  /** Starts a new page (a page break section). */
  breakBefore?: boolean;
  /** Not split from the box after it (a table's header from its first row). */
  keepWithNext?: boolean;
  /** Drawn again at the top of each page the boxes after it go on to (a table's header). */
  repeat?: Box;
}

/** A box that draws nothing: room, or a page break. */
export const spaceBox = (height: number, spaceBefore = 0): Box => ({
  height,
  spaceBefore,
  draw: () => {},
});

/** Where a box went. */
export interface Placed {
  page: number;
  y: number;
}

/** The body's pages: where each page's flow starts and ends, adding pages when it needs them. */
export class Flow {
  page = 0;
  y: number;
  private readonly doc: PDFKit.PDFDocument;
  readonly top: (page: number) => number;
  readonly bottom: (page: number) => number;

  /** Told when a box taller than a page is cut at the body's end (6.5.0 Step 9). */
  private readonly cut: () => void;

  constructor(
    doc: PDFKit.PDFDocument,
    top: (page: number) => number,
    bottom: (page: number) => number,
    start: number,
    cut: () => void = () => {},
  ) {
    this.doc = doc;
    this.top = top;
    this.bottom = bottom;
    this.y = start;
    this.cut = cut;
  }

  /** Nothing drawn on this page yet. */
  get atTop() {
    return this.y <= this.top(this.page) + 0.01;
  }

  /** The room left on this page. */
  get room() {
    return this.bottom(this.page) - this.y;
  }

  /** On to `page`, adding the pages up to it. */
  goTo(page: number, y: number) {
    const count = this.doc.bufferedPageRange().count;
    for (let p = count; p <= page; p++) this.doc.addPage();
    this.doc.switchToPage(page);
    this.page = page;
    this.y = y;
  }

  nextPage() {
    this.goTo(this.page + 1, this.top(this.page + 1));
  }

  /**
   * Places `boxes` from here on, each where it fits, breaking pages between them; returns where each
   * went, and moves on past them. Nothing is drawn.
   */
  place(boxes: Box[]): Placed[] {
    const out: Placed[] = [];
    let page = this.page;
    let y = this.y;
    let repeat: Box | undefined;
    const atTop = () => y <= this.top(page) + 0.01;
    const newPage = () => {
      page++;
      y = this.top(page);
      if (repeat) {
        out.push({ page, y: -1 });
        y += repeat.height;
      }
    };
    for (const [i, box] of boxes.entries()) {
      if (box.breakBefore && !atTop()) newPage();
      if (!atTop()) y += box.spaceBefore;
      // With the boxes that must stay with it, as long as they fit on a page together.
      let need = box.height;
      for (let j = i; boxes[j]?.keepWithNext && boxes[j + 1]; j++)
        need += (boxes[j + 1] as Box).spaceBefore + (boxes[j + 1] as Box).height;
      if (y + need > this.bottom(page) + 0.01 && !atTop()) {
        const full = this.bottom(page + 1) - this.top(page + 1) - (repeat?.height ?? 0);
        if (need <= full || y + box.height > this.bottom(page) + 0.01) newPage();
      }
      out.push({ page, y });
      y += box.height;
      if (box.repeat) repeat = box.repeat;
    }
    this.end = { page, y };
    return out;
  }

  /** Where the last `place` ended. */
  end: Placed = { page: 0, y: 0 };

  /** Places `boxes` and draws them at `x`; the flow moves on past them. */
  flow(boxes: Box[], x: number) {
    const placed = this.place(boxes);
    this.drawPlaced(boxes, placed, x);
    this.goTo(this.end.page, this.end.y);
    return placed;
  }

  /**
   * Draws `boxes` where `place` put them; a repeated header goes where `place` left its room. A box
   * taller than a page (a table row, never split) is cut at the body's end rather than drawn over
   * the footer (6.5.0 Step 9).
   */
  drawPlaced(boxes: Box[], placed: Placed[], x: number) {
    let repeat: Box | undefined;
    let k = 0;
    for (const p of placed) {
      if (p.y === -1 && repeat) {
        this.goTo(p.page, this.top(p.page));
        repeat.draw(x, this.top(p.page));
        continue;
      }
      const box = boxes[k++] as Box;
      this.goTo(p.page, p.y);
      const bottom = this.bottom(p.page);
      if (p.y + box.height > bottom + 0.01) {
        this.cut();
        this.doc.save();
        this.doc.rect(0, 0, this.doc.page.width, bottom).clip();
        box.draw(x, p.y);
        this.doc.restore();
      } else box.draw(x, p.y);
      if (box.repeat) repeat = box.repeat;
    }
  }
}
