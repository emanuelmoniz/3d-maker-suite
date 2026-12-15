# 3D Maker Suite - Development Plans 4.1.0, 4.1.1, 4.2.0, 5.0.0, 5.1.0, 5.2.0, 5.3.0, 5.4.0, 5.5.0, 5.6.0, 6.0.0, 6.1.0, Wiki, Wiki Install, 6.2.0, 6.3.0, 6.4.0, 6.5.0 and 6.6.0
Repo: `3d-maker-suite`

How to use:
- Run `/clear` before each step, set the model and effort shown, and paste the prompt.
- Steps marked **[plan mode]** start in Plan mode: review the plan, then approve it.
- Each step ends with a commit and a ticked checkbox.
- Each feature step adds its own e2e spec.
- Steps that change `packages/db/src/schema.ts`: back up the DB **before** editing it (`pnpm dev` applies new migrations to the real DB).
- Skills: `webapp-testing` for screenshots or browser checks, `frontend-design` for new visual pieces, `dataviz` for charts.

Versioning (default from now on):
- Stay on 4.x until 5.0.0 (the hub, an agreed major), then on 5.x until 6.0.0 (every printer, an agreed major), then on 6.x. **One plan = one release.**
- Minor bump (`4.Y.0`) when the plan adds features, patch bump (`4.Y.Z`) when it only fixes things. A major bump only for an explicit, agreed breaking change.
- During a plan: pre-releases `4.Y.Z-alpha.N` tagged on `dev`. Stable: fast-forward `main` to `dev`, tag `v4.Y.Z` on `main`.
- Keep the root and `packages/*` versions in sync when bumping.

Status legend: `[ ]` todo · `[x]` done

---

# Plan 4.1.0 - Desktop & polish

## Phase 1 - Fixes

### [x] Step 1 - Mobile overflow on the project page
**Model:** Sonnet (use webapp-testing skill) · **Effort:** Medium
**Scope:**
- Bug: on phones in portrait (iPhone 16 Pro Max 440px, Pixel 9 Pro 412px) the project page overflows to the right and the bottom nav is not pinned (you have to scroll to see it).
- Root cause: a grid with no column template sizes its children to their content. The gallery thumbnail strip (`ProjectGallery.tsx:55,118`, 5+ images) and long URLs / tables in the description (`Markdown.tsx:77`) widen the column past the screen. A document wider than the viewport makes mobile browsers widen the layout viewport, so the `fixed bottom-0` nav (`AppShell.tsx:162`) slides out of view. The nav itself is fine.
- Fix once for every page: `@layer base { .grid > * { min-width: 0 } }` in `styles.css` (grids only; flex rows keep their default so icons don't squash). `[overflow-wrap:anywhere]` on the `PageHeader` h1 and the Markdown root; `pre` and tables keep their own `overflow-x-auto`. `viewport-fit=cover` in `index.html` so `env(safe-area-inset-bottom)` works.
- Check the same pattern on the alert, printer and accessory detail pages and on `CostBreakdown` (`grid-cols-[1fr_auto]`).
- e2e: move the rich project seed out of `scripts/screenshots.shot.ts` into `e2e/helpers.ts` (`png()`, `seedRichProject`: 8 gallery images, description with a 200-char URL, a table and a code block, long name); screenshots reuse it. New `e2e/mobile-detail.e2e.ts` at 412×915 and 440×956 on project, alert, printer and accessory detail: `hasHorizontalScroll` false, nothing `offScreen`, bottom nav's bottom edge = viewport height.

**Done when:** no horizontal scroll at 375/412/440 with the rich project; the nav stays pinned; the new e2e passes; screenshots still build; tests pass.
**Prompt:**
```
Do Step 1 of PLAN.md. Reproduce the overflow at 412 and 440 first, then fix it.
```

### [x] Step 2 - Footer
**Model:** Haiku · **Effort:** Low
**Scope:**
- A footer at the bottom of the main content zone: `2026 | v4.1.0 - Stable | by AZSeashell | GitHub`. "AZSeashell" links to https://azseashell.com, "GitHub" to the repo.
- Year = current year. "Pre-Release" when the version contains `-`, else "Stable". Version from `useUpdates()`.
- `REPO_URL` and `SITE_URL` constants in `packages/core`; the server's `updates.ts:33` builds its API URL from `REPO_URL`.
- i18n `common:footer.*` with `<Trans>` for the links (no string concatenation).
- `<main>` becomes `flex flex-col`, the content wrapper `flex-1`, so the footer sits at the bottom on short pages and above the mobile bottom nav.
- Remove the version from the sidebar footer (`AppShell.tsx:140-144`), the footer shows it at every size.

**Done when:** the footer shows on every page at 375/768/1440, pinned to the bottom on short pages; links open; pre-release label checked with an `-alpha` version; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 2 of PLAN.md.
```

### [x] Step 3 - Sync success alerts: call to action is the module
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `sync_success` alerts get a CTA to the synced module: prints → "View prints" (`/prints`), spools → "View spools" (`/filament`), printers → "View printers" (`/printers`), catalog types → their section in `/printers/settings` (brands, printer models, machine profiles, print profiles) or `/filament/settings` (filament brands, materials, profiles).
- One web map `apps/web/src/lib/syncTargets.ts` (type → route, hash, i18n label, keys written out in full for i18n:check), used by the alert list rows (button, like "Review" on `sync_pending`) and the alert detail page.
- Anchors: an `id` on each catalog section (`printers/Catalog.tsx`, `filament/Catalog.tsx`) and `id="integration-<id>"` + `scroll-mt` on each integration card. `sync_error` "Open integration" goes to that card.
- No schema change. Notification channel links stay `/alerts/:id`.

**Done when:** each synced type's success alert opens the right page/section; sync errors land on the right integration card; e2e on a prints sync alert; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 3 of PLAN.md.
```

### [x] Step 4 - Projects docs and the external DB decision
**Model:** Sonnet · **Effort:** Low
**Scope:**
- `docs/projects.md`: recommended folder structure; `NNN_name` prefix (project number); `000_` template folders; adoption of folderless projects by number; project depth, files depth and auto slice per root; examples with several roots (e.g. own designs `Category/Project` depth 2, downloads depth 1, an archive on a NAS share); trash folder; renaming a folder; Docker bind mounts.
- Link it from the README and from Settings → Projects: `Section` gets an optional `help` prop (small "Help" link, `common:help`) pointing to the doc on GitHub (`REPO_URL`).
- `docs/adr/0010-stay-on-sqlite.md`: external DB servers (MariaDB, Postgres, SQL Server) are not supported. Reasons: Drizzle has no SQL Server driver; all data access is synchronous better-sqlite3 (~390 calls, 21 transactions); ~25 SQLite-only SQL spots; backup, update and rollback rely on a DB file; MariaDB lacks `RETURNING`/`ON CONFLICT` in Drizzle (68 places). What would change the decision.

**Done when:** the doc covers every point with examples; the help link works; the ADR exists; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 4 of PLAN.md. Check the scanner code for every rule you document.
```

## Phase 2 - Projects & integrations

### [x] Step 5 - Project folder: create, link, missing  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Today a project with no folder can't get one later (the field is hidden on edit). A folder deleted or renamed on disk is never noticed: the project keeps stale files (404 on open), and a renamed folder becomes a twin project. `scanner.addFolder()` accepts folders outside every root, which later fail with 403.
- Server (`routes/projects.ts`):
  - `POST /api/projects/:id/folder {root}`: create `NNN_name` with `newProjectFolder()` / `folderName()`; `{path}`: link an existing folder, must pass `insideRoots()` (`outside_roots`) and not belong to another project (`folder_in_use`). Both rescan the project; a created folder is removed if the update fails.
  - `DELETE /api/projects/:id/folder`: unlink (`folderPath = null`, file list cleared, files on disk untouched).
  - Project detail gets `folderState: "ok" | "missing" | null` (Step 7 of 4.2.0 adds `"offline"`).
  - `addFolder()` requires the folder to be inside a root. Decide whether the projects import keeps allowing outside folders (recommended: no, `docs/import.md` already says inside a root).
- Web: a "Project folder" collapsible card on the edit page: no folder → Create (root combobox when there are several) or Link (PathPicker); linked → path + Unlink (ConfirmDialog). On the project page, a banner when the folder is missing: Recreate / Link another / Unlink.

**Done when:** the endpoints and states are approved; create, link, unlink and the missing banner work; outside-root links are refused; tests in `projects.test.ts`; e2e; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 5 of PLAN.md. Show me the endpoints, the folderState rules and the UI states first.
```

### [x] Step 6 - Integrations page redesign 1: card frame
**Model:** Sonnet (use frontend-design skill) · **Effort:** Medium
**Scope:** UI only, no functionality change.
- Two small components on native elements: `Switch` (`<input type="checkbox" role="switch">`) and `Menu` (`<details>`, keyboard accessible).
- Card header: name, kind, status pill, Enabled switch, ⋯ menu with Test connection, Sign in again and Delete. Messages collapse to "N messages" when more than one.
- Card body: three `Collapsible`s, **Sync** (open), **Slicer** (local only) and **Log** (closed).
- Split `IntegrationsPage.tsx` (743 lines) into `IntegrationCard.tsx` and `PolicyRow.tsx` in the same folder.

**Done when:** every action still works from the new header/menu; keyboard and screen reader ok; 375/1440 screenshots; e2e selectors updated; tests pass.
**Prompt:**
```
Do Step 6 of PLAN.md.
```

### [x] Step 7 - Integrations page redesign 2: sync rows  **[plan mode]**
**Model:** Opus (use frontend-design skill) · **Effort:** High
**Scope:** UI, plus one change agreed during the step: data types lose **Off** (manual is the base, Auto is a switch; migration 0064 turns off data types into manual, off spools untracked; new cloud spools start manual and untracked). Actions keep Off | On.
- Sync types grouped: **Devices & prints** and **Catalog** (actions like slice / open in slicer in their own small group).
- A compact row per type: name, **Auto / Manual** badge, last sync, Sync now, **Manual import** (yellow, with "⚠ N to review", when a run left rows). An expandable part per row: a **Sync** section (Auto switch, frequency only when Auto, alert checkboxes), the history range (prints), track usage (prints/spools). The double-tracking warning sits under Devices & prints.
- Mobile: each row is two lines (name + last sync + Sync now / mode), expands in place, no sideways scroll.

```
┌ Bambu Studio · Local · ● Connected ───────── [◉ Enabled] [⋯] ┐
│ ▾ Sync                                                        │
│   Devices & prints                                            │
│   Prints   [Off|Manual|Auto]  5 min ago  [Sync now] 3 ▸       │
│     └ Every [6 h ▾] Alerts ☑Error ☑Review ☐Success ☑Track     │
│       History from [date] to [date]  ⚠ double tracking         │
│   Catalog                                                     │
│   Brands   [Off|Manual|Auto]  2 h ago    [Sync now]   ▸       │
│ ▸ Slicer (program, config folder, default slicer)             │
│ ▸ Log                                                         │
└───────────────────────────────────────────────────────────────┘
```

**Done when:** the mock is approved; every policy setting is still editable; no sideways scroll at 375/412; e2e (policy specs updated); 375/768/1440 screenshots; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 7 of PLAN.md. Show me a desktop and a mobile mock of a Bambu Cloud and a Bambu
Studio card first.
```

### [x] Step 7b - Manual import for cloud printers  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:** printers become a reviewed type, so the Printers row gets **Manual import** like prints and spools.
- `printers` in `REVIEWED_TYPES`; a `printerRows` builder in `integrations/sourceRows.ts` from the adapter's `listPrinters()`.
- The printers import keeps `integrationId` / `externalId`, and links a hand-added printer with the same serial instead of creating a twin (what the direct sync in `integrations/sync.ts` does today). The direct printers path in the sync goes away; a run takes the rows that need no decision, like the other reviewed types.
- Start after the import/review work in progress is committed (it changes `sourceRows.ts` and `import/review.ts`).

**Done when:** Manual import on Printers opens the review with the cloud's printers; a sync still creates and links printers as before; server tests for twin linking and re-sync; e2e for the row; tests pass.
**Prompt:**
```
Do Step 7b of PLAN.md.
```

### [x] Step 8 - Docs, push & v4.1.0-alpha.1
**Model:** Haiku · **Effort:** Low
**Scope:** README/docs for Steps 1-7, CHANGELOG, version `4.1.0-alpha.1` (root and `packages/*`). Refresh `pnpm screenshots` (project page and integrations changed). Commit, push `dev`, create and push tag `v4.1.0-alpha.1` on `dev`; check the run and the pre-release.
**Done when:** `dev` and the tag are pushed; the workflow is green; the pre-release exists; docs match the app.
**Prompt:**
```
Do Step 8 of PLAN.md. Only document what changed since 4.0.0. Then push dev, push the tag
and confirm the pre-release is published.
```

## Phase 3 - Installer, launcher & autostart

Design (native, unsigned installers):
- The installer holds **Node 22, `launcher.mjs` and a base app version**. Windows: Inno Setup, per user, no admin (`%LOCALAPPDATA%\Programs\3D Maker Suite`). macOS: `.app` in a `.dmg`, ad-hoc signed (`codesign -s -`, Apple Silicon refuses fully unsigned code). Linux: AppImage, or `tar.gz` + `install.sh` if libfuse2 is a problem.
- In-app updates go to `<appDir>/versions/<v>/` side by side with a `current.json` pointer. The installed app is never written to (no Windows file locks, no read-only .app/AppImage problems).
- The server keeps running through `tsx`, like git and Docker installs (one code path). Compile only if cold start > ~3 s.
- No console window: on Windows a copy of `node.exe` with the PE subsystem patched to GUI (`nodew.exe`). Rejected: VBScript (deprecated), `conhost --headless` (undocumented), hidden PowerShell (flashes).
- Unsigned warnings, documented with screenshots: Windows SmartScreen → More info → Run anyway; macOS 15+ → System Settings → Privacy & Security → Open Anyway (`xattr -dr com.apple.quarantine` as fallback). Signing can be added to CI later with no other change.

### [x] Step 9 - Installer spike  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Prove the risky parts before building, in a throwaway branch or `packaging/spike/`:
- `nodew.exe` (patched subsystem): spawns the server with `windowsHide`, stdio to a log file, no window; how Windows Defender reacts.
- Inno Setup available on `windows-latest` (`iscc`), per-user install without admin.
- macOS: a `.app` running a shell script that `exec`s bundled node; ad-hoc signing; Gatekeeper flow on macOS 15; arm64 runner, and whether an x64 build is possible (Intel runner or cross-packaging).
- Linux: AppImage vs `tar.gz` (libfuse2 on recent Ubuntu).
- Bundle size per OS (prod `node_modules` + web dist + Node).
- A second app version in `versions/` loads its own `better_sqlite3.node` and opens the DB.
- Cold start time with `tsx`.

**Done when:** each point has a yes/no with evidence in the summary; the chosen Linux format and macOS arches are decided; nothing merged to `dev` except notes.
**Prompt:**
```
Do Step 9 of PLAN.md. Report each spike point with evidence and your recommendation.
```

### [x] Step 10 - ADR-0011 and installer builds in CI  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Read `packaging/spike/NOTES.md` (Step 9 findings and recommendations) first; spike code is on branch `spike/installer` (delete it once this step lands).
- `docs/adr/0011-bundle-installs.md` (amends ADR-0009): folder layout, `current.json`, launcher, update and rollback flow, unsigned warnings, rejected options.
- `packaging/`: Inno Setup script (tasks: desktop icon, start at login), macOS `.app` template + `.dmg` (arm64 + x64, both built on `macos-15`), Linux `tar.gz` + `.desktop` entry (no AppImage).
- Release workflow: a matrix job per OS/arch that builds the web, `pnpm install --prod --frozen-lockfile` (`node-linker=hoisted`, links recorded in `links.json` and recreated at start), drops dev files, adds Node (Windows: patched `nodew.exe` only), and publishes the installer, an app-only zip `3d-maker-suite-<tag>-app-<os>-<arch>.zip` and `SHA256SUMS`.
- GitHub Actions: bump `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `pnpm/action-setup` (and any `docker/*` action with the same warning) to their Node 24 majors in `ci.yml` and `release.yml`, to clear the "Node.js 20 is deprecated" warning. Check each action's release notes for breaking changes.

**Done when:** the ADR is approved; a test pre-release has installers, app zips and checksums for every target; each installer installs and starts the app (launcher can still be the plain start script here, plus the relink); release and CI runs show no Node 20 deprecation warning.
**Prompt:**
```
Do Step 10 of PLAN.md. Show me the ADR draft and the release asset list first.
```

### [x] Step 11 - Launcher and Stop server
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `packaging/launcher.mjs` (Node stdlib only): read host/port from the saved config; if `/api/health` answers, open the browser and exit (single instance); else start the server hidden with `APP_INSTALL=bundle`, stdio to `<install dir>/logs/server.log` (rotated by size, ADR-0011), wait for health, open the browser; handle exit 75 like `scripts/start.mjs`.
- `POST /api/server-config/stop` and a **Stop server** button in Settings → Server (ConfirmDialog), since there is no console to close.
- Desktop/Start-menu shortcuts, the macOS `.app` and the Linux entry run the launcher.

**Done when:** double-click starts the app with no window and opens the browser; a second double-click only opens the browser; Stop works; logs land in the file; tests pass.
**Prompt:**
```
Do Step 11 of PLAN.md.
```

### [x] Step 12 - Start at login
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `apps/server/src/lib/autostart.ts` (get/set, no admin): Windows HKCU `Software\Microsoft\Windows\CurrentVersion\Run` via `reg.exe`; macOS `~/Library/LaunchAgents/*.plist` with `RunAtLoad`; Linux `~/.config/autostart/*.desktop`.
- `GET/PUT /api/server-config/autostart`, shown only when the launch command is known (`APP_LAUNCH_CMD`, set by the launcher and by `scripts/start.mjs` for git installs, which then start with a console window - documented).
- "Start at login" toggle in Settings → Server; the Windows installer checkbox writes the same entry.
- `docs/install.md` "Start at login": point at the toggle, keep the manual setup for Docker/advanced.

**Done when:** the toggle adds/removes the entry on each OS (unit tests with a fake runner; manual check on Windows and macOS); the app starts at login; tests pass.
**Prompt:**
```
Do Step 12 of PLAN.md.
```

### [x] Step 13 - Bundle updates and rollback  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `installType()` returns `bundle` when `APP_INSTALL=bundle`.
- Update: download the app zip for this OS/arch, check its sha256 against `SHA256SUMS`, unzip (yauzl) into `<appDir>/versions/<v>/`, `createBackup(db, dataDir, "update")`, write `.update/pending.json` into `<appDir>`, exit 75.
- The launcher starts the new version (newest folder wins, no pointer: ADR-0011); if health fails within 60 s or it exits during boot, it goes back to the old folder and restores the pre-update state (existing staged restore).
- Rollback from Settings works the same way (previous version + its backup). Keep two versions, delete older ones.
- A release that needs a newer Node major: no in-app update, an alert says to run the new installer.
- Progress and errors in the existing update dialog.

**Done when:** the flow is approved; a local update between two built bundles and a rollback both work (tests with fake downloads + one manual run); a bad checksum is refused; a failing boot rolls back by itself; tests pass.
**Prompt:**
```
Do Step 13 of PLAN.md. Show me the update and rollback sequence (files, pointer, backup,
failure cases) first.
```

### [x] Step 14 - Docs, push & v4.1.0-alpha.2
**Model:** Haiku · **Effort:** Low
**Scope:** `docs/install.md`: installers per OS first, the unsigned warnings with screenshots, where data and logs live, Start at login, Stop; git install and Docker stay as they are. `docs/configuration.md`, CHANGELOG, version `4.1.0-alpha.2`. Commit, push `dev`, create and push tag `v4.1.0-alpha.2` on `dev`; check the run, the pre-release assets and the `:dev` image.
**Done when:** `dev` and the tag are pushed; the workflow is green; installers, app zips and checksums are on the pre-release; docs match the app.
**Prompt:**
```
Do Step 14 of PLAN.md. Only document what changed since 4.1.0-alpha.1. Then push dev,
push the tag and confirm the pre-release assets are published.
```

### [x] Step 15 - Real install test: alpha.2 → alpha.3 and back
**Model:** Sonnet · **Effort:** Medium
**Scope:** Tag `v4.1.0-alpha.3` on `dev` with a trivial, visible change. On a clean Windows machine (macOS and Linux are deferred: no machine available, repeat the same steps later and add their results next to the Windows ones): download and install alpha.2 (note every warning screen), double-click → browser opens, no window; enable Start at login, reboot, app is up; Check now → Update to alpha.3 → version, `update-` backup, history ok; add a row → Roll back to alpha.2 → row gone, version alpha.2; Stop server. Fix anything found and note it in the CHANGELOG. Screenshots, saved in `test-runs/4.1.0-alpha.2/<os>/` (not in `docs/images`): each warning screen as the installer shows it (SmartScreen, macOS "Open Anyway"), the browser after the first start, Settings → Server with Start at login on and the Stop button, the update banner and the Update progress, the update history with the rollback button, and the list after rollback. Write the test results in `test-runs/4.1.0-alpha.2/README.md`: machine, OS version, each step pass/fail, and any warning text that differs from `docs/install.md`.
**Done when:** install, autostart, update, rollback and stop worked on Windows (macOS and Linux deferred); the screenshots and the results file are committed; fixes are released in alpha.3 (or alpha.4, repeating the test).
**Prompt:**
```
Do Step 15 of PLAN.md. Guide me through the test on each machine, then fix what we find.
```

### [x] Step 16 - Docs, push & v4.1.0 release
**Model:** Haiku · **Effort:** Low
**Scope:** `pnpm screenshots`, README (installers first in "Install"), CHANGELOG, version `4.1.0`. Commit on `dev`, fast-forward `main` to `dev`, push both, create and push tag `v4.1.0` on `main`. Check the run, the release (assets) and the `:latest` image.
**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest with installers; the image is published; updating 4.0.0 (git) and 4.1.0-alpha.3 (installer) to 4.1.0 works.
**Prompt:**
```
Do Step 16 of PLAN.md. Only document what changed since the last 4.1.0 pre-release. Then
fast-forward main to dev, push, push the v4.1.0 tag and confirm the release and image.
```

---

# Plan 4.1.1 - Fixes & polish

Patch release: fixes and small improvements from the 4.1.0 test run, before 4.2.0.

## Phase 4 - Server, launcher & bugs

### [x] Step 1 - Lint noise and autostart 404
**Model:** Haiku · **Effort:** Low
**Scope:**
- Tailwind canonical classes: `lg:min-h-[28rem]` → `lg:min-h-112` (`ProjectDetailPage.tsx`), `size-[18px]` → `size-4.5` (3× in `AppShell.tsx`), and any other `suggestCanonicalClasses` hit.
- `GET /api/server-config/autostart` is only registered when the launch command is known (`routes/serverConfig.ts:48`), but the web always calls it → `404` warn in the dev log. The web asks only when the server says Start at login is supported (or the route answers `supported: false`); no 404 in the log.

**Done when:** no canonical-class warnings; `pnpm dev` without a launch command logs no autostart 404; tests pass.
**Prompt:**
```
Do Step 1 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 2 - Settings → Server layout
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Restart** and **Stop** become page-header actions on the right, like the buttons on other pages.
- "Restart and open in new tab" → "Restart server".
- Network section: a clear hint that host/port changes apply only after a restart (or stop and start again).
- "Start at login" moves to the General section.
- Data dir shown as plain text, not a disabled input; the "read-only" hint goes.

**Done when:** the layout matches other pages at 375/1440; every action still works; e2e selectors updated; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 2 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 3 - Restart without a new tab
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Today `ServerSection.tsx:61-82` pre-opens a blank tab on click (to dodge the popup blocker) and points it at the new host/port once `/api/health` answers.
- Replace with a "Server restarting…" modal in the same tab that polls health, then reloads. If host or port changed, poll the new address and redirect the same tab there.
- Timeout: error message in the modal with the new URL as a link.

**Done when:** restart with the same port reloads in place; restart after a port change lands on the new port in the same tab; no new tab is opened; e2e for the modal; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 3 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 4 - Launcher: browser only when the user starts it
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Start at login must not open the browser: a `--background` arg for `packaging/launcher.mjs`, written by `lib/autostart.ts` (Windows Run value, macOS plist, Linux `.desktop`) and by `packaging/setup.iss` `[Registry]`. Entries written by 4.1.0 lack the flag: rewrite the entry at boot when autostart is on.
- The installer's "Start 3D Maker Suite" option (`setup.iss` `[Run]`) runs the launcher but no browser opened. Find why (suspects: the first start recreating the `links.json` links takes longer than `waitHealthy(url, 60_000)` in `launcher.mjs`, or the post-install process gets killed) and fix it.
- Loader: when started from the installer or a shortcut, open the browser at once on a static "Starting 3D Maker Suite…" page (file next to the launcher) that polls `/api/health` and redirects to the app.

**Done when:** after a reboot with Start at login on, the server runs and no browser opens; the installer option and the shortcut open the loader, then the app; launcher unit tests for the flag; manual check on Windows; tests pass.
**Prompt:**
```
Do Step 4 of the 4.1.1 plan in PLAN.md. Find why the installer's start option opened no
browser before changing anything.
```

### [x] Step 5 - Update available alert: call to action
**Model:** Haiku · **Effort:** Low
**Scope:** the update available alert gets an "Open updates" call to action to the update section in Settings (anchor), on the alert detail page (list rows keep only their own actions, Step 9).
**Done when:** the button opens Settings at the update section; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 5 of the 4.1.1 plan in PLAN.md.
```

## Phase 5 - Pages

### [x] Step 6 - Project page: hide empty cards
**Model:** Sonnet (use webapp-testing skill) · **Effort:** Medium
**Scope:**
- No folder → no **Files** card.
- No prints → no **Prints** card.
- No 3D file (including the folder fallback) but prints exist → no 3D preview zone; the prints cost card moves to the left column.

**Done when:** each combination renders without empty cards at 375/1440; e2e per layout; screenshots refreshed if the README project page changed; tests pass.
**Prompt:**
```
Do Step 6 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 7 - Mobile header branding
**Model:** Haiku · **Effort:** Low
**Scope:** below `md`, the logo and `common:appName` in a header at the top of the content that scrolls away with it (not fixed).
**Done when:** shows at 375/412, hidden on desktop; no horizontal scroll; tests pass.
**Prompt:**
```
Do Step 7 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 8 - Delete client
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `DELETE /api/clients/:id` like orders and quotes. `409 client_in_use` when an order references the client. Quotes don't block: the FK (`set null`) clears their client.
- Delete in the client page/list with ConfirmDialog; disabled with the reason when orders exist.

**Done when:** a client with no orders is deleted and its quotes keep existing without a client; one with orders is refused; server tests; e2e; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 8 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 9 - Alerts list: only the alert's own actions
**Model:** Haiku · **Effort:** Low
**Scope:** rows in "Needs your attention" keep only mark read / dismiss. Every other button ("Review" included) and the navigation calls to action (e.g. "View filament profiles", added to the rows in 4.1 Step 3 via `syncTargets.ts`) live only on the alert detail page.
**Done when:** list rows show only read/dismiss; the detail page still has every call to action; e2e updated; tests pass.
**Prompt:**
```
Do Step 9 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 10 - Add printer: model and brand in modals
**Model:** Sonnet · **Effort:** Medium
**Scope:** on Add printer, "Add model" opens a modal instead of leaving the page; inside it, "Add brand" opens a second modal. Saving the brand closes it and selects it in the model modal; saving the model closes it and selects it on the printer form. Keyboard and focus return work.
**Done when:** a printer can be added with a new brand and model without leaving the page; e2e for the chain; i18n:check passes; tests pass.
**Follow-up (done):** the new row is now selected after save, and the same "+ Add …" picker and modal (`PickerWithAdd`, `AddDialog`) are used everywhere: model → brand, machine and print profile → model, printer → print profile, print → machine profile and spool, spool → filament profile, filament profile → brand and material (replaces the inline add), order and quote → client.
**Prompt:**
```
Do Step 10 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 11 - Sync options: what to sync, how to sync  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:** two options per sync type in the policy row, for every reviewed type except prints (printers, spools, the 7 slicer types). Back up the DB first.
- **What to sync:** `All` | `Only already imported`. The latter updates rows you have and takes a new row only when its brand exists locally (models, machine/print/filament profiles, printers, spools); brands, filament brands and materials themselves: existing only. Out-of-scope new rows are ignored quietly (not pending, no alert). First import = review, filter the brand column, select all filtered.
- **How to sync:** `Overwrite with source` | `Keep my edits` | `Let me review the changes`.
  - Keep my edits, per field: the values last imported are stored per row (new `import_snapshots` table); a field that differs locally from them stays, others update. No snapshot yet → only blanks are filled.
  - Let me review: a source change (source ≠ snapshot, not ≠ local) waits → `pending` → the existing `sync_pending` alert. Skipping it in the review marks those source values as seen. No snapshot yet → the source is the baseline, no alert.
- Defaults: All + Keep my edits for the slicer types, All + Let me review for printers and spools (replaces their `handsOff`). Prints stay insert-only. Spool weight is never overwritten while usage is tracked.
- Manual reviews follow the options too (out-of-scope rows pre-skipped, Merge defaults to the type's choice). Hints in the UI, a section in `docs/import.md`.

**Done when:** a printer models sync with Only imported takes a new Bambu model but no Prusa one; Keep my edits keeps an edited field and updates another; Let me review raises one alert per source change, not per run; migration runs on an existing DB; server and core tests; e2e for the options; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 11 of the 4.1.1 plan in PLAN.md.
```

### [x] Step 12 - Sync schedule time  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Frequencies are `15m | 1h | 1d | 1w | 1M` (`core/schemas/enums.ts`). Each gets its own time setting: 15 min → minute offset; hourly → minute; daily → hour:minute; weekly → weekday + hour; monthly → day (1-28) + hour. Unset → today's default.
- Migration: nullable columns on the sync policy; the job builds the croner pattern from them. Back up the DB first.
- UI in the expanded policy row, next to the frequency, only when Auto.

**Done when:** the fields and defaults are approved; a policy runs at the chosen time (unit tests for the pattern per frequency); existing policies keep running as before; e2e; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 12 of the 4.1.1 plan in PLAN.md. Show me the columns, defaults and croner patterns first.
```

### [x] Step 13 - Docs, push & v4.1.1 release
**Model:** Haiku · **Effort:** Low
**Scope:** `pnpm screenshots` (project page, settings), docs touched by Steps 1-12, CHANGELOG, version `4.1.1` (root and `packages/*`). Commit on `dev`, fast-forward `main` to `dev`, push both, create and push tag `v4.1.1` on `main`. Check the run, the release (assets) and the `:latest` image.
**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest with installers; updating 4.1.0 (installer and git) to 4.1.1 works.
**Prompt:**
```
Do Step 13 of the 4.1.1 plan in PLAN.md. Only document what changed since 4.1.0. Then
fast-forward main to dev, push, push the v4.1.1 tag and confirm the release and image.
```

---

# Plan 4.2.0 - Server, NAS & multi-user

## Phase 6 - Users and roles

Design (fixed roles):
- Tables: `users` (email unique, display name, scrypt hash via `node:crypto`, role `admin | editor | viewer`, disabled, created/last login), `sessions` (sha256 of the token, user, expiry), `user_settings` (per-user display preferences), `logs.actor`.
- Session: httpOnly, SameSite=Lax cookie, parsed/set with a few lines in `lib/session.ts` (no new dependency).
- Modes: no users = today's behaviour (loopback/host guard + `APP_PASSWORD` Basic). First run: `POST /api/auth/setup` creates the admin, allowed from loopback, with `APP_PASSWORD`, or with a one-time setup token printed to the console at boot (Docker: `docker logs`). Once an admin exists, `APP_PASSWORD` is ignored with a warning.
- Permissions: see the role × prefix table and preference keys in ADR-0012 (default-deny, display prefs per user, editors may sync integrations, alert channels admin-only).
- The last enabled admin can't be disabled, demoted or deleted; disabling a user ends their sessions; login rate limit (5 failures → 15 min, in memory); hashes never leave the server (zod `userSchema` without the hash).

### [x] Step 1 - ADR-0012 users, sessions and roles  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:** `docs/adr/0012-users-and-roles.md` (supersedes the "no login" part of ADR-0001): the design above, the role × prefix table, the exact preference keys editors may change, first-run setup, `APP_PASSWORD` migration, what a viewer sees, rejected options (custom roles, JWT, OAuth/SSO).
**Done when:** the ADR is approved; the role table is complete for every route prefix.
**Prompt:**
```
Do Step 1 of the 4.2.0 plan in PLAN.md. Show me the role × route prefix table first.
```

### [x] Step 2 - Users, sessions and actor: schema  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Drizzle migration for `users`, `sessions`, `user_settings`, `logs.actor`. `lib/password.ts` (scrypt + `timingSafeEqual`), `lib/session.ts` (create, read, expire, cookie parse/set). Zod schemas in core (`userSchema`, `loginSchema`, `setupSchema`, role enum). Expired sessions pruned by the existing hourly job.
**Done when:** the schema is approved; migration applies on a copy of the real DB; unit tests for hashing and sessions; tests pass.
**Prompt:**
```
Do Step 2 of the 4.2.0 plan in PLAN.md. Show me the schema first. Back up the DB before
editing schema.ts.
```

### [x] Step 3 - Auth and permission hooks, users API
**Model:** Opus · **Effort:** High
**Scope:** `/api/auth/{setup,login,logout,me}`, `/api/users` CRUD (admin), own name and password via `PATCH /api/auth/me` (ADR-0012). The `onRequest` hook (auth from cookie; public: `/api/auth/setup`, `/api/auth/login`, `/api/health`, static assets) then `can(role, url, method)`. Setup token at boot (console only, never in the logs table). `APP_PASSWORD` handling per the ADR. Login rate limit. `req.log` child with `actor`, saved by `logSink`.
**Done when:** a role-matrix test covers every prefix × role × read/write; the last admin is protected; rate limit tested; no hash in any response; tests pass.
**Prompt:**
```
Do Step 3 of the 4.2.0 plan in PLAN.md.
```

### [x] Step 4 - Web: login, current user, Users page
**Model:** Sonnet · **Effort:** High
**Scope:** `/login` page (and first-run "Create admin" page); `api.ts` 401 → `/login?next=`; `useMe()`, `useCan()`; user menu in the shell (name, change password, sign out); Settings → Users (list, add, role, disable, reset password); a 403 shows a message.
**Done when:** login, logout, setup and user management work by keyboard and on mobile; e2e; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 4 of the 4.2.0 plan in PLAN.md.
```

### [x] Step 5 - Role-aware UI and actor in logs
**Model:** Sonnet · **Effort:** Medium
**Scope:** Hide New / Edit / Delete / Sync / Import actions a role can't use, across every module (`useCan`); admin-only menu items (Settings sections, Logs, Integrations) hidden for others; actor column and filter on the Logs page.
**Done when:** a viewer and an editor see only what they can do (e2e per role); the actor shows on log rows; tests pass.
**Prompt:**
```
Do Step 5 of the 4.2.0 plan in PLAN.md.
```

### [x] Step 6 - Docs, push & v4.2.0-alpha.1
**Model:** Haiku · **Effort:** Low
**Scope:** `docs/users.md` (setup, roles, LAN/Docker, `APP_PASSWORD` migration, reset a lost admin password), README, `docs/configuration.md`, CHANGELOG, version `4.2.0-alpha.1`. Commit, push `dev`, tag `v4.2.0-alpha.1` on `dev`; check the run and the pre-release.
**Done when:** `dev` and the tag are pushed; the workflow is green; the pre-release exists; docs match the app.
**Prompt:**
```
Do Step 6 of the 4.2.0 plan in PLAN.md. Only document what changed since 4.1.0. Then push
dev, push the tag and confirm the pre-release is published.
```

## Phase 7 - Roles: settings, alerts, integrations

Design (refines ADR-0012):
- Settings: Appearance keeps the per-user theme and accent; a new admin-only **Branding** section holds the global app name, logo and favicon. Server (incl. header restart/stop, uptime, start at login), Backup, Logs and About & updates are admin-only: hidden for others and their queries never run.
- Alerts: every user gets every alert. Read/unread, snooze and dismiss are per user (`alert_states`: alert, user, readAt, snoozedUntil, dismissedAt); no-users mode keeps today's columns. Channel sending (`notifiedAt`) and resolving stay global. Viewers may `PATCH /api/alerts/:id`; call-to-action buttons (sync, review) are for editors with the matching permission, and admins.
- Integrations: two flags per integration × type on `sync_policies`, default off: `editorSync` ("Allow editor to sync") and `editorReview` ("Allow editor to review and import"). An editor sees the Integrations page with only the tasks a flag allows (Sync now / Review), never config, credentials or policies. The server checks the flag per route; everything else under `/api/integrations` and `/api/import` stays admin-only.

### [x] Step 7 - Fixes: role banner on every page, project prints table
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Bug: "Your role doesn't allow that" shows on every page for editors and viewers. The banner fires on any 403, including background GETs for admin-only prefixes. Fire `FORBIDDEN_EVENT` only for writes (non-GET) in `api.ts`; give admin-only queries (server config, updates, backups, logs, alert channels, users) `enabled: canAdmin` so they never run for editors and viewers.
- Project page prints table: reuse the Prints page table (same columns minus Project, same filters, same page size and pagination), filtered server-side by the project.

**Done when:** an editor and a viewer browse every page with no banner and no 403 in the network tab; a blocked write still shows it; the project prints table matches the Prints page and pages through a project with many prints; e2e; tests pass.
**Prompt:**
```
Do Step 7 of the 4.2.0 plan in PLAN.md. List every query that 403s for a viewer first.
```

### [x] Step 8 - Admin-only settings and global Branding
**Model:** Sonnet · **Effort:** Medium
**Scope:** Settings: move app name, logo and favicon out of Appearance into an admin-only **Branding** section with a hint that it applies to everyone; Server, Backup, Logs, About & updates and the header server actions hidden for non-admins (`useCan("admin")`). Server already rejects these writes; add the missing cases to the role-matrix test. Stop/restart: drop the inline "server stopped" hint that wraps the header buttons; show a shell banner instead, like the update-available one, saying the server is stopped or restarting. Re-run `pnpm screenshots` if the settings screenshot changes.
**Done when:** a viewer and an editor see only General (display keys), Appearance (theme, accent) and Account; an admin sees Branding separately; stopping the server keeps the header buttons in place and shows the banner; e2e per role; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 8 of the 4.2.0 plan in PLAN.md.
```

### [x] Step 9 - Alerts per user  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Migration `alert_states` (alert id, user id, readAt, snoozedUntil, dismissedAt; cascade on both). `GET /api/alerts` (list, history, detail, unread count) merges the caller's state; `PATCH /api/alerts/:id` writes the caller's row; no-users mode keeps the `alerts` columns. Snooze re-arm and channel sending stay global. Auth table: viewer may `PATCH /api/alerts/:id` (read, unread, snooze, dismiss), nothing else under `/alerts`. UI: viewers get those actions; CTAs follow Step 10's rules (until then: admin and editor). Update ADR-0012, All alerts for all users that need user actions, (mantenance, import and review for integrations, and spool missing fields (price and open date)), should be marked as read and resolved when one admin or editor resolve them (exemple: mantenance task on printer x is executed and log done by editor, the corresponding alert of viewer and admin should leave "needs atencion" section and be marked as read and resolved).
**Done when:** the schema is approved; migration applies on a copy of the real DB; marking read as one user leaves it unread for the others (test); a viewer can read/snooze/dismiss but not trigger a CTA; tests pass.
**Prompt:**
```
Do Step 9 of the 4.2.0 plan in PLAN.md. Show me the schema and the merge rules first. Back up
the DB before editing schema.ts.
```

### [x] Step 10 - Editor sync and review permissions  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Migration: `editorSync`, `editorReview` booleans on `sync_policies` (default false). Admin toggles them in `PolicyRow` per task. Server: editor `POST /api/integrations/:id/sync` only for types with `editorSync` (a sync of "all" runs only the allowed types); `POST /api/import/integration/:id/:type` and the matching apply only with `editorReview`; checked in one helper next to `can()`. `GET /api/integrations` for an editor returns only what the task rows need (no config). Web: Integrations nav and page visible to an editor with at least one flag, showing only Sync now / Review per allowed task; alert CTAs (`SyncTargetLink`, sync/review buttons) shown only when the role and flag allow. Update ADR-0012 (table row and the editor flags).
**Done when:** the design is approved; the role-matrix test covers both flags on and off per type; an editor can sync/review only allowed tasks from the page and from an alert, and never sees config; e2e; i18n:check passes; tests pass.
**Prompt:**
```
Do Step 10 of the 4.2.0 plan in PLAN.md. Show me the permission checks and the editor's
Integrations page first. Back up the DB before editing schema.ts.
```

### [x] Step 11 - Docs, push & v4.2.0-alpha.2
**Model:** Haiku · **Effort:** Low
**Scope:** `docs/users.md` (what each role sees in Settings, per-user alerts, editor integration permissions), CHANGELOG, version `4.2.0-alpha.2` (root and `packages/*`). Commit, push `dev`, tag `v4.2.0-alpha.2` on `dev`; check the run and the pre-release.
**Done when:** `dev` and the tag are pushed; the workflow is green; the pre-release exists; docs match the app.
**Prompt:**
```
Do Step 11 of the 4.2.0 plan in PLAN.md. Only document what changed since 4.2.0-alpha.1. Then
push dev, push the tag and confirm the pre-release is published.
```

## Phase 8 - Managed slicer

Design (Bambu Studio and OrcaSlicer, the user picks): the user installs the slicer CLI from the app; it is downloaded from the vendor's GitHub releases (we don't redistribute, AGPL respected, licence + source link shown), unpacked into `<dataDir>/slicers/<adapter>/<version>/`, version tracked, updates checked daily. Core gets a types-only `managedSlicer` descriptor (repo, asset matcher per OS/arch, exe path, unpack type, licence); the bambu and orca adapters fill it in; download/unpack live in `apps/server/src/integrations/managedSlicer.ts`, so core never imports vendor code.

### [x] Step 12 - Managed slicer spike and ADR-0013  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** For Bambu Studio and OrcaSlicer, per OS (Windows, macOS, Linux, Docker): which release asset to use (Windows installer-only? zip?), how to unpack without new dependencies (zip via yauzl, dmg via `hdiutil`, AppImage `--appimage-extract`), whether the CLI slices headless (Docker: which libraries, xvfb?), where system profiles live in the download, Orca's `-24` on newer Bambu files and the missing `*_full` profiles. Write `docs/adr/0013-managed-slicer.md` (updates ADR-0007 option B1).
**Done when:** each point has evidence; the ADR is approved; unsupported combinations are listed.
**Prompt:**
```
Do Step 12 of the 4.2.0 plan in PLAN.md. Report each slicer × OS with evidence first.
```

### [x] Step 13 - Managed slicer install  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** A third integration kind `server`: **Bambu Studio (server)** and **OrcaSlicer (server)**, added with Add integration, one card each. `managedSlicer` descriptors; release list (generalise `fetchReleases` from `updates.ts` to any repo); install job with progress (download, digest check, unpack, smoke test, set `slicerPath`/`slicerConfigDir`), previous version kept until the new one passes; `<dataDir>/slicers/<integrationId>/config/system` points at the download's profiles, so Bambu (server) imports with the usual sync options; Orca (server) has no readable profiles (`.opc`) and its card explains the zip import; Orca's CLI arguments and error reading (local Orca slices too); migration `slicerVersion` on `integrations` (no `slicerManaged`: the kind says it); card: Install (version, pre-releases, licence + source), installed version, Update, Remove.
**Done when:** the flow is approved; install, update and remove work on Windows and macOS (tests with fake releases + one manual run); tests pass.
**Prompt:**
```
Do Step 13 of the 4.2.0 plan in PLAN.md. Show me the install job states and the UI first.
Back up the DB before editing schema.ts.
```

### [x] Step 13b - Slicer per project and plate  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Pick the slicer integration that slices: per plate, else per project (project edit page → print setup), else the default slicer from Integrations (local, server or cloud-linked). Stored on projects and plates (migration), used by the slice queue and part of the slice cache key; the plate and project pickers list only slice-capable integrations; a removed or switched-off choice falls back to the default.
**Done when:** the flow is approved; plate → project → default resolves in the queue and the UI; tests pass.
**Prompt:**
```
Do Step 13b of the 4.2.0 plan in PLAN.md. Show me the pickers and the fallback rules first.
Back up the DB before editing schema.ts.
```

### [x] Step 14 - Managed profiles, versions and update alerts
**Model:** Opus · **Effort:** High
**Scope:** With no desktop slicer, the managed config folder `<dataDir>/slicers/<integrationId>/config/` (its `system/` already points at the download's profiles, Step 13); user preset zips unpack there and persist (today `slicer-zips` is cleared after a day); the slicer version stored with each slice result and part of the freshness check (version change → outdated → auto slice); daily check raises a `slicer_update` alert with a CTA to the integration card. Presets across slicers (from Step 13b): a plate's print / filament / machine profiles are one slicer library's presets (`<library>:<preset>`), so picking a slicer of another library (Bambu Studio ↔ OrcaSlicer) fails with `no_preset`; the plate and project slicer pickers say which slicers fit the plate's profiles (or warn on the plate before slicing).
**Done when:** slicing works with only a managed slicer and imported presets; a version change marks slices outdated; the alert appears; switching a plate to another library's slicer is flagged before slicing; tests pass.
**Prompt:**
```
Do Step 14 of the 4.2.0 plan in PLAN.md.
```

### [x] Step 15 - Docker slicer image, docs, push & v4.2.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:** A `:X.Y.Z-slicer` (and `:dev-slicer`) image with the libraries the CLI needs (per Step 12); the base image stays small. `docs/slicing.md` (managed slicer, profiles, Docker), update the NAS table. CHANGELOG, version `4.2.0-alpha.3`. Commit, push `dev`, tag `v4.2.0-alpha.3` on `dev`; check the run, pre-release and both images.
**Done when:** the slicer image slices a project in `docker compose up`; tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 15 of the 4.2.0 plan in PLAN.md. Only document what changed since 4.2.0-alpha.2.
Then push dev, push the tag and confirm the pre-release and images are published.
```

### [x] Step 16 - Real test: NAS, LAN accounts, managed slicer
**Model:** Sonnet · **Effort:** Medium
**Scope:** Docker on a NAS with a CIFS-mounted project root (polling, offline/online); first-run admin via the setup token; an editor and a viewer on other devices over LAN (an editor with and without each integration permission; per-user alert state); managed slicer install + slice on Windows, macOS and the Docker slicer image. Fix anything found and note it in the CHANGELOG (alpha.4 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 16 of the 4.2.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 17 - Docs, push & v4.2.0 release
**Model:** Haiku · **Effort:** Low
**Scope:** `pnpm screenshots` (login, users, integrations slicer), README, CHANGELOG, version `4.2.0`. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v4.2.0` on `main`. Check the run, the release and the images.
**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; images published; updating 4.1.0 (git and installer) to 4.2.0 works.
**Prompt:**
```
Do Step 17 of the 4.2.0 plan in PLAN.md. Only document what changed since the last 4.2.0
pre-release. Then fast-forward main to dev, push, push the v4.2.0 tag and confirm the release.
```

---

# Plan 5.0.0 - Hub

Major release, agreed on 2026-10-26. Starts after the 4.2.0 release. Connector steps add tests that run a real connector against a test hub.

Design: ADR-0014. A **hub** is the normal server with hub features switched on. Each workstation, NAS or file server runs a small **connector**. Every project root has a **location**:
- `hub`: files live on the hub, and devices sync them.
- a device: files live on that device, and the hub indexes them and pulls a file when it needs it.

People work in the web app only. Slicing happens on the hub, or on a designated slice worker when the hub can't slice.

## Phase 9 - Foundations

Design:
- Hub switch: Settings → Server, admin-only, off by default, needs users (ADR-0012). With it off, nothing changes.
- `roots` table (id, name, location `hub` | device id, path). Projects reference `rootId` + relative path. All root file access on the hub goes through one per-root seam.
- `devices` (id, name, user, OS, connector version, last seen, sha256 of the token, sync mode, sync folder, slice worker) and `pairing_codes` (sha256, user, expiry, used).
- Channel: the connector connects out. REST for requests and files, one SSE stream `GET /api/hub/events` for hub → device commands, and a heartbeat. No new dependency.

### [x] Step 1 - Hub spikes and ADR-0014  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** The five spikes listed in `docs/adr/0014-hub-and-connector.md`:
- slicer save patterns and what `fs.watch` reports, on each OS
- whether the launched slicer process lives until its window closes
- SSE through Caddy, nginx, Traefik and Docker
- the connector bundle size with Node, and how much of ADR-0011 it reuses
- SignPath Foundation eligibility and the unsigned connector warnings

Record the evidence in the ADR, adjust the decisions it changes, and set the status to Accepted.
**Done when:** every spike has evidence; the ADR is approved; the lock-release strategy for each OS is fixed.
**Prompt:**
```
Do Step 1 of the 5.0.0 plan in PLAN.md. Report each spike with evidence before changing the ADR.
```

### [x] Step 2 - Hub switch and root locations: schema  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration: `roots` table filled from `projectRoots` (location `hub`). Projects get `rootId` + relative path, and the old absolute paths are converted. `hub.enabled` setting.
- The per-root file access seam on the server (local only for now). The scanner, watcher, trash, create folder and slicer use it.
- Settings → Server: the hub switch, with a short explanation of what it adds and a hint when no users exist.
- The roots picker and API move to `roots`. i18n `settings:hub.*`.

No visible change with the switch off.
**Done when:** existing installs migrate with no lost project links (test with a copy of a real DB); the switch shows and saves; tests pass.
**Prompt:**
```
Do Step 2 of the 5.0.0 plan in PLAN.md. Show me the migration and the seam's interface first.
Back up the DB before editing schema.ts.
```

### [x] Step 3 - Hub management and device pairing
**Model:** Opus · **Effort:** Medium
**Scope:**
- A Hub management nav section next to Integrations, admin-only, visible when the hub is on.
- Device list: name, user, OS, connector version, online or last seen.
- Only admins pair devices: an admin creates a pairing code for a user (valid 10 minutes, one-time, shown once). `POST /api/hub/pair` exchanges it for a device token (only its sha256 is stored). Rename, revoke (ends access at once).
- Device auth in `lib/auth.ts` next to sessions, with routes in the role × prefix table (ADR-0012).

**Done when:** pair, rename and revoke work through the API and the UI; a revoked token gets 401; tests pass.
**Prompt:**
```
Do Step 3 of the 5.0.0 plan in PLAN.md.
Back up the DB before editing schema.ts.
```

### [x] Step 4 - Connector skeleton and installers  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `apps/connector` (TypeScript, imports only `core` and `3mf`).
- A status page on `127.0.0.1`: hub URL, pairing code, online state, open the sync folder. It uses i18n from its own `locales/en`.
- The SSE stream plus heartbeat, with reconnects from a cursor.
- Installers from the ADR-0011 pipeline (Inno Setup, `.dmg`, `tar.gz`), start at login, and self-update to the hub's version with rollback.
- Release workflow: connector assets and `SHA256SUMS`, plus GitHub artifact attestations for every asset.
- `apps/connector` joins the version-sync rule (root, `packages/*`, `apps/connector`) in CLAUDE.md and the bump script.

**Done when:** a connector installed on Windows, macOS and Linux pairs with a hub and shows online in Hub management; it updates to a newer test release; the workflow builds all installers; tests pass.
**Prompt:**
```
Do Step 4 of the 5.0.0 plan in PLAN.md. Show me the connector's folder layout and the event protocol first.
```

### [x] Step 5 - Docs, push & v5.0.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/hub.md`: what the hub is, the switch, pairing, the connector install and its unsigned warnings, and a page for company IT (checksums, attestations, install paths).
- CHANGELOG, version `5.0.0-alpha.1`.
- Commit, push `dev`, tag `v5.0.0-alpha.1` on `dev`. Check the run, the pre-release and the images.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 5 of the 5.0.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 10 - Device roots

Design:
- A root can live on a device. The connector watches it, reads 3MF metadata locally with `packages/3mf`, and sends the index and metadata to the hub.
- The hub pulls a file only for slicing, download or the 3D view. Pulled files go to a temp cache with a size cap and an expiry.
- Writes from the web app (create folder, trash) run on the owning connector.
- Offline device: last known data plus an "offline" badge.
- Other users can only download.

### [x] Step 6 - Device roots: index and metadata  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Add root gets a location picker: hub, or an online device. The folder browser goes through the connector.
- The connector watches the root, waits for stable files, sends changes and 3MF metadata, and resends after reconnecting.
- The hub stores them like a scan (same tables and the same project page).
- An offline badge on roots and projects.

**Done when:** a device root's projects appear, update after a save in the slicer, and show offline when the connector stops; tests pass.
**Prompt:**
```
Do Step 6 of the 5.0.0 plan in PLAN.md. Show me the index messages and the offline rules first.
```

### [x] Step 7 - Pull on demand, slice on the hub, remote writes
**Model:** Opus · **Effort:** High
**Scope:**
- Hub → device "upload `<path>`" over SSE. The connector streams the file to the hub, which checks the hash.
- Temp cache (size cap, expiry, cleanup job). The slice queue, download and 3D view use it, and auto slice works for device roots.
- Create project folder and trash run on the connector, inside its root.
- Path checks on both sides (no `..`, no absolute paths, no symlinks out of the root).

**Done when:** a device-root file is sliced on the hub, downloaded and shown in 3D; create folder and trash work remotely; path-escape tests fail as expected; tests pass.
**Prompt:**
```
Do Step 7 of the 5.0.0 plan in PLAN.md.
```

### [x] Step 7b - Device thumbnails in the scan
**Model:** Opus · **Effort:** Medium
**Scope:**
- The connector sends each 3MF's plate thumbnails with the folder scan (only when the folder's digest changed), with a size cap per image and per folder, like the cover.
- The hub stores them under `<dataDir>/thumbnails` and serves plate previews (`/file?entry=`) from there for device roots, so a project page never pulls a whole 3MF just for its previews.
- A chosen cover from a device folder comes the same way (today it keeps the stored thumbnail).
- Offline device: the stored previews still show.

**Done when:** a device project's page shows its plate previews without any `fs.upload`; a save updates them; offline they still show; tests pass.
**Prompt:**
```
Do Step 7b of the 5.0.0 plan in PLAN.md.
```

### [x] Step 7c - Gallery on device projects
**Model:** Opus · **Effort:** Medium
**Scope:**
- Today a device project can't save gallery picks (PATCH returns 403), and `/files/image` reads only hub folders.
- Picked gallery images come with the folder scan, like the picked cover: the device's roots list carries each folder's picks, a new pick marks the folder stale and asks the device to sync, and the hub stores them under `<dataDir>/thumbnails` and serves `/files/image` from there (offline too).
- The picker's other images are pulled on demand (`fs.upload`, images only, online device only); offline, the picker shows only what is stored.
- Picked images count against the folder's size cap (Step 7d); over the cap, the picks that don't fit are left out and the page says so.

**Done when:** gallery picks on a device project save, show, survive a save on the device, and still show offline; tests pass.
**Prompt:**
```
Do Step 7c of the 5.0.0 plan in PLAN.md.
```

### [x] Step 7d - Device folder size setting
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A preference `deviceFolderMaxMb` (default 32) in Settings → Projects, with a hint: how much one device folder's scan may send (docs, cover, plate previews, gallery picks).
- The hub's `PUT /api/hub/device/roots/:id/folders` enforces it per request (the route's static `bodyLimit` becomes the upper bound of the setting), answering 413 over it.
- The connector reads it from `GET /api/hub/device/roots` (like `maxFiles`) and fills the folder in order: scan and docs, cover, gallery picks, then plate previews until the budget is used. The fixed `DEVICE_PREVIEWS_MAX` goes; the per-image caps stay.
- A changed value makes the devices resync (`roots.changed`), so folders that were cut off are sent again.

**Done when:** the setting shows in Settings → Projects, a lower value leaves out previews over it, a folder over the hub's limit gets 413, and a change resends; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 7d of the 5.0.0 plan in PLAN.md.
```

### [x] Step 8 - Project owner and visibility  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Projects get an owner (migration: the admin for existing ones; the creator, or the device's user for device roots).
- Per-user permissions: see all projects or only their own; edit or only download other people's projects in hub roots.
- Device roots are always download-only for everyone but the owner.
- API, project list, search and the 3D view respect it.

**Done when:** the flow is approved; each combination is covered by tests; the UI hides what a user can't do; tests pass.
**Prompt:**
```
Do Step 8 of the 5.0.0 plan in PLAN.md. Show me the permission table first.
Back up the DB before editing schema.ts.
```

### [x] Step 8b - Connector updates: outdated alert, update now, restart and stop
**Model:** Opus · **Effort:** Medium
**Scope:**
- The connector reports a failed update to the hub: the download failed, or the launcher rolled back the new version.
- Hub management marks a device whose connector version isn't the hub's ("Outdated", or "Update failed" with the reason). An alert (hub module, admins) is raised when a device stays outdated or its update fails, and clears once it matches.
- **Update now** per device (admin): a new `connector.update` event. The connector retries the download at once, including a version that rolled back before. Offline device: the button is disabled.
- Connector status page: **Restart** and **Stop** buttons (POST, same Host and Origin checks as Pair). Restart exits with the launcher's restart code; Stop ends the connector until it is started again from the start menu or launcher, or at the next login. Stop asks for confirmation, since the device goes offline for the hub.

**Done when:**
- An outdated connector shows in Hub management and raises the alert.
- Update now updates it, tested against a local build with `APP_DOWNLOAD_URL`.
- Restart and Stop work from the status page.
- Tests pass.

**Prompt:**
```
Do Step 8b of the 5.0.0 plan in PLAN.md.
```

### [x] Step 8c - Project permissions: leaks and owner change
**Model:** Opus · **Effort:** Medium
**Scope:**
- Prints, orders, quotes, stats and tags don't show the name or link of a project the user can't see (`visibleProjects`, `projectAccess`). The rows stay; the project shows as hidden ("Other project"), and stats still count it.
- The project trash lists only files from roots the user may edit (`mayEditRoot`). Restoring or emptying the trash checks the same rule on the server.
- Change owner on the project page: admins only, from a list of users. Not offered for projects in device roots, because the device's user owns those. Uses the existing project update route.

**Done when:** a user who sees only their own projects finds no other project's name in prints, orders, quotes, stats, tags or the trash (covered by tests); an admin can change a project's owner in the UI; tests pass.
**Prompt:**
```
Do Step 8c of the 5.0.0 plan in PLAN.md.
```

### [x] Step 9 - Docs, push & v5.0.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/hub.md`: device roots, what offline means, plate previews and gallery on device projects, the device folder size setting, permissions, connector updates (outdated alert, Update now) and the status page's Restart and Stop.
- CHANGELOG, version `5.0.0-alpha.2`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 9 of the 5.0.0 plan in PLAN.md. Only document what changed since 5.0.0-alpha.1.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 11 - Hub roots: sync

Design:
- `hub_files` (root, path, size, sha256, version, deleted, lock) plus a change sequence number. Connectors pull "changes since cursor" and upload with their base version.
- Base version current → new version. Otherwise → conflict copy `<name> (conflict <device> <date>).<ext>` plus an alert.
- A local delete moves the file to the root's trash on the hub. Mass delete guard.
- Sync mode per device: everything, or selected projects, plus **Open on my workstation**.
- Clocks are never compared across machines.

### [x] Step 10 - Hub file index and transfer API  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration `hub_files`. The index is kept current by the existing scanner and watcher, so files edited on the hub itself count too.
- `GET changes?since=`, download, upload: stream to temp, check sha256 and base version, rename into place, or keep a conflict copy.
- Delete → trash. A conflict alert with a CTA to the project.

**Done when:** the flow is approved; concurrent uploads of the same base give exactly one version and one conflict copy (test); tests pass.
**Prompt:**
```
Do Step 10 of the 5.0.0 plan in PLAN.md. Show me the change feed and the upload rules first.
Back up the DB before editing schema.ts.
```

### [x] Step 11 - Connector sync engine  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- One folder per root under the device's sync folder.
- First sync, then pull changes and push local changes after the stability check.
- Downloads to a temp file plus rename. Read-only files for projects the user may only download.
- State in a JSON file: per file, the last synced version and hash.
- Mass delete guard (threshold in Hub management): it pauses, asks on the status page, and raises an alert.
- Sync state on the status page and in Hub management.

**Done when:** two connectors and the hub stay in sync through edits, renames, deletes and a conflict; a mass delete pauses; a killed connector resumes without re-downloading everything; tests pass.
**Prompt:**
```
Do Step 11 of the 5.0.0 plan in PLAN.md. Show me the sync loop and its state file first.
```

### [x] Step 12 - Selected projects and Open on my workstation
**Model:** Opus · **Effort:** Medium
**Scope:**
- Device sync mode: everything or selected projects (Hub management and the status page). Removing an unselected project's local copy is not a delete.
- An **Open on my workstation** button on the project page and file rows, when the user has an online device. The hub sends "open". The connector syncs the project if it isn't there yet, then opens the file in its detected slicer, through the adapter's slicer launcher as the server does today.

**Done when:** with selected projects, Open downloads the project and opens the slicer; the save syncs back and auto slice runs on the hub; tests pass.
**Prompt:**
```
Do Step 12 of the 5.0.0 plan in PLAN.md.
```

### [x] Step 12b - Connector folders: only shared folders are browsable  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Today the hub's folder browser (`fs.list`) can list the device's whole filesystem. The connector status page gets a **Folders** section: add (typed path, checked to exist) and remove the local folders the hub may use. Stored as real paths in `state.json` (`folders`). A folder inside another one is refused (already covered).
- Upgrade: a connector with no `folders` yet seeds them from its current device roots on the first roots fetch, so nothing breaks.
- `fs.list` is confined: no path → the folders as starting points (instead of drives, `/` and home); any other path must resolve (`realpath`) inside a folder (reuse `below()` from `packages/host/src/rootPath.ts`), else EACCES → hub 403 `path_denied`. `POST /api/roots` checks through `fs.list`, so a root outside the folders is refused.
- A device root outside the folders isn't watched or served: the connector reports it, and the hub shows a "Not shared on the device" badge (like offline: last known data, projects never marked missing).
- Removing a folder is refused while a hub root inside it has projects (`GET /api/hub/device/roots` gains a `projects` count; with no roots list fetched yet, removal waits for the hub). The hub already refuses removing a root with projects (409 `root_in_use`).
- Windows paths compare case-insensitively. The sync folder (hub roots) is not affected.
- i18n `connector:folders.*`, `projects:roots.*`.

**Done when:** the hub can't list or add anything outside the device's folders (path-escape and symlink tests); an upgraded connector keeps its roots; a folder holding a used root can't be removed; tests pass.
**Prompt:**
```
Do Step 12b of the 5.0.0 plan in PLAN.md. Show me the folder rules and the upgrade seeding first.
```

### [x] Step 13 - Docs, push & v5.0.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/hub.md`: hub roots, sync modes, conflicts, trash, the mass delete guard, connector folders.
- CHANGELOG, version `5.0.0-alpha.3`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 13 of the 5.0.0 plan in PLAN.md. Only document what changed since 5.0.0-alpha.2.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 12 - Locks and versions

Design:
- Locks: off · on · strict (Hub management). Opening through the connector, or the first local change, takes a lock, and other devices set the file read-only.
- Release: the slicer process exits (where Step 1 found this observable), Done editing, an idle timeout, or an admin force-unlock.
- Strict: an offline device can't lock, so it's read-only.
- Versions: on/off and keep N. The previous content goes to `<dataDir>/versions/<rootId>/<fileId>/<version>`, outside the root.

### [x] Step 14 - Check-out locks  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Lock fields on `hub_files`, with lock and unlock routes.
- The connector takes a lock on Open and on the first change, sets the file read-only on other devices, and releases it as Step 1 decided.
- A Done editing button in the web app and on the status page; idle timeout (setting); admin force-unlock.
- Strict mode for offline devices.
- "Being edited by `<user>` on `<device>`" on the project page.

**Done when:** the flow is approved; a second device can't save a locked file; release works through each path; strict mode makes an offline device read-only; tests pass.
**Prompt:**
```
Do Step 14 of the 5.0.0 plan in PLAN.md. Show me the lock states and release paths per OS first.
Back up the DB before editing schema.ts.
```

### [x] Step 14b - One Open button: this machine's slicer  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- The project page and the file rows get **one** Open button instead of "Open in slicer" and "Open on my workstation". It opens the slicer on the machine the user is sitting at:
  1. **The server's own machine** (a loopback socket and a loopback Host, as the login page's "on this PC" test in `routes/auth.ts`): `target: "slicer"`, the slicer from Settings → Integrations, as today.
  2. **A machine with a connector:** the page probes the local connector (`http://127.0.0.1:<port>`, the port from the connector's launcher entry). The connector answers a new `GET /api/whoami` with its device id only, with CORS limited to the hub's own origin (it knows its hub URL) and checked against the Host header as today. If the id is one of the user's online devices with a slicer, `target: "device"` for that device.
  3. **Probe failed** (no connector, blocked by the browser, Safari or a Local Network prompt): fall back to the user's online devices with a slicer. One device is used without asking; several keep today's device dropdown.
  4. No slicer anywhere: the button is hidden, as now.
- ADR-0014 gets an amendment (the only readable endpoint of the connector's page, why it is safe: id only, hub origin only, no state-changing route; the probe is a hint, the hub still checks that the device belongs to the user). `docs/hub.md` and the i18n keys follow (`projects:detail.open*`).
- Opening on the server's machine takes no hub lock (it edits the hub root in place); the project page shows the lock holder as now, and the docs say locks are soft.
- Device-root projects are unchanged: no Open button, view and download only.
- Probe result cached for the page session; a failed probe never blocks the page or shows an error.
- give connector option to not select default slicer. if a connector does not have a a default slicer, ask user what is the slicer that should open.

**Done when:** on the server's machine the button launches the integration slicer; on a workstation with a connector it launches that device's slicer without a dropdown, even with two devices paired; with the connector stopped or the probe blocked it falls back to the online device(s); another origin can't read `/api/whoami`; tests pass.
**Prompt:**
```
Do Step 14b of the 5.0.0 plan in PLAN.md. Show me the three-way decision and the connector endpoint first.
```

### [x] Step 15 - File versions
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Settings on/off and keep N (Hub management). On an accepted upload, the previous content moves to the versions folder. Prune past N, and when N is lowered.
- A file history on the project page (version, user, device, date, size) with Download.
- Disk use in Hub management. Backups list whether they include versions.

**Done when:** N uploads keep N versions; older ones download intact; lowering N prunes; tests pass.
**Prompt:**
```
Do Step 15 of the 5.0.0 plan in PLAN.md.
```

### [x] Step 16 - Docs, push & v5.0.0-alpha.4
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/hub.md`: locks and their limits (soft locks), versions and disk use.
- CHANGELOG, version `5.0.0-alpha.4`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 16 of the 5.0.0 plan in PLAN.md. Only document what changed since 5.0.0-alpha.3.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 13 - Slice workers

Design:
- An admin marks a device as a slice worker and picks its slicer (ADR-0014): one **installed** on the device (detected, or a typed path), or a **managed** one (ADR-0013) that the connector downloads into its own data folder, with no admin rights.
- For a managed slicer the hub fixes the version. Either way it pushes its managed config folder (presets), and slicing never touches the user's own slicer settings.
- The worker is one more slice-capable integration in the plate → project → default pickers (4.2.0 Step 13b).
- Jobs go out over SSE. The worker pulls the file (or uses its local copy if the hash matches), slices, and uploads the result.

### [x] Step 17 - Slicer on a device: installed or managed  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- The connector reports its installed slicers (ADR-0014): Windows `Uninstall` registry keys (path from `DisplayIcon`), macOS `/Applications/*.app` `Info.plist`, Linux `flatpak list --app` (run through `flatpak run`); AppImages and anything else are a typed path checked with `--help`. Shown per device in Hub management with name, path and version.
- Move the `managedSlicer` download, digest check, unpack and smoke test from `apps/server` into a shared package. The server and the connector both use it.
- A "slice worker" switch per device in Hub management. A **worker** integration ("Bambu Studio (worker)") picks a worker device and, on its card, its slicer: an installed one (found, or a typed path checked with `--help`), or a managed one.
- Managed: install, update and remove on the worker, driven from the hub, with progress shown on the worker integration's card.
- Presets stay on the hub (the worker integration's zip import, system and user). Step 18's job carries the 3MF, plus the flattened presets only when one is picked, so nothing is synced to the worker. Work files stay in the connector's data folder under the home folder (a Flatpak slicer can't read `/tmp`).

**Done when:** the flow is approved; a Windows worker uses its installed Bambu Studio and a macOS worker installs the hub's managed slicer version, both with the hub's presets; detection finds the installed slicers on Windows, macOS and a Linux Flatpak; the server's own managed slicer still works; tests pass.
**Prompt:**
```
Do Step 17 of the 5.0.0 plan in PLAN.md. Show me the detection results, the shared package's API and the install states first.
```

### [x] Step 18 - Slice jobs on workers
**Model:** Opus · **Effort:** High
**Scope:**
- Workers appear as slice-capable integrations ("Bambu Studio (WS-3)").
- The slice queue sends jobs to the picked worker: the file is pulled or reused by hash, the result uploaded, the same cache key including the slicer version.
- Job timeout. When the worker is offline, the job waits and shows why, with an option to fall back to the hub's slicer.
- The connector status page shows when the device is a slice worker.
- Make the "indexes a device root" test in `apps/connector/src/hub.test.ts` reliable under a full parallel run (it timed out once in Step 17).

**Done when:** an arm64 Docker hub with no slicer slices through a worker; results match a hub slice of the same file and version; tests pass.
**Prompt:**
```
Do Step 18 of the 5.0.0 plan in PLAN.md.
```

### [x] Step 19 - Docs, push & v5.0.0-alpha.5
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/slicing.md` and `docs/hub.md`: slice workers, when to use them, matching presets.
- CHANGELOG, version `5.0.0-alpha.5`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 19 of the 5.0.0 plan in PLAN.md. Only document what changed since 5.0.0-alpha.4.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 14 - Release

### [x] Step 20 - Real test: VPS, NAS and three workstations
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A hub on a VPS behind Caddy (HTTPS), plus a hub on a NAS (Docker).
- Connectors on Windows, macOS and Linux, plus one on a NAS used as a device root.
- Pairing and revoking; hub root sync in both modes; Open on my workstation; a conflict; the mass delete guard; locks (on and strict) with a device going offline; versions.
- A device root offline and back; a root outside the connector's folders is refused; removing a folder in use is refused.
- A slice worker for an arm64 hub; antivirus and SmartScreen behaviour on Windows.

Fix anything found and note it in the CHANGELOG (alpha.6 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 20 of the 5.0.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 21 - Docs, push & v5.0.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` (Hub management, the project page with the lock and Open button, file history), README (hub section), CHANGELOG, version `5.0.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.0.0` on `main`. Check the run, the release, the images and the connector installers.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; images and connector installers are published; updating 4.2.0 (git and installer) to 5.0.0 works, with the hub off.
**Prompt:**
```
Do Step 21 of the 5.0.0 plan in PLAN.md. Only document what changed since the last 5.0.0 pre-release.
Then fast-forward main to dev, push, push the v5.0.0 tag and confirm the release.
```

## Out of scope for 5.0.0 (later plans)
- Printing from the web app: both root locations can give the hub the sliced file.
- A WebDAV drive served by the hub, for browsing without syncing.
- Restoring a version in place.
- Several users on one shared workstation.
- The network storage module (SMB and cloud mounts on the hub).

---

# Plan 5.1.0 - Roles, permissions, alerts & shared presets

Minor release, starts after the 5.0.0 release. Design: ADR-0016, which supersedes ADR-0012's fixed roles, and ADR-0017 for shared slicer presets.

## Phase 15 - Fixes & settings

### [x] Step 1 - Accent selector shows the picked color
**Model:** Sonnet · **Effort:** Low
**Scope:** The Appearance accent Combobox reads `useTheme()` (like `ThemeToggle`), not the preferences query that `setTheme` never updates. Check every other reader of `prefs.accent`.
**Done when:** picking an accent updates the selector at once and after a reload; e2e; tests pass.
**Prompt:**
```
Do Step 1 of the 5.1.0 plan in PLAN.md.
```

### [x] Step 2 - Settings → Projects, organized
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Split the one `Section` in `ConfigPages.tsx` into cards: **Project folders** (roots list and add form, moved to its own file), **Scanning & limits** (scan max files, viewer and upload size), **Hub devices** (device folder size, only with the hub on), **Trash**.
- Same fields and behaviour; clearer labels and hints; mobile and keyboard checked. Use `frontend-design`.

**Done when:** every field still saves; the layout is reviewed on mobile and desktop; screenshots are updated if one shows this page; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 2 of the 5.1.0 plan in PLAN.md. Use frontend-design. Show me the card layout first.
```

### [x] Step 3 - Edit connector page  **[plan mode]**
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- New **Edit connector** page in hub management; the machine name on the connector card links to it. Every connector setting lives there: port, autostart on or off, plus the settings the card has today. Changes reach the connector as commands over the hub↔connector event stream; admin only; offline connectors get a clear message.
- The connector card keeps only **Revoke** and **Restart connector**.

**Done when:** each setting saves from the page and reaches the connector; the card shows only the two actions; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 3 of the 5.1.0 plan in PLAN.md. Show me the page layout, the command messages and the offline behavior first.
```

### [x] Step 4 - Connector: one hub per machine, unpair, server controls **[plan mode]**
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A connector refuses to start on a machine where a hub is running (checked on start, clear message).
- **Unpair** from the connector side (status and pair page), for when the hub has a fatal error and needs a new install: clears the local token and state; the hub shows the device offline until an admin removes it.
- **Stop server** and **Restart server** on the connector's pair screen.
- Refactor connector side interface to be more slick and with a more appealing design.

**Done when:** all three work; strings go through i18n; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 4 of the 5.1.0 plan in PLAN.md.
```

### [x] Step 5 - Selected projects default, newest-first quote picker
**Model:** Sonnet · **Effort:** Low
**Scope:**
- Hub management settings: a default "sync selected projects" setting that new devices start with (on by default).
- The project selector in quotes lists newest first.

**Done when:** a new device gets the default; the selector order is covered by a test; tests pass.
**Prompt:**
```
Do Step 5 of the 5.1.0 plan in PLAN.md.
```

## Phase 16 - Roles and permissions

Design:
- `roles` table (id, name, built-in, disabled, permissions, project rights, alert kinds). Seeded **Admin** (all permissions; can't be edited, disabled or deleted), **Editor** and **Viewer** with exactly today's rights. `users.role` → `roleId`.
- A fixed **permission catalog**, mapped from today's role × prefix table: per module none · read · write · manage (manage = setup and the module's settings page; printers, maintenance, filament, projects, prints, costs: quotes, orders and clients; stats), plus integrations sync, integrations review, integrations manage, hub manage, settings (server, backup, logs, branding, alerts), users & roles manage. Project rights: see all, edit others', edit other devices.
- **Per-user overrides:** every permission and project right is tri-state (same as role · allow · deny), edited only by users with users & roles manage. Users can't change their own permissions. Effective rights are read per request, so no session reset is needed.
- No escalation: a manager can't grant what they don't have, can't change their own role or rights, and can't touch the Admin role or its users.
- A disabled role: its users can't sign in and their sessions end. A role with users can't be deleted (409 `role_in_use`). The last enabled Admin user stays protected.
- `roots.editBy = roles` means "users with projects write". The per-policy editor flags stay as an extra gate for non-admins with the sync or review permission. Device tokens act with their user's rights. No-users mode is unchanged.

### [x] Step 6 - ADR-0016 roles, permissions and alert delivery  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** `docs/adr/0016-roles-permissions-alerts.md`: the designs of Phases 16 and 17, the permission catalog mapped from every prefix in `lib/auth.ts`, the alert kind catalog with each kind's permission, the migration, the escalation rules, rejected options. ADR-0012 marked partly superseded.
**Done when:** the ADR is approved; every route prefix and alert kind maps to a permission.
**Prompt:**
```
Do Step 6 of the 5.1.0 plan in PLAN.md. Show me the permission catalog mapped from today's table first.
```

### [x] Step 7 - Roles and permissions: schema and server  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration: `roles` seeded, `users.roleId`, user overrides (null = same as role), project rights moved to role defaults plus user overrides.
- `can()`, `mayTask`, `mayEditRoot` and `projectAccess` use effective rights. `/api/roles` CRUD; `/api/users` takes overrides; `/api/auth/me` returns effective permissions.
- Escalation and last-admin rules on the server.

**Done when:** the role-matrix test proves the seeded roles behave exactly as before; overrides and escalation rules are covered; the migration applies on a copy of the real DB; tests pass.
**Prompt:**
```
Do Step 7 of the 5.1.0 plan in PLAN.md. Show me the schema and the migration first.
Back up the DB before editing schema.ts.
```

### [x] Step 8 - Users and roles pages
**Model:** Opus · **Effort:** Medium
**Scope:**
- Settings → Users becomes a table: name (link to the edit page), email, role, state; row actions reset password, disable, delete.
- User edit page: name, email, role, disabled, permission overrides (same as role · allow · deny) and project rights, each showing its effective value.
- Settings → Roles: a table (name → edit page, users count, disable, delete) and a role edit page (permissions, project rights; default alerts once Phase 17 lands). New role.
- `useCan(permission)` replaces `useCan("write" | "admin")` across the app. Use `frontend-design` for the tables and edit pages.

**Done when:** a custom role and a user override change what that user sees (e2e); keyboard and mobile work; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 8 of the 5.1.0 plan in PLAN.md. Use frontend-design.
```

### [x] Step 9 - Docs, push & v5.1.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/users.md`: roles, permissions, overrides, the upgrade from fixed roles.
- CHANGELOG, version `5.1.0-alpha.1`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 9 of the 5.1.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 17 - Alerts per role and user

Design:
- Alerts are still raised once per condition, and resolving stays shared: an alert that needs action (spool review, maintenance due, missing price…) resolves for everyone when its condition clears. Info alerts are read and dismissed per user.
- Which kinds a user gets: the role's default kinds, overridden per kind by the user (in app · notify). A user never gets a kind whose permission they lack, nor an alert about a project they can't see.
- The global on/off switches (`spoolNoPriceAlert`, `spoolNoOpenDateAlert`) move into the role defaults, migrated as they are. Thresholds (`lowSpoolGrams`, maintenance lead) stay global, because alert rows are shared. The per-spool, per-maintenance-type and per-policy switches stay.
- Delivery per user: the mail server and the ntfy server stay global (admin). Each user turns on email (to their account email) and/or sets their own ntfy topic and token (encrypted, never returned). Sent once per user (`alert_states.notifiedAt`); a user's snooze holds delivery; disabled users get nothing.
- No-users mode: the Admin role's kinds and today's global destinations apply.

### [x] Step 10 - Who gets which alert  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- The kind catalog with a permission per kind (ADR-0016). Role default kinds and user overrides, migrated from the global switches.
- `GET /api/alerts`, history, detail and the unread badge filter by subscription, permission and project visibility.
- Settings → Alerts keeps the thresholds and the servers, and warns when no enabled user gets an action kind (e.g. maintenance due).
- Tests per kind: shared resolve for action kinds, per-user dismiss for info kinds.

**Done when:** a viewer without filament access gets no spool alerts; a hidden project's alert never shows; resolving an alert clears it for everyone; tests pass.
**Prompt:**
```
Do Step 10 of the 5.1.0 plan in PLAN.md. Show me the kind catalog and the filter rules first.
Back up the DB before editing schema.ts.
```

### [x] Step 11 - Delivery per user: email and ntfy  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Global mail and ntfy servers (admin). Per user: email on/off, ntfy topic and token, a test button.
- Sending per user and kind with `alert_states.notifiedAt`, re-armed after a snooze. Secrets never logged or returned.
- Migration: today's email recipient and ntfy topic become the oldest enabled admin's delivery, so nothing stops.

**Done when:** two users with different kinds receive only their own; a failed send retries without duplicates; the migration keeps today's notifications; tests pass.
**Prompt:**
```
Do Step 11 of the 5.1.0 plan in PLAN.md. Show me the send loop and the migration first.
Back up the DB before editing schema.ts.
```

### [x] Step 12 - My alerts on the user page
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A **My account** page from the user menu: name, password, my alerts (in app · notify per kind I can get, with "same as role" to reset), my delivery. No permissions here.
- The admin's user edit page and the role page show the same alert list for that user or role.

**Done when:** a user changes their own alerts and delivery, and an admin changes another user's; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 12 of the 5.1.0 plan in PLAN.md.
```

### [x] Step 13 - Docs, push & v5.1.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/alerts.md` (who gets what, delivery per user, thresholds) and `docs/users.md`.
- CHANGELOG, version `5.1.0-alpha.2`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 13 of the 5.1.0 plan in PLAN.md. Only document what changed since 5.1.0-alpha.1.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 18 - Shared slicer presets

The hub keeps one slicer preset library that the hub slicer, slice workers and workstations' desktop slicers all use. Today user presets reach the hub only through the slicer zip, which replaces `config/user` wholesale.

Design: ADR-0017 (confirmed on real installs in Step 14). In short:
- **Why:** a saved 3MF already holds its resolved settings, so slicing "as saved" needs no presets. Presets matter when the app overrides the print, filament or printer (Print setup, filament prices and densities from `slicerPresetLibrary.read`) and for the same results on every worker.
- **Hub only.** A single-PC install already slices with its desktop slicer folder.
- **Library:** per slicer library (`bambu-studio`, `orca-slicer`) and kind (machine, process, filament), in a `slicer_presets` table plus `slicer_preset_versions`: json, canonical sha256 (sorted keys, no whitespace), version, tombstone, `seq` change cursor, who saved it, from which device and when. The hub writes the live presets to `<dataDir>/presets/<library>/default/<kind>/`, and the managed slicer's `config/user` is a junction to that folder, like `config/system`. Worker integrations' `slicerConfigDir` points there too. The slicer zip merges into the library instead of replacing it.
- **Two opt-in switches per device:** *Share my presets* (desktop → hub) and *Install hub presets* (hub → desktop), set by the new `presets.manage` permission.
- **Conflicts:** the same canonical sha is never a conflict and is never re-sent; this also stops same-account loops through the cloud. A stale base with other content becomes a conflict copy named like hub files (`conflictName`), with the `name` inside the json renamed too, plus a `preset_conflict` alert.
- **Bambu Cloud and OrcaCloud rules** (the folder is `user/<app.preset_folder>/`, or `user/default/` when signed out; `.json` + `.info` in account folders, the same format for both slicers):
  - New preset: `.info` with an empty `setting_id`, `sync_info = create`, the folder's `user_id`, and `base_id` = the root system preset's `setting_id`. Never `create` under a name the cloud already has.
  - Changed preset: keep `setting_id`, `sync_info = update`, `updated_time = max(old + 1, now)`. Without it the edit stays on that PC only. OrcaCloud doesn't upload disk edits even then (a warning on the device page).
  - Write only while that slicer's process is closed: presets are read at startup and at sign-in only. Queue until then.
  - Deletes never reach desktops, because the cloud brings them back. A hub delete removes the preset from the hub and workers and tells the user to delete it in the slicer. A desktop delete only shows "removed on <device>".
  - Json that doesn't parse is never stored or written (the slicers silently delete such files), with a `preset_skipped` alert. `"nil"` values are valid.
  - Back up the desktop user folder to a zip before the first write. Write json in the slicer's own style (4 spaces for Studio, tabs for Orca).
  - A preset whose `inherits` parent this slicer lacks is skipped on that device, with a `preset_skipped` alert.

### [x] Step 14 - Preset spike and ADR-0017  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- On real installs (Bambu Studio signed in and signed out; Orca 2.4 signed out and on OrcaCloud), confirm the `.info` rules, startup-only reading, delete resurrection and the same-account echo.
- Decide the storage: hidden hub root or `slicer_presets` table. Decide who may share and delete presets (a 5.1 permission) and the preset alert kinds (Phase 17 catalog).
- `docs/adr/0017-shared-slicer-presets.md`: design, findings, rejected options (writing into desktop folders without `.info` handling; reading Bambu Cloud's undocumented preset API).

**Done when:** the ADR is approved; every rule above is confirmed or corrected from a real install.
**Prompt:**
```
Do Step 14 of the 5.1.0 plan in PLAN.md. Guide me through each test install, then show me the storage choice first.
```

### [x] Step 15 - Hub preset library
**Model:** Opus · **Effort:** High
**Scope:**
- Storage per ADR-0017, zod schemas in `packages/core/src/schemas`, API, and a **Slicer presets** page in Hub management: per library and kind, versions, who saved, conflicts, download, delete.
- Slicer zip import merges into the library. The managed slicer's `config/user` points at the library; workers get it.
- Preset changes mark affected slices outdated: add the presets' sha to the slice fingerprint (today it is the file sha, print profile, integration and slicer version).
- `presets.manage` permission (ADR-0016 catalog, Editor on by data migration) and the `preset_conflict` / `preset_skipped` alert kinds (one migration).

**Done when:** a zip import from two PCs keeps both sets; a hub delete disappears from a worker; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 15 of the 5.1.0 plan in PLAN.md. Use frontend-design for the page.
Back up the DB before editing schema.ts.
```

### [x] Step 16 - Share my presets (desktop → hub)
**Model:** Opus · **Effort:** High
**Scope:**
- Device switch *Share my presets* in Hub management. The connector watches its slicers' user preset folders (`app.preset_folder` in the slicer's `.conf`, empty = `default`), ignores `.info` changes, and uploads changed `.json` with their base version.
- json validation, conflict copies with the inner name renamed, `preset_conflict` alert. A desktop delete only shows "removed on <device>".

**Done when:** a preset saved in Bambu Studio on one workstation shows on the hub within a minute; two edits of the same preset give a conflict copy and an alert; tests pass.
**Prompt:**
```
Do Step 16 of the 5.1.0 plan in PLAN.md.
```

### [x] Step 17 - Install hub presets (hub → desktop)  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Device switch *Install hub presets*. Writes queue until the slicer's process is gone (a check by process name; the check-out lock only knows pids the connector started). `.info` rules per ADR-0017 for Bambu and OrcaCloud; backup zip before the first write; same canonical sha = no write; no delete propagation; skip and alert on a missing `inherits` parent.
- The device page shows the target folder, the queue, the last backup and, for OrcaCloud, that edits stay on that PC.
- A way to reach Hub management → Slicer presets without `hub.manage`. Today the Hub nav item and the link on the Hub page both need it, while the page's API only needs `projects` read to see and `presets.manage` to change (ADR-0017). With the hub off, it stays hidden.

**Done when:** a hub preset appears in a closed Bambu Studio after its next start, signed in and signed out; it survives a Bambu Cloud sync; two workstations on the same account don't loop; an Editor reaches Slicer presets from the navigation and can use its switches, and a Viewer sees the presets without them (e2e); tests for the `.info` writer and echo suppression pass.
**Prompt:**
```
Do Step 17 of the 5.1.0 plan in PLAN.md. Show me the .info writer and the write queue first.
```

### [x] Step 18 - Docs, push & v5.1.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/slicing.md` and `docs/hub.md`: how presets flow, the two switches, the Bambu Cloud and OrcaCloud caveats, and a tip for farms (one Bambu account, or cloud sync off on farm PCs).
- CHANGELOG, version `5.1.0-alpha.3`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 18 of the 5.1.0 plan in PLAN.md. Only document what changed since 5.1.0-alpha.2.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 19 - Release

### [x] Step 19 - Real test: roles, alerts, delivery and presets
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Upgrade a copy of a real 5.0.0 DB.
- A custom role; a user override; a user manager who isn't an admin (escalation refused); a disabled role.
- Each alert kind reaching the right users in the app, by email and by ntfy; no-users mode.
- Presets with three workstations, two of them on the same Bambu account: share, install, conflict, delete, a worker slicing with a shared preset.

Fix anything found and note it in the CHANGELOG (alpha.4 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 19 of the 5.1.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 20 - Docs, push & v5.1.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` (Users, Roles, My account, Slicer presets), README, CHANGELOG, version `5.1.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.1.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.0.0 to 5.1.0 keeps every user's rights and alerts.
**Prompt:**
```
Do Step 20 of the 5.1.0 plan in PLAN.md. Only document what changed since the last 5.1.0 pre-release.
Then fast-forward main to dev, push, push the v5.1.0 tag and confirm the release.
```

## Out of scope for 5.1.0 (later plans)
- Per-user thresholds: alert rows are shared.
- Other delivery channels (push, webhooks) and per-user mail servers.
- Quiet hours and digests.
- Reading presets straight from Bambu Cloud (undocumented API); editing preset values on the hub; a downloadable preset bundle for devices without a connector.

---

# Plan 5.2.0 - Project folders, archive & delete, connector user

Minor release, starts after the 5.1.0 release. Design: ADR-0018 for archive, delete and bulk actions.

## Phase 20 - Fixes & connector user

### [x] Step 1 - Stats: material cost in the filament table
**Model:** Sonnet · **Effort:** Low
**Scope:** The filament table's last column shows `total` (material, energy, wear and maintenance). In the filament table only, show the row's `material`, already returned by the API, under a new "Material cost" header. `costColumns` in `StatsPage.tsx` is shared with the printer and project tables, which keep Total cost.
**Done when:** the filament column shows material cost only and sorts and filters by it; the other tables are unchanged; test; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 1 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 2 - Sync errors clear when the sync works again
**Model:** Sonnet · **Effort:** Low
**Scope:** A successful run resolves the open `sync_error` alerts of the same `task` (`sync:<integration>:<type>`) in `integrations/sync.ts`, so they leave everyone's list. Errors of another sync type stay. `sync_error` stays one-shot in `evaluate.ts`: the run clears it, not the evaluator. Same update as `updates.ts` and `managedSlicer.ts`.
**Done when:** fail then succeed resolves the alert; a success of another type doesn't; a later failure raises a new one; tests pass.
**Prompt:**
```
Do Step 2 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 3 - Show the connector's user
**Model:** Sonnet · **Effort:** Low
**Scope:**
- Connector status page: the user this connector acts as, from the hub. Hidden in no-users mode.
- Hub: the user on the connector card and on the Edit connector page's identity card (today only read-only text under Software).

**Done when:** both pages show the user and follow a rename; no-users mode shows none; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 3 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 4 - Change the connector's user  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- The status page has no login and a connector acts with its user's rights, so a free picker there would let anyone at that PC become an admin. The change needs a code from the hub.
- Hub, Edit connector page (`hub.manage`, same rules as picking a user at pairing): generate a code for a chosen user, tied to this device, one use, expiring. Extends `pairing_codes`.
- Connector status page: enter the code, choose what happens to the projects in this connector's device folders (move to the new user, or stay with their owner), confirm. Needs the hub online; clear errors for a wrong, expired or used code. The device keeps its identity, token, roots and settings.
- Effective rights follow at once (`devices.userId` is read per request). Projects in hub folders are never touched. The change goes in the log.

**Done when:** the user changes without re-pairing, with both owner choices; a code for another device or a used code is refused; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 4 of the 5.2.0 plan in PLAN.md. Show me the code format, the API and the screens first.
Back up the DB before editing schema.ts.
```

## Phase 21 - Project folders

Design:
- Changing a project's root keeps the same relative folder. By default it only changes the database: files are moved by the user first and nothing on disk is touched. With "Move files" on, the app moves them from the previous root to the new one (both on the hub).
- A project whose folder isn't at the new root shows as missing, as it does today.

### [x] Step 5 - Import review: bulk folder change
**Model:** Sonnet · **Effort:** Medium
**Scope:** Rows can already pick a folder, create one or have none (`FolderCell`). Add a bulk action in `ReviewTable`, with scope all, selected or filtered: replace the start of the path (for example `/volume1/projects` → a folder picked inside the current roots), pre-filled with the rows' common start. Subfolders are kept. Rows with no match or a new path outside the roots show as today.
**Done when:** a file with another machine's paths imports into the new root with subfolders kept; `pnpm i18n:check` and tests pass; e2e.
**Prompt:**
```
Do Step 5 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 6 - Change the root of many projects  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Settings → Projects: an action opening a dialog with a projects table (filter by root, name, folder state; select), then pick the new root and confirm.
- Server: one route that relinks the selection. Needs `projects` manage, per-project access and the root's edit rule. Reuses what `POST /projects/:id/folder` does: `assertRootEditable`, the device root owner rule, `scanner.refresh`. The files are the same, so plates and slices are kept.
- A project whose target is already taken (`folder_in_use`) is skipped and reported; the others go through.

**Done when:** projects move to a new root with their relative folders; missing ones show as missing; conflicts are reported; no file is touched (test); e2e; keyboard and mobile work; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 6 of the 5.2.0 plan in PLAN.md. Show me the dialog and the API first.
```

### [x] Step 7 - Docs, push & v5.2.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Docs: moving to a new machine (backup, move the files, restore, bulk change projects root), changing a connector's user, material cost in stats.
- CHANGELOG, version `5.2.0-alpha.1`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 7 of the 5.2.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 22 - Archive and delete everywhere

Applies to printers, accessories, maintenance types, printer brands, printer models, machine profiles, print profiles, spools, filament brands, filament materials, filament profiles, projects, prints, orders, quotes, clients. Maintenance task records stay permanent history.

Design:
- **Archive** hides an item from lists and pickers; a "Show archived" filter finds it and Restore brings it back. Nothing else changes: stats, costs and spool weight still count it.
- **Delete** is real and only works when nothing depends on the item. If something does, a 409 says what, and the message names those items (and whether they're archived). Archived items still block.
- Depends on it (blocks delete):
  - printer: prints, maintenance tasks, accessory installs, maintenance types that list it
  - accessory: maintenance tasks, installs, maintenance types that list it
  - maintenance type: maintenance tasks
  - printer brand: printer models
  - printer model: printers, machine profiles, print profiles, maintenance types that list it
  - machine profile: prints
  - filament brand, filament material: filament profiles
  - filament profile: spools, print usages
  - spool: print usages
  - project: prints, orders, quotes, and its folder still having files (today's rule, also a device folder and a kept unlinked one)
  - order: prints
  - quote: orders
  - client: orders, quotes
  - print, print profile: nothing
- Goes with the item (never blocks): comments, a spool's weight log, a print's usages (filament returns to the spool, as today), an order's project links, a project's plates, tags, collection and device links, the item's tags, import snapshot and open alerts.
- Cleared, the row stays: a plate's printer or print profile, a printer's print profile, the default printer setting.
- **Permissions:** single-row actions keep today's level. Bulk needs `manage` on the item's module (printers, maintenance, filament, projects, prints, costs). Project bulk also checks per-project access: projects the user can't edit are skipped and reported.
- **Partial bulk:** free rows go through; a result dialog lists the blocked ones and what uses each, with links.

### [x] Step 8 - ADR-0018 archive, delete and bulk actions  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** `docs/adr/0018-archive-delete-bulk.md`: the design above, checked against every foreign key in `schema.ts`, plus:
- the `in_use` error shape, and what changes for today's callers (`DELETE` on a printer, accessory or spool archives or doesn't exist today; deleting an order or quote unlinks today)
- imported rows: what the next sync does with an archived or deleted row, so a deleted item doesn't come back unnoticed
- unique names and numbers while a row is archived
- archive side effects: a printer with installed accessories (409 stays), a project's scanner, locks and connector sync, the alerts of an archived item
- rejected options

**Done when:** the ADR is approved; every entity and foreign key is mapped.
**Prompt:**
```
Do Step 8 of the 5.2.0 plan in PLAN.md. Show me the dependency table checked against the schema first.
```

### [x] Step 9 - Archive on every entity: schema and server  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration: `archivedAt` for printer brands, printer models, filament brands, filament materials, prints, orders, quotes, clients.
- Archive and restore in the API for all 16, including projects, machine profiles and print profiles, whose column nothing sets today. Lists hide archived rows by default and take a filter; pickers never offer them; a row's own archived references still display. Restoring an old preset version while a current one exists is a 409 `preset_newer_exists`.
- Stats, costs and spool weight keep counting archived rows (test).
- A sync leaves an archived row alone: the `archived` import hook on machine and print profiles, brands, printer models, filament brands and filament materials.
- Archive resolves the item's open alerts; auto slice skips archived projects; the existing reference checks refuse a new reference to an archived row (ADR-0018).

**Done when:** each entity archives and restores; pickers and lists hide them; stats don't change on archive (test); a sync doesn't re-add an archived row (test); the migration applies on a copy of the real DB; tests pass.
**Prompt:**
```
Do Step 9 of the 5.2.0 plan in PLAN.md. Show me the schema and the migration first.
Back up the DB before editing schema.ts.
```

### [x] Step 10 - Real delete with the dependents check
**Model:** Opus · **Effort:** Medium
**Scope:**
- One helper per ADR-0018's table: which items use this one, with names and archived state. Every `DELETE` route uses it and returns the `in_use` 409. `HttpError` gets `details` and the handler in `app.ts` passes it on; dependents the caller can't read are counted, not named.
- `DELETE` on printers and accessories really deletes; spools, filament profiles and maintenance types get one. Orders and quotes now refuse when used. Owned rows, tags, import snapshots and open alerts go in the same transaction; image files after it.
- Replaces `project_has_prints`, `project_in_order` and `client_in_use`; `folder_has_files` stays and also covers a device root's folder and an unlinked project's kept folder.
- Migration: `deleted_sources`. A sync offers a deleted row as a skip marked "you deleted this", never written by a run; importing it by hand clears the mark.

**Done when:** each entity deletes when free and refuses with named dependents when not, archived ones included (table-driven test); a test on `pragma foreign_key_list` fails on an FK to one of the 16 that the helper's map doesn't cover; a deleted imported row doesn't come back on the next run (test); reopening a quote with a stale id in its form doesn't fail (test); the migration applies on a copy of the real DB; tests pass.
**Prompt:**
```
Do Step 10 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 11 - Archive, restore and delete on every page
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Each of the 16 lists and detail pages: Archive or Restore, Delete, and a "Show archived" filter. Printers, accessories and others that say Delete but archive today are relabelled.
- A refused delete shows what uses the item, with links, and offers Archive. One shared dialog.
- The "name or number taken" and `root_in_use` texts say the other row may be archived.

**Done when:** all 16 work from their pages; a blocked delete names its dependents; e2e for one entity per module; keyboard and mobile work; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 11 of the 5.2.0 plan in PLAN.md.
```

### [x] Step 12 - Bulk archive and delete  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- `DataTable` gets optional row selection (checkbox per row, select all rows the table's filters list on every page, keyboard, a bar with the count and actions). `ReviewTable` and `ProjectFiles` have their own, leave those.
- Server: one bulk route per entity, or one shared route, each row going through the same archive and delete code as Steps 9 and 10. No cap on ids per request. Module `manage` in the rules in `lib/auth.ts`; project access per row.
- Web: selection only shows with `manage`. Confirm with the count; a result dialog with done and blocked rows.

**Done when:** all 16 lists bulk archive, restore and delete; partial results are reported; a `write` user sees no selection and the API refuses them; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 12 of the 5.2.0 plan in PLAN.md. Show me the API and the selection bar first.
```

### [x] Step 13 - Docs, push & v5.2.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Docs: archive vs delete, what blocks a delete, bulk actions and who can use them.
- CHANGELOG, version `5.2.0-alpha.2`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 13 of the 5.2.0 plan in PLAN.md. Only document what changed since 5.2.0-alpha.1.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 23 - Release

### [x] Step 14 - Real test: new machine, connector user, archive and delete
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Upgrade a copy of a real 5.1.0 DB.
- Move a NAS install to a VPS: backup, move files, restore, bulk change projects root, projects open and slice.
- A connector's user changed with both owner choices; a wrong code refused.
- An integration failing, then syncing again.
- Archive, restore, delete and bulk on each module with real data, as an admin, a `manage` user and a `write` user; a sync after archiving and deleting imported rows.

Fix anything found and note it in the CHANGELOG (alpha.3 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 14 of the 5.2.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 15 - Docs, push & v5.2.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` if a README page changed, README, CHANGELOG, version `5.2.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.2.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.1.0 to 5.2.0 keeps all data.
**Prompt:**
```
Do Step 15 of the 5.2.0 plan in PLAN.md. Only document what changed since the last 5.2.0 pre-release.
Then fast-forward main to dev, push, push the v5.2.0 tag and confirm the release.
```

## Out of scope for 5.2.0 (later plans)
- Moving project files when changing a root.
- Changing folders before a restore, inside the backup.
- Editing or deleting maintenance task records.
- Permissions per entity instead of per module.

---

# Plan 5.3.0 - Bulk edit

Minor release, starts after the 5.2.0 release. Skills: `webapp-testing` for browser checks, `frontend-design` for the bar and the form.

## Phase 24 - Import review

Design:
- Tick rows, and a bar shows "12 selected · Clear · Bulk edit…". Bulk edit opens a vertical form, which replaces the Bulk operations panel. Its Apply writes to the rows at once. The dialog blocks Import while open, so nothing can be left "not applied yet". Nothing is saved until Import, which keeps its confirm and backup.
- The form has Action, Update which, and the columns the table shows. Every field starts on a muted **Don't change**; only fields you change stand out.
- **Action:** Don't change · Create · Update · Skip · Use suggestion.
- **Fields by Action:**
  - Skip or Use suggestion: all disabled. Also disabled when Action is Don't change and every selected row is on Skip.
  - Create: Don't change · Use import values · a value (the same input the table has) · Empty, if the column is optional.
  - Update: Don't change · Overwrite with import values · Keep my edits, fill the rest with import values · a value. An **All columns** field on top sets every column to one of the two merge options at once; single columns can then differ.
  - Don't change (rows may differ): Don't change · Use import values · a value.
- **What the options write:** Use import values and the two Update options also undo that column's review edits. A value on an update row also sets that column to overwrite, otherwise keep and fill would ignore it. Update has no Empty: an empty cell never changes an existing value (`diffValues`).
- **Update which:** Don't change · Use system match. One item can't take several rows (`duplicateTarget`), so picking a specific one stays in the table.
- **Hidden with several rows selected:** columns that differ per row (Number, Folder path, a client's Mobile, Email and VAT, unique names). Number is locked on update, as today. The Prints column stays per row.
- **Read-only, set by another field:** a slot's Filament by its Spool; Failure reason when Outcome is success; Name, Description and Link when taken from the folder. Other dependencies (brand and model, a maintenance type's target) stay editable and are checked per row, as in the table.
- **Per-row order:** values first, so a bulk value can fix an invalid row, then the action. A row still broken doesn't change action.
- **After Apply:** a status line gives what was done and why the rest wasn't. Finished rows are deselected, problem rows stay selected (as `BulkBar`). A new filter or status chip ends the selection (as ADR-0018).
- **Update on a row with no match (New or Ambiguous):** it becomes Update and shows red, no values are added, and the message says to pick the match first, then edit. It stays selected, so it can go to Create or Skip at once. Update is not offered when there is nothing to update.
- **Removed:** the 7 presets (`applyBulk`, `BULK_ACTIONS`), the scope dropdown, the pending warning, the Merge column, the "When updating" setting, the separate Project, Spool, Track and Move fields.
- **Default merge, for columns on Don't change:** no control on the page. Files overwrite; integrations use the sync type's choice (`preview.policy`). "Fill empty fields only" can no longer be picked in a review: on files it is the same as Keep my edits, and on integrations Keep my edits replaces it.

### [x] Step 1 - Review cells: one way to write a cell
**Model:** Sonnet · **Effort:** Medium
**Scope:** A print's spool is written two ways: as an id in `refs` when creating, as a name edit when updating (`pickSpool`), with grams copied along. Other picks differ too. Move these into one function in `ReviewTable` that takes a row, a column and a value, used by every cell. Fix the Skip count in the summary: it subtracts every invalid row, even fixed ones, so it can go negative.
**Done when:** the review looks and works as before, except the count; test for the count; tests and e2e pass.
**Prompt:**
```
Do Step 1 of the 5.3.0 plan in PLAN.md. No visible change except the Skip count.
```

### [x] Step 2 - Merge per column
**Model:** Sonnet · **Effort:** Medium
**Scope:** The apply decision gets an optional merge policy per column, over the row's `policy`. `mergeValues` honours it on the server and in the review's preview. No DB change. The apply's `policy` stays in the API; the web will send the default from the design.
**Done when:** one row can overwrite one column and keep another; keepEdits with no known edits still means fill; unit and server tests; tests pass.
**Prompt:**
```
Do Step 2 of the 5.3.0 plan in PLAN.md.
```

### [x] Step 3 - Bulk edit logic  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Column rules on `ImportColumn`: which differ per row, and what makes a column read-only. Keep it to the list in the design, no rules engine.
- One pure function: rows, current decisions and edits, and the form's choices in; next decisions and edits, plus a report per row (done, no match, doesn't fit, on Skip, still broken) out. Spool fit uses the same options as the row's picker. It replaces `applyBulk`.
- Move `fixable`-style checks out of `applyAll` so nothing is lost.

**Done when:** unit tests cover each Action, each field option, every design edge case and every old preset's flow; tests pass. No UI yet.
**Prompt:**
```
Do Step 3 of the 5.3.0 plan in PLAN.md. Show me the function's input, output and the column rules first.
```

### [x] Step 4 - Selection bar and Bulk edit form  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Extract the bar's shell (count, Clear, actions) from `BulkBar`; archive and delete keep their look and behaviour.
- A form dialog built from the columns, on `FormDialog`. Its inputs come out of `EditCell` into a shared component. Fields follow the design. Keyboard and screen reader support as in the rest of the app.
- `ReviewTable`: the bar, the form and the result line replace the panel. Selection ends on a new filter or status chip. Remove everything the design lists.
- Fix: spools added in a review also show in the Project picker. `pickOptions` adds `added` to every column; limit it to spool columns, with a test.
- Update `e2e/review-tables`, `import-projects`, `project-folder` and `v11`, and add a spec with the old presets' flows: only new rows, only changed, all as new, skip.

**Done when:** ticking 3 of 30 rows can only change those 3; the no-match flow shows red and the message and leaves those rows selected; dependent fields are read-only; works on phone width; e2e; `pnpm i18n:check`, lint and tests pass; no unused `import:bulk` or `scopes` keys.
**Prompt:**
```
Do Step 4 of the 5.3.0 plan in PLAN.md. Show me the bar and form for spools and prints first. Check them in the browser, light and dark, desktop and phone.
```

### [x] Step 5 - Folders and prints in the form
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Projects, Folder field: Don't change · Use import values · Move to root (each row keeps its own last folder, and fixes a row whose only error is its folder) · Create folder · No folder.
- Prints: Project with No project, a Spool field per slot in use and Track usage are in the form since Step 4. Prove the flows in e2e: a spool that doesn't fit a row leaves it unchanged and reported, and several slots work (no more one-slot limit).
- Bring back the e2e "bulk move the folders to a root" removed in Step 4, on the Folder field.

**Done when:** every flow of the old Move all folders, Project selection, Spool assign and Track usage fields works from the form; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 5 of the 5.3.0 plan in PLAN.md.
```

### [x] Step 6 - Docs, push & v5.3.0-alpha.1
**Model:** Haiku · **Effort:** Low
**Scope:**
- `docs/import.md` (Review rows, the folder paragraph, and "When updating" under integrations), `pnpm screenshots` if a README page changed, CHANGELOG, version `5.3.0-alpha.1`.
- Commit on `dev`, push, tag `v5.3.0-alpha.1` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 6 of the 5.3.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release.
```

## Phase 25 - Filament to review

Design:
- The same model: tick rows, select all across pages, then the bar and a form with Action (Assign · Don't track) and Spool. The rows' own Assign, Add new spool and Don't track stay.
- **Assign** runs at once and reports what it couldn't do. **Don't track** confirms with the exact count, because nothing can undo it.
- The "Don't track any of these" button goes: it only affected the current page.

### [x] Step 7 - Bulk assign: server
**Model:** Sonnet · **Effort:** Medium
**Scope:** `POST /api/prints/filament-review/assign` with `{ usageIds, spoolId }`, answering `{ done, blocked }` like `bulkResultSchema`. Each row runs the single assign's code in its own transaction, so free rows go through and a row short of filament is reported. Same permission as the single assign. Check that a spool opened after the print is refused here and in the single assign, as `docs/import.md` says.
**Done when:** partial results, not enough filament, a spool opened later and an already-handled row are tested; tests pass.
**Prompt:**
```
Do Step 7 of the 5.3.0 plan in PLAN.md.
```

### [x] Step 8 - Filament to review: bar and form  **[plan mode]**
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `DataTable`'s selection is tied to `BULK_ITEMS` and `BulkBar`. Let a table give its own list path and bar, keeping select all's count check.
- `PrintReviewPage` uses them with the shared bar shell. Spools that don't fit a row are reported, not hidden.

**Done when:** assign one spool to rows across pages; Don't track confirms the exact count and covers every selected row; archive and delete lists are unchanged; e2e; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 8 of the 5.3.0 plan in PLAN.md. Show me how DataTable changes first.
```

### [x] Step 9 - Docs, push & v5.3.0-alpha.2
**Model:** Haiku · **Effort:** Low
**Scope:**
- Docs, `pnpm screenshots` if a README page changed, CHANGELOG, version `5.3.0-alpha.2`.
- Commit on `dev`, push, tag `v5.3.0-alpha.2` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 9 of the 5.3.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release.
```

## Phase 26 - Release

### [x] Step 10 - Real test: file, integration, slicer zip, filament queue
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A copy of a real 5.2.0 DB.
- Export, edit and re-upload: changed values are written by default.
- A real Bambu sync review: prints with projects and spools across slots, Keep my edits on some columns.
- A slicer zip review. Projects with another machine's folders moved to a root.
- The filament queue: assign across pages, a spool running short, Don't track.
- As an admin and a `write` user, on a phone too.

Fix anything found and note it in the CHANGELOG (alpha.3 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 10 of the 5.3.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 11 - Docs, push & v5.3.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` if a README page changed, README, CHANGELOG, version `5.3.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.3.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.2.0 to 5.3.0 keeps all data.
**Prompt:**
```
Do Step 11 of the 5.3.0 plan in PLAN.md. Only document what changed since the last 5.3.0 pre-release.
Then fast-forward main to dev, push, push the v5.3.0 tag and confirm the release.
```

## Out of scope for 5.3.0 (later plans)
- Bulk setting a column the file doesn't have.
- Clearing existing values on Update (an empty cell never changes a value).
- Restoring a dismissed filament slot.

---

# Plan 5.4.0 - Slicers, catalog and presets made simple

Minor release, starts after the 5.3.0 release. Design: ADR-0019 (Step 1), and ADR-0020 for Phase 30 on (agreed after Step 10, 2026-11-06). Skills: `webapp-testing` for browser checks, `frontend-design` for the Catalog pages and the slicer cards.

"Add integration" offers Bambu Studio and OrcaSlicer several times (local, server, worker) with no use case. Catalog and system presets have per-type schedules, though they only change when the slicer's files change. User presets take different routes on a single PC, a hub and a connector. The outcome is three plain things:
- **Account** (Bambu Cloud): data that keeps changing, so it keeps its schedules.
- **Slicer** (Bambu Studio, OrcaSlicer): one card, with a list of where it runs.
- **Device** (connector): a machine, a *location* a slicer runs in. It stays in Hub management. Connectors are not integrations: they also do file sync, roots, locks and pairing, and in 6.0.0 they relay LAN printers.

Design:
- **System catalog:** no schedule: a change in the slicer's files runs it. Manual (default): nothing is written, an alert leads to a review. Automatic: the type runs, keeping your edits. The trigger is the `system/` folder's content, not the program version, if Step 1 confirms profiles can update alone.
- **User presets:** three sync types of their own, Automatic by default. A single PC checks within a minute, on the existing scheduler tick: more reliable than `fs.watch` on NAS and Docker volumes. Under "Only what I already have" or Manual a new preset raises an alert and waits for review. The cards decide catalog rows only: Share and Install still move every preset.
- **Delete rule:** a preset removed in a slicer is deleted only if nothing uses it, and it is removed from other machines that have preset sync on. This reverses ADR-0017's "deletes never reach desktops".
- **"In use" is stricter than ADR-0018's delete check.** It also counts what ADR-0018 only clears: a plate's or printer's print profile (`project_slice_plates`, `printers.print_profile_id`), a plate's filament list (JSON), older archived versions with the same `sourcePreset`, and a preset another one `inherits` from.
- **In use = nothing is deleted anywhere.** The hub and other machines keep it, or slicing would fail with `no_preset`. It shows "Removed on WS-3, still used by 2 plates". A daily check deletes it once it is free.
- **A catalog row is deleted only when you say so.** A preset gone from a slicer raises an alert. If nothing uses its row, the review offers **Delete**; if something does, the row stays and it shows why, with no Delete. Ignoring the alert keeps the row. A system preset a slicer update removes follows the same rule.
- **A catalog row with your own edits (a typed price) is archived, not deleted,** so the typed value isn't lost. *Removed by ADR-0020 (Step 15): profiles become read-only and hold no price.*
- **Who can delete: the preset's owner,** the user who first shared it. A removal on one of the owner's devices spreads the delete, if nothing uses the preset. Another user's removal changes nothing on the hub, and **Install** writes the preset back to that device. Only a device with Install on receives a delete. People with `presets.manage` can always delete from the app, and existing presets start with no owner, so only they can delete those.
- **Shared accounts:** a cloud delete can remove a file from an owner's PC, and the connector can't tell that from the owner deleting it. If another device reports the same account folder, the delete is held and an alert asks.
- **Safety, because one delete now reaches every machine:** over the mass delete limit at once, the delete is held and an alert asks. A slicer sign-in or sign-out moves the watched folder, and that never counts as a delete. A desktop file with unsent edits is kept: the edit wins. The backup zip runs before writes, and deletes wait for the slicer to close. The Presets page gets **Restore**, from the existing tombstone and kept versions.
- **Database rows stay one per install.** `projects`, `project_slice_plates`, `prints` and `import_snapshots` point at them. Cards group by `presetLibrary(adapter)`. The catalog belongs to the library's oldest row with a readable folder.
- **The connector can send a slicer's catalog.** The manual zip stays as a fallback.
- **User presets from Bambu Cloud:** optional **User presets** cards on its card, off by default like spools, with the controls the other cloud syncs have: Off, Manual or Auto, frequency (default daily), Sync now, review, log, alerts and editor rights. They use the three user preset types, and `sourcePreset` stays `bambu-studio:user/<name>`, so a preset from the cloud and from Studio is one catalog row. Read-only: the app never writes to Bambu Cloud. This reverses ADR-0017's rejection of reading that API.
- **Where a cloud preset goes:** the catalog always. For slicing, a hub's library (so workers and Install devices get it), or a managed slicer's `config/user`. A single PC with desktop Studio writes nothing, because the server never writes to a desktop folder.
- **Cloud delete guards,** on top of the delete rule: only presets this sync has seen before can be deleted, because presets from signed-out folders, zips or Orca never appear in the cloud. Only a complete, valid list counts. Over the mass delete limit, or a change of account, is held with an alert.
- **OrcaCloud is on hold** until the Orca team issues a `client_id` (OrcaSlicer#14028). Orca presets keep connector Share and the zip.
- **Orca's system presets are read from its `.opc` files** (Step 5b), a private format: an unknown version falls back to today's behaviour, with a message on the card. This reverses ADR-0013's rejection.
- **Unchanged:** Bambu Cloud's existing rows and the hub-only library (ADR-0017).
- **Three concepts, kept apart:** the **catalog** is database rows (brands, models, profiles, materials) on the Printers and Filament pages. **System presets** ship with the slicer, are read-only, feed the catalog and never sync to desktops. **User presets** are made in a slicer, feed the catalog and sync between machines. Each preset has one of three kinds: filament, process or machine.
- ~~**Everything about a slicer is on its card.**~~ *Replaced by ADR-0020 (Phase 30 on): see "Catalog module" below.*

Catalog module (ADR-0020, Phase 30 on):
- **One module, Catalog** (`/catalog`, first in the sidebar's bottom block: Catalog, Integrations, Hub management, Import | Export, Logs, Settings, then the account): Printers (brands, models, machine and print profiles), Filament (brands, materials, filament profiles), Presets (hub on: the library), Sources (import cards per slicer library, catalog source, the device × slicer table). Integrations keeps connections (sign-in, installs, Slice here, the cloud's printers, prints and spools) with a summary line per card. Hub management keeps machines; the device page shows a read-only presets line. Filament → Settings goes. API paths don't move; old pages redirect.
- **Profiles exist only as slicer files and are read-only.** Machine, print and filament profiles can't be made or edited in the app; Archive hides one from pickers. Brands, models, filament brands and materials can be made by hand or come from files; from files, the name is locked and the file only fills empty fields. Every row shows its source (By hand, \<Slicer\> system or user, Bambu Cloud). "How to sync" goes for slicer types.
- **A profile's page shows every setting of its file,** parents filled in and marked, read from the source when the page opens.
- **Spools describe the filament:** brand (optional), material (required), name ("PLA Basic"), colour hex and colour name; no profile. Price per kg: the spool's price paid, else the material's new default price. Bambu Cloud fills the spool's fields.
- **A plate slot has a preset (always set, "From the file" by default) and a spool (optional).** Picking a spool looks up its preset (brand + material + name, then brand + material, then Generic; your own presets first) and only suggests: Use / Keep, as a warning when the material differs. Nothing switches on its own, and nothing blocks a slice.
- **Sources:** one catalog source per library for its system presets (a device's connector sends `system/` when its fingerprint changes). Per device and slicer, **Send presets** and **Install**, edited only there.
- **Permission `catalog`** (none · read · write · manage) replaces `presets.manage`. Built-in roles keep today's rights.

```
Catalog
  Printers   Brands · Models · Machine profiles · Print profiles      source badge · In use / Unused
  Filament   Brands · Materials (default price) · Filament profiles
  Presets    (hub on) library: versions, owners, conflicts, held deletes, Restore
  Sources    Bambu Studio
               Routes        this server · zip · Bambu Cloud · WS-3 · WS-5
               Catalog source  ( ) this server  (•) WS-3
               Choose brands · Catalog · System presets · User presets   (When, what to sync, alerts, editor rights)
             (hub on) Device   Slicer        Send presets  Install  State
                      WS-3     Bambu Studio  [x]           [x]      sent 2 min ago · backup ok
                      WS-5     OrcaSlicer    [ ]           [x]      queue: 2 (slicer open)
```

Expected delete results, to confirm in Step 1:

| Desktop slicer | Delete from another machine |
|---|---|
| Signed out (`user/default`) | Works: no cloud involved |
| Signed in, tombstone works (`.info` with `sync_info = delete`, no `.json`) | Works, and the cloud copy goes too |
| Signed in, tombstone doesn't work | Can't be automatic. The device shows "delete it in the slicer", as today |

## Phase 27 - Decide

### [x] Step 1 - Spikes and ADR-0019  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- On real installs, signed in and out, Bambu Studio and OrcaSlicer: does a tombstone delete the cloud copy and reach a second PC? Does the slicer bring it back? ADR-0017's spike only tested removing the file. Orca writes such tombstones itself; Bambu Studio is unknown.
- Does `system/` change without a program update, and what is a cheap fingerprint (the vendor `.json` `version` field or file times)?
- The suspected gap: a shared preset doesn't reach the catalog on Orca or a worker-only hub. Add a test marked `it.fails`, which Step 5 turns into a normal test.
- The size of a `system` + `user` zip against the 100 MB limit.
- On a real Bambu account, for Step 9: does the list show when a preset changed? If not, every run needs one request per preset, and the daily default stays firm. What are the real response shapes (the community docs' sample is old)? Are presets saved by OrcaSlicer signed in with a Bambu account mixed into the list?
- ADR-0019 records the model and the results, and amends ADR-0017's delete rule and its rejection of reading Bambu's preset API.

**Done when:** every question has a recorded answer from a real install; ADR-0019 accepted; tests pass.
**Prompt:**
```
Do Step 1 of the 5.4.0 plan in PLAN.md. Guide me through the tests on real installs, then write ADR-0019.
```

## Phase 28 - Catalog and user presets

### [x] Step 2 - Split system and user rows
**Model:** Sonnet · **Effort:** Medium
**Scope:** `libraryRows` in `sourceRows.ts` keeps `scope` instead of dropping it, and a run can ask for system rows, user rows or both.
**Done when:** no visible change; test for each choice; tests pass.
**Prompt:**
```
Do Step 2 of the 5.4.0 plan in PLAN.md. No visible change.
```

### [x] Step 3 - Change detection instead of a schedule  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration: `integrations.catalogFingerprint`.
- `runAll` in `sync.ts` skips slicers' catalog types. A daily check, plus a check after a managed install, compares the fingerprint.
- On a change it writes nothing, not even new rows. It sets `pending` and raises the existing `sync_pending` alert, so no alert migration. An auto run today writes new rows through `autoDecisions`, so this path must not call `review.write`.
- Existing catalog schedules stop; the CHANGELOG says so.
- Later (Step 5): Manual keeps this; an Automatic type runs when the folder changes.

**Done when:** a changed fixture fingerprint raises the alert, writes nothing, and the review shows the changes; an unchanged folder does nothing; tests pass.
**Prompt:**
```
Do Step 3 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 4 - One Catalog row
**Model:** Sonnet · **Effort:** High
**Scope:** On a slicer's card, one row replaces up to 7 in `PolicyRow.tsx`: pick your brands, then "only what I already have" (`scope: imported`, which exists). Writes apply to all 7 stored policies. This replaces the manual steps in `docs/import.md`. Cloud rows don't change. Later (Step 5): the one row becomes per-type cards; Choose brands stays above them.
**Done when:** picking brands imports only those; Bambu Cloud's rows look as before; tests and e2e pass.
**Prompt:**
```
Do Step 4 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 5 - Presets reach the catalog automatically  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Hub: `savePreset` triggers the catalog update. Single PC: the scheduler tick.
- `keepEdits` protects your edits. Editing a preset clears its `deleted_sources` mark.
- A preset whose parent can't be resolved (no system presets, as on Orca 2.5+) waits for review instead of failing.
- Three sync types for user presets, each with its own settings, count and review. Under "Only what I already have" or Manual, a new preset raises an alert and waits; an automatic run also brings the brand and material a preset needs.
- A slicer's cards are the cloud's cards, grouped into **Catalog**, **System presets** and **User presets**. "When" is one switch, Automatic when the files change or Manual, in place of a frequency. **Choose brands** stays above the groups, with Select all and what's in your catalog. Actions get a hint. The cloud's "Devices and prints" heading goes.

**Done when:** Step 1's `it.fails` test is a normal test; a preset saved in a real slicer is in the catalog within a minute; each row of ADR-0019's user preset table holds; tests and e2e pass.
**Prompt:**
```
Do Step 5 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 5b - Orca system presets from `.opc`  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- A pure parser in `packages/slicer-presets`, with no new dependency. Magic, checksum and format version are checked, and every byte must be consumed.
- `systemPresets`, `readCatalog` and `catalogFingerprint` use it when `system/` has `.opc` and no JSON, so Orca gets brands, models, system presets and change alerts, and user presets resolve their parent.
- An unknown version or a bad file: no system rows, a warning in the log, and a message on the card.
- Tests with an `.opc` built in the test (no vendor file in the repo), plus a real-install test skipped when the folder is missing, which is the check for each Orca release. CONTRIBUTING's release checklist gains it.
- ADR-0013 and ADR-0019 reverse "Orca 2.5+ unreadable".

**Done when:** a real Orca install lists its brands, and a picked brand arrives with its models and profiles; a user preset arrives with its material, with no review; tests and e2e pass.
**Prompt:**
```
Do Step 5b of the 5.4.0 plan in PLAN.md.
```

### [x] Step 6 - Docs, push & v5.4.0-alpha.1
**Model:** Haiku · **Effort:** Low
**Scope:**
- `docs/import.md` (Choose brands, the three groups, Automatic versus Manual and how to configure them), `docs/slicing.md`, `pnpm screenshots` if a README page changed, CHANGELOG, version `5.4.0-alpha.1`.
- Commit on `dev`, push, tag `v5.4.0-alpha.1` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 6 of the 5.4.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release.
```

## Phase 29 - Deletes and cloud presets

### [x] Step 7 - "In use" and catalog delete
**Model:** Opus · **Effort:** High
**Scope:**
- A `presetInUse` check built on `lib/dependents.ts`, with the stricter rule from the design.
- The file checks notice a catalog row whose preset is gone from the source: a user preset's file, or a system preset after a slicer update. Nothing is deleted on its own: it counts as waiting and raises the alert, whatever the card's mode. A sign-in or sign-out isn't a removal, because every account's folder is read.
- The review shows these rows, with a new **Delete** action. Not in use: Delete removes the row; with your own edits, it archives it instead. In use: the row stays, it shows why ("used by 2 plates") and offers no Delete. When it becomes free, the alert offers Delete again. Skipped or ignored, the row stays and doesn't ask again until the source changes.
- A preset that comes back in the source closes its alert.

**Done when:** a preset removed in a real slicer raises an alert, and Delete removes an unused row after a person confirms; a used row can't be deleted and says why; nothing is ever deleted with nobody asking; a test for each reference the rule counts; tests and e2e pass.
**Prompt:**
```
Do Step 7 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 7b - A slicer zip is a source too
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A zip's `user/` replaces `config/user` of the library's server slicers (ADR-0013), so a preset missing from a newer zip is a removal. Today Step 7 misses it: rows imported through the zip review are stored with `from: zip`, and `gone.ts` only counts rows with a snapshot of that integration.
- Rows imported from a zip are recorded for the library's server row whose `config/user` the zip filled, so Step 7's alert, Delete and "in use" rule cover them. With no server row, a zip removes nothing.
- A server slicer's presets are never made or edited there: they come from a zip, the hub library or (Step 9) Bambu Cloud. Its User presets cards stay, because on a hub they are the library's route into the catalog (Step 5).

**Done when:** a second zip without a preset the first one brought raises the removal alert, and Delete works as in Step 7; a zip with no server row deletes nothing; tests pass.
**Prompt:**
```
Do Step 7b of the 5.4.0 plan in PLAN.md.
```

### [x] Step 8 - Deletes reach other machines  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Spike first: re-creating a name just deleted in the slicer, on Studio and Orca, signed in and out. A non-owner's removal depends on it.
- Migration: `slicer_presets.ownerUserId`, set by the first save from the device's user or the zip's uploader. Null = only `presets.manage` can delete; existing presets start null.
- Hub: `presetRemovedOn` in `presetLibrary.ts` becomes delete-if-free for the owner's devices, with a daily re-check of `removedOn`. This covers the library and other machines: its catalog row still follows Step 7, with an alert and a person's Delete. A non-owner's removal changes nothing on the hub. If another device reports the same account folder, the delete is held and an alert asks.
- A hub PC's local slicer sends its user presets to the library through `mergeUserPresets`, with no owner. They then reach the catalog through the library only: the local folder's user preset check skips them, so one preset has one route (one review, one count, one removal alert).
- Connector: `createPresetShare` holds mass deletes and ignores folder moves. `createPresetInstall` applies deletes per Step 1, when the slicer is closed, after the backup, and writes back a preset a non-owner removed. This reverses ADR-0017's "stays away until the hub has a new version".
- Web: per-device result, the held-deletes prompt, Restore.
- Connector version gate: an older connector answers `device_outdated`.

**Done when:** tests cover a free preset, one in use, an owner's and a non-owner's removal, a shared account, a mass delete, a folder move, unsent edits and Restore; tests and e2e pass.
**Prompt:**
```
Do Step 8 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 9 - Bambu Cloud user presets  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `IntegrationInstance.userPresets` in core, optional like the other sources. The Bambu adapter reads `/v1/iot-service/api/slicer/setting` (list, then get), zod-checked. A mismatch is `api_changed`.
- `offered` in `sync.ts` reads the cloud for the three user preset types on an account, as cards with a frequency in a **User presets** group. Off by default.
- A cloud preset only holds its differences, so brand and material need its system parent: the same reader, with the slicer's system folder. With none, the row waits for review (Step 5's rule).
- An older cloud copy never overwrites a newer edit: cloud copies go through `uploadPreset` in `presetLibrary.ts`. Compare resolved values, because a cloud copy drops values equal to the parent's, so the same settings make no new version.
- Deletes follow Steps 7 and 8, with the cloud guards from the design. The cloud row owns the presets first seen from it, and its delete guards apply only to those.
- One preset, one route into the catalog. A cloud preset written to the hub library or a managed slicer's `config/user`, and the same preset in a desktop Studio folder of that account, would otherwise also be offered by that folder's user preset check: two cards counting it, two reviews in Manual, two removal alerts, and the file check alerting past the cloud's delete guards. So the first route to see a preset owns it (kept per preset), and the user preset file checks skip presets the cloud row owns. The catalog row is one either way, since both use `bambu-studio:user/<name>`.
- With connector Share on the same account, it works, and the card suggests one route is enough.

**Done when:** tests with recorded payloads, never a live account in CI, cover list and get, a schema change, a failed or partial list deleting nothing, a zip's preset staying, and a cloud preset written to the library or found in a desktop folder counted and reviewed by the cloud's card only; tests and e2e pass.
**Prompt:**
```
Do Step 9 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 10 - Real test, docs, push & v5.4.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Two real PCs on different accounts: delete as the owner. The hub and an Install device lose it, and the backup zip exists. Repeat with the slicer open, signed in, after a sign-out, and with a mass delete. Restore brings it back on both. Remove it as the other user: the hub keeps it, and Install writes it back.
- Two real PCs on the same account: a delete is held, and the alert asks.
- A real Bambu account: turn User presets on and Sync now. Presets appear once, with no duplicate of Studio's row. Edit one in Studio: updated on the next run, and a typed price stays. Delete an unused one: an alert asks, and Delete removes its row. Delete a used one: its row stays, with the reason shown. A preset from a zip stays untouched. On a hub, a synced preset reaches a worker and an Install device, then settles with no extra versions.
- Fix anything found.
- `docs/hub.md`, `docs/bambu-cloud.md`, CHANGELOG, version `5.4.0-alpha.2`. Commit on `dev`, push, tag `v5.4.0-alpha.2` on `dev`. Check the run and the release.

**Done when:** every scenario worked; the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 10 of the 5.4.0 plan in PLAN.md. Guide me through each scenario and fix what we find. Then push dev, push the tag and confirm the pre-release.
```

## Phase 30 - Catalog: rights and data

Rewritten after Step 10 (2026-11-06, ADR-0020). It replaces the old Steps 11 to 14 (grouped slicer cards, preset switches on "Runs on", presets on the slicer card, a Read catalog button), which moved data and settings onto the slicer card. The data model changes first, so no page is built with profile forms or "How to sync" only to lose them.

### [x] Step 11 - The `catalog` permission  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `catalog` (none · read · write · manage) in `permissionsSchema`, `NO_RIGHTS` and `BUILT_IN_RIGHTS` (`schemas/roles.ts`); `presets.manage` goes.
- Data migration per ADR-0020: **read** if `printers` and `filament` are both at least read, **write** if `presets.manage` is on, **manage** if both are manage. A user's overrides convert by the same rules on their effective values, kept only where the result differs from the role's.
- `lib/auth.ts`: catalog reads open to `printers`, `filament` or `catalog` read; catalog writes need `catalog` manage; `/presets` reads with `projects` or `catalog` read, writes and `/presets/devices` with `catalog` write; policy writes of catalog and user preset types need `catalog` manage (Sync now and Review keep `integrations.sync` / `.review`).
- `preset_conflict`, `preset_skipped`, `preset_held` need `catalog` write.
- Roles and user pages show the row (`RightsEditor`). No page moves yet.
- `docs/users.md` permission table.

**Done when:** on a migrated 5.4.0-alpha.2 database, Admin, Editor and Viewer have the same effective rights on every route as before; a test per migration rule, including the two custom role cases in ADR-0020; an override survives; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 11 of the 5.4.0 plan in PLAN.md. Read ADR-0020 first.
Back up the DB before editing schema.ts.
```

### [x] Step 12 - Spools describe the filament  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Migration (back up first): `spools` gains `brandId`, `materialId` (required) and `name`, and loses `profileId` (a table rebuild); `filament_materials` gains `pricePerKg`; `print_filament_usages` loses `profileId`; `filament_profiles` loses `pricePerKg`, `origin`, `integrationId` and `externalId`. Data per ADR-0020: brand, material and name from the old profile (a leading brand name dropped), `pricePaid` filled where that keeps the cost, each material's default price from its profiles' average.
- Core: spool schemas; `services/cost.ts` (spool price, else the material's default); the quote's `materialPrices` from spools, else defaults.
- Server: `lib/cost.ts`, `lib/stats.ts` (breakdown by brand, material, name and colour; material filter through the spool), `lib/spools.ts`, `lib/dependents.ts`, `routes/filament.ts`, `import/spools.ts` and `integrations/sourceRows.ts` (Bambu Cloud fills the spool, no cloud profiles), `import/prints.ts`; `IMPORT_COLUMNS` (spools: no profile column, a name column; prints: the filament column names a material), the export and the template.
- Web: spool form, detail, list (`spoolName`) and `NewSpoolDialog`; the filament review; the stats filter; the material form's default price.
- `docs/import.md` (columns, spools of new prints), `docs/bambu-cloud.md`, `docs/architecture.md` (data model).

**Done when:** on a migrated alpha.2 database, every spool has its old profile's brand, material and name, and print costs and stats totals with spools are unchanged (quote material prices follow ADR-0020: the spools' average, else the material's default); a spool can be added with no profile in the database; a Bambu Cloud spool sync fills the fields; tests and e2e pass.
**Prompt:**
```
Do Step 12 of the 5.4.0 plan in PLAN.md. Read ADR-0020 first.
Back up the DB before editing schema.ts.
```

### [x] Step 13 - A slot's spool and preset  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `routes/projectSlicing.ts` stops writing the spool's profile into `filaments`. A slot's preset and spool are separate picks.
- Preset, always set: "From the file" by default (`null`, named by the 3MF's `filament_settings_id` and `filament_type`); the picker lists the plate's slicer's filament profiles that fit its printer.
- The spool's preset lookup and the suggestion table from ADR-0020, as a pure function with a unit test per level and per row: brand + material + name, then brand + material, then Generic; user presets first; several on a level head the picker. Use / Keep; a warning when the material differs; no block.
- Price per slot: the spool's, else its material's default; no spool: the slot preset's material default.
- A spool change leaves the preset; only a preset change marks a slice outdated. Quotes use the same setup.
- `docs/slicing.md`.

**Done when:** a PETG spool on a PLA slot suggests a PETG preset and Keep leaves PLA; a spool of the slot's brand and material changes nothing; plates of a migrated database slice the same and don't turn outdated; unit tests; e2e at phone and desktop width; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 13 of the 5.4.0 plan in PLAN.md. Show me the lookup function and its tests first.
```

### [x] Step 14 - Docs, push & v5.4.0-alpha.3
**Model:** Haiku · **Effort:** Low
**Scope:**
- CHANGELOG: the `catalog` permission and the two custom role cases, the spools API change (`profileId` out; `brandId`, `materialId`, `name` in), stats for filament with no spool now priced by material, the slot's spool and preset. `pnpm screenshots` if a README page changed (spool, filament, project). Version `5.4.0-alpha.3`.
- Commit on `dev`, push, tag `v5.4.0-alpha.3` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 14 of the 5.4.0 plan in PLAN.md. Only document what changed since 5.4.0-alpha.2.
Then push dev, push the tag and confirm the pre-release.
```

## Phase 30b - Catalog module

### [x] Step 15 - Catalog module, profiles only from files  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `/catalog` with Printers and Filament tabs (the tables from `pages/printers/Catalog.tsx` and `pages/filament/Catalog.tsx`), and redirects: `/printers/settings#<table>` to its tab, `/filament/settings` to Catalog → Filament. Printers → Settings keeps the default printer and states; Filament → Settings and its gear go. `lib/syncTargets.ts`, the catalog forms' back links, the e2e specs that open the old pages.
- Navigation: a `CATALOG_ITEM` in `shell/nav.ts`, shown with `catalog` read. The sidebar's bottom block (`AppShell.tsx`) becomes Catalog, Integrations, Hub management, Import | Export, Logs, Settings, then the account menu (today Import comes first). `ALL_ITEMS` takes the same order, so the mobile More sheet follows it.
- Profiles read-only: remove their create and edit routes and forms (filament `ProfileFormPage`, the machine and print profile forms, the quick-add profile modals). Archive, restore and the gone review's Delete stay.
- Migration: hand-made profiles are archived and labelled "By hand (older)"; Delete when nothing uses them.
- The four catalog types from files: the name is locked, the file only fills empty fields, and a hand-made row with that name is linked on import. "How to sync" is ignored for slicer types; `edited` and the archive-on-edit path leave `import/gone.ts` and the review (the `import_snapshots` join stays).
- A source badge on every row (`sourcePreset`; `import_snapshots` for the four types) with a filter, and In use / Unused on profiles (`presetInUse`).
- `docs/import.md` (where the catalog is; by hand or from files).

**Done when:** no route or page creates or edits a profile; a migrated hand-made profile is archived and its plates slice "From the file"; a brand from a file keeps a typed URL after the next import; old addresses land on the right tab; the sidebar and the More sheet show the bottom block in the new order, and Catalog only with `catalog` read; tests and e2e pass.
**Prompt:**
```
Do Step 15 of the 5.4.0 plan in PLAN.md. Use frontend-design for the module.
Back up the DB before editing schema.ts.
```

### [x] Step 15b - Catalog import and export in Catalog
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Each table of the four catalog types (brands, printer models, filament brands, filament materials) gets Import and Export next to Add (`Section.extra`), with today's upload, review and export; the review's back link returns to its tab.
- Import | Export keeps printers, accessories, installs, projects, prints, spools, clients, quotes, orders and maintenance; the catalog types leave it, with one line: the catalog is imported in Catalog, slicer profiles come only from a slicer.
- The profile tables say how profiles arrive: connect a slicer in Integrations, or upload a zip of the slicer's config folder (where it is per slicer and OS, what to zip), linking the zip page. Step 21 moves that page into Sources with the same text.
- `docs/import.md`.

**Done when:** a brand CSV round-trips from Catalog → Printers; Import | Export lists no catalog type; the profile tables explain the zip; tests and e2e pass.
**Prompt:**
```
Do Step 15b of the 5.4.0 plan in PLAN.md. Use frontend-design for the import controls.
```

### [x] Step 16 - A profile's file: All settings
**Model:** Sonnet · **Effort:** High
**Scope:**
- One profile page for the three kinds: what the app uses, its source, where it is used, and **All settings**: every key and value, parents filled in (`systemPresets().flatten`), each marked with where it comes from, a search and a JSON download.
- `GET` a profile's settings under its own prefix, with the row's read rights. Read from the single PC's folder, the server slicer's `config/system` and the library, or the catalog source's copy (Step 22); Bambu Cloud presets resolve their parent the same way.
- A source that can't be read says so; a file changed while its row waits for review shows a banner to the review.

**Done when:** a Bambu system filament profile lists its inherited values with their parent, on a single PC and on a hub with a server slicer; a user preset shows its own values over its parent's; an unreadable source shows the message; tests and e2e pass.
**Prompt:**
```
Do Step 16 of the 5.4.0 plan in PLAN.md. Use frontend-design for the settings table.
```

### [x] Step 17 - Machine profile: the printer's pick and defaults  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Today a machine profile is only "in use" when a print names it by hand, though slicing on another printer than the file's picks one by model and nozzle (`sliceQueue.ts`), so your printers' profiles show as unused.
- `printers.machineProfileId`: the printer's machine profile, set on its own from model and nozzle when a printer is added or its model or nozzle changes. The printer form offers the model's machine profiles and warns when the pick no longer fits the nozzle. A migration fills today's printers the same way.
- The import keeps what the files say: a machine profile's `default_print_profile` (`machine_profiles.defaultPrintPreset`) and a print profile's whole `compatible_printers` list (today only its first machine, `catalogProcessSchema`, so a process listing X1C and P1S only fits the X1C). Re-reading the catalog fills them for existing rows.
- The printer's default print profile stays; with none, the machine profile's default is used.
- Slicing on another printer than the file's uses the printer's machine profile when it is a preset of the plate's slicer, else the match by model and nozzle in that slicer, as today; `no_machine_preset` when there is none. Only system machine presets slice (ADR-0007).
- "In use": a printer's machine profile counts (`PRESET_USES` in `dependents.ts`). A new print takes its printer's machine profile, from any source.

**Done when:** each printer has a machine profile after the migration; your printers' machine profiles no longer show as unused; a plate on another printer slices with the printer's machine profile; a process listing several printers is stored for each of them; tests and e2e pass.
**Prompt:**
```
Do Step 17 of the 5.4.0 plan in PLAN.md. Show me the migration and the machine profile lookup first.
Back up the DB before editing schema.ts.
```

### [x] Step 18 - Slice setup: printer, machine profile, print profile  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- A plate reads top to bottom, as in the slicer: **Slicer**, **Printer** (your printers, the ones that match the file first and marked so), **Machine profile**, **Print profile**, then the filaments as today.
- **Slicer** per plate: default the project's slicer, else the default slicer (`slicers.resolve`, as today); always shown, a read-only line with only one slicer. Changing it resets the machine and print profile to their defaults in that slicer; a filament preset of another slicer goes back to "As saved in the file", spools stay. Every profile list only offers the plate's slicer's presets.
- **Defaults for all plates**, above the files: Slicer, Printer, Machine profile and Print profile (no filaments or spools: plates have their own slots), with the same lists and rules as a plate. **Apply to all plates** writes them to every picked plate in one go (one save, as a plate edit), with the same resets; a plate can still be changed on its own after. Not stored: it starts from the project's slicer and the default printer. In the quote form's slice setup too (`SliceSetup.tsx` is shared).
- **As saved in the file** is offered for the machine profile ("As saved in the file (Bambu Lab A1 0.4 nozzle)") only when the printer matches the file, and for the print profile only when the machine profile is the file's. Changing one resets the ones below to their default; filament presets and spools stay.
- Machine profile: default the printer's. The list is the model's system machine profiles of the plate's slicer, every nozzle (a nozzle swap). A select only with more than one, else a read-only line; none shows the `no_machine_preset` warning before slicing.
- Print profile: default the plate's pick, then the printer's default print profile if it fits the machine profile, then the machine profile's default (Step 17). The list: the plate's slicer's print profiles whose `compatible_printers` lists the machine profile. The hint says the file's own changes (e.g. supports) still go on top (`slice.ts`).
- `project_slice_plates.machineProfileId` (null = the file's when the printer matches, else the printer's); `useDefaultPrintProfile` folds into the same rule if it can. `parse3mf` reads `printer_settings_id` for the label. The server (`plateResolver` and `slicePlate` in `sliceQueue.ts`) and the page (`usePlateFit` in `SliceSetup.tsx`) resolve a plate the same way; a changed machine profile makes a slice outdated.
- Filaments: no change. Slicing already picks each filament's variant for the machine (`slice.ts`), so it follows the plate's machine profile.
- ADR-0007 (the plate's machine profile), `docs/slicing.md`.

**Done when:** a plate on the file's printer slices as saved in the file; a plate on another printer gets its machine profile and default print profile, and lists only print profiles for that machine; a plate on another slicer lists only that slicer's profiles; Apply to all plates sets slicer, printer and profiles on every picked plate, and one plate can then differ; a nozzle-swap machine profile slices; changing the printer resets the profiles but keeps the spools; plates saved before this step slice the same; tests and e2e pass, at phone and desktop width.
**Prompt:**
```
Do Step 18 of the 5.4.0 plan in PLAN.md. Show me a desktop and a mobile mock of a plate and of the defaults for all plates first.
Use frontend-design for the plate. Back up the DB before editing schema.ts.
```

### [x] Step 19 - Presets tab
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `pages/hub/PresetsPage.tsx` becomes Catalog → Presets (hub on): list, versions, owners, conflicts, held deletes, Restore. `PRESETS_ITEM` (and `usePresetsShown`) leaves the sidebar's bottom block and the More sheet, and the Hub page's link goes; `/hub/presets` redirects. Alerts link there (`AlertsPage.tsx`).
- A user preset's profile page links to its library entry, and back.
- `docs/hub.md` (Slicer presets).

**Done when:** everything the old page did is reachable from Catalog; an Editor reaches it from the navigation without `hub.manage`; tests and e2e pass.
**Prompt:**
```
Do Step 19 of the 5.4.0 plan in PLAN.md.
```

## Phase 30c - Sources and release

### [x] Step 20 - Integrations: add flow and connection cards  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Add integration: pick a product, then for a slicer "Installed on this computer", "Download it to this server" or "On a connected workstation". Replace the adapter list in `IntegrationFormPage.tsx`.
- `IntegrationsPage.tsx` groups by library. `IntegrationCard.tsx` keeps the connection (sign-in, path, managed slicer, Slice here, the run log) and Bambu Cloud's printers, prints and spools; a summary line per card ("Catalog: 5 automatic · 2 waiting for review") links to Catalog → Sources.
- Adding a workstation location sets `devices.sliceWorker`; removing its last one clears it. The device page's Slicing card shows "Used by Bambu Studio" with a link. Any online device with the connector is offered.
- Installs keep their `Bambu Studio (WS-3)` label in slice pickers.

**Done when:** from a clean database, each of the three locations can be added and slices, at phone and desktop width; a worker is set up from the card alone; a migrated database keeps each project's slicer, and slices don't turn outdated; tests and e2e pass.
**Prompt:**
```
Do Step 20 of the 5.4.0 plan in PLAN.md. Use the frontend-design skill for the cards.
```

### [x] Step 21 - Sources  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Catalog → Sources, per slicer library: its routes (`preset_routes`: local folder, server slicer, zip, Bambu Cloud, devices), Choose brands and the cards of every catalog and user preset type, from slicers and Bambu Cloud (`PolicyRow`, the same `sync_policies` rows), without "How to sync" for slicer types. The manual zip as "No connector? Upload a zip".
- **Catalog source** per library: a server folder, a managed slicer or a device; default the oldest install row with a readable folder, else the first device that reports the slicer. Picking one turns on the library's Catalog and System presets cards.
- Device × slicer table (hub on): Send presets and Install per device and slicer, with their state. A migration carries today's two switches over to each slicer the device reports (a JSON map by library on `devices`, like `presetAccounts`); the connector reads them per library, and an older one answers `device_outdated`. The switches leave the device page and the Presets page; the device page shows a read-only line per slicer with a link.
- `docs/import.md` (From an integration), `docs/hub.md` (the switches).

**Done when:** everything the slicer cards and the device switches did is reachable from Sources; a device sends one slicer's presets and not the other's; a catalog source can be switched between two devices; tests and e2e pass.
**Prompt:**
```
Do Step 21 of the 5.4.0 plan in PLAN.md. Use frontend-design for the device table.
Back up the DB before editing schema.ts.
```

### [x] Step 22 - Catalog from a workstation  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- One new fixed connector operation (ADR-0014's list gains it): on the device that is a library's catalog source, check the fingerprint (ADR-0019) on its tick and upload `system/` only when it changed, zipped with the `packages/host` helper.
- The hub keeps that copy per library and feeds the catalog from it, reusing `unpackSlicerZip` and `libraryRows` from `routes/slicerZip.ts`. It also resolves user presets' parents and Step 16's All settings.
- A device that stops being the source stops sending.

**Done when:** a worker-only hub gets its catalog from a device without a hand-made zip; a slicer update on the source device raises the catalog change alert; a second device sends nothing; an older connector answers `device_outdated`; tests pass.
**Prompt:**
```
Do Step 22 of the 5.4.0 plan in PLAN.md.
```

### [x] Step 23 - Real test, docs, push & v5.4.0-alpha.4
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Upgrade a copy of a real 5.4.0-alpha.2 database: roles keep their rights; spools keep brand, material, name and costs; hand-made profiles are archived; plates slice the same.
- No integration at all: add a brand, model, material and spool by hand, log a print, make a quote.
- A slot: a spool of another material suggests a preset; Keep and Use both slice.
- A plate on the file's printer and on another one: its machine profile, default print profile and the compatible list; a nozzle swap; the printers' machine profiles count as in use.
- All settings on a single PC, on a hub with a server slicer, and from a device catalog source.
- Two devices: switch the catalog source; Send presets on one slicer only; Install.
- If a second PC is available, the scenarios alpha.2 couldn't test: owner and other-user deletes, the held delete on a shared account, a synced preset reaching a worker and an Install device.
- Fix anything found. `docs/hub.md`, `docs/import.md`, `docs/slicing.md`, CHANGELOG, version `5.4.0-alpha.4`. Commit on `dev`, push, tag `v5.4.0-alpha.4` on `dev`. Check the run and the release.

**Done when:** every scenario worked (or is listed as not tested); the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 23 of the 5.4.0 plan in PLAN.md. Guide me through each scenario and fix what we find. Then push dev, push the tag and confirm the pre-release.
```

### [x] Step 24 - Docs, push & v5.4.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `docs/slicing.md`, `docs/hub.md`, `docs/import.md`, `docs/users.md`, README, CHANGELOG, version `5.4.0`, `pnpm version:check`.
- `pnpm screenshots`: `scripts/screenshots.shot.ts` takes the Catalog pages (presets, filament profile with All settings, spool, integrations, roles); README's images follow.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.4.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.3.0 to 5.4.0 keeps all data.
**Prompt:**
```
Do Step 24 of the 5.4.0 plan in PLAN.md. Only document what changed since the last 5.4.0 pre-release.
Then fast-forward main to dev, push, push the v5.4.0 tag and confirm the release.
```


## Out of scope for 5.4.0 (later plans)
- OrcaCloud user presets, until the Orca team issues a `client_id` (OrcaSlicer#14028). Then it's a separate **Orca Cloud** account integration with the same row.
- Writing to Bambu Cloud. `DELETE /v1/iot-service/api/slicer/setting/{id}` is documented by the community and could remove a cloud copy if Step 1 shows tombstones don't work, but it's a destructive write on an unofficial API, so it needs its own decision.
- Desktop presets for a server slicer on the same PC with the hub off. A preset made in desktop Studio reaches the catalog, but the managed slicer's `config/user` only gets presets from a zip, so slicing there fails with `no_preset` (the picker already warns). On a hub, Step 8's merge into the library covers it. Rare, since desktop Studio slices by itself; kept as an open discussion.
- Editing preset values in the app (ADR-0020: the slicer is their only editor) and making profiles by hand.
- A filament product table between brand and spool (Spoolman's Filament), and a SpoolmanDB import, which would be the reason to add one.
- Switching a slot's preset on its own when a better match exists, and blocking a slice on a material mismatch.
- Letting Editors add a brand or material from the spool form: it stays `catalog` manage, as today's `filament` manage.

---

# Plan 5.5.0 - Sources, machines and presets

Minor release, starts after the 5.4.0 release. DB migrations: back up the DB before every step that edits `schema.ts`; the dev data is in `data/` at the repo root, not `%APPDATA%`. Design: ADR-0021 (Step 1), accepted on 2026-11-10; its wireframes are the reference for every page below. Skills: `frontend-design` for the machine page, the tabs, the Sources tabs, the account cards and the folder page; `webapp-testing` for browser checks.

Hub management, Integrations, Catalog and the connector work, but they are hard to follow: sync settings sit on integration cards, device switches sit in Catalog → Sources, shared folders are only picked on the connector, and "profile" and "preset" overlap. The outcome is one rule: **a source says what it allows, a data type says which sources feed it.**

Concepts:
- **Software:** programs on the server or on a machine, today the slicers (Bambu Studio, OrcaSlicer).
- **API:** an outside service that serves data: Bambu Cloud today; Spoolman and OrcaCloud later.
- **Machine:** a computer paired to the hub with the connector: a workstation, a file server, a print farm PC.
- **Source:** any of the above, feeding the hub one or more data types. Several sources can feed the same type.
- **Data type:** printers, prints, spools, catalog, presets, projects. Each can be kept by hand; sources are optional.

Design:
- **A source allows, a data type configures.** An account's card has an **Allow** switch per type (printers, prints, spools, user presets). The server's slicer card has **Use as slicer** (today's Slice here). A machine's page has its feature switches: per slicer Use as slicer, Catalog and Presets Receive and Share; Projects Receive and Share. Nothing else is set there; each switch has the link to its settings on its right.
- **Every data type's settings page has two tabs: General** (today's settings) **and Sources.** A Sources tab lists every source whose switch is on: no Add source or Remove. Two sections, each only where the type has that direction: **Share to the hub** (sources feeding the hub) and **Receive from the hub** (machines the hub sends to; printers, prints and spools have none). One block per source (account or machine, linking back), split by slicer where the type belongs to one. **One line per item** with its own switch (a line off = its policy `off`; on again = `defaultPolicy`): the four catalog types, the preset kinds, a pick, a folder. A line with a schedule has **Edit** (today's `PolicyRow` fields in a `FormDialog`) and `⋯` (Sync now, Review and import, sync log); a line that follows the files shows its state.
- **Links both ways.** Each switch on a card or machine page links to the Sources tab that configures it, and each block there links back.
- **One design system.** Every page uses the existing components only: `PageHeader`, `Section`, `Switch`, `Button`, `DataTable` for every list of lines, `EmptyState`, `FormDialog`, `ConfirmDialog`, `PathPicker`, the row `Menu`, and Step 3's `Tabs`.
- **Presets, not profiles,** in the UI and the code, as Bambu Studio, OrcaSlicer and PrusaSlicer say. Code follows the slicer files' `type`: `machine_presets`, `process_presets`, `filament_presets`. The UI says Printer, Process and Filament presets. The hub library (`slicer_presets`) keeps its name and is the **Preset library** in the UI.
- **Catalog** keeps brands, models and materials: Printers and Filament tabs. **Presets** is a new module: Printer, Process and Filament tabs; its settings add a **Library** tab (today's Presets tab, hub on).
- **One slicer install per machine.** The server and each machine run a slicer once per library, installed or downloaded, never both. A machine runs a slicer for the hub only with that slicer's **Use as slicer** on (per slicer: the worker integration row, as today). Integrations keeps a slicer card only for the server's own install; machines' slicers are set up on their page.
- **Machine settings are edited on the hub.** The machine's own user sees its page; editing a section needs that section's switch (`machine.connection`, `machine.slicers`, `machine.catalog`, `machine.presets`, `machine.projects`), on top of the right for the data itself. `hub.manage` edits every machine. Built-in Editor and Viewer roles get none.
- **The connector opens the hub page.** Paired: its icon opens the machine's page on the hub. Not paired: the local pair screen. A slim local page stays for a hub that can't be reached and for what only works locally: open the sync folder, held deletes, a change-user code, Restart, Stop, Unpair.
- **Shared folders are picked on the hub,** in Projects settings → Sources, browsing the machine's whole disk (`PathPicker`; the connector's `fs.list` widens to directories anywhere), with `hub.manage` or the machine user's `machine.projects`. Each change asks for confirmation and is logged with its actor. The hub stores the list; the connector still refuses any path outside it.
- **Projects from the hub, per pick.** A machine receives picks: a project folder or a subfolder of one. Each pick has a users and roles list with Read or Edit. A machine syncs a pick only if its user is on the list, directly or through a role, and never beyond that user's `projects` level and folder rights (ADR-0016). It replaces `syncMode` all / selected. The connector mirrors the picked paths: `root1/*`, `root2/project2`. Picks and shared folders can be paused.
- **A machine's presets per kind:** Share and Receive filter by printer, process and filament (`shareKinds`, `receiveKinds`, all three by default), set as lines in Presets settings → Sources.
- **Catalog to a machine:** a machine can receive the hub catalog source's `system/` folder, so every slicer has the same vendor presets.

## Phase 31 - Decide

### [x] Step 1 - ADR-0021 sources and data types  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- ADR-0021 records the concepts and the design above, and the data model:
  - Allow switches: `integrations.config.allow` per type.
  - A source on a data type: the existing `sync_policies` row (added = mode not `off`), no new table.
  - Machine features: columns on `devices` (use as slicer, receive and share projects, shared folders) and per library in `presetLibraries` (share and receive catalog and presets).
  - Picks: a table of picks (device, root, subfolder) and one of their users and roles with a level.
- Each existing switch's new place and its migration: `devices.sliceWorker`, `presetLibraries`, `syncMode` and `device_projects`, the connector's `folders` in `state.json`, today's cloud policy rows.
- Wireframes for each changed page: machine page, account card, the Sources tab of each type, Presets module, connector local page.
- Spike on a real account: Bambu's profile endpoint (the community docs name `my/profile`: uid, name, account, avatar). Record the shape.
- Amend ADR-0014 (connector opens the hub page, whole-disk browse, `connector.stop`, `catalog.install`, shared folders stored on the hub), ADR-0016 (`machine.*` switches, `presets` level), ADR-0019 and ADR-0020 (Presets module, naming).

**Done when:** ADR-0021 accepted with the wireframes; the amendments written; the profile endpoint's answer recorded; tests pass.
**Prompt:**
```
Do Step 1 of the 5.5.0 plan in PLAN.md. Use frontend-design for the wireframes. Guide me through the Bambu profile spike.
```

## Phase 32 - Names and modules

### [x] Step 2 - Profiles become presets  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Rename in code: tables `machine_profiles`, `print_profiles`, `filament_profiles` to `machine_presets`, `process_presets`, `filament_presets`; columns such as `printers.print_profile_id` and `machine_profile_id`, and plate columns; schemas, services, API paths (`/api/machine-profiles` and the others), hooks and components. One Drizzle migration with table and column renames.
- Capability ids (`userMachineProfiles` and the others) follow. A data migration rewrites the stored strings in `sync_policies.type`, `sync_runs`, `import_snapshots`, `deleted_sources` and alert rows.
- `print` becomes `process` where it names a preset kind, so the `PRESET_KIND` map in `ProfilePage.tsx` goes.
- UI: "Printer / Process / Filament presets"; the hub library is "Preset library". Every `profile` key in `apps/web/src/locales/en/*.json` changes.
- Old web URLs redirect. Catalog import still accepts the old entity and column names, so older exports work. A full DB import of an older backup migrates as usual.
- Check that no connector route uses the renamed paths; if one does, keep the old path as an alias.
- `docs/` wording.

**Done when:** `grep -ri profile` finds only the alias, redirects and old-name import; a copy of a real 5.4.0 DB migrates and slices the same; an old catalog export imports; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 2 of the 5.5.0 plan in PLAN.md. Back up the DB before editing schema.ts.
```

### [x] Step 3 - Settings tabs: General and Sources
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Turn `CatalogPage`'s link tabs (`tabClass`) into one `Tabs` component (router links, `aria-current`, keyboard, scrolls at phone width), and use it in `CatalogPage`.
- `ConfigPage` gets two tabs: `/x/settings` (General, today's content) and `/x/settings/sources` (`EmptyState` for now: "No sources yet", with a link to Integrations or Hub management). Presets settings gets a third tab, Library (filled in Step 4).
- New settings pages: Filament (spools; `/filament/settings` stops redirecting), Catalog and Presets. Each has a gear `SettingsLink` in its header.

**Done when:** each data type's settings page has both tabs; the old Catalog tabs look the same; browser check at phone width in both themes; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3 of the 5.5.0 plan in PLAN.md. Use frontend-design for the tabs.
```

### [x] Step 4 - Presets module and the sidebar  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Catalog keeps Printers (brands, models) and Filament (brands, materials). Its Presets and Sources tabs leave.
- New `/presets` module: Printer, Process and Filament tabs, with the tables and preset pages that were in Catalog. Presets settings: General, Sources and **Library** (`PresetsTab` from `pages/hub/PresetsPage.tsx`, hub on). Move the files out of `pages/hub` and `pages/catalog`.
- Permission `presets` (none · read · write · manage). The migration copies each role's and user's `catalog` level. `RULES` in `lib/auth.ts` and `RightsEditor` follow.
- Sidebar bottom block, top to bottom: Hub management, Integrations, Catalog, Presets, Import | Export, Logs, Settings.
- Old URLs redirect (`/catalog/presets`, `/catalog/sources`, the preset pages). Until Step 10 splits it, today's `SourcesTab` sits in Presets settings → Sources, so nothing becomes unreachable.
- `docs/` for the two modules.

**Done when:** each table is in its new module; old links land on the right page; a role keeps its rights in both modules; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 4 of the 5.5.0 plan in PLAN.md. Back up the DB before editing schema.ts.
```

## Phase 33 - Accounts as sources

### [x] Step 5 - Bambu Cloud accounts  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- At sign-in and on each sync, the adapter reads `GET /v1/user-service/my/profile` (ADR-0021 Spike results: `account` = email, `name`, `avatar`; parse only these with zod, the rest is MakerWorld data) and stores `email`, `name`, `avatarUrl` in `integrations.config`. A failed read keeps the last values and never fails the sync. A new optional method on the integration interface in core, so other APIs can fill the same fields.
- The server fetches and caches the avatar (`public-cdn.bblmw.com`): `GET /api/integrations/:id/avatar`, so the browser never calls Bambu. No avatar: initials.
- The Bambu Cloud card (a `Section`) shows one block per account: photo, name, email, region, signed in or not (badge), Sign in again, Test connection. **Add another account** is the section's link.
- "What to import" becomes one **Allow** switch per type: printers, prints, spools, user presets (`integrations.config.allow`, missing = on). The link to the type's settings sits on the right of each switch; a type that's off shows none. Turning one off asks first ("The spools already imported stay"), sets its policies to `off` and keeps the data. `Policies part="connection"` leaves the card.
- Migration: `allow[type]` = the type's effective mode is not `off` (today: all on).

**Done when:** two accounts show apart with their email and photo; an Allow switch hides the account from that data type's Sources; no request from the browser goes to Bambu; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 5 of the 5.5.0 plan in PLAN.md. Use frontend-design for the account card.
```

### [x] Step 6 - Sources tabs: printers, prints, spools  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Build the Sources layout once, for every later tab: a `Section` per direction (Share to the hub, Receive from the hub; only the ones the type has), a block per source (name, link back on the right), an optional per-slicer heading, and a `DataTable` of lines (Item, On switch, When, What, How, Edit, `⋯`). No Add source or Remove: a source is listed while its switch is on.
- Printers, Prints and Filament (spools) settings → Sources: Share to the hub only, one block per account with Allow on, one line each. The line's switch sets the policy `off`, or back to `defaultPolicy`'s mode. **Edit** opens today's `PolicyRow` fields in a `FormDialog` (when, frequency, time, scope, merge, new spools, track usage, alerts, editors); `⋯` holds Sync now, Review and import (with its count) and the sync log. No account allowing the type: `EmptyState` with a link to Integrations.
- Editors with the sync or review right reach Sync now and Review here (`useMayTask`), as they did on the card.
- Remove the account block's interim **Sync settings** (`Policies part="connection"` in `AccountCard.tsx`, kept by Step 5 so nothing was unreachable) and the `connection` part of `PolicyRow`; move the e2e tests that open it (`openIntegrationCards`: sync-options, alert-settings, roles, v11, v12, import-printers) to the Sources tabs.
- Remove `SyncButtons` from the printers, filament and prints pages. Delete `components/ImportLinks.tsx`. Remove the `integrations:syncFrom` and `integrations:syncError` keys and the namespace loads that only served the button (`router.tsx`). `useSyncIntegration` stays.
- Rewrite the "Sync from cloud" test in `e2e/v13.e2e.ts`; `docs/bambu-cloud.md`, `docs/import.md`.

**Done when:** everything the card's "What to import" did is reachable from the Sources tabs; two accounts can feed printers with different schedules; a line turned off keeps its data; no page outside settings offers a manual sync; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 6 of the 5.5.0 plan in PLAN.md. Use frontend-design for the Sources tab.
```

### [x] Step 7 - Docs, push & v5.5.0-alpha.1
**Model:** Sonnet · **Effort:** Low
**Scope:**
- `docs/` for presets, the Presets module, the tabs and the account cards. CHANGELOG, version `5.5.0-alpha.1`, `pnpm version:check`.
- Commit on `dev`, push, tag `v5.5.0-alpha.1` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 7 of the 5.5.0 plan in PLAN.md. Push dev, push the tag and confirm the pre-release.
```

## Phase 34 - Machines and slicers

### [x] Step 8 - Machine page  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `EditConnectorPage.tsx` becomes the machine page. Besides `hub.manage`, the machine's own user can open it: read-only, or editable per section with its `machine.*` switch (added here, enforced on the server's device routes).
- Sections:
  - Identity, Software and Connection, as today.
  - **Slicers:** the default slicer, set from the hub (a new key in `connector.settings.set`); per slicer found, **Use as slicer** (turns that slicer's worker integration row's slicing on or off; `devices.sliceWorker` stays derived), Catalog Receive and Share, Presets Receive and Share (today's Install and Send presets), with "Catalog settings" / "Presets settings" on the right of each row. The state of today's `DeviceSlicers.tsx` table (last sent, queue, backup, held deletes) moves to the Presets settings lines in Step 10.
  - **Projects:** **Receive from the hub** and **Share to the hub** switches (new `devices.receiveProjects`, `shareProjects`), each with its count (picks, folders) and "Projects settings" on the right. Until Step 17, today's all / selected mode sits under Receive; until Step 14, the shared folders stay on the connector's page.
  - **Actions:** Restart, Stop (new operation `connector.stop`) and Revoke, moved from the device cards on `HubPage.tsx`.
- Migrations: `presetLibraries[lib]` becomes `{ catalog: { receive, share }, presets: { receive, share, receiveKinds, shareKinds }, sentAt? }` (`share = send`, `receive = install`, all three kinds; the library's catalog source machine gets `catalog.share`); `receiveProjects` on for every existing machine; `shareProjects` from whether the connector shares a folder. An older connector answers `device_outdated` for the new operations.
- `docs/hub.md`.

**Done when:** each switch saves from the hub and reaches the connector; Use as slicer works per slicer; the machine's user sees their page and edits only the sections they may; an older connector shows outdated; browser check at phone width in both themes; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 8 of the 5.5.0 plan in PLAN.md. Use frontend-design for the machine page.
Back up the DB before editing schema.ts.
```

### [x] Step 9 - One slicer install per machine
**Model:** Opus · **Effort:** Medium
**Scope:**
- Add integration, for a slicer, is **this server** only: the installed slicer if one is found, else the download (merge of today's `local` and `server` locations, like `WorkerSlicer`'s source choice).
- A machine's slicer is set up on its page (Slicers section, `machine.slicers`): installed (found or a typed path) or managed (downloaded), today's `WorkerSlicer`, moved there. With no slicer found, it installs remotely.
- The server's slicer card keeps its install, updates, the default slicer and the run log. Slice here becomes **Use as slicer** (label only), and the card's list of machines ("Runs on", workers) goes.
- The server refuses a second install of a library on the same machine (`slicer_exists`).
- A database that already has both a local and a server install keeps both working, with a warning on the card to remove one.
- `IntegrationFormPage.tsx`, `IntegrationCard.tsx`, `WorkerSlicer.tsx`, `routes/integrations.ts`. `docs/slicing.md`.

**Done when:** a second install on the same machine can't be added from the UI or the API; a machine's slicer is set up from its page only; an old database with both keeps slicing; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 9 of the 5.5.0 plan in PLAN.md.
```

### [x] Step 10 - Catalog and Presets: Sources  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Both tabs use Step 6's Sources layout.
- **Catalog settings → Sources.** Share to the hub: per library, the server's slicer and each machine with Catalog Share. The catalog source's block has four lines (printer brands, printer models, filament brands, filament materials: switch, When, What, Edit, `⋯`) and **Choose brands**; the others show **Use as catalog source**. Receive from the hub: machines with Catalog Receive, per slicer, one `system/` folder line with its state (Step 11 makes it work). *Use as catalog source and Catalog Share are replaced by Steps 11b–11e (ADR-0022).*
- **Presets settings → Sources.** Share to the hub: the server's slicer (system and user lines per kind), accounts with Allow user presets (user lines per kind), machines with Presets Share per slicer (a line per kind: switch and state, no Edit), and "No connector? Upload a zip" on the section. Receive from the hub: machines with Presets Receive per slicer, a line per kind with its state (up to date, waiting for the slicer to close, last backup). Choose brands shows read-only with a link to Catalog settings.
- **Per kind:** a machine's kind lines write `shareKinds` / `receiveKinds`. The hub filters, so an older connector needs no change: an upload of a kind that's off is ignored, and Install sends only the kinds that are on.
- `SourcesTab.tsx` and `DeviceSlicers.tsx` go (`PresetsCard` went with Step 8).
- Remove the account card's Sync log collapsible (`AccountCard.tsx`): every account line's `⋯` now has its own log.
- `docs/import.md`, `docs/hub.md`.

**Done when:** everything Catalog → Sources did is reachable from the two tabs; a catalog source can be switched between two machines; a machine shares one slicer's filament presets and nothing else; a line turned off keeps its rows; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 10 of the 5.5.0 plan in PLAN.md. Use frontend-design for the Sources tabs.
```

### [x] Step 11 - Catalog to a machine  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- New fixed connector operation `catalog.install` (ADR-0014's list gains it): on a machine with Receive catalog, the hub sends its copy of the catalog source's `system/` (Step 22 of 5.4.0) when the machine's fingerprint differs.
- The connector waits for the slicer to close, backs up the folder (the zip helper in `packages/host`), then writes it. A slicer update that overwrites it changes the fingerprint and is sent again.
- A machine that is itself the catalog source can't receive.
- `docs/hub.md`.

**Done when:** a machine receives the catalog and its slicer shows the vendor presets; a slicer open delays the write; a backup exists before it; the catalog source can't receive; an older connector answers `device_outdated`; tests pass.
**Prompt:**
```
Plan Step 11 of the 5.5.0 plan in PLAN.md.
```

### [x] Step 11b - The hub's slicer: schema and server  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** ADR-0022: one slicer per slicer type.
- `hubSlicers` setting (`{ [library]: integrationId }`) with its migration. Per library: the current catalog source's row (a device source: its worker row), else the default slicer if it is that library, else the oldest row that can slice.
- `devices.presetLibraries[lib]` becomes `{ slicer, system: { receive }, user: { receive, share, receiveKinds, shareKinds }, sentAt? }`. `slicer` is on where the worker row was slicing; `catalog.receive` becomes `system.receive`; `presets` becomes `user`. The connector's `presetSwitches` and `catalog.*` maps don't change.
- Only the hub's slicer slices: `activeCapabilities` gives `slice` to that row only, and `slicerResolver` maps a plate, project or default pick to its library's hub slicer. A machine that's offline makes its jobs wait; "Slice on the server instead" goes.
- `catalogSource` becomes the hub's slicer. A worker sends `system/` as today (`deviceCatalog.ts`); a server install is read in place. `devicesBlocked`, `pickCatalogSource`, the `catalogSources` setting and `PUT /api/catalog/sources/:library` go.
- `PUT /api/integrations/slicers/:library` (`integrations.manage`) picks the hub's slicer, among the server's install and machines with `slicer` on. Picking it turns that machine's `system.receive` off; Receive on the hub's slicer is 409 `hub_slicer`.
- `PATCH /api/integrations/:id` checks `slicer_exists` when a worker's machine changes.

**Done when:** a copy of an old database migrates to one hub's slicer per library with slicing and the catalog following it; a pick moves both; a project's pick of another install of the same library slices on the hub's slicer; an offline machine's jobs wait; an older connector still answers `device_outdated`; tests pass.
**Prompt:**
```
Plan Step 11b of the 5.5.0 plan in PLAN.md. Read ADR-0022 first. Back up the DB before editing schema.ts.
```

### [x] Step 11c - The server receives the catalog  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- The server's own install (a folder on this computer) that isn't the hub's slicer can receive the hub's `system/` like a machine: the same overlay, the backup first, only while the slicer is closed, the same major.minor rule. Its switch and state are kept on the integration row.
- `isRunningIn` and `listProcesses` move from the connector to `packages/host`; the overlay write is shared too.
- Check where a machine's managed install keeps `system/`, so the catalog send reads the right folder.

**Done when:** the server's desktop slicer receives the catalog after it closes, with a backup; a different major.minor gets nothing; a managed install on a machine sends its catalog; tests pass.
**Prompt:**
```
Plan Step 11c of the 5.5.0 plan in PLAN.md.
```

### [x] Step 11d - Integrations and the machine page
**Model:** Opus · **Effort:** High
**Scope:**
- Integrations: one card per slicer type. **The hub's slicer** is a radio over the server's install and every machine that offers the slicer, each with its setup, update and removal (`WorkerSlicer` moves back here from the machine page). Picking another version asks first. Choose brands and the Catalog, System presets and User presets cards stay on the card.
- Machine page → Slicers, per slicer: **Use as slicer** (offers it; "The hub's slicer" or "Offered: pick it in Integrations"), **Catalog and system presets** (Receive only; off and locked on the hub's slicer), **User presets** (Receive, Share), each with a link to its settings.
- Project, plate and quote slicer pickers name a slicer type (`SlicingSetup.tsx`, `SliceSetup.tsx`); the default slicer is a slicer type too.
- `docs/slicing.md`, `docs/hub.md`.

**Done after review** (ADR-0022, *Sources and defaults*): the hub's slicer on a panel with **Change the hub's slicer…**; **This server** with the server icon; the hub's copy of a machine's `system/` is its install's preset folder; Catalog Share lists only the hub's slicer; Presets: one table per source and slicer (On = the machine sends that kind), Item | On | When | What everywhere; Manual reads "When the files change, after your review" and the catalog and system presets default to Automatic (migration 0116); every Sources card closed at first, with its icon.

**Done when:** the hub's slicer is picked only in Integrations and shows on the machine page; a machine's three rows save and lock as described; pickers list slicer types; browser check at phone width in both themes; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 11d of the 5.5.0 plan in PLAN.md. Use frontend-design for the slicer card and the machine page.
```

### [x] Step 11e - Catalog and Presets: Receive from the hub
**Model:** Opus · **Effort:** Medium
**Scope:** Share to the hub is done (Step 11d review: only the hub's slicer shares the catalog and system presets, one table per source, cards). What's left:
- **Share to the hub, the hub's slicer:** its version and **Change in Integrations** on its slicer heading, on both tabs.
- **Receive from the hub**, Catalog and Presets tabs alike: a card per receiver (closed at first, its icon), every machine with the slicer except the hub's slicer, and **This server** for its own install when it isn't the hub's slicer (`catalogReceive`, Step 11c). Per slicer, one table with the same columns as Share (Item | On | When/State): a **Catalog and system presets** line with its Receive switch (`system.receive`, or `catalogReceive` for This server) and its `system/` state (Step 11), and on the Presets tab the **User presets** kind lines as today. The switch saves from either tab, with the machine page's rights (`machine.catalog`, `machine.presets`).
- A machine's state line (offline, too old) and its backup details move into its card, as on Share.
- `docs/import.md`, `docs/hub.md`; `pnpm screenshots` if a README page changed.

**Done when:** both tabs list every receiver with its switch and state; a receiver switch saves from either tab and the hub's slicer can't receive; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 11e of the 5.5.0 plan in PLAN.md.
```

### [x] Step 11f - One Catalog module: rights and two Receive switches  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** Step 11e review, ADR-0023 (a slicer's `system/` doesn't split into catalog and system presets: one vendor index lists every file, and Orca's `.opc` holds a whole vendor). Catalog and Presets become one module; this step does its data and rights.
- ADR-0023; ADR-0021 and ADR-0022 amended.
- Migration: `presets` merges into `catalog` and `machine.presets` into `machine.catalog` (roles and user overrides keep the higher value); `presetLibraries[lib].user.receiveKinds` goes (a receiver gets every kind).
- A receiver has two switches per slicer: **System** (`system.receive`, `catalogReceive`, the whole `system/` as today) and **User presets** (`user.receive`). The machine page's Slicers rows: Use as slicer, System, User presets (Receive, Share), with `machine.catalog`. Presets → Sources → Receive: a System line and a User presets line.
- Rights editor, `docs/hub.md`, `docs/import.md`, `docs/users.md`.

**Done when:** an old database keeps everyone's higher right and what each machine received; a machine that received some kinds receives all three; each switch saves from the machine page and the Sources tab; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 11f of the 5.5.0 plan in PLAN.md. Read ADR-0022 first. Back up the DB before editing schema.ts.
```

### [x] Step 11g - Catalog page: Printers and Filament tabs
**Model:** Opus · **Effort:** Medium
**Scope:** ADR-0023.
- **Printers** tab: Brands, Printer models, Printer presets, Process presets. **Filament** tab: Filament brands, Materials, Filament presets. A preset table keeps system and user presets together, with its Scope column.
- The Presets page and its nav item go; `/presets/*` lands on the matching Catalog tab and table, and a preset's page stays reachable.
- Catalog settings gets the **Library** tab; Presets settings goes, `/presets/settings/*` lands on Catalog settings.
- `docs/`, `pnpm screenshots` if a README page changed.

**Done when:** every table is on its Catalog tab; old Presets links land; the Library tab works from Catalog settings; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 11g of the 5.5.0 plan in PLAN.md. Use frontend-design for the tabs.
```

### [x] Step 11h - One Sources tab  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:** ADR-0023. Catalog settings → Sources merges today's Catalog and Presets Sources tabs.
- Share to the hub: a card per source, one table with the lines it has, of: Printer brands, Printer models, Printer system presets, Process system presets, Filament brands, Filament materials, Filament system presets, Printer user presets, Process user presets, Filament user presets.
- Receive from the hub: a card per receiver, per slicer a System line and a User presets line, with their state.
- `docs/hub.md`, `docs/import.md`; `pnpm screenshots` if a README page changed.

**Done when:** every source and receiver is on the one tab with its lines; each line saves; old Presets Sources links land; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 11h of the 5.5.0 plan in PLAN.md. Use frontend-design for the cards.
```

### [x] Step 11i - This server receives user presets  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:** Step 11e review: This server's own install (a folder on this computer, not the hub's preset source for that preset) receives the hub's user presets like a machine.
- Its User presets switch on the integration row (migration), the install queue shared with the connector's (only while the slicer is closed, a backup first, state kept on the row).
- Catalog → Sources → Receive from the hub → This server: the **User presets** line with its switch (integrations.manage) and what waits, as a machine's.
- `docs/hub.md`, `docs/import.md`.

**Done when:** the server's desktop slicer gets the hub's user presets after it closes, with a backup; its line saves from the Sources tab; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 11i of the 5.5.0 plan in PLAN.md.
```

### [x] Step 12 - Connector: hub page first, permissions  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- The connector's icon, launcher and tray: paired, open the machine's page on the hub; not paired, the local pair screen.
- `apps/connector/src/status.ts` shrinks to the slim local page: the machine, its paired user and the hub, hub reachable or not, open sync folder, held deletes, Done editing locks, change-user code, Restart, Stop, Unpair, and Open on the hub. Sync mode, slicers and default slicer leave it; the shared folders leave it in Step 14, when the hub takes them.
- The machine page links to the slim local page when this browser is on that machine (`whoami`).
- The `machine.*` switches in `RightsEditor` with hints; built-in roles: Admin all, Editor and Viewer none.
- `docs/hub.md`, `docs/users.md`.

**Done when:** a paired connector opens the hub page; an unpaired one opens the pair screen; with the hub down the slim page works; a user with only `machine.projects` edits only Projects on their own machine and nothing on another; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 12 of the 5.5.0 plan in PLAN.md.
```

### [x] Step 13 - Real test, docs, push & v5.5.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Upgrade a copy of a real 5.4.0 database to the alpha: presets keep their rows and slices; policies, device switches and shared folders keep their values.
- Two machines: a machine's slicer install Enabled (pickable) or off ("Switched off"); the hub's slicer switched between the server and a machine with **Make it the hub's slicer** and **Change slicer machine** on Server's slicer (another version asks first), and that machine offline (jobs wait); the machine as the hub's slicer slices without a zip (its `system/` copy); System and User presets received on the other machine (each alone, then both) and System on the server's own slicer; Share and Receive user presets on one slicer only, and filament presets only shared from the other; Restart and Stop from the hub; a user with one `machine.*` switch.
- After the upgrade: the catalog and system preset lines are Automatic (migration 0116) and a slicer update imports on its own (only your rows under Only what I already have); Sources cards start closed and remember the ones opened.
- Two Bambu Cloud accounts with their own photo and Sources.
- Fix anything found. `docs/`, CHANGELOG, version `5.5.0-alpha.2`. Commit on `dev`, push, tag `v5.5.0-alpha.2` on `dev`. Check the run and the release.

**Done when:** every scenario worked (or is listed as not tested); the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 13 of the 5.5.0 plan in PLAN.md. Guide me through each scenario and fix what we find. Then push dev, push the tag and confirm the pre-release.
```

## Phase 35 - Projects

### [x] Step 14 - Projects: Sources  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Projects settings → Sources, Share to the hub (Step 6's layout, as cards: closed at first, with the machine's icon): a block per machine with Share to the hub on, one line per shared folder (switch to pause it, its project folder, `⋯` Remove) and **Add folder**.
- Add folder: `PathPicker` on the machine's whole disk (the connector's `fs.list` lists directories anywhere, no file contents), then a `ConfirmDialog`; each change is logged with its actor. Needs `hub.manage`, or the machine's own user with `machine.projects` and `projects` write.
- The hub stores the list (`devices.sharedFolders`: `{ path, paused }`, null until reported) and pushes it (`folders.set`, queued). On its first connect after the update a connector sends its `state.json` list once (`PUT /api/hub/device/folders`), kept only while the column is null. The connector still refuses any file operation outside the saved list. The shared folders leave the connector's local page.
- Adding a project folder picks a source, then a folder from it (the server, or the machine's shared folders). The Location select in `ProjectRoots.tsx` goes.
- A machine that stops sharing (or pauses) a folder in use: its project folders show `unshared`, as today.
- `docs/projects.md`, `docs/hub.md`.

**Done when:** a folder added from Sources can become a project folder; a folder not shared can't; a connector's old list arrives once and the hub's wins after; a path outside the list is refused by the connector; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 14 of the 5.5.0 plan in PLAN.md.
```

### [x] Step 15 - Project folder edit page  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- New routes for add and edit under the projects settings, following `UserEditPage.tsx`, with an explicit Save.
- Fields, each with its hint beside it: Source (this server or a sharing machine, from Step 14), Path with `PathPicker` (read-only on edit), Project layout as plain-word radios, Files levels, Auto slice, Who can edit.
- **The page's signature element:** a live example folder tree that marks which level is a project and which folders are listed as its files. Built from a pure function with a unit test, as a real list so screen readers can read it, with translated example names.
- Reuse `useChangeRoot`, `ROOT_ERRORS`, `ROOT_DEFAULTS` and `RootStateBadge`.
- Check on the server what changing a depth does to existing projects, and say so on the page.
- Who can edit, in plain words: the owner always; **All users** (with edit rights), **Admins**, **Picked users** (a user picker) or **Nobody else**. Same values as today's `EditBy`.

**Done when:** a folder can be added and edited on the page; the tree follows the fields; unit test for the tree; e2e; browser check in both themes and at phone width; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 15 of the 5.5.0 plan in PLAN.md. Use frontend-design for the page.
```

### [x] Step 16 - Project folders table and wording
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Replace the row list and add form in `ProjectRoots.tsx` with a `DataTable`: Folder (link to edit, device, state), Projects (count from `useProjectFolders` in `lib/projects.ts`, grouped by `rootId`), Layout in plain words, Auto slice, Who can edit, Remove.
- Header actions: **Add folder** and the bulk change dialog (`ChangeProjectsRoot`, behaviour unchanged).
- Remove gets a `ConfirmDialog`; today it fires at once. Delete the three explanation paragraphs and the old add form.
- Wording, UI only: "root" becomes "project folder", a project's own path becomes "subfolder", and "Bulk change projects root" becomes "Change project folder…". Update `settings.json`, `docs/projects.md`, `docs/hub.md` and any e2e specs using the old labels.

**Done when:** the section is the table; no UI text says "root"; e2e; browser check in both themes and at phone width; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 16 of the 5.5.0 plan in PLAN.md.
```

### [x] Step 17 - Projects to machines  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Projects settings → Sources, Receive from the hub (Step 6's layout, as cards): a block per machine with Receive from the hub on, one line per **pick** (switch to pause it, Who, Edit, `⋯` Remove) and **Add pick**. A pick is a project folder or a subfolder of one (`root1`, `root2/project2`), with a users and roles list at Read or Edit. Tables `device_picks` (with `paused`) and `device_pick_access`.
- The machine syncs a pick only if its user is on the list, directly or through a role, and only up to that user's `projects` level and the folder's edit rights. Read-only files sync as `access: "read"`, as today.
- The connector mirrors the picked paths under its sync folder (`root1/*`, `root2/project2`). A removed pick follows the existing delete guard.
- Replaces `devices.syncMode` and `device_projects`: `all` becomes a pick per hub project folder with the machine's user at Edit; `selected` becomes a pick per `device_projects` row. `hubDefaultSyncMode` becomes **New machines receive**: every hub project folder, or nothing until picked. Open on a machine still adds a pick for that project. The mode select leaves the machine page.
- `hubDevice.ts` (`/sync/roots`, `/sync/changes`), `apps/connector/src/sync.ts`. `docs/hub.md`, `docs/projects.md`.

**Done when:** a machine receives only its picks; a user off the list gets nothing; Read stays read-only on the machine; a migrated database syncs the same files as before; tests, e2e, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 17 of the 5.5.0 plan in PLAN.md. Back up the DB before editing schema.ts.
```

## Phase 36 - Release

### [x] Step 18 - Real test, docs, push & v5.5.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Upgrade a copy of a real 5.5.0-alpha.2 database: project folders, picks and shared folders keep their projects and files.
- On the real VPS with two workstations: share a folder from one (browsing its whole disk) and add it as a project folder; pick `root1` and `root2/project2` for the other, with a user at Read and one at Edit; a user off the list; pause a pick and a folder.
- The connector icon on a paired and an unpaired machine; the hub stopped (the slim page).
- Fix anything found. `docs/`, CHANGELOG, version `5.5.0-alpha.3`. Commit on `dev`, push, tag `v5.5.0-alpha.3` on `dev`. Check the run and the release.

**Done when:** every scenario worked (or is listed as not tested); the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 18 of the 5.5.0 plan in PLAN.md. Guide me through each scenario and fix what we find. Then push dev, push the tag and confirm the pre-release.
```

### [x] Step 19 - Docs, push & v5.5.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- Check the docs against what shipped, `pnpm screenshots` (Catalog, Integrations, Hub and settings pages changed; the Presets page is gone; update `scripts/screenshots.shot.ts`), CHANGELOG (everything since 5.4.0), version `5.5.0`, `pnpm version:check`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.5.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.4.0 to 5.5.0 keeps all data.
**Prompt:**
```
Do Step 19 of the 5.5.0 plan in PLAN.md. Only document what changed since the last 5.5.0 pre-release.
Then fast-forward main to dev, push, push the v5.5.0 tag and confirm the release.
```

## Out of scope for 5.5.0 (later plans)
- Spoolman (6.0.0 Step 12) and OrcaCloud (when the Orca team issues a `client_id`) as sources.
- Rights per machine beyond the five `machine.*` switches.
- Machines without the connector (a NAS share, SMB).
- The connector's own React UI: it opens the hub page instead.

---

# Plan 5.6.0 - Clearer, accounts, brand and files where they are

Minor release, starts after the 5.5.0 release. Old plans 5.5.0 (Steps 2-4) and 5.6.0 merged, plus accounts and the logo. Two DB changes: the accounts switch preference, and dropping the lock data. No new dependency (`yazl` is already in the server). Skills: `frontend-design` for the overlay, the Users | Roles page and the address picker; `webapp-testing` for browser checks.

Design:
- **Waiting:** show nothing under about 1 s, a busy indicator up to about 10 s, and progress beyond that. An update's length is unknown, so it shows phase text, not a percentage.
- **Restart and update:** the server can't answer, so a full-screen overlay blocks the page until a health check answers, then the page reloads.
- **Tags:** one setting for the whole install, on by default. Off only hides tags: the data, the API, backups and exports stay, and turning it back on restores everything. Collections aren't tags and stay.
- **User accounts switch:** off works like the no-users mode (the host guard and `APP_PASSWORD`), for a single user. Accounts are kept, and turning it back on restores them. The hub needs accounts, so each switch blocks the other.
- **Logo:** `3D_Maker_Suite_BRAND_Icon_Color.svg` is the app icon everywhere (favicon, sidebar and sign-in fallback, connector, installers). The horizontal logo heads the README.
- **Files stay where they are:** the server's project folders are the only ones the app replicates (to devices that Receive them), and the server is their source of truth. A device root (a machine's folder added as a project folder) is only indexed; sharing it between workstations is the company's job (SMB, a cloud drive). Open in slicer and Open folder are removed.
- **No locks:** conflict copies and versions are the safety net, and each file shows who saved it last. Versions are kept on the server, and for a device root only for uploads through the app, on that machine.
- **Upload:** a user who can edit uploads a file back; if it changed since they got it, the upload becomes a conflict copy.
- **Public address:** one saved address used for links in alerts (email and ntfy). The server never reads it from a request: `Host` can be forged.
- **Download:** anyone who can see a project can download its files, folders and the full project folder, viewers included. There's no separate permission: read access already means download, and the 3D view needs the same bytes, so a download right couldn't be enforced. It works from any machine, phones included, wherever the files are: the hub pulls a device root's files from its connector, whoever's device it is, as long as that device is online. Download sits in the files section, not the page header.

## Phase 37 - Clear waiting and tags

### [x] Step 1 - Small loader
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- No spinner exists today; buttons only go disabled. Add a `busy` prop to `Button.tsx`: it sets `disabled` and `aria-busy` and shows lucide `LoaderCircle` with `animate-spin`. No new dependency.
- The spinner appears after about 1 s through a CSS delay, so fast actions don't flicker. It spins slower under `motion-reduce`.
- `FormDialog`'s `busy` passes through, so form dialogs get it automatically.
- Use it only on actions that can take over a second: Sync now (`PolicyRow`), check updates, slicer install start and remove (`ManagedSlicer`, `WorkerSlicer`), backup and restore, export, import apply, empty trash, change root, connector restart. Don't convert every `isPending`.
- The slicer `<progress>` bar stays: exact while downloading, indeterminate in the other phases.

**Done when:** those actions show the spinner when slow and nothing when fast; a screen reader gets the busy state; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 1 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 2 - Full-screen overlay for restart and update
**Model:** Opus · **Effort:** Medium
**Scope:**
- Replace `ServerBanner` (`AppShell.tsx`) with an overlay that blocks the page, built on the same base as the existing dialogs. Esc doesn't close it.
- Extend `ServerState` (`lib/serverState.ts`) with `{ kind: "updating", phase }`. `useRunUpdate` (`lib/updates.ts`) sets it and the overlay shows the existing phase text. Blocking navigation keeps `AboutSection` mounted, so its "went back" and error messages still show once the overlay closes.
- Restart: a spinner and the existing text; on timeout, the existing message and link. Update's `slow` phase: its message and a Close button. Stop: the stopped message, no spinner.
- **Possible bug to check first:** the restart poll in `ServerSection.tsx` reloads on the first answer, and `no-cors` can't read the status. It may reload while the old process is still up, or on a Vite proxy error. If confirmed, wait until the server has been seen down, as `useRunUpdate` does.

**Done when:** restart and update block the page and reload by themselves; a failed update returns to About with its message; e2e with `page.route` on the health and restart calls; browser check in both themes and at phone width; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 2 of the 5.6.0 plan in PLAN.md. Use frontend-design for the overlay.
```

### [x] Step 3 - Tags setting
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Add `tagsEnabled` to `schemas/preferences.ts`, default `true`, following `hubEnabled`. Add it to the keys in `lib/auth.ts`, in the same permission group as the General section's other preferences, and update the defaults in `app.test.ts`.
- Add a `Switch` in the General section (`SettingsPage.tsx`). Its hint says hiding keeps your tags and turning it back on restores them.
- Add `useTagsEnabled()` to `lib/tags.ts`. `useTags` and `useTaggings` get `enabled: on`, so no requests go out while off.
- `TagPicker`, `TagList` and `TagFilter` return null when off, which covers forms and filters in one place.
- Add `useTagColumn(type)`, returning zero or one column, to replace the 5 copies (printers, accessories, spools, prints, projects).
- Hide the labelled rows on `PrintDetailPage` and `SpoolDetailPage`, and the filter on `StatsPage`.
- **Edge case:** a saved `tagId` in the URL or stats state is ignored when off, or lists stay filtered with no visible reason (`ProjectsPage`, `StatsPage`, `widgets/period.ts`).
- **Project form gap:** `ProjectFormPage` has no tag picker, so projects can't get tags from the UI. Add `useTagEditor("project", id)`, `TagPicker` and `persist`, as the other forms do.

**Done when:** e2e: off hides the column, picker and detail row, and a `?tagId=` link shows all rows; on brings the tags back; a project can get a tag from its form; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3 of the 5.6.0 plan in PLAN.md.
```

## Phase 38 - Accounts and brand

### [x] Step 4 - Users | Roles page
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- New `/users` page with Users and Roles tabs (the `Tabs` component from 5.5.0 Step 3). `UsersSection` and `RolesSection` move there from `SettingsPage.tsx`.
- Edit routes move to `/users/$id`, `/users/roles/new` and `/users/roles/$id`, with `backTo` the new page. Old `/settings/users/...`, `/settings/roles/...` and `/settings#users` links redirect.
- Sidebar: **Users | Roles** right before Settings, with `users.manage`. Also in the mobile More sheet.
- `docs/users.md`.

**Done when:** Settings has no Users or Roles section; old links land on the new page; a user without `users.manage` doesn't see it; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 4 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 5 - User accounts switch
**Model:** Opus · **Effort:** Medium
**Scope:**
- `accountsEnabled` in `schemas/preferences.ts`, default `true`, admin only. Off: `authGuard` (`lib/auth.ts`) takes the no-users path, the same as `hasUsers(db)` false, and `useMe`/`useRights` behave as with no users. Users, roles and sessions stay in the database.
- Can't turn it off while the hub is on (409 `hub_needs_users`, as `routes/preferences.ts` does today); `HubSwitch` stays disabled while it's off, with its hint.
- The switch sits in Settings → General. Turning it off asks for confirmation; on a network bind without `APP_PASSWORD` the dialog says only this PC will reach the app.
- Turning it back on needs the existing admin password: the next request goes to `/login`.
- Users | Roles leaves the sidebar while off.
- `docs/users.md`, `docs/configuration.md`.

**Done when:** a test covers the guard both ways and the hub conflict both ways; off and on keeps users and roles; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 5 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 6 - Logo and icons
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Copy the brand files from `C:\Users\emanu\OneDrive\Work\3d_Maker_Suite\brand\` into `docs/brand/`: the colour, black and white icons and the horizontal logos. The colour icon also goes to `apps/web/public/icon.svg`.
- Web: `index.html` uses `/icon.svg` as the favicon (an uploaded favicon still wins, `lib/branding.ts`). The colour icon replaces the lucide `Printer` fallback in `Brand` (`AppShell.tsx`) and on the sign-in and setup pages (`AuthPages.tsx`). The connector's slim page uses it when the hub has no branding.
- Installers: make `icon.ico` (16-256 px), `icon.icns` and a 512 px `icon.png` from the SVG once and commit them in `packaging/`, with how they were made in a comment (no new dependency). `setup.iss`: `SetupIconFile`, `UninstallDisplayIcon` and the shortcuts' `IconFilename`. `build.mjs`: `CFBundleIconFile` in the mac `Info.plist`. `install.sh`: `Icon=` in the `.desktop` file. Same for the connector's installers.
- README: the horizontal colour logo on top (`docs/brand/`), in place of the plain title. GitHub has no logo setting for a repo: add to the summary that the social preview (Settings → Social preview, a 1280×640 PNG) is uploaded by hand.

**Done when:** the favicon, sidebar, sign-in page, connector page, the Windows setup and shortcuts, the mac app and the Linux menu show the logo; an uploaded logo still wins in the app; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 6 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 7 - Docs, push & v5.6.0-alpha.1
**Model:** Sonnet · **Effort:** Low
**Scope:**
- Docs for the tags setting, the accounts switch and Users | Roles. CHANGELOG, version `5.6.0-alpha.1`, `pnpm version:check`.
- Commit on `dev`, push, tag `v5.6.0-alpha.1` on `dev`. Check the run, the release, and the icon on the built setup `.exe`.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 7 of the 5.6.0 plan in PLAN.md. Push dev, push the tag and confirm the pre-release.
```

## Phase 39 - Mobile bar and links

### [x] Step 8 - Projects in the bottom bar
**Model:** Haiku · **Effort:** Low
**Scope:**
- In `shell/nav.ts`, move `primary: true` from Printers to Projects. Printers moves to the More sheet. The sidebar doesn't change.

**Done when:** at phone width the bar shows Dashboard, Filament, Projects, Prints and More, and More reaches Printers; an e2e checks both; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 9 - Public address
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Add `publicUrl` (http or https only, no trailing slash) to the saved config next to host and port, and `APP_PUBLIC_URL`, which wins and shows as fixed, as `hostSource` does. No restart needed: read it each time alerts are sent.
- Add `detected`, the server's non-internal IPv4 addresses, to the config response. Empty in Docker (`APP_INSTALL=docker`), where they are container addresses.
- Replace `baseUrl` in `app.ts` with one small function, in this order:
  1. Public address, if set.
  2. A specific `HOST`: `http://host:port`.
  3. Wildcard `HOST`: the first detected IP (`ponytail:` naive with several network adapters; the Public address overrides it). In Docker: no link.
  4. Loopback `HOST`: no link if `APP_ALLOWED_HOSTS` is set (a reverse proxy), else `127.0.0.1`.
- Settings → Server gets a **Public address** picker: **Automatic**, **Internal IP** (the detected list, using the server's port) or **Domain or external IP** (typed, with its scheme). "Use this address" fills the typed field from `location.origin`. In Docker the Internal IP option is a typed field too. The mode comes from the saved value; only the URL is stored.
- Test notifications carry the link too (`routes/alerts.ts`, `alerts/channels.ts`), so **Send test** shows the real address.
- `docs/configuration.md`: the picker, `APP_PUBLIC_URL`, and the fallbacks.

**Done when:** a test covers each row of the order above; email and ntfy links use the saved address without a restart; a non-http(s) value is refused; e2e; browser check at phone width in both themes; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 9 of the 5.6.0 plan in PLAN.md. Use frontend-design for the picker.
```

### [x] Step 10 - Test the address
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A route under the server config routes, with their permission: the server calls `<url>/api/health` and compares `startedAt` with its own `STARTED_AT`, which proves it reached this server. 5 s timeout, no redirects followed, and only a result code comes back, never the response body.
- Results: `ok`, `notFound` (DNS), `refused`, `certificate`, `timeout`, `otherServer` (it answered, but isn't this server, including a redirect) and `hostNotAllowed` (403 `forbidden_host`; tell the user to add it to `APP_ALLOWED_HOSTS`).
- Picker: **Test** (with the `busy` prop from Step 1), one line with the result, and **Open address** (a new tab, to check from this device). **Save** stays allowed after a failed test, with a warning: the test runs from the server, and a home router often can't reach its own external IP from inside, so a failure can be false.
- No external IP lookup: it would need a third-party service (ADR-0014). The user types it.
- `docs/configuration.md`: what the test proves and what it can't (it doesn't prove a phone on mobile data can reach it).

**Done when:** a test covers each result against a local server; a failed test warns but still saves; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 10 of the 5.6.0 plan in PLAN.md.
```

## Phase 40 - Files stay where they are

Replaces the earlier Open and copy steps (decided on 2026-11-13). The server is the only machine that replicates files: its project folders go to the devices that Receive them. A device root is only indexed, and sharing it between workstations is the company's job (an SMB share, a cloud drive or anything else). No locks: conflict copies and versions are the safety net.

### [x] Step 11 - Remove Open in slicer and Open folder
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Web: the Open and Open folder buttons (page header and file rows), their dialogs and the slicer choice for Open. `useConnectorId` and the connector's `/api/whoami` stay: the machine page's link to its local page uses them.
- Server: `/:id/open`, the open hub events and "Open adds a pick".
- Connector: the `open` and `open.folder` handlers and the slicer launch. Slicer discovery stays (the catalog Sources use it).
- `docs/hub.md` (remove the Open section), `docs/projects.md`, ADR-0014: add an amendment.

**Done when:** no Open or Open folder anywhere in the UI, the API or the connector; the catalog still lists each machine's slicers; tests, lint and `pnpm i18n:check` pass (no unused keys left).
**Prompt:**
```
Do Step 11 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 11b - Remove what Open left behind
**Model:** Sonnet · **Effort:** Medium
**Scope:** Step 11 removed Open itself. These were found by searching for readers; each has none left except the ones named. Check again before deleting.
- **`openInSlicer` capability:** gone from `CAPABILITIES` and `ACTIONS` (`enums.ts`), the bambu and orca adapters, `capabilities.ts` (`slicerApp && source`), the "Open projects in the slicer" policy row (`PolicyRow`, `integrationLabels`, `integrations.json`), `IntegrationCard` (`can` = `slice` only) and the tests and e2e that name it. **Keep `slicerPath`:** slicing, `deviceCatalog` and the worker slicer read it. **Careful:** `hubDevice.ts` decides which adapters to discover on a device with `a.capabilities.includes("openInSlicer")`; it must become `a.desktop`, or the catalog Sources lose every slicer.
- A Drizzle migration deletes the `sync_policies` rows with `type = 'openInSlicer'` (the column has no CHECK on it). Never edit an applied migration.
- **Default slicer on a machine:** the `DefaultSlicer` block on the machine page, `defaultSlicer` in `connectorSettingsPatchSchema`, `connectorSettingsSchema` and the connector's settings handler, `defaultSlicer` in `state.ts`, the `default` flag in `deviceSlicerSchema` and in the connector's slicer report, the server's `PUT /devices/:id/settings` `defaultSlicer` branch (and its `device_outdated` check), the `hub:machine.defaultSlicer*` and `askEachTime` keys. Its only reader is that block. This is a different thing from `defaultSlicerId` (the server's default for slicing): **keep that.**
- **`machine.slicers` right:** it only guarded the default slicer. Remove it from the role schema, defaults, `RightsEditor`, `machineGuard`'s section list and `docs/users.md` ("four switches" becomes three). Check how stored rights are read first: a migration only if a removed key makes stored rights fail to parse.
- **Connector `Found.cmd` and `Found.args`** (the launch command, e.g. `open -a` on macOS) in `packages/host/src/findSlicers.ts`: only Open used them; slicing uses `cli`. Remove them and their test expectations.
- **`fromThisPc`** in `lib/auth.ts` and its test in `access.test.ts`: no caller left. `isLoopbackIp` stays if something else uses it (check).
- **Leave for Step 12:** `opened`, `handoffMs`, `alive` and the pid check in the connector's `sync.ts` (lock release on slicer exit). **Stay:** `openFolder` in `packages/host` (the connector's local page uses it), `useConnectorId` and `X-Connector-Port` (the machine page's link to the local page), `slicerPath`, `defaultSlicerId`.
- Docs: `docs/open-in-slicer.md` (the "Open projects in the slicer" wording, if any is left), `docs/hub.md` (default slicer in the machine page list, the table row and "The port, start at login, default slicer, Restart and Stop need the connector online"), `docs/users.md`, the ADR-0014 note that says these are still in place, `README.md` if it names them.

**Done when:** a search finds no `openInSlicer`, `defaultSlicer` (not `defaultSlicerId`), `machine.slicers`, `fromThisPc` or `Found.cmd` left in code or docs, other than migrations, ADR history and CHANGELOG; the catalog Sources still list every machine's slicers; an upgraded DB with an `openInSlicer` row starts clean; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 11b of the 5.6.0 plan in PLAN.md.
```

### [x] Step 12 - Remove locks, add "Last saved by"
**Model:** Opus · **Effort:** Medium
**Scope:**
- Remove the **Check-out locks** setting (`hubLockModeSchema`), check-out on the first save, read-only from a lock on devices, release on slicer exit, the idle-release job, **Done editing** (project page and the connector's local page), force-unlock and "Being edited by".
- A new Drizzle migration drops the lock data. Upgrading clears existing locks, and files read-only only because of a lock become writable on the devices.
- Read-only stays where it is a right: Read picks and download-only files.
- Each file row shows **Last saved by `<user>` on `<device>`, `<time ago>`**, information only. Hub root: from the last save that reached the hub (device sync or web upload). Device root: the device's user and the device, from the last scan that saw the change. Hidden when unknown.
- `docs/hub.md` (replace Locks with a short section on conflicts and the label), ADR-0014 amendment, CHANGELOG note that locks were removed.

**Done when:** connector and server tests: two devices saving the same file give a conflict copy, no read-only from locks, a migrated DB with locks starts clean; e2e for the label on a hub root and a device root; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 12 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 13 - Download files, folders and the full project
**Model:** Opus · **Effort:** Medium
**Scope:**
- One route, `GET /:id/files/download?path=`, for anyone who can see the project (else 404, as elsewhere; no `canEdit` check). A file comes back as an attachment, a folder as a zip, and an empty `path` as the full project folder, with the folder's name.
- Don't reuse `/:id/file` for this: it only serves what the scanner listed, while hub root rows show the real folder, so a file beyond `filesDepth` or the scan cap would give a 404.
- What goes in: on a hub root, the real folder through `projectPath`'s guard, without hidden files or links, like the list. On a device root, the last scan's files under that path (`meta.files`, no shortcuts), since only those can be pulled (`deviceFiles.ts`). Say so in the docs: files the scan leaves out aren't included.
- Zips stream with `yazl`, stored uncompressed since 3MF is already a zip. A device root's files are pulled through the existing cache, one at a time. A failure before the first byte is a normal error; later, the connection is cut so the browser reports a failed download, not a broken zip.
- `ProjectFiles` rows: a Download icon button on files and folders, outside `Write`. The files section gets **Download full project folder**, outside `Write` too. No button in the page header.
- `DeviceFileList`: the same buttons. It's flat today, so group it by folder from the listed paths. While the device is offline it says the files can be downloaded once the device is back, instead of showing nothing.
- A downloaded file carries its hash (`ETag`) for the upload check in Step 14.
- `docs/projects.md`, `docs/hub.md` (the device must be online), `docs/users.md`.

**Done when:** server tests cover a file beyond `filesDepth`, a zip's entries, the full project, a path outside the project, a viewer (allowed), a user who can't see the project (404), another user's device root and an offline device; e2e as a viewer on a hub root and a device root, at phone width too; no download button in the header; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 13 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 14 - Upload with a conflict check, device root versions **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- Upload sends the hash of the file it replaces, as the page listed it (`baseHash`). No `baseHash` for a new file.
- **Hub root:** unchanged since `baseHash`: the file is replaced, and the old content becomes a version when versions are on (today only device saves keep one). Changed: the upload is kept as `<name> (conflict <user> <date>).<ext>` and the Sync conflict alert fires.
- **Device root:** the hub hands the file to the owning connector, which writes inside its root (`baseOf`/`inRoot`: no `..`, no link out of the root) through a temp file and a rename. Before replacing, the connector moves the old file into its versions folder in its **data folder**, never in the root (a shared folder would carry it to everyone). Hash on disk differs from `baseHash`: a conflict copy beside the file. Device offline: refused with a clear message.
- Device root versions come only from uploads through the app. The connector keeps the newest N (the same **Keep earlier versions** setting as the server) and reports them with the index; the project page lists them like a hub root's, and downloading one pulls it through the cache (device online).
- Rights: edit on the project, plus `editOtherDevices` for another user's device root. Check whether upload into device roots exists already (ADR-0014 lists only create folder and trash on the connector).
- To decide in the plan: the versions folder's layout on the connector, and the hub event's shape for a write.
- `docs/projects.md`, `docs/hub.md`: device root versions cover app uploads only; saves from a slicer, an SMB share or a cloud drive need the storage's own history (Step 15).

**Done when:** connector tests cover a write, a `..` path, a link out of the root, a conflict and version pruning; server tests cover a hub root conflict, a hub root version from an upload, another user's device root without `editOtherDevices` and an offline device; e2e for an upload and a conflict; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Plan Step 14 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 15 - Shared folders as device roots, ADR and docs
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Connector: a full rescan of each device root at start and on a timer, as a safety net, because change events get lost on SMB, NFS and cloud folders. Only changed files (size and mtime, then hash) are read again.
- `docs/hub.md`, a section **Indexing a shared folder**: point one connector at the SMB share or the synced cloud folder; keep cloud files on the device (placeholders make the scan download everything); index each shared folder from **one** connector only, or the hub shows the same projects twice; changes made outside the app are credited to the indexing device's user.
- Recommend the storage's own history for device roots: NAS snapshots, Windows Previous versions, the cloud's version history. The app keeps versions for server folders, and for device roots only for uploads.
- ADR-0014 amendment (or a new ADR): the server is the only machine that replicates, device roots are index-only, no locks, where versions are kept.
- `docs/projects.md` and `docs/users.md` match.

**Done when:** a connector test: a file changed without a watcher event shows up after a rescan; docs and ADR reviewed; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 15 of the 5.6.0 plan in PLAN.md.
```

### [x] Step 15b - Rescan schedule per project folder
**Model:** Opus · **Effort:** Medium
**Scope:**
- Each root gets a **Rescan** setting on its page: on/off, then catalog sync's frequency and time (on, every hour by default; one migration, a JSON column on `roots`).
- The hub keeps every schedule on its minute tick. A hub root: a quick pass that reads again only folders whose `folderDigest` changed, and scans new ones. A device root: the live event `roots.rescan` while online; the connector's fixed timer from Step 15 goes.
- Docs (`projects.md` Rescan, `hub.md`, ADR-0014).

**Done when:** a quick pass reads only changed and new folders of its own root; the tick runs due roots only, and retries an offline device on the next tick; the connector re-indexes on `roots.rescan`; the setting saves from the page; tests, lint and `pnpm i18n:check` pass.

### [x] Step 15c - Prints columns, releases link, device page header, device scan progress, usage corrections
**Model:** Opus · **Effort:** Medium
**Scope:**
- **Prints table:** the print name (`title`) becomes the first column and project comes second (`apps/web/src/pages/prints/PrintsPage.tsx`, `projectColumn` and `title`). Hiding the project column on a project page still works.
- **Releases link:** next to the hub switch (`HubSwitch`, `apps/web/src/pages/settings/ServerSection.tsx`), a link to the latest GitHub release, `${REPO_URL}/releases/latest` (`REPO_URL` from `packages/core/src/links.ts`). It opens in a new tab and its text is an i18n key.
- **Hub device page header** (`MachinePage`, `apps/web/src/pages/hub/MachinePage.tsx`):
  - Remove the byline under the name (`hub:machine.byline`: user · OS · connector version) and its key.
  - The online/offline pill moves from the header's actions to right next to the machine name (check that `PageHeader`'s `title` takes a node, or add a slot for it).
  - Remove the **Actions** card (`Actions`, `hub:machine.actions`). Its buttons (Restart, Stop, Revoke) go top right in the header's `actions`, the way `ServerActions` sits on the Server settings page (`SettingsPage.tsx`). Rights, offline disabling, the confirm dialogs and the status/error messages stay as they are.
- **Device root scan progress:** adding a project folder on a connector starts the device's sync, but the Projects page shows no bar. The cause: `ScanPanel` reads `scanner.status()`, and only `pass()` over hub roots sets it. `deviceIndex` / `deviceFolderScanned` (`apps/server/src/projects/scanner.ts`, called from `routes/hubDevice.ts`) never touch it, and `useScan` (`apps/web/src/lib/projects.ts`) stops polling once it sees idle. The fix:
  - The scanner tracks progress per device root. The root is discovering from `roots.changed` / `roots.rescan` until `deviceIndex` arrives. After that, `total` = the `want` count from the index and `done` grows with each `deviceFolderScanned`. Progress is dropped when the device goes offline.
  - `status()` adds the device roots to the hub pass: running while any root is running, with the totals added up.
  - Adding or changing a root (and pressing Scan) invalidates the scan query, so the bar appears without a reload.
- **Usage corrections for printers and accessories** (like a spool's correction):
  - One migration adds a `usage_corrections` table: `printerId` or `accessoryId` (exactly one), `deltaSec`, `deltaPrints`, `note`, `createdAt`. The existing `printers.runtimeOffsetSec` / `printsOffset` move into it as one starting row per printer, then the columns are dropped. `usageOf` / `printerUsageColumns` / `accessoryUsageOf` / `accessoryUsageColumns` (`apps/server/src/lib/maintenance.ts`) add the sum of the corrections. The seed and the tests that set offsets use the table.
  - The user types the **real total** of hours and prints, plus an optional note. The server stores the difference from the current total. Zod schema in `packages/core/src/schemas`. `POST /printers/:id/usage` and `/accessories/:id/usage`, plus `GET .../usage/history`.
  - UI: a **Correct usage** dialog on the printer and accessory detail pages, with the history list, built like `AdjustDialog.tsx` (filament). The runtime and maintenance due dates update after a save.
  - Maintenance task snapshots keep their values. Due dates use the corrected usage.
  - Docs: the printers/maintenance user doc gets one paragraph on correcting usage.

**Done when:** print name is the first column in the prints table; the releases link opens the latest release; the device page has no byline or Actions card, its buttons are top right and the pill sits next to the name; adding a device root on an online connector shows the bar on the Projects page and it reaches 100%; server tests cover device root progress (index → folders → idle, device offline) and a usage correction for a printer and an accessory (the total matches the typed value, maintenance due uses it, the offsets migrate); tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 15c of the 5.6.0 plan in PLAN.md. Use frontend-design for the Correct usage dialog.
```

## Phase 41 - Release

### [x] Step 16 - Real test, docs, push & v5.6.0-alpha.4
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- CHANGELOG, version `5.6.0-alpha.2`, `pnpm version:check`. Commit on `dev`, push, tag `v5.6.0-alpha.2` on `dev`. Check the run and the release.
- On the real VPS, updated to the alpha, with a workstation connector on it:
  - Pick the domain as Public address and test it. Try a wrong name too. Send test by email and ntfy: the link opens the app on a phone.
  - No Open or Open folder anywhere. Two workstations receiving the same server folder save the same file: a conflict copy and the alert; the row shows who saved last.
  - Upload a changed file to a server folder (a new version) and to a device root (the old one kept as a version on that machine). Upload over a file someone changed meanwhile: a conflict copy.
  - A device root on an SMB share or a cloud folder: a change made from another PC shows up after the rescan.
  - On a phone, as a viewer: download a file, a folder and the full project folder of a device root project on someone else's workstation, then the same with that workstation offline (a clear message, no download).
- A NAS or Docker install: no link until an address is picked, then the typed LAN IP works.
- A single PC: accounts off and on again; the hub switch blocked while off.
- Install the Windows setup and the connector: the logo on the setup, the shortcuts and the uninstall entry.
- Fix anything found.

**Manual scenarios: untested** (no VPS, NAS, phone or Windows install available). Only the release part was done: alpha.2 was tagged, its CI e2e failed on two stale tests, fixed and released as alpha.3; alpha.4 fixes a tags request race that CI caught. Re-run the scenarios above before the stable 5.6.0.

**Done when:** every scenario worked; the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 16 of the 5.6.0 plan in PLAN.md. Push dev, push the tag and confirm the pre-release. Then guide me through each scenario and fix what we find.
```

### [x] Step 17 - Docs, push & v5.6.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- Check the docs against what shipped, `pnpm screenshots`, CHANGELOG (everything since 5.5.0), version `5.6.0`, `pnpm version:check`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v5.6.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; updating 5.5.0 to 5.6.0 keeps all data.
**Prompt:**
```
Do Step 17 of the 5.6.0 plan in PLAN.md. Only document what changed since 5.5.0.
Then fast-forward main to dev, push, push the v5.6.0 tag and confirm the release.
```

## Out of scope for 5.6.0 (later plans)
- Other open tabs don't see the overlay; they only see failed requests.
- Tag management (rename, delete).
- Per-user tag visibility: the setting applies to the whole install.
- A login-free mode with the hub on: the hub needs accounts.
- Open in slicer and Open folder (removed on 2026-11-13): files reach a workstation through Receive, a company share or a download.
- Replicating device roots or sharing files between workstations: the company's share or cloud does it.
- Versions of device root files changed outside the app (a shadow copy would double the disk): the storage's own history covers it.
- Locks, and merging two edits of a 3MF.
- Checking the address from outside the network: it would need a third-party service.
- Downloading several picked files as one zip.
- A separate download permission: anyone who can see a project can download it.
- Downloading from an offline device: its files are only on that machine.

---

# Plan 6.0.0 - Every printer

Major release, agreed on 2026-10-27. Starts after the 5.6.0 release. Adapter steps add tests against recorded payloads (fixtures), never a live printer in CI.

Design: ADR-0015. Prints are recorded automatically from the most used printer systems, the dashboard shows live status, and spool usage follows:
- a new `PrinterStatusSource` capability and one **job tracker** in core turn status snapshots into prints;
- grams come from the printer, the job file's header, the project plate's slice, or the review queue;
- the spool comes from the printer, the **loaded spool per slot**, or the review queue;
- a hub reaches LAN printers through the connector (ADR-0014).

Wave 1: Moonraker, Bambu LAN, PrusaLink, OctoPrint, plus Spoolman two-way.

Steps marked **(or Fable)** are the ones where a stronger model pays off: the design, the tracker's state logic, protocols and double-charge safety. Use Fable there while credits last, else the model listed first.

## Phase 42 - Foundations

Design:
- Snapshot: state, job file, progress, ETA, layer, temperatures, slots (material, colour, RFID or spool id). In memory only, pushed over SSE.
- New alert kinds join the kind catalog (5.1.0, ADR-0016) with their permission: `print_finished`, `print_failed` and `printer_offline` (Step 3b), `filament_review` (Step 6).
- The job tracker emits an `ExternalPrint`; the existing upsert and dedupe write it. History sources backfill.
- **A print recorded automatically is written when it ends, never held back** (PrusaLink and OctoPrint keep no history to offer it again). What is still open waits in **Filament to review**. Bambu Cloud's automatic sync follows the same rule from Step 6; Review and import by hand stays.
- Which spool, the first that answers: the printer's own spool id or RFID → the slot's loaded spool → a sure material + colour match (today's `matchPrint`) → Filament to review.
- Review policy `never` · `unmatched` · `always` (in the UI: Never · When unsure · Always): global → source → printer, most specific wins. Unsure = no spool, a guess among several, a loaded spool that contradicts what the printer reported, or estimated grams.
- No printer control.

### [x] Step 1 - Printer spikes and ADR-0015  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:** The five spikes listed in `docs/adr/0015-multi-brand-print-tracking.md`:
- real payloads from Moonraker, PrusaLink, Bambu LAN (what needs Developer mode, and whether status can be read while the printer stays on the cloud) and OctoPrint, saved as fixtures
- slicer totals in job file headers (OrcaSlicer, PrusaSlicer, Bambu Studio)
- the dedupe tolerance between Bambu Cloud and Bambu LAN
- discovery (mDNS, SSDP): in 6.0.0 or later
- a connector relaying a LAN printer to a VPS hub
- which printers report the grams really used when a print is cancelled or fails

Also decide the integration kind of a printer added by host or IP: `local` is a slicer folder on the server today (`INTEGRATION_KINDS`).

Record the evidence in the ADR, adjust the decisions it changes, and set the status to Accepted.
**Done when:** every spike has evidence and fixtures are committed; the ADR is approved.
**Prompt:**
```
Do Step 1 of the 6.0.0 plan in PLAN.md. Report each spike with evidence before changing the ADR.
```

### [x] Step 2 - Printer status capability and job tracker  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- `PrinterStatusSource` in `packages/core/src/integrations`, the snapshot zod schema, a `printerStatus` capability, `docs/architecture.md`.
- The job tracker in core: pure, state in and prints out. Covers a print first seen half-way (recorded with an estimated duration, its slots unsure), a restart during a print, cancel and failure. It keeps a job's file and ids from its first snapshots (the one that ends a job often has neither), and two end events for one job (OctoPrint's cancel) are one print.
- `externalPrintSchema` gains, per slot, the spool the printer named (RFID or the source's spool id) and whether its grams are estimated.
- Matching sources of one printer by serial, and deduping prints by the other source's print id when the printer names it (Bambu LAN carries the cloud's task id), else by start time within 60 seconds (ADR-0015).
- Integration kind `host` in `INTEGRATION_KINDS` (an address and a key). The checks that read "not `cloud`" as "a slicer install" (about 20, server and web) go through one helper, so a `host` source is enabled, synced and listed on the Sources tabs as an account is. i18n for the kind and its location.
- The mock adapter gets a status source for dev and e2e.

**Done when:** the tracker turns every fixture sequence into the expected prints; tests pass.
**Prompt:**
```
Do Step 2 of the 6.0.0 plan in PLAN.md. Show me the snapshot schema and the tracker's states first.
```

### [x] Step 3 - Live status on the dashboard
**Model:** Opus · **Effort:** Medium
**Scope:**
- Server: a runner per enabled status source (poll faster while printing, slower when idle), the in-memory store, the tracker wired to the existing print import. A print is written when it ends: its project is linked by title (`linkPrints`) or left empty, and a slot without a sure spool waits in Filament to review.
- `GET /api/printers/status/events` (SSE, permissions per ADR-0012) and a snapshot endpoint.
- Web: a printer card on the dashboard and printer page: state, progress, ETA, temperatures, slots, offline. i18n `printers:status.*`, keyboard and screen reader friendly, both themes.

**Done when:** the mock printer's prints show live and land as prints when they end; e2e spec passes.
**Prompt:**
```
Do Step 3 of the 6.0.0 plan in PLAN.md. Use frontend-design for the printer card.
```

### [x] Step 3b - Printer event alerts
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `print_finished` (success) and `print_failed` (error): event kinds, one per print, raised by the tracker, linking to the print. A cancelled print raises none, and neither does a print that came in by history backfill. Permission: `prints` read.
- `printer_offline` (warning): a condition kind, raised when a printer stops answering **during a print** for longer than a threshold, resolved when it answers again. A printer that is off while idle raises nothing. Permission: `printers` read.
- The kind catalog, role defaults and per-user delivery as ADR-0016; i18n; `docs/alerts.md`.

**Done when:** the mock printer's finished print raises `print_finished` once and a failed one `print_failed`; a cancelled and a backfilled print raise none; `printer_offline` raises during a print and resolves; a user without the permission sees none; tests and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3b of the 6.0.0 plan in PLAN.md.
```

### [x] Step 4 - Grams from the job file and the project plate
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- When the printer doesn't report grams: read the slicer totals from the job file (the formats in `packages/3mf/fixtures/job-headers`: OrcaSlicer and PrusaSlicer write them at the end of the G-code, a `.bgcode` in its Printer metadata block, Bambu Studio in the 3MF's `slice_info.config` with the slot), else use the slice result of the project plate the print matched, else leave the slot for review.
- A cancelled or failed print whose printer doesn't report the grams really used (all but Moonraker, ADR-0015): the file's or the plate's total × the share of the material it reached, marked estimated. The share is the layer reached over the layer count when the printer's percent counts time (Bambu: 40% shown when 16% was extruded); the percent only where nothing better exists.
- Migration: a usage keeps where its grams came from (`printer` · `file` · `plate`) and whether they are estimated. The print shows both.

**Done when:** each fallback has a test with a real file from the fixtures; a print cancelled on layer 6 of 45 while its printer said 40% gets 6/45 of the file's grams, marked estimated; tests pass.
**Prompt:**
```
Do Step 4 of the 6.0.0 plan in PLAN.md. Back up the DB before editing schema.ts.
```

### [x] Step 5 - Loaded spool per printer slot  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Migration: the spool loaded in each printer slot (or toolhead).
- Printer page: set, change and clear the loaded spool per slot; the spool page shows where it is loaded.
- New prints charge the loaded spool when the printer can't say which spool it used. The order: the printer's own spool id or RFID (Spoolman's active spool too), the loaded spool, then today's material + colour match (`matchPrint`).
- A loaded spool whose material differs from what the printer reported for the slot isn't sure: nothing is charged and the slot waits in Filament to review.

**Done when:** a print on a printer with a loaded spool charges it without review; a loaded PLA spool on a slot the printer reports as PETG waits for review; tests and e2e pass.
**Prompt:**
```
Do Step 5 of the 6.0.0 plan in PLAN.md. Back up the DB before editing schema.ts.
```

### [x] Step 6 - Review policy: server  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- Migration: `print_filament_usages.suggestedSpoolId` (nullable; a deleted spool clears it), `sync_policies.reviewPolicy` and `printers.reviewPolicy` (null = follow the level above), the global `printReview` preference (default `unmatched`).
- Core, pure: the level that applies (`printer ?? source ?? global`) and what happens to a slot under it:

  | Slot | `never` | `unmatched` | `always` |
  |---|---|---|---|
  | Sure spool, real grams | charged | charged | waits, spool suggested |
  | Sure spool, estimated grams | charged | waits, spool suggested | waits, spool suggested |
  | A guess among several, or a loaded spool that contradicts the printer | not tracked (`dismissed`) | waits, guess suggested | waits, guess suggested |
  | No spool | not tracked (`dismissed`) | waits | waits |

  A suggestion charges nothing until a person accepts it; picking another spool charges only that one.
- Every automatic source follows it, Bambu Cloud too: an automatic prints run records every new print instead of holding it back for a spool or a project. Its project is linked by title (`linkPrints`) or left empty. `sync_pending` no longer counts prints of automatic runs, and the cursor's "oldest print left" goes. Prints held when the update is installed come in with the next run. Review and import by hand doesn't change.
- `rematch()` follows the policy: under `always` it only refreshes the suggestion.
- Filament to review API: the row's suggestion and its estimated mark; assign takes corrected grams; a bulk "accept suggestions" (each row its own, through the single assign).
- Alert `filament_review`: a condition kind with the count of waiting slots, linking to the queue, resolved when it is empty. Permission: the one the queue's assign needs.
- Hand-logged prints, file imports and a confirmed Review and import are not touched by the policy.

**Done when:** the table above is a test, one case per cell; each level overrides the one above it; a Bambu Cloud automatic run records a print with no spool and no matching project, and its slot waits; under `always` no spool changes until the suggestion is accepted, and replacing a wrong one charges only the picked spool; the alert raises and resolves; tests pass.
**Prompt:**
```
Do Step 6 of the 6.0.0 plan in PLAN.md. Back up the DB before editing schema.ts.
Show me the policy × slot function and its tests first.
```

### [x] Step 6b - Review policy: settings and the queue
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Prints settings → General: the global level (Never · When unsure · Always). Prints settings → Sources: each line's Edit gets "Use the default" or a level. The printer form: the same. Each place shows the level in effect and where it comes from.
- Filament to review: a suggested spool is preselected with Accept; estimated grams carry a mark and can be corrected in the row; the bar gets "Accept suggestions".
- Prints list: a filter for prints with no project yet, if the project filter can't show them.
- i18n. `docs/bambu-cloud.md` and `docs/import.md`: automatic prints are recorded at once.

**Done when:** e2e at phone and desktop width: a printer's level beats the global one, a suggestion is accepted, estimated grams are corrected; `pnpm i18n:check` and tests pass.
**Prompt:**
```
Do Step 6b of the 6.0.0 plan in PLAN.md.
```

### [x] Step 7 - Docs, push & v6.0.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `docs/printers.md`: live status, how prints are recorded, grams and spools, the review policy, the printer alerts.
- CHANGELOG, version `6.0.0-alpha.1`. It names the change for Bambu Cloud users: automatic prints are no longer held back for review.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 7 of the 6.0.0 plan in PLAN.md. Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 43 - Adapters

Each adapter: a `host` package in `packages/adapters/<id>` (its Step 1 fixtures are already in `fixtures/` there), config and secrets schemas, status (and history where it exists), the recorded fixtures as tests, i18n names, a setup page in the docs. Added by host or IP. An adapter never logs a raw printer message.

### [x] Step 8 - Moonraker
**Model:** Opus · **Effort:** Medium
**Scope:** Status; history backfill (`server/history`); grams from the history job: the file's totals per tool, and the length really extruded for a cancelled or failed job (real grams, not estimated); the Spoolman spool a job names, which also marks the job as already reported to Spoolman by Moonraker (Step 12); layers from the file's metadata when the status has none; API key optional.
**Done when:** fixtures from Step 1 import as the expected prints, the cancelled one with 0.23 of 0.99 g; tests pass.
**Prompt:**
```
Do Step 8 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 9 - Bambu LAN
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- MQTT over TLS with the access code (new dependency `mqtt`, see ADR-0015); status from the push reports (a full one on `pushall`, then only what changed); AMS RFID → spool. Reading needs no Developer mode and works while the printer is on the cloud (A1, Step 1).
- Grams from the job's 3MF on the printer, over FTPS (`/cache/<gcode_file>`, the whole file, once per print); the slot of each filament from the start command's `ams_mapping`. A cancel is `FAILED` with `print_error` `0x0300400C`.
- Matched by serial with a Bambu Cloud integration of the same printer, which then only gives history; the cloud's task id on the LAN feed dedupes. **It also works alone**, with no Bambu Cloud integration and a printer that isn't on the cloud.
- The printer's broadcast (SSDP, `node:dgram`) finds it and follows it by serial when its IP changes; the host field stays for servers it doesn't reach.
- Setup docs: where the access code is, and that LAN Only and Developer mode aren't needed.
- Hands-on on the A1, not covered by Step 1: LAN Only mode on, and a print started over LAN.

**Done when:** a cloud + LAN printer records each print once; a printer with no cloud integration records its prints; the LAN Only check is done on the real printer; tests pass.
**Prompt:**
```
Do Step 9 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 10 - PrusaLink
**Model:** Sonnet · **Effort:** Medium
**Scope:** Status and job over the local API (digest auth); grams from the job file through its download link (the API sends no file metadata on the MK4, XL and MINI; a `.bgcode` has its totals in the first KB). Step 1 had no Prusa printer: the fixtures are payloads others published, so a real printer (a tester's) confirms the adapter before 6.0.0, and the docs say so until then.
**Done when:** fixtures import as the expected prints; tests pass; the check on a real printer is done or named as open in the CHANGELOG.
**Prompt:**
```
Do Step 10 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 11 - OctoPrint
**Model:** Sonnet · **Effort:** Medium
**Scope:** Status and job through the push socket (API key, Node's `WebSocket`): the REST job looks the same after a cancel as before a print. A cancel's `PrintCancelled` and `PrintFailed` are one cancelled print. Grams from the job file's totals, read with a ranged download (OctoPrint's own analysis has length and volume, no grams).
**Done when:** the fixture sequence imports as one finished and one cancelled print; tests pass.
**Prompt:**
```
Do Step 11 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 12 - Spoolman two-way  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- A Spoolman integration: import spools (the usual review and merge), read the active spool, write usage back after each print.
- A spool has no profile (ADR-0020): a Spoolman spool maps to brand, material, name, colour hex and colour name, and a write back finds or creates its Spoolman filament by those.
- Each write carries an idempotency key (print id + slot); retries and re-imports never charge twice.
- The app's own spool is always charged, with or without Spoolman. A job that Moonraker itself reported to Spoolman (the job names its Spoolman spool, Step 8) isn't written back; every other print is, also one from a Moonraker that doesn't report to Spoolman.

**Done when:** a print charges the Spoolman spool exactly once across retries and restarts; a Moonraker job that names its spool is charged in the app and not written back, one that doesn't is written back; without a Spoolman integration the app's spool is still charged; tests pass.
**Prompt:**
```
Do Step 12 of the 6.0.0 plan in PLAN.md. Show me how double charging is prevented first.
```

### [x] Step 12b - A spool linked to several libraries  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Why:** today a spool keeps one link (`spools.sourceSpool`), so one imported from Bambu Cloud's filament manager can't also be a Spoolman spool, and its prints are never written back. The docs tell users to import from one library only; a user-proof app shouldn't need that.
**Scope:**
- A spool has one link per library (Bambu Cloud, Spoolman, later ones): `sourceSpool` and `sourceLinkedAt` move to a links table (spool, library key, linked at), with a migration that moves today's links.
- The spool import matches and links by any of a spool's links. The same physical spool imported from a second library is suggested as the spool you have (as a hand-made one is today) and linked, never made twice.
- Spoolman write-back covers every spool with a Spoolman link, whichever library it came from first; one with no Spoolman link is still added there on its first print.
- One library sets a spool's remaining weight: the spools line's **Track usage**. Two lines tracking it on one spool get the same warning as prints and spools today (`doubleTracking`).
- The spool page lists each library it comes from; unlinking one keeps the others. A printer's named spool (`spoolId`), deletes (`deleted_sources`) and the write-back's link times work per link.

**Done when:** a spool imported from Bambu Cloud and linked to Spoolman is written back to Spoolman exactly once per print; re-importing from either library makes no second spool; the "one library for now" note in `docs/spoolman.md` is gone; tests pass.
**Prompt:**
```
Do Step 12b of the 6.0.0 plan in PLAN.md. Show me first how a spool from two libraries is matched and linked.
```

### [x] Step 13 - Docs, push & v6.0.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A setup page per adapter and Spoolman; the README support matrix (printer, what it provides).
- CHANGELOG, version `6.0.0-alpha.2`.
- Commit, push `dev`, tag on `dev`. Check the run and the pre-release.

**Done when:** tags pushed; workflow green; docs match the app.
**Prompt:**
```
Do Step 13 of the 6.0.0 plan in PLAN.md. Only document what changed since 6.0.0-alpha.1.
Then push dev, push the tag and confirm the pre-release is published.
```

## Phase 44 - Hub

### [x] Step 14 - Connector printer bridge  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- A new fixed connector operation: relay status and history for the printer hosts the hub assigns to that device. It never sends commands to a printer.
- Hub management: assign a printer integration to a device; the status runner reads it through the connector.
- Offline device: the printer shows offline; history backfills when it's back.
- The connector keeps the end of a job until the hub has it, not only the latest status: a print that ends while the hub is away isn't lost on a printer without history (PrusaLink, OctoPrint, Bambu LAN alone).

**Done when:** a VPS hub shows live status and records prints of a LAN printer through a connector; a print that ended while the hub was down is recorded when it is back; tests run a real connector against a test hub.
**Prompt:**
```
Do Step 14 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 14b - Spoolman through a connector  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- A hub on another network (a VPS) reaches a Spoolman on the LAN through a machine's connector, as Step 14's printers: assign the Spoolman integration to a machine (machine page → Printers or its own line, and **Reached from** in the add form).
- Spool import (`listSpools`) is a live request to the connector, read-only, like `printers.read`.
- Usage write-back (`writeUsage`, `createSpool`) goes through the connector with the same idempotency keys (`<printId>:<slot>`), so a retry never charges a spool twice. Writes that can't reach Spoolman while the machine is offline wait on the hub (`spool_usage_pushes`) and go when it is back; decide whether the connector also needs an outbox for them.
- These are the connector's first write operations on another system: amend ADR-0014's fixed list and ADR-0015 ("Spoolman, two-way") with exactly what it may write, and keep the connector refusing anything else.
- A Moonraker reached through the same machine keeps `chargedAtSource`: its jobs aren't written to Spoolman twice.

**Done when:** a VPS hub imports the spools of a LAN Spoolman through a connector and writes each print's usage back exactly once, also when the machine was offline when the print was recorded; tests run a real connector against a test hub with the fake Spoolman.
**Prompt:**
```
Do Step 14b of the 6.0.0 plan in PLAN.md.
```

## Phase 45 - Printer integrations

Agreed on 2026-11-17. A network source (`host` kind: Moonraker, PrusaLink, OctoPrint, Bambu LAN, Spoolman) is set up and edited in one place, Integrations; a machine reaches one only when it is allowed to; one network printer source is one printer, linked at setup; the Printers list shows what each printer is doing.

Design:
- **A machine reaches the LAN only when allowed.** Two switches on the machine page, **Reach printers** and **Reach spool libraries**, set by `hub.manage` only. Off, the machine isn't offered in **Reached from** and the hub doesn't relay for it.
- **Integrations is the one place to set up a source:** add, edit, test, and pick the machine it is reached from. The machine page lists what goes through it and links there.
- **A network printer source has no printers sync.** One address is one printer: it is created or linked when the integration is saved, never by a schedule. Accounts (Bambu Cloud) keep their printers sync, with its schedule and review. The Prints line stays for a source with history (Moonraker).
- **The serial belongs to the printer.** A source that needs it (Bambu LAN) reads it from its printer. The printer page shows it read-only when a source supplies it.
- **Secrets are never shown,** also on the printer page: "Access code: set".
- No printer control, as before.

### [x] Step 15 - Machine switches for printers and spool libraries
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `devices`: `reachPrinters` and `reachSpoolLibraries` booleans (Drizzle migration). The migration turns each one on for a machine that already reaches a source of that kind, so nothing in use stops.
- Machine page: today's **Printers** section splits into **Printers** and **Spool libraries** (the name stays brand-neutral; the list shows the adapters' names). Each section has its switch, `hub.manage` only (others see its value as text, ADR-0021). Below it are the sources reached through this machine (name, host), read-only, and a **Set up in Integrations** link to `/integrations/new?via=<deviceId>`, which fills in **Reached from**. The add/remove dropdown leaves the machine page.
- A switch turned off while sources go through the machine: a `ConfirmDialog` names them; they are paused (`enabled = false`) and keep their machine, so a hub on a VPS never starts reaching a LAN address by itself.
- Integrations add form: **Reached from** offers only the machines with the matching switch on (printer adapters → Reach printers, spool library adapters → Reach spool libraries); `?via=` preselects one. Create and PATCH with a machine whose switch is off → 409 `device_not_reaching`.
- The bridge relays only for a machine with the matching switch on (server check, not only the UI).
- Note the opt-in in ADR-0014 and ADR-0015 (LAN reach).

**Done when:** a machine with Reach printers off isn't in Reached from and can't be assigned through the API; turning it off pauses its printers after the confirm; an existing assignment still works after the migration; tests cover the 409, the migration and the pause.
**Prompt:**
```
Do Step 15 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 16 - Edit an integration, test before saving  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- An **Edit** page for a network source or account (`/integrations/$id/edit`, from the card): the add form's fields, secrets left empty keep the stored ones, **Reached from**, **Test**. The API's PATCH already takes `config`, `secrets` and `deviceId`.
- `POST /api/integrations/test` (`integrations.manage`): tests an adapter with unsaved `config`, `secrets` and `deviceId`. It returns ok or the error code, and what it found (a printer's name, model and serial). Nothing is saved and secrets are never logged. The add and edit forms get **Test**.
- Through a machine: a new fixed connector operation, `test`. It is read-only and one-shot, uses the adapter's own protocol on the given host, and works only on a machine with the matching Reach switch on; the connector refuses anything else. Amend ADR-0014's fixed list with exactly this.

**Done when:** a Klipper printer on another network is tested through a machine from the add form before saving, and a wrong key says so there; a saved integration's host, key and machine are changed on its Edit page; the connector refuses a `test` for a machine with the switch off; tests run a real connector against a test hub.
**Prompt:**
```
Do Step 16 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 17 - One printer per network source  **[plan mode]**
**Model:** Opus (or Fable) · **Effort:** High
**Scope:**
- The add and edit forms of a network printer source get a **Printer** field: **New printer from this source** (made at save from what Test found) or one of your printers that no network source has yet. An existing printer is linked in `printer_sources` and keeps its own name, model and costs. Today a printer added by hand comes back twice, because Moonraker, PrusaLink and OctoPrint have no serial to match on. On the Edit page, picking another printer moves the link. Deleting the integration keeps the printer, unlinked.
- No **Printers** line, and no printers sync or schedule, for a network source on Printers settings → Sources. Its existing printers policy rows go to `off` in a migration, and the data stays. The **Prints** line stays for a source with history (Moonraker). Accounts are unchanged. Amend ADR-0015 ("a `host` source is synced … as an account is") and ADR-0021's Printers row.
- Serial: Bambu LAN reads the serial of its linked printer. The form asks for one only for a new printer with no IP (found by its broadcast). A serial the printer gives (its certificate) is written to the printer. A migration moves `config.serial` to the linked printer.
- Printer page: the serial is read-only when a source supplies it ("From Bambu LAN"); only a printer with no source edits it. Matching Cloud and LAN by serial keeps working.

**Done when:** a Klipper printer added by hand is linked to its Moonraker integration at setup and never imported twice; a new Bambu LAN printer is created at save with the serial it gave; no network source has a printers schedule; tests cover linking, moving the link, the migrations and the read-only serial.
**Prompt:**
```
Do Step 17 of the 6.0.0 plan in PLAN.md.
```

### [x] Step 18 - Connection on the printer page, Monitoring column
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Printer page: a **Connection** section, one block per source. It shows the source (adapter name), the host, "Access code: set" (never the secret), **Reached from: this server** or the machine with its online state, and the Monitoring state below. **Edit in Integrations** links to the integration's Edit page, with `integrations.manage` only. Nothing here is editable.
- Printers list: a **Monitoring** column, live (SSE), display-only (no sort or filter: the status is in memory, the list is queried from the database):
  - **Not monitored:** no source, or its integration is paused;
  - **Idle**, **Printing 45 %**, **Paused**: online, with what it is doing;
  - **Offline:** the printer doesn't answer;
  - **Machine offline:** reached through a machine whose connector is offline;
  - **Source error:** wrong access code or key, signed out.
  - A printer with several sources (Cloud + LAN) shows the best one: online beats offline.
- The existing **State** column (working, in repair…) stays as it is.
- Docs (CLAUDE.md, docs follow the code): `docs/printers.md` (the Connection section, each Monitoring state and what to do about it), `docs/hub.md` (Machine offline), the printer setup pages where they say where to see a printer's connection, `docs/architecture.md` for any new API field.

**Done when:** each Monitoring state shows in the list (a printer unplugged, a connector stopped, a wrong access code, a paused integration, a print running); the printer page shows where a printer is reached from and never a secret; tests cover how the state is chosen from several sources; the docs above describe it.
**Prompt:**
```
Do Step 18 of the 6.0.0 plan in PLAN.md.
```

## Phase 46 - Release

### [x] Step 19 - Real test: one printer per adapter
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A Klipper printer, a Bambu printer (LAN, and LAN + cloud), a Prusa printer, an OctoPrint printer, Spoolman.
- A full print, a cancelled and a failed print (estimated grams where the printer reports none), the app restarted during a print, each review policy, loaded spools, a hub with a connector bridge.
- The finished and failed alerts on a phone (ntfy or email), a printer unplugged during a print, a Bambu Cloud print whose title matches no project.
- Phase 45: a printer added by hand, linked at setup; Test before saving, through a machine; a machine's Reach switch turned off; each Monitoring state; editing a source's host and key.

Fix anything found and note it in the CHANGELOG (alpha.4 if needed).
**Done when:** every scenario worked; fixes released.
**Prompt:**
```
Do Step 19 of the 6.0.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 19b - Loaded spools from the printer
**Model:** Opus · **Effort:** Medium
**Why:** a printer that reports what is in each slot (Bambu LAN: material, colour and RFID tag, also when idle) still shows no loaded spool until one is picked by hand. Brand-agnostic: any adapter that fills the live slots gets it, through a connector too. Found in the Step 19 real test: the back spool (slot 254) can't be loaded at all.
**Scope:**
- **Slot numbers:** `spoolLoadSchema` takes every slot an adapter reports (0-255), not only 0-15: Bambu's back spool is 254, an AMS HT 128 and up. The printer page names those slots. `PRINT_MAX_SLOTS` (print usages, imports) stays.
- **Snapshot:** an optional flag on the printer snapshot: its slots are what is physically loaded and the list is complete. Bambu LAN sets it. Moonraker doesn't (its slots come from the job file); its Spoolman spool id still counts.
- **Core:** a pure `matchLoaded(slot, spools, recent)` in `spoolMatch.ts`: the tag or library spool check of `matchPrint`, then `matchSpool` (no grams, today), material + colour only for physical slots. Returns `{ id, sure }`.
- **DB:** migration adds `spools.loaded_by` (`user` | `printer`); existing rows are `user`. `PUT /api/printers/:id/slots` sets `user`. The clear-then-set transaction becomes one helper the route and the reconciler share.
- **Server:** `integrations/autoLoad.ts`, a `printerStatus.subscribe` listener (as `spoolPush`). On each change, per online printer, per slot, against the database (idempotent, nothing to diff, a restart is fine):
  - tag or library spool match: loaded by the printer, moved from any other slot, replacing any spool there, also one set by hand;
  - a spool loaded by hand stays (a material mismatch is handled at print end, as today);
  - one sure material + colour match among spools not loaded elsewhere: loaded by the printer;
  - several fit: a suggestion (last used in that slot, `spoolHistory().before`, else the oldest), in memory, sent with the live status;
  - a tray that went empty (physical slots only): a spool the printer loaded there is unloaded; one set by hand stays.
  - A tag is still learned when a slot is charged, not on load.
- **Web:** `LoadedSpools.tsx` marks a spool **Loaded by the printer**, and shows a suggestion with **Accept** (sets it as yours). i18n keys only.
- Docs (CLAUDE.md, docs follow the code): `docs/printers.md` (Grams and spools), `docs/bambu-lan.md` (what it reads, the back spool), `docs/moonraker.md` (only its Spoolman spool loads), `docs/hub.md` (through a connector), `docs/architecture.md` (snapshot flag, `loaded_by`, the live suggestion), amend ADR-0015 (Step 19b), README feature list, CHANGELOG (the slot-254 fix).

**Done when:** a Bambu LAN printer, direct and through a connector, gets its tagged and its only-match spools loaded with no click; several matches show a suggestion one click accepts; a spool set by hand is replaced only by a tag; an emptied tray unloads only a spool the printer loaded; the back spool can be loaded; Moonraker's file colours load nothing; tests cover each; lint, tests and `pnpm i18n:check` pass; the docs above describe it.
**Prompt:**
```
Do Step 19b of the 6.0.0 plan in PLAN.md.
```

### [x] Step 19c - Read a printer when it pushes a change
**Model:** Sonnet · **Effort:** Medium
**Why:** Bambu LAN already gets each change pushed over MQTT (a tray swapped, a print started), but the server or connector reads the adapter only on its timer (`PRINTER_POLL_MS`: 15 s idle, 3 s busy). So a swapped spool, and Step 19b's auto-load, shows up to 15 s late. A source the printer pushes to should say "read me now".
**Scope:**
- **Core:** `PrinterStatusSource` gets an optional `onChange(listener): () => void` (returns unsubscribe). An adapter that has it calls the listener when its snapshot changed (not on every message, and not for the read time alone). Update the interface comment (today: "the server asks every few seconds").
- **Bambu LAN:** implements it from its MQTT reports: compares the new snapshot with the last one it signalled and calls the listener when they differ; also on connect, close and a refused key.
- **Server (`printerStatus.ts`) and connector (`sources.ts`):** when a source has `onChange`, a change starts a read at once instead of waiting for the timer. At most one read per second per source (a burst of reports is one read); a read already running gets one more after it. The timer stays as the fallback, at today's pace. Unsubscribe when the source stops, is paused or moves to another machine.
- Other adapters (Moonraker, PrusaLink, OctoPrint) stay on the timer. Moonraker's websocket can follow later with the same hook.
- Docs (CLAUDE.md, docs follow the code): `docs/bambu-lan.md` (how fast state and slots show), `docs/architecture.md` (the status capability: pushed sources read on change, the timer as fallback), `docs/hub.md` if it states how often a connector reports, amend ADR-0015 (Step 19c).

**Done when:** swapping a tray on a Bambu LAN printer, direct and through a connector, shows on the printer page within about 2 s (19b loads its spool as fast); a burst of reports gives at most one read per second; a source without `onChange` behaves as before; a stopped or moved source no longer reads on change; tests cover the throttle, the fallback timer and unsubscribing; lint, tests and `pnpm i18n:check` pass; the docs above describe it.
**Prompt:**
```
Do Step 19c of the 6.0.0 plan in PLAN.md.
```

### [x] Step 20 - Docs, push & v6.0.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` (dashboard with live printer cards, printer page with loaded spools (one loaded by the printer) and its connection, Printers list with Monitoring), README, CHANGELOG, version `6.0.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.0.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; updating 5.x to 6.0.0 works.
**Prompt:**
```
Do Step 20 of the 6.0.0 plan in PLAN.md. Only document what changed since the last 6.0.0 pre-release.
Then fast-forward main to dev, push, push the v6.0.0 tag and confirm the release.
```

## Out of scope for 6.0.0 (later plans)
- Wave 2 adapters: Creality stock websocket, Elegoo SDCP (6.x).
- Anycubic, FlashForge, Duet, a Home Assistant bridge.
- Printer control (pause, stop, start) and printing from the web app.
- Camera snapshots and timelapses.
- Capturing slicer uploads for printers with no network.
- Telemetry history.
- Holding an automatic print back until it is reviewed (removed in Step 6): it is recorded at once and its filament waits in Filament to review.
- Charging a spool before its review under `always`: a wrong pick would need correction entries in the spool's history.
- The review policy for hand-logged prints and file imports.
- Alerts for a printer that is off while idle, and for print progress (first layer, a percentage).

---

# Plan 6.1.0 - Sync from the page, tidier integrations, machine info

Minor release, agreed on 2026-11-17. Starts after the 6.0.0 release. One DB migration (Step 10b: a network source's printer name moves to its printer), one new preference, one public read of the branding (Step 13b: name, show-name and logo, for the sign-in page), and system info is kept in memory. No new dependency. Skills: `frontend-design` for the collapsible card and the system info block; `webapp-testing` for browser checks.

Design:
- **Sync from the page:** one click syncs, for that page's data type, every enabled source whose type is on **Auto** and that the user may sync (`editorSync`). Manual and Off sources are skipped. The button is hidden when no such source exists. The schedule isn't touched: a page sync is a sync now, as Sync now in Settings → Sources is.
- **Integrations shows what is set up:** a card exists only for a source or slicer with at least one row. Add integration is the one way to add one, a slicer on a machine included. **Remove integration** removes the whole card. Imported printers, prints and spools stay, unlinked, as a single delete does today.
- **Cards fold:** collapsed by default, remembered per browser (localStorage, a convenience only), and open by themselves when something needs attention (an error).
- **System info is live, never stored:** a connector reports it every ~30 s while connected. The hub keeps the last report in memory and drops it on disconnect, as printer status does.
- **Brand:** an uploaded logo always wins. With no upload, the name switch picks icon + name or the horizontal logo.
- **The name belongs to the printer:** a network printer source asks for a name only when it creates a new printer. After that the name is the printer's, renamed on the printer page, never in Integrations.
- **Sign in where you set up:** a Bambu Cloud account signs in inside its Add and Edit forms. It is saved only once sign-in works, and there's no separate sign-in page.
- **Synced is not live:** a source with no live status (Bambu Cloud) says it syncs on its schedule, not that nothing reads the printer.
- **Settings holds the admin pages (alpha.3, added 2026-11-18):** Hub management, Integrations, Users, Roles, Data and Logs are tabs of Settings, not sidebar items. Rights per page don't change, and old addresses redirect.
- **Equipment in one place (alpha.3, added 2026-11-18):** Catalog is a sidebar item under Filament again, as one page with its Printers and Filament tabs, and its settings stay behind its gear. Printers has the tabs Printers, Accessories and Maintenance. Rights per page don't change, and old addresses redirect.
- **A source is a row:** on Printers, Prints and Filament → Sources, one table with a row per source. A network printer is a prints source whose recording can be switched off.
- **No alert for what the user just did or what fixes itself:** a manual update check raises none, and an outdated connector alerts only after a grace period.

## Phase 47 - Pages

### [x] Step 1 - Total print time in the project's production cost
**Model:** Haiku · **Effort:** Low
**Scope:**
- `estimateSlicedPlates` (`apps/web/src/lib/cost.ts`) returns `printTimeSeconds`: the sum over the same sliced plates it costs (the app's slice result, else the 3MF's saved slice).
- `SlicedEstimate` (`ProjectDetailPage.tsx`): a **Print time** line above `MaterialUsage`, with `formatDuration`. With only some plates sliced, the existing partial warning covers it.
- Unit test in the cost tests.

**Done when:** a project with two sliced plates shows their summed time before the material usage; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 1 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 2 - Scan folders in the header
**Model:** Haiku · **Effort:** Low
**Scope:**
- Projects page: **Scan folders** moves into the `PageHeader` actions, next to **Add project**, with the same permission as today and `busy` while scanning (`useScan`).
- `ScanPanel` keeps only the progress and the last result or error below the header. It renders nothing when there is nothing to report.
- `docs/projects.md` where it says where Scan folders is.

**Done when:** the button is next to Add project at desktop and phone width; progress still shows while scanning; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 2 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 3 - Sort and filter the printers by Monitoring
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `printerSortFields` and `printerFilters` (`packages/core/src/schemas/printers.ts`) get `monitoring`. The filter values are Not monitored, Idle, Printing, Paused, Offline, Machine offline and Source error.
- Server (`routes/printers.ts`): the route reads each printer's state from the in-memory status with `monitoringOf`. The filter becomes an `inArray` on the matching ids, and the sort a `CASE` rank, so `listPage` keeps paging in SQL.
- Web: the Monitoring column gets `sort` and `filter`. Badges stay live (SSE). While the list is sorted or filtered by Monitoring and a shown printer's state changes, a small "States changed, refresh" hint appears and re-queries on click. Rows never move by themselves.
- Amend Step 18's note (display-only) in `docs/printers.md`; `docs/architecture.md` (the sort and filter field).

**Done when:** filtering on Printing lists only printing printers; sorting groups by state; a state change shows the hint instead of moving rows; tests cover the rank and the filter; lint, tests and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 3b - Synced sources on the printer page: not "not monitored"
**Model:** Sonnet · **Effort:** Low
**Why:** a printer from Bambu Cloud shows "No source reads this printer, or its integration is paused. Add or resume one in Integrations." in its Connection block. Bambu Cloud has no live status (`printerStatus`); it syncs printers and prints on its schedule, so the hint for a printer with no source at all is wrong there and suggests something is missing.
**Scope:**
- `ConnectionSection.tsx`: a source whose adapter lacks `printerStatus` doesn't show the Monitoring badge. It shows **Synced** with its last sync (`lastSyncAt`, relative) and the hint "Syncs this printer and its prints on its schedule; it gives no live status. For live status, add a LAN source (for a Bambu printer: Bambu LAN)." The LAN hint comes from an adapter that can read the same printer, not a hard-coded brand in the component.
- Printers list: a printer whose only enabled sources are sync-only shows **Synced only**, not Not monitored, with the same hint. Step 3's filter gets that value. "Not monitored" keeps its hint, for no source or a paused one only.
- `docs/printers.md` (Monitoring states), `docs/bambu-cloud.md` (no live status, Bambu LAN for it).

**Done when:** a Cloud-only printer shows Synced with its last sync on its page and Synced only in the list; a printer with no source still says Not monitored; tests cover the choice; lint, tests and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3b of the 6.1.0 plan in PLAN.md.
```

### [x] Step 4 - Copy the pairing code
**Model:** Haiku · **Effort:** Low
**Scope:**
- New `CopyButton` component (`apps/web/src/components`). It uses `navigator.clipboard` when present, and a hidden textarea with `execCommand("copy")` otherwise, because a hub opened at `http://<lan-ip>` isn't a secure context. It shows "Copied" briefly and announces it in an `aria-live` region; on failure it says to select the code by hand.
- Pairing code dialog (`HubPage.tsx`): a **Copy code** button next to the code. Use it too for any other one-time code the UI shows (for example the connector's change-user code).

**Done when:** the code copies on localhost and over a LAN address; keyboard and screen reader work; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 4 of the 6.1.0 plan in PLAN.md.
```

## Phase 48 - Sync from the page

### [x] Step 5 - Sync by data type: server  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- `POST /api/integrations/sync` with body `{ types: SyncType[] }` (min 1). It runs, now, every enabled integration whose policy for one of the types resolves to `auto`, where the caller may sync it (`mayTask(..., "editorSync")`). The policy is resolved the way `runDueRow` does: sparse rows plus `defaultPolicy`. It runs one integration after another, types in adapter order (catalog: brands before models before presets), and ignores whether the run is due.
- An integration already syncing is reported as skipped (`sync_running`) and doesn't fail the rest. Each result is `{ integrationId, type, status: ok | error | skipped, code?, updated, pending }`.
- Reuse `syncer.run(id, "manual", { type })`. No new sync logic.
- `docs/architecture.md` (the endpoint).

**Done when:** tests cover auto vs manual vs off, rights per row, a running sync skipped, an error in one source not stopping the others, and catalog type order; lint, tests and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 5 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 6 - Sync buttons on Printers, Filament, Prints and Catalog
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `SyncButton types={[...]}`: hidden when no enabled source has one of the types on Auto for this user. It is computed from `useIntegrations` policies and `useMayTask`, so no extra request. `busy` while running.
- Feedback follows Sync now (`useRunPolicy`, `PolicyRow.tsx`). With one result left pending, it goes to that review queue. Otherwise a short result lists what synced, what waits for review (with links) and what failed. ICU plurals.
- Placement:
  - Printers: next to **Add printer**, type `printers`.
  - Filament: next to **Add spool** in the Spools section, type `spools`.
  - Prints: next to **Add print**, type `prints`.
  - Catalog: every table gets Sync for its type (brands, printer models, machine, process and filament presets, filament brands, materials), next to its Add button where there is one.
  - Catalog: **Sync all** at the top, next to the gear, with every catalog type.
- Docs: `docs/printers.md`, `docs/filament.md`, `docs/prints.md` and `docs/catalog.md` (where each Sync is and that it runs Auto sources only); README feature list.

**Done when:** each button syncs only its type's Auto sources and hides with none; an editor without the sync task doesn't see it; e2e for one page and Catalog's Sync all; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 6 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 7 - Docs, push & v6.1.0-alpha.1
**Model:** Sonnet · **Effort:** Low
**Scope:**
- CHANGELOG, version `6.1.0-alpha.1`, `pnpm version:check`.
- Commit on `dev`, push, tag `v6.1.0-alpha.1` on `dev`. Check the run and the release.

**Done when:** the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 7 of the 6.1.0 plan in PLAN.md. Push dev, push the tag and confirm the pre-release.
```

## Phase 49 - Integrations page

### [x] Step 8 - Collapsible cards, add button labels
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- One card frame for `AccountsCard` and `LibraryCard`.
  - The header is a button with `aria-expanded` and shows the name, a count ("3 printers", "2 accounts", "2 installs", ICU plurals), and an error or paused badge.
  - Collapsed by default. A card with an error opens by itself.
  - Open or closed is kept in localStorage per card (try/catch, per-viewer convenience only).
  - `/integrations#<library>` or `?via=<deviceId>` opens the matching cards and scrolls to the first.
- Add button by source:
  - an account (Bambu Cloud): **Add another account**;
  - a network printer source (Bambu LAN, Moonraker, PrusaLink, OctoPrint): **Add another printer**;
  - a spool library (Spoolman): **Add another source**, hidden while the one-per-adapter rule (`form.takenSource`) blocks a second. The card and the form share one helper for that rule.
- When the page was opened with `?via=`, the add buttons pass it on.
- `docs/integrations.md` (or wherever the page is described).

**Done when:** the page opens with every healthy card folded, an erroring one open; state survives a reload; the labels match the source; Spoolman shows no add button once set up; keyboard works; browser check in both themes and at phone width; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8 of the 6.1.0 plan in PLAN.md. Use frontend-design for the card header.
```

### [x] Step 9 - A card only when set up; Add integration asks where  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- `IntegrationsPage.tsx`: drop the `onMachines` empty slicer cards. A card shows only for a library or adapter with at least one row the viewer sees. Find why an empty **Bambu Cloud** card can show (Bambu Cloud's user presets group under `bambu-studio`) and apply the same rule.
- Add integration → OrcaSlicer or Bambu Studio gets **Where**:
  - **This server**: today's local, or download if no config folder.
  - **A machine**: those with "Use slicer as server worker" on, with installed or managed as the card's Set up offers today. Reuse `HubSlicer`'s set-up logic, don't copy it.
  - A taken place is disabled with its reason. A machine with the switch off links to its machine page. `?via=` preselects a machine.
- Machine page: the Slicers section's link goes to `/integrations/new?product=…&via=<id>` when that slicer isn't set up there, else to its card.
- The card's own **Add a machine** stays.
- Amend ADR-0022 (cards only when set up, Step 9). Update `docs/hub.md` and the slicer docs where they say a card appears once a machine is paired.

**Done when:** a fresh hub with a paired machine shows no slicer card; adding Orca on a machine from Add integration creates the worker install and the card; Bambu Cloud has no empty card; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 9 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 10 - Remove an integration
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Server: `DELETE /api/integrations?library=<id>` (`integrations.manage`). It first checks every row of the card: any one syncing gives 409 `sync_running` and removes nothing. Then each row goes through `removeIntegration` (managed installs removed, workers re-synced, avatars dropped). It returns the removed ids.
- Web: a **Remove integration** item on the card's top-right menu, admins only. A `ConfirmDialog` names every row (accounts, printers, installs per machine) and says what stays (imported printers, prints and spools, unlinked) and what goes (credentials, schedules, sync log, slicer installs). After removal the card is gone (Step 9), and Add integration brings it back.
- A removed default slicer behaves as deleting its last row does today. Say so in the dialog if it is the default.
- `docs/integrations.md`, `docs/architecture.md` (the endpoint).

**Done when:** removing a card with three Moonraker printers keeps the printers unlinked; a running sync blocks it and removes nothing; tests cover both and a slicer card with machine installs; e2e; lint, tests and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 10 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 10b - A network printer's name is the printer's  **[plan mode]**
**Model:** Sonnet · **Effort:** Medium
**Why:** the add and edit forms of a network printer source (Bambu LAN, Moonraker, PrusaLink, OctoPrint) have a Name field (`config.name`) next to the **Printer** pick (6.0.0 Step 17). With one of your printers picked, the field can name it differently; after setup, Integrations can rename a printer that the printer page owns.
**Scope:**
- Add form: **Name** shows only with **New printer from this source**. Left empty, the name is what the printer announces, as today. With an existing printer picked, the field is gone and its current name shows read-only.
- Save: a new printer is created with that name in the database. The name isn't kept in the source's `config`.
- Edit page: no Name field. The linked printer's name shows read-only with a link to its page ("Rename on the printer page").
- Server: `config.name` leaves the four adapters' config schemas as a stored field. It is only an input at create (the create body or a create-only field), so a PATCH can't rename. The importer never overwrites a linked printer's name from its source (check Step 17's "keeps its own name").
- Migration: `config.name` is removed from integrations linked to a printer (the printer keeps its name); an unlinked one keeps it until it is linked. Back up the DB first.
- `docs/bambu-lan.md`, `docs/moonraker.md`, `docs/prusalink.md`, `docs/octoprint.md` (setup steps), `docs/printers.md` (renaming), amend ADR-0015 (Step 10b).

**Done when:** picking an existing printer hides Name and shows its name; a new printer gets the typed name; the Edit page can't rename it and links to the printer page; renaming on the printer page sticks after a sync; tests cover the create, the PATCH refusal and the migration; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 10b of the 6.1.0 plan in PLAN.md.
```

### [x] Step 10c - Bambu Cloud: sign in inside the Add and Edit forms  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Why:** adding a Bambu Cloud account saves the row first and then opens a separate sign-in page (`/integrations/$id/login`), so a failed or cancelled sign-in leaves a signed-out account behind. The card's **Sign in again** button is a second way into the same page.
**Scope:**
- Server: sign-in before the row exists. `POST /api/integrations/login` with `{ adapterId, config, email, password }` starts it, and the pending challenge (emailed code, TOTP) is kept against a short-lived opaque token in memory, as today's pending step is. `{ token, code }` finishes it. On success the integration is created with its secrets; on failure, cancel or expiry nothing is saved.
- The existing `/:id/login` stays for a saved account (the Edit page). Same account twice: today's `integration_exists`. Secrets are never logged or returned.
- Add form (`IntegrationFormPage.tsx`): for an adapter with `login`, the form shows region and the other config, email and password, then the code step in place (same form, no navigation). **Save** finishes sign-in and creates the account. **Test** isn't shown, because sign-in is the test.
- Edit page: a **Sign in** block (email, password, code step) that signs the saved account in again; the account's other fields save as today.
- Card (`AccountCard.tsx`): **Sign in** / **Sign in again** removed. The **Signed out** badge links to the Edit page, and so does the signed-out alert's call to action.
- `IntegrationLoginPage.tsx` and its route are removed; an old `/integrations/$id/login` link redirects to `/integrations/$id/edit`.
- `docs/bambu-cloud.md` (setup and signing in again), `docs/architecture.md` (the endpoint), the ADR that describes the login step (amend it, Step 10c).

**Done when:** a Bambu Cloud account is added with the emailed code without leaving the form; a wrong password or a cancel saves nothing; a signed-out account is fixed from its Edit page through the badge; the old login link redirects; tests cover the token flow (ok, challenge, expiry, wrong code, duplicate); e2e with the mock adapter's login; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 10c of the 6.1.0 plan in PLAN.md.
```

### [x] Step 10d - TEST_TIMEOUT reaches e2e and every unit test
**Model:** Sonnet · **Effort:** Low
**Why:** `TEST_TIMEOUT` (the standing test rule) only reaches vitest's defaults. Playwright ignores it, so "timeouts removed" still left e2e at 30 s per test and 5 s per check (Step 10c's runs). A test with its own limit ignores it too: `apps/connector/src/hub.test.ts:516` timed out at its hard-coded 120 s with `TEST_TIMEOUT=0`.
**Scope:**
- `playwright.config.ts`: `TEST_TIMEOUT=<ms>` sets `timeout` and `expect.timeout` (0 = none), as `vitest.config.ts` reads it; unset keeps Playwright's defaults. `test.slow()` and per-test `test.setTimeout` follow it (unset or a larger value).
- Unit tests with a hard-coded limit (search `}, \d+_000)` and `timeout:` in `*.test.ts`): one shared helper (e.g. `testTimeout(ms)`) that returns the value, or none with `TEST_TIMEOUT=0`, or `TEST_TIMEOUT` when it is larger.
- `CONTRIBUTING.md` (running tests) and CLAUDE.md's test rule: say it covers `pnpm test:e2e` too.

**Done when:** `TEST_TIMEOUT=0 pnpm test:e2e` has no test or check limit; `TEST_TIMEOUT=0` lifts the connector hub test's 120 s; a run without it keeps today's limits; lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 10d of the 6.1.0 plan in PLAN.md.
```

## Phase 50 - Machines and brand

### [x] Step 11 - Machine page: links by what exists
**Model:** Sonnet · **Effort:** Low
**Scope:**
- The `Reach` sections (Printers, Spool libraries; `MachinePage.tsx`) each decide on their own:
  - With no source of that kind through this machine: **Set up in Integrations** → `/integrations/new?via=<id>` (as today).
  - With one or more: **Open in Integrations** → `/integrations?via=<id>`, which opens and scrolls to those cards (Step 8), whose add buttons carry `via`.
- `docs/hub.md` (machine page).

**Done when:** a machine with a Moonraker printer and no Spoolman links Printers to its card and Spool libraries to Add integration; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 11 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 12 - System info for machines and this server  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Core: `systemInfoSchema`, with `cpuPercent`, `cores`, `memory { total, used }`, `disks [{ label, total, free }]`, `addresses` (non-internal IPv4) and `at`.
- `packages/host`: `readSystemInfo(paths)`.
  - CPU % comes from two `os.cpus()` samples, since Windows has no load average.
  - Memory comes from `totalmem` and `freemem`.
  - Disks come from `fs.statfs` for the data folder and each shared folder, deduplicated by drive (`stat().dev`).
  - Addresses: move `detectedIps()` here from `apps/server/src/config.ts` and share it.
- Connector: while connected, `PUT /api/hub/device/system` every ~30 s.
- Hub: keeps the last report per device in memory, plus the address it sees the connector from, and drops it on disconnect. No DB column.
- `GET /api/hub/devices/:id/system`, with the machine page's rights.
- Machine page: a **System** section (CPU, memory, each disk as used/total with a bar, IPs, updated time). It refreshes every 30 s while open. An offline machine shows its last-seen state, not stale numbers.
- Settings → Server: the same block for **This server** (`GET /api/server/system`, admin), with the data dir and the server's project folders. In Docker, with no address detected, it says the host's address isn't visible from the container.
- Locale-aware numbers and bytes.
- Docs: `docs/hub.md`, `docs/configuration.md` (Settings → Server), `docs/architecture.md` (report, endpoints, in memory).

**Done when:** a Windows connector and the server show CPU, memory, disks and IPs that match the OS tools within a minute; a stopped connector's section shows offline; tests cover `readSystemInfo` (mocked `os`/`fs`), the in-memory store dropping on disconnect, and rights; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 12 of the 6.1.0 plan in PLAN.md. Use frontend-design for the System section.
```

### [x] Step 13 - Show the app name in the sidebar
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `brandShowName` in `schemas/preferences.ts`, default `true`, in the branding permission group (`lib/auth.ts`). Update the defaults in `app.test.ts`.
- Branding section (`BrandingFields.tsx`): a **Show app name in sidebar** switch below App name.
- `Brand` (`AppShell.tsx`):
  - An uploaded logo always shows: with the name on, logo + name as today; off, the logo alone, `h-8 w-auto`, so a wide logo isn't squashed.
  - No upload, name on: icon + name, as today.
  - No upload, name off: the horizontal logo. Copy `docs/brand/logo-color-horizontal.svg` to `apps/web/public/logo.svg`; it is teal only, so it reads on both themes.
  - The horizontal logo shows in the wide sidebar (lg+) and the mobile header. The narrow sidebar keeps the icon. `alt` is the app name.
- `docs/configuration.md` or the branding doc.

**Done when:** each of the four combinations (upload or not × name on or off) shows as above in both themes, wide, narrow and phone; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 13 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 13b - Sign-in and connector pages follow the sidebar logo  **[plan mode]**
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- One rule for all three places: a small `brandMark({ logo, showName })` helper in `apps/web/src/lib/branding.ts` that `Brand` (Step 13) and `AuthCard` both use, so the four combinations can't drift.
- Sign-in, setup and other `AuthCard` pages (`AuthPages.tsx`): today they show `/icon.svg` + `common:appName` and ignore branding, since `/api/branding` and preferences need a session (`lib/auth.ts`).
  - Server: a public, read-only `GET /api/branding/public` returning only `{ appName, showName, logo }` (logo = version or null), and the logo image readable without a session. Nothing else from preferences leaks; add both to the rights table in `auth.test.ts` as public.
  - `AuthCard` uses it: uploaded logo (alone or with the name), icon + name, or the horizontal `/logo.svg`, exactly as the wide sidebar. While it loads, the icon + default name, no flash of the wrong logo.
  - Layout on the card: the logo is wider than today's 32 px icon, with `max-h-[150px]` and `max-w-full` (never wider than the card, `object-contain`). Logo + name are centered in the card, side by side; when the name is hidden (show-name off), the logo alone is centered.
- Connector status page (`status.ts`, `hub.ts`):
  - `loadBranding` also reads `brandShowName`.
  - Header: uploaded logo + name, uploaded logo alone, icon + name, or the horizontal logo. Embed `docs/brand/logo-color-horizontal.svg` like `icon.ts` (served at `/logo.svg`).
  - The `<title>` keeps the name either way, so the tab still says which hub it is.
  - Unpaired or hub unreachable: the connector's own icon + name, as today.
- Docs: `docs/configuration.md` (or the branding doc) says branding also applies to sign-in and the connector page; `docs/hub.md` (connector page); `docs/architecture.md` (the public branding endpoint and what it exposes).

**Done when:** each of the four combinations shows the same on the sidebar, the sign-in page and a paired connector's page, in both themes and on a phone; a signed-out request to `/api/branding/public` returns only those three fields; the sign-in logo never exceeds 150 px in height or the card's width and is centered (with the name, or alone when the name is hidden); tests cover the helper, the endpoint's fields and rights, and the connector header for each combination; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 13b of the 6.1.0 plan in PLAN.md.
```

## Phase 51 - Release

### [x] Step 14 - Real test, docs, push & v6.1.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- The sync buttons with Auto, Manual and Off sources and as an editor.
- Integrations on a fresh hub: Orca added on a machine from Add integration; removing a card with printers; folded cards after a reload.
- A Bambu LAN source linked to an existing printer (no Name field) and one creating a new printer; renaming it on the printer page.
- A Bambu Cloud account added with the emailed code inside the form; a cancelled sign-in leaving nothing; signing in again from Edit; a Cloud-only printer showing Synced.
- System info on the Windows PC, through a connector and on this server.
- The pairing code copied over a LAN address.
- Monitoring sort and filter while a print starts.
- The logo combinations, on the sidebar, the sign-in page and a connector's page.
- Fix anything found. CHANGELOG, version `6.1.0-alpha.2`, `pnpm version:check`; commit on `dev`, push, tag `v6.1.0-alpha.2` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 14 of the 6.1.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

## Phase 52 - Settings in one place

Added on 2026-11-18 for alpha.3. The admin pages leave the sidebar and become tabs of Settings, with the same `Tabs` layout as a module's settings (General | Sources | Library).

### [x] Step 15 - Settings tabs  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Scope:**
- Settings becomes a tab shell (`Tabs`, as `ConfigPage`), one address per tab:
  - **General** `/settings`: today's Settings page, without Logs (Step 16).
  - **Hub management** `/settings/hub`: today's `/hub` (only while the hub is on).
  - **Integrations** `/settings/integrations`: today's `/integrations`.
  - **Users** `/settings/users` and **Roles** `/settings/roles`: today's Users | Roles tabs, now two tabs of Settings (only while users and roles are on).
  - **Catalog** `/settings/catalog`: today's `/catalog`.
  - **Data** `/settings/data`: today's Import | Export.
  - **Logs** `/settings/logs`: today's `/logs`.
- Each tab shows only with the right that its page needs today (`users.manage`, `settings.logs`, `catalog` read, an editor's sync or review task for Integrations, admin for Hub management). Settings shows to anyone with at least one tab. Who may see which page doesn't change.
- Sub-pages keep their own address and their back link goes to their tab (`/integrations/new`, `/integrations/$id/edit`, `/hub/settings`, `/hub/presets`, machine pages, `/catalog/settings`, user and role edit pages, `/import/...` review pages). Only the list pages move.
- Old addresses redirect, hash and search kept: `/hub`, `/integrations` (with `?via=` and `#<library>`, Step 8), `/catalog`, `/import`, `/logs`, `/users`, `/users/roles`. Update every in-app link (alerts' calls to action, machine page, sources pages, presets hints, printer status widget) and the links that alerts and emails send.
- Sidebar (`shell/nav.ts`, `AppShell.tsx`): remove Hub management, Integrations, Catalog, Import | Export, Logs and Users | Roles. Settings stays. The mobile bottom bar and its "more" sheet follow.
- Tabs at phone width: the row scrolls sideways inside itself, never the page; the current tab scrolls into view.
- `docs/` and README: every "in the sidebar" or menu path for these pages (`docs/hub.md`, `docs/integrations.md`, `docs/catalog.md`, `docs/import.md`, `docs/users.md`, `docs/configuration.md`, the logs doc), `docs/architecture.md` (web routes). Amend the ADRs that place these items in the sidebar (ADR-0021, ADR-0023: Step 15). `pnpm screenshots` for the pages that changed.

**Done when:** each tab opens its page with the right it needs today, and a viewer sees only theirs; every old address lands on its tab with its hash and `via`; the sidebar has none of the six items; tabs work by keyboard and at 375 px; e2e for the redirects and a viewer's tabs; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 15 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 16 - Log settings in the Logs tab
**Model:** Sonnet · **Effort:** Low
**Scope:**
- `LogSection` moves from General to the top of the Logs tab, above the log list, with the same right (`settings.logs`).
- With logging off, the Logs tab still shows (today the sidebar item hides while logging is off): its settings, then an empty state that says logging is off.
- `docs/configuration.md` and the logs doc (where the log settings are).

**Done when:** General has no Logs section; logging is switched on and off from the Logs tab; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 16 of the 6.1.0 plan in PLAN.md.
```

## Phase 53 - Integrations, sources and cards

### [x] Step 17 - Slicer card: default slicer and default install in the menu
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `IntegrationCard.tsx`: the **Make default slicer** button above the body goes. It becomes an item in the card's top-right menu (admins, only when this slicer isn't the default). The **Default slicer** pill in the title stays.
- The **Server's slicer** block (`integrations:hub.*`: title, hint, the picker) goes. The card's body starts at **Installs**.
- Each install row:
  - The pill **Server's slicer** becomes **Default install**.
  - **Change slicer machine** becomes **Make default install**, an item in that install's own menu, on the installs that can be picked today (offered, online, same rules). Its confirm dialog keeps today's text (catalog and system presets change from version X to Y).
  - The text that the hint and the `isHub` line gave goes into the confirm dialog and the pill's tooltip, so it isn't lost.
- Remove the unused keys. `docs/slicing.md` and `docs/hub.md` (wording of the default install, where to change it); ADR-0022 if it names the button or the block (amend it, Step 17).

**Done when:** a slicer card with installs on two machines opens at Installs; the default install is changed from the other install's menu, with the version warning; Make default slicer is in the card menu and gone once it is the default; keyboard works; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 17 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 18 - Sources as one table  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Why:** on Printers, Prints and Filament → Settings → Sources, each source is a card that holds a table with a single row (its one data type), so three accounts make three one-row tables.
**Scope:**
- `AccountSources.tsx`: one `DataTable` for the page, one row per source. The columns are today's (`LINE_COLUMNS`, `COL`): source (avatar, name, "Reached through" a machine), what, when, how, last sync, and the row's actions (Sync now, edit policy, enable switch, sync log).
  - Things that were the card's (signed-out or error state, paused, the link to its integration) go in the source cell as a badge and a link.
  - The table sorts by source name. Phone width uses `DataTable`'s own small-screen layout.
- Catalog and Projects sources stay as they are (several types per source).
- Remove what only the per-source blocks used (`SourceBlock` if nothing else uses it).
- Added in review: no card around the table; an account shows its name before its email. Catalog and Projects settings get a **Consumers** tab with what was Receive from server, and no card around the source cards. The machine page's switches become **Get catalog/projects from server** and **Send catalog/projects to server**, each with a button to its Consumers or Sources tab, and its Sync sources configurations block goes.
- `docs/import.md`, `docs/hub.md`, `docs/bambu-cloud.md`, `docs/spoolman.md`, `docs/printers.md` (Sources and Consumers tabs); ADR-0021, ADR-0022, ADR-0023; `pnpm screenshots` if a README page changed.

**Done when:** two Bambu Cloud accounts and a Moonraker printer show as three rows of one table on each page they feed; every action of a row works as before; editors with only a sync task see the same table with what they may do; e2e; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 18 of the 6.1.0 plan in PLAN.md. Use frontend-design for the source cell.
```

### [x] Step 19 - A network printer is a prints source  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Why:** a printer added in Integrations (Bambu LAN, Moonraker, PrusaLink, OctoPrint) records every print its job tracker sees end, and nothing lets you stop that for one printer. Its review level and usage tracking already sit on its `printerStatus` policy (`printsPolicy` in `sync.ts`), but no Sources page shows it.
**Scope:**
- Check first: what each adapter's policies are today, which ones Prints → Sources already lists (Moonraker has `prints`), and whether a network printer source also shows in Printers → Sources (it shouldn't: it never syncs printers).
- Prints → Settings → Sources lists every network printer source as a row (Step 18's table): **Record prints** on or off, review level, track usage. Off: live status, alerts and the dashboard go on, and the tracker writes no print (the server checks it in `recordPrint` and on a connector's `recordTracked`; a connector that tracks keeps sending, and the hub drops it).
- A source that also reads history (`prints` capability: Moonraker) gets the schedule as an account does. A live-only one shows "Recorded live as each print ends" and no schedule.
- Where Record prints lives: a field on the existing policy or the policy's mode, decided in plan mode. A DB migration if needed; existing sources keep recording (on).
- The integration card of each network printer source gets a **Prints sources** button (or menu item) to `/prints/settings/sources`, opening at its row, like the sources links of the other integrations.
- `docs/prints.md` (sources, Record prints), the four adapter docs, `docs/architecture.md`; amend ADR-0015 and ADR-0021 (Step 19).

**Done when:** turning Record prints off for one PrusaLink printer stops its prints while its live status goes on, and another printer still records; Moonraker's row has a schedule and PrusaLink's has none; the card's button opens the row; a print ended on a connector with recording off isn't written; tests cover the off switch on the hub and through a connector, and the migration if there is one; e2e; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 19 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 20 - One collapsible card
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `components/Collapsible.tsx` takes the header of the Integrations cards (`FoldCard.tsx`, Step 8): the whole title row is the button (`aria-expanded`), with the chevron, an optional count or badge on the right, and the same padding, border and focus ring. Make `FoldCard` and `Collapsible` share that header, not copy it.
- Every collapsible card uses it: the project page (plates, prints, description, files), the project form, and any other card-like `details` found (`LibraryTab` and others).
- Inline disclosures that aren't cards stay plain `details`: a log entry's details, hints, an alert's more info.
- Open by default and remembered state stay as each place has them today.

**Done when:** each collapsible card opens from anywhere on its title row; they look the same as on Integrations in both themes and at phone width; keyboard and screen reader work; e2e still passes; tests, lint and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 20 of the 6.1.0 plan in PLAN.md. Use frontend-design for the shared header.
```

## Phase 54 - Alerts after an update

### [x] Step 21 - Connectors after a hub update: update at once, alert later  **[plan mode]**
**Model:** Opus · **Effort:** Medium
**Why:** after the hub updates, an email says connectors are outdated, though they update themselves a moment later. `connector_outdated` is raised as soon as a connector's stream opens with another version (`evaluate.ts`).
**Scope:**
- Find why a connector opens its stream still on the old version (`once` in `apps/connector/src/hub.ts` runs `updater.follow` before the stream): a download that runs in the background, the release's assets not published yet, a reconnect without the health check.
- Both:
  - On start on a new version, the hub sends `connector.update` to every connected connector, and to each one that connects on another version.
  - `connector_outdated` waits for a grace period (about 15 minutes, a constant) from the first time the device was seen on another version. A reported update failure (`updateFailed`) alerts at once, as today.
- Store when the device was first seen outdated, so a hub restart doesn't reset the clock (a column, or derived from what `devices` already has, decided in plan mode).
- `docs/hub.md` (connector updates and the alert), `docs/architecture.md`.

**Done when:** updating the hub with two connected connectors sends no outdated alert or email when they update within the grace period; a connector that can't update alerts after it; a failed update alerts at once; tests cover the grace period, a restart during it, and the failure; lint, tests, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 21 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 22 - A manual update check raises no alert
**Model:** Sonnet · **Effort:** Low
**Scope:**
- `check()` in `apps/server/src/updates/updates.ts` takes where it comes from: the schedule or the user (Settings → About, **Check for updates**).
- From the user: no `update_available` alert, so no email or ntfy. The About section shows the result as today.
- The scheduled check later doesn't alert for that same version either: the checked version is remembered (preference or the updater's state) and only a newer one alerts.
- `docs/configuration.md` (update checks).

**Done when:** a manual check that finds a release shows it in About and sends nothing; the next scheduled check stays quiet for that release and alerts for a newer one; tests cover both; lint, tests and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 22 of the 6.1.0 plan in PLAN.md.
```

## Phase 55 - Equipment pages

Added on 2026-11-18 for alpha.3. No DB migration and no API change.

### [x] Step 23 - Catalog back in the sidebar
**Model:** Sonnet · **Effort:** Medium
**Why:** Catalog is used day to day with Printers and Filament, so it belongs with them and not among the admin pages. It stays one page: a machine's System and User presets switches can't be split between printers and filament (ADR-0023).
**Scope:**
- Sidebar (`shell/nav.ts`, `AppShell.tsx`): **Catalog** under Filament in Equipment, with the `Library` icon, only with `catalog` read, as before Step 15. The mobile "more" sheet follows.
- The page moves out of `SettingsShell` to `/catalog/printers` and `/catalog/filament`, with its tabs, Sync all and gear. `/catalog` opens the first tab. A table's `#<id>` on the other tab still lands on its own tab. Without `catalog` read the address goes home.
- Settings loses its Catalog tab (`useSettingsTabs`, `settings:tabs.catalog`).
- Catalog settings don't change: Sources, Consumers and Library stay at `/catalog/settings`, and their back link goes to the Catalog page (`ConfigPage`). `SETTINGS_SUB_PAGES` drops `catalog`, so the preset pages and catalog settings highlight Catalog in the sidebar.
- Old addresses redirect, hash and search kept: `/settings/catalog`, `/settings/catalog/printers`, `/settings/catalog/filament`. The older redirects (`/presets...`, a table's `#<id>` on `/printers/settings`) go straight to the new addresses.
- Update every in-app link (`syncTargets.ts`, `import/entities.ts`, the preset page and catalog forms' back links, the note on Printers settings).
- `docs/` and README: every "Settings → Catalog" path (`docs/hub.md`, `docs/import.md`, `docs/slicing.md`, `docs/users.md`), `docs/architecture.md` (web routes). Amend ADR-0023 and ADR-0021 (Step 23).

**Done when:** Catalog opens from the sidebar under Filament, at desktop and phone width; a viewer without `catalog` read sees no item and is sent home from the address; Settings has no Catalog tab; every old address lands on the right tab with its hash and search; catalog settings work as before; e2e for the redirects and the right; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 23 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 24 - Printers tabs and the Accessories tab
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- The Printers page gets tabs (`Tabs`, one address per tab): **Printers** `/printers` and **Accessories** `/printers/accessories`. The title and the gear stay on every tab. Each tab has its own add and sync actions.
- `AccessoriesTable` moves from below the printers list to its tab, unchanged: columns, filters, archive and Add accessory. It gets the empty state of a list page.
- A link with `accessories.*` filters on `/printers` lands on the new tab with them.
- The accessory pages keep their addresses (`/printers/accessories/new`, `/printers/accessories/$id`, `/printers/accessories/$id/edit`), and their back link goes to the tab.
- `docs/printers.md` (where accessories are), `docs/architecture.md` (web routes).

**Done when:** the Printers tab shows only printers; the Accessories tab has every action the table had; old filter links land on it; tabs work by keyboard and at 375 px; e2e; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 24 of the 6.1.0 plan in PLAN.md.
```

### [x] Step 25 - Maintenance as a tab of Printers
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Maintenance** becomes the third tab of Printers, at `/printers/maintenance`, with what the page has today: what is due, log done, and the maintenance tasks.
- The sidebar and the mobile "more" sheet lose Maintenance. Printers stays highlighted on the tab and on the task pages.
- Rights don't change. Printers and Accessories show with `printers` read, Maintenance with `maintenance` read. Someone with only `maintenance` read opens Printers on the Maintenance tab.
- `/maintenance` redirects, hash and search kept. The task pages keep their addresses (`/maintenance/new`, `/maintenance/types/$id`, `/maintenance/types/$id/edit`), and their back link goes to the tab.
- Update every in-app link (`AlertsPage`, `maintenance.widget.tsx`, `ArchiveActions`, `import/entities.ts`, the task pages) and the page in `scripts/screenshots.shot.ts`.
- `docs/printers.md`, `docs/alerts.md`, `docs/users.md` and `docs/architecture.md` where they say where Maintenance is; README's feature list if it names the page.

**Done when:** Maintenance opens as a tab and is gone from the sidebar; `/maintenance` and an alert's link land on the tab; a role with only `maintenance` read sees only that tab, and a role with only `printers` read doesn't see it; logging a task as done works from the tab; e2e for the redirect and both roles; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 25 of the 6.1.0 plan in PLAN.md.
```

## Phase 56 - Release

### [x] Step 26 - Real test, docs, push & v6.1.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Settings tabs as admin, editor and viewer, at desktop and phone width; old bookmarks (`/integrations`, `/hub`, `/logs`) and an alert's link.
- Logging on and off from the Logs tab.
- The slicer card: default slicer and default install from the menus, on a hub with a machine install.
- Printers, Prints and Filament sources as one table with two Bambu Cloud accounts.
- Record prints off on the Bambu LAN A1 for one print, then on again.
- The collapsible cards on the project page.
- A hub update with a connected connector: no outdated email; a manual update check: no alert.
- Catalog from the sidebar as admin, editor and viewer, and an old `/settings/catalog/filament` bookmark.
- The Printers tabs at desktop and phone width: Accessories and Maintenance, `/maintenance` and a maintenance alert's link.
- Fix anything found. CHANGELOG, version `6.1.0-alpha.3`, `pnpm version:check`; commit on `dev`, push, tag `v6.1.0-alpha.3` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green.
**Prompt:**
```
Do Step 26 of the 6.1.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 27 - Docs, push & v6.1.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` (Settings tabs, Integrations with folded cards, the machine page with System, the Printers list, a Sources table, the Catalog page, the Printers tabs, the Maintenance tab), README, CHANGELOG, version `6.1.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.1.0` on `main`. Check the run, the release and the images.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; updating 6.0.0 to 6.1.0 works.
**Prompt:**
```
Do Step 27 of the 6.1.0 plan in PLAN.md. Only document what changed since the last 6.1.0 pre-release.
Then fast-forward main to dev, push, push the v6.1.0 tag and confirm the release.
```

## Out of scope for 6.1.0 (later plans)
- Several Spoolman sources (spools are keyed by the adapter today).
- Page Sync for Manual sources (agreed: Auto only).
- Live re-sorting of the printers by Monitoring.
- System info history, charts, and alerts (disk almost full).
- Updating connectors on a schedule or in waves (Step 21 updates them all at once).
- Catalog split between the Printers and Filament pages (agreed: one page, its consumers can't be divided, ADR-0023).

---

# Plan Wiki - The complete guide

A complete GitHub wiki in plain language: how to install and deploy the app, and every page of it.

How this plan works:
- **Starts after v6.1.0 is released**, and documents the app as shipped in 6.1.0.
- **No app release and no version bump.** This plan ships no app feature, so it is the one exception to "one plan = one release". Step 3 puts the empty skeleton on the wiki to test the publish. The complete wiki goes live with the manual publish in Step 27, then with every stable release.
- **`wiki/` in this repo is the source.** A workflow publishes it to the GitHub wiki. Nobody edits the wiki on GitHub.
- **One wiki page per feature.** A feature's list, detail and form screens share a page, and its settings get their own. The Help links of Plan 6.2.0 jump to the exact section.
- Each step runs the checks for what it changed, as listed in `CLAUDE.md`. Steps that only write pages finish on `pnpm wiki:check`.

**Standard page layout.** Every feature page uses these sections, leaving out any that don't apply:
1. What this page is for, in one or two sentences
2. Screenshot
3. Who can use it (rights, and hub or account mode)
4. Before you start
5. One section per screen, covering every card, tab, table column, button and dialog
6. Fields table: what each field means, whether it is required, and an example
7. Common tasks as numbered steps
8. Related settings
9. Limits and tips
10. Problems and fixes
11. Related pages

**Every page step:**
- Reads the screen's code and its labels in `apps/web/src/locales/en`, and opens the screen in the running app. The old guides in `docs/` are a starting point, not the truth.
- Writes short sentences and everyday words, with app labels in bold exactly as they appear on screen.
- Adds the page to `wiki/_Sidebar.md` and fills in its screens in the route map.
- **Limitations found while writing get a fix or a new plan step, not a documented workaround.** App bugs and stale labels go in the step's summary.

## Phase 57 - Foundation

### [x] Step 1 - Wiki skeleton and route map  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `wiki/` with flat, uniquely named pages: `Home.md`, `_Sidebar.md` (groups: Get started, Equipment, Work, Accounting, Insights, Administration, Integrations, Help) and `_Footer.md`.
- The page template and writing guide from this plan, kept outside the published pages (`CONTRIBUTING.md` or `docs/`).
- Links between pages are written as `Printers.md#printer-details` and images as `../docs/images/printers.png`, so they also work when browsing the repo.
- One shared route-to-section map in `packages/core`, listing all 93 screens (98 addresses: five settings pages also answer on a `/sources` address that shows their General tab) and the wiki page each belongs to. Plan 6.2.0 reads the same map.
- `CLAUDE.md`: add `wiki/` to Layout.

**Done when:** the skeleton renders correctly when browsed in the repo; every screen is in the map; the map's format is agreed.
**Prompt:**
```
Do Step 1 of the Wiki plan in PLAN.md.
```

### [x] Step 2 - `pnpm wiki:check`
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A script that fails on broken page links, missing heading anchors, missing images, pages not in the sidebar, sidebar entries with no page, and map entries pointing at a heading that doesn't exist.
- A map entry whose page isn't written yet is listed as pending, not an error. `--strict` makes pending an error (turned on in Step 26).
- Runs in `.github/workflows/ci.yml`.
- `CLAUDE.md`: add `pnpm wiki:check` to Commands and to the "Finish a step" checklist.

**Done when:** each kind of broken link is caught by a test; CI runs the check; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 2 of the Wiki plan in PLAN.md.
```

### [x] Step 3 - Publish workflow  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- **Manual, by the user:** enable the wiki, create the first page on GitHub (its repository doesn't exist until then), and confirm "Restrict editing to collaborators only" is ticked.
- `scripts/wiki-publish.mjs`: turns `Page.md#a` links into `Page#a`, turns `../docs/images/x.png` into `images/x.png`, copies the images used, and mirrors the result so a page removed from `wiki/` also leaves the wiki.
- `.github/workflows/wiki.yml` with `workflow_dispatch` and `workflow_call`, and `contents: write` on that job only.
- A final job in `.github/workflows/release.yml` calls it after a successful stable release, and never for `-alpha` or `-build` tags. It has to be a job there: a release created with `GITHUB_TOKEN` doesn't trigger other workflows.
- Test that the workflow's token can push to the wiki. If it can't, stop and agree the alternative.

**Done when:** a manual run publishes the skeleton, and a second run with no changes publishes nothing; a pre-release tag doesn't publish; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 3 of the Wiki plan in PLAN.md. Tell me first what I have to do by hand on GitHub.
```

### [x] Step 4 - Screenshots for every screen
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Extend `scripts/screenshots.shot.ts` to the screens in the route map, and their key dialogs, that have no image yet (forms, settings pages, tabs, the machine page, the import flows).
- Demo data only: no real names, addresses, tokens or serial numbers.

**Done when:** `pnpm screenshots` produces every image the page steps need, and the README's images still look right.
**Prompt:**
```
Do Step 4 of the Wiki plan in PLAN.md.
```

## Phase 58 - Install and deploy

### [x] Step 5 - Choose how to run, and desktop installs
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Choose-How-to-Run:** a simple comparison of PC, Docker, NAS, server and hub, with a recommendation for each kind of user.
- **Install-on-Windows**, **Install-on-macOS**, **Install-on-Linux:** download, install, first start, autostart, where data is kept, common warnings from the operating system.
- **Install-from-Source:** requirements, `pnpm start`, updating.
- Checked against `packaging/` and `scripts/start.mjs`.

**Done when:** a new user can follow each page from download to the first screen; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 5 of the Wiki plan in PLAN.md.
```

### [x] Step 6 - Docker, NAS and servers
**Model:** Sonnet · **Effort:** High
**Scope:**
- **Docker:** compose file, volumes, ports, environment, slicer image, updates.
- **NAS:** with Docker and without it, folder permissions, which processors are supported.
- **Server-and-Remote-Access:** running on a server, public address, reverse proxy, HTTPS, what not to expose to the internet.
- Confirm with the real build files: whether the published image runs on ARM, whether a connector can run on a NAS, and what reverse proxy setup works. Anything missing becomes a new plan step.

**Done when:** every command and setting on these pages is confirmed against `Dockerfile`, `docker-compose.yml` and `.github/workflows/release.yml`; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 6 of the Wiki plan in PLAN.md.
```

### [x] Step 7 - First run and configuration
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **First-Run:** creating the first admin, the setup token, and the first things to set up.
- **Use-From-Another-Device:** opening the app on the network, firewall, phones and tablets.
- **Configuration:** every environment variable, flag and setting, with its default.

**Done when:** every variable read by the server is listed; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 7 of the Wiki plan in PLAN.md.
```

### [x] Step 8 - Updates, backups and moving
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Updates:** in-app updates, Docker, source installs, pre-releases, going back to an earlier version.
- **Backups-and-Restore:** scheduled, manual and pre-update backups, and how to restore one.
- **Move-or-Uninstall:** moving to a new computer, and removing the app with or without its data.

**Done when:** a backup restored by following the page works; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 8 of the Wiki plan in PLAN.md.
```

### [x] Step 9 - Hub and connector setup
**Model:** Sonnet · **Effort:** High
**Scope:**
- **Hub-Setup:** what the hub is, when to use it, turning it on, the public address, company IT notes.
- **Connector-Setup:** installing on each system, pairing, what it syncs, updating, removing.

**Done when:** a connector can be paired by following the pages; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 9 of the Wiki plan in PLAN.md.
```

### [x] Step 10 - Help and shared concepts
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Troubleshooting:** symptoms and fixes, and where to find the logs.
- **FAQ** and **Glossary**.
- **Sources-and-Sync:** what a source is, data types, Auto and Manual sync.
- **Archive-and-Delete:** archive, restore, delete and bulk actions.

**Done when:** the feature pages can link here instead of repeating these topics; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 10 of the Wiki plan in PLAN.md.
```

## Phase 59 - Equipment

### [x] Step 11 - Dashboard and Printers
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Dashboard:** the Home page, Customize, and each widget.
- **Printers:** the list, add and edit form, and printer details with every card and dialog.
- **Printers-Settings:** General and Sources tabs.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 11 of the Wiki plan in PLAN.md.
```

### [x] Step 12 - Accessories and Maintenance
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Accessories:** the tab, add and edit form, details, install history, and putting one on a printer.
- **Maintenance:** the tab, what is due, logging work as done, and the task details and form.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 12 of the Wiki plan in PLAN.md.
```

### [x] Step 13 - Filament
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Filament:** the spools list, add and edit form, spool details, adjusting weight, and unlinking from a source.
- **Filament-Settings:** General and Sources tabs.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 13 of the Wiki plan in PLAN.md.
```

### [x] Step 14 - Catalog and presets
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Catalog:** the Printers and Filament views, and the brand, model and material forms.
- **Presets:** the three preset kinds, how presets arrive, and the preset details page.
- **Catalog-Settings:** Sources, Consumers and Preset library tabs.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 14 of the Wiki plan in PLAN.md.
```

## Phase 60 - Work

### [x] Step 15 - Projects
**Model:** Sonnet · **Effort:** High
**Scope:**
- **Projects:** the grid and list, filters, scanning folders, the project form, and project details with the gallery, 3D preview, plates, costs, prints, quotes, orders, files and every file dialog.

**Done when:** every screen of this feature in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 15 of the Wiki plan in PLAN.md.
```

### [x] Step 16 - Project settings and folders
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Projects-Settings:** General, Sources and Consumers tabs, scanning and limits, hub devices, deleted project files.
- **Project-Folders:** adding and editing a folder, layout, example, slicing, rescan, and who can edit.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 16 of the Wiki plan in PLAN.md.
```

### [x] Step 17 - Prints
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Prints:** the list, add and edit form, and print details.
- **Filament-Review:** the review table, assigning spools, Don't track, and accepting suggestions.
- **Prints-Settings:** General and Sources tabs.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 17 of the Wiki plan in PLAN.md.
```

## Phase 61 - Accounting and insights

### [x] Step 18 - Quotes
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Quotes:** the list and the quote form, with print setup, pricing, production cost, price, and creating an order.
- **Quotes-Settings:** costs, printers and accessories, with how each value affects a price.

**Done when:** every screen of these features in the route map points to a real section; a worked price example matches the app; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 18 of the Wiki plan in PLAN.md.
```

### [x] Step 19 - Orders and clients
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Orders:** the list, form, details, statuses, price, cost and margin.
- **Orders-Settings:** order statuses.
- **Clients:** the list, form and details.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 19 of the Wiki plan in PLAN.md.
```

### [x] Step 20 - Stats and alerts
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Stats:** filters, each stat card, the chart, the breakdown tables, and Export CSV.
- **Alerts:** Needs attention, history, alert details, snooze and dismiss.
- **Alerts-Settings:** thresholds, email and ntfy.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 20 of the Wiki plan in PLAN.md.
```

## Phase 62 - Settings and administration

### [x] Step 21 - Settings, account and sign-in
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Settings-General:** General, Appearance, Branding, Network, This server, Backup & export, About & updates.
- **My-Account:** name and password, delivery, and alerts.
- Once the My-Account page exists, turn the plain bold **My account** and **My delivery** mentions in `wiki/Alerts.md` (found in Step 20) into links to it, and check `wiki/Alerts-Settings.md` for the same.
- **Sign-In:** signing in, and creating the admin account.

**Done when:** every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 21 of the Wiki plan in PLAN.md.
```

### [x] Step 22 - Integrations
**Model:** Sonnet · **Effort:** High
**Scope:**
- **Integrations:** the page, adding and editing an integration, the sync log.
- **Bambu-Cloud**, **Bambu-LAN**, **Moonraker**, **OctoPrint**, **PrusaLink**, **Spoolman:** setup, what each one reads, and its limits.
- **Slicers:** managed and installed slicers, server slicing, and the slicer program path.
- Add the supported printers matrix, kept in line with README.

**Done when:** every screen of this feature in the route map points to a real section; each guide matches its adapter in `packages/adapters`; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 22 of the Wiki plan in PLAN.md.
```

### [x] Step 23 - Users, roles, data and logs
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Users:** the list, adding a user, resetting a password, the user page, and the first admin.
- **Roles:** the list, the role form, and what every right allows.
- **Import-and-Export:** spreadsheet import, export, slicer zip import, and source review.
- **Logs:** the Logs tab, its levels, and Logs settings.

**Done when:** every right in the role form is explained; every screen of these features in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 23 of the Wiki plan in PLAN.md.
```

### [x] Step 24 - Hub management
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Hub-Management:** the devices table, pairing, the machine page with every card, hub settings, and the preset library.

**Done when:** every screen of this feature in the route map points to a real section; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 24 of the Wiki plan in PLAN.md.
```

## Phase 63 - Finish

### [x] Step 25 - One source for user docs
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Each user guide in `docs/` becomes a short pointer to its wiki page. Keep the files: installed versions open `docs/projects.md`, `docs/logs.md` and `docs/hub.md` from their Help links.
- `docs/architecture.md`, `docs/adr/`, `docs/brand/` and `docs/images/` stay.
- Fix "Settings → Alerts" in `docs/alerts.md` and `docs/configuration.md` (found in Step 20): the alerts settings open from the gear on **Alerts**, not from Settings. Search `docs/` and `wiki/` for other copies (`wiki/Filament-Settings.md`, `wiki/Maintenance.md`).
- README: the Documentation section and feature links go to the wiki.
- `CONTRIBUTING.md`: add the wiki rule.
- `CLAUDE.md`: "Docs follow the code" names `wiki/` as the place for user docs.

**Done when:** no user guide exists in two places; no link in README or `docs/` is broken; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 25 of the Wiki plan in PLAN.md.
```

### [x] Step 26 - Full review against the app
**Model:** Opus · **Effort:** High
**Scope:**
- Walk all 93 screens at desktop and phone width with the wiki open beside them, as admin, editor and viewer.
- Fix wrong labels, missing fields, missing dialogs and unclear wording.
- Turn on `pnpm wiki:check --strict` in CI.

**Done when:** every screen is reviewed; `--strict` passes with nothing pending.
**Prompt:**
```
Do Step 26 of the Wiki plan in PLAN.md. Report each screen as you finish it.
```

### [x] Step 27 - First publish
**Model:** Haiku · **Effort:** Low
**Scope:**
- Run the publish workflow by hand from `dev`.
- On the live wiki, check Home, the sidebar, the footer, images, links between pages, and section anchors.

**Done when:** the wiki is live and every check passed.
**Prompt:**
```
Do Step 27 of the Wiki plan in PLAN.md. Ask me before running the publish.
```

## Out of scope for the Wiki plan (later plans)
- **Found while writing Step 6, each needs its own plan step** (the wiki pages state today's behaviour and must be updated when these are fixed):
  - **First admin from another device in Docker.** **Planned: Plan 6.3.0, Step 1b.** The shipped `docker-compose.yml` (`HOST: 0.0.0.0`, no `APP_PASSWORD`) answers `403 forbidden_host` to every address except `localhost` until the first admin exists, yet the log offers a setup token "from another device". A phone on the LAN can't reach the setup page unless `APP_ALLOWED_HOSTS` names the server's address.
  - **ARM image.** `release.yml` builds the Docker image for x64 only (no `platforms:`, no QEMU), so ARM NAS devices and Raspberry Pi can't pull it. Publish `linux/arm64` too, or decide it stays unsupported. **Planned: Plan 6.3.0, Step 4** (with the connector image, native ARM runners, slicers greyed out on ARM, ADR-0024) **and Step 3** (the app's `linux-arm64` archive).
  - **Connector on a NAS.** **Planned: Plan 6.3.0** (pairing by environment variables, Docker for NAS and servers, a systemd archive for a Pi or a server without Docker, no LAN status page, sync folder answers and change user from the hub: agreed with the user, written in Steps 1, 2 and 7). The connector is packaged for desktops only (Windows, macOS, Linux x64 with an app menu and an autostart `.desktop` file), its pair page answers on `127.0.0.1:4301` only, and there is no ARM build or Docker image. A headless or ARM NAS can't be paired. `docs/hub.md` still says a NAS "joins by running a small connector".
  - **File owner in Docker.** **Planned: Plan 6.3.0, Step 4** (`PUID`/`PGID`, one start script for the app and connector images, agreed with the user). The image runs as `root`, so files and folders the app creates in a mounted project folder belong to `root` on the NAS. Add a way to pick the user (`PUID`/`PGID` or `user:`).
- **Found while writing Step 8, each needs its own plan step** (the wiki pages state today's behaviour and must be updated when these are fixed):
  - **Rollback is limited.** **Planned: Plan 6.3.0, Step 8** (a backup before every migration on every install, rollback guided by the app in Docker, history stays at 5; agreed with the user). Only the last 5 in-app updates can be rolled back, and only while their `update-…` backup exists (an installed app also needs that version's folder). Docker and NAS installs have no in-app update or rollback, so going back means setting the older image tag and restoring a backup by hand. Decide whether Docker gets a rollback path, and whether more history is kept.
  - **A backup leaves out settings that live outside the database.** **Planned: Plan 6.3.0, Step 8b** (public address into the database, host and port stay per machine, slicers reinstalled after a restore, `models/` added, a guard test; agreed with the user). `config.json` (saved host, port, public address) and the slicers installed from the app (`slicers/`) aren't in a backup, so a move or restore means setting them again. Add them to the backup, or move the settings into the database.
  - **A newer backup is refused by format, not by app version.** **Planned: Plan 6.3.0, Step 8c** (compare migrations at restore and at start; agreed with the user). `stageRestore` only compares the backup's `FORMAT`, so a backup made by a newer app version with the same format loads into an older app, whose database migrations may not match. Store the app version in the manifest and refuse a newer one.
  - **Restore needs a manual restart.** **Planned: Plan 6.3.0, Step 8d** (restore and restart in one go, a banner while one waits, Docker exits non-zero; agreed with the user). The app says "Restart the app" and the user must find **Restart server** (or `docker compose restart app`). Offer a restart button right in the restore message, and check that it applies the restore in Docker.
  - **Restore on a new install needs a temporary admin.** **Planned: Plan 6.3.0, Step 8e** (restore from the first-run screen, pick a zip from `backups/`, uploads streamed to disk; agreed with the user). Upload and restore sit behind sign-in, so a fresh install must create a throwaway first admin before restoring (files over 2 GB can only be copied into `backups/` by hand). Offer restore from the first-run screen, and a way past the 2 GB upload limit.
  - **Move or uninstall leaves things by hand.** **Planned: Plan 6.3.0, Step 8f** (Uninstall… in the app on every install, the Windows uninstaller asks about data and removes autostart, undo restore and a self-cleaning `pre-restore`) **and Step 7b** (connectors follow the hub's new address); agreed with the user. Uninstall keeps the data folder and, on macOS and Linux, the user must delete the program folders and autostart entries themselves. Consider an uninstall command or a **Remove all data** option, and a `pre-restore` folder that cleans itself up.
- **Found while writing Step 9, each needs its own plan step** (the wiki pages state today's behaviour and must be updated when these are fixed):
  - **Removing a connector is by hand on macOS and Linux, and leaves the hub entry.** **Planned: Plan 6.3.0, Step 7c** (unpair tells the hub, Remove this computer, uninstallers; with the stale label below) **and Step 7d** (replace a machine with a new computer); agreed with the user. No uninstall command: the user deletes the program folder, the launcher entry and the autostart file, and the device stays in Hub management as offline until an admin revokes it. Unpair on the connector doesn't tell the hub. Add an uninstall (or **Remove this computer**) that unpairs, removes the autostart entry and, if asked, the data and sync folders; unpair should also remove the device on the hub when it is online.
  - **Stale label in the connector.** **Planned: Plan 6.3.0, Step 7c.** `connector.json` (`pair.errors.hubOff`, `user.errors.hubOff`) says an admin turns the hub on in "Settings → Server", but the **Hub** switch is in **Settings → General**. Fix the string.
  - **The connector asks for a desktop.** Linux needs an application menu to open the pair page, so a headless Linux machine can't be paired. **Planned: Plan 6.3.0** (connector on ARM, Docker and a NAS); same item as "Connector on a NAS" above.
- **Found while writing Step 12, needs its own plan step** (the wiki pages state today's behaviour and must be updated when this is fixed):
  - **Accessories raise no warranty alert.** **Planned: Plan 6.2.0, Step 3b** (agreed with the user). An accessory has **Warranty ends** and **Warranty notes**, but `warranty_ending` in `apps/server/src/alerts/evaluate.ts` only checks printers (30 days ahead). Add accessories to the check (not archived, same lead time, one alert per accessory, resolved on archive like printers), show the accessory's name in the alert, and cover it with tests. Then update `wiki/Accessories.md` (the **Warranty ends** row), the alerts docs and the Alerts wiki page.
  - **Maintenance logs can't be seen, edited or deleted.** **Planned: Plan 6.2.0, Step 3c** (History list, edit and delete, Write for own records and Manage for any, `doneBy`; agreed with the user). **Log done** saves a record (date, cost, notes, usage at that time), but no screen lists the records: only **Last done** shows. A wrong date, cost or note can't be fixed. Add a **History** list of logged work to the task page and to each printer's and accessory's page (date, who, cost, notes), and let a user with **Maintenance** **Manage** edit the date, cost and notes of a record or delete it (the due date recounts from the previous record). Then update `wiki/Maintenance.md` (**Log maintenance done**, **Task details**, Limits), `wiki/Printers.md`, `wiki/Accessories.md`, `wiki/Archive-and-Delete.md` (it says maintenance records can't be deleted) and `docs/printers.md`.
- **Found while writing Step 15, needs its own plan step** (the wiki page states today's behaviour and must be updated when this is fixed):
  - **Collections can't be made or edited in the app.** **Planned: Plan 6.2.0, Step 3d** (collections become tags and are removed; agreed with the user). The **Filter by collection** list on **Projects** only shows when a collection exists, but only the API (`/api/collections`) creates one. Add a place in the app to create, rename, fill and delete collections, or take the filter out. Then update `wiki/Projects.md` (the **Filter by collection** row).
  - **Scan folders shows to people who can't use it.** **Planned: Plan 6.2.0, Step 3e** (hidden without Write; agreed with the user). The button has no **Write** check, but `POST /api/projects/scan` needs **Write** on **Projects**, so a reader presses it and gets **Couldn't start the scan.** Hide it without **Write** (as **New project** is), or let a reader scan. Then fix the rights table in `wiki/Projects.md`.
- **Found while writing Step 22, each needs its own plan step** (the wiki pages state today's behaviour and must be updated when these are fixed):
  - **A slicer on this computer slices only once its program path is typed in, and nothing says so.** **Planned: Plan 6.2.0, Step 3g** (found automatically, greyed out with the reason when not; agreed with the user). A new Bambu Studio or OrcaSlicer install on this server never fills in **Slicer program**. **Use as slicer** looks on, but `available()` in `apps/server/src/integrations/capabilities.ts` drops slicing until that path exists. The only hint, `integrations:slicer.pathHint`, still says it is "used by Open in slicer", a button removed in 5.6.0. Detect the program like the config folder (the `desktop` descriptor already knows the install paths), or say on the card that slicing needs it, and reword the hint. Then update the **A slicer installed on this server** section of `wiki/Slicers.md`.
  - **`docs/open-in-slicer.md` shows a broken Windows path** (`C:\Program Files\Bambu Studioambu-studio.exe`), and `docs/bambu-cloud.md` says **Track usage** on spools is on by default, but a new account saves it off. Step 25 turns both guides into pointers, so only check that the wiki is right. **Done:** checked with the user's review of this list; `wiki/Slicers.md` has the right path and `wiki/Bambu-Cloud.md` says **Track usage** is off for a new account. No step needed.
- **Found while reviewing in Step 26, each needs its own plan step** (the wiki pages state today's behaviour and must be updated when these are fixed):
  - **Pages open by their address without the right.** **Planned: Plan 6.2.0, Step 3f** (one guard per route, a neutral message for hidden items, a route test and a viewer e2e; agreed with the user). The module settings pages send someone without the right back, but other pages don't. A Viewer who types or bookmarks an address gets a form with **Save**, and saving shows only the banner **Your role doesn't allow that.** This happens on every add and edit form (printers, accessories, maintenance tasks, spools, catalog brands, models and materials, projects, prints, quotes, orders, clients), `/integrations/new` and `/integrations/$id/edit`, `/projects/settings/folders/*` and `/users/roles/*`. An alert or a computer the person may not see shows an empty **Alert** page, or **This device doesn't exist anymore.** Guard these routes as `ConfigPage` does (send back to the list, or show the form read-only), and say "You can't open this" instead of "doesn't exist" when the item exists. Then update the **Signing in** items of `wiki/Troubleshooting.md`.
- Translated wiki pages (only EN ships for now). **Decided with the user: not in 6.2 or 6.3.** They come with the app's first second language, in that language's own plan: the app's locale files, the wiki pages in a folder per language, Help links that pick the user's language with English as fallback, and `pnpm wiki:check` checking that each translation exists and isn't older than its English page.
- A separate documentation website that search engines can find. GitHub only lets them index wikis with 500 or more stars. **Planned: Plan 6.2.0, Step 0** (a site built from `wiki/` on GitHub Pages, the wiki stays as a mirror, Help links open the site; agreed with the user).
- Reading the guide inside the app without internet. **Planned: Plan 6.2.0, Step 0b** (the built site ships with the app at `/guide/`, Help opens it; agreed with the user).

---

# Plan Wiki Install - One page per install

The wiki's install pages follow the five ways to install the app: **Windows**, **macOS**, **Linux**, **Docker** and **from source**. A NAS or a server is a machine, not a way to install, so it gets no page of its own: a NAS with Docker follows the Docker page, a Windows NAS the Windows page, a NAS without Docker the source page. What the NAS page says moves to the page it belongs to. **Server and remote access** becomes **Public access**, because it is about reaching any install from the internet, not about a kind of machine.

How this plan works:
- **Starts after the Wiki plan, before Plan 6.2.0**, so the Help links of 6.2.0 and the wiki changes of 6.3.0 build on the new pages.
- **No app release and no version bump**, as in the Wiki plan. The pages go live with a manual publish in Step 3, then with every stable release.
- **Nothing is lost, nothing is left behind.** Every fact on `NAS` and `Server-and-Remote-Access` lands on another page, then both files are deleted, with no pointer pages (the user's decision). The app's route map points at neither page, so no Help link changes, and the publish (`scripts/wiki-publish.mjs`) empties the wiki before copying, so the old pages disappear from the live wiki too. `docs/wiki-guide.md` says a pointer page is only needed for a page the route map points at, as `CLAUDE.md` does.
- Each step runs the checks for what it changed, as listed in `CLAUDE.md`.

## Phase 63b - Install pages by system

### [x] Step 1 - The NAS page moves into the install pages
**Model:** Sonnet · **Effort:** High
**Scope:**
- **Docker:** a section **On a NAS** (Synology Container Manager, QNAP Container Station, a normal NAS folder for `/data` instead of a volume, mounting the 3D files folder), the **Folder permissions** of the container (runs as `root`, created files belong to `root`, `:ro`), and the `no matching manifest` fix for ARM.
- **Install-from-Source:** a section for a NAS or a machine with no desktop (Node 22, `HOST=0.0.0.0` with `APP_ALLOWED_HOSTS`, start at boot with the NAS task scheduler or a service, runs as the user who starts it, ARM is untested, no slicing on ARM).
- **Project-Folders:** network shares and live updates (no change events over SMB or NFS, **Scan folders**), because it is true for every install, a Windows PC with a mapped drive too. Docker and source pages link there.
- **Configuration:** the data folder stays on the machine's own disk, never on a network share.
- **Connector-Setup:** what a NAS can do today (no connector, mount its folders into the hub instead), without the link to `NAS`.
- **Use-From-Another-Device:** the firewall table's NAS row becomes "Docker host" or is covered by Linux.
- **Choose-How-to-Run:** the table lists the five installs. A short "On a NAS or home server" line says which page to follow (Docker if it has Docker, otherwise the page for its system). The hub, use from another device and public access move under "After you install", because they add to any install.
- Delete `NAS.md`, and take it out of `WIKI_PAGES` and `_Sidebar.md`. Every link to `NAS.md` in `wiki/`, `docs/` (`docs/install.md`, `docs/wiki-guide.md`) and README ("Docker (NAS)") goes to the right page.
- Since the route map changes: `pnpm wiki:check`, lint and `pnpm typecheck`.

**Done when:** every fact of the old NAS page is on another page; `NAS.md` is gone and nothing links to it; `pnpm wiki:check --strict`, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 1 of the Wiki Install plan in PLAN.md. Show me where each section of the NAS page goes before you move it.
```

### [x] Step 2 - Public access
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Rename `Server-and-Remote-Access` to `Public-Access`, title **Public access**. The intro says it is for any install that must be reached from the internet (reverse proxy, HTTPS, the public name, what not to expose, VPN), not "run it on a server". Its "Before you start" names Docker and source installs without `NAS.md`.
- The page's headings stay as they are, so the anchors other pages use (`#first-admin-through-the-public-name`, `#what-not-to-expose`, `#problems-and-fixes`) only change page name.
- No pointer page: the old file is renamed, not copied. Update `WIKI_PAGES`, `_Sidebar.md` (after **Use from another device**), the Glossary, every link in `wiki/` and `docs/`, and `docs/wiki-guide.md` (its page list, and the pointer-page rule as said at the top of this plan).

**Done when:** `Server-and-Remote-Access.md` is gone and nothing links to the old name; `pnpm wiki:check --strict`, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 2 of the Wiki Install plan in PLAN.md.
```

### [x] Step 3 - Review and publish
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Read the **Get started** pages in sidebar order as a new user, once for each of the five installs, plus a NAS with Docker and a NAS without it. Each path reaches the first admin without a dead end or a missing step.
- Run the publish workflow by hand from `dev`, after asking. On the live wiki check the sidebar, the anchors that moved, and that `NAS` and `Server-and-Remote-Access` are gone.

**Done when:** every path was followed; the wiki is live; the old pages are gone from it.
**Prompt:**
```
Do Step 3 of the Wiki Install plan in PLAN.md. Ask me before running the publish.
```

---

# Plan 6.2.0 - Help on every page, and fixes

Every app page gets a Help icon that opens the matching section of the guide. The guide is also published as a documentation website that search engines index (Step 0), and Help links go there. The app limits found while writing the wiki get fixed (Phase 64b, agreed with the user one by one). Needs the Wiki plan and the Wiki Install plan finished.

## Phase 64 - Help links

### [x] Step 0 - Documentation site  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** GitHub lets search engines index a wiki only from 500 stars, and the wiki's own search is weak. Agreed with the user: build a site from the same `wiki/` folder, and point the Help links at the site.
**Scope:**
- **One source, two outputs.** `wiki/` stays the only source. A static site (VitePress: fits the JS stack, built-in local search, light and dark themes; one dev-only dependency, reason in the commit) is built from it and published to GitHub Pages (`emanuelmoniz.github.io/3d-maker-suite`, or the URL Pages gives). The GitHub wiki keeps being published as a mirror, so links to it keep working.
- **The build converts, the source doesn't change:** wiki links (`Page.md`, `Page.md#anchor`) become site links, `_Sidebar.md` becomes the site's sidebar, `_Footer.md` its footer, images from `wiki/images` are copied. Headings get the same anchors as on GitHub (GitHub's slug rules), so `pnpm wiki:check`'s anchor checks hold for both, and the route map's sections work on the site.
- **Publishing:** `.github/workflows/wiki.yml` builds and deploys the site in the same run as the wiki (by hand, and from `release.yml` after a stable release; pre-releases publish neither). `wiki:check --strict` runs first, as today.
- `packages/core/src/links.ts`: `DOCS_URL` (the site) next to the wiki's URL, for Step 1.
- README (Documentation section and feature links), `CONTRIBUTING.md`, `CLAUDE.md` and `docs/wiki-guide.md`: the site is where users read the guide; `wiki/` is still where it is written.
- Spike first: VitePress on a copy of `wiki/` (links, sidebar, anchors, search, build time); if it doesn't fit, say why and propose another generator before going on.
- Tests for the link and sidebar conversion (`scripts/`), lint, `pnpm typecheck`.

**Done when:** a manual run publishes the site and the wiki from `dev`; every page, image and anchor on the site works; search finds a word from a page body; the site's pages can be indexed (no `noindex`, a sitemap); tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 0 of the 6.2.0 plan in PLAN.md. Show me the spike before you set up the workflow, and ask me before the first publish.
```

### [x] Step 0b - The guide inside the app
**Model:** Sonnet · **Effort:** Medium
**Why:** the online site needs internet, can be blocked on a company network, and always shows the newest version, so someone on an older install reads about buttons they don't have. The site from Step 0 is static and small (text about 0.5 MB, screenshots about 8 MB). Agreed with the user: ship it with the app, and Help opens that copy.
**Scope:**
- The release build (`packaging/build.mjs`, the `Dockerfile`) builds the site from the tagged `wiki/` and puts it in the app; the server serves it at `/guide/`, readable without sign-in (the sign-in and first-admin screens link to it; Step 1b of 6.3.0 keeps it reachable before the first admin). Screenshots converted to WebP in the site build to keep the size down; say the added size in the commit. The connector doesn't get it.
- Each page shows the app's version and a **Newest version online** link to the public site (`DOCS_URL`).
- `pnpm dev` serves it too (built on demand, or a link to the public site when not built, said in the console).
- Tests: `/guide/` serves a page, an image and a section anchor; it works with no network; no sign-in needed. The e2e check for one Help target opening locally.
- Wiki: `Home` and `FAQ` (the guide is inside the app, matching its version), `Configuration` if a setting or path is added.

**Done when:** an installed app and the Docker image open the guide at `/guide/` with no internet, matching their version, with a link to the newest online; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 0b of the 6.2.0 plan in PLAN.md. Tell me the size the guide adds to the installers and the image.
```

### [x] Step 1 - Help icon in the page header  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- `packages/core/src/links.ts`: add `docsUrl(page, section)`: Help links open the documentation site served by the app at `/guide/` (Step 0b), matching the installed version and working offline; the public site (`DOCS_URL`, Step 0) is a link from there (agreed with the user).
- A `HelpLink` component: the `CircleHelp` icon with a 36 px target, the existing `common:help` text as `title` and `aria-label` (the `SettingsLink` pattern), opening in a new tab with `rel="noreferrer"`.
- `apps/web/src/components/PageHeader.tsx`: show it after the title and badge, outside the heading. It finds the current route in the shared route map, so pages need no new prop.
- Nested headers inside Settings show no second icon: the Settings header already links to the open tab.
- Keep the existing header rules: `e2e/v13.e2e.ts`, `e2e/projects-scan-header.e2e.ts` and `e2e/settings-tabs.e2e.ts`.

**Done when:** Help opens the right section of the documentation site on every page that has a header, at desktop and phone width; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 1 of the 6.2.0 plan in PLAN.md.
```

### [x] Step 2 - Card help and the sign-in screens
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- `apps/web/src/components/Section.tsx`: the `help` prop takes a guide page and section (opened on the documentation site) instead of a path in `docs/`.
- `apps/web/src/pages/settings/ConfigPages.tsx`: point the Project folders, Logs and Hub cards at the documentation site (`docsUrl`).
- `apps/web/src/pages/auth/AuthPages.tsx`: a Help link on the sign-in and first-admin screens, which have no page header.

**Done when:** no link in the app points to `docs/` on `main`; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 2 of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3 - Guards
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- A unit test that walks the app's routes and fails if a page has no entry in the route map, so a new page can't ship without help.
- An e2e spec: the icon stays on screen from 320 to 1440 px, works by keyboard, has the name "Help", and its address matches the map.

**Done when:** adding a route without a map entry fails the test; tests, lint, `pnpm typecheck` and `pnpm wiki:check --strict` pass.
**Prompt:**
```
Do Step 3 of the 6.2.0 plan in PLAN.md.
```

## Phase 64b - Fixes from the wiki review

Found while writing the Wiki plan ("Out of scope for the Wiki plan"). Each step updates the wiki page that states today's behaviour, in the same commit.

### [x] Step 3b - Warranty alert for accessories
**Model:** Sonnet · **Effort:** Medium
**Why:** an accessory has **Warranty ends**, but `warranty_ending` in `apps/server/src/alerts/evaluate.ts` only checks printers, so an accessory's warranty runs out silently.
**Scope (agreed with the user):**
- Same rule as printers: not archived, `WARRANTY_LEAD_DAYS` (30) ahead, one alert per accessory; resolved when the date passes or changes, or the accessory is archived.
- The alert names the accessory and, when it is attached to one, its printer ("AMS 2 Pro on A1: 12 days left"); its action opens the accessory's page.
- Same kind (`warranty_ending`) and module (Printers), so who gets it and email and ntfy delivery work unchanged. Texts through i18n.
- Tests: due, not due, archived, past date, one per accessory, with and without a printer.
- Wiki: `Accessories` (the **Warranty ends** row), `Alerts`, `Alerts-Settings`.

**Done when:** an accessory whose warranty ends within 30 days raises one alert that opens it; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3b of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3c - Maintenance history: see, edit and delete records  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** **Log done** saves a record (`maintenance_tasks`: date, cost, notes, usage at that date), but no screen lists them, only **Last done** shows. A wrong date, cost or note can't be fixed, and a wrong date shifts when the task is next due. Records don't keep who logged them.
**Scope (agreed with the user):**
- **History** list on the maintenance task's page and in the Maintenance section of each printer's and accessory's page: date, done by, cost, notes, usage at that time (hours, prints), newest first.
- **Edit** date, cost and notes. A new date recomputes the usage at that time (`usageOf` / `accessoryUsageOf`, as **Log done** with a past date does). The next due date follows, because it counts from the latest record.
- **Delete** with a confirmation that says the due date then counts from the previous record. A record on the wrong printer is deleted and logged again (the dialog says so); no move.
- **Rights:** **Write** on Maintenance edits and deletes the records its user logged; **Manage** any record. Server-side checks, and the buttons follow them.
- **Who logged it:** a new `doneBy` column (user id, `set null` when the user is deleted), filled by **Log done** from now on; older and imported records show "—". Back up the DB before editing `packages/db/src/schema.ts`; a Drizzle migration.
- Texts through i18n; dates and costs locale-aware.
- Tests: list order; edit recomputes usage and the due date; delete falls back to the previous record; Write can change only its own, Manage any, Read none; `doneBy` filled. The e2e spec for the history on a task and a printer page.
- Wiki: `Maintenance` (**Log maintenance done**, **Task details**, Limits), `Printers`, `Accessories`, `Archive-and-Delete` (maintenance records can now be deleted).

**Done when:** every logged record is listed where its task, printer and accessory are shown, and can be corrected or deleted by its author or a manager, with the due date following; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3c of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3d - Collections become tags
**Model:** Sonnet · **Effort:** Medium
**Why:** **Filter by collection** on **Projects** shows only when a collection exists, but only the API (`/api/collections`, in `apps/server/src/routes/tags.ts`) creates or fills one. Tags already group projects (name, color, set from the project form, **Filter by tag**, managed in Settings), so a second way to group is not worth a screen.
**Scope (agreed with the user):**
- **Migration** (back up the DB before editing `packages/db/src/schema.ts`): each collection becomes a tag with the same name (an existing tag of that name, case-insensitive, is reused; new ones get the default color), tagged on the same projects. Descriptions are dropped (no screen showed them). If any collection existed and tags are off, tags are turned on, so nothing disappears.
- Remove `collections` and `collection_projects`, the `/api/collections` endpoints, the filter on **Projects**, and the collection code in `apps/server/src/lib/auth.ts`, `apps/server/src/lib/dependents.ts`, `apps/web/src/lib/projects.ts`, `apps/web/src/lib/tags.ts` and their tests and locale keys.
- CHANGELOG: `/api/collections` is removed; tags replace it (API change for scripts only; no screen used it, so a minor version, agreed).
- Tests: the migration with a new tag, a reused tag, tags off with collections (turned on), and none (left off); the projects list no longer offers the filter.
- Wiki: `Projects` (the **Filter by collection** row goes; grouping is done with tags). `docs/architecture.md` (API list).

**Done when:** no collection code or table is left; existing collections show up as tags on the same projects; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3d of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3e - Scan folders only for Write
**Model:** Sonnet · **Effort:** Low
**Why:** **Scan folders** on **Projects** has no **Write** check, but `POST /api/projects/scan` needs **Write** on **Projects** (a scan creates and updates projects and asks connected machines to re-index), so a reader presses it and gets **Couldn't start the scan.**
**Scope (agreed with the user):**
- Hide **Scan folders** without **Write** on **Projects**, as **New project** is. Readers lose nothing: folders are watched and rescanned on their schedule.
- Check the other header and card buttons on **Projects** and the project page for the same mistake (shown without the right, refused by the server) and fix them the same way. The app-wide sweep is in Step 3f.
- Tests: the button for Read, Write and Manage; the e2e spec for the Projects header as a viewer.
- Wiki: the rights table in `Projects`.

**Done when:** a reader sees no action on Projects that the server refuses; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3e of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3f - Every page checks the right it needs  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** only the module settings pages (`ConfigPage`) and a few others (Catalog, Printers tabs) send someone without the right back. A Viewer who types or bookmarks an add or edit form gets **Save**, and saving shows only **Your role doesn't allow that.** It happens on every add and edit form (printers, accessories, maintenance tasks, spools, catalog brands, models and materials, projects, prints, quotes, orders, clients), `/integrations/new`, `/integrations/$id/edit`, `/projects/settings/folders/*` and `/users/roles/*`. An alert or computer the person may not see shows an empty **Alert** page, or **This device doesn't exist anymore.** The server already refuses; this is about what the person sees.
**Scope (agreed with the user):**
- **One guard, declared per route:** each route states the module and level it needs; one wrapper in the route tree enforces it. `ConfigPage`, `CatalogPage` and `PrintersPage` move to it.
- **Without the right:** an edit form the person can read goes to the item's page, an add form to its list, both with "Your role can't change this."; a module or admin area with no right at all shows "You can't open this" with a link home.
- **An item the person may not see:** one neutral message, "This doesn't exist, or you can't open it.", for missing and hidden items alike, so private projects and other people's alerts don't reveal that they exist (the API's 404 there stays).
- **Buttons follow the same rights:** while declaring each route, check its page's actions (the app-wide sweep Step 3e leaves here) and hide any the server would refuse.
- **Guards:** a unit test walks the route tree and fails when a form or admin route declares no right (next to Step 3's Help map test); an e2e spec signs in as Viewer and opens every form address, expecting the redirect or the "can't open" page.
- Texts through i18n.
- Wiki: the **Signing in** items of `Troubleshooting`, `Roles` (what a Viewer gets from a form link).

**Done when:** no form opens with **Save** for someone who can't save it; hidden and missing items look the same; a new route without a declared right fails the test; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and the e2e specs pass.
**Prompt:**
```
Do Step 3f of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3g - Find the slicer program on this computer
**Model:** Sonnet · **Effort:** Medium
**Why:** a Bambu Studio or OrcaSlicer install on this server never fills in **Slicer program**, and `available()` in `apps/server/src/integrations/capabilities.ts` drops slicing until that path exists, while **Use as slicer** looks on and nothing says why. The hint `integrations:slicer.pathHint` still says the path is "used by Open in slicer", removed in 5.6.0. The finder that knows the install paths (`packages/host/src/findSlicers.ts`: registry, Applications, Flatpak) already fills the program on connectors; the server uses it only for the config folder (`apps/server/src/integrations/deviceCatalog.ts`).
**Scope (agreed with the user):**
- **Fill it automatically.** When a slicer is added on this server, and at each start when the path is empty or no longer exists (a slicer update moved it), set **Slicer program** from `findSlicers`. A path the user typed wins while it exists. Managed slicers already know theirs and don't change.
- **Say it when it can't be found.** **Use as slicer** is greyed out with the reason ("Slicing needs the slicer program. It wasn't found on this computer. Type its path below."), instead of looking on.
- **New hint:** found automatically; type it only when the slicer is somewhere else (an AppImage, a portable copy).
- Texts through i18n.
- Tests: found on add; refound after the old path vanished; a typed path kept; not found greys out **Use as slicer** with the reason (mocked finder).
- Wiki: `Slicers` (**A slicer installed on this server**, the **Slicer program** row).

**Done when:** a slicer installed in the usual place on this computer slices with no path typed; when it can't be found the card says why; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3g of the 6.2.0 plan in PLAN.md.
```

### [x] Step 3h - Slice with a Flatpak slicer on this computer
**Model:** Sonnet · **Effort:** Medium
**Why:** Step 3g finds a slicer's program on this server's computer, but a Linux Flatpak install runs through `flatpak run <id>`, not a program path. `findSlicers` finds it, yet `slicerPath` holds one path, so 3g skips it and the card says the program wasn't found, with nothing to type that works (found while doing Step 3g; agreed with the user).
**Scope (to confirm with the user before starting):**
- Let a local slicer run through a command with arguments (`flatpak run <id>`), so a Flatpak install is found and slices with no path typed; the slice queue (`apps/server/src/projects/sliceQueue.ts`) and `available()` in `capabilities.ts` read it.
- A typed path still wins while it exists. Texts through i18n; tests with a mocked finder; Wiki: `Slicers` (**Slicer program** row). Needs a Drizzle migration if a column is added.

**Done when:** a Flatpak slicer on this computer slices with no path typed; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 3h of the 6.2.0 plan in PLAN.md.
```

## Phase 65 - Release

### [x] Step 4 - Real test, docs, push & v6.2.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Open Help from every sidebar section, a detail page, a form, a settings tab, and the sign-in screen, as admin and viewer, at desktop and phone width. Each lands on the right section of the documentation site.
- The documentation site: search, sidebar, images and dark theme, on a phone too.
- The fixes of Phase 64b: an accessory warranty alert; maintenance history edited and deleted by its author and by a manager; former collections shown as tags; **Scan folders** and form links as a viewer; a slicer on this computer slicing with no path typed.
- Fix anything found. Docs, CHANGELOG, version `6.2.0-alpha.1`, `pnpm version:check`; commit on `dev`, push, tag `v6.2.0-alpha.1` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green; the pre-release published neither the wiki nor the site.
**Prompt:**
```
Do Step 4 of the 6.2.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 5 - Docs, push & v6.2.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- `pnpm screenshots` (the icon appears on nearly every page), README, CHANGELOG, version `6.2.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.2.0` on `main`. Check the run, the release, the images, the wiki and the documentation site.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; the wiki and the documentation site were published by the release; the old `docs/` Help links in 6.1.0 land on a pointer to the guide.
**Prompt:**
```
Do Step 5 of the 6.2.0 plan in PLAN.md. Only document what changed since the last 6.2.0 pre-release.
Then fast-forward main to dev, push, push the v6.2.0 tag and confirm the release.
```

---

# Plan 6.3.0 - The connector on ARM, Docker and a NAS, and safer updates

A connector can run on an ARM computer, in Docker and on a NAS, so a NAS or small server can store project files for the hub and reach the printers on its own network. Updates, backups and restores work the same on every install, Docker included (Phase 67b). Needs the Wiki plan and Plan 6.2.0 finished, because the wiki pages state what the connector can't do today and are updated by this plan.

Today (found in Wiki Step 6): the connector is packaged for desktops only (Windows, macOS, Linux x64 with an app menu and an autostart `.desktop` file), its pair page answers on `127.0.0.1:4301` only, and there is no ARM build and no Docker image. A headless or ARM NAS can't be paired.

How this plan works:
- **Targets:** Linux ARM64 (Raspberry Pi, ARM NAS), a container image for x64 and ARM64, NAS devices with Docker or with a Linux shell, and Windows Server x64 with no one signed in (Step 3b, added with the user after Step 2). Windows ARM and macOS don't change. A machine on ARM doesn't slice and can't be a slice worker. Bambu Studio has no Linux ARM build. OrcaSlicer has one, but supporting it was left out after Step 1 (ADR-0024).
- **Same protocol, same rules.** Pairing, the closed list of operations, the device token, "one hub per machine" and "follows the hub's version" stay as in ADR-0014. This plan changes packaging, the way to pair without a screen, and how the version is kept.
- **A connector in Docker is not a hub.** It joins a hub that runs elsewhere (or in another container). The first-admin problem of the app image is fixed in Step 1b.
- **Docs and wiki follow in the same commit as each step** (`CLAUDE.md`): `docs/hub.md`, ADR-0014 (amend, saying which step), README's support matrix, and the wiki pages `Docker`, `Install-from-Source`, `Install-on-Linux`, `Choose-How-to-Run`, `Connector-Setup` and `Hub-Setup` (the NAS page is gone after the Wiki Install plan; its facts live on these pages).
- No ARM or NAS hardware is assumed on this PC: CI covers what it can (ARM runner, QEMU), and the real test in the Release phase uses the user's own NAS or server. Agree which in that step.

## Phase 66 - Design and packaging

### [x] Step 1 - Design, spikes and ADR  **[plan mode]**
**Model:** Opus · **Effort:** High
**Scope:**
- ADR-0024. Decide, after a spike on each:
  - **Pairing with no local browser (decided with the user).** The hub URL and one-time code come from environment variables, or flags for the archive (`CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE`, optional `CONNECTOR_NAME`). The first start pairs; the device token stays in the data volume, and the code is ignored from then on, across restarts and image updates. The spike confirms it works; no other pairing path.
  - **Updates.** A bundle install keeps updating itself. A container can't replace its own image (same rule as the app, ADR-0009): the connector sees the hub's version, reports **Outdated** with the command to run (`docker compose pull`), and doesn't download a bundle.
  - **Ownership (decided with the user): `PUID` and `PGID`,** for the app image and the connector image alike. Built in Step 4.
  - **Printers.** What reaches a printer from a container: bridge networking with a typed address, or host networking for discovery (the Bambu LAN adapter discovers by SSDP). Which printer and spool-library adapters work in each.
  - **Folders on shares.** Which mounted folders send change events, and the rescan that covers the rest (the hub already drives a scheduled rescan, `roots.rescan`).
  - **Where each install fits (decided with the user).** Docker is the main route for a NAS (Synology, QNAP, Asustor) and any server with Docker, private servers included: isolated, runs as a chosen user, sees only its mounts, listens on nothing outside the container. The Linux archive with `install.sh --headless` (a systemd service started at boot, instead of an app-menu entry) is for a Raspberry Pi or a Linux server without Docker. NAS systems don't support adding services, so they use the container.
  - **ARM builds (decided with the user).** The ARM64 Linux archives of the connector **and the app** come from a native ARM runner (`ubuntu-24.04-arm`). The images are multi-arch, each architecture built on its own native runner and merged into one tag; QEMU only where a test needs it. The `-slicer` image stays x64 only.
- Spikes: the connector's Node bundle running on ARM64 (native runner, and QEMU for the image), a container paired against a hub in CI, and a Bambu LAN printer seen from a container in bridge and host mode.
- Settle names: the image (`ghcr.io/emanuelmoniz/3d-maker-suite-connector`), its tags (`X.Y.Z`, `latest`, `dev`), the compose example.
- Adjust Steps 2 to 7 to what the spikes show.

**Done (2026-11-20):** `docs/adr/0024-connector-arm-docker-nas.md`, evidence on the branch `spike/connector` (`spike/connector/NOTES.md`). Agreed with the user after the spikes: no slicing on ARM (OrcaSlicer's ARM build sliced in the spike, but it's left out to keep the plan simple; ADR-0024 keeps the evidence); a refused code leaves the connector up unpaired; codes for headless devices last 24 hours; the compose example uses host networking. Steps 2 to 7 below are adjusted.

**Done when:** the ADR is accepted; each decision above has a measured result; the steps below match it.
**Prompt:**
```
Do Step 1 of the 6.3.0 plan in PLAN.md. Show me each spike result before you write the ADR.
```

### [x] Step 1b - First admin from another device  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** until the first admin exists, `accessGuard` (`apps/server/src/lib/access.ts`) answers `403 forbidden_host` (raw JSON) to every address but `localhost` and the bind address. A NAS or headless server has no browser of its own, so the first admin can't be created from the PC or phone the log's setup token is meant for, unless `APP_ALLOWED_HOSTS` is set and the app restarted. Same for a source install on a headless machine.
**Scope:**
- While no user exists, any address may load the first-admin screen, the web files it needs, the guide at `/guide/` (6.2.0 Step 0b), and `POST /api/auth/setup`, which still requires the setup token (unless the request is local or `APP_PASSWORD` is set, as today). The token is what protects it: a DNS-rebinding page can't know it. Every other API call stays blocked until the first admin exists. `APP_ALLOWED_HOSTS` is then only needed for a reverse proxy's public name.
- Any other blocked request gets a short HTML page saying what to do (open the address shown in the log, enter the setup token), not raw JSON. API callers keep the JSON body. Texts through i18n.
- **Check the "no token on the server itself" claim in Docker.** The token is skipped only for a loopback socket (`isLoopbackIp(req.ip)`), but with Docker's port mapping a request from the host reaches the container from the Docker network (`172.17.0.1`), so `http://localhost:4300` on the host likely needs the token too. Measure it in a container in CI, then fix the code or the docs to match.
- Tests: setup from another address with the token, without it, with a wrong one; other API calls and other pages still blocked before setup; everything normal after setup. The e2e spec for the first-admin screen from a non-loopback address.
- Amend ADR-0012 (saying this step). Wiki: `Docker`, `Install-from-Source`, `First-Run`, `Use-From-Another-Device`, `Sign-In`, `Troubleshooting`, `Public-Access` (the `APP_ALLOWED_HOSTS` advice for first setup goes; it stays for the public name). `docker-compose.yml` comments.

**Done (2026-11-30, run inside Step 9 with the user):**
- `accessGuard` lets the web files (non-API `GET`/`HEAD`: the SPA, assets, `/guide/`) through for any address; the API stays guarded. While no user exists and no `APP_PASSWORD` is set, `authGuard` lets `/api/auth/setup`, `/api/auth/setup/*`, `/api/health` and the public branding reads through (`FIRST_RUN`). `firstRun` still asks for the token; every other API call answers `403 setup_required`. With users and accounts off, `forbidden_host` as before.
- Web: `setup_required` opens `/setup`, `forbidden_host` opens the new bare page `/blocked` ("This address isn't allowed", what to do; route map → `Troubleshooting#this-address-isnt-allowed`).
- Docker: the token is skipped only for a loopback socket, so with a mapped port the host's own `localhost` needs it too (bridge `172.17.0.1`). Kept that way (trusting the bridge would trust every container on it); the docs say so. `scripts/image-test.sh` step 6 measures it in CI (page 200, `setup_required`, `setup_token` without the token, 201 with it from `docker logs`, then 401).
- Real: a fresh hub on this desktop (`0.0.0.0:4391`), from bekkas-server with `curl`: page 200, `/api/printers` `setup_required`, setup without or with a wrong token `setup_token`, with the token 201, then 401.
- Tests: `auth.test.ts` (another device, with `APP_PASSWORD`), `access.test.ts` (web files for any address; the old cases moved from `/api/health`, now open before setup, to `/api/printers`), `e2e/first-admin-remote.e2e.ts` (Chromium `--host-resolver-rules`, the fixture exposes the printed token), the blocked page.
- Docs: ADR-0012 amendment; wiki `First-Run`, `Docker`, `Install-from-Source`, `Use-From-Another-Device`, `Sign-In`, `Public-Access`, `Troubleshooting` (new section), `Backups-and-Restore`; `docker-compose.yml` header.

**Done when:** on a fresh container, the first admin is created from another device with only the token from the log, no `APP_ALLOWED_HOSTS`; no other endpoint answers before setup; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 1b of the 6.3.0 plan in PLAN.md.
```

### [x] Step 2 - Headless connector
**Model:** Sonnet · **Effort:** High
**Scope:**
- The connector starts and pairs with no browser and no desktop session, as decided in Step 1 (ADR-0024): `CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE`, optional `CONNECTOR_NAME`, or the flags `--hub-url`, `--pairing-code`, `--name` (the launcher passes its arguments through).
- **No LAN status page (decided with the user).** The local page keeps running for `/api/health` (the container's health check) but stays on the container's own loopback: the compose example publishes no port, so nothing is reachable from the network. Desktops keep the page as it is (pairing, "this machine" through `/api/whoami`, unpair, stop).
- **The two actions only the local page has get a hub path, for every connector** (server side here, the buttons in Step 7):
  - A missing sync folder's **Delete on the hub too** and **Restore them** (`/sync/confirm`, `/sync/restore` in `apps/connector/src/status.ts`) can also be answered from the hub: the hub sends the choice to the connector over its event stream, within the closed list of operations (ADR-0014, amend).
  - **Change user** on a headless connector is done by an admin on the hub, with no code: the code proves someone is at the machine, which a machine with no screen can't do. Desktops keep the code. The connector reports whether it is headless (archive `--headless` or Docker).
- `APP_INSTALL=docker` for the connector (set by its image): no start at login, no self-update, **Outdated** shows the command. The connector sends its install kind (bundle, headless, docker) with its version and the hub stores it: today a Docker connector and a bundle one that hasn't updated yet look the same (Step 1, S3). The connector's own locale file carries the texts.
- A headless or Docker connector doesn't write the desktop autostart file (today it does whenever the launcher sets `APP_LAUNCH_CMD`, so a Pi with a desktop would start it twice).
- The device token and data stay in the data folder, so a restart or an image update keeps the pairing.
- **A refused code (agreed with the user after Step 1):** one clear log line ("wrong, used or expired": the hub answers the same 401 for all three), and the connector **stays up unpaired**. It never exits for it: under `restart: unless-stopped` that looped 11 times in 2 minutes and locked pairing out for that address, valid codes included (S2). It keeps a hash of each refused code in its data folder and never sends it again, across restarts and after a revoke; a new code in the variable is tried at the next start.
- **Pairing codes, server side:** `POST /api/hub/pairing-codes` takes the kind; a code for a NAS, server or container lasts 24 hours, a desktop one 10 minutes (agreed with the user). Unused codes are listed for admins and can be withdrawn (the page is Step 7). Amend ADR-0014's pairing.
- Ownership of created files: the connector writes as the user it runs as (the image's `PUID`/`PGID` start script is in Step 4; the systemd service runs as the installing user).
- Unit tests for the new start paths, and for pairing from environment variables against a test hub: a refused code is not sent again after a restart, a revoked connector doesn't resend its used code, a 24-hour code still pairs after 10 minutes, a withdrawn code is refused.

**Done when:** a connector started with only environment variables pairs and shows online in Hub management; a restart stays paired; a refused code leaves it up and isn't sent twice; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 2 of the 6.3.0 plan in PLAN.md.
```

### [x] Step 3 - Linux ARM64 archive and headless install
**Model:** Sonnet · **Effort:** High
**Scope:**
- `packaging/build.mjs --arch arm64` on Linux (Node arm64 tarball; `better-sqlite3` prebuild for the app's archive, the connector needs none).
- `release.yml`: a build matrix entry on a native ARM runner (`ubuntu-24.04-arm`) for the connector **and the app** (agreed with the user), each installed and started once like the others (the spike's `bundle` job did this in 2 minutes). `connector.yml`: the pairing test on the ARM runner, and an `install.sh --headless` run there that pairs from `Environment=`, is killed and comes back.
- The app's in-app update picks the `linux-arm64` archive (`apps/server/src/updates/updates.ts` already names the asset by `process.arch`; test it). The wiki page `Install-on-Linux` covers ARM64 (Raspberry Pi with a desktop), so `Install-from-Source` is no longer the ARM route.
- `packaging/install.sh --headless`, as decided in Step 1 (ADR-0024), next to the app-menu entry:
  - It writes a systemd **user** service that runs `launcher.mjs --background`, with `Restart=always`. With `on-failure`, a connector killed by a signal stayed down in the spike (S7), because the launcher reports that as exit 0.
  - It runs `loginctl enable-linger` and, if that is refused, prints the `sudo` line to run once. Without linger the service stops when the user's last session ends.
  - The variables and flags of Step 2 go in the service's `Environment=`.
- The launcher exits non-zero when its program dies from a signal, so any supervisor sees a crash.
- `SHA256SUMS` and the attestations cover the new files; the connector's self-update picks the `linux-arm64` file of the hub's release (`apps/connector/src/update.ts`).

**Done (2026-11-20):** test build `v6.2.0-build.88` (run 44834744509, draft deleted) built, installed and started the app and the connector on `ubuntu-24.04-arm`; `connector.yml` (run 44834734637) passed on x64 and ARM64: pairing, `install.sh --headless` pairing from `Environment=`, SIGKILL of the program and of the launcher, **Stop connector** and `systemctl --user stop` staying stopped, and an update to a higher hub version. Agreed deviation: the service uses `Restart=on-failure`, not `always` (ADR-0024 amendment), so a stop asked for on the hub isn't undone.

**Done when:** a test build (`workflow_dispatch`) produces the ARM archive; the install, the headless install and a pairing test pass on the ARM runner; the connector on an ARM machine updates to the hub's version in a test; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 3 of the 6.3.0 plan in PLAN.md. Use a workflow_dispatch test build, not a tag.
```

### [x] Step 3b - Windows Server: headless install  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why (added with the user after Step 2):** on Windows the connector only starts when a user signs in (start at login), and it pairs on its local page in a browser there. A Windows Server without a desktop (Server Core), or one that should run the connector at boot with nobody signed in, has no supported setup. Docker isn't a route there either: the connector image is a Linux image, and Windows Server doesn't normally run Linux containers.
**Scope:**
- **Decide first, after a spike (ADR-0024, amend):** what starts the connector at boot with nobody signed in, and as which user. The options to measure:
  - a Task Scheduler task "at startup, whether the user is signed in or not" (built into Windows, no new dependency; creating it needs admin rights and the account's password, or a service account);
  - a real Windows service through a wrapper (WinSW, NSSM: a new dependency, with a short reason in the commit).

  For each: it starts at boot with no sign-in, comes back after a crash or a kill, stops for good on **Stop connector** (exit 0), survives a self-update (the launcher's exit 75), and which user owns its data folder and the files it writes. Not `LocalSystem`: its data folder would land in the system profile and it would write as SYSTEM. Recommended unless the spike says otherwise: the scheduled task, as the installing user or an account the admin names.
- **The install:** the Windows installer (`packaging/setup.iss`) gains a headless choice, also as a silent install for Server Core (`/VERYSILENT` with the hub URL, code and name). It registers the start chosen above with the launcher's `--background --headless` and the Step 2 variables or flags, and writes no start-at-login entry. The uninstaller removes it (keep in step with Step 7c).
- The launcher exits non-zero when its program dies from a signal or is killed (as in Step 3), so the task or service sees a crash. **Decided after the spike (ADR-0024 S8):** the task's restart on failure doesn't react to an exit code, so a headless launcher starts a crashed program again itself (5 s, doubling to 5 min); a killed launcher stays down until the task runs again (agreed with the user). The task: S4U as the installing administrator, no stored password, priority 5, no time limit.
- The connector reports `headless`, so the hub's change user without a code (Step 2) and Step 7's buttons work for it. Self-update keeps working, as for any bundle install.
- **CI:** GitHub's Windows runners are Windows Server. `connector.yml` runs a silent headless install there that pairs from the variables, is killed and comes back, and survives a restart of the task or service; a second run checks an update to a newer test build.
- Wiki: `Connector-Setup` (Windows Server, with and without a desktop; the silent install line), `Choose-How-to-Run`, `Hub-Setup`. README support matrix: Windows Server x64 for the connector. ADR-0024's "Where each install fits" gains a Windows Server row. Windows on ARM stays as it is.

**Done when:** on a Windows Server runner, a silent headless install pairs from the variables with nobody signed in, comes back after a kill, stops for good on **Stop connector**, and updates to the hub's version; the uninstaller removes it; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 3b of the 6.3.0 plan in PLAN.md. Show me the spike results for the task and the service before you pick one. Use a workflow_dispatch test build, not a tag.
```

### [x] Step 4 - Container images for x64 and ARM64
**Model:** Sonnet · **Effort:** High
**Scope:**
- A `Dockerfile` target (or a second file) for the connector, `ghcr.io/emanuelmoniz/3d-maker-suite-connector`:
  - Built from the connector's archive contents (the pruned tree of `packaging/build.mjs`, 133 MB installed) on `node:22-trixie-slim`, not from the source tree (630 MB in the spike).
  - Runs as the chosen user, with `HEALTHCHECK` on its `/api/health`.
  - Data in a volume, shared folders as mounts.
- `release.yml` `docker` job: `linux/amd64` and `linux/arm64`, each built on its own native runner (`ubuntu-latest`, `ubuntu-24.04-arm`) and merged into one multi-arch tag with `docker buildx imagetools create`, so `docker pull` picks the right one.
  - No QEMU: in Step 1 the app image took 421 s under it against 50 s natively.
  - Tags `X.Y.Z` and `latest` for stable, `X.Y.Z-alpha.N` and `dev` for pre-releases, same as the app.
- The app image gets `linux/arm64` the same way (closes the "ARM image" item). The `-slicer` image stays x64 only and says so in its description.
- **The images start the program with `node`, not `pnpm`.** As another user, the app image's `pnpm --filter … start` makes corepack download pnpm again, then fails on `node_modules` (permission denied), and offline it fails at the download (Step 1, S4). Started with `tsx` directly it runs, offline too.
- **File owner: `PUID` and `PGID` (decided with the user),** one start script shared by the app image and the connector image. It runs as root once, changes the owner of `/data` only (never the mounted project folders), then drops to that user with `setpriv` (util-linux, already in the base image; no new dependency) and starts the program. Without the variables it stays `root`, so existing installs keep working after the update. `docker-compose.yml` and the connector example carry `PUID`/`PGID` lines with a comment on how to find them (`id` over SSH, or the NAS user page). Slicers installed into `/data/slicers` still run. A CI test starts the image with `PUID`/`PGID`, uploads into a mounted folder and checks the owner. Wiki `Docker`: the folder permissions section.
- **The app says it can't slice on ARM** (agreed with the user after Step 1: no slicing on ARM in this plan, ADR-0024). Nothing checks the architecture before a slicer install today (`packages/host/src/slicerInstall.ts`), so on ARM it would download an x64 AppImage and fail. On an ARM server, **This server** under **Where** for Bambu Studio and OrcaSlicer is greyed out with the reason (i18n), the server refuses the install with a clear error, and slicing goes to a slice worker on x64 or a Mac. Tests for both.
- A compose example for the connector, `docker-compose.connector.yml`:
  - **Host networking** (agreed with the user): discovery hears broadcast and multicast, and there are no ports to publish. A commented bridge variant for typed printer addresses.
  - The pairing variables, `PUID`/`PGID`, the data volume, and a shared folder mounted with `bind-propagation: rslave`. In Step 1 a share mounted on the host after the container started was invisible without it.
- A CI job that starts the connector image against a hub and pairs it (`scripts/pair-test.mjs`), on both native runners.

**Done (2026-11-21):** `images.yml` (run 44863463921) built both images on both native runners and `scripts/image-test.sh` passed on each: PUID 1234 owns `/data` and what the app writes in a mounted folder, the connector pairs from its variables and keeps the pairing across a restart and a new container, a slicer install is refused on ARM (409 `slicing_unsupported`). The test build (run 44865556041, `6.2.0-build.91`) pushed the app, connector and slicer images, merged one tag per image (linux/amd64 and linux/arm64), ran the same script on the pulled images on both runners, and `docker-cleanup` deleted them (the app's versions, and the connector's package, which GitHub won't empty one version at a time). Agreed deviations: the compose example's pairing text says "make a pairing code" until Step 7 adds the NAS/server kind; greying out the slice worker switch on ARM stays in Step 5b; a managed slicer run as the PUID user in the image isn't tested in CI (needs a ~500 MB download).

**Done when:** a test build pushes the app and connector images for both architectures (the `-slicer` image for x64); the image pairs in CI on both; a slicer install is refused on the ARM runner; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 4 of the 6.3.0 plan in PLAN.md. Push test images under a throwaway tag and delete them after.
```

## Phase 67 - Files, printers and the page

### [x] Step 5 - Files on a NAS
**Model:** Sonnet · **Effort:** High
**Scope:**
- A device root on a mounted folder: browse, index, upload, create folder and move to its trash, with the chosen file owner; read-only mounts say so instead of failing quietly.
- Change events (Step 1, S6):
  - A folder on the machine's own disk sends events in a container (bind mount or volume), including new subfolders and bursts.
  - A share mounted from elsewhere (SMB, NFS) sends events only for changes made through that mount. Changes on the server or from another computer send none, though a listing sees them at once.
  - So the scheduled rescan covers those roots. The machine page shows when a root is on such a share and only rescanned (the root's file system type: `cifs`, `smb3`, `nfs`, `fuse.*`). Large folders don't stall the connector.
- **A root that comes back is watched again.** A share that dropped and was mounted again left the watcher silent, with no error (S6).
  - Today `roots.rescan` re-indexes it but never restarts its watcher (`apps/connector/src/roots.ts`). The hub's scanner re-watches only when the roots change (`apps/server/src/projects/scanner.ts`).
  - Fix both: watch a root again when a rescan or a check finds it back after being missing.
- A root that isn't there (an unmounted share) is reported and skipped, as on the hub.
- Tests against temp folders: read-only, missing, no events, and missing then back (watched again).
- The e2e spec for a device root.
- Wiki: the `rslave` mount, and NAS container UIs that can't set it (restart the container after the share is mounted).

**Done (2026-11-22):** `mountOf` and `folderIdent` (`packages/host/src/mounts.ts`); `mount` in the device index and on `Root`; the connector checks its roots every 30 s and at each rescan and watches a returning or remounted root again, the hub's scanner does the same at the rescan tick; read-only mounts answer `EROFS` (403 `path_read_only`); the root list and folder page show **Rescanned only** and **Read-only**; the connector opens 8 project folders at a time. Tests on temp folders and `e2e/device-root.e2e.ts`. Not tested here: real SMB or NFS shares and the POSIX-only remount test (no Linux here), left for CI and the real-NAS test in Step 9. Owner of uploaded files comes from the image's `PUID`/`PGID` (Step 4, tested there).

**Done when:** a connector in a container indexes a mounted folder, keeps it current without change events, watches a root again when it comes back, uploads and trashes files with the right owner; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 5 of the 6.3.0 plan in PLAN.md.
```

### [x] Step 5b - Windows headless: a named account for network shares  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why (found in Step 3b):** the Windows Server headless task runs S4U, with no stored password, so Windows gives it no network credentials: a sync folder or project root on an SMB share (`\\nas\share`) isn't reached. A named account with a password was measured in the Step 3b spike and never ran, because the account lacked the batch logon right (`0x80070569`), which Windows doesn't grant by itself.
**Scope:**
- Silent `/ACCOUNT=DOMAIN\name` with its password (read from a file or a prompt, never left in a log or the command history), and the same on the installer's hub page: `headless-task.mjs` registers the task with a stored password (LogonType Password) and grants the account `SeBatchLogonRight` (secedit or the LSA API, no new dependency if it can be helped). The files go where that account can run them and its data in its own profile.
- A password change on the account stops the task: the connector can't tell, so the wiki says to run setup again with the new one, and Hub management shows the machine offline.
- Spike first: a share mapped by UNC as that account (read, write, change events or rescan only), and a domain account with a gMSA instead of a password.
- CI on `windows-2025`: a local account, a share on the runner itself, the root indexed through it.
- Wiki `Connector-Setup` (Windows Server: network shares), ADR-0024 amend.

**Done (2026-11-22):** Spike S9 (branch `spike/winshare`, ADR-0024):
- Node can't run as another account from the admin's profile: it `lstat`s each parent folder and gets EPERM. Agreed with the user: every headless install is per-machine, `setup.exe /ALLUSERS`, in `C:\Program Files\3D Maker Suite Connector`.
- `/ACCOUNT=` with `/PASSWORDFILE=`, or the hub page's **Run as** and **Its password**, give a Password task.
- `packaging/headless-account.ps1` grants `SeBatchLogonRight` through LSA after a batch logon check and registers the task. The password reaches it on stdin as base64, so it is never on a command line or in a log.
- A switch of account hands the data over (`handoff\`, `takeHandoff`), so it stays the same device.
- An update with nothing changed keeps the task without the password.
- The uninstaller takes the right back. A gMSA is refused (no domain to test on).
- CI (`headless-windows`):
  - `/HEADLESS` without `/ALLUSERS` refused, then the S4U install;
  - the switch to `.\ciconn`, and the checks again as `ciconn`;
  - a project root on `\\localhost\ci`: indexed as a share, a folder read, one made from the hub, one added on disk;
  - a password change, the update, the uninstall.

  Not tested here: a share on another machine (a loopback share also works from S4U) and a domain account, left for Step 9.

**Done when:** a headless Windows connector running as a named account indexes and syncs a folder on an SMB share with nobody signed in; tests, lint and `pnpm typecheck` pass.
**Prompt:**
```
Do Step 5b of the 6.3.0 plan in PLAN.md.
```

### [x] Step 6 - Printers through a container or NAS connector
**Model:** Sonnet · **Effort:** High
**Scope:**
- Check every adapter the connector can run (Bambu LAN, Moonraker, OctoPrint, PrusaLink, Spoolman) from a container with host networking (the compose example's default) and with bridge networking.
- Step 1's simulation (S5), which this step confirms:
  - Every adapter goes out from the connector, so a typed address works in every mode.
  - Only Bambu LAN's discovery depends on the mode: none in bridge; broadcast only in bridge with UDP 2021/1990 published; broadcast and multicast in host or macvlan.
- Check on the A1 which destination its announce uses (broadcast or multicast).
- Fix what fails. Where discovery hears nothing (bridge, another subnet), the printer setup says so in plain words and asks for the address (i18n keys), not a workaround in the docs.
- Bambu LAN on the real printer from a container: the user's A1 on the LAN, tested together.

**Done (2026-11-23):** every adapter is marked in ADR-0024 (works in host and bridge with a typed address; Bambu LAN by serial alone only in host, from the code and Step 1's S5). A Bambu LAN source set up by serial alone that hears no announce says **The printer's announcement wasn't heard** and asks for the IP, on **Test**, **Add** and **Edit** (`integrations:form.errors.printer_not_heard`, only when no IP was typed); the wiki `Bambu-LAN` page and the field hint follow. Tests: an e2e spec in `e2e/bambu-lan-setup.e2e.ts`. **Not done, agreed with the user (not near the printer): the real test on the A1** and the A1's announce destination (a listener on the author's PC heard nothing on 2021 or 1990). It is Test R1 under "Open real-world tests" at the end of this file; ADR-0024 says "not measured yet" until then.

**Done when:** each adapter is marked works or doesn't in the ADR, with the reason; the A1 reports status and a print through a container connector (moved to R1 below); tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 6 of the 6.3.0 plan in PLAN.md. Tell me first what I have to set up for the real printer test.
```

### [x] Step 7 - Hub management: pair a headless or container device
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- **Pair a device** gives a choice: this computer with a screen, or a NAS, server or container.
  - The second makes a code that lasts 24 hours (Step 2). It shows the code and the exact command or compose lines (host networking, `PUID`/`PGID`, `rslave` shares), and the Windows Server silent install line (Step 3b, with `/ALLUSERS` and the optional `/ACCOUNT` and `/PASSWORDFILE` of Step 5b), with the hub's address filled in. Copy buttons; no secret beyond the one-time code.
- Unused codes are listed with **Withdraw**: a 24-hour code outlives the admin's visit.
- The machine page shows how the connector is installed (archive, headless, Docker), its architecture, and for Docker the update command when it is **Outdated**.
- The slice worker switch is greyed out, with the reason, on ARM.
- The machine page shows a connector's missing sync folders with **Delete on the hub too** and **Restore them** (every connector, desktops too), and **Change user** on a headless connector applies at once, without a code (Step 2).
- i18n keys, e2e spec, `pnpm screenshots` and the wiki screenshots for Hub management.

**Done (2026-11-23):**
- **Pair a device** asks where the connector runs. The NAS, server or container choice makes a 24-hour code and shows the compose file, the `install.sh --headless` line and the Windows Server line (`apps/web/src/lib/pairCommands.ts`, tested). The hub address starts as the one the admin opened and can be changed.
- **Unused pairing codes** are listed with **Withdraw**.
- **The machine page** shows how the connector is installed and its architecture. A Docker connector shows the update command with a copy button instead of **Update now**.
- **Linux on ARM can't slice:** the slice worker switch is greyed out with the reason, and `PATCH /api/hub/devices/:id` answers 409 `slicing_unsupported` (`deviceCanSlice` in core). Not in the plan, added because a greyed switch alone can be bypassed.
- **Held sync folders** get **Delete on the hub too** and **Restore them** on the machine page, for every connector.
- **Change user** on a headless or Docker connector applies at once (move or leave the projects).
- Tests: `deviceSystem` and `deviceCanSlice`, the ARM refusal in `hub.test.ts`, `pairCommands`, and `e2e/hub-nas.e2e.ts`.
- Docs: wiki `Hub-Management` and `Connector-Setup` (24-hour codes), ADR-0024 amendment, `docs/architecture.md`, the compose example, and the `hub`, `wiki-hub-machine` and new `wiki-hub-pair-nas` screenshots.
- `e2e/hub.e2e.ts` "pair a device, edit it, revoke it" fails at its "Already set up on this machine" line with or without this step (no Bambu Studio on this PC).

**Done when:** an admin can pair a container from the page without reading the docs; every new string goes through i18n; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and the e2e specs for Hub management pass.
**Prompt:**
```
Do Step 7 of the 6.3.0 plan in PLAN.md.
```

### [x] Step 7b - Connectors follow the hub's new address  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a connector keeps the hub address it was paired with (`hubUrl` in `apps/connector/src/state.ts`). When the hub moves (a new machine, a new IP, a domain added later), every connector loses it and is paired again, although its device token is still valid (it is in the hub's database, which a backup carries). Found in the Wiki plan's Step 8 (`wiki/Move-or-Uninstall.md`); agreed with the user.
**Scope:**
- **The hub tells its connectors.** When an admin changes **Public address** (or the hub's address for connectors), the hub sends the new address to every connected connector over its event stream (a new operation in ADR-0014's closed list, amend). Each connector keeps a short list of hub addresses, tries the newest first and drops an old one only once the new one has answered. Connectors that were offline get it when they next reach any known address.
- **When the old address is already gone** (the hub moved first): change the hub address without pairing again. On a desktop, the connector's local page offers **Change hub address**; headless, a new `CONNECTOR_HUB_URL` replaces it at the next start. The device token is kept; the hub accepts it if the device exists in its database (restored from a backup), otherwise it says to pair again.
- The machine page shows which address each connector uses.
- Tests: the address push and the fallback order; a connector with a stale address reaches the hub after a change on its page and with a new env var; an unknown device is told to pair. The e2e spec for **Change hub address**.
- Wiki: `Move-or-Uninstall` (moving a hub), `Hub-Setup`, `Connector-Setup`, `Hub-Management`. `docs/architecture.md` and ADR-0014.

**Done (2026-11-25):**
- **The hub tells its connectors** with the new live operation `hub.address`. A new **Public address** goes to every connector. Agreed with the user: without a Public address, a port saved for the next restart goes too, as each connector's own address with that port (not in Docker, nor when a flag or env var sets the port). The same address rides on every connect as `X-Hub-Address`, so an offline connector hears it later (`connectorAddress` in `apps/server/src/config.ts`).
- **The connector's address list** (`apps/connector/src/hubUrls.ts`): the address that answered last plus up to 4 newer announced ones. It tries the newest first; one "answers" when `GET /api/hub/device/me` (new) knows its token. A 401 from an announced address drops only that address. The pairing identity of `sync.json` and `presets.json` no longer includes the address (`link`), so a move keeps them.
- **After the move:** **Change hub address** on the connector's page (`/hub`), with **Pair with this hub** for a hub that doesn't know it. Headless, a changed `CONNECTOR_HUB_URL` (`followHubAtStart`) moves it at the next start, and an unchanged one does nothing.
- **The machine page** shows "Reaches the hub at …" under **Connection** (`devices.hub_url`, migration 0145, from `X-Connector-Hub`). Settings → Network says connectors are told.
- Not in the plan, added because a restored backup needs it: a connect whose `Last-Event-ID` is above the `hub_events` sequence moves the sequence past it, so a hub restored from an older backup doesn't send events the connector skips as seen.
- Tests: `hubUrls.test.ts`, the push, fallback, 401-candidate, change-by-hand, unknown-device and cursor cases in `apps/connector/src/hub.test.ts` (a TCP proxy as the old address, `testProxy.ts`), `followHubAtStart` in `start.test.ts`, the page in `status.test.ts`, `connectorAddress` in `config.test.ts`, the header, `/device/me` and the announce in `apps/server/src/hub.test.ts`, and `e2e/connector-hub-address.e2e.ts` (a real connector process).
- Docs: wiki `Move-or-Uninstall`, `Hub-Setup` (When the address changes), `Connector-Setup` (Change the hub address), `Hub-Management`, `Settings-General`, `Configuration`, `Public-Access`; `docs/architecture.md`; ADR-0014 and ADR-0024 amendments; the compose and `install.sh` comments; README; the `wiki-hub-machine` and `wiki-settings` screenshots.
- Fixed on the way: `roots.test.ts` "skips a root that isn't there…" failed 2 times in 5 before this step (the root showed up half-made, and the test checked before the index was sent).

**Done when:** a hub moved to a new address keeps every connector without pairing again, whether the address was changed before or after the move; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 7b of the 6.3.0 plan in PLAN.md.
```

### [x] Step 7c - Remove a connector, and unpair tells the hub  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** on macOS and Linux a connector is removed by hand (program folder, launcher entry, autostart file), and **Unpair** only forgets the pairing locally: the hub never hears it, so the machine stays in Hub management as offline until an admin revokes it. Found in the Wiki plan's Step 9; agreed with the user.
**Scope:**
- **Unpair tells the hub.** Online, unpair asks the hub to remove this device, and it leaves Hub management at once. Offline, it unpairs locally; the machine page offers **Remove** next to **Revoke** for a device that never comes back.
- **Remove this computer** on the connector's local page (desktop), the same dialog as the app's **Uninstall…** (Step 8f, shared script): unpair, then remove the program, the menu entry and the autostart entry. Two boxes: **Also delete the connector's data** and **Also delete the sync folders**. The second is greyed out, with "N files haven't reached the hub yet", while anything waits to sync.
- **The Windows connector uninstaller** stops the connector, unpairs it with the hub, removes the autostart entry, and asks about data, as the app's uninstaller does (Step 8f).
- **Headless and Docker:** `install.sh --uninstall` does the same as **Remove this computer** (unpair, the systemd service, the files). Docker: **Remove** on the machine page plus the `docker compose down` commands, in the wiki and in the pairing instructions of Step 7.
- Stale label: `connector.json` (`pair.errors.hubOff`, `user.errors.hubOff`) says the **Hub** switch is in "Settings → Server"; it is in **Settings → General**.
- Tests: unpair online removes the device on the hub; offline leaves it, and **Remove** clears it; the sync-folder box is blocked while files wait; the uninstall script on temp folders. The e2e spec for **Remove** on the machine page.
- Wiki: `Connector-Setup` (Remove a connector), `Hub-Management`.

**Done (2026-11-26):**
- **Unpair tells the hub:** `DELETE /api/hub/device/me` (the device removes only itself); `link.unpair({ tellHub })` calls it first and says on the page whether the hub was told. Offline it unpairs locally. Agreed with the user: **no separate Remove button**, because **Revoke** already deletes the device row, so Revoke is the removal for a device that never comes back (its dialog and the wiki say so). The two unpairs made because a hub doesn't know the device pass `tellHub: false`.
- **Remove this computer…** on the connector's page (`/remove`) with the two boxes. The sync box is greyed out while changes wait, held deletes or a sync error exist, and also while the hub can't be reached (nothing can be checked then). The count is of *changes* as the sync reports them, not of files.
- **The shared uninstall script is `packaging/install.sh --uninstall`** (macOS and Linux, app and connector; `--delete-data`, `--delete-sync`, `--yes`, `--wait-pid`). It is copied into the install folder and the macOS `.app`; the launcher gives its folder as `APP_HOME_DIR`; `startUninstall` (`packages/host`) builds the command for macOS, Linux and Windows. **Step 8f only has to build the app's Uninstall… dialog, Undo restore and the `pre-restore` clean-up on it.** `--unpair` is a new one-shot of the connector (`launcher.mjs --unpair`).
- **The Windows uninstaller** (`setup.iss`, app and connector, so Step 8f's "stops the running app" and "always removes Start at login" are done): it stops the program, unpairs the connector, deletes the Run value and asks "Also delete the data?" (`/DELETEDATA=`; the connector's `/DELETESYNC=` is never asked). A headless task that runs as another account is unpaired through its own page on port 4301; on another port it stays listed until Revoke.
- **Docker:** the Hub management pairing dialog and the Revoke dialog of a container connector show `docker compose … down` and `down -v`.
- The stale "Settings → Server" label was already "Settings → General" in `connector.json`; nothing to change.
- Installs from before 6.3.0 have no `install.sh` copy: their page says it can't remove itself until this version's installer is run once.
- Tests: `DELETE /device/me` in `apps/server/src/hub.test.ts`; unpair online, offline, `tellHub: false` and an unknown token in `apps/connector/src/hub.test.ts`; the Remove and unpair pages in `status.test.ts`; `packages/host/src/uninstall.test.ts`; `packaging/uninstall.test.mjs` (the script on a temp home, macOS and Linux only; checked by hand in Git Bash here); `e2e/connector-remove.e2e.ts`; the CI uninstall steps in `release.yml` and `connector.yml` (not run here, they need the runners). The Windows uninstaller was compiled in all three variants and run on this PC with and without `/DELETEDATA`.
- Docs: wiki `Connector-Setup` (Unpair or remove it, Remove a container) and `Hub-Management` (Revoke); `docs/architecture.md`; ADR-0014 and ADR-0024 amendments; README. `Move-or-Uninstall` is left for Step 7d.

**Done when:** removing a connector on any system leaves nothing behind and no entry on the hub; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 7c of the 6.3.0 plan in PLAN.md. If Step 8f isn't done yet, build the shared uninstall script here.
```

### [x] Step 7d - Replace a machine with a new computer  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a connector keeps almost nothing of its own: its name, user, shared folders, switches, projects, bridged printers and slicer or catalog source are on the hub, tied to the device; the device token is bound to that machine's key. A new computer paired today becomes a second device, and everything tied to the old one has to be set up again by hand. Agreed with the user: no connector backup, a replace flow instead.
**Scope:**
- **Replace with a new computer** on the old machine's page (admin): a pairing code that takes over that device entry instead of creating one. The new connector (desktop pairing, or `CONNECTOR_PAIRING_CODE` headless) comes back with the same name, user and switches; projects, printers, Spoolman, the slicer, the catalog source and the slice worker role stay attached. The old token is revoked at once.
- **Folders on the new computer.** The machine page checks each shared folder: a path that exists is indexed again and its projects match by their place in the folder; a missing one shows **Change path** (the new machine uses `D:\3D` instead of `C:\3D`). Sync folders download again.
- A slicer the hub manages on that machine is installed again as set; an installed one is found again or reported missing.
- The machine page links to the wiki's steps for the user's part.
- Tests: the takeover keeps every link on the hub and revokes the old token; a found path re-indexes with the same projects; **Change path** maps a missing one; a replace code can't pair a second device. The e2e spec for **Replace with a new computer**.
- Wiki: `Connector-Setup` gets **Move to a new computer** (let the old one finish syncing, copy the shared folders keeping the layout inside each, replace, then remove the old one with Step 7c without deleting the sync folders while copying), `Hub-Management`, `Move-or-Uninstall` (links to it). ADR-0014 (amend) and `docs/architecture.md`.

**Done (2026-11-26):**
- **Replace code:** `POST /api/hub/devices/:id/replace-code` (`{ kind }`), a `pairing_codes` row with `device_id` and the new `replaces` (migration 0146). Only the device's latest one works; it isn't listed under Unused pairing codes, never changes a user, and a user code never pairs.
- **Takeover at `POST /pair`:** new token, the new machine's `os`/`connectorVersion`/`install`, what only the old machine reported cleared, its queued events deleted, managed worker slicers' path cleared (version kept), `pending_setup` set. Name, user, switches, folders, picks, roots and integrations stay. **The old token is revoked at the takeover** (its stream ends), not when the code is made, so the old computer syncs until the new one pairs. The answer carries the hub's `name`, which the connector keeps.
- **Folders:** the machine page's Projects card lists **Shared folders** with **Found** / **Not on this computer** (`GET .../folders/check`, `fs.list` on the device, online only) and **Change path** for a missing one (`POST .../folders/move`): the folder and every device root inside it move (`devicePathMoved`, separators follow the new path, so Windows → Mac works); projects match again by their place in the root.
- **Slicers:** the new machine's first `PUT /device/slicers` clears `pending_setup` and runs `setUpAgain`: managed → installed again at its version; installed → checked among the slicers it found (the old path first), else its path is cleared (Integrations shows none).
- The dialog links to `Connector-Setup#move-to-a-new-computer`; the headless kind shows the same commands as Pair a device.
- Tests: `apps/server/src/hub.test.ts` (takeover keeps every link and revokes the old token, codes kept apart, a found folder re-indexes into the same project, check and Change path), `sliceWorker.test.ts` (reinstall and re-find, missing), `apps/connector/src/hub.test.ts`, `packages/core/src/schemas/roots.test.ts`, `e2e/connector-replace.e2e.ts` (two real connectors).
- Docs: wiki `Connector-Setup` (Move to a new computer), `Hub-Management` (header button, Shared folders, Replace a computer), `Move-or-Uninstall` (link); ADR-0014 amendment; `docs/architecture.md`; README; `wiki-hub-machine.png`.

**Done when:** a connector moved to a new computer keeps its projects, printers and settings on the hub without setting anything up again; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 7d of the 6.3.0 plan in PLAN.md.
```

## Phase 67b - Updates, backups and restore

Found while writing the Wiki plan's Step 8 ("Out of scope for the Wiki plan"), decided with the user one by one. Wiki pages: `Updates`, `Backups-and-Restore`, `Move-or-Uninstall`, `Docker`, `First-Run`.

### [x] Step 8 - A backup before every migration, rollback in Docker  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** only the in-app **Update** backs up first. `docker compose pull` + `up -d`, or a manual `git checkout`, starts the new version and its migrations run at once, forward only, with no backup. And Docker has no rollback in the app: going back means a tag change and a hand restore in the right order.
**Scope:**
- **Backup before migrations, every install.** At start, before the database opens (next to `applyPendingRestore` in `apps/server/src/main.ts`), compare the version that last ran (kept in the data folder) with this one. If it changed and migrations are pending, save an `update-<old>-<new>` backup first and add the update to the history in `updates.json`. The in-app updater's own backup counts, so no second one is made.
- **Rollback in Docker.** **Update history** lists Docker updates too, with **Roll back to X** while the backup exists. It stages the restore of that backup for version X and shows the two steps with the tag filled in (`image: …:X`, `docker compose up -d`), with copy buttons. The staged restore is applied by version X at its start, before the database opens. A newer version that starts while it is staged does not apply it and shows a banner: the rollback waits for the image `:X`, with a **Cancel rollback** action.
- **History stays at 5** (`KEEP` in `apps/server/src/updates/updates.ts`): each update backup is a full database copy, and the daily scheduled backups cover older ones (agreed with the user).
- Tests: a start with a newer version on an older database makes one backup and one history entry; no backup when nothing changed; the in-app path makes no second backup; a staged Docker rollback is applied by the target version and skipped, with the banner, by a newer one; cancel clears it. The e2e spec for **Update history** in Docker mode.
- Wiki: `Updates` (Docker gets a rollback; "Docker and manual updates don't" make a backup goes), `Docker` (Updating), `Backups-and-Restore`.

**Done when:** a Docker-style update (new version started on the old data) leaves an `update-…` backup and a history entry; a staged rollback in Docker mode is applied by the older version only; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8 of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8b - What a backup holds  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** a backup (`apps/server/src/backup/backup.ts`: the database, `secret.key`, `photos`, `thumbnails`, `quote-files`, `versions`) leaves out the public address in `config.json`, the slicers installed from the app (`slicers/`), and the catalog model images (`models/`), whose path the database keeps, so a restore points at missing images that are never downloaded again.
**Scope (agreed with the user):**
- **Public address moves into the database** (a migration that reads `publicUrl` from `config.json` once). Environment variables still override it. Backup, restore and a move carry it.
- **Host and port stay out of the backup on purpose:** they belong to the machine, and a PC's `127.0.0.1` restored into Docker, or a port taken on the new machine, would lock the user out. They stay in `config.json`. The restore message says network settings stay as they are on this machine.
- **Slicers are reinstalled, not backed up** (hundreds of MB, built for one system). After a restore, each slicer installed from the app that is missing here is reinstalled in the background, same app and version, with an alert if it fails. On ARM the card shows the reason from Step 4 instead.
- **`models/` joins the backup** (`DIRS`). No `FORMAT` bump: older backups just don't have it.
- **A guard:** a test lists every folder and file the server writes in the data folder and fails unless each is marked "in the backup", "rebuilt at start or on sync" (`presets`, `cloud-presets`, `avatars`, `slicer-zips`, `cache`: confirm each) or "this machine only" (`slicers`, `config.json`, `updates.json`, `update-seen.json`, `backups`, `catalog-backups`, `preset-backups`).
- Tests: a restore brings back the public address and the model images; host and port are untouched; a missing slicer is reinstalled after a restore (mocked download).
- Wiki: `Backups-and-Restore` (what a backup holds, what it doesn't and why), `Move-or-Uninstall`, `Configuration`, `Settings-General` (Public address).

**Done when:** a backup restored on a clean data folder shows the public address, the model images and, after the reinstall, the slicers; the guard test fails for an unmarked folder; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8b of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8c - Refuse a database from a newer version
**Model:** Sonnet · **Effort:** High
**Why:** `stageRestore` only compares the backup's `FORMAT` (still 1), so a backup made by a newer version loads into an older app. The older app skips the migrations it doesn't know and runs on a database that doesn't match its code. In Docker the same happens with no restore at all: an older image tag started on the newer data.
**Scope (agreed with the user):**
- **Compare migrations, not version strings.** A database whose migrations table holds a migration this app doesn't know is from a newer version. Exact for pre-releases, dev builds and source copies, and it works for backups that already exist.
- **At restore:** `stageRestore` checks the backup's database and refuses it before anything is staged. The manifest also gets the app version, used only for the message ("Made by 6.3.0. This app is 6.2.0. Update the app first."); older backups without it get the message without the version.
- **At start:** before migrating, the app checks the live database the same way and stops with a plain message instead of opening it. In Docker the message names the image tag to go back to, or a staged rollback from Step 8 to wait for. The launcher and `pnpm start` show it and don't loop.
- Only versions from 6.3.0 on have the check; released ones don't. Say so in the wiki.
- Tests: a backup with an unknown migration is refused with and without a version in its manifest; an equal or older one is accepted; the start check stops on an unknown migration and passes otherwise.
- Wiki: `Backups-and-Restore`, `Updates` (going back), `Troubleshooting` (the new message).

**Done when:** a newer backup is refused at upload, and an older app refuses to start on a newer database, each with the plain message; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8c of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8d - Restore and restart in one go
**Model:** Sonnet · **Effort:** Medium
**Why:** after a restore is staged, the app only says "Backup ready. Restart the app to finish restoring" (`settings:backups.restaged`). The user has to find **Restart server**; until then the restore waits silently and replaces the data at whatever restart comes next (an update, a reboot), losing everything changed meanwhile. In Docker, **Restart server** spawns a child and exits 0, so it relies on the container's restart policy.
**Scope (agreed with the user):**
- **Restore and restart.** The restore dialog's button restarts at once, with the full-screen overlay used for restart and update. The restore is applied before the database opens, then the page reloads. The overlay says beforehand that the restored data has its own accounts, so the sign-in page may come next.
- **Say it worked.** After the restart, a message "Restored from backup X (made on date)" (`applyPendingRestore` reports what it applied).
- **No silent waiting.** While a restore is staged and not applied, a banner in Settings: "A restore is waiting" with **Restart now** and **Cancel restore** (`discardStaged` exists, with no button today). A rollback staged for an older Docker image (Step 8) keeps its own banner.
- **Docker restarts reliably.** With `APP_INSTALL=docker`, restart exits with a non-zero code instead of spawning a child, so `unless-stopped`, `always` and `on-failure` all bring it back. If the app isn't back after a minute, the overlay shows `docker compose up -d`.
- Tests: restore + restart applies the backup and reports it; cancel clears the staged restore; the banner shows only while one waits. A CI job in a container stages a restore, restarts through the API and checks the restored data.
- Wiki: `Backups-and-Restore` (Restore a backup), `Docker`.

**Done when:** a restore needs one confirmation and no other step, in an installed app and in Docker; a waiting restore always shows its banner; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 8d of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8e - Restore on a new install, uploads to disk  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** upload and restore sit behind sign-in, so a fresh install must create a throwaway first admin before restoring. And `POST /api/backups/upload` reads the whole zip into memory (`parseAs: "buffer"`, `MAX_UPLOAD` 2 GB in `apps/server/src/routes/backups.ts`): the cause of the 2 GB limit, and a crash risk on a NAS with 1–2 GB of RAM.
**Scope (agreed with the user):**
- **Restore from the first-run screen.** Next to creating the first admin: **Restore from a backup**, only while no user exists, protected like the setup (a local request, `APP_PASSWORD`, or the setup token, which works from another device after Step 1b). Upload, check (Step 8c), restore and restart (Step 8d), then sign in with the backup's accounts.
- **Pick a backup already in the folder.** The same screen lists the zips in `backups/`, so a Docker user can drop the file into the volume and pick it without uploading.
- **Uploads go straight to disk.** The backup upload is streamed to a temp file as it arrives (the raw-stream pattern of `apps/server/src/routes/projectFiles.ts`), limited only by free disk space, checked up front from `Content-Length`; a progress bar in the web app. The same for the other zip uploads that buffer the same way: `apps/server/src/routes/import.ts` and `apps/server/src/routes/slicerZip.ts`.
- **Reverse proxy:** the nginx example on `Public-Access` (`client_max_body_size 2g`) changes to match, saying the proxy's limit is now the only one.
- Tests: first-run restore with and without the token, refused once a user exists; a backup from `backups/` restored from the first-run screen; a streamed upload over the old limit (sparse temp file) with low memory use; not enough disk space refused up front. The e2e spec for the first-run restore.
- Wiki: `First-Run`, `Backups-and-Restore`, `Move-or-Uninstall`, `Public-Access`, `Docker`.

**Done when:** a fresh install restores a backup without creating any account first, from an upload or from `backups/`; uploads have no 2 GB limit and don't buffer in memory; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Notes (done):** `import.ts` stays buffered, agreed with the user: it takes 10 MB sheets that ExcelJS and the CSV reader parse whole in memory anyway. The connector's catalog push (`PUT /api/hub/device/catalog/:library`, 100 MB) still collects its body in memory; not in this step's scope.
**Prompt:**
```
Do Step 8e of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8f - Uninstall from the app, and the pre-restore folder  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Note (Step 7c, 2026-11-26):** the shared script (`install.sh --uninstall`), `startUninstall` and the Windows uninstaller's stop, Start at login removal and data question exist; this step builds the app's dialog on them.
**Why:** on macOS and Linux the user deletes the program folder, the menu entry and the autostart entry by hand. On Windows the uninstaller doesn't stop the running app and leaves the **Start at login** entry when Settings set it. No system removes the data on request. And `pre-restore` (the data from right before a restore) stays forever, with no screen mentioning it.
**Scope (agreed with the user):**
- **Uninstall… in Settings → About & updates, on every install.** The dialog offers **Download a backup** first, and **Also delete my data (can't be undone)**, off by default. Project files are never touched.
  - **macOS and Linux (installed app):** the app stops and a small detached script removes the program folder, the menu entry, the autostart entry (LaunchAgent plist, autostart `.desktop`) and, if ticked, the data folder.
  - **Windows:** the app stops and runs its own uninstaller (`unins000.exe`) silently, passing the data choice.
  - **Docker:** the commands with copy buttons: `docker compose down` (keeps the data), `docker compose down -v` (also the volume; a mounted folder is deleted by hand). The container can't remove itself without the Docker socket, which it never gets.
  - **Source install:** the steps: stop the app, delete the folder, and the data folder's path on this machine.
- **The Windows uninstaller (`packaging/setup.iss`)**, also when started from **Settings → Apps**: stops the running app first, always removes the **Start at login** value whoever set it, and asks "Also delete your data?" (default No; a parameter answers it when the app starts it).
- **`pre-restore` gets a purpose and an end.** After a restore, the Backups card says the data from before the restore is kept until a date, with **Undo restore** (same restart flow as Step 8d). Deleted automatically after 7 days.
- Stale text: `wiki/Move-or-Uninstall.md` links `docs/hub.md` (a pointer now): link `Hub-Setup` and `Connector-Setup`. Its "Set again what a backup doesn't hold" list follows Step 8b.
- Tests: the uninstall script on a temp install folder for macOS and Linux paths (with and without data); the Docker and source dialogs show the commands; undo restore; `pre-restore` removed after 7 days. The Windows uninstaller in the release workflow's install test (silent, with and without data).
- Wiki: `Move-or-Uninstall`, `Backups-and-Restore`, `Install-on-Windows`, `Install-on-macOS`, `Install-on-Linux`, `Docker`, `Install-from-Source`.

**Done when:** an installed app is removed from **Uninstall…** on each system with nothing left but, if asked, the data; Docker and source show the right commands; `pre-restore` can be undone and cleans itself up; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Done (2026-11-30):**
- **Uninstall…** at the bottom of About & updates, Admin role only (its own rule before `server-config`'s). `GET/POST /api/server-config/uninstall`: `self` runs `startUninstall` and stops with exit 0; `installer` is a bundle without `install.sh` or `APP_HOME_DIR` (installed before 6.3.0); `docker` and `source` show commands and steps. The page ends on an `uninstalled` overlay.
- **Two gaps found on the way:** `install.sh` also removes `~/.config/autostart/<id>.desktop` (where `autostart.ts` writes it when `XDG_CONFIG_HOME` points elsewhere), and the Windows uninstaller deletes `APP_DATA_DIR` when set, as `install.sh` does.
- **`pre-restore`:** keeps the staged manifest plus `restoredAt`; 7 days, pruned by the hourly log-retention job. **Undo restore** renames it to `restore-pending` (`undo: true`); a cancelled undo goes back. An undo can itself be undone (**Restore it again**). No undo for a newer database (a failed update's undo, a Docker rollback).
- Tests: `backup.test.ts` (undo, cancel, prune, newer data), `config.test.ts` (kinds, POST, 409), `auth.test.ts` (Admin only), `uninstall.test.mjs` (the `XDG_CONFIG_HOME` case, run by hand in Git Bash), `e2e/uninstall.e2e.ts`, Undo in `e2e/restore.e2e.ts`, and a `/DELETEDATA=yes` run of the app's uninstaller in `release.yml` (not run here).
- Not done here: compiling `setup.iss` (no Inno Setup on this PC); the macOS and Linux removal from the dialog needs a real install (added as R9).
**Prompt:**
```
Do Step 8f of the 6.3.0 plan in PLAN.md. Tell me what to check by hand on macOS and Linux.
```

### [x] Step 8i - A worker's zip system presets move with the hub  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** found in Step 8b. A zip's presets go to every slicer of its library (`keepPresets`, `apps/server/src/integrations/managedSlicer.ts`). For a worker slicer (a connector computer's slicer), the hub keeps the zip's `system` folder at `<dataDir>/slicers/<id>/config/system` and points `slicerConfigDir` at it, because the hub slices with those presets. Step 8b backs up only the real `config/user` folders, and `slicers/` is "this machine only" in `NOT_BACKED_UP`. So after a move or a restore on a new machine, a worker loses the system presets it was sliced with, and `slicerConfigDir` points at the old data folder.
**Scope:**
- **Check first** whether anything fills that `system` folder again without the zip: the connector's catalog source (`deviceCatalog.ts`, `.from-device` copies, rebuilt on sync) or a worker's own report. If it does, the step only has to make that happen after a restore and point `slicerConfigDir` at this data folder.
- **If nothing does:** a backup also holds each real `slicers/<id>/config/system` folder of a **worker** row. Leave out junctions (a server slicer's `system` points into its install) and `.from-device` copies (rebuilt on sync). `applyPendingRestore` swaps it one folder at a time, as Step 8b does for `config/user`. At start, a worker row whose `slicerConfigDir` is missing but whose folder is in this data folder points there again.
- Keep the guard (`backup.test.ts`) passing: update the `slicers` comment in `NOT_BACKED_UP`.
- Tests: a worker with a zip's `system` folder → backup → restore on a fresh data folder → the folder is back and `slicerConfigDir` points at this data folder. A server slicer's junction and a `.from-device` copy are not in the zip.
- Docs: `wiki/Backups-and-Restore.md` (what a backup holds), `docs/architecture.md` (What a backup holds), ADR-0009 (amend, say which step).

**Done when:** a hub moved with a backup slices for a worker with the same zip system presets, without uploading the zip again; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 8i of the 6.3.0 plan in PLAN.md.
```

### [x] Step 8j - The Public address survives a rollback and an older backup
**Model:** Sonnet · **Effort:** Medium
**Why:** found in Step 8b. The Public address moved from `config.json` into the database, and `movePublicUrl` deletes it from `config.json`. Two cases lose it:
- A Docker rollback, or a downgrade, to a version before 6.3.0. The older app only reads `config.json`.
- Restoring a backup made before 6.3.0, whose database has no Public address.
**Scope:**
- **`config.json` keeps a copy.** Each save of the Public address writes the database row and the `publicUrl` key in `config.json`. Clearing it removes both. Older versions keep reading the file.
- **At start, a missing row takes the file's value.** This replaces the "move once and delete" in `movePublicUrl` (`apps/server/src/lib/publicUrl.ts`), with no marker. The row still wins when both exist, so a restored backup's address isn't overwritten by this machine's. Rename the function if "move" no longer fits.
- `config.json` is still "this machine only" for backups. Only the copy is new.
- Tests (`apps/server/src/config.test.ts`):
  - A save writes both, and clearing removes both.
  - A start with no row and a file value fills the row. A row that differs from the file stays.
  - `APP_PUBLIC_URL` still wins.
- Docs: `wiki/Configuration.md` (what `config.json` holds), `docs/architecture.md` and ADR-0009's Step 8b section (amend, say which step).

**Done when:** after a rollback to 6.2.x, or a restore of a 6.2.x backup, the Public address is still set; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 8j of the 6.3.0 plan in PLAN.md.
```

## Phase 67c - Rights

### [x] Step 8g - Editors: no empty Integrations tab
**Model:** Sonnet · **Effort:** Medium
**Why:** found on a VPS. An editor without `integrations.manage` but with `integrations.sync` (and the editor flag on the server's slicer task) sees **Settings → Integrations**. It opens to one slicer card whose body is empty, because every control in it is behind `integrations.manage` (`IntegrationCard.tsx`). `useHasTasks` only asks whether the user may sync or review a task that `onIntegrationsPage` puts on that page; it never asks whether the page offers them anything. The editor's real way to sync and review slicer presets is **Catalog → Sources**.
**Scope:**
- **The tab and the page are for `integrations.manage`.** `useHasTasks` (`apps/web/src/lib/integrations.ts`) and the Integrations tab in `SettingsShell.tsx` stop counting slicer tasks for a non-manager; `IntegrationsPage.tsx` drops its editor filter. An editor who opens `/settings/integrations` lands on General, as for any hidden tab. Remove `onIntegrationsPage` if nothing else uses it.
- **Check first** that an editor still reaches everything they could run from that page: slicer presets sync and review through Catalog → Sources, and `SettingsLink` / the Sources tabs keep their own checks. If one task is reachable only from the Integrations page, say so and ask before removing it.
- **No server change:** the task rights (`integrations.sync`, `integrations.review`, the per-task editor flags) stay as they are.
- Tests: update `apps/web/src/lib/integrations.test.ts` (the `onIntegrationsPage` cases); an editor with sync on and a slicer task has no Integrations tab, a manager keeps it; the direct address redirects to General. The e2e spec for the Settings tabs of an editor.
- Docs: ADR-0012 (amend: Integrations is for managers; say which step), `wiki/Integrations.md` and `wiki/Roles.md` (what an editor sees and where they sync), `docs/architecture.md` if it names the editor view.

**Done when:** an editor without `integrations.manage` never sees the Integrations tab, whatever their sync and review rights, and still syncs and reviews from the Sources tabs and Catalog → Sources; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 8g of the 6.3.0 plan in PLAN.md.
```

## Phase 67d - Print tracking

### [x] Step 8h - Grams of a Bambu LAN print  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** found on the VPS on 2026-11-26 (print #623): the Bambu LAN source, through `BEKKAS-SERVER`, recorded an A1 print sent from Bambu Studio through the cloud, and charged it 0 g and €0. The start command was seen (slots `[2]`, plate 1), but the job's 3MF was never read. Four gaps lined up:
- `readFile` (`packages/adapters/bambu/src/lan/index.ts`) tries as soon as `gcode_file` appears. That's in the first `PREPARE` report, 2 s after the start, while a cloud-sent file may still be downloading. Each report (about every 2 s) uses one of the 3 `FILE_TRIES`, and nothing tries again for the rest of the print. The failure is logged at debug only, so it left no trace. The printer's FTPS port 990 was reachable from the connector.
- The project's plate was saved unsliced, so `plateTotals` had nothing.
- Bambu Cloud's copy of the same task has the sliced weight, but `sourceRows.ts` drops it as a twin (neither new nor an update).
- `sourceRows.ts` turns the missing grams into `0` (`grams ?? 0`). The loaded spool was charged 0 g with no review, against ADR-0015 "Grams" rule 4 (the review queue).

**Scope:**
- **Check on the A1 first** (read-only, with the user): where a cloud-sent job and a job sent from Studio over LAN land (`/cache/<gcode_file>`, or another name or path), and how long after `PREPARE` the file is complete (`gcode_file_prepare_percent`). Write it in `packages/adapters/bambu/fixtures/lan/SOURCE.md`.
- **Read the file once it's there, and keep trying.**
  - Make the first try once the printer says the file is prepared, or at `RUNNING`. Then retry with a backoff (for example 10 s, 30 s, 1 min, then every 5 min) for as long as the job runs.
  - Keep the last known file name for the job, so one more try just after the end still works (the end message clears `gcode_file`).
  - A file that doesn't open as a zip counts as not there yet.
- **Say when it fails.** Log one `info` line per job on the connector, and on the hub through its log, naming why the grams weren't read: not found at which paths, refused, unreachable, or the totals couldn't be placed on a slot. Never log the access code.
- **The Cloud twin fills empty grams.**
  - When the Bambu Cloud print is the twin of one the printer's other source recorded, its per-slot weight fills the slots that have no grams, matched by slot. It never overwrites grams from the printer, the file or the plate, nor a person's edit.
  - These grams get `gramsSource` `cloud`, a new value in `GRAMS_SOURCES`.
  - It also fills prints already stored, so a Bambu Cloud sync with a range over 2026-11-26 fixes #623.
  - It becomes ADR-0015's "Grams" rule 4, before the review.
- **No grams is not 0 g.**
  - A slot that no source gives grams for waits in Filament to review as "grams unknown" instead of being charged 0 g. That means changing `grams ?? 0` in `sourceRows.ts` (two places), and the print page shows it.
  - Check first how a usage without grams can be held (`grams` is `NOT NULL` in `print_filament_usages`): a migration to nullable, or a flag. Plan mode decides.
  - Costs and stats leave an unknown slot out and count it the way `unpricedGrams` does.
- Tests:
  - **File read timing:** a file missing for the first reports is read later in the job, and a try after the end uses the kept name. No try runs before the file is prepared, and the backoff spacing holds.
  - **Failure log:** each failure kind logs once per job.
  - **Cloud twin:** it fills an empty slot and leaves a printer's, file's, plate's or edited grams alone.
  - **Unknown grams:** a slot with no grams goes to review and is never charged 0 g, and costs leave it out.
- Docs: ADR-0015 (amend "Grams": when the file is read, the Cloud twin and the review for unknown grams; say which step). Wiki pages `Bambu-LAN` (when it reads the file, what shows when it can't), `Bambu-Cloud` (it fills a LAN print's missing grams), `Filament-Review` (grams unknown) and `Prints`. Update `docs/architecture.md` if it describes this flow.
- Real test with the A1: a short print sent from Studio through the cloud gets its grams from the file (`gramsSource` `file`). Then one where the file can't be read, for example a wrong path set for the test, gets them from the Cloud twin after the next sync.

**Done when:** a Bambu LAN print gets its grams from the job file even when the file arrives late. If it can't, the grams come from the Bambu Cloud twin, and failing that the slot waits in review instead of being charged 0 g. #623 is fixed by a ranged Cloud sync. Tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Done (2026-11-30):**
- **The A1 check.** It was run read-only during a cloud-sent print and written in `fixtures/lan/SOURCE.md`. The job is `/cache/<gcode_file>`.
- **A fifth gap.** FTPS sends about 180 KB/s while the A1 prints. The 11 MB file of 26 November took 52 to 67 s, past the client's 60 s limit for the whole download, and the destroyed sockets left the read pending for good, so no later file was read on that connection. `ftps.ts` now gives up after 30 s with nothing received, and settles on `close`.
- **Unknown grams are null.** Migration 0148 makes them so, and a slot without grams waits under every level, `never` included. The review needs grams typed for it (`grams_required`), and bulk actions report it as blocked. Costs and stats count it as `unknownSlots`.
- **The import cell stays 0.** The file-row check needs grams, so `printRows` still writes `0` in the cell for a slot with no grams. `useFilament` stores the usage as null when `reported.gramsSource` says no source gave grams.
- **Not done:** the real test with the A1, because the dev env's LAN source runs on a connector, not on this PC. It is **R10** under "Open real-world tests".
**Prompt:**
```
Do Step 8h of the 6.3.0 plan in PLAN.md.
```

## Phase 68 - Release

### [x] Step 9 - Real test, docs, push & v6.3.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Real test, with the user's hardware: an ARM64 machine with the archive, a NAS or server with the container, a hub, a printer on the container's network, a project folder on the NAS shown in the hub, and one update of the hub with the connector following.- Updates and backups (Phase 67b): a Docker update leaves a backup, and a Docker rollback with the app's steps works; a newer backup is refused; a fresh install restores from the first-run screen and restarts by itself, with the public address and slicers back; **Uninstall…** on the user's PC.
- Hub (Steps 1b, 7b to 7d): the first admin of a fresh container from another device; the hub moved to a new address with its connectors following; a connector replaced by another computer, and one removed.
- The tests of "Open real-world tests" at the end of this file (R1 to R9) that the user's hardware at that point allows. Any still open go into the CHANGELOG as **Not tested on real hardware**.
- Fix anything found. Docs and wiki: `docs/hub.md` (its "a NAS joins by running a connector" is now true, with the install steps), ADR-0014 amendment, README feature list and support matrix, the wiki pages named at the top of this plan (and their screenshots), CHANGELOG, version `6.3.0-alpha.1` in root, `apps/*` and `packages/*`, `pnpm version:check`, `pnpm wiki:check`.
- Commit on `dev`, push, tag `v6.3.0-alpha.1` on `dev`.

**Run so far (2026-11-30), with the user.** Hardware: Windows 11 x64 dev hub (this desktop, not a laptop), the headless x64 connector `bekkas-server-dev` on Ubuntu, the A1. No ARM board, NAS, Docker host, Mac or Windows Server, so R1, R4 to R7 and R9 stay open.
- Passed: backup before migrations (a 11-26 DB copy, last run 6.1.0 → 6.2.0: `update-…zip` and the history entry, no second backup on restart); a database from a newer version refused at start (exit 78, message); a newer backup refused on the first-run screen; restore on a fresh source install (`pnpm start`) from the first-run screen, restarted by itself, Public address back, the backup's accounts sign in, **Restored from backup** and **Undo restore** shown. The hub moved: changed in the app first (the connector switched at its next connect), and already moved (a changed `CONNECTOR_HUB_URL`). Replace with a new computer (desktop takeover, **Change path** to a mapped drive of the same share, headless replace back with `CONNECTOR_PAIRING_CODE`). Unpair online removed the device at once.
- Not run: slicers back after a restore (the dev hub has no app-installed slicer); R10 (the A1 was on a 5-hour print); R2 (no Bambu Studio on a PC).
- Found and fixed: `detectedIps` listed the Hyper-V/WSL adapter first, so **Automatic** linked to it and picking **Internal IP** announced `172.30.16.1` to every connector (virtual adapters now last). The choice **Domain or external IP** is now **Domain or other address** and says it saves when you leave the box (the user didn't find a Save button). Wiki: `First-Run` (a fresh install opens with no accounts on the machine itself; the setup page is under **Settings → Users**), `Hub-Setup` (after a move, set the Public address too), `Settings-General`, `Public-Access`. ADR-0024 amendment.
- Confirmed: first admin from another device answered a raw `403 forbidden_host`: Step 1b was then done in this session (see its Done note).
- Then, with Inno Setup installed again on this desktop (`winget`, per user), on a `setup.exe` built here (per user, port 4392, nothing else on it):
  - **Restore and restart on the installed app hung** while the browser the launcher opened was on Home: the printer status stream ended its connections in `onClose`, which Fastify runs only after in-flight requests end, so the server never exited. **Fixed** (`preClose`, test in `printerStatus.test.ts`); Restart server, updates and Stop server had the same wait. After the fix it restarted with 22 browser connections open.
  - **Uninstall…** without and with **Also delete my data**: program, Start menu, Start at login, uninstall entry and processes gone; data kept, then gone; the production connector on this PC untouched. **An empty `Programs\3D Maker Suite\node` stayed** (as from an older uninstall on 11-03): **fixed** in `setup.iss` (empty folders removed at the end).
  - **The hub updated, the connector followed:** a throwaway branch at `6.3.0-alpha.1`, its connector bundle served on bekkas-server with `APP_DOWNLOAD_URL`: 1.4 s after the hub came back on the new version the connector downloaded it (checksum first), restarted itself and reported 6.3.0-alpha.1 to the hub. Back to 6.2.0 afterwards.
  - Open question (not changed): `install.sh` of an older archive over a newer self-updated install keeps running the newer one (the launcher runs the newest folder in `versions/`). Only reachable with a hub older than its connector.
- **Released (2026-11-30):** Step 1b done in this session; CHANGELOG, version `6.3.0-alpha.1`, full suite here (`pnpm test` 1842 passed; `pnpm test:e2e` 306 passed, 8 skipped; default limits). The first tag's release run failed in `check` on a test bug that never ran on Windows (`packaging/uninstall.test.mjs`, a second install in one test), so nothing was published. CI then showed three more never-run or racy tests: the Windows headless uninstall step (its hub ended with the step before), `review-bulk-edit` (a quarter-hour scheduler tick imported the prints) and `tags-setting` (a refetch from the page before). All fixed. The image test's Docker first-admin step was corrected to what CI measured (ADR-0012). Agreed with the user, the tag was moved to the green `dev` HEAD (`814911b1`): release workflow green on every build and both image architectures, 22 assets, the wiki job skipped.
- **Open:** `apps/connector/src/sync.test.ts` "hub root sync … keeps two devices and the hub in sync" timed out once in CI `check` and passed on the re-run (not investigated). The R-tests stay open as listed in the CHANGELOG.

**Done when:** every scenario worked; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Prompt:**
```
Do Step 9 of the 6.3.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 10 - Docs, push & v6.3.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- Only document what changed since the last 6.3.0 pre-release. `pnpm screenshots` if a page changed, README, CHANGELOG, version `6.3.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.3.0` on `main`. Check the run, the release, the images (both architectures on `ghcr.io`) and the wiki.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; the images exist for x64 and ARM64; the wiki was published by the release.
**Prompt:**
```
Do Step 10 of the 6.3.0 plan in PLAN.md. Only document what changed since the last 6.3.0 pre-release.
Then fast-forward main to dev, push, push the v6.3.0 tag and confirm the release.
```

---

# Plan 6.4.0 - Review fixes, spools in printers, what the AMS tells, accounting and quote documents

Fixes found while using 6.3.0: a wrong row in Review and import that can't be skipped, a LAN print that can't be corrected from Bambu Cloud, copy buttons that copy nothing, names missing on the Integrations and machine pages, and a print setup that can't be saved once one of its 3MF files was renamed or deleted. Adds: a right to load spools into printers, an optional filament preset per spool, and more from a Bambu printer: re-read the AMS, humidity and temperature, serials and new accessories. Also adds: print alerts (finished, failed, cancelled) switched per printer source; an Accounting switch with taxes; company branding; an Emails tab with templates; quotes with several projects, taxes, discounts (with a default per client), a PDF document and sending by email; and in Print setup and quotes, plates at full width with larger colors, spool selection for all plates, and production cost options per plate. Needs Plan 6.3.0 released.

How this plan works:
- **Decided with the user (2026-12-01):**
  - Skip on a new review row is remembered.
  - Loading spools is its own on/off right.
  - A spool's preset is optional; empty means today's automatic match.
  - A new AMS module is suggested, never created without a click.
  - Humidity shows in the live status only.
  - A LAN print's Cloud twin is offered as an update with Skip preselected.
- **Decided with the user (2026-12-02):**
  - Print alerts are switched per printer source, in its Edit dialog: Finished = success, Failed = error, Cancelled = warning.
  - The quote document has one production line per project, plus one for uploaded files. Each line carries its production cost, the whole failure margin and the markup. The labour line is hours × rate. The totals stay as today.
  - Alert emails share one template. Templates have a **type** (alert, test, quote; order later), and each type can have several templates, one of them the default. The Send quote window has **Change template** (pick another of that type) and **Edit template** (open it in the Emails tab).
- **Asked by the user (2026-12-02):** in Print setup and quotes, files and plates as folding cards (plate inside file), plates at full width, only the checkbox ticks, and a file's checkbox ticks all its plates; **Spool selection** in Defaults for all plates (auto match by color, a specific spool, clear); production cost options (printer wear and accessory wear with editable hours from the printer, maintenance, energy) for all plates and per plate; larger slot colors.
- **Asked by the user (2026-12-03):** document templates in **Settings → Accounting**, like the email templates: each with a type (quote; order later) and a format (A4 or Letter), made, edited and previewed there (Step 22a). Step 22's document has one fixed A4 layout.
- **Decided with the user (2026-12-03):**
  - A quote has one discount for production and one for labour, each by percentage or amount. A client keeps the same two as its default, and picking the client fills them in.
  - The production discount comes off the production price (production cost + failure margin + markup).
  - A discount given as an amount comes off the whole quote, not each print.
  - Email templates are one preference holding a list, like the taxes. The message is Markdown, sent as HTML with a plain-text part. The built-in templates are English data in core, kept per language. A new **Emails** right (`settings.emails`) holds the mail server and the templates, given to whoever had Alert settings (Step 19).
- **Decided with the user in Step 22's plan mode (2026-12-03):** an SVG logo goes into the PDF through `svg-to-pdfkit`; a quote gets its own **Valid until** date, starting at today plus the validity days; the document is A4.
- **Decided with the user in Step 22a's plan mode (2026-12-03):**
  - A document template sets the paper (A4 or Letter), a one-line title, the logo on or off, an accent colour, the client details line on or off, the generic client name, and four text blocks: company, client (the envelope window), text above the lines and footer. The company and client details are one block each, with variables, so a line is added or removed by writing it.
  - The blocks are Markdown (bold, italic, lists, links, line breaks) with `{{variables}}`, edited like the email templates; the page's frame (logo, window, lines, totals, page numbers) stays fixed.
  - Footer text and Generic client name move into the template; Validity (days) stays in Accounting.
  - A quote can pick another quote template (`quotes.documentTemplateId`); a made PDF stays as it was until Generate again.
  - The preview is drawn with pdf.js; templates are one preference list (`documentTemplates`), edited with Quotes Manage; the built-ins are English data in core per language.
- **Decided with the user in Step 23d's plan mode (2026-12-04):** one lifetime-hours field per accessory on the plate's printer; on a phone the hours go under their switch; the project's and the quote's production cost say which items some plates leave out.
- **Proposed in planning, open to change (2026-12-03):**
  - Picking a client with a discount replaces the quote's; leaving that client clears it only if it wasn't changed by hand (Step 21c).
  - The document keeps its lines at full price and shows the discounts in the totals (Step 22).
- **Proposed in planning, open to change (2026-12-02):**
  - Colors: a 24 px file color per slot, the picked spool's color beside it (file → spool), and colors in the spool picker (Step 23b).
  - Auto match takes the slot's material first, then the nearest color; an in-use spool before a new one (Step 23c).
  - Production cost options are stored per plate and only change estimates, never recorded prints (Step 23d).
  - The Accounting switch is on by default, so nothing disappears on update. Off hides the Accounting sidebar group, its Settings tab and its pages. The API stays.
  - Quote prices are shown without tax, and tax is added per line. A quote keeps the tax it used (name, %), so editing a tax later doesn't change old quotes.
  - The quote document also shows the issue date and **Valid until** (validity days in Accounting, default 30), Qty, unit price, tax and amount columns, an editable footer ("This document is not an invoice."), and an editable generic client ("Final consumer") when no client is picked.
  - The PDF is made on the server with `pdfkit` (no PDF library yet, and the file must be attachable to an email) and stored with the quote.
  - The company contact is split into email, phone and website.
- **Brand-agnostic core** (`CLAUDE.md`): AMS units, modules and "read now" are generic printer-status fields and operations, filled by the Bambu LAN adapter. Other adapters leave them empty. Through a connector they're part of the closed list of operations (ADR-0014, amend where a step adds one).
- **Docs and wiki follow each step in the same commit**, as named in each step.
- Hardware here: one Bambu A1 on LAN (`printer-test-environment` memory). What the A1 and its AMS Lite really report is checked with the user, read-only, before a step relies on it.

## Phase 69 - Fixes

### [x] Step 1 - Copy works in dialogs, and the headless code has a Copy button
**Model:** Sonnet · **Effort:** Medium
**Why:** in Hub management the pairing code's **Copy** button copies nothing. On a hub opened at `http://<lan-ip>`, `navigator.clipboard` is missing, so `copyText` (`apps/web/src/lib/clipboard.ts`) falls back to a hidden textarea appended to `document.body`. Every caller sits in a modal `<dialog>` (`ConfirmDialog`, `AddDialog`, opened with `showModal()`), which makes the rest of the page inert. The textarea can't be selected, `execCommand("copy")` copies nothing, and **Copied** may still show. The headless pairing window (`HeadlessDialog` in `apps/web/src/pages/hub/HubPage.tsx`) shows the code as large text with no Copy button.
**Scope:**
- Fix it once in `copyText`: put the textarea inside the open dialog (`document.activeElement?.closest("dialog") ?? document.body`), focus and select it, and report failure when `execCommand` returns false, so **Copy failed** shows instead of **Copied**. Every `CopyButton` gets the fix (pairing code, change user, replace with a new computer, `CommandBlock`).
- `HeadlessDialog`: a `CopyButton` next to the code, also when it's reused for a headless replace (`MachinePage.tsx`).
- Tests: a unit test for the fallback inside an open modal dialog, and the hub e2e spec copying the desktop and the headless code on a non-secure origin (read the clipboard, or the fallback's copied text).
- Docs: wiki `Hub-Management` and `Connector-Setup` if they describe copying the code.

**Done when:** Copy puts the code on the clipboard from both pairing windows over plain `http://<lan-ip>`; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 1 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 2 - Printer names on Integrations and the machine page
**Model:** Sonnet · **Effort:** Medium
**Why:** a network printer's integration has no account (`account: null`), so its card in **Settings → Integrations** falls back to `integrations:account.untitled` ("Bambu Lab printer (LAN) account", `AccountCard.tsx` `AccountBlock`). On a machine's page in Hub management, the Printers card shows "Bambu Lab printer (LAN) at 192.168.1.81" (`MachinePage.tsx` `Reach`, `hub:machine.sourceAt`). It looks the printer up by `p.integrationId === i.id`, not by the integration's `printerId`, and `usePrinters` may be missing for the user.
**Scope:**
- The card title of a network printer's integration is the printer's name (`printers.find(p => p.id === i.printerId)?.name`, the pattern of `AccountSources.tsx`). It falls back to today's text only when no printer is linked yet.
- The machine page's Printers card: the printer's name with the address kept, e.g. "A1 · Bambu Lab printer (LAN) at 192.168.1.81" (one i18n key with `name`, `adapter`, `host`; no string concatenation). Look up by `printerId` first. Check why the current lookup misses: a printer row without `integrationId`, or printers not loaded for this user.
- Tests: the card title and the machine page line with a linked printer, and without one. Update the Integrations and Hub e2e specs.
- Docs: wiki `Integrations`, `Hub-Management` (texts and screenshots if they show the old title).

**Done when:** both places show the printer's name, and the IP stays on the machine page; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 2 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 3 - Footer centered, screenshots with the wide logo
**Model:** Sonnet · **Effort:** Medium
**Why:** the footer ("2026 | v6.3.0 - Stable | by AZSeashell | GitHub") sits on the left. The screenshots should all show the sidebar with the wide logo centered and no app name. The wiki shots do (`brandShowName: false` in `scripts/screenshots.shot.ts`), but the README shots don't: `docs/images/dashboard.png` still shows the small icon with "3D Maker Suite".
**Scope:**
- Center the footer's content horizontally, on mobile and desktop (canonical Tailwind classes).
- Find why the README test's shots ignore the `beforeEach` preference (order, a second app instance, a later preferences write, a reset by a seed), and fix it at that cause. Every image in `docs/images` then shows the centered wide logo with no app name, the sign-in card included.
- `pnpm screenshots`, then check README, wiki and site images by eye; commit `docs/images`.

**Done when:** the footer is centered; every regenerated screenshot shows the centered logo with no app name; lint, `pnpm typecheck`, the footer's e2e spec and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 3 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 4 - A print setup whose file is gone can still be saved
**Model:** Sonnet · **Effort:** Medium
**Why:** found on the VPS with project 154 (2026-12-02). Its print setup had a plate of `03_model/154_Catan-carina_board_tiles.3mf`; the file was later replaced by `board-land-tiles.3mf` and `board-ocean-tiles.3mf`. The rescan dropped it from `meta.models`, but its `project_slice_plates` row stayed (on purpose: an offline device or an unmounted share must not lose the setup; `read` reports it as `missing`). The page only draws files in `meta.models` (`SlicingSetup.tsx` `files`), so the plate is invisible ("no file selected"), yet it stays in the draft (`useSlicingDraft` `stored`, kept by `SliceSetup.tsx` when another file is picked). `PUT /api/projects/:id/slicing` rejects it (`projectSlicing.ts`: 400 `invalid_reference` "Unknown plate 1 of …"), so **Save** and **Slice** both show only "Could not save the setup." and nothing on the page can remove the plate. Same in 6.3.0 and on `dev`; the user cleared it by hand with `PUT {"plates":[]}`.
**Scope:**
- Fix it once in the PUT route: a plate whose file or plate number the project no longer has is dropped from the save when the project already stored it (same file and plate in `own`), instead of failing the whole save. A plate the project never stored and doesn't have stays 400 (nothing the client invents is read). Nothing is dropped by a scan: the setup survives a file that is only offline.
- The page tells it before the save: under **Print setup**, one line when stored plates belong to files the project no longer lists, e.g. "2 plates of files no longer in the folder are removed when you save." (ICU plural, one i18n key). Save and Slice work without any other click.
- Check whether those plates' last slice still counts anywhere (project costs, `routes/costs.ts`, the print estimate, auto slicing) and say in the summary; leave them out if they do.
- Tests: the route saves with a stored plate of a gone file plus a valid one (200, the gone one dropped, the valid one stored); an unknown plate that was never stored is still 400; the page shows the line and saves. The print setup e2e spec if it covers saving.
- Docs: wiki `Projects` (**Print setup**: what happens to the plates of a renamed or deleted file); `docs/architecture.md` if it describes the slicing PUT.

**Done when:** a project whose saved setup has a plate of a file that is gone saves and slices again from the page, and a made-up plate is still refused; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 4 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 5 - Docs, push & v6.4.0-alpha.1
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Check with the user: the copy buttons over `http://<lan-ip>` (desktop and headless pairing code), the printer names on Integrations and the machine page, the centered footer and logo, and on the VPS a project whose setup had a renamed 3MF: the page says its plate goes, Save and Slice work.
- CHANGELOG (Steps 1-4), version `6.4.0-alpha.1` in root, `apps/*` and `packages/*`, README Status line, `pnpm version:check`, `pnpm wiki:check`. Full suite (`pnpm test`, `pnpm test:e2e`) by the timeout rules.
- Commit on `dev`, push, tag `v6.4.0-alpha.1` on `dev`.

**Done when:** the checks passed; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Prompt:**
```
Do Step 5 of the 6.4.0 plan in PLAN.md. Guide me through each check, then release.
```

## Phase 70 - Review and import

### [x] Step 6 - Skip a new row for good  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a spool from Bambu Cloud shows as **new** in Review and import. It's wrong, and it can't be deleted in Bambu Cloud because it isn't shown there. Skip on a new row isn't saved (`ReviewTable.tsx` leaves skipped rows out of the request), so the row comes back on every sync and keeps the source "waiting". A new row without "Let me review" is `auto: "apply"`, so the next automatic sync creates it anyway. The only dismiss works for changed rows (`importSnapshots`, keyed by `targetId`).
**Scope (decided with the user: Skip is remembered):**
- Confirming a review with a **new** row (no candidates) set to **Skip** adds its source key to `deleted_sources` (`packages/db/src/schema.ts`, written today by deletes and unlinks). The review then already skips it, leaves it out of the waiting count (`review.ts` `deleted` → `optional`), and an automatic sync never creates it. For every data type, not just spools.
- The row stays listed, greyed, as **You skipped this** (not "You deleted this"). Plan mode checks whether this needs a `reason` column in `deleted_sources` (a migration) or can be told apart another way. Choosing **Create** clears the mark as today (`clearDeleted`).
- The source's waiting count is recomputed after the confirm, so the alert and badge clear at once.
- Check the other row kinds a user can't get rid of (ambiguous, invalid) and say in the summary whether any of them still nags.
- Tests:
  - A skipped new spool and a skipped new print stay out of later reviews' waiting counts and are never auto-created.
  - Create brings one back.
  - The label shows.
  - The e2e spec for Review and import.
- Docs: wiki `Sources-and-Sync` (what Skip does on a new row), `Bambu-Cloud`, `Archive-and-Delete` if it describes the deleted list; `docs/architecture.md` if it describes the review; ADR-0018 amendment if `deleted_sources` changes.

**Done when:** a new row confirmed as Skip never comes back as waiting and is never imported by an automatic sync, and Create brings it back; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 6 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 7 - A LAN-tracked print in a Bambu Cloud review  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a print tracked live through Bambu LAN also exists in Bambu Cloud. A Cloud **Review and import** for a period never shows it: `printRows` (`apps/server/src/integrations/sourceRows.ts`) finds it as a twin (`samePrint`), fills empty grams (`fillFromTwin`, 6.3.0 Step 8h) and drops it. So a wrong LAN print (grams, spool, duration, result) can't be corrected from the Cloud's data.
**Scope (decided with the user: shown, Skip by default):**
- Twins stay in the review as rows on the stored print (`raw.id = stored.id`, a direct hit), with their slots kept, so per-slot grams, filament and spool, `durationSec`, outcome and failure reason, and title show as differences.
- Leave out `startedAt`: up to 60 s apart by design, it would always differ.
- **Skip preselected, never automatic:** no `auto`, so a twin never counts as waiting and no automatic sync applies it. **Update** writes through `printImport.update`, with the Cloud's grams marked `gramsSource` `cloud`.
- `fillFromTwin` stays for automatic runs: empty grams are still filled without a review.
- Once updated, the row is identical on the next review (no endless "changed"). Check that the Cloud external id doesn't need storing on the LAN print for that; if it does, plan mode decides how.
- Plate isn't a print column, so it isn't compared (out of scope; note it).
- Tests: a twin shows with its differences and Skip; Update corrects grams, spool and duration; an automatic sync still only fills empty grams; an updated twin shows identical next time. The e2e spec for a ranged Cloud review.
- Docs: wiki `Bambu-Cloud` (correcting a LAN print from the Cloud), `Bambu-LAN`, `Sources-and-Sync`, `Prints`; ADR-0015 amendment ("Grams": the twin in a review, saying this step).

**Done when:** a Cloud review over a LAN print's date shows that print with its differences and Skip, Update corrects it, and nothing changes without the user; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 7 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 8 - Docs, push & v6.4.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Check with the user on the A1: skipping the wrong Bambu Cloud spool, and a Cloud review over a LAN print.
- CHANGELOG, version `6.4.0-alpha.2` in root, `apps/*` and `packages/*`, README Status line, `pnpm version:check`, `pnpm wiki:check`. Full suite (`pnpm test`, `pnpm test:e2e`) by the timeout rules.
- Commit on `dev`, push, tag `v6.4.0-alpha.2` on `dev`.

**Done when:** the checks passed; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Prompt:**
```
Do Step 8 of the 6.4.0 plan in PLAN.md. Guide me through each check, then release.
```

## Phase 71 - Spools in printers

### [x] Step 9 - The right to load spools  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** loading a spool into a printer slot (`PUT /api/printers/:id/slots`) falls under the path rule for printers at **Manage** (`apps/server/src/lib/auth.ts`). An Editor who changes spools all day can't load one.
**Scope (decided with the user: a new on/off right):**
- A switch **Load spools into printers** (`printers.loadSpools`) next to the other on/off rights in `packages/core/src/schemas/roles.ts`. On for Admin and Editor, off for Viewer. It can be set per role and per user like the others. Existing custom roles: plan mode decides the default (proposed: on where the role has Printers at Write or more) and how it's written (migration or defaults).
- The slots route checks this right instead of Printers: Manage. `LoadedSpools.tsx` (Accept suggestion, Clear, the picker) and the spool page follow it. Read-only users still see what is loaded.
- Tests: role defaults; an editor loads and clears, a viewer is refused (403) and sees no controls; a per-user override. The e2e spec for loaded spools as an editor.
- Docs: ADR-0016 amendment (saying this step), wiki `Roles`, `Users`, `Printers`, `Filament`.

**Done when:** an Editor loads and clears spools without Printers: Manage, a Viewer can't, and the right can be switched per role and user; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 9 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 10 - A spool's filament preset
**Model:** Sonnet · **Effort:** High
**Why:** a spool stores no preset. The slice setup works one out each time (`spoolPresets`, `packages/core/src/schemas/projectSlicing.ts`: brand + material + name, then brand + material, then Generic), and it isn't always the one the user prints that spool with.
**Scope (decided with the user: optional, nothing else changes):**
- `spools.presetId`, nullable, set to null when the preset is deleted (Drizzle migration; back up the DB first). Zod schema, API and data export/import carry it.
- The spool form: a **Filament preset** picker of filament presets. Empty shows the automatic match as a hint ("Automatic: …").
- `spoolPresets` returns the spool's own preset as `best` when set. The slice setup's "For this spool" and `slotAdvice` use it with no other change. Loading a spool into a printer sets no slot preset (as today).
- Spoolman and Bambu Cloud spool sync leave the field alone.
- Tests: the picker, `spoolPresets` with and without the field, a deleted preset clears it, export/import round trip. The spool e2e spec.
- Docs: wiki `Filament` (the field), `Presets` or `Projects` where the slice setup's spool suggestion is described; ADR-0020 amendment if it describes how a spool's preset is chosen.

**Done when:** a spool can keep a preset, the slice setup offers it first, and empty behaves as today; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 10 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 11 - Read the AMS now
**Model:** Sonnet · **Effort:** High
**Why:** AMS trays are matched to spools from the live status (`createAutoLoad`), only when the printer pushes a change. The Filament page's **Sync** only syncs spool libraries (Bambu Cloud's filament list, Spoolman), and nothing asks the printer again after the user edits spools in the app.
**Scope (decided with the user: a button to re-read):**
- A generic printer-status operation "read now" (core interface; Bambu LAN sends `pushall`; through a connector, one more operation in the closed list, ADR-0014 amend). Adapters without it don't show the button.
- **Read from printer** on the printer's loaded spools card. The Filament page's **Sync** also re-reads every live printer's slots after syncing the libraries, so one button brings everything. Allowed with the Step 9 right. The matching then runs as today (`createAutoLoad`).
- Feedback: the small loader while it runs, the result in the card ("Read just now"), and a clear message when the printer is offline.
- Tests: the operation on the LAN adapter (fixture), through the connector bridge, the button and the right. The loaded-spools e2e spec with the mock printer.
- Docs: wiki `Printers`, `Filament`, `Bambu-LAN`, `Connector-Setup` if it lists operations.

**Done when:** pressing the button (or Sync on Filament) makes the printer report its trays and the slots update; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 11 of the 6.4.0 plan in PLAN.md.
```

## Phase 72 - What the printer tells

### [x] Step 12 - AMS humidity and temperature
**Model:** Sonnet · **Effort:** High
**Why:** each AMS unit in a Bambu LAN report carries `humidity` (a level), `humidity_raw` and `temp`, but nothing reads them (only the fixtures have them).
**Scope (decided with the user: live status only):**
- **Check on the A1 first** (read-only, with the user): what its AMS Lite reports. The AMS Lite may have no humidity sensor. Write it in `packages/adapters/bambu/fixtures/lan/SOURCE.md`. A unit that doesn't measure shows nothing, not a made-up value.
- The live status snapshot gains generic `units[]` (`id`, `humidityPct` or `humidityLevel`, `temperature`) in `packages/core/src/schemas/integrations.ts`; the Bambu LAN map fills it (percent from `humidity_raw` when present, else the level with its meaning stated).
- Shown per unit on the dashboard's Live status card and on the printer page. No history, no alert.
- Tests: the map from the fixtures (with, without, AMS HT), the card. The dashboard e2e spec with the mock printer.
- Docs: wiki `Dashboard`, `Printers`, `Bambu-LAN`; ADR-0015 if it lists the status fields.

**Done when:** an AMS that measures humidity shows it, with its temperature, on the dashboard and the printer page; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 12 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 13 - Serials and new accessories from the printer  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a printer's serial is already stored from Bambu Cloud (`dev_id`) and LAN. The LAN adapter already asks `get_version`, whose `module[]` lists each part with `sn`, `sw_ver`, `hw_ver` and `product_name` (an AMS Lite, for example), but it keeps only the printer model. Accessories (`accessories.serial`, `accessory_installs.installedAt`) are only ever added by hand.
**Scope (decided with the user: suggest, the user confirms):**
- **Check first:** printers created before their source was linked get their serial filled when empty, and the printer page shows it. Fix if not.
- The status gains generic `modules[]` (kind, name, serial, firmware) from `get_version`. Plan mode decides which modules count as accessories (AMS units yes; the printer's own board and toolhead probably not) and how often to ask (at connect and after a reconnect).
- **A module the app doesn't know** (no accessory with that serial) raises one alert per serial: **New accessory found: AMS Lite (serial …) on A1**, with **Add**. Add opens the new-accessory form filled in (name, type, serial, the printer, install date today, editable). Dismiss means never ask for that serial again.
- A known serial installed on another printer, or not installed, suggests moving or installing it the same way. A known module's firmware is shown on the accessory page.
- Nothing is created or installed without the user.
- Who sees and acts: the accessory rights as today (`printers: manage` to create, `printers: write` to install).
- Tests: modules from the version fixture, the alert once per serial, Add prefilled and installed with the date, dismiss is remembered, a moved module. The accessories e2e spec with the mock printer.
- Docs: wiki `Accessories`, `Alerts`, `Printers`, `Bambu-LAN`; ADR-0015 amendment (modules in the status).

**Done when:** a Bambu LAN printer's AMS shows up as a suggested accessory with its serial, and Add creates and installs it with the chosen date; nothing is created without the user; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 13 of the 6.4.0 plan in PLAN.md. Show me what the A1 reports in get_version before you build on it.
```

### [x] Step 14 - Alerts for a printer's prints
**Model:** Sonnet · **Effort:** High
**Why:** a print tracked live raises **Print finished** (success) or **Print failed** (error) in `raisePrint` (`apps/server/src/integrations/printerStatus.ts`), and nothing for a cancelled print. It ignores the source's Alerts setting (`sync_policies.alert_severities`, checked by `raisesSeverity` only for syncs). A network printer's Edit dialog has no Alerts section: `PolicyFields` (`PolicyRow.tsx`) takes the live `printerStatus` branch, which shows only the review level and Track usage.
**Scope (decided with the user: per printer source; Finished, Failed, Cancelled):**
- The live branch of `PolicyFields` gets an **Alerts** fieldset for the printer's prints: **Finished** (success), **Failed** (error), **Cancelled** (warning). It's stored in `alert_severities` like the Bambu Cloud's, and all three are on by default (null, as today).
- `raisePrint` checks the source's severities. A cancelled print raises a new kind `print_cancelled` (warning): `ALERT_KINDS` plus a migration rebuilding `alerts_kind_ck` (as `0127_printer_alerts.sql`), `ALERT_KIND_CATALOG` (needs `prints` read, default `app`), the alert text (`evaluate.ts` `textOf`) and the UI texts.
- Generic: every live printer source gets it (Bambu LAN, Moonraker, OctoPrint, PrusaLink), not just Bambu.
- Tests: each severity switched off raises nothing for its outcome; a cancelled print raises a warning; the fieldset in the dialog; per-user subscriptions to `print_cancelled`. The Integrations e2e spec.
- Docs: wiki `Alerts`, `Integrations`, `Sources-and-Sync`, `Bambu-LAN`, `Moonraker`, `OctoPrint`, `PrusaLink`; ADR-0008 amendment (saying this step).

**Done when:** a printer source's Edit dialog switches Finished, Failed and Cancelled alerts, and a cancelled print raises a warning; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 14 of the 6.4.0 plan in PLAN.md.
```

## Phase 73 - Release checkpoint

### [x] Step 15 - Real test, docs, push & v6.4.0-alpha.3
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Real test with the A1 and its AMS Lite:
  - an Editor loads a spool
  - **Read from printer** and Filament's **Sync**
  - humidity shown, or rightly absent
  - the AMS suggested as an accessory and added with its serial
  - a spool's preset offered first in the slice setup
  - a cancelled print raises a warning, and with **Finished** switched off a finished print raises no alert
  - the open R-tests the hardware allows (R2, R10)
- Fix anything found. Docs and wiki as named in each step, README feature list, CHANGELOG, version `6.4.0-alpha.3`, `pnpm version:check`, `pnpm wiki:check`, full suite by the timeout rules.
- Commit on `dev`, push, tag `v6.4.0-alpha.3` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Prompt:**
```
Do Step 15 of the 6.4.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

**Done (2026-12-03), with the user, on the A1 with its AMS 2 Pro, read by the dev hub (the source moved from the connector to the hub for the test).** Passed: an Editor loads and clears a spool; **Read from printer** and Filament's **Sync** ("1 printer read"); humidity 37% and 22°C; the AMS suggested as **New accessory found: AMS 2 Pro (serial …) on 01-Becas** and **Add** filled in; a spool's preset offered first ("For this spool"); print #644 finished with **Finished** off and raised no alert. Skipped by the user: the cancelled print (tests cover it). R2 and R10 stay open (a production printer).
Fixed on the way: the printer page's loaded spools showed `form.spoolOption` and `spools.name` (the route didn't load `prints` and `filament`); **Test connection** said unreachable on a working source (the A1 refuses another connection: a test of the same printer and code uses the live one); a job file's grams were lost by a restart that never closed the app (trackers are now saved when they arrive; #644 got its grams from the Cloud twin).
Asked by the user during the test: the live status card shows each AMS on its own (slots and modules carry `unit`), named and linked as its accessory, with matched spools by name and grams left, two columns from `lg` (by the window, not the card: the sidebar narrows there), full width on the dashboard, and the same card on an accessory's page.
Not done, for a plan step: **Test** before saving a move to another machine can still be refused by a printer at its connection limit, and says unreachable.

## Phase 73b - Fixes from the A1 test

### [x] Step 15b - Job file grams when the print ended during a restart  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** found in Step 15 (print #644). The Bambu LAN adapter takes the job's file name (`gcode_file`) only while the printer prints. When the app starts again after a print ended while it was down, or in its last seconds before any read, the first report is already `FINISH`. Nothing is read, and the print the hub's tracker resumes is recorded with grams unknown. Bambu Cloud fills them on its next sync. A LAN-only printer waits in Filament to review. Step 15 already saves the trackers when a file's grams arrive, so a restart after the read is covered.
**Scope:**
- **Check on the A1 first** (read-only, with the user): after a print ends, the report still names its `gcode_file`, the file is still in `/cache`, and the report says which tray it used (`tray_now`, `mapping` or another field). The 3MF read on 2026-12-03 after #644 ended gave 22.19 g in 2.8 s. Write it in `packages/adapters/bambu/fixtures/lan/SOURCE.md`.
- Read the file at an end the adapter only saw after connecting. Plan mode decides how without downloading the last file on every restart while the printer sits finished for hours. For example, only when the hub's tracker still has that job active (it resumes after a restart), asked through the status operation, or with the job id in the report matching.
- A multicolour job's slots without the start command's mapping: plan mode checks what the end report gives. A total that can't be placed is dropped as today and waits to review, never a guess.
- Tests: the adapter with a recorded end and no start (fixture), a print ended during a restart gets its file's grams, a finished printer idle for hours is not read again. The server's printer status tests for the resumed tracker.
- Docs: wiki `Bambu-LAN` (grams after a restart), ADR-0015 ("Grams", amend saying this step).

**Done when:** a print that ended while the app restarted gets its job file's grams on the A1 with no Bambu Cloud sync, and a finished printer isn't read again on each restart; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 15b of the 6.4.0 plan in PLAN.md. Show me what the A1 reports after a print ends before you build on it.
```

**Done (2026-12-03).** After an end the A1 names no file and no tray, but keeps the job's id and name (`fixtures/lan/SOURCE.md`). `readStatus(open?)` now says which jobs the tracker still follows without grams, from the server and the connector. Bambu LAN reads the file of one it finds already ended, and takes a missed start command's slots from the printer's `<plate>_<name>.bbl`, matched by `subtask id` (ADR-0015, 6.4.0 Step 15b). Checked on the A1, read-only, with the new adapter and a tracker in memory: with #644 open it read two files and gave 22.19 g on slot 0; with no open job it downloaded nothing. A hub really restarted during a print was skipped by the user: **R11**. A print already followed by the next one when the app is back is Step 15d.

### [x] Step 15c - A printer at its connection limit  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** found in Step 15. A Bambu printer takes only a few connections at once. The A1, read by the production connector and the dev hub, accepted the TCP connection on 8883 but never finished the TLS handshake of another one. Step 15 made a saved source's **Test** use its live connection. Still left: **Test** in the Add or Edit form before saving a move to another machine (`POST /api/integrations/test`, through the new machine's connector), and saving that move. Save checks the printer (`foundPrinter`, 422 when it doesn't answer) while the old place still holds its connection. Both say **The vendor service can't be reached**, and the move can't be saved.
**Scope:**
- Tell a refused connection apart: TCP connects but the TLS or MQTT sign-in never completes. Give it its own error code and text, for example **The printer answered but takes no more connections. Close Bambu Studio or another app that reads it, then try again.** Check that `IntegrationError` codes and `integrations:errors.*` are generic; Bambu LAN fills it. Other adapters keep `unreachable`.
- **Saving a move:** plan mode decides how a source that already knows its printer (serial linked) moves without needing a second connection. For example, the old place's feed closes first and the new place connects after, or the save skips the probe when the serial is already known and the check runs after the switch. Nothing is lost when the new place can't connect: the source shows its error and can be moved back.
- Tests: the adapter with a socket that connects and never answers TLS (the new code, not `unreachable`), the form's text, a move of a saved source while its live feed is open. The e2e spec for Bambu LAN setup.
- Docs: wiki `Bambu-LAN` (Problems: a printer at its connection limit), `Connector-Setup` if it describes moving a printer to a machine, ADR-0024 if it lists the errors a test gives.

**Done when:** a printer at its connection limit says so instead of unreachable, and a saved Bambu LAN source moves between the hub and a connector while the printer is at its limit; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 15c of the 6.4.0 plan in PLAN.md.
```

**Done (2026-12-03).** New error code `busy` (migration 0154, for `sync_runs`): Bambu LAN says it when TCP connects and the sign-in never goes through, in **Test**, a listing and **Read from printer** (`printer_busy`). Saving a linked source's move never asked the printer, so saving is unchanged: a server test now covers a move while the printer takes no more connections, and the Edit page says that **Save changes** works when **Test** from the new machine is busy. A new source, an unlinked one or another **Printer** pick still asks it, and now says why. Not tried on the A1: **R12**.

### [x] Step 15d - A print that ended while down, with the next one already running  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** found in Step 15b. When the app is back only after the next print has started, the first report shows the new job. The tracker closes the earlier one as gone (`gone` in `jobTracker.ts`): its outcome is a guess from the last progress seen, so a finished print can be recorded as **failed**, and its job file isn't read, so its grams are unknown. Bambu Cloud corrects both on a sync; a LAN-only printer keeps them.
**Scope:**
- **Grams:** the adapter reads the earlier job's file too. The tracker's open job names it, and it stays in `/cache` with its `.bbl` (Step 15b). Plan mode decides how totals reach a job the report no longer shows, without holding up the new job's tracking, and only after checking that the `.bbl` is still that job's (`subtask id`).
- **Outcome:** check on the A1, read-only, with the user, whether anything says how the earlier job ended (the report, the files in `/cache`). If nothing does, plan mode decides what a LAN-only user sees instead of a silent **failed**, and how they correct it. Never a guess shown as fact.
- Other adapters with a history (Moonraker) already get the earlier print from their backfill: check that the tracker's guess doesn't win over it.
- Tests: the tracker with a job replaced while nobody watched, the adapter with the next job already running, a connector the same way.
- Docs: wiki `Bambu-LAN` (After a restart), ADR-0015 (amend saying this step).

**Done when:** a print that ended while the app was down, with the next one already running, is recorded with its job file's grams and no outcome it can't know shown as certain; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 15d of the 6.4.0 plan in PLAN.md. Show me what the A1 says about the earlier job before you build on it.
```

**Done (2026-12-03).** The A1 says nothing about how an earlier job ended: the report names only the current or last job, `/cache` is written at a job's start, the logs are encrypted (`fixtures/lan/SOURCE.md`). Decided with the user: a fourth outcome, **Unknown**, for a job gone below 100% with no end state, on every adapter; its slots wait under every review level, success rates leave it out, and it raises **Print ended unseen** (migration 0155, which keeps the filament usages through the rebuild of `prints`). Bambu LAN reads the earlier job's file while the next is tracked, only with a `.bbl` that still carries that job's `subtask id` (ADR-0015, 6.4.0 Step 15d). Moonraker's history and the Bambu Cloud twin set the real outcome at the next sync: before, the tracker's guess did win. Also fixed: after a dropped connection a new print could keep the one before's file and totals. Checked on the A1, read-only, with the new adapter and a tracker in memory holding #642: 1.63 g on slot 3, as stored. A hub really down across two prints wasn't run: **R13**.

## Phase 74 - Accounting settings

### [x] Step 16 - Accounting switch and taxes
**Model:** Sonnet · **Effort:** High
**Why:** quotes, orders and clients are always in the sidebar, even for someone who only prints for themselves. Quotes have no taxes.
**Scope:**
- A preference `accountingEnabled`, on by default (nothing disappears on update), that only Admin changes. It's an **Accounting** switch in **Settings → General**, below **Hub**, built like `HubSwitch` (`ServerSection.tsx`).
- Off hides:
  - the sidebar's Accounting group (Quotes, Orders, Clients): a generic preference filter on `NAV_GROUPS` items (`nav.ts`), applied in `AppShell.tsx` `useShown`
  - the Accounting tab
  - `/quotes`, `/orders` and `/clients`, which redirect home
  
  The API stays. Check the dashboard and Stats for accounting cards that should hide too.
- A new **Settings → Accounting** tab, shown when the switch is on (`useSettingsTabs`, `router.tsx`, `settings:tabs.accounting`):
  - **Taxes**: **Use taxes** switch, and a list of taxes (name, percent; add, edit, remove). Each tax has a stable id, so quotes can point to it.
  - **Quote document**: validity in days (default 30), footer text (default "This document is not an invoice."), the generic client's name (default "Final consumer").
- Stored as preferences (zod in `packages/core/src/schemas/preferences.ts`, the rights `KEYS` in `lib/auth.ts`).
- Tests: the switch hides the group, the tab and the pages, and turning it on brings them back; the taxes list; rights. A new e2e spec `accounting-settings`.
- Docs: new wiki page `Accounting-Settings` (route map entry and the Help link), `Settings-General` (the switch), `Quotes`, `Orders`, `Clients` (hidden when off); new ADR-0025 "Accounting: taxes, quote documents and email templates" (the switch, taxes, kept per quote).

**Done when:** the switch shows and hides the Accounting module, and taxes can be added in Settings → Accounting; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 16 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 17 - Lifetimes with printers and accessories
**Model:** Sonnet · **Effort:** Medium
**Why:** **Printer lifetime** and **Accessory lifetime** are defaults for those devices, but they sit in Quotes settings (`CostsConfigPage`, `ConfigPages.tsx`). Accessories have no settings page.
**Scope:**
- Both fields move to **Printers → Settings** (`PrintersConfigPage`): a **Printers** section (with the default printer and states) and an **Accessories** section. The preference keys don't change, nor how cost uses them.
- The "count in costs" and maintenance switches stay in Quotes settings, with a line that links to the lifetimes.
- Tests: the Printers settings and Quotes settings e2e specs.
- Docs: wiki `Printers-Settings`, `Quotes-Settings`, `Accessories`; their screenshots.

**Done when:** both lifetimes are edited in Printers → Settings and still drive the wear cost; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 17 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 18 - Company branding
**Model:** Sonnet · **Effort:** High
**Why:** quote documents and emails need the company's name, logo, address, contact and NIF. Branding has only the app's name, logo and favicon (`BrandingFields.tsx`).
**Scope:**
- The Branding section becomes two:
  - **App branding**: today's fields, unchanged.
  - **Company branding**: name, address (line 1, line 2, postal code, city, country), email, phone, website, NIF. Preferences `companyName`, `companyAddressLine1`, `companyAddressLine2`, `companyPostalCode`, `companyCity`, `companyCountry`, `companyEmail`, `companyPhone`, `companyWebsite`, `companyVat`, under `settings.branding`.
  - Changed after review (2026-12-03): the two parts are two cards, **App branding** and **Company branding**, and the address is five fields.
- A company logo, uploaded like the app logo (branding kind `company-logo` in `routes/branding.ts`, a file in `<dataDir>/photos`, so backups include it). PNG, SVG or JPEG, so the PDF can use it (Step 22).
- Tests: save, upload and remove; rights (`settings.branding`). The branding e2e spec.
- Docs: wiki `Settings-General` (both parts); screenshot.

**Done when:** company details and logo can be saved and are kept in backups; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 18 of the 6.4.0 plan in PLAN.md.
```

## Phase 74b - Save buttons

### [x] Step 18b - Every form saves with Save
**Model:** Opus · **Effort:** High
**Why:** settings pages, module settings, Dashboard → Customize and a few fields elsewhere save on blur or change, while entity forms save with a button. One model, one look: edit, then **Save**.
**Scope (decided with the user 2026-12-03):**
- `SaveBar` moves to `components/SaveBar.tsx` and is the only page save control: sticky while unsaved, **Unsaved changes** / **No changes**, and a leave guard (in-app `useBlocker` + `ConfirmDialog`, `beforeunload`). Entity forms' Save/Cancel footers become it (dirty from the form's `onChange`; Cancel leaves without asking). Dialogs keep `FormDialog`.
- `usePrefsDraft()` in `lib/preferences.ts` (draft over saved values, sends only changed keys). `ConfigPage` uses it: all module settings pages (Quotes, Prints, Projects, Alerts, Printers, Orders, Hub, Filament, Logs) get one Save.
- Settings → General: one page bar over preferences, server-config and autostart (each changed part sent, errors per part); the User accounts confirmation and reload happen on Save. Settings → Accounting (taxes list edits the draft), Integrations slicer fields, My account (My alerts, name, delivery; **Change password** stays its own action), Hub machine page (switches with their confirmations on Save, identity, connection), project Print setup's Slicer and Auto-slice (into `useSlicingDraft`), catalog form **Remove image**.
- Alerts settings: the channel cards join the page bar; **Test** is disabled while unsaved ("Save first").
- Dashboard → Customize edits a draft: **Save** and **Cancel** replace **Done**.
- Stay immediate: row switches in tables, detail-page quick actions (spool load, order status, print links, photos), theme and accent, logo/favicon/company-logo uploads, and commands.
- Tests: `usePrefsDraft`, the leave guard, ConfigPage saves only on Save; every e2e spec that relied on blur saving gets a Save click; a new e2e spec `save-bar` (dirty, save, leave guard, cancel).
- Docs: wiki pages that say "saves as you leave a field / no save button": `Settings-General`, `Accounting-Settings`, `Dashboard`, `Filament-Settings`, `Printers-Settings`, `Prints-Settings`, `Projects-Settings`, `Quotes-Settings`, `Orders-Settings`, `Alerts-Settings`, `Hub-Management`, plus `My-Account`, `Projects` (Print setup), the Logs and catalog pages; their screenshots.

**Done when:** no form page saves without **Save**, leaving with unsaved changes asks first, and the exempt controls still act at once; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 18b of the 6.4.0 plan in PLAN.md.
```

## Phase 75 - Emails

### [x] Step 19 - Emails tab: SMTP and templates  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** every email the app sends (alerts, the test email) is hard-coded English on the server (`textOf`, `evaluate.ts`; `channels.ts`), and can't be changed. The SMTP settings sit in **Alerts → Settings**, but quotes will send email too.
**Scope (decided with the user: one alert template; templates have a type, several per type):**
- A new **Settings → Emails** tab. The SMTP card (`ChannelsSection.tsx` email channel) moves there; **Alerts → Settings** keeps ntfy and links to it. Per-user delivery stays in **My account**.
- **Templates:** a name, a **type** (`alert`, `test`, `quote`; `order` later), a subject and a message, and one default per type. Add, duplicate, edit and remove; the built-in default of each type can't be removed and can be reset.
- **Variables** with `{{name}}`, listed per type with click-to-insert:
  - every type: `{{appName}}` and `{{company.name}}`, `.address`, `.email`, `.phone`, `.website`, `.vat` (Step 18)
  - `alert`: `{{alert.title}}`, `{{alert.message}}`, `{{alert.severity}}`, `{{alert.module}}`, `{{alert.link}}`
  - `quote`: `{{quote.number}}`, `{{quote.name}}`, `{{quote.total}}`, `{{quote.validUntil}}`, `{{client.name}}`, `{{project.names}}`, `{{user.name}}`
- A pure `fillTemplate(text, vars)` in `packages/core`, used by the server and the preview. It escapes values when the output is HTML, and reports unknown variables (shown as a warning in the editor).
- Alert emails and the test email are built from the default template of their type. `textOf` keeps building the title and message, which become the variables.
- A **Preview** next to the editor, filled with sample data (the real company details).
- **Plan mode decides:**
  - templates as settings rows or a table
  - plain text or simple HTML (with a text part)
  - how the built-in defaults ship per language (translation keys)
  - who edits templates (the email channel's right today)
- Tests:
  - `fillTemplate`
  - an alert email uses an edited template
  - reset to default
  - preview
  - SMTP saved and tested from its new place
  - a new e2e spec `emails`
- Docs: new wiki page `Emails` (route map entry and the Help link), `Alerts-Settings` (SMTP moved), `Alerts`, `My-Account` if it points to SMTP; ADR-0025 amendment; `docs/architecture.md` (email sending).

**Done when:** SMTP is set up in Settings → Emails, the alert and test emails come from editable templates with variables and a preview; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 19 of the 6.4.0 plan in PLAN.md.
```

## Phase 76 - Quotes

### [x] Step 20 - Several projects in one quote  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a quote has one project (`quotes.projectId`) plus any number of uploaded 3MFs. Several files outside projects can be quoted together, but several projects can't.
**Scope:**
- A `quote_projects` table (like `order_projects`) replaces `quotes.projectId`, and existing quotes keep their project (Drizzle migration; back up the DB first). Zod schemas, API, export and import carry it.
- Each plate in `form` carries its `projectId`; `quoteSliceInputSchema` takes a project per plate, and slicing finds each plate's file in its project's folder.
- On the quote page, an **Add project** button next to the project picker. Each project's plates are grouped under its name and removable. Uploads stay as today.
- The cost breakdown keeps the production cost per project, and one for the uploaded files (the document's lines, Step 22).
- The quotes list's Project column and filter show every project; **Create order** takes every project.
- Saving already opens the saved quote (`/quotes/$id`); keep it.
- Tests:
  - old quotes migrated
  - two projects plus an upload, saved and reopened
  - the cost per project
  - an order created from it
  - the quotes e2e spec
- Docs: wiki `Quotes`, `Orders`; `docs/architecture.md` if it describes quotes.

**Done when:** one quote can hold several projects and uploads, saved, reopened and turned into an order; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 20 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 21 - Taxes on a quote
**Model:** Sonnet · **Effort:** High
**Why:** a quote's price has no tax (`computeQuote`, `packages/core/src/services/cost.ts`).
**Scope:**
- With taxes on (Step 16), the quote form shows a **Taxes** section:
  - **Tax on production**: a switch, and a tax picked from the list.
  - **Tax on labour**: a switch, and a tax picked from the list.
- **Include tax in price** (decided with the user, 2026-12-03): one switch for production and one for labour.
  - Their defaults are in Accounting settings (Step 16's taxes card). A new quote starts with them, and its Taxes section can change them; the quote keeps its own choice, like the tax's name and percent.
  - **Included:** tax = price × rate ÷ (100 + rate), net = price − tax, and the total stays the price. At 23 %, 100.00 is a net of 81.30, a tax of 18.70 and a total of 100.00.
  - **Not included:** tax = price × rate ÷ 100, and the total = price + tax.
  - Both in minor units.
- The quote keeps each tax's name and percent as it was, so editing or removing a tax later doesn't change it. `quoteBreakdownSchema` gains the taxes and their amounts: net, tax per rate, and the total with tax. `computeQuote` works them out (production carries margin and markup; labour is hours × rate; see the decision above).
- Old quotes and quotes with taxes off have none and show as today.
- The quotes list's Total column shows the total with tax, with net beside it where taxes apply.
- Tests:
  - `computeQuote` with none, one or two rates
  - tax included and added, per target and mixed (one included, one added)
  - rounding to minor units
  - a quote unchanged after its tax is edited
  - the quotes e2e spec
- Docs: wiki `Quotes`, `Accounting-Settings` (with the **Include tax in price** defaults).

**Done when:** a quote can charge a tax on production and on labour, and shows net, tax and total; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 21 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 21b - Discount on a quote
**Model:** Sonnet · **Effort:** High
**Why:** a lower price for a client can only be faked by lowering the markup or the labour, and the client never sees that a discount was given.
**Scope (decided with the user: one discount per target; the production discount comes off the production price; an amount comes off the whole quote):**
- The quote form's **Pricing** section gets a **Discount** part:
  - **Discount on production**: a switch, a type (**Percentage** or **Amount**) and a value.
  - **Discount on labour**: the same.
  - One component for both, reused by the client form (Step 21c).
- **What it comes off:**
  - Production: the production price over all prints (production cost + failure margin + markup).
  - Labour: hours × rate over all prints.
  - A percentage is 0 to 100. An amount is taken once from the whole quote, however many prints, and never more than its target, so no line goes below zero.
- `computeQuote` works the discounts out in minor units. `quoteBreakdownSchema` gains them (type, value and amount per target) and the total is after discount. Taxes (Step 21) are worked out on the discounted prices.
- The quote keeps its discounts. Old quotes and quotes with the switches off have none and show as today.
- The price breakdown shows the price before discount, each discount, then net, taxes and total. Production cost doesn't change.
- Discounts work with taxes off too.
- Tests:
  - `computeQuote`: percentage and amount, each target and both, several prints, an amount larger than its target, 100 %, rounding, with one and two tax rates
  - saved and reopened; old quotes unchanged
  - the quotes e2e spec
- Docs: wiki `Quotes`; its screenshot.

**Done when:** a quote can discount production, labour or both, by percentage or amount, and the net, taxes and total follow; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 21b of the 6.4.0 plan in PLAN.md.
```

### [x] Step 21c - A client's default discount
**Model:** Sonnet · **Effort:** High
**Why:** a client who always gets a discount has to have it typed into every quote.
**Scope:**
- A client gets a default discount: **Discount on production** and **Discount on labour**, each with a switch, a type and a value (the component and schema from Step 21b). Both off by default.
- Edited in the client form and the **New client** window, and shown on the client page. Client columns (Drizzle migration; back up the DB first), zod schemas, API, export and import carry it. Needs clients write.
- **Picking a client on a quote** (proposed, open to change):
  - A client with a default discount: both targets in **Pricing** take the client's, replacing what's there. A line says the discount came from the client, and it stays editable.
  - Another client without one, or **No client**: a discount that is still exactly the previous client's is cleared. A discount typed or changed by hand stays.
  - A client created from the quote's **New client** window applies its discount the same way.
  - Opening a saved quote changes nothing, and editing a client's discount later doesn't change saved quotes.
- Tests:
  - picking, switching and clearing clients, with and without a hand edit
  - a saved quote unchanged after its client's discount is edited
  - the client form saves and shows the discount; rights
  - the clients and quotes e2e specs
- Docs: wiki `Clients`, `Quotes`; their screenshots.

**Done when:** a client's default discount is saved on the client, and picking that client on a quote fills the discount in Pricing; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 21c of the 6.4.0 plan in PLAN.md.
```

### [x] Step 22 - The quote document (PDF)  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a quote can't be handed to a client: there's no document.
**Scope (decided with the user: lines as above):**
- Made on the server with `pdfkit` (new dependency, with the reason in the commit: no PDF library yet, and Step 23 attaches the file to an email).
- **The document:**
  - **Header**: the company logo and details (Step 18).
  - **Quote details**: the quote number ("2026/001"), the date, and **Valid until**, on one line.
  - **Client**: the client's name, address, NIF and email, or the generic client, in the right window of a DL envelope.
  - **Lines** (Qty, unit price, tax, amount): one production line per project, named after it, plus one for uploaded files. Each carries its production cost, the failure margin and the markup. Then **Labour**: hours × rate. The lines add up to the quote's total exactly; rounding goes to the last line.
  - **Totals**: net, each tax, total. With discounts (Step 21b), the lines stay at full price and the totals start with the subtotal and one row per discount, then net; each tax is on the discounted prices.
  - **Notes**, then the footer.
  - Project numbers aren't shown.
- Labels come from translation keys; numbers, dates and currency follow the locale. No sentence is built by concatenation.
- Stored per quote (`<dataDir>/quote-docs/<id>.pdf`, included in backups) with `quotes.documentAt` (migration).
- **Buttons on the quote page:**
  - **Generate document** only once the quote is saved; disabled while there are unsaved changes ("Save first").
  - Then **Download document**.
  - Saving a change afterwards turns it back into **Generate again**.
- **Plan mode checks:**
  - fonts that print €, accents and other Latin characters
  - the logo formats (PNG and JPEG; WebP converted or refused). The company logo may be an SVG (Step 18 refuses WebP), and `pdfkit` draws only PNG and JPEG, so decide how an SVG gets into the PDF
  - a long notes field and many lines over several pages
- Tests:
  - the lines, less the discounts and plus the taxes, add up to the total
  - the PDF's text (number, client or generic client, lines, discounts, taxes, totals)
  - a document goes stale after a save
  - the quotes e2e spec downloads it
- Docs: wiki `Quotes` (a sample image), `Accounting-Settings`; ADR-0025 amendment; README feature list.
- **Changed by the user after the first commit (2026-12-03):**
  - A quote goes by **year/number** ("2026/001"): the numbers start again each year, the server gives them, and they can't be edited. The quote **name** goes, from the form and the database (migrations 0160 and 0161); an existing quote keeps its number with the year it was made in, and its name moves to the top of its notes.
  - Import and export: no number or name column; a file only adds quotes, each with the next number of the year, and never updates one.
  - The document: the company details under the logo on the left, the country after the city and the VAT number under them; the client's name and address where the right window of a DL envelope shows them (110 mm from the left, 50 mm from the top, 85 × 40 mm), with no "To"; Number, Date (centred) and Valid until (on the right margin) on one line, then a **Client details** line with the client's VAT number, email and phone. The file is `2026-001.pdf`.

**Done when:** a saved quote makes a PDF with the agreed contents, downloads it, and asks to generate again after a change; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 22 of the 6.4.0 plan in PLAN.md.
```

### [x] Step 22a - Document templates  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** the quote PDF (Step 22) has one fixed layout on A4: what it shows can't be changed, Letter can't be picked, and it can't be seen before a quote's document is made.
**Scope (asked by the user, 2026-12-03):**
- **Settings → Accounting** gets **Document templates**, like the templates in **Settings → Emails** (Step 19): add, duplicate, edit and remove; one default per type; the built-in of each type can't be removed and can be reset.
- Each template has a name, a **type** (`quote`; `order` later, so orders can use it) and a **format** (**A4** or **Letter**).
- **Preview** beside the editor: the PDF made from sample data with the real company details and logo, through the same renderer as a quote's document (`renderQuotePdf`, which already takes the format).
- A quote's document uses the default `quote` template.
- **Plan mode decides:**
  - what a template sets (title text, logo and which company fields show, an accent color, text above the lines, the footer), and whether **Footer text**, **Generic client name** and **Validity (days)** move from the Quote document card into the template
  - whether a quote can pick another template, and whether the document keeps the template it was made with
  - storage: one preference holding a list (like `emailTemplates`) or a table
  - who edits templates (Quotes Manage today for the document settings)
  - how the built-ins ship per language
- Tests: the template list (add, duplicate, default, reset, remove); A4 and Letter page size; the preview; a quote's document follows the default template; rights; a new e2e spec `document-templates`.
- Docs: wiki `Accounting-Settings`, `Quotes`; their screenshots; ADR-0025 amendment.
- **Changed by the user after the first commit (2026-12-04):**
  - A template has a **Layout**: **Branding on the left** (the default: logo and company on the left, the client in the right window of a European DL envelope) or **Branding on the right** (logo and company on the right, the client in the left window of a US #10 envelope), with a hint explaining the difference.
  - **Logo size**: Automatic, or Width or Height with a size in mm or inches after the units in Settings → General; the other side follows the logo's shape.
  - Markdown in a quote's own notes isn't needed.
  - One variable per address field instead of `{{company.address}}` and `{{client.address}}`, in document and email templates. Clients get the five address fields the company has.

**Done when:** document templates with a type and an A4 or Letter format are made, edited and previewed in Settings → Accounting, and a quote's document follows the default one; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 22a of the 6.4.0 plan in PLAN.md.
```

### [x] Step 23 - Send a quote  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** the PDF still has to be downloaded and emailed by hand.
**Scope (decided with the user: Change template and Edit template):**
- Once a document exists and is up to date, a **Send quote** button opens a window:
  - **To**: one or more addresses (each shown as a removable chip, added with Enter, comma or paste), prefilled with the client's email when one is picked.
  - **Cc** and **Bcc**: several addresses each, behind a **Cc/Bcc** link so the window stays short.
  - Every address is checked before sending; a wrong one is marked and blocks **Send**. At most 20 recipients in all.
  - **Subject** and **Message**: filled from the default `quote` template (Step 19), editable. `{{quote.validUntil}}` is the quote's own **Valid until** (`quotes.validUntil`, Step 22), else today plus the validity days, as on the document.
  - **Change template**: pick another `quote` template; it refills subject and message.
  - **Edit template**: opens it in **Settings → Emails**.
  - A preview, and the PDF named as attached.
- One email to all recipients, through the email channel, with the PDF attached. When SMTP isn't set up, the window says so and links to **Settings → Emails**. Needs quotes write.
- **Sent on:** each send is recorded in a `quote_sends` table (Drizzle migration; back up the DB first):
  - recorded: quote, when, who, To/Cc/Bcc, subject, template name
  - recorded only when SMTP accepted the email; a failed send shows its error and records nothing
  - deleted with the quote; carried by export and import
  - The quote page shows **Sent on {date} to {addresses}**, and a **History** list when it was sent more than once.
  - A quote changed after its last send shows **Changed since sent**: the document is stale, so it's generated again before the next send.
  - The quotes list gets a **Sent** column (the last send's date, empty when never sent), sortable, with a sent / not sent filter.
- Tests:
  - prefilled from the client
  - several To, Cc and Bcc addresses reach the transport
  - a wrong address blocks sending
  - Change template refills
  - sent with the attachment (a mocked transport)
  - a send is recorded, and a failed one isn't
  - Changed since sent
  - the Sent column and its filter
  - no SMTP
  - rights
  - the quotes e2e spec
- Docs: wiki `Quotes` (sending, Sent on, the column), `Emails`; ADR-0025 amendment (the send log).
- **Decided with the user in plan mode (2026-12-04):** the Subject and Message boxes hold the template already filled (plain text to edit), and the server sends them as written; the quotes file export gets two read-only columns, **Last sent** and **Last sent to**, which an import leaves out (the backup carries the whole log).

**Done when:** a quote's PDF is emailed to one or more recipients (with Cc and Bcc) from the app with an editable, templated message, and the quote shows when and to whom it was sent; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 23 of the 6.4.0 plan in PLAN.md.
```

## Phase 76b - Print setup

### [x] Step 23b - Files and plates as folding cards, full width, and colors you can see
**Model:** Sonnet · **Effort:** High
**Why:** in **Print setup** (project) and on a quote (both use `SliceSetup.tsx`):
- Every file and plate is open, so a project with many plates scrolls a long way.
- Each plate's title, thumbnail, duration and grams sit in a left column (`min-w-48`), so the setup beside it is pushed right with empty space under the title.
- A click almost anywhere on a file or plate unticks it: the `<label htmlFor>` wraps the plate's thumbnail, name and info, and the file's name and count.
- Clicking a partly ticked file unticks all its plates instead of ticking them.
- Each slot's color is a 12 px dot (`size-3`), too small to tell close colors apart or to compare with the picked spool.

**Scope:**
- **Folding cards:** each file is a folding card, and each plate a folding card inside it, built on `FoldHeader` like `Collapsible` (`as="h3"` for files, a smaller header for plates). `FoldHeader` gains a `start` slot outside its button for the checkbox, since a checkbox can't sit inside a button.
  - **File header:** checkbox, name, "{picked} of {total} plates", and a warning mark when a plate is outdated or missing.
  - **Plate header, at full width:** checkbox, a larger thumbnail, name, state, duration and grams (`plateInfo`); when ticked, also its printer and the slot colors, so a closed plate still says what it is.
  - The setup (slicer, printer, presets, slots) goes in the plate's body at full width, not in a column beside it.
  - Proposed, open to change: files and plates start closed, except one with an outdated or missing plate; ticking doesn't open or close a card; an **Expand all** / **Collapse all** button above the files.
- **Only the checkbox ticks:** a click anywhere else on a header folds or unfolds the card and never changes what's picked. Each checkbox gets its own accessible name ("Use {plate}", "Use all plates of {file}") and a tap target of at least 24 px.
- **The file checkbox:** ticking it ticks all its plates; unticking it unticks them all; when only some are ticked (indeterminate), a click ticks all of them.
- Tests: a click on a header's name, thumbnail or info folds it and keeps the plate ticked; the file checkbox from none, some and all; the print setup and quotes e2e specs (they open cards before reaching the fields).
- **Colors (proposed, open to change):**
  - Each slot row starts with a 24 px rounded square of the file's color (with a ring, so white and black show on both themes), instead of the 12 px dot.
  - When a spool is picked, its color shows beside it as **file → spool**, so a wrong pick is seen at once.
  - The spool picker's options show the spool's color too: `ComboOption` gains an optional `color`, drawn as a swatch before the label (also used by other spool pickers where it helps).
  - One `Swatch` for all of these: grow the one in `FilamentPage.tsx` (a `size` prop) and move it to `components/`, instead of a new one.
  - The color stays decorative (`aria-hidden`); the slot's text and the spool's name keep saying what it is.
- Tests (colors): a picked spool's swatch.
- Docs: wiki `Projects` (Print setup), `Quotes`; their screenshots (`pnpm screenshots`).

**Done when:** files and plates fold, only a checkbox ticks, a file's checkbox ticks all its plates, a plate's title, thumbnail, duration and grams span its header with the setup below, and each slot shows a large file color and the picked spool's color; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 23b of the 6.4.0 plan in PLAN.md.
```

### [x] Step 23c - Spool selection for all plates
**Model:** Sonnet · **Effort:** High
**Why:** a spool has to be picked slot by slot on every plate. **Defaults for all plates** sets the slicer, printer and presets, but not the spools.
**Scope:**
- **Defaults for all plates** gets a **Spool selection** row:
  - **Keep as they are** (the default: **Apply** leaves the spools alone)
  - **Auto match by color**
  - **Specific spool**: a second picker with the spools you can print from (in use and new; not empty or archived, like `spoolOptions`)
  - **Clear spools**
- **Apply to all plates** does it with the rest, on every slot of every picked plate:
  - **Auto match by color**: each slot gets the usable spool whose color is closest to the slot's color. Proposed, open to change: spools of the slot's material first, then any; on a tie, an in-use spool before a new one. A slot with no usable spool is left empty, and a line says how many were.
  - **Specific spool**: every slot gets that spool.
  - **Clear spools**: every slot's spool is emptied.
- A spool still only sets the price, never the preset; the preset advice (Use / Keep) shows as today.
- The match is a pure function in `packages/core` (a color distance in a perceptual space, no new dependency), so a later "Read the AMS" or printer pick can reuse it.
- Tests: the match (same color, near color, material first, nothing usable, empty and archived left out); Apply with each choice; the print setup and quotes e2e specs.
- Docs: wiki `Projects` (Print setup), `Quotes`; ADR-0007 amendment (spools set for all plates, Step 23c).

**Done when:** Apply to all plates can match spools by color, set one spool or clear them, in a project's Print setup and on a quote; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 23c of the 6.4.0 plan in PLAN.md.
```

### [x] Step 23d - Production cost options per plate  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** what a plate's production cost counts (printer wear, accessory wear, maintenance, energy) comes only from global settings and each printer. A quote or a project can't leave one out or use other lifetime hours, and plates on different printers can't differ.
**Scope:**
- A **Production cost** section in **Defaults for all plates**, and the same fields on each plate, in a project's Print setup and on a quote:
  - **Printer wear**: on/off, and lifetime hours, prefilled from the plate's printer (its own lifetime, else **Printer lifetime**), editable.
  - **Accessory wear**: on/off, and lifetime hours, prefilled from the accessories on the plate's printer (each its own lifetime, else **Accessory lifetime**), editable.
  - **Maintenance cost**: on/off.
  - **Energy**: on/off.
- Each switch starts from today's settings (the "count in costs" and maintenance switches, Step 17), so nothing changes until it's edited. **Apply to all plates** sets them on every plate; a plate can then differ, e.g. plate 1 on printer 1 and plate 2 on printer 2, each with its own hours.
- Changing a plate's printer refills the hours it hasn't edited.
- Stored per plate with its setup (`plateSetupInputSchema`): a project's print setup and a quote keep them; old setups and quotes have none and cost as today. Only estimates use them (the project's production cost, quotes); recorded prints' costs don't change.
- The cost context splits printer wear from accessory wear (today `apps/server/src/lib/cost.ts` sums them into one `wearPerHour`), so each can be switched.
- The quote's breakdown and the document's lines (Step 22) follow them.
- **Plan mode checks:**
  - several accessories on one printer: one hours field each, or one for all
  - where the hours sit on a narrow screen
  - whether the project's production cost card shows which items are off
- Tests: `computeCost` with each item off and with edited hours; a plate on each of two printers; old setups and quotes unchanged; Apply to all plates; the print setup and quotes e2e specs.
- Docs: wiki `Projects`, `Quotes`, `Quotes-Settings` (the defaults now per plate too), `Printers-Settings` (lifetimes as defaults); `docs/architecture.md` (cost); ADR-0007 amendment (Step 23d).

**Done when:** a quote and a project's Print setup can switch each production cost item and edit the lifetime hours for all plates and per plate, and the cost follows; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 23d of the 6.4.0 plan in PLAN.md.
```

## Phase 77 - Release

### [x] Step 24 - Real test, docs, push & v6.4.0-alpha.4
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Real test with the user:
  - the Accounting switch off and on
  - taxes and company branding
  - an edited alert template arriving by email
  - lifetimes in Printers → Settings
  - Print setup and a quote: folding files and plates, a click off the checkbox doesn't untick, a file's checkbox ticks all plates, plates at full width, the larger colors, **Spool selection** (auto match, one spool, clear), and a plate on each of two printers with production cost items switched off and edited hours
  - a client with a default discount picked on a quote, the discount filled in and edited
  - a quote with two projects, an upload, discounts and taxes, made into a PDF and sent to two of the user's own addresses (one as Cc); the quote shows **Sent on** and the list's Sent column
- Fix anything found. Docs and wiki as named in each step, README feature list, CHANGELOG, version `6.4.0-alpha.4`, `pnpm version:check`, `pnpm wiki:check`, the full suite by the timeout rules.
- Commit on `dev`, push, tag `v6.4.0-alpha.4` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Prompt:**
```
Do Step 24 of the 6.4.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

**Done (2026-12-04).** Run by Claude, asked by the user, on a sterile copy of the dev data (demo slicer, a second printer added, no printer or cloud source on), mail to a local catcher, then one edited alert and one quote (To and Cc) through the user's SMTP, both confirmed arrived. Every scenario passed; folding cards and **Spool selection** were tried in a project's Print setup, not again on a quote (the e2e specs cover it). A database from before alpha.3's test migrated with every row kept.
Fixed on the way: the **Send quote** window showed `emails:markdownHint` on a quote opened directly; turning email on sent every open alert at once (asked by the user: only new alerts now, ADR-0016); the date and the client's email on the quote document share one start (asked by the user); a wrong public address left **Save** off; the e2e helper that opens Sources and Consumers cards had broken in Step 23b.

### [x] Step 24b - Old quotes after the update & v6.4.0-alpha.5
**Done (2026-12-04).** Reported by the user after updating to alpha.4: the quotes were gone. Quotes saved before Step 20 lack `quote.production`, so the API answered 500 and the page showed nothing. Migration 0167 fills it in. Checked on a 6.3.0 database with a quote (listed, opened, PDF made) and with every read request on an upgraded copy of older dev data.

### [x] Step 24c - Spool match choices & v6.4.0-alpha.6
**Done (2026-12-04).** Reported by the user testing alpha.5: **Auto match by color** only matches approximately. Replaced, in Print setup and quotes, by **Exact color and material**, **Approximate color, exact material** and **Approximate color and material**. "Material" in the first two is the slot's filament profile (`spoolHasProfile`); the third takes the profile first, then the material, then any. Real test by the user: pending.

### [x] Step 25 - Docs, push & v6.4.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- Only document what changed since the last 6.4.0 pre-release. `pnpm screenshots` if a page changed, README, CHANGELOG, version `6.4.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.4.0` on `main`. Check the run, the release, the images and the wiki.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; the wiki was published by the release.
**Prompt:**
```
Do Step 25 of the 6.4.0 plan in PLAN.md. Only document what changed since the last 6.4.0 pre-release.
Then fast-forward main to dev, push, push the v6.4.0 tag and confirm the release.
```

**Done (2026-12-06).** Nothing changed since 6.4.0-alpha.6: version, README Status line and a CHANGELOG 6.4.0 heading only, no wiki or screenshot changes. Full suite at the default limits: 2062 tests passed (14 skipped), 337 e2e passed (8 skipped).

---

# Plan 6.5.0 - Settings tidy-up, templates built from sections, email sender and recipients, and AMS drying

Settings gets shorter: **Hub management** becomes **Hub**, **Users** and **Roles** become one tab, and a new **Documents** tab holds the document templates (moved out of Accounting) as a table page like the rest of the app; the **Emails** tab lists its templates the same way. Emails get a **sender name** (set once in the SMTP settings, overridden per template) and email templates get default **To, Cc and Bcc**, which the Send quote window fills and lets the user change. Document templates stop being a fixed page with four Markdown blocks: a template is a paper, a **layout** (an EU or US envelope, or blank) and **sections** the user adds, removes, orders and styles, with rich text, variables as chips, tables built by the user, a lines table whose columns can show any value of the quote, and a live preview. Email templates use the same rich-text editor. A Bambu AMS that is **drying** shows it in the live status, with the time left and the temperature. Needs Plan 6.4.0 released.

How this plan works:
- **Asked by the user (2026-12-04):**
  - Settings tabs: **Hub management** → **Hub**; **Users** and **Roles** merged into one tab; a new **Documents** tab for everything about documents, starting with the document templates, which leave **Accounting**.
  - The Documents tab is a table page like everywhere else: a **New template** button, a table of all templates with filters and sorting, actions at the end of each row. It is meant to stay type-agnostic, so future documents (orders, invoices) are edited in this one place.
  - Email templates stay under **Emails**, listed with the same table layout.
  - A friendlier, more granular editor for document and email templates than Markdown blocks in a fixed frame: as close to WYSIWYG as possible, with a full preview.
- **Asked by the user (2026-12-08):**
  - A **sender name** of the user's choice ("BEKKAS") instead of the bare address (`no-reply@domain.com`) the mailbox shows today: a default in the email settings, and a field on every email template to override it.
  - **To, Cc and Bcc** on email templates, as the defaults for those emails; the user changes them where a window shows the email before it is sent, like the Send quote window.
  - When an AMS is **drying**: read it from Bambu LAN, with the time left and the temperature, if the printer tells.
- **Asked by the user (2026-12-10, Step 6 plan mode):**
  - A quote keeps everything its lines show except pictures, as it was saved (Step 6). When a project changes after that, the quote says so when opened and offers to update or keep what it has; the Quotes table shows **Outdated** on a quote that is still valid (Step 6b).
  - A quote **status** (open, sent, accepted, canceled, expired): set on the quote, and moved by sending, turning into an order and the validity date. It replaces the Quotes table's **Sent** column (Step 6c).
  - A **client reference** on the quote, for documents and emails (Step 6).
- **Asked by the user (2026-12-10, Step 9):**
  - A line added by hand to a quote has a **kind**: **Production**, **Labor** or **Other**. Production gets the production discount and tax, Labor the labor discount and tax, Other is a final value with only its own tax. The failure margin applies to production only, so a quote with no production has none. The Taxes card gets a **tax on other**, and Accounting an **Include tax in price on other** (Step 12b).
- **Asked by the user (2026-12-10, after swapping AMS spools):**
  - New spools from Bambu Cloud come in with their colour, not grey, and stop showing as changed on every review (Step 12c).
  - A spool swapped in the AMS leaves its slot, even one the user set. When nothing matches, the slot is left empty and the app asks, and an unmatched new spool raises an alert (Step 12d).
  - **Don't track** on a print's filament leaves a line on the print with no spool selected (Step 12e).
- **Asked by the user (2026-12-10, a spool picked in a slot didn't stay):**
  - A pre-release now, with what is done and the print form's fix, so the production install gets it before the rest of the plan (Step 11b). Step 13 becomes the second pre-release.
- **Decided with the user (2026-12-04):**
  - The approach: a template is built from **sections** the user adds, removes, orders and styles; the PDF stays made by `pdfkit` on the server (no HTML-to-PDF engine, no headless browser: too heavy for a NAS and the desktop installs, and it would lose the envelope window and the totals). A free drag-anywhere page builder was weighed and dropped for that reason.
  - A template first picks the **paper** (A4, Letter), then the **layout**: **EU envelope** (DL, window on the right, today's `brandingLeft`), **US envelope** (#10, window on the left, today's `brandingRight`) or **Blank**. An envelope layout has an **envelope window** section whose content is edited but whose position and size are fixed. Blank has no window and gives the most freedom.
  - Section types: **free content** (rich text, the user's own tables, images), **columns**, **logo / image**, **envelope window**, **lines table**, **totals**, **spacer**, **divider**, **page break**.
  - The **lines table** is built by the user: which columns, their header, width, alignment and format, and its style. **Every value the quote holds per line can be a column**, if the user wants it.
  - The user can build their own tables inside free content (merged cells, borders, shading, variables in cells).
  - Email templates use the same rich-text editor; the PDF-only sections (envelope window, lines table, totals) aren't offered there.
  - Fonts: **Inter only** for now.
  - Libraries (asked to go with the recommendation): **Tiptap 3**, MIT-licensed extensions only, for rich text and tables; **@dnd-kit** for reordering sections, with keyboard support. Both load only with the editor.
- **Proposed in planning, open to change (2026-12-04):**
  - Users and roles: one Settings tab **Users and roles** with two inner tabs, **Users** and **Roles**, the pattern of **Data** (Import and Export). `/settings/roles` keeps working as a redirect (Step 1).
  - Templates move from the preferences (`documentTemplates`, `emailTemplates`) into their own tables, so the table pages can filter and sort, each change saves on its own, and images live as files instead of inside a preference (Step 2).
  - The Documents tab is shown when the Accounting switch is on, with today's right (Quotes, orders and clients with Manage), as long as quote is its only type (Step 2).
  - Rich text is stored as a restricted ProseMirror (Tiptap) JSON, validated by a zod schema in core: only the nodes and marks the renderers draw are accepted (Step 5).
  - Every layout can also **place** a section at an x/y/width on the first page instead of letting it flow; the flowing body starts below the lowest placed box, and the editor warns when two boxes overlap. In an envelope layout the window is a placed section that can't be moved, resized or removed (Step 10).
  - Images in emails are sent as inline attachments (`cid:`), so a local install needs no public address for them (Step 11).
  - A new ADR (ADR-0026, "Templates built from sections") holds the design; ADR-0025 points to it where it is replaced.
- **Proposed in planning, open to change (2026-12-08):**
  - The sender name changes only the name the mailbox shows; the address stays the SMTP **From** address, because the mail server decides which addresses it sends from. Empty name = the address alone, as today. The template's name, when filled, wins over the default; the Send quote window shows the sender and lets the user change the name for that send (Step 3).
  - Default recipients are offered on the template types sent from a window (quote now, order later), and accept addresses and the type's email variables (`{{client.email}}`, `{{company.email}}`). Alert and test emails keep their recipients (the user the alert is for, the test address); plan mode confirms (Step 4).
  - AMS drying is read only, never started or stopped by the app, and shown in the live status like the humidity (Step 12).
- **Brand-agnostic and type-agnostic:** each document type declares in core what it offers (its variables, its data tables and their columns, its totals). Quote is the only type in this plan; `order` later adds a declaration, not rendering code. AMS drying reaches core as a generic field of a unit in the live status; only the Bambu adapter knows Bambu's fields.
- **No hard-coded strings** (`CLAUDE.md`): section names, column names, field labels and the editor's toolbar are i18n keys. The built-in templates stay English data in core per language (ADR-0025).
- **Existing templates are migrated, never lost:** the built-in quote reproduces today's PDF, and a user's edited template converts to sections that look the same.
- **Docs and wiki follow each step in the same commit**, as named in each step.

## Phase 78 - Settings

### [x] Step 1 - Hub, and Users and roles in one tab
**Model:** Sonnet · **Effort:** Medium
**Why:** Settings has a tab per area and is getting long: **Hub management** is a long label, and **Users** and **Roles** are two tabs for one job (asked by the user, 2026-12-04).
**Scope:**
- `settings:tabs.hub` → "Hub". Search the app's i18n files, `wiki/`, `docs/` and README for "Hub management" where it names the Settings tab, and fix them. The wiki page `Hub-Management` keeps its name (the app links to it).
- **Users and roles:** one tab (`settings:tabs.users` → "Users and roles") with two inner tabs, **Users** and **Roles** (the `Tabs` pattern of **Data**). The tab shows when the user has either right, and each inner tab only with its own right. `/settings/roles` and the older `/users/roles` redirect to the new Roles route, and the Users and role edit pages' back links point to the right inner tab.
- Route map (`packages/core/src/wikiRoutes.ts`) entries for the new routes; Help links still land on `Users` and `Roles`.
- Tests: the tab list (labels, rights), the redirects, the users and roles e2e specs.
- Docs: wiki `Users`, `Roles`, `Hub-Management`, `Hub-Setup`, `Connector-Setup` and any other page naming the tabs; screenshots of the changed pages.

**Done when:** Settings shows **Hub** and one **Users and roles** tab with both lists, old links still work; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 1 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 2 - Templates in their own tables, and the Documents tab  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** document templates sit in **Accounting** as one preference list edited in the page's draft; email templates the same in **Emails**. The user wants one **Documents** tab for every document, and both template lists as table pages like the rest of the app (asked by the user, 2026-12-04).
**Scope:**
- **Storage:** tables `document_templates` and `email_templates` (Drizzle migration), filled from the `documentTemplates` and `emailTemplates` preferences, which the migration then drops. A CRUD API per kind (zod schemas in core, OpenAPI), saving each change on its own; the rules stay: ids, one default per type, built-ins that can't be removed and can be reset, the per-quote `documentTemplateId` falling back to the default.
- **Settings → Documents** (`/settings/documents`): page header with **New template**, a `DataTable` with `FilterBar` (search, type) and sortable columns (Name, Type, Paper, Layout, Default, Updated), row actions at the end (Edit, Duplicate, Make default, Reset for a built-in, Remove). Edit opens today's editor (replaced in Step 8). The **Document templates** card leaves **Accounting**.
- **Settings → Emails:** the templates card becomes the same table (search, type filter, sorting, actions at the end); the SMTP card stays on the tab. The quote's **Change template** and **Edit template** keep working.
- **Plan mode decides:** whether built-ins are rows or stay data in core added on read; what the API returns for a built-in; the Documents tab's visibility and rights (proposed: with Accounting on, Quotes Manage).
- Tests: the migration (lists kept, edited templates kept, the per-quote pick kept), the API (rights, defaults, built-ins, reset), the two table pages, the e2e specs `document-templates` and `emails`.
- Docs: new wiki page `Documents` (route map entry and the Help link), `Accounting-Settings`, `Emails`, `Quotes` (where it points to templates); `docs/architecture.md` (the tables and API); ADR-0025 amendment.

**Done when:** templates are listed, filtered, sorted and acted on from **Documents** and **Emails**, Accounting no longer holds them, and every saved template survived the migration; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 2 of the 6.5.0 plan in PLAN.md.
```

## Phase 79 - Email sender and recipients

### [x] Step 3 - A sender name: the default and per template  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** every email the app sends (alerts, the test, quotes) is `from` the SMTP **From** field alone (`apps/server/src/alerts/channels.ts`), so the mailbox shows `no-reply@domain.com` or `no-reply`. The user wants a name of their choice, "BEKKAS", as the default, and a field per template to override it (asked by the user, 2026-12-08).
**Scope:**
- **Email settings:** a **Sender name** field next to **From** in the SMTP card (plain text, up to 100 characters, no line breaks; empty = the address alone). Plan mode checks what **From** accepts today: a saved `Name <address>` is split into the two fields by a migration, so nothing sent changes.
- **Email templates:** a **Sender name** field per template (column on `email_templates`, Step 2), empty = the default. Built-ins ship it empty.
- **Sending:** every send (alert, test, quote) uses the template's name, else the default, else none, passed to nodemailer as `{ name, address }` so it is quoted and encoded right (check with Context7: non-ASCII names, a name with quotes or a comma). Variables in the name: plan mode decides (proposed: `{{company.name}}` only).
- **Send quote window:** a **From** line showing the name and address that will be used; the name can be changed for that send (sent with the send, not saved to the template). The send history keeps it.
- Today's template editor dialog gets the field; the editor page (Step 11) keeps it.
- Tests: the schema (accepts and refuses), the migration of a `Name <address>` From, the From header nodemailer builds (default, template override, none, non-ASCII), the Send quote window, the `emails` and `quotes` e2e specs.
- Docs: wiki `Emails` (the field, what the mailbox shows, that the address stays the SMTP one), `Quotes` (the From line); ADR-0025 amendment; `docs/architecture.md` (email sending).

**Done when:** an email sent with the default name, with a template's name and with none shows that name (or the bare address) in the mailbox's sender; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 3 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 4 - Default To, Cc and Bcc on email templates  **[plan mode]**
**Model:** Sonnet · **Effort:** High
**Why:** the Send quote window starts every send with the client's address and empty Cc and Bcc; the user wants each template to hold its own To, Cc and Bcc as defaults, changed in the window before sending (asked by the user, 2026-12-08).
**Scope:**
- **Template fields:** **To**, **Cc** and **Bcc** on email templates (columns on `email_templates`, Step 2). Each is a list of email addresses and the type's email variables (`{{client.email}}`, `{{company.email}}`), shown as chips; anything else is refused with the reason. The built-in quote template gets `To: {{client.email}}`, which keeps today's behaviour.
- **Which types:** proposed: only types sent from a window (quote now, order later), so alert and test templates don't show the fields; plan mode confirms and writes it in ADR-0025.
- **Send quote window:** To, Cc and Bcc start from the picked template, the variables filled from the quote (a variable with no value, such as a client without an email, is left out and named under the field). **Change template** refills them, asking first when the user changed them. The user edits them as today; `MAX_RECIPIENTS` still counts the three together.
- The API resolves the variables when it fills the window; the send still takes the final addresses (`quoteSendInputSchema` doesn't change).
- Today's template editor dialog gets the fields; the editor page (Step 11) keeps them.
- Tests: the schema (addresses, variables, refused text), filling from a quote (with and without a client email), the window (start values, change template, edited fields kept on request), the `emails` and `quotes` e2e specs.
- Docs: wiki `Emails` (the fields and the variables they take), `Quotes` (where the recipients come from); ADR-0025 amendment.

**Done when:** a quote template's To, Cc and Bcc fill the Send quote window, the user can change them before sending, and the email reaches exactly the addresses in the window; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 4 of the 6.5.0 plan in PLAN.md.
```

## Phase 80 - Templates built from sections

### [x] Step 5 - The section model and its PDF renderer  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** today's template is a fixed frame with four Markdown blocks (`documentTemplateSchema`, `quoteDocument.ts`); a template the user builds needs a model of its own and a renderer that draws it.
**Scope:**
- A versioned zod schema in core (`schemas/documentTemplates.ts` or a new `schemas/sections.ts`):
  - **page:** paper (A4, Letter), margins, base font size, accent colour; **layout** `euEnvelope`, `usEnvelope` or `blank`
  - **zones:** header (first page or every page), body (flows over pages), footer (every page)
  - **sections:** free content, columns (2-3, width ratio), logo / image, envelope window, lines table, totals, spacer, divider, page break; each with spacing above and below, keep together, hide when empty
  - **rich text:** a restricted ProseMirror JSON (paragraphs, headings, bold, italic, underline, strike, colour, size, alignment, lists, links `http(s):`/`mailto:`/`tel:`, variables as their own node, tables, images, hard breaks)
- **Per type, declared in core:** its variables, its data tables and their available columns, its totals rows. Quote only.
- **Renderer** (`apps/server/src/lib/`): one function per section type on `pdfkit`, tables with `doc.table` (check its options with Context7: merged cells, per-cell styles, `headerRows`). The envelope window keeps today's positions (DL: 110 mm in, 50 mm down, 85 × 40 mm; #10: 7/8 in, 2 in, 4 1/2 × 1 1/8 in), and what doesn't fit is cut. Each drawn section reports its box (page, x, y, width, height) for the editor (Step 8). Logo and SVG rules stay (ADR-0025).
- In this step the lines table and totals draw today's columns and rows; Step 9 makes them configurable.
- **Migration:** a data migration converts every saved template: `brandingLeft` → EU envelope, `brandingRight` → US envelope; the four Markdown blocks → rich text (through `documentText`); title, client details, notes, accent, logo size → their sections. The built-in quote is rebuilt from sections.
- The preview route and the quote's PDF use the new renderer. Today's editor dialog keeps working until Step 8 (it may edit only what it knows, or open read-only; plan mode decides).
- Tests: the schema (accepts and refuses), the migration (each old field lands in its section), the renderer per section, and the built-in quote's PDF against today's (same pages, same text at the same places within a tolerance).
- Docs: ADR-0026 (new), ADR-0025 amendment, `docs/architecture.md`. No wiki change yet (nothing the user sees changes), say so in the summary.

**Done when:** every template is stored as sections, the built-in and migrated templates make the same PDF as before; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 5 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 6 - Every value of a quote line, for the lines table  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a quote line (`QuoteDocumentLine`) only carries kind, name, quantity, hours, unit price, amount and tax. The user wants every value the quote holds per line usable as a column (decided 2026-12-04).
**Scope:**
- Plan mode lists what the quote and its projects hold per line and agrees the list with the user. Candidates: the project's name, number, description and tags; its plates, prints and quantity; materials, colours and filament grams; print time; the production cost and its parts (material, energy, wear, maintenance), the failure margin and the markup; unit price, discount, tax name, rate and amount, line amount; the client's own reference if there is one; a thumbnail of the project.
- `quoteDocumentLines` (core) returns them, worked out and formatted values kept apart (numbers stay numbers; formatting happens in the renderer with the user's locale, units and currency). Labor and uploaded files fill what applies to them and leave the rest empty.
- The quote type's declaration (Step 5) lists them as columns, with a label key, a value kind (text, number, money, percent, duration, weight, length, image) and a default alignment.
- Values the quote doesn't keep (a project changed after the quote was saved): plan mode decides whether the document reads the project now or only what the quote stored, and says it in ADR-0026.
- Tests: the lines with each kind (project, uploads, typed-in print, labor), an old quote without the new values, rounding (the lines still add up exactly).
- Docs: ADR-0026, `docs/architecture.md`.

**Done when:** every agreed value reaches the renderer per line, and an old quote still makes its document; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 6 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 6b - Outdated quotes  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** since Step 6 a quote keeps its projects and figures as saved, and a project can change after that. The user wants to see it and choose (asked 2026-12-10).
**Scope:**
- **Opening a saved quote** shows what it stored, no longer the price worked out again from today's data. When a project changed since the quote was saved, the page says so and offers:
  - **Update**: take the project as it is now and work the price out again;
  - **Keep**: the stored values.
  - What counts as a change (the project's `updatedAt` in `quote.details`, its plates, slices, presets or spools, prices and rates) is decided in plan mode. Uploaded files and the print typed in by hand never go out of date.
- **The Quotes table** shows a warning pill **Outdated** after the quote's number, with the hint "Project changed after quote was issued". Only while the quote is valid (today ≤ **Valid until**), worked out by the server so the list doesn't load every project.
- Every label and hint is an i18n key.
- Tests: a project renamed, re-sliced, a spool price changed; Update and Keep; the pill shown only while valid; a quote saved before Step 6 (no stored values).
- Docs: `wiki/Quotes.md` (the page and the table) and its screenshots, ADR-0026, `docs/architecture.md`.

**Done when:** an opened quote shows its stored values, says when a project changed, and updates only on Update; the table marks a valid outdated quote; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 6b of the 6.5.0 plan in PLAN.md.
```

### [x] Step 6c - Quote status  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** the Quotes table only says whether a quote was sent; the user wants a status for each quote (asked 2026-12-10).
**Scope:**
- A quote has a **status**: **Open**, **Sent**, **Accepted**, **Canceled** or **Expired**. The user sets it on the quote form.
- **It also moves by itself:**
  - **Sent** when the quote is emailed;
  - **Accepted** when it is turned into an order;
  - **Expired** once **Valid until** has passed. Plan mode decides whether this is worked out when read or set by a job, and what a hand-set status does after it.
- A migration adds it, with a backfill: a quote with an order is **Accepted**, a sent one **Sent**, one past its date **Expired**, the rest **Open**.
- **The Quotes table:** **Sent** becomes **Status**, with its filter and sort. The quotes export gets the column, and the import takes it.
- Every status name is an i18n key.
- Tests: each automatic move, a hand-set status, the backfill on old data read through the API, the filter and sort.
- Docs: `wiki/Quotes.md` and its screenshots, `docs/architecture.md`, ADR-0025 where it describes sends.

**Done when:** every quote has a status that sending, ordering and the date move, and the table shows and filters it; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 6c of the 6.5.0 plan in PLAN.md.
```

## Phase 81 - The editor

### [x] Step 7 - Rich text with variable chips  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** templates are written as Markdown with `{{variables}}` typed by hand; the user wants something closer to WYSIWYG.
**Scope:**
- A `RichTextEditor` component on Tiptap 3 (check the current API and which extensions are MIT with Context7; no Pro extensions): paragraphs, headings, bold, italic, underline, strike, text colour and size, alignment, bullet and numbered lists, links, images, tables (add and remove rows and columns, merge and split cells, header row, borders, shading, column widths), hard breaks.
- **Variables as chips:** an inline node shown as a labelled chip, inserted from a **Variable** menu (grouped: company, client, quote, page) or by typing `{{`; the list comes from the type's declaration. An unknown variable shows as a warning chip.
- An accessible toolbar (keyboard, labels, focus order), light and dark themes, mobile layout. Every label is an i18n key.
- The editor reads and writes the core schema (Step 5); anything outside it is refused on paste.
- Loaded only with the template editor (lazy route chunk). New dependencies named with their reason in the commit.
- Tests: component tests (insert a variable, a table, merge cells, paste refused content), the JSON round trip.
- Docs: none yet (the page comes in Step 8), say so in the summary.

**Done when:** the editor writes every node and mark the renderer draws, with variables as chips; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass.
**Prompt:**
```
Do Step 7 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 8 - The template editor page  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a template built from sections needs room: the dialog (`DocumentTemplateDialog.tsx`) becomes a full page.
**Scope:**
- Routes `/settings/documents/new` and `/settings/documents/$id`, opened from the Documents table (Step 2) and from the quote's template picker.
- **Page settings:** name, type, default, paper, layout, margins, base font size, accent colour, logo.
- **Sections:** listed by zone (header, body, footer); add (a menu of the types the template's type and layout allow), duplicate, remove, reorder by dragging (`@dnd-kit`, with keyboard) and with up and down buttons. The selected section's settings in a panel; free content and the window use the editor from Step 7.
- **Live preview:** the real PDF from the preview route, redrawn shortly after each change (`PdfPages`), with the page count and zoom. Clicking the preview selects the section drawn there (the boxes from Step 5), and the selected section is outlined in the preview.
- On a phone the list, settings and preview stack, with a switch between editing and preview.
- Unsaved changes: the `SaveBar` and a leave warning. `DocumentTemplateDialog.tsx` is removed.
- Tests: component tests for adding, ordering and removing sections; the `document-templates` e2e spec (make a template from scratch, reorder, preview, save, use it on a quote).
- Docs: wiki `Documents` (the editor: page settings, zones, sections, preview), screenshots; route map entries for the editor routes.

**Done when:** a template can be built and changed from the page with a live preview, and a quote uses it; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 8 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 9 - Tables: the lines table, the totals, and the user's own tables
**Model:** Opus · **Effort:** High
**Why:** the lines table and totals still draw today's fixed columns and rows (Step 5); the user wants to build them (decided 2026-12-04).
**Scope:**
- **Lines table:** a column builder in its settings panel: add, remove and order columns; each column picks a value (Step 6) or a text with variables, its header text, width (automatic, fixed in mm or in, or a share), alignment and format (decimals, money, percent, duration, weight and length in the user's units). Which lines it shows (projects, uploaded files, labor). Style: header background and text colour, borders, stripes, font size, padding. The header repeats on each page.
- **Totals:** which rows show (subtotal, each discount, net, each tax rate, total), their order and labels, alignment, the total's emphasis.
- **The user's own tables** in free content (built in Step 7) draw with merged cells, borders, shading, widths and variables in cells, and break over pages without splitting a row.
- The built-in quote keeps today's columns and rows as its defaults.
- Tests: the renderer with chosen columns, formats and units, a table over two pages, merged cells; the editor's column builder; the `document-templates` e2e spec (a column added and shown in the preview).
- Docs: wiki `Documents` (the lines table, totals and tables), screenshots; ADR-0026.

**Done when:** the user builds the lines table and totals and their own tables, and the PDF shows them over several pages; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 9 of the 6.5.0 plan in PLAN.md.
```

### [x] Step 10 - Layouts, placed sections and page rules
**Model:** Opus · **Effort:** High
**Why:** the layout decides the envelope window (decided 2026-12-04); Blank is the layout with the most freedom.
**Scope:**
- **Layouts** in the page settings: EU envelope, US envelope, Blank. Changing it says what changes (the window added or removed; its content kept when going from one envelope to the other).
- **Envelope window:** its content is edited, its position and size are fixed and shown in the preview; it can't be removed, moved or resized in an envelope layout, and Blank has none.
- **Placed sections** (every layout): a section can be placed at x, y and width on the first page (mm or in after the `units` preference) instead of flowing; the body starts below the lowest placed box. The editor warns when two boxes overlap, and when anything covers the window.
- **Images:** the image section and images in free content upload PNG, JPEG or SVG (stored as files, the logo's SVG rules), with size and alignment.
- **Page rules:** header on the first page or every page; `{{page.number}}` and `{{page.count}}` in header and footer; hide when empty on every section.
- Tests: the renderer per layout (the window where it was, Blank without one), a placed box and the flow under it, page numbers over three pages; the editor's warnings; the `document-templates` e2e spec (switch layouts, place a section).
- Docs: wiki `Documents` (layouts, the window, placing sections, images, page numbers), screenshots; ADR-0026.

**Done when:** each layout makes its PDF with the window fixed where it belongs, Blank allows placing sections freely; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 10 of the 6.5.0 plan in PLAN.md.
```

## Phase 82 - Emails

### [x] Step 11 - Email templates on the rich-text editor  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** email messages are Markdown with `{{variables}}` (`renderEmail`, micromark); the user wants the same editor as documents (decided 2026-12-04).
**Scope:**
- An email template's message becomes the rich-text JSON (Step 5), with email sections: free content, columns, image, button (text and link, with variables), divider, spacer. No envelope window, lines table or totals.
- An **email-safe HTML renderer** in core: tables and inline styles, readable without images, light and dark clients; and the plain-text part from the same JSON. Values stay escaped; links keep today's rules.
- Images as inline attachments (`cid:`) through nodemailer (plan mode confirms).
- **Editor page** `/settings/emails/templates/$id` (opened from the Emails table): subject with variable chips, the sender name (Step 3) and default To, Cc and Bcc (Step 4), the sections and the editor from Steps 7 and 8, a live preview in a sandboxed iframe (`srcdoc`, no scripts) with a desktop and a phone width, and the plain-text part.
- **Migration:** every saved email template converts from Markdown; the built-ins are rebuilt; the sender name and recipients are kept. The alert, test and quote emails keep working unchanged in content.
- `TemplateDialog.tsx` is removed.
- Tests: the HTML and text renderers, the migration, an alert email from an edited template, the `emails` e2e spec (edit, preview, send the test email).
- Docs: wiki `Emails` (the editor), screenshots; ADR-0026, ADR-0025 amendment; `docs/architecture.md` (email sending).

**Done when:** email templates are edited with the rich-text editor and a live preview, and every email the app sends uses them; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 11 of the 6.5.0 plan in PLAN.md.
```

## Phase 82b - Pre-release

### [x] Step 11b - The print form keeps each line's slot, & v6.5.0-alpha.1
**Model:** Opus · **Effort:** Medium
**Why:** a spool picked in a printer's Loaded spools didn't stay: the selector went back to **Nothing loaded**. The cause was found on 2026-12-10 in the dev hub's data. No code was written then. What was found:
- The print's edit form sends each line's `slot` as the row's position in the form (`.map((r, slot) => …)` in `PrintFormPage.tsx`), not the AMS slot the line had.
- On save, `replaceUsages` (`apps/server/src/lib/prints.ts`) gives each row the tag of the old line with that slot number, and `learnTag` moves the tag to the row's spool. So saving a print can move a tray's tag to another spool, even when the user changed nothing.
- Then `autoLoad` loads that spool in the slot that reads the tag, and takes it out of any slot you set it in. That is why the pick didn't stay. The slot that really holds the spool doesn't match it either, because it counts as loaded elsewhere.
- The save also drops each line's material and colour (`material: u.material ?? null`), so what the printer read is lost.
- In the dev hub's data, saving print #654 moved the grey spool's tag (`6024…`, Nardo Gray #031, AMS slot 1) to Scarlet Red #015. This was fixed by hand on 2026-12-10 (backup `data/app.before-tag-fix-2026-12-10.sqlite`). The bug dates from 6.4.0, when tags started being learned, so the production install may carry wrong tags too.

**Scope:**
- **The fix:** a saved line keeps its own slot, tag, material, colour, source spool and charged-at-source. A row added on the form has no slot and no tag. A row whose spool is changed keeps its slot and tag, and the tag goes to the new spool: the latest charge wins (ADR-0015). Match old lines by the line's id sent with each row, not by slot number, because two lines of a print can share a slot (a line not tracked and one charged by hand). Step 12e reworks the form later; this step changes only what is needed for the fix.
- **Production check** (read only, through the API, with the user): list the spools with a tag and the newest print line that carries each tag. A tag whose newest line has no material (a line the form rewrote) on a spool of another colour than the tray reported before is suspect. Show the list to the user, who clears each wrong one with **Forget tag** on the spool's page. The right spool learns the tag again at its next print.
- **Tests:**
  - `replaceUsages`: lines whose slots skip one (1, 2, 3) edited without a change keep their slots, tags and materials, and no tag moves.
  - A changed spool on a tagged row takes the tag; a new row has no slot.
  - The `prints` route; the e2e spec of the print form.
- **Real test with the user** (what Steps 1-9 and 11 changed, and this fix):
  - Settings: **Hub**, **Users and roles** (both inner tabs, old links), **Documents** and **Emails** tables (filter, sort, every row action)
  - the sender name: the default, a template's own and none, each sent to the user's own address and read in the mailbox's list and in the open email
  - a quote template with To, Cc and Bcc: the Send quote window fills them, one changed before sending, every address receives it (Bcc not shown to the others)
  - an edited template from 6.4.0 after the update: the same PDF and email as before
  - a new quote template from scratch: columns, a table of their own with merged cells, a lines table with chosen columns (grams, print time, thumbnail), the totals reordered
  - a quote with several projects over two pages: the lines table and the header repeat
  - a quote's client reference in the PDF and the email; a quote made outdated by a project change (update and keep); the quote status set by hand, by sending and by the validity date
  - an email template with an image and a button, sent to the user's own address, read on a computer and a phone
  - the editor on a phone
  - a Bambu print edited on its form without a change: its lines keep their slots, and Loaded spools doesn't move a spool; a spool picked in a slot stays
- **The update on the production install's data:** the templates moved into tables, converted to sections, and the email templates converted. Check this on a copy of the 6.4.3 data, read through the API (memory: the PRD app takes pre-releases).
- Fix anything found. Docs and wiki for the fix (`Prints.md`, editing a print, if it says what an edit keeps). CHANGELOG `6.5.0-alpha.1` listing every change since 6.4.3. Version `6.5.0-alpha.1` in root, `apps/*` and `packages/*`, README's Status line, `pnpm version:check`, `pnpm wiki:check`, the full suite by the timeout rules.
- Commit on `dev` (the fix as its own `fix(prints): …` commit, then the release), push, tag `v6.5.0-alpha.1` on `dev`.

**Done when:** editing a print keeps each line's slot, tag, material and colour; the production install's wrong tags are listed and cleared; every scenario worked; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Done (2026-12-10):** the form sends each line's id; `syncUsages` matches by it. Production (6.4.3 backup): two wrong tags, both from one save of print #664 on 2026-12-10 (`6024…` grey on #015 Scarlet Red, `2B4A…` red on #045 Absolute Black), cleared by the user with **Forget tag**. Print #665 charged them through those tags: after updating, set its slot 0 line to #031 Nardo Gray and its slot 3 line to #015 Scarlet Red. Every scenario passed. On a copy of the 6.4.3 data, the upgrade read through the API, and quotes 001, 003 and 004 drew the same PDFs (only the made-on date and the fallback Valid until differ, by the same rule) and the same email words. The guide build failed on a bare `{{company.email}}` in `wiki/Emails.md`, and `guide-build.mjs` still exited 0, so the e2e run went on: fixed the page; the script's exit code is not.
**Prompt:**
```
Do Step 11b of the 6.5.0 plan in PLAN.md. Fix the print form first, then guide me through the production check and each scenario.
```

## Phase 83 - What the printer tells

### [x] Step 12 - AMS drying: time left and temperature
**Model:** Sonnet · **Effort:** High
**Why:** an AMS 2 Pro (and an AMS HT) can dry its filament; the user wants to see it in the app, with the time left and the temperature, if Bambu LAN tells (asked by the user, 2026-12-08). Each AMS unit in a report already carries `dry_time` (0 in every capture so far, `fixtures/lan/SOURCE.md`), and the ha-bambulab integration shows a remaining drying time for the AMS 2 Pro and HT, and a drying temperature, duration and filament for the 2 Pro and HT: the fields are there, what they hold while drying isn't measured here yet.
**Scope (proposed: live status only, read only, like 6.4.0 Step 12):**
- **Check on the A1 first** (read-only, with the user): start a short drying cycle on the AMS 2 Pro from the printer's screen or Bambu Handy (the app never starts or stops drying), then `pushall` and listen through the start, a few minutes of drying and the end. Write down which fields change (`dry_time`, a drying-settings object if any, `info` bits, `temp`) and their units, and whether the A1 allows drying while printing. Save a trimmed capture as `fixtures/lan/pushall-drying.json` and the notes in `SOURCE.md`. If the A1 doesn't tell, stop and say so: the step ends with the finding, no code.
- The live status unit (`units[]` in `packages/core/src/schemas/integrations.ts`) gains a generic optional `drying` (`remainingMin`, `targetTemperature` when told), alongside today's `temperature`; the Bambu LAN map fills it only while the unit dries. A unit that doesn't dry, or a value that can't be real (the ha-bambulab report of a 715827-minute time after a repeated drying command), shows nothing, not a made-up value.
- Shown per unit on the dashboard's Live status card and on the printer page: "Drying · 55 °C · 3 h 20 min left" (an i18n key with the temperature in the user's units and the time as a duration), next to the humidity. No history, no alert (an alert when drying ends is a later step, if wanted).
- The mock printer gets a drying unit for the e2e spec.
- Tests: the map from the new fixture and the old ones (not drying, AMS Lite, a time that can't be real), the card. The `printer-status` e2e spec with the mock printer.
- Docs: wiki `Dashboard`, `Printers`, `Bambu-LAN` (what is read, which AMS), ADR-0015 if it lists the status fields.

**Done when:** an AMS that is drying shows it, with the time left and the temperature, on the dashboard and the printer page, and an AMS that isn't shows nothing new; or the check showed the A1 doesn't tell, written down in `SOURCE.md`; tests, lint, `pnpm typecheck` and `pnpm i18n:check` pass; `pnpm wiki:check` passes.
**Prompt:**
```
Do Step 12 of the 6.5.0 plan in PLAN.md. Guide me through the drying check on the A1 first.
```

## Phase 84 - Quote prices

### [x] Step 12b - Added lines with a kind: production, labor, other  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** a line added by hand is priced like production today (the production discount and tax). The failure margin is worked out on production and labor together, so a quote with only labor and added lines still gets a margin. The user wants each added line to say what it is, and the margin only where something is produced (asked 2026-12-10, while testing Step 9).
**Scope (decided with the user, 2026-12-10):**
- **The failure margin applies to production only.** Today it is `(base + labor) × %` in `computeQuote` and `quoteLinePrices` (`packages/core/src/services/cost.ts`). It becomes `base × %`, so a quote with no production has no margin, and labor no longer carries it. This changes the price of new and recomputed quotes. Saved quotes keep their stored prices until the user recomputes them (Step 6b).
- **An added line has a kind**, chosen on the quote form next to its price:
  - **Production:** the typed amount is its final price (no margin, no markup), then the production discount and the production tax.
  - **Labor:** the labor discount and the labor tax.
  - **Other:** a final value, with no discount, then the new tax on other.
- **Taxes:** the quote's **Taxes** card gets a third target, **Tax on other**, next to production and labor, with its own **Included in price** flag. **Accounting** settings gain **Include tax in price on other**, the default for new quotes, like the two that exist. Discounts keep their two targets.
- **Saved quotes:** a migration makes every added line on an existing quote **Other**. Plan mode decides how a saved quote keeps the price it had: for example, its tax on other starts as a copy of its production tax, and the stored prices stay shown until the user recomputes (Step 6b).
- **Documents:** each added line keeps its kind in the document lines (`quoteDocumentLines`, the line variables). The totals show the tax on other as one more tax row; the totals section's `taxes` row already covers it (Step 9). Plan mode checks whether a template needs anything new, such as a line's kind as a column value.
- Every label (the kinds, the new tax target, the setting) is an i18n key.
- **Tests:**
  - `cost.ts`: the margin on production only; no production means no margin; each kind with its discount and tax; an included and an added tax on other; a labor-only quote.
  - The migration on old data read through the API (memory: the PRD app takes pre-releases).
  - The quote form: choose a kind, and the Taxes card's third target.
  - The document: a quote with the three kinds renders its lines and taxes.
  - The e2e spec of the quote page.
- **Docs:** wiki `Quotes.md` (added lines, the kinds, the margin, taxes) and `Accounting-Settings.md`, their screenshots, ADR-0025 (pricing), `docs/architecture.md` if it describes the price.

**Done when:** an added line is Production, Labor or Other, priced by its kind; the failure margin is on production only; the Taxes card and Accounting carry the tax on other; saved quotes keep their prices with their added lines as Other; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 12b of the 6.5.0 plan in PLAN.md.
```

## Phase 84b - Spools in the AMS and on prints

Asked by the user on 2026-12-10, after swapping spools in the AMS 2 Pro. The causes below were found that day by reading the code and the dev hub's data. No code was written then.

### [x] Step 12c - Bambu Cloud spools keep their colour  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** 7 of the 17 spools in the user's Bambu Cloud filament manager come into the app grey (`#808080`). These are the spools newly put in the AMS. Every import or review shows them as changed, even after the user matched one to a spool entered by hand. What was found:
- `toSpool` (`packages/adapters/bambu/src/index.ts`) only reads a colour written `#RRGGBB[AA]` and turns anything else into `#808080`. That format came from Studio's sources, not from a recorded response. The same adapter reads the printer's `tray_color` and a task's `targetColor` without a `#`. So the cloud most likely stores a spool the AMS added by itself as `RRGGBBAA`, or with no `color` at all. The zod schema drops every other field, so the response wasn't seen. The raw value wasn't checked: reading the cloud with the stored token was not allowed in that session.
- The grey is then treated as a real value. The review compares it with the spool's own colour (`diffValues`), so a spool matched to it is **Changed** on every run, and accepting the change paints the user's spool grey. A new spool is created grey. The AMS slot then never matches it: `matchSpool` needs the exact material and colour, and the tray reports the real one.
- The dev hub's sync of 2026-12-10 17:55 left four spools for review, all `Bambu Lab PLA Matte/Pure #808080`.

**Scope:**
- **Check first** (read-only, with the user): list the filament manager the way the sync does, from a scratch script that never prints the token. The user must OK reading the stored Bambu Cloud token. For one grey spool and one good spool, write down the raw `color` and every other field that could hold a colour. Save a trimmed fixture with ids and names changed (`packages/adapters/bambu/fixtures/cloud/filament-v2.json`) and notes on its source.
- `toSpool` reads what the check found: a hex with or without `#`, of 6 or 8 digits, and any other colour field. When the colour still can't be read, the spool has **no colour** (`colorHex` optional on `LibrarySpool`), not grey. An empty source value is never a difference (`diffValues`), so such a spool is never Changed and never overwrites the user's colour.
- **A new spool without a colour:** plan mode decides. Options: it waits for a person, who fills in the colour like a `held` row; or it is created as "colour not known" and takes the colour the printer reads the first time it sits in a slot.
- **Spools already imported grey:** the next sync with the real colour shows them as Changed once. Plan mode decides whether a spool whose last-seen value (`import_snapshots`) is `#808080` and whose own colour is also `#808080` takes the real colour without asking.
- **Tests:** `toSpool` with each format the check found and with none; the review of a spool whose source has no colour (identical, not changed); a new spool without a colour; the matched spool from the report (no longer Changed).
- **Docs:** wiki `Bambu-Cloud.md` (what is read, a spool without a colour), ADR-0019 if it lists the fields.

**Done when:** every spool in the user's filament manager comes in with its real colour, or with none, never grey; a matched spool is no longer Changed on every run; the check's finding is saved with the fixture; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 12c of the 6.5.0 plan in PLAN.md. Ask me before the read-only cloud check.
```

### [x] Step 12d - A spool swapped in the AMS leaves its slot, and the app asks  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** slot 4 held **Charcoal**. The user put in **Ice Blue**. The printer page shows the printer's Ice Blue reading, but the slot's selector still says Charcoal, and nothing asks about it. In another swap of three spools, the app only showed "Probably …" and later raised "1 filament slot waits for a spool". What was found:
- `autoLoad` (`apps/server/src/integrations/autoLoad.ts`) never touches a spool a person set (`loadedBy: "user"`), and both a pick and an **Accept** of a suggestion count as a person's. Only a tag the app already knows replaces it (`rfid`, learned when a print is charged to the spool), and a new spool has none yet. So Charcoal stays.
- A print on that slot is then charged to Charcoal without asking: `matchPrint` treats the loaded spool as sure when the material is the same, whatever the colour (`packages/core/src/services/spoolMatch.ts`).
- A spool the printer loaded is unloaded when the reading changes. That was the case of the three spools: the slot was empty, with a suggestion when several spools fit. "Probably X" sits under an empty selector and reads like a value.
- No alert says an AMS slot has no spool. "1 filament slot waits for a spool" counts the filament lines of recorded **prints** that have no spool (Filament to review), not AMS slots. That's why it came after a print, not after the swap.
- New spools also missed their automatic match because they came in grey (Step 12c).
- A spool you pick also leaves your slot when another slot reads a tag the spool learned: a tag read anywhere wins (`matchLoaded`, `tagged`). The rule is right when the tag is. A wrong tag, moved by the print form, made a pick of Scarlet Red #015 not stay (fixed in Step 11b). The section's description ("a spool you pick stays until the printer reads another spool's tag there") says only half of it: reword it with this step's rule.

**Scope** (decided in plan mode with the user on 2026-12-11):
- **A spool fits a slot's reading only with exactly the same material and colour.** No near colour: a spool without a tag (not Bambu's) is known by these two alone. The tag rule is unchanged: a tag read anywhere wins.
- **The reading a spool was loaded under is stored** (`spools.loaded_reading`, the slot's material, colour, tag and library spool as one key), when a person sets it and when the printer loads it, and survives a restart. On a physical slot the same reading keeps the spool, also one a person set; another reading unloads it and the slot is matched again in the same pass. A spool loaded before this step, or set while the slot read nothing, stays only if it fits the next reading exactly, and takes it.
- **Identical spools: always suggest, never load by itself.** Several spools that fit give a suggestion. **An emptied tray now unloads a person's spool too** (one loaded under a reading); put back, the only one that fits loads again, identical ones are only suggested.
- **The slot row:** an empty slot shows **Nothing loaded**. A suggestion is a line of its own, "Suggested: X · N g left" with **Accept**. The spools that are exactly what the slot reads sort first.
- **A pick of another colour than the slot reads** opens a window with **Use the slot's colour on this spool** (ticked), so it loads by itself next time (`useSlotColor` on `PUT /printers/:id/slots`, needs Filament write).
- **Add as a new spool** on a slot read with no spool: the spool form in a window, filled with the slot's material and colour; the saved spool is loaded there.
- **An alert for a slot with no spool** (`slot_without_spool`): a physical slot read with no spool loaded for 2 minutes, one alert per printer with the count. A slot a person cleared doesn't count. It links to the printer page and resolves when a spool is loaded or the tray is emptied. It needs **Load spools into printers**; Admin gets it as notify.
- **The print alert counts prints:** "{{count}} print has filament waiting for a spool".
- **`matchPrint`:** a loaded spool loaded under a reading is sure only when the slot's reading at the print's start has its colour, or is that very reading (a person's word); else a guess that waits in Filament to review. One loaded with no reading (a printer that doesn't read its slots) is held to the material only, as before.
- **The slot's filament preset** (`tray_info_idx`) is matched in Step 12f.
- **Tests:** `autoLoad` (a new reading unloads, the same keeps, a legacy spool, an emptied tray, a restart, the slot's colour), the alert opens and resolves, `matchPrint` with a loaded spool of another colour, the migration, and the e2e spec of the printer page with the mock printer swapping a tray.
- **Docs:** wiki `Printers.md` (Loaded spools), `Bambu-LAN.md`, `Alerts.md`, `Filament-Review.md`, ADR-0015 amended, ADR-0016's kind table, `docs/architecture.md`.

**Done when:** swapping a spool in the AMS clears a slot set by a person, loads the sure match or leaves the slot empty with its suggestion and an alert; a print on a slot whose loaded spool doesn't fit the reading waits for review; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Prompt:**
```
Do Step 12d of the 6.5.0 plan in PLAN.md.
```

### [x] Step 12f - The slot's filament preset: match spools on it too  **[plan mode]**
**Model:** Opus · **Effort:** High
**Why:** decided in Step 12d's plan mode (2026-12-11). A spool without a tag is known only by the material and colour set for the AMS slot, so two spools of one colour and different filaments can't be told apart. The printer also reports the filament preset set for the slot (`tray_info_idx`, Bambu's `filament_id`, e.g. `GFA00` Bambu PLA Basic, `GFL99` Generic PLA), which the app doesn't read. The app's filament presets know their source only by name (`sourcePreset`), not by `filament_id`.

**Scope:**
- **Check first** (read-only, with the user's OK): what the A1 reports in `tray_info_idx` for a Bambu spool, for a spool without a tag set to a system preset, and for one set to the user's own preset (its own id, its parent's, or a generic one).
- Bambu's `filament_id` stored on the app's filament presets, read from the preset's file at import (a user preset may inherit it).
- The LAN adapter reads `tray_info_idx` into the slot; it is part of the slot's reading.
- **A spool fits a slot only when its preset matches too, when both are known.** Presets must be equal: a slot set to a Generic preset does not fit a spool with a specific preset. A spool with no preset (automatic) is matched on material and colour.
- **Add as a new spool** fills in the slot's preset when the Catalog has it.
- **Tests:** the adapter's mapping, the match with and without presets, a Generic slot.
- **Docs:** wiki `Printers.md` (Loaded spools), `Bambu-LAN.md`, ADR-0015.

**Done when:** a spool loads by itself only when its preset is the slot's (when both are known); the check's finding is written down; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Done (2026-12-11):** the slot's preset (`presetCode`, from `tray_info_idx`) is part of its reading; the Catalog's filament presets store the slicer's `filament_id` (`preset_code`, own or inherited), written by source key on every library read and caught up once per start for presets imported before; a spool fits a slot only with the slot's preset when both are known (`samePreset`), in auto-load, print matching and the twin check; readings stored by Step 12d are compared on their 4 parts and rewritten, so the upgrade unloads nothing; print lines keep the preset; a pick of another preset offers **Use the slot's filament preset** (`useSlotPreset`), and **Add as a new spool** starts on it. **Not done, agreed with the user (the A1 was printing): the live check.** What is known: the recorded reports give `GFA01`/`GFA19` for Bambu spools, and the user's two Studio presets have no `filament_id` of their own and inherit `GFA19` / `GFL99` from `@base`. The rest is **R14** under "Open real-world tests". The Bambu Cloud user presets' top-level `filament_id` isn't kept: their file inherits its system parent, which gives the same id.
**Prompt:**
```
Do Step 12f of the 6.5.0 plan in PLAN.md. Ask me before the read-only check on the A1.
```

### [x] Step 12e - A filament line without a spool shows on the print's form
**Model:** Sonnet · **Effort:** Medium
**Why:** after **Don't track** in Filament to review, the user wants the print to keep a line for that filament with no spool selected. What was found: the line is kept (`dismissed: true`, no spool), the grams stay on the print, and the print's page lists it as **Not tracked**. The print's edit form leaves out every line without a spool (`PrintFormPage.tsx`, "slots without a spool live in the review queue"). Saving the form keeps those lines (`apps/server/src/lib/prints.ts`), but they can't be seen or given a spool there. The Don't track window also says "This can't be undone". Since Step 11b, each row of the form keeps its line's slot and tag. A row added here for a line without a spool keeps that line's slot, tag, material and colour too.

**Scope:**
- The print's form shows each line without a spool as a row with no spool selected. The row shows its grams, its material and colour as a hint, and **Not tracked** or **Waiting for review**.
- Picking a spool there books the grams on that spool, like **Assign** in Filament to review, and the line leaves the review queue. Left empty, the line stays as it was. Removing the row removes the line. Plan mode checks the API shape: `usages` today only takes lines with a spool.
- The Don't track window stops saying it can't be undone, and says a spool can still be given on the print.
- **Tests:** the form with a waiting line and a not-tracked line (shown, kept on save, booked when a spool is picked); the route; the e2e spec of the print form.
- **Docs:** wiki `Filament-Review.md` (Don't track) and `Prints.md` (editing a print).

**Done when:** a not-tracked or waiting line shows on the print's form with no spool, can get one there, and is kept when left empty; tests, lint, `pnpm typecheck`, `pnpm i18n:check` and `pnpm wiki:check` pass.
**Done (2026-12-11):** every line of the print shows on its form; one without a spool has an empty picker, its colour and material with **Waiting for review** or **Not tracked**, and grams that open once a spool is picked. API: `usages` is unchanged (lines with a spool); a row naming a spool-less line's `id` books it, and the patch's new `removedUsages` deletes the rows taken off the form, so a line neither names is kept. The Don't track window says a spool can still be picked on the print's edit form. Plan mode wasn't used.
**Prompt:**
```
Do Step 12e of the 6.5.0 plan in PLAN.md.
```

## Phase 85 - Release

### [x] Step 13 - Real test, docs, push & v6.5.0-alpha.2
**Model:** Sonnet · **Effort:** Medium
**Scope:**
- Real test with the user (what changed since `v6.5.0-alpha.1`, Step 11b):
  - a new quote template on Blank with a placed logo and a section placed over another (the warning)
  - the EU and US envelope layouts, printed and folded into a real envelope; switching between them keeps the window's content
  - a quote over two pages: the header on every page, page numbers
  - the AMS 2 Pro drying: shown on the dashboard and the printer page, time left counting down, gone when it ends
  - a quote with an added line of each kind (Production, Labor, Other) and a tax on other: the price, the PDF's lines and totals; a labor-only quote has no failure margin; a quote saved in 6.4.0 keeps its price
  - a new Bambu spool put in the AMS: it comes from Bambu Cloud with its colour and loads in its slot; the 7 spools that were grey come in with their colours
  - a spool you set in a slot, swapped in the AMS for another: the slot clears, loads the new spool or suggests it, and an alert names the slot; a print on it waits for review instead of charging the old spool
  - two spools of one colour on different filament presets: each loads in the slot set to its preset (R14, Step 12f)
  - Don't track on a print's filament, then the print's form: the line is there with no spool, and picking one books it
- Fix anything found. Docs and wiki as named in each step, README feature list, CHANGELOG `6.5.0-alpha.2` listing every change since `6.5.0-alpha.1`, version `6.5.0-alpha.2`, `pnpm version:check`, `pnpm wiki:check`, the full suite by the timeout rules.
- Commit on `dev`, push, tag `v6.5.0-alpha.2` on `dev`.

**Done when:** every scenario worked; the tag is pushed and the workflow is green; the pre-release did not publish the wiki.
**Done (2026-12-11):** the user skipped the real tests and chose to release without Step 10, still open (so no placed logo or overlap warning to test). Checked by the full unit and e2e suites, and by upgrading a copy of the dev hub's alpha.1-level data and reading it through the API (no server error). Nothing to fix. Envelopes on paper and a spool swap on the AMS are **R15**; the filament preset per slot is R14.
**Prompt:**
```
Do Step 13 of the 6.5.0 plan in PLAN.md. Guide me through each scenario, then fix what we find.
```

### [x] Step 14 - Docs, push & v6.5.0 release
**Model:** Haiku · **Effort:** Low
**Scope:**
- Only document what changed since the last 6.5.0 pre-release. `pnpm screenshots` if a page changed, README, CHANGELOG, version `6.5.0`.
- Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.5.0` on `main`. Check the run, the release, the images and the wiki.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest; the wiki was published by the release.
**Prompt:**
```
Do Step 14 of the 6.5.0 plan in PLAN.md. Only document what changed since the last 6.5.0 pre-release.
Then fast-forward main to dev, push, push the v6.5.0 tag and confirm the release.
```

---

# Plan 6.6.0 - Open plan

An open plan: no full step list. Steps are added on the way as the user asks for features, requests and fixes; only the first step and the release are written here. Needs Plan 6.5.0 released (done).

How this plan works:
- **Standing directives (the user's words):**
  - "Add this to the plan: ..." → create the next numbered step with the same structure (Model/Effort, Scope, Done when, Prompt), appended after the last step before the release section.
  - "Release alpha" → create an alpha release step (`6.6.0-alpha.N`, next N) after the last done step, following the release checklist (CHANGELOG listing every change since the last release, version sync, `pnpm version:check`, tag on `dev`).
- **Model and effort per step:** two run modes. On Claude: the model and effort that runs the step (Haiku/Low for small UI and docs moves, Sonnet/Medium or High for features, Opus/High for plan-mode or architecture); offload to the local model whatever fits. On the local model (Qwen4) run whole: the effort to use - `"off"` for docs-only or mechanical steps, `"high"` for anything with code.
- Run `/clear` before each step, set the model and effort shown, and paste the prompt. Each step ends with a commit and a ticked checkbox; feature steps add their own e2e spec.
- Same rules as the other plans: docs follow the code in the same commit, wiki and screenshots updated when a page changes, checks per CLAUDE.md.

### [x] Step 1 - Place SMTP settings after templates table
**Claude:** Haiku · Low · **Local:** off
**Scope:**
- On the Emails settings page (`apps/web/src/pages/settings/EmailsPage.tsx`), move the SMTP channel card (`ChannelCards only="email" wide`, currently above the templates table) below the templates table section.
- The e2e finds the SMTP card by its region name ("Email (SMTP)"), not by order, so `e2e/emails.e2e.ts` should still pass; run the affected tests plus `pnpm lint`, `pnpm typecheck` and `pnpm i18n:check`.
- Wiki: if an Emails settings page or screenshot shows the old order, update it and re-run `pnpm screenshots` for that screen.

**Done when:** the SMTP card renders below the templates table; the Emails e2e passes; wiki and screenshots match; checks pass.
**Prompt:**
```
Do Step 1 of the 6.6.0 plan in PLAN.md.
```

### [x] Step 2 - AMS unit status and its loaded spools on the printer page
**Claude:** Haiku · Low · **Local:** off
**Scope:**
- A unit (AMS) section on `PrinterStatusCard` (`apps/web/src/pages/printers/PrinterStatusCard.tsx`) gets a status on the top right, like the printer's state: **Idle** when nothing is being done, **In use** when the printer is printing and the unit feeds a spool, **Drying** when the unit reports `drying`. New i18n keys for the two new labels (Idle and Drying reuse the printer's wording where it fits).
- The printer page (`apps/web/src/pages/printers/PrinterDetailPage.tsx`) gets the **Loaded spools** section (`LoadedSpools`) under the printer's own sections, for every printer, not only the accessory page.
- Wiki: the printers and Accessories pages describe the unit section and its new status; update them and the screenshots when the card changes.
- Checks: affected tests (`vitest related`), `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`; the printers e2e (`printer-status.e2e.ts`, `accessories.e2e.ts`) cover the card.

**Done when:** each AMS unit shows Idle/In use/Drying; the printer page shows its Loaded spools section; wiki, screenshots, docs and checks updated and passing.
**Prompt:**
```
Do Step 2 of the 6.6.0 plan in PLAN.md.
```

### [x] Step 3 - Filament edit form: two columns on desktop, and "Use today" on its dates
**Claude:** Haiku · Low · **Local:** off
**Scope:**
- `SpoolForm` (`apps/web/src/pages/filament/SpoolFormPage.tsx`) is one narrow column (`grid gap-4 sm:max-w-md`), leaving too much space on the right on desktop. Make it two columns on desktop, the way the other edit forms across the app lay out (e.g. ClientFormPage's `grid gap-4 sm:grid-cols-2` pattern), on the edit page and the create page. The dialog use (`NewSpoolDialog`) keeps its current single-column width.
- Add a **Use today** button on each date field of the spool form (Purchased at, Opened at): one press fills the field with today's date. `DateInput` is shared by 13 files, so the button comes as an opt-in prop of `DateInput` (or sits in the form's date field wrapper) and only the spool form passes it.
- New i18n keys for **Use today** (and any label change); no hard-coded strings.
- Wiki: the Filament page describes the spool form; update it and its screenshots when the layout changes.
- Checks: affected tests (`vitest related`), `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`; the filament e2e covers the spool form - cover the two-column layout and the button there.

**Done when:** the spool edit and create pages are two columns on desktop; each date field has a working **Use today** button; wiki, screenshots and checks updated and passing.
**Prompt:**
```
Do Step 3 of the 6.6.0 plan in PLAN.md.
```

### [x] Step 4 - Project tables: replace multicolour with Cost, and the print setup file selector
**Claude:** Sonnet · Medium · **Local:** high
**Scope:**

**Project tables across the app:**
- Remove the multicolour column from every project table.
- Add a **Cost** column showing the total cost value. If no print setup exists, show "No print setup yet".

**Project edit page → Print setup section:**
- Replace the current "show all files, user selects" with a **file selector**: a dropdown/list of all files in the project folder, user picks a file, clicks **Add**, and the file appears in the normal file list section below. This prevents a very long page when a project folder has many files.
- User can still add multiple files, and select/deselect as today; the only difference is not showing all files at once.
- The selected files are added and selected in the migrations (file selections persist).

**Quote page → same component:**
- After the user adds a project, it shows the existing print setup; user can remove or add files for that quote. The same file-selector component is used on both pages.

**Project edit page → collapsable sections:**
- Place a new collapsable **Add files** section (the file selector above) **before** the "Defaults" section.
- Add a collapsable **Defaults** section that wraps: the slicer, slice again when file changes, and the entire "defaults for all plates" section.
- Inside "defaults for all plates", add two collapsable sections:
  - **Configurations**: Slicer, Printer, printer preset, process preset, spool selection.
  - **Production cost**: same content as already there.
- **Apply to X plates** button stays outside both sections but inside "defaults for all plates".
- Add a new **Reset values defaults** button that resets every value in both collapsable sections but does NOT apply them to plates; user must press **Apply to X plates** to apply.

**Wiki/docs:** update the Projects page, project edit docs, and any quote docs that describe the file selection or print setup sections. Update screenshots if the layout changes visibly.

**Checks:** affected tests (`vitest related` on changed files), `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`; e2e specs covering projects and quotes pages.

**Done when:** multicolour replaced by Cost on all project tables; file selector works on project edit and quote pages; collapsable sections (Add files, Defaults, Configurations, Production cost) work with Reset values defaults and Apply to X plates; wiki, screenshots, docs updated; checks passing.
**Prompt:**
```
Do Step 4 of the 6.6.0 plan in PLAN.md.
```

### [x] Step 5 - Collapsible sections in the document template editor

**Claude:** Haiku · Low · **Local:** off
**Scope:**
- In the document template edit page, organize existing sections into collapsible components similar to "columns" - each section (e.g., "layout", "spacing", "content") becomes a collapsible block.
- When user selects "text" on the left, show all settings and configurations for that selected section on the right, organized inside collapsible sections.
- Default behavior: first section open, all others closed.
- Apply to both PDF and email template editors.
- Keep the page compact without losing functionality - users can expand what they need.

**Done when:** Template edit pages show sections as collapsibles with first one expanded; e2e tests updated to handle collapsible interactions.
**Prompt:**
```
Do Step 5 of PLAN.md. Make template sections collapsible like columns, first one open, rest closed.
```

### [x] Step 6 - Hints as a (i) icon: survey, then convert
**Claude:** Haiku · Low · **Local:** off
**Scope:**
- Survey: review all pages of the app (and the web UI strings) and list every hint, by type — hints about form fields vs hints not about a form field. Report first.
- After the user decides what to convert: move the chosen hints into a small "(i)" icon next to the section or field it explains; the hint text shows on hover or click. All hints in the app become this pattern (the user may limit it to the form-field ones in the survey).
- Add a new design specification (docs) so future hints follow this pattern.
- Update the wiki pages the changed screens describe.

**Done when:** the survey is reported; converted hints appear behind an (i) icon (hover or click); the design spec exists; wiki updated.
**Prompt:**
```
Do Step 6 of PLAN.md: survey every hint in the app, report it by type (form-field or not);
after the user decides, convert the chosen ones to a (i) icon (hover/click), and add a design spec for future hints.
```

### [x] Step 7 - Docs, push & v6.6.0-alpha.1
**Claude:** Haiku · Low · **Local:** off
**Scope:** Release checklist per CONTRIBUTING.md for a pre-release: CHANGELOG `6.6.0-alpha.1` listing every change since 6.5.0 (all changes since the last release, this pre-release included), version `6.6.0-alpha.1` in root, `apps/*` and `packages/*`, README Status line, docs that name the version, `pnpm version:check`, `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`, the full suite by the timeout rules. Commit on `dev` (the release as its own `chore: release 6.6.0-alpha.1` commit), push `dev`, tag `v6.6.0-alpha.1` on `dev`. Check the run and the release.

**Done when:** `dev` and the tag are pushed; the workflow is green; the pre-release is the latest.
**Prompt:**
```
Do Step 7 of the 6.6.0 plan in PLAN.md.
```

### [x] Step 8 - "Apply to X plates" tells what changed, on plates and spool slots
**Claude:** Sonnet · Medium · **Local:** off
**Scope:**

**Project edit page → Print setup → Defaults → defaults for all plates → Apply to X plates.** Today a message shows only when some plates have missing spools. The user wants a message on every press, saying how many plates and spool slots were changed and which have missing spools. Cases, all as i18n keys with ICU plurals:

*The apply changes spool slots* — any value in the spool selection that changes the spools selected in the plates' slots (a specific spool is one such value, not the only one):
- All applied: "All {{plates}} plates and {{slots}} spool slots were changed."
- Some applied, some not: "{{plates}} plates and {{slots}} spool slots were changed; {{plates}} plates and {{slots}} spool slots have missing spools."
- Nothing changed: "No plate or spool slot was changed."

*The apply changed nothing in spool slots* (the spool selection was not changed; only other configuration values were):
- "{{plates}} plates were changed."
- "{{plates}} plates were changed and {{plates}} plates were not changed."
- "No plates were changed."

Plan mode decides exactly what counts as a changed plate and a changed spool slot (e.g. a plate whose slot has no spool), and where the message shows (today's message spot, kept for all cases).

**Docs:** wiki project edit page (the messages after Apply to X plates); screenshots only if the layout changes visibly.

**Checks:** affected tests (`vitest related`), `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`; the e2e spec covering the project edit page.

**Done when:** every press of Apply to X plates shows a message in one of the cases above, counting plates and spool slots correctly; wiki updated; checks passing.
**Prompt:**
```
Do Step 8 of the 6.6.0 plan in PLAN.md.
```

## Release

### [ ] Release 6.6.0 - Docs, push & stable release (unnumbered)
**Claude:** Haiku · Low · **Local:** off
**Scope:** Release checklist per CONTRIBUTING.md: CHANGELOG (all changes since 6.5.0), version `6.6.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.6.0` on `main`. Check the run, the release and the wiki.

**Done when:** `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
**Prompt:**
```
Do the 6.6.0 release step of PLAN.md. Only document what changed since the last 6.6.0 pre-release.
Then fast-forward main to dev, push, push the v6.6.0 tag and confirm the release.
```

---

## Backlog mapping
| Backlog item | Plan · Step |
|---|---|
| mobile: project page overflows right, bottom menu not pinned | 4.1 · 1 |
| footer: year, version + channel, AZSeashell, GitHub | 4.1 · 2 |
| success alerts: call to action is the module | 4.1 · 3 |
| documentation: project folder structure, several roots | 4.1 · 4 |
| db connection: external DB servers | 4.1 · 4 (dropped, ADR-0010) |
| project folder: add a folder to a project that has none | 4.1 · 5 |
| integrations page: clearer design, same functionality | 4.1 · 6, 7 |
| launcher, auto run, complete installer | 4.1 · 9-15 |
| tailwind canonical classes, autostart 404 in dev log | 4.1.1 · 1 |
| settings server: restart/stop on top, labels, network hint, start at login in General, data dir as text | 4.1.1 · 2 |
| restart: "restarting" modal, redirect to new port | 4.1.1 · 3 |
| browser opens on login autostart; installer start opens no browser; starting loader | 4.1.1 · 4 |
| update available alert: call to action | 4.1.1 · 5 |
| project page: hide empty files / prints / 3D cards | 4.1.1 · 6 |
| mobile branding header | 4.1.1 · 7 |
| delete client | 4.1.1 · 8 |
| alerts list: only the alert's own actions | 4.1.1 · 9 |
| add printer: model and brand in modals | 4.1.1 · 10 |
| integrations: what to sync, how to sync | 4.1.1 · 11 |
| sync scheduler: choose the run time | 4.1.1 · 12 |
| users module: authentication, roles, permissions | 4.2 · 1-5 |
| role banner always shown for editor and viewer | 4.2 · 7 |
| settings: global branding admin-only; server, backup, logs, about admin-only | 4.2 · 8 |
| alerts per user; viewer read/snooze/dismiss, editor call-to-actions | 4.2 · 9 |
| integrations: allow editor to sync / review and import, per task | 4.2 · 10 |
| storage integration: SMB, cloud | Backlog · Ideas / modules (Network storage) |
| bundled slicer for headless servers (download from the app) | 4.2 · 12-15 |
| hub: server installer anywhere, hub features switched on in Settings | 5.0 · 2 |
| hub: Hub management section next to Integrations | 5.0 · 3 |
| hub: small client connector with its own installer | 5.0 · 4 |
| hub: files scattered on workstations, NAS, file server (indexed, sliced on the hub) | 5.0 · 6, 7 |
| hub: others see all projects, edit, download only, or only their own | 5.0 · 8 |
| hub: central file server, a folder on each workstation, delete goes to the server's trash | 5.0 · 10, 11 |
| hub: full local copy or files on demand | 5.0 · 11, 12 (per project, not placeholder files; ADR-0014) |
| hub: prevent editing a file being edited on another client (setting) | 5.0 · 14 |
| hub: version history, download older versions (setting, keep N) | 5.0 · 15 |
| hub: slice on the clients when the server can't | 5.0 · 17, 18 |
| hub: print from the app | later |
| connector: several roots; hub sees and adds only those; no removing a root in use | 5.0 · 12b |
| accent color selector keeps showing teal | 5.1 · 1 |
| projects settings more organized | 5.1 · 2 |
| quote: preselect the project's print setup | already works (dropped) |
| roles section: table, edit page, permissions, project rights, preset alerts | 5.1 · 3-5, 7 |
| users section as a table, user edit page, per-user permissions and project rights over the role | 5.1 · 3-5 |
| alerts move to roles and users, no global switch per kind; shared resolve for action alerts | 5.1 · 7 (thresholds stay global) |
| alerts delivered per user (email, ntfy) | 5.1 · 8 |
| users edit their own alerts | 5.1 · 9 |
| shared slicer presets: workstations → hub → workers and desktops, one source of truth | 5.1 · 11-15 |
| stats filament table: material cost, not total | 5.2 · 1 |
| integration sync errors clear when a sync works again | 5.2 · 2 |
| show the connector's user on the connector and the hub | 5.2 · 3 |
| change the connector's user from the connector page | 5.2 · 4 (with a code from the hub) |
| import: change project folders, bulk action in review | 5.2 · 5 |
| bulk change of the projects' root folder | 5.2 · 6 |
| complete DB import: change project folders | 5.2 · 7 (after the restart) |
| bulk delete and archive, manage permission | 5.2 · 9-13 |
| live status: progress, temps, AMS state, auto print-event capture | 6.0 · 2, 3 (camera snapshot later) |
| Spoolman: sync spools two-way | 6.0 · 12 |
| other systems: Klipper/Moonraker, Prusa, OctoPrint, Bambu LAN | 6.0 · 8-11 (Creality stock, Elegoo SDCP in 6.x) |
| automatic prints and spool usage without Bambu Cloud | 6.0 · 2-6, 14 |
| hub management, connector and integrations: sources per data type, machine settings on the hub | 5.5 · 1, 5-17 |
| profiles or presets: one name | 5.5 · 2 |
| catalog and a new presets module, sidebar order | 5.5 · 4 |
| bambu cloud: several accounts, email, name and photo | 5.5 · 5 |
| slicers: one install per machine, use as slicer | 5.5 · 8, 9 |
| projects: sources, folders shared from a machine, picks per machine with users and roles | 5.5 · 14-17 |
| users and roles can be switched off (single user) | 5.6 · 5 |
| users and roles on their own page | 5.6 · 4 |
| logo: favicon, app, installers, README | 5.6 · 6 |
| project page: total print time in production cost | 6.1 · 1 |
| projects: Scan folders next to Add project | 6.1 · 2 |
| printers table: sort and filter by Monitoring | 6.1 · 3 |
| pairing code: copy button | 6.1 · 4 |
| Sync button on Printers, Filament, Prints, Catalog (auto sources) | 6.1 · 5, 6 |
| catalog: Sync all next to settings | 6.1 · 5, 6 |
| integrations: collapsible cards | 6.1 · 8 |
| integrations: Add another source (Spoolman), Add another printer (network printers) | 6.1 · 8 (Spoolman hidden while one exists) |
| integrations: hide Orca, Bambu Studio, Bambu Cloud cards until set up | 6.1 · 9 |
| integrations: remove a whole integration | 6.1 · 10 |
| machine page: links to new integration or to its card | 6.1 · 9, 11 |
| machine page: system info (CPU, memory, IP, disk) | 6.1 · 12 (also this server) |
| branding: show app name in sidebar, horizontal logo | 6.1 · 13 |
| branding: sign-in and connector pages follow the sidebar logo | 6.1 · 13b |
| printer page: confusing "No source reads this printer" on a Bambu Cloud printer | 6.1 · 3b |
| integrations: printer name only for a new printer, not editable after | 6.1 · 10b |
| bambu cloud: sign in inside Add and Edit, no "Sign in again" button | 6.1 · 10c |
| settings: hub, integrations, users, roles, catalog, import/export, logs as tabs; out of the sidebar | 6.1 · 15 |
| logs settings in the Logs tab | 6.1 · 16 |
| slicer card: make default slicer and default install in the menus, no "Server's slicer" block | 6.1 · 17 |
| sources pages: one table, a row per source (printers, prints, filament) | 6.1 · 18 |
| printer integrations as prints sources: switch print recording off per printer | 6.1 · 19 |
| collapsible cards: same header as integrations everywhere | 6.1 · 20 |
| connector outdated email right after an update | 6.1 · 21 (update at once + grace period) |
| no update alert after a manual check | 6.1 · 22 |
| catalog: out of Settings, into the sidebar under Filament (one page, not split) | 6.1 · 23 |
| printers: Accessories tab | 6.1 · 24 |
| printers: Maintenance as a tab | 6.1 · 25 |
| wiki: full guide for install, deploy and every page | Wiki · 1-27 |
| help link on every page, opening the wiki | 6.2 · 1-3 |
| LAN print tracked with 0 g filament | 6.3 · 8h |
| pairing code: Copy doesn't copy; Copy in the headless window | 6.4 · 1 |
| integrations: LAN printer card titled with the printer's name | 6.4 · 2 |
| hub machine page: printer name next to the LAN address | 6.4 · 2 |
| footer content centered | 6.4 · 3 |
| screenshots: centered logo, no app name | 6.4 · 3 |
| print setup: can't save once a 3MF in it was renamed or deleted (project 154 on the VPS) | 6.4 · 4 |
| review: Skip a wrong new Bambu Cloud spool for good | 6.4 · 6 |
| review: a LAN-tracked print in a Bambu Cloud ranged review | 6.4 · 7 |
| right to load spools into printers | 6.4 · 9 |
| spools: default filament preset | 6.4 · 10 |
| spools: sync the AMS of a Bambu printer | 6.4 · 11 |
| AMS humidity | 6.4 · 12 |
| serials of printers and AMS; new accessory with install date | 6.4 · 13 |
| print alerts per LAN printer: finished, failed, cancelled | 6.4 · 14 |
| accounting switch, Accounting settings tab, taxes | 6.4 · 16 |
| printer and accessory lifetime in their own settings | 6.4 · 17 |
| branding: app and company (name, logo, address, contact, NIF) | 6.4 · 18 |
| emails tab: SMTP, templates with variables and preview | 6.4 · 19 |
| quote: several projects | 6.4 · 20 |
| quote: taxes on production and labour | 6.4 · 21 |
| quote: PDF document | 6.4 · 22 |
| document templates: type, A4 or Letter, preview | 6.4 · 22a |
| quote: send by email, change or edit template, several recipients, sent on | 6.4 · 23 |
| quote: save stays on the quote | already works (Step 20 keeps it) |
| print setup and quote: plate title, thumbnail, duration and grams at full width | 6.4 · 23b |
| print setup: slot color dot too small | 6.4 · 23b |
| print setup and quote: files and plates as folding cards | 6.4 · 23b |
| print setup: a click anywhere on a file or plate unticks it; a file's checkbox ticks all plates | 6.4 · 23b |
| print setup: spool selection for all plates (auto match by color, specific spool, clear) | 6.4 · 23c |
| quote and print setup: production cost options (printer and accessory wear with hours, maintenance, energy), for all plates and per plate | 6.4 · 23d |
| settings: "Hub management" → "Hub"; users and roles in one tab | 6.5 · 1 |
| settings: Documents tab with the document templates as a table page; email templates as a table | 6.5 · 2 |
| emails: sender name of the user's choice, default in the email settings, override per template | 6.5 · 3 |
| email templates: default To, Cc and Bcc, changed in the Send quote window | 6.5 · 4 |
| document templates: sections the user adds and orders, layouts (EU, US envelope, blank) with a fixed window | 6.5 · 5, 8, 10 |
| document templates: lines table with any value of the quote, own tables, totals | 6.5 · 6, 9 |
| document and email templates: rich-text editor with variables and a live preview | 6.5 · 7, 8, 11 |
| AMS drying from Bambu LAN: time left and temperature | 6.5 · 12 |
| new AMS spools come from Bambu Cloud grey (#808080) and show as changed on every review | 6.5 · 12c |
| a spool swapped in the AMS: clear the slot's old spool, ask when no match, alert for unmatched new spools | 6.5 · 12d |
| Don't track in a print's spool review: the print keeps a line with no spool | 6.5 · 12e |

---

# Open real-world tests

Tests that need hardware or a place the author's PC doesn't have, and that no step has done yet. The code and the automated tests for each are finished; what is missing is the hands-on result. **Nothing here blocks a tag.** Each pre-release's CHANGELOG lists what was **not tested on real hardware** (the pattern of 5.4.0 and 6.0.0-alpha.2), taken from the unchecked boxes below, and a stable release states the same until they are done.

How to use this section:
- Do one test at a time. Each says what to have ready, the steps, what a pass looks like, and exactly what to write down and where.
- When a test is done, tick its box here, write the result in the place it names (ADR amendment, wiki page, CHANGELOG line), and commit as `docs(test): R<n> ...`. A failure becomes a fix or a new step; a limit users can hit gets a fix or a plan step, not a docs workaround.
- To have Claude guide a run: `Run test R<n> from "Open real-world tests" in PLAN.md. Guide me through each step, then write down the result.`
- Don't point a test at anything that holds real data: use a throwaway Spoolman, a throwaway hub or a copy of the database, and never press **Delete** on a real project.

| | Test | Needs | Status |
|---|---|---|---|
| [ ] | **R1** The Bambu A1 through a container connector | A Linux machine with Docker on the printer's LAN, the A1 | Open (6.3.0 Step 6) |
| [ ] | **R2** The A1 in LAN Only mode, a print started over LAN | The A1 | Open (6.0.0 Step 9) |
| [ ] | **R3** Printers of other brands: Prusa, OctoPrint, Klipper, and a real Spoolman | A tester's printers | Open (6.0.0) |
| [ ] | **R4** The connector and the app on a real ARM64 machine | A Raspberry Pi 4 or 5 (64-bit OS), or another ARM64 Linux | Open (6.3.0 Step 3) |
| [ ] | **R5** A NAS or server with Docker: files on real shares | A NAS (Synology, QNAP, Asustor) or a Linux server with Docker | Open (6.3.0 Steps 4, 5) |
| [ ] | **R6** Windows Server headless: a real reboot, and a share on another machine | A Windows Server or a Windows PC, a NAS with an SMB share | Open (6.3.0 Steps 3b, 5b) |
| [ ] | **R7** Images: a managed slicer as the `PUID` user, and the bridge variant | An x64 Linux machine with Docker | Open (6.3.0 Step 4) |
| [ ] | **R8** Older "not tested on real hardware" items | Two PCs, a VPS | Confirm, then strike or run (5.x) |
| [ ] | **R9** Uninstall… and Undo restore on macOS and Linux | A Mac, a Linux desktop | Open (6.3.0 Step 8f) |
| [ ] | **R10** Grams of a Bambu LAN print: the job file, then the Cloud twin | The A1, a Bambu LAN source (here or on a connector) and a Bambu Cloud source | Open (6.3.0 Step 8h) |
| [ ] | **R11** Grams of a Bambu LAN print that ended while the app restarted | The A1 and a Bambu LAN source (here or on a connector) | Open (6.4.0 Step 15b) |
| [ ] | **R12** A Bambu printer at its connection limit | The A1, a hub and a connector on its network | Open (6.4.0 Step 15c) |
| [ ] | **R13** A Bambu LAN print that ended while the app was down, with the next one running | The A1 and a Bambu LAN source (here or on a connector) | Open (6.4.0 Step 15d) |
| [ ] | **R14** The filament preset an AMS slot reports, for a spool without a tag | The A1 with its AMS, Bambu Studio, two spools without a tag | Open (6.5.0 Step 12f) |
| [ ] | **R15** Envelope windows on paper, and a real spool swap in the AMS | A printer, EU DL and US #10 window envelopes, the A1 with its AMS, a new Bambu spool, a Bambu Cloud source | Open (6.5.0 Step 13) |

The Phase 67b and Hub scenarios of 6.3.0 Step 9 (backups before migrations, restore on a new install, **Uninstall…**, the first admin from another device, the hub moved to a new address, a connector replaced or removed) stay in Step 9: they depend on steps not built yet, and Step 9 lists them. Two additions to Step 9 from this section: the first-admin check in Docker (R5, step 9) and the `PUID` check on a real NAS (R5).

## R1 - The Bambu A1 through a container connector
**Why open:** 6.3.0 Step 6 couldn't be run next to the printer. The code asks for the printer's IP when its announcement isn't heard; what isn't measured is which way the A1 announces and what a container hears.

**Have ready**
- A Linux machine **with Docker and Compose v2, on the same LAN and subnet as the A1**: a Raspberry Pi, a NAS with SSH, a mini PC. Not Docker Desktop on Windows or macOS: its "host" network is a virtual machine, not your LAN, so it hears nothing.
- A hub that machine can reach by URL (`http://hub:4300`), and an admin account on it.
- The A1 switched on, on the same Wi-Fi/LAN: its **IP**, **serial number** and **access code** (on its screen: Settings → LAN Only Mode on the A1). LAN Only mode itself isn't needed here (R2 covers it).
- The connector image. After `v6.3.0-alpha.1` is tagged: `ghcr.io/emanuelmoniz/3d-maker-suite-connector:dev`. Before that: on any machine with Docker and the repo, `docker build --target connector -t 3dms-connector .`, and use that name as `image:` in the compose file.
- `docker-compose.connector.yml` from the repo, copied to the machine. Fill in `CONNECTOR_HUB_URL` and `CONNECTOR_PAIRING_CODE`, and set `CONNECTOR_NAME: test-a1`. Optional `PUID` and `PGID` (`id` over SSH).
- A pairing code: **Hub management → Pair a device** (until Step 7 it is a 10-minute code: start the container within 10 minutes). The `POST /api/hub/pairing-codes` call with `kind: "headless"` makes a 24-hour one.
- One short test print (a small cube) and a moment to press **Sync** or **Test**.

**Step 1 - what the A1 sends (no connector yet).** Save this as `listen.mjs` on the Docker machine:
```js
import { createSocket } from "node:dgram";
import { networkInterfaces } from "node:os";
const mode = process.argv[2]; // "plain": broadcast only. "multicast": also joins 239.255.255.250
let got = 0;
for (const port of [2021, 1990]) {
  const s = createSocket({ type: "udp4", reuseAddr: true });
  s.on("message", (b, r) => {
    got++;
    if (b.toString().includes("bambulab")) console.log(mode, port, "NOTIFY from", r.address);
  });
  s.bind(port, () => {
    if (mode === "multicast")
      for (const i of Object.values(networkInterfaces()).flat())
        if (i && i.family === "IPv4" && !i.internal)
          try { s.addMembership("239.255.255.250", i.address); } catch {}
  });
}
setTimeout(() => { console.log(mode, "packets:", got); process.exit(0); }, 30_000);
```
Run each mode on the host network, 30 seconds each:
```
docker run --rm --network host -v "$PWD/listen.mjs:/listen.mjs:ro" node:22-trixie-slim node /listen.mjs plain
docker run --rm --network host -v "$PWD/listen.mjs:/listen.mjs:ro" node:22-trixie-slim node /listen.mjs multicast
```
- `plain` prints a NOTIFY from the A1's IP: the A1 **broadcasts** (a bridge with 2021 and 1990 published will hear it).
- Only `multicast` prints it: the A1 **multicasts** (only host or macvlan hears it).
- Neither: the printer isn't on this subnet, a switch or access point blocks multicast, or the A1 is asleep. Fix that first; a result of "nothing" says nothing about the code.

**Step 2 - host networking, serial only.** Compose as shipped (`network_mode: host`), then `docker compose -f docker-compose.connector.yml up -d` and `logs -f connector`. The log says it paired. In the hub: **Hub management** shows `test-a1` online. Open **Hub management → test-a1**, turn **Reach printers** on. **Integrations → Add integration → Bambu Lab printer (LAN)**: leave **Printer IP** empty, give the **Serial number** and **Access code**, **Reached from** `test-a1`, **Test**. Pass: it finds the printer ("Connection works. Found …"). Save. The printer's page shows it **Idle** and its AMS slots, within about 15 seconds.

**Step 3 - host networking, IP only.** Edit the source: serial empty, **Printer IP** filled in. **Test** passes and Save keeps the printer's serial.

**Step 4 - a print.** Start the small print (from Bambu Studio, Handy or the screen). Pass: the printer's page shows state, progress and the temperatures, and when it ends **Prints** has one print with grams from the job's 3MF, the plate and the slots. Cancel a second print: it is recorded as failed or cancelled with the estimate the app uses, never as a success.

**Step 5 - bridge, typed address.** In the compose file remove `network_mode: host` (a hub on this same machine is then reached at its LAN address). `up -d`, wait until `test-a1` is online. Source with the **Printer IP**: **Test** passes, status and a print work as in 2 and 4.

**Step 6 - bridge, serial only.** The same source with **Printer IP** empty: **Test** says **The printer's announcement wasn't heard… Enter the printer's IP address.** (not "The vendor service can't be reached"), and so does **Save**. The text is the code's own answer, so this is a pass when it shows.

**Step 7 - bridge with the ports published.** Add under `ports:` `"2021:2021/udp"` and `"1990:1990/udp"`, `up -d`, **Test** the serial-only source again. Expected from step 1: passes if the A1 broadcasts, says "wasn't heard" if it multicasts.

**Write down**
- ADR-0024, "Printers from a container": replace "**The A1's announce destination: not measured yet**" with the step 1 result (date, firmware version of the A1, broadcast or multicast, and the machine and network). Correct the Bambu LAN serial-only row of the table if the bridge-with-ports result differs from "doesn't". If the A1 broadcasts, say that a bridge with 2021 and 1990 published works for it and the compose example's bridge variant gets the two `ports:` lines (and a note that they must be free on the host).
- `wiki/Bambu-LAN.md` and `wiki/Connector-Setup.md`: the same one sentence, no more.
- CHANGELOG (the next pre-release): "Bambu A1 through a container tested: host, bridge, bridge with ports" or what failed.
- Anything that failed in steps 2 to 7 is a bug: fix it or add a step.

**Pass when** steps 2 to 6 behave as written and step 1 and 7 are written down. Tick R1.

## R2 - The A1 in LAN Only mode, and a print started over LAN
**Why open:** 6.0.0 Step 9 asked for it and the user skipped the hands-on; the 6.0.0-alpha.2 notes say it is "still to try on a real printer". **First check** whether 6.0.0 Step 19 ("one printer per adapter") already covered it: if the result was written down somewhere, tick this and stop.

**Have ready:** the A1, Bambu Studio on a PC on the same LAN, the app with a Bambu LAN source for the A1 (by IP) as in R1 step 3 (it can be on the hub's own network, no container needed), a small print file.

**Steps**
1. With the source working and the printer on the cloud, note what the printer's page shows (state, slots).
2. On the A1: Settings → LAN Only Mode → on. The printer leaves the cloud. In Bambu Studio, add the printer by its IP and access code (device tab → LAN mode).
3. Within about 30 seconds the source reconnects. Pass: the printer's page shows **Idle** again and the same AMS slots; the access code is the same, or the source says **Sign-in required** if the printer made a new one (then fix the code in **Edit**: that is the documented behaviour).
4. Send the small print **over LAN** from Bambu Studio and let it finish. Pass: one print is recorded, its grams come from the job's 3MF (read over FTPS from the printer), the slots map to the right spools.
5. Send a second print and cancel it. Pass: recorded as cancelled or failed, not a success.
6. A printer that has both Bambu Cloud and Bambu LAN: turn LAN Only mode off, let the cloud come back, print once. Pass: **one** print, not two (the cloud's task id dedupes).
7. Turn LAN Only mode on or off as you want it left, and say which.

**Write down:** `wiki/Bambu-LAN.md` (a "LAN Only mode" line under Limits and tips, or what failed), the 6.0.0 notes in ADR-0015 ("A1, hands-on"), the next CHANGELOG.

## R3 - Printers of other brands, and a real Spoolman
**Why open:** only the Bambu A1 exists on the author's LAN. Moonraker and OctoPrint were checked against simulators (`virtual-klipper-printer`, OctoPrint's virtual printer), PrusaLink against published payloads, and Spoolman against a throwaway container. This needs someone who owns the hardware; the README support matrix keeps saying **not tested on a real printer** until then.

**Per adapter, with a real printer** (or a real Spoolman someone agrees to let you point a second, read-only test at; use a copy of its data):
1. Add the source with the printer's address (Moonraker: the address and the API key only if it asks; OctoPrint: the API key from Settings → API; PrusaLink: user and password, or the API key; Spoolman: the address, with its port).
2. **Test** passes and names the printer. Save; the printer is made, with its model.
3. The Printers list shows **Monitoring**: idle, then printing with its percent during a print (progress, time left, temperatures and the tool/slot state).
4. A full print is recorded once, with grams from the file's totals (Moonraker and PrusaLink: from the job file; OctoPrint: from its job info). A **cancelled** print is recorded as cancelled with grams estimated from what was really extruded where the printer reports it. A failed print is failed.
5. Restart the app (or the connector) during a print: the print is still recorded once, when it ends.
6. Unplug or power off the printer during a print: **Printer offline** after the monitoring timeout, and the print is closed when it comes back or after the documented time.
7. Through a connector: the same source on a machine on that LAN (**Reached from**); take the hub off the network during a print and put it back: the print arrives once.
8. Spoolman: spools imported through **Filament to review**; a print's usage written back **once**; the used weight in Spoolman matches the print.

**Write down:** one row per adapter in README's support matrix (move it from "not tested" to "tested on <model>, firmware <version>, <date>"), `wiki/<adapter>.md` limits, CHANGELOG. Anything wrong is a fix or a step (the PrusaLink MK4, XL and MINI file metadata and the `.bgcode` totals are the likeliest to differ).

## R4 - The connector and the app on a real ARM64 machine
**Why open:** CI built, installed and ran both archives on a native ARM runner (`ubuntu-24.04-arm`): pairing, `install.sh --headless`, a killed program, an update. No real board has run them.

**Have ready:** a Raspberry Pi 4 or 5 with a 64-bit Linux (Raspberry Pi OS 64-bit, Ubuntu), systemd, 2 GB free, SSH, and a hub reachable by URL. Check `uname -m` says `aarch64`.

**Steps**
1. Connector, with a desktop: download `3d-maker-suite-connector-<version>-linux-arm64.tar.gz` of the release (or test build), `./install.sh`, **Pair** on the connector's page (`http://127.0.0.1:4301`). The machine appears online in **Hub management**. (Its architecture and the greyed-out **slice worker** switch come with Step 7; until then, check that the machine page offers no slicer install that could run.)
2. Connector, headless: `./install.sh --headless --hub-url https://hub --pairing-code AB12-CD34 --name "Pi"`. Online in **Hub management**. `sudo reboot`: it comes back **by itself with nobody logged in** (`loginctl show-user $USER -p Linger` says `yes`). `kill -9` its node process: back within about 10 seconds. **Stop connector** on the machine's hub page stays stopped, and `systemctl --user start 3d-maker-suite-connector` starts it again.
3. A project folder on the Pi (a USB disk too): shared in **Settings → Projects**, indexed, a file added on the Pi shows in the hub within a minute, a file uploaded in the hub appears on the Pi owned by the Pi's user.
4. Update: with the hub on a higher version, the connector follows (the ARM archive is picked, no x64 file).
5. The app on the Pi: `3d-maker-suite-<version>-linux-arm64.tar.gz`, `./install.sh`, first admin, the in-app **Check for updates** picks the arm64 asset. **Bambu Studio** and **OrcaSlicer** under **Where** → **This server** are greyed out with the reason, and an install attempt is refused (409 `slicing_unsupported`).
6. A Bambu LAN printer through the Pi's connector (as R1, no container).

**Write down:** README's support matrix (Linux ARM64: connector and app, tested on <board>, <OS>, <date>), `wiki/Install-on-Linux.md` (anything the Pi needed that the page doesn't say: linger, a missing package), ADR-0024 (a line under "ARM builds"), CHANGELOG.

## R5 - A NAS or server with Docker: files on real shares
**Why open:** CI covers a bind mount and a loopback share; real SMB and NFS shares, a remount and a real NAS UI were left for this test (6.3.0 Steps 4 and 5; the POSIX remount test and `mountOf` on `cifs`, `nfs` aren't run on a real share anywhere).

**Have ready:** a NAS with Docker or Container Manager (Synology, QNAP, Asustor) or a Linux server with Docker, a hub, a folder of real project files (copy, not the only copy), a second computer on the same network, and for the share cases a second machine that exports an SMB or NFS share (the NAS itself can be the machine that mounts a share from another NAS).

**Steps**
1. Install the connector container (`docker-compose.connector.yml`, or the NAS's container UI with the same variables). Host networking on, `PUID` and `PGID` set to the NAS user that owns the files (the NAS user page, or `id` over SSH). It pairs and shows online in **Hub management**.
2. **The NAS's own folder.** Mount it with `bind-propagation: rslave` at `/projects/files`, share it in **Settings → Projects** (same path). Pass: the projects are indexed with their layout; from the other computer, add a file through the NAS's own SMB share: it appears in the hub within a minute (change events); the folder's row **doesn't** say **Rescanned only**.
3. **File owner.** Upload a file and make a folder from the hub's file browser: both are owned by the `PUID`/`PGID` user on the NAS (`ls -ln`), and a file deleted from the hub goes to the trash folder, not away.
4. **Read-only.** Remount with `read_only: true`: the root says **Read-only**, upload and delete answer "This folder is read-only" (403 `path_read_only`), not a silent failure.
5. **A real SMB or NFS share mounted on the NAS** (the NAS's own mount feature, or `mount -t cifs`/`nfs` on a server) and shared into the container with `rslave`. Pass: indexed; the root says **Rescanned only**; a file added **through the mount** shows within a minute; a file added **on the share's own server** shows at the next scheduled rescan (**Rescan** in the folder page shows it at once), and no error appears meanwhile.
6. **A share that drops and returns.** Unmount the share on the NAS while the container runs: the root shows **missing**, the others keep working. Mount it again (no container restart with `rslave`; with a NAS UI that can't set `rslave`: restart the container): the projects come back at the next rescan **and a file added afterwards shows by change event or rescan**, not never.
7. **An update.** `docker compose pull` and `up -d` with a newer image: the pairing stays, no re-pairing, the version rises, and the machine page's **Outdated** note (with the command) shows while the hub is ahead.
8. **The first admin of a fresh app container from another device** (needs Step 1b built): start the app image on the NAS with no data; from a PC, open `http://nas:4300`, enter the setup token from `docker logs`. Pass: no `APP_ALLOWED_HOSTS` needed. Also open `http://localhost:4300` **on the NAS itself** (the host, through Docker's port mapping): measure whether the token is asked for (Step 1b's open question about `172.17.0.1`) and write it down.
9. **macOS** (if available): a connector on a Mac with an SMB mount: the root isn't labelled **Rescanned only** (share detection isn't done on macOS, ADR-0024 Step 5): note that the hourly rescan still finds changes.

**Write down:** ADR-0024 (a line under "Folders on shares" with the NAS model, mount type and what each of 2 to 6 showed; if a change event arrives from a real share where the ADR says none, correct it), `wiki/Docker.md` and `wiki/Connector-Setup.md` (what that NAS's UI needed: where its container settings hide host networking, `rslave` and `PUID`), CHANGELOG. A failed 6 is a bug: the share dropping must not need a restart.

## R6 - Windows Server headless: a real reboot, a share on another machine
**Why open:** CI (`headless-windows` on `windows-2025`) ran the silent install, a kill, **Stop connector**, an update, a named account and a share on `\\localhost\ci`. A hosted runner can't reboot or reach a second machine (ADR-0024 S8, S9).

**Have ready:** Windows Server 2019/2022/2025 (Server Core or with a desktop) or a Windows 10/11 PC, an administrator, the connector installer (`3d-maker-suite-connector-<version>-windows-x64-setup.exe`), a hub, and a NAS or Windows machine with an SMB share (`\\nas\3d`) and a user that can write to it. For the domain case: an Active Directory account and, if you have one, a gMSA.

**Steps**
1. Silent install as an administrator, from an elevated prompt: `.\3d-maker-suite-connector-<version>-windows-x64-setup.exe /VERYSILENT /SUPPRESSMSGBOXES /ALLUSERS /HEADLESS /HUBURL=https://hub /PAIRINGCODE=AB12-CD34 /NAME=win-srv` (no `/ACCOUNT`: the S4U task). It exits 0; **Hub management** shows `win-srv` online, `headless`.
2. **Reboot** with nobody signed in. Pass: after the boot, with no one logged on (check the hub, not the machine), it's online again within about 2 minutes.
3. Kill the connector's `node.exe`: back within about 10 seconds. **Stop connector** on the hub's machine page: stays stopped; `Start-ScheduledTask "3D Maker Suite Connector"` starts it.
4. An update to a newer hub: it downloads and restarts by itself (the launcher's exit 75), still online and still paired, no second device.
5. **A share on another machine, as the S4U account.** Share `\\nas\3d` into **Settings → Projects**. Expected: **not reached** (an S4U task has no network credentials). The machine page says so in words; if it fails with a raw error, that is a bug.
6. **A named account** (Step 5b): run setup again with `/ACCOUNT=DOMAIN\svc-3dms /PASSWORDFILE=C:\secure\pw.txt` (the file deleted afterwards), or the installer's hub page **Run as** and **Its password**. Pass: no password in a command line or a log; the task runs as that account; the machine stays the same device (no new pairing); `\\nas\3d` is indexed, labelled as a share, a file added on the NAS shows at the rescan, one made from the hub appears on the NAS.
7. **A password change** on the account: the connector goes offline in the hub (the documented limit), and setup run again with the new password brings it back.
8. **Domain account and gMSA**: the domain account works as in 6; a gMSA is **refused** with the documented message (it isn't supported).
9. The uninstaller removes the task and the files and takes the batch logon right back (`secedit /export` shows it gone for the account).

**Write down:** ADR-0024 (an amendment line with the Windows version, the account type and what 2, 5, 6 and 8 showed), `wiki/Connector-Setup.md` (Windows Server: network shares; correct anything the real share needed, for example an extra firewall or SMB signing setting), CHANGELOG.

## R7 - Images: a managed slicer as the `PUID` user, and the bridge variant
**Why open:** `scripts/image-test.sh` can't download a slicer (about 500 MB) in CI, and the connector compose example's commented bridge variant was never started. (x64 only: no slicing on ARM.)

**Have ready:** an x64 Linux machine with Docker, 3 GB free, internet.

**Steps**
1. Start the app image with `PUID=1234 PGID=1234`, a volume on `/data`, `docker compose up -d`; create the first admin; **Integrations → Add integration → OrcaSlicer → Where: This server → Download**. It downloads into `/data/slicers`, passes its smoke test, and **Use as slicer** works. `docker compose exec app ls -ln /data/slicers` shows owner 1234.
2. Slice a small project's plate with it (**Slice** on a project page). Pass: a result with the print time and grams, files written owned by 1234.
3. Do the same with the `-slicer` image where the Bambu Studio AppImage needs it, if that is how you run it.
4. Bridge variant of the connector compose (as R1 step 5, with a **typed** printer address of any Moonraker/OctoPrint/Bambu printer you have, or the A1): works. Note in the compose comments only what you measured.

**Write down:** ADR-0024 Step 4 "Not tested here" (strike what ran), `wiki/Docker.md` if a mount or permission needed saying, CHANGELOG.

## R8 - Older "not tested on real hardware" items
**Why here:** the CHANGELOG still lists them for 5.2 to 5.5 pre-releases. Later real-test steps (5.5.0 Step 13, 5.5.0 Step 18, 5.6.0 Step 16) may have covered some. **First**, for each line, search PLAN.md and the later real-test notes; if it was done, tick it and write where. Run only what is left.

- [ ] Two PCs on different accounts and on one account: owner and other-user deletes, the held delete; a synced preset reaching a worker and an **Install** device; switching the catalog source between two devices (5.4.0 alpha.2 to alpha.4).
- [ ] A plate on a second printer (5.4.0-alpha.4: one printer in the test data).
- [ ] Upgrading a real 5.4.0 database with data (5.5.0-alpha.2). The 6.x line has since been upgraded on real data several times; a "yes" is enough.
- [ ] The two-machine scenarios of 5.5.0-alpha.2: **Use as slicer**, changing the hub's slicer, an offline machine, preset **Receive** and **Share**, **Restart** and **Stop** from the hub, a user with one machine switch.
- [ ] Two Bambu Cloud accounts with their own photo and Sources (5.5.0-alpha.2).
- [ ] The VPS with two workstations: sharing a folder from one and adding it as a project folder, picking `root1` and `root2/project2` for the other with a user at **Read** and one at **Edit**; the connector's real icon or launcher on a paired and an unpaired machine, and with the hub stopped; upgrading a copy with machines in `all` mode (5.5.0-alpha.3).
- [ ] The machine page and **Unlink folders** on the real VPS (5.5.0).
- [ ] Humidity and temperature of a first AMS (a level, no percent) and of an AMS HT (6.4.0 Step 12: no such hardware here).

**Write down:** one line per item in the CHANGELOG's next entry ("Tested by hand: …") or move it to "Not tested" for good with the reason.

## R9 - Uninstall… and Undo restore on macOS and Linux
**Why here:** Step 8f's removal runs `install.sh --uninstall` from the app; CI covers the script, not the app starting it from a real desktop install. Use an install with nothing you need in it, or download a backup first.

**Have ready:** the 6.3.0 installer (`.dmg` on macOS, the Linux archive and its `./install.sh`). Install from it, not by an in-app update, so the install folder holds `install.sh`.

- [ ] **Keep the data.** Install, open the app, create an account, turn on **Start at login** (**Settings → General**). In **Settings → About & updates**, **Uninstall…**: the dialog offers **Download a backup** (a `.zip` downloads) and an unticked **Also delete my data**. Click **Uninstall**: the page says the app is being removed. Pass: no app process left (`pgrep -f launcher.mjs` prints nothing); gone: Linux `~/.local/share/3d-maker-suite/install`, `~/.local/share/applications/3d-maker-suite.desktop`, `~/.config/autostart/3d-maker-suite.desktop`; macOS **3D Maker Suite** in Applications, `~/Library/Application Support/3d-maker-suite/install`, `~/Library/LaunchAgents/com.3dmakersuite.login.plist` (`launchctl list | grep 3dmakersuite` prints nothing). The data folder is still there with `app.sqlite`. Sign out and in again: nothing starts.
- [ ] **Delete the data.** Install again: the old data and account are back. **Uninstall…** with **Also delete my data** ticked. Pass: as above, and the whole data folder (`~/.local/share/3d-maker-suite`, or `~/Library/Application Support/3d-maker-suite`) is gone. A project folder you added is untouched.
- [ ] **macOS from another place.** Run the `.app` from Downloads instead of Applications (Gatekeeper may run it from a read-only copy), then **Uninstall…**. Write down whether the `.app` was removed; if not, it is a fix or a plan step.
- [ ] **Undo restore.** Make a backup, change something (add a printer), restore the backup: the printer is gone, and **Backup & export** says the data from before is kept until a date 7 days on. **Undo restore** → **Undo and restart**: the printer is back, and the card offers **Restore it again**.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: Uninstall… and Undo restore on macOS / Linux"), or the failure as a fix or plan step.

## R10 - Grams of a Bambu LAN print: the job file, then the Cloud twin
**Why open:** Step 8h was built and tested on the A1's recorded reports and a read-only look at the printer. A print recorded end to end by the new code wasn't run.

**Have ready:** the A1, a Bambu LAN source on the hub or on a connector, and a Bambu Cloud source for the same printer. Use a short print, 10 minutes or less, sent from Bambu Studio through the cloud.

- [ ] **From the file.** Print it. When it ends, the print's page shows the grams **from the job file**, and the slot is charged or waits by the review level. Pass: `gramsSource` `file`, and no **bambu job file not read** line in the log (the connector's `logs/server.log`, or the hub's Logs).
- [ ] **A large file.** Do the same with a job file of 10 MB or more, for example a big multi-plate project. Pass: the same as above. The read takes about a minute while the printer prints.
- [ ] **From the Cloud twin.** Make the read fail for one print: on the connector or hub, block the printer's port 990 for its IP (a firewall rule) before the print starts, and remove the rule when it ends. Pass: one line **bambu job file not read (unreachable)** in the connector's log, and **job file not read on the connector** in the hub's Logs when the source runs on a connector. The print shows **grams unknown** and waits in Filament to review, also under the **Never** level. Then **Sync now** on the Bambu Cloud source: the slot shows the grams **from the cloud** and is matched again.
- [ ] **#623.** On the VPS hub, run a Bambu Cloud sync with a date range over 2026-11-26. Pass: print #623 shows the grams **from the cloud** and is charged or waits.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: grams of a Bambu LAN print"), and the read times in `packages/adapters/bambu/fixtures/lan/SOURCE.md` if they differ. A failure becomes a fix or a plan step.

## R11 - Grams of a Bambu LAN print that ended while the app restarted
**Why open:** Step 15b was checked on the A1 with the new adapter and a tracker in memory, on a print that had already ended. A hub or connector really stopped during a print and started after it wasn't run.

**Have ready:** the A1, a Bambu LAN source on the hub or on a connector, and a short print, if possible in two colours. Don't run a Bambu Cloud sync until the checks are done.

- [ ] **Ended while down.** Start the print. Once it prints, stop the hub (or the connector that reads it). Start it again after the print has ended and before the next one starts. Pass: the print is recorded as finished with grams **from the job file** on each slot used, and no **bambu job file not read** line.
- [ ] **Not read again.** Restart it once more while the printer still shows that print finished. Pass: no second print, and no new grams or log line for it.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: grams of a Bambu LAN print that ended during a restart"), or the failure as a fix or plan step.

## R12 - A Bambu printer at its connection limit
**Why open:** Step 15c was tested against a local socket that accepts TCP and never answers TLS, as the A1 did in Step 15. It wasn't tried on a printer at its limit.

**Have ready:** the A1, its Bambu LAN source on the hub or a connector, a second machine that reaches it, and enough readers to fill its connections (Bambu Studio, the production connector, the dev hub).

- [ ] **Says so.** On the source's **Edit** page pick the other machine under **Reached from** and press **Test**. Pass: **The printer answered but takes no more connections…** with the line that saving works, not **The vendor service can't be reached**.
- [ ] **Moves.** Press **Save changes**. Pass: it saves, and within a minute the printer is live from the new machine. Move it back the same way.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: a Bambu printer at its connection limit"), what the printer did if it differs in `packages/adapters/bambu/fixtures/lan/SOURCE.md`, or the failure as a fix or plan step.

## R13 - A Bambu LAN print that ended while the app was down, with the next one running
**Why open:** Step 15d was checked on the A1 with the new adapter and a tracker in memory, on a job from days before. A hub or connector really down while one print ended and the next started wasn't run.

**Have ready:** the A1, a Bambu LAN source on the hub or on a connector, and two short prints with different names. Don't run a Bambu Cloud sync until the first two checks are done.

- [ ] **Across two prints.** Start the first print. Once it prints, stop the hub (or the connector that reads it). Let it end, start the second, then start the app again while the second prints. Pass: the first print is recorded about a minute later as **Unknown** with grams **from the job file** (estimated), waiting in Filament to review; a **Print ended unseen** alert; the second is followed and recorded when it ends, with its own grams.
- [ ] **The same file again.** Do the same, but print the same file twice. Pass: the first is **Unknown** with grams from the project's plate or **unknown** grams, never the second's file as its own.
- [ ] **The Cloud twin.** With a Bambu Cloud source of the printer, press **Sync now** on it. Pass: the first print takes the cloud's outcome.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: a Bambu LAN print that ended while the app was down, with the next one running"), or the failure as a fix or plan step.

## R14 - The filament preset an AMS slot reports, for a spool without a tag
**Why open:** Step 12f reads the preset set for each tray (`tray_info_idx`) and matches it to the Catalog's presets. The recorded reports only have Bambu spools (`GFA01`, `GFA19`, read from their tags). The A1 was printing during the step, so a spool without a tag set to a preset by hand wasn't read. Bambu Studio's files say a user preset with no `filament_id` of its own takes its parent's (`Generic PLA Flow Rate Calibrated` → `GFL99`); what the printer reports for it is not seen yet.

**Have ready:** the A1 idle, its Bambu LAN source on the dev hub, Bambu Studio, two spools without a tag of one material and colour, and in the app two spools of that colour, one on **Bambu PLA Basic** (or another system preset) and one on **Generic PLA**, both presets imported from Studio. Never change anything on the printer other than the tray's filament.

- [ ] **What it reports.** Set slot 1 to a system preset (e.g. Generic PLA) and slot 2 to one of your own presets (e.g. Generic PLA Flow Rate Calibrated) in Bambu Studio, then run the read-only check (`get_version`, `pushall`) that prints each tray's `tray_info_idx`. Pass: slot 1 reports `GFL99`, and slot 2 reports its parent's id (`GFL99`), or its own one if the preset file has one.
- [ ] **The right spool loads.** Pass: in the app the spool on Generic PLA loads by itself in slot 1, and the Bambu PLA Basic one doesn't. Set slot 1 to Bambu PLA Basic: the Generic spool leaves and the other one loads.
- [ ] **A user preset.** Pass: slot 2 (your own preset) takes the spool whose preset has the id it reports.

**Write down:** what the printer reported in `packages/adapters/bambu/fixtures/lan/SOURCE.md` (a section "Filament preset per slot (6.5.0 Step 12f)"), ADR-0015's Step 12f amendment's last line, and a line in the CHANGELOG's next entry ("Tested by hand: the filament preset of a tray without a tag"), or the failure as a fix or plan step. If the printer reports an id the preset's file doesn't give, a preset must also accept its parent's id: that is a fix.

## R15 - Envelope windows on paper, and a real spool swap in the AMS
**Why open:** the user skipped the real tests of Step 13. The windows' positions, a swapped, suggested and unmatched spool, and the cloud's colours are covered by tests with a mock printer and recorded answers, not on paper or on the AMS.

**Have ready:** the production or dev hub on 6.5.0, a quote with a client address, both kinds of window envelope, the A1 idle with its Bambu LAN and Bambu Cloud sources, a Bambu spool the app doesn't have yet.

- [ ] **Envelopes.** Print a quote with an EU envelope template and one with a US envelope template at 100 % scale, fold each and put it in its envelope. Pass: the whole address shows in the window.
- [ ] **A new Bambu spool.** Put it in the AMS and sync the cloud source. Pass: it comes in with its colour and loads in its slot. The spools that came in grey have their colours.
- [ ] **A swap.** Pick a spool in a slot, then put another in that slot. Pass: the slot clears and loads or suggests the new one, or an alert names the slot after 2 minutes; a print on it waits in Filament to review and the old spool isn't charged.

**Write down:** a line in the CHANGELOG's next entry ("Tested by hand: window envelopes, and a spool swap in the AMS"), or the failure as a fix or plan step.
