import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentTemplate,
  isBuiltInTemplate,
  type Tax,
  withBuiltInDocuments,
} from "@3d-maker-suite/core";
import { Copy, Pencil, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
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
import {
  DOCUMENT_TYPE_LABELS,
  DocumentTemplateDialog,
  FORMAT_LABELS,
} from "./DocumentTemplateDialog.tsx";

/** "Include tax in price" per target: what a new quote starts with (6.4.0 Step 21). */
const INCLUDED = [
  ["taxProductionIncluded", "settings:accounting.taxProductionIncluded"],
  ["taxLabourIncluded", "settings:accounting.taxLabourIncluded"],
] as const;

const badge = "rounded-full border border-border px-2 text-xs text-muted";

/**
 * Settings → Accounting (ADR-0025): the taxes, how long a quote holds, and the document templates
 * (6.4.0 Step 22a). Edits, the lists' too, wait for the page's Save (6.4.0 Step 18b).
 */
export function AccountingPage() {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const { data, isError } = prefs.query;
  const [editing, setEditing] = useState<Tax | "new" | null>(null);
  const [removing, setRemoving] = useState<Tax | null>(null);
  const [editingDoc, setEditingDoc] = useState<DocumentTemplate | "new" | null>(null);
  const [removingDoc, setRemovingDoc] = useState<DocumentTemplate | null>(null);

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

  // Document templates, like the email templates (6.4.0 Step 22a): a built-in per type comes back
  // when missing, which is also how Reset works.
  const docs = withBuiltInDocuments(v.documentTemplates);
  const commitDocs = (documentTemplates: DocumentTemplate[]) => commit({ documentTemplates });
  const currentDoc = editingDoc === "new" ? null : editingDoc;
  const duplicateDoc = (x: DocumentTemplate) =>
    commitDocs([
      ...docs,
      {
        ...x,
        id: newId(),
        name: t("settings:accounting.templates.copyName", { name: x.name }),
        isDefault: false,
      },
    ]);
  const makeDefaultDoc = (x: DocumentTemplate) =>
    commitDocs(docs.map((y) => (y.type === x.type ? { ...y, isDefault: y.id === x.id } : y)));
  const resetDoc = (x: DocumentTemplate) => {
    const shipped = BUILT_IN_DOCUMENT_TEMPLATES.en.find((b) => b.id === x.id);
    if (shipped)
      commitDocs(docs.map((y) => (y.id === x.id ? { ...shipped, isDefault: x.isDefault } : y)));
  };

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

        <Section title={t("settings:accounting.quotes")}>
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
        </Section>

        <Section
          title={t("settings:accounting.templates.title")}
          action={
            <Button onClick={() => setEditingDoc("new")}>
              <Plus className="size-4" aria-hidden />
              {t("settings:accounting.templates.add")}
            </Button>
          }
        >
          <p className="text-muted">{t("settings:accounting.templates.hint")}</p>
          {DOCUMENT_TEMPLATE_TYPES.map((type) => (
            <div key={type} className="grid gap-1">
              <h3 className="font-medium">{t(DOCUMENT_TYPE_LABELS[type])}</h3>
              <ul className="divide-y divide-border">
                {docs
                  .filter((x) => x.type === type)
                  .map((x) => {
                    const builtIn = isBuiltInTemplate(x.id);
                    return (
                      <li key={x.id} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 flex-1 wrap-anywhere">{x.name}</span>
                        <span className={badge}>{t(FORMAT_LABELS[x.format])}</span>
                        {x.isDefault && (
                          <span className={badge}>
                            {t("settings:accounting.templates.default")}
                          </span>
                        )}
                        {builtIn && (
                          <span className={badge}>
                            {t("settings:accounting.templates.builtIn")}
                          </span>
                        )}
                        <Button
                          aria-label={t("settings:accounting.templates.editNamed", {
                            name: x.name,
                          })}
                          onClick={() => setEditingDoc(x)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          aria-label={t("settings:accounting.templates.duplicateNamed", {
                            name: x.name,
                          })}
                          onClick={() => duplicateDoc(x)}
                        >
                          <Copy className="size-4" aria-hidden />
                        </Button>
                        {!x.isDefault && (
                          <Button
                            aria-label={t("settings:accounting.templates.makeDefaultNamed", {
                              name: x.name,
                            })}
                            onClick={() => makeDefaultDoc(x)}
                          >
                            <Star className="size-4" aria-hidden />
                          </Button>
                        )}
                        {builtIn ? (
                          <Button
                            aria-label={t("settings:accounting.templates.resetNamed", {
                              name: x.name,
                            })}
                            onClick={() => resetDoc(x)}
                          >
                            <RotateCcw className="size-4" aria-hidden />
                          </Button>
                        ) : (
                          <Button
                            aria-label={t("settings:accounting.templates.removeNamed", {
                              name: x.name,
                            })}
                            onClick={() => setRemovingDoc(x)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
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
      {editingDoc && (
        <DocumentTemplateDialog
          template={currentDoc}
          onCancel={() => setEditingDoc(null)}
          onSave={(f) => {
            commitDocs(
              currentDoc
                ? docs.map((y) => (y.id === currentDoc.id ? { ...y, ...f } : y))
                : [...docs, { ...f, id: newId(), isDefault: false }],
            );
            setEditingDoc(null);
          }}
        />
      )}
      <ConfirmDialog
        open={!!removingDoc}
        destructive
        title={t("settings:accounting.templates.removeTitle", { name: removingDoc?.name })}
        description={t("settings:accounting.templates.removeBody")}
        confirmLabel={t("settings:accounting.templates.remove")}
        onConfirm={() => {
          // A removed default hands its type back to the built-in.
          commitDocs(withBuiltInDocuments(docs.filter((x) => x.id !== removingDoc?.id)));
          setRemovingDoc(null);
        }}
        onCancel={() => setRemovingDoc(null)}
      />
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
