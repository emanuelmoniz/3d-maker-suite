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

| Stage | Where | Before the command | Command | You get |
|---|---|---|---|---|
| Plan | Claude profile | `/model opus`, `/effort high` | `/plan-step <request>` | A step in `PLAN.md`, committed |
| Build | **Qwen local** profile | Qwen server running; `/clear`; `/effort <Builder level>` | `/build-step N` | A `wip(…)` commit and a Handoff in the step |
| Verify | Claude profile | `/clear`; `/model <Verifier>`; `/effort <Verifier level>` | `/verify-step N` | One conventional commit, or `rework` with a Fix list |
| Release | Claude profile | All steps `verified` | `/release alpha X.Y.Z-alpha.N` or `/release stable X.Y.Z` | Tag, pushed branches, GitHub release |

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

### A rework round

Verify answered "rework":
1. Optionally read the step's **Fix list** in `PLAN.md`.
2. **Qwen local:** `/clear`, `/build-step 10`. It does only the Fix list and commits another WIP.
3. **Claude:** `/clear`, `/verify-step 10`. It reviews only what changed since the last round.

In round 3, Claude stops sending the step back and fixes the rest itself.

### A step whose Builder is Claude

Same commands, but you build in the Claude profile with the Builder's model and effort. Verify in a
**new** session (`/clear`), so the reviewer isn't the one that wrote the code.

### A release

- **Alpha:** say "release alpha" (Claude adds the release step), then `/release alpha 6.6.0-alpha.4`.
- **Stable:** `/release stable 6.6.0`. Afterwards it empties `PLAN.md` for the next version. The
  finished plan stays in git, with its `git show` line at the top.

### A real-world test

"Run test R3 from plans/real-world-tests.md. Guide me through each step, then write down the result."

## Do and don't

**Do**
- `/clear` before every build and every verify. Each one works from the step alone.
- Finish one step (`verified`) before you build the next. Verify checks that everything since the
  step's Base belongs to that step.
- Keep steps small. When the planner splits a request into `10`, `10b`, `10c`, build them in order.
- Give exact label texts in your request when the wording matters to you.
- Let verify re-run the checks, even when the Handoff says they passed.
- Plan a fix for a verified step as a new step ("fix for step 10" → `10b`).

**Don't**
- **Don't push `dev` while a `wip(` commit is on it.** Only `/release` pushes. Check with
  `git log --oneline origin/dev..dev`.
- Don't edit files in the repo while Qwen builds. Its `git add -A` would commit your edits as part of
  the step.
- Don't commit by hand between a build and its verify. Verify stops when it finds a non-WIP commit
  after the Base.
- Don't build in the Claude profile by mistake: it works, but it spends Claude tokens.
- Don't set a step's Status by hand, except to unstick it (see Troubleshooting).
- Don't start a second Playwright run while one is running: it wipes `test-results/` under the first.
- Don't renumber steps once one is built: the commits name them.

## Troubleshooting

| What you see | Why | What to do |
|---|---|---|
| `/build-step`: "tree not clean" | Uncommitted changes | Commit them (before the build starts), or put them aside with `git stash -u` |
| `/build-step`: wrong status | The step is `built` or `verified` | `built`: run `/verify-step N`. To rebuild from scratch, see "Throw a build away" |
| `/build-step` or `/verify-step` isn't offered | The session started before the skill existed, or VS Code opened another folder | Open `C:\3d-maker-suite` and start a new session |
| Qwen doesn't answer, or "server is not running" | citron isn't started | Start the Qwen shortcut; check `C:\llama\citron.log` |
| Qwen's first answer takes a while | It reads the prompt first (about 3,000 tokens/s); naming the ISTA model swaps models (15 to 27 s) | Normal. Stay on the default Swift model |
| Qwen reads big files, wanders off the step, or the session compacts | The step is too big, or it's reading too much | Stop it (Esc). Throw the build away and plan the step smaller |
| Qwen loops on the same failing check | The build skill gives up after 3 tries and writes it under Doubts | Let it hand off; verify decides |
| A test fails on a timeout | Slow machine or parallel load | CLAUDE.md's rule: `$env:TEST_TIMEOUT=30000`, doubling up to 240000. `pnpm speed:check` shows the machine's state |
| "Invalid hook call" in a component test | Vitest started from a lowercase `c:` path | Run from `C:\3d-maker-suite` (`pnpm check:changed` already does) |
| `e2e/catalog-row.e2e.ts` fails on this PC | OrcaSlicer isn't installed here | Environmental, not a regression |
| `check:changed` runs unexpected checks | It picks them from the changed files | `pnpm check:changed --base <Base> --dry` shows the plan without running it |
| `/verify-step`: "a commit after Base isn't a WIP of this step" | A manual commit, or two steps built at once | Tell Claude what that commit is. It can verify on top without squashing, or you move the commit |
| `/verify-step`: "WIP commits are already on GitHub" | `dev` was pushed mid-step | Don't force-push. Ask Claude to finish with a normal commit on top, without squashing |
| `/release` refuses | A WIP commit on `dev`, or a step not `verified` | Verify the step first, or move it out of this plan with `/plan-step` |

### Recovery commands

- **The step's Base:** its `**Base:**` line. If it's lost: `git log --oneline -15`; the Base is the
  commit just before the first `wip(…): step N`.
- **What the builder changed:** `git diff --stat <Base>..HEAD`, then `git diff <Base>..HEAD`.
- **Throw a build away** (nothing pushed): `git reset --hard <Base>`. This deletes the step's WIP
  commits and any uncommitted changes. `PLAN.md` goes back too, because the Base, Handoff and Status
  were committed in the WIP.
- **Qwen stopped half-way without committing:** in the Qwen session, "continue /build-step N from
  where you stopped". Or set the work aside with `git stash -u` (you can get it back with
  `git stash pop`) and build again.
- **Undo a verify you regret** (not pushed): `git reflog` lists where `HEAD` was before the squash;
  ask Claude to reset there.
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
| `plans/real-world-tests.md` | Hardware tests still to run (R1…) | Steps that can't run on real hardware |
| `plans/backlog-map.md` | Backlog item → step (local only) | `/plan-step` |
| `CLAUDE.md` | Golden rules, checks, test timeouts, docs rules | You or Claude |
| `C:\llama\README.md` | The Qwen server: start, stop, logs, speeds | You |
| Plan history | Plans 4.1.0 to 6.5.0 | `git show b9acda84:PLAN.md` |
