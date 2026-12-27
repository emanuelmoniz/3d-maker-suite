// @vitest-environment jsdom
import { Pencil } from "lucide-react";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../i18n.ts";
import { Button, buttonClass } from "./Button.tsx";
import { IconButton } from "./IconButton.tsx";
import { Input } from "./Input.tsx";
import { Menu } from "./Menu.tsx";
import { Switch } from "./Switch.tsx";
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

describe("Button", () => {
  it("draws the same classes as before the move into buttonClass", () => {
    const button = render(<Button>Save</Button>).querySelector("button");
    expect(button?.className).toBe(
      "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 font-medium transition-colors disabled:opacity-50 border border-border bg-surface hover:bg-surface-2",
    );
    expect(buttonClass("ghost", "w-full")).toBe(
      "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 font-medium transition-colors disabled:opacity-50 hover:bg-surface-2 w-full",
    );
  });
});

describe("Switch", () => {
  it("without a hint it is a <label> alone, unchanged", () => {
    const host = render(<Switch label="Accounts" />);
    expect(host.children).toHaveLength(1);
    expect(host.firstElementChild?.tagName).toBe("LABEL");
    expect(host.querySelector("[data-hint]")).toBeNull();
  });

  it("with a hint the (i) button sits beside the label, outside it, and clicking it keeps the switch", () => {
    const onChange = vi.fn();
    const host = render(<Switch label="Accounts" hint="What accounts do" onChange={onChange} />);
    const hint = host.querySelector<HTMLElement>("[data-hint]");
    expect(hint).not.toBeNull();
    const label = host.querySelector("label");
    expect(label?.contains(hint as Node)).toBe(false);
    act(() => hint?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("Menu", () => {
  it("a text trigger is a secondary Button with a chevron, and opens", () => {
    const host = render(
      <Menu label="AI Info" text={<>AI Info</>}>
        <Button variant="ghost">Write a README</Button>
      </Menu>,
    );
    const summary = host.querySelector("summary");
    expect(summary?.className).toBe(
      `${buttonClass("secondary", "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}`,
    );
    expect(summary?.querySelector("svg")).not.toBeNull(); // the chevron
    expect(host.querySelector("details")?.open).toBe(false);
    act(() => summary?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(host.querySelector("details")?.open).toBe(true);
  });

  it("without text the trigger keeps its old look", () => {
    const summary = render(<Menu label="More">-</Menu>).querySelector("summary");
    expect(summary?.className).toContain("flex");
    expect(summary?.className).not.toContain("h-9");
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
