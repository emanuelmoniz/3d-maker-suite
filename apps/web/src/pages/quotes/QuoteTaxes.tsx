import {
  QUOTE_TAX_TARGETS,
  type QuoteTaxChoice,
  type QuoteTaxTarget,
  type Tax,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { FormField } from "../../components/FormField.tsx";
import { Switch } from "../../components/Switch.tsx";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { formatPercent } from "../../lib/format.ts";

type Choices = Record<QuoteTaxTarget, QuoteTaxChoice>;

const LABELS = {
  production: "costs:form.taxProduction",
  labour: "costs:form.taxLabour",
  other: "costs:form.taxOther",
} as const;

/** A tax as it was picked: an edited one is another option, so the quote's own stays on offer. */
const keyOf = (x: Tax) => JSON.stringify([x.id, x.name, x.percent]);

/**
 * The quote's "Taxes" section (6.4.0 Step 21): per target a switch, a tax from the settings' list
 * and "Include tax in price". The quote keeps a copy of the tax. The third target, other, is the
 * lines added by hand as Other (6.5.0 Step 12b).
 */
export function QuoteTaxes({
  className,
  taxes,
  value,
  onChange,
}: {
  className: string;
  taxes: Tax[];
  value: Choices;
  onChange: (next: Choices) => void;
}) {
  const { t } = useTranslation();
  const manages = useCan("costs", "manage");
  return (
    <section aria-labelledby="c-taxes" className={className}>
      <h2 id="c-taxes" className="text-base font-semibold">
        {t("costs:form.taxes")}
      </h2>
      {!taxes.length && (
        <p className="text-muted">
          {t("costs:form.noTaxes")}{" "}
          {manages && (
            <Link to="/settings/accounting" className={textLink}>
              {t("costs:form.addTaxes")}
            </Link>
          )}
        </p>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {QUOTE_TAX_TARGETS.map((target) => {
          const c = value[target];
          const set = (patch: Partial<QuoteTaxChoice>) =>
            onChange({ ...value, [target]: { ...c, ...patch } });
          const own = c.tax && !taxes.some((x) => keyOf(x) === keyOf(c.tax as Tax)) ? [c.tax] : [];
          const options = [...own, ...taxes];
          return (
            <fieldset key={target} className="grid content-start gap-2">
              <legend className="sr-only">{t(LABELS[target])}</legend>
              <Switch
                label={t(LABELS[target])}
                labelClassName="font-medium"
                checked={c.on}
                disabled={!c.on && !options.length}
                onChange={(e) => set({ on: e.target.checked, tax: c.tax ?? taxes[0] ?? null })}
              />
              {c.on && (
                <>
                  <FormField label={t("costs:form.tax")}>
                    {(p) => (
                      <Combobox
                        {...p}
                        value={c.tax ? keyOf(c.tax) : ""}
                        onChange={(key) => set({ tax: options.find((x) => keyOf(x) === key) })}
                        options={options.map((x) => ({
                          value: keyOf(x),
                          label: t("costs:quote.taxLine", {
                            name: x.name,
                            percent: formatPercent(x.percent),
                          }),
                        }))}
                      />
                    )}
                  </FormField>
                  <Switch
                    label={t("costs:form.taxIncluded")}
                    checked={c.included}
                    onChange={(e) => set({ included: e.target.checked })}
                  />
                </>
              )}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
