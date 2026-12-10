import { RICH_CELL_SIDES, type RichCellSide } from "@3d-maker-suite/core";
import { TableCell, TableHeader } from "@tiptap/extension-table";

/**
 * Table cells with the looks core's schema keeps (6.5.0 Step 7): shading, the sides with a rule
 * (null: all four, as the PDF draws them by default) and the rules' colour. The editor shows them
 * as the PDF draws them; a side without a rule shows only the editor's faint guide.
 */

/** The PDF's default rule colour (`apps/server/src/lib/document/tables.ts`). */
export const DEFAULT_BORDER_COLOR = "#9a9a9a";

const sides = (v: unknown): RichCellSide[] | null => {
  if (typeof v !== "string") return null;
  const list = v.split(",").map((s) => s.trim());
  return RICH_CELL_SIDES.filter((s) => list.includes(s));
};

const cellAttributes = {
  backgroundColor: {
    default: null,
    parseHTML: (el: HTMLElement) =>
      el.getAttribute("data-background") ?? (el.style.backgroundColor || null),
    renderHTML: (a: Record<string, unknown>) =>
      a.backgroundColor
        ? { "data-background": a.backgroundColor, style: `background-color: ${a.backgroundColor}` }
        : {},
  },
  borders: {
    default: null,
    parseHTML: (el: HTMLElement) => sides(el.getAttribute("data-borders")),
    renderHTML: (a: Record<string, unknown>) => {
      if (!Array.isArray(a.borders)) return {};
      const on = new Set(a.borders);
      const style = RICH_CELL_SIDES.map((s) => (on.has(s) ? "solid" : "none")).join(" ");
      return { "data-borders": a.borders.join(","), style: `border-style: ${style}` };
    },
  },
  borderColor: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-border-color"),
    renderHTML: (a: Record<string, unknown>) =>
      a.borderColor
        ? { "data-border-color": a.borderColor, style: `border-color: ${a.borderColor}` }
        : {},
  },
};

export const StyledTableCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes };
  },
});

export const StyledTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes };
  },
});
