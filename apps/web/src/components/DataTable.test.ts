import { describe, expect, it } from "vitest";
import { type Column, viewOf } from "./DataTable.tsx";

// Step 10: client mode's `viewOf` with a typed filter (`~text`) on a column with options.

type Row = { id: string; client: string };
const rows: Row[] = [
  { id: "o1", client: "c1" },
  { id: "o2", client: "c2" },
  { id: "o3", client: "c3" },
  { id: "o4", client: "c4" },
];
const columns: Column<Row>[] = [
  {
    id: "client",
    header: "Client",
    cell: (r) => r.client,
    filterValue: (r) => r.client,
    filterEntity: true,
    filterOptions: [
      { value: "c1", label: "Ana Pereira" },
      { value: "c2", label: "Joana" },
      { value: "c3", label: "Rui" },
      { value: "c4", label: "Pereira, Rita" },
    ],
  },
];
const ids = (q: Record<string, string>) => viewOf(columns, rows, q).map((r) => r.id);

describe("viewOf", () => {
  it("keeps the rows whose option's label holds a ~text, any case", () => {
    expect(ids({ client: "~ANA" })).toEqual(["o1", "o2"]);
    expect(ids({ client: "~zzz" })).toEqual([]);
  });

  it("keeps picked ids as before", () => {
    expect(ids({ client: "c1,c3" })).toEqual(["o1", "o3"]);
  });

  it("does not split a ~text on its comma", () => {
    expect(ids({ client: "~pereira, r" })).toEqual(["o4"]);
  });
});
