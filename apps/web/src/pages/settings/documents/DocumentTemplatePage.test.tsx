// @vitest-environment jsdom
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  type DocumentContent,
  type DocumentTemplate,
  type DocumentTemplateRow,
} from "@3d-maker-suite/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadNamespace } from "../../../i18n.ts";
import DocumentTemplatePage from "./DocumentTemplatePage.tsx";

// The template editor page (6.5.0 Step 8): the section list's add, order, copy and remove, a
// section moved to another zone, Save, and the preview's click. The rich-text editor and pdf.js
// have their own tests; here they are stand-ins.

vi.mock("../../../components/richText/index.tsx", () => ({
  LazyRichTextEditor: ({ label }: { label: string }) => <textarea aria-label={label} readOnly />,
  LazyRichInlineEditor: ({ label }: { label: string }) => <textarea aria-label={label} readOnly />,
}));
vi.mock("../../../components/PdfPages.tsx", () => ({
  PdfPages: ({
    data,
    overlay,
    onPages,
  }: {
    data?: ArrayBuffer;
    overlay?: (page: number) => React.ReactNode;
    onPages?: (n: number) => void;
  }) => {
    useEffect(() => {
      if (data) onPages?.(2);
    }, [data, onPages]);
    return data ? <div data-testid="pdf">{overlay?.(0)}</div> : null;
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BUILT_IN = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
const ROW: DocumentTemplateRow = {
  ...structuredClone(BUILT_IN),
  builtIn: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};
const sectionOf = (c: DocumentContent, type: string) => {
  for (const zone of ["header", "body", "footer"] as const) {
    const s = c[zone].sections.find((x) => x.type === type);
    if (s) return s;
  }
  throw new Error(`no ${type}`);
};
const WINDOW = sectionOf(BUILT_IN.content, "envelopeWindow");
const LINES = sectionOf(BUILT_IN.content, "linesTable");

let root: Root | null = null;
let calls: { method: string; url: string; body: unknown }[] = [];
let stored: DocumentTemplateRow = ROW;

beforeAll(() =>
  Promise.all(["settings", "common", "costs", "users"].map((ns) => loadNamespace(ns))),
);
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function serve() {
  calls = [];
  stored = structuredClone(ROW);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });
      if (url === "/api/document-templates" && method === "GET") return json([stored]);
      if (url === `/api/document-templates/${ROW.id}` && method === "PATCH") {
        stored = { ...stored, ...body, updatedAt: "2026-12-10T10:00:00.000Z" };
        return json(stored);
      }
      if (url === "/api/document-templates" && method === "POST")
        return json({ ...body, id: "t-new", isDefault: false, builtIn: false }, 201);
      if (url === "/api/costs/document-templates/preview")
        return json({
          pdf: btoa("%PDF"),
          page: { width: 595.28, height: 841.89 },
          boxes: [
            { sectionId: WINDOW.id, page: 0, x: 311, y: 141, width: 241, height: 113 },
            { sectionId: LINES.id, page: 0, x: 57, y: 400, width: 481, height: 120 },
          ],
        });
      return json({ error: { code: "not_found" } }, 404);
    }),
  );
}

async function open(url: string, units: "metric" | "imperial" = "metric") {
  serve();
  const rootRoute = createRootRoute({ component: Outlet });
  const routes = [
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/settings/documents",
      component: () => <p>Templates</p>,
    }),
    ...["/settings/documents/new", "/settings/documents/$id"].map((path) =>
      createRoute({ getParentRoute: () => rootRoute, path, component: DocumentTemplatePage }),
    ),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  // Loaded before it is drawn: a first load finishing later would mount the page again and drop
  // what a test clicked.
  await router.load();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["branding"], { logo: null, favicon: null, "company-logo": null });
  qc.setQueryData(["preferences"], { values: { units }, dataDir: "" });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <QueryClientProvider client={qc}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  });
  await until(() => host.querySelector("nav"));
  return { host, router };
}

/** Waits for `find` to give something, a few turns at a time. */
async function until<T>(find: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const found = find();
    if (found) return found;
    if (Date.now() > end) throw new Error("not found in time");
    await act(() => new Promise((r) => setTimeout(r, 20)));
  }
}

const byLabel = (host: HTMLElement, label: string) =>
  host.querySelector<HTMLElement>(`[aria-label="${label}"]`);
/**
 * A section row's own button, the one that selects it. Not `[aria-pressed]` alone: dnd-kit gives
 * the drag handle `aria-pressed` too, a moment after it mounts.
 */
const rowButton = (host: HTMLElement, id: string) =>
  host.querySelector(`[data-section="${id}"] button[aria-pressed]:not([aria-label])`);
const click = (el: Element | null) =>
  act(() => {
    if (!el) throw new Error("nothing to click");
    (el as HTMLElement).click();
  });
const order = (host: HTMLElement, zone: string) =>
  Array.from(
    host.querySelectorAll<HTMLElement>(`section[aria-label="${zone}"] [data-section]`),
  ).map((li) => li.dataset.section);
const selected = (host: HTMLElement) =>
  host
    .querySelector<HTMLElement>("[data-section] button[aria-pressed='true']:not([aria-label])")
    ?.closest<HTMLElement>("[data-section]")?.dataset.section;
/** The control a field's label names, in the selected section's settings. */
const field = <T extends HTMLElement>(host: HTMLElement, label: string, n = 0) => {
  const found = Array.from(host.querySelectorAll("label")).filter((l) => l.textContent === label)[
    n
  ];
  const el = found?.htmlFor ? document.getElementById(found.htmlFor) : null;
  if (!el) throw new Error(`no field ${label}`);
  return el as T;
};
/** Types into an input or picks in a select, as React hears it. */
const set = (el: HTMLInputElement | HTMLSelectElement, value: string) =>
  act(() => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value")?.set?.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
    );
  });
const legends = (host: HTMLElement) =>
  Array.from(host.querySelectorAll("legend")).map((l) => l.textContent);
const save = async (host: HTMLElement) => {
  click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Save") ?? null);
  const patch = await until(() => calls.find((c) => c.method === "PATCH"));
  return (patch.body as { content: DocumentContent }).content;
};
const menuItems = (host: HTMLElement, zone: string) =>
  Array.from(
    host.querySelectorAll<HTMLElement>(`section[aria-label="${zone}"] details button`),
  ).map((b) => b.textContent);

describe("the template editor page", () => {
  it("offers each zone only the sections it takes, and selects the one added", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    // The built-in has its lines table and totals: the body doesn't offer another.
    expect(menuItems(host, "Body")).toContain("Page break");
    expect(menuItems(host, "Body")).not.toContain("Lines table");
    expect(menuItems(host, "Body")).not.toContain("Totals");
    expect(menuItems(host, "Header")).not.toContain("Page break");
    for (const zone of ["Header", "Body", "Footer"])
      expect(menuItems(host, zone)).not.toContain("Envelope window");

    const before = order(host, "Body");
    const addText = Array.from(
      host.querySelectorAll<HTMLElement>('section[aria-label="Body"] details button'),
    ).find((b) => b.textContent === "Text");
    click(addText ?? null);
    const after = order(host, "Body");
    expect(after).toHaveLength(before.length + 1);
    const added = after.find((id) => !before.includes(id));
    expect(selected(host)).toBe(added);
    expect(host.querySelector('section[aria-label="Text"] h2')?.textContent).toBe("Text");
  });

  it("moves with the up and down buttons, copies, and never removes the window", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    const header = order(host, "Header");
    const [first = "", second = ""] = header;
    const firstName = rowButton(host, first)?.querySelector("span")?.textContent;
    click(byLabel(host, `Move ${firstName} down`));
    expect(order(host, "Header").slice(0, 2)).toEqual([second, first]);
    click(host.querySelector(`[data-section="${first}"] [aria-label^="Move"][aria-label$=" up"]`));
    expect(order(host, "Header")).toEqual(header);

    const text = sectionOf(BUILT_IN.content, "text");
    click(host.querySelector(`[data-section="${text.id}"] [aria-label^="Duplicate"]`));
    const copied = order(host, "Header");
    const at = copied.indexOf(text.id);
    expect(copied).toHaveLength(header.length + 1);
    expect(selected(host)).toBe(copied[at + 1]);

    expect(host.querySelector(`[data-section="${WINDOW.id}"] [aria-label^="Remove"]`)).toBeNull();
    expect(host.querySelector(`[data-section="${LINES.id}"] [aria-label^="Duplicate"]`)).toBeNull();
    click(host.querySelector(`[data-section="${text.id}"] [aria-label^="Remove"]`));
    expect(order(host, "Header")).not.toContain(text.id);
  });

  it("moves a section to another zone from its settings", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    const text = sectionOf(BUILT_IN.content, "text");
    click(rowButton(host, text.id));
    const zone = Array.from(host.querySelectorAll<HTMLSelectElement>("select")).find((s) =>
      Array.from(s.options).some((o) => o.textContent === "Footer"),
    );
    if (!zone) throw new Error("no zone field");
    act(() => {
      zone.value = "footer";
      zone.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(order(host, "Header")).not.toContain(text.id);
    expect(order(host, "Footer").at(-1)).toBe(text.id);
  });

  it("saves the whole template, then has nothing unsaved", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    const status = () => host.querySelector('[role="status"]')?.textContent;
    expect(status()).toBe("No changes");
    click(
      host.querySelector(`[data-section="${LINES.id}"] [aria-label^="Move"][aria-label$=" up"]`),
    );
    expect(status()).toBe("Unsaved changes");
    const save = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Save");
    click(save ?? null);
    await until(() => calls.find((c) => c.method === "PATCH"));
    const patch = calls.find((c) => c.method === "PATCH")?.body as { content: DocumentContent };
    expect(patch.content.body.sections.map((s) => s.id)).toEqual(order(host, "Body"));
    await until(() => status() === "Saved");
  });

  it("selects the section a click in the preview lands on, and outlines it", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    // A moment after the last change, the preview is asked for.
    const box = await until(() => host.querySelector<HTMLElement>(`[data-box="${LINES.id}"]`));
    expect(host.querySelector('[data-testid="preview-pages"]')?.textContent).toBe("2 pages");
    click(box);
    expect(selected(host)).toBe(LINES.id);
    expect(host.querySelector(`[data-box="${LINES.id}"]`)?.className).toContain("outline-accent");
    expect(host.querySelector(`[data-box="${WINDOW.id}"]`)?.className).not.toContain(
      "outline-accent",
    );
    const sent = calls.find((c) => c.url.endsWith("/preview"))?.body as {
      template: DocumentTemplate;
    };
    expect(sent.template.content).toEqual(BUILT_IN.content);
  });

  it("starts empty with only what the layout needs, and asks for a name before saving", async () => {
    const { host } = await open("/settings/documents/new?type=quote&start=empty");
    expect(order(host, "Header")).toEqual([expect.stringMatching(/^window/)]);
    expect(order(host, "Body")).toHaveLength(2);
    expect(order(host, "Footer")).toEqual([]);
    const save = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Save");
    click(save ?? null);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Give the template a name.");
    expect(calls.some((c) => c.method === "POST" && c.url === "/api/document-templates")).toBe(
      false,
    );
  });

  it("builds the lines table: columns added, moved, removed, a fixed width in inches (Step 9)", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`, "imperial");
    click(rowButton(host, LINES.id));
    const columns = () => legends(host).filter((l) => l?.startsWith("Column "));
    expect(columns()).toEqual([
      "Column 1: Description",
      "Column 2: Qty",
      "Column 3: Unit price",
      "Column 4: Tax",
      "Column 5: Amount",
    ]);
    // The quantity column is 55 pt wide: 0.764 in.
    const width = field<HTMLInputElement>(host, "Width (in)");
    expect(width.value).toBe("0.764");
    set(width, "1");
    click(
      Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Add column") ??
        null,
    );
    expect(columns().at(-1)).toBe("Column 6: Tax name");
    click(byLabel(host, "Move column 6 up"));
    expect(columns().at(-2)).toBe("Column 5: Tax name");
    click(byLabel(host, "Remove column 1"));
    expect(columns()[0]).toBe("Column 1: Qty");
    // A text column takes the line's values and the document's.
    set(field<HTMLSelectElement>(host, "Shows", 0), "text");
    expect(byLabel(host, "Text of column 1")).not.toBeNull();

    const content = await save(host);
    const lines = sectionOf(content, "linesTable");
    if (lines.type !== "linesTable") throw new Error("lines");
    expect(lines.columns.map((c) => (c.source.type === "value" ? c.source.key : "text"))).toEqual([
      "text",
      "unitPrice",
      "tax",
      "taxName",
      "amount",
    ]);
    expect(lines.columns[0]?.width).toEqual({ type: "fixed", mm: 25.4 });
  });

  it("orders, hides and labels the totals' rows (Step 9)", async () => {
    const { host } = await open(`/settings/documents/${ROW.id}`);
    const totals = sectionOf(BUILT_IN.content, "totals");
    click(rowButton(host, totals.id));
    expect(legends(host).filter((l) => l?.startsWith("Row "))[0]).toBe("Row 1: Subtotal");
    click(byLabel(host, "Move Total up"));
    const net = Array.from(host.querySelectorAll("fieldset")).find((f) =>
      f.querySelector("legend")?.textContent?.endsWith(": Net"),
    );
    click(
      Array.from(net?.querySelectorAll("label") ?? []).find((l) => l.textContent === "Show") ??
        null,
    );
    const taxes = Array.from(host.querySelectorAll("fieldset")).find((f) =>
      f.querySelector("legend")?.textContent?.includes("Taxes"),
    );
    const label = taxes?.querySelector<HTMLInputElement>("input:not([type])");
    if (!label) throw new Error("no tax label");
    expect(label.placeholder).toContain("{{tax.name}}");
    set(label, "VAT {{tax.rate}}");

    const content = await save(host);
    const saved = sectionOf(content, "totals");
    if (saved.type !== "totals") throw new Error("totals");
    expect(saved.rows.map((r) => r.key)).toEqual([
      "subtotal",
      "discountProduction",
      "discountLabour",
      "net",
      "total",
      "taxes",
    ]);
    expect(saved.rows.find((r) => r.key === "net")?.show).toBe(false);
    expect(saved.rows.find((r) => r.key === "taxes")?.label).toBe("VAT {{tax.rate}}");
  });
});
