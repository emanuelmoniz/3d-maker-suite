# 3D Maker Suite - Plan 6.9.0 (open plan)

No steps are planned yet for 6.9.0; add them with `/plan-step`. 6.8.0 shipped as its verified steps (alpha.1 and alpha.2 first, then the stable release) and is in its release commit, `git show bad0deeadb700370be1946bf5aab0875956eed4d:PLAN.md`.

Only the plan in progress lives here. Earlier plans: 6.7.0 is in its release commit, `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`; 6.6.0 is in `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R17).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.9.0 | Docs, push & stable release | todo | none | - | Haiku | Low | none | - |

<!-- steps:end -->

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request or list>` | one or more steps below with Status `todo` |
| Build | the step's **Local builder** (Qwen, the "Qwen local" profile), or its **Claude builder** when Qwen isn't running or the step names no local one | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Local builder / Claude builder / Verifier** carry the model and the level to type in `/effort` before the command. Every step names both builders: Qwen builds when it runs, Claude when it doesn't; `none (why)` as Local builder means only Claude builds it. In the Qwen profile the level maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh. Steps 1 to 12 keep the older `**Builder:**` line (their WIP commits sit next to it); `pnpm step` reads a Qwen Builder there as Local builder, with the default Claude builder for its level.
- **Batches:** plan several steps, then build them one by one, then verify them one by one; `pnpm step` shows what is next. **Needs** names the steps that must be built first. `pnpm step run build|verify|pipeline <steps>` runs a batch by itself, one fresh session per step with each one's model and effort.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Steps

### Release 6.9.0 - Docs, push & stable release
**Status:** todo
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.9.0`: CHANGELOG (everything since 6.8.0), version `6.9.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update`, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.9.0` on `main`. Check the run, the release and the wiki.
**Done when:** the plan's steps are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
