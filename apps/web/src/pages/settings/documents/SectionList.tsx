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
  type EmailSection,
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

/** The section's type, and the start of its text when it has some: "Text · Quote 2026/1". */
export function useSectionName() {
  const { t } = useTranslation();
  return (s: DocumentSection) => t(SECTION_LABELS[s.type]);
}

/** The start of a section's text, for its row: a text's, a column's, the labels of details. */
export function sectionSummary(s: DocumentSection | EmailSection) {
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
          : s.type === "button"
            ? s.label
            : "";
  return text.replace(/\s+/g, " ").trim().slice(0, 60);
}

/** What a list of sections does to them: add one of a type, duplicate, remove, move. */
export interface SortableActions<T extends string = string> {
  add: (type: T) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  move: (id: string, to: number) => void;
}

interface Item {
  id: string;
  type: string;
}

interface ListShape<S extends Item> {
  /** The words of each row: its type's name and the start of its text. */
  nameOf: (s: S) => string;
  summaryOf: (s: S) => string;
  canDuplicate: (s: S) => boolean;
  canRemove: (s: S) => boolean;
  selected: Selection;
  onSelect: (id: string) => void;
  actions: SortableActions;
}

function SectionRow<S extends Item>({
  section,
  index,
  count,
  group,
  list,
}: {
  section: S;
  index: number;
  count: number;
  group: string;
  list: ListShape<S>;
}) {
  const { t } = useTranslation();
  const { actions } = list;
  const name = list.nameOf(section);
  const selected = list.selected === section.id;
  const sortable = useSortable({ id: section.id, index, group });
  const about = list.summaryOf(section);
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
      {/* design-ok: the drag handle that reorders the row */}
      <button
        ref={sortable.handleRef}
        type="button"
        className="grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted hover:bg-surface-2"
        aria-label={t("settings:documents.editor.list.drag", { name })}
        title={t("settings:documents.editor.list.dragHint")}
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      {/* design-ok: a toggle that selects the section its settings open */}
      <button
        type="button"
        className="grid min-h-10 min-w-0 flex-1 rounded-md px-1 text-left"
        aria-pressed={selected}
        onClick={() => list.onSelect(section.id)}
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
      {list.canDuplicate(section) ? (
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
      {list.canRemove(section) ? (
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

/**
 * One list of sections with its heading and **Add section** menu (a zone of a document, an
 * email's sections, 6.5.0 Step 11): rows that move by their handle (pointer, or the keyboard:
 * Space, the arrows, Space) or their up and down buttons, and are selected, duplicated, removed.
 */
export function SortableSections<S extends Item>({
  title,
  addLabel,
  group,
  sections,
  addable,
  typeName,
  ...list
}: ListShape<S> & {
  /** The list's heading. */
  title: string;
  /** The add menu's name for screen readers: "Add a section to the body". */
  addLabel: string;
  /** Rows move only within their group. */
  group: string;
  sections: readonly S[];
  /** The types the menu offers, in its order. */
  addable: readonly string[];
  typeName: (type: string) => string;
}) {
  const { t } = useTranslation();
  const named = (id: unknown) => {
    const s = sections.find((x) => x.id === id);
    return s ? list.nameOf(s) : "";
  };
  return (
    <section aria-label={title} className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">{title}</h3>
        {addable.length > 0 && (
          <Menu
            label={addLabel}
            /* design-ok: a compact add trigger inside a section list header */
            triggerClass="h-8 gap-1 px-2 text-sm font-medium"
            trigger={
              <>
                <Plus className="size-4" aria-hidden />
                {t("settings:documents.editor.list.add")}
              </>
            }
          >
            {addable.map((x) => (
              /* design-ok: a row of the Add menu */
              <button
                key={x}
                type="button"
                className="rounded-md px-3 py-2 text-left hover:bg-surface-2"
                onClick={() => list.actions.add(x)}
              >
                {typeName(x)}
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
            if (source.index !== source.initialIndex)
              list.actions.move(String(source.id), source.index);
          }}
        >
          <ul className="grid gap-1.5">
            {sections.map((s, i) => (
              <SectionRow
                key={s.id}
                section={s}
                index={i}
                count={sections.length}
                group={group}
                list={list}
              />
            ))}
          </ul>
        </DragDropProvider>
      )}
    </section>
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
  const zoneName = t(ZONE_LABELS[zone]);
  return (
    <SortableSections<DocumentSection>
      title={zoneName}
      addLabel={t("settings:documents.editor.list.addTo", { zone: zoneName })}
      group={zone}
      sections={content[zone].sections}
      addable={addableSections(type, zone, content)}
      typeName={(x) => t(SECTION_LABELS[x as DocumentSectionType])}
      nameOf={nameOf}
      summaryOf={sectionSummary}
      canDuplicate={canDuplicate}
      canRemove={canRemove}
      selected={selected}
      onSelect={onSelect}
      actions={{ ...actions, add: (x) => actions.add(zone, x as DocumentSectionType) }}
    />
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
      {/* design-ok: the nav item that opens the page's own settings */}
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
