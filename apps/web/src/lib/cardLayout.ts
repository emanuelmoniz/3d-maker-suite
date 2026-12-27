import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * How a `DataTable` draws its rows (ADR-0028): `line`, one card per row on one line under the
 * headers, while it fits; else `several`, a card per row with its fields over several lines.
 */
export type CardLayout = "line" | "several";

/** The gap between two fields of a `several` card, in px (`gap-x-5`). */
export const FIELD_GAP = 20;

/**
 * Fields per row of a `several` card `width` px wide holding `n` fields: as many as fit at their
 * least width (150 px, 130 under 680 px: at 679 and 680 px both give 4, so a wider card never
 * gets fewer fields per row, 6.7.0 Step 55), then spread evenly over the rows that takes.
 */
export function fieldsPerRow(n: number, width: number): number {
  if (n <= 0) return 1;
  const min = width < 680 ? 130 : 150;
  const max = Math.max(1, Math.floor((width + FIELD_GAP) / (min + FIELD_GAP)));
  const rows = Math.ceil(n / max);
  return Math.ceil(n / rows);
}

export type LayoutState = { layout: CardLayout; need: number };

/**
 * The px a list gains in this window's width range over its width at the next wider range's
 * narrowest window, because the shell's sidebar shrinks (AppShell: 224 px `lg:w-56` from 1024 px,
 * a 56 px rail `w-14` from 768, none below, with 2 × 32 px padding from 768 and 2 × 16 below).
 * The layout is judged on the box minus this, so a narrower window never gets a wider list.
 */
export function shellBonus(windowWidth: number): number {
  if (windowWidth >= 1024) return 0;
  if (windowWidth >= 768) return Math.max(0, windowWidth - 120 - (1024 - 288));
  return Math.max(0, windowWidth - 32 - (768 - 120));
}

/**
 * The layout after a measure. `lineWidth` is how wide the list is drawn as `line` (only measured
 * when asked to try `line`), `box` how wide its box is now.
 */
export function nextLayout(
  state: LayoutState,
  m: { box: number; lineWidth?: number },
): LayoutState {
  if (m.lineWidth != null) {
    // A pixel of rounding is not an overflow.
    return m.lineWidth > m.box + 1
      ? { layout: "several", need: m.lineWidth }
      : { layout: "line", need: 0 };
  }
  // Only the box changed: back to `line` once it holds what `line` needed.
  if (state.layout === "several" && m.box >= state.need) return { layout: "line", need: 0 };
  return state;
}

const LAYOUT = "data-layout";

/** The gap between two tags of a cell, px (`gap-1`, Step 5f). */
const TAG_GAP = 4;

/**
 * A chip's width with its name uncut (Step 5f): its box minus the truncated name, plus the name's
 * full width. `TagCell` fits the chips with it; `measure` sums them for the column's `--fit`.
 */
export function chipFullWidth(chip: HTMLElement): number {
  const inner = chip.firstElementChild as HTMLElement | null;
  return chip.offsetWidth - (inner?.offsetWidth ?? 0) + (inner?.scrollWidth ?? 0);
}

/**
 * Picks the layout of one list, before the browser paints. `box` is the list's box and `table`
 * the element that carries `data-layout`; `content` (the columns and rows shown) and `data` (the
 * rows themselves) change when what the list shows does.
 * Measures `line` by setting the attribute for a moment, so the cells are never re-created.
 * While the focus is in a field inside a card, a change of content waits until it leaves.
 * The box is judged minus `shellBonus`, so the layout follows the window: narrowing it never
 * brings `line` back (6.7.0 Step 44). `width` is the box minus `shellBonus`: what the fields per
 * row are judged on, not the card's drawn width.
 */
export function useCardLayout(
  box: RefObject<HTMLElement | null>,
  table: RefObject<HTMLElement | null>,
  content: string,
  data?: unknown,
): { layout: CardLayout; width: number; fit: number } {
  const [state, setState] = useState<LayoutState>({ layout: "line", need: 0 });
  const [width, setWidth] = useState(0);
  // The widest tags cell's content, px (Step 5f): what a `fit` column's track grows to.
  const [fit, setFit] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  // The layout is judged on the box minus the room the shell's sidebar gives back (6.7.0 Step 44);
  // the fields per row use the same width (`setWidth`), so they don't jump back either (6.7.0 Step 55).
  const room = useCallback((b: HTMLElement) => b.clientWidth - shellBonus(window.innerWidth), []);

  /** Draws the list as `line` for a moment and keeps the layout that fits. */
  const measure = useCallback(() => {
    const b = box.current;
    const t = table.current;
    if (!b || !t) return;
    // A list in a closed section has a 0 px box: keep its layout; opening it fires ResizeObserver.
    if (b.clientWidth === 0) return;
    const els = [b, t];
    const before = els.map((el) => el.getAttribute(LAYOUT));
    // The momentary `line` shortens the page, and the browser clamps the scroll to what fits;
    // put it back so measuring never moves the reader (a short list sits at max scroll).
    const x = window.scrollX;
    const y = window.scrollY;
    // Step 5f: while drawn as `line`, a `fit` column counts at its header's width (`--fit` 0), so
    // its tags never decide the layout; its widest content is read in the same moment.
    const oldFit = t.style.getPropertyValue("--fit");
    t.style.setProperty("--fit", "0px");
    for (const el of els) el.setAttribute(LAYOUT, "line");
    // `line` fills its box (`w-full`), so `scrollWidth` alone cannot tell content narrower than
    // the box; measure the content's own width, the width judged against `room` (Step 44).
    const own = t.style.width;
    t.style.width = "max-content";
    const lineWidth = t.scrollWidth;
    t.style.width = own;
    let widest = 0;
    for (const cell of t.querySelectorAll<HTMLElement>("[data-fit]")) {
      let w = 24; // the cell's padding (`px-3`)
      const chips = cell.querySelectorAll<HTMLElement>("[data-chip]");
      chips.forEach((chip, i) => {
        w += (i ? TAG_GAP : 0) + chipFullWidth(chip);
      });
      widest = Math.max(widest, w);
    }
    if (oldFit) t.style.setProperty("--fit", oldFit);
    else t.style.removeProperty("--fit");
    els.forEach((el, i) => {
      const v = before[i];
      if (v == null) el.removeAttribute(LAYOUT);
      else el.setAttribute(LAYOUT, v);
    });
    if (window.scrollY !== y) window.scrollTo(x, y);
    const next = nextLayout(stateRef.current, { box: room(b), lineWidth });
    setWidth(Math.max(0, room(b)));
    setFit(widest);
    if (next.layout !== stateRef.current.layout || next.need !== stateRef.current.need)
      setState(next);
  }, [box, room, table]);

  /** Measures now, or once the focus leaves the cards when someone is typing in one. */
  const waiting = useRef<(() => void) | null>(null);
  const remeasure = useCallback(() => {
    const t = table.current;
    if (!t) return;
    const active = document.activeElement;
    const typing = active && active !== document.body && t.querySelector("tbody")?.contains(active);
    if (!typing) {
      measure();
      return;
    }
    if (waiting.current) return;
    const onLeave = (e: FocusEvent) => {
      if (t.contains(e.relatedTarget as Node | null)) return;
      t.removeEventListener("focusout", onLeave);
      waiting.current = null;
      measure();
    };
    waiting.current = () => t.removeEventListener("focusout", onLeave);
    t.addEventListener("focusout", onLeave);
  }, [measure, table]);
  useEffect(
    () => () => {
      waiting.current?.();
      waiting.current = null;
    },
    [],
  );

  // Rows, columns: `content` and `data` change when what the list shows does.
  useLayoutEffect(remeasure, [content, data, remeasure]);

  // What a cell shows can change with the rows the same (a printer's name loaded later, a
  // picture): watch the cells themselves too. Both report before the browser paints.
  useEffect(() => {
    const t = table.current;
    const body = t?.querySelector("tbody");
    if (!t || !body || typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(remeasure);
    mo.observe(body, { childList: true, subtree: true, characterData: true, attributes: true });
    t.addEventListener("load", remeasure, true);
    return () => {
      mo.disconnect();
      t.removeEventListener("load", remeasure, true);
    };
  }, [remeasure, table]);

  // Fonts change every width.
  useEffect(() => {
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (!fonts) return;
    let live = true;
    void fonts.ready.then(() => live && measure());
    fonts.addEventListener?.("loadingdone", measure);
    return () => {
      live = false;
      fonts.removeEventListener?.("loadingdone", measure);
    };
  }, [measure]);

  // The box: `line` that overflows turns `several`; `several` goes back once the box holds `need`.
  useEffect(() => {
    const b = box.current;
    const t = table.current;
    if (!b || !t || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (b.clientWidth === 0) return;
      const s = stateRef.current;
      if (s.layout === "line") {
        // `line` fills its box, so the content's own width is measured against `room` (Step 44).
        measure();
        return;
      }
      setWidth(Math.max(0, room(b)));
      const next = nextLayout(s, { box: room(b) });
      if (next.layout !== s.layout || next.need !== s.need) setState(next);
    });
    ro.observe(b);
    return () => ro.disconnect();
  }, [box, measure, room, table]);

  return { layout: state.layout, width, fit };
}
