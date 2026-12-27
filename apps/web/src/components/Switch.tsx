import type { InputHTMLAttributes, ReactNode } from "react";
import { HintIcon } from "./HintIcon.tsx";

/** A checkbox that reads as a switch. Native input: Space toggles it, screen readers say "switch".
 * With `hint`, the (i) icon sits beside the label on the same line, outside the label (a click on
 * it never turns the switch). */
export function Switch({
  label,
  labelClassName,
  className = "",
  hint,
  ...rest
}: { label: string; labelClassName?: string; hint?: ReactNode } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "role"
>) {
  const switchLabel = (
    <label className={`inline-flex min-h-9 cursor-pointer items-center gap-2 ${className}`}>
      {/* biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state */}
      <input type="checkbox" role="switch" className="peer sr-only" {...rest} />
      <span
        aria-hidden
        className="relative h-5 w-9 shrink-0 rounded-full bg-border transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-surface after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-2 peer-disabled:opacity-50"
      />
      {labelClassName ? <span className={labelClassName}>{label}</span> : label}
    </label>
  );
  return hint ? (
    <span className="inline-flex items-center gap-1.5">
      {switchLabel}
      <HintIcon text={hint} />
    </span>
  ) : (
    switchLabel
  );
}
