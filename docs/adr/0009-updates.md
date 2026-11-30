# ADR-0009: Updates through a small launcher, git tags and pre-update backups

- Status: Accepted, amended by ADR-0011 (installers and bundle updates), ADR-0024 (the connector in Docker, see below), Plan 6.3.0 Step 8 (a backup before every migration, rollback in Docker, see below) Step 8b (what a backup holds, see below) and Step 8c (refuse a database from a newer version, see below)
- Date: 2026-10-22

## Context
Users install with `git clone` + `pnpm start` (ADR-0001: local, no installer) or with Docker. Updating meant `git pull`, `pnpm install`, `pnpm start`, and remembering to back up first. Friends who don't use git won't do that. The app should say when a release is out and, on a git install, update itself. If an update fails, the app must keep running on the old version, and the user must be able to go back without losing data to a migration (migrations only go forward).

There is no process supervisor. The app runs in a terminal from `pnpm start`, and it can't count on pm2, systemd or a Windows service.

## Decision

### Version and channel
- The version is `version` in the root `package.json`. The server reads it once at start and returns it from `GET /api/health` and `GET /api/updates`. The app shows it in Settings → About & updates and in the sidebar footer.
- Preference `updateChannel`: `stable` (default) or `dev`.
  - **stable**: the newest GitHub release that isn't a pre-release (tags `vX.Y.Z` on `main`).
  - **dev**: the newest release of any kind (tags `vX.Y.Z-alpha.N` on `dev`, plus stable ones).
  - Only a version higher than the running one is offered (semver order, numeric pre-release parts: `alpha.10 > alpha.9`). Switching from dev to stable never offers a downgrade; you stay where you are until stable catches up.

### Checking
- A croner job checks daily at 09:00, and once a minute after start (not at once, so short-lived servers such as tests never call GitHub). Settings has a **Check now** button. A check is one unauthenticated `GET api.github.com/repos/emanuelmoniz/3d-maker-suite/releases?per_page=30`, well under the limit of 60 an hour.
- The release list stays in memory, so changing the channel shows its answer at once. A restart checks again.
- A newer release raises an event alert through `raise()` (ADR-0008):
  - kind `update_available`, module `system`, severity `success` (nothing is wrong), task `update`, entity `release:<tag>`.
  - One alert and one notification (ntfy, email) per version. A check resolves the alerts of other versions; a start resolves those for versions already running.
- A banner shows above every page while the alert is open and not snoozed. It links to Settings, and dismissing it dismisses the alert. Nothing updates on its own: the user clicks **Update**.

### Install type decides what Update does
| Install | Detected by | In Settings |
|---|---|---|
| git | `.git` exists at the repo root and the server was started by the launcher (`APP_LAUNCHER=1`) | Update button |
| docker | `APP_INSTALL=docker`, set in the Dockerfile | `docker compose pull` + `docker compose up -d` |
| other (a zip, or the server started without the launcher) | neither of the above | the git commands to run by hand |
| dev (`pnpm dev`) | `npm_lifecycle_event=dev` | the git commands to run by hand |

The connector's image follows the same rule (amended 2026-11-20, Plan 6.3.0 Step 1, ADR-0024). Its `APP_INSTALL=docker` means no self-update. The connector reports that install kind to its hub, and the hub's **Outdated** shows `docker compose pull` + `docker compose up -d` for it. Both images start their program with `node`, not `pnpm`, and run it as `PUID`/`PGID` when set (Plan 6.3.0 Step 4, ADR-0024).

### Restart: a built-in launcher instead of a supervisor
- `pnpm start` runs `node scripts/start.mjs`: Node stdlib only, no workspace imports, so it works from whatever version is checked out.
- It builds the web app (as `pnpm start` always did), then runs the server as a direct child, `node --import tsx src/main.ts` in `apps/server`, with the terminal's stdio and `APP_LAUNCHER=1`. Extra arguments (`--port`) pass through.
- The server asks for a restart by exiting with code **75**. The launcher applies a pending update or rollback, if there is one, and starts the server again. Any other exit code ends the launcher with that code. Ctrl+C reaches the server through the terminal; the launcher waits for it to exit.
- Settings → Network's restart uses the same exit 75 under the launcher. Without it, the old detached self-respawn remains. Docker relies on `restart: unless-stopped`.
- The code is swapped by the launcher while no server runs because on Windows a running server locks `better_sqlite3.node` and other files under `node_modules`, so `pnpm install` can't replace them under it.

### Update flow (git install)
1. **Server**, `POST /api/updates/apply { tag }`:
   - The tag must look like `vX.Y.Z[-pre]`, be newer than the running version, and be fetchable from `origin`. No branches, no commits, no downgrades through this endpoint.
   - The working tree must be clean (`git status --porcelain --untracked-files=no`), and only one update runs at a time.
   - `git fetch origin tag <tag> --no-tags`, then a backup with the existing `createBackup()` under the `update-` prefix (automatic retention doesn't touch these).
   - Writes `.update/pending.json` at the repo root (gitignored): `{ action, ref, from (HEAD sha), fromVersion, toVersion, backup }`. Replies 202, then exits with 75.
2. **Launcher** (`scripts/update.mjs`), with the server stopped: `git checkout --detach <ref>`; a Node check (the release's `engines.node` against the running Node); `pnpm install --frozen-lockfile`; `pnpm --filter @3d-maker-suite/web build`. Output goes to the terminal. It writes `.update/result.json` and starts the server.
3. **On failure** at any launcher step it checks out `from` again, reinstalls and rebuilds, records the failed step, and starts the old version. If going back fails too, it doesn't start anything and prints the commands to run by hand.
4. **Server start** appends `result.json` to the history in `<dataDir>/updates.json` (`{ action, at, fromVersion, toVersion, fromSha, backup, ok, failedStep?, needsNode? }`) and deletes the file. Migrations run on start as always.
5. **The app** shows the phase: preparing (backup and download), then installing while the server is away. It polls `/api/health` until the server went down and came back. A new version reloads the page; the same version shows why it went back ("failed while building the app").
6. **History lives outside the database** because a rollback restores an older DB, which would otherwise wipe the record of the update it undoes. It keeps the last 5 entries and deletes the `update-*.zip` backups of older ones.

### Rollback
- Settings lists the history. A successful update whose backup still exists and whose `fromVersion` is older than the running one has **Roll back to `fromVersion`**. The confirmation says that everything changed since that update is lost.
- **Server**: stages the restore with the existing `stageRestore()` (it validates the zip and refuses a newer backup format), writes `pending.json` with `ref` = the `fromSha` that ran before and `restoreDir` = the staged folder, and exits with 75.
- **Launcher**: the same checkout, install and build. On failure it also deletes the staged restore, so the current version never starts on the old database, then goes back.
- **The old version starts**: its own `applyPendingRestore()` swaps in the backup before the DB opens. Old code and old DB match, so no migration runs backwards. Every version since v2 has it.
- Going back to a version without the updater (before 4.0.0-alpha.3) works the same way; from then on that version only offers the manual commands.

### A backup before every migration, rollback in Docker (amended 2026-11-30, Plan 6.3.0 Step 8)
Only the in-app update backed up first: `docker compose pull` + `up -d` or a manual `git checkout` ran forward-only migrations with no backup, and Docker had no rollback.
- **Every install backs up.** At start, before migrations run, the server compares the version that last opened the data (`<dataDir>/last-run.json`) with its own. If it changed and migrations are pending, it makes an `update-` backup and adds an `update` entry to the history. The in-app update's own backup counts (it records `backupFor`), so no second one. With no record (the first start of 6.3.0) it still backs up; the entry has no `fromVersion` and no rollback.
- **Rollback in Docker.** **Roll back to X** stages the restore and writes `<dataDir>/rollback.json` with X; the server keeps running and shows the two steps with the tag filled in (`image: …:X`, `docker compose up -d`). Only version X applies it at start, before the database opens. A newer version that starts meanwhile leaves it staged and shows a banner with **Cancel rollback**. A pre-6.3.0 X applies any staged restore, which is also right; the next start records the rollback either way.
- **History stays at 5:** each update backup is a full copy, and the nightly backups cover older dates.
- Rejected: naming the backup `update-<old>-<new>` (backup names allow no dots, and the history entry already carries the versions); keeping the record in the database (a restored backup would bring back an older record, or none).

### What a backup holds (amended 2026-11-30, Plan 6.3.0 Step 8b)
A restore pointed at images it never had, lost the Public address, and a move lost the slicers and the user presets of a zip imported with the hub off.
- **In the backup:** the database (now with the **Public address**, a `settings` row filled from `config.json` at start when missing; see Step 8j below), `secret.key`, `photos/`, `thumbnails/`, `quote-files/`, `versions/`, and now `models/`, `brands/`, `filament-brands/` and each real `slicers/<id>/config/user` folder (hub off; with the hub on it is a junction to the preset library, rebuilt from the database). No `FORMAT` bump: older backups just don't have them.
- **A copy stays in `config.json` (amended 2026-11-30, Plan 6.3.0 Step 8j):** moving the address out of `config.json` lost it on a rollback to a version before 6.3.0 (which only reads the file) and on a restore of a backup from before 6.3.0 (whose database has no row). Each save now writes the row and the file's `publicUrl`, clearing removes both, and at start a missing row takes the file's value; a row wins, and the file follows it. No marker: the "move once and delete" is gone. `config.json` itself is still not in the backup.
- **Host and port stay out:** they belong to the machine (a PC's `127.0.0.1` restored into Docker, or a port taken on the new machine, would lock the user out), so they stay in `config.json` and a restore leaves them.
- **Slicers are installed again, not backed up** (hundreds of MB, built for one system): at each start, a server slicer installed from the app whose program is missing is installed again, same version, one at a time; one that can't be raises `slicer_reinstall_failed`, which an install resolves. Not on a system that can't slice (ADR-0024).
- **A guard:** every entry the server writes in the data folder is in `DIRS`/`FILES` or in `NOT_BACKED_UP` (`backup/backup.ts`) with "rebuilt" or "machine"; `backup.test.ts` scans the sources and fails for one in neither.
- Rejected: backing up `slicers/` whole (size, and a build for another system); reinstalling only right after a restore (a restart mid-download would leave it undone).
- **A worker's zip system presets (amended 2026-11-30, Plan 6.3.0 Step 8i):** a zip imported for a worker (a connector computer's slicer) leaves its `system` folder in the worker's `slicers/<id>/config`, which the hub slices with and nothing else fills again. Each real `slicers/<id>/config/system` is now in the backup too; a server slicer's (a junction into its install) and a source device's copy (`.from-device`, sent again on sync) stay out. At start, a worker row whose `slicerConfigDir` names another data folder points at its own again, so a moved hub slices for it without the zip being uploaded again.

### Refuse a database from a newer version (amended 2026-11-30, Plan 6.3.0 Step 8c)
`stageRestore` only compared the backup's `FORMAT` (still 1), so a newer version's backup loaded into an older app, which skipped the migrations it didn't know and ran on a database that didn't match its code. An older Docker tag started on newer data did the same with no restore at all.
- **Compare migrations, not version strings.** A database whose `__drizzle_migrations` holds a `created_at` this app doesn't ship is from a newer version. Exact for pre-releases, dev builds and source copies, and it works for backups made before this step.
- **At restore:** `stageRestore` checks the backup's database and refuses it (`newer_backup`) before anything is staged. The manifest now carries `version`, used only in the message.
- **At start:** before the database opens, the app checks it the same way and exits with 78 (`NEWER_DATA`) and a message naming the version to go back to (`last-run.json`); in Docker the image tag, or a staged rollback's. The launcher shows it on its loader page and, headless, doesn't start it again; `pnpm start` exits with it. A Docker restart policy still restarts the container, which stops again.
- Only versions from 6.3.0 on check; older ones start on newer data.
- Rejected: comparing app versions (wrong for dev builds and source copies, and older backups have none); keeping the app up with an error page (a desktop install could then only be stopped from the task manager).

### Errors and logs
- Error codes (`dirty`, `busy`, `fetch_failed`, `git_failed`, `not_git`, `not_newer`, `bad_tag`, `invalid_backup`, `newer_backup`) and failed steps (`checkout`, `node`, `install`, `build`) are i18n keys (ADR-0004).
- Raw `git` and `pnpm` output goes to the terminal only, never to the API.

## Rejected options
- **Swap the code inside the running server.** It breaks on Windows (locked native modules), and the server would load half-new files if it imported anything lazily.
- **Keep the detached self-respawn.** It cuts the process off from its terminal (Ctrl+C no longer stops it, logs vanish), and its tsx loader path inside `node_modules/.pnpm/tsx@x.y.z` breaks when a release bumps tsx.
- **An external supervisor (pm2, systemd, a Windows service).** Another thing to install and set up per OS. Starting at login can be documented on top of `pnpm start` instead.
- **Side-by-side release folders (`releases/<tag>/`) with a switch.** Faster rollback, but it changes the install layout, multiplies `node_modules` per release and breaks `cd 3d-maker-suite && pnpm start`.
- **Download release zips instead of git.** Needs our own extract, verify and swap code; git already does it, with integrity checks.
- **Down migrations for rollback.** Drizzle doesn't generate them; the pre-update backup is simpler and exact.
- **Install updates automatically.** The user decides; a broken release must not spread on its own.
- **Update history in a DB table.** A rollback restores the DB and would erase it.
- **Roll back to the release tag instead of the commit.** The first update may start from a branch commit that has no tag; the sha is exactly what ran.
- **Live progress for each launcher step.** The server is down while they run; the terminal shows them, and the app shows the outcome.

## Consequences
- `pnpm start` is a launcher process plus a server process. Docker and `pnpm dev` don't change.
- An update is away for as long as install and build take, usually under a minute.
- Update and rollback need a clean git tree; edited files get a message, not a forced checkout.
- After the first update the clone is on a detached HEAD at a tag, so plain `git pull` no longer applies. The wiki page Updates gives the button and `git fetch --tags && git checkout vX.Y.Z`.
- Every update leaves a full backup, photos included: up to 5 of them.
- Killing the launcher process alone (not Ctrl+C, not closing the terminal) leaves the server running on Windows, as with any parent process there.
