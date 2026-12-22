// Checks the design system's rules on apps/web/src (docs/design/foundations.md): no palette colours,
// no raw `<select>`, `<button>`/`<textarea>` instead of Button/Textarea, `<input>` without
// inputClass, arbitrary values and retired classes when a token exists. A line is exempt when it, or
// the line above it, contains `design-ok:`. Run: pnpm design:check.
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
];

/** Each `<input` tag's start index and its text, up to the `>` that closes it. */
function inputTags(text) {
  const tags = [];
  let i = text.indexOf("<input");
  while (i !== -1) {
    let j = i + "<input".length;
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
    i = text.indexOf("<input", j + 1);
  }
  return tags;
}

/** Findings in one file: { line, rule, text }. `path` is repo-relative, forward slashes. */
export function checkFile(path, text) {
  const lines = text.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("design-ok:") || lines[i - 1]?.includes("design-ok:")) continue;
    for (const rule of rules)
      if (rule.test(line, { path })) out.push({ line: i + 1, rule: rule.name, text: line.trim() });
  }
  // An <input> tag may span lines: its text runs from `<input` to the `>` that closes it
  // (`=>` arrows inside the tag are skipped); the finding's line is the `<input` line.
  for (const m of inputTags(text)) {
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
    for (const { line, rule, text } of checkFile(f, readFileSync(f, "utf8"))) {
      console.error(`${f}:${line}  ${rule}  ${text}`);
      count++;
    }
  process.exit(count ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
