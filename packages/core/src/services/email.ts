import { recipientVariable, SENDER_NAME_MAX } from "../schemas/emails.ts";

const VARIABLE = /\{\{\s*([\w.]+)\s*\}\}/g;

/**
 * Puts `vars` into `{{name}}` places of a plain text (a subject, a sender name). A name `vars` lacks
 * stays as written and is reported, so the editor can warn about it. A message is rich text, filled
 * by `fillEmailContent` (6.5.0 Step 11).
 */
export function fillTemplate(text: string, vars: Record<string, string>) {
  const unknown = new Set<string>();
  const out = text.replace(VARIABLE, (all, name: string) => {
    if (!Object.hasOwn(vars, name)) {
      unknown.add(name);
      return all;
    }
    return vars[name] ?? "";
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
 * that is something once its variables (`SENDER_NAME_VARIABLES`) are filled from `vars`. Control
 * characters and line breaks are dropped, whatever the app or company name holds. Empty = none, the
 * address alone.
 */
export function resolveSenderName(names: (string | undefined)[], vars: Record<string, string>) {
  for (const raw of names) {
    const name = fillTemplate(raw ?? "", vars)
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
