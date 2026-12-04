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

/** A line holding only variables (and commas): an address field, a name. */
const ONLY_VARIABLES = /^\s*(?:\{\{\s*[\w.]+\s*\}\}[\s,]*)+$/;

/**
 * A message's lines before filling: one whose variables are all empty is left out, as in a document
 * template, and with `breaks` a line of only variables keeps its line break in the HTML.
 */
function bodyLines(body: string, vars: Record<string, string>, breaks = false) {
  const lines = body.split(/\r?\n/).filter((line) => {
    const names = [...line.matchAll(VARIABLE)].map((m) => m[1] as string);
    return !names.length || !names.every((n) => Object.hasOwn(vars, n) && !vars[n]?.trim());
  });
  return lines
    .map((line, i) =>
      breaks && ONLY_VARIABLES.test(line) && lines[i + 1]?.trim() ? `${line.trimEnd()}\\` : line,
    )
    .join("\n");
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
  const text = fillTemplate(bodyLines(t.body, vars), vars);
  return {
    subject: subject.text.replace(/\s*\r?\n\s*/g, " ").trim(),
    text: text.text,
    html: micromark(fillTemplate(bodyLines(t.body, vars, true), vars, { markdown: true }).text),
    unknown: [...new Set([...subject.unknown, ...text.unknown])],
  };
}
