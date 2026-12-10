import { type RichDoc, type RichInline, type RichNode, walkRich } from "@3d-maker-suite/core";

/**
 * A one-line value (a details field, 6.5.0 Step 8) edited with the rich-text editor: the editor
 * holds a document, the template keeps the line. Paragraphs, headings and list items become one
 * line with hard breaks between them, so nothing typed is lost.
 */

export const inlineToDoc = (value: readonly RichInline[]): RichDoc => ({
  type: "doc",
  content: [{ type: "paragraph", ...(value.length && { content: [...value] }) }],
});

export function docToInline(doc: RichDoc): RichInline[] {
  const lines: RichInline[][] = [];
  walkRich(doc, (n: RichNode) => {
    if (n.type === "paragraph" || n.type === "heading") lines.push([...(n.content ?? [])]);
  });
  return lines.flatMap((line, i) => (i ? [{ type: "hardBreak" } as RichInline, ...line] : line));
}
