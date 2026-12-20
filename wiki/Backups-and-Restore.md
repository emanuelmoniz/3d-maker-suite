# Backups and restore

How the app keeps copies of your data, and how to bring one back.

## Who can use it

Making, downloading and deleting backups needs the backup right in **Settings**. **Restore** is only for the Admin role, because a restored database carries everyone's rights.

## What a backup holds

| Included | Not included |
|---|---|
| The database: printers, filament, prints, projects, costs, accounts, settings, logs, and the **Public address** | Your project files, the 3D files in your project folders |
| Photos, thumbnails and quote files | Slicers you installed from the app. They are installed again on their own, see below |
| Printer model images, and brand and filament brand logos | The saved **Host** and **Port** (`config.json`) |
| The emails sent, with their attachments, see [Email history](Emails.md#email-history) | |
| The hub's file versions, if there are any | |
| User presets imported from a slicer config zip while the hub is off | |
| System presets of a slicer config zip imported for a slicer on a connector computer, so the hub slices for it as before | |
| `secret.key`, which protects saved logins | |

Saved logins, such as Bambu Cloud, keep working after a restore because the backup holds their key. For the same reason, and because it holds the emails you sent, **keep backup files private**.

Two things stay out on purpose:

- **Host and port** belong to the machine. A PC's `127.0.0.1` restored into Docker, or a port already taken on the new machine, would lock you out. A restore leaves them as they are on this machine.
- **Slicers installed from the app** are hundreds of MB each and built for one system. After a restore, each one missing on this machine is downloaded and installed again in the background, same app and version. If that fails, the alert **Slicer not installed again** says so: install it from its card in **Settings → Integrations**. On a system with no slicer build, such as Linux on ARM, the card says why instead.

## Kinds of backup

| Kind | When | Kept |
|---|---|---|
| **Automatic** | Every night at 03:00, if the app is running then | The newest 7 by default |
| **Manual** | When you click **Back up now** | Until you delete it |
| **Before an update** | Before an in-app update, and when a new version starts on data it must change (Docker and manual updates too) | With the update history, the last 5 |
| **Uploaded** | When you use **Upload a backup** | Until you delete it |

An automatic backup is skipped when the app is off at 03:00. It doesn't run later to catch up.

Backups are files in the `backups` folder of your data folder. See [Where your data is kept](Configuration.md#where-your-data-is-kept).

## Settings

Open **Settings** and go to the **Backup & export** section.

| Setting | What it means | Default |
|---|---|---|
| **Back up automatically every night** | Turns the 03:00 backup on or off | On |
| **Automatic backups to keep** | How many automatic backups stay. The oldest are deleted. Manual, uploaded and update backups are never removed by this. 1 to 100 | 7 |

Each backup in the list shows its date, its size, **Automatic** when it is one, and **Includes file versions** when it holds them. Next to it: **Download**, **Restore** (Admin only) and **Delete**. After you click **Delete**, the button is greyed out, with a spinner if it takes longer than a second, until the backup is gone from the list.

## Make a backup

1. Go to **Settings → Backup & export**.
2. Click **Back up now**.
3. To keep a copy elsewhere, click **Download** on it and save the file on another drive.

## Restore a backup

A restore replaces **all current data** with the backup. Your current data is kept for 7 days, so you can undo the restore, see [Undo a restore](#undo-a-restore).

1. Go to **Settings → Backup & export**.
2. Click **Restore** on the backup you want. The dialog says the app restarts at once, and that host and port stay as they are on this machine. Click **Restore and restart**.
3. The page is covered while the app restarts. It says the restored data has its own accounts, so the sign-in page may come next. The app swaps in the backup before it opens the database, then the page reloads by itself.
4. Sign in with an account from the backup if asked. **Backup & export** says **Restored from backup X (made on date)**. Slicers installed from the app are installed again in the background, see [What a backup holds](#what-a-backup-holds).

In Docker the app restarts its container: it exits with an error code, so `restart: unless-stopped`, `always` and `on-failure` all start it again. If the app isn't back after a minute, the page shows `docker compose up -d`: run it in the folder with `docker-compose.yml`.

### A restore that waits

A restore that is prepared but not applied yet (the restart failed, or it was prepared before 6.3.0) replaces all data at the next start, whatever starts the app. While one waits, **Settings** shows **A restore is waiting** at the top, with **Restart now** to apply it and **Cancel restore** to drop it. A Docker rollback to an older image has its own banner instead, see [Updates](Updates.md).

### Undo a restore

After a restore, **Backup & export** says **The data from before the restore is kept until** a date, with **Undo restore**. Click it, then **Undo and restart**: the app restarts and your data from before the restore comes back, the same way a restore does.

The data an undo replaces is kept in turn, so you can change your mind once more: the card then says **The data of the undone restore is kept until** a date, with **Restore it again**.

The kept data is in the `pre-restore` folder inside the data folder. It is deleted on its own 7 days after the restore, or replaced by the next restore. After a failed update, that folder holds the newer version's data, so no **Undo restore** is offered for it.

If you restore an older backup, you also go back in data, not in version. The app keeps its current version, and any database changes the newer version needs are applied when it starts.

## Restore on a new or empty install

No account is needed first: the first-run page restores the backup instead.

1. Install the same version as the backup, or a newer one. A backup made by a newer version is refused, see [Limits and tips](#limits-and-tips).
2. Open the **Create the admin account** page. From another device any page opens it: enter the **Setup token**, see [First run](First-Run.md#find-the-setup-token). On the server itself, go to **Settings → Users and roles → Create the first admin**.
3. Under **Restore from a backup**, click **Upload a backup** and choose the backup `.zip`. Or copy the `.zip` into the `backups` folder of the data folder (in Docker, of the data volume) and reload the page: it is listed without an upload.
4. Click **Restore** on it, then **Restore and restart**.
5. The sign-in page opens. Sign in with an account from the backup.

See [Restore a backup instead](First-Run.md#restore-a-backup-instead).

## Limits and tips

- Copy backups to another drive or machine. A backup on the same disk doesn't help when the disk fails.
- A backup doesn't hold your project files. Back those up on their own.
- Only the Admin role restores, or anyone at the first-run page while no account exists (with the setup token from another device). Keep a second admin account.
- **Uploads have no size limit** but the free disk space of the data folder. The upload goes straight to disk, not into memory, and one larger than the free space is refused before it starts. A restore needs room again to unpack the backup. A reverse proxy may set its own limit, see [Public access](Public-Access.md#nginx).
- Restoring changes the settings, accounts and integrations to the ones in the backup.
- The data from before a restore uses disk space for 7 days, then it is deleted on its own.
- **A backup made by a newer version can't be restored.** The app checks the database inside the backup when you upload or restore it: if it has changes this version doesn't know, it says **Made by X. This app is Y. Update the app first.** This works for any backup, also ones made before 6.3.0 (those say **Made by a newer version of the app** instead of the version). Versions before 6.3.0 don't check, so don't restore a newer backup into one.
- **Settings → Data → Export** makes CSV and JSON files for spreadsheets. They are not a backup.

## Problems and fixes

- **"That didn't work. Check that the file is a backup made by this app."** The file isn't a backup of 3D Maker Suite. Check that you picked the `.zip` the app made.
- **"Made by X. This app is Y. Update the app first."** The backup comes from a newer version. Update the app to X or later, see [Updates](Updates.md), then restore it.
- **"There isn't enough free disk space on the server for this backup."** Free space on the disk that holds the data folder, then upload again.
- **The restore didn't happen.** It applies at the next start. If **A restore is waiting** shows in **Settings**, click **Restart now**. In Docker, if the app doesn't come back, run `docker compose up -d`.
- **I can't see Restore.** Only the Admin role has it.
- **Saved logins ask to be set up again.** The backup was made without its key. Add the integration again.
- **Alert: Slicer not installed again.** After a restore or a move, a slicer installed from the app couldn't be downloaded or installed again, for example without internet or when that version is gone. Install it from its card in **Settings → Integrations**. The alert closes once a version is installed.

## Related pages

- [Updates](Updates.md)
- [Move or uninstall](Move-or-Uninstall.md)
- [Configuration](Configuration.md)
- [Docker](Docker.md)
