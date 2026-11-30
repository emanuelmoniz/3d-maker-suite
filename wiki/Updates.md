# Updates

How to move 3D Maker Suite to a newer version, and how to go back if something goes wrong.

## Who can use it

Whoever runs the app. In the app, the update controls are in **Settings**. Docker installs update from the server's command line, and roll back with the app's help.

## Before you start

- Updates apply database changes (migrations) when the app starts, and a migration only goes forward.
- The app backs up its data by itself before a new version changes the database, however you update: in the app, in Docker or by hand. The backup is listed in **Update history** and in [Backups and restore](Backups-and-Restore.md). A version that doesn't change the database makes no backup, so keep your own as well.

## What your install can do

| How you run it | In-app **Update** button | In-app **Roll back** | Where to read |
|---|---|---|---|
| Installed app (Windows, macOS, Linux) | Yes | Yes | [In the app](#update-in-the-app) |
| `pnpm start` from a copy with no local changes | Yes | Yes | [In the app](#update-in-the-app) |
| Source copy with local changes, or started another way | No, **Settings** shows commands | No | [From source by hand](#from-source-by-hand) |
| Docker or a NAS | No, **Settings** shows commands | Yes, then you start the older image | [Docker](#docker) |

## Update in the app

1. Open **Settings** and go to the **About & updates** section. The app checks GitHub once a day and shows a banner when a version is out. Click **Check now** to look right away.
2. When a newer version exists, the section reads **Version X is available**. Click **What's new** to read the release notes.
3. Click **Update to X** and confirm.
4. The app makes a backup, downloads the version and restarts. It is away for about a minute. The page reloads by itself.
5. If something fails, the app goes back to the version you had and the section tells you which step failed (switching versions, checking Node.js, installing, building or starting). The **Logs** and the app's console say more.

An installed app downloads its own bundle for your system and checks it against the release's checksum before it installs. If the checksum is wrong, nothing is installed.

### Update channel

**Update channel** in the same section has two choices:

| Channel | What it gets |
|---|---|
| **Stable** (default) | Releases only |
| **Dev (pre-releases)** | Also pre-releases such as `6.3.0-alpha.1`. Use it to test what comes next |

Switching back to **Stable** doesn't take you back to an older version. It only stops offering pre-releases. To go back, see [Go back to an earlier version](#go-back-to-an-earlier-version).

## From source by hand

When **Update** isn't offered, **Settings** shows the commands. Stop the app, then run them in its folder, with the version you want:

```bash
git fetch --tags
git checkout v6.2.0
pnpm install
pnpm start
```

## Docker

1. In the folder with your compose file, run:

```bash
docker compose pull
docker compose up -d
```

To follow pre-releases, set the image to `:dev`, or to an exact tag such as `:6.3.0-alpha.1`. More in [Docker](Docker.md#updating).

## Go back to an earlier version

### In the app

**Update history** in **About & updates** lists the last 5 updates, Docker and manual ones included. Each update that worked has **Roll back to X** while its backup exists.

1. Click **Roll back to X** and confirm.
2. The app goes to that version and restores the backup it made before that update.
3. **Everything you changed after that update is lost**, because the backup is the data as it was right before the update.

The button is missing when the backup was deleted, when an installed app no longer has that version's folder, or when the version before the update isn't known (an update to 6.3.0 from an older version reads **Updated to 6.3.0**: its backup is still in [Backups and restore](Backups-and-Restore.md)). A source copy started another way has no button.

### In Docker

1. In **Update history**, click **Roll back to X** and confirm. The app prepares the backup for version X and keeps running.
2. The section shows two steps with the tag filled in, each with a copy button:
   - in your compose file, set the image to `ghcr.io/emanuelmoniz/3d-maker-suite:X` (`:X-slicer` on the slicer image),
   - next to it, run `docker compose up -d`.
3. Version X starts and restores the backup before it opens the database.

Only version X restores it. While it waits, every page shows **A rollback to X waits for the image :X**, with **Cancel rollback**. A newer version started meanwhile keeps running on the current data and shows the same banner.

### An older version won't open newer data

Going back to an older version without restoring its backup leaves the data of the newer one, for example an older Docker image tag started on the same data folder, or an older installer run over a newer install. From 6.3.0 on, the app checks this at start: if the database has changes the version doesn't know, it doesn't open it and stops with a message that names the version to go back to.

- Installed app: the browser shows **3D Maker Suite can't start** with the message. Install that version or a later one.
- Docker: `docker compose logs app` shows the message with the image tag to set, or the tag of a rollback that waits. The container restarts and stops again until you change the tag.
- Source install: the terminal shows the message.

Versions before 6.3.0 don't check: they start on newer data and may fail or show wrong data. Go back only with **Roll back to X**, or restore a backup made by that version.

## Limits and tips

- An update needs a free minute. Don't close the terminal of a source install while it runs.
- A release can need a newer Node.js than your installed app has. The app then says so and asks you to download the installer from the release page. Your data stays.
- Only the last 5 updates can be rolled back. Older ones lose their backup. Each one is a full copy of the data, and the nightly backups cover older dates.
- Backups made by a newer version can't be restored into an older one, see [Backups and restore](Backups-and-Restore.md#limits-and-tips).

## Problems and fixes

- **The page is blank after an update.** Reload it with `Ctrl+F5`, or `Cmd+Shift+R` on macOS.
- **"The app's folder has local changes."** A source copy with edited files can't switch versions. Undo the changes (`git status` lists them), or update by hand.
- **"Could not download the update."** Check the internet connection and try again.
- **"The download was damaged."** The checksum didn't match. Nothing was installed. Try again later.
- **"Could not reach GitHub."** The check failed. Try **Check now** again later.
- **The update failed and the app went back.** Read the step in the message, then the **Logs**.
- **"This database was used by a newer version (X)".** The app stopped at start instead of opening newer data. Install or start version X or later, see [An older version won't open newer data](#an-older-version-wont-open-newer-data).

## Related pages

- [Backups and restore](Backups-and-Restore.md)
- [Docker](Docker.md)
- [Install from source](Install-from-Source.md)
- [Move or uninstall](Move-or-Uninstall.md)
