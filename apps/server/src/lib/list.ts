import type { DateRangeQuery, Page, PaginationQuery, TaggableType } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import {
  type AnyColumn,
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lt,
  lte,
  type SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";

const { taggings } = schema;

/** `column IN ids`, or nothing when the filter is absent (drop-in for `where` arrays). */
export const inIds = (column: AnyColumn, ids?: string[]) =>
  ids ? inArray(column, ids) : undefined;

/** Rows carrying ANY of the tags (`?tagId=a,b`), or nothing when the filter is absent. */
export const taggedWith = (db: Db, type: TaggableType, idColumn: AnyColumn, tagIds?: string[]) =>
  tagIds
    ? inArray(
        idColumn,
        db
          .select({ id: taggings.entityId })
          .from(taggings)
          .where(and(eq(taggings.entityType, type), inArray(taggings.tagId, tagIds))),
      )
    : undefined;

/** `from <= column < to` on a UTC ISO-string column. Reusable by stats queries. */
export const dateRange = (column: SQLWrapper, { from, to }: DateRangeQuery) =>
  and(from ? gte(column, from) : undefined, to ? lt(column, to) : undefined);

/** Maps `?sort=-name` onto a whitelisted column map. */
export function orderBy(columns: Record<string, SQLWrapper>, sort: string) {
  const desc_ = sort.startsWith("-");
  const column = columns[desc_ ? sort.slice(1) : sort];
  if (!column) throw new Error(`Unknown sort field: ${sort}`);
  return (desc_ ? desc : asc)(column);
}

/** One parsed column filter (see `filterSchema` in core): list -> IN, text -> contains, range -> bounds. */
export function columnFilter(column: SQLWrapper, v: unknown): SQL | undefined {
  if (v == null) return undefined;
  if (Array.isArray(v)) return inArray(column, v);
  if (typeof v === "string") return sql`instr(lower(${column}), lower(${v})) > 0`;
  // An `entity` filter's text: its list must have gone through `withEntities` first.
  if (typeof v === "object" && "contains" in v)
    throw new Error("Entity filter text needs withEntities");
  if (typeof v === "object" && "min" in v) {
    const { min, max } = v as { min?: number; max?: number };
    return and(
      min != null ? gte(column, min) : undefined,
      max != null ? lte(column, max) : undefined,
    );
  }
  return dateRange(column, v as DateRangeQuery);
}

export interface ListOptions {
  /** Sortable fields (API name -> column or SQL expression). The first key is the default, ascending. */
  sort: Record<string, SQLWrapper>;
  /** Overrides the default sort, e.g. "-startedAt". */
  defaultSort?: string;
  /** Column the `from`/`to` range applies to. Omit if the table has no date filter. */
  dateColumn?: AnyColumn;
  /** Column filters (query key -> column or SQL expression), parsed by `listQuery`'s column filters. */
  filters?: Record<string, SQLWrapper>;
  /** Columns to select instead of the whole row, e.g. the row plus joined names. */
  select?: Record<string, SQLWrapper>;
  /** Entity filters, already built with `inIds`/`eq`; undefined entries are ignored. */
  where?: (SQL | undefined)[];
}

/** A list's `where`: its own conditions, the date range and the column filters of `q`. */
export const listWhere = (
  q: DateRangeQuery,
  o: Pick<ListOptions, "where" | "dateColumn" | "filters">,
) =>
  and(
    ...(o.where ?? []),
    o.dateColumn && dateRange(o.dateColumn, q),
    ...Object.entries(o.filters ?? {}).map(([k, column]) =>
      columnFilter(column, (q as Record<string, unknown>)[k]),
    ),
  );

/** One-stop list endpoint: filters + sort + pagination + total. */
export function listPage<T extends SQLiteTable>(
  db: Db,
  table: T,
  q: PaginationQuery & DateRangeQuery & { sort?: string },
  o: ListOptions,
): Page<T["$inferSelect"]> {
  const where = listWhere(q, o);
  const defaultSort = o.defaultSort ?? (Object.keys(o.sort)[0] as string);
  const items = db
    .select(o.select as never)
    .from(table as SQLiteTable)
    .where(where)
    // Rows that tie keep one order on every page, or paging through a list could miss some.
    .orderBy(orderBy(o.sort, q.sort ?? defaultSort), sql`${table}.rowid`)
    .limit(q.pageSize)
    .offset((q.page - 1) * q.pageSize)
    .all() as T["$inferSelect"][];
  const total =
    db
      .select({ n: count() })
      .from(table as SQLiteTable)
      .where(where)
      .get()?.n ?? 0;
  return { items, page: q.page, pageSize: q.pageSize, total };
}
