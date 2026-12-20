import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx.ts";

/**
 * The title row of a collapsible card, shared by `Collapsible` and the Integrations `FoldCard`.
 * The whole row between `start` and `end` is one button (`aria-expanded`), so a click anywhere on
 * the title, the count or a badge folds the card. `start` (a checkbox, which can't sit inside a
 * button) and `end` (actions) must not fold it.
 */
export function FoldHeader({
  headingId,
  bodyId,
  open,
  onToggle,
  title,
  subtitle,
  icon,
  as: Heading = "h2",
  small,
  start,
  meta,
  end,
  wrapEnd,
}: {
  headingId: string;
  bodyId: string;
  open: boolean;
  onToggle: () => void;
  title: string;
  /** Muted lines under the title (phrasing content only: it is inside the button). */
  subtitle?: ReactNode;
  /** Before the title, after the chevron. */
  icon?: ReactNode;
  /** Heading level: h2 for a page section, h3 and below for a card inside one. */
  as?: "h2" | "h3" | "h4" | "h5" | "h6";
  /** A lighter title, for a card inside a card. */
  small?: boolean;
  /** Outside the button, on the left. */
  start?: ReactNode;
  /** Inside the button, after the title: a count, a pill, a badge. */
  meta?: ReactNode;
  /** Outside the button, on the right: buttons and menus. */
  end?: ReactNode;
  /** A wide `end` (a field): it goes under the title when the card is too narrow for both. */
  wrapEnd?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pr-4 sm:pr-5">
      <div className={cx("flex flex-1 items-center", wrapEnd ? "min-w-60" : "min-w-0")}>
        {start}
        <Heading
          id={headingId}
          className={cx("min-w-0 flex-1 text-base", small ? "font-medium" : "font-semibold")}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
            className={cx(
              "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg py-2 pr-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent",
              start ? "pl-1" : "pl-3 sm:pl-4",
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
            <span className="grid min-w-0">
              <span className="wrap-anywhere">{title}</span>
              {subtitle && <span className="text-sm font-normal text-muted">{subtitle}</span>}
            </span>
            {meta}
          </button>
        </Heading>
      </div>
      {end && <div className={cx("flex items-center gap-2", wrapEnd && "ml-auto py-1")}>{end}</div>}
    </div>
  );
}
