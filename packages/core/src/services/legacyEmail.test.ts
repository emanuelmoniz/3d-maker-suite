import { describe, expect, it } from "vitest";
import type { EmailContent } from "../schemas/emailSections.ts";
import { emailContentSchema } from "../schemas/emailSections.ts";
import { BUILT_IN_EMAIL_TEMPLATES } from "../schemas/emails.ts";
import type { RichBlock } from "../schemas/richText.ts";
import {
  emailContentFromMarkdown,
  LEGACY_BUILT_IN_EMAILS,
  renameAppName,
  upgradeEmailTemplate,
} from "./legacyEmail.ts";

// Drafted by the local model, reviewed.

/** Every `text` a node holds, in order. */
function texts(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(texts);
  if (typeof node !== "object" || node === null) return [];
  const n = node as Record<string, unknown>;
  return (typeof n.text === "string" ? [n.text] : []).concat(texts(n.content));
}
/** The blocks of the first section, a text section. */
const blocksOf = (c: EmailContent | undefined): RichBlock[] => {
  const s = c?.sections[0];
  return s?.type === "text" ? s.content.content : [];
};
const shippedOf = (id: string) => {
  const b = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.id === id);
  if (!b) throw new Error(`no ${id}`);
  return b;
};

describe("legacy email templates (6.5.0 Step 11)", () => {
  it("renames {{appName}} to {{app.name}}", () => {
    expect(renameAppName("{{appName}} and {{ appName }}")).toBe("{{app.name}} and {{app.name}}");
  });

  it("turns a Markdown message into one text section", () => {
    const content = emailContentFromMarkdown(
      "Hi {{client.name}},\n\n**Thanks** for [the order]({{company.website}})\n{{appName}} {{x}}",
    );
    expect(emailContentSchema.safeParse(content).success).toBe(true);
    expect(content.sections).toHaveLength(1);
    expect(content.sections[0]?.id).toBe("message");
    expect(blocksOf(content)).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Hi " },
          { type: "variable", attrs: { name: "client.name" } },
          { type: "text", text: "," },
        ],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Thanks", marks: [{ type: "bold" }] },
          { type: "text", text: " for " },
          {
            type: "text",
            text: "the order",
            marks: [{ type: "link", attrs: { href: "{{company.website}}" } }],
          },
          { type: "hardBreak" },
          { type: "variable", attrs: { name: "app.name" } },
          { type: "text", text: " {{x}}" },
        ],
      },
    ]);
  });

  it("makes no sections of whitespace, and a heading then a list of the rest", () => {
    const blank = emailContentFromMarkdown("  \n");
    expect(blank.sections).toEqual([]);
    expect(emailContentSchema.safeParse(blank).success).toBe(true);
    const listed = emailContentFromMarkdown("# Title\n- a\n- b");
    expect(emailContentSchema.safeParse(listed).success).toBe(true);
    const blocks = blocksOf(listed);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "bulletList"]);
    expect(blocks[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    expect(texts(blocks[0])).toEqual(["Title"]);
    expect(texts(blocks[1])).toEqual(["a", "b"]);
  });

  it("gives the shipped built-in back for a built-in left as shipped", () => {
    for (const type of ["alert", "test", "quote"] as const) {
      const shipped = shippedOf(`builtin-${type}`);
      const legacy = LEGACY_BUILT_IN_EMAILS[type];
      expect(
        upgradeEmailTemplate({
          id: `builtin-${type}`,
          type,
          subject: legacy.subject,
          content: { markdown: legacy.body },
        }),
      ).toEqual({ subject: shipped.subject, content: shipped.content });
    }
  });

  it("converts an edited built-in instead of replacing it", () => {
    const upgraded = upgradeEmailTemplate({
      id: "builtin-alert",
      type: "alert",
      subject: LEGACY_BUILT_IN_EMAILS.alert.subject,
      content: { markdown: "Edited {{alert.message}}\n\n{{appName}}" },
    });
    expect(upgraded?.content.sections[0]?.id).toBe("message");
    expect(texts(blocksOf(upgraded?.content))).toEqual(["Edited "]);
    expect(JSON.stringify(upgraded?.content)).toContain('"name":"app.name"');
  });

  it("renames a user's subject and keeps its words", () => {
    const upgraded = upgradeEmailTemplate({
      id: "user-1",
      type: "quote",
      subject: "{{appName}}: hi",
      content: { markdown: "Body" },
    });
    expect(upgraded?.subject).toBe("{{app.name}}: hi");
    expect(texts(blocksOf(upgraded?.content))).toEqual(["Body"]);
  });

  it("leaves an upgraded row alone, but renames its subject", () => {
    const { content } = shippedOf("builtin-alert");
    expect(
      upgradeEmailTemplate({ id: "builtin-alert", type: "alert", subject: "Hi", content }),
    ).toBeNull();
    const renamed = upgradeEmailTemplate({
      id: "builtin-alert",
      type: "alert",
      subject: "{{appName}}",
      content,
    });
    expect(renamed).toEqual({ subject: "{{app.name}}", content });
  });

  it("gives no sections for a row with no stored message", () => {
    const upgraded = upgradeEmailTemplate({
      id: "user-2",
      type: "alert",
      subject: "Hi",
      content: {},
    });
    expect(upgraded?.subject).toBe("Hi");
    expect(upgraded?.content.sections).toEqual([]);
    expect(emailContentSchema.safeParse(upgraded?.content).success).toBe(true);
  });
});
