import {
  applyLayout,
  DOCUMENT_FORMATS,
  DOCUMENT_LAYOUTS,
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentContent,
  type DocumentLayout,
  type DocumentTemplateInput,
  type LayoutChange,
  layoutChange,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Collapsible } from "../../../components/Collapsible.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { HintIcon } from "../../../components/HintIcon.tsx";
import { Switch } from "../../../components/Switch.tsx";
import { useBrandingUrl } from "../../../lib/branding.ts";
import { useDefaultAccent } from "../../../lib/preferences.ts";
import { ColorField, fieldGrid, NumberField, SelectField } from "./fields.tsx";
import { DOCUMENT_TYPE_LABELS, FORMAT_LABELS, LAYOUT_LABELS } from "./labels.ts";

const MARGIN_LABELS = {
  top: "settings:documents.editor.page.margin.top",
  right: "settings:documents.editor.page.margin.right",
  bottom: "settings:documents.editor.page.margin.bottom",
  left: "settings:documents.editor.page.margin.left",
} as const;

/** What a new layout did to the window, in words (6.5.0 Step 10). */
const LAYOUT_CHANGE_TEXT: Record<LayoutChange, string> = {
  windowMoves: "settings:documents.editor.page.layoutChange.windowMoves",
  windowAdded: "settings:documents.editor.page.layoutChange.windowAdded",
  windowToText: "settings:documents.editor.page.layoutChange.windowToText",
  windowRemoved: "settings:documents.editor.page.layoutChange.windowRemoved",
};

/**
 * The template's **Page** settings (6.5.0 Step 8): its name, type, whether it is the default,
 * paper, layout, margins, text size, accent colour, the generic client, the logo it shows, and the
 * header's and footer's rules.
 */
export function PageSettings({
  draft,
  builtIn,
  isDefault,
  makeDefault,
  nameMissing,
  onChange,
  onMakeDefault,
}: {
  draft: DocumentTemplateInput;
  builtIn: boolean;
  /** Already the default of its type: the switch stays on. */
  isDefault: boolean;
  makeDefault: boolean;
  nameMissing: boolean;
  onChange: (fn: (d: DocumentTemplateInput) => DocumentTemplateInput) => void;
  onMakeDefault: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  const logo = useBrandingUrl("company-logo");
  const c = draft.content;
  const content = (fn: (c: DocumentContent) => DocumentContent) =>
    onChange((d) => ({ ...d, content: fn(d.content) }));
  const page = (patch: Partial<DocumentContent["page"]>) =>
    content((x) => ({ ...x, page: { ...x.page, ...patch } }));
  const margin = (side: keyof DocumentContent["page"]["margins"], mm: number) =>
    content((x) => ({
      ...x,
      page: { ...x.page, margins: { ...x.page.margins, [side]: mm } },
    }));
  const genericMissing = !c.options.genericClient.trim();
  // What the last layout change did, said under the layout until the next one.
  const [changed, setChanged] = useState<{ what: LayoutChange; to: DocumentLayout } | null>(null);

  // 6.6.0 Step 5: the page's settings fold into blocks, the first open, the rest closed.
  return (
    <div className="grid content-start gap-4">
      <Collapsible title={t("settings:documents.editor.blocks.template")} className="" defaultOpen>
        <div className={fieldGrid}>
          <FormField
            label={t("settings:documents.templates.name")}
            error={nameMissing ? t("settings:documents.editor.page.nameMissing") : undefined}
          >
            {(p) => (
              <input
                {...p}
                className={inputClass}
                value={draft.name}
                required
                maxLength={100}
                onChange={(e) => {
                  const name = e.target.value;
                  onChange((d) => ({ ...d, name }));
                }}
              />
            )}
          </FormField>
          <SelectField
            label={t("settings:documents.templates.type")}
            hint={builtIn ? t("settings:documents.templates.typeBuiltIn") : undefined}
            value={draft.type}
            disabled={builtIn}
            options={DOCUMENT_TEMPLATE_TYPES.map((x) => ({
              value: x,
              label: t(DOCUMENT_TYPE_LABELS[x]),
            }))}
            onChange={(type) => onChange((d) => ({ ...d, type }))}
          />
          <div className="sm:col-span-2">
            <Switch
              label={t("settings:documents.editor.page.default")}
              checked={isDefault || makeDefault}
              disabled={isDefault}
              onChange={(e) => onMakeDefault(e.target.checked)}
            />
            <p className="text-muted">
              {t(
                isDefault
                  ? "settings:documents.editor.page.defaultFixed"
                  : "settings:documents.editor.page.defaultHint",
              )}
            </p>
          </div>
          <SelectField
            label={t("settings:documents.templates.format")}
            value={draft.format}
            options={DOCUMENT_FORMATS.map((x) => ({ value: x, label: t(FORMAT_LABELS[x]) }))}
            onChange={(format) => onChange((d) => ({ ...d, format }))}
          />
          <SelectField
            label={t("settings:documents.templates.layout")}
            hint={t("settings:documents.templates.layoutHint")}
            value={draft.layout}
            options={DOCUMENT_LAYOUTS.map((x) => ({ value: x, label: t(LAYOUT_LABELS[x]) }))}
            // The window kept, added or turned into text, as the server does it, and said so.
            onChange={(layout) => {
              const what = layoutChange(draft.content, draft.layout, layout);
              setChanged(what && { what, to: layout });
              onChange((d) => ({ ...d, layout, content: applyLayout(d.content, layout) }));
            }}
          />
          {changed && (
            <p
              role="status"
              className="rounded-md border border-border bg-surface-2 px-3 py-2 sm:col-span-2"
            >
              {t(LAYOUT_CHANGE_TEXT[changed.what], { layout: t(LAYOUT_LABELS[changed.to]) })}
            </p>
          )}
        </div>
      </Collapsible>
      <Collapsible title={t("settings:documents.editor.page.title")} className="">
        <div className="grid gap-4">
          <fieldset className="grid gap-3">
            <legend className="mb-2 font-medium">
              {t("settings:documents.editor.page.margins")}
            </legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(["top", "right", "bottom", "left"] as const).map((side) => (
                <NumberField
                  key={side}
                  label={t(MARGIN_LABELS[side])}
                  value={c.page.margins[side]}
                  min={0}
                  max={60}
                  onChange={(mm) => mm != null && margin(side, mm)}
                />
              ))}
            </div>
          </fieldset>

          <div className={fieldGrid}>
            <NumberField
              label={t("settings:documents.editor.page.fontSize")}
              hint={t("settings:documents.editor.page.fontSizeHint")}
              value={c.page.fontSize}
              min={6}
              max={16}
              onChange={(fontSize) => fontSize != null && page({ fontSize })}
            />
            <ColorField
              label={t("settings:documents.templates.accent")}
              hint={t("settings:documents.templates.accentHint")}
              value={c.page.accent}
              fallback={useDefaultAccent()}
              inheritLabel={t("settings:documents.templates.accentDefault")}
              onChange={(accent) => page({ accent })}
            />
            <FormField
              label={t("settings:documents.templates.genericClient")}
              hint={t("settings:documents.templates.genericClientHint")}
              error={
                genericMissing ? t("settings:documents.templates.genericClientMissing") : undefined
              }
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  value={c.options.genericClient}
                  maxLength={120}
                  onChange={(e) => {
                    const genericClient = e.target.value;
                    content((x) => ({ ...x, options: { ...x.options, genericClient } }));
                  }}
                />
              )}
            </FormField>
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="font-medium">{t("settings:documents.editor.page.logo")}</span>
                <HintIcon text={t("settings:documents.editor.page.logoHint")} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {logo ? (
                  <img
                    src={logo}
                    alt={t("settings:documents.editor.page.logoAlt")}
                    className="h-12 max-w-40 rounded-sm border border-border bg-white object-contain p-1"
                  />
                ) : (
                  <span className="text-muted">{t("settings:documents.editor.page.noLogo")}</span>
                )}
                <Link
                  to="/settings"
                  hash="company-branding"
                  className="text-accent hover:underline"
                >
                  {t("settings:documents.editor.page.logoLink")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Collapsible>
      <Collapsible title={t("settings:documents.editor.blocks.headerFooter")} className="">
        <div className={fieldGrid}>
          <SelectField
            label={t("settings:documents.editor.page.headerRepeat")}
            value={c.header.repeat}
            options={[
              { value: "first", label: t("settings:documents.editor.page.repeat.first") },
              { value: "every", label: t("settings:documents.editor.page.repeat.every") },
            ]}
            onChange={(repeat) => content((x) => ({ ...x, header: { ...x.header, repeat } }))}
          />
          <NumberField
            label={t("settings:documents.editor.page.headerGap")}
            hint={t("settings:documents.editor.page.headerGapHint")}
            value={c.header.gap}
            min={0}
            max={100}
            onChange={(gap) =>
              gap != null && content((x) => ({ ...x, header: { ...x.header, gap } }))
            }
          />
          <NumberField
            label={t("settings:documents.editor.page.footerGap")}
            hint={t("settings:documents.editor.page.footerGapHint")}
            value={c.footer.gap}
            min={0}
            max={100}
            onChange={(gap) =>
              gap != null && content((x) => ({ ...x, footer: { ...x.footer, gap } }))
            }
          />
        </div>
      </Collapsible>
    </div>
  );
}
