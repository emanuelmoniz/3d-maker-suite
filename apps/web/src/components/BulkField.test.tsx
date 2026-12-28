// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import "../i18n.ts";
import { BulkField } from "./BulkField.tsx";

// One field of a bulk edit form: the choices Combobox starts on "Don't change" without the
// value's control; "Set a value" shows it.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const choices = [
  { value: "keep", label: "Don't change" },
  { value: "value", label: "Set a value" },
];

let roots: Root[] = [];
const render = (value: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <BulkField label="Brand" choices={choices} value={value} onChange={() => {}}>
        <input aria-label="Value for Brand" />
      </BulkField>,
    ),
  );
  return host;
};

afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

describe("BulkField", () => {
  it("starts on Don't change without the value's control", () => {
    const host = render("keep");
    expect(host.querySelector('input[aria-label="Value for Brand"]')).toBeNull();
    expect(host.querySelector("input")?.value).toBe("Don't change");
  });

  it("Set a value shows the value's control", () => {
    const host = render("value");
    expect(host.querySelector('input[aria-label="Value for Brand"]')).not.toBeNull();
  });
});
