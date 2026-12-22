import { Info } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * A hint behind a small (i) icon: the text shows on hover, focus or click (touch), never as a
 * paragraph. Place it next to the label or section it explains (see docs/design/hints.md).
 */
export function HintIcon({ text }: { text: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <span ref={wrap} className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={t("common:hint")}
        aria-describedby={id}
        aria-expanded={open}
        data-hint=""
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="rounded-full p-0.5 text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Info aria-hidden className="size-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          id={id}
          className="pointer-events-none absolute left-1/2 top-full z-50 mt-1.5 w-max max-w-64 -translate-x-1/2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs leading-snug wrap-anywhere"
        >
          {text}
        </span>
      )}
    </span>
  );
}
