import {
  addableSections,
  canDuplicate,
  canRemove,
  DOCUMENT_ZONES,
  type DocumentContent,
  type DocumentSection,
  type DocumentSectionType,
  type DocumentTemplateType,
  type DocumentZone,
  richPlainText,
} from "@3d-maker-suite/core";
import {
  Accessibility,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { ArrowDown, ArrowUp, Copy, FileText, GripVertical, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import { Menu } from "../../../components/Menu.tsx";
import { cx } from "../../../lib/cx.ts";
import { SECTION_LABELS, ZONE_LABELS } from "./labels.ts";

/**
 * The template's sections by zone (6.5.0 Step 8): **Page** first, then the header, body and
 * footer, each with **Add section**. A section moves within its zone by its handle (pointer, or
 * the keyboard: Space, the arrows, Space) or with its up and down buttons.
 */

export type Selection = "page" | string;

export interface SectionListActions {
  add: (zone: DocumentZone, type: DocumentSectionType) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  move: (id: string, to: number) => void;
}

const ACTION = "size-10 shrink-0 px-0";

/** The section's type, and the start of its text when it has some: "Text · Quote 2026/001". */
export function useSectionName() {
  const { t } = useTranslation();
  return (s: DocumentSection) => t(SECTION_LABELS[s.type]);
}

function summary(s: DocumentSection) {
  const text =
    s.type === "text" || s.type === "envelopeWindow"
      ? richPlainText(s.content)
      : s.type === "columns"
        ? s.columns.map((c) => richPlainText(c.content)).join(" · ")
        : s.type === "details"
          ? s.rows
              .flatMap((r) => [r.heading, ...r.fields.map((f) => f.label)])
              .filter((x) => x.trim())
              .join(" · ")
          : "";
  return text.replace(/\s+/g, " ").trim().slice(0, 60);
}

function SectionRow({
  section,
  index,
  count,
  zone,
  selected,
  onSelect,
  actions,
}: {
  section: DocumentSection;
  index: number;
  count: number;
  zone: DocumentZone;
  selected: boolean;
  onSelect: () => void;
  actions: SectionListActions;
}) {
  const { t } = useTranslation();
  const name = useSectionName()(section);
  const sortable = useSortable({ id: section.id, index, group: zone });
  const about = summary(section);
  return (
    <li
      ref={sortable.ref}
      data-section={section.id}
      className={cx(
        "flex items-center gap-1 rounded-md border bg-surface py-1 pr-1 pl-0.5",
        selected ? "border-accent bg-accent-soft" : "border-border",
        sortable.isDragging && "opacity-60 shadow-lg",
      )}
    >
      <button
        ref={sortable.handleRef}
        type="button"
        className="grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-sm text-muted hover:bg-surface-2"
        aria-label={t("settings:documents.editor.list.drag", { name })}
        title={t("settings:documents.editor.list.dragHint")}
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        className="grid min-h-10 min-w-0 flex-1 rounded-sm px-1 text-left"
        aria-pressed={selected}
        onClick={onSelect}
      >
        <span className="truncate font-medium">{name}</span>
        {about && <span className="truncate text-sm text-muted">{about}</span>}
      </button>
      <Button
        variant="ghost"
        className={ACTION}
        aria-label={t("settings:documents.editor.list.moveUp", { name })}
        title={t("settings:documents.editor.list.up")}
        disabled={index === 0}
        onClick={() => actions.move(section.id, index - 1)}
      >
        <ArrowUp className="size-5" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        className={ACTION}
        aria-label={t("settings:documents.editor.list.moveDown", { name })}
        title={t("settings:documents.editor.list.down")}
        disabled={index === count - 1}
        onClick={() => actions.move(section.id, index + 1)}
      >
        <ArrowDown className="size-5" aria-hidden />
      </Button>
      {/* An empty slot keeps every row's buttons in the same columns. */}
      {canDuplicate(section) ? (
        <Button
          variant="ghost"
          className={ACTION}
          aria-label={t("settings:documents.editor.list.duplicate", { name })}
          title={t("settings:documents.editor.list.copy")}
          onClick={() => actions.duplicate(section.id)}
        >
          <Copy className="size-5" aria-hidden />
        </Button>
      ) : (
        <span className="size-10 shrink-0" />
      )}
      {canRemove(section) ? (
        <Button
          variant="ghost"
          className={ACTION}
          aria-label={t("settings:documents.editor.list.remove", { name })}
          title={t("settings:documents.editor.list.delete")}
          onClick={() => actions.remove(section.id)}
        >
          <Trash2 className="size-5 text-bad" aria-hidden />
        </Button>
      ) : (
        <span className="size-10 shrink-0" />
      )}
    </li>
  );
}

function Zone({
  zone,
  type,
  content,
  selected,
  onSelect,
  actions,
}: {
  zone: DocumentZone;
  type: DocumentTemplateType;
  content: DocumentContent;
  selected: Selection;
  onSelect: (s: Selection) => void;
  actions: SectionListActions;
}) {
  const { t } = useTranslation();
  const nameOf = useSectionName();
  const sections = content[zone].sections;
  const named = (id: unknown) => {
    const s = sections.find((x) => x.id === id);
    return s ? nameOf(s) : "";
  };
  const addable = addableSections(type, zone, content);
  const zoneName = t(ZONE_LABELS[zone]);
  return (
    <section aria-label={zoneName} className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">{zoneName}</h3>
        {addable.length > 0 && (
          <Menu
            label={t("settings:documents.editor.list.addTo", { zone: zoneName })}
            triggerClass="h-8 gap-1 px-2 text-sm font-medium"
            trigger={
              <>
                <Plus className="size-4" aria-hidden />
                {t("settings:documents.editor.list.add")}
              </>
            }
          >
            {addable.map((x) => (
              <button
                key={x}
                type="button"
                className="rounded-sm px-3 py-2 text-left hover:bg-surface-2"
                onClick={() => actions.add(zone, x)}
              >
                {t(SECTION_LABELS[x])}
              </button>
            ))}
          </Menu>
        )}
      </div>
      {sections.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted">
          {t("settings:documents.editor.list.empty")}
        </p>
      ) : (
        <DragDropProvider
          plugins={(defaults) => [
            ...defaults,
            Accessibility.configure({
              screenReaderInstructions: {
                draggable: t("settings:documents.editor.drag.instructions"),
              },
              announcements: {
                dragstart: ({ operation: { source } }: DragStartEvent) =>
                  source
                    ? t("settings:documents.editor.drag.start", { name: named(source.id) })
                    : undefined,
                dragover: ({ operation: { source } }: DragOverEvent) =>
                  source && isSortable(source)
                    ? t("settings:documents.editor.drag.over", {
                        name: named(source.id),
                        position: source.index + 1,
                        count: sections.length,
                      })
                    : undefined,
                dragend: ({ operation: { source }, canceled }: DragEndEvent) =>
                  !source
                    ? undefined
                    : canceled
                      ? t("settings:documents.editor.drag.canceled", { name: named(source.id) })
                      : t("settings:documents.editor.drag.end", {
                          name: named(source.id),
                          position: isSortable(source) ? source.index + 1 : 0,
                          count: sections.length,
                        }),
              },
            }),
          ]}
          onDragEnd={({ operation: { source }, canceled }) => {
            if (canceled || !source || !isSortable(source)) return;
            if (source.index !== source.initialIndex) actions.move(String(source.id), source.index);
          }}
        >
          <ul className="grid gap-1.5">
            {sections.map((s, i) => (
              <SectionRow
                key={s.id}
                section={s}
                index={i}
                count={sections.length}
                zone={zone}
                selected={selected === s.id}
                onSelect={() => onSelect(s.id)}
                actions={actions}
              />
            ))}
          </ul>
        </DragDropProvider>
      )}
    </section>
  );
}

export function SectionList({
  type,
  content,
  selected,
  onSelect,
  actions,
}: {
  type: DocumentTemplateType;
  content: DocumentContent;
  selected: Selection;
  onSelect: (s: Selection) => void;
  actions: SectionListActions;
}) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t("settings:documents.editor.list.title")}
      className="grid content-start gap-4"
    >
      <button
        type="button"
        aria-pressed={selected === "page"}
        onClick={() => onSelect("page")}
        className={cx(
          "flex min-h-10 items-center gap-2 rounded-md border px-3 text-left font-medium",
          selected === "page" ? "border-accent bg-accent-soft" : "border-border bg-surface",
        )}
      >
        <FileText className="size-4 text-muted" aria-hidden />
        {t("settings:documents.editor.page.title")}
      </button>
      {DOCUMENT_ZONES.map((zone) => (
        <Zone
          key={zone}
          zone={zone}
          type={type}
          content={content}
          selected={selected}
          onSelect={onSelect}
          actions={actions}
        />
      ))}
    </nav>
  );
}
