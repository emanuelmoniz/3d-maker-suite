import type {
  RichBlock,
  RichDoc,
  RichInline,
  RichListItem,
  RichMark,
  RichNode,
  RichTableCell,
} from "../schemas/richText.ts";
import { LINK_SCHEME_SHOWN, linkHref, richVariables, splitVariables } from "../schemas/richText.ts";

/**
 * Variables filled into rich text (6.5.0 Step 5, ADR-0026), with the rules the 6.4 text blocks had:
 * a line whose variables are all empty is left out (`VAT: {{company.vat}}` without a VAT number), a
 * value of several lines gives several lines, a value is text and never formatting, and a name
 * `vars` lacks stays as written (`{{nope}}`) and is reported, so the editor can warn about it. A
 * variable's fallback ("—") counts as a value. Since 6.6.0 Step 22 a text node holding `{{name}}`
 * is cut at it first (`splitVariables`), so a template saved with a variable as plain text fills
 * without editing it; filled values are never cut again, so a value holding `{{company.vat}}` stays
 * text. Since 6.6.0 Step 29 a filled link whose text repeats its scheme (a template saved with
 * `mailto:` before the chip) shows only the address or the number; the link keeps the scheme.
 */

type Vars = Record<string, string>;
const isEmpty = (vars: Vars, name: string) => Object.hasOwn(vars, name) && !vars[name]?.trim();
const VARIABLE = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Marks with their links' variables filled; a link that isn't safe once filled is left out. */
function fillMarks(marks: RichMark[], vars: Vars, unknown: Set<string>): RichMark[] {
  return marks.flatMap((m) => {
    if (m.type !== "link" || !m.attrs.href.includes("{{")) return [m];
    const href = m.attrs.href
      .replace(VARIABLE, (all, name: string) => {
        if (Object.hasOwn(vars, name)) return (vars[name] ?? "").trim();
        unknown.add(name);
        return all;
      })
      .trim();
    const safe = linkHref(href);
    return safe ? [{ ...m, attrs: { href: safe } }] : [];
  });
}

/** The lines of `inlines`: what is between hard breaks. */
function linesOf(inlines: RichInline[]) {
  const lines: RichInline[][] = [[]];
  for (const n of inlines) {
    if (n.type === "hardBreak") lines.push([]);
    else lines.at(-1)?.push(n);
  }
  return lines;
}

/** Fills `inlines`; null when every line was left out. */
export function fillInlines(
  inlines: RichInline[],
  vars: Vars,
  unknown: Set<string> = new Set(),
): RichInline[] | null {
  if (!inlines.length) return [];
  // A variable written as plain text is cut out first, so a saved template fills without editing;
  // filled values are pushed as they are and never cut again.
  const split = inlines.flatMap((n) => (n.type === "text" ? splitVariables(n) : [n]));
  const out: RichInline[][] = [];
  for (const line of linesOf(split)) {
    const variables = line.flatMap((n) => (n.type === "variable" ? [n] : []));
    for (const v of variables) if (!Object.hasOwn(vars, v.attrs.name)) unknown.add(v.attrs.name);
    if (
      variables.length &&
      variables.every((v) => isEmpty(vars, v.attrs.name) && !v.attrs.fallback)
    )
      continue;
    const filled: RichInline[] = [];
    for (const n of line) {
      if (n.type !== "variable") {
        filled.push(n.marks ? { ...n, marks: fillMarks(n.marks, vars, unknown) } : n);
        continue;
      }
      const filledMarks = n.marks && fillMarks(n.marks, vars, unknown);
      const marks = filledMarks?.length ? { marks: filledMarks } : {};
      const { name, fallback } = n.attrs;
      if (!Object.hasOwn(vars, name)) {
        filled.push({ type: "text", text: `{{${name}}}`, ...marks });
        continue;
      }
      // A blank line inside a value stays (notes in paragraphs, as 6.4 drew them); at its ends not.
      const value = (vars[name] ?? "").trim();
      const parts = value ? value.split(/\r?\n/).map((l) => l.trim()) : [];
      if (!parts.length && fallback) filled.push({ type: "text", text: fallback, ...marks });
      for (const [i, part] of parts.entries()) {
        if (i) filled.push({ type: "hardBreak" });
        if (part) filled.push({ type: "text", text: part, ...marks });
      }
    }
    // 6.6.0 Step 29: a template saved before it writes the scheme in its text (`mailto:` before
    // the chip); the filled link shows only the address or the number.
    out.push(
      filled.flatMap((n): RichInline[] => {
        if (n.type !== "text") return [n];
        const link = n.marks?.find((m) => m.type === "link");
        if (link?.type !== "link" || !LINK_SCHEME_SHOWN.test(link.attrs.href)) return [n];
        const scheme = LINK_SCHEME_SHOWN.exec(n.text);
        const shown = LINK_SCHEME_SHOWN.exec(link.attrs.href);
        if (!scheme || !shown || shown[0].toLowerCase() !== scheme[0].toLowerCase()) return [n];
        const rest = n.text.slice(scheme[0].length);
        return rest ? [{ ...n, text: rest }] : [];
      }),
    );
  }
  if (!out.length) return null;
  return out.flatMap((l, i) => (i ? [{ type: "hardBreak" } as RichInline, ...l] : l));
}

function fillBlock(block: RichBlock, vars: Vars, unknown: Set<string>): RichBlock | null {
  switch (block.type) {
    case "paragraph":
    case "heading": {
      const content = fillInlines(block.content ?? [], vars, unknown);
      return content ? { ...block, content } : null;
    }
    case "bulletList":
    case "orderedList": {
      const content = block.content.flatMap((item) => fillItem(item, vars, unknown) ?? []);
      return content.length ? { ...block, content } : null;
    }
    case "table":
      return {
        ...block,
        content: block.content.map((row) => ({
          ...row,
          content: row.content.map((cell) => fillCell(cell, vars, unknown)),
        })),
      };
    case "image":
      return block;
  }
}

function fillItem(item: RichListItem, vars: Vars, unknown: Set<string>): RichListItem | null {
  const content = item.content.flatMap(
    (b) => (fillBlock(b, vars, unknown) as RichListItem["content"][number] | null) ?? [],
  );
  return content.length ? { ...item, content } : null;
}

function fillCell(cell: RichTableCell, vars: Vars, unknown: Set<string>): RichTableCell {
  const content = cell.content.flatMap(
    (b) => (fillBlock(b, vars, unknown) as RichTableCell["content"][number] | null) ?? [],
  );
  // A cell keeps its place in the table, empty.
  return { ...cell, content: content.length ? content : [{ type: "paragraph" }] };
}

/** `doc` with `vars` filled in, and the names it uses that `vars` doesn't know. */
export function fillRichText(doc: RichDoc, vars: Vars) {
  const unknown = new Set<string>();
  const content = doc.content.flatMap((b) => fillBlock(b, vars, unknown) ?? []);
  return { doc: { type: "doc" as const, content }, unknown: [...unknown] };
}

/** Whether `node` has variables and all of them are empty: what hides a section that asks for it. */
export function allVariablesEmpty(node: RichNode | RichNode[], vars: Vars) {
  const names = (Array.isArray(node) ? node : [node]).flatMap(richVariables);
  return names.length > 0 && names.every((n) => isEmpty(vars, n));
}

/** Whether `doc` shows anything: some text, an image or a table. */
export function richHasContent(node: RichNode): boolean {
  switch (node.type) {
    case "text":
      return !!node.text.trim();
    case "variable":
    case "image":
    case "table":
      return true;
    case "hardBreak":
      return false;
    default:
      return ((node.content ?? []) as RichNode[]).some(richHasContent);
  }
}
