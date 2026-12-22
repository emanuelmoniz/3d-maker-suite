// Runs the checks CLAUDE.md asks for, chosen from the files changed since a base commit
// ("What to check depends on what the step changed"). The builder and the verifier run the same
// command, so a step's checks don't depend on either one remembering the rules.
//
//   pnpm check:changed                      working tree against HEAD
//   pnpm check:changed --base <ref>         everything since <ref>, committed or not
//   pnpm check:changed --step <N>           only the files of that PLAN.md step: its WIP commits (see
//                                           step.mjs) and the uncommitted changes
//   pnpm check:changed --e2e [spec ...]     also builds the web app and runs these e2e specs plus
//                                           every changed spec
//   pnpm check:changed --dry                prints the plan, runs nothing
//
// TEST_TIMEOUT passes through to Vitest and Playwright (CLAUDE.md timeout rules).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stepFiles } from "./step.mjs";

const CODE = /\.(ts|tsx|mts|mjs|js|jsx|json|css)$/;
const TESTABLE = /\.(ts|tsx|mts|mjs|js|jsx)$/;
const WIKI_TOOLING =
  /^(site\/|scripts\/(wiki-|docs-site|guide-)|\.github\/workflows\/.*(wiki|docs|pages))/;

/** Which checks the changed files (repo-relative, forward slashes) need. */
export function planChecks(files) {
  const inApp = (f) => /^(apps|packages)\//.test(f);
  const code = files.filter((f) => CODE.test(f) && !/^(wiki|\.claude)\//.test(f));
  const routeMap = files.includes("packages/core/src/wikiRoutes.ts");
  const wikiTooling = files.some((f) => WIKI_TOOLING.test(f));
  return {
    lint: code.length > 0,
    typecheck: code.length > 0,
    i18n: code.some(inApp),
    design: code.some((f) => f.startsWith("apps/web/src/")),
    wiki: routeMap || wikiTooling || files.some((f) => f.startsWith("wiki/") || f.endsWith(".md")),
    docsBuild: wikiTooling,
    related: files.filter((f) => TESTABLE.test(f) && !/^(e2e|wiki|site|\.claude)\//.test(f)),
    e2e: files.filter((f) => /^e2e\/.*\.e2e\.ts$/.test(f)),
  };
}

export function parseArgs(argv) {
  const opts = { base: "HEAD", step: null, e2e: null, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") continue;
    if (a === "--base") opts.base = argv[++i];
    else if (a === "--step") {
      opts.step = argv[++i];
      if (!opts.step || opts.step.startsWith("--")) throw new Error("--step needs a step number");
    } else if (a === "--dry") opts.dry = true;
    else if (a === "--e2e") {
      opts.e2e = [];
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) opts.e2e.push(argv[++i]);
    } else throw new Error(`Unknown argument: ${a}`);
  }
  if (!opts.base) throw new Error("--base needs a commit");
  if (opts.step && opts.base !== "HEAD") throw new Error("Use --base or --step, not both");
  return opts;
}

const lines = (s) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** Files changed since `base`: committed, staged, unstaged and untracked. */
export function changedFiles(base, cwd) {
  const git = (...a) => execFileSync("git", a, { cwd, encoding: "utf8" });
  git("rev-parse", "--verify", "--quiet", `${base}^{commit}`);
  return [
    ...new Set([
      ...lines(git("diff", "--name-only", base)),
      ...lines(git("ls-files", "--others", "--exclude-standard")),
    ]),
  ].sort();
}

function main() {
  // Vitest from a lowercase c: path loads React twice ("Invalid hook call"): run from C:.
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..").replace(/^[a-z]:/, (d) =>
    d.toUpperCase(),
  );
  const opts = parseArgs(process.argv.slice(2));
  const files = opts.step ? stepFiles(opts.step, root) : changedFiles(opts.base, root);
  const plan = planChecks(files);
  const related = plan.related.filter((f) => existsSync(resolve(root, f)));
  const specs = opts.e2e ? [...new Set([...opts.e2e, ...plan.e2e])] : [];

  const steps = [
    plan.lint && ["lint", ["lint"]],
    plan.typecheck && ["typecheck", ["typecheck"]],
    plan.i18n && ["i18n:check", ["i18n:check"]],
    plan.design && ["design:check", ["design:check"]],
    plan.wiki && ["wiki:check", ["wiki:check"]],
    related.length > 0 && [
      `vitest related (${related.length} files)`,
      ["exec", "vitest", "related", "--run", "--passWithNoTests", ...related],
    ],
    plan.docsBuild && ["docs:build", ["docs:build"]],
    specs.length > 0 && ["web build (for e2e)", ["--filter", "@3d-maker-suite/web", "build"]],
    specs.length > 0 && [`e2e (${specs.join(", ")})`, ["exec", "playwright", "test", ...specs]],
  ].filter(Boolean);

  console.log(
    `check:changed: ${files.length} files changed ${opts.step ? `by step ${opts.step}` : `since ${opts.base}`}`,
  );
  for (const f of files) console.log(`  ${f}`);
  if (!opts.e2e && plan.e2e.length)
    console.log(`Changed e2e specs (add --e2e to run them): ${plan.e2e.join(", ")}`);
  if (!steps.length) return console.log("Nothing to check.");
  console.log(`Checks: ${steps.map(([label]) => label).join(" · ")}`);
  if (opts.dry) return;

  const results = [];
  for (const [label, args] of steps) {
    console.log(`\n=== ${label}`);
    // Windows needs a shell for pnpm.cmd; one quoted command line keeps Node from warning (DEP0190).
    const r =
      process.platform === "win32"
        ? spawnSync(`pnpm ${args.map((a) => (/[\s"]/.test(a) ? `"${a}"` : a)).join(" ")}`, {
            cwd: root,
            stdio: "inherit",
            shell: true,
          })
        : spawnSync("pnpm", args, { cwd: root, stdio: "inherit" });
    results.push([label, r.status === 0]);
    // The e2e run needs the build it follows.
    if (label.startsWith("web build") && r.status !== 0) break;
  }
  console.log("\n=== check:changed summary");
  for (const [label, ok] of results) console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
  if (results.some(([, ok]) => !ok)) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
