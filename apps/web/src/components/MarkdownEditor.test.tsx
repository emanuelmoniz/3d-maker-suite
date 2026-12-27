// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it } from "vitest";
import { loadNamespace } from "../i18n.ts";
import { MarkdownEditor } from "./MarkdownEditor.tsx";

// The write and preview panes shared by the project's description and the listing's description.

beforeAll(() => loadNamespace("projects"));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
const render = (value: string, onChange: (v: string) => void = () => {}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<MarkdownEditor value={value} onChange={onChange} label="Description" />));
  return host;
};

afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

const type = (textarea: HTMLTextAreaElement, text: string) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")!
    .set!;
  act(() => {
    setter.call(textarea, text);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

it("types into the editor and hands the text up", () => {
  const seen: string[] = [];
  const host = render("", (v) => seen.push(v));
  type(host.querySelector("textarea")!, "Hello **world**");
  expect(seen).toEqual(["Hello **world**"]);
});

it("previews the markdown beside the editor", () => {
  const host = render("# Hello");
  const preview = host.querySelector("section");
  expect(preview?.textContent).toContain("Hello");
  expect(preview?.querySelector("h3")).not.toBeNull(); // markdown's h1 renders as a heading
  // The empty text says so, not a blank pane.
  const empty = render("");
  expect(empty.querySelector("section")?.textContent).toContain("Nothing to preview yet.");
});

it("switches panes with the tabs on a narrow screen", () => {
  const host = render("text");
  const tabs = [...host.querySelectorAll("button")];
  expect(tabs).toHaveLength(2);
  expect(tabs[0]?.getAttribute("aria-pressed")).toBe("true");
  act(() => tabs[1]?.click());
  expect(tabs[1]?.getAttribute("aria-pressed")).toBe("true");
  expect(tabs[0]?.getAttribute("aria-pressed")).toBe("false");
});
