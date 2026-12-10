// @vitest-environment jsdom
import { richDocSchema } from "@3d-maker-suite/core";
import { CellSelection } from "@tiptap/pm/tables";
import { afterEach, describe, expect, it } from "vitest";
import { cleanColor, cleanFontSize, toRichDoc } from "./clean.ts";
import { FULL_DOC, testEditor } from "./testEditor.ts";
import { matchVariables } from "./Variable.ts";

// The editor's extensions against core's rich-text schema (6.5.0 Step 7).

const editors: { destroy: () => void }[] = [];
const make = (...args: Parameters<typeof testEditor>) => {
  const made = testEditor(...args);
  editors.push(made.editor);
  return made;
};
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  document.body.replaceChildren();
});

const out = (json: Parameters<typeof toRichDoc>[0]) => {
  const r = toRichDoc(json);
  if (!r.ok) throw new Error(r.issues.join("; "));
  return r.doc;
};

/** The `{{` list's items come a tick after the text. */
const settle = () => new Promise((r) => setTimeout(r, 0));

/** Types `text` as a person would, so input rules and the `{{` list run. */
function type(editor: ReturnType<typeof testEditor>["editor"], text: string) {
  for (const ch of text) {
    const { from, to } = editor.state.selection;
    const handled = editor.view.someProp("handleTextInput", (f) =>
      f(editor.view, from, to, ch, () => editor.state.tr.insertText(ch, from, to)),
    );
    if (!handled) editor.view.dispatch(editor.state.tr.insertText(ch, from, to));
  }
}

describe("rich-text editor: the document it writes", () => {
  it("keeps every node, mark and attribute the renderer draws (round trip)", () => {
    expect(richDocSchema.safeParse(FULL_DOC).success).toBe(true);
    const { editor } = make(FULL_DOC);
    expect(out(editor.getJSON())).toEqual(FULL_DOC);
  });

  it("writes nothing the schema refuses, and leaves out the empty paragraph after a table", () => {
    const { editor } = make();
    editor.chain().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run();
    const doc = out(editor.getJSON());
    expect(doc.content.map((b) => b.type)).toEqual(["table"]);
    expect(richDocSchema.safeParse(doc).success).toBe(true);
  });

  it("cleans colours and sizes to the schema's forms", () => {
    expect(cleanColor("#ABC")).toBe("#aabbcc");
    expect(cleanColor("rgb(255, 0, 16)")).toBe("#ff0010");
    expect(cleanColor("rgba(0, 0, 0, 0.5)")).toBeNull();
    expect(cleanColor("red")).toBeNull();
    expect(cleanFontSize("16px")).toBe("12pt");
    expect(cleanFontSize("10.5pt")).toBe("10.5pt");
    expect(cleanFontSize("2em")).toBeNull();
    expect(cleanFontSize("200px")).toBeNull();
  });
});

describe("rich-text editor: variables", () => {
  it("inserts a chip from the command, with its words", () => {
    const { editor, element } = make();
    editor.chain().focus().insertVariable("client.name").run();
    const [p] = out(editor.getJSON()).content;
    expect(p).toEqual({
      type: "paragraph",
      content: [{ type: "variable", attrs: { name: "client.name" } }],
    });
    const chip = element.querySelector(".rich-variable");
    expect(chip?.textContent).toBe("Client name");
    expect(chip?.classList.contains("rich-variable-unknown")).toBe(false);
  });

  it("turns {{name}} typed whole into a chip", () => {
    const { editor } = make();
    editor.commands.focus();
    type(editor, "Hi {{client.name}}");
    const [p] = out(editor.getJSON()).content;
    expect(p).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "Hi " },
        { type: "variable", attrs: { name: "client.name" } },
      ],
    });
  });

  it("opens the list on {{, filters it as the name is typed, and Enter inserts the pick", async () => {
    const { editor, store } = make();
    editor.commands.focus();
    type(editor, "{{");
    await settle();
    expect(store.get().open).toBe(true);
    expect(store.get().items.map((i) => i.name)).toHaveLength(4);
    type(editor, "mail");
    await settle();
    expect(store.get().items.map((i) => i.name)).toEqual(["client.email"]);
    store.get().pick?.(store.get().items[0] as never);
    expect(out(editor.getJSON()).content[0]).toEqual({
      type: "paragraph",
      content: [{ type: "variable", attrs: { name: "client.email" } }],
    });
    expect(store.get().open).toBe(false);
  });

  it("matches names and words", () => {
    const items = [
      { name: "quote.number", label: "Quote number", group: "quote" },
      { name: "client.vat", label: "Client VAT number", group: "client" },
    ];
    expect(matchVariables(items, "VAT").map((i) => i.name)).toEqual(["client.vat"]);
    expect(matchVariables(items, "quote.").map((i) => i.name)).toEqual(["quote.number"]);
    expect(matchVariables(items, "")).toHaveLength(2);
  });

  it("shows a name the type doesn't offer as a warning chip", () => {
    const { element } = make({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "variable", attrs: { name: "order.number" } }] },
      ],
    });
    const chip = element.querySelector(".rich-variable");
    expect(chip?.classList.contains("rich-variable-unknown")).toBe(true);
    expect(chip?.textContent).toBe("Unknown: order.number");
  });

  it("keeps a fallback set on the chip", () => {
    const { editor } = make({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "variable", attrs: { name: "client.name" } }] },
      ],
    });
    editor.commands.setNodeSelection(1);
    editor.commands.updateAttributes("variable", { fallback: "—" });
    expect(out(editor.getJSON()).content[0]).toEqual({
      type: "paragraph",
      content: [{ type: "variable", attrs: { name: "client.name", fallback: "—" } }],
    });
  });
});

describe("rich-text editor: tables", () => {
  const cellsOf = (doc: ReturnType<typeof out>) => {
    const table = doc.content[0];
    if (table?.type !== "table") throw new Error("no table");
    return table.content.map((r) => r.content);
  };
  /** Selects the cells from the one at `a` to the one at `b`, as [row, column]. */
  function selectCells(
    editor: ReturnType<typeof testEditor>["editor"],
    a: [number, number],
    b: [number, number],
  ) {
    const positions: number[][] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "tableRow") positions.push([]);
      if (node.type.name === "tableCell" || node.type.name === "tableHeader")
        positions.at(-1)?.push(pos);
      return true;
    });
    const at = (rc: [number, number]) => positions[rc[0]]?.[rc[1]] as number;
    editor.view.dispatch(
      editor.state.tr.setSelection(CellSelection.create(editor.state.doc, at(a), at(b))),
    );
  }

  it("inserts a 3 × 3 table, merges two cells and splits them again", () => {
    const { editor } = make();
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run();
    selectCells(editor, [0, 0], [0, 1]);
    expect(editor.commands.mergeCells()).toBe(true);
    let rows = cellsOf(out(editor.getJSON()));
    expect(rows[0]?.map((c) => c.attrs?.colspan)).toEqual([2, 1]);
    selectCells(editor, [0, 0], [0, 0]);
    expect(editor.commands.splitCell()).toBe(true);
    rows = cellsOf(out(editor.getJSON()));
    expect(rows[0]?.map((c) => c.attrs?.colspan)).toEqual([1, 1, 1]);
  });

  it("turns the header row on and off", () => {
    const { editor } = make();
    editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: false }).run();
    editor.commands.toggleHeaderRow();
    expect(cellsOf(out(editor.getJSON()))[0]?.map((c) => c.type)).toEqual([
      "tableHeader",
      "tableHeader",
    ]);
    editor.commands.toggleHeaderRow();
    expect(cellsOf(out(editor.getJSON()))[0]?.map((c) => c.type)).toEqual([
      "tableCell",
      "tableCell",
    ]);
  });

  it("sets shading, sides and the rule colour on each selected cell", () => {
    const { editor, element } = make();
    editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: false }).run();
    selectCells(editor, [0, 0], [1, 0]);
    editor
      .chain()
      .setCellAttribute("backgroundColor", "#ffeecc")
      .setCellAttribute("borders", ["top", "bottom"])
      .setCellAttribute("borderColor", "#000000")
      .run();
    const rows = cellsOf(out(editor.getJSON()));
    for (const row of rows)
      expect(row[0]?.attrs).toMatchObject({
        backgroundColor: "#ffeecc",
        borders: ["top", "bottom"],
        borderColor: "#000000",
      });
    expect(rows[0]?.[1]?.attrs).toEqual({ colspan: 1, rowspan: 1 });
    const td = element.querySelector("td");
    expect(
      ["Top", "Right", "Bottom", "Left"].map((s) =>
        td?.style.getPropertyValue(`border-${s.toLowerCase()}-style`),
      ),
    ).toEqual(["solid", "none", "solid", "none"]);
  });
});

describe("rich-text editor: pasting", () => {
  it("keeps only what the schema takes from pasted HTML", () => {
    const { editor } = make();
    editor.commands.focus();
    editor.view.pasteHTML(
      [
        "<p>Safe <a href='javascript:alert(1)'>bad link</a> <a href='https://ok.io'>good</a>",
        "<span style='color: rgb(255, 0, 0); font-size: 16px'>red</span>",
        "<span style='color: blue; font-size: 3em'>blue</span><code>code</code></p>",
        "<blockquote><p>Quoted</p></blockquote>",
        "<pre><code>let a = 1</code></pre>",
        "<img src='https://x.io/a.png'><script>alert(1)</script>",
        "<p><mark>Marked</mark> {{quote.number}}</p>",
      ].join(""),
    );
    const doc = out(editor.getJSON());
    expect(richDocSchema.safeParse(doc).success).toBe(true);
    const json = JSON.stringify(doc);
    expect(json).not.toContain("javascript");
    expect(json).not.toContain("x.io");
    expect(json).not.toContain("alert");
    expect(json).toContain('"href":"https://ok.io"');
    expect(json).toContain('"color":"#ff0000","fontSize":"12pt"');
    expect(json).not.toContain("3em");
    for (const text of ["Quoted", "let a = 1", "Marked", "code"]) expect(json).toContain(text);
    expect(json).toContain('{"type":"variable","attrs":{"name":"quote.number"}}');
  });
});
