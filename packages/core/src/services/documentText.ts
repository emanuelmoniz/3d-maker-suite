/**
 * The text blocks of a document template (6.4.0 Step 22a): a small Markdown subset with
 * `{{variables}}`, read into runs the PDF renderer lays out. Bold, italic, links, bullet and
 * numbered lists, paragraphs; every line break is kept. No headings, tables or images: the page's
 * frame stays the renderer's.
 */

export interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  /** Only http(s), mailto and tel links; others are shown as their text. */
  link?: string;
}
export interface TextBlock {
  kind: "paragraph" | "bullet" | "ordered";
  /** "1." for a numbered item. */
  marker?: string;
  /** Each line a row of runs. */
  lines: TextRun[][];
}

const VARIABLE = /\{\{\s*([\w.]+)\s*\}\}/g;
/** A value as literal text: its punctuation can't make formatting, a list or a link. */
const literal = (v: string) => v.replace(/[!-/:-@[-`{-~]/g, "\\$&");
const SAFE_LINK = /^(https?:|mailto:|tel:)/i;

/**
 * Fills `vars` into `source` and reads it into blocks. A line whose variables are all empty is left
 * out (`VAT {{company.vat}}` without a VAT number), and a value of several lines gives several lines.
 * A name `vars` lacks stays as written and is reported, so the editor can warn about it.
 */
export function documentText(source: string, vars: Record<string, string>) {
  const unknown = new Set<string>();
  const lines: string[] = [];
  for (const line of source.split(/\r?\n/)) {
    const names = [...line.matchAll(VARIABLE)].map((m) => m[1] as string);
    for (const n of names) if (!Object.hasOwn(vars, n)) unknown.add(n);
    if (names.length && names.every((n) => Object.hasOwn(vars, n) && !vars[n]?.trim())) continue;
    const filled = line.replace(VARIABLE, (all, name: string) =>
      Object.hasOwn(vars, name)
        ? (vars[name] ?? "")
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .map(literal)
            .join("\n")
        : all,
    );
    lines.push(...filled.split("\n"));
  }
  return { blocks: readBlocks(lines), unknown: [...unknown] };
}

/** One line of plain text with variables (a title): no Markdown, line breaks become spaces. */
export function documentLine(source: string, vars: Record<string, string>) {
  return source
    .replace(VARIABLE, (all, name: string) =>
      Object.hasOwn(vars, name) ? (vars[name] ?? "") : all,
    )
    .replace(/\s*\r?\n\s*/g, " ")
    .trim();
}

function readBlocks(lines: string[]): TextBlock[] {
  const blocks: TextBlock[] = [];
  let paragraph: TextBlock | null = null;
  for (const line of lines) {
    if (!line.trim()) {
      paragraph = null;
      continue;
    }
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
    const ordered = /^\s*(\d{1,4})[.)]\s+(.*)$/.exec(line);
    if (bullet) {
      blocks.push({ kind: "bullet", lines: [inline(bullet[1] as string)] });
      paragraph = null;
    } else if (ordered) {
      blocks.push({
        kind: "ordered",
        marker: `${ordered[1]}.`,
        lines: [inline(ordered[2] as string)],
      });
      paragraph = null;
    } else if (paragraph) paragraph.lines.push(inline(line.trim()));
    else {
      paragraph = { kind: "paragraph", lines: [inline(line.trim())] };
      blocks.push(paragraph);
    }
  }
  return blocks;
}

type Token =
  | { t: "text"; v: string }
  | { t: "strong" | "em"; v: string }
  | { t: "link"; label: string; href: string };

const word = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

function tokens(s: string): Token[] {
  const out: Token[] = [];
  const text = (v: string) => {
    const last = out.at(-1);
    if (last?.t === "text") last.v += v;
    else out.push({ t: "text", v });
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i] as string;
    if (c === "\\" && i + 1 < s.length && /[!-/:-@[-`{-~]/.test(s[i + 1] as string)) {
      text(s[i + 1] as string);
      i += 2;
    } else if (c === "[") {
      const m = /^\[((?:\\.|[^\]\\])*)\]\(([^)\s]+)\)/.exec(s.slice(i));
      if (m) {
        out.push({ t: "link", label: m[1] as string, href: m[2] as string });
        i += m[0].length;
      } else {
        text(c);
        i++;
      }
    } else if ((c === "*" || c === "_") && s[i + 1] === c) {
      out.push({ t: "strong", v: c + c });
      i += 2;
    } else if (c === "*" || (c === "_" && !(word(s[i - 1]) && word(s[i + 1])))) {
      out.push({ t: "em", v: c });
      i++;
    } else {
      text(c);
      i++;
    }
  }
  // A marker without its pair is plain text.
  for (const kind of ["strong", "em"] as const) {
    const at = out.flatMap((x, n) => (x.t === kind ? [n] : []));
    if (at.length % 2) {
      const n = at.at(-1) as number;
      out[n] = { t: "text", v: (out[n] as { v: string }).v };
    }
  }
  return out;
}

function inline(s: string, style = { bold: false, italic: false }, link?: string): TextRun[] {
  const runs: TextRun[] = [];
  let { bold, italic } = style;
  const push = (r: TextRun) => {
    const last = runs.at(-1);
    if (last && last.bold === r.bold && last.italic === r.italic && last.link === r.link)
      last.text += r.text;
    else runs.push(r);
  };
  for (const tok of tokens(s)) {
    if (tok.t === "strong") bold = !bold;
    else if (tok.t === "em") italic = !italic;
    else if (tok.t === "link") {
      const href = tok.href.replace(/\\(.)/g, "$1");
      for (const r of inline(tok.label, { bold, italic }, SAFE_LINK.test(href) ? href : undefined))
        push(r);
    } else push({ text: tok.v, bold, italic, ...(link && { link }) });
  }
  return runs;
}
