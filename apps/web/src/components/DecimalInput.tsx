import { type ComponentProps, useState } from "react";
import { cx } from "../lib/cx.ts";
import { DECIMAL_MARK, decimalText, parseDecimal, typedDecimal } from "../lib/format.ts";
import { inputClass } from "./FormField.tsx";

type Props = Omit<
  ComponentProps<"input">,
  "type" | "value" | "onChange" | "onBlur" | "min" | "max"
> & {
  /** The number the field shows; null: empty (an unknown price). */
  value: number | null;
  /** null when the field is emptied; `min` is applied on blur, `max` while typing. */
  onChange: (n: number | null) => void;
  /** Below it once the field loses focus, the value goes back to it. */
  min?: number;
  /** Above it, the typed number is clamped to it. */
  max?: number;
  /** Whole numbers only: a comma typed is ignored. */
  whole?: boolean;
};

/**
 * A number field that can be emptied and takes a comma or a period as the decimal mark. The typed
 * text is kept in state while the field has focus (as `HoursInput` in PlateCostFields), so clearing
 * it to type anew doesn't refill it; on blur it is dropped and the value shows again (6.6.0 Step 19).
 */
export function DecimalInput({ value, onChange, min, max, whole, className, ...rest }: Props) {
  // What is typed while the field has focus, so clearing it to type anew doesn't refill it.
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="text"
      inputMode={whole ? "numeric" : "decimal"}
      autoComplete="off"
      className={cx(inputClass, className)}
      value={text ?? (value == null ? "" : decimalText(value))}
      onChange={(e) => {
        const next = typedDecimal(e.target.value);
        // The key is ignored: not a number a field can hold.
        if (next == null || (whole && next.includes(DECIMAL_MARK))) return;
        if (next !== e.target.value) {
          // Keep the caret where the comma went in.
          const at = e.target.selectionStart ?? next.length;
          e.target.value = next;
          e.target.setSelectionRange(at, at);
        }
        const n = parseDecimal(next);
        if (max != null && n != null && n > max) {
          setText(decimalText(max));
          onChange(max);
        } else {
          setText(next);
          onChange(n);
        }
      }}
      onBlur={() => {
        // Emptied below the min: back to the min.
        if (min != null && (value ?? 0) < min) onChange(min);
        setText(null);
      }}
    />
  );
}
