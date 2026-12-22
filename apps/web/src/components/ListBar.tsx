import type { ColumnFilter } from "@3d-maker-suite/core";
import { ArrowDown, ArrowUp, ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBarLayout } from "../lib/barLayout.ts";
import { cx } from "../lib/cx.ts";
import { formatDate, formatNumber } from "../lib/format.ts";
import { placePopover } from "../lib/placePopover.ts";
import { Button } from "./Button.tsx";
import { Combobox } from "./Combobox.tsx";
import type { Column, ListQuery } from "./DataTable.tsx";
import { DateRangePicker } from "./DateRangePicker.tsx";
import { inputClass } from "./FormField.tsx";

/** The column's filter key: the API's key in server mode, the column's id in client mode. */
export const filterKey = <T,>(c: Column<T>, server: boolean) =>
  server ? c.filter : c.filterValue && c.id;
/** The column's sort key: the API's field in server mode, the column's id in client mode. */
export const sortKey = <T,>(c: Column<T>, server: boolean) =>
  server ? c.sort : c.sortValue && c.id;

/**
 * The order a list is in when `query.sort` is absent: `given`, else the title column's `sortKey`
 * (`columns.find((c) => c.title) ?? columns[0]`), else the first column with one, else `""`.
 * Ascending, so no `-`.
 */
export const startSort = <T,>(columns: Column<T>[], server: boolean, given?: string): string => {
  if (given) return given;
  const title = columns.find((c) => c.title) ?? columns[0];
  const titleKey = title && sortKey(title, server);
  if (titleKey) return titleKey;
  for (const c of columns) {
    const k = sortKey(c, server);
    if (k) return k;
  }
  return "";
};

/**
 * The card above every list, drawn by `DataTable` from its columns (a page never adds its own): one
 * slim toggle, closed at first, that counts the filters on. Open, it shows only its icon and the
 * body holds the **Filters** group (the title column's search, one filter button per other column
 * with a filter, an `archivable` list's **Archived**, **Clear**) and the **Order** group (the order
 * combobox and its direction); Order sits at the right of the Filters group while both fit on one
 * line; when they don't, Order moves to the next line first, and only when the filters don't fit on
 * one line even alone does the search take a line of its own and the buttons wrap (`useBarLayout`,
 * 6.7.0 Step 56). It is judged minus `shellBonus`, so narrowing the window never brings a wider
 * layout back.
 * A list with nothing to search, filter,
 * sort or archive has no card.
 */
export function ListBar<T>({
  columns,
  query,
  onChange,
  server,
  defaultSort,
  archived,
  open: openProp,
  onOpenChange,
  sortInHeaders,
}: {
  columns: Column<T>[];
  query: ListQuery;
  /** Merges a patch into the query and drops what is empty or only spaces (DataTable's `update`). */
  onChange: (patch: ListQuery) => void;
  /** Server mode's filter declarations; absent in client mode. */
  server?: { filters?: Record<string, ColumnFilter> };
  /** The order the list is in when `query.sort` is absent (`startSort`, DataTable's `start`). */
  defaultSort?: string;
  /** An `archivable` list's Archived filter: the query's `archived` ("" not archived, "true", "all"). */
  archived?: { value: string; onChange: (v: string) => void };
  /** Whether the card is open, when the caller keeps it (DataTable unsticks the card then). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The list's headers sort (a `line` DataTable), so a bar that would hold only the sort isn't shown. */
  sortInHeaders?: boolean;
}) {
  const { t } = useTranslation();
  const isServer = server != null;
  const keyOf = (c: Column<T>) => filterKey(c, isServer);
  const specOf = (c: Column<T>): ColumnFilter | undefined => {
    const k = keyOf(c);
    if (!k) return undefined;
    return isServer
      ? server?.filters?.[k]
      : { kind: c.numeric ? "number" : c.filterOptions ? "select" : "text" };
  };
  const isOn = (c: Column<T>) => {
    const k = keyOf(c);
    return !!k && !!query[k];
  };

  const title = columns.find((c) => c.title) ?? columns[0];
  const search = title && specOf(title)?.kind === "text" ? keyOf(title) : undefined;
  const buttons = columns.filter((c) => (c !== title || !search) && keyOf(c) && specOf(c));
  const archivedOn = archived?.value === "true" || archived?.value === "all";
  const searchOn = !!search && !!query[search];
  // What the toggle counts: the filter buttons with a value, the Archived off its default, the search.
  const active = buttons.filter(isOn).length + (archivedOn ? 1 : 0) + (searchOn ? 1 : 0);
  const anyFilter = !!search || buttons.length > 0 || !!archived;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (v: boolean) => {
    setOwnOpen(v);
    onOpenChange?.(v);
  };
  const bodyId = useId();
  const filtersLabelId = useId();
  const orderInputId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const layout = useBarLayout(bodyRef, open, JSON.stringify(query));

  const sortable = columns.filter((c) => sortKey(c, isServer));
  const currentSort = query.sort ?? defaultSort ?? "";
  const sortColumn = sortable.find((c) => sortKey(c, isServer) === currentSort.replace(/^-/, ""));
  const activeSort = sortColumn ? (sortKey(sortColumn, isServer) ?? "") : "";
  const dir = currentSort.startsWith("-") ? -1 : 1;

  if (!search && !buttons.length && (!sortable.length || sortInHeaders) && !archived) return null;

  // The toggle's text: the count when anything is on, the plain words when nothing is; a list with
  // no sort says Filters, one with only a sort says Order.
  const toggleText = !anyFilter
    ? t("common:table.order")
    : active
      ? sortable.length
        ? t("common:table.filtersAndOrderOn", { count: active })
        : t("common:table.filtersOn", { count: active })
      : sortable.length
        ? t("common:table.filtersAndOrder")
        : t("common:table.filters");

  return (
    <div className="rounded-lg border border-border bg-surface shadow-lg">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        title={toggleText}
        // Open, the button shows only its icon; the text moves to its aria-label.
        aria-label={open ? toggleText : undefined}
        onClick={() => setOpen(!open)}
        className={cx(
          "rounded-lg",
          open
            ? "inline-flex size-9 items-center justify-center text-accent"
            : "flex h-9 w-full items-center gap-2 px-3 text-sm font-medium",
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {!open && toggleText}
      </button>
      {/* The body stays mounted while hidden, so typed text and open popovers keep their state. */}
      <div
        id={bodyId}
        ref={bodyRef}
        hidden={!open}
        data-bar={layout}
        className="flex flex-wrap items-start gap-x-6 gap-y-3 px-3 pb-3"
      >
        {anyFilter && (
          // biome-ignore lint/a11y/useSemanticElements: a group of controls under a text label, not a form field set; the step (6.7.0 Step 29) draws it as a div
          <div
            role="group"
            aria-labelledby={filtersLabelId}
            className={cx(
              "flex min-w-0 flex-col gap-1",
              layout === "one" ? "grow basis-0" : "basis-full",
              layout === "wrap" && "max-w-(--bar-room)",
            )}
          >
            <span id={filtersLabelId} className="text-sm font-medium text-muted">
              {t("common:table.filters")}
            </span>
            <div className="flex flex-wrap items-center gap-2" data-bar-filters>
              {search && (
                <div
                  data-bar-search
                  className={cx(
                    "relative min-w-48 grow",
                    layout === "wrap" ? "basis-full" : "max-w-xs basis-0",
                  )}
                >
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted"
                    aria-hidden
                  />
                  <input
                    type="search"
                    aria-label={t("common:table.searchBy", { column: title?.header ?? "" })}
                    placeholder={t("common:table.searchBy", { column: title?.header ?? "" })}
                    value={query[search] ?? ""}
                    onChange={(e) => onChange({ [search]: e.target.value })}
                    className={cx(inputClass, "pl-8")}
                  />
                </div>
              )}
              {buttons.map((c) => {
                const k = keyOf(c) ?? "";
                return (
                  <ColumnFilterButton
                    key={c.id}
                    column={c}
                    spec={specOf(c) as ColumnFilter}
                    value={query[k] ?? ""}
                    onChange={(v) => onChange({ [k]: v })}
                  />
                );
              })}
              {archived && <ArchivedFilterButton {...archived} />}
              {(columns.some(isOn) || archivedOn) && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    onChange({
                      ...Object.fromEntries(
                        columns.flatMap((c) => {
                          const k = keyOf(c);
                          return k ? [[k, ""]] : [];
                        }),
                      ),
                      ...(archived ? { archived: "" } : {}),
                    })
                  }
                >
                  {t("common:table.clear")}
                </Button>
              )}
            </div>
          </div>
        )}
        {sortable.length > 0 && (
          <div className="flex flex-col gap-1" data-bar-order>
            <label htmlFor={orderInputId} className="text-sm font-medium text-muted">
              {t("common:table.order")}
            </label>
            <div className="flex items-center gap-2">
              <Combobox
                id={orderInputId}
                className={cx(inputClass, "w-auto!")}
                value={activeSort}
                onChange={(v) => onChange({ sort: v })}
                options={sortable.map((c) => ({
                  value: sortKey(c, isServer) ?? "",
                  label: c.header,
                }))}
              />
              <Button
                variant="ghost"
                aria-label={t(dir === 1 ? "common:table.ascending" : "common:table.descending")}
                onClick={() => onChange({ sort: dir === 1 ? `-${activeSort}` : activeSort })}
              >
                {dir === 1 ? (
                  <ArrowUp className="size-4" aria-hidden />
                ) : (
                  <ArrowDown className="size-4" aria-hidden />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** A filter button and its native popover (light dismiss, Escape and focus handling come free). */
function ColumnFilterButton<T>({
  column,
  spec,
  value,
  onChange,
}: {
  column: Column<T>;
  spec: ColumnFilter;
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const scale = column.filterScale ?? 1;
  const [a = "", b = ""] = value.split("..");
  const [dates, setDates] = useState({ from: a, to: b });
  // A typed filter (`~ana`, Step 10) opens with its text in the box and nothing ticked.
  const typed = value.startsWith("~") ? value.slice(1) : "";
  const [q, setQ] = useState(typed);
  /** The form's checkboxes: the shown ones, or with `all` the hidden ones too. */
  const checkboxes = (from: Element, all = false) => [
    ...(from
      .closest("form")
      ?.querySelectorAll<HTMLInputElement>(
        all ? "fieldset label input" : "fieldset label:not([hidden]) input",
      ) ?? []),
  ];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const str = (k: string) => String(fd.get(k) ?? "").trim();
    const num = (k: string) => (str(k) ? String(Number(str(k)) * scale) : "");
    const range = (x: string, y: string) => (x || y ? `${x}..${y}` : "");
    onChange(
      spec.kind === "text"
        ? str("v")
        : spec.kind === "number"
          ? range(num("min"), num("max"))
          : spec.kind === "date"
            ? range(dates.from, dates.to)
            : pickOrTyped(fd.getAll("v").map(String)),
    );
    document.getElementById(id)?.hidePopover();
  };
  const unscale = (v: string) => (v ? String(Number(v) / scale) : "");
  const options =
    column.filterOptions ??
    (spec.kind === "select" ? (spec.options ?? []) : []).map((o) => ({ value: o, label: o }));
  const selected = typed ? [] : value.split(",");
  // A filter by an entity (a client, a project…) takes the typed text itself; a fixed list (a
  // status, an outcome) takes the values of the options the text leaves shown.
  const isEntity = spec.kind === "entity" || !!column.filterEntity;
  const needle = q.trim().toLowerCase();
  const shown = options.filter((o) => o.label.toLowerCase().includes(needle));
  const [ticked, setTicked] = useState(() => options.some((o) => selected.includes(o.value)));
  const pickOrTyped = (picked: string[]) =>
    picked.length
      ? picked.join(",")
      : !needle
        ? ""
        : isEntity
          ? `~${q.trim()}`
          : shown.map((o) => o.value).join(",");
  const applyOff =
    (spec.kind === "select" || spec.kind === "entity") &&
    !ticked &&
    !!needle &&
    !isEntity &&
    !shown.length;

  // What the button says for its value: the text, the picked name or their count, the range.
  // Only with a value: formatting an empty date or number would throw or say NaN.
  const fmt = (v: string) =>
    spec.kind === "date" ? formatDate(v) : formatNumber(Number(v) / scale);
  const display = !value
    ? ""
    : spec.kind === "text"
      ? value
      : typed
        ? typed
        : spec.kind === "select" || spec.kind === "entity"
          ? selected.length > 1
            ? String(selected.length)
            : (options.find((o) => o.value === selected[0])?.label ?? selected[0] ?? "")
          : a && b
            ? t("common:table.between", { from: fmt(a), to: fmt(b) })
            : a
              ? t("common:table.from", { value: fmt(a) })
              : t("common:table.upTo", { value: fmt(b) });

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={t(value ? "common:table.filterActive" : "common:table.filterBy", {
          column: column.header,
          value: display,
        })}
        className={cx(
          "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 font-medium",
          value
            ? "border-accent bg-accent-soft text-accent"
            : "border-border bg-surface hover:bg-surface-2",
        )}
      >
        <span className="max-w-60 truncate">
          {value
            ? t("common:table.filterValue", { column: column.header, value: display })
            : column.header}
        </span>
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </button>
      <div
        id={id}
        popover="auto"
        onToggle={(e) => {
          if (e.newState !== "open") return;
          setDates({ from: a, to: b });
          setQ(typed);
          // From the boxes, not the value: a box ticked and closed without Apply stays ticked.
          setTicked(
            [...e.currentTarget.querySelectorAll<HTMLInputElement>("fieldset label input")].some(
              (c) => c.checked,
            ),
          );
          const anchor = document.querySelector(`[popovertarget="${id}"]`);
          if (anchor) placePopover(anchor, e.currentTarget);
        }}
        className="fixed w-80 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-surface p-3 text-left font-normal text-fg shadow-lg backdrop:bg-black/20"
      >
        {/* Re-mounted when the applied value changes, so the defaults follow the URL. */}
        <form key={value} onSubmit={submit} className="flex flex-col gap-3">
          <p className="font-medium">{column.header}</p>
          {spec.kind === "text" && (
            <input
              name="v"
              type="search"
              aria-label={t("common:table.contains")}
              placeholder={t("common:table.contains")}
              defaultValue={value}
              className={inputClass}
            />
          )}
          {(spec.kind === "select" || spec.kind === "entity") && (
            <>
              <input
                type="search"
                aria-label={t("common:table.searchOptions", { column: column.header })}
                placeholder={t("common:table.searchOptions", { column: column.header })}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    checkboxes(e.currentTarget)[0]?.focus();
                  }
                }}
                className={inputClass}
              />
              {/* Non-matches are hidden, not unmounted, so their checked state still reaches FormData. */}
              <fieldset
                className="flex max-h-60 flex-col gap-1 overflow-y-auto"
                onChange={(e) =>
                  setTicked(checkboxes(e.currentTarget, true).some((c) => c.checked))
                }
                onKeyDown={(e) => {
                  const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!d || !(e.target instanceof HTMLInputElement)) return;
                  e.preventDefault();
                  const boxes = checkboxes(e.currentTarget);
                  const next = boxes[boxes.indexOf(e.target) + d];
                  if (next) next.focus();
                  else if (d < 0) e.currentTarget.parentElement?.querySelector("input")?.focus();
                }}
              >
                <legend className="sr-only">{column.header}</legend>
                {options.map((o) => (
                  <label
                    key={o.value}
                    hidden={!o.label.toLowerCase().includes(needle)}
                    className="flex min-h-8 items-center gap-2 [[hidden]]:hidden"
                  >
                    <input
                      type="checkbox"
                      name="v"
                      value={o.value}
                      defaultChecked={selected.includes(o.value)}
                    />
                    {o.label}
                  </label>
                ))}
                {!shown.length && (
                  <p role="status" className="text-muted">
                    {t("common:picker.none")}
                  </p>
                )}
              </fieldset>
              {needle && !ticked && (isEntity || shown.length > 0) && (
                <p role="status" className="text-muted">
                  {t("common:table.typedAll", { text: q.trim() })}
                </p>
              )}
            </>
          )}
          {spec.kind === "number" && (
            <fieldset className="flex flex-col gap-1">
              <legend className="sr-only">{column.header}</legend>
              <span className="flex gap-2">
                {[
                  { k: "min", label: t("common:table.min"), v: a },
                  { k: "max", label: t("common:table.max"), v: b },
                ].map(({ k, label, v }) => (
                  <input
                    key={k}
                    name={k}
                    type="number"
                    min={0}
                    step="any"
                    aria-label={label}
                    placeholder={label}
                    defaultValue={unscale(v)}
                    className={inputClass}
                  />
                ))}
              </span>
              {column.filterHint && <span className="text-muted">{column.filterHint}</span>}
            </fieldset>
          )}
          {spec.kind === "date" && (
            <DateRangePicker
              value={{ from: dates.from || undefined, to: dates.to || undefined }}
              onChange={(r) => setDates({ from: r.from ?? "", to: r.to ?? "" })}
            />
          )}
          <span className="flex justify-end gap-2">
            {value && (
              <Button
                variant="ghost"
                onClick={() => {
                  onChange("");
                  document.getElementById(id)?.hidePopover();
                }}
              >
                {t("common:table.clear")}
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={applyOff}>
              {t("common:table.apply")}
            </Button>
          </span>
        </form>
      </div>
    </>
  );
}

/**
 * An `archivable` list's Archived filter, the last filter button: Not archived (the default, no
 * `archived` in the query), Archived (`true`) or All (`all`). The button always says what the list shows.
 */
function ArchivedFilterButton({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  // The choices are drawn only while open: closed, their "Archived" would be one more on the page.
  const [open, setOpen] = useState(false);
  const current = value === "true" || value === "all" ? value : "";
  const choices = [
    { value: "", label: t("common:table.archived.no") },
    { value: "true", label: t("common:table.archived.only") },
    { value: "all", label: t("common:table.archived.all") },
  ];
  const display =
    current === "true"
      ? t("common:table.archived.only")
      : current === "all"
        ? t("common:table.archived.withAll")
        : t("common:table.archived.no");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onChange(String(new FormData(e.currentTarget).get("archived") ?? ""));
    document.getElementById(id)?.hidePopover();
  };

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={t("common:table.filterActive", {
          column: t("common:table.archived.label"),
          value: display,
        })}
        className={cx(
          "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 font-medium",
          current
            ? "border-accent bg-accent-soft text-accent"
            : "border-border bg-surface hover:bg-surface-2",
        )}
      >
        <span className="max-w-60 truncate">{display}</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </button>
      <div
        id={id}
        popover="auto"
        onToggle={(e) => {
          setOpen(e.newState === "open");
          if (e.newState !== "open") return;
          const anchor = document.querySelector(`[popovertarget="${id}"]`);
          const pop = e.currentTarget;
          // The choices mount with `open`; place once they are drawn so the height is real (it
          // flips the popover above the anchor when it would not fit below).
          if (anchor) requestAnimationFrame(() => placePopover(anchor, pop));
        }}
        className="fixed w-80 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-surface p-3 text-left font-normal text-fg shadow-lg backdrop:bg-black/20"
      >
        {/* Re-mounted when the applied value changes, so the default follows the URL. */}
        {open && (
          <form key={current} onSubmit={submit} className="flex flex-col gap-3">
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-2 font-medium">{t("common:table.archived.label")}</legend>
              {choices.map((c) => (
                <label key={c.value} className="flex min-h-8 items-center gap-2">
                  <input
                    type="radio"
                    name="archived"
                    value={c.value}
                    defaultChecked={c.value === current}
                  />
                  {c.label}
                </label>
              ))}
            </fieldset>
            <span className="flex justify-end gap-2">
              <Button type="submit" variant="primary">
                {t("common:table.apply")}
              </Button>
            </span>
          </form>
        )}
      </div>
    </>
  );
}
