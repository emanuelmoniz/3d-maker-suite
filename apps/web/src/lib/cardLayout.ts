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
 * least width (150 px, 130 under 600 px), then spread evenly over the rows that takes.
 */
export function fieldsPerRow(n: number, width: number): number {
  if (n <= 0) return 1;
  const min = width < 600 ? 130 : 150;
  const max = Math.max(1, Math.floor((width + FIELD_GAP) / (min + FIELD_GAP)));
  const rows = Math.ceil(n / max);
  return Math.ceil(n / rows);
}

export type LayoutState = { layout: CardLayout; need: number };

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

/**
 * Picks the layout of one list, before the browser paints. `box` is the list's box and `table`
 * the element that carries `data-layout`; `content` (the columns and rows shown) and `data` (the
 * rows themselves) change when what the list shows does.
 * Measures `line` by setting the attribute for a moment, so the cells are never re-created.
 * While the focus is in a field inside a card, a change of content waits until it leaves.
 */
export function useCardLayout(
  box: RefObject<HTMLElement | null>,
  table: RefObject<HTMLElement | null>,
  content: string,
  data?: unknown,
): { layout: CardLayout; width: number } {
  const [state, setState] = useState<LayoutState>({ layout: "line", need: 0 });
  const [width, setWidth] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  /** Draws the list as `line` for a moment and keeps the layout that fits. */
  const measure = useCallback(() => {
    const b = box.current;
    const t = table.current;
    if (!b || !t) return;
    const els = [b, t];
    const before = els.map((el) => el.getAttribute(LAYOUT));
    // The momentary `line` shortens the page, and the browser clamps the scroll to what fits;
    // put it back so measuring never moves the reader (a short list sits at max scroll).
    const x = window.scrollX;
    const y = window.scrollY;
    for (const el of els) el.setAttribute(LAYOUT, "line");
    const lineWidth = t.scrollWidth;
    els.forEach((el, i) => {
      const v = before[i];
      if (v == null) el.removeAttribute(LAYOUT);
      else el.setAttribute(LAYOUT, v);
    });
    if (window.scrollY !== y) window.scrollTo(x, y);
    const next = nextLayout(stateRef.current, { box: b.clientWidth, lineWidth });
    setWidth(b.clientWidth);
    if (next.layout !== stateRef.current.layout || next.need !== stateRef.current.need)
      setState(next);
  }, [box, table]);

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
  // biome-ignore lint/correctness/useExhaustiveDependencies: `content` and `data` are the triggers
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
      const s = stateRef.current;
      setWidth(b.clientWidth);
      const next =
        s.layout === "line"
          ? nextLayout(s, { box: b.clientWidth, lineWidth: t.scrollWidth })
          : nextLayout(s, { box: b.clientWidth });
      if (next.layout !== s.layout || next.need !== s.need) setState(next);
    });
    ro.observe(b);
    return () => ro.disconnect();
  }, [box, table]);

  return { layout: state.layout, width };
}
