import {
  applyLayout,
  BUILT_IN_DOCUMENT_TEMPLATES,
  DOCUMENT_FORMATS,
  DOCUMENT_LAYOUTS,
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentFormat,
  type DocumentLayout,
  type DocumentPreviewInput,
  type DocumentTemplate,
  type DocumentTemplateInput,
  type DocumentTemplateRow,
  type DocumentTemplateType,
  isBuiltInTemplate,
} from "@3d-maker-suite/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { PdfPages } from "../../components/PdfPages.tsx";
import { documentLabels, useDocumentPreview } from "../../lib/cost.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const DOCUMENT_TYPE_LABELS: Record<DocumentTemplateType, string> = {
  quote: "settings:documents.templates.types.quote",
};
export const FORMAT_LABELS: Record<DocumentFormat, string> = {
  A4: "settings:documents.templates.formats.A4",
  LETTER: "settings:documents.templates.formats.LETTER",
};
export const LAYOUT_LABELS: Record<DocumentLayout, string> = {
  euEnvelope: "settings:documents.templates.layouts.euEnvelope",
  usEnvelope: "settings:documents.templates.layouts.usEnvelope",
  blank: "settings:documents.templates.layouts.blank",
};

/** The previewed template, a moment after the last edit: a PDF per key press would be too many. */
function useSettled<T>(value: T, ms = 500) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Add or edit a document template: its name, type, paper, layout, accent colour and generic client,
 * and the PDF the server makes from it on sample data under them. Since 6.5.0 Step 5 a template is
 * sections (ADR-0026); they are kept as they are here, and a new template starts from the built-in's.
 */
export function DocumentTemplateDialog({
  template,
  busy,
  error,
  onSave,
  onCancel,
}: {
  template: DocumentTemplateRow | null;
  busy?: boolean;
  /** Why the last save failed. */
  error?: string;
  onSave: (t: DocumentTemplateInput) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const shipped = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
  const [draft, setDraft] = useState<DocumentTemplateInput>(() => {
    // What the server keeps (id, default, dates) isn't part of an edit (6.5.0 Step 2).
    const {
      id: _i,
      isDefault: _d,
      builtIn: _b,
      createdAt: _c,
      updatedAt: _u,
      ...rest
    } = template ?? { ...shipped, name: "", builtIn: false, createdAt: "", updatedAt: "" };
    return rest;
  });
  const [noClientName, setNoClientName] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setContent = (
    patch: (c: DocumentTemplateInput["content"]) => DocumentTemplateInput["content"],
  ) => setDraft((d) => ({ ...d, content: patch(d.content) }));
  const builtIn = !!template && isBuiltInTemplate(template.id);
  const genericClient = draft.content.options.genericClient;

  const sample: DocumentPreviewInput["sample"] = {
    client: {
      name: t("settings:documents.templates.sample.clientName"),
      addressLine1: t("settings:documents.templates.sample.clientAddressLine1"),
      addressLine2: t("settings:documents.templates.sample.clientAddressLine2"),
      postalCode: t("settings:documents.templates.sample.clientPostalCode"),
      city: t("settings:documents.templates.sample.clientCity"),
      country: t("settings:documents.templates.sample.clientCountry"),
      vat: t("settings:documents.templates.sample.clientVat"),
      email: t("settings:documents.templates.sample.clientEmail"),
      phone: t("settings:documents.templates.sample.clientPhone"),
    },
    projects: [
      t("settings:documents.templates.sample.project1"),
      t("settings:documents.templates.sample.project2"),
    ],
    notes: t("settings:documents.templates.sample.notes"),
  };
  const settled = useSettled(draft);
  // The server's rule: a generic client that isn't only spaces.
  const valid = !!settled.content.options.genericClient.trim();
  const preview = useDocumentPreview(
    valid
      ? {
          template: {
            ...settled,
            name: settled.name.trim() || shipped.name,
            id: "preview",
            isDefault: false,
          },
          labels: documentLabels(t),
          sample,
        }
      : null,
  );

  return (
    <FormDialog
      open
      wide
      title={t(template ? "settings:documents.templates.edit" : "settings:documents.templates.add")}
      error={noClientName ? t("settings:documents.templates.genericClientMissing") : error}
      busy={busy}
      onSubmit={() => {
        if (!genericClient.trim()) {
          setNoClientName(true);
          return;
        }
        onSave({
          ...draft,
          name: draft.name.trim(),
          content: {
            ...draft.content,
            options: { ...draft.content.options, genericClient: genericClient.trim() },
          },
        });
      }}
      onCancel={onCancel}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("settings:documents.templates.name")}>
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={draft.name}
              required
              pattern=".*\S.*"
              maxLength={100}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </FormField>
        <FormField
          label={t("settings:documents.templates.type")}
          hint={builtIn ? t("settings:documents.templates.typeBuiltIn") : undefined}
        >
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={draft.type}
              disabled={builtIn}
              onChange={(e) => set({ type: e.target.value as DocumentTemplateType })}
            >
              {DOCUMENT_TEMPLATE_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(DOCUMENT_TYPE_LABELS[x])}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label={t("settings:documents.templates.format")}>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={draft.format}
              onChange={(e) => set({ format: e.target.value as DocumentFormat })}
            >
              {DOCUMENT_FORMATS.map((x) => (
                <option key={x} value={x}>
                  {t(FORMAT_LABELS[x])}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField
          label={t("settings:documents.templates.layout")}
          hint={t("settings:documents.templates.layoutHint")}
        >
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={draft.layout}
              onChange={(e) => {
                const layout = e.target.value as DocumentLayout;
                // The window kept, added or turned into text, as the server does it.
                setDraft((d) => ({ ...d, layout, content: applyLayout(d.content, layout) }));
              }}
            >
              {DOCUMENT_LAYOUTS.map((x) => (
                <option key={x} value={x}>
                  {t(LAYOUT_LABELS[x])}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField
          label={t("settings:documents.templates.genericClient")}
          hint={t("settings:documents.templates.genericClientHint")}
        >
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={genericClient}
              maxLength={120}
              {...(noClientName && { "aria-invalid": true })}
              onChange={(e) => {
                const value = e.target.value;
                setContent((c) => ({ ...c, options: { ...c.options, genericClient: value } }));
                setNoClientName(false);
              }}
            />
          )}
        </FormField>
        <FormField
          label={t("settings:documents.templates.accent")}
          hint={t("settings:documents.templates.accentHint")}
        >
          {(p) => (
            <input
              {...p}
              type="color"
              className="h-9 w-20 rounded-md border border-border bg-surface p-1"
              value={draft.content.page.accent}
              onChange={(e) => {
                const accent = e.target.value;
                setContent((c) => ({ ...c, page: { ...c.page, accent } }));
              }}
            />
          )}
        </FormField>
      </div>
      <section
        aria-label={t("settings:documents.templates.preview")}
        aria-busy={preview.isFetching}
        className="grid content-start gap-2"
      >
        <h3 className="font-medium">{t("settings:documents.templates.preview")}</h3>
        <p className="text-muted">{t("settings:documents.templates.previewHint")}</p>
        {preview.isError ? (
          <p role="alert" className="text-bad">
            {t("settings:documents.templates.previewError")}
          </p>
        ) : (
          !preview.data && (
            <p className="text-muted">{t("settings:documents.templates.previewing")}</p>
          )
        )}
        <div className="max-h-[70vh] overflow-auto rounded-md border border-border bg-surface-2 p-2">
          <PdfPages
            data={preview.data}
            label={t("settings:documents.templates.previewLabel", {
              name: draft.name.trim() || shipped.name,
            })}
          />
        </div>
      </section>
    </FormDialog>
  );
}
