import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import type { Column } from "./DataTable.tsx";

/**
 * The "#" column of a numbered list (6.8.0 Step 55): the plain number, linked to the same page as
 * the list's title column. It sorts by the server's `number` key and filters it from–to.
 */
export const numberColumn = <T extends { number: number }>(
  t: TFunction,
  link: (row: T, text: string) => ReactNode,
): Column<T> => ({
  id: "number",
  header: t("common:table.number"),
  numeric: true,
  width: "5rem",
  cell: (row) => link(row, String(row.number)),
  sort: "number",
  filter: "number",
});
