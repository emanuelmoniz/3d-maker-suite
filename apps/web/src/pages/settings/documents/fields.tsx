import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { Switch } from "../../../components/Switch.tsx";

/**
 * The template editor's small fields (6.5.0 Step 8): numbers kept as typed until they make a value
 * the template takes, colours, switches. Each change goes straight into the draft.
 */

/**
 * A number between `min` and `max`. What is typed stays while it isn't one (an empty box, "1."),
 * marked invalid, and the draft keeps the last good value. `optional`: empty means null.
 */
export function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step = 0.5,
  optional,
  placeholder,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number | null;
  min: number;
  max: number;
  step?: number;
  optional?: boolean;
  placeholder?: string;
  onChange: (value: number | null) => void;
}) {
  const { t } = useTranslation();
  const asText = (v: number | null) => (v == null ? "" : String(v));
  // What is typed, and the value it was typed for: a value from outside (another section, a
  // layout change) starts the box again; one typed here stays as typed.
  const [typed, setTyped] = useState({ text: asText(value), for: value });
  if (typed.for !== value) setTyped({ text: asText(value), for: value });
  const parse = (s: string) => {
    if (s.trim() === "") return optional ? null : undefined;
    const n = Number(s);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };
  const shown = typed.for === value ? typed.text : asText(value);
  const bad = parse(shown) === undefined;
  return (
    <FormField
      label={label}
      hint={hint}
      error={bad ? t("settings:documents.editor.fields.range", { min, max }) : undefined}
    >
      {(p) => (
        <input
          {...p}
          type="number"
          inputMode="decimal"
          className={inputClass}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          value={shown}
          onChange={(e) => {
            const n = parse(e.target.value);
            setTyped({ text: e.target.value, for: n === undefined ? value : n });
            if (n !== undefined && n !== value) onChange(n);
          }}
        />
      )}
    </FormField>
  );
}

/** A colour; `inherit` (nullable): a switch between the page's colour and the section's own. */
export function ColorField({
  label,
  hint,
  value,
  fallback,
  inheritLabel,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string | null;
  /** Shown while `value` is null. */
  fallback?: string;
  /** Given: the colour can be left to the page ("Use the text colour"). */
  inheritLabel?: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <FormField label={label} hint={hint}>
      {(p) => (
        <span className="flex flex-wrap items-center gap-3">
          <input
            {...p}
            type="color"
            className="h-9 w-20 rounded-md border border-border bg-surface p-1 disabled:opacity-50"
            value={value ?? fallback ?? "#111111"}
            disabled={value == null && !!inheritLabel}
            onChange={(e) => onChange(e.target.value)}
          />
          {inheritLabel && (
            <Switch
              label={inheritLabel}
              checked={value == null}
              onChange={(e) => onChange(e.target.checked ? null : (fallback ?? "#111111"))}
            />
          )}
        </span>
      )}
    </FormField>
  );
}

/** A choice from a short list. */
export function SelectField<T extends string>({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <FormField label={label} hint={hint}>
      {(p) => (
        <select
          {...p}
          className={inputClass}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  );
}

/** The settings' panel title and its fields in a grid. */
export function Panel({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="grid content-start gap-4 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export const fieldGrid = "grid items-start gap-4 sm:grid-cols-2";
