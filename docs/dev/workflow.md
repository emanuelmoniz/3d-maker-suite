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
their Local builder, Claude builder and Verifier. The skills update it; after changing a step by hand, run
`pnpm step --table`.

| Stage | Where | Before the command | Command | You get |
|---|---|---|---|---|
| Plan | Claude profile | `/model opus`, `/effort high` | `/plan-step <request or list>` | One or more steps in `PLAN.md`, committed |
| Build | **Qwen local** profile (Claude profile with the Claude builder when Qwen isn't running, or Local builder is `none`) | Qwen server running; `/clear`; `/effort <Local builder level>` | `/build-step N` | A `wip(…)` commit and a Handoff in the step; the builder has looked at each changed screen (1280 and 390 px, light and dark) |
| A batch, by itself | Any terminal (`C:\3d-maker-suite`) | Clean tree on `dev` | `pnpm step run build 13,14` / `verify …` / `pipeline …` | The same commands, one fresh session per step: see [Run a batch by itself](#run-a-batch-by-itself) |
| Verify | Claude profile | `/clear`; `/model <Verifier>`; `/effort <Verifier level>` | `/verify-step N` | One conventional commit, or `rework` with a Fix list; the verifier has looked at the changed screens too (a control that doesn't match the design system is a reason to fix or send back) |
| Release | Claude profile | At least one step `verified` since the last release | `/release alpha X.Y.Z-alpha.N` or `/release stable X.Y.Z` | Tag, pushed branches, GitHub release with the verified steps; the others stay open |

**Two builders.** Every step names a **Local builder** (Qwen) and a **Claude builder**:

```
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Local builder:** none (rights) · **Claude builder:** Opus · High · **Verifier:** Opus · High
```

Qwen builds whenever it runs, to keep Claude tokens for planning and verifying. The Claude builder
takes over when Qwen isn't running, and always when the Local builder is `none` (security, data
migrations, hardware, or work that can't be pinned to files and patterns). The Claude builder follows
Qwen's level by default: `low` → Haiku · Low, `medium` → Sonnet · Low, `high` → Sonnet · Medium,
`xhigh` → Sonnet · High. Steps 1 to 12 of plan 6.7.0 still have the older `**Builder:**` line;
`pnpm step` reads it with those same defaults.

**Effort levels.** Each builder and the Verifier name the level you type in `/effort`. In the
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
2. **Qwen local:** `/clear`, `/effort high` (the Local builder level), `/build-step 10`. Let it run. It ends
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
   `/effort <its level>`, `/build-step N`. Each ends with the next command. A step whose Local
   builder is `none` is built in the Claude profile; `/build-step` stops if a step it needs isn't
   built yet. Or let `pnpm step run build …` do this list for you (next section).
3. **Claude:** for each step on the Verify line, oldest first: `/clear`, its model and effort,
   `/verify-step N`. Each step becomes its own commit, and the others' WIP commits stay.
4. Steps sent back as `rework` wait until you've verified the rest. Then one switch to Qwen builds
   all their Fix lists, and one switch back verifies them.

Build and verify in small batches (about 3 to 5 steps), smaller when the steps build on each other: a
mistake in the first one is only found after the others are built on it. A longer list can be planned in
one go and built in several batches.

### Run a batch by itself

`pnpm step run` does the `/clear`, `/model`, `/effort` and `/build-step` or `/verify-step` of each step for
you, one step after the other. Start it in a terminal (VS Code's or any other), on `dev`, with a clean tree:

```
pnpm step run build 13,14,14b           # /build-step for each, in that order
pnpm step run verify 13-14b             # /verify-step for every step from 13 to 14b in PLAN.md
pnpm step run pipeline 13,14            # per step: build, verify, build the Fix list again if rework
pnpm step run build 13,14 --dry-run     # prints each step's model, effort and command; runs nothing
pnpm step run build 13,14 --claude      # builds with the Claude builders, even when Qwen runs
pnpm step run --status                  # what a run in another terminal is doing now
```

**How it works.** It's a plain script (`scripts/step-run.mjs`): no model runs the batch, so the batch
costs no tokens of its own. Each step gets a new headless session (`claude -p "/build-step 13"`), which
is the same as `/clear` before it: no step sees another's conversation. The sessions run the same skills
you type, with the same rules.

A run reads each step's **Needs** and runs the open ones first, in PLAN.md's order, also those added while it runs; a release's closing step (`**Closing step:** yes`: the sideways test and the screenshots) stands on every step above it, so `pnpm step run pipeline 39` builds and verifies the whole release. A need the stage can't take (a `verify` run and a `todo` need) stops it before it starts.

**Which model, which effort.** From the step's line in `PLAN.md`:

| The step says | The session |
|---|---|
| Local builder `Qwen · high` | `claude --effort high` with the Qwen local profile's variables (the file `C:\llama\claude-qwen.ps1` reads; another file: `$env:STEP_LOCAL_SETTINGS`) |
| Claude builder `Sonnet · Medium`, used when Qwen isn't running, with `--claude`, or when the Local builder is `none` | `claude --model sonnet --effort medium`, with the Qwen variables taken out, so it reaches Claude even from a Qwen terminal |
| Verifier `Opus · High` | `claude --model opus --effort high` |

Each session reports its model when it starts. If that isn't the one asked for, the run stops at once.

**When Qwen isn't running.** Before each local build the run checks that Qwen answers (`/health`). If it
doesn't:

```
Qwen isn't answering at http://127.0.0.1:8080/health (nothing answers).
Build step 13 with Claude (Sonnet · Medium) instead? [y] yes · [a] yes, and every later build of this run · [n] no, stop:
```

`n` stops the run. Start Qwen and run the remaining steps again. Without a terminal to ask in, the run
stops and says to start Qwen or use `--claude`.

**Watching it.** The terminal shows one header per session and one line per action, as they happen:

```
── Step 13 · build · local Qwen · high · 10:02 ──
   model qwen4-35b-a3b-gsq-rco-iq3_xxs-swift · permissions auto
   Read   PLAN.md
   Edit   apps/web/src/pages/ClientsPage.tsx
   Bash   pnpm check:changed --step 13 --e2e e2e/clients.e2e.ts
          ✗ 1 failed (clients.e2e.ts:41)
   Edit   apps/web/src/pages/ClientsPage.tsx
   Bash   git commit -m "wip(web): step 13 - Cards: titles and labels of the main lists"
   │ built · 4 files · checks PASS · doubts: none · Next: /build-step 14
   38 turns · 18 min
```

A Claude session also prints its cost at API prices (on a subscription it counts toward your usage
instead). Other ways to look:
- `pnpm step run --status`, from another terminal: the run, the step and stage it's on, how long it's
  been running, the last action, what's done and what's left.
- `logs/steps/<step>-<stage>-<time>.jsonl`: everything each session did and said (gitignored).
- `claude --resume`: each session is listed as `step 13 build`, and opens in the full interface.
- `pnpm step` and `git log --oneline`: the Status and the commits as they land.

**When it stops.** After each session the run checks the step's Status (`built` after a build;
`verified`, or `rework`, after a verify), that the tree is clean, and after `verified` that the WIP
commits are squashed. On anything else it stops, because the steps after may stand on that one. It
names the step and why, and lists the ones it didn't start. Then you have the same choices as by hand:
read the session's last lines or its log, fix or throw the build away, and run the rest again. A verify
that answers `rework` also stops a `verify` run. A `pipeline` run builds that step's Fix list and
verifies it again instead, for at most 3 verify rounds.

**Permissions.** Nobody is there to answer a prompt, so the sessions run in auto mode, and anything
that would still ask is refused (`--permission-prompts none`). `git push` is always refused. Another
mode: `--permission-mode acceptEdits` (or `manual`, `dontAsk`, `bypassPermissions`).

**Stop it** with Ctrl+C. The step that was running may have left changes: `git status`, then
"Recovery commands" below.

### A rework round

Verify answered "rework":
1. Optionally read the step's **Fix list** in `PLAN.md`.
2. **Qwen local:** `/clear`, `/build-step 10`. It does only the Fix list and commits another WIP.
3. **Claude:** `/clear`, `/verify-step 10`. It reviews only the step's commits since the last round.

In round 3, Claude stops sending the step back and fixes the rest itself.

### A step built by Claude

Local builder `none`, or Qwen isn't running: same commands, but you build in the Claude profile with
the Claude builder's model and effort. Verify in a **new** session (`/clear`), so the reviewer isn't
the one that wrote the code.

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
- `/clear` before every build and every verify. Each one works from the step alone (`pnpm step run`
  does it for you).
- Build in the order of `pnpm step`, and verify oldest first.
- Keep steps small. When the planner splits a request into `10`, `10b`, `10c`, build them in order.
- Give exact label texts in your request when the wording matters to you.
- Let verify re-run the checks, even when the Handoff says they passed.
- Plan a fix for a verified step as a new step ("fix for step 10" → `10b`).

**Don't**
- **Don't push `dev` while a `wip(` commit is on it.** Only `/release` pushes, and it leaves the WIP
  commits out. Check with `git log --oneline origin/dev..dev`.
- Don't edit files in the repo while Qwen builds, or while `pnpm step run` runs. The builder's
  `git add -A` would commit your edits as part of the step.
- Don't squash by hand with `git reset` or `git rebase` while several steps are built: it swallows the
  other steps. `pnpm step N --squash` takes only step N's commits.
- Don't plan, build and verify at the same time in two windows: they share one working tree.
- Don't build in the Claude profile by mistake: it works, but it spends Claude tokens. Do it on
  purpose when Qwen isn't running, with the step's Claude builder.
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
| `pnpm step run`: "Qwen isn't answering … with Claude instead?" | Qwen isn't started, or the run can't read the Qwen local profile's settings file | `n`, start Qwen, run again; or `y`/`a` to spend Claude tokens on it. Another settings file: `$env:STEP_LOCAL_SETTINGS` |
| `pnpm step run`: "To build, a step must be todo or rework …" | A step's Status doesn't fit the stage | Leave it out, or use `pipeline` (it builds and verifies) |
| `pnpm step run`: "Stopped at step N: step N is todo, not built" | The session stopped early: a guard in the skill (tree, a refused permission) or a give-up; Needs are run first since Step 43 | Read its last lines in the terminal, or its log in `logs/steps/`. Fix the cause, run the rest again |
| `pnpm step run`: "Step N needs step M, which is todo" | The stage can't take step M (a `verify` run and a `todo` need), or M is `rework` in a `verify` run | Run a pipeline (`pnpm step run pipeline M,N`), or build M first |
| `pnpm step run`: "it started on …, not …" | The session's model isn't the step's (a Qwen variable left in the terminal, or Qwen named a model the check doesn't know) | Open a new terminal and run again; `--dry-run` shows the command |
| `pnpm step run --status`: "stopped (its process is gone)" | The terminal running it was closed | `git status`, then run the steps that aren't done again |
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
| `scripts/step-run.mjs` | `pnpm step run`: batches of builds and verifies, one headless session per step; it also follows each step's Needs | Change it through Claude |
| `logs/steps/` | One log per `pnpm step run` session, and `run.json`, the run's state (gitignored) | `pnpm step run` |
| `plans/real-world-tests.md` | Hardware tests still to run (R1…) | Steps that can't run on real hardware |
| `plans/backlog-map.md` | Backlog item → step (local only) | `/plan-step` |
| `CLAUDE.md` | Golden rules, checks, test timeouts, docs rules | You or Claude |
| `C:\llama\README.md` | The Qwen server: start, stop, logs, speeds | You |
| Plan history | Plans 4.1.0 to 6.5.0 | `git show b9acda84:PLAN.md` |
| Plan history | Plan 6.6.0 | `git show 512acbd9:PLAN.md` |
