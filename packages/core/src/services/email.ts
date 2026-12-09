import { micromark } from "micromark";
import { type EmailTemplate, recipientVariable, SENDER_NAME_MAX } from "../schemas/emails.ts";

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
 * A template's To, Cc or Bcc with its variables filled (6.5.0 Step 4). A variable with no value is
 * left out and named in `missing`; an address is listed once, whatever its case. A value that isn't
 * a valid address stays, so the person sees it and fixes it.
 */
export function fillRecipients(list: readonly string[], vars: Record<string, string>) {
  const addresses: string[] = [];
  const missing: string[] = [];
  for (const entry of list) {
    const name = recipientVariable(entry);
    const address = name ? (vars[name] ?? "").trim() : entry;
    if (!address) missing.push(name as string);
    else if (!addresses.some((a) => a.toLowerCase() === address.toLowerCase()))
      addresses.push(address);
  }
  return { addresses, missing };
}

/**
 * The sender name an email goes out with (6.5.0 Step 3): the first of `names`, most specific first,
 * that is something once `{{company.name}}` is filled. Control characters and line breaks are
 * dropped, whatever the company name holds. Empty = none, the address alone.
 */
export function resolveSenderName(names: (string | undefined)[], companyName: string) {
  for (const raw of names) {
    const name = fillTemplate(raw ?? "", { "company.name": companyName })
      .text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
      .trim()
      .slice(0, SENDER_NAME_MAX)
      .trim();
    if (name) return name;
  }
  return "";
}

/**
 * Nodemailer's `from`: the address with its name when there is one, else the bare address. The name
 * goes in raw; nodemailer quotes or encodes it (specials, non-ASCII), so it must not be quoted here.
 */
export const fromOf = (address: string, name: string) => (name ? { name, address } : address);

/** A line holding only variables (and commas): an address field, a name. */
const ONLY_VARIABLES = /^\s*(?:\{\{\s*[\w.]+\s*\}\}[\s,]*)+$/;

/**
 * A message's lines before filling: one whose variables are all empty is left out, as in a document
 * template, and with `breaks` a line of only variables keeps its line break in the HTML.
 */
function bodyLines(body: string, vars: Record<string, string>, breaks: "" | "\\" | "  " = "") {
  const lines = body.split(/\r?\n/).filter((line) => {
    const names = [...line.matchAll(VARIABLE)].map((m) => m[1] as string);
    return !names.length || !names.every((n) => Object.hasOwn(vars, n) && !vars[n]?.trim());
  });
  return lines
    .map((line, i) =>
      breaks && ONLY_VARIABLES.test(line) && lines[i + 1]?.trim()
        ? `${line.trimEnd()}${breaks}`
        : line,
    )
    .join("\n");
}

/**
 * A template filled for a person to edit before sending (6.4.0 Step 23): plain Markdown text with
 * the values as they are. A line of only variables ends in two spaces, Markdown's invisible line
 * break, so a name over a company name stays on its own line in the HTML (`renderEmail(…, {})`).
 */
export function fillEmail(
  t: Pick<EmailTemplate, "subject" | "body">,
  vars: Record<string, string>,
) {
  return {
    subject: fillTemplate(t.subject, vars)
      .text.replace(/\s*\r?\n\s*/g, " ")
      .trim(),
    body: fillTemplate(bodyLines(t.body, vars, "  "), vars).text,
  };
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
    html: micromark(fillTemplate(bodyLines(t.body, vars, "\\"), vars, { markdown: true }).text),
    unknown: [...new Set([...subject.unknown, ...text.unknown])],
  };
}
