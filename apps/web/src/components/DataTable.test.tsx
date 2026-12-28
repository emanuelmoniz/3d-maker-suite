// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../i18n.ts";
import { type Column, DataTable, type Selection } from "./DataTable.tsx";
import { SelectionBar } from "./SelectionBar.tsx";

// Step 12: a list is one line per row while it fits, else cards with labelled fields (ADR-0028).
// jsdom lays nothing out, so the widths are faked: a list drawn as `line` is `lineWidth` wide, its
// box `boxWidth`.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Row = { id: string; name: string; email: string; note?: string };

let lineWidth = 500;
let boxWidth = 800;
let resize: (() => void) | undefined;

beforeEach(() => {
  lineWidth = 500;
  boxWidth = 800;
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.getAttribute("data-layout") === "line" ? lineWidth : 300;
  });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => boxWidth);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        resize = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const columns: Column<Row>[] = [
  { id: "name", header: "Name", title: true, cell: (r) => r.name },
  { id: "email", header: "Email", cell: (r) => r.email },
  { id: "note", header: "Note", cell: (r) => r.note },
  {
    id: "typed",
    header: "Typed",
    cell: (r) => <input aria-label={`Typed ${r.name}`} />,
  },
  {
    id: "actions",
    header: "Actions",
    rowActions: "corner",
    cell: (r) => (
      <button type="button" aria-label={`Delete ${r.name}`}>
        x
      </button>
    ),
  },
];
const select: Selection<Row> = { can: true, name: (r) => r.name, bar: () => null };
const ana = { id: "1", name: "Ana", email: "ana@example.com" };
const rui = { id: "2", name: "Rui", email: "rui@example.com", note: "Calls first" };

function render(rows: Row[]) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  const qc = new QueryClient();
  const draw = (r: Row[]) =>
    act(() =>
      root.render(
        <QueryClientProvider client={qc}>
          <DataTable
            label="Clients"
            columns={columns}
            rows={r}
            rowKey={(x) => x.id}
            select={select}
          />
        </QueryClientProvider>,
      ),
    );
  draw(rows);
  return { host, draw };
}
const layoutOf = (host: HTMLElement) => host.querySelector("table")?.getAttribute("data-layout");
const cellsOf = (host: HTMLElement, rowIndex: number) =>
  [...host.querySelectorAll("tbody tr")][rowIndex]?.querySelectorAll("td") ?? [];

describe("DataTable layouts", () => {
  it("is one line per row when it fits, cards when it doesn't", () => {
    expect(layoutOf(render([ana]).host)).toBe("line");
    lineWidth = 1200;
    expect(layoutOf(render([ana]).host)).toBe("several");
  });

  it("labels every field but the title, the checkbox and the actions", () => {
    lineWidth = 1200;
    const { host } = render([ana]);
    const labels = [...cellsOf(host, 0)].map(
      (td) => td.querySelector("[aria-hidden]")?.textContent ?? null,
    );
    // select, name, email, note, typed, actions
    expect(labels).toEqual([null, null, "Email", "Note", "Typed", null]);
  });

  it("shows a dash for an empty field, also when the cell draws nothing", () => {
    const { host } = render([ana]);
    const note = cellsOf(host, 0)[3];
    const value = note?.querySelector("span:not([aria-hidden])");
    expect(value?.className).toContain("empty:before:content-['–']");
    expect(value?.childNodes.length).toBe(0);
    // Not for the checkbox and the actions: their content sits in the cell itself.
    expect(cellsOf(host, 0)[0]?.firstElementChild?.tagName).toBe("INPUT");
    expect(cellsOf(host, 0)[5]?.firstElementChild?.tagName).toBe("BUTTON");
  });

  it("keeps the table's roles in both layouts", () => {
    for (const w of [500, 1200]) {
      lineWidth = w;
      const { host } = render([ana, rui]);
      expect(host.querySelector("table")?.getAttribute("role")).toBe("table");
      expect(host.querySelectorAll('[role="row"]').length).toBe(3);
      expect(host.querySelectorAll('[role="columnheader"]').length).toBe(6);
      expect(host.querySelectorAll('[role="cell"]').length).toBe(12);
    }
  });

  it("has a Select all above the cards, with the same name as the header's", () => {
    lineWidth = 1200;
    const { host } = render([ana, rui]);
    const boxes = [
      ...host.querySelectorAll<HTMLInputElement>(
        'input[aria-label="Select all matching rows, on every page"]',
      ),
    ];
    expect(boxes.length).toBe(2);
    expect(boxes[0]?.closest("th")).toBeNull();
    expect(boxes[1]?.closest("th")).not.toBeNull();
    act(() => boxes[0]?.click());
    expect(host.querySelectorAll<HTMLInputElement>("tbody input:checked").length).toBe(2);
  });

  it("keeps a cell's text and focus when the layout changes", () => {
    const { host } = render([ana]);
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Typed Ana"]');
    if (!input) throw new Error("no input");
    act(() => input.focus());
    input.value = "half typed";
    lineWidth = 1200;
    act(() => resize?.());
    expect(layoutOf(host)).toBe("several");
    expect(host.querySelector('input[aria-label="Typed Ana"]')).toBe(input);
    expect(input.value).toBe("half typed");
    expect(document.activeElement).toBe(input);
    // Back to `line` once the box holds what `line` needed.
    boxWidth = 1200;
    act(() => resize?.());
    expect(layoutOf(host)).toBe("line");
    expect(document.activeElement).toBe(input);
  });

  it("waits for the focus to leave a card before new rows switch the layout", () => {
    const { host, draw } = render([ana]);
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Typed Ana"]');
    act(() => input?.focus());
    lineWidth = 1200;
    draw([ana, rui]);
    expect(layoutOf(host)).toBe("line");
    act(() => input?.blur());
    expect(layoutOf(host)).toBe("several");
  });
});

// Step 6: a client list's ticked row that leaves `rows` isn't ticked any more, so the bar counts
// what is left.
describe("DataTable client selection", () => {
  const bar: Selection<Row>["bar"] = (s) => (
    <SelectionBar count={s.rows.length} onClear={s.clear} />
  );

  it("a ticked row that leaves the rows leaves the bar's count", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    const qc = new QueryClient();
    const draw = (r: Row[]) =>
      act(() =>
        root.render(
          <QueryClientProvider client={qc}>
            <DataTable
              label="Clients"
              columns={columns}
              rows={r}
              rowKey={(x) => x.id}
              select={{ can: true, name: (x) => x.name, bar }}
            />
          </QueryClientProvider>,
        ),
      );
    draw([ana, rui]);
    act(() => host.querySelector<HTMLInputElement>('input[aria-label="Select Ana"]')?.click());
    expect(host.textContent).toContain("1 selected");
    draw([rui]);
    expect(host.textContent).not.toContain("1 selected");
  });
});

// Step 28: the order the rows start in, when the query has no sort.
describe("DataTable start order", () => {
  const sortable: Column<Row>[] = [
    {
      id: "name",
      header: "Name",
      title: true,
      cell: (r) => r.name,
      sortValue: (r) => r.name.toLowerCase(),
    },
    { id: "id", header: "Id", numeric: true, cell: (r) => r.id, sortValue: (r) => Number(r.id) },
  ];
  // Rui first in the file, so the start order is what shows, not the file's.
  const rows: Row[] = [rui, ana];

  const draw = (defaultSort?: string) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    const qc = new QueryClient();
    act(() =>
      root.render(
        <QueryClientProvider client={qc}>
          <DataTable
            label="Rows"
            columns={sortable}
            rows={rows}
            rowKey={(x) => x.id}
            defaultSort={defaultSort}
          />
        </QueryClientProvider>,
      ),
    );
    return [...host.querySelectorAll("tbody tr")].map((tr) => tr.querySelector("td")?.textContent);
  };

  it("a client list without a sort shows its rows by the title, ascending", () => {
    expect(draw()).toEqual(["Ana", "Rui"]);
  });

  it("defaultSort picks the start, descending with a -", () => {
    expect(draw("-id")).toEqual(["Rui", "Ana"]);
  });
});
