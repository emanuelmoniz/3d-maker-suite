import {
  type CostContextPrinter,
  type PlateCost,
  type PlateCostItem,
  plateCostView,
} from "@3d-maker-suite/core";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../lib/cx.ts";
import { inputClass } from "./FormField.tsx";
import { HintIcon } from "./HintIcon.tsx";
import { Switch } from "./Switch.tsx";

// Static keys so `pnpm i18n:check` sees them.
export const PLATE_COST_LABELS: Record<PlateCostItem, string> = {
  printerWear: "costs:options.printerWear",
  accessoryWear: "costs:options.accessoryWear",
  maintenance: "costs:options.maintenance",
  energy: "costs:options.energy",
};
export const PLATE_COST_LEFT_OUT: Record<PlateCostItem, string> = {
  printerWear: "costs:options.leftOutItems.printerWear",
  accessoryWear: "costs:options.leftOutItems.accessoryWear",
  maintenance: "costs:options.leftOutItems.maintenance",
  energy: "costs:options.leftOutItems.energy",
};

/** `cost` without the field: back to what the settings say. */
const without = (cost: PlateCost, key: keyof PlateCost): PlateCost => {
  const { [key]: _, ...rest } = cost;
  return rest;
};

/**
 * Lifetime hours, shown as the plate's or the default. Typing a whole number above 0 sets it; the
 * default again, or nothing, takes the edit back, so a new printer refills it (6.4.0 Step 23d).
 */
function HoursInput({
  label,
  hours,
  fallback,
  disabled,
  onChange,
}: {
  label: string;
  hours: number;
  fallback: number;
  disabled?: boolean;
  onChange: (hours: number | undefined) => void;
}) {
  const { t } = useTranslation();
  // What is typed while the field has focus, so clearing it to type anew doesn't refill it.
  const [text, setText] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <input
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        aria-label={label}
        className={cx(inputClass, "w-28! text-right tabular-nums")}
        value={text ?? (hours > 0 ? String(hours) : "")}
        placeholder="0"
        disabled={disabled}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() === "" || n === fallback) onChange(undefined);
          else if (Number.isInteger(n) && n > 0) onChange(n);
        }}
        onBlur={() => setText(null)}
      />
      <span aria-hidden className="text-muted">
        {t("costs:options.hoursUnit")}
      </span>
    </span>
  );
}

/**
 * A plate's Production cost (6.4.0 Step 23d): printer wear, accessory wear (one lifetime per
 * accessory on the printer), maintenance and energy. Each starts as the settings say; only what
 * is changed is stored. On a phone the hours go under their switch.
 */
export function PlateCostFields({
  printer,
  value = {},
  onChange,
  disabled,
  as: Heading = "h5",
  of,
  hideHeading,
}: {
  /** The plate's printer in the cost context; none: nothing to show. */
  printer: CostContextPrinter | undefined;
  value: PlateCost | undefined;
  onChange: (next: PlateCost) => void;
  disabled?: boolean;
  as?: "h4" | "h5" | "h6";
  /** Whose options these are, e.g. the plate's name, for the section's name. */
  of?: string;
  /** Its heading and (i) icon are shown by the fold around it (6.6.0 Step 4). */
  hideHeading?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  if (!printer) return null;
  const view = plateCostView(printer, value);
  const set = (change: PlateCost) => onChange({ ...value, ...change });
  const toggle = (key: PlateCostItem) => (
    <Switch
      label={t(PLATE_COST_LABELS[key])}
      checked={view[key]}
      disabled={disabled}
      onChange={(e) => set({ [key]: e.target.checked })}
    />
  );
  const setAccessoryHours = (accessoryId: string, hours: number | undefined) => {
    const { [accessoryId]: _, ...rest } = value.accessoryHours ?? {};
    const next = hours == null ? rest : { ...rest, [accessoryId]: hours };
    onChange(
      Object.keys(next).length
        ? { ...value, accessoryHours: next }
        : without(value, "accessoryHours"),
    );
  };
  const noWear = (price: number | null, hours: number) =>
    !price ? t("costs:options.noPrice") : hours > 0 ? null : t("costs:options.noLifetime");
  const hint = (text: string | null) => text && <span className="text-sm text-muted">{text}</span>;
  const counted = view.accessories.filter((a) => a.counts);
  // The hours of a switch: under it on a phone, indented past the switch; beside it from `sm`.
  const under = "flex basis-full flex-wrap items-center gap-x-3 gap-y-1 pl-11";
  return (
    <section
      aria-labelledby={of || hideHeading ? undefined : id}
      aria-label={of ? t("costs:options.titleOf", { name: of }) : undefined}
      className="grid gap-2"
    >
      {/* Without its heading, the fold around it carries the (i) icon. */}
      {!hideHeading && (
        <div className="flex items-center gap-1.5">
          <Heading id={id} className="font-medium">
            {t("costs:options.title")}
          </Heading>
          <HintIcon text={t("costs:options.hint")} />
        </div>
      )}
      <ul className="grid gap-1">
        <li className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {toggle("printerWear")}
          {view.printerWear && (
            <span className={`${under} sm:basis-auto sm:pl-0`}>
              <span className="text-sm text-muted">{t("costs:options.lifetime")}</span>
              <HoursInput
                label={t("costs:options.lifetimeOf", { name: printer.name })}
                hours={view.printerHours}
                fallback={printer.device.lifetimeHours}
                disabled={disabled}
                onChange={(h) =>
                  onChange(h ? { ...value, printerHours: h } : without(value, "printerHours"))
                }
              />
              {hint(noWear(printer.device.purchasePrice, view.printerHours))}
            </span>
          )}
        </li>
        <li className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {toggle("accessoryWear")}
          {(view.accessoryWear || !printer.accessories.length) &&
            (counted.length ? (
              <ul className="grid basis-full gap-1 pl-11">
                {counted.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-0 wrap-anywhere text-sm">{a.name}</span>
                    <HoursInput
                      label={t("costs:options.lifetimeOf", { name: a.name })}
                      hours={a.hours}
                      fallback={a.lifetimeHours}
                      disabled={disabled}
                      onChange={(h) => setAccessoryHours(a.id, h)}
                    />
                    {hint(noWear(a.purchasePrice, a.hours))}
                  </li>
                ))}
              </ul>
            ) : (
              <span className={under}>
                {hint(
                  t(
                    printer.accessories.length
                      ? "costs:options.noneCount"
                      : "costs:options.noAccessories",
                  ),
                )}
              </span>
            ))}
        </li>
        <li>{toggle("maintenance")}</li>
        <li>{toggle("energy")}</li>
      </ul>
    </section>
  );
}
