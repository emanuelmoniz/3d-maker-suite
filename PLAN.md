# 3D Maker Suite - Plan 6.7.0 (open plan)

Only the plan in progress lives here. Earlier plans: 6.6.0 is in its release commit, `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R16).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| Release 6.7.0 | Docs, push & stable release | todo | Claude · Haiku | Low | none | - |

<!-- steps:end -->

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request or list>` | one or more steps below with Status `todo` |
| Build | the step's **Builder** (usually Qwen, the "Qwen local" profile) | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Builder/Verifier** carry the model and the level to type in `/effort` before the command. In the Qwen profile it maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh.
- **Batches:** plan several steps, then build them one by one, then verify them one by one; `pnpm step` shows what is next. **Needs** names the steps that must be built first.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Steps

<!-- /plan-step appends new steps here, before the release section, with the template in .claude/skills/plan-step/SKILL.md. -->

## Release

### Release 6.7.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.7.0`: CHANGELOG (only what changed since the last 6.7.0 pre-release, on top of its entry), version `6.7.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.7.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
