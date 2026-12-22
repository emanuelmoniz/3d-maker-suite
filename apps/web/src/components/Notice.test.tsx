// @vitest-environment jsdom
import type { ReactElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import "../i18n.ts";
import { Notice, type NoticeTone } from "./Notice.tsx";

// The message box (Step 48d): one component for every warning and error box in the app. The tones'
// classes, the caller's className appended, the info default, and the div props passed through.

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

const TONE_CLASSES: Record<NoticeTone, string> = {
  info: "border-border bg-surface-2",
  warn: "border-warn/40 bg-warn/10",
  bad: "border-bad/40 bg-bad/10",
};

describe("Notice", () => {
  it("draws the box classes and its tone's tint", () => {
    for (const tone of Object.keys(TONE_CLASSES) as NoticeTone[]) {
      const div = render(<Notice tone={tone}>x</Notice>).querySelector("div");
      expect(div?.className).toContain("rounded-lg");
      expect(div?.className).toContain("border");
      expect(div?.className).toContain("px-4");
      expect(div?.className).toContain("py-3");
      expect(div?.className).toContain(TONE_CLASSES[tone]);
    }
  });

  it("the default tone is info", () => {
    expect(render(<Notice>x</Notice>).querySelector("div")?.className).toContain(
      "border-border bg-surface-2",
    );
  });

  it("className is appended after the tone", () => {
    const div = render(
      <Notice tone="warn" className="mb-5">
        x
      </Notice>,
    ).querySelector("div");
    expect(div?.className.trim().endsWith("mb-5")).toBe(true);
  });

  it("passes div props through", () => {
    const div = render(
      <Notice role="alert" title="Missing folder">
        x
      </Notice>,
    ).querySelector("div");
    expect(div?.getAttribute("role")).toBe("alert");
    expect(div?.getAttribute("title")).toBe("Missing folder");
  });
});
