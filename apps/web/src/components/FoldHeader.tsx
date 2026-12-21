import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx.ts";

/**
 * The title row of every collapsible card (`Collapsible`, the Integrations `FoldCard`, the Sources
 * and print setup cards). On a narrow card the name takes the first line, with `start` and `end`
 * under it; on a wide one they are all on one row. The break is on the card's own width (a
 * container query at 32rem), not the screen's, because the same card is nested deeper in a quote than
 * in a project. `start` is what stands before the name (a checkbox, a picture), `icon` a small icon
 * or avatar inside the button, `meta` a count or a badge beside the title, `end` fields, buttons and
 * links, and `corner` one icon button (the (i) hint, the ⋯ menu) at the right of the name's line.
 * The whole row between `start` and `end` is one button (`aria-expanded`), so a click on the title,
 * the count or a badge folds the card; `start`, `end` and `corner` must not fold it. (6.6.0 Step 31)
 */
export function FoldHeader({
  headingId,
  bodyId,
  open,
  onToggle,
  title,
  subtitle,
  prefix,
  icon,
  as: Heading = "h2",
  small,
  start,
  meta,
  end,
  corner,
}: {
  headingId: string;
  bodyId: string;
  open: boolean;
  onToggle: () => void;
  title: string;
  /** Muted lines under the title (phrasing content only: it is inside the button). */
  subtitle?: ReactNode;
  /** Inside the button, before the name: a tag that is part of the heading's text (Step 32). */
  prefix?: ReactNode;
  /** A small icon or avatar inside the button, before the title. */
  icon?: ReactNode;
  /** Heading level: h2 for a page section, h3 and below for a card inside one. */
  as?: "h2" | "h3" | "h4" | "h5" | "h6";
  /** A lighter title, for a card inside a card. */
  small?: boolean;
  /** What stands before the name (a checkbox, a picture); outside the button, under it when narrow. */
  start?: ReactNode;
  /** Inside the button, after the title: a count, a pill, a badge. */
  meta?: ReactNode;
  /** Fields, buttons and links; outside the button, under the name when the card is narrow. */
  end?: ReactNode;
  /** One icon button (the (i) hint, the ⋯ menu): always at the right of the name's line. */
  corner?: ReactNode;
}) {
  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-x-2 pr-4 sm:pr-5">
        {start && (
          <div className="order-2 flex shrink-0 items-center gap-3 pb-2 @lg:order-0 @lg:pb-0">
            {start}
          </div>
        )}
        <Heading
          id={headingId}
          className={cx(
            "order-1 min-w-0 grow text-base @lg:order-0 @lg:basis-0",
            corner ? "basis-[calc(100%-3rem)]" : "basis-full",
            small ? "font-medium" : "font-semibold",
          )}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
            className={cx(
              "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg py-2 pr-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent",
              start ? "pl-3 @lg:pl-1" : "pl-3 sm:pl-4",
            )}
          >
            <ChevronRight
              aria-hidden
              className={cx(
                "size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
            {icon}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="grid min-w-0">
                <span className="wrap-anywhere">
                  {prefix}
                  {title}
                </span>
                {subtitle && <span className="text-sm font-normal text-muted">{subtitle}</span>}
              </span>
              {meta}
            </span>
          </button>
        </Heading>
        {end && (
          <div className="order-3 ml-auto flex items-center gap-2 pb-2 @lg:order-0 @lg:py-1">
            {end}
          </div>
        )}
        {corner && <div className="order-1 flex items-center @lg:order-0">{corner}</div>}
      </div>
    </div>
  );
}
