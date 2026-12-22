// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "../lib/clipboard.ts";
import "../i18n.ts";
import { ColorChip } from "./ColorChip.tsx";

// Step 33b: a color tile in a list card opens a card with the color, its name and hex; a click
// copies the hex.

vi.mock("../lib/clipboard.ts", () => ({ copyText: vi.fn(async () => true) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function render(hex: string, name?: string | null) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ColorChip hex={hex} name={name} />));
  return host;
}
const buttonOf = (host: HTMLElement) => host.querySelector("button");
const tipOf = (host: HTMLElement) => host.querySelector('[role="tooltip"]');
const statusOf = (host: HTMLElement) => host.querySelector('[role="status"]');

describe("ColorChip", () => {
  it("is named by its color, with the name when there is one", () => {
    expect(buttonOf(render("#950051", "Plum"))?.getAttribute("aria-label")).toBe(
      "Color: Plum, #950051",
    );
    expect(buttonOf(render("#950051"))?.getAttribute("aria-label")).toBe("Color: #950051");
  });

  it("focus opens the card; a click copies the hex; blur closes it and resets", async () => {
    const host = render("#950051", "Plum");
    const button = buttonOf(host);
    if (!button) throw new Error("no button");
    act(() => button.focus());
    const tip = tipOf(host);
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toContain("Plum");
    expect(tip?.textContent).toContain("#950051");
    expect(tip?.textContent).toContain("Click to copy HEX");
    expect(button.getAttribute("aria-describedby")).toBe(tip?.id);

    await act(async () => button.click());
    expect(copyText).toHaveBeenCalledWith("#950051");
    expect(tipOf(host)?.textContent).toContain("HEX copied");
    expect(statusOf(host)?.textContent).toBe("HEX copied");

    act(() => button.blur());
    expect(tipOf(host)).toBeNull();
    act(() => button.focus());
    expect(tipOf(host)?.textContent).toContain("Click to copy HEX");
  });

  it("Escape closes the card", () => {
    const host = render("#950051");
    act(() => buttonOf(host)?.focus());
    expect(tipOf(host)).not.toBeNull();
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    expect(tipOf(host)).toBeNull();
  });

  it("a failed copy says so in the card and the status", async () => {
    vi.mocked(copyText).mockResolvedValueOnce(false);
    const host = render("#950051");
    await act(async () => buttonOf(host)?.click());
    expect(tipOf(host)?.textContent).toContain("Couldn't copy the HEX");
    expect(statusOf(host)?.textContent).toBe("Couldn't copy the HEX");
  });
});
