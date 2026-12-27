---
name: verify-step
description: Verify a built PLAN.md step as its Verifier - review the builder's WIP commits, re-run the checks, fix small problems or send the step back as rework, then squash it into one conventional commit. Run as /verify-step N.
argument-hint: <step number>
disable-model-invocation: true
---

# Verify step $ARGUMENTS

You are the reviewer of work a builder (usually the local Qwen model) did from the step's work order.
Don't trust its Handoff: read the diff and run the checks yourself.

## 1. Read and guard

- Read only the step's section in `PLAN.md` (`### Step $ARGUMENTS - ` up to the next `### `).
  Status must be `built`; otherwise stop and tell the user. Note the round: one more than the number
  of lines in its **Verify log**.
- `git branch --show-current` is `dev` and `git status --porcelain` is empty. Otherwise stop and ask.
- `git fetch -q origin dev`, then `pnpm step $ARGUMENTS`: it lists this step's WIP commits, oldest
  first. If it finds none, they are already on GitHub or misnamed: stop and ask the user.
- Other steps' commits may sit between and after them, because steps are built back to back. They
  aren't part of this review. If `pnpm step` shows an older step that is also `built`, mention it and
  go on: the order is better oldest first, but any order works.

## 2. Review

- Round 1: `git show --stat <hash>`, then `git show <hash>`, for each of the step's commits. A later
  round: only its commits after the last `fix list round` one, plus a check that every Fix list item
  is done. Never diff against `HEAD`: that mixes in the other steps.
- The files on disk hold the later steps too. If one of them already changed a line you want to fix,
  fix it as it is now, at the top of `dev`. Never check out an older commit.
- Check against the step: every **Scope** item, the **i18n** keys, the **Tests**, the **Docs**, and
  each **Done when** line. Answer every Doubt in the Handoff.
- Check against CLAUDE.md's golden rules:
  - no text in components (only `t()`), no sentences glued from pieces, `_one`/`_other` plurals,
    `lib/format.ts` for numbers, money and dates;
  - lists are `DataTable` with their search, filters and sort in the **Filters & Order** card above the list; dropdowns are `Combobox`; hints use the (i) icon;
  - every control is a component of `docs/design/components.md` with one of its variants (anything clickable with a text is a `Button`, a `Menu` with `text`, or a link), and a new or changed component has its section there;
  - canonical Tailwind: run getDiagnostics on the changed `.tsx` files if the tool is available;
  - core and apps import no vendor adapter outside the two registries; types come from the zod schemas;
  - DB changes have a generated migration, and no applied migration was edited;
  - no secret is logged or returned;
  - mobile and keyboard still work (labels, roles, focus);
  - tests cover the new behaviour, and none was skipped, deleted or loosened (`.skip`, `.only`, a
    weaker `expect`, a longer timeout written into a test);
  - docs follow the code: the wiki page and screenshots, and the docs the step's Docs line names.
- **Look at the screens** the step changed: open each at 1280 and 390 px, in light and dark, with Playwright
  screenshots saved outside the repo, and compare every new control with the same kind of control on that
  page. A control that doesn't match the design system is a reason to fix it (small) or send the step back
  (structural). A step that changes no screen skips this. Name what you looked at in the Verify log line.
- Run the step's **Checks** command yourself (PowerShell, `C:\3d-maker-suite`), with CLAUDE.md's
  timeout rules.
- A failure that comes from a **later** built step isn't this step's: don't fix it here. Add it to
  that step's Handoff, under Doubts, and commit only `PLAN.md` as
  `wip(plan): step <that step> - note from step $ARGUMENTS`. If that step is already `verified`, fix
  it here.

## 3. Decide

- **Fix it yourself** when every problem is small and local: text not in i18n, a wrong class or
  component on one spot, a lint or type error, a missing wiki line, one test to correct.
- **Send it back** (`rework`) when a problem is structural: the wrong approach or component across
  files, a missing part of the Scope, missing tests, or many failing checks.
  1. Replace `**Fix list:** -` with numbered items, `- [ ] N. path: what is wrong → what to do (copy from …)`.
     In a later round, add the new items under the old ones.
  2. Add a Verify log line: `- Round R · rework · <why, in one line>`.
  3. Set Status to `rework`, run `pnpm step --table`, commit only `PLAN.md` as `wip(plan): step $ARGUMENTS - fix list round R`.
  4. Run `pnpm step`. Tell the user which steps on its Verify line can still be verified now, and
     that `/build-step $ARGUMENTS` waits for the next switch to Qwen. Name the built steps whose
     **Needs** is this step: those are better verified after its rework. Stop here.
- **Take it over** in round 3 (two rework rounds already): fix everything yourself.
- A mistake the builder could make again: add one line to "Mistakes seen" in `docs/dev/builder.md`.

## 4. Finish (verified)

1. If you changed code, run the Checks again until they pass.
2. In the step: Status `verified`; add a Verify log line
   `- Round R · verified · <clean | small fixes | taken over> · <what you fixed, or "nothing">`;
   replace the Handoff and Fix list bodies with `-` (the commit keeps the detail). Then run
   `pnpm step --table` to update the Summary table.
3. Commit everything (`git add -A`) with the step's **Commit** line as the subject, a short body (what
   changed for the user, the checks and timeouts used, the docs changed), and the attribution lines
   the session gives.
4. Right after it: `pnpm step $ARGUMENTS --squash`. It folds the step's WIP commits into that commit
   and keeps the other steps' commits; the files don't change. Never squash with `git reset` or
   `git rebase`: that swallows the other steps. If it says the step stays in parts, that's fine.
   `pnpm step $ARGUMENTS` then finds no WIP commit, and `git status --porcelain` is empty. Don't push.
5. Report briefly: the outcome, what you fixed, the checks with their scope and timeouts, the docs
   changed, and anything out of scope for a later step. Then, from `pnpm step`, the next command:
   `/clear` and the next step on its Verify line (with its Verifier's model and effort); if none is
   left, the steps on its Build line. Don't start the next step yourself.
