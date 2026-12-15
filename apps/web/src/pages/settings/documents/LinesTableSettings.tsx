import {
  DOCUMENT_LINE_VARIABLES,
  DOCUMENT_TYPES,
  type DocumentSectionOf,
  type DocumentTemplateType,
  LINES_COLUMNS_MAX,
  type LinesColumn,
  linesColumnFor,
} from "@3d-maker-suite/core";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import { Collapsible } from "../../../components/Collapsible.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { HintIcon } from "../../../components/HintIcon.tsx";
import { LazyRichInlineEditor } from "../../../components/richText/index.tsx";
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
 * The lines table's settings (6.5.0 Step 9): its columns, each a value of the line or a text with
 * variables, with a header, a width, an alignment and decimals; then the table's look.
 */

type Lines = DocumentSectionOf<"linesTable">;
type Change = (fn: (s: Lines) => Lines) => void;

const WIDTHS = ["auto", "fixed", "share"] as const;
const WIDTH_LABELS = {
  auto: "settings:documents.editor.lines.widths.auto",
  fixed: "settings:documents.editor.lines.widths.fixed",
  share: "settings:documents.editor.lines.widths.share",
} as const;
const BORDERS = ["rows", "grid", "none"] as const;
const BORDER_LABELS = {
  rows: "settings:documents.editor.lines.bordersOptions.rows",
  grid: "settings:documents.editor.lines.bordersOptions.grid",
  none: "settings:documents.editor.lines.bordersOptions.none",
} as const;
/** The kinds of value whose decimals a column can set. */
const WITH_DECIMALS = new Set(["number", "money", "percent", "duration", "weight", "length"]);
const DECIMALS = ["auto", "0", "1", "2", "3", "4"] as const;

/** An id no column of `columns` has yet. */
const freeColumnId = (columns: LinesColumn[]) => {
  const used = new Set(columns.map((c) => c.id));
  let n = columns.length + 1;
  while (used.has(`col-${n}`)) n++;
  return `col-${n}`;
};

export function LinesTableSettings({
  section,
  type,
  onChange,
}: {
  section: Lines;
  type: DocumentTemplateType;
  onChange: Change;
}) {
  const { t } = useTranslation();
  const declared = DOCUMENT_TYPES[type].tables.lines.columns;
  const columns = (fn: (cs: LinesColumn[]) => LinesColumn[]) =>
    onChange((s) => ({ ...s, columns: fn(s.columns) }));
  const column = (i: number, fn: (c: LinesColumn) => LinesColumn) =>
    columns((cs) => cs.map((c, j) => (j === i ? fn(c) : c)));
  const style = (patch: Partial<Lines["style"]>) =>
    onChange((s) => ({ ...s, style: { ...s.style, ...patch } }));
  const st = section.style;
  const textLabel = t("settings:documents.editor.lines.text");
  const shows = [
    { value: "text", label: textLabel },
    ...declared.map((c) => ({ value: c.key, label: t(c.label) })),
  ];
  // A text column writes the line's values and the document's, not the page's (they're the body).
  const variables = [
    { group: "line", names: DOCUMENT_LINE_VARIABLES[type] },
    ...DOCUMENT_TYPES[type].variables.filter((g) => g.group !== "page"),
  ];
  const add = () =>
    columns((cs) => {
      const shown = new Set(cs.flatMap((c) => (c.source.type === "value" ? [c.source.key] : [])));
      const key = declared.find((c) => !shown.has(c.key))?.key;
      const id = freeColumnId(cs);
      const next: LinesColumn = key
        ? linesColumnFor(type, key, id)
        : { ...linesColumnFor(type, "description", id), source: { type: "text", content: [] } };
      return [...cs, next];
    });

  return (
    <>
      <h3 className="font-semibold">{t("settings:documents.editor.lines.columns")}</h3>
      {/* Each column folds, the first open, the rest closed (6.6.0 Step 5). */}
      <div className="grid gap-3">
        {section.columns.map((c, i) => {
          const n = i + 1;
          const value = c.source.type === "value" ? c.source.key : null;
          const of = declared.find((d) => d.key === value);
          const name = of ? t(of.label) : textLabel;
          return (
            <Collapsible
              key={c.id}
              title={t("settings:documents.editor.lines.column", { n, name })}
              className=""
              defaultOpen={i === 0}
            >
              <div className="grid gap-3">
                <ListButtons
                  index={i}
                  count={section.columns.length}
                  upLabel={t("settings:documents.editor.lines.columnUp", { n })}
                  downLabel={t("settings:documents.editor.lines.columnDown", { n })}
                  removeLabel={t("settings:documents.editor.lines.columnRemove", { n })}
                  onMove={(to) => columns((cs) => moved(cs, i, to))}
                  onRemove={() => columns((cs) => cs.filter((_, j) => j !== i))}
                />
                <div className={fieldGrid}>
                  <SelectField
                    label={t("settings:documents.editor.lines.shows")}
                    value={value ?? "text"}
                    options={shows}
                    onChange={(v) =>
                      column(i, (x) =>
                        v === "text"
                          ? { ...x, source: { type: "text", content: [] }, decimals: null }
                          : { ...linesColumnFor(type, v, x.id), header: x.header },
                      )
                    }
                  />
                  <FormField
                    label={t("settings:documents.editor.lines.header")}
                    hint={of ? t("settings:documents.editor.lines.headerHint") : undefined}
                  >
                    {(p) => (
                      <input
                        {...p}
                        className={inputClass}
                        value={c.header}
                        placeholder={of ? name : undefined}
                        maxLength={120}
                        onChange={(e) => {
                          const header = e.target.value;
                          column(i, (x) => ({ ...x, header }));
                        }}
                      />
                    )}
                  </FormField>
                  <SelectField
                    label={t("settings:documents.editor.lines.width")}
                    hint={t("settings:documents.editor.lines.widthHint")}
                    value={c.width.type}
                    options={WIDTHS.map((w) => ({ value: w, label: t(WIDTH_LABELS[w]) }))}
                    onChange={(w) =>
                      column(i, (x) => ({
                        ...x,
                        width:
                          w === "fixed"
                            ? { type: "fixed", mm: of?.width ?? 25 }
                            : w === "share"
                              ? { type: "share", share: 1 }
                              : { type: "auto" },
                      }))
                    }
                  />
                  {c.width.type === "fixed" && (
                    <LengthField
                      label={(unit) =>
                        t(
                          unit === "in"
                            ? "settings:documents.editor.lines.widthIn"
                            : "settings:documents.editor.lines.widthMm",
                        )
                      }
                      value={c.width.mm}
                      min={3}
                      max={300}
                      onChange={(mm) => column(i, (x) => ({ ...x, width: { type: "fixed", mm } }))}
                    />
                  )}
                  {c.width.type === "share" && (
                    <NumberField
                      label={t("settings:documents.editor.lines.share")}
                      value={c.width.share}
                      min={1}
                      max={12}
                      step={1}
                      onChange={(share) =>
                        share != null &&
                        column(i, (x) => ({ ...x, width: { type: "share", share } }))
                      }
                    />
                  )}
                  <SelectField
                    label={t("settings:documents.editor.lines.align")}
                    value={c.align}
                    options={ALIGN.map((a) => ({ value: a, label: t(ALIGN_LABELS[a]) }))}
                    onChange={(align) => column(i, (x) => ({ ...x, align }))}
                  />
                  {of && WITH_DECIMALS.has(of.kind) && (
                    <SelectField
                      label={t("settings:documents.editor.lines.decimals")}
                      hint={
                        of.kind === "duration"
                          ? t("settings:documents.editor.lines.decimalsHint")
                          : undefined
                      }
                      value={c.decimals == null ? "auto" : String(c.decimals)}
                      options={DECIMALS.map((d) => ({
                        value: d,
                        label: d === "auto" ? t("settings:documents.editor.lines.decimalsAuto") : d,
                      }))}
                      onChange={(d) =>
                        column(i, (x) => ({ ...x, decimals: d === "auto" ? null : Number(d) }))
                      }
                    />
                  )}
                </div>
                {c.source.type === "text" && (
                  <>
                    <LazyRichInlineEditor
                      value={c.source.content}
                      variables={variables}
                      label={t("settings:documents.editor.lines.textContent", { n })}
                      onChange={(content) =>
                        column(i, (x) => ({ ...x, source: { type: "text", content } }))
                      }
                    />
                    <HintIcon text={t("settings:documents.editor.lines.textHint")} />
                  </>
                )}
              </div>
            </Collapsible>
          );
        })}
      </div>
      {section.columns.length < LINES_COLUMNS_MAX ? (
        <Button className="justify-self-start" onClick={add}>
          <Plus className="size-4" aria-hidden />
          {t("settings:documents.editor.lines.columnAdd")}
        </Button>
      ) : (
        <p className="text-muted">
          {t("settings:documents.editor.lines.columnsMax", { max: LINES_COLUMNS_MAX })}
        </p>
      )}

      <fieldset className="grid gap-3 border-t border-border pt-4">
        <legend className="font-semibold">{t("settings:documents.editor.lines.style")}</legend>
        <div className={fieldGrid}>
          <NumberField
            label={t("settings:documents.editor.lines.fontSize")}
            value={st.fontSize}
            min={4}
            max={72}
            onChange={(fontSize) => fontSize != null && style({ fontSize })}
          />
          <LengthField
            label={(unit) =>
              t(
                unit === "in"
                  ? "settings:documents.editor.lines.paddingIn"
                  : "settings:documents.editor.lines.paddingMm",
              )
            }
            value={st.padding}
            min={0}
            max={10}
            onChange={(padding) => style({ padding })}
          />
          <ColorField
            label={t("settings:documents.editor.lines.headerBackground")}
            inheritLabel={t("settings:documents.editor.lines.noBackground")}
            fallback="#f2f2f2"
            value={st.headerBackground}
            onChange={(headerBackground) => style({ headerBackground })}
          />
          <ColorField
            label={t("settings:documents.editor.lines.headerColor")}
            value={st.headerColor}
            onChange={(headerColor) => headerColor && style({ headerColor })}
          />
          <ColorField
            label={t("settings:documents.editor.lines.color")}
            value={st.color}
            onChange={(color) => color && style({ color })}
          />
          <ColorField
            label={t("settings:documents.editor.lines.stripe")}
            inheritLabel={t("settings:documents.editor.lines.noStripe")}
            fallback="#f5f5f5"
            value={st.stripe}
            onChange={(stripe) => style({ stripe })}
          />
          <SelectField
            label={t("settings:documents.editor.lines.borders")}
            value={st.borders}
            options={BORDERS.map((b) => ({ value: b, label: t(BORDER_LABELS[b]) }))}
            onChange={(borders) => style({ borders })}
          />
          <ColorField
            label={t("settings:documents.editor.lines.borderColor")}
            value={st.borderColor}
            onChange={(borderColor) => borderColor && style({ borderColor })}
          />
          <NumberField
            label={t("settings:documents.editor.lines.borderWidth")}
            value={st.borderWidth}
            min={0.1}
            max={5}
            step={0.1}
            onChange={(borderWidth) => borderWidth != null && style({ borderWidth })}
          />
          {st.headerRule && (
            <ColorField
              label={t("settings:documents.editor.lines.headerRuleColor")}
              inheritLabel={t("settings:documents.editor.lines.accentColor")}
              value={st.headerRule.color}
              onChange={(color) => style({ headerRule: { color } })}
            />
          )}
        </div>
        <div className="grid gap-1">
          <Switch
            label={t("settings:documents.editor.lines.headerBold")}
            checked={st.headerBold}
            onChange={(e) => style({ headerBold: e.target.checked })}
          />
          <Switch
            label={t("settings:documents.editor.lines.headerRule")}
            checked={!!st.headerRule}
            onChange={(e) => style({ headerRule: e.target.checked ? { color: null } : null })}
          />
        </div>
      </fieldset>
    </>
  );
}
