# 3D Maker Suite - Plan 6.6.0 (open plan)

Only the plan in progress lives here. Earlier plans (4.1.0 to 6.5.0) were removed on 2026-12-16: `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R15).

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request>` | a step below with Status `todo` |
| Build | the step's **Builder** (usually Qwen, the "Qwen local" profile) | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Builder/Verifier** carry the model and the level to type in `/effort` before the command. In the Qwen profile it maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Done before the plan/build/verify flow

Steps 1 to 8 ran as single Claude sessions and are committed (`git log v6.5.0..b9acda84`):

1. SMTP settings below the templates table (`b0cca782`)
2. AMS unit status and its loaded spools on the printer page (`bc0588d7`)
3. Filament edit form in two columns, "Use today" on its dates (`c99fce6d`, `badb1ef7`)
4. Project tables: Cost instead of multicolour; the print setup file picker and collapsible sections (`e83917aa`, `4c2362cc`)
5. Collapsible sections in the document and email template editors (`1db82f3b`, `d420b4c7`)
6. Hints behind an (i) icon, with a design spec (`fa699232`, `3c2715ec`, `eb532e30`, `c63c5d32`, `20a5ec0b`)
7. Docs, push & v6.6.0-alpha.1 (`2cff5abd`)
8. "Apply to X plates" says what changed, on plates and spool slots (`b9acda84`)

Verified on 2026-12-16; the fixes are one commit, `fix(web): verify steps 1 to 8 of 6.6.0`.

## Steps

<!-- /plan-step appends new steps here, before the release section, with the template in .claude/skills/plan-step/SKILL.md. -->

### Step 9 - Plurals in the docs: the _one/_other keys the app uses, not ICU
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Haiku · Low
**Base:** f2696e1fcf6f42bf93a624d2f3e610a6490dc58e
**Read first:** `docs/adr/0004-i18n-strategy.md` lines 10-27 (the decision: i18next suffix plurals through `Intl.PluralRules`; `i18next-icu` only if ever needed) · `apps/web/src/locales/en/common.json` lines 136-141 (real plural keys: `archivedCount_one` / `archivedCount_other` with `{{count, number}}`)
**Copy from:** `docs/dev/builder.md`, the "Text in the UI" row (the wording that already matches the code)
**Scope:** docs only, three sentences; change nothing else in these files.
Each item gives the exact old text and new text between double quotes; copy them as they are, backticks included.
1. `CLAUDE.md` line 14, golden rule "No hard-coded UI strings": replace "use ICU plurals" with "plurals as i18next suffix keys (`key_one`, `key_other`; ADR-0004)".
2. `CONTRIBUTING.md` line 59 (adding a language, item 4): replace "Use ICU-style plural keys (`_one`, `_other`) and `Intl` for dates and numbers." with "Plurals are i18next suffix keys (`key_one`, `key_other`, plus `_zero`, `_two`, `_few` or `_many` where the language has them), resolved by `Intl.PluralRules` (ADR-0004); dates and numbers go through `Intl`." Keep "Never concatenate sentences." after it.
3. `docs/adr/0018-archive-delete-bulk.md` line 119: replace "the key the web uses for ICU plurals and links" with "the key the web uses for its plural labels (`_one`/`_other` keys) and links". A wording fix, not a changed decision: no amendment note.
**i18n:** none
**Tests:** none (no code changes)
**Docs:** the three files above are the change · screenshots: no · wiki: none (`git grep -i icu -- wiki` finds nothing)
**Checks:** `pnpm check:changed --base <Base>` (wiki:check only), then `git grep -n -i "\bICU\b" -- . ":!pnpm-lock.yaml"` must list only `docs/adr/0004-i18n-strategy.md`
**Done when:** CLAUDE.md, CONTRIBUTING.md and ADR-0018 name the `_one`/`_other` suffix keys, not ICU; only ADR-0004 still says "ICU" (where it explains why it wasn't chosen); wiki:check passes
**Commit:** `docs(i18n): plurals are i18next suffix keys, as ADR-0004 decided, not ICU`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.2
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.2`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.2` are pushed; the workflow is green; the pre-release is published.

## Release

### Release 6.6.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.6.0`: CHANGELOG (only what changed since the last 6.6.0 pre-release, on top of its entry), version `6.6.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.6.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
