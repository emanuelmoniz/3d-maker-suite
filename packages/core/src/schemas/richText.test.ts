import { describe, expect, it } from "vitest";
import {
  linkHref,
  type RichDoc,
  type RichMark,
  richDocSchema,
  splitVariables,
} from "./richText.ts";

// Cases drafted by the local model (Qwen), reviewed and completed (6.5.0 Step 5).

const txt = (text: string, marks?: object[]) => ({ type: "text", text, ...(marks && { marks }) });
const v = (name: string, fallback?: string) => ({
  type: "variable",
  attrs: { name, ...(fallback !== undefined && { fallback }) },
});
const p = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content });
const li = (...content: object[]) => ({ type: "listItem", content });
const ul = (...items: object[]) => ({ type: "bulletList", content: items });
const cell = (text: string, attrs?: object) => ({
  type: "tableCell",
  ...(attrs && { attrs }),
  content: [p(txt(text))],
});
const style = (attrs: object) => doc(p(txt("x", [{ type: "textStyle", attrs }])));
const link = (href: string) => doc(p(txt("x", [{ type: "link", attrs: { href } }])));
const listsNested = (depth: number): object => {
  let node: object = ul(li(p(txt("deep"))));
  for (let i = 1; i < depth; i++) node = ul(li(node));
  return node;
};
const table = (...rows: object[][]) => ({
  type: "table",
  content: rows.map((content) => ({ type: "tableRow", content })),
});

describe("richDocSchema (6.5.0 Step 5)", () => {
  it.each([
    ["an empty document", doc()],
    [
      "bold, italic, underline and strike",
      doc(
        p(
          txt("b", [{ type: "bold" }]),
          txt("i", [{ type: "italic" }]),
          txt("u", [{ type: "underline" }]),
          txt("s", [{ type: "strike" }, { type: "bold" }]),
        ),
      ),
    ],
    ["an https link", link("https://x.io")],
    ["a mailto link", link("mailto:a@b.io")],
    ["a tel link", link("tel:+15551234567")],
    ["a colour and a font size", style({ color: "#aa3300", fontSize: "12pt" })],
    ["the editor's nulls on a text style", style({ color: null, fontSize: null })],
    [
      "the editor's null alignment",
      doc({ type: "paragraph", attrs: { textAlign: null }, content: [txt("x")] }),
    ],
    [
      "headings 1 to 3, centred",
      doc(
        ...[1, 2, 3].map((level) => ({
          type: "heading",
          attrs: { level, textAlign: "center" },
          content: [txt("h")],
        })),
      ),
    ],
    ["a variable", doc(p(v("client.name")))],
    ["a variable with a fallback", doc(p(v("page.number", "—")))],
    ["a hard break", doc(p(txt("a"), { type: "hardBreak" }, txt("b")))],
    [
      "a bullet list holding an ordered list that starts at 3",
      doc(
        ul(
          li(p(txt("one")), {
            type: "orderedList",
            attrs: { start: 3 },
            content: [li(p(txt("three")))],
          }),
        ),
      ),
    ],
    ["lists 4 deep", doc(listsNested(4))],
    [
      "a table with a header row, merged cells, widths and shading",
      doc(
        table(
          [
            { type: "tableHeader", attrs: { colspan: 2 }, content: [p(txt("Head"))] },
            cell("b", { rowspan: 2 }),
          ],
          [cell("c", { colwidth: [120, 80] }), cell("d", { backgroundColor: "#eeeeee" })],
        ),
      ),
    ],
    [
      "cell borders: some sides, none, a colour, the editor's nulls",
      doc(
        table([
          cell("a", { borders: ["top", "bottom"], borderColor: "#112233" }),
          cell("b", { borders: [] }),
          cell("c", { borders: null, borderColor: null }),
        ]),
      ),
    ],
    [
      "the company logo",
      doc({ type: "image", attrs: { src: "companyLogo", width: 40, align: "right" } }),
    ],
  ] as [string, object][])("accepts %s", (_, d) => {
    expect(richDocSchema.safeParse(d).success).toBe(true);
  });

  it("drops the editor's link attributes it doesn't draw", () => {
    const parsed = richDocSchema.parse(
      doc(
        p(
          txt("x", [
            {
              type: "link",
              attrs: { href: "https://x.io", target: "_blank", rel: "noopener", class: null },
            },
          ]),
        ),
      ),
    ) as RichDoc;
    const [first] = parsed.content;
    expect(first?.type === "paragraph" && first.content?.[0]).toEqual({
      type: "text",
      text: "x",
      marks: [{ type: "link", attrs: { href: "https://x.io" } }],
    });
  });

  it.each([
    ["a code block", doc({ type: "codeBlock", content: [txt("const a = 1")] })],
    ["a quote", doc({ type: "blockquote", content: [p(txt("quoted"))] })],
    ["a highlight", doc(p(txt("x", [{ type: "highlight", attrs: { color: "#ffff00" } }])))],
    ["inline code", doc(p(txt("x", [{ type: "code" }])))],
    ["a javascript: link", link("javascript:alert(1)")],
    ["a data: link", link("data:text/html,<b>hi</b>")],
    ["a colour by name", style({ color: "red" })],
    ["a short colour", style({ color: "#abc" })],
    ["a size in pixels", style({ fontSize: "12px" })],
    ["a size under 4 pt", style({ fontSize: "2pt" })],
    ["a size over 72 pt", style({ fontSize: "100pt" })],
    ["a heading 4", doc({ type: "heading", attrs: { level: 4 }, content: [txt("h")] })],
    ["an empty text", doc(p(txt("")))],
    ["a variable with a capital", doc(p(v("Client.name")))],
    ["a variable without a dot", doc(p(v("client")))],
    ["a variable in braces", doc(p(v("{{client.name}}")))],
    ["an image from the web", doc({ type: "image", attrs: { src: "https://x.io/a.png" } })],
    ["a table in a table", doc(table([{ type: "tableCell", content: [table([cell("in")])] }]))],
    ["an image in a list", doc(ul(li({ type: "image", attrs: { src: "companyLogo" } })))],
    [
      "21 columns in a row",
      doc(table([cell("a", { colspan: 7 }), cell("b", { colspan: 7 }), cell("c", { colspan: 7 })])),
    ],
    ["lists 5 deep", doc(listsNested(5))],
    ["a cell side that isn't one", doc(table([cell("a", { borders: ["middle"] })]))],
    ["a cell border colour by name", doc(table([cell("a", { borderColor: "red" })]))],
    ["a paragraph as the root", { type: "paragraph", content: [txt("x")] }],
    ["a text of 5001 characters", doc(p(txt("a".repeat(5001))))],
  ] as [string, object][])("refuses %s", (_, d) => {
    expect(richDocSchema.safeParse(d).success).toBe(false);
  });
});

describe("splitVariables and linkHref (6.6.0 Step 22)", () => {
  const node = (text: string, marks?: RichMark[]) =>
    marks ? { type: "text" as const, text, marks } : { type: "text" as const, text };
  it("cuts a text node at its variables, keeping marks, and leaves {{nope}} as text", () => {
    expect(splitVariables(node("{{company.name}}"))).toEqual([v("company.name")]);
    expect(splitVariables(node("Hi {{company.name}}!"))).toEqual([
      txt("Hi "),
      v("company.name"),
      txt("!"),
    ]);
    expect(splitVariables(node("a {{company.name}} b {{client.name}} c"))).toEqual([
      txt("a "),
      v("company.name"),
      txt(" b "),
      v("client.name"),
      txt(" c"),
    ]);
    expect(splitVariables(node("{{ company.name }}"))).toEqual([v("company.name")]);
    expect(splitVariables(node("a {{company.name}}", [{ type: "bold" }]))).toEqual([
      txt("a ", [{ type: "bold" }]),
      { ...v("company.name"), marks: [{ type: "bold" }] },
    ]);
    expect(splitVariables(node("{{nope}}"))).toEqual([txt("{{nope}}")]);
    expect(splitVariables(node("plain"))).toEqual([txt("plain")]);
  });

  it("makes a filled address a safe link, adding the scheme its shape says", () => {
    expect(linkHref("https://a.io")).toBe("https://a.io");
    expect(linkHref("www.a.io")).toBe("https://www.a.io");
    expect(linkHref("a.io/x?y=1")).toBe("https://a.io/x?y=1");
    expect(linkHref("info@a.io")).toBe("mailto:info@a.io");
    // 6.6.0 Step 29: a phone link dials, so its spaces leave the address; mailto stays as is.
    expect(linkHref("tel:+351 912 345 678")).toBe("tel:+351912345678");
    expect(linkHref("mailto:a@b.io")).toBe("mailto:a@b.io");
    expect(linkHref(" https://a.io ")).toBe("https://a.io");
    expect(linkHref("javascript:alert(1)")).toBeNull();
    expect(linkHref("data:x")).toBeNull();
    expect(linkHref("a b.io")).toBeNull();
    expect(linkHref("")).toBeNull();
  });
});
