import { describe, expect, it } from "vitest";
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  type DocumentTemplate,
  defaultDocumentTemplate,
  documentTemplateFor,
  documentTemplateInputSchema,
  documentTemplatePatchSchema,
  withBuiltInDocuments,
} from "../schemas/documentTemplates.ts";
import { documentLine, documentText } from "./documentText.ts";

const plain = (text: string) => ({ text, bold: false, italic: false });

describe("documentText (6.4.0 Step 22a)", () => {
  it("reads bold, italic, both, and safe links", () => {
    const { blocks } = documentText(
      "a **b** *c* ***d*** _e_ [f](https://x.io) [g](javascript:x)",
      {},
    );
    expect(blocks).toEqual([
      {
        kind: "paragraph",
        lines: [
          [
            plain("a "),
            { text: "b", bold: true, italic: false },
            plain(" "),
            { text: "c", bold: false, italic: true },
            plain(" "),
            { text: "d", bold: true, italic: true },
            plain(" "),
            { text: "e", bold: false, italic: true },
            plain(" "),
            { text: "f", bold: false, italic: false, link: "https://x.io" },
            plain(" g"),
          ],
        ],
      },
    ]);
  });

  it("keeps every line break, starts a paragraph after a blank line, reads list items", () => {
    const { blocks } = documentText("one\ntwo\n\nthree\n- a\n* b\n3. c\n4) d", {});
    expect(blocks).toEqual([
      { kind: "paragraph", lines: [[plain("one")], [plain("two")]] },
      { kind: "paragraph", lines: [[plain("three")]] },
      { kind: "bullet", lines: [[plain("a")]] },
      { kind: "bullet", lines: [[plain("b")]] },
      { kind: "ordered", marker: "3.", lines: [[plain("c")]] },
      { kind: "ordered", marker: "4.", lines: [[plain("d")]] },
    ]);
  });

  it("keeps a marker without its pair, and underscores inside words, as text", () => {
    expect(documentText("2 * 3 = snake_case_name **open", {}).blocks).toEqual([
      { kind: "paragraph", lines: [[plain("2 * 3 = snake_case_name **open")]] },
    ]);
  });

  it("puts values in as literal text, a value's lines as lines", () => {
    const { blocks } = documentText("**{{name}}**\n{{address}}", {
      name: "*Ana* [x](https://y.io)",
      address: "- Street 1\n\n 2. Floor ",
    });
    expect(blocks).toEqual([
      {
        kind: "paragraph",
        lines: [
          [{ text: "*Ana* [x](https://y.io)", bold: true, italic: false }],
          [plain("- Street 1")],
          [plain("2. Floor")],
        ],
      },
    ]);
  });

  it("leaves out a line whose variables are all empty, and reports unknown ones", () => {
    const vars = { "company.vat": "", "company.email": "a@b.io", "company.phone": " " };
    const r = documentText(
      "VAT: {{company.vat}}\n{{company.email}} {{company.phone}}\n{{company.phone}}\nHi {{nope}}",
      vars,
    );
    expect(r.blocks).toEqual([
      { kind: "paragraph", lines: [[plain("a@b.io")], [plain("Hi {{nope}}")]] },
    ]);
    expect(r.unknown).toEqual(["nope"]);
  });

  it("documentLine: one line of plain text", () => {
    expect(documentLine(" Quote {{quote.number}}\n**x** ", { "quote.number": "2026/001" })).toBe(
      "Quote 2026/001 **x**",
    );
  });
});

describe("document templates (6.4.0 Step 22a)", () => {
  const builtIn = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
  const own: DocumentTemplate = { ...builtIn, id: "own", name: "Own", isDefault: true };

  it("bring a removed built-in back as shipped, the default when a type has none", () => {
    expect(withBuiltInDocuments([])).toEqual(BUILT_IN_DOCUMENT_TEMPLATES.en);
    expect(withBuiltInDocuments([own])).toEqual([own, { ...builtIn, isDefault: false }]);
    expect(defaultDocumentTemplate([own], "quote")).toBe(own);
    expect(defaultDocumentTemplate([{ ...own, isDefault: false }], "quote").id).toBe(builtIn.id);
  });

  it("documentTemplateFor: the one picked if it is still there, else the default", () => {
    const list = [builtIn, { ...own, isDefault: false }];
    expect(documentTemplateFor(list, "quote", "own").id).toBe("own");
    expect(documentTemplateFor(list, "quote", "gone").id).toBe(builtIn.id);
    expect(documentTemplateFor(list, "quote", null).id).toBe(builtIn.id);
  });

  it("input: the server gives the id and the default; a bad colour or logo size is refused", () => {
    const { id: _, isDefault: __, ...input } = builtIn;
    expect(documentTemplateInputSchema.parse(builtIn)).toEqual(input);
    expect(builtIn).toMatchObject({ layout: "brandingLeft", logoSize: null });
    expect(documentTemplateInputSchema.safeParse({ ...input, accent: "red" }).success).toBe(false);
    const sized = { ...input, logoSize: { by: "height", mm: 4 } };
    expect(documentTemplateInputSchema.safeParse(sized).success).toBe(false);
  });

  it("patch (6.5.0 Step 2): fills in nothing it wasn't sent, refuses the id and the default", () => {
    expect(documentTemplatePatchSchema.parse({ name: "Mine" })).toEqual({ name: "Mine" });
    expect(documentTemplatePatchSchema.safeParse({ isDefault: true }).success).toBe(false);
    expect(documentTemplatePatchSchema.safeParse({ id: "x" }).success).toBe(false);
  });
});
