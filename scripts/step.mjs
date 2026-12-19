// Finds and squashes the commits of one PLAN.md step, so several steps can be built one after the
// other and verified later, also when a step's commits aren't next to each other (a rework).
// A step's commits are the unpushed ones named "wip(<scope>): step N - ...".
//
//   pnpm step                 the open steps and what to run next in each profile
//   pnpm step --table         rewrites the Summary table of PLAN.md from the steps below it
//   pnpm step <N>             the step's WIP commits, oldest first
//   pnpm step <N> --squash    folds them into HEAD, the verifier's final commit, whose message stays.
//                             Other steps' commits are kept. The files on disk never change.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WIP = /^wip\([^)]*\): step (\S+) - /;

const gitIn =
  (cwd) =>
  (args, opts = {}) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 1 << 28,
      stdio: ["pipe", "pipe", "pipe"],
      ...opts,
    }).trim();

/** The steps and releases of PLAN.md, in order. */
export function parsePlan(text) {
  const steps = [];
  for (const line of text.split(/\r?\n/)) {
    const head = /^### (Step|Release) (\S+)(?: - (.*))?$/.exec(line);
    if (head) {
      steps.push({ kind: head[1], id: head[2], title: head[3] ?? "", status: "", builder: "" });
      continue;
    }
    const step = steps.at(-1);
    if (!step) continue;
    const status = /^\*\*Status:\*\* (\S+)/.exec(line);
    if (status) step.status = status[1];
    const who = /^\*\*Builder:\*\* (.*?) · \*\*Verifier:\*\* (.*)$/.exec(line);
    if (who) Object.assign(step, { builder: who[1], verifier: who[2] });
  }
  return steps;
}

const TABLE = /(<!-- steps:start[^>]*-->\r?\n)[\s\S]*?(<!-- steps:end -->)/;

/** "Claude · Haiku · Low" → ["Claude · Haiku", "Low"]; a note in brackets is left out. */
function modelAndEffort(who = "") {
  const parts = who.replace(/\s*\(.*$/, "").split(" · ");
  const effort = parts.length > 1 ? parts.pop() : "-";
  return [parts.join(" · ") || "-", effort];
}

/** The Summary table, newest first: every step and release, then the steps of "Done before". */
export function planTable(text) {
  const before = /^## Done before[^\n]*\n([\s\S]*?)(?=^## )/m.exec(text)?.[1] ?? "";
  const done = [...before.matchAll(/^(\d+)\. (.*?)(?: \([^()]*\))?\r?$/gm)].map((m) => ({
    id: m[1],
    title: m[2],
    status: "verified",
  }));
  const rows = [...done, ...parsePlan(text)].map((s) => [
    s.kind === "Release" ? `Release ${s.id}` : s.id,
    (s.title || "-").replaceAll("|", "\\|"),
    s.status === "verified" ? "✅ verified" : s.status,
    ...modelAndEffort(s.builder),
    ...modelAndEffort(s.verifier),
  ]);
  return [
    ["Step", "Title", "Status", "Builder", "Effort", "Verifier", "Effort"],
    Array(7).fill("---"),
    ...rows.reverse(),
  ]
    .map((cells) => `| ${cells.join(" | ")} |\n`)
    .join("");
}

/** PLAN.md with an up-to-date Summary table (unchanged when it has no table markers). */
export function refreshTable(text) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return text.replace(
    TABLE,
    (_, start, end) => `${start}\n${planTable(text)}\n`.replace(/\r?\n/g, eol) + end,
  );
}

const emptyTable = (text) => text.replace(TABLE, (_, start, end) => start + end);

/** The unpushed commits on HEAD, oldest first. `step` is the step a WIP commit names. */
export function unpushedCommits(cwd) {
  const git = gitIn(cwd);
  const hasRemote =
    spawnSync("git", ["rev-parse", "--verify", "--quiet", "origin/dev"], { cwd }).status === 0;
  const out = git([
    "log",
    "--reverse",
    "--topo-order",
    "--format=%H%x09%P%x09%s",
    hasRemote ? "origin/dev..HEAD" : "HEAD",
  ]);
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, parents, ...subject] = line.split("\t");
      const text = subject.join("\t");
      return { hash, parents: parents.split(" "), subject: text, step: WIP.exec(text)?.[1] };
    });
}

export const stepCommits = (id, cwd) => unpushedCommits(cwd).filter((c) => c.step === id);

/** Files the step's commits touch, plus the uncommitted ones. */
export function stepFiles(id, cwd) {
  const git = gitIn(cwd);
  const names = [
    git(["diff", "--name-only", "HEAD"]),
    git(["ls-files", "--others", "--exclude-standard"]),
    ...stepCommits(id, cwd).map((c) =>
      git(["diff-tree", "-r", "--no-commit-id", "--name-only", c.hash]),
    ),
  ];
  return [...new Set(names.flatMap((n) => n.split("\n")).filter(Boolean))].sort();
}

/** Writes `tree` as a commit with the message and author of `from`. */
function commitLike(git, from, tree, parent, message) {
  const [name, email, date] = git(["log", "-1", "--format=%an%n%ae%n%aI", from]).split("\n");
  return git(["commit-tree", tree, "-p", parent, "-F", "-"], {
    input: message ?? git(["log", "-1", "--format=%B", from]),
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_AUTHOR_DATE: date,
    },
  });
}

/** The tree with its PLAN.md passed through `change`. */
function changePlan(cwd, tree, change) {
  const raw = (args, input) =>
    execFileSync("git", args, { cwd, encoding: "utf8", input, maxBuffer: 1 << 28 });
  const entry = raw(["ls-tree", tree, "PLAN.md"]).trim();
  if (!entry) return tree;
  const text = raw(["cat-file", "blob", entry.split(/\s+/)[2]]);
  const next = change(text);
  if (next === text) return tree;
  const blob = raw(["hash-object", "-w", "--stdin"], next).trim();
  const entries = raw(["ls-tree", tree]).replace(
    /^(\d+ blob )\w+(\tPLAN\.md)$/m,
    (_, mode, name) => mode + blob + name,
  );
  return raw(["mktree"], entries).trim();
}

/**
 * Replays groups of commits on `base`, one commit per group. Null when they conflict. The Summary
 * table would always conflict (neighbouring rows), so it's left out of the merges and written again.
 */
function replay(git, cwd, base, groups) {
  const bare = (commit) => changePlan(cwd, git(["rev-parse", `${commit}^{tree}`]), emptyTable);
  let parent = base;
  let tree = bare(base);
  for (const { commits, from } of groups) {
    for (const c of commits) {
      const merged = spawnSync(
        "git",
        ["merge-tree", "--write-tree", `--merge-base=${bare(c.parents[0])}`, tree, bare(c.hash)],
        { cwd, encoding: "utf8" },
      );
      if (merged.status !== 0) return null;
      tree = merged.stdout.split("\n")[0].trim();
    }
    parent = commitLike(git, from.hash, changePlan(cwd, tree, refreshTable), parent);
  }
  return parent;
}

/**
 * Folds the step's WIP commits and HEAD (the verifier's final commit) into one commit with HEAD's
 * message. Works on git objects only: the new history always ends in the very same files.
 * `parts` is 1, or more when the step's commits can't be moved past another step's.
 */
export function squashStep(id, cwd) {
  const git = gitIn(cwd);
  if (git(["status", "--porcelain"])) throw new Error("Uncommitted changes: commit them first.");
  const all = unpushedCommits(cwd);
  const first = all.findIndex((c) => c.step === id);
  if (first < 0) throw new Error(`No unpushed WIP commit of step ${id}.`);
  const head = all.at(-1);
  if (/^(wip|chore\(plan\))/.test(head.subject))
    throw new Error("HEAD must be the step's final commit, with the step's Commit line.");
  const text = git(["show", "HEAD:PLAN.md"]);
  if (refreshTable(text) !== text)
    throw new Error("PLAN.md's Summary table is old: run `pnpm step --table`, then amend HEAD.");
  if (parsePlan(text).find((s) => s.kind === "Step" && s.id === id)?.status !== "verified")
    throw new Error(`Step ${id} isn't "verified" in HEAD's PLAN.md.`);

  const range = all.slice(first);
  if (range.some((c) => c.parents.length !== 1 || !c.parents[0]))
    throw new Error("A merge commit (or the first commit of the repo) is in the way.");
  const base = range[0].parents[0];
  const mine = (c) => c.step === id || c === head;
  const group = { commits: range.filter(mine), from: head };
  const others = range.filter((c) => !mine(c)).map((c) => ({ commits: [c], from: c }));

  const tree = git(["rev-parse", "HEAD^{tree}"]);
  let parts = 1;
  let tip = null;
  // The step in its own place, else on top of the others.
  for (const order of [
    [group, ...others],
    [...others, group],
  ]) {
    tip = replay(git, cwd, base, order);
    if (tip && git(["rev-parse", `${tip}^{tree}`]) === tree) break;
    tip = null;
  }
  if (!tip) {
    // Neither order works: one commit per run of neighbours, each keeping the files it had.
    const runs = [];
    for (const c of range) {
      if (mine(c) && runs.at(-1)?.mine) runs.at(-1).last = c;
      else runs.push({ mine: mine(c), last: c });
    }
    const total = runs.filter((r) => r.mine).length;
    parts = 0;
    tip = base;
    for (const run of runs) {
      const part = run.mine ? ++parts : 0;
      const message = part && part < total ? `${head.subject} (part ${part})` : undefined;
      const from = run.mine ? head.hash : run.last.hash;
      tip = commitLike(git, from, git(["rev-parse", `${run.last.hash}^{tree}`]), tip, message);
    }
  }
  git(["update-ref", "-m", `step ${id}: squash`, "HEAD", tip, head.hash]);
  return { before: head.hash, parts };
}

function writeTable(cwd) {
  const file = resolve(cwd, "PLAN.md");
  const text = readFileSync(file, "utf8");
  if (!TABLE.test(text)) throw new Error("PLAN.md has no steps:start / steps:end markers.");
  const next = refreshTable(text);
  if (next !== text) writeFileSync(file, next);
  console.log(next === text ? "The Summary table was up to date." : "Summary table updated.");
}

function overview(cwd) {
  const text = readFileSync(resolve(cwd, "PLAN.md"), "utf8");
  if (refreshTable(text) !== text)
    console.log("PLAN.md's Summary table is old: run `pnpm step --table`.\n");
  const open = parsePlan(text).filter((s) => s.status !== "verified");
  for (const s of open)
    console.log(
      `${s.status.padEnd(7)} ${s.kind} ${s.id}${s.title && ` - ${s.title}`}\n        Builder ${s.builder} · Verifier ${s.verifier}`,
    );
  const steps = open.filter((s) => s.kind === "Step");
  const list = (label, command, some, who) =>
    console.log(
      `${label} ${some.map((s) => `/${command} ${s.id} (${s[who]})`).join("  →  ") || "nothing"}`,
    );
  console.log("");
  const toBuild = steps.filter((s) => s.status === "todo" || s.status === "rework");
  list("Build: ", "build-step", toBuild, "builder");
  list(
    "Verify:",
    "verify-step",
    steps.filter((s) => s.status === "built"),
    "verifier",
  );
}

function main() {
  const cwd = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const [id, flag, ...rest] = process.argv.slice(2);
  if (id === "--table" && !flag) return writeTable(cwd);
  if (rest.length || (flag && flag !== "--squash") || id?.startsWith("-"))
    throw new Error("Usage: pnpm step [--table | <N> [--squash]]");
  if (!id) return overview(cwd);
  if (!flag) {
    const commits = stepCommits(id, cwd);
    for (const c of commits) console.log(`${c.hash.slice(0, 10)} ${c.subject}`);
    if (!commits.length) console.log(`No unpushed WIP commit of step ${id}.`);
    return;
  }
  const { before, parts } = squashStep(id, cwd);
  console.log(
    parts === 1
      ? `Step ${id} is one commit.`
      : `Step ${id} is ${parts} commits: another step changed the same lines in between.`,
  );
  console.log(`Undo: git reset --soft ${before}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    main();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
