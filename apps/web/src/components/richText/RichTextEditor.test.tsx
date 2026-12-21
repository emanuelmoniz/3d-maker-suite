// @vitest-environment jsdom
import { DOCUMENT_TYPES, type RichDoc } from "@3d-maker-suite/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import type { RichTextFeatures } from "./extensions.ts";
import RichTextEditor from "./RichTextEditor.tsx";
import { stubLayout } from "./testEditor.ts";

// The editor component (6.5.0 Step 7): its toolbar's names, keys and states, and what it hands out.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DOC: RichDoc = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }] }],
};

let root: Root | null = null;
beforeAll(async () => {
  stubLayout();
  await Promise.all([loadNamespace("editor"), loadNamespace("common")]);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
});

function mount(value: RichDoc = DOC, features?: RichTextFeatures) {
  const changes: RichDoc[] = [];
  const qc = new QueryClient();
  qc.setQueryData(["branding"], { logo: null, favicon: null, "company-logo": null });
  qc.setDefaultOptions({ queries: { staleTime: Number.POSITIVE_INFINITY, retry: false } });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      // As the app runs in development: effects twice, the view mounted after the first render.
      <StrictMode>
        <QueryClientProvider client={qc}>
          <RichTextEditor
            value={value}
            onChange={(d) => changes.push(d)}
            variables={DOCUMENT_TYPES.quote.variables}
            label="Intro"
            features={features}
          />
        </QueryClientProvider>
      </StrictMode>,
    ),
  );
  const text = host.querySelector<HTMLElement>(".ProseMirror");
  const editor = (text as unknown as { editor: Editor }).editor;
  const toolbar = host.querySelector<HTMLElement>('[role="toolbar"]');
  if (!text || !toolbar) throw new Error("not drawn");
  const controls = () => Array.from(toolbar.querySelectorAll<HTMLElement>("[data-tb], summary"));
  const byName = (name: string) =>
    controls().find((c) => c.getAttribute("aria-label") === name) as HTMLElement;
  return { host, text, editor, toolbar, controls, byName, changes };
}

const key = (el: Element, k: string, extra: KeyboardEventInit = {}) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...extra }));
  });

describe("RichTextEditor", () => {
  it("names every control of the toolbar, and the text box", () => {
    const { controls, text } = mount();
    expect(controls().length).toBeGreaterThan(15);
    for (const c of controls())
      expect(c.getAttribute("aria-label") || c.textContent?.trim(), c.outerHTML).toBeTruthy();
    expect(text.getAttribute("role")).toBe("textbox");
    expect(text.getAttribute("aria-label")).toBe("Intro");
  });

  it("draws and edits without tables, headings or images (a details value)", () => {
    // The toolbar's state asked for table commands the editor doesn't have: the page broke.
    const { editor, byName, changes } = mount(DOC, {
      headings: false,
      tables: false,
      images: false,
    });
    act(() => {
      editor.commands.setTextSelection({ from: 1, to: 6 });
      editor.commands.toggleBold();
    });
    expect(byName("Bold").getAttribute("aria-pressed")).toBe("true");
    expect(changes.length).toBeGreaterThan(0);
  });

  it("has one Tab stop, and arrows, Home and End move along it", () => {
    const { controls, byName } = mount();
    const stops = () => controls().filter((c) => c.tabIndex === 0);
    expect(stops()).toHaveLength(1);
    const first = stops()[0] as HTMLElement;
    act(() => first.focus());
    key(first, "ArrowRight");
    const second = document.activeElement as HTMLElement;
    expect(second).not.toBe(first);
    expect(stops()).toEqual([second]);
    key(second, "End");
    expect(document.activeElement).toBe(
      controls()
        .filter((c) => !(c as HTMLButtonElement).disabled)
        .at(-1),
    );
    key(document.activeElement as Element, "Home");
    expect(stops()).toHaveLength(1);
    expect(byName("Bold")).toBeTruthy();
  });

  it("Alt+F10 goes from the text to the toolbar, Escape goes back", async () => {
    const { text, toolbar } = mount();
    key(text, "F10", { altKey: true });
    expect(toolbar.contains(document.activeElement)).toBe(true);
    key(document.activeElement as Element, "Escape");
    // The editor takes the focus on the next frame.
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(document.activeElement).toBe(text);
  });

  it("presses Bold while the selection is bold, and hands out the change", () => {
    const { editor, byName, changes } = mount();
    act(() => editor.commands.setTextSelection({ from: 1, to: 6 }));
    expect(byName("Bold").getAttribute("aria-pressed")).toBe("false");
    act(() => byName("Bold").click());
    expect(byName("Bold").getAttribute("aria-pressed")).toBe("true");
    expect(changes.at(-1)?.content[0]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "Hello", marks: [{ type: "bold" }] },
        { type: "text", text: " world" },
      ],
    });
  });

  it("shows the table's tools only inside a table", () => {
    const { editor, byName } = mount();
    expect(byName("Merge cells")).toBeUndefined();
    act(() => byName("Table").click());
    expect(editor.isActive("table")).toBe(true);
    expect(byName("Merge cells")).toBeTruthy();
    expect(byName("Delete table")).toBeTruthy();
    act(() => byName("Delete table").click());
    expect(byName("Merge cells")).toBeUndefined();
  });

  it("links a variable address as its chip, and refuses one the document doesn't have", () => {
    const { host, editor, changes, byName } = mount();
    act(() => editor.commands.focus("end"));
    // The form mounts fresh each time it opens, so its controls are found per action.
    const typeInto = (value: string) =>
      act(() => {
        const input = host.querySelector<HTMLInputElement>("form input");
        if (!input) throw new Error("no address field");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
          input,
          value,
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    const apply = () =>
      act(() => host.querySelector<HTMLButtonElement>('form button[type="submit"]')?.click());

    act(() => byName("Link").click());
    typeInto("{{company.website}}");
    apply();
    expect(changes.at(-1)).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello world" },
            {
              type: "variable",
              attrs: { name: "company.website" },
              marks: [{ type: "link", attrs: { href: "{{company.website}}" } }],
            },
          ],
        },
      ],
    });

    // An address with a variable the document doesn't have: an error, and nothing inserted.
    act(() => byName("Link").click());
    typeInto("{{company.web}}");
    apply();
    expect(host.textContent).toContain("This text has no variable {{company.web}}.");
    expect(changes).toHaveLength(1);
  });

  it("inserts an email or phone link as the address alone, the link keeping the scheme", () => {
    const { host, editor, changes, byName } = mount();
    const typeInto = (value: string) =>
      act(() => {
        const input = host.querySelector<HTMLInputElement>("form input");
        if (!input) throw new Error("no address field");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
          input,
          value,
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    const apply = () =>
      act(() => host.querySelector<HTMLButtonElement>('form button[type="submit"]')?.click());
    const chip = {
      type: "variable",
      attrs: { name: "company.email" },
      marks: [{ type: "link", attrs: { href: "mailto:{{company.email}}" } }],
    };

    act(() => editor.commands.focus("end"));
    act(() => byName("Link").click());
    typeInto("mailto:{{company.email}}");
    apply();
    // 6.6.0 Step 29: no `mailto:` text, the chip alone with the scheme in its link.
    expect(changes.at(-1)).toEqual({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }, chip] }],
    });

    act(() => byName("Link").click());
    typeInto("tel:+351 1");
    apply();
    expect(changes.at(-1)).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello world" },
            chip,
            {
              type: "text",
              text: "+351 1",
              marks: [{ type: "link", attrs: { href: "tel:+351 1" } }],
            },
          ],
        },
      ],
    });
  });

  it("shows a selected chip's words, and its fallback field", () => {
    const { host, editor } = mount({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "variable", attrs: { name: "client.name" } }] },
      ],
    });
    expect(host.querySelector(".rich-variable")?.textContent).toBe("Client name");
    act(() => editor.commands.setNodeSelection(1));
    expect(host.querySelector("label")?.textContent).toContain("When empty, show");
  });

  it("replaces the text when the value changes from outside, without handing it back", () => {
    const changes: RichDoc[] = [];
    const qc = new QueryClient();
    qc.setQueryData(["branding"], { logo: null, favicon: null, "company-logo": null });
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const draw = (value: RichDoc) =>
      act(() =>
        root?.render(
          <QueryClientProvider client={qc}>
            <RichTextEditor
              value={value}
              onChange={(d) => changes.push(d)}
              variables={[]}
              label="x"
            />
          </QueryClientProvider>,
        ),
      );
    draw(DOC);
    draw({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Reset" }] }],
    });
    expect(host.querySelector(".ProseMirror")?.textContent).toBe("Reset");
    expect(changes).toEqual([]);
  });
});
