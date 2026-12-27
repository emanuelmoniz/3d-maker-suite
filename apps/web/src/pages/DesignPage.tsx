import { DOCUMENT_TYPES, type RichDoc } from "@3d-maker-suite/core";
import { Pencil, Printer } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "../components/Badge.tsx";
import { Button } from "../components/Button.tsx";
import { Combobox, type ComboOption } from "../components/Combobox.tsx";
import { ConfirmDialog } from "../components/ConfirmDialog.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { type DateRange, DateRangePicker } from "../components/DateRangePicker.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { FormField, inputClass } from "../components/FormField.tsx";
import { IconButton } from "../components/IconButton.tsx";
import { Input } from "../components/Input.tsx";
import { Menu } from "../components/Menu.tsx";
import { Notice } from "../components/Notice.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { LazyRichTextEditor } from "../components/richText/index.tsx";
import { StatCard } from "../components/StatCard.tsx";
import { Switch } from "../components/Switch.tsx";
import { TagChip } from "../components/TagList.tsx";
import { Textarea } from "../components/Textarea.tsx";
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatEnergy,
  formatWeight,
} from "../lib/format.ts";
import { ACCENTS, useTheme } from "../lib/theme.ts";

type Row = {
  id: string;
  name: string;
  state: "working" | "maintenance" | "inoperative";
  seconds: number;
  last: string;
  grams: number;
};

const ROWS: Row[] = [
  {
    id: "1",
    name: "Bambu X1C",
    state: "working",
    seconds: 412_800,
    last: "2026-10-06",
    grams: 18_420,
  },
  {
    id: "2",
    name: "Prusa MK4S",
    state: "maintenance",
    seconds: 190_200,
    last: "2026-09-28",
    grams: 7_900,
  },
  {
    id: "3",
    name: "Ender 3 V2",
    state: "inoperative",
    seconds: 85_500,
    last: "2026-07-14",
    grams: 3_150,
  },
];

const STATE = {
  working: { dot: "bg-ok", label: "design:states.working" },
  maintenance: { dot: "bg-warn", label: "design:states.maintenance" },
  inoperative: { dot: "bg-bad", label: "design:states.inoperative" },
};

const TAG_SAMPLES = [
  { id: "light", color: "#facc15", label: "design:tags.light" },
  { id: "middle", color: "#3b82f6", label: "design:tags.middle" },
  { id: "dark", color: "#7c3aed", label: "design:tags.dark" },
];

const ACCENT_LABEL = {
  teal: "design:accents.teal",
  blue: "design:accents.blue",
  violet: "design:accents.violet",
  rose: "design:accents.rose",
  amber: "design:accents.amber",
};

// design-ok: a swatch's background is the accent hue itself; no token utility takes it.
const ACCENT_SWATCH = { background: "oklch(0.6 0.12 var(--hue))" };

/** Every colour token, with its full class name written out so Tailwind sees it. */
const TOKENS = [
  { name: "bg", cls: "bg-bg" },
  { name: "surface", cls: "bg-surface" },
  { name: "surface-2", cls: "bg-surface-2" },
  { name: "border", cls: "bg-border" },
  { name: "border-strong", cls: "bg-border-strong" },
  { name: "fg", cls: "bg-fg" },
  { name: "muted", cls: "bg-muted" },
  { name: "accent", cls: "bg-accent" },
  { name: "accent-fg", cls: "bg-accent-fg" },
  { name: "accent-soft", cls: "bg-accent-soft" },
  { name: "ok", cls: "bg-ok" },
  { name: "warn", cls: "bg-warn" },
  { name: "bad", cls: "bg-bad" },
  { name: "bad-fg", cls: "bg-bad-fg" },
];

/** Every type style, with its sample text's key. */
const TYPE = [
  {
    name: "page-title",
    cls: "text-xl font-semibold tracking-tight",
    sample: "design:samples.pageTitle",
  },
  {
    name: "stat-value",
    cls: "text-2xl font-semibold tracking-tight",
    sample: "design:samples.statValue",
  },
  { name: "subpage-title", cls: "text-lg font-semibold", sample: "design:samples.subpageTitle" },
  { name: "section-title", cls: "text-base font-semibold", sample: "design:samples.sectionTitle" },
  { name: "body", cls: "text-sm", sample: "design:samples.body" },
  { name: "label", cls: "font-medium", sample: "design:samples.label" },
  { name: "small", cls: "text-xs", sample: "design:samples.small" },
];

const FILAMENTS: ComboOption[] = [
  { value: "pla", label: "PLA" },
  { value: "petg", label: "PETG" },
  { value: "abs", label: "ABS" },
];

/** A short quote text for the rich-text editor's sample. */
const SAMPLE_RICH: RichDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Quote" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Hello " },
        { type: "variable", attrs: { name: "client.name" } },
        { type: "text", text: ", here is quote " },
        { type: "variable", attrs: { name: "quote.number" }, marks: [{ type: "bold" }] },
        { type: "text", text: "." },
      ],
    },
  ],
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function DesignPage() {
  const { t } = useTranslation();
  const { accent, setAccent } = useTheme();
  const [range, setRange] = useState<DateRange>({});
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState("");
  const [rich, setRich] = useState<RichDoc>(SAMPLE_RICH);
  const [filament, setFilament] = useState("pla");
  // The tag samples' **x** takes one off, as a form does.
  const [hiddenTags, setHiddenTags] = useState<string[]>([]);

  return (
    <>
      <PageHeader
        title={t("design:title")}
        hint={t("design:description")}
        actions={
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">{t("design:accent")}</legend>
            {ACCENTS.map((a) => (
              /* design-ok: a swatch that picks the accent color */
              <button
                key={a}
                type="button"
                aria-pressed={accent === a}
                aria-label={t(ACCENT_LABEL[a])}
                title={t(ACCENT_LABEL[a])}
                onClick={() => setAccent(a)}
                data-accent={a}
                style={ACCENT_SWATCH}
                className="size-6 rounded-full ring-offset-2 ring-offset-bg aria-pressed:ring-2 aria-pressed:ring-fg"
              />
            ))}
          </fieldset>
        }
      />

      <Section title={t("design:sections.colors")}>
        <div className="grid grid-cols-7 gap-3">
          {TOKENS.map((tok) => (
            <div key={tok.name} className="flex flex-col items-center gap-1">
              <div className={`size-10 rounded-md border border-border ${tok.cls}`} />
              <span className="text-xs text-muted">{tok.name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title={t("design:sections.type")}>
        <div className="flex flex-col gap-2">
          {TYPE.map((row) => (
            <div key={row.name} className="flex items-baseline gap-4">
              <span className="w-32 shrink-0 text-xs text-muted">{row.name}</span>
              <span className={row.cls}>{t(row.sample)}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title={t("design:sections.buttons")}>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">{t("design:samples.primary")}</Button>
          <Button variant="secondary">{t("design:samples.secondary")}</Button>
          <Button variant="ghost">{t("design:samples.ghost")}</Button>
          <Button variant="danger">{t("design:samples.danger")}</Button>
          <Button busy>{t("design:samples.busy")}</Button>
          <Button disabled>{t("design:samples.disabled")}</Button>
          <Menu label={t("design:menu.open")} text={t("design:menu.open")}>
            <Button variant="ghost" className="justify-start">
              {t("design:menu.first")}
            </Button>
            <Button variant="ghost" className="justify-start">
              {t("design:menu.second")}
            </Button>
          </Menu>
          <IconButton label={t("design:samples.edit")}>
            <Pencil aria-hidden />
          </IconButton>
          <IconButton label={t("design:samples.edit")} variant="secondary">
            <Pencil aria-hidden />
          </IconButton>
          <IconButton label={t("design:samples.busy")} busy>
            <Pencil aria-hidden />
          </IconButton>
        </div>
      </Section>

      <Section title={t("design:sections.fields")}>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField label={t("design:samples.fieldName")} hint={t("design:samples.fieldHint")}>
            {(p) => <Input {...p} />}
          </FormField>
          <FormField label={t("design:samples.fieldWeight")} error={t("design:samples.fieldError")}>
            {(p) => <Input {...p} defaultValue="0" />}
          </FormField>
          <FormField label={t("design:samples.fieldName")}>{(p) => <Textarea {...p} />}</FormField>
          <FormField label={t("design:samples.notes")}>
            {(p) => <Textarea {...p} size="lg" />}
          </FormField>
          <FormField label={t("design:samples.label")}>
            {(p) => <Combobox {...p} options={FILAMENTS} value={filament} onChange={setFilament} />}
          </FormField>
          <Switch label={t("design:samples.sectionTitle")} />
        </div>
      </Section>

      <Section title={t("design:sections.badges")}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Badge>{t("design:samples.badgeNeutral")}</Badge>
            <Badge tone="accent">{t("design:samples.badgeAccent")}</Badge>
            <Badge tone="ok">{t("design:samples.badgeOk")}</Badge>
            <Badge tone="warn">{t("design:samples.badgeWarn")}</Badge>
            <Badge tone="bad">{t("design:samples.badgeBad")}</Badge>
            <Badge tone="outline">{t("design:samples.badgeOutline")}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {TAG_SAMPLES.filter((s) => !hiddenTags.includes(s.id)).map((s) => (
              <TagChip
                key={s.id}
                tag={{
                  id: s.id,
                  name: t(s.label),
                  color: s.color,
                  entityTypes: ["project"],
                  createdAt: "",
                  updatedAt: "",
                }}
                onRemove={() => setHiddenTags((xs) => [...xs, s.id])}
              />
            ))}
          </div>
          <Notice>{t("design:samples.noticeInfo")}</Notice>
          <Notice tone="warn">{t("design:samples.noticeWarn")}</Notice>
          <Notice tone="bad">{t("design:samples.noticeBad")}</Notice>
        </div>
      </Section>

      <Section title={t("design:sections.shapes")}>
        <div className="flex flex-wrap items-end gap-6">
          {(
            [
              { name: "rounded-md", cls: "size-16 rounded-md" },
              { name: "rounded-lg", cls: "size-16 rounded-lg" },
              { name: "rounded-full", cls: "size-16 rounded-full" },
            ] as const
          ).map((s) => (
            <div key={s.name} className="flex flex-col items-center gap-1">
              <div className={`border border-border bg-surface ${s.cls}`} />
              <span className="text-xs text-muted">{s.name}</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1">
            <div className="rounded-lg border border-border bg-surface px-4 py-3 shadow-lg" />
            <span className="text-xs text-muted">shadow-lg</span>
          </div>
        </div>
      </Section>

      <Section title={t("design:sections.stats")}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label={t("design:stats.hours")} value={formatDuration(688_500)} />
          <StatCard label={t("design:stats.filament")} value={formatWeight(29_470)} />
          <StatCard label={t("design:stats.energy")} value={formatEnergy(86.4)} />
          <StatCard label={t("design:stats.cost")} value={formatCurrency(142.8)} />
        </div>
      </Section>

      <Section title={t("design:sections.table")}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <DateRangePicker value={range} onChange={setRange} />
        </div>
        <DataTable
          label={t("design:table.label")}
          rows={ROWS}
          rowKey={(r) => r.id}
          columns={[
            {
              id: "name",
              header: t("design:table.printer"),
              cell: (r) => r.name,
              sortValue: (r) => r.name,
            },
            {
              id: "state",
              header: t("design:table.state"),
              cell: (r) => (
                <span className="inline-flex items-center gap-2">
                  <span className={`size-2 rounded-full ${STATE[r.state].dot}`} aria-hidden />
                  {t(STATE[r.state].label)}
                </span>
              ),
            },
            {
              id: "hours",
              header: t("design:table.hours"),
              numeric: true,
              cell: (r) => formatDuration(r.seconds),
              sortValue: (r) => r.seconds,
            },
            {
              id: "filament",
              header: t("design:table.filament"),
              numeric: true,
              cell: (r) => formatWeight(r.grams),
              sortValue: (r) => r.grams,
            },
            {
              id: "last",
              header: t("design:table.lastPrint"),
              numeric: true,
              cell: (r) => formatDate(r.last),
              sortValue: (r) => r.last,
            },
          ]}
        />
      </Section>

      <div className="grid gap-8 md:grid-cols-2">
        <Section title={t("design:sections.form")}>
          <div className="flex flex-col gap-4">
            <FormField label={t("design:form.name")} hint={t("design:form.nameHint")}>
              {(p) => <input {...p} className={inputClass} />}
            </FormField>
            <FormField label={t("design:form.name")} error={t("design:form.nameError")}>
              {(p) => (
                <input
                  {...p}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              )}
            </FormField>
          </div>
        </Section>

        <Section title={t("design:sections.dialog")}>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            {t("design:confirm.open")}
          </Button>
          <ConfirmDialog
            open={confirm}
            destructive
            title={t("design:confirm.title")}
            description={t("design:confirm.body")}
            confirmLabel={t("design:confirm.action")}
            onConfirm={() => setConfirm(false)}
            onCancel={() => setConfirm(false)}
          />
        </Section>
      </div>

      <Section title={t("design:sections.empty")}>
        <EmptyState
          icon={Printer}
          title={t("design:empty.title")}
          description={t("design:empty.body")}
          action={<Button variant="primary">{t("design:empty.action")}</Button>}
        />
      </Section>

      <Section title={t("design:sections.richText")}>
        <LazyRichTextEditor
          value={rich}
          onChange={setRich}
          variables={DOCUMENT_TYPES.quote.variables}
          label={t("design:richText.label")}
        />
      </Section>
    </>
  );
}
