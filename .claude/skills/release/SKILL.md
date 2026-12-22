---
name: release
description: Release 3D Maker Suite - an alpha pre-release tagged on dev, or a stable release with main fast-forwarded to dev. Releases every verified step and leaves the others (todo, built, rework) open. Holds the release checklist, the versioning and the branch rules. Run as /release alpha X.Y.Z-alpha.N or /release stable X.Y.Z.
argument-hint: alpha X.Y.Z-alpha.N | stable X.Y.Z
disable-model-invocation: true
---

# Release: $ARGUMENTS

## Rules

- **Versioning:** one plan = one release. Minor bump when the plan adds features, patch when it only
  fixes things, major only for a breaking change the user agreed to. Root, `apps/*` (the connector
  too, because a connector updates to its hub's version) and `packages/*` always carry the same version.
- **A release takes what is verified.** Every `verified` step goes in; a step that is `todo`, `built`
  or `rework` stays open in `PLAN.md` for a later release, and its `wip(` commits never reach the
  remote. Never wait for, verify or build a step as part of the release.
- **Branches:** steps commit to `dev`. A pre-release `vX.Y.Z-alpha.N` is tagged on `dev`. A stable
  `vX.Y.Z` is tagged on `main` after fast-forwarding `main` to the release commit. The release
  workflow fails on a tag on the wrong branch. Never force-push.
- **Checklist:** CONTRIBUTING.md, "Releases". Never tag while README or the docs still show the old
  version.

## Steps

1. **Guards.** On `dev`, tree clean. `git fetch origin dev`; `dev` must be `origin/dev` plus local
   commits (`git merge-base --is-ancestor origin/dev dev`), else stop and tell the user. `pnpm step`
   lists the open steps: they stay out of this release. If no step was verified since the last
   release, stop and say so.
2. **Cut the verified work.** `pnpm step --wip-last`. It puts the WIP commits on top of the verified
   ones (the files don't change) and prints the last verified commit, the **base**.
   - It stops when a verified commit changes the same lines as a WIP commit under it: tell the user
     the commit and the files it names, and stop. Verifying that step first is the way out.
   - A `Check:` line names a commit merged line by line next to a WIP's lines: read that file in the
     base (`git show <base>:<file>`) and make sure the verified change is whole and the WIP's lines
     are gone.
   - With WIP commits on top: `git switch -c release/<version> <base>`, then `pnpm install` (a WIP
     commit may have changed the dependencies). Everything up to step 7 happens on this branch.
     Without any: stay on `dev`.
3. **Filament data.** `pnpm filaments:update`. It refreshes `packages/adapters/ofd/bundle/ofd-filaments.json`
   from the Open Filament Database; if it says it kept the file, go on. The file goes into the release commit.
4. **PLAN.md.** The release step goes right after the last verified step (above the open ones): move
   its section if it isn't there. It is set to `verified` in step 7.
5. **CHANGELOG.** A new `## [version]` entry at the top listing every change since the last release,
   pre-releases included, and nothing of the open steps (`git log <last tag>..HEAD` is the list).
   Its notes become the GitHub release notes; preview them with
   `node scripts/release-notes.mjs <version>`. A stable entry adds only what changed since its last
   pre-release; the notes merge the pre-releases' sections. List the open tests from
   `plans/real-world-tests.md` as "Not tested on real hardware". Name the OFD version of the bundled
   copy (`version` at the top of that file): `Filament data: Open Filament Database <version>.`
6. **Versions and checks.** Set the version in the root, every `apps/*` and every `packages/*`
   `package.json`, and `Version X.Y.Z.` on README's Status line. Update the docs that name features
   or versions. Then `pnpm version:check`, `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`,
   `pnpm wiki:check`, then the full suite (`pnpm test`, then `pnpm test:e2e`) with CLAUDE.md's
   timeout rules. Every failure gets fixed before tagging, in a commit of its own on this branch
   (`fix(<scope>): ...`).
7. **Commit** `chore: release <version>`: the CHANGELOG, the versions, the filament data file and
   `PLAN.md` with the release step `verified` and `pnpm step --table` run. This commit is the
   **release commit**.
8. **Push and tag** the release commit (`HEAD`), on `release/<version>` or `dev`:
   - Alpha: `git push origin HEAD:dev`, `git tag v<version>`, `git push origin v<version>`.
   - Stable: `git push origin HEAD:dev HEAD:main` (both fast-forwards), `git branch -f main HEAD`
     (or `git fetch origin main:main`), `git tag v<version>`, `git push origin v<version>`.
9. **Back to `dev`** (only with a release branch): `git switch dev`, `git fetch origin dev`,
   `pnpm step --wip-last`. It moves the WIP commits onto the release commit, and the files take in
   the release's changes. Read its `Check:` lines as in step 2. Then `git branch -D release/<version>`,
   `pnpm install`, and check `git log --oneline origin/dev..dev` holds only the WIP commits. If it
   stops, the release is still out: leave `dev` as it is and tell the user the commit and files.
10. **Watch.** Check the workflow run (`gh run watch`) and that the release is the latest (a
    pre-release for an alpha). For a stable release, also check the wiki publish.
11. **Stable only, after the release is out:** replace `PLAN.md` with the open plan for the next
    version: the same header, "Summary" (with its two `steps:` markers) and "How this plan works", a
    history line naming the release commit (`git show <hash>:PLAN.md`), a "Steps" section with the
    steps still open, unchanged, and the unnumbered release step. Run `pnpm step --table`, then
    commit it as `chore(plan): start <next version>` on `dev`.
12. **Report** the version, the tag, the run's result and the release link, which steps went in, and
    which stayed open.
