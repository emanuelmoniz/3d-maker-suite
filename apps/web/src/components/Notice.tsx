import type { HTMLAttributes } from "react";
import { cx } from "../lib/cx.ts";

export type NoticeTone = "info" | "warn" | "bad";

const TONES: Record<NoticeTone, string> = {
  info: "border-border bg-surface-2",
  warn: "border-warn/40 bg-warn/10",
  bad: "border-bad/40 bg-bad/10",
};

/** A message about the page (docs/design/components.md): one bordered box per tone, its
 * content and layout from the caller, and a `role` the caller adds when it had one. */
export function Notice({
  tone = "info",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: NoticeTone }) {
  return (
    <div className={cx("rounded-lg border px-4 py-3", TONES[tone], className)} {...rest}>
      {children}
    </div>
  );
}
