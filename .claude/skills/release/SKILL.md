---
name: release
description: Release 3D Maker Suite - an alpha pre-release tagged on dev, or a stable release with main fast-forwarded to dev. Holds the release checklist, the versioning and the branch rules. Run as /release alpha X.Y.Z-alpha.N or /release stable X.Y.Z.
argument-hint: alpha X.Y.Z-alpha.N | stable X.Y.Z
disable-model-invocation: true
---

# Release: $ARGUMENTS

## Rules

- **Versioning:** one plan = one release. Minor bump when the plan adds features, patch when it only
  fixes things, major only for a breaking change the user agreed to. Root, `apps/*` (the connector
  too, because a connector updates to its hub's version) and `packages/*` always carry the same version.
- **Branches:** steps commit to `dev`. A pre-release `vX.Y.Z-alpha.N` is tagged on `dev`. A stable
  `vX.Y.Z` is tagged on `main` after fast-forwarding `main` to `dev`. The release workflow fails on
  a tag on the wrong branch.
- **Checklist:** CONTRIBUTING.md, "Releases". Never tag while README or the docs still show the old
  version.

## Steps

1. **Guards.**
   - On `dev`, tree clean.
   - No `wip(` commit in `git log origin/dev..dev`. Every step in `PLAN.md` before this release is
     `verified` (or in its "Done before" list). Otherwise stop and tell the user which ones aren't.
2. **CHANGELOG.** A new `## [version]` entry at the top listing every change since the last release,
   pre-releases included. Its notes become the GitHub release notes; preview them with
   `node scripts/release-notes.mjs <version>`. A stable entry adds only what changed since its last
   pre-release; the notes merge the pre-releases' sections. List the open tests from
   `plans/real-world-tests.md` as "Not tested on real hardware".
3. **Versions.** Set the version in the root, every `apps/*` and every `packages/*` `package.json`,
   and `Version X.Y.Z.` on README's Status line. Update the docs that name features or versions.
4. **Checks.** `pnpm version:check`, `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`,
   `pnpm wiki:check`, then the full suite (`pnpm test`, then `pnpm test:e2e`) with CLAUDE.md's
   timeout rules. Every failure gets fixed before tagging.
5. **Commit** `chore: release <version>` on `dev`. In `PLAN.md`, set the release step to
   `verified` and run `pnpm step --table` (same commit).
6. **Push and tag.**
   - Alpha: push `dev`, tag `v<version>` on `dev`, push the tag.
   - Stable: fast-forward `main` to `dev`, push `main` and `dev`, tag `v<version>` on `main`, push
     the tag.
7. **Watch.** Check the workflow run (`gh run watch`) and that the release is the latest (a
   pre-release for an alpha). For a stable release, also check the wiki publish.
8. **Stable only, after the release is out:** replace `PLAN.md` with an empty open plan for the next
   version: the same header, "Summary" (with its two `steps:` markers) and "How this plan works", a history line naming this release's commit
   (`git show <hash>:PLAN.md`), an empty "Steps" section and the unnumbered release step. Run `pnpm step --table`, then commit it as
   `chore(plan): start <next version>` on `dev`.
9. **Report** the version, the tag, the run's result and the release link.
