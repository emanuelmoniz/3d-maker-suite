import type { DocumentSectionOf } from "@3d-maker-suite/core";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { Switch } from "../../../components/Switch.tsx";
import {
  ColorField,
  fieldGrid,
  LengthField,
  ListButtons,
  moved,
  NumberField,
  SelectField,
} from "./fields.tsx";
import { ALIGN, ALIGN_LABELS } from "./labels.ts";

/**
 * The totals' settings (6.5.0 Step 9): each row shown or not, in its order, with its label and
 * weight; then where the block sits, its width and size, and how the total stands out.
 */

type Totals = DocumentSectionOf<"totals">;
type Change = (fn: (s: Totals) => Totals) => void;

const ROW_NAMES: Record<string, string> = {
  subtotal: "settings:documents.editor.totals.names.subtotal",
  discountProduction: "settings:documents.editor.totals.names.discountProduction",
  discountLabour: "settings:documents.editor.totals.names.discountLabour",
  net: "settings:documents.editor.totals.names.net",
  taxes: "settings:documents.editor.totals.names.taxes",
  total: "settings:documents.editor.totals.names.total",
};

/** What a row says with an empty label, its placeholders written as a label would use them. */
function defaultLabel(t: TFunction, key: string) {
  const discount = (label: string) =>
    t("costs:quote.discountPercent", { label, percent: "{{discount.percent}}" });
  switch (key) {
    case "subtotal":
      return t("costs:document.subtotal");
    case "discountProduction":
      return discount(t("costs:form.discountProduction"));
    case "discountLabour":
      return discount(t("costs:form.discountLabour"));
    case "net":
      return t("costs:quote.net");
    case "taxes":
      return t("costs:quote.taxLine", { name: "{{tax.name}}", percent: "{{tax.rate}}" });
    case "total":
      return t("costs:document.total");
    default:
      return "";
  }
}

export function TotalsSettings({ section, onChange }: { section: Totals; onChange: Change }) {
  const { t } = useTranslation();
  const rows = (fn: (rs: Totals["rows"]) => Totals["rows"]) =>
    onChange((s) => ({ ...s, rows: fn(s.rows) }));
  const row = (i: number, patch: Partial<Totals["rows"][number]>) =>
    rows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const name = (key: string) => {
    const k = ROW_NAMES[key];
    return k ? t(k) : key;
  };
  return (
    <>
      <h3 className="font-semibold">{t("settings:documents.editor.totals.rows")}</h3>
      {section.rows.map((r, i) => {
        const n = i + 1;
        const rowName = name(r.key);
        const hint =
          r.key === "taxes"
            ? t("settings:documents.editor.totals.taxHint", {
                name: "{{tax.name}}",
                rate: "{{tax.rate}}",
              })
            : r.key.startsWith("discount")
              ? t("settings:documents.editor.totals.discountHint", {
                  percent: "{{discount.percent}}",
                })
              : t("settings:documents.editor.totals.labelHint");
        return (
          <fieldset key={r.key} className="grid gap-3 rounded-md border border-border p-3">
            <legend className="px-1 font-medium">
              {t("settings:documents.editor.totals.row", { n, name: rowName })}
            </legend>
            <ListButtons
              index={i}
              count={section.rows.length}
              upLabel={t("settings:documents.editor.totals.rowUp", { name: rowName })}
              downLabel={t("settings:documents.editor.totals.rowDown", { name: rowName })}
              onMove={(to) => rows((rs) => moved(rs, i, to))}
            />
            <div className="grid gap-1">
              <Switch
                label={t("settings:documents.editor.totals.show")}
                checked={r.show}
                onChange={(e) => row(i, { show: e.target.checked })}
              />
              <Switch
                label={t("settings:documents.editor.totals.bold")}
                checked={r.bold}
                onChange={(e) => row(i, { bold: e.target.checked })}
              />
            </div>
            <FormField label={t("settings:documents.editor.totals.label")} hint={hint}>
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  value={r.label}
                  placeholder={defaultLabel(t, r.key)}
                  maxLength={120}
                  onChange={(e) => row(i, { label: e.target.value })}
                />
              )}
            </FormField>
          </fieldset>
        );
      })}
      <p className="text-muted">{t("settings:documents.editor.totals.hidden")}</p>

      <fieldset className="grid gap-3 border-t border-border pt-4">
        <legend className="font-semibold">{t("settings:documents.editor.totals.block")}</legend>
        <div className={fieldGrid}>
          <SelectField
            label={t("settings:documents.editor.totals.align")}
            value={section.align}
            options={ALIGN.map((a) => ({ value: a, label: t(ALIGN_LABELS[a]) }))}
            onChange={(align) => onChange((s) => ({ ...s, align }))}
          />
          <LengthField
            label={(unit) =>
              t(
                unit === "in"
                  ? "settings:documents.editor.totals.widthIn"
                  : "settings:documents.editor.totals.widthMm",
              )
            }
            value={section.width}
            min={30}
            max={300}
            onChange={(width) => onChange((s) => ({ ...s, width }))}
          />
          <NumberField
            label={t("settings:documents.editor.totals.fontSize")}
            value={section.fontSize}
            min={4}
            max={72}
            onChange={(fontSize) => fontSize != null && onChange((s) => ({ ...s, fontSize }))}
          />
          <ColorField
            label={t("settings:documents.editor.totals.color")}
            value={section.color}
            onChange={(color) => color && onChange((s) => ({ ...s, color }))}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-3 border-t border-border pt-4">
        <legend className="font-semibold">{t("settings:documents.editor.totals.total")}</legend>
        <div className={fieldGrid}>
          <NumberField
            label={t("settings:documents.editor.totals.totalSize")}
            value={section.total.fontSize}
            min={4}
            max={72}
            onChange={(fontSize) =>
              fontSize != null && onChange((s) => ({ ...s, total: { ...s.total, fontSize } }))
            }
          />
          <ColorField
            label={t("settings:documents.editor.totals.totalColor")}
            inheritLabel={t("settings:documents.editor.totals.sameColor")}
            fallback={section.color}
            value={section.total.color}
            onChange={(color) => onChange((s) => ({ ...s, total: { ...s.total, color } }))}
          />
        </div>
        <Switch
          label={t("settings:documents.editor.totals.totalRule")}
          checked={section.total.rule}
          onChange={(e) => {
            const rule = e.target.checked;
            onChange((s) => ({ ...s, total: { ...s.total, rule } }));
          }}
        />
      </fieldset>
    </>
  );
}
