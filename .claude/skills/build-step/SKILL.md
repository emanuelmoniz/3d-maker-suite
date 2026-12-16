---
name: build-step
description: Build one PLAN.md step as its Builder - implement it, run its checks, commit it as WIP and hand off to the verifier. Run as /build-step N.
argument-hint: <step number>
disable-model-invocation: true
---

# Build step $ARGUMENTS

Do these steps in order. Don't skip any, and don't do anything the step doesn't ask for.

1. **Find the step.** Grep `PLAN.md` for `### Step $ARGUMENTS - ` and read only that section, up to
   the next `### `. Never read the rest of `PLAN.md` or anything in `plans/`.
   - Status `todo`: a new build. Status `rework`: do only the items in its **Fix list**.
   - Any other status: stop and tell the user the status.
2. **Check the tree.** `git status --porcelain` must print nothing and `git branch --show-current`
   must print `dev`. Otherwise stop and tell the user.
3. **Set the Base.** If the step's Base is `-`, run `git rev-parse HEAD` and put the full hash in its
   Base line. In `rework`, keep the Base as it is.
4. **Read.** `docs/dev/builder.md`, then the files in **Read first** and **Copy from**. Large file:
   Grep first, then Read only the part you need.
5. **Build.** Do the **Scope** items, the **i18n** keys, the **Tests** and the **Docs**, in that order,
   copying the patterns the step names. Use Edit for existing files. In `rework`: do only the Fix list
   and tick each item you did (`- [x]`).
6. **Check.** Run the step's **Checks** command (PowerShell, from `C:\3d-maker-suite`), with the
   step's Base in place of `<Base>`. If the getDiagnostics tool is available, run it on the `.tsx`
   files you changed and fix the Tailwind warnings too.
   - A failure: fix it and run the checks again.
   - A timeout: follow the timeout rule in CLAUDE.md (`$env:TEST_TIMEOUT`).
   - The same check still fails after 3 tries: stop fixing it and write it under Doubts with its error.
   - Never skip, delete or weaken a test to make it pass.
7. **Hand off.** Replace the step's `**Handoff:** -` (in `rework`, add a `Round N:` block under it):
   ```
   **Handoff:**
   - Changed: `path` - what (one line per file)
   - Checks: <the command> → PASS/FAIL per check
   - Doubts: <anything unsure, skipped, outside the step, or still failing; or "none">
   ```
8. **Status.** Set the step's Status to `built`.
9. **Commit, don't push.** `git add -A`, then
   `git commit -m "wip(<scope of the step's Commit line>): step $ARGUMENTS - <title>"`.
   Don't push, amend, squash or rebase. Don't set the step to `verified`.
10. **Reply** in at most five lines: the status, how many files changed, the checks result, the
    doubts, and "Next: `/clear`, switch to Claude, `/verify-step $ARGUMENTS`."
