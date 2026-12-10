import {
  DOCUMENT_TYPES,
  type DocumentSection,
  type DocumentSectionOf,
  type DocumentTemplateType,
  type DocumentZone,
  richDoc,
  zonesFor,
} from "@3d-maker-suite/core";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { LazyRichInlineEditor, LazyRichTextEditor } from "../../../components/richText/index.tsx";
import { Switch } from "../../../components/Switch.tsx";
import { ColorField, fieldGrid, NumberField, Panel, SelectField } from "./fields.tsx";
import { SECTION_LABELS, ZONE_LABELS } from "./labels.ts";

/**
 * The selected section's settings (6.5.0 Step 8): what every section has (spacing, keep together,
 * hide when empty, its zone), then its type's own: rich text with the editor of Step 7, columns,
 * the details' rows and fields, the logo's size, a spacer's height, a divider's line.
 */

type Change<S> = (fn: (s: S) => S) => void;

const ALIGN = ["left", "center", "right"] as const;
const ALIGN_LABELS = {
  left: "settings:documents.editor.align.left",
  center: "settings:documents.editor.align.center",
  right: "settings:documents.editor.align.right",
} as const;

function Rich<S extends { content: DocumentSectionOf<"text">["content"] }>({
  section,
  type,
  label,
  onChange,
}: {
  section: S;
  type: DocumentTemplateType;
  label: string;
  onChange: Change<S>;
}) {
  return (
    <LazyRichTextEditor
      value={section.content}
      variables={DOCUMENT_TYPES[type].variables}
      label={label}
      onChange={(content) => onChange((s) => ({ ...s, content }))}
    />
  );
}

/** The text sections' size, colour and paragraph spacing; empty size and colour: the page's. */
function TextStyle<S extends DocumentSectionOf<"text" | "columns" | "envelopeWindow">>({
  section,
  onChange,
}: {
  section: S;
  onChange: Change<S>;
}) {
  const { t } = useTranslation();
  return (
    <div className={fieldGrid}>
      <NumberField
        label={t("settings:documents.editor.text.fontSize")}
        hint={t("settings:documents.editor.text.fontSizeHint")}
        placeholder={t("settings:documents.editor.text.pageSize")}
        optional
        value={section.fontSize}
        min={4}
        max={72}
        onChange={(fontSize) => onChange((s) => ({ ...s, fontSize }))}
      />
      <ColorField
        label={t("settings:documents.editor.text.color")}
        inheritLabel={t("settings:documents.editor.text.inkColor")}
        value={section.color}
        onChange={(color) => onChange((s) => ({ ...s, color }))}
      />
      <NumberField
        label={t("settings:documents.editor.text.paragraphSpacing")}
        value={section.paragraphSpacing}
        min={0}
        max={50}
        onChange={(v) => v != null && onChange((s) => ({ ...s, paragraphSpacing: v }))}
      />
    </div>
  );
}

function Columns({
  section,
  type,
  onChange,
}: {
  section: DocumentSectionOf<"columns">;
  type: DocumentTemplateType;
  onChange: Change<DocumentSectionOf<"columns">>;
}) {
  const { t } = useTranslation();
  const count = section.columns.length;
  return (
    <>
      <div className={fieldGrid}>
        <SelectField
          label={t("settings:documents.editor.columns.count")}
          value={String(count) as "2" | "3"}
          options={[
            { value: "2", label: "2" },
            { value: "3", label: "3" },
          ]}
          onChange={(n) =>
            onChange((s) => ({
              ...s,
              columns:
                n === "3"
                  ? [...s.columns, { share: 1, content: richDoc() }].slice(0, 3)
                  : s.columns.slice(0, 2),
            }))
          }
        />
        <NumberField
          label={t("settings:documents.editor.columns.gap")}
          value={section.gap}
          min={0}
          max={100}
          onChange={(gap) => gap != null && onChange((s) => ({ ...s, gap }))}
        />
      </div>
      {section.columns.map((col, i) => (
        // A column is its place: the first, the second, the third.
        <fieldset key={i} className="grid gap-3 rounded-md border border-border p-3">
          <legend className="px-1 font-medium">
            {t("settings:documents.editor.columns.column", { n: i + 1 })}
          </legend>
          <NumberField
            label={t("settings:documents.editor.columns.share")}
            hint={t("settings:documents.editor.columns.shareHint")}
            value={col.share}
            min={1}
            max={12}
            step={1}
            onChange={(share) =>
              share != null &&
              onChange((s) => ({
                ...s,
                columns: s.columns.map((c, j) => (j === i ? { ...c, share } : c)),
              }))
            }
          />
          <LazyRichTextEditor
            value={col.content}
            variables={DOCUMENT_TYPES[type].variables}
            label={t("settings:documents.editor.columns.content", { n: i + 1 })}
            onChange={(content) =>
              onChange((s) => ({
                ...s,
                columns: s.columns.map((c, j) => (j === i ? { ...c, content } : c)),
              }))
            }
          />
        </fieldset>
      ))}
    </>
  );
}

type Details = DocumentSectionOf<"details">;
type Row = Details["rows"][number];

function Rows({
  section,
  type,
  onChange,
}: {
  section: Details;
  type: DocumentTemplateType;
  onChange: Change<Details>;
}) {
  const { t } = useTranslation();
  const rows = (fn: (rows: Row[]) => Row[]) => onChange((s) => ({ ...s, rows: fn(s.rows) }));
  const row = (i: number, fn: (r: Row) => Row) =>
    rows((rs) => rs.map((r, j) => (j === i ? fn(r) : r)));
  /** The row at `from` moved to `to`. */
  const swap = <T,>(list: T[], from: number, to: number) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  };
  return (
    <>
      <div className={fieldGrid}>
        <NumberField
          label={t("settings:documents.editor.details.labelSize")}
          value={section.labelSize}
          min={4}
          max={72}
          onChange={(v) => v != null && onChange((s) => ({ ...s, labelSize: v }))}
        />
        <NumberField
          label={t("settings:documents.editor.details.headingSize")}
          value={section.headingSize}
          min={4}
          max={72}
          onChange={(v) => v != null && onChange((s) => ({ ...s, headingSize: v }))}
        />
        <ColorField
          label={t("settings:documents.editor.details.labelColor")}
          value={section.labelColor}
          onChange={(v) => v && onChange((s) => ({ ...s, labelColor: v }))}
        />
      </div>
      {section.rows.map((r, i) => {
        const n = i + 1;
        return (
          // Rows have no ids: a row is its place, and moving one moves its fields with it.
          <fieldset key={i} className="grid gap-3 rounded-md border border-border p-3">
            <legend className="px-1 font-medium">
              {t("settings:documents.editor.details.row", { n })}
            </legend>
            <div className="flex flex-wrap gap-1">
              <Button
                variant="ghost"
                aria-label={t("settings:documents.editor.details.rowUp", { n })}
                disabled={i === 0}
                onClick={() => rows((rs) => swap(rs, i, i - 1))}
              >
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                aria-label={t("settings:documents.editor.details.rowDown", { n })}
                disabled={i === section.rows.length - 1}
                onClick={() => rows((rs) => swap(rs, i, i + 1))}
              >
                <ArrowDown className="size-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                aria-label={t("settings:documents.editor.details.rowRemove", { n })}
                disabled={section.rows.length === 1}
                onClick={() => rows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-4 text-bad" aria-hidden />
              </Button>
            </div>
            <div className={fieldGrid}>
              <FormField
                label={t("settings:documents.editor.details.heading")}
                hint={t("settings:documents.editor.details.headingHint")}
              >
                {(p) => (
                  <input
                    {...p}
                    className={inputClass}
                    value={r.heading}
                    maxLength={120}
                    onChange={(e) => {
                      const heading = e.target.value;
                      row(i, (x) => ({ ...x, heading }));
                    }}
                  />
                )}
              </FormField>
              <NumberField
                label={t("settings:documents.editor.details.valueSize")}
                value={r.valueSize}
                min={4}
                max={72}
                onChange={(v) => v != null && row(i, (x) => ({ ...x, valueSize: v }))}
              />
              <NumberField
                label={t("settings:documents.editor.details.spaceBelow")}
                value={r.spaceBelow}
                min={0}
                max={100}
                onChange={(v) => v != null && row(i, (x) => ({ ...x, spaceBelow: v }))}
              />
            </div>
            {r.fields.map((f, k) => {
              const m = k + 1;
              const fields = (fn: (fs: Row["fields"]) => Row["fields"]) =>
                row(i, (x) => ({ ...x, fields: fn(x.fields) }));
              return (
                <div key={k} className="grid gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <FormField label={t("settings:documents.editor.details.label", { n: m })}>
                      {(p) => (
                        <input
                          {...p}
                          className={inputClass}
                          value={f.label}
                          maxLength={120}
                          onChange={(e) => {
                            const label = e.target.value;
                            fields((fs) => fs.map((x, j) => (j === k ? { ...x, label } : x)));
                          }}
                        />
                      )}
                    </FormField>
                    <Button
                      variant="ghost"
                      aria-label={t("settings:documents.editor.details.fieldRemove", { n: m })}
                      disabled={r.fields.length === 1}
                      onClick={() => fields((fs) => fs.filter((_, j) => j !== k))}
                    >
                      <Trash2 className="size-4 text-bad" aria-hidden />
                    </Button>
                  </div>
                  <LazyRichInlineEditor
                    value={f.value}
                    variables={DOCUMENT_TYPES[type].variables}
                    label={t("settings:documents.editor.details.value", { n: m })}
                    onChange={(value) =>
                      fields((fs) => fs.map((x, j) => (j === k ? { ...x, value } : x)))
                    }
                  />
                </div>
              );
            })}
            {r.fields.length < 4 && (
              <Button
                className="justify-self-start"
                onClick={() =>
                  row(i, (x) => ({ ...x, fields: [...x.fields, { label: "", value: [] }] }))
                }
              >
                <Plus className="size-4" aria-hidden />
                {t("settings:documents.editor.details.fieldAdd")}
              </Button>
            )}
          </fieldset>
        );
      })}
      {section.rows.length < 10 && (
        <Button
          className="justify-self-start"
          onClick={() =>
            rows((rs) => [
              ...rs,
              { heading: "", fields: [{ label: "", value: [] }], valueSize: 10.5, spaceBelow: 0 },
            ])
          }
        >
          <Plus className="size-4" aria-hidden />
          {t("settings:documents.editor.details.rowAdd")}
        </Button>
      )}
    </>
  );
}

function Image({
  section,
  onChange,
}: {
  section: DocumentSectionOf<"image">;
  onChange: Change<DocumentSectionOf<"image">>;
}) {
  const { t } = useTranslation();
  const size = section.size;
  return (
    <div className={fieldGrid}>
      <SelectField
        label={t("settings:documents.editor.image.size")}
        hint={t("settings:documents.editor.image.sizeHint")}
        value={size ? size.by : "auto"}
        options={[
          { value: "auto", label: t("settings:documents.editor.image.auto") },
          { value: "width", label: t("settings:documents.editor.image.byWidth") },
          { value: "height", label: t("settings:documents.editor.image.byHeight") },
        ]}
        onChange={(by) =>
          onChange((s) => ({
            ...s,
            size: by === "auto" ? null : { by, mm: s.size?.mm ?? (by === "width" ? 40 : 15) },
          }))
        }
      />
      {size && (
        <NumberField
          label={t("settings:documents.editor.image.mm")}
          value={size.mm}
          min={5}
          max={150}
          onChange={(mm) =>
            mm != null && onChange((s) => ({ ...s, size: s.size && { ...s.size, mm } }))
          }
        />
      )}
      <SelectField
        label={t("settings:documents.editor.image.align")}
        value={section.align}
        options={ALIGN.map((a) => ({ value: a, label: t(ALIGN_LABELS[a]) }))}
        onChange={(align) => onChange((s) => ({ ...s, align }))}
      />
      <p className="text-muted sm:col-span-2">{t("settings:documents.editor.image.logoHint")}</p>
    </div>
  );
}

/** What every section has: its spacing, keep together, hide when empty, and its zone. */
function Common({
  section,
  zone,
  onChange,
  onMoveTo,
}: {
  section: DocumentSection;
  zone: DocumentZone;
  onChange: Change<DocumentSection>;
  onMoveTo: (zone: DocumentZone) => void;
}) {
  const { t } = useTranslation();
  const zones = zonesFor(section.type);
  return (
    <fieldset className="grid gap-3 border-t border-border pt-4">
      <legend className="sr-only">{t("settings:documents.editor.common.title")}</legend>
      <div className={fieldGrid}>
        <NumberField
          label={t("settings:documents.editor.common.spaceAbove")}
          value={section.spaceAbove}
          min={0}
          max={200}
          onChange={(v) => v != null && onChange((s) => ({ ...s, spaceAbove: v }))}
        />
        <NumberField
          label={t("settings:documents.editor.common.spaceBelow")}
          value={section.spaceBelow}
          min={0}
          max={200}
          onChange={(v) => v != null && onChange((s) => ({ ...s, spaceBelow: v }))}
        />
        {zones.length > 1 && (
          <SelectField
            label={t("settings:documents.editor.common.zone")}
            hint={t("settings:documents.editor.common.zoneHint")}
            value={zone}
            options={zones.map((z) => ({ value: z, label: t(ZONE_LABELS[z]) }))}
            onChange={onMoveTo}
          />
        )}
      </div>
      <div className="grid gap-1">
        <Switch
          label={t("settings:documents.editor.common.keepTogether")}
          checked={section.keepTogether}
          onChange={(e) => {
            const keepTogether = e.target.checked;
            onChange((s) => ({ ...s, keepTogether }));
          }}
        />
        <Switch
          label={t("settings:documents.editor.common.hideWhenEmpty")}
          checked={section.hideWhenEmpty}
          onChange={(e) => {
            const hideWhenEmpty = e.target.checked;
            onChange((s) => ({ ...s, hideWhenEmpty }));
          }}
        />
        <p className="text-muted">{t("settings:documents.editor.common.hideWhenEmptyHint")}</p>
      </div>
    </fieldset>
  );
}

export function SectionSettings({
  section,
  zone,
  type,
  onChange,
  onMoveTo,
}: {
  section: DocumentSection;
  zone: DocumentZone;
  type: DocumentTemplateType;
  onChange: (fn: (s: DocumentSection) => DocumentSection) => void;
  onMoveTo: (zone: DocumentZone) => void;
}) {
  const { t } = useTranslation();
  const name = t(SECTION_LABELS[section.type]);
  // Each type's form gets a change function typed for it; the section keeps its type.
  const as = <T extends DocumentSection["type"]>() =>
    onChange as unknown as Change<DocumentSectionOf<T>>;
  let own: ReactNode = null;
  switch (section.type) {
    case "text":
      own = (
        <>
          <Rich
            section={section}
            type={type}
            label={t("settings:documents.editor.text.content", { name })}
            onChange={as<"text">()}
          />
          <TextStyle section={section} onChange={as<"text">()} />
        </>
      );
      break;
    case "envelopeWindow":
      own = (
        <>
          <p className="text-muted">{t("settings:documents.editor.window.hint")}</p>
          <Rich
            section={section}
            type={type}
            label={t("settings:documents.editor.text.content", { name })}
            onChange={as<"envelopeWindow">()}
          />
          <TextStyle section={section} onChange={as<"envelopeWindow">()} />
        </>
      );
      break;
    case "columns":
      own = (
        <>
          <Columns section={section} type={type} onChange={as<"columns">()} />
          <TextStyle section={section} onChange={as<"columns">()} />
        </>
      );
      break;
    case "details":
      own = <Rows section={section} type={type} onChange={as<"details">()} />;
      break;
    case "image":
      own = <Image section={section} onChange={as<"image">()} />;
      break;
    case "spacer":
      own = (
        <NumberField
          label={t("settings:documents.editor.spacer.height")}
          value={section.height}
          min={0}
          max={300}
          onChange={(height) => height != null && as<"spacer">()((s) => ({ ...s, height }))}
        />
      );
      break;
    case "divider":
      own = (
        <div className={fieldGrid}>
          <ColorField
            label={t("settings:documents.editor.divider.color")}
            value={section.color}
            onChange={(color) => color && as<"divider">()((s) => ({ ...s, color }))}
          />
          <NumberField
            label={t("settings:documents.editor.divider.thickness")}
            value={section.thickness}
            min={0.1}
            max={5}
            step={0.1}
            onChange={(thickness) =>
              thickness != null && as<"divider">()((s) => ({ ...s, thickness }))
            }
          />
        </div>
      );
      break;
    case "linesTable":
      own = <p className="text-muted">{t("settings:documents.editor.lines.hint")}</p>;
      break;
    case "totals":
      own = <p className="text-muted">{t("settings:documents.editor.totals.hint")}</p>;
      break;
    case "pageBreak":
      own = <p className="text-muted">{t("settings:documents.editor.pageBreak.hint")}</p>;
      break;
  }
  return (
    <Panel title={name}>
      {own}
      <Common section={section} zone={zone} onChange={onChange} onMoveTo={onMoveTo} />
    </Panel>
  );
}
