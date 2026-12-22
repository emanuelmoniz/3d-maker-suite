import { type ReactNode, useId } from "react";
import { cx } from "../lib/cx.ts";
import { HintIcon } from "./HintIcon.tsx";

export const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 aria-[invalid=true]:border-bad";

/** A long form: fields two by two on a desktop. A `wide` field, or `fullRow`, spans the row. */
export const formGrid = "grid items-start gap-4 lg:grid-cols-2";
export const fullRow = "lg:col-span-2";

export type ControlProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

export function FormField({
  label,
  hint,
  note,
  error,
  wide,
  className,
  children,
}: {
  label: string;
  /** Explains the field: shown behind the (i) icon next to the label, never as a paragraph. */
  hint?: ReactNode;
  /** State about the field's value (what was left out, what happens next): visible text under it. */
  note?: ReactNode;
  error?: string;
  /** Spans both columns of a `formGrid`. */
  wide?: boolean;
  /** Classes on the field's own wrapper, e.g. a grid cell's span. */
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={cx(wide ? fullRow : "", "flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-1.5">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {hint && <HintIcon text={hint} />}
      </div>
      {children({
        id,
        "aria-describedby":
          [note && `${id}-note`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className="text-muted">
          {note}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
