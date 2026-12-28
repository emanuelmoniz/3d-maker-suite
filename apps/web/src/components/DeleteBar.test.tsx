// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import "../i18n.ts";
import type { BulkRow } from "./ArchiveActions.tsx";
import { Button } from "./Button.tsx";
import { DeleteBar } from "./DeleteBar.tsx";

// The bar over a list whose rows can only be deleted (Step 12h, shared by Settings → Tags and the
// publishing list): the button counts the ticked rows, the confirm asks the list's own question,
// and the result says how many went, naming the ones that stayed ticked.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom has no <dialog> showModal/close; ConfirmDialog opens and closes it through them.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});

const rows: BulkRow[] = [
  { id: "b1", name: "Widget A", archived: false },
  { id: "b2", name: "Widget B", archived: false },
];

let roots: Root[] = [];
const render = (o: {
  remove: (ids: string[]) => Promise<string[]>;
  done: (failed: string[]) => void;
  children?: ReactNode;
}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <DeleteBar
        rows={rows}
        clear={() => {}}
        title="Delete 2 listings?"
        description="Gone for good."
        busy={false}
        {...o}
      />,
    ),
  );
  return host;
};
const byText = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);

afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

describe("DeleteBar", () => {
  it("the button says Delete 2, and the confirm calls remove with both ids", async () => {
    const remove = vi.fn().mockResolvedValue([]);
    const done = vi.fn();
    const host = render({ remove, done });
    expect(byText(host, "Delete 2")).toBeDefined();
    act(() => byText(host, "Delete 2")?.click());
    const dialog = host.querySelector("dialog");
    expect(dialog?.textContent).toContain("Delete 2 listings?");
    // The confirm button is the list's own label: "Delete".
    await act(async () => {
      byText(host, "Delete")?.click();
    });
    expect(remove).toHaveBeenCalledWith(["b1", "b2"]);
    expect(done).toHaveBeenCalledWith([]);
  });

  it("children go before Delete N", () => {
    const host = render({
      remove: vi.fn().mockResolvedValue([]),
      done: vi.fn(),
      children: <Button>Bulk edit…</Button>,
    });
    const order = [...host.querySelectorAll("button")].map((b) => b.textContent?.trim());
    expect(order.indexOf("Bulk edit…")).toBeLessThan(order.indexOf("Delete 2"));
  });

  it("one failed: Deleted 1 of 2, its name under it, and done keeps its id ticked", async () => {
    const remove = vi.fn().mockResolvedValue(["b2"]);
    const done = vi.fn();
    const host = render({ remove, done });
    act(() => byText(host, "Delete 2")?.click());
    await act(async () => {
      byText(host, "Delete")?.click();
    });
    expect(done).toHaveBeenCalledWith(["b2"]);
    expect(host.textContent).toContain("Deleted 1 of 2");
    expect(host.textContent).toContain("couldn't be deleted");
    expect(host.textContent).toContain("Widget B");
  });
});
