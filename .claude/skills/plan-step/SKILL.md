---
name: plan-step
description: Add one or more steps to PLAN.md as work orders the builder (usually the local Qwen model) can follow without guessing. Takes one request or a whole list of requirements and features, and divides it into steps. Use when the user says "Add this to the plan: ..." or asks for new plan steps.
argument-hint: <what to build or fix, one thing or a list>
---

# Plan one or more steps

Write the request below as new steps in `PLAN.md`: one step for one small change, several when it holds
several requirements or a big one. You decide the division (section 2); the user doesn't have to
number or group anything.

The builder is often a small local model (Qwen, 256k context, weak at judging the repo's conventions on its own), so a step has to say **how**, not
only **what**: exact files, the existing code to copy, the i18n keys, the tests and the docs. Every
design decision is made here, never left to the builder.

Request: $ARGUMENTS

## 1. Understand

- List every separate requirement in the request, however it is written (bullets, numbers, prose, one
  long sentence). This list is what section 6 checks against: nothing may be dropped or merged away
  silently.
- Read `PLAN.md` (it holds only the open plan). The first new step number is the last step's number + 1
  (the "Done before" list counts). A fix for an earlier step can take a letter (`9b`).
- Several steps are often planned before any is built. `pnpm step` lists the open ones. If this
  request touches what a `todo`, `built` or `rework` step changes, plan for the code as it will be
  **after** that step: say so in the Scope ("after Step N, `path` has …") and name it in **Needs**.
  Never change a step that is already `built`; plan a new one.
- If the request is ambiguous in a way that changes what gets built, ask the user (AskUserQuestion)
  before researching further. With several requirements, collect the questions and ask them together.
- "Release alpha" is not a feature step: add `### Release X.Y.Z-alpha.N` right after the last
  `verified` step (before the first step still `todo`, `built` or `rework`), with
  `**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none`, Scope
  `/release alpha X.Y.Z-alpha.N`, then go to 6.
  Inside a longer list it goes after the steps it should ship.

## 2. Divide into steps

Skip this when the request is one small change. Otherwise look at the code just enough to see which
files each requirement touches, then group them:

- **One step = one result** the user can see and check, with one conventional commit. Unrelated
  requirements never share a step, even small ones.
- **Put together** requirements that change the same component or the same few files for the same
  purpose, and tiny changes of one kind on one screen (two labels, a column and its filter).
- **Split** a requirement that goes over the size limit in section 4, or that has a risky part
  (schema, migration, API, secrets) and a simple part (UI, docs): the part the others stand on first.
  Docs and tests stay in the step they belong to, never in a step of their own at the end.
- **Order** by dependency first (`Needs`), then so that steps changing the same files follow each
  other. Keep steps independent where possible, so one `rework` doesn't hold up the rest.
- **Number** separate requirements `N`, `N+1`, `N+2`; the parts of one split requirement `N`, `Nb`,
  `Nc`.

Don't ask the user to approve the division: tell them in one short line per step what it will be, and
go on. They can change it before anything is built. Then do sections 3 to 5 **one step at a time**,
writing each step into `PLAN.md` before researching the next, so a long session loses nothing. Plan
each step for the code as the steps before it leave it.

## 3. Research the code

For each step, find with Grep/Glob and short reads:
- every file to change, and the component or page to copy from (start from `docs/dev/builder.md`;
  name the exact field or function, e.g. "the Preview file field in `ProjectFormPage.tsx`");
- the i18n namespace, and the exact English text of each new key when the user gave it;
- the unit tests and the e2e spec that cover the screen (`e2e/*.e2e.ts`), and what to add to them;
- the wiki page(s) and screenshots the change touches, and any doc CLAUDE.md's "Docs follow the
  code" rule names (architecture, ADR, README).

## 4. Decide

- **Both builders, always.** Every step names a **Local builder** (the local Qwen model) and a
  **Claude builder**. Qwen builds when it runs; the Claude builder takes the step when Qwen isn't
  running (`pnpm step run` then asks the user first) or when the step names no local one.
  - **Local builder:** `Qwen · high` for code, `Qwen · xhigh` for tricky logic, `Qwen · low` for
    docs-only or mechanical steps. `none (<why, in a few words>)` when the step is
    security-sensitive (auth, rights, secrets), migrates existing data, needs the user's decisions
    part way (a survey), needs real hardware, or can't be pinned down to files and patterns: only
    Claude builds those.
  - **Claude builder:** with a Local builder, the level that matches it: `Qwen · low` → `Haiku · Low`,
    `Qwen · medium` → `Sonnet · Low`, `Qwen · high` → `Sonnet · Medium`, `Qwen · xhigh` →
    `Sonnet · High` (the same defaults `pnpm step` uses for steps written before both were named).
    With Local builder `none`, choose for the step: `Sonnet · High` by default, `Opus · High` for a
    big or subtle one.
- **Components in the Scope:** for every new control, the Scope names the component and its variant
  ("a secondary `Button`", "`Menu` with `text`", "a `Combobox`"), never only "a button". The names are in
  `docs/design/components.md`; a control with no component there needs its section in the same step.
- **Verifier:** `Sonnet · Medium` by default; `Opus · High` for big or risky steps.
- Models are `Opus`, `Sonnet`, `Haiku` or `Fable`, levels `Low`, `Medium`, `High`, `Xhigh` or `Max`
  (Qwen's in lower case): `pnpm step run` passes them to `claude --model` and `--effort`, and stops
  on any other word.
- **Size:** a step a Qwen builder takes must change at most about 8 files and read at most about
  200 KB in total. Split anything bigger into `N`, `Nb`, `Nc`, each one usable on its own.
- **Thinking:** a step can be small in files and still too big to think through. Qwen plans a step with many
  linked rules in one long reply that gets cut off, and starts over. Split it when any of these is true:
  - the Scope has more than about 6 items;
  - it changes a calculation or a schema **and** the screens that use it (the maths and its unit tests
    first, as `N`; the screens after, as `Nb`);
  - it has more than about 3 rules that depend on each other (rounding, margins, sharing out a total,
    old saved data). Give each rule a worked example with numbers in the Scope, so that the builder copies
    the result instead of deriving it.

## 5. Write the step

Insert it in the release it ships in, above that release's **closing step** (below), replacing
nothing; with no closing step, after the release's last step, before its `### Release` line. Use
exactly this form:

```
### Step N - <title, in the user's words>
**Status:** todo
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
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

### The closing step: always the release's last step

Each release's steps end with one **closing step**: the sideways test and the route tests again, and
`pnpm screenshots`, once, after everything the release changes (copy Step 39 of 6.7.0 or Step 45 of
6.8.0). It is marked with a line under its Status, `**Closing step:** yes (<release>'s last step: …)`,
its title starts with `Closing:`, and `pnpm step run` makes it stand on every step above it
(Step 43 of 6.7.0), so a pipeline that names it runs the whole release first.

- **New steps go above it.** Never put a step of that release after its closing step, nor between it
  and its `### Release` line (`pnpm step` warns when one is).
- **Change it in the same edit** when you add steps to its release, while it is still `todo` or
  `rework`: add the new ids to its `**Needs**` (`Steps 18, 35 to 38 and 41`), its title's step range,
  its Scope (one clause per new step: what it changes that the tests and pictures must cover, and the
  e2e specs it added to Scope 1's run and to **Checks**), its Done when, and the release's Done when
  (`steps … to N are verified`).
- **Built or verified already:** don't touch it. Plan a new closing step (`Step M - Closing: …`, a
  copy covering only the new steps) as the release's last step; take the old one's marker off only if
  it's still `todo`.
- **A release without one** (its steps change what users see, and none closes them): add it with the
  steps you plan, at the end, before `### Release`.
- A step needed only by the tooling (scripts, skills) still goes above the closing step; its Scope
  then says it changes nothing the closing step tests.

## 6. Finish

- Several steps: check the list from section 1 against them. Every requirement is in a step's Scope, or
  is named in the summary as left out, with the reason. Every `Needs` names a step that comes earlier.
- The release's closing step is still its last step, and names every new step in its `Needs` and
  Scope (section 5, "The closing step").
- If a requirement came from a backlog item, add its row to `plans/backlog-map.md` (local, gitignored).
- Run `pnpm step --table`: it rewrites the Summary table at the top of `PLAN.md` from the steps. Run
  it after any other edit of a step too. Never edit the table by hand.
- Commit only `PLAN.md`, once for the whole request: `chore(plan): add step N - <title>`, or
  `chore(plan): add steps N to M - <what they cover>`. Don't push.
- Tell the user, one line per step: number, title, Local builder / Claude builder / Verifier, Needs,
  and which of their requirements it covers when that isn't obvious. Add what was left out, if
  anything. More than about 5 steps: suggest where to stop and verify before building on. Then, in at
  most three lines, the ways on: plan more (`/clear`, `/plan-step …`); build the waiting steps by
  hand, one at a time in the order of `pnpm step`'s Build line (Qwen local profile, each one's
  effort); or let a terminal run them: `pnpm step run build <the ids>` (`--dry-run` first shows each
  step's model and effort).
