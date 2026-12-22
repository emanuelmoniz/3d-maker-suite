import { describe, expect, it } from "vitest";
import { parseArgs, planChecks } from "./check-changed.mjs";

const only = (plan) =>
  Object.entries(plan)
    .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v))
    .map(([k]) => k);

describe("planChecks", () => {
  it("runs only wiki:check for wiki pages and Markdown docs", () => {
    expect(only(planChecks(["wiki/Projects.md", "docs/projects.md", "PLAN.md"]))).toEqual(["wiki"]);
  });

  it("runs lint, typecheck, i18n, design and the related tests for app code", () => {
    const plan = planChecks(["apps/web/src/pages/clients/ClientsPage.tsx"]);
    expect(only(plan)).toEqual(["lint", "typecheck", "i18n", "design", "related"]);
    expect(plan.related).toEqual(["apps/web/src/pages/clients/ClientsPage.tsx"]);
  });

  it("checks i18n for a changed locale file, which has no tests of its own", () => {
    const plan = planChecks(["apps/web/src/locales/en/clients.json"]);
    expect(only(plan)).toEqual(["lint", "typecheck", "i18n", "design"]);
  });

  it("adds wiki:check, lint and typecheck for the route map", () => {
    expect(only(planChecks(["packages/core/src/wikiRoutes.ts"]))).toEqual([
      "lint",
      "typecheck",
      "i18n",
      "wiki",
      "related",
    ]);
  });

  it("runs the tooling's tests and docs:build for wiki tooling", () => {
    const plan = planChecks(["scripts/wiki-check.mjs", "site/.vitepress/config.mts"]);
    expect(only(plan)).toEqual(["lint", "typecheck", "wiki", "docsBuild", "related"]);
    expect(plan.related).toEqual(["scripts/wiki-check.mjs"]);
  });

  it("collects changed e2e specs without passing them to Vitest", () => {
    const plan = planChecks(["e2e/clients.e2e.ts", "e2e/helpers.ts"]);
    expect(plan.e2e).toEqual(["e2e/clients.e2e.ts"]);
    expect(plan.related).toEqual([]);
    expect(plan.lint).toBe(true);
  });

  it("runs only wiki:check for Markdown inside a package", () => {
    expect(only(planChecks(["packages/adapters/bambu/fixtures/lan/SOURCE.md"]))).toEqual(["wiki"]);
  });

  it("ignores skills and other files under .claude", () => {
    expect(only(planChecks([".claude/skills/build-step/SKILL.md"]))).toEqual(["wiki"]);
  });
});

describe("parseArgs", () => {
  it("defaults to the working tree against HEAD, no e2e", () => {
    expect(parseArgs([])).toEqual({ base: "HEAD", step: null, e2e: null, dry: false });
  });

  it("reads --base, --dry and the specs after --e2e", () => {
    expect(
      parseArgs(["--base", "abc123", "--e2e", "e2e/a.e2e.ts", "e2e/b.e2e.ts", "--dry"]),
    ).toEqual({ base: "abc123", step: null, e2e: ["e2e/a.e2e.ts", "e2e/b.e2e.ts"], dry: true });
  });

  it("takes --e2e alone as: run the changed specs", () => {
    expect(parseArgs(["--e2e"]).e2e).toEqual([]);
  });

  it("reads --step, and refuses it without a number or together with --base", () => {
    expect(parseArgs(["--step", "10b", "--e2e"])).toMatchObject({ step: "10b", e2e: [] });
    expect(() => parseArgs(["--step", "--e2e"])).toThrow("--step needs a step number");
    expect(() => parseArgs(["--base", "abc", "--step", "10"])).toThrow("not both");
  });

  it("refuses unknown arguments and a --base with no commit", () => {
    expect(() => parseArgs(["--fast"])).toThrow("Unknown argument");
    expect(() => parseArgs(["--base"])).toThrow("--base needs a commit");
  });
});
