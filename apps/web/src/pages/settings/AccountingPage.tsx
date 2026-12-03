import type { Tax } from "@3d-maker-suite/core";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import { formatPercent } from "../../lib/format.ts";
import { newId } from "../../lib/id.ts";
import { usePrefsDraft } from "../../lib/preferences.ts";

/** "Include tax in price" per target: what a new quote starts with (6.4.0 Step 21). */
const INCLUDED = [
  ["taxProductionIncluded", "settings:accounting.taxProductionIncluded"],
  ["taxLabourIncluded", "settings:accounting.taxLabourIncluded"],
] as const;

/**
 * Settings → Accounting (ADR-0025): the taxes and what the quote document says. Edits, the taxes
 * list's too, wait for the page's Save (6.4.0 Step 18b).
 */
export function AccountingPage() {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const { data, isError } = prefs.query;
  const [editing, setEditing] = useState<Tax | "new" | null>(null);
  const [removing, setRemoving] = useState<Tax | null>(null);

  if (isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!data || !prefs.values) return null;
  const v = prefs.values;
  const saved = data.values;
  const commit = prefs.set;
  const open = (tax: Tax | "new") => setEditing(tax);
  const current = editing === "new" ? null : editing;
  const submit = (f: FormData) => {
    const tax = {
      id: current?.id ?? newId(),
      name: String(f.get("name")),
      percent: Number(f.get("percent")),
    };
    const taxes = current ? v.taxes.map((x) => (x.id === tax.id ? tax : x)) : [...v.taxes, tax];
    commit({ taxes });
    setEditing(null);
  };
  /** Text into the draft (uncontrolled, re-keyed by the saved value). */
  const text = (key: "quoteFooter" | "quoteGenericClient", field: object) => (
    <input
      key={`${key}-${saved[key]}`}
      {...field}
      className={inputClass}
      defaultValue={saved[key]}
      maxLength={key === "quoteFooter" ? 500 : 120}
      // The generic client's name is needed: not only spaces.
      {...(key === "quoteGenericClient" && { required: true, pattern: String.raw`.*\S.*` })}
      onChange={(e) => commit({ [key]: e.target.value.trim() })}
    />
  );

  return (
    <SavePage dirty={prefs.dirty} onSave={prefs.save}>
      {prefs.mutation.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <div className={cardGrid}>
        <Section
          title={t("settings:accounting.taxes")}
          action={
            <Button onClick={() => open("new")}>
              <Plus className="size-4" aria-hidden />
              {t("settings:accounting.addTax")}
            </Button>
          }
        >
          <div>
            <Switch
              label={t("settings:accounting.useTaxes")}
              aria-describedby="use-taxes-hint"
              checked={v.taxesEnabled}
              onChange={(e) => commit({ taxesEnabled: e.target.checked })}
            />
            <p id="use-taxes-hint" className="text-muted">
              {t("settings:accounting.useTaxesHint")}
            </p>
          </div>
          {v.taxes.length === 0 ? (
            <p className="text-muted">{t("settings:accounting.noTaxes")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {v.taxes.map((tax) => (
                <li key={tax.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 wrap-anywhere">{tax.name}</span>
                  <span className="tabular-nums">{formatPercent(tax.percent)}</span>
                  <Button
                    aria-label={t("settings:accounting.editNamed", { name: tax.name })}
                    onClick={() => open(tax)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    aria-label={t("settings:accounting.removeNamed", { name: tax.name })}
                    onClick={() => setRemoving(tax)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div>
            {INCLUDED.map(([key, label]) => (
              <div key={key}>
                <Switch
                  label={t(label)}
                  aria-describedby="tax-included-hint"
                  checked={v[key]}
                  onChange={(e) => commit({ [key]: e.target.checked })}
                />
              </div>
            ))}
            <p id="tax-included-hint" className="text-muted">
              {t("settings:accounting.taxIncludedHint")}
            </p>
          </div>
        </Section>

        <Section title={t("settings:accounting.document")}>
          <FormField label={t("settings:accounting.validity")}>
            {(p) => (
              <input
                key={`validity-${saved.quoteValidityDays}`}
                {...p}
                className={inputClass}
                type="number"
                required
                min={1}
                max={3650}
                step={1}
                defaultValue={saved.quoteValidityDays}
                onChange={(e) => commit({ quoteValidityDays: e.target.valueAsNumber })}
              />
            )}
          </FormField>
          <FormField label={t("settings:accounting.footer")}>
            {(p) => text("quoteFooter", p)}
          </FormField>
          <FormField
            label={t("settings:accounting.genericClient")}
            hint={t("settings:accounting.genericClientHint")}
          >
            {(p) => text("quoteGenericClient", p)}
          </FormField>
        </Section>
      </div>

      {editing && (
        <FormDialog
          open
          title={t(current ? "settings:accounting.editTax" : "settings:accounting.addTax")}
          onSubmit={submit}
          onCancel={() => setEditing(null)}
        >
          <FormField label={t("settings:accounting.taxName")}>
            {(p) => (
              <input
                {...p}
                name="name"
                className={inputClass}
                defaultValue={current?.name}
                required
                // Not only spaces: the server trims the name.
                pattern=".*\S.*"
                maxLength={60}
              />
            )}
          </FormField>
          <FormField label={t("settings:accounting.taxPercent")}>
            {(p) => (
              <input
                {...p}
                name="percent"
                className={inputClass}
                type="number"
                min={0}
                max={100}
                step={0.001}
                defaultValue={current?.percent}
                required
              />
            )}
          </FormField>
        </FormDialog>
      )}
      <ConfirmDialog
        open={!!removing}
        destructive
        title={t("settings:accounting.removeTitle", { name: removing?.name })}
        description={t("settings:accounting.removeBody")}
        confirmLabel={t("settings:accounting.remove")}
        onConfirm={() => {
          commit({ taxes: v.taxes.filter((x) => x.id !== removing?.id) });
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </SavePage>
  );
}
