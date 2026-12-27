import { afterEach, describe, expect, it, vi } from "vitest";
import { copyRich, copyText } from "./clipboard.ts";

// No DOM in this test run: just enough of one to see where the fallback's textarea goes.
function fakePage(copies: boolean) {
  const log: string[] = [];
  const area = {
    value: "",
    style: {},
    setAttribute() {},
    focus: () => log.push("area.focus"),
    select: () => log.push("area.select"),
    remove: () => log.push("area.remove"),
  };
  const body = { appendChild: () => log.push("body.append") };
  const dialog = { appendChild: () => log.push("dialog.append") };
  const button = {
    closest: (s: string) => (s === "dialog" ? dialog : null),
    focus: () => log.push("button.focus"),
  };
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("document", {
    activeElement: button,
    body,
    createElement: () => area,
    execCommand: () => {
      log.push(`copy:${area.value}`);
      return copies;
    },
  });
  return { log, button };
}

afterEach(() => vi.unstubAllGlobals());

describe("copyRich", () => {
  const element = { innerHTML: "<h1>Hi</h1>", innerText: "Hi" } as HTMLElement;

  it("writes text/html and text/plain through the clipboard API", async () => {
    const sent: unknown[] = [];
    vi.stubGlobal("navigator", {
      clipboard: { write: async (items: unknown) => sent.push(items) },
    });
    vi.stubGlobal(
      "ClipboardItem",
      class {
        types: Record<string, Blob>;
        constructor(types: Record<string, Blob>) {
          this.types = types;
        }
      },
    );
    expect(await copyRich(element)).toBe(true);
    const item = (sent[0] as unknown[])[0] as { types: Record<string, Blob> };
    expect(item.types["text/html"]).toBeInstanceOf(Blob);
    expect(item.types["text/plain"]).toBeInstanceOf(Blob);
  });

  it("falls back to selecting the element and execCommand, and gives focus back", async () => {
    const log: string[] = [];
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("document", {
      activeElement: { focus: () => log.push("button.focus") },
      execCommand: () => {
        log.push("copy");
        return true;
      },
      createRange: () => ({ selectNodeContents: () => log.push("range.select") }),
    });
    vi.stubGlobal("window", {
      getSelection: () => ({
        removeAllRanges: () => log.push("sel.clear"),
        addRange: () => log.push("sel.add"),
      }),
    });
    expect(await copyRich(element)).toBe(true);
    expect(log).toEqual([
      "range.select",
      "sel.clear",
      "sel.add",
      "copy",
      "sel.clear",
      "button.focus",
    ]);
  });
});

describe("copyText fallback (no clipboard API: http://<lan-ip>)", () => {
  it("selects the text inside the open modal dialog, not the inert page, and gives focus back", async () => {
    const { log } = fakePage(true);
    expect(await copyText("AB12-CD34")).toBe(true);
    expect(log).toEqual([
      "dialog.append",
      "area.focus",
      "area.select",
      "copy:AB12-CD34",
      "area.remove",
      "button.focus",
    ]);
  });

  it("uses the page when no dialog is open", async () => {
    const { log, button } = fakePage(true);
    button.closest = () => null;
    await copyText("x");
    expect(log[0]).toBe("body.append");
  });

  it("reports failure when the browser copies nothing", async () => {
    fakePage(false);
    expect(await copyText("AB12-CD34")).toBe(false);
  });
});
