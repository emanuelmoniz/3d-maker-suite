import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { placePopover } from "../lib/placePopover.ts";

export type HoverProps = {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
};

/**
 * Text cut short in a table cell: the whole text shows in a box on hover or focus. The box is a
 * popover (top layer), so the table's scroll area never cuts it off. Not for hints (see
 * docs/design-hints.md).
 */
export function HoverText({
  text,
  children,
}: {
  text: string;
  children: (p: HoverProps) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open || !anchor.current || !box.current) return;
    const el = box.current;
    el.showPopover();
    placePopover(anchor.current, el);
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    // A frame late: focus may have just scrolled the text into view, and that must not close it.
    const frame = requestAnimationFrame(() => window.addEventListener("scroll", close, true));
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  return (
    <span ref={anchor}>
      {children({
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      })}
      {open && (
        <span
          ref={box}
          popover="manual"
          role="tooltip"
          className="pointer-events-none fixed max-w-sm whitespace-normal rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs leading-snug text-fg wrap-anywhere"
        >
          {text}
        </span>
      )}
    </span>
  );
}
