import { ACCENT_COLORS, accentHex } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { Combobox } from "./Combobox.tsx";
import { FormField } from "./FormField.tsx";

export const ACCENT_LABELS = {
  teal: "settings:appearance.accents.teal",
  blue: "settings:appearance.accents.blue",
  violet: "settings:appearance.accents.violet",
  rose: "settings:appearance.accents.rose",
  amber: "settings:appearance.accents.amber",
} as const;

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The accent pick (6.7.0 Step 2): the five names plus **Custom**. Picking Custom starts from the
 * color shown now (`accentHex`), and while the value is a `#rrggbb` the color box under the
 * Combobox edits it, reporting `typing: true` so the caller can debounce the save.
 */
export function AccentField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (accent: string, typing: boolean) => void;
}) {
  const { t } = useTranslation();
  const custom = HEX.test(value);
  return (
    <FormField label={label} hint={hint}>
      {(p) => (
        <div className="grid gap-2">
          <Combobox
            {...p}
            value={custom ? "custom" : value}
            onChange={(x) => onChange(x === "custom" ? accentHex(value) : x, false)}
            options={[
              ...ACCENT_COLORS.map((a) => ({ value: a, label: t(ACCENT_LABELS[a]) })),
              { value: "custom", label: t("settings:appearance.accents.custom") },
            ]}
          />
          {custom && (
            <input
              type="color"
              aria-label={t("settings:appearance.customAccent")}
              className="h-9 w-20 rounded-md border border-border bg-surface p-1"
              value={value}
              onChange={(e) => onChange(e.target.value, true)}
            />
          )}
        </div>
      )}
    </FormField>
  );
}
