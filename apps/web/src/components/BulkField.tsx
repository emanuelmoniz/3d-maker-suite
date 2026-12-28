import type { ReactNode } from "react";
import { cx } from "../lib/cx.ts";
import { Combobox, type ComboOption } from "./Combobox.tsx";
import { FormField, inputClass } from "./FormField.tsx";

/** Until you change it a field is muted; one you changed stands out. */
export const fieldClass = (changed: boolean, disabled = false) =>
  cx(
    inputClass,
    changed ? "border-accent ring-1 ring-accent" : "text-muted",
    disabled && "opacity-50",
  );

/**
 * One field of a bulk edit form: a choices Combobox ("Don't change" first), muted until you change
 * it, and `children`, the value's control, under it while the choice is "value". `error` is the
 * field's own check, under the field as the window it copies puts it.
 */
export function BulkField({
  label,
  choices,
  value,
  onChange,
  error,
  children,
}: {
  label: string;
  choices: ComboOption[];
  value: string;
  onChange: (value: string) => void;
  /** A check of the value, under the field. */
  error?: string;
  /** The value's control, under the choices while the choice is "value". */
  children?: ReactNode;
}) {
  return (
    <FormField label={label} error={error}>
      {(p) => (
        <>
          <Combobox
            {...p}
            className={fieldClass(value !== "keep")}
            value={value}
            onChange={onChange}
            options={choices}
          />
          {value === "value" && children}
        </>
      )}
    </FormField>
  );
}
