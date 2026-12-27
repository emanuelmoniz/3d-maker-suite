# 3D Maker Suite

Local-first manager for 3D printing: printers, maintenance, filament, projects, prints, costs and stats.

- Display name: **3D Maker Suite** (use this in the UI, docs and README)
- Repo / CLI / folder name: `3d-maker-suite`
- Workspace package scope: `@3d-maker-suite/*` (e.g. `@3d-maker-suite/core`)
- i18n key for the app name: `common:appName` (never hard-code the name in components)

Runs locally on the user's PC (Windows, macOS, Linux) or in Docker on a NAS or server. Public GitHub repo. Brand-agnostic core; Bambu Lab is the first integration (Bambu Cloud first).

## Golden rules
- **Core is brand-agnostic.** `packages/core` and `apps/*` never import from a vendor adapter, except the two registries: `apps/server/src/integrations/registry.ts` and the connector's printer and spool library adapters in `apps/connector/src/sources/registry.ts`. Vendors live only in `packages/adapters/<vendor>` and implement interfaces from `packages/core/src/integrations`.
- **No hard-coded UI strings.** Every user-facing text goes through i18next keys (`apps/web/src/locales/en/*.json`). Only EN ships for now, but code must stay multi-language ready (no string concatenation for sentences, plurals as i18next suffix keys (`key_one`, `key_other`; ADR-0004), locale-aware dates/numbers/currency).
- **One source of truth for types:** zod schemas in `packages/core/src/schemas` → used by API validation, OpenAPI and frontend.
- **DB changes only via Drizzle migrations.** Never edit an applied migration.
- **Secrets** (cloud tokens) are encrypted at rest and never logged or returned by the API.
- **Responsive and accessible:** mobile-first, keyboard navigable, light/dark themes via CSS variables.
- **Canonical Tailwind classes.** Use a registered theme token's utility (`accent-accent`, `wrap-anywhere`) over the arbitrary-value or longhand form (`accent-[var(--accent)]`, `[overflow-wrap:anywhere]`), and don't stack utilities that set the same CSS property (e.g. `outline` with `outline-2`). Biome's linter doesn't catch these; check the tailwindcss-intellisense diagnostics (Problems panel / pasted VS Code diagnostics) for any file you touch.
- **The design system is `docs/design/`.** Tokens, components and patterns are there; use a token and an existing component before writing classes of your own. Every control on a screen is a component of `docs/design/components.md` with one of its variants; anything clickable with a text is a `Button`, a `Menu` with `text`, or a link; a new or changed component gets its section there in the same commit (`pnpm design:check` fails on a component no design doc names). The container spaces a page's cards (`grid gap-6` on an item's page, `gap-4` in settings and forms); a card never brings an outer margin.
- **Every list is a `DataTable` and looks like the others.** Search, filters and sort live in the **Filters & Order** card `DataTable` draws above the list from the same column settings (`filterValue`, `filterOptions`, `sortValue` in client mode; `filter`, `sort` with `server`; the title column's text filter is the search box), closed at first; a page never adds its own bar. The card stays at the top of the window while scrolling, with the bar of ticked rows under it; a page puts its own messages for the list (a bulk change's result) in `DataTable`'s `notice`, never in a sticky element of its own. A list's start order is `defaultSort` (`server.defaultSort`; in client mode the title column unless set), shown in Order. Rows are cards (ADR-0028), with no pictures in them (thumbnails, logos); a color in a card is a `ColorChip`; and a tag its own pill. A card is one line under the headers when every card fits, else several lines with the title (the `title` column) on top and each other field under its label; `DataTable` measures and picks, never a list that scrolls sideways. The tags column (`fit`) asks for no width of its own and never breaks a one-line list: what fits shows, the rest behind **+x** (hover, focus or press shows them). Row actions are a column with `rowActions` (`corner` for icon buttons, `row` for buttons with text). Deleting a row is always the red trash icon in the corner, never a text button; a module's list lets rows be ticked and acted on together (`archiveColumn`, or `select` with `DeleteBar` when rows can't be archived). A column that should keep a width shared with other lists sets `width` (`"16rem"`), never classes. A new table copies an existing list page (e.g. Clients, Hub devices), not its own layout.
- **Dropdowns are the searchable `Combobox`.** Every pick list in the UI is the `Combobox` component (type-to-filter, the same design across the app) — never a bare `<select>` or a hand-rolled list. A pick-and-add field is a visible label, the Combobox and an Add button in a `flex gap-2` row (the quote page's Project field). Before adding a dropdown, copy an existing one on the same page (e.g. the Preview file field on the project edit page).
- **One save bar, the same on every page.** A page or form saves with `SaveBar` (a settings page with `SavePage`), which stays in view at the bottom of the screen from the first edit on. Put it straight in the form or page, never in a `div` of its own (it could not stay in view); its place in a grid goes in its `className`. Never a page's own Save button at the end. Dialogs keep their own Save and Cancel.
- Keep things small: no new dependency without a short reason in the PR/commit message.

## Stack
- pnpm workspaces monorepo, TypeScript (strict), Node 22 LTS
- Server: Fastify, zod, @fastify/swagger, Drizzle ORM + better-sqlite3, croner (jobs), pino (logs)
- Web: React + Vite, TanStack Router + TanStack Query, Tailwind + shadcn/ui, i18next, Recharts, @react-three/fiber + drei (3D)
- Files: yauzl + fast-xml-parser (3MF), node:fs recursive watch (folder watching)
- Quality: Biome, Vitest, Playwright, GitHub Actions

## Layout
```
apps/server        Fastify API, jobs, serves built web app
apps/web           React SPA
apps/connector     workstation connector for the hub (ADR-0014): status page, event stream
packages/core      domain model, schemas, services, integration interfaces
packages/db        Drizzle schema + migrations
packages/3mf       3MF parser (pure, tested)
packages/host      node-only helpers for server + connector: autostart, zip, secrets, bundle download
packages/adapters/bambu   Bambu Cloud + Bambu Studio adapter
docs/              ADRs (docs/adr), user docs
wiki/              the user guide's only source: the docs site (GitHub Pages) and the GitHub wiki mirror (guide: docs/wiki-guide.md)
site/              VitePress config that builds the docs site from wiki/ (output site/dist)
plans/             real-world-tests.md (hardware tests still to run, R1...); backlog-map.md (local, gitignored)
docs/dev/          builder.md (the builder's cookbook: which code to copy for each kind of change); workflow.md (the plan/build/verify cheat sheet)
```

## Commands
- `pnpm dev` - server + web in watch mode
- `pnpm start` - production build, one command for end users
- `pnpm test` / `pnpm test:e2e`
- `pnpm check:changed [--base <ref> | --step <N>] [--e2e <specs>]` - the checks below, picked from the files changed since `<ref>` (default: the working tree against HEAD), or by plan step N only
- `pnpm step [--table | --wip-last | <N> [--squash]]` - the open steps and what to run next; a step's WIP commits; `--squash` folds them into one (the verifier's last action); `--table` rewrites PLAN.md's Summary table; `--wip-last` puts the WIP commits on top of the verified ones (the release cuts there)
- `pnpm step run <build|verify|pipeline> <N,N|N-M> [--dry-run] [--claude]` - builds or verifies several steps one after the other, each in a fresh headless session with its own model and effort (Qwen when it answers, else asks to use the Claude builder); `pnpm step run --status` shows a run in progress (docs/dev/workflow.md, "Run a batch by itself")
- `pnpm speed:check` - quick machine check (CPU load, memory, power, benchmark), useful when tests time out
- `pnpm screenshots` - regenerates `docs/images/*.png` for the README and the wiki (`wiki-<screen>.png`, one per screen of the route map; not part of e2e or CI)
- `pnpm lint` / `pnpm format`
- `pnpm db:generate` / `pnpm db:migrate`
- `pnpm i18n:check` - missing/unused translation keys
- `pnpm design:check` - the design system's rules (docs/design/foundations.md)
- `pnpm wiki:check` - wiki links, anchors, images, sidebar and route map (pending pages are listed, `--strict` fails on them)
- `pnpm docs:dev` / `pnpm docs:build` - the documentation site from `wiki/`, live or built into `site/dist`
- `pnpm guide:build` - the copy of that site the app serves at `/guide/` (built into `apps/web/dist/guide`, after the web build; the release build and the Dockerfile run it)

## Workflow
- Work is driven by `PLAN.md`, which holds only the open plan. Read **only the step you're on**. Never read `plans/backlog-map.md` or the plan history unless asked.
- **Every step runs plan → build → verify (standing rule):**
  - **Plan** (Claude): `/plan-step <request>` writes each step as a work order (files, code to copy, i18n keys, tests, docs, checks, Builder and Verifier). The request can be a list of requirements: Claude divides it into steps. "Add this to the plan: ..." means `/plan-step`; "release alpha" adds an alpha release step. An open plan ends with an unnumbered release step.
  - **Build** (the step's Local builder, the local Qwen model in the "Qwen local" profile, or its Claude builder when Qwen isn't running or the Local builder is `none`; every step names both): `/build-step N` builds it, runs its checks, fills the Handoff and commits it as `wip(<scope>): step N - ...`. Status `built`.
  - **Verify** (the step's Verifier, Claude): `/verify-step N` reviews the diff, re-runs the checks, fixes small problems itself or sends the step back as `rework` with a Fix list (it takes the step over after two rounds), then squashes the step's WIP commits into one conventional commit (`pnpm step N --squash`). Status `verified`.
  - **PLAN.md's Summary table is generated.** After any change to a step (added, built, rework, verified, released, or edited by hand) run `pnpm step --table` before the commit; never edit the table itself.
  - **Stages can be batched**, one command per step (by hand, or `pnpm step run`): plan several steps, build them one after the other, then verify them one after the other. So `dev` can hold the WIP commits of several steps: touch only your own step's, and never squash with `git reset` or `git rebase`.
  - **A release's last step is its closing step** (`**Closing step:** yes`: the sideways test, the route tests and `pnpm screenshots`, once). New steps of that release go above it, and `/plan-step` adds them to its Needs and Scope in the same edit; `pnpm step run` runs a step's open Needs first (from 6.7.0 Step 43), so a pipeline naming the closing step runs the whole release.
  - **Never push `dev` while a `wip(` commit is on it.** Only `/release` pushes, and only the verified work: a release takes every `verified` step, and the steps still `todo`, `built` or `rework` stay open for a later one.
- **Never read `BACKLOG.md`** unless the user asks; it's the user's private notes (gitignored).
- **A real-hardware part that can't run** doesn't block a step: verify it anyway and add or extend an R-test in `plans/real-world-tests.md`.
- **What to check depends on what the step changed (standing rule).** Don't ask the user which tests to run; `pnpm check:changed` picks them.
  - Only `wiki/` or Markdown docs: `pnpm wiki:check`.
  - The route map (`packages/core/src/wikiRoutes.ts`): `pnpm wiki:check`, `pnpm lint` and `pnpm typecheck`.
  - Wiki tooling (its scripts, workflows and the site in `site/`): the tooling's own tests, `pnpm lint`, `pnpm typecheck` and `pnpm docs:build`; `pnpm screenshots` too if the screenshots script changed.
  - Anything else the app runs (`apps/*`, `packages/*`): the affected tests below, `pnpm lint`, `pnpm typecheck` (vitest does not typecheck; the release workflow fails on it), `pnpm i18n:check` and `pnpm design:check`.
- **Running tests (standing rule).**
  - Steps between releases: only the affected tests (`vitest related <changed files> --run`), plus the e2e specs that cover the changed screens.
  - A release, pre-release on `dev` or stable on `main`: the full suite (`pnpm test` and `pnpm test:e2e`).
  - Always start with the default limits (Vitest 5 s per test, Playwright 30 s per test and 5 s per check, and the limit a slow test sets for itself), and watch the run while it goes.
  - As soon as a test fails on a timeout, stop the whole run. Start the tests that haven't passed yet again with `TEST_TIMEOUT` at double the limit that test failed at, and at least 30000 (PowerShell: `$env:TEST_TIMEOUT=30000; pnpm test`). Double it on each new timeout, up to 240000. A test that still times out at 240000 counts as a failed test. The env var reaches Playwright too, stretches polling helpers and skips speed checks.
  - Any other failure: fix the bug or the test, then re-run it until it passes. Never skip or weaken a test to get it to pass.
  - New tests follow the same timeout rules as the existing ones. Say in the summary which scope and timeouts were used.
- A step is finished when `/verify-step` marks it `verified`: the checks for what it changed pass, docs updated, one conventional commit (`feat(printers): ...`).
- **Docs follow the code, in the same commit.** A step that adds or changes something a user sees or does (a page, a field, a setup flow, a rule such as "one printer per source") or an API or design decision updates every doc that describes it: the user page in `wiki/` (setup steps, what it reads, limits; user guides live only there, and the files in `docs/` are pointers to it), the hub pages (`Hub-Setup`, `Connector-Setup`, `Hub-Management`) when the hub or a connector is involved, `docs/architecture.md` for APIs and data flow, the ADR it changes (amend it, saying which step), and README's feature list and support matrix. Search `wiki/`, `docs/` and README for the feature's names and the UI labels it renames or removes; stale text found on the way, also from earlier steps, gets fixed too. Say in the summary which docs changed.
- **The wiki follows the code (standing rule).** `wiki/` is the source of the documentation site, where users read the guide, and of the GitHub wiki, its mirror. Once a page exists there, any step that changes what it describes (a page, section, field, button, label, right, setup flow or limit) updates that page and its screenshots in the same commit, **before the step is verified**. A new app page gets its wiki section and Help link in the same step. Never edit the wiki on GitHub, because the next publish overwrites it (the site and the wiki publish together). Don't rename a wiki page or a heading the app links to without updating the route map and leaving a pointer page. If a step needs no wiki change, say so in the summary.
- Steps commit to `dev`, never `main`. Releases, versioning and branches: the `/release` skill (it holds the checklist from CONTRIBUTING.md#releases).
- If a step visibly changes a page that has a README screenshot, re-run `pnpm screenshots` and commit the images in `docs/images`.
- If something is out of scope for the current step, note it in the summary (the Handoff's Doubts, for a builder) instead of doing it.
- Prefer Context7 MCP for library docs over guessing APIs.
- Keep summaries short: what changed, how to verify, any open questions.
