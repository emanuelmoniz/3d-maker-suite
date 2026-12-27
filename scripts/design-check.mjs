// Checks the design system's rules on apps/web/src (docs/design/foundations.md): no palette colours,
// no raw `<select>`, `<button>`/`<textarea>` instead of Button/Textarea, `<input>` without
// inputClass, arbitrary values and retired classes when a token exists, a card that brings an outer
// margin (the page's container spaces them). A line is exempt when it, or the line above it, contains
// `design-ok:`. Also: every component in apps/web/src/components must be named in a file of
// docs/design/ (rule `undocumented`). Run: pnpm design:check.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const COLORS =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const palette = new RegExp(
  `\\b(bg|text|border|ring|fill|stroke|outline|divide|from|via|to)-(${COLORS})-\\d{2,3}\\b`,
);

const rules = [
  {
    name: "raw-color",
    test: (line) =>
      line.includes("-[#") ||
      /-\[(rgba?|hsl|oklch|lab|lch)\(/.test(line) ||
      (line.includes("style=") && /#[0-9a-fA-F]{3,8}\b|(rgba?|hsl|oklch|lab|lch)\(/.test(line)),
    hint: "colour as a token utility, not a literal",
  },
  {
    name: "palette",
    test: (line) => palette.test(line),
    hint: "a token utility instead of a palette colour",
  },
  { name: "select", test: (line) => line.includes("<select"), hint: "use Combobox" },
  {
    name: "button",
    test: (line, ctx) =>
      line.includes("<button") && /^(apps\/web\/src\/)?(pages|shell)\//.test(ctx.path),
    hint: "use Button or IconButton",
  },
  {
    name: "textarea",
    test: (line, ctx) =>
      line.includes("<textarea") && ctx.path !== "apps/web/src/components/Textarea.tsx",
    hint: "use Textarea",
  },
  {
    name: "dialog-width",
    test: (line) => line.includes("w-[min(92vw"),
    hint: "a dialog width class exists for it",
  },
  {
    name: "retired",
    test: (line) =>
      /\brounded(-sm|-xs)?(?=["` ])/.test(line) ||
      /\bshadow-(xs|sm|md)\b/.test(line) ||
      /text-\[\d+px\]/.test(line),
    hint: "retired by the design system (Step 50e)",
  },
  {
    name: "var-class",
    test: (line) => line.includes("[var(--"),
    hint: "a token utility exists for it",
  },
  {
    name: "menu-trigger",
    test: (line, ctx) =>
      line.includes("triggerClass=") && ctx.path !== "apps/web/src/components/Menu.tsx",
    hint: "use Menu's `text` (a secondary Button with a chevron); a trigger that needs its own look says why with `design-ok: <reason>`",
  },
];

const COMPONENTS_DIR = "apps/web/src/components/";

/**
 * Components (top-level `apps/web/src/components/*.tsx`, tests aside) that no design doc names.
 * `files` are repo-relative paths with forward slashes; `docsText` is every `docs/design/*.md` joined.
 * A name counts as a whole word: `Menu` is not found inside `AiMenu`.
 */
export function undocumentedComponents(files, docsText) {
  return files
    .filter(
      (f) =>
        f.startsWith(COMPONENTS_DIR) &&
        f.endsWith(".tsx") &&
        !f.endsWith(".test.tsx") &&
        !f.slice(COMPONENTS_DIR.length).includes("/"),
    )
    .map((f) => f.slice(COMPONENTS_DIR.length, -".tsx".length))
    .filter((name) => !new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`).test(docsText));
}

/** Each `<name` tag's start index and its text, up to the `>` that closes it (not `<nameRow`). */
function tagsNamed(text, name) {
  const needle = `<${name}`;
  const tags = [];
  let i = text.indexOf(needle);
  while (i !== -1) {
    let j = i + needle.length;
    if (/[\w$]/.test(text[j] ?? "")) {
      i = text.indexOf(needle, j);
      continue;
    }
    while (j < text.length) {
      const two = text.slice(j, j + 2);
      if (two === "=>" || two === ">=") {
        j += 2;
        continue;
      }
      const c = text[j];
      if (c === ">") break;
      if (c === '"' || c === "'" || c === "`") {
        const end = text.indexOf(c, j + 1);
        j = end === -1 ? text.length : end + 1;
        continue;
      }
      j++;
    }
    tags.push({ index: i, tag: text.slice(i, j + 1) });
    i = text.indexOf(needle, j + 1);
  }
  return tags;
}

// Deleting a row is an icon button, never a text button: a `t("…")` key with `remove` or `delete`
// inside a `rowActions` column fails unless it is the value of a `label=` or `title=` on that line
// (an icon button's name or tooltip).
const ROW_DELETE_KEY = /\bt\(\s*["'`][^"'`]*\b(?:remove|delete)/i;
const ROW_DELETE_HINT =
  "deleting a row is an `IconButton` with a red `Trash2` in the corner (docs/design/patterns.md, Lists)";
// The trash icon is `text-bad` everywhere (docs/design/components.md, IconButton).
const TRASH = /<Trash2(?![\w$])/;

// A card never brings an outer margin: the page's container spaces the cards
// (docs/design/patterns.md, Page spacing). `Collapsible` and `Section` are checked everywhere and
// their bottom margin too; a page's `<section` in pages/ only its top margin. `scroll-mt-4` (the
// lookbehind's `-`) and `mt-0` are not one; a `<section` with `border-t` is a part inside a card.
const OUTER_MARGIN = /(?<![\w-])(?:mb|mt|my)-(?!0\b)[\w.[\]]+/;
const TOP_MARGIN = /(?<![\w-])mt-(?!0\b)[\w.[\]]+/;
const CARD_MARGIN_HINT =
  "the container spaces cards: `grid gap-6` on an item's page, `grid gap-4` in settings and forms (docs/design/patterns.md, Page spacing)";

/** Findings in one file: { line, rule, text }, and `hint` where a rule has one. `path` is repo-relative, forward slashes. */
export function checkFile(path, text) {
  const lines = text.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("design-ok:") || lines[i - 1]?.includes("design-ok:")) continue;
    for (const rule of rules)
      if (rule.test(line, { path })) out.push({ line: i + 1, rule: rule.name, text: line.trim() });
  }
  // `rowActions`: the column runs from its `rowActions:` line to the first later line indented less
  // than it; a text delete there fails (an icon button's `label=` or `title=` passes).
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes("rowActions:")) continue;
    const indent = lines[i].search(/\S/);
    for (let j = i; j < lines.length; j++) {
      const line = lines[j];
      if (j > i && line.trim() && line.search(/\S/) < indent) break;
      if (line.includes("design-ok:") || lines[j - 1]?.includes("design-ok:")) continue;
      // An icon button passes: its `label=` (or `aria-label=`, which contains it) or `title=` is on
      // the line itself; a text child on the next line still fails.
      if (ROW_DELETE_KEY.test(line) && !/(?:label|title)=/.test(line))
        out.push({ line: j + 1, rule: "row-delete", text: line.trim(), hint: ROW_DELETE_HINT });
    }
  }
  // The trash icon is `text-bad` everywhere, also through `cx(…)`.
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!TRASH.test(line) || line.includes("text-bad")) continue;
    if (line.includes("design-ok:") || lines[i - 1]?.includes("design-ok:")) continue;
    out.push({
      line: i + 1,
      rule: "trash-color",
      text: line.trim(),
      hint: "the trash icon is `text-bad` everywhere",
    });
  }
  // A card component or a page's <section> that brings an outer margin: its tag may span lines, and
  // the finding's line is its opening line.
  const cards = [
    { name: "Collapsible", margin: OUTER_MARGIN },
    { name: "Section", margin: OUTER_MARGIN },
  ];
  if (path.startsWith("apps/web/src/pages/")) cards.push({ name: "section", margin: TOP_MARGIN });
  for (const { name, margin } of cards)
    for (const m of tagsNamed(text, name)) {
      if (!margin.test(m.tag)) continue;
      if (name === "section" && m.tag.includes("border-t")) continue;
      const line = text.slice(0, m.index).split("\n").length - 1;
      if (lines[line].includes("design-ok:") || lines[line - 1]?.includes("design-ok:")) continue;
      out.push({
        line: line + 1,
        rule: "card-margin",
        text: lines[line].trim(),
        hint: CARD_MARGIN_HINT,
      });
    }
  // An <input> tag may span lines: its text runs from `<input` to the `>` that closes it
  // (`=>` arrows inside the tag are skipped); the finding's line is the `<input` line.
  for (const m of tagsNamed(text, "input")) {
    const tag = m.tag;
    const type = /\btype=(?:"(\w+)"|(\w+))/.exec(tag);
    const typeValue = type ? (type[1] ?? type[2]) : undefined;
    const isTextLike =
      typeValue === undefined || /^(text|number|email|password|search|url|tel)$/.test(typeValue);
    if (!isTextLike || tag.includes("inputClass")) continue;
    const line = text.slice(0, m.index).split("\n").length - 1;
    if (lines[line].includes("design-ok:") || lines[line - 1]?.includes("design-ok:")) continue;
    out.push({ line: line + 1, rule: "input-style", text: lines[line].trim() });
  }
  return out;
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const files = walk(join(root, "apps/web/src"))
    .filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .map((f) => relative(root, f).replaceAll("\\", "/"));
  let count = 0;
  for (const f of files)
    for (const { line, rule, text, hint } of checkFile(f, readFileSync(f, "utf8"))) {
      console.error(`${f}:${line}  ${rule}  ${text}${hint ? `  — ${hint}` : ""}`);
      count++;
    }
  const designDir = join(root, "docs/design");
  const docsText = readdirSync(designDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => readFileSync(join(designDir, f), "utf8"))
    .join("\n");
  for (const name of undocumentedComponents(files, docsText)) {
    console.error(
      `${COMPONENTS_DIR}${name}.tsx  undocumented  no file of docs/design/ names ${name}: give it a section in components.md`,
    );
    count++;
  }
  process.exit(count ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
