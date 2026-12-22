// @vitest-environment jsdom
import { Pencil } from "lucide-react";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import "../i18n.ts";
import { IconButton } from "./IconButton.tsx";
import { Input } from "./Input.tsx";
import { Textarea } from "./Textarea.tsx";

// The three small field/button primitives (Step 48): Input on inputClass, Textarea's size heights,
// IconButton's label, type and busy behaviour. The swap of icon and spinner is CSS, which jsdom
// does not animate.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

describe("Input", () => {
  it("draws inputClass and merges className after it", () => {
    const input = render(<Input className="h-12" />).querySelector("input");
    expect(input?.className).toContain("border-border-strong");
    expect(input?.className.trim().endsWith("h-12")).toBe(true);
  });

  it("passes props through, ref as a plain prop", () => {
    const input = render(<Input placeholder="Name" readOnly />).querySelector("input");
    expect(input?.getAttribute("placeholder")).toBe("Name");
    expect(input?.readOnly).toBe(true);
  });
});

describe("Textarea", () => {
  it("size is the height: md is h-20, lg is h-24 and not h-20", () => {
    expect(render(<Textarea />).querySelector("textarea")?.className).toContain("h-20");
    const lg = render(<Textarea size="lg" />).querySelector("textarea")?.className ?? "";
    expect(lg).toContain("h-24");
    expect(lg).not.toContain("h-20");
  });
});

describe("IconButton", () => {
  it("the label is the accessible name and the tooltip; it is a button type", () => {
    const button = render(
      <IconButton label="Edit">
        <Pencil />
      </IconButton>,
    ).querySelector("button");
    expect(button?.getAttribute("aria-label")).toBe("Edit");
    expect(button?.getAttribute("title")).toBe("Edit");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.disabled).toBe(false);
  });

  it("busy disables it and shows the spinner with aria-busy", () => {
    const host = render(
      <IconButton label="Save" busy>
        <Pencil />
      </IconButton>,
    );
    const button = host.querySelector("button");
    expect(button?.disabled).toBe(true);
    expect(button?.getAttribute("aria-busy")).toBe("true");
    expect(host.querySelector(".busy-spinner")).not.toBeNull();
  });
});
