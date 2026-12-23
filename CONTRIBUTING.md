# Contributing

Thanks for helping. Read [docs/architecture.md](docs/architecture.md) and the ADRs in [docs/adr](docs/adr/) first; they explain the rules this project keeps.

## Setup

```bash
pnpm install
pnpm dev            # server + web, watch mode
pnpm test           # unit tests (Vitest)
pnpm test:e2e       # Playwright
pnpm lint           # Biome
pnpm typecheck
pnpm i18n:check     # missing or unused translation keys
pnpm wiki:check     # wiki links, anchors, images, sidebar and route map
pnpm docs:dev       # the documentation site from wiki/, live at http://localhost:5173/3d-maker-suite/
pnpm docs:build     # the same site, built into site/dist
pnpm guide:build    # the copy the app serves at /guide/, built into apps/web/dist/guide (after the web build)
```

A slow or busy machine (a laptop on battery, say) can make the heavier tests (files, git, SQLite, the mock slicer) miss Vitest's 5 s default timeout. Run `pnpm speed:check` to see CPU load, memory and power, then set `TEST_TIMEOUT=<ms>` for longer timeouts or `TEST_TIMEOUT=0` for none (PowerShell: `$env:TEST_TIMEOUT=0; pnpm test`). It sets the test, hook and `expect.poll` timeouts and skips wall-clock speed checks. It reaches `pnpm test:e2e` too (Playwright's test and `expect` timeouts) and a test's own limit, via `testTimeout(ms)` from `test-timeout.ts`; use that helper for any limit you hard-code. `pnpm test` without it stays the strict run that CI does, so run that before you push. Guard a speed check of your own with `if (!process.env.TEST_TIMEOUT)`; a polling helper with its own deadline should wait `Number(process.env.TEST_TIMEOUT) || Infinity` when it is set.

Database changes go through Drizzle migrations only: `pnpm db:generate`, then `pnpm db:migrate`. Never edit a migration that was already applied.

Before a release, run the release journeys on a copy of real data. The file is only read and never committed; the copy's alert delivery is removed, its integrations are off or fake, and its project roots point at a temp folder, so nothing gets mailed or deleted:

```bash
REAL_DB=/path/to/app.sqlite pnpm vitest run apps/server/src/release.test.ts
REAL_DB=/path/to/app.sqlite pnpm exec playwright test real-data   # after building the web app
```

Without `REAL_DB`, `release.test.ts` runs on made-up rows (as in CI) and `real-data.e2e.ts` is skipped.

## Ground rules

- `packages/core` and `apps/*` never import from a vendor adapter.
- No hard-coded UI strings. Every text goes through i18next keys in `apps/web/src/locales/en/*.json`.
- Zod schemas in `packages/core/src/schemas` are the only type source.
- Secrets are encrypted at rest and never logged or returned by the API.
- Commit messages follow Conventional Commits, for example `feat(printers): add comment pinning`.
- **User docs live only in `wiki/`**, and follow [the wiki guide](docs/wiki-guide.md). It is the source of the [documentation site](https://emanuelmoniz.github.io/3d-maker-suite/), where users read the guide, and of the GitHub wiki, its mirror. Never edit the wiki on GitHub, and don't add a user guide to `docs/`: the files there are short pointers to the wiki, kept for the Help links of installed versions. A change users see updates its wiki page (and screenshots) in the same commit; run `pnpm wiki:check` after it.

## How to add an adapter

An adapter is a vendor package in `packages/adapters/<vendor>`. It implements interfaces from `packages/core/src/integrations`.

1. Create the package (copy `packages/adapters/mock` as a starting point). Export an `IntegrationAdapter` with `id`, `kind`, `capabilities`, `configSchema` and `secretsSchema`, plus `login` and `create` for an account (`kind: "cloud"`), `create` for a printer on the network (`kind: "host"`, e.g. `packages/adapters/moonraker`) or `library` for a slicer folder (`kind: "local"`). A vendor with both ships two adapters.
2. Declare and implement only the capabilities the source really has. Return DTOs; never touch the database.
3. Validate every vendor response with zod. Map failures to `IntegrationErrorCode`, so the UI can show a message.
4. Add `"@3d-maker-suite/adapter-<vendor>": "workspace:*"` to `apps/server/package.json`, then register it in `apps/server/src/integrations/registry.ts`. That file is the only place that imports adapters.
5. Add the UI name under `integrations:adapters.<id>.name` in `apps/web/src/locales/en/integrations.json`.
6. Add tests for the adapter with recorded or fake responses. No live calls in CI.
7. An adapter that uses another project's data or code adds it to the README's Credits, with its licence's notice in `licenses/` when the licence asks for it.

## How to add a language

1. Copy `apps/web/src/locales/en/` to `apps/web/src/locales/<code>/` (for example `de`) and translate the values. Keep the keys identical.
2. Run `pnpm i18n:check`.
3. Register the language's `common` and `nav` bundles in `apps/web/src/i18n.ts`. Feature namespaces load on demand from the folder.
4. Plurals are i18next suffix keys (`key_one`, `key_other`, plus `_zero`, `_two`, `_few` or `_many` where the language has them), resolved by `Intl.PluralRules` (ADR-0004); dates and numbers go through `Intl`. Never concatenate sentences.

Known gap: `common` and `nav` are bundled for English only in `i18n.ts`. Make them lazy like the other namespaces before shipping a second language.

## Pull requests

- Keep the change small and focused on one step.
- Tests, lint, typecheck and `pnpm i18n:check` must pass.
- Describe how you checked the change in the UI, if it touches the UI.

## Releases

Maintainers tag a version after the release checklist below. Do the steps in this order:

1. Add the entry to [CHANGELOG.md](CHANGELOG.md) as the newest `## [X.Y.Z]` heading.
2. Bump `version` in the root `package.json` and every `apps/*` and `packages/*` `package.json` (all the same version).
3. Put `Version X.Y.Z.` on the status line of [README.md](README.md).
4. Check the docs that name features or versions (README features, the wiki pages in `wiki/`, the screenshots if the UI changed).
5. Write the CHANGELOG entry so it lists everything that differs from the last release: the workflow publishes it as the GitHub release notes (`node scripts/release-notes.mjs X.Y.Z` previews them). A stable release's notes merge in all its pre-releases' sections.
6. **Filament data.** `pnpm filaments:update`. It refreshes `packages/adapters/ofd/bundle/ofd-filaments.json` from the Open Filament Database; if it says it kept the file, go on. The file goes into the release commit.
7. Run `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`, `pnpm test` and `pnpm version:check`, and wait for CI on `dev` to pass before tagging. The release workflow runs it too and fails on a mismatch or on a tag that isn't `v` plus the version.
8. If a new OrcaSlicer is out, open it once on a Windows PC and run `pnpm vitest run packages/slicer-presets/src/opc.test.ts`. Its real-install test reads that machine's `.opc` files, whose format is private ([ADR-0013](docs/adr/0013-managed-slicer.md)).

- **Stable** (`vX.Y.Z`) is tagged on `main`. Fast-forward `main` to `dev` first.
- **Pre-release** (`vX.Y.Z-alpha.N`) is tagged on `dev`.
- A release takes the verified plan steps only. The `wip(` commits of steps still being built stay local: `pnpm step --wip-last` moves them above the verified commits, the release is cut from the commit under them, and they move onto the release commit afterwards.

The release workflow runs the checks, builds the app and connector installers and their update zips on every OS (each one installed and started once), attaches them with a source archive, `SHA256SUMS` and GitHub artifact attestations to the GitHub release (a suffixed tag is marked as a pre-release) and publishes the Docker image to `ghcr.io/emanuelmoniz/3d-maker-suite`. A stable release then publishes `wiki/` to the GitHub wiki. The workflow fails if a tag is on the wrong branch. The in-app update check reads these releases: stable users see only stable ones, dev users see pre-releases too (see [ADR-0009](docs/adr/0009-updates.md)).
