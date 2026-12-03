# ADR-0014: Hub and connector: central files, device roots, slice workers

- Status: Accepted (after the Plan 5.0.0 Step 1 spikes, see Spike results). Amended by ADR-0020: the fixed operation list gains sending a slicer's `system/` folder. Amended by ADR-0021: the connector opens the hub page, shared folders are picked and stored on the hub, picks replace the sync mode, `fs.list` reaches the whole disk, and three operations are added (see the 2026-11-10 amendment). Amended by ADR-0015: the connector reaches printers for the hub, and a spool library, its first write on another system, and a test of a source before it is saved (see the 2026-11-17 amendments). Amended by ADR-0024: the connector on ARM, in Docker and on a NAS, pairing without a screen, 24-hour codes for headless devices and held deletes answered from the hub (see the 2026-11-20 amendments). Amended in 6.3.0 Step 7b: connectors follow the hub's new address (see the 2026-11-25 amendment). Amended in 6.3.0 Step 7c: unpair tells the hub with `DELETE /api/hub/device/me`, and a connector can be removed (see the 2026-11-26 amendment). Amended in 6.4.0 Step 11: `sources.read` can ask for a printer to be read now.
- Date: 2026-10-26, accepted 2026-10-27

## Context
The app reads its project roots from its own disk: it scans, hashes, watches, creates folders, moves to trash and slices (ADR-0007, ADR-0013) on the machine it runs on. That works on one PC or a NAS on the LAN. A company that runs the app on a VPS or a NAS for a whole team has a problem: the modelers keep the files on their workstations or on a local NAS or file server. They save in Bambu Studio or OrcaSlicer and expect the app to pick up the change, slice it and update the costs. Uploading every file to the server by hand duplicates everything: files get out of date, or the wrong file lands in the wrong folder.

Requirements from the 2026-10-26 discussion:
- One server installer that runs anywhere (one PC, VPS, NAS, Docker) and a separate, small **connector** for each workstation that edits or prints files. The workstation doesn't run the whole app.
- People use one interface, the web app. The connector works in the background.
- One source of truth for every file.
- Works with a NAS, a file server and workstations, mixed.
- Slicing in one place, preferably on the server.
- Open source, no third-party services, simple to run.
- No paid code signing.

## Decision

### Hub
- **Hub** = the normal server with hub features switched on (Settings → Server, admin-only, off by default). The switch explains what it adds and needs users to be set up (ADR-0012), because every device belongs to a user.
- A new **Hub management** section next to Integrations, admin-only. It lists devices (name, user, OS, connector version, online/last seen, sync mode, slice worker), pairing, revoking and the hub settings (locks, versions).
- Without the switch nothing changes: single-PC and NAS installs keep working exactly as today.

### Roots have a location
Every project root gets a **location**, and the two "modes" from the discussion are the two values:

| Location | Files live | Source of truth | The hub | Devices |
|---|---|---|---|---|
| `hub` | in a folder on the hub | the hub's copy | scans, watches, slices as today | sync all of it, or selected projects |
| a device | on that device (workstation, NAS or file server running the connector) | the device's copy | indexes metadata, pulls a file only when it needs it | the owner edits; everyone else can only download |

- Roots move from the `projectRoots` path strings to a `roots` table (id, name, location, path). Projects reference `rootId` + relative path. All root file access on the hub goes through one seam per root, so a device root is "the same calls, over the connector".
- A company can mix both, e.g. a central library on the hub plus one modeler's own root.
- Hub roots are plain local folders on the hub, so scanning, watching, auto slice and the trash keep the code they have today. Only the sync with devices is new.

### Connector
- **What it is:** `apps/connector`, a small TypeScript program. It imports only `@3d-maker-suite/core` (zod schemas, so types stay single-source), `@3d-maker-suite/3mf` (to read metadata on the device), `@3d-maker-suite/host` (node-only helpers it shares with the server: start at login, zip, secrets, the checked bundle download) and, since Plan 5.4.0 Step 22, `@3d-maker-suite/slicer-presets` (the catalog fingerprint of ADR-0019). It never imports the server.
- **Packaging:** the same pipeline as ADR-0011 (Inno Setup per user without admin, ad-hoc signed `.dmg`, `tar.gz` + `install.sh`), the same bundled Node, the same start-at-login and the same self-update with rollback. The connector follows the hub's version: it fetches the release that matches the hub, so the protocol always matches. Since Plan 6.1.0 Step 21, the hub asks a connector that connects on an older version to update once per hub version, and its outdated alert waits 15 minutes unless the connector reports a failed update. `packaging/build.mjs` and `setup.iss` take the product as a parameter (name, AppId, bundle id, the `--filter` package, which `apps/*` to keep); the web app and `better-sqlite3` steps are server-only. The connector has no database, so its updates skip the backup and undo staging: a rollback only swaps versions.
- **No tray icon.** It has a small status page on `127.0.0.1` (pair, hub URL, online state, sync state, open the sync folder) and a start-menu or launcher entry that opens it. Everything else happens in the web app. The status page answers `/api/health`, so the launcher's start and update checks work unchanged.
- **Sync folder:** `<home>/3D Maker Suite` by default, outside `Desktop`, `Documents` and `Downloads`, which macOS protects with a consent prompt (TCC).
- **Pairing:** only admins pair devices. An admin creates a one-time pairing code for a user in Hub management (valid 10 minutes). The connector exchanges it for a device token. The hub stores only its sha256, like sessions (ADR-0012). The device acts as that user, and revoking it ends its access at once.
- **Channel:** the connector always connects out, so devices need no open ports and no VPN. It uses REST for requests and file transfer, and one Server-Sent Events stream (`GET /api/hub/events`) for hub → device commands. A heartbeat keeps the online state. SSE is a plain Fastify reply and `fetch` streaming on the connector, so there's no new dependency. Events wait per device in `hub_events`; the event id is its `seq`, and a reconnect's `Last-Event-ID` acks (deletes) everything up to it before the rest is replayed. While the hub is off, a device token gets 404 `hub_off`, never 401: a connector drops its token only when it is revoked.
- **Fixed operations only.** The connector carries out a closed list: list, stat, read and upload a file, write into its sync folder, move to its root's trash, create a project folder, report the installed slicers, open a file in its detected slicer, slice (workers only), and, on the device that is a slicer library's catalog source (ADR-0020), send that slicer's `system/` folder when its fingerprint changed (`catalog.sources`, `PUT /api/hub/device/catalog/:library`; an older connector answers ENOTSUP, so picking it answers 409 `device_outdated`). It never runs a command the hub sends. Every relative path is normalised and checked against the root on both sides: no `..`, no absolute paths, no symlinks that point out of the root.

### Hub roots: sync
- **Index:** a `hub_files` table (root, relative path, size, sha256, version, deleted, lock) and a change sequence number. A connector asks for "changes since my cursor" and stores the new cursor. Clocks are never compared across machines: only versions and hashes count.
- **Device → hub:** the connector sees a change (Node's recursive `fs.watch`), ignores `*.tmp`, and waits until a path has had no event for 1 s. Both slicers save by writing `<file>.tmp` and renaming it over `<file>`, so a 3MF is never half-written at its own path. Before hashing it still checks that the file is stable (same size and mtime over 2 s, and it opens for reading), for writers that write in place, such as a copy in Explorer or Finder. It then hashes the file and uploads it with the version it started from. The hub streams the upload to a temp file, checks the hash and renames it into place. If the base version is current, the upload becomes the new version. Otherwise the hub keeps it as a conflict copy `<name> (conflict <device> <date>).<ext>` and raises an alert.
- **Hub → device:** the connector downloads changed files to a temp file next to the target and renames it into place.
- **Delete:** a local delete becomes "move to the root's trash on the hub" (the existing trash folder), never a hard delete. **Mass delete guard:** if a device deletes more than a set number of files from one root at once (Hub management, default 20), or the root's folder is missing, the connector holds those deletes and asks on its status page, and the hub raises an alert. (Step 11 dropped the "share of a root" threshold: the missing folder covers the case it was for.) Removing the local copy of an unselected project is not a delete.
- **Sync mode per device:** *everything*, or *selected projects*. The project page gets an **Open on my workstation** button whenever the user has an online device (one **Open** button since Step 14b, see the amendment). The hub sends "open" to that device. The connector syncs the project if it isn't there yet, then opens the file in the local slicer. This replaces OneDrive-style placeholder files (rejected below).

### Device roots
- The connector watches the root, reads 3MF metadata locally with `packages/3mf`, and sends the index and metadata to the hub. The hub stores it the same way as a scan.
- The hub pulls a file only when it needs it (slicing, download, 3D view). The file goes into a temp cache with a size cap and an expiry, and is deleted after use.
- Write actions from the web app (create project folder, trash) run on the owning connector, inside its root.
- When the device is offline, its projects show the last known data with an "offline" badge. Nothing is lost, and the device catches up when it comes back.
- By default, other users can only download files in a device root. Editing someone else's files would make a machine that sleeps or leaves the office the source of truth for others. People who need shared editing use a hub root. An admin can give a user the `editOtherDevices` right (admins have it by default).

### Who sees what
- Permissions belong to **users and roles**, not to devices: whether someone sees all projects or only their own, and whether they may edit other people's projects in hub roots or only download them. Projects get an owner.
- What a device syncs follows its user's permissions. Files a user may only download sync read-only.
- Per-device settings cover only where and how: sync folder, everything or selected projects, slice worker.

#### Permission table (5.0.0 Step 8)
> The three switches become project rights of a role with per-user overrides in ADR-0016; `editBy = roles` there means "users with projects write".

Per-user switches (Settings → Users):

| Switch | Default | Applies to |
|---|---|---|
| `projectsSeeAll`: see every project (otherwise only my own) | on | viewer, editor (an admin always sees every project) |
| `projectsEditOthers`: edit other people's projects (otherwise download only) | on | editor (an admin always may; a viewer never may) |
| `editOtherDevices`: edit files in another user's device root | on for admins, off for editors | admin, editor |

Per root (`roots.editBy`, Settings → Projects):

| `editBy` | Hub root: who edits | Device root: who edits besides the device's own user |
|---|---|---|
| `roles` (default) | admins and editors | admins and editors who have `editOtherDevices` |
| `admins` | admins | admins who have `editOtherDevices` |
| `users` | the picked editors and admins (`root_editors`) | the picked users, with or without `editOtherDevices` |
| `none` | nobody (view only) | nobody else |

On their own device root, the device's user can always edit: the files are on their disk anyway.

The project owner (`projects.owner_id`, set to null when the user is deleted) is:
- for projects from before Step 8, the oldest enabled admin;
- for a project in a device root, the device's user, or an earlier one if a change of the device's user (5.2.0, with a code from the hub) left it with them;
- for a project made with "New project", whoever made it;
- for a project the scan finds in a hub root, nobody.

A project without an owner counts as someone else's for everybody.

What a user may do with one project:
1. With no users set up, everyone may edit.
2. The project is **hidden** (404, left out of the list, search, pickers and materials) when it isn't theirs, they aren't an admin, and `projectsSeeAll` is off. A hidden project can't be put on a quote, order or print, or sliced for a quote: the API answers 400 `invalid_project`, as for a project that doesn't exist. One the row already has stays (`canReferenceProject`, `lib/archive.ts`; amended in 6.4.0 Step 20).
3. A viewer may only download.
4. A user may **edit** when the root lets them edit (a project without a folder skips this check) and one of these holds: the project is theirs, they are an admin, or `projectsEditOthers` is on.
5. Otherwise the user may **download**: every GET works, and every write to `/api/projects/:id/...` answers 403.

Making a project in a root, or linking one of its folders, needs the root's edit right. The hook in `lib/auth.ts` checks the `/api/projects/:id` routes once for every route file, as `can()` does for prefixes.

### Locks (setting: off · on · strict)
- Opening a file through the connector (the "Open" button) takes a lock on the hub. So does the first local change to a file that wasn't opened that way. Other devices set the file read-only, and the web app shows "Being edited by `<user>` on `<device>`".
- **Release:** when the user clicks Done editing (web app or status page), after an idle timeout (no save of the file for a set time), or when an admin force-unlocks. On Windows and Linux also when the slicer process the connector launched exits:

  | OS | Open | Process exit releases? |
  |---|---|---|
  | Windows | the slicer's program with the file, `detached`, PID kept in the connector's state file | yes: closing the window ends the process |
  | Linux | the same; an AppImage's `AppRun` `exec`s the slicer, so the PID is the slicer. `SSL_CERT_FILE` is set, or an AppImage stops at a first-start certificate dialog | yes (expected as on Windows; the window close is confirmed in Step 20) |
  | macOS | `open -a <app> <file>`, so the file joins the one running app | no: the app outlives its windows and runs until Quit |

  A launch whose process exits within 2 s handed the file to a slicer that was already running ("single instance" on, or a hand-off): that lock waits for Done editing or the idle timeout. The connector always spawns slicers `detached`: on Windows, Node closes a non-detached child when Node exits, so restarting or updating the connector would close the user's slicer with unsaved work.
- **Strict:** a device that is offline can't take a lock, so its hub-root files are read-only until it reconnects. Without strict mode, a clashing offline edit becomes a conflict copy.
- These are soft locks: anyone can still copy a file out. They prevent accidents, not deliberate bypassing.

### Versions (setting: on/off, keep N)
- When an upload is accepted, the previous content moves to `<dataDir>/versions/<rootId>/<fileId>/<version>`. That's outside the root, so scans skip it and devices never sync it. When there are more than N versions, the oldest is pruned.
- Devices see only the latest version. The web app shows a file's history and lets people download older versions. Restoring is "download it, save it again". Hub management shows the disk use.

### Slicing
- **Default: on the hub**, with its desktop or managed slicer (ADR-0007, ADR-0013). For device roots, the hub pulls the file first.
- **Slice workers** for hubs that can't slice (no Bambu build for Linux arm64, a small VPS). An admin marks a device as a slice worker and picks, per device, which slicer it uses:
  - **Installed:** a slicer the connector found, or a path the admin typed. The connector reports what it finds: on Windows the `Uninstall` registry keys (HKLM, HKLM `WOW6432Node`, HKCU; `DisplayVersion`, path from `DisplayIcon`), on macOS `/Applications/*.app` (`CFBundleShortVersionString`), on Linux `flatpak list --app` (run through `flatpak run`). AppImages can be anywhere, so they're a typed path. No download, no extra disk. The version follows the user's own updates; it's part of the slice cache key, so a change marks slices outdated.
  - **Managed:** as in ADR-0013, a portable download from the vendor's release into the connector's own data folder, with no admin rights and no change to the user's desktop slicer. The hub fixes the version, so results match the hub.

  Either way, the hub pushes its managed config folder (presets) to the worker and slicing passes them to the CLI (ADR-0007), so the user's own slicer settings are never touched. Slicing works while the user has the same slicer open. Work files go into the connector's data folder under the user's home: a Flatpak slicer can't read `/tmp`.
- A worker shows up as one more slice-capable integration ("Bambu Studio (WS-3)") in the plate → project → default slicer pickers (4.2.0 Step 13b). The slicer version stays part of the slice cache key.

### Unsigned builds
As in ADR-0011: nothing is code-signed. The docs walk through the SmartScreen and Gatekeeper warnings, which appear once per installer. Self-updates download over HTTPS without a quarantine flag, so they don't warn again. On top of that:
- `SHA256SUMS` and GitHub artifact attestations (free) let a company's IT check where a build came from and allow it by hash or path.
- SignPath Foundation (free Windows signing for open source) doesn't take the project yet: it wants a verifiable reputation for programs. We apply once the project has one. They can't sign our patched `nodew.exe` (a modified upstream binary), but a signed installer may contain it. macOS has no free notarisation.

## Rejected options
- **OS placeholder files (Windows Cloud Files API, macOS File Provider, FUSE):** three native code bases, a paid Apple account for File Provider, and years of work in Nextcloud's client. Syncing per project plus Open on my workstation covers the need.
- **The whole app on every workstation:** too heavy, and the workstation doesn't need the server, the database or the UI.
- **Mounting the NAS on the VPS over a VPN (SMB/NFS/SSHFS):** no file events, every scan pulls whole 3MFs over the internet, the company exposes its NAS, and workstation-only files aren't covered. It stays a documented setup for advanced users. The network-storage module is separate (Backlog).
- **A Syncthing sidecar:** no app code, but it's the duplication we want to avoid, its conflict files appear without the app knowing, and there's no link to locks, versions or permissions.
- **A WebDAV network drive served by the hub:** possible later for "browse without syncing". Windows' WebDAV client limits file size by default and is slow with large 3MFs.
- **A connector in Go or Tauri:** a second toolchain, types written twice instead of the zod schemas, and none of ADR-0011's installer, update and start-at-login code reused. Go would be smaller (≈10 MB against 24–45 MB to download with Node), but size isn't the constraint.
- **WebSockets:** `@fastify/websocket` would be a new dependency. One-way SSE plus REST is enough.
- **Running the vendor's slicer installer on workstations from the hub:** it needs admin rights and touches the user's desktop install. Managed portable downloads (ADR-0013) need neither.
- **Editing other users' files in device roots:** it makes an unreliable machine the source of truth for others. Use a hub root.
- **Permissions per device:** everyone sitting at a shared workstation would get its rights.
- **Users pairing their own devices:** every device that can upload files and run slice jobs is an admin decision.
- **Comparing mtimes across machines:** clocks drift. Only versions and hashes count.

## Risks and mitigations
- **A slicer or version that saves differently** (in place, several writes): the stability check plus the upload's hash still catch it.
- **Single-instance slicers** (macOS, the single-instance option): the launched process exits at once, so "process exited" can't release the lock. Done editing and the idle timeout always work.
- **Company antivirus or EDR flags an unsigned background program that uploads files:** attestations, checksums, a fixed install path and an IT page in the docs. Free signing once the project qualifies.
- **Smart App Control** (on for some clean Windows 11 installs) blocks unsigned programs with no override. The docs say so; signing is the only fix.
- **macOS asks for folder access** when the sync folder or a device root is in `Desktop`, `Documents` or `Downloads`: once per folder, tied to the bundled Node, whose path doesn't change with updates. The default sync folder avoids it.
- **Reverse proxies buffering SSE:** `X-Accel-Buffering: no`, a comment heartbeat every 15 s, and reconnecting from the cursor. The connector's `fetch` must not time out a quiet body (undici's default is 300 s); the heartbeat keeps it busy.
- **Bandwidth and disk** (large 3MFs, full copies, versions): whole-file transfer only when the hash changed, selected-projects mode, the version cap, and disk use shown in Hub management.
- **A device that's lost or stolen:** revoke it in Hub management, which ends its token at once. Local copies stay on its disk (the same as any synced folder).

## Consequences
- Plan 5.0.0: the hub switch and root locations, Hub management and pairing, the connector and its installers, device roots, sync of hub roots, locks, versions and slice workers.
- `managedSlicer` download and unpack moves out of `apps/server` into `packages/host`, which both the server and the connector use (Step 4 created it for start at login, zip, secrets and the checked bundle download). Slice workers also accept an installed slicer (Step 17).
- The release workflow builds connector installers next to the app installers. Their versions stay in sync.
- Out of scope, kept for later: printing from the web app (both locations can give the hub the sliced file), a WebDAV drive, restoring a version in place, several users on one shared workstation.

## Spike results (2026-10-27)
Scripts, logs and details: branch `spike/hub` (`spike/hub/NOTES.md`, not merged), CI [run 40547578858](https://github.com/emanuelmoniz/3d-maker-suite/actions/runs/40547578858) (macOS 15 arm64, Ubuntu 24.04). Windows 11 Pro (this PC, hands-on), Bambu Studio 02.08.02.61, OrcaSlicer 2.5.0-alpha, Node 22.23.4, Docker Desktop 29.9.2.

**1. Save pattern and `fs.watch`.** Both slicers, every OS: write `<file>.tmp`, then rename it over `<file>` (`store_bbs_3mf` in `bbs_3mf.cpp`, used by GUI Save and CLI `--export-3mf` alike; seen in the GUI on Windows, the CLI on all three, `strace` on Linux). One write per save; an unchanged Ctrl+S writes nothing. Node always reports the file name: Windows `rename`/`change`, macOS (FSEvents) only `rename` ~45 ms late, Linux (inotify) 6–7 `change` on the `.tmp` then `rename` + `change`.

**2. Process lifetime.**

| | Windows | macOS (Bambu) | Linux |
|---|---|---|---|
| Direct launch with a file | closing the window → exit 0 (both slicers) | Cmd+W leaves it running; Quit → exit 0 | the PID is the slicer (`AppRun` `exec`s it); close not observed in CI (first-run dialogs) |
| Second launch, single instance off | a second process | a second process (two Dock icons) | a second process |
| Second launch, single instance on | exits after 0.3–0.5 s; the open window asks "open as project or import geometry" | – | – |
| `open -a` / `open -W -a` | – | exits after 0.3 s / returns at Quit | – |

A non-detached child of Node died 1 s after its parent exited on Windows; a `detached` one lived. Orca didn't answer Apple Events on the macOS runner, so macOS is concluded for Bambu only.

**2b. Installed slicers.** Registry on Windows (`DisplayVersion` drops a pre-release tag: Orca 2.5.0-alpha shows `2.5.0`; `InstallLocation` is empty, `DisplayIcon` holds the path), `Info.plist` on macOS, `flatpak list` on Linux (`2.8.2.61 Public Release`; sandbox sees `home`, `/media`, `/run/media`). A CLI slice with the GUI open works on all three (exit 0, `out.3mf` + gcode) and leaves `%APPDATA%\BambuStudio` and `%APPDATA%\OrcaSlicer` unchanged.

**3. SSE.** `node:http` SSE in Docker, published directly and behind Caddy 2.11.7, nginx 1.30.6 and Traefik 3.7.16, each with default config and with compression:
- Every path delivers each event at once, compressed or not, Caddy also over TLS + HTTP/2. Only nginx with `gzip` on `text/event-stream` and no `X-Accel-Buffering: no` delivers nothing, not even headers.
- Idle 5.5 min: without a heartbeat nginx cuts every 60 s and Node's `fetch` cuts at 300 s; with the 15 s heartbeat, no drop on any path.
- Restarting the proxy, then the server: reconnect in 1–2 s and resume from `Last-Event-ID` with no lost event.

**4. Connector size.** core + 3mf + zod, fast-xml-parser, yauzl: 5.8 MB of app.

| | Download | Installed | Update zip |
|---|---|---|---|
| Windows x64 | `setup.exe` 24.1 MB | 93 MB | 1.5 MB |
| macOS arm64 / x64 | dmg 28.2 / 30.3 MB | 114 / 116 MB | 1.4 MB |
| Linux x64 | tar.gz 45.0 MB | 126 MB | 1.4 MB |

Node is 87–120 MB of it. ADR-0011's pipeline is reused with the product as a parameter (see Packaging).

**5. Signing and warnings.** SignPath Foundation ([terms](https://signpath.org/terms)) wants a verifiable reputation for executables; the project has 0 stars, is three weeks old and has 14 installer downloads: not eligible yet. Defender (real-time and tamper protection on) found nothing in the hidden connector stand-in that read, uploaded and streamed, and recorded no detection. Edge warned at download ("not commonly downloaded"); SmartScreen showed no prompt here, even with Mark of the Web, most likely because this installer had already run on this PC, so the documented "More info → Run anyway" stays. Gatekeeper is as in ADR-0011; the TCC folder prompt and the background-item notice come from Apple's docs (no Mac here).

## Amendment (2026-10-29): Open on this machine (Step 14b)

The project page has one **Open** button instead of "Open in slicer" and "Open on my workstation". It opens the slicer on the machine the user is sitting at, decided in this order:

1. **The server's machine:** `GET /api/projects/:id/devices` returns `local: true` when the request comes from one of the server's own addresses (loopback, or any of its interfaces, so `localhost`, its LAN IP or a DNS name for it all count). Then the integration slicer opens it (`target: "slicer"`), with no lock: it edits the hub root in place. The Host is still the access guard's job (DNS rebinding). An `X-Forwarded-For` that `APP_TRUST_PROXY` didn't resolve never counts, so a proxy on the same machine doesn't make every client local. The server refuses `target: "slicer"` from anywhere else (403 `not_local`), so another computer can't start a program on the server's screen.
2. **A machine with a connector:** the page asks `http://127.0.0.1:<port>/api/whoami`. `<port>` is the one the connector reports on its event stream (`X-Connector-Port`, kept in memory with the stream), else 4301. If the answer is one of the user's online devices with a slicer, that device opens it, without a device picker.
3. **No answer** (no connector, Safari, a declined local network prompt, a timeout of 1.5 s): the user's online devices with a slicer, one without asking, several in a picker.
4. No slicer anywhere: no button.

**`GET /api/whoami` is the only route of the status page another origin can read.** It answers `{ id }` (the device id) and nothing else, with CORS only for the origin of the hub URL the connector was paired with (`Access-Control-Allow-Private-Network` for Chrome's preflight). Its Host is checked like every other route, so a DNS-rebinding page gets 403. It changes nothing. The probe is a hint: the hub still checks that the device belongs to the user and is online with a slicer before it sends `open`. A connector paired by another URL than the one the browser uses (LAN IP vs a name) doesn't match the origin, so the page falls back to step 3.

**Open folder** follows the same order. On the server's machine it opens the project folder there; the server refuses it from anywhere else (403 `not_local`). Otherwise it opens the project's synced copy on the device: the hub sends `open.folder` (root, project folder), and the connector opens that folder of its sync folder in the file manager. This adds one entry to the connector's fixed operations: "open a synced project folder". The path is checked against the root as for every other operation. It needs the project synced there (the device syncs everything, or selected the project): otherwise 409 `device_not_synced`, and the page says how to sync it. A project selected but not downloaded yet answers 409 `device_folder_missing`. Any online device of the user counts, with or without a slicer.

**No default slicer.** The status page can drop the default ("Ask each time"); the connector reports which slicer is the default (`default` on `PUT /api/hub/device/slicers`). With several slicers and none picked, the web app asks which one in Open's dialog and sends it as `slicer` in `open`; a single slicer always opens without asking. Before, the first one found opened.

**Edit connector** (5.1.0) adds three fixed operations, all live requests that are never queued: `connector.settings.get`, `connector.settings.set` (port, start at login) and `connector.restart`. An admin uses them from the device's Edit connector page. The port is saved in `config.json` and used after a restart; start at login applies at once; the restart is answered first, then the connector exits for its launcher. An offline connector answers 409 `device_offline`, a connector too old to know them 409 `device_outdated`.

## Amendment (2026-11-10): machines are set up on the hub (ADR-0021)

- **The connector opens the hub page.** Paired, its start-menu or launcher entry opens the machine's page on the hub; not paired, the local pair screen. The local status page keeps what only works on the machine or without the hub: open the sync folder, held deletes, a change-user code, Restart, Stop, Unpair (Done editing left with the locks, see below). Sync mode, the default slicer and the shared folders leave it.
- **Shared folders are picked on the hub** (Projects settings → Sources), browsing the machine's whole disk, with `hub.manage` or the machine's own user with `machine.projects` (ADR-0016 as amended). Each change is confirmed and logged with its actor. The hub stores the list (`devices.sharedFolders`) and pushes it; the connector keeps its copy and **still refuses any path outside it**. On its first connect after the update a connector sends its local list once.
- **Picks replace the sync mode** ("Sync mode per device" above): a machine receives picks, each a hub root or a folder inside one, with a users and roles list at Read or Edit. "Selected projects" and Open's `device_projects` row become picks. "Per-device settings cover only where and how" stays true: the picks' lists only narrow what the user's rights already allow.
- **`fs.list` reaches the whole disk.** It lists directories only, no file contents, for Add folder; until now it listed only inside the shared folders. Every other file operation still checks the saved list.
- **New fixed operations,** all live requests that are never queued unless noted: `connector.stop` (as `connector.restart`, without the relaunch), `folders.set` (the saved shared folders; queued), and `catalog.install` (write the hub's copy of a library's `system/` into the slicer, only while it is closed, after a backup). An older connector answers 409 `device_outdated`. `catalog.install` became a live request like `catalog.sources` (5.5.0 Step 11): a queued event an older connector doesn't know is skipped without an answer, so it could never say `device_outdated`. The connect header `X-Catalog-Install` and the hub's minute tick take the place of the queue.

## Amendment (2026-11-13): files stay where they are (5.6.0 Step 11)

**Open and Open folder are removed.** The server is the only machine that replicates files: its project folders go to the devices that Receive them (picks, ADR-0021). A device root is only indexed. Putting a file in a slicer is the user's own step: from the project's files on the server's machine, or from the device's sync folder.

- Gone: the project page's **Open** and **Open folder** buttons and the file rows' Open, `POST /api/projects/:id/open`, `GET /api/projects/:id/devices`, the hub events `open` and `open.folder`, the connector's handlers for both and its slicer launch, and the rule that Open adds a pick for the project.
- The connector's fixed operation list loses "open a file in a slicer" and "open a synced project folder". Slicer discovery stays: the catalog Sources and slice workers use it, and `PUT /api/hub/device/slicers` still reports each slicer. The connector's `GET /api/whoami` stays for the machine page's link to its local page.
- Removed with it: the `openInSlicer` integration setting (the server's slicer program stays, see [the slicer setup](https://github.com/emanuelmoniz/3d-maker-suite/wiki/Slicers)), the default slicer on the machine page and its `machine.slicers` right, the connector's slicer launch command, and the `default` flag in the slicer report.
- The earlier Open sections of this ADR (the decision's "Open on my workstation" and the Step 14b amendment) are history. The check-out locks that Open took are removed in the next step.

## Amendment (2026-11-13): no locks (5.6.0 Step 12)

**Check-out locks are removed.** They were soft, guarded only hub roots, needed the slicer's process to release, and with Open gone (Step 11) the first save was all that took them. Two saves of the same file already never overwrite each other: the later one becomes a conflict copy and raises a Sync conflict alert. That stays the only rule.

- Gone: the **Check-out locks** setting (`hubLocks`, `hubLockIdleMin`), check-out on the first save, read-only from a lock on devices (and strict mode's read-only while offline), release on slicer exit, the idle-release job, **Done editing** on the project page and the connector's local page, force-unlock, "Being edited by", `GET`/`DELETE /api/projects/:id/locks` and the device's `DELETE /sync/roots/:rootId/lock`.
- Migration 0123 drops `hub_files.lock_device_id`, `locked_at` and `lock_touched_at` and the two settings. A device's next full pull gives each file its access again, so a file read-only only from a lock turns writable. `hubSyncRootsSchema.locks` ("off") and the changes' `lock` (null) are still sent for connectors older than 5.6.0.
- Read-only stays where it is a right: a pick at Read, and files the user may only download.
- New, information only: each file row shows **Last saved by `<user>` on `<device>`, `<time ago>`** (`GET /api/projects/:id/saved`). A hub root: the last save that reached the hub (a device's upload, or a browser upload, which has no device). A device root: the device's user and the device, at the file's time in its last scan. Hidden when unknown.
- The Locks parts of the decision above are history.

## Amendment (2026-11-13): uploads with a conflict check (5.6.0 Step 14)

**A web upload is checked like a device's.** The page sends the hash the file had when it was listed (`base`). A hub root, while the hub is on: the list carries each file's `sha256` from `hub_files`; a file that changed since (or one the page didn't list) keeps the upload as `<name> (conflict <user> <date>).<ext>` and raises Sync conflict. Else it is replaced, and the old content becomes a version when versions are on. With the hub off a server folder's upload replaces as before.

- **New fixed operation `fs.write`** (a live request): write a web upload into a device root. The connector GETs the bytes (`GET /api/hub/device/files/:requestId`), checks their hash, writes them through a hidden part file beside the target and a rename, inside its root (`..` and links out refused). A file there that isn't `base` makes the upload a conflict copy. An older connector answers 409 `device_outdated`; an offline device is refused before the upload is read.
- **Device root versions** come only from these uploads. The connector keeps the replaced file in its data folder, never in the root (a shared folder would carry it to everyone): `versions/<rootId>/<sha256(rel)[:16]>/<n>` and `index.json`, the newest **Keep earlier versions** N (`keep` in the event). It reports them, and each file's `sha256`, with the folder's scan; `fs.upload` with `version` sends one back. Saves from a slicer, an SMB share or a cloud drive need the storage's own history.
- The folder digest gained a format line, so every folder is sent once after the update and older scans gain their hashes.

## Amendment (2026-11-13): the file rules in one place (5.6.0 Step 15)

The decisions of Steps 11, 12 and 14, with the one thing Step 15 added:

- **The server is the only machine that replicates.** Its project folders go to the devices that Receive them (ADR-0021). A **device root is index-only**: the hub reads its scan and pulls a file when it needs it, and never copies it to another device. Sharing a device root between workstations is the company's job (SMB, a cloud drive); the docs say to index each shared folder from one connector only, or the hub lists its projects twice.
- **No locks.** A conflict copy and a version are the safety net, and each file shows who saved it last.
- **Versions live where the file lives:** on the server for server folders, and in the indexing connector's data folder for a device root, covering uploads through the app only. Saves from a slicer or a share need the storage's own history (snapshots, Previous versions, the cloud's history).
- **New: a rescan per root (Step 15b).** Watcher events are lost on SMB, NFS and cloud folders, so each root has a `rescan` schedule (`roots.rescan`, a JSON column: on/off, then catalog sync's frequency and time; on, every hour by default). The hub keeps every schedule and checks it on its minute tick:
  - a hub root: a quick pass on the server, which reads again only folders whose digest (names, sizes, mtimes, `folderDigest`) changed since the last rescan, and scans new ones. The digests are in memory: after a restart a folder's first rescan only records it, since the boot scan read everything.
  - a device root: the live event `roots.rescan` while its device is online. The connector runs the same index call as on connect, so its digests decide what the hub asks for. Offline: skipped, its connect indexes it anyway. An older connector skips the event.

  The time of day works for device roots too, and the connector needs no scheduler of its own.


## Amendment (2026-11-17): printers through a connector (6.0.0 Step 14, ADR-0015)

A hub reaches printers on another network through a connector there (ADR-0015, "LAN reach").

- **Assignment.** An integration of a printer on the network (kind `host` with `printerStatus`) gets a machine (`integrations.device_id`, migration 0134; a deleted device sets it back to null, the server). `hub.manage` picks it on the machine page (**Printers**) or in the add form (**Reached from**), with the hub on. A connector says which printer adapters it runs (`X-Source-Adapters` on its stream); an online one without the adapter answers 409 `device_outdated`.
- **The adapter runs on the connector.** The connector is a second composition root (`apps/connector/src/sources/registry.ts`: Bambu LAN, Moonraker, OctoPrint, PrusaLink), so its imports grow by those four adapters and `mqtt`. It runs their read parts only, and core's job tracker on what it reads. The hub doesn't track such a source, so a print is never recorded twice.
- **Keys.** `GET /api/hub/device/sources` gives the device its sources with their config and keys: the one API answer with secrets, and only to the token of the device they are assigned to. Never in `hub_events`, never logged. The connector keeps them in `sources.json`, encrypted with its `secret.key`, so it keeps watching through its own restart while the hub is away. Unpair and revoke delete the file.
- **New fixed operations:** `sources.changed` (live notice: fetch the assignment again; a connect does too) and `sources.read` (live request: a source's `test`, `printers` or one page of `history`; a source it doesn't have answers ENOENT, an older connector ENOTSUP). Neither sends anything to a printer.
- **Device → hub:** `POST /api/hub/device/sources/status` after every read (the latest only, no retry; 404 `not_assigned` for a source that isn't its own), and `POST /api/hub/device/sources/prints`, the job outbox: every print its tracker saw end stays in `sources.json` until the hub answers it in `done` (written, already there, invalid, or not this device's).
- **Offline.** A device that goes away turns its printers offline; one in a print raises `printer_unreachable` after 2 minutes (ADR-0015, Alerts). Its connect runs the source's due syncs, so Moonraker's history backfills; the scheduled sync skips a source whose device is offline, with no error.

*Amended in 6.4.0 Step 11:* `sources.read` gains op `refresh`: the connector has the printer report everything again (the adapter's `readNow`; Bambu LAN sends `pushall`), posts the status and then answers null. A source that can't answers ENOTSUP, as an older connector does. It asks for a report only; nothing controls the printer.

## Amendment (2026-11-17): a machine reaches the LAN only when allowed (6.0.0 Step 15)

Reaching a LAN address for the hub is an opt-in per machine. `devices.reach_printers` and `devices.reach_spool_libraries` (migration 0135; it turns on the one a machine already uses), set by `hub.manage` only. A source is assigned only to a machine with the matching switch on (409 `device_not_reaching`), the assignment the connector fetches (`GET /api/hub/device/sources`) leaves out any other, and the hub neither asks it (`sources.read`, `spools.write`) nor takes prints from it. Turning a switch off pauses (`enabled = false`) the sources that go through the machine; they keep it. No new operation.

## Amendment (2026-11-17): test a source before saving it (6.0.0 Step 16)

The add and edit forms test what they hold before it is saved (`POST /api/integrations/test`, `integrations.manage`). For a source reached through a machine, the machine tests it on its own network, so the fixed list gains exactly one operation:

- **`sources.test`** (live request): `{ adapterId, config, secrets }` of a source the hub hasn't saved. The connector runs that adapter once, with its own protocol on the host in `config`: `test()`, then the printers it finds (name, brand, model, serial). Then the instance goes. It is read-only: nothing is sent to a printer, nothing is kept, and a key the adapter refreshes is dropped. It answers `{ ok, printers }` or `{ ok: false, code }`.
- **Only what the machine's switches allow.** The hub checks the switch first (409 `device_not_reaching`). The connector checks it again by itself: `GET /api/hub/device/sources` tells it the kinds its switches allow (`X-Reach: printers,spool-libraries`), and the hub tells it to fetch them again (`sources.changed`) whenever a switch changes. A kind it may not reach answers EACCES, whatever the hub asks. An adapter it doesn't run, or one that isn't a source on the network, answers ENOTSUP (409 `device_outdated`). A config that doesn't fit answers EINVAL.
- **Keys.** The keys of an edited source that the form left empty are filled in on the hub from the stored ones, so they never reach the browser. The request is live only, never in `hub_events`. Neither side logs it, only the adapter's own lines.

## Amendment (2026-11-17): a spool library through a connector (6.0.0 Step 14b, ADR-0015)

A hub on another network reaches Spoolman through a connector there, as it reaches printers (the amendment above). It is the connector's first write on another system, so the list of what it may write is fixed here.

- **Assignment.** The same `integrations.device_id`, for an integration of kind `host` with `printerStatus`, `spools` or `spoolUsage` (Spoolman). It is in `GET /api/hub/device/sources` while its spools or usage line is on. The connector's registry runs `spoolmanAdapter`; `X-Source-Adapters` lists it, so an older connector answers 409 `device_outdated`.
- **Read.** `sources.read` gains op `spools`: the library's `listSpools`, checked by the hub as an adapter's. `test` works as for a printer.
- **New fixed operation `spools.write`** (live request), with exactly two writes, to a spool library assigned to it:
  - `usage` `{ spoolId, key, grams, sent }`: sets one spool's used weight and, in the same request, the app's marker field (**3D Maker Suite**) with the grams it holds for that print-slot key (`<printId>:<slot>`).
  - `create` `{ spool }`: makes one spool of the app's there, finding or creating its vendor and filament, and the marker field definition the first time.
  
  Both are checked by the event schema (a key in `pushKey`'s form, finite grams). It never deletes, archives or edits anything else, and never writes to a printer: a source without `spoolUsage` answers ENOTSUP, one it doesn't have ENOENT, and any other op fails the schema and answers ENOTSUP.
- **Exactly once.** The keys and the marker are the ones the hub uses on its own network: the adapter on the connector reads the marker, so a write the hub timed out on and sends again lands once. The connector runs one source's writes one after another, so a late write and the next one never read the same weight (one would undo the other).
- **No outbox on the connector.** The hub's `spool_usage_pushes` is the outbox: what each spool should hold per key, minus what was confirmed. An edit or delete of a print changes that, so a write kept on the connector could go stale. Usage exists only once the hub has recorded a print, so while the hub is away there is nothing to keep; a print the connector's tracker held reaches the hub when it is back, and its usage follows. While the machine is offline, the write-back skips the library without an error and counts what waits; its connect kicks a run.
- **Moonraker through the same machine** keeps `chargedAtSource`: its snapshots and ended prints carry it through the connector, so its jobs aren't written to Spoolman twice, and a spool it prints with waits as on the LAN.
- **Names.** Before 6.0.0 shipped, the names Step 14 gave the bridge became source names, since they carry a spool library too: the events `sources.changed` and `sources.read` (were `printers.*`), `/api/hub/device/sources` (was `/printers`), `X-Source-Adapters`, the connector's `sources.json` and `apps/connector/src/sources/registry.ts`. No released connector used the old ones.

## Amendment (2026-11-20): the connector on ARM, in Docker and on a NAS (6.3.0 Step 1, ADR-0024)

ADR-0024 decides the packaging and setup; the protocol doesn't change (pairing, the closed list of operations, the device token, one hub per machine, following the hub's version).

- **Packaging** gains a Linux ARM64 archive, a headless Linux install (`install.sh --headless`, a systemd user service) and a multi-arch image, `ghcr.io/emanuelmoniz/3d-maker-suite-connector`. In the image the connector doesn't update itself: it reports its install kind, and the hub's **Outdated** shows `docker compose pull`.
- **Pairing without a screen:** the hub URL and the code come from `CONNECTOR_HUB_URL` and `CONNECTOR_PAIRING_CODE` (or `--hub-url` and `--pairing-code`). A refused code is never sent again, and the connector stays up unpaired instead of exiting.
- **A code's lifetime:** a code made for a NAS, server or container lasts 24 hours (a desktop code still lasts 10 minutes, see Pairing above), and an unused one can be withdrawn in Hub management.
- **The local page** of a headless or Docker connector stays on loopback, for `/api/health` only. Its two actions that have no hub path yet (a missing sync folder's **Delete on the hub too** and **Restore them**) become fixed operations sent from the hub, added to the list above by Plan 6.3.0 Step 2.
- **Change user** on a headless connector needs no code; an admin does it on the hub.
- **No slicing on ARM:** an ARM machine is never a slice worker (its slice worker switch is greyed out). OrcaSlicer has a Linux ARM build, but it was left out for now (ADR-0024).

## Amendment (2026-11-20): headless start, held deletes from the hub (6.3.0 Step 2, ADR-0024)

- **One more fixed operation: `sync.held`.** A live request (never queued) with a root and `confirm` or `restore`: the choice the connector's own page offers for a missing sync folder's held deletes, made on the hub (`POST /api/hub/devices/:id/sync/held`, the machine's user with its projects switch, or hub.manage). Every connector answers it, desktops too; an older one answers ENOTSUP (409 `device_outdated`).
- **Install kind.** The connector sends how it is installed, `bundle`, `headless` or `docker`, on pairing and in `X-Connector-Install` with every connect; the hub keeps it (`devices.install`, null for an older connector or one run from source). A kind the hub doesn't know is left out, never the version with it.
- **Change user without a code** (`POST /api/hub/devices/:id/user`, hub.manage): only for a `headless` or `docker` connector, 409 `device_has_screen` otherwise. The same move or stay choice as the code, and a user code made for it earlier goes.
- **Pairing codes** (amends Pairing above): `POST /api/hub/pairing-codes` takes `kind`, `desktop` (10 minutes, the default) or `headless` (24 hours). A code now has an id of its own besides its hash, so `GET /api/hub/pairing-codes` lists the unused ones (never the code or its hash: an 8-symbol code's hash can be brute-forced) and `DELETE /api/hub/pairing-codes/:id` withdraws one.
- **Pairing at start.** The connector reads `--hub-url`, `--pairing-code`, `--name` and `--headless`, else `CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE`, `CONNECTOR_NAME` and `CONNECTOR_HEADLESS`. Unpaired, it pairs once with them; a hub it can't reach yet is tried again, up to every 5 minutes. The sha256 of each code the hub refused, or it paired with, is kept in `pairing.json` in its data folder, so such a code is never sent again, across restarts and after a revoke.
- **Headless and Docker** write no start-at-login entry, and keep Start at login off.

## Amendment (6.3.0 Step 5): What a root sits on, and a root that comes back
- **`mount` in the index.** `PUT /api/hub/device/roots/:id/index` with `state: "ok"` carries `mount: { type, share, readOnly }` (optional: a connector from before Step 5 sends none). `type` is the file system's name from `/proc/self/mountinfo` on Linux (`ext4`, `cifs`, `nfs4`, `fuse.*`), `share` is true for SMB, NFS and FUSE, and a UNC path on Windows is a share too. The hub keeps it in memory, resent on every connect, and shows it as `Root.mount` (null while offline, missing or not shared). A hub root gets the same from the hub's own check.
- **`share`** means change events come only for changes made through that machine's mount, so the scheduled rescan covers the root. The UI says **Rescanned only** and, with the rescan off, that changes made elsewhere won't show.
- **`readOnly`** makes the connector answer `fs.write`, `fs.mkdir` and `fs.trash` with `EROFS` before any bytes move, and the hub maps `EROFS` (also for a hub root) to 403 `path_read_only`.
- **A root that comes back.** The connector looks at each root every 30 seconds, and at each `roots.rescan`: a folder that is back after being missing, or has another device and inode at the same path (a share mounted again), is watched again and indexed. The hub's scanner does the same for its own roots at the minute tick of the rescans (`scanner.check`). A watcher whose folder dropped stays silent with no error, so the identity check is what finds it.
- **Large roots.** The connector opens at most 8 project folders at a time while it indexes.

## Amendment (2026-11-25): connectors follow the hub's address (6.3.0 Step 7b)

A connector kept the one address it paired at, so a hub that moved (a new machine, a new IP, a domain added later) lost every connector, although each device token was still valid in the hub's database. Now:

- **One more fixed operation: `hub.address`.** A live notice (never queued) with the address to reach the hub at from now on. The hub sends it when **Public address** changes, or, without one, when a port for the next restart is saved (each connector's own address with that port, not in Docker). Every connect answers the same in `X-Hub-Address`, so a connector offline at the change hears it later. An older connector skips it.
- **A short list of addresses.** The connector keeps the address that answered last and up to 4 newer announced ones, tries the newest first, and drops an older address only once a newer one has answered. "Answered" means `GET /api/hub/device/me` knows its token as this device. A 401 from an announced address drops that address, never the pairing: only a 401 from the address in use is a revoke.
- **After the move**, the address is given by hand: **Change hub address** on the local page, or a new `CONNECTOR_HUB_URL` (`--hub-url`) at the next start, which a connector applies only when it changed since it was last applied. The token stays. A hub that doesn't know the device (not the same one, nor restored from its backup) is told apart (`unknownDevice`): the page offers to pair with it, and headless the connector unpairs so a new code can pair it.
- **The pairing identity** of the connector's sync and preset state no longer includes the address, so a move keeps them.
- **Reported:** the connector sends the address it used in `X-Connector-Hub`; the hub keeps it (`devices.hub_url`) for the machine page.
- **Restored database:** a connect whose `Last-Event-ID` is above the `hub_events` sequence moves the sequence past it, so a hub restored from an older backup never sends events with ids the connector takes as seen.

## Amendment (2026-11-26): unpair tells the hub, and a connector can be removed (6.3.0 Step 7c)

**Unpair** only forgot the pairing on the computer; the hub never heard it, so the machine stayed listed as offline until an admin revoked it. Now:

- **One more device route, not an operation:** `DELETE /api/hub/device/me`, with the device token. It deletes the caller's `devices` row, the same as an admin's revoke (`DELETE /api/hub/devices/:id`), and ends its open stream. The device routes need no right (`lib/auth.ts`), so a device can remove only itself. 401 means the hub already forgot it, 404 that the hub is off.
- **`link.unpair({ tellHub })`** (`apps/connector/src/hub.ts`) calls it first (10 s), then forgets the token and state as before, and answers whether the hub was told. An unreachable hub still unpairs locally; the hub then lists the device offline until **Revoke**. The two unpairs made because the hub doesn't know the device (`/hub/pair`, `followHubAtStart`, Step 7b) pass `tellHub: false`, since a hub that still knows the device at the old address must keep it.
- **`--unpair`**, a one-shot run of the connector (`main.ts`, and through the launcher): it tells the hub, forgets the token and exits. The uninstall script runs it with the connector stopped.
- **Remove this computer** on the local page (`/remove`) unpairs, then starts the uninstall detached (`startUninstall`, `packages/host/src/uninstall.ts`): `install.sh --uninstall` on macOS and Linux, `unins000.exe /VERYSILENT` on Windows. Two boxes, off by default: the connector's data, and the sync folders, which are refused while changes wait or the hub can't be reached (the sync reports no more than that). A source or Docker install has no button; a Docker one is removed by revoking it and `docker compose down`.
- **The uninstall script** is `install.sh --uninstall` (see ADR-0024); the Windows uninstaller does the same (`setup.iss`): it stops the program, has the connector unpair itself through its page (`POST /unpair` on 127.0.0.1:4301, so also a headless task that runs as another account) or with `--unpair`, takes the Start at login value back, and asks about the data. Project files are never touched.

## Amendment (2026-11-26): a new computer takes a device over (6.3.0 Step 7d)

A connector keeps almost nothing of its own: its name, user, switches, shared folders, picks, roots (`roots.location`), bridged sources (`integrations.deviceId`) and worker slicers (`config.deviceId`) are on the hub, tied to its `devices` row, and the token is its only identity. A new computer paired with a new code became a second device, with all of that set up again by hand. Agreed with the user: no connector backup, a replace flow instead.

- **A replace code:** `POST /api/hub/devices/:id/replace-code` (hub.manage, `{ kind }`) makes a `pairing_codes` row with `device_id` and `replaces = true`, for the device's user. Only the device's latest replace code works; it isn't listed with the unused pairing codes, and it never changes a user (`/device/user`), as a user code never pairs.
- **The takeover** is `POST /api/hub/pair` with that code: in the pairing's transaction the row gets the new token's hash and the new machine's `os`, `connectorVersion` and `install`, and loses what only the old machine reported (system, sync state, found slicers, preset and catalog install reports, preset accounts, update failure, hub address). Its queued events go, and a managed worker slicer's path is cleared (its version stays). The name, user, switches, folders, picks, roots and integrations stay. The answer carries the hub's `name`, which the connector stores instead of the typed one. Then the old token's stream ends: **the old token is revoked at the takeover**, not when the code is made, so the old computer syncs until the new one pairs.
- **Folders:** projects are keyed by their place in their root (`projects.folder`), and only `roots.path` is absolute, so a root found at the same path re-indexes into the same projects. `GET /api/hub/devices/:id/folders/check` asks the machine (`fs.list`) which shared folders it has; **Change path** (`POST /api/hub/devices/:id/folders/move`, `{ from, to }`) moves a shared folder and every root of the device inside it (`devicePathMoved`, which takes `to`'s separators, so Windows to POSIX works), after the machine answers for `to`.
- **Slicers:** `devices.pending_setup`, set by the takeover, is cleared by the machine's first `PUT /api/hub/device/slicers`, which then sets its worker slicers up again (`setUpAgain`, `integrations/workerSlicer.ts`): a managed one is installed at its version, an installed one is checked among the slicers it found, or its path is cleared.
- **The sync folders** download again: the connector's sync state is per `link` and the new computer has none.
