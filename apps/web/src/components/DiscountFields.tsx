import {
  DISCOUNT_TYPES,
  type Discount,
  type Discounts,
  QUOTE_TARGETS,
  type QuoteTarget,
  toMinor,
} from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { Combobox } from "./Combobox.tsx";
import { DecimalInput } from "./DecimalInput.tsx";
import { FormField } from "./FormField.tsx";
import { Switch } from "./Switch.tsx";

export const DISCOUNT_LABELS = {
  production: "costs:form.discountProduction",
  labour: "costs:form.discountLabour",
} as const satisfies Record<QuoteTarget, string>;

const TYPES = {
  percent: { name: "costs:form.discountTypes.percent", value: "costs:form.discountValues.percent" },
  amount: { name: "costs:form.discountTypes.amount", value: "costs:form.discountValues.amount" },
} as const;

/** What the field shows: the percent, or the amount in major units. */
const shown = (d: Discount) => (d.type === "amount" ? d.value / 100 : d.value);

/** A discount of `type` from what the field shows, kept in range. */
function withShown(type: Discount["type"], n: number): Pick<Discount, "type" | "value"> {
  const typed = Math.max(0, n);
  return { type, value: type === "amount" ? toMinor(typed) : Math.min(100, typed) };
}

/**
 * "Discount on production" and "Discount on labor": each a switch, a type and a value. Two columns
 * by default; `stacked` puts them one under the other (the quote's Pricing card).
 */
export function DiscountFields({
  value,
  onChange,
  stacked,
}: {
  value: Discounts;
  onChange: (next: Discounts) => void;
  /** One under the other, no `sm:grid-cols-2`. */
  stacked?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={`grid items-start gap-4${stacked ? "" : " sm:grid-cols-2"}`}>
      {QUOTE_TARGETS.map((target) => {
        const d = value[target];
        const set = (patch: Partial<Discount>) =>
          onChange({ ...value, [target]: { ...d, ...patch } });
        return (
          <fieldset key={target} className="grid content-start gap-2">
            <legend className="sr-only">{t(DISCOUNT_LABELS[target])}</legend>
            <Switch
              label={t(DISCOUNT_LABELS[target])}
              labelClassName="font-medium"
              checked={d.on}
              onChange={(e) => set({ on: e.target.checked })}
            />
            {d.on && (
              <>
                <FormField label={t("costs:form.discountType")}>
                  {(p) => (
                    <Combobox
                      {...p}
                      value={d.type}
                      // The number typed stays: 10 % becomes an amount of 10.
                      onChange={(type) => set(withShown(type as Discount["type"], shown(d)))}
                      options={DISCOUNT_TYPES.map((x) => ({
                        value: x,
                        label: t(TYPES[x].name),
                      }))}
                    />
                  )}
                </FormField>
                <FormField label={t(TYPES[d.type].value)}>
                  {(p) => (
                    <DecimalInput
                      {...p}
                      max={d.type === "percent" ? 100 : undefined}
                      value={shown(d)}
                      onChange={(n) => set(withShown(d.type, n ?? 0))}
                    />
                  )}
                </FormField>
              </>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
