import type { Preferences, Tax } from "@3d-maker-suite/core";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import { usePreferences, useSavePreferences } from "../../lib/preferences.ts";

// Not `crypto.randomUUID`: browsers only have it on https and localhost, and the app is often
// opened by a LAN address.
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Settings → Accounting (ADR-0025): the taxes and what the quote document says. */
export function AccountingPage() {
  const { t, i18n } = useTranslation();
  const { data, isError } = usePreferences();
  const save = useSavePreferences();
  const [editing, setEditing] = useState<Tax | "new" | null>(null);
  const [removing, setRemoving] = useState<Tax | null>(null);

  if (isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!data) return null;
  const v = data.values;
  const commit = (patch: Partial<Preferences>) => save.mutate(patch);
  const percent = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 3,
  });
  const open = (tax: Tax | "new") => {
    save.reset();
    setEditing(tax);
  };
  const current = editing === "new" ? null : editing;
  const submit = (f: FormData) => {
    const tax = {
      id: current?.id ?? newId(),
      name: String(f.get("name")),
      percent: Number(f.get("percent")),
    };
    const taxes = current ? v.taxes.map((x) => (x.id === tax.id ? tax : x)) : [...v.taxes, tax];
    save.mutate({ taxes }, { onSuccess: () => setEditing(null) });
  };
  /** Text that commits on blur (uncontrolled, re-keyed by saved value); refused values revert. */
  const text = (key: "quoteFooter" | "quoteGenericClient", field: object) => (
    <input
      key={`${key}-${v[key]}`}
      {...field}
      className={inputClass}
      defaultValue={v[key]}
      maxLength={key === "quoteFooter" ? 500 : 120}
      onBlur={(e) => {
        const next = e.target.value.trim();
        if (!next && key === "quoteGenericClient") e.target.value = v[key];
        else if (next !== v[key]) commit({ [key]: next });
      }}
    />
  );

  return (
    <>
      {save.isError && !editing && (
        <p role="alert" className="mb-4 text-bad">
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
              disabled={save.isPending}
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
                  <span className="tabular-nums">{percent.format(tax.percent / 100)}</span>
                  <Button
                    aria-label={t("settings:accounting.editNamed", { name: tax.name })}
                    onClick={() => open(tax)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    aria-label={t("settings:accounting.removeNamed", { name: tax.name })}
                    disabled={save.isPending}
                    onClick={() => setRemoving(tax)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t("settings:accounting.document")}>
          <FormField label={t("settings:accounting.validity")}>
            {(p) => (
              <input
                key={`validity-${v.quoteValidityDays}`}
                {...p}
                className={inputClass}
                type="number"
                min={1}
                max={3650}
                step={1}
                defaultValue={v.quoteValidityDays}
                onBlur={(e) => {
                  const n = e.target.valueAsNumber;
                  if (!e.target.checkValidity() || !Number.isFinite(n))
                    e.target.value = String(v.quoteValidityDays);
                  else if (n !== v.quoteValidityDays) commit({ quoteValidityDays: n });
                }}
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
          error={save.isError ? t("settings:saveError") : undefined}
          busy={save.isPending}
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
    </>
  );
}
