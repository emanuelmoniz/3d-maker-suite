// @vitest-environment jsdom
import type { ColumnFilter } from "@3d-maker-suite/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../i18n.ts";
import { formatDate, formatNumber } from "../lib/format.ts";
import type { Column, ListQuery } from "./DataTable.tsx";
import { ListBar } from "./ListBar.tsx";

// The card above every list (Step 7, the card of Step 29): the text of each kind of value, the
// closed-at-first card and its toggle's four texts, no card without filters and sorts, and Clear
// keeping the sort. The layout of the groups is CSS, which jsdom does not lay out.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Row = { id: string };
type BarProps = {
  columns: Column<Row>[];
  query?: ListQuery;
  onChange?: (patch: ListQuery) => void;
  server?: { filters?: Record<string, ColumnFilter> };
  defaultSort?: string;
  archived?: { value: string; onChange: (v: string) => void };
};

const col = (id: string, header: string, extra: Partial<Column<Row>> = {}): Column<Row> => ({
  id,
  header,
  cell: () => "",
  ...extra,
});

let roots: Root[] = [];
const render = (props: BarProps) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ListBar<Row> query={{}} onChange={() => {}} {...props} />));
  return host;
};
const buttonsOf = (host: HTMLElement) => [...host.querySelectorAll("button")];
const byLabel = (host: HTMLElement, re: RegExp) =>
  buttonsOf(host).find((b) => re.test(b.getAttribute("aria-label") ?? ""));
const byText = (host: HTMLElement, text: string) =>
  buttonsOf(host).find((b) => b.textContent?.trim() === text);
/** The card's toggle and its body (Step 29): the toggle controls it with aria-controls. */
const card = (host: HTMLElement) => {
  const toggle = host.querySelector<HTMLButtonElement>("button[aria-expanded]");
  const body = toggle && document.getElementById(toggle.getAttribute("aria-controls") ?? "");
  if (!toggle || !body) throw new Error("no card");
  return { toggle, body };
};

afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("ListBar", () => {
  it("says the text of each kind of value", () => {
    const columns = [
      col("title", "Title"),
      col("notes", "Notes", { filter: "notes" }),
      col("client", "Client", {
        filter: "clientId",
        filterOptions: [
          { value: "c1", label: "Ana Pereira" },
          { value: "c2", label: "Joana" },
        ],
      }),
      col("status", "Status", {
        filter: "status",
        filterOptions: [{ value: "open", label: "Open" }],
      }),
      col("duration", "Duration", { filter: "durationSec", numeric: true, filterScale: 60 }),
      col("started", "Started", { filter: "startedAt" }),
    ];
    const host = render({
      columns,
      query: {
        notes: "glue",
        clientId: "c1",
        status: "open,done",
        durationSec: "1200..3600",
        startedAt: "2026-12-01",
      },
      server: {
        filters: {
          notes: { kind: "text" },
          clientId: { kind: "entity" },
          status: { kind: "select" },
          durationSec: { kind: "number" },
          startedAt: { kind: "date" },
        },
      },
    });
    const text = (re: RegExp) => byLabel(host, re)?.textContent;
    expect(text(/^Filter by Notes/)).toBe("Notes: glue");
    expect(byLabel(host, /^Filter by Notes/)?.getAttribute("aria-label")).toBe(
      "Filter by Notes: glue",
    );
    expect(text(/^Filter by Client/)).toBe("Client: Ana Pereira");
    expect(text(/^Filter by Status/)).toBe("Status: 2");
    expect(text(/^Filter by Duration/)).toBe(
      `Duration: ${formatNumber(20)} to ${formatNumber(60)}`,
    );
    expect(text(/^Filter by Started/)).toBe(`Started: from ${formatDate("2026-12-01")}`);
    // An accent button says its value; one without does not.
    expect(byLabel(host, /^Filter by Notes/)?.className).toContain("bg-accent-soft");
  });

  // Step 29: the card, closed at first, with the toggle's four texts.
  it("starts closed: the body is hidden and the toggle says Filters & Order", () => {
    const columns = [
      col("title", "Title", { title: true, filter: "title", sort: "title" }),
      col("notes", "Notes", { filter: "notes" }),
    ];
    const host = render({
      columns,
      server: { filters: { title: { kind: "text" }, notes: { kind: "text" } } },
    });
    const { toggle, body } = card(host);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent?.trim()).toBe("Filters & Order");
    expect(toggle.getAttribute("title")).toBe("Filters & Order");
    expect(body.hasAttribute("hidden")).toBe(true);
    // Closed, the filter buttons and the combobox are not visible: they sit in the hidden body.
    const notes = byLabel(host, /^Filter by Notes/);
    expect(notes && body.contains(notes)).toBe(true);
    expect(body.contains(body.querySelector('input[role="combobox"]'))).toBe(true);
  });

  it("the toggle's text in its four forms, with a count when something is on", () => {
    const columns = [
      col("title", "Title", { title: true, filter: "title", sort: "title" }),
      col("notes", "Notes", { filter: "notes" }),
    ];
    const server = {
      filters: { title: { kind: "text" as const }, notes: { kind: "text" as const } },
    };
    const toggleText = (host: HTMLElement) =>
      host.querySelector("button[aria-expanded]")?.textContent?.trim();
    // Filters and a sort: the plain words, and the count when a filter or the search is on.
    expect(toggleText(render({ columns, server }))).toBe("Filters & Order");
    expect(toggleText(render({ columns, server, query: { notes: "x" } }))).toBe(
      "Filters & Order (1)",
    );
    expect(toggleText(render({ columns, server, query: { title: "x" } }))).toBe(
      "Filters & Order (1)",
    );
    // No sort: the toggle says Filters.
    const noSort = render({
      columns: [col("title", "Title", { title: true }), col("notes", "Notes", { filter: "notes" })],
      server,
    });
    expect(toggleText(noSort)).toBe("Filters");
    expect(
      toggleText(
        render({
          columns: [
            col("title", "Title", { title: true }),
            col("notes", "Notes", { filter: "notes" }),
          ],
          server,
          query: { notes: "x" },
        }),
      ),
    ).toBe("Filters (1)");
    // Only a sort: Order.
    expect(
      toggleText(
        render({ columns: [col("name", "Name", { title: true, sortValue: (r) => r.id })] }),
      ),
    ).toBe("Order");
  });

  it("open: the Filters group and the Order combobox; the toggle keeps only its aria-label", () => {
    const columns = [
      col("title", "Title", { title: true, filter: "title", sort: "title" }),
      col("notes", "Notes", { filter: "notes" }),
    ];
    const host = render({
      columns,
      server: { filters: { title: { kind: "text" }, notes: { kind: "text" } } },
    });
    const { toggle, body } = card(host);
    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(body.hasAttribute("hidden")).toBe(false);
    // Open, the button shows only its icon; the text moves to its aria-label.
    expect(toggle.textContent?.trim()).toBe("");
    expect(toggle.getAttribute("aria-label")).toBe("Filters & Order");
    const group = body.querySelector('[role="group"]');
    const label = group && document.getElementById(group.getAttribute("aria-labelledby") ?? "");
    expect(label?.textContent?.trim()).toBe("Filters");
    const combo = body.querySelector<HTMLInputElement>('input[role="combobox"]');
    const orderLabel = body.querySelector("label");
    expect(orderLabel?.textContent?.trim()).toBe("Order");
    expect(orderLabel?.getAttribute("for")).toBe(combo?.id);
  });

  it("has no bar without filters and sorts", () => {
    const host = render({ columns: [col("title", "Title")] });
    expect(host.innerHTML).toBe("");
  });

  it("Clear keeps the sort", () => {
    const onChange = vi.fn();
    const host = render({
      columns: [col("name", "Name", { filterValue: (r) => r.id, sortValue: (r) => r.id })],
      query: { sort: "name", name: "x" },
      onChange,
    });
    act(() => byText(host, "Clear")?.click());
    expect(onChange).toHaveBeenCalledWith({ name: "" });
  });

  // Step 9: Archived is the last filter button, with Not archived, Archived and All.
  it("Archived: the three choices and the query each gives", () => {
    // jsdom has no popover API; the button only hides the popover after applying.
    const proto = HTMLElement.prototype as { hidePopover?: () => void };
    proto.hidePopover ??= () => {};
    const columns = [col("name", "Name", { filter: "name" })];
    const server = { filters: { name: { kind: "text" } as ColumnFilter } };
    const archivedButton = (host: HTMLElement) => byLabel(host, /^Filter by Archived/);

    const shown: [string, string, boolean][] = [
      ["", "Not archived", false],
      ["true", "Archived", true],
      ["all", "With archived", true],
    ];
    for (const [value, text, on] of shown) {
      const host = render({ columns, server, archived: { value, onChange: () => {} } });
      const b = archivedButton(host);
      expect(b?.textContent).toBe(text);
      expect(b?.getAttribute("aria-label")).toBe(`Filter by Archived: ${text}`);
      expect(b?.className.includes("bg-accent-soft")).toBe(on);
      // It counts among the filters only when it isn't on the default.
      expect(host.querySelector("button[aria-expanded]")?.textContent).toBe(
        on ? "Filters (1)" : "Filters",
      );
      expect(!!byText(host, "Clear")).toBe(on);
    }

    const choices: [string, string][] = [
      ["Not archived", ""],
      ["Archived", "true"],
      ["All", "all"],
    ];
    for (const [label, query] of choices) {
      const onChange = vi.fn();
      const host = render({ columns, server, archived: { value: "true", onChange } });
      // Closed, the choices aren't drawn; jsdom has no popover API, so open it by its event.
      expect(host.querySelector("input[type=radio]")).toBeNull();
      const popover = host.querySelector(
        `[id="${archivedButton(host)?.getAttribute("popovertarget")}"]`,
      );
      act(() => popover?.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" })));
      const radio = [...host.querySelectorAll<HTMLInputElement>("input[type=radio]")].find(
        (r) => r.parentElement?.textContent?.trim() === label,
      );
      if (!radio) throw new Error(`no ${label} choice`);
      act(() => radio.click());
      act(() => byText(host, "Apply")?.click());
      expect(onChange).toHaveBeenCalledWith(query);
    }
  });

  // Step 10: Apply in a filter with options, with Ana Pereira (c1), Joana (c2) and Rui (c3).
  describe("typed filter", () => {
    const proto = HTMLElement.prototype as { hidePopover?: () => void };
    proto.hidePopover ??= () => {};
    const clients = [
      { value: "c1", label: "Ana Pereira" },
      { value: "c2", label: "Joana" },
      { value: "c3", label: "Rui" },
    ];
    const outcomes = [
      { value: "done", label: "Done" },
      { value: "failed", label: "Failed" },
    ];
    const setup = (kind: "entity" | "select", value = "") => {
      const onChange = vi.fn();
      const isClient = kind === "entity";
      const key = isClient ? "clientId" : "outcome";
      const host = render({
        columns: [
          col("title", "Title"),
          col(key, isClient ? "Client" : "Outcome", {
            filter: key,
            filterOptions: isClient ? clients : outcomes,
          }),
        ],
        query: value ? { [key]: value } : {},
        server: { filters: { [key]: { kind } } },
        onChange,
      });
      const button = byLabel(host, /^Filter by (Client|Outcome)/);
      const popover = host.querySelector<HTMLElement>(
        `[id="${button?.getAttribute("popovertarget")}"]`,
      );
      if (!button || !popover) throw new Error("no filter button");
      act(() => popover.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" })));
      const box = popover.querySelector<HTMLInputElement>("input[type=search]");
      if (!box) throw new Error("no search box");
      const type = (text: string) =>
        act(() => {
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
          set?.call(box, text);
          box.dispatchEvent(new Event("input", { bubbles: true }));
        });
      const tick = (label: string) => {
        const input = [...popover.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].find(
          (c) => c.parentElement?.textContent?.trim() === label,
        );
        if (!input) throw new Error(`no ${label}`);
        act(() => input.click());
      };
      const apply = () => buttonsOf(popover).find((b) => b.textContent?.trim() === "Apply");
      const status = () =>
        [...popover.querySelectorAll('[role="status"]')].map((p) => p.textContent).join(" | ");
      const submit = () =>
        act(() =>
          popover
            .querySelector("form")
            ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
        );
      return { onChange, button, box, type, tick, apply, status, submit };
    };

    it("1. something ticked: the ticked ids, whatever is typed", () => {
      const f = setup("entity");
      f.type("ana");
      f.tick("Joana");
      act(() => f.apply()?.click());
      expect(f.onChange).toHaveBeenCalledWith({ clientId: "c2" });
    });

    it("2. an entity, nothing ticked, text typed: the text itself, says so", () => {
      const f = setup("entity");
      f.type("ana");
      expect(f.status()).toBe('Apply shows everything with "ana".');
      act(() => f.apply()?.click());
      expect(f.onChange).toHaveBeenCalledWith({ clientId: "~ana" });
      // Also with no option shown: the server knows more clients than the options.
      const g = setup("entity");
      g.type("zzz");
      expect(g.apply()?.disabled).toBe(false);
      act(() => g.apply()?.click());
      expect(g.onChange).toHaveBeenCalledWith({ clientId: "~zzz" });
    });

    it("3. a fixed list: the values of the options shown; none shown, Apply is off", () => {
      const f = setup("select");
      f.type("fail");
      act(() => f.apply()?.click());
      expect(f.onChange).toHaveBeenCalledWith({ outcome: "failed" });
      const g = setup("select");
      g.type("zzz");
      expect(g.apply()?.disabled).toBe(true);
    });

    it("4. nothing ticked, nothing typed: no filter", () => {
      const f = setup("entity");
      act(() => f.apply()?.click());
      expect(f.onChange).toHaveBeenCalledWith({ clientId: "" });
      expect(f.status()).toBe("");
    });

    it("5. a ~text value opens with the text typed and nothing ticked; Enter applies", () => {
      const f = setup("entity", "~ana");
      expect(f.button.textContent).toBe("Client: ana");
      expect(f.box.value).toBe("ana");
      const ticked = document.querySelectorAll<HTMLInputElement>("input[type=checkbox]:checked");
      expect(ticked).toHaveLength(0);
      expect(f.status()).toBe('Apply shows everything with "ana".');
      // Enter in the box submits the form (the browser's implicit submission).
      f.type("joa");
      f.submit();
      expect(f.onChange).toHaveBeenCalledWith({ clientId: "~joa" });
    });
  });

  // Step 28: Order names the order the list is in; "As listed" is gone, the direction is never off.
  it("Order offers only the sortable columns and names the start order", () => {
    const columns = [col("name", "Name", { title: true, sortValue: (r) => r.id })];
    const host = render({ columns, defaultSort: "name" });
    // With no query.sort, the combobox shows the start order's column, not an "As listed" entry.
    const combo = host.querySelector<HTMLInputElement>('input[role="combobox"]');
    expect(combo?.value).toBe("Name");
    expect(host.querySelector("label")?.textContent?.trim()).toBe("Order");
    expect([...host.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())).toEqual(
      ["Name"],
    );
    expect(byLabel(host, /^(Ascending|Descending)$/)?.disabled).toBe(false);
  });

  it("Clear sets Archived back to Not archived", () => {
    const onChange = vi.fn();
    const host = render({
      columns: [col("name", "Name", { filter: "name" })],
      server: { filters: { name: { kind: "text" } } },
      query: { name: "x" },
      onChange,
      archived: { value: "all", onChange: () => {} },
    });
    act(() => byText(host, "Clear")?.click());
    expect(onChange).toHaveBeenCalledWith({ name: "", archived: "" });
  });
});
