import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parsePlan, refreshTable, squashStep, stepCommits, stepFiles, wipLast } from "./step.mjs";

const plan = (status) =>
  Object.entries(status)
    .map(
      ([id, s]) =>
        `### Step ${id} - Title ${id}\n**Status:** ${s}\n**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium\n**Scope:** x\n**Handoff:** -\n`,
    )
    .join("\n");

describe("parsePlan", () => {
  it("reads steps and releases with their status, both builders and the verifier", () => {
    const text = `${plan({ 10: "built", "10b": "todo" })}\n### Release 1.0.0-alpha.1\n**Status:** todo\n`;
    expect(parsePlan(text)).toMatchObject([
      { kind: "Step", id: "10", title: "Title 10", status: "built", local: "Qwen · high" },
      {
        kind: "Step",
        id: "10b",
        status: "todo",
        claude: "Sonnet · Medium",
        verifier: "Sonnet · Medium",
      },
      { kind: "Release", id: "1.0.0-alpha.1", status: "todo" },
    ]);
  });

  it("reads Needs (the text before ' (') and whether the step is a closing one", () => {
    const text = `### Step 1 - A
**Status:** todo
**Needs:** Steps 18, 35 to 38 and 41 (Step 38 also changes x)
### Step 2 - B
**Status:** todo
**Needs:** none
**Closing step:** yes (6.7.0's last step)
### Step 3 - C
**Status:** todo
`;
    expect(parsePlan(text).map(({ needs, closing }) => ({ needs, closing }))).toEqual([
      { needs: "Steps 18, 35 to 38 and 41", closing: false },
      { needs: "none", closing: true },
      { needs: "", closing: false },
    ]);
  });

  it("reads the older Builder line: Qwen with its default Claude builder, or Claude alone", () => {
    const text = `### Step 1 - A
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
### Step 2 - B
**Builder:** Claude · Opus · High (rights) · **Verifier:** Opus · High
### Step 3 - C
**Builder:** Qwen · low · **Verifier:** Sonnet · Medium
`;
    expect(parsePlan(text).map(({ local, claude }) => ({ local, claude }))).toEqual([
      { local: "Qwen · xhigh", claude: "Sonnet · High" },
      { local: "none", claude: "Opus · High (rights)" },
      { local: "Qwen · low", claude: "Haiku · Low" },
    ]);
  });
});

const withTable = (status) =>
  refreshTable(`## Summary\n<!-- steps:start -->\n<!-- steps:end -->\n\n${plan(status)}`);

describe("refreshTable", () => {
  it("lists steps, releases and earlier steps, newest first, with model and effort apart", () => {
    const text = `<!-- steps:start -->\nold\n<!-- steps:end -->
## Done before the flow
1. First thing (\`abc\`, \`def\`)
## Steps
### Step 10 - A | B
**Status:** built
**Builder:** Qwen · high · **Verifier:** Opus · High
### Step 11 - New
**Status:** todo
**Local builder:** none (rights) · **Claude builder:** Opus · High · **Verifier:** Opus · High
### Release 1.0.0-alpha.1
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks)
`;
    const out = refreshTable(text);
    expect(
      out
        .split("\n")
        .filter((l) => l.startsWith("| "))
        .slice(2),
    ).toEqual([
      "| Release 1.0.0-alpha.1 | - | ✅ verified | none | - | Haiku | Low | none | - |",
      "| 11 | New | todo | none | - | Opus | High | Opus | High |",
      "| 10 | A \\| B | built | Qwen | high | Sonnet | Medium | Opus | High |",
      "| 1 | First thing | ✅ verified | - | - | - | - | - | - |",
    ]);
    expect(out).not.toContain("old");
    expect(refreshTable(out)).toBe(out);
  });

  it("leaves a plan without the markers alone", () => {
    expect(refreshTable(plan({ 10: "todo" }))).toBe(plan({ 10: "todo" }));
  });
});

// Dozens of git processes per test, slow to start on Windows.
describe("a step's commits", { timeout: 30_000 }, () => {
  let dir;
  const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  const commit = (message, files) => {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    git("add", "-A");
    git("commit", "-q", "-m", message);
  };
  const subjects = () => git("log", "--reverse", "--format=%s", "origin/dev..HEAD").split("\n");
  const squash = (id) => {
    const tree = git("rev-parse", "HEAD^{tree}");
    const result = squashStep(id, dir);
    expect(git("rev-parse", "HEAD^{tree}")).toBe(tree);
    expect(git("status", "--porcelain")).toBe("");
    return result;
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "step-"));
    git("init", "-q", "-b", "dev");
    git("config", "user.name", "T");
    git("config", "user.email", "t@example.com");
    git("config", "core.autocrlf", "false");
    git("config", "commit.gpgsign", "false");
    commit("init", { "PLAN.md": plan({ 10: "todo", "10b": "todo", 11: "todo" }), base: "0\n" });
    git("update-ref", "refs/remotes/origin/dev", "HEAD");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("tells 10 from 10b, and adds the uncommitted files", () => {
    commit("wip(web): step 10 - A", { a: "1\n" });
    commit("wip(web): step 10b - B", { b: "1\n" });
    writeFileSync(join(dir, "new"), "");
    expect(stepCommits("10", dir).map((c) => c.subject)).toEqual(["wip(web): step 10 - A"]);
    expect(stepFiles("10", dir)).toEqual(["a", "new"]);
  });

  it("finds a WIP commit whose scope holds brackets", () => {
    commit("wip(test(web)): step 10 - A", { a: "1\n" });
    expect(stepCommits("10", dir).map((c) => c.subject)).toEqual(["wip(test(web)): step 10 - A"]);
  });

  it("squashes steps built back to back, in order, with their fixes", () => {
    commit("wip(web): step 10 - A", {
      a: "1\n",
      "PLAN.md": plan({ 10: "built", "10b": "todo", 11: "todo" }),
    });
    commit("wip(web): step 10b - B", {
      b: "1\n",
      "PLAN.md": plan({ 10: "built", "10b": "built", 11: "todo" }),
    });
    commit("feat(web): a", {
      a: "2\n",
      "PLAN.md": plan({ 10: "verified", "10b": "built", 11: "todo" }),
    });
    expect(squash("10").parts).toBe(1);
    expect(subjects()).toEqual(["feat(web): a", "wip(web): step 10b - B"]);
    expect(git("show", "HEAD~1:a")).toBe("2");

    commit("feat(web): b", {
      b: "2\n",
      "PLAN.md": plan({ 10: "verified", "10b": "verified", 11: "todo" }),
    });
    expect(squash("10b").parts).toBe(1);
    expect(subjects()).toEqual(["feat(web): a", "feat(web): b"]);
  });

  it("squashes past other steps' rows in the Summary table, and refuses an old table", () => {
    commit("chore(plan): table", { "PLAN.md": withTable({ 10: "todo", 11: "todo" }) });
    commit("wip(web): step 10 - A", {
      a: "1\n",
      "PLAN.md": withTable({ 10: "built", 11: "todo" }),
    });
    commit("wip(web): step 11 - C", {
      c: "1\n",
      "PLAN.md": withTable({ 10: "built", 11: "built" }),
    });
    const last = withTable({ 10: "verified", 11: "built" });
    commit("feat(web): a", { "PLAN.md": last.replace("✅ verified", "built") });
    expect(() => squashStep("10", dir)).toThrow("Summary table is old");
    writeFileSync(join(dir, "PLAN.md"), last);
    git("commit", "-q", "-a", "--amend", "--no-edit");
    expect(squash("10").parts).toBe(1);
    expect(subjects()).toEqual(["chore(plan): table", "feat(web): a", "wip(web): step 11 - C"]);
    expect(`${git("show", "HEAD~1:PLAN.md")}\n`).toBe(withTable({ 10: "verified", 11: "todo" }));
  });

  it("squashes a step reworked after a later one was verified", () => {
    commit("wip(web): step 10 - A", { a: "1\n" });
    commit("feat(web): b", { b: "1\n" });
    commit("wip(plan): step 10 - fix list round 1", { note: "1\n" });
    commit("wip(web): step 10 - A", { a: "2\n" });
    commit("feat(web): a", { "PLAN.md": plan({ 10: "verified", "10b": "verified", 11: "todo" }) });
    expect(squash("10").parts).toBe(1);
    expect(subjects()).toEqual(["feat(web): a", "feat(web): b"]);
  });

  it("goes on top when its fix needs a later step's lines", () => {
    commit("wip(web): step 10 - A", { a: "1\n" });
    commit("wip(web): step 11 - C", { c: "1\n" });
    commit("feat(web): a", {
      c: "2\n",
      "PLAN.md": plan({ 10: "verified", "10b": "todo", 11: "built" }),
    });
    expect(squash("10").parts).toBe(1);
    expect(subjects()).toEqual(["wip(web): step 11 - C", "feat(web): a"]);
  });

  it("keeps parts when it can't move past another step in either direction", () => {
    commit("wip(web): step 10 - A", { base: "1\n" });
    commit("wip(web): step 11 - C", { base: "2\n" });
    commit("feat(web): a", {
      base: "3\n",
      "PLAN.md": plan({ 10: "verified", "10b": "todo", 11: "built" }),
    });
    expect(squash("10").parts).toBe(2);
    expect(subjects()).toEqual(["feat(web): a (part 1)", "wip(web): step 11 - C", "feat(web): a"]);
  });

  it("puts the WIP commits on top of the verified ones, with the same files", () => {
    commit("chore(plan): table", { "PLAN.md": withTable({ 10: "todo", 11: "todo" }) });
    git("update-ref", "refs/remotes/origin/dev", "HEAD");
    commit("wip(web): step 10 - A", {
      a: "1\n",
      "PLAN.md": withTable({ 10: "built", 11: "todo" }),
    });
    commit("feat(web): c", { c: "1\n", "PLAN.md": withTable({ 10: "built", 11: "verified" }) });
    const tree = git("rev-parse", "HEAD^{tree}");
    const { base, moved, steps } = wipLast(dir);
    expect({ moved, steps }).toEqual({ moved: 1, steps: ["10"] });
    expect(git("rev-parse", "HEAD^{tree}")).toBe(tree);
    expect(subjects()).toEqual(["feat(web): c", "wip(web): step 10 - A"]);
    expect(git("rev-parse", base)).toBe(git("rev-parse", "HEAD~1"));
    expect(`${git("show", `${base}:PLAN.md`)}\n`).toBe(withTable({ 10: "todo", 11: "verified" }));
    expect(() => git("show", `${base}:a`)).toThrow();
    // Already in order: nothing moves.
    expect(wipLast(dir)).toMatchObject({ base, moved: 0 });
  });

  it("moves the WIP commits onto a release pushed from the verified work", () => {
    commit("wip(web): step 10 - A", { a: "1\n" });
    commit("feat(web): c", { c: "1\n" });
    const { base } = wipLast(dir);
    git("switch", "-q", "-c", "release", base);
    commit("chore: release 1.0.0", { version: "1\n" });
    git("update-ref", "refs/remotes/origin/dev", "HEAD");
    git("switch", "-q", "dev");
    expect(wipLast(dir).moved).toBe(1);
    expect(git("log", "--format=%s", "-2").split("\n")).toEqual([
      "wip(web): step 10 - A",
      "chore: release 1.0.0",
    ]);
    expect(git("show", "HEAD:version")).toBe("1");
    expect(git("status", "--porcelain")).toBe("");
  });

  it("moves past a WIP commit that changed the next line, and says so", () => {
    commit("chore: lines", { f: "a\nb\nc\nd\ne\n" });
    git("update-ref", "refs/remotes/origin/dev", "HEAD");
    commit("wip(web): step 10 - A", { f: "a\nb\nc\nW\nd\ne\n" });
    commit("feat(web): c", { f: "a\nb\nV\nW\nd\ne\n" });
    const tree = git("rev-parse", "HEAD^{tree}");
    const { base, loose } = wipLast(dir);
    expect(git("rev-parse", "HEAD^{tree}")).toBe(tree);
    expect(git("show", `${base}:f`)).toBe("a\nb\nV\nd\ne");
    expect(loose.map((l) => [l.commit.subject, l.files])).toEqual([
      ["feat(web): c", ["f"]],
      ["wip(web): step 10 - A", ["f"]],
    ]);
  });

  it("stops when a verified commit needs a WIP commit's lines", () => {
    commit("wip(web): step 10 - A", { base: "1\n" });
    commit("feat(web): c", { base: "2\n" });
    const head = git("rev-parse", "HEAD");
    expect(() => wipLast(dir)).toThrow("feat(web): c doesn't apply");
    expect(git("rev-parse", "HEAD")).toBe(head);
  });

  it("refuses a step that isn't verified, is pushed, or has no final commit", () => {
    commit("wip(web): step 10 - A", { a: "1\n" });
    expect(() => squashStep("10", dir)).toThrow("final commit");
    commit("feat(web): a", { a: "2\n" });
    expect(() => squashStep("10", dir)).toThrow("verified");
    git("update-ref", "refs/remotes/origin/dev", "HEAD");
    expect(() => squashStep("10", dir)).toThrow("No unpushed WIP commit");
  });
});
