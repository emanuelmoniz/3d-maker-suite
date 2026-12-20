import {
  DEFAULT_EMAIL_PAGE,
  EMAIL_CONTENT_VERSION,
  type EmailContent,
  emailContentSchema,
  newEmailSection,
} from "../schemas/emailSections.ts";
import { BUILT_IN_EMAIL_TEMPLATES, type EmailTemplateType } from "../schemas/emails.ts";
import { RICH_TEXT_LIMITS, type RichBlock, richDoc } from "../schemas/richText.ts";
import { markdownToRichText } from "./legacyTemplate.ts";

/**
 * The 6.4 email templates (a subject and a Markdown message) as sections (6.5.0 Step 11, ADR-0026).
 * Migration 0174 moves a stored message into `content.markdown`, which SQL can't read; the server
 * converts it at start with `upgradeEmailTemplate`.
 */

/** `{{appName}}` as `{{app.name}}`, the name a rich-text variable can have. */
export const renameAppName = (s: string) => s.replace(/\{\{\s*appName\s*\}\}/g, "{{app.name}}");

/** What the built-ins were before 6.5.0 Step 11; one left as shipped becomes the new built-in. The order types came later (6.6.0 Step 28), so they have none. */
export const LEGACY_BUILT_IN_EMAILS: Record<
  "alert" | "test" | "quote",
  { subject: string; body: string }
> = {
  alert: {
    subject: "{{alert.title}}",
    body: "**{{alert.severity}} · {{alert.module}}**\n\n{{alert.message}}\n\n[Open the alert]({{alert.link}})\n\n{{appName}}",
  },
  test: {
    subject: "{{appName}}: test email",
    body: "This is a test email from {{appName}}. Email works.",
  },
  quote: {
    subject: "Quote {{quote.number}} from {{company.name}}",
    body: "Hello {{client.name}},\n\nHere is quote **{{quote.number}}** for {{project.names}}: {{quote.total}}, valid until {{quote.validUntil}}.\n\nBest regards,\n\n{{user.name}}\n{{company.name}}",
  },
};

const page = () => ({ ...DEFAULT_EMAIL_PAGE });

/** Each line a paragraph of plain text, cut to what a text node holds: when the rest fails. */
function plainParagraphs(md: string): RichBlock[] {
  return md
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, 400)
    .map((l) => ({
      type: "paragraph" as const,
      content: [{ type: "text" as const, text: l.slice(0, RICH_TEXT_LIMITS.text) }],
    }));
}

/** A Markdown message as one text section: what it said, its lines, lists, bold and links. */
export function emailContentFromMarkdown(markdown: string): EmailContent {
  const md = renameAppName(markdown);
  const section = (blocks: RichBlock[]) => ({
    ...newEmailSection("text", "message"),
    content: richDoc(...blocks),
  });
  const content: EmailContent = {
    version: EMAIL_CONTENT_VERSION,
    page: page(),
    sections: md.trim() ? [section(markdownToRichText(md, { headings: true }).content)] : [],
  };
  if (emailContentSchema.safeParse(content).success) return content;
  return { ...content, sections: [section(plainParagraphs(md))] };
}

/**
 * A stored template as 6.5.0 Step 11 keeps it, or null when it already is. A built-in left as
 * shipped gets the new built-in (its link a button); any other is converted, its words kept. The
 * subject's `{{appName}}` is renamed either way.
 */
export function upgradeEmailTemplate(row: {
  id: string;
  type: string;
  subject: string;
  content: unknown;
}): { subject: string; content: EmailContent } | null {
  const stored = (row.content ?? {}) as { version?: unknown; markdown?: unknown };
  const subject = renameAppName(row.subject);
  if (stored.version === EMAIL_CONTENT_VERSION)
    return subject === row.subject ? null : { subject, content: row.content as EmailContent };
  const markdown = typeof stored.markdown === "string" ? stored.markdown : "";
  const type = row.type as EmailTemplateType;
  const legacy =
    type === "alert" || type === "test" || type === "quote"
      ? LEGACY_BUILT_IN_EMAILS[type]
      : undefined;
  const shipped = BUILT_IN_EMAIL_TEMPLATES.en.find((b) => b.id === row.id);
  if (shipped && legacy && legacy.subject === row.subject && legacy.body === markdown)
    return { subject: shipped.subject, content: structuredClone(shipped.content) };
  return { subject, content: emailContentFromMarkdown(markdown) };
}
