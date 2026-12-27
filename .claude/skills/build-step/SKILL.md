---
name: build-step
description: Build one PLAN.md step as its Builder - implement it, run its checks, commit it as WIP and hand off to the verifier. Run as /build-step N.
argument-hint: <step number>
disable-model-invocation: true
---

# Build step $ARGUMENTS

Do these steps in order. Don't skip any, and don't do anything the step doesn't ask for.

**Think briefly, then act.** Thinking counts toward the length limit of a reply, and a reply that hits
it is cut off and its planning is lost:
- Plan only the next Scope item, in a few lines, then make its edit. Don't plan the whole step first:
  the step already holds the design.
- Never draft code or whole files while thinking. Write them straight into the file with Edit or Write.
- Don't go back over a decision you already made. If something is unclear, look at the code or write it
  under Doubts.
- A new file over about 200 lines: Write its first part so that it is valid on its own, then add the rest
  with Edit, one part per reply. Don't split code into more files only for this.

1. **Find the step.** Grep `PLAN.md` for `### Step $ARGUMENTS - ` and read only that section, up to
   the next `### `. Never read the rest of `PLAN.md` or anything in `plans/`.
   - Status `todo`: a new build. Status `rework`: do only the items in its **Fix list**.
   - Any other status: stop and tell the user the status.
   - **Needs** names a step: Grep that step's Status. If it is `todo`, stop and tell the user to
     build it first.
2. **Check the tree.** `git status --porcelain` must print nothing and `git branch --show-current`
   must print `dev`. Otherwise stop and tell the user.
3. **Know what else is here.** Other steps may be built and not verified yet: their `wip(` commits
   stay as they are, and their code is part of the app now. Never undo it, also in a `rework` of an
   older step. By hand, change only your own step's section in `PLAN.md`.
4. **Read.** `docs/dev/builder.md`, then the files in **Read first** and **Copy from**. Large file:
   Grep first, then Read only the part you need.
5. **Build.** Do the **Scope** items, the **i18n** keys, the **Tests** and the **Docs**, in that order,
   copying the patterns the step names. Use Edit for existing files. In `rework`: do only the Fix list
   and tick each item you did (`- [x]`).
5b. **Look at it.** A step that changes a screen: open each changed screen at 1280 and 390 px, in light and
   dark, with Playwright screenshots saved outside the repo (a temp folder), and look at them. Compare every
   new control with the same kind of control on that page (a button next to its buttons, a menu trigger
   next to its menus): the same component, the same look. Anything that doesn't match the design system
   (`docs/design/components.md`) is fixed now. A step that changes no screen skips this.
6. **Check.** Run the step's **Checks** command (PowerShell, from `C:\3d-maker-suite`). If the getDiagnostics tool is available, run it on the `.tsx`
   files you changed and fix the Tailwind warnings too.
   - A failure: fix it and run the checks again.
   - A timeout: follow the timeout rule in CLAUDE.md (`$env:TEST_TIMEOUT`).
   - The same check still fails after 3 tries: stop fixing it and write it under Doubts with its error.
   - It fails only because of another step that is built but not verified: don't fix it. Write it
     under Doubts with that step's number.
   - Never skip, delete or weaken a test to make it pass.
7. **Hand off.** Replace the step's `**Handoff:** -` (in `rework`, add a `Round N:` block under it):
   ```
   **Handoff:**
   - Changed: `path` - what (one line per file)
   - Checks: <the command> → PASS/FAIL per check
   - Doubts: <anything unsure, skipped, outside the step, or still failing; or "none">
   ```
8. **Status.** Set the step's Status to `built`, then run `pnpm step --table` (it updates the Summary
   table at the top of `PLAN.md`; never edit that table by hand).
9. **Commit, don't push.** `git add -A`, then
   `git commit -m "wip(<scope of the step's Commit line>): step $ARGUMENTS - <title>"`.
   Don't push, amend, squash or rebase. Don't set the step to `verified`.
    The message must start exactly like this: `pnpm step $ARGUMENTS` finds the step's commits by it.
10. **Reply** in at most five lines: the status, how many files changed, the checks result, the
    doubts, and what is next. Run `pnpm step` for that: if its Build line names another step, "Next:
    `/clear`, `/effort <its level>`, `/build-step <it>`" (the Local builder's level in the Qwen
    profile, the Claude builder's model and level in Claude; a step whose Local builder is `none`
    needs Claude); if not, "All built. Switch to Claude, `/clear`, `/verify-step <the first on its
    Verify line>`." Don't start the next step yourself: when `pnpm step run` started this session,
    it starts the next one.
