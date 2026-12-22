import {
  addSection,
  BUILT_IN_DOCUMENT_TEMPLATES,
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentContent,
  type DocumentTemplateInput,
  type DocumentTemplateRow,
  type DocumentTemplateType,
  type DocumentZone,
  documentTemplateSchema,
  duplicateSection,
  emptyDocumentContent,
  findSection,
  isBuiltInTemplate,
  type LayoutWarning,
  layoutWarnings,
  moveSection,
  moveToZone,
  removeSection,
  type SectionPlacement,
} from "@3d-maker-suite/core";
import { useNavigate, useParams, useRouterState, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ItemMissing } from "../../../components/ItemMissing.tsx";
import { Notice } from "../../../components/Notice.tsx";
import { PageHeader } from "../../../components/PageHeader.tsx";
import { SaveBar } from "../../../components/SaveBar.tsx";
import { documentLabels, useDocumentPreview } from "../../../lib/cost.ts";
import { cx } from "../../../lib/cx.ts";
import { same } from "../../../lib/same.ts";
import { useDocumentTemplateActions, useDocumentTemplates } from "../../../lib/templates.ts";
import { previewSample, SECTION_LABELS } from "./labels.ts";
import { PageSettings } from "./PageSettings.tsx";
import { SectionList, type Selection, sectionSummary } from "./SectionList.tsx";
import { SectionSettings } from "./SectionSettings.tsx";
import { TemplatePreview } from "./TemplatePreview.tsx";

/**
 * The template editor (6.5.0 Step 8, ADR-0026): `/settings/documents/new` and `/$id`. The section
 * list, the selected section's settings (or the page's) and the live preview, side by side on a
 * wide screen and stacked with an Edit / Preview switch on a phone. One Save stores it all.
 */

export type StartFrom = "builtIn" | "empty";

/** The previewed template, a moment after the last edit: a PDF per key press would be too many. */
function useSettled<T>(value: T, ms = 500) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** What the server keeps (id, default, dates) isn't part of an edit (6.5.0 Step 2). */
function toDraft(row: DocumentTemplateRow): DocumentTemplateInput {
  const { id: _i, isDefault: _d, builtIn: _b, createdAt: _c, updatedAt: _u, ...rest } = row;
  return rest;
}

/** A new template: a copy of its type's built-in, or only what its layout needs. */
export function newDraft(type: DocumentTemplateType, start: StartFrom): DocumentTemplateInput {
  const built = BUILT_IN_DOCUMENT_TEMPLATES.en.find((x) => x.type === type);
  if (!built) throw new Error(`No built-in template of type ${type}`);
  const { id: _i, isDefault: _d, ...rest } = structuredClone(built);
  return {
    ...rest,
    name: "",
    content: start === "empty" ? emptyDocumentContent(type, built.layout) : rest.content,
  };
}

const MM_PER_PT = 25.4 / 72;
const PAPER_WIDTH_MM = { A4: 210, LETTER: 215.9 } as const;
const tenth = (n: number) => Math.round(n * 10) / 10;

/** Where a check of the whole template says the problem is: a section, or the page. */
function problemAt(path: readonly PropertyKey[], content: DocumentContent): Selection {
  if (path[0] !== "content") return "page";
  const zone = path[1];
  if ((zone === "header" || zone === "body" || zone === "footer") && path[2] === "sections") {
    const s = content[zone].sections[Number(path[3])];
    if (s) return s.id;
  }
  return "page";
}

function Editor({ row, start }: { row: DocumentTemplateRow | null; start: StartFrom }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const actions = useDocumentTemplateActions();
  const { type: wanted } = useSearch({ strict: false }) as { type?: string };
  const newType = DOCUMENT_TEMPLATE_TYPES.find((x) => x === wanted) ?? "quote";
  // A saved template's draft follows what is stored, so a save leaves nothing unsaved.
  const stored = useMemo(
    () => (row ? toDraft(row) : newDraft(newType, start)),
    [row, newType, start],
  );
  const [draft, setDraft] = useState(stored);
  const [makeDefault, setMakeDefault] = useState(false);
  const [selected, setSelected] = useState<Selection>("page");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [problem, setProblem] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);
  // A new template, once created, opens at its own address: the editor starts again there and
  // says it was saved.
  const justCreated = useRouterState({
    select: (s) => (s.location.state as { createdTemplate?: string }).createdTemplate,
  });
  const [saved, setSaved] = useState(!!row && justCreated === row.id);
  // As the server would keep it: no unset keys, any key order.
  const plain = (x: object) => JSON.parse(JSON.stringify(x)) as object;
  const dirty = makeDefault || !same(plain(draft), plain(stored));
  const builtIn = !!row && isBuiltInTemplate(row.id);
  const save = row ? actions.patch : actions.create;
  const busy = save.isPending || actions.makeDefault.isPending;

  const place = selected === "page" ? null : findSection(draft.content, selected);
  // A removed section's settings close: the page's show.
  const current: Selection = place ? selected : "page";
  const nameOf = (s: { type: keyof typeof SECTION_LABELS }) => t(SECTION_LABELS[s.type]);

  const change = (fn: (d: DocumentTemplateInput) => DocumentTemplateInput) => {
    setSaved(false);
    setProblem(null);
    setDraft(fn);
  };
  const content = (fn: (c: DocumentContent) => DocumentContent) =>
    change((d) => ({ ...d, content: fn(d.content) }));

  // The preview: only a template the server takes, a moment after the last change.
  const settled = useSettled(draft);
  const name = draft.name.trim() || t("settings:documents.editor.untitled");
  const candidate = {
    ...settled,
    name: settled.name.trim() || "-",
    id: "preview",
    isDefault: false,
  };
  const checked = documentTemplateSchema.safeParse(candidate);
  const preview = useDocumentPreview(
    checked.success
      ? { template: checked.data, labels: documentLabels(t), sample: previewSample(t) }
      : null,
  );

  // The first page's warnings (6.5.0 Step 10): sections over each other or over the window, or past
  // the page's edge; only those still in the draft.
  const windowSection =
    draft.content.header.sections.find((s) => s.type === "envelopeWindow")?.id ?? null;
  const warnings = preview.data
    ? layoutWarnings(
        preview.data.boxes,
        preview.data.page,
        preview.data.window,
        windowSection,
      ).filter((w) =>
        (w.kind === "overlap" ? w.sections : [w.section]).every((id) =>
          findSection(draft.content, id),
        ),
      )
    : [];
  const flagged = new Set(
    warnings.flatMap((w) => (w.kind === "overlap" ? w.sections : [w.section])),
  );
  const titleOf = (id: string) => {
    const at = findSection(draft.content, id);
    if (!at) return id;
    const about = sectionSummary(at.section);
    const name = nameOf(at.section);
    return about ? t("settings:documents.editor.warnings.named", { name, about }) : name;
  };
  const warningText = (w: LayoutWarning) =>
    w.kind === "overlap"
      ? t("settings:documents.editor.warnings.overlap", {
          a: titleOf(w.sections[0]),
          b: titleOf(w.sections[1]),
        })
      : t(
          w.kind === "window"
            ? "settings:documents.editor.warnings.window"
            : "settings:documents.editor.warnings.offPage",
          { name: titleOf(w.section) },
        );

  // Where a section starts when it is placed: where the preview draws it on the first page, else
  // at the top left margin across the page.
  const placeStart = (id: string) => (): SectionPlacement => {
    const m = draft.content.page.margins;
    const box = preview.data?.boxes.find((b) => b.sectionId === id && b.page === 0);
    if (box)
      return {
        x: tenth(box.x * MM_PER_PT),
        y: tenth(box.y * MM_PER_PT),
        width: Math.max(5, tenth(box.width * MM_PER_PT)),
      };
    return {
      x: m.left,
      y: m.top,
      width: Math.max(5, PAPER_WIDTH_MM[draft.format] - m.left - m.right),
    };
  };

  const submit = async () => {
    setSaved(false);
    const trimmed: DocumentTemplateInput = {
      ...draft,
      name: draft.name.trim(),
      content: {
        ...draft.content,
        options: {
          ...draft.content.options,
          genericClient: draft.content.options.genericClient.trim(),
        },
      },
    };
    if (!trimmed.name) {
      setNameMissing(true);
      setSelected("page");
      setView("edit");
      setProblem(t("settings:documents.editor.page.nameMissing"));
      return;
    }
    setNameMissing(false);
    const check = documentTemplateSchema.safeParse({ ...trimmed, id: "check", isDefault: false });
    if (!check.success) {
      const at = problemAt(check.error.issues[0]?.path ?? [], trimmed.content);
      const where = at === "page" ? null : findSection(trimmed.content, at);
      setSelected(at);
      setView("edit");
      setProblem(
        where
          ? t("settings:documents.editor.invalidSection", { name: nameOf(where.section) })
          : t("settings:documents.editor.invalidPage"),
      );
      return;
    }
    try {
      const out = row
        ? await actions.patch.mutateAsync({ id: row.id, ...trimmed })
        : await actions.create.mutateAsync(trimmed);
      if (makeDefault && !out.isDefault) await actions.makeDefault.mutateAsync(out.id);
      setMakeDefault(false);
      setDraft(trimmed);
      setSaved(true);
      if (!row)
        navigate({
          to: "/settings/documents/$id",
          params: { id: out.id },
          replace: true,
          ignoreBlocker: true,
          state: (prev) => ({ ...prev, createdTemplate: out.id }) as never,
        });
    } catch {
      setProblem(t("settings:templateTable.errors.save"));
    }
  };

  const listActions = {
    add: (zone: DocumentZone, type: Parameters<typeof addSection>[2]) => {
      const out = addSection(
        draft.content,
        zone,
        type,
        place?.zone === zone ? selected : undefined,
      );
      content(() => out.content);
      setSelected(out.id);
    },
    duplicate: (id: string) => {
      const out = duplicateSection(draft.content, id);
      if (!out) return;
      content(() => out.content);
      setSelected(out.id);
    },
    remove: (id: string) => content((c) => removeSection(c, id)),
    move: (id: string, to: number) => content((c) => moveSection(c, id, to)),
  };

  const switchClass =
    "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";
  return (
    <>
      <PageHeader
        title={row ? name : t("settings:documents.editor.newTitle")}
        backTo={{ to: "/settings/documents" }}
      />
      <div className="mb-3 flex gap-1 lg:hidden">
        {/* design-ok: a tab-like toggle that switches the phone view */}
        <button
          type="button"
          className={switchClass}
          aria-pressed={view === "edit"}
          onClick={() => setView("edit")}
        >
          {t("settings:documents.editor.edit")}
        </button>
        {/* design-ok: a tab-like toggle that switches the phone view */}
        <button
          type="button"
          className={switchClass}
          aria-pressed={view === "preview"}
          onClick={() => setView("preview")}
        >
          {t("settings:documents.templates.preview")}
        </button>
      </div>
      {/* The sections and their settings side by side, the preview under them at the full width. */}
      <div className="grid gap-6">
        <div
          className={cx(
            "grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]",
            view === "preview" && "hidden lg:grid",
          )}
        >
          <SectionList
            type={draft.type}
            content={draft.content}
            selected={current}
            onSelect={setSelected}
            actions={listActions}
          />
          {place ? (
            <SectionSettings
              key={place.section.id}
              section={place.section}
              zone={place.zone}
              type={draft.type}
              placeStart={placeStart(place.section.id)}
              onChange={(fn) =>
                content((c) => {
                  const at = findSection(c, place.section.id);
                  if (!at) return c;
                  const sections = c[at.zone].sections.map((s, i) => (i === at.index ? fn(s) : s));
                  return { ...c, [at.zone]: { ...c[at.zone], sections } };
                })
              }
              onMoveTo={(zone) => content((c) => moveToZone(c, place.section.id, zone))}
            />
          ) : (
            <PageSettings
              draft={draft}
              builtIn={builtIn}
              isDefault={!!row?.isDefault}
              makeDefault={makeDefault}
              nameMissing={nameMissing && !draft.name.trim()}
              onChange={change}
              onMakeDefault={(on) => {
                setSaved(false);
                setMakeDefault(on);
              }}
            />
          )}
        </div>
        <div className={cx(view === "edit" && "hidden lg:block")}>
          <TemplatePreview
            result={preview.data}
            label={t("settings:documents.templates.previewLabel", { name })}
            busy={preview.isFetching}
            failed={preview.isError}
            invalid={!checked.success}
            selected={place ? place.section.id : null}
            windowSection={windowSection}
            flagged={flagged}
            // On a phone, a section picked in the preview opens its settings.
            onSelect={(id) => {
              setSelected(id);
              setView("edit");
            }}
          >
            {warnings.length > 0 && (
              <Notice tone="warn" role="status" className="grid gap-1">
                <p className="font-medium">{t("settings:documents.editor.warnings.title")}</p>
                <ul className="grid gap-1">
                  {warnings.map((w) => {
                    const id = w.kind === "overlap" ? w.sections[0] : w.section;
                    return (
                      <li key={`${w.kind}:${w.kind === "overlap" ? w.sections.join("|") : id}`}>
                        {/* design-ok: a text-link toggle, not a button shape */}
                        <button
                          type="button"
                          className="text-left hover:underline"
                          onClick={() => {
                            setSelected(id);
                            setView("edit");
                          }}
                        >
                          {warningText(w)}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Notice>
            )}
          </TemplatePreview>
        </div>
      </div>
      <SaveBar
        className="mt-4"
        dirty={dirty}
        busy={busy}
        isNew={!row}
        onSave={() => void submit()}
        status={
          problem ? (
            <span className="text-bad">{problem}</span>
          ) : saved && !dirty ? (
            t("common:saveBar.saved")
          ) : undefined
        }
      />
    </>
  );
}

/** The route's page: the template the address names, or a new one from the start the user chose. */
export default function DocumentTemplatePage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const { start } = useSearch({ strict: false }) as { start?: string };
  const list = useDocumentTemplates();
  const row = id ? list.data?.find((x) => x.id === id) : null;
  return (
    <>
      {list.isError && (
        <p role="alert" className="text-bad">
          {t("settings:loadError")}
        </p>
      )}
      {list.data && row === undefined && <ItemMissing back="/settings/documents" />}
      {(row || (!id && list.data)) && (
        // Re-mounted per template, so the editor starts from what is stored.
        <Editor
          key={row?.id ?? "new"}
          row={row ?? null}
          start={start === "empty" ? "empty" : "builtIn"}
        />
      )}
    </>
  );
}
