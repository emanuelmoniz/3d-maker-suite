import type { HTMLAttributes } from "react";
import { cx } from "../lib/cx.ts";

export type BadgeTone = "neutral" | "accent" | "ok" | "warn" | "bad" | "outline";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-muted",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok/15 text-ok",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  outline: "border border-border text-muted",
};

/** A pill of one or two words that says a state (docs/design/components.md): the state colour
 * under text in that colour, never a bare `<span>` of its own in a page. */
export function Badge({
  tone = "neutral",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cx(
        "inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        TONES[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
