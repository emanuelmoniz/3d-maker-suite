import { describe, expect, it } from "vitest";
import { markdownToRichText } from "./legacyTemplate.ts";

// The cases of `markdownToRichText` were drafted by the local model (Qwen), reviewed (6.5.0 Step 5).

const txt = (text: string, marks?: object[]) => ({ type: "text", text, ...(marks && { marks }) });
const v = (name: string, marks?: object[]) => ({
  type: "variable",
  attrs: { name },
  ...(marks && { marks }),
});
const br = { type: "hardBreak" };
const p = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content });
const li = (...content: object[]) => ({ type: "listItem", content });
const bold = { type: "bold" };
const italic = { type: "italic" };
const link = (href: string) => ({ type: "link", attrs: { href } });

describe("markdownToRichText (6.5.0 Step 5)", () => {
  it("reads nothing as an empty document", () => {
    expect(markdownToRichText("")).toEqual(doc());
  });

  it("keeps each line, a blank line starting a paragraph", () => {
    expect(markdownToRichText("a\nb\n\nc")).toEqual(doc(p(txt("a"), br, txt("b")), p(txt("c"))));
  });

  it("turns variables into variables, with the marks around them", () => {
    expect(
      markdownToRichText(
        "**{{company.name}}**\n{{company.addressLine1}}\n{{company.postalCode}} {{company.city}}\nVAT: {{company.vat}}",
      ),
    ).toEqual(
      doc(
        p(
          v("company.name", [bold]),
          br,
          v("company.addressLine1"),
          br,
          v("company.postalCode"),
          txt(" "),
          v("company.city"),
          br,
          txt("VAT: "),
          v("company.vat"),
        ),
      ),
    );
    expect(markdownToRichText("*{{ client.name }}*,")).toEqual(
      doc(p(v("client.name", [italic]), txt(","))),
    );
  });

  it("reads bold, italic and both; an underscore in a word stays", () => {
    expect(markdownToRichText("a **b** *c* ***d*** _e_ snake_case")).toEqual(
      doc(
        p(
          txt("a "),
          txt("b", [bold]),
          txt(" "),
          txt("c", [italic]),
          txt(" "),
          txt("d", [bold, italic]),
          txt(" "),
          txt("e", [italic]),
          txt(" snake_case"),
        ),
      ),
    );
  });

  it("keeps safe links and links to a variable, others as their text", () => {
    expect(
      markdownToRichText(
        "[point](https://example.com) [x](javascript:alert(1)) [{{company.website}}]({{company.website}})",
      ),
    ).toEqual(
      doc(
        p(
          txt("point", [link("https://example.com")]),
          // As 6.4 read it: the address ends at the first ")".
          txt(" x) "),
          v("company.website", [link("{{company.website}}")]),
        ),
      ),
    );
  });

  it("keeps escaped signs and a marker without its pair as text", () => {
    expect(markdownToRichText("\\*not italic\\* and a ** b")).toEqual(
      doc(p(txt("*not italic* and a ** b"))),
    );
  });

  it("makes lists of bullets and numbers, a number out of turn a new list", () => {
    expect(markdownToRichText("Intro\n- one\n- two\nAfter")).toEqual(
      doc(
        p(txt("Intro")),
        { type: "bulletList", content: [li(p(txt("one"))), li(p(txt("two")))] },
        p(txt("After")),
      ),
    );
    expect(markdownToRichText("1. a\n2. b\n5. c\n- d")).toEqual(
      doc(
        { type: "orderedList", attrs: { start: 1 }, content: [li(p(txt("a"))), li(p(txt("b")))] },
        { type: "orderedList", attrs: { start: 5 }, content: [li(p(txt("c")))] },
        { type: "bulletList", content: [li(p(txt("d")))] },
      ),
    );
  });

  it("gives bold text and links the colour 6.4 drew them in", () => {
    const ink = { type: "textStyle", attrs: { color: "#111111" } };
    expect(
      markdownToRichText("**Thanks** from {{company.name}} [here](https://x.io)", {
        strong: "#111111",
      }),
    ).toEqual(
      doc(
        p(
          txt("Thanks", [bold, ink]),
          txt(" from "),
          v("company.name"),
          txt(" "),
          txt("here", [link("https://x.io"), ink]),
        ),
      ),
    );
  });

  it("aligns every paragraph right, in lists too", () => {
    const right = { textAlign: "right" };
    expect(markdownToRichText("{{ client.name }}\n- item", { right: true })).toEqual(
      doc(
        { type: "paragraph", attrs: right, content: [v("client.name")] },
        {
          type: "bulletList",
          content: [li({ type: "paragraph", attrs: right, content: [txt("item")] })],
        },
      ),
    );
  });
});
