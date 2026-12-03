import { micromark } from "micromark";
import type { EmailTemplate } from "../schemas/emails.ts";

const VARIABLE = /\{\{\s*([\w.]+)\s*\}\}/g;

/** A value as literal Markdown text: every ASCII punctuation escaped, a line break kept. */
const literal = (v: string) => v.replace(/[!-/:-@[-`{-~]/g, "\\$&").replace(/\r?\n/g, "\\\n");

/**
 * Puts `vars` into `{{name}}` places. A name `vars` lacks stays as written and is reported, so the
 * editor can warn about it. With `markdown`, values can't add formatting (or HTML) of their own.
 */
export function fillTemplate(
  text: string,
  vars: Record<string, string>,
  opts: { markdown?: boolean } = {},
) {
  const unknown = new Set<string>();
  const out = text.replace(VARIABLE, (all, name: string) => {
    if (!Object.hasOwn(vars, name)) {
      unknown.add(name);
      return all;
    }
    const v = vars[name] ?? "";
    return opts.markdown ? literal(v) : v;
  });
  return { text: out, unknown: [...unknown] };
}

/**
 * An email from a template: the subject on one line, the message as its Markdown text and as
 * HTML. micromark's default output escapes raw HTML and drops unsafe link protocols.
 */
export function renderEmail(
  t: Pick<EmailTemplate, "subject" | "body">,
  vars: Record<string, string>,
) {
  const subject = fillTemplate(t.subject, vars);
  const text = fillTemplate(t.body, vars);
  return {
    subject: subject.text.replace(/\s*\r?\n\s*/g, " ").trim(),
    text: text.text,
    html: micromark(fillTemplate(t.body, vars, { markdown: true }).text),
    unknown: [...new Set([...subject.unknown, ...text.unknown])],
  };
}
