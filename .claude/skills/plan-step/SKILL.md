---
name: plan-step
description: Add a step to PLAN.md as a work order the builder (usually the local Qwen model) can follow without guessing. Use when the user says "Add this to the plan: ..." or asks for a new plan step.
argument-hint: <what to build or fix>
---

# Plan a step

Write the request below as a new step in `PLAN.md`. The builder is often a small local model (Qwen,
256k context, weak at judging the repo's conventions on its own), so the step has to say **how**, not
only **what**: exact files, the existing code to copy, the i18n keys, the tests and the docs. Every
design decision is made here, never left to the builder.

Request: $ARGUMENTS

## 1. Understand

- Read `PLAN.md` (it holds only the open plan). The new step number is the last step's number + 1
  (the "Done before" list counts). A fix for an earlier step can take a letter (`9b`).
- Several steps are often planned before any is built. `pnpm step` lists the open ones. If this
  request touches what a `todo`, `built` or `rework` step changes, plan for the code as it will be
  **after** that step: say so in the Scope ("after Step N, `path` has …") and name it in **Needs**.
  Never change a step that is already `built`; plan a new one.
- If the request is ambiguous in a way that changes what gets built, ask the user (AskUserQuestion)
  before researching further.
- "Release alpha" is not a feature step: add `### Release X.Y.Z-alpha.N` before `## Release` with
  Builder `Claude · Haiku · Low`, Verifier `none`, Scope `/release alpha X.Y.Z-alpha.N`, then go to 5.

## 2. Research the code

Find, with Grep/Glob and short reads:
- every file to change, and the component or page to copy from (start from `docs/dev/builder.md`;
  name the exact field or function, e.g. "the Preview file field in `ProjectFormPage.tsx`");
- the i18n namespace, and the exact English text of each new key when the user gave it;
- the unit tests and the e2e spec that cover the screen (`e2e/*.e2e.ts`), and what to add to them;
- the wiki page(s) and screenshots the change touches, and any doc CLAUDE.md's "Docs follow the
  code" rule names (architecture, ADR, README).

## 3. Decide

- **Builder:** `Qwen · high` for code, `Qwen · xhigh` for tricky logic, `Qwen · low` for docs-only or
  mechanical steps. `Claude · <model> · <effort>` when the step is security-sensitive (auth, rights,
  secrets), migrates existing data, needs the user's decisions part way (a survey), needs real
  hardware, or can't be pinned down to files and patterns.
- **Verifier:** `Sonnet · Medium` by default; `Opus · High` for big or risky steps.
- **Size:** a step a Qwen builder takes must change at most about 8 files and read at most about
  200 KB in total. Split anything bigger into `N`, `Nb`, `Nc`, each one usable on its own.

## 4. Write the step

Insert it before `## Release`, replacing nothing, in exactly this form:

```
### Step N - <title, in the user's words>
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** <the open steps that must be built first, e.g. "Step 10", or "none">
**Read first:** `path` (why) · `path` (why)
**Copy from:** `path`, <the field/function> (for what)
**Scope:**
1. `path`: <what to change, concretely>
2. ...
**i18n:** `ns:key` "English text" · ... (or "none")
**Tests:** `path.test.ts`: <what to cover> · e2e `e2e/x.e2e.ts`: <what to cover>
**Docs:** `wiki/Page.md` <section>: <what to say> · screenshots: <yes, which screen | no> · <other docs or "none">
**Checks:** `pnpm check:changed --step N --e2e e2e/x.e2e.ts`
**Done when:** <observable results, one per line or separated by ";">
**Commit:** `feat(<scope>): <summary>`
**Handoff:** -
**Fix list:** -
**Verify log:** -
```

## 5. Finish

- If the request came from a backlog item, add its row to `plans/backlog-map.md` (local, gitignored).
- Run `pnpm step --table`: it rewrites the Summary table at the top of `PLAN.md` from the steps. Run
  it after any other edit of a step too. Never edit the table by hand.
- Commit only `PLAN.md`: `chore(plan): add step N - <title>`. Don't push.
- Tell the user, in at most four lines: the step with its Builder/Verifier and Needs, then both ways
  on: plan another step (`/clear`, `/plan-step …`), or switch to the Qwen local profile and build the
  waiting steps one at a time, in the order of `pnpm step`'s Build line (with each one's effort).
