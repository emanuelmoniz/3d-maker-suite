// @vitest-environment jsdom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import "../i18n.ts";
import { FilePicker } from "./FilePicker.tsx";

// The one way to add a file of a project (Step 12d): the label, the Combobox and **Add**, which
// gives the picked path and clears the field.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom has no popover API and doesn't scroll; an open Combobox toggles its list and scrolls to
  // the active option.
  HTMLElement.prototype.togglePopover ??= () => true;
  Element.prototype.scrollIntoView ??= () => {};
});

const FILES = [
  { path: "widget.stl", label: "widget.stl" },
  { path: "bracket.3mf", label: "bracket.3mf" },
];

let roots: Root[] = [];
const render = (node: ReactElement) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(node));
  return host;
};

afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

const box = (host: HTMLElement) => host.querySelector<HTMLInputElement>("input[role=combobox]");
const addButton = (host: HTMLElement) => host.querySelector<HTMLButtonElement>("button");

/** Picks in the Combobox as a person does: opens its list, clicks the option with this text. */
const choose = (host: HTMLElement, label: string) => {
  const input = box(host);
  if (!input) throw new Error("no combobox");
  act(() => input.click());
  const option = Array.from(
    document
      .getElementById(input.getAttribute("aria-controls") ?? "")
      ?.querySelectorAll('[role="option"]') ?? [],
  ).find((o) => o.textContent === label);
  act(() => option?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

describe("FilePicker", () => {
  it("names the field, offers the files it is given, and keeps Add disabled with nothing picked", () => {
    const host = render(<FilePicker files={FILES} onAdd={() => {}} />);
    const label = host.querySelector("label");
    expect(label?.textContent).toBe("Pick a file");
    expect(label?.getAttribute("for")).toBe(box(host)?.id);
    expect(addButton(host)?.disabled).toBe(true);
    expect(addButton(host)?.textContent).toContain("Add");
  });

  it("Add gives the picked path once and clears the field", () => {
    const onAdd = vi.fn();
    const host = render(<FilePicker files={FILES} onAdd={onAdd} />);
    choose(host, "bracket.3mf");
    expect(addButton(host)?.disabled).toBe(false);
    act(() => addButton(host)?.click());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith("bracket.3mf");
    expect(box(host)?.value).toBe("");
    expect(addButton(host)?.disabled).toBe(true);
  });

  it("offers no file it is not given", () => {
    const host = render(<FilePicker files={[]} onAdd={() => {}} />);
    act(() => box(host)?.click());
    const list = document.getElementById(box(host)?.getAttribute("aria-controls") ?? "");
    expect(list?.querySelectorAll('[role="option"]')).toHaveLength(0);
  });
});
