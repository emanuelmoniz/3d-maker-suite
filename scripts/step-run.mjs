// Builds or verifies PLAN.md steps one after the other, each in a fresh headless Claude Code session
// (`claude -p`), so no session carries one step's context into the next. Every step runs with the
// model and effort its line names: the Local builder (Qwen) on the local server when it answers, else
// the Claude builder after asking; the Verifier always on Claude. Nothing here calls a model itself.
//
//   pnpm step run build 13,14,14b        /build-step for each, in that order
//   pnpm step run verify 13-14b          /verify-step for each step from 13 to 14b in PLAN.md
//   pnpm step run pipeline 13,14         per step: build, verify, and build again while it's rework
//   pnpm step run ... --dry-run          prints each step's command, runs nothing
//   pnpm step run ... --claude           builds with the Claude builder even when Qwen answers
//   pnpm step run ... --permission-mode <mode>   default auto
//   pnpm step run --status               what a run (in another terminal) is doing now
//
// The chain stops at the first step that doesn't end as expected (built after a build; verified, or
// rework, after a verify; a clean tree after both), because later steps may stand on it. Each run is
// logged in full to logs/steps/<step>-<stage>-<time>.jsonl and keeps its session (`claude --resume`).
// The local server's settings: STEP_LOCAL_SETTINGS, default C:/llama/claude-qwen/settings.json (the
// "Qwen local" profile's file, the one C:\llama\claude-qwen.ps1 reads).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { createInterface } from "node:readline";
import { parsePlan, shortWho, stepCommits } from "./step.mjs";

const MODELS = ["opus", "sonnet", "haiku", "fable"];
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
const PERMISSION_MODES = ["auto", "acceptEdits", "bypassPermissions", "manual", "dontAsk"];
/** What a headless step may never do, whatever its permission mode. */
const DENIED = ["Bash(git push *)", "PowerShell(git push *)"];
const STAGES = {
  build: { skill: "build-step", from: ["todo", "rework"], ends: ["built"] },
  verify: { skill: "verify-step", from: ["built"], ends: ["verified", "rework"] },
};
const MODES = {
  build: ["todo", "rework"],
  verify: ["built"],
  pipeline: ["todo", "rework", "built"],
};

const isNone = (who = "") => /^(none\b|-|)$/i.test(shortWho(who));

/** "Sonnet · Medium (why)" → { model: "sonnet", effort: "medium", label }; null for "none". */
export function claudeSpec(who = "") {
  if (isNone(who)) return null;
  const label = shortWho(who).replace(/^Claude · /, "");
  const [model = "", effort = ""] = label.split(" · ").map((p) => p.toLowerCase());
  if (!MODELS.includes(model)) throw new Error(`Unknown Claude model in "${who}".`);
  if (!EFFORTS.includes(effort)) throw new Error(`Unknown effort in "${who}".`);
  return { model, effort, label };
}

/** "Qwen · high" → { name: "Qwen", effort: "high", label }; null for "none (why)". */
export function localSpec(who = "") {
  if (isNone(who)) return null;
  const label = shortWho(who);
  const [name, effort = ""] = label.split(" · ");
  if (!EFFORTS.includes(effort.toLowerCase())) throw new Error(`Unknown effort in "${who}".`);
  return { name, effort: effort.toLowerCase(), label };
}

/** "13,14 14b" or "13-14b" (every step from 13 to 14b, in PLAN.md's order) → ["13", "14", "14b"]. */
export function expandIds(tokens, steps) {
  const order = steps.filter((s) => s.kind === "Step").map((s) => s.id);
  const known = (id) => {
    if (!order.includes(id)) throw new Error(`PLAN.md has no step ${id}.`);
    return order.indexOf(id);
  };
  const ids = [];
  for (const token of tokens.flatMap((t) => t.split(/[,\s]+/)).filter(Boolean)) {
    const range = /^([^-]+)-([^-]+)$/.exec(token);
    if (!range) ids.push(order[known(token)]);
    else {
      const [a, b] = [known(range[1]), known(range[2])];
      if (a > b) throw new Error(`${token}: step ${range[1]} comes after step ${range[2]}.`);
      ids.push(...order.slice(a, b + 1));
    }
  }
  if (!ids.length) throw new Error("Name the steps, e.g. `13,14,14b` or `13-14b`.");
  return [...new Set(ids)];
}

/** The steps of a run, checked against their Status before anything starts. */
export function stepsToRun(mode, ids, steps) {
  if (!MODES[mode]) throw new Error(`Unknown stage "${mode}": build, verify or pipeline.`);
  const picked = ids.map((id) => steps.find((s) => s.kind === "Step" && s.id === id));
  const wrong = picked.filter((s) => !MODES[mode].includes(s.status));
  if (wrong.length)
    throw new Error(
      `To ${mode}, a step must be ${MODES[mode].join(" or ")}: ${wrong
        .map((s) => `step ${s.id} is ${s.status || "without a Status"}`)
        .join(", ")}.`,
    );
  for (const s of picked) {
    if (mode !== "verify" && !localSpec(s.local) && !claudeSpec(s.claude))
      throw new Error(`Step ${s.id} names no builder.`);
    if (mode !== "build" && !claudeSpec(s.verifier))
      throw new Error(`Step ${s.id} has no Verifier: it can't be verified by a run.`);
  }
  return picked;
}

/**
 * The ids of the Steps `step` stands on, in PLAN.md's order, from its **Needs** line ("Steps 18, 35 to 38
 * and 41"; "none" → none; an id PLAN.md has no step for is an earlier plan's and is skipped). A closing
 * step also stands on every Step above it up to the previous `### Release`.
 */
export function needsOf(step, steps) {
  const order = steps.filter((s) => s.kind === "Step").map((s) => s.id);
  const wanted = new Set();
  const text = step.needs ?? "";
  if (text && !/^none\b/i.test(text)) {
    for (const m of text.matchAll(/(\d+[a-z]?)(?:\s+to\s+(\d+[a-z]?))?/g)) {
      const [a, b] = [order.indexOf(m[1]), m[2] ? order.indexOf(m[2]) : -1];
      if (m[2] && a >= 0 && b >= a) for (const id of order.slice(a, b + 1)) wanted.add(id);
      else {
        if (a >= 0) wanted.add(m[1]);
        if (b >= 0) wanted.add(m[2]);
      }
    }
  }
  if (step.closing) {
    const at = steps.findIndex((s) => s.kind === "Step" && s.id === step.id);
    for (let i = at - 1; i >= 0 && steps[i].kind !== "Release"; i--)
      if (steps[i].kind === "Step") wanted.add(steps[i].id);
  }
  wanted.delete(step.id);
  return order.filter((id) => wanted.has(id));
}

/**
 * The run for `ids`: each step's open Needs go in right before it, their own first. A need is met when
 * it is verified, built (in a `build` run) or in `done` (finished earlier in this run). One a mode
 * can't take, or a cycle, throws before anything starts. → { picked, added } (ids).
 */
export function planRun(mode, ids, steps, done = []) {
  if (!MODES[mode]) throw new Error(`Unknown stage "${mode}": build, verify or pipeline.`);
  const byId = new Map(steps.filter((s) => s.kind === "Step").map((s) => [s.id, s]));
  const picked = [];
  const added = [];
  const visiting = [];
  const met = (s) =>
    s.status === "verified" || (mode === "build" && s.status === "built") || done.includes(s.id);
  const visit = (step) => {
    visiting.push(step.id);
    for (const id of needsOf(step, steps)) {
      const need = byId.get(id);
      if (picked.includes(id) || done.includes(id)) continue;
      if (visiting.includes(id)) throw new Error(`Steps ${step.id} and ${id} need each other.`);
      if (met(need)) continue;
      if (!MODES[mode].includes(need.status))
        throw new Error(
          `Step ${step.id} needs step ${id}, which is ${need.status || "without a Status"}: run \`pnpm step run pipeline ${id},${step.id}\`.`,
        );
      if (!ids.includes(id)) added.push(id);
      visit(need);
    }
    visiting.pop();
    if (!picked.includes(step.id)) picked.push(step.id);
  };
  for (const id of ids) {
    const step = byId.get(id);
    if (!step) throw new Error(`PLAN.md has no step ${id}.`);
    if (!picked.includes(id)) visit(step);
  }
  return { picked, added };
}

/** The engine, model and effort of one session. `local` false means Claude. */
export function sessionFor(stage, step, { claude = false } = {}) {
  if (stage === "verify") return { local: false, ...claudeSpec(step.verifier) };
  const local = localSpec(step.local);
  const remote = claudeSpec(step.claude);
  if (local && !claude) return { local: true, ...local, fallback: remote };
  if (!remote) throw new Error(`Step ${step.id} names no Claude builder.`);
  return { local: false, ...remote, why: local ? "--claude" : "no local builder" };
}

/** The `claude` arguments of one session; the prompt comes last, after a one-value option. */
export function claudeArgs(stage, id, session, permissionMode = "auto") {
  return [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--permission-mode",
    permissionMode,
    "--permission-prompts",
    "none",
    ...(session.local ? [] : ["--model", session.model]),
    "--effort",
    session.effort,
    "--disallowedTools",
    ...DENIED,
    "--name",
    `step ${id} ${stage}`,
    `/${STAGES[stage].skill} ${id}`,
  ];
}

/** The local server's environment (the "Qwen local" profile), or null when its file is missing. */
export function localEnv(
  file = process.env.STEP_LOCAL_SETTINGS || "C:/llama/claude-qwen/settings.json",
) {
  if (!existsSync(file)) return null;
  return { file, env: JSON.parse(readFileSync(file, "utf8")).env ?? {} };
}

/**
 * The child's environment: the local profile's variables for Qwen; for Claude the same variables
 * taken out, so a run started from a Qwen terminal still reaches Claude. Never a nested session.
 */
export function sessionEnv(session, base, local) {
  const env = { ...base };
  delete env.CLAUDECODE;
  if (session.local) return { ...env, ...local.env };
  for (const key of Object.keys(local?.env ?? {})) delete env[key];
  if (/\/\/(127\.0\.0\.1|localhost)\b/.test(env.ANTHROPIC_BASE_URL ?? "")) {
    delete env.ANTHROPIC_BASE_URL;
    delete env.ANTHROPIC_AUTH_TOKEN;
  }
  return env;
}

/** Whether the local server answers: { up, url, reason }. */
export async function localUp(local) {
  if (!local) return { up: false, reason: "the local profile's settings file is missing" };
  const base = (local.env.ANTHROPIC_BASE_URL ?? "http://127.0.0.1:8080").replace(/\/$/, "");
  const url = `${base}/health`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && (body.status ?? "ok") === "ok") return { up: true, url };
    return { up: false, url, reason: `it answers ${res.status} ${body.status ?? ""}`.trim() };
  } catch {
    return { up: false, url, reason: "nothing answers" };
  }
}

/** Whether the session's model is the one asked for (the init event names it). */
export function rightModel(session, model = "", local) {
  if (session.local) return model === local?.env.ANTHROPIC_MODEL || /qwen/i.test(model);
  return !/qwen/i.test(model) && model.toLowerCase().includes(session.model);
}

const clip = (text, n = 110) => {
  const line = String(text ?? "").split(/\r?\n/)[0];
  return line.length > n ? `${line.slice(0, n - 1)}…` : line;
};

/** One progress line for a tool call: "Edit   apps/web/src/x.tsx". */
export function describeTool(name, input = {}, root = process.cwd()) {
  const path = (p) => (p && isAbsolute(p) ? relative(root, p).replaceAll("\\", "/") : p);
  const detail = {
    Read: () => path(input.file_path),
    Edit: () => path(input.file_path),
    Write: () => path(input.file_path),
    NotebookEdit: () => path(input.notebook_path),
    Bash: () => clip(input.command),
    PowerShell: () => clip(input.command),
    Grep: () => `${input.pattern}${input.path ? ` in ${path(input.path)}` : ""}`,
    Glob: () => input.pattern,
    Skill: () => input.skill,
    Agent: () => input.description,
    Task: () => input.description,
  }[name];
  const short = name.startsWith("mcp__") ? name.split("__").slice(1).join(" ") : name;
  return `${short.padEnd(6)} ${clip(detail?.() ?? "", 100)}`.trimEnd();
}

const hhmm = (d = new Date()) => d.toTimeString().slice(0, 5);
const minutes = (ms) => `${Math.max(1, Math.round(ms / 60000))} min`;
const quote = (a) => (/[\s"*()]/.test(a) ? `"${a}"` : a);

function runState(cwd) {
  const dir = join(cwd, "logs", "steps");
  const file = join(dir, "run.json");
  return {
    dir,
    file,
    read: () => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null),
    write: (state) => {
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
    },
  };
}

function showStatus(cwd) {
  const s = runState(cwd).read();
  if (!s)
    return console.log("No run yet: `pnpm step run build|verify|pipeline <steps>` starts one.");
  let alive = false;
  try {
    process.kill(s.pid, 0);
    alive = true;
  } catch {}
  const state = s.state === "running" && !alive ? "stopped (its process is gone)" : s.state;
  console.log(
    `Run:  ${s.mode} ${s.ids.join(", ")} · started ${s.startedAt.slice(11, 16)} · ${state}`,
  );
  if (s.current && s.state === "running") {
    const c = s.current;
    const ago = c.lastAt
      ? ` (${Math.round((Date.now() - Date.parse(c.lastAt)) / 1000)} s ago)`
      : "";
    console.log(
      `Now:  step ${c.id} · ${c.stage} · ${c.who} · ${minutes(Date.now() - Date.parse(c.startedAt))}`,
    );
    if (c.last) console.log(`Last: ${c.last}${ago}`);
    console.log(`Log:  ${c.log}`);
  }
  for (const d of s.done) console.log(`Done: step ${d.id} ${d.stage} → ${d.outcome} (${d.time})`);
  const left = s.ids.filter((id) => !s.done.some((d) => d.id === id && d.final));
  if (s.state === "running" && left.length) console.log(`Left: ${left.join(", ")}`);
  if (s.message) console.log(s.message);
}

function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done) => {
    // Ctrl+C at the question means no.
    rl.on("SIGINT", () => {
      rl.close();
      done("n");
    });
    rl.question(question, (answer) => {
      rl.close();
      done(answer.trim().toLowerCase());
    });
  });
}

function stopTree(child) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === "win32")
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill("SIGTERM");
}

/** One headless session, with its progress printed as it goes. Resolves to its result event. */
function runSession({ cwd, stage, id, session, local, permissionMode, state, status }) {
  const args = claudeArgs(stage, id, session, permissionMode);
  const env = sessionEnv(session, process.env, local);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
  const log = join(state.dir, `${id}-${stage}-${stamp}.jsonl`);
  mkdirSync(state.dir, { recursive: true });
  const out = createWriteStream(log);
  const who = `${session.local ? "local" : "Claude"} ${session.label}`;
  const startedAt = new Date();
  console.log(`\n── Step ${id} · ${stage} · ${who} · ${hhmm(startedAt)} ──`);
  status.current = {
    id,
    stage,
    who,
    startedAt: startedAt.toISOString(),
    log: relative(cwd, log).replaceAll("\\", "/"),
  };
  state.write(status);

  return new Promise((done) => {
    // STEP_RUN_CLAUDE: a node script that stands in for claude (the tests).
    const fake = process.env.STEP_RUN_CLAUDE;
    const [bin, binArgs] = fake ? [process.execPath, [fake, ...args]] : ["claude", args];
    const child = spawn(bin, binArgs, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    runSession.child = child;
    let result = null;
    let wrongModel = null;
    createInterface({ input: child.stdout }).on("line", (line) => {
      out.write(`${line}\n`);
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        return;
      }
      if (e.type === "system" && e.subtype === "init") {
        console.log(`   model ${e.model} · permissions ${e.permissionMode}`);
        if (!rightModel(session, e.model, local)) {
          wrongModel = e.model;
          stopTree(child);
        }
      } else if (e.type === "assistant") {
        for (const c of e.message?.content ?? []) {
          if (c.type === "tool_use") {
            const text = describeTool(c.name, c.input, cwd);
            console.log(`   ${text}`);
            Object.assign(status.current, { last: text, lastAt: new Date().toISOString() });
            state.write(status);
          } else if (c.type === "text" && c.text.trim()) console.log(`   · ${clip(c.text.trim())}`);
        }
      } else if (e.type === "user" && Array.isArray(e.message?.content)) {
        for (const c of e.message.content)
          if (c.type === "tool_result" && c.is_error) {
            const text = Array.isArray(c.content)
              ? c.content.map((p) => p.text ?? "").join(" ")
              : c.content;
            console.log(`          ✗ ${clip(text, 100)}`);
          }
      } else if (e.type === "result") result = e;
    });
    createInterface({ input: child.stderr }).on("line", (line) => {
      out.write(`${JSON.stringify({ type: "stderr", line })}\n`);
      if (line.trim()) console.log(`   ! ${clip(line)}`);
    });
    child.on("error", (err) => {
      out.end();
      done({ error: `couldn't start claude: ${err.message}` });
    });
    child.on("close", (code) => {
      out.end();
      runSession.child = null;
      const time = minutes(Date.now() - startedAt);
      if (wrongModel)
        return done({ time, error: `it started on ${wrongModel}, not ${session.label}: stopped` });
      if (!result) return done({ time, error: `claude ended (code ${code}) without a result` });
      if (result.result)
        for (const l of result.result.trim().split(/\r?\n/)) console.log(`   │ ${l}`);
      const cost =
        !session.local && result.total_cost_usd
          ? ` · ≈ $${result.total_cost_usd.toFixed(2)} at API prices`
          : "";
      console.log(`   ${result.num_turns ?? "?"} turns · ${time}${cost}`);
      done({ time, result });
    });
  });
}

/** Checks the tree and the step's Status after a session: null when it ended as expected. */
function checkAfter(cwd, stage, id, run) {
  if (run.error) return run.error;
  if (run.result.is_error || run.result.subtype !== "success")
    return `the session ended with ${run.result.subtype}${run.result.terminal_reason ? ` (${run.result.terminal_reason})` : ""}`;
  const git = (...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
  const status = parsePlan(readFileSync(join(cwd, "PLAN.md"), "utf8")).find(
    (s) => s.kind === "Step" && s.id === id,
  )?.status;
  if (!STAGES[stage].ends.includes(status))
    return `step ${id} is ${status}, not ${STAGES[stage].ends.join(" or ")}: the session stopped early (read its last lines above)`;
  if (git("status", "--porcelain")) return "it left uncommitted changes";
  if (status === "verified" && stepCommits(id, cwd).length)
    return `step ${id} is verified but its WIP commits aren't squashed (\`pnpm step ${id} --squash\`)`;
  return null;
}

const statusOf = (cwd, id) =>
  parsePlan(readFileSync(join(cwd, "PLAN.md"), "utf8")).find(
    (s) => s.kind === "Step" && s.id === id,
  );

function parseArgs(argv) {
  const opts = { dryRun: false, claude: false, permissionMode: "auto", status: false, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--claude") opts.claude = true;
    else if (a === "--status") opts.status = true;
    else if (a === "--permission-mode") opts.permissionMode = argv[++i];
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}.`);
    else opts.rest.push(a);
  }
  if (!PERMISSION_MODES.includes(opts.permissionMode))
    throw new Error(`--permission-mode: one of ${PERMISSION_MODES.join(", ")}.`);
  return opts;
}

/** The stages one step goes through in a run (a pipeline adds rebuilds while it's rework). */
const firstStages = (mode, step) =>
  mode === "pipeline" ? [...(step.status === "built" ? [] : ["build"]), "verify"] : [mode];

export async function runCommand(argv, cwd) {
  const opts = parseArgs(argv);
  if (opts.status) return showStatus(cwd);
  const [mode, ...tokens] = opts.rest;
  const steps = parsePlan(readFileSync(join(cwd, "PLAN.md"), "utf8"));
  const plan = planRun(mode, expandIds(tokens, steps), steps);
  const picked = stepsToRun(mode, plan.picked, steps);
  const local = localEnv();
  // One line per step that pulled others in (a need pulled in by an added step is said by that one).
  const told = new Set();
  for (const s of picked) {
    const pulled = plan.added.filter((id) => !told.has(id) && needsOf(s, steps).includes(id));
    if (!pulled.length) continue;
    for (const id of pulled) told.add(id);
    console.log(`Added to the run: ${pulled.join(", ")} (step ${s.id} needs them).`);
  }
  const usesLocal = picked.some(
    (s) => mode !== "verify" && !opts.claude && sessionFor("build", s).local,
  );
  const health = usesLocal ? await localUp(local) : null;

  if (opts.dryRun) {
    console.log("Dry run: nothing starts.");
    if (health)
      console.log(
        health.up
          ? `Qwen answers at ${health.url}.`
          : `Qwen isn't answering (${health.reason}): each local build would ask to use its Claude builder.`,
      );
    for (const step of picked)
      for (const stage of firstStages(mode, step)) {
        const session = sessionFor(stage, step, opts);
        const where = session.local
          ? `local ${session.label} (env of ${local?.file ?? "the missing local settings file"}; else Claude ${session.fallback?.label ?? "- none, it would stop"})`
          : `Claude ${session.label}${session.why ? ` (${session.why})` : ""}`;
        console.log(`\nStep ${step.id} · ${stage} · ${where}`);
        console.log(
          `  claude ${claudeArgs(stage, step.id, session, opts.permissionMode).map(quote).join(" ")}`,
        );
      }
    if (mode === "pipeline")
      console.log(
        "\nA step that comes back rework is built and verified again (at most 3 verify rounds).",
      );
    return;
  }

  const git = (...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
  if (git("branch", "--show-current") !== "dev")
    throw new Error("Not on dev: switch to dev first.");
  if (git("status", "--porcelain"))
    throw new Error("Uncommitted changes: commit or stash them first.");
  const state = runState(cwd);
  const old = state.read();
  if (old?.state === "running") {
    try {
      process.kill(old.pid, 0);
      throw new Error(`A run is still going (pid ${old.pid}): see \`pnpm step run --status\`.`);
    } catch (e) {
      if (e.message.startsWith("A run")) throw e;
    }
  }
  const status = {
    pid: process.pid,
    mode,
    ids: picked.map((s) => s.id),
    startedAt: new Date().toISOString(),
    state: "running",
    current: null,
    done: [],
  };
  state.write(status);
  const onCtrlC = () => {
    stopTree(runSession.child);
    finish(
      "stopped",
      "Stopped with Ctrl+C. The step that was running may have left changes: check `git status`.",
    );
    process.exit(130);
  };
  /** Ends the run; resolves runCommand to { state, done }. */
  const finish = (stateName, message) => {
    process.off("SIGINT", onCtrlC);
    Object.assign(status, { state: stateName, message, current: null });
    state.write(status);
    console.log(`\n${message}`);
    for (const d of status.done)
      console.log(`  step ${d.id} ${d.stage} → ${d.outcome} (${d.time})`);
    return { state: stateName, done: status.done };
  };
  process.once("SIGINT", onCtrlC);

  let alwaysClaude = opts.claude;
  // The queue is read again from PLAN.md before each step: a step's Needs added during the run go first.
  let queue = picked.map((s) => s.id);
  const finished = [];
  while (queue.length) {
    const id = queue[0];
    const stopped = (why) =>
      finish(
        "failed",
        `Stopped at step ${id}: ${why}.${queue.length > 1 ? ` Not started: ${queue.slice(1).join(", ")}.` : ""}`,
      );
    const fresh = parsePlan(readFileSync(join(cwd, "PLAN.md"), "utf8"));
    let again;
    try {
      again = planRun(mode, [id], fresh, finished);
    } catch (e) {
      return stopped(e.message.replace(/\.$/, ""));
    }
    if (again.picked.length > 1) {
      console.log(
        `\nStep ${id} now needs ${again.added.join(", ")} (PLAN.md changed): running them first.`,
      );
      queue = [...again.picked, ...queue.slice(1).filter((q) => !again.picked.includes(q))];
      status.ids = [...finished, ...queue];
      state.write(status);
      continue;
    }
    const step = fresh.find((s) => s.kind === "Step" && s.id === id);
    let rounds = 0;
    let stage = firstStages(mode, step)[0];
    while (stage) {
      let session = sessionFor(stage, step, { claude: alwaysClaude });
      if (session.local) {
        const up = await localUp(local);
        if (!up.up) {
          const fallback = session.fallback;
          const msg = `Qwen isn't answering${up.url ? ` at ${up.url}` : ""} (${up.reason}).`;
          if (!fallback) return stopped(`${msg} The step names no Claude builder`);
          if (!process.stdin.isTTY)
            return stopped(`${msg} Start Qwen, or run again with --claude to build with Claude`);
          console.log(`\n${msg}`);
          const answer = await ask(
            `Build step ${step.id} with Claude (${fallback.label}) instead? [y] yes · [a] yes, and every later build of this run · [n] no, stop: `,
          );
          if (answer === "a") alwaysClaude = true;
          if (answer !== "y" && answer !== "a")
            return stopped("Qwen isn't answering, and you chose not to use Claude");
          session = { local: false, ...fallback, why: "Qwen isn't answering" };
        }
      }
      const run = await runSession({
        cwd,
        stage,
        id: step.id,
        session,
        local,
        permissionMode: opts.permissionMode,
        state,
        status,
      });
      const problem = checkAfter(cwd, stage, step.id, run);
      const now = statusOf(cwd, step.id)?.status;
      status.done.push({
        id: step.id,
        stage,
        outcome: problem ? "failed" : now,
        time: run.time ?? "-",
      });
      state.write(status);
      if (problem) return stopped(problem);
      if (stage === "build") stage = mode === "pipeline" ? "verify" : null;
      else if (now === "verified") stage = null;
      else if (mode !== "pipeline")
        return stopped(
          `it went back to rework; its Fix list waits for \`pnpm step run build ${step.id}\` (later steps may stand on it)`,
        );
      else if (++rounds >= 3) return stopped("still rework after 3 verify rounds");
      else stage = "build";
    }
    status.done.at(-1).final = true;
    state.write(status);
    finished.push(id);
    queue = queue.slice(1);
  }
  return finish("done", `Done: ${finished.join(", ")}.`);
}
