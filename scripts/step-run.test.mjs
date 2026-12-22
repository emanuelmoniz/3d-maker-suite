import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsePlan } from "./step.mjs";
import {
  claudeArgs,
  claudeSpec,
  describeTool,
  expandIds,
  localSpec,
  needsOf,
  planRun,
  rightModel,
  runCommand,
  sessionEnv,
  sessionFor,
  stepsToRun,
} from "./step-run.mjs";

const line = (local, claude, verifier) =>
  `**Local builder:** ${local} · **Claude builder:** ${claude} · **Verifier:** ${verifier}`;
// [id, status, who, needs, closing]; an id starting with "Release" is a release heading.
const plan = (steps) =>
  steps
    .map(
      ([
        id,
        status = "todo",
        who = line("Qwen · high", "Sonnet · Medium", "Opus · High"),
        needs,
        closing,
      ]) =>
        id.startsWith("Release")
          ? `### ${id} - Docs\n**Status:** todo\n`
          : `### Step ${id} - Title ${id}\n**Status:** ${status}\n${who}\n${needs ? `**Needs:** ${needs}\n` : ""}${closing ? "**Closing step:** yes\n" : ""}**Scope:** x\n`,
    )
    .join("\n");

describe("the specs of a step's line", () => {
  it("reads Claude and local models with their effort, and none", () => {
    expect(claudeSpec("Sonnet · Medium (why)")).toEqual({
      model: "sonnet",
      effort: "medium",
      label: "Sonnet · Medium",
    });
    expect(claudeSpec("Claude · Opus · Xhigh").model).toBe("opus");
    expect(claudeSpec("none (the release checks)")).toBeNull();
    expect(localSpec("Qwen · xhigh")).toMatchObject({ name: "Qwen", effort: "xhigh" });
    expect(localSpec("none (rights)")).toBeNull();
  });

  it("refuses a model or effort claude doesn't know", () => {
    expect(() => claudeSpec("Gpt · High")).toThrow("Unknown Claude model");
    expect(() => claudeSpec("Sonnet · Hard")).toThrow("Unknown effort");
    expect(() => localSpec("Qwen")).toThrow("Unknown effort");
  });
});

describe("picking the steps", () => {
  const steps = parsePlan(
    plan([
      ["13", "todo"],
      ["14", "built"],
      ["14b", "todo", line("none (rights)", "Opus · High", "Opus · High")],
      ["15", "verified"],
    ]),
  );

  it("takes lists and ranges in PLAN.md's order", () => {
    expect(expandIds(["13,14", "14b"], steps)).toEqual(["13", "14", "14b"]);
    expect(expandIds(["13-14b"], steps)).toEqual(["13", "14", "14b"]);
    expect(expandIds(["14b", "13", "13"], steps)).toEqual(["14b", "13"]);
    expect(() => expandIds(["99"], steps)).toThrow("no step 99");
    expect(() => expandIds(["14b-13"], steps)).toThrow("comes after");
  });

  it("checks each Status against the stage before anything starts", () => {
    expect(stepsToRun("build", ["13", "14b"], steps).map((s) => s.id)).toEqual(["13", "14b"]);
    expect(() => stepsToRun("build", ["13", "14"], steps)).toThrow("step 14 is built");
    expect(() => stepsToRun("verify", ["13"], steps)).toThrow("step 13 is todo");
    expect(stepsToRun("pipeline", ["13", "14"], steps)).toHaveLength(2);
    expect(() => stepsToRun("pipeline", ["15"], steps)).toThrow("step 15 is verified");
    expect(() => stepsToRun("deploy", ["13"], steps)).toThrow("Unknown stage");
  });

  it("builds with Qwen, else with the Claude builder; verifies with the Verifier", () => {
    const [s13, s14, s14b] = steps;
    expect(sessionFor("build", s13)).toMatchObject({
      local: true,
      effort: "high",
      fallback: { model: "sonnet", effort: "medium" },
    });
    expect(sessionFor("build", s13, { claude: true })).toMatchObject({
      local: false,
      model: "sonnet",
      why: "--claude",
    });
    expect(sessionFor("build", s14b)).toMatchObject({ local: false, model: "opus" });
    expect(sessionFor("verify", s14)).toMatchObject({
      local: false,
      model: "opus",
      effort: "high",
    });
  });
});

describe("following a step's Needs", () => {
  const release = (extra = []) =>
    parsePlan(
      plan([
        ["18", "verified"],
        ["35", "verified"],
        ["36", "verified"],
        ["37", "verified"],
        ["38", "verified"],
        ["43", "todo"],
        ["41", "todo", undefined, "none (Step 38 also changes x)"],
        ["42", "todo"],
        ["40", "todo"],
        ["44", "todo"],
        [
          "39",
          "todo",
          undefined,
          "Steps 18, 35, 36, 37, 38, 40, 41, 42, 43 and 44 (the lists)",
          true,
        ],
        ["Release 6.7.0"],
        ...extra,
      ]),
    );
  const find = (steps, id) => steps.find((s) => s.kind === "Step" && s.id === id);

  it("reads the ids and ranges of a Needs line, skips an earlier plan's, and adds a closing step's", () => {
    const steps = release();
    const needs = (text) => needsOf({ id: "x", needs: text }, steps);
    expect(needs("Steps 18, 35, 36, 37, 38, 41 and 42")).toEqual([
      "18",
      "35",
      "36",
      "37",
      "38",
      "41",
      "42",
    ]);
    expect(needs("Step 36")).toEqual(["36"]);
    expect(needs("none")).toEqual([]);
    expect(needs("")).toEqual([]);
    expect(needs("Steps 35 to 38 and 41")).toEqual(["35", "36", "37", "38", "41"]);
    expect(needs("Step 7")).toEqual([]);
    // The closing step: its Needs line, and every step above it up to the previous release.
    expect(needsOf(find(steps, "39"), steps)).toEqual([
      "18",
      "35",
      "36",
      "37",
      "38",
      "43",
      "41",
      "42",
      "40",
      "44",
    ]);
    const two = parsePlan(
      plan([
        ["20", "todo"],
        ["Release 6.6.0"],
        ["21", "todo"],
        ["22", "todo", undefined, "none", true],
      ]),
    );
    expect(needsOf(find(two, "22"), two)).toEqual(["21"]);
  });

  it("puts each open need right before the step, its own needs first", () => {
    const steps = release();
    expect(planRun("pipeline", ["39"], steps)).toEqual({
      picked: ["43", "41", "42", "40", "44", "39"],
      added: ["43", "41", "42", "40", "44"],
    });
    expect(planRun("build", ["41", "39"], steps).picked).toEqual([
      "41",
      "43",
      "42",
      "40",
      "44",
      "39",
    ]);
    // A built need is met in a build run, not in a pipeline or a verify run.
    const built = parsePlan(
      plan([
        ["10", "built"],
        ["11", "todo", undefined, "Step 10"],
      ]),
    );
    expect(planRun("build", ["11"], built)).toEqual({ picked: ["11"], added: [] });
    expect(planRun("pipeline", ["11"], built)).toEqual({ picked: ["10", "11"], added: ["10"] });
    // What this run already finished is met.
    expect(planRun("pipeline", ["11"], built, ["10"]).picked).toEqual(["11"]);
  });

  it("throws before anything starts for a need the stage can't take, and for a cycle", () => {
    const verify = parsePlan(
      plan([
        ["42", "todo"],
        ["39", "built", undefined, "Step 42"],
      ]),
    );
    expect(() => planRun("verify", ["39"], verify)).toThrow(
      "Step 39 needs step 42, which is todo: run `pnpm step run pipeline 42,39`.",
    );
    const cycle = parsePlan(
      plan([
        ["41", "todo", undefined, "Step 39"],
        ["39", "todo", undefined, "Step 41"],
      ]),
    );
    expect(() => planRun("pipeline", ["39"], cycle)).toThrow("Steps 41 and 39 need each other.");
  });

  it("ignores an id in Needs that PLAN.md has no step for", () => {
    const steps = parsePlan(plan([["8", "todo", undefined, "Step 7"]]));
    expect(planRun("build", ["8"], steps)).toEqual({ picked: ["8"], added: [] });
  });
});

describe("a session", () => {
  it("passes the model and effort, refuses git push, and keeps the prompt last", () => {
    const args = claudeArgs("verify", "14", { local: false, model: "opus", effort: "high" });
    expect(args.slice(args.indexOf("--model"), args.indexOf("--model") + 4)).toEqual([
      "--model",
      "opus",
      "--effort",
      "high",
    ]);
    expect(args).toContain("Bash(git push *)");
    // --disallowedTools takes several values: a one-value option must come between it and the prompt.
    expect(args.slice(-3)).toEqual(["--name", "step 14 verify", "/verify-step 14"]);
    const local = claudeArgs("build", "13", { local: true, effort: "xhigh" });
    expect(local).not.toContain("--model");
    expect(local.at(-1)).toBe("/build-step 13");
  });

  it("gets the local profile's variables for Qwen, and loses them for Claude", () => {
    const local = {
      env: { ANTHROPIC_BASE_URL: "http://127.0.0.1:8080", ANTHROPIC_MODEL: "qwen-x" },
    };
    const base = { PATH: "p", CLAUDECODE: "1", ...local.env };
    expect(sessionEnv({ local: true }, { PATH: "p", CLAUDECODE: "1" }, local)).toEqual({
      PATH: "p",
      ...local.env,
    });
    expect(sessionEnv({ local: false }, base, local)).toEqual({ PATH: "p" });
    // No settings file, but a Qwen terminal: the local URL still goes.
    expect(sessionEnv({ local: false }, base, null)).toEqual({
      PATH: "p",
      ANTHROPIC_MODEL: "qwen-x",
    });
  });

  it("knows the right model from the session's first event", () => {
    const local = { env: { ANTHROPIC_MODEL: "qwen4-swift" } };
    expect(rightModel({ local: true }, "qwen4-swift", local)).toBe(true);
    expect(rightModel({ local: true }, "claude-sonnet-5-5", local)).toBe(false);
    expect(rightModel({ local: false, model: "sonnet" }, "claude-sonnet-5-5")).toBe(true);
    expect(rightModel({ local: false, model: "opus" }, "claude-sonnet-5-5")).toBe(false);
    expect(rightModel({ local: false, model: "sonnet" }, "qwen4-swift")).toBe(false);
  });

  it("prints one short line per tool call", () => {
    const root = resolve("/repo");
    expect(describeTool("Edit", { file_path: join(root, "apps", "a.tsx") }, root)).toBe(
      "Edit   apps/a.tsx",
    );
    expect(describeTool("Bash", { command: "pnpm test\nmore" })).toBe("Bash   pnpm test");
    expect(describeTool("mcp__claude-vscode__getDiagnostics", {})).toBe(
      "claude-vscode getDiagnostics",
    );
  });
});

// A fake claude: each call takes the next outcome of FAKE_OUTCOMES and does what that session would
// leave behind (Status, commits, the squash), then prints the stream-json events.
const FAKE = `
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const [, stage, id] = /^\\/(build|verify)-step (\\S+)$/.exec(args.at(-1));
const counter = process.env.FAKE_COUNTER;
const n = Number(readFileSync(counter, "utf8"));
writeFileSync(counter, String(n + 1));
const outcome = JSON.parse(process.env.FAKE_OUTCOMES)[n];
const model = process.env.FAKE_MODEL || (args.includes("--model") ? "claude-" + args[args.indexOf("--model") + 1] + "-5-5" : process.env.ANTHROPIC_MODEL);
const say = (e) => console.log(JSON.stringify(e));
say({ type: "system", subtype: "init", model, permissionMode: "auto" });
say({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "PLAN.md" } }] } });
const git = (...a) => execFileSync("git", a, { encoding: "utf8" });
const setStatus = (s) => writeFileSync("PLAN.md", readFileSync("PLAN.md", "utf8").replace(new RegExp("(### Step " + id + " - [^\\\\n]*\\\\n\\\\*\\\\*Status:\\\\*\\\\* )\\\\S+"), "$1" + s));
if (outcome !== "nothing") {
  setStatus(outcome);
  // FAKE_NEEDS = { after, into, needs }: the build of step "after" writes a Needs line into step "into".
  const edit = process.env.FAKE_NEEDS ? JSON.parse(process.env.FAKE_NEEDS) : null;
  if (edit && stage === "build" && edit.after === id) {
    const head = "### Step " + edit.into + " - Title " + edit.into + "\\n**Status:** todo\\n";
    writeFileSync("PLAN.md", readFileSync("PLAN.md", "utf8").replace(head, head + "**Needs:** " + edit.needs + "\\n"));
  }
  writeFileSync("work-" + id, String(n));
  git("add", "-A");
  const subject = outcome === "verified" ? "feat(x): step " + id : outcome === "rework" ? "wip(plan): step " + id + " - fix list round 1" : "wip(x): step " + id + " - t";
  git("commit", "-q", "-m", subject);
  if (outcome === "verified") (await import(process.env.STEP_MJS)).squashStep(id, process.cwd());
}
say({ type: "result", subtype: "success", is_error: false, num_turns: 2, result: outcome });
`;

// Git and node processes per test, slow to start on Windows.
describe("a run", { timeout: 30_000 }, () => {
  let dir;
  let logs;
  const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  const run = (argv, outcomes, env = {}) => {
    writeFileSync(join(dir, ".counter"), "0");
    vi.stubEnv("FAKE_OUTCOMES", JSON.stringify(outcomes));
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    return runCommand(argv, dir);
  };
  const printed = () => logs.map((a) => a.join(" ")).join("\n");

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "step-run-"));
    git("init", "-q", "-b", "dev");
    git("config", "user.name", "T");
    git("config", "user.email", "t@example.com");
    git("config", "core.autocrlf", "false");
    git("config", "commit.gpgsign", "false");
    writeFileSync(join(dir, ".gitignore"), "/logs/\n.counter\n.qwen.json\n");
    writeFileSync(
      join(dir, "PLAN.md"),
      plan([
        ["10", "todo"],
        ["11", "todo"],
        ["12", "todo", line("none (rights)", "Opus · High", "Sonnet · Medium")],
      ]),
    );
    git("add", "-A");
    git("commit", "-q", "-m", "init");
    const fake = join(dir, ".fake-claude.mjs");
    writeFileSync(fake, FAKE);
    git("add", "-A");
    git("commit", "-q", "-m", "fake");
    vi.stubEnv("STEP_RUN_CLAUDE", fake);
    vi.stubEnv("FAKE_COUNTER", join(dir, ".counter"));
    vi.stubEnv("STEP_MJS", pathToFileURL(resolve("scripts/step.mjs")).href);
    // Nothing listens on port 9: Qwen isn't running.
    const settings = join(dir, ".qwen.json");
    writeFileSync(settings, JSON.stringify({ env: { ANTHROPIC_BASE_URL: "http://127.0.0.1:9" } }));
    vi.stubEnv("STEP_LOCAL_SETTINGS", settings);
    logs = [];
    vi.spyOn(console, "log").mockImplementation((...a) => logs.push(a));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const status = (id) =>
    parsePlan(readFileSync(join(dir, "PLAN.md"), "utf8")).find((s) => s.id === id).status;

  it("builds the steps one after the other with Claude when asked, and stops at one that doesn't end built", async () => {
    const result = await run(["build", "10,11,12", "--claude"], ["built", "nothing", "built"]);
    expect(result.state).toBe("failed");
    expect(result.done.map((d) => [d.id, d.outcome])).toEqual([
      ["10", "built"],
      ["11", "failed"],
    ]);
    expect(printed()).toContain("Stopped at step 11: step 11 is todo, not built");
    expect(printed()).toContain("Not started: 12.");
    expect(printed()).toContain("── Step 10 · build · Claude Sonnet · Medium");
    expect(printed()).toContain("Read   PLAN.md");
    expect(status("12")).toBe("todo");
    const state = JSON.parse(readFileSync(join(dir, "logs", "steps", "run.json"), "utf8"));
    expect(state).toMatchObject({ state: "failed", ids: ["10", "11", "12"] });
  });

  it("stops before a local build when Qwen isn't answering and nobody can be asked", async () => {
    const result = await run(["build", "10"], ["built"]);
    expect(result.state).toBe("failed");
    expect(printed()).toContain("Qwen isn't answering at http://127.0.0.1:9/health");
    expect(printed()).toContain("run again with --claude");
    expect(status("10")).toBe("todo");
  });

  it("builds a step whose Local builder is none with Claude, without asking", async () => {
    const result = await run(["build", "12"], ["built"]);
    expect(result.state).toBe("done");
    expect(printed()).toContain("── Step 12 · build · Claude Opus · High");
  });

  it("runs a pipeline through a rework round to one verified commit", async () => {
    const result = await run(
      ["pipeline", "10", "--claude"],
      ["built", "rework", "built", "verified"],
    );
    expect(result.state).toBe("done");
    expect(result.done.map((d) => `${d.stage} ${d.outcome}`)).toEqual([
      "build built",
      "verify rework",
      "build built",
      "verify verified",
    ]);
    expect(git("log", "--format=%s", "-1")).toBe("feat(x): step 10");
    expect(git("log", "--format=%s")).not.toContain("wip(");
  });

  it("stops a verify run at a rework: later steps may stand on it", async () => {
    await run(["build", "10,11", "--claude"], ["built", "built"]);
    const result = await run(["verify", "10,11"], ["rework"]);
    expect(result.state).toBe("failed");
    expect(printed()).toContain("it went back to rework");
    expect(printed()).toContain("Not started: 11.");
  });

  it("stops a session that starts on another model", async () => {
    const result = await run(["build", "12"], ["built"], { FAKE_MODEL: "qwen4-swift" });
    expect(result.state).toBe("failed");
    expect(printed()).toContain("it started on qwen4-swift, not Opus · High");
  });

  it("prints each step's command on a dry run, and starts nothing", async () => {
    await run(["pipeline", "10,12", "--dry-run"], []);
    const out = printed();
    expect(out).toContain("Qwen isn't answering");
    expect(out).toContain("Step 10 · build · local Qwen · high");
    expect(out).toContain("else Claude Sonnet · Medium");
    expect(out).toContain("--model opus --effort high");
    expect(out).toContain('"/verify-step 12"');
    expect(readFileSync(join(dir, ".counter"), "utf8")).toBe("0");
  });

  const writePlan = (steps) => {
    writeFileSync(join(dir, "PLAN.md"), plan(steps));
    git("add", "-A");
    git("commit", "-q", "-m", "plan");
  };

  it("builds a step's open Needs first", async () => {
    writePlan([
      ["10", "todo"],
      ["11", "todo", undefined, "Step 10"],
    ]);
    const result = await run(["build", "11", "--claude"], ["built", "built"]);
    expect(result.state).toBe("done");
    expect(result.done.map((d) => d.id)).toEqual(["10", "11"]);
    expect(printed()).toContain("Added to the run: 10 (step 11 needs them).");
  });

  it("runs the Needs a step gained while the run was going, before that step", async () => {
    writePlan([
      ["10", "todo"],
      ["10b", "todo"],
      ["11", "todo"],
    ]);
    const result = await run(["build", "10,11", "--claude"], ["built", "built", "built"], {
      FAKE_NEEDS: JSON.stringify({ after: "10", into: "11", needs: "Step 10b" }),
    });
    expect(result.state).toBe("done");
    expect(result.done.map((d) => d.id)).toEqual(["10", "10b", "11"]);
    expect(printed()).toContain("Step 11 now needs 10b (PLAN.md changed): running them first.");
    const state = JSON.parse(readFileSync(join(dir, "logs", "steps", "run.json"), "utf8"));
    expect(state.ids).toEqual(["10", "10b", "11"]);
  });

  it("stops before a verify run starts when a need is still todo", async () => {
    writePlan([
      ["10", "todo"],
      ["11", "built", undefined, "Step 10"],
    ]);
    await expect(run(["verify", "11"], [])).rejects.toThrow("Step 11 needs step 10, which is todo");
  });

  it("lists the added needs on a dry run", async () => {
    writePlan([
      ["10", "todo"],
      ["11", "todo", undefined, "Step 10"],
    ]);
    await run(["pipeline", "11", "--dry-run"], []);
    const out = printed();
    expect(out).toContain("Added to the run: 10 (step 11 needs them).");
    expect(out).toContain("Step 10 · build");
    expect(readFileSync(join(dir, ".counter"), "utf8")).toBe("0");
  });

  it("refuses to start on a dirty tree", async () => {
    writeFileSync(join(dir, "loose"), "");
    await expect(run(["build", "10", "--claude"], ["built"])).rejects.toThrow(
      "Uncommitted changes",
    );
  });
});
