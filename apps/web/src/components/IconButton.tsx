import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../lib/cx.ts";

const variants = {
  ghost: "text-muted hover:bg-surface-2 hover:text-fg",
  secondary: "border border-border bg-surface hover:bg-surface-2",
};

/**
 * An icon-only button: one lucide icon as its child, no text. `label` is required: the accessible
 * name and the tooltip. `busy` disables it and swaps the icon for a spinner after about 1 s, like
 * `Button`'s `busy` (docs/design/busy.md).
 */
export function IconButton({
  label,
  variant = "ghost",
  busy,
  disabled,
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {
  /** The accessible name and the tooltip; required, the button has no text of its own. */
  label: string;
  variant?: keyof typeof variants;
  /**
   * Disables the button at once and swaps the icon for a spinner after about 1 s. For every icon
   * button that sends a request (docs/design/busy.md).
   */
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-50",
        variants[variant],
      )}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={label}
      title={label}
      {...props}
    >
      <span className="busy-swap">
        {busy && <LoaderCircle aria-hidden className="busy-spinner size-4" />}
        {children}
      </span>
    </button>
  );
}
