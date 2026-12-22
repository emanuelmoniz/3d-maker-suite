// @vitest-environment jsdom
import type { ReactElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import "../i18n.ts";
import { Badge, type BadgeTone } from "./Badge.tsx";

// The state pill (Step 48b): one component for every status pill in the app. The tones' classes,
// the caller's className appended, the neutral default, and the span props passed through.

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

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-muted",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok/15 text-ok",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  outline: "border border-border text-muted",
};

describe("Badge", () => {
  it("draws the pill classes and its tone's colour", () => {
    for (const tone of Object.keys(TONE_CLASSES) as BadgeTone[]) {
      const classes = TONE_CLASSES[tone];
      const span = render(<Badge tone={tone}>x</Badge>).querySelector("span");
      expect(span?.className).toContain("rounded-full");
      expect(span?.className).toContain("px-2");
      expect(span?.className).toContain("text-xs");
      expect(span?.className).toContain(classes);
    }
  });

  it("the default tone is neutral", () => {
    expect(render(<Badge>x</Badge>).querySelector("span")?.className).toContain(
      "bg-surface-2 text-muted",
    );
  });

  it("className is appended after the tone", () => {
    const span = render(
      <Badge tone="ok" className="mr-2">
        x
      </Badge>,
    ).querySelector("span");
    expect(span?.className.trim().endsWith("mr-2")).toBe(true);
  });

  it("passes span props through", () => {
    const span = render(
      <Badge role="status" title="Missing" aria-label="Offline">
        x
      </Badge>,
    ).querySelector("span");
    expect(span?.getAttribute("role")).toBe("status");
    expect(span?.getAttribute("title")).toBe("Missing");
    expect(span?.getAttribute("aria-label")).toBe("Offline");
  });
});
