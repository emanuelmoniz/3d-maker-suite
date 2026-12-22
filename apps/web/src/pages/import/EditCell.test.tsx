// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import { EditCell } from "./EditCell.tsx";

// Step 46: a review cell at rest is a box like the fields beside it, with a pencil; an empty
// one says Empty, an edited one an accent border, an errored one a red one.

beforeAll(() => loadNamespace("import"));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function render(props: { text: string; edited?: boolean; empty?: boolean; error?: string }) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  const onCommit = vi.fn();
  const onReset = vi.fn();
  act(() =>
    root.render(
      <EditCell
        col={{ key: "location", type: "text", label: "x" }}
        label="Location"
        row={2}
        text={props.text}
        edited={props.edited ?? false}
        empty={props.empty}
        error={props.error}
        optionLabel={(o) => o}
        errorText={(c) => c}
        onCommit={onCommit}
        onReset={onReset}
      >
        {props.text}
      </EditCell>,
    ),
  );
  return { host, onCommit, onReset };
}

const buttonOf = (host: HTMLElement) => host.querySelector("button") as HTMLButtonElement;
const clsOf = (host: HTMLElement) => buttonOf(host).className;

describe("EditCell at rest", () => {
  it("a value: a box named Edit <column>, row <n>, with the value and a pencil", () => {
    const { host } = render({ text: "Shelf 2" });
    expect(buttonOf(host).textContent).toContain("Edit Location, row 2");
    expect(clsOf(host)).toContain("border-border");
    expect(buttonOf(host).textContent).toContain("Shelf 2");
    expect(buttonOf(host).querySelector("svg")).not.toBeNull();
  });

  it("empty: the box says Empty", () => {
    const { host } = render({ text: "", empty: true });
    expect(buttonOf(host).textContent).toContain("Empty");
  });

  it("edited: an accent border and the undo button", () => {
    const { host } = render({ text: "Shelf 2", edited: true });
    expect(clsOf(host)).toContain("border-accent");
    expect(host.querySelector('[aria-label="Undo the edit of Location, row 2"]')).not.toBeNull();
  });

  it("an error beats the accent border: red, with the message", () => {
    const { host } = render({ text: "x", edited: true, error: "Not a date" });
    expect(clsOf(host)).toContain("border-bad");
    expect(clsOf(host)).not.toContain("border-accent");
    expect(host.textContent).toContain("Not a date");
  });

  it("a click opens the input; Escape drops the edit without committing", () => {
    const { host, onCommit } = render({ text: "Shelf 2" });
    act(() => buttonOf(host).click());
    const fieldset = host.querySelector("fieldset");
    expect(fieldset?.getAttribute("aria-label")).toBe("Location, row 2");
    act(() => {
      host
        .querySelector("input")
        ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(host.querySelector("fieldset")).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
  });
});
