// Finds and squashes the commits of one PLAN.md step, so several steps can be built one after the
// other and verified later, also when a step's commits aren't next to each other (a rework).
// A step's commits are the unpushed ones named "wip(<scope>): step N - ...".
//
//   pnpm step                 the open steps and what to run next in each profile
//   pnpm step --table         rewrites the Summary table of PLAN.md from the steps below it
//   pnpm step <N>             the step's WIP commits, oldest first
//   pnpm step <N> --squash    folds them into HEAD, the verifier's final commit, whose message stays.
//                             Other steps' commits are kept. The files on disk never change.
//   pnpm step --wip-last      puts the WIP commits on top of the verified ones, onto origin/dev, and
//                             names the last verified commit: a release is cut from there.
//   pnpm step run ...         builds or verifies several steps one after the other, each in a fresh
//                             headless session with its own model and effort (scripts/step-run.mjs).
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The scope may hold one pair of brackets: a builder sometimes writes the Commit line's type in it,
// as in "wip(test(lists)): step 18 - ...".
const WIP = /^wip\((?:[^()]|\([^()]*\))*\): step (\S+) - /;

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

/**
 * The Claude builder of a step written before steps named both builders, from its Qwen level:
 * the same defaults /plan-step uses (.claude/skills/plan-step/SKILL.md, "Decide").
 */
export const CLAUDE_FOR_LOCAL = {
  low: "Haiku · Low",
  medium: "Sonnet · Low",
  high: "Sonnet · Medium",
  xhigh: "Sonnet · High",
};

/** An old `**Builder:**` value as a local and a Claude builder. */
function oldBuilders(builder) {
  if (!/^Qwen\b/.test(builder)) return { local: "none", claude: builder.replace(/^Claude · /, "") };
  const effort = modelAndEffort(builder)[1].toLowerCase();
  return { local: builder, claude: CLAUDE_FOR_LOCAL[effort] ?? CLAUDE_FOR_LOCAL.high };
}

/**
 * The steps and releases of PLAN.md, in order. `local` is the local model's builder ("Qwen · high",
 * or "none (why)"), `claude` the Claude builder ("Sonnet · Medium"), `verifier` the verifier.
 */
export function parsePlan(text) {
  const steps = [];
  for (const line of text.split(/\r?\n/)) {
    const head = /^### (Step|Release) (\S+)(?: - (.*))?$/.exec(line);
    if (head) {
      steps.push({
        kind: head[1],
        id: head[2],
        title: head[3] ?? "",
        status: "",
        local: "",
        claude: "",
        verifier: "",
        needs: "",
        closing: false,
      });
      continue;
    }
    const step = steps.at(-1);
    if (!step) continue;
    const status = /^\*\*Status:\*\* (\S+)/.exec(line);
    if (status) step.status = status[1];
    const needs = /^\*\*Needs:\*\* ?(.*)$/.exec(line);
    if (needs) step.needs = needs[1].split(" (")[0].trim();
    if (/^\*\*Closing step:\*\* yes/.test(line)) step.closing = true;
    const both =
      /^\*\*Local builder:\*\* (.*?) · \*\*Claude builder:\*\* (.*?) · \*\*Verifier:\*\* (.*)$/.exec(
        line,
      );
    if (both) Object.assign(step, { local: both[1], claude: both[2], verifier: both[3] });
    // Steps written before both builders were named (still read: their WIP commits change the
    // line above, so rewriting this one would keep `--squash` from making one commit).
    const old = /^\*\*Builder:\*\* (.*?) · \*\*Verifier:\*\* (.*)$/.exec(line);
    if (old) Object.assign(step, oldBuilders(old[1]), { verifier: old[2] });
  }
  return steps;
}

const TABLE = /(<!-- steps:start[^>]*-->\r?\n)[\s\S]*?(<!-- steps:end -->)/;

/** "Claude · Haiku · Low" → ["Claude · Haiku", "Low"]; a note in brackets is left out. */
export function modelAndEffort(who = "") {
  const parts = who.replace(/\s*\(.*$/, "").split(" · ");
  const effort = parts.length > 1 ? parts.pop() : "-";
  return [parts.join(" · ") || "-", effort];
}

/** "Sonnet · Medium (why)" → "Sonnet · Medium"; "none (why)" → "none". */
export const shortWho = (who) =>
  modelAndEffort(who)
    .filter((p) => p !== "-")
    .join(" · ") || "-";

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
    ...modelAndEffort(s.local),
    ...modelAndEffort(s.claude),
    ...modelAndEffort(s.verifier),
  ]);
  return [
    [
      "Step",
      "Title",
      "Status",
      "Local builder",
      "Effort",
      "Claude builder",
      "Effort",
      "Verifier",
      "Effort",
    ],
    Array(9).fill("---"),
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

/** The changed line ranges from blob `a` to blob `b`: `at` and `n` in a's lines, `add` b's lines. */
function lineChanges(git, a, b, lines) {
  const out = git(["diff", "--no-color", "--no-ext-diff", "-U0", a, b]);
  return [...out.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => {
    const [n, start, count] = [Number(m[2] ?? 1), Number(m[3]), Number(m[4] ?? 1)];
    return {
      at: n ? Number(m[1]) - 1 : Number(m[1]),
      n,
      add: count ? lines.slice(start - 1, start - 1 + count) : [],
    };
  });
}

/**
 * A three-way merge of one text file that lets both sides change neighbouring lines (git calls
 * that a conflict) but not the same ones. Null when they do, or when a side is missing or binary.
 */
function mergeLines(git, cwd, base, ours, theirs) {
  // Not `git`, which trims: the last newline counts.
  const text = (blob) =>
    execFileSync("git", ["cat-file", "blob", blob], { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
  const [b, o, t] = [base, ours, theirs].map(text);
  if ([b, o, t].some((s) => s.includes("\0"))) return null;
  const changes = [
    ...lineChanges(git, base, ours, o.split("\n")),
    ...lineChanges(git, base, theirs, t.split("\n")),
  ].sort((x, y) => x.at - y.at || x.n - y.n);
  let end = -1;
  for (const [i, c] of changes.entries()) {
    const p = changes[i - 1];
    // Same lines, a line added inside another range, or two adds at the same place.
    if (c.at < end || (p && c.at === p.at && !c.n && !p.n)) return null;
    end = Math.max(end, c.at + c.n);
  }
  const lines = b.split("\n");
  const merged = [];
  let next = 0;
  for (const c of changes) {
    merged.push(...lines.slice(next, c.at), ...c.add);
    next = c.at + c.n;
  }
  merged.push(...lines.slice(next));
  return merged.join("\n");
}

/**
 * The merge of `theirs` into `tree` from `base` (all trees), with the files git called conflicts
 * merged by mergeLines, or null. `conflicted` is merge-tree's tree, with markers in those files.
 */
function mergeLoose(git, cwd, { base, tree, theirs, conflicted, files }) {
  const blob = (t, path) =>
    spawnSync("git", ["rev-parse", "--verify", "--quiet", `${t}:${path}`], {
      cwd,
      encoding: "utf8",
    }).stdout.trim();
  const fixes = [];
  for (const path of files) {
    const sides = [base, tree, theirs].map((t) => blob(t, path));
    if (sides.some((s) => !s)) return null;
    const text = mergeLines(git, cwd, ...sides);
    if (text === null) return null;
    const mode = git(["ls-tree", conflicted, "--", path]).split(/\s+/)[0];
    fixes.push(`${mode},${git(["hash-object", "-w", "--stdin"], { input: text })},${path}`);
  }
  const index = join(tmpdir(), `step-index-${process.pid}-${Date.now()}`);
  const env = { ...process.env, GIT_INDEX_FILE: index };
  try {
    git(["read-tree", conflicted], { env });
    for (const fix of fixes) git(["update-index", "--cacheinfo", fix], { env });
    return git(["write-tree"], { env });
  } finally {
    rmSync(index, { force: true });
  }
}

/**
 * Replays groups of commits on `base`, one commit per group. `tip` is null when they conflict, and
 * `failed` is the commit that didn't apply, `files` the files it clashed on. The Summary table would
 * always conflict (neighbouring rows), so it's left out of the merges and written again. With
 * `loose`, a commit that conflicts is merged line by line (mergeLoose); `loose` lists
 * those commits and their files.
 */
function replay(git, cwd, base, groups, { loose } = {}) {
  const bare = (commit) => changePlan(cwd, git(["rev-parse", `${commit}^{tree}`]), emptyTable);
  let parent = base;
  let tree = bare(base);
  for (const { commits, from } of groups) {
    for (const c of commits) {
      const merged = spawnSync(
        "git",
        [
          "merge-tree",
          "--write-tree",
          "--name-only",
          `--merge-base=${bare(c.parents[0])}`,
          tree,
          bare(c.hash),
        ],
        { cwd, encoding: "utf8" },
      );
      if (merged.status === 0) {
        tree = merged.stdout.split("\n")[0].trim();
        continue;
      }
      const [conflicted, ...names] = merged.stdout.split(/\r?\n\r?\n/)[0].split(/\r?\n/);
      const files = [...new Set(names)];
      const patched =
        loose &&
        mergeLoose(git, cwd, {
          base: bare(c.parents[0]),
          tree,
          theirs: bare(c.hash),
          conflicted: conflicted.trim(),
          files,
        });
      if (!patched) return { tip: null, failed: c, files };
      loose.push({ commit: c, files });
      tree = patched;
    }
    parent = commitLike(git, from.hash, changePlan(cwd, tree, refreshTable), parent);
  }
  return { tip: parent, failed: null };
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
    tip = replay(git, cwd, base, order).tip;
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

/**
 * Puts the unpushed WIP commits on top of the other unpushed commits, so a release can be cut from
 * the verified work alone (`base`, the last commit that isn't WIP). Replayed onto origin/dev: before
 * a release the files stay the same; after one (origin/dev is then the release commit, which HEAD
 * doesn't hold) the WIP commits move onto it and the files take in the release's changes. `loose`
 * lists the commits that only merged line by line (see mergeLoose): check those files.
 */
export function wipLast(cwd) {
  const git = gitIn(cwd);
  if (git(["status", "--porcelain"])) throw new Error("Uncommitted changes: commit them first.");
  if (spawnSync("git", ["rev-parse", "--verify", "--quiet", "origin/dev"], { cwd }).status !== 0)
    throw new Error("No origin/dev: run `git fetch origin dev` first.");
  const before = git(["rev-parse", "HEAD"]);
  const onto = git(["rev-parse", "origin/dev"]);
  const all = unpushedCommits(cwd);
  if (all.some((c) => c.parents.length !== 1))
    throw new Error("A merge commit is in the way: move the WIP commits by hand.");
  const wips = all.filter((c) => c.step);
  const rest = all.filter((c) => !c.step);
  const behind =
    spawnSync("git", ["merge-base", "--is-ancestor", onto, before], { cwd }).status !== 0;
  const firstWip = all.findIndex((c) => c.step);
  const loose = [];
  const steps = [...new Set(wips.map((c) => c.step))];
  const result = (base, moved) => ({ base, before, moved, steps, loose });
  if (!behind && (firstWip < 0 || all.slice(firstWip).every((c) => c.step)))
    return result(firstWip > 0 ? all[firstWip - 1].hash : firstWip < 0 ? before : onto, 0);
  const text = git(["show", "HEAD:PLAN.md"]);
  if (refreshTable(text) !== text)
    throw new Error("PLAN.md's Summary table is old: run `pnpm step --table`, then commit it.");

  const one = (c) => ({ commits: [c], from: c });
  const stop = ({ failed: c, files }) =>
    new Error(
      `${c.hash.slice(0, 10)} ${c.subject} doesn't apply without the WIP commits under it ` +
        `(it changes the same lines of ${files.join(", ")}).`,
    );
  const verified = replay(git, cwd, onto, rest.map(one), { loose });
  if (!verified.tip) throw stop(verified);
  const top = replay(git, cwd, verified.tip, wips.map(one), { loose });
  if (!top.tip) throw stop(top);
  if (!behind && git(["rev-parse", `${top.tip}^{tree}`]) !== git(["rev-parse", "HEAD^{tree}"]))
    throw new Error("Moving the WIP commits would change the files: move them by hand.");
  // Before a release the files don't change; after one, `--keep` brings in the release's files.
  git(["reset", "--keep", top.tip]);
  return result(verified.tip, wips.length);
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
      `${s.status.padEnd(7)} ${s.kind} ${s.id}${s.title && ` - ${s.title}`}\n        Local ${shortWho(s.local)} · Claude ${shortWho(s.claude)} · Verifier ${shortWho(s.verifier)}`,
    );
  const all = parsePlan(text);
  const warnings = [];
  for (const [at, closing] of all.entries()) {
    if (closing.kind !== "Step" || !closing.closing || closing.status === "verified") continue;
    for (const s of all.slice(at + 1)) {
      if (s.kind === "Release") break;
      if (s.kind === "Step" && s.status !== "verified")
        warnings.push(
          `⚠ Step ${s.id} comes after the closing step ${closing.id}: move it above, and add it to ${closing.id}'s Needs.`,
        );
    }
  }
  if (warnings.length) console.log(`\n${warnings.join("\n")}`);
  const steps = open.filter((s) => s.kind === "Step");
  const builders = (s) =>
    shortWho(s.local) === "none"
      ? `Claude ${shortWho(s.claude)}`
      : `${shortWho(s.local)}, or Claude ${shortWho(s.claude)}`;
  const list = (label, command, some, who) =>
    console.log(
      `${label} ${some.map((s) => `/${command} ${s.id} (${who(s)})`).join("  →  ") || "nothing"}`,
    );
  console.log("");
  const toBuild = steps.filter((s) => s.status === "todo" || s.status === "rework");
  const toVerify = steps.filter((s) => s.status === "built");
  list("Build: ", "build-step", toBuild, builders);
  list("Verify:", "verify-step", toVerify, (s) => shortWho(s.verifier));
  const ids = (some) => some.map((s) => s.id).join(",");
  if (toBuild.length || toVerify.length) console.log("");
  if (toBuild.length) console.log(`Run:    pnpm step run build ${ids(toBuild)}`);
  if (toVerify.length) console.log(`        pnpm step run verify ${ids(toVerify)}`);
}

const USAGE = `Usage: pnpm step [--table | --wip-last | <N> [--squash]]
       pnpm step run <build|verify|pipeline> <N,N,...|N-M> [--dry-run] [--claude] [--permission-mode <mode>]
       pnpm step run --status`;

async function main() {
  const cwd = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const [id, flag, ...rest] = process.argv.slice(2);
  if (id === "run") {
    const { runCommand } = await import("./step-run.mjs");
    const run = await runCommand(process.argv.slice(3), cwd);
    if (run && run.state !== "done") process.exitCode = 1;
    return;
  }
  if (id === "--table" && !flag) return writeTable(cwd);
  if (id === "--wip-last" && !flag) {
    const { base, before, moved, steps, loose } = wipLast(cwd);
    const subject = gitIn(cwd)(["log", "-1", "--format=%h %s", base]);
    console.log(
      moved
        ? `Moved ${moved} WIP commits (steps ${steps.join(", ")}) to the top.`
        : `The WIP commits are already on top${steps.length ? ` (steps ${steps.join(", ")})` : ""}.`,
    );
    console.log(`Verified work ends at: ${subject}`);
    for (const { commit, files } of loose)
      console.log(`Check: ${commit.subject} was merged line by line, in ${files.join(", ")}`);
    if (moved) console.log(`Undo: git reset --keep ${before}`);
    return;
  }
  if (rest.length || (flag && flag !== "--squash") || id?.startsWith("-")) throw new Error(USAGE);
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
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
