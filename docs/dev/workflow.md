# Workflow: plan → build → verify

A cheat sheet for running this repo's development with Claude and the local Qwen model. The rules
live in `CLAUDE.md` and the skills in `.claude/skills/`; this page is how to drive them.

## The cycle at a glance

```
 You ask              Claude plans            Qwen builds               Claude verifies
 "Add this…"  ──►  /plan-step …     ──►  /build-step N        ──►  /verify-step N  ──► next step
                   step = todo          wip(...) commit             one feat(...) commit
                   chore(plan) commit   step = built                step = verified
                                                 ▲                        │
                                                 └──── rework + Fix list ─┘  (at most 2 rounds,
                                                                             then Claude takes over)
```

You don't have to switch profile for every step. Each stage can run for several steps in a row, still
one command per step:

```
 Claude:  /plan-step A   →  /plan-step B   →  /plan-step C
 Qwen:    /build-step 10 →  /build-step 11 →  /build-step 12
 Claude:  /verify-step 10 → /verify-step 11 → /verify-step 12
```

One `/plan-step` can also take a whole list of requirements; Claude divides it into steps.

`pnpm step` shows every open step and the next commands for each profile, with their effort levels. The
**Summary** table at the top of `PLAN.md` lists all steps, done or not, with the model and effort of
their Builder and Verifier. The skills update it; after changing a step by hand, run
`pnpm step --table`.

| Stage | Where | Before the command | Command | You get |
|---|---|---|---|---|
| Plan | Claude profile | `/model opus`, `/effort high` | `/plan-step <request or list>` | One or more steps in `PLAN.md`, committed |
| Build | **Qwen local** profile | Qwen server running; `/clear`; `/effort <Builder level>` | `/build-step N` | A `wip(…)` commit and a Handoff in the step |
| Verify | Claude profile | `/clear`; `/model <Verifier>`; `/effort <Verifier level>` | `/verify-step N` | One conventional commit, or `rework` with a Fix list |
| Release | Claude profile | At least one step `verified` since the last release | `/release alpha X.Y.Z-alpha.N` or `/release stable X.Y.Z` | Tag, pushed branches, GitHub release with the verified steps; the others stay open |

**Effort levels.** A step's Builder and Verifier lines name the level you type in `/effort`. In the
Qwen profile they become Qwen's thinking levels: `low` → off (no thinking), `medium` → low,
`high` → high, `xhigh` → xhigh. Docs-only steps take `low`, code takes `high`, tricky logic `xhigh`.

## Before a session

- [ ] Qwen is running: Start Menu **Qwen (citron Swift 256k)**. Check it with
      `Invoke-RestMethod http://127.0.0.1:8080/health`.
- [ ] VS Code is in the right profile: **Qwen local** to build, your normal profile to plan and verify.
      The Manage gear (bottom left) shows the profile. When Qwen answers, its window prints one
      "Request done" line per request.
- [ ] On `dev` with a clean tree: `git status` (`/build-step` refuses otherwise).

## Typical cycles

### A normal step

1. **Claude:** `/plan-step add a Notes column to the clients table`. Read the step it wrote. Change
   anything you disagree with now, because the builder follows it to the letter.
2. **Qwen local:** `/clear`, `/effort high` (the Builder level), `/build-step 10`. Let it run. It ends
   with five lines: status, files, checks, doubts, next command.
3. **Claude:** `/clear`, `/model sonnet`, `/effort medium`, `/verify-step 10`. It ends with
   `verified` and one commit.

### Several steps in a batch

1. **Claude:** one `/plan-step` with everything you want, in any form (a list, or plain text):

   ```
   /plan-step
   - Notes column on the clients table, with a filter
   - Export the prints list as CSV
   - The quote page remembers the last margin used
   ```

   Claude groups or splits the requirements into steps, orders them, and ends with one line per step.
   Read the steps and change what you disagree with before you build. One `/plan-step` per request
   works too. When a step builds on another open one, its **Needs** line says so.
2. **Qwen local:** for each step on `pnpm step`'s Build line, in that order: `/clear`,
   `/effort <its level>`, `/build-step N`. Each ends with the next command. A step whose Builder is
   Claude is built in the Claude profile; `/build-step` stops if a step it needs isn't built yet.
3. **Claude:** for each step on the Verify line, oldest first: `/clear`, its model and effort,
   `/verify-step N`. Each step becomes its own commit, and the others' WIP commits stay.
4. Steps sent back as `rework` wait until you've verified the rest. Then one switch to Qwen builds
   all their Fix lists, and one switch back verifies them.

Build and verify in small batches (about 3 to 5 steps), smaller when the steps build on each other: a
mistake in the first one is only found after the others are built on it. A longer list can be planned in
one go and built in several batches.

### A rework round

Verify answered "rework":
1. Optionally read the step's **Fix list** in `PLAN.md`.
2. **Qwen local:** `/clear`, `/build-step 10`. It does only the Fix list and commits another WIP.
3. **Claude:** `/clear`, `/verify-step 10`. It reviews only the step's commits since the last round.

In round 3, Claude stops sending the step back and fixes the rest itself.

### A step whose Builder is Claude

Same commands, but you build in the Claude profile with the Builder's model and effort. Verify in a
**new** session (`/clear`), so the reviewer isn't the one that wrote the code.

### A release

- **Alpha:** say "release alpha" (Claude adds the release step), then `/release alpha 6.6.0-alpha.4`.
- **Stable:** `/release stable 6.6.0`. Afterwards it starts `PLAN.md` for the next version with the
  steps still open. The finished plan stays in git, with its `git show` line at the top.
- A release takes every `verified` step, whatever is still open around it. `pnpm step --wip-last` puts
  the WIP commits of the `built` steps on top of `dev`, the release is cut and pushed from the commit
  under them, and afterwards they go back on top of the release commit, still unpushed.

### A real-world test

"Run test R3 from plans/real-world-tests.md. Guide me through each step, then write down the result."

## Do and don't

**Do**
- `/clear` before every build and every verify. Each one works from the step alone.
- Build in the order of `pnpm step`, and verify oldest first.
- Keep steps small. When the planner splits a request into `10`, `10b`, `10c`, build them in order.
- Give exact label texts in your request when the wording matters to you.
- Let verify re-run the checks, even when the Handoff says they passed.
- Plan a fix for a verified step as a new step ("fix for step 10" → `10b`).

**Don't**
- **Don't push `dev` while a `wip(` commit is on it.** Only `/release` pushes, and it leaves the WIP
  commits out. Check with `git log --oneline origin/dev..dev`.
- Don't edit files in the repo while Qwen builds. Its `git add -A` would commit your edits as part of
  the step.
- Don't squash by hand with `git reset` or `git rebase` while several steps are built: it swallows the
  other steps. `pnpm step N --squash` takes only step N's commits.
- Don't plan, build and verify at the same time in two windows: they share one working tree.
- Don't build in the Claude profile by mistake: it works, but it spends Claude tokens.
- Don't set a step's Status by hand, except to unstick it (see Troubleshooting).
- Don't start a second Playwright run while one is running: it wipes `test-results/` under the first.
- Don't renumber steps once one is built: the commits name them.

## Troubleshooting

| What you see | Why | What to do |
|---|---|---|
| `/build-step`: "tree not clean" | Uncommitted changes | Commit them (before the build starts), or put them aside with `git stash -u` |
| `/build-step`: wrong status | The step is `built` or `verified` | `built`: run `/verify-step N`. To rebuild from scratch, see "Throw a build away" |
| `/build-step`: "build step M first" | The step's **Needs** names a step still `todo` | Build that one first |
| `/build-step` or `/verify-step` isn't offered | The session started before the skill existed, or VS Code opened another folder | Open `C:\3d-maker-suite` and start a new session |
| Qwen doesn't answer, or "server is not running" | citron isn't started | Start the Qwen shortcut; check `C:\llama\citron.log` |
| Qwen's first answer takes a while | It reads the prompt first (about 3,000 tokens/s); naming the ISTA model swaps models (15 to 27 s) | Normal. Stay on the default Swift model |
| Qwen reads big files, wanders off the step, or the session compacts | The step is too big, or it's reading too much | Stop it (Esc). Throw the build away and plan the step smaller |
| Qwen loops on the same failing check | The build skill gives up after 3 tries and writes it under Doubts | Let it hand off; verify decides |
| A test fails on a timeout | Slow machine or parallel load | CLAUDE.md's rule: `$env:TEST_TIMEOUT=30000`, doubling up to 240000. `pnpm speed:check` shows the machine's state |
| "Invalid hook call" in a component test | Vitest started from a lowercase `c:` path | Run from `C:\3d-maker-suite` (`pnpm check:changed` already does) |
| `e2e/catalog-row.e2e.ts` fails on this PC | OrcaSlicer isn't installed here | Environmental, not a regression |
| `check:changed` runs unexpected checks | It picks them from the changed files | `pnpm check:changed --step N --dry` shows the plan without running it |
| `/verify-step` finds no WIP commit | `dev` was pushed mid-step, or the commit isn't named `wip(…): step N - …` | Pushed: don't force-push; ask Claude to finish with a normal commit on top, without squashing. Misnamed: ask Claude to reword it |
| `--squash` leaves the step in parts (`… (part 1)`) | Another step changed the same lines between this step's commits | Nothing to do: no WIP commit is left and the files are right |
| `/release` stops at `pnpm step --wip-last` | A verified commit changes the same lines as a WIP commit under it, so it can't ship without it | Verify that WIP's step first, then release again |

### Recovery commands

- **The step's commits:** `pnpm step N`.
- **What the builder changed:** `git show <hash>` for each of them.
- **Throw the last build away** (nothing pushed, no commit after it): `git reset --hard <first
  hash>~1`, with the first hash of `pnpm step N`. This deletes the step's WIP commits and any
  uncommitted changes. `PLAN.md` goes back too, because the Handoff and Status were committed in the
  WIP.
- **Throw a build away that has other steps on top:** ask Claude to `git revert` its commits and set
  the step back to `todo`. A `reset` would delete the later steps too.
- **Qwen stopped half-way without committing:** in the Qwen session, "continue /build-step N from
  where you stopped". Or set the work aside with `git stash -u` (you can get it back with
  `git stash pop`) and build again.
- **Undo a squash** (not pushed): the `git reset --soft <hash>` line it printed. `git reflog` lists the
  hash too.
- **A verified step that turns out wrong:** a new step via `/plan-step` ("fix for step N"), or
  `git revert <hash>`.

## Is it working? Measure it

Every verify adds a log line to its step:
`Round R · verified · clean | small fixes | taken over` or `Round R · … · rework · why`.
After about 10 steps:

```
Select-String -Path PLAN.md -Pattern "^- Round"
```

- Mostly **clean** or **small fixes**: give Qwen bigger steps.
- Lots of **rework** or **taken over**: keep Qwen to small UI, docs and test steps, and read
  "Mistakes seen" in `docs/dev/builder.md`. A mistake that keeps coming back belongs there, or in the
  cookbook's "Where to copy from" table.

## Where things are

| File | What it holds | Who writes it |
|---|---|---|
| `PLAN.md` | The open plan: steps, their status, Handoff, Fix list, Verify log | `/plan-step`, `/build-step`, `/verify-step` |
| `docs/dev/builder.md` | The builder's cookbook: which code to copy, mistakes seen | You or Claude; verify adds mistakes |
| `docs/dev/workflow.md` | This page | You or Claude |
| `.claude/skills/{plan,build,verify}-step`, `release` | What each command does | Change them through Claude |
| `scripts/step.mjs` | `pnpm step`: the open steps, a step's commits, the squash, the Summary table | Change it through Claude |
| `plans/real-world-tests.md` | Hardware tests still to run (R1…) | Steps that can't run on real hardware |
| `plans/backlog-map.md` | Backlog item → step (local only) | `/plan-step` |
| `CLAUDE.md` | Golden rules, checks, test timeouts, docs rules | You or Claude |
| `C:\llama\README.md` | The Qwen server: start, stop, logs, speeds | You |
| Plan history | Plans 4.1.0 to 6.5.0 | `git show b9acda84:PLAN.md` |
| Plan history | Plan 6.6.0 | `git show 512acbd9:PLAN.md` |
