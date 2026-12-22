import { type RefObject, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { shellBonus } from "./cardLayout.ts";

/** The Filters & Order card's layout (6.7.0 Step 56), widest first: `one`, `below`, `wrap`. */
export type BarLayout = "one" | "below" | "wrap";

/** The gap between the Filters and the Order groups, in px (`gap-x-6`). */
export const GROUP_GAP = 24;

/**
 * Which layout fits `room` px (the card's inside minus `shellBonus`): `filters` is the Filters
 * group's controls on one line with the search at its least (0 without the group), `order` the
 * Order group's width (0 without it). Order moves to the next line before the filters wrap.
 * A pixel of rounding is not an overflow.
 */
export function barLayout(m: { room: number; filters: number; order: number }): BarLayout {
  if (m.filters === 0 || m.order === 0) return m.filters <= m.room + 1 ? "one" : "wrap";
  if (m.filters + GROUP_GAP + m.order <= m.room + 1) return "one";
  if (m.filters <= m.room + 1) return "below";
  return "wrap";
}

/**
 * Picks the Filters & Order card's layout before the browser paints, while it is open. Reads
 * `[data-bar-filters]` (the Filters group's row of controls), `[data-bar-search]` (the search's
 * wrapper, inside it) and `[data-bar-order]` (the Order group) inside `body`, each drawn for a
 * moment on one line with the search at its least (inline styles, put back at once), so what it
 * measures never depends on the layout it picks. `content` changes when the controls do (a
 * filter's value, the order). Sets `--bar-room` on `body` (px), the width `wrap` keeps the
 * Filters group to. Judged minus `shellBonus`, so narrowing the window never brings a wider
 * layout back (6.7.0 Step 56).
 */
export function useBarLayout(
  body: RefObject<HTMLElement | null>,
  open: boolean,
  content: string,
): BarLayout {
  const [layout, setLayout] = useState<BarLayout>("one");

  /** Measures the three widths the layout is judged on: the Filters controls on one line with
   * the search at its least (192 px), the Order group, and the room left in the card. */
  const measure = useCallback(() => {
    const b = body.current;
    // A closed card is not laid out (0 px in jsdom too): keep `one`.
    if (!b || b.hidden || b.clientWidth === 0) return;
    const row = b.querySelector<HTMLElement>("[data-bar-filters]");
    const search = row?.querySelector<HTMLElement>("[data-bar-search]") ?? null;
    const order = b.querySelector<HTMLElement>("[data-bar-order]");
    // Draw the momentary one-line state, then put it back: the measurement never depends on
    // the layout the card is drawn in.
    const rowCss = row?.style.cssText ?? "";
    const searchCss = search?.style.cssText ?? "";
    if (row) {
      row.style.flexWrap = "nowrap";
      row.style.width = "max-content";
    }
    if (search) {
      search.style.flexBasis = "12rem";
      search.style.flexGrow = "0";
      search.style.maxWidth = "none";
    }
    const filters = row ? Math.ceil(row.getBoundingClientRect().width) : 0;
    const orderWidth = order ? Math.ceil(order.getBoundingClientRect().width) : 0;
    if (row) row.style.cssText = rowCss;
    if (search) search.style.cssText = searchCss;
    // The body's own `px-3` on both sides, and the room the shell's sidebar gives back (Step 44).
    const room = b.clientWidth - 24 - shellBonus(window.innerWidth);
    b.style.setProperty("--bar-room", `${Math.max(0, room)}px`);
    setLayout(barLayout({ room, filters, order: orderWidth }));
  }, [body]);

  // `open` and `content` are the triggers: the card opens, the controls change.
  useLayoutEffect(measure, [open, content, measure]);

  // The body's size, its controls (filter values, popovers) and the fonts: all change the widths.
  useEffect(() => {
    const b = body.current;
    if (!open || !b) return;
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(b);
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(measure);
    mo?.observe(b, { childList: true, subtree: true, characterData: true });
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    let live = true;
    void fonts?.ready.then(() => live && measure());
    fonts?.addEventListener?.("loadingdone", measure);
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      live = false;
      fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, [open, measure, body]);

  return layout;
}
