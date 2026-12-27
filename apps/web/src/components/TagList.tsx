import { type Tag, textOn } from "@3d-maker-suite/core";
import { X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { chipFullWidth } from "../lib/cardLayout.ts";
import { cx } from "../lib/cx.ts";
import { fitTags } from "../lib/fitTags.ts";
import { formatList } from "../lib/format.ts";
import { placePopover } from "../lib/placePopover.ts";
import { useTagsEnabled } from "../lib/tags.ts";

/** The pill's colors: the tag's own background, and the readable text on it (`textOn`). */
export function tagColors(hex: string): { backgroundColor: string; color: string } {
  return { backgroundColor: hex, color: textOn(hex) };
}

/** A tag's pill. `onRemove` draws an **x** after the name (a form takes the tag off its item). */
export function TagChip({
  tag,
  onRemove,
  className,
}: {
  tag: Tag;
  onRemove?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      data-chip
      className={cx(
        "inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-border text-xs",
        // The **x** is taller than the text: it sets the pill's height and sits close to the edge.
        onRemove ? "pr-0.5 pl-2" : "px-2 py-0.5",
        className,
      )}
      style={tagColors(tag.color)}
    >
      <span className="truncate">{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={t("common:picker.remove", { name: tag.name })}
          onClick={onRemove}
          className="ml-1 grid size-6 shrink-0 place-items-center rounded-full hover:bg-current/20"
        >
          <X className="size-3" aria-hidden />
        </button>
      )}
    </span>
  );
}

export function TagList({ tags }: { tags: Tag[] }) {
  if (!useTagsEnabled()) return null;
  return (
    // `min-w-0`: in a flex row (a page's header) a long tag is cut, not widening the page.
    <span className="flex min-w-0 flex-wrap gap-1">
      {tags.map((t) => (
        <TagChip key={t.id} tag={t} />
      ))}
    </span>
  );
}

/**
 * The tags cell of a list column (Step 5f): in `line`, as many tags as fit the cell and the rest
 * behind a "+x" button, whose card (hover, focus, click) shows them, as `ColorChip`'s does; in
 * `several`, all of them, wrapping, as `TagList` does on an item's page.
 */
export function TagCell({ tags }: { tags: Tag[] }) {
  // Without tags the list draws its dash.
  return tags.length ? <FittedTags tags={tags} /> : null;
}

function FittedTags({ tags }: { tags: Tag[] }) {
  const { t } = useTranslation();
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  // How many tags show: all until measured, then `fitTags` over the cell's width.
  const [k, setK] = useState(tags.length);
  const [open, setOpen] = useState(false);

  const fit = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const widths = [...el.querySelectorAll<HTMLElement>("[data-chip]")].map(chipFullWidth);
    setK(fitTags(widths, el.clientWidth));
  }, []);
  useLayoutEffect(fit, [fit, tags]);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  // The card opens as `ColorChip`'s does: hover, focus and click; Escape and scrolling close it.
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
    // A frame late: focus may have just scrolled the cell into view, and that must not close it.
    const frame = requestAnimationFrame(() => window.addEventListener("scroll", close, true));
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const hidden = tags.slice(k);
  return (
    <span
      ref={root}
      data-fit
      className="relative inline-flex items-center gap-1 line:w-0 line:min-w-full several:flex-wrap"
    >
      {tags.map((tag, i) => (
        <TagChip
          key={tag.id}
          tag={tag}
          className={cx(
            i >= k && "line:invisible line:absolute",
            i < k && (i === 0 && k === 1 ? "line:min-w-0" : "line:shrink-0"),
          )}
        />
      ))}
      {k < tags.length && (
        <button
          type="button"
          ref={button}
          aria-label={t("tags:all", { names: formatList(tags.map((x) => x.name)) })}
          aria-describedby={open ? id : undefined}
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onClick={() => setOpen(true)}
          // Its `after` covers the cell, so hovering or pressing a visible tag presses it too.
          className="w-8 shrink-0 rounded-full border border-border py-0.5 text-xs several:hidden after:absolute after:inset-0"
        >
          {t("tags:more", { count: hidden.length })}
        </button>
      )}
      {open && (
        <span
          ref={card}
          popover="manual"
          role="tooltip"
          id={id}
          className="pointer-events-none fixed rounded-lg border border-border bg-surface p-2.5 shadow-lg"
        >
          <span className="flex max-w-64 flex-wrap gap-1">
            {hidden.map((tag) => (
              <TagChip key={tag.id} tag={tag} />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}
