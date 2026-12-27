import { RICH_CELL_SIDES, type RichCellSide } from "@3d-maker-suite/core";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  ALargeSmall,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Bold,
  Braces,
  ChevronDown,
  Columns3,
  Heading,
  Image,
  ImageUp,
  Italic,
  Link,
  List,
  ListOrdered,
  type LucideIcon,
  PaintBucket,
  PanelTop,
  Redo2,
  Rows3,
  Square,
  Strikethrough,
  Table,
  TableCellsMerge,
  TableCellsSplit,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../../lib/cx.ts";
import { Menu } from "../Menu.tsx";
import { DEFAULT_BORDER_COLOR } from "./cells.ts";
import type { RichTextFeatures } from "./extensions.ts";
import type { VariableItem } from "./Variable.ts";
import { groupLabel } from "./variableLabels.ts";

/**
 * The editor's toolbar (6.5.0 Step 7): one Tab stop, arrows move between its controls (WAI-ARIA
 * toolbar), Alt+F10 comes here from the text and Escape goes back. The table's tools show while
 * the cursor is in a table.
 */

/** The sizes the size menu offers, in pt. */
export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48] as const;

const TOOL =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-surface-2 disabled:opacity-40 aria-pressed:bg-accent-soft aria-pressed:text-accent";
const MENU_ITEM =
  "flex items-center gap-2 rounded-md px-2 py-1.5 text-start hover:bg-surface-2 aria-pressed:font-semibold";
const SWATCH = "size-9 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1";

/** Every control of the toolbar, in order. */
const controls = (root: HTMLElement | null) =>
  Array.from(root?.querySelectorAll<HTMLElement>("[data-tb], summary") ?? []);
/** The ones arrows move between: those not disabled. */
const items = (root: HTMLElement | null) =>
  controls(root).filter((el) => !(el as HTMLButtonElement).disabled);

/** Makes the `at`-th of `list` the toolbar's one Tab stop. */
function setStop(root: HTMLElement | null, list: HTMLElement[], at: number) {
  for (const el of controls(root)) el.tabIndex = -1;
  const stop = list[at];
  if (stop) stop.tabIndex = 0;
}

function Tool({
  icon: Icon,
  label,
  pressed,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-tb
      className={TOOL}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      // Keeps the text's selection: the click acts on it.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-border" />;

function MenuTrigger({ icon: Icon, text }: { icon: LucideIcon; text?: string }) {
  return (
    <span className="flex items-center gap-1">
      <Icon className="size-4" aria-hidden />
      {text && <span className="max-w-28 truncate text-sm">{text}</span>}
      <ChevronDown className="size-3 text-muted" aria-hidden />
    </span>
  );
}

const TRIGGER = "h-9 gap-1 px-2";

type CellAttrs = {
  borders?: RichCellSide[] | null;
  borderColor?: string | null;
  backgroundColor?: string | null;
};

/** What the toolbar shows. Table commands exist only when the editor has tables. */
function useToolbarState(editor: Editor, tables: boolean) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const style = e.getAttributes("textStyle");
      const inHeader = e.isActive("tableHeader");
      const cell = (e.getAttributes(inHeader ? "tableHeader" : "tableCell") ?? {}) as CellAttrs;
      return {
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        heading: ([1, 2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        fontSize: (style.fontSize as string | null) ?? null,
        color: (style.color as string | null) ?? null,
        align: e.isActive("image")
          ? ((e.getAttributes("image").align as string | null) ?? "left")
          : (["center", "right"].find((a) => e.isActive({ textAlign: a })) ?? "left"),
        bulletList: e.isActive("bulletList"),
        orderedList: e.isActive("orderedList"),
        link: e.isActive("link"),
        inTable: e.isActive("table"),
        headerRow: inHeader,
        canMerge: tables && e.can().mergeCells(),
        canSplit: tables && e.can().splitCell(),
        borders: cell.borders ?? [...RICH_CELL_SIDES],
        borderColor: cell.borderColor ?? null,
        shading: cell.backgroundColor ?? null,
      };
    },
  });
}

export function Toolbar({
  editor,
  variables,
  features,
  onLink,
  onUploadImage,
  textId,
}: {
  editor: Editor;
  /** The text box's id: the toolbar controls it. */
  textId: string;
  variables: readonly VariableItem[];
  features: RichTextFeatures;
  /** Opens the file picker for an image to upload and insert (6.5.0 Step 10). */
  onUploadImage?: () => void;
  /** Opens the link form under the toolbar. */
  onLink: () => void;
}) {
  const { t } = useTranslation();
  const s = useToolbarState(editor, features.tables);
  const root = useRef<HTMLDivElement>(null);
  const active = useRef(0);

  // One Tab stop: the control used last, or the first.
  useLayoutEffect(() => {
    const list = items(root.current);
    if (active.current >= list.length) active.current = 0;
    setStop(root.current, list, active.current);
  });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && !(e.target as HTMLElement).closest("details[open]")) {
      editor.commands.focus();
      return;
    }
    const list = items(root.current);
    const at = list.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    const next =
      e.key === "ArrowRight"
        ? (at + 1) % list.length
        : e.key === "ArrowLeft"
          ? (at - 1 + list.length) % list.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? list.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    active.current = next;
    setStop(root.current, list, next);
    list[next]?.focus();
  };

  const chain = () => editor.chain().focus();
  const blockLabel = s.heading
    ? t(
        ["editor:block.heading1", "editor:block.heading2", "editor:block.heading3"][
          s.heading - 1
        ] as string,
      )
    : t("editor:block.paragraph");
  const setAlign = (align: "left" | "center" | "right") => {
    if (editor.isActive("image"))
      chain()
        .updateAttributes("image", { align: align === "left" ? null : align })
        .run();
    else if (align === "left") chain().unsetTextAlign().run();
    else chain().setTextAlign(align).run();
  };
  const setSides = (sides: readonly RichCellSide[]) =>
    chain()
      .setCellAttribute("borders", sides.length === RICH_CELL_SIDES.length ? null : [...sides])
      .run();
  const toggleSide = (side: RichCellSide) =>
    setSides(
      s.borders.includes(side)
        ? s.borders.filter((x) => x !== side)
        : RICH_CELL_SIDES.filter((x) => x === side || s.borders.includes(x)),
    );
  const groups = [...new Set(variables.map((v) => v.group))];
  const sideLabels: Record<RichCellSide, string> = {
    top: t("editor:table.borderTop"),
    right: t("editor:table.borderRight"),
    bottom: t("editor:table.borderBottom"),
    left: t("editor:table.borderLeft"),
  };

  const row = (children: ReactNode, label?: string) => (
    // biome-ignore lint/a11y/useSemanticElements: a group of the toolbar's controls, not a form field set
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-0.5">
      {children}
    </div>
  );

  return (
    <div
      ref={root}
      role="toolbar"
      aria-label={t("editor:toolbar")}
      aria-controls={textId}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const i = items(root.current).indexOf(e.target as HTMLElement);
        if (i >= 0) active.current = i;
      }}
      className="grid gap-1 border-b border-border bg-surface p-1"
    >
      {row(
        <>
          <Tool
            icon={Undo2}
            label={t("editor:undo")}
            disabled={!s.canUndo}
            onClick={() => chain().undo().run()}
          />
          <Tool
            icon={Redo2}
            label={t("editor:redo")}
            disabled={!s.canRedo}
            onClick={() => chain().redo().run()}
          />
          <Sep />
          {features.headings && (
            <Menu
              label={t("editor:block.label")}
              trigger={<MenuTrigger icon={Heading} text={blockLabel} />}
              /* design-ok: toolbar trigger: the editor toolbar sets its own compact look */
              triggerClass={TRIGGER}
            >
              <button
                type="button"
                className={MENU_ITEM}
                aria-pressed={!s.heading}
                onClick={() => chain().setParagraph().run()}
              >
                {t("editor:block.paragraph")}
              </button>
              <button
                type="button"
                className={cx(MENU_ITEM, "text-xl font-bold")}
                aria-pressed={s.heading === 1}
                onClick={() => chain().setHeading({ level: 1 }).run()}
              >
                {t("editor:block.heading1")}
              </button>
              <button
                type="button"
                className={cx(MENU_ITEM, "text-lg font-bold")}
                aria-pressed={s.heading === 2}
                onClick={() => chain().setHeading({ level: 2 }).run()}
              >
                {t("editor:block.heading2")}
              </button>
              <button
                type="button"
                className={cx(MENU_ITEM, "font-bold")}
                aria-pressed={s.heading === 3}
                onClick={() => chain().setHeading({ level: 3 }).run()}
              >
                {t("editor:block.heading3")}
              </button>
            </Menu>
          )}
          <Tool
            icon={Bold}
            label={t("editor:bold")}
            pressed={s.bold}
            onClick={() => chain().toggleBold().run()}
          />
          <Tool
            icon={Italic}
            label={t("editor:italic")}
            pressed={s.italic}
            onClick={() => chain().toggleItalic().run()}
          />
          <Tool
            icon={Underline}
            label={t("editor:underline")}
            pressed={s.underline}
            onClick={() => chain().toggleUnderline().run()}
          />
          <Tool
            icon={Strikethrough}
            label={t("editor:strike")}
            pressed={s.strike}
            onClick={() => chain().toggleStrike().run()}
          />
          <Menu
            label={t("editor:size.label")}
            trigger={
              <MenuTrigger
                icon={ALargeSmall}
                text={
                  s.fontSize
                    ? t("editor:size.value", { size: Number.parseFloat(s.fontSize) })
                    : undefined
                }
              />
            }
            /* design-ok: toolbar trigger: the editor toolbar sets its own compact look */
            triggerClass={TRIGGER}
          >
            <button
              type="button"
              className={MENU_ITEM}
              aria-pressed={!s.fontSize}
              onClick={() => chain().unsetFontSize().run()}
            >
              {t("editor:size.default")}
            </button>
            {FONT_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className={MENU_ITEM}
                aria-pressed={s.fontSize === `${size}pt`}
                onClick={() => chain().setFontSize(`${size}pt`).run()}
              >
                {t("editor:size.value", { size })}
              </button>
            ))}
          </Menu>
          <input
            type="color"
            data-tb
            className={SWATCH}
            aria-label={t("editor:color.label")}
            title={t("editor:color.label")}
            value={s.color ?? "#000000"}
            onChange={(e) => editor.chain().setColor(e.target.value).run()}
          />
          {s.color && (
            <Tool
              icon={Baseline}
              label={t("editor:color.default")}
              onClick={() => chain().unsetColor().run()}
            />
          )}
          <Sep />
          <Tool
            icon={AlignLeft}
            label={t("editor:align.left")}
            pressed={s.align === "left"}
            onClick={() => setAlign("left")}
          />
          <Tool
            icon={AlignCenter}
            label={t("editor:align.center")}
            pressed={s.align === "center"}
            onClick={() => setAlign("center")}
          />
          <Tool
            icon={AlignRight}
            label={t("editor:align.right")}
            pressed={s.align === "right"}
            onClick={() => setAlign("right")}
          />
          <Sep />
          <Tool
            icon={List}
            label={t("editor:bulletList")}
            pressed={s.bulletList}
            onClick={() => chain().toggleBulletList().run()}
          />
          <Tool
            icon={ListOrdered}
            label={t("editor:orderedList")}
            pressed={s.orderedList}
            onClick={() => chain().toggleOrderedList().run()}
          />
          <Sep />
          <Tool icon={Link} label={t("editor:link.label")} pressed={s.link} onClick={onLink} />
          {features.images && (
            <Tool
              icon={Image}
              label={t("editor:logo.insert")}
              onClick={() => chain().insertCompanyLogo().run()}
            />
          )}
          {features.images && onUploadImage && (
            <Tool icon={ImageUp} label={t("editor:image.upload")} onClick={onUploadImage} />
          )}
          {features.tables && (
            <Tool
              icon={Table}
              label={t("editor:table.insert")}
              disabled={s.inTable}
              onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
            />
          )}
          {variables.length > 0 && (
            <Menu
              label={t("editor:variable.insert")}
              trigger={<MenuTrigger icon={Braces} text={t("editor:variable.insert")} />}
              /* design-ok: toolbar trigger: the editor toolbar sets its own compact look */
              triggerClass={TRIGGER}
            >
              <div className="grid max-h-80 gap-0.5 overflow-y-auto">
                {groups.map((g) => (
                  <div key={g} className="grid gap-0.5">
                    <p className="px-2 pt-1 text-xs font-medium text-muted">{groupLabel(t, g)}</p>
                    {variables
                      .filter((v) => v.group === g)
                      .map((v) => (
                        <button
                          key={v.name}
                          type="button"
                          className={MENU_ITEM}
                          onClick={() => chain().insertVariable(v.name).run()}
                        >
                          {v.label}
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            </Menu>
          )}
        </>,
      )}
      {s.inTable &&
        row(
          <>
            <Tool
              icon={BetweenHorizontalStart}
              label={t("editor:table.rowAbove")}
              onClick={() => chain().addRowBefore().run()}
            />
            <Tool
              icon={BetweenHorizontalEnd}
              label={t("editor:table.rowBelow")}
              onClick={() => chain().addRowAfter().run()}
            />
            <Tool
              icon={BetweenVerticalStart}
              label={t("editor:table.columnLeft")}
              onClick={() => chain().addColumnBefore().run()}
            />
            <Tool
              icon={BetweenVerticalEnd}
              label={t("editor:table.columnRight")}
              onClick={() => chain().addColumnAfter().run()}
            />
            <Tool
              icon={Rows3}
              label={t("editor:table.deleteRow")}
              onClick={() => chain().deleteRow().run()}
            />
            <Tool
              icon={Columns3}
              label={t("editor:table.deleteColumn")}
              onClick={() => chain().deleteColumn().run()}
            />
            <Sep />
            <Tool
              icon={TableCellsMerge}
              label={t("editor:table.merge")}
              disabled={!s.canMerge}
              onClick={() => chain().mergeCells().run()}
            />
            <Tool
              icon={TableCellsSplit}
              label={t("editor:table.split")}
              disabled={!s.canSplit}
              onClick={() => chain().splitCell().run()}
            />
            <Tool
              icon={PanelTop}
              label={t("editor:table.headerRow")}
              pressed={s.headerRow}
              onClick={() => chain().toggleHeaderRow().run()}
            />
            <Sep />
            <input
              type="color"
              data-tb
              className={SWATCH}
              aria-label={t("editor:table.shading")}
              title={t("editor:table.shading")}
              value={s.shading ?? "#ffffff"}
              onChange={(e) =>
                editor.chain().setCellAttribute("backgroundColor", e.target.value).run()
              }
            />
            {s.shading && (
              <Tool
                icon={PaintBucket}
                label={t("editor:table.noShading")}
                onClick={() => chain().setCellAttribute("backgroundColor", null).run()}
              />
            )}
            <Menu
              label={t("editor:table.borders")}
              trigger={<MenuTrigger icon={Square} />}
              /* design-ok: toolbar trigger: the editor toolbar sets its own compact look */
              triggerClass={TRIGGER}
            >
              <button type="button" className={MENU_ITEM} onClick={() => setSides(RICH_CELL_SIDES)}>
                {t("editor:table.bordersAll")}
              </button>
              <button type="button" className={MENU_ITEM} onClick={() => setSides([])}>
                {t("editor:table.bordersNone")}
              </button>
              {RICH_CELL_SIDES.map((side) => (
                <button
                  key={side}
                  type="button"
                  className={MENU_ITEM}
                  aria-pressed={s.borders.includes(side)}
                  onClick={() => toggleSide(side)}
                >
                  {sideLabels[side]}
                </button>
              ))}
            </Menu>
            <input
              type="color"
              data-tb
              className={SWATCH}
              aria-label={t("editor:table.borderColor")}
              title={t("editor:table.borderColor")}
              value={s.borderColor ?? DEFAULT_BORDER_COLOR}
              onChange={(e) => editor.chain().setCellAttribute("borderColor", e.target.value).run()}
            />
            {s.borderColor && (
              <button
                type="button"
                data-tb
                className="inline-flex h-9 shrink-0 items-center rounded-md px-2 text-sm hover:bg-surface-2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chain().setCellAttribute("borderColor", null).run()}
              >
                {t("editor:table.borderColorDefault")}
              </button>
            )}
            <Sep />
            <Tool
              icon={Trash2}
              label={t("editor:table.deleteTable")}
              onClick={() => chain().deleteTable().run()}
            />
          </>,
          t("editor:table.tools"),
        )}
    </div>
  );
}
