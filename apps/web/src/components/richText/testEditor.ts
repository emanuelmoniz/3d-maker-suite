import type { RichDoc } from "@3d-maker-suite/core";
import { Editor } from "@tiptap/core";
import { richTextExtensions } from "./extensions.ts";
import { createSuggestionStore, type VariableItem } from "./Variable.ts";

/**
 * Helpers for the editor's tests (6.5.0 Step 7), which run in jsdom. A first draft came from the
 * local model (Qwen); rewritten smaller.
 */

/** jsdom has no layout: ProseMirror asks for rectangles when it scrolls or reads coordinates. */
export function stubLayout() {
  const empty = () => Object.assign([], { item: () => null }) as unknown as DOMRectList;
  const rect = () => new DOMRect(0, 0, 0, 0);
  Range.prototype.getClientRects ??= empty;
  Range.prototype.getBoundingClientRect ??= rect;
  Element.prototype.getClientRects ??= empty;
  Element.prototype.scrollIntoView ??= () => {};
  document.elementFromPoint ??= () => null;
  // `EditorView.pasteHTML` makes a paste event; jsdom has none.
  globalThis.ClipboardEvent ??= class extends Event {
    clipboardData = null;
  } as unknown as typeof ClipboardEvent;
}

export const TEST_VARIABLES: VariableItem[] = [
  { name: "client.name", label: "Client name", group: "client" },
  { name: "client.email", label: "Client email", group: "client" },
  { name: "quote.number", label: "Quote number", group: "quote" },
  { name: "page.number", label: "Page number", group: "page" },
];

/** A headless editor with the component's extensions, attached to the page. */
export function testEditor(content?: RichDoc) {
  stubLayout();
  const element = document.createElement("div");
  document.body.append(element);
  const store = createSuggestionStore();
  const editor = new Editor({
    element,
    extensions: richTextExtensions({
      variables: {
        items: () => TEST_VARIABLES,
        unknownLabel: (name) => `Unknown: ${name}`,
        store,
      },
      logo: { url: () => null, label: () => "Company logo" },
    }),
    content: content ?? { type: "doc", content: [{ type: "paragraph" }] },
  });
  return { editor, store, element };
}

/** Every node, mark and attribute the renderer draws, written as `toRichDoc` writes them. */
export const FULL_DOC: RichDoc = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1, textAlign: "right" },
      content: [{ type: "text", text: "Title" }],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Two" }] },
    { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Three" }] },
    {
      type: "paragraph",
      attrs: { textAlign: "center" },
      content: [
        { type: "text", text: "Bold", marks: [{ type: "bold" }] },
        { type: "text", text: "Italic", marks: [{ type: "italic" }] },
        { type: "text", text: "Under", marks: [{ type: "underline" }] },
        { type: "text", text: "Strike", marks: [{ type: "strike" }] },
        {
          type: "text",
          text: "Link",
          marks: [{ type: "link", attrs: { href: "https://example.com" } }],
        },
        {
          type: "text",
          text: "Site",
          marks: [{ type: "link", attrs: { href: "{{company.website}}" } }],
        },
        {
          type: "text",
          text: "Styled",
          marks: [{ type: "textStyle", attrs: { color: "#aa3300", fontSize: "14pt" } }],
        },
        { type: "hardBreak" },
        { type: "variable", attrs: { name: "client.name", fallback: "-" } },
        { type: "variable", attrs: { name: "quote.number" }, marks: [{ type: "bold" }] },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "One" }] },
            {
              type: "orderedList",
              attrs: { start: 3 },
              content: [
                {
                  type: "listItem",
                  content: [{ type: "paragraph", content: [{ type: "text", text: "Three" }] }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            {
              type: "tableHeader",
              attrs: {
                colspan: 1,
                rowspan: 1,
                colwidth: [120],
                backgroundColor: "#eeeeee",
                borders: ["bottom"],
                borderColor: "#112233",
              },
              content: [{ type: "paragraph", content: [{ type: "text", text: "A" }] }],
            },
            {
              type: "tableHeader",
              attrs: { colspan: 1, rowspan: 1, colwidth: [80] },
              content: [{ type: "paragraph", content: [{ type: "text", text: "B" }] }],
            },
          ],
        },
        {
          type: "tableRow",
          content: [
            {
              type: "tableCell",
              attrs: { colspan: 2, rowspan: 1, colwidth: [120, 80], borders: [] },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "variable", attrs: { name: "client.email" } }],
                },
              ],
            },
          ],
        },
      ],
    },
    { type: "image", attrs: { src: "companyLogo", width: 40, align: "right" } },
    {
      type: "orderedList",
      attrs: { start: 1 },
      content: [
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "First" }] }],
        },
      ],
    },
  ],
};
