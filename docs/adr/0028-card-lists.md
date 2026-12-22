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

## Consequences
- Tables stay until the cards replace them, but the bar replaces the header controls now, so a list looks like the others in both shapes.
- Sorting moves from the headers to the bar's Sort, which reads and writes the same `sort` query key; headers keep click-to-sort only where they exist (a one-line card list).