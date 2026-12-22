# ADR-0028: Every list becomes cards, with one bar above

- Status: Accepted (2026-12-21, Plan 6.7.0 Steps 6 to 18).
- Date: 2026-12-21

## Context
Every list is a `DataTable`: a table whose headers carry the search, the filters and the sort. With many columns the table scrolls sideways even on a 1280 px screen, and each header's filter button costs that column its width. The user approved a redesign on 2026-12-21; Steps 6 to 18 carry it out.

## Decision

The design all of them share, approved by the user on 2026-12-21:
- A list is a set of cards. One line per card, with column headers on top, when every card fits on one line without wrapping; else all cards of the page show several lines: the title without a label, every other field under its label. The list measures itself, no screen sizes.
- Search, filters, sort and Archived sit in one bar above the cards, in both layouts, never in the headers. Pressing a header of a one-line list still sorts.
- An empty field shows a dash. The bar stays at the top of the window while scrolling.
- `DataTable` keeps its name, its columns and its query in the URL; pages keep using it.

### The bar (Step 7)
The bar is `apps/web/src/components/ListBar.tsx`, drawn by `DataTable` from its columns, so every list gets it with no page change and a page never draws its own: the search box (the title column's text filter, filtering while typing), one filter button per other filterable column showing its value (**Client: Ana Pereira**, **Started: from 2026/12/01**, …), the **Archived** filter last on an archivable list (Step 9 of 6.7.0), **Clear filters**, then **Sort** and the direction. A list with nothing to search, filter or sort gets no bar. Below the container's 2xl width, or with more than eight filter buttons at any width, the buttons fold behind one **Filters** button counting the ones on (**Filters (2)**).

### The typed filter (Step 10)
A filter with options has a box that narrows them while typing. **Apply** takes, in order: the ticked options, whatever is typed; with nothing ticked and text typed, in a filter by an entity (client, project, printer, brand, model, material, tag, role, folder) the text itself, `?clientId=~ana`, which the server (Step 6) and client mode's `viewOf` (a column with `filterEntity`, matching the options' labels) turn into every row whose name holds it, also names added later and names not among the options loaded; in a fixed list (a status, an outcome) the values of the options the text leaves shown, with Apply disabled when none is; with nothing ticked or typed, no filter. A `~text` value opens with its text in the box, nothing ticked, and the button says **Client: ana**; a line under the options says what Apply will do.

### The bar stays in view (Step 11)
The bar, a page's `notice` (a bulk change's result) and the bar of ticked rows are one `sticky top-2` group, a direct child of `DataTable`'s root, so they stack and never cover each other, and each list's group leaves with its own list on a page with several. The bar gets the save bar's box (`rounded-lg border border-border bg-surface`). On a narrow list with **Filters** open the group scrolls with the page, as it can be half a phone tall. Controls in the list get `scroll-mt-36`, so one reached with Tab doesn't stop under the bar.

### Cards, and which layout (Step 12)
- **Same elements, two layouts.** `DataTable` keeps `table`, `thead`, `tbody`, `tr`, `th` and `td`, each with its ARIA role set explicitly (a grid or flex box can drop a table's roles). `data-layout="line"` or `"several"` on the table and its `section`, read by the `line:` and `several:` variants in `styles.css`, does the rest. Changing layout changes classes only: no cell is re-created, so what is typed in one, and the focus, stay. The list never scrolls sideways; its `section` keeps the list's name, without `tabIndex` or `overflow-x-auto`.
- **line:** the table is a CSS grid with one track per column; the header row and each card are subgrids, so the columns line up. A card is `rounded-lg border bg-surface` with a small gap to the next; numbers sit at the right. A column's `width` (`"16rem"`) makes its track `minmax(max-content, <width>)`, the checkbox and row actions take `max-content`, the rest `auto`. Cells don't wrap (`min-w-max`): an overflow must show up to be measured. A page that scrolls to a row from a link waits a frame (`requestAnimationFrame`), once the layout is picked. A bar that would hold only a sort isn't shown, since the headers sort.
- **several:** a card is a wrapping flex row: the checkbox, the title (no label, larger), the `corner` actions, a line break (the row's `::after`), then every other field, its label (`aria-hidden`) over its value, then the `row` actions on a line of their own. A field is as wide as its content, at least its even share of the row and at most the card, and what a page draws in it may not be wider (`*:min-w-0`, `*:max-w-full`); the labels are drawn only in `several`, so a cell's text is its value in `line`. The even share: `max = floor((w + 20) / (min + 20))` with `min` 150 px, or 130 px when the list is under 600 px; `rows = ceil(n / max)`; `per = ceil(n / rows)` (8 fields in 964 px: 4 per row). The header row stays for screen readers (`sr-only`, no buttons in it), and **Select all** moves to a line above the cards with the same accessible name; so does the header control of a page's own `select` column (import review).
- **The title** is the column with `title`, else the first. **Row actions** are a column with `rowActions`: `corner` for icon buttons (`archiveColumn` sets it), `row` for buttons with text. Neither has a label. An empty field or title shows a dash, also when its cell draws nothing (`empty:before:content-['–']` on the value).
- **Measuring** (`apps/web/src/lib/cardLayout.ts`): all cards of a page share the layout. Before the browser paints, the list is drawn as `line` for a moment (the attribute alone is switched); wider than its box, it keeps that width as `need` and turns `several`. It measures again when the rows, the columns or the fonts change, when a cell's content changes with the rows the same (a name loaded later: a `MutationObserver` on the body, and pictures' `load`), and when its box changes size goes back to `line` once the box is at least `need` wide. New rows don't switch the layout while the focus is in a field inside a card: the measure waits until the focus leaves.

## Consequences
- Tables stay until the cards replace them, but the bar replaces the header controls now, so a list looks like the others in both shapes.
- A page names its title column and its row actions so its cards read well (Steps 13 to 14b); without them the first column is the title and an action column is a labelled field.
- Sorting moves from the headers to the bar's Sort, which reads and writes the same `sort` query key; headers keep click-to-sort only where they exist (a one-line card list).