import { describe, expect, it } from "vitest";
import { type Column, viewOf } from "./DataTable.tsx";
import { startSort } from "./ListBar.tsx";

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

// Step 5h: a `filterValue` that is a list of strings — a row matches when any of them is picked.
describe("viewOf with a list filterValue", () => {
  type Row = { id: string; types: string[] };
  const rows: Row[] = [
    { id: "a", types: ["project", "print"] },
    { id: "b", types: ["print"] },
    { id: "c", types: ["spool"] },
  ];
  const columns: Column<Row>[] = [
    {
      id: "types",
      header: "Used in",
      cell: () => "",
      filterValue: (r) => r.types,
      filterOptions: [
        { value: "project", label: "Projects" },
        { value: "print", label: "Prints" },
        { value: "spool", label: "Spools" },
      ],
    },
  ];
  const ids = (q: Record<string, string>) => viewOf(columns, rows, q).map((r) => r.id);

  it("one match of two picks the row", () => {
    expect(ids({ types: "print" })).toEqual(["a", "b"]);
    expect(ids({ types: "project,spool" })).toEqual(["a", "c"]);
  });

  it("no picked value leaves none", () => {
    expect(ids({ types: "zzz" })).toEqual([]);
  });

  it("~text matches when any of their labels holds it", () => {
    expect(ids({ types: "~prints" })).toEqual(["a", "b"]);
    expect(ids({ types: "~spool" })).toEqual(["c"]);
  });
});

// Step 28: the order a list is in when the query has no sort.
describe("startSort", () => {
  const named: Column<Row>[] = [
    { id: "name", header: "Name", title: true, cell: () => "", sortValue: (r) => r.client },
    { id: "other", header: "Other", cell: () => "" },
  ];
  const titleless: Column<Row>[] = [
    { id: "a", header: "A", cell: () => "" },
    { id: "client", header: "Client", cell: () => "", sortValue: (r) => r.client },
  ];
  const plain: Column<Row>[] = [{ id: "client", header: "Client", cell: () => "" }];

  it("given wins", () => {
    expect(startSort(named, false, "-total")).toBe("-total");
  });

  it("the title column, when it sorts", () => {
    expect(startSort(named, false)).toBe("name");
  });

  it("the first sortable column when the title has none", () => {
    expect(startSort(titleless, false)).toBe("client");
  });

  it("no sortable column at all is no start", () => {
    expect(startSort(plain, false)).toBe("");
  });
});
