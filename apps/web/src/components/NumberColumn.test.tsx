// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import i18n from "../i18n.ts";
import { numberColumn } from "./NumberColumn.tsx";

// 6.8.0 Step 55: the "#" column shows the plain number, linked like the title column.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

type Row = { id: string; number: number };

describe("numberColumn", () => {
  it("the plain number in the cell, # header, number sort and filter", () => {
    const col = numberColumn<Row>(i18n.t, (_row, text) => <a href="/r/1">{text}</a>);
    expect(col.header).toBe("#");
    expect(col.numeric).toBe(true);
    expect(col.sort).toBe("number");
    expect(col.filter).toBe("number");

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(col.cell({ id: "r1", number: 12 })));
    expect(host.textContent).toBe("12");
    expect(host.querySelector("a")?.getAttribute("href")).toBe("/r/1");
  });
});
