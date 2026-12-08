import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  DOCUMENT_FORMATS,
  DOCUMENT_LAYOUTS,
  DOCUMENT_TEMPLATE_TYPES,
  DOCUMENT_VARIABLES,
  type DocumentFormat,
  type DocumentLayout,
  type DocumentPreviewInput,
  type DocumentTemplate,
  type DocumentTemplateInput,
  type DocumentTemplateRow,
  type DocumentTemplateType,
  documentText,
  isBuiltInTemplate,
} from "@3d-maker-suite/core";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { PdfPages } from "../../components/PdfPages.tsx";
import { Switch } from "../../components/Switch.tsx";
import { useVariableInsert, VariableChips } from "../../components/VariableChips.tsx";
import { documentLabels, useDocumentPreview } from "../../lib/cost.ts";
import { cx } from "../../lib/cx.ts";
import { usePreferences } from "../../lib/preferences.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const DOCUMENT_TYPE_LABELS: Record<DocumentTemplateType, string> = {
  quote: "settings:documents.templates.types.quote",
};
export const FORMAT_LABELS: Record<DocumentFormat, string> = {
  A4: "settings:documents.templates.formats.A4",
  LETTER: "settings:documents.templates.formats.LETTER",
};
export const LAYOUT_LABELS: Record<DocumentLayout, string> = {
  brandingLeft: "settings:documents.templates.layouts.brandingLeft",
  brandingRight: "settings:documents.templates.layouts.brandingRight",
};
const LOGO_SIZE_LABELS = {
  auto: "settings:documents.templates.logoSizes.auto",
  width: "settings:documents.templates.logoSizes.width",
  height: "settings:documents.templates.logoSizes.height",
} as const;
/** A logo's set side, in millimetres (`documentLogoSizeSchema`). */
const LOGO_MM = { min: 5, max: 150, start: 40 };

/** The text blocks, in the order the editor shows them. */
const BLOCKS = [
  ["company", "settings:documents.templates.company", "settings:documents.templates.companyHint"],
  ["client", "settings:documents.templates.client", "settings:documents.templates.clientHint"],
  ["intro", "settings:documents.templates.intro", null],
  ["footer", "settings:documents.templates.footer", "settings:documents.templates.footerHint"],
] as const;
type Block = (typeof BLOCKS)[number][0];

const tab =
  "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";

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
 * Add or edit a document template (6.4.0 Step 22a): its paper, title, colour and switches, the four
 * Markdown blocks with click-to-insert variables, and the PDF the server makes from it on sample
 * data beside them (below `lg`, behind a Preview tab).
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
  const [view, setView] = useState<"write" | "preview">("write");
  const [noClientName, setNoClientName] = useState(false);
  // The logo's size in the units of Settings → General; stored in millimetres.
  const imperial = usePreferences().data?.values.units === "imperial";
  const shown = (mm: number) =>
    String(imperial ? Math.round((mm / 25.4) * 100) / 100 : Math.round(mm * 10) / 10);
  const [logoText, setLogoText] = useState(() => shown(draft.logoSize?.mm ?? LOGO_MM.start));
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const builtIn = !!template && isBuiltInTemplate(template.id);
  const refs = {
    company: useRef<HTMLTextAreaElement>(null),
    client: useRef<HTMLTextAreaElement>(null),
    intro: useRef<HTMLTextAreaElement>(null),
    footer: useRef<HTMLTextAreaElement>(null),
  };
  const { track, insert } = useVariableInsert(refs.intro, (el, value) => {
    const block = BLOCKS.find(([key]) => refs[key].current === el)?.[0];
    if (block) set({ [block]: value });
    else set({ title: value });
  });

  // Unknown variables, from the same reader the PDF uses; the values don't matter here.
  const names = DOCUMENT_VARIABLES[draft.type];
  const known = Object.fromEntries(names.map((v) => [v, "x"]));
  const unknown = [
    ...new Set(
      [draft.title, ...BLOCKS.map(([key]) => draft[key])].flatMap(
        (text) => documentText(text, known).unknown,
      ),
    ),
  ];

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
  // The server's rules: a name and a generic client that aren't only spaces.
  const valid = !!settled.genericClient.trim();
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

  const block = (key: Block, label: string, hint: string | null) => (
    <FormField key={key} label={t(label)} hint={hint ? t(hint) : undefined}>
      {(p) => (
        <textarea
          {...p}
          ref={refs[key]}
          className={cx(inputClass, "h-24 resize-y py-2 font-mono text-sm")}
          value={draft[key]}
          maxLength={key === "footer" ? 1000 : 5000}
          onFocus={track}
          onChange={(e) => set({ [key]: e.target.value })}
        />
      )}
    </FormField>
  );

  return (
    <FormDialog
      open
      wide
      title={t(template ? "settings:documents.templates.edit" : "settings:documents.templates.add")}
      // Not `required` on the field: it may be behind the Preview tab, where the browser can't show
      // its message.
      error={noClientName ? t("settings:documents.templates.genericClientMissing") : error}
      busy={busy}
      onSubmit={() => {
        if (!draft.genericClient.trim()) {
          setNoClientName(true);
          setView("write");
          return;
        }
        onSave({
          ...draft,
          name: draft.name.trim(),
          title: draft.title.trim(),
          genericClient: draft.genericClient.trim(),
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
          label={t("settings:documents.templates.accent")}
          hint={t("settings:documents.templates.accentHint")}
        >
          {(p) => (
            <input
              {...p}
              type="color"
              className="h-9 w-20 rounded-md border border-border bg-surface p-1"
              value={draft.accent}
              onChange={(e) => set({ accent: e.target.value })}
            />
          )}
        </FormField>
      </div>
      <FormField
        label={t("settings:documents.templates.layout")}
        hint={t("settings:documents.templates.layoutHint")}
      >
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={draft.layout}
            onChange={(e) => set({ layout: e.target.value as DocumentLayout })}
          >
            {DOCUMENT_LAYOUTS.map((x) => (
              <option key={x} value={x}>
                {t(LAYOUT_LABELS[x])}
              </option>
            ))}
          </select>
        )}
      </FormField>
      {/* Side by side from lg up; tabs below that. */}
      <div className="flex gap-1 lg:hidden">
        <button
          type="button"
          className={tab}
          aria-pressed={view === "write"}
          onClick={() => setView("write")}
        >
          {t("settings:documents.templates.write")}
        </button>
        <button
          type="button"
          className={tab}
          aria-pressed={view === "preview"}
          onClick={() => setView("preview")}
        >
          {t("settings:documents.templates.preview")}
        </button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={cx("grid content-start gap-4", view === "preview" && "hidden lg:grid")}>
          <FormField
            label={t("settings:documents.templates.titleField")}
            hint={t("settings:documents.templates.titleHint")}
          >
            {(p) => (
              <input
                {...p}
                className={inputClass}
                value={draft.title}
                maxLength={120}
                onFocus={track}
                onChange={(e) => set({ title: e.target.value })}
              />
            )}
          </FormField>
          <div className="grid gap-1">
            <Switch
              label={t("settings:documents.templates.showLogo")}
              checked={draft.showLogo}
              onChange={(e) => set({ showLogo: e.target.checked })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t("settings:documents.templates.logoSize")}>
                {(p) => (
                  <select
                    {...p}
                    className={inputClass}
                    value={draft.logoSize?.by ?? "auto"}
                    disabled={!draft.showLogo}
                    onChange={(e) => {
                      const by = e.target.value as keyof typeof LOGO_SIZE_LABELS;
                      if (by === "auto") return set({ logoSize: null });
                      const mm = draft.logoSize?.mm ?? LOGO_MM.start;
                      setLogoText(shown(mm));
                      set({ logoSize: { by, mm } });
                    }}
                  >
                    {(["auto", "width", "height"] as const).map((x) => (
                      <option key={x} value={x}>
                        {t(LOGO_SIZE_LABELS[x])}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
              {draft.logoSize && (
                <FormField
                  label={t(
                    imperial
                      ? "settings:documents.templates.logoSizeIn"
                      : "settings:documents.templates.logoSizeMm",
                  )}
                >
                  {(p) => (
                    <input
                      {...p}
                      className={inputClass}
                      type="number"
                      inputMode="decimal"
                      min={imperial ? 0.2 : LOGO_MM.min}
                      max={imperial ? 5.9 : LOGO_MM.max}
                      step={imperial ? 0.01 : 0.5}
                      value={logoText}
                      disabled={!draft.showLogo}
                      onChange={(e) => {
                        setLogoText(e.target.value);
                        const v = e.target.valueAsNumber;
                        if (!Number.isFinite(v) || !draft.logoSize) return;
                        // Kept in range, so the preview and the save always take it.
                        const mm = Math.min(
                          LOGO_MM.max,
                          Math.max(LOGO_MM.min, imperial ? v * 25.4 : v),
                        );
                        set({ logoSize: { by: draft.logoSize.by, mm } });
                      }}
                    />
                  )}
                </FormField>
              )}
            </div>
            <p className="text-muted">{t("settings:documents.templates.logoSizeHint")}</p>
            <Switch
              label={t("settings:documents.templates.clientDetails")}
              aria-describedby="doc-template-details-hint"
              checked={draft.clientDetails}
              onChange={(e) => set({ clientDetails: e.target.checked })}
            />
            <p id="doc-template-details-hint" className="text-muted">
              {t("settings:documents.templates.clientDetailsHint")}
            </p>
          </div>
          <FormField
            label={t("settings:documents.templates.genericClient")}
            hint={t("settings:documents.templates.genericClientHint")}
          >
            {(p) => (
              <input
                {...p}
                className={inputClass}
                value={draft.genericClient}
                maxLength={120}
                {...(noClientName && { "aria-invalid": true })}
                onChange={(e) => {
                  set({ genericClient: e.target.value });
                  setNoClientName(false);
                }}
              />
            )}
          </FormField>
          <VariableChips
            names={names}
            title={t("settings:documents.templates.variables")}
            hint={t("settings:documents.templates.variablesHint")}
            insertLabel={(name) => t("settings:documents.templates.insert", { name })}
            onInsert={insert}
          />
          {unknown.length > 0 && (
            <p role="status" className="text-warn">
              {t("settings:documents.templates.unknown", {
                count: unknown.length,
                names: unknown.join(", "),
              })}
            </p>
          )}
          {BLOCKS.map(([key, label, hint]) => block(key, label, hint))}
          <p className="text-muted">{t("settings:documents.templates.markdownHint")}</p>
        </div>
        <section
          aria-label={t("settings:documents.templates.preview")}
          aria-busy={preview.isFetching}
          className={cx(
            "grid content-start gap-2 lg:sticky lg:top-0 lg:self-start",
            view === "write" && "hidden lg:grid",
          )}
        >
          <h3 className="hidden font-medium lg:block">
            {t("settings:documents.templates.preview")}
          </h3>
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
      </div>
    </FormDialog>
  );
}
