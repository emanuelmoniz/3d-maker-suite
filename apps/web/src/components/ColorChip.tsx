import { useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { copyText } from "../lib/clipboard.ts";
import { cx } from "../lib/cx.ts";
import { placePopover } from "../lib/placePopover.ts";

/**
 * A color in a list card (6.7.0 Step 33b): a tile that opens a card with the color large, its name
 * and hex; a click copies the hex. Elsewhere `Swatch` stays.
 */
export function ColorChip({ hex, name }: { hex: string; name?: string | null }) {
  const { t } = useTranslation();
  const id = useId();
  const code = hex.toUpperCase();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !card.current) return;
    const el = card.current;
    // jsdom has no Popover API; a real browser shows it above the page.
    el.showPopover?.();
    placePopover(button.current, el);
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    // A frame late: focus may have just scrolled the tile into view, and that must not close it.
    const frame = requestAnimationFrame(() => window.addEventListener("scroll", close, true));
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    setCopied("idle");
  };

  const status =
    copied === "copied"
      ? t("common:color.copied")
      : copied === "failed"
        ? t("common:color.copyFailed")
        : "";

  return (
    <>
      <button
        type="button"
        ref={button}
        aria-label={
          name ? t("common:color.named", { name, hex: code }) : t("common:color.hex", { hex: code })
        }
        aria-describedby={open ? id : undefined}
        style={{ backgroundColor: hex }}
        className="size-7 shrink-0 cursor-pointer rounded-md border border-muted several:size-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={close}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onClick={async () => {
          setOpen(true);
          setCopied((await copyText(code)) ? "copied" : "failed");
        }}
      />
      {open && (
        <span
          ref={card}
          popover="manual"
          role="tooltip"
          id={id}
          className="pointer-events-none fixed w-44 rounded-lg border border-border bg-surface p-2.5 text-sm text-fg shadow-lg"
        >
          <span
            aria-hidden
            className="block h-18 rounded-md border border-muted"
            style={{ backgroundColor: hex }}
          />
          {name ? <span className="mt-2 block font-medium">{name}</span> : null}
          <span className="block text-xs text-muted">{code}</span>
          <span
            className={cx(
              "mt-1.5 block text-xs",
              copied === "copied" && "text-accent",
              copied === "failed" && "text-bad",
            )}
          >
            {status || t("common:color.clickToCopy")}
          </span>
        </span>
      )}
      {/* The card is pointer-events-none and only described, so the result is said here. */}
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </>
  );
}
