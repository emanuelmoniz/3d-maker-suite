import { PLATE_QUANTITY_MAX } from "@3d-maker-suite/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { DecimalInput } from "./DecimalInput.tsx";

type Props = {
  /** The field's accessible name (e.g. "Number of prints of Plate 1"). */
  label: string;
  /** How many times the file or plate is printed; the field shows it. */
  value: number;
  /** The number typed. Never less than 1: an emptied field goes back to 1 once it loses focus. */
  onChange: (n: number) => void;
  disabled?: boolean;
};

/**
 * The "Prints" of a file or a plate in the print setup (6.6.0 Step 24b): the word "Prints" and a
 * whole-number field. An emptied field keeps the last number until it loses focus, then goes back
 * to 1, so the cost never drops while the field is being cleared to type anew.
 */
export function PrintsInput({ label, value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  // What the field shows: the value, or null while it is emptied. While emptied the parent keeps the
  // last number; on blur `min` (1) takes it back.
  const [shown, setShown] = useState<number | null>(value);
  // A number set from outside (a plate ticked, a quantity restored) shows in the field.
  useEffect(() => setShown(value), [value]);
  // Not a <label>: the field's accessible name is the aria-label, and a <label> reading "Prints"
  // would tie every card's field to the word "Prints" (and the quote's own Prints field).
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted">{t("projects:slicing.prints")}</span>
      <span className="w-16 shrink-0">
        <DecimalInput
          aria-label={label}
          value={shown}
          min={1}
          max={PLATE_QUANTITY_MAX}
          whole
          disabled={disabled}
          onChange={(n) => {
            setShown(n);
            // Emptied or 0: the parent keeps the last number until blur (then `min` takes it back).
            if (n != null && n >= 1) onChange(n);
          }}
        />
      </span>
    </div>
  );
}
