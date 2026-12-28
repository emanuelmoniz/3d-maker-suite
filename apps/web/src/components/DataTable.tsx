import { BULK_ITEMS, type BulkKind, type ColumnFilter } from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { type CSSProperties, type ReactNode, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCan } from "../lib/auth.ts";
import { fieldsPerRow, useCardLayout } from "../lib/cardLayout.ts";
import { cx } from "../lib/cx.ts";
import { allRows } from "../lib/list.ts";
import { ArchivedBadge, BulkBar, type BulkRow } from "./ArchiveActions.tsx";
import { Button } from "./Button.tsx";
import { Combobox } from "./Combobox.tsx";
import { inputClass } from "./FormField.tsx";
import { filterKey, ListBar, sortKey, startSort } from "./ListBar.tsx";

export type Column<T> = {
  id: string;
  header: string;
  /** The title column: its text filter is the bar's search box; else the first column is. */
  title?: boolean;
  /** Rendered in the header instead of `header` (e.g. a "select all" checkbox). */
  headerCell?: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-aligned for numbers. */
  numeric?: boolean;
  /**
   * The most a `line` list gives the column (`"16rem"`), e.g. one shared by lists that line up; it
   * still grows to its content. Without it the column takes what is left.
   */
  width?: string;
  /**
   * Asks for no width of its own (the track's least is the header's); it gets the free space first,
   * up to the widest content the list measures (Step 5f: the tags column, `--fit`).
   */
  fit?: boolean;
  /**
   * The row's actions, without a label: `corner` (icon buttons, set by `archiveColumn`) beside a
   * card's title, `row` (buttons with text) on a line of their own at the bottom of the card.
   */
  rowActions?: "corner" | "row";
  /** Client mode: provide to make the column sortable. */
  sortValue?: (row: T) => string | number;
  /**
   * Client mode: provide to make the column filterable. A number filter for a `numeric` column
   * (in the same units as `filterScale`), a select with `filterOptions` — a list matches when any
   * of its values is picked, and a `~text` when any of their labels holds it — else "contains".
   */
  filterValue?: (row: T) => string | number | readonly string[];
  /** Server mode: API sort field. */
  sort?: string;
  /** Server mode: key in the table's `filters` declaration. */
  filter?: string;
  /** Labels for a select filter (defaults to the declared options). */
  filterOptions?: { value: string; label: string }[];
  /**
   * Client mode: the options are entities (roles, folders), so a typed text with nothing ticked is
   * applied as `~text` and keeps the rows whose option's label holds it; else the typed text picks
   * the options it leaves shown, as in a fixed list.
   */
  filterEntity?: boolean;
  /** A number filter is entered in API units / scale, e.g. 60 = minutes for seconds. */
  filterScale?: number;
  /** Shown under a number filter, e.g. its unit. */
  filterHint?: string;
  /** The Archived pill of a row with `archivedAt` goes here; an `archivable` list's first column by default. */
  archivedMark?: boolean | "own";
  /** Set by `archiveColumn`: the rows can be selected and acted on together, with `manage`. */
  bulk?: { kind: BulkKind; name: (row: T) => string; when?: (row: T) => boolean };
};

/** Raw list query, as in the URL and the API: page, pageSize, sort and column filters. */
export type ListQuery = Record<string, string>;

type ServerProps = {
  query: ListQuery;
  onQueryChange: (q: ListQuery) => void;
  total: number;
  /** The same declaration the API validates with (e.g. `printFilters`). */
  filters?: Record<string, ColumnFilter>;
  /**
   * The API's sort when `query.sort` is absent: the route's `defaultSort`, else the first key of
   * its `sort` (`listPage`).
   */
  defaultSort: string;
  /** Adds the Archived filter: Not archived (default), Archived (`?archived=true`) or All (`?archived=all`). */
  archivable?: boolean;
  /** What else the list is limited to, outside `query` (a client's orders): select all keeps to it. */
  scope?: ListQuery;
};

/** Row selection with a bar of its own, for a list that isn't one of ADR-0018's `BULK_ITEMS`. */
export type Selection<T> = {
  /** Server mode: the list select all reads, page by page. In client mode it takes the view's rows. */
  path?: string;
  can: boolean;
  name: (row: T) => string;
  when?: (row: T) => boolean;
  /** `done` gets the ids still selected: the ones the action couldn't do. */
  bar: (s: { rows: BulkRow[]; clear: () => void; done: (blocked: string[]) => void }) => ReactNode;
};

const PAGE_SIZES = [10, 25, 50, 100];
/**
 * A `line` list is a CSS grid and a `several` one flex boxes, which can drop a table's roles, so
 * they are set on every element. Spread from here: Biome refuses them written out.
 */
const ROLE = {
  table: { role: "table" },
  rowgroup: { role: "rowgroup" },
  row: { role: "row" },
  columnheader: { role: "columnheader" },
  cell: { role: "cell" },
} as const;
/** These change how a list shows, not what it lists, so a selection outlives them. */
const VIEW_ONLY = ["page", "pageSize", "sort"];
const NOTHING: ReadonlyMap<string, BulkRow> = new Map();

/** What a list query lists: a selection belongs to it, so a new filter ends one. */
export const filtersOf = (query: ListQuery) =>
  JSON.stringify(
    Object.entries(query)
      .filter(([k]) => !VIEW_ONLY.includes(k))
      .sort(),
  );

/** The values a `filterValue` gives: a list becomes its strings, a single value one string. */
const valuesOf = (v: string | number | readonly string[]) =>
  Array.isArray(v) ? v.map(String) : [String(v)];

/** Client mode: the rows a list query shows (column filters, then sort), before paging. */
export function viewOf<T>(columns: Column<T>[], rows: T[], query: ListQuery): T[] {
  let out = rows;
  for (const c of columns) {
    const f = query[c.id];
    const value = c.filterValue;
    if (!f || !value) continue;
    if (c.numeric) {
      const [min, max] = f.split("..").map((x) => (x ? Number(x) : undefined));
      out = out.filter((r) => {
        const v = Number(value(r));
        return (min == null || v >= min) && (max == null || v <= max);
      });
    } else if (c.filterOptions && f.startsWith("~")) {
      // Checked before splitting on commas: the text may hold one ("Pereira, Ana").
      const text = f.slice(1).toLowerCase();
      const labels = new Map(c.filterOptions.map((o) => [o.value, o.label.toLowerCase()]));
      // A list matches when any of its labels holds the text (Step 5h).
      out = out.filter((r) =>
        valuesOf(value(r)).some((v) => labels.get(v)?.includes(text) ?? false),
      );
    } else if (c.filterOptions) {
      const picked = f.split(",");
      // A list matches when any of its values is picked (Step 5h).
      out = out.filter((r) => valuesOf(value(r)).some((v) => picked.includes(v)));
    } else {
      out = out.filter((r) => String(value(r)).toLowerCase().includes(f.toLowerCase()));
    }
  }
  const dir = query.sort?.startsWith("-") ? -1 : 1;
  const sortValue = columns.find((c) => c.id === query.sort?.replace(/^-/, ""))?.sortValue;
  if (!sortValue) return out;
  return [...out].sort((a, b) =>
    sortValue(a) < sortValue(b) ? -dir : sortValue(a) > sortValue(b) ? dir : 0,
  );
}
/**
 * The one table of every list page. Its search, filters and sort are in the `ListBar` above it,
 * drawn from the same columns (CLAUDE.md, "Every list is a `DataTable`"); a page never adds its own.
 * Client mode filters the given rows itself.
 */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  server,
  defaultSort,
  client,
  select,
  notice,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Paging, sorting and filtering happen on the server; omit to do them on the given rows. */
  server?: ServerProps;
  /**
   * Client mode: the order the rows start in, e.g. `-total`; without it the title column,
   * ascending (`startSort`).
   */
  defaultSort?: string;
  /** Client mode: keep the list query yourself (e.g. to act on the rows it shows); see `viewOf`. */
  client?: { query: ListQuery; onQueryChange: (q: ListQuery) => void };
  /** Tick rows and act on them with the table's own bar, instead of `archiveColumn`'s. */
  select?: Selection<T>;
  /** A page's own messages and bar for the list (a bulk change's result): they stick with the list bar. */
  notice?: ReactNode;
}) {
  const { t } = useTranslation();
  const [ownQuery, setOwnQuery] = useState<ListQuery>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = server?.query ?? client?.query ?? ownQuery;
  const setQuery = server?.onQueryChange ?? client?.onQueryChange ?? setOwnQuery;
  const start = startSort(columns, !!server, server?.defaultSort ?? defaultSort);
  // The URL and the query stay without the start; only the view sorts by it.
  const view = server ? rows : viewOf(columns, rows, { ...query, sort: query.sort ?? start });
  const total = server ? server.total : view.length;
  const size = Number(query.pageSize) || 25; // the API default
  const sorted = server
    ? rows
    : view.slice(((Number(query.page) || 1) - 1) * size, (Number(query.page) || 1) * size);

  // Changing anything but the page goes back to page 1.
  const update = (patch: ListQuery, keepPage = false) => {
    const next: ListQuery = { ...query, ...patch };
    if (!keepPage) delete next.page;
    for (const k of Object.keys(next)) if (!next[k]?.trim()) delete next[k];
    setQuery(next);
  };

  const currentSort = query.sort ?? start;
  const sortOf = (c: Column<T>): { active: boolean; dir: 1 | -1 } | null => {
    const key = sortKey(c, !!server);
    if (!key) return null;
    return {
      active: currentSort.replace(/^-/, "") === key,
      dir: currentSort.startsWith("-") ? -1 : 1,
    };
  };
  const toggleSort = (c: Column<T>, s: { active: boolean; dir: 1 | -1 }) => {
    const key = sortKey(c, !!server);
    if (key) update({ sort: s.active && s.dir === 1 ? `-${key}` : key });
  };
  const markColumn = columns.find((c) => c.archivedMark) ?? (server?.archivable && columns[0]);
  const hasFilters = columns.some((c) => {
    const key = filterKey(c, !!server);
    return key && query[key];
  });

  const bulkColumn = columns.find((c) => c.bulk)?.bulk;
  const mayBulk = useCan(bulkColumn ? BULK_ITEMS[bulkColumn.kind].module : "printers", "manage");
  const bulkOfColumn: Selection<T> | undefined = bulkColumn && {
    path: BULK_ITEMS[bulkColumn.kind].path,
    can: mayBulk,
    name: bulkColumn.name,
    when: bulkColumn.when,
    bar: (s) => <BulkBar kind={bulkColumn.kind} rows={s.rows} onClear={s.clear} onDone={s.done} />,
  };
  const picked = select ?? bulkOfColumn;
  // `archiveColumn`'s bar acts on a server list; a `select` of its own works on either.
  const bulk = picked?.can && (server || picked === select) ? picked : undefined;
  const qc = useQueryClient();
  const list = filtersOf({ ...query, ...server?.scope });
  const [selection, setSelection] = useState<{
    list: string;
    rows: ReadonlyMap<string, BulkRow>;
    /** How many select all found; every row is selected while `rows` holds that many. */
    full?: number;
    status?: "busy" | "failed";
  }>({ list, rows: NOTHING });
  const current = selection.list === list ? selection : { list, rows: NOTHING };
  // Client mode: a ticked row that left `rows` (its trash icon, the page's Clear) isn't ticked any
  // more; a server list is read from the API, so its rows can't be compared here.
  const ids = server ? null : new Set(rows.map(rowKey));
  const selected = ids ? new Map([...current.rows].filter(([id]) => ids.has(id))) : current.rows;
  const clearSelection = () => setSelection({ list, rows: NOTHING });
  const selectable = (r: T) => bulk?.when?.(r) ?? true;
  const toRow = (r: T): BulkRow => ({
    id: rowKey(r),
    name: bulk?.name(r) ?? "",
    archived: !!(r as { archivedAt?: string | null }).archivedAt,
  });

  const selectAll = async () => {
    if (!bulk || current.status === "busy") return;
    if (!server || !bulk.path) {
      const rows = view.filter(selectable).map(toRow);
      setSelection({ list, rows: new Map(rows.map((r) => [r.id, r])), full: rows.length });
      return;
    }
    setSelection({ ...current, status: "busy" });
    // Ignored if the list changes meanwhile: the result would be some other list's rows.
    const finish = (next: Omit<typeof selection, "list">) =>
      setSelection((s) => (s.list === list ? { list, ...next } : s));
    try {
      const found = await allRows<T>(bulk.path, { ...query, ...server.scope }, rowKey);
      // Anything but the table's own count means these aren't the rows it shows.
      if (found.length !== server.total) throw new Error("list changed");
      const rows = found.filter(selectable).map(toRow);
      finish({ rows: new Map(rows.map((r) => [r.id, r])), full: rows.length });
    } catch {
      finish({ rows: selected, full: current.full, status: "failed" });
      void qc.invalidateQueries();
    }
  };
  const toggle = (r: T) => {
    const rows = new Map(selected);
    if (!rows.delete(rowKey(r))) rows.set(rowKey(r), toRow(r));
    setSelection({ list, rows, full: current.full });
  };
  const onPage = sorted.filter(selectable);
  const allSelected =
    !!selected.size &&
    (selected.size === current.full ||
      (sorted.length === total && onPage.every((r) => selected.has(rowKey(r)))));
  const selectAllId = useId();
  const selectAllBox = (id?: string) => (
    <input
      id={id}
      type="checkbox"
      aria-label={t("common:bulk.selectAll")}
      title={t("common:bulk.selectAll")}
      disabled={!total}
      checked={allSelected}
      ref={(el) => {
        if (el) el.indeterminate = !!selected.size && !allSelected;
      }}
      onChange={(e) => (e.target.checked ? void selectAll() : clearSelection())}
    />
  );
  const shown: Column<T>[] = bulk
    ? [
        {
          id: "select",
          header: t("common:bulk.selectAll"),
          headerCell: selectAllBox(),
          cell: (r) => (
            <input
              type="checkbox"
              aria-label={t("common:bulk.select", { name: bulk.name(r) })}
              disabled={!selectable(r)}
              checked={selected.has(rowKey(r))}
              onChange={() => toggle(r)}
            />
          ),
        },
        ...columns,
      ]
    : columns;
  // A row on this page is as it is now; one on another page as it was when selected.
  const onScreen = new Map(sorted.map((r) => [rowKey(r), r]));
  const bulkRows = [...selected.values()].map((s) => {
    const row = onScreen.get(s.id);
    return row ? toRow(row) : s;
  });

  // ADR-0028: one line per row while that fits the box, else cards with their fields on several lines.
  const boxRef = useRef<HTMLElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const { layout, width, fit } = useCardLayout(
    boxRef,
    tableRef,
    `${shown.map((c) => c.id).join()}|${sorted.map(rowKey).join()}`,
    rows,
  );
  const titleColumn = columns.find((c) => c.title) ?? columns[0];
  // A page's own `select` column (import review) is a checkbox column too.
  const roleOf = (c: Column<T>) =>
    c.id === "select"
      ? "select"
      : c.rowActions
        ? c.rowActions
        : c === titleColumn
          ? "title"
          : "field";
  const fields = shown.filter((c) => roleOf(c) === "field").length;
  const ownSelectAll = shown.find((c) => c.id === "select")?.headerCell;
  const hasSelect = shown.some((c) => roleOf(c) === "select");
  // The card's border and padding (p-3, and pl-12 beside a checkbox) come off the width the layout
  // is judged on (the list's, minus `shellBonus`: 6.7.0 Step 55).
  const per = fieldsPerRow(fields, Math.max(0, width - 26 - (hasSelect ? 36 : 0)));
  const gridStyle = {
    gridTemplateColumns: shown
      .map((c) =>
        c.fit
          ? // Step 5f: no width of its own (the header's is the least); the free space first, up to `--fit`.
            `minmax(max-content, var(--fit, 0px))`
          : c.width
            ? `minmax(max-content, ${c.width})`
            : roleOf(c) === "field" || roleOf(c) === "title"
              ? "auto"
              : "max-content",
      )
      .join(" "),
    "--per": per,
    ...(shown.some((c) => c.fit) ? { "--fit": `${fit}px` } : {}),
  } as CSSProperties;

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      {/*
       * The list bar, the page's notice and the selection's bar stick together at the top, so they
       * stack and never cover each other. A direct child of the root: a wrapper would stop it
       * sticking. In the phone layout (window below 768 px) with the Filters & Order card open it
       * can be half a phone tall).
       */}
      <div
        className={cx(
          "z-10 grid gap-2 empty:hidden",
          filtersOpen ? "md:sticky md:top-2" : "sticky top-2",
        )}
      >
        <ListBar
          columns={columns}
          query={query}
          onChange={update}
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          sortInHeaders={layout === "line"}
          defaultSort={start}
          server={server ? { filters: server.filters } : undefined}
          archived={
            server?.archivable
              ? {
                  value: server.query.archived ?? "",
                  onChange: (v) => update({ archived: v }),
                }
              : undefined
          }
        />
        {notice}
        {bulk?.bar({
          rows: bulkRows,
          clear: clearSelection,
          done: (blocked) => {
            const kept = new Set(blocked);
            setSelection({
              list,
              rows: new Map([...selected].filter(([id]) => kept.has(id))),
            });
            // The page it was on may be gone.
            if (query.page) update({});
          },
        })}
      </div>
      {current.status === "busy" && (
        <p role="status" className="text-muted">
          {t("common:bulk.selecting", { count: total })}
        </p>
      )}
      {current.status === "failed" && (
        <p role="alert" className="text-bad">
          {t("common:bulk.selectFailed")}
        </p>
      )}
      {/* Named for screen readers; never scrolls sideways: a list that doesn't fit shows cards. */}
      <section
        ref={boxRef}
        aria-label={label}
        data-layout={layout}
        // A control reached with Tab stops below the sticky bar, not under it.
        className="relative min-w-0 **:scroll-mt-36"
      >
        {/* A select column's header control, on a line above the cards. */}
        {bulk ? (
          <div className="mb-2 hidden items-center gap-2 px-3 several:flex">
            {selectAllBox(selectAllId)}
            <label htmlFor={selectAllId} aria-hidden>
              {t("common:bulk.selectAll")}
            </label>
          </div>
        ) : (
          ownSelectAll && (
            <div className="mb-2 hidden items-center gap-2 px-3 several:flex">{ownSelectAll}</div>
          )
        )}
        <table
          {...ROLE.table}
          ref={tableRef}
          data-layout={layout}
          style={gridStyle}
          className="w-full text-left line:grid line:gap-y-1.5 several:block"
        >
          <caption className="sr-only">{label}</caption>
          <thead
            {...ROLE.rowgroup}
            className="line:col-span-full line:grid line:grid-cols-subgrid several:sr-only"
          >
            <tr
              {...ROLE.row}
              className="text-muted line:col-span-full line:grid line:grid-cols-subgrid line:items-center line:border line:border-transparent"
            >
              {shown.map((c) => {
                const s = sortOf(c);
                const Arrow = s?.dir === -1 ? ArrowDown : ArrowUp;
                return (
                  <th
                    {...ROLE.columnheader}
                    key={c.id}
                    scope="col"
                    aria-sort={s?.active ? (s.dir === 1 ? "ascending" : "descending") : undefined}
                    className={cx(
                      "h-9 px-3 font-medium line:min-w-max line:whitespace-nowrap",
                      c.numeric && "text-right",
                    )}
                  >
                    {/* In `several` the headers are only read out: no buttons in them. */}
                    <span className="hidden several:inline">{c.header}</span>
                    {/* `h-9`, as a sort button: a plain header and a header control sit on the row's middle, not at its top. */}
                    <span
                      className={cx(
                        "inline-flex h-9 items-center gap-1 several:hidden",
                        c.numeric && "flex-row-reverse",
                      )}
                    >
                      {c.headerCell ??
                        (s ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c, s)}
                            className={cx(
                              "inline-flex h-9 items-center gap-1 hover:text-fg",
                              c.numeric && "flex-row-reverse",
                            )}
                          >
                            {c.header}
                            {s.active && <Arrow className="size-3.5" aria-hidden />}
                          </button>
                        ) : (
                          c.header
                        ))}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            {...ROLE.rowgroup}
            className="line:col-span-full line:grid line:grid-cols-subgrid line:gap-y-1.5 several:flex several:flex-col several:gap-2"
          >
            {sorted.map((row) => (
              <tr
                {...ROLE.row}
                key={rowKey(row)}
                className={cx(
                  "rounded-lg border border-border bg-surface",
                  "line:col-span-full line:grid line:min-h-11 line:grid-cols-subgrid line:items-center",
                  // The `after` box breaks the line under the title, before the fields. A flex line
                  // is never shorter than 0, so the title line itself ends 8 px early (`-mb-2` on the
                  // title, the corner's buttons centered on it): the gap under the title is one
                  // `gap-y-2`, as between the fields' lines.
                  "several:flex several:flex-wrap several:items-start several:gap-x-5 several:gap-y-2 several:p-3",
                  hasSelect && "several:relative several:pl-12",
                  "several:after:order-4 several:after:basis-full several:after:content-['']",
                )}
              >
                {shown.map((c) => {
                  const role = roleOf(c);
                  const archived =
                    c === markColumn &&
                    c.archivedMark !== "own" &&
                    !!(row as { archivedAt?: string | null }).archivedAt;
                  const value = archived ? (
                    <span className="inline-flex items-center gap-2">
                      {c.cell(row)}
                      <ArchivedBadge />
                    </span>
                  ) : (
                    c.cell(row)
                  );
                  return (
                    <td
                      {...ROLE.cell}
                      key={c.id}
                      data-role={role}
                      className={cx(
                        "px-3 [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center",
                        "line:min-w-max line:whitespace-nowrap line:py-1",
                        c.numeric && "line:text-right",
                        "several:px-0",
                        role === "select" &&
                          "several:absolute several:top-1/2 several:left-3 several:flex several:-translate-y-1/2",
                        role === "title" &&
                          "several:order-2 several:min-w-0 several:grow several:basis-0 several:-mb-2 several:font-medium several:wrap-anywhere",
                        role === "corner" &&
                          "several:order-3 several:ml-auto several:-mt-1.5 several:-mb-3.5",
                        role === "row" &&
                          "several:order-6 several:flex several:basis-full several:justify-end",
                        role === "field" &&
                          // As wide as its content, at least its even share of the row, at most the card.
                          "several:order-5 several:min-w-[calc((100%-(var(--per)-1)*1.25rem)/var(--per))] several:max-w-full several:wrap-anywhere",
                      )}
                    >
                      {/* Only in `several`, so a cell's text is its value in `line`. */}
                      {role === "field" && layout === "several" && (
                        <span aria-hidden className="block text-sm text-muted">
                          {c.header}
                        </span>
                      )}
                      {role === "field" || role === "title" ? (
                        // In `several` what the page draws takes the field's width, whatever its own minimum.
                        <span className="several:block several:*:min-w-0 several:*:max-w-full empty:before:content-['–']">
                          {value}
                        </span>
                      ) : (
                        value
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {!sorted.length && (
              <tr
                {...ROLE.row}
                className="rounded-lg border border-border bg-surface line:col-span-full line:grid line:grid-cols-subgrid several:block"
              >
                <td
                  {...ROLE.cell}
                  colSpan={shown.length}
                  className="flex h-16 items-center justify-center text-muted line:col-span-full"
                >
                  {t("common:table.noRows")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      {(server || total > 10 || hasFilters) && (
        <Pager query={query} total={total} onChange={update} />
      )}
    </div>
  );
}

/** Page size, range and previous/next. DataTable renders it in server mode; grids reuse it. */
export function Pager({
  query,
  total,
  onChange,
}: {
  query: ListQuery;
  total: number;
  onChange: (patch: ListQuery, keepPage?: boolean) => void;
}) {
  const { t } = useTranslation();
  const page = Number(query.page) || 1;
  const pageSize = Number(query.pageSize) || 25; // the API default
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const go = (p: number) => onChange({ page: p > 1 ? String(p) : "" }, true);
  return (
    <nav
      aria-label={t("common:table.pagination")}
      className="flex flex-wrap items-center justify-end gap-3 text-muted"
    >
      <label className="flex items-center gap-2 whitespace-nowrap">
        {t("common:table.pageSize")}
        <Combobox
          className={`${inputClass} w-auto!`}
          value={String(pageSize)}
          onChange={(v) => onChange({ pageSize: v })}
          options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
        />
      </label>
      <span aria-live="polite">
        {t("common:table.range", {
          from: total ? (page - 1) * pageSize + 1 : 0,
          to: Math.min(page * pageSize, total),
          total,
        })}
      </span>
      <span className="flex gap-1">
        <Button variant="ghost" disabled={page <= 1} onClick={() => go(page - 1)}>
          {t("common:table.previous")}
        </Button>
        <Button variant="ghost" disabled={page >= pages} onClick={() => go(page + 1)}>
          {t("common:table.next")}
        </Button>
      </span>
    </nav>
  );
}
