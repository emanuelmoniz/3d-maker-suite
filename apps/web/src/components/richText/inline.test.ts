import type { RichDoc, RichInline } from "@3d-maker-suite/core";
import { describe, expect, it } from "vitest";
import { docToInline, inlineToDoc } from "./inline.ts";

// A details field's one-line value in the rich-text editor (6.5.0 Step 8).

const v = (name: string): RichInline => ({ type: "variable", attrs: { name } });
const txt = (text: string): RichInline => ({ type: "text", text });

describe("one-line rich text", () => {
  it("round-trips a line with variables and breaks", () => {
    const line = [txt("No. "), v("quote.number"), { type: "hardBreak" } as RichInline, txt("x")];
    expect(docToInline(inlineToDoc(line))).toEqual(line);
    expect(inlineToDoc([])).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(docToInline(inlineToDoc([]))).toEqual([]);
  });

  it("joins paragraphs, headings and list items with hard breaks", () => {
    const doc: RichDoc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [txt("One")] },
        { type: "heading", attrs: { level: 2 }, content: [v("client.name")] },
        {
          type: "bulletList",
          content: [
            { type: "listItem", content: [{ type: "paragraph", content: [txt("Three")] }] },
          ],
        },
      ],
    };
    expect(docToInline(doc)).toEqual([
      txt("One"),
      { type: "hardBreak" },
      v("client.name"),
      { type: "hardBreak" },
      txt("Three"),
    ]);
  });
});
