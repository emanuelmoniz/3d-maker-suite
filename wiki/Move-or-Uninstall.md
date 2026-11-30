# Move or uninstall

How to move 3D Maker Suite to a new computer, and how to remove it, with or without your data.

## Before you start

Make sure you have a current backup and know where your data is. See [Backups and restore](Backups-and-Restore.md) and [Where your data is kept](Configuration.md#where-your-data-is-kept).

## Move to a new computer

A backup holds your database, photos, public address and saved logins, but not your project files. They move separately.

1. **Back up on the old computer.** Go to **Settings → Backup & export**, click **Back up now**, then **Download**. Stop the app afterwards, with **Stop server** at the top right of **Settings**, so nothing changes after the backup.
2. **Copy your project files.** Copy each project folder to the new computer. Keep the layout under each folder, because projects remember their place inside it. In Docker, mount the new folders, see [Docker](Docker.md#project-folders).
3. **Install on the new computer.** Install the same version as the old one, or a newer one. See [Choose how to run](Choose-How-to-Run.md).
4. **Restore.** Open the new install: its first page, **Create the admin account**, has **Restore from a backup** below the form. Upload the backup there, or copy it into the `backups` folder of the new data folder first. No account is needed first. See [Restore on a new or empty install](Backups-and-Restore.md#restore-on-a-new-or-empty-install). Sign in with your old accounts.
5. **Point to the new project folders.** The old folders are still listed and a scan reports them as missing. Their projects stay. Add the new folders in **Projects settings** (the gear on **Projects**), then use **Change project folder…** with **Move files from the previous folder to the new one** off.
6. **Set again what a backup doesn't hold:**
   - **Settings:** host and port in **Network**, and **Start at login** in **General**. The public address comes with the backup.
   - Nothing for slicers you installed from the app: they are installed again on their own after the restore. If one can't be, an alert says so, see [Backups and restore](Backups-and-Restore.md#what-a-backup-holds).
   - Environment variables or compose settings: copy them from the old computer. See [Configuration](Configuration.md).

Check the printers, prints and costs before you remove the old install.

### Connectors, if the hub is on

Connectors keep their pairing when the hub moves, because the backup holds it. Only the address changes. Do one of these:

- **Before the move,** set the new address as **Public address** in **Settings → Network** on the old computer. Every connector is told and tries it first, and switches once the hub answers there. Without a Public address, a new **Port** saved there is told too. See [Hub setup](Hub-Setup.md#give-the-hub-an-address).
- **After the move,** give each connector the new address: **Change hub address** on its own page, or a new `CONNECTOR_HUB_URL` for a NAS, server or container. See [Change the hub address](Connector-Setup.md#change-the-hub-address).

A connector that was offline during the change still keeps its old address. Give it the new one the same way.

To move a connector to a new computer instead of the hub, see [Move to a new computer](Connector-Setup.md#move-to-a-new-computer): the new computer takes the old one's place on the hub.

## Uninstall

Go to **Settings → About & updates** and click **Uninstall…** at the bottom. Only the Admin role sees it. What it offers depends on how you run the app:

| How you run it | What **Uninstall…** does |
|---|---|
| Installed app (Windows, macOS, Linux) | Removes it for you, see below |
| Docker | Shows the commands, see [Docker](#docker) |
| Source install | Shows the steps, see [Source install](#source-install) |

### Installed app

1. **Download a backup** in the dialog if you might want your data again. It makes a backup and downloads it.
2. Tick **Also delete my data (can't be undone)** only if you want the data folder gone too. It is off by default. The dialog shows which folder that is.
3. Click **Uninstall**. The app stops and the page says it is being removed. You can close the tab.

It removes the program, its menu entry and its **Start at login** entry. On macOS it also removes **3D Maker Suite** from Applications. Without the box ticked, your data stays: install again later and carry on where you were.

On Windows you can also uninstall from **Settings → Apps → Installed apps → 3D Maker Suite → Uninstall**. It stops the running app first, removes **Start at login**, and asks **Also delete the data?** (default No).

### Docker

A container can't remove itself. In the folder with the compose file, run one of these:

| Command | What goes |
|---|---|
| `docker compose down` | The container. The `app-data` volume and your data stay |
| `docker compose down -v` | The container and the `app-data` volume with all your data. If you mounted a folder instead, delete that folder by hand |

### Source install

1. Stop the app with **Stop server** at the top right of **Settings**.
2. Delete the folder you cloned.
3. To delete your data too, delete the data folder. **Uninstall…** shows its path, and [Remove your data too](#remove-your-data-too) lists where it is.

### An older install

An install from before version 6.3.0 can't remove itself yet, and **Uninstall…** says so. Run this version's installer once, then use **Uninstall…** again. Or remove it by hand:

| System | Remove the program |
|---|---|
| Windows | **Settings → Apps → Installed apps → 3D Maker Suite → Uninstall** |
| macOS | Drag **3D Maker Suite** from Applications to the Trash, then delete `~/Library/Application Support/3d-maker-suite/install` and `~/Library/LaunchAgents/com.3dmakersuite.login.plist` |
| Linux | Delete `~/.local/share/3d-maker-suite/install`, `~/.local/share/applications/3d-maker-suite.desktop` and `~/.config/autostart/3d-maker-suite.desktop`. If `XDG_DATA_HOME` is set, use that folder instead of `~/.local/share` |

## Remove your data too

This can't be undone. Download a backup first if you might want it back.

On an installed app, tick **Also delete my data** in **Uninstall…**. Otherwise delete this folder by hand:

| System | Data folder |
|---|---|
| Windows | `%APPDATA%d-maker-suite` |
| macOS | `~/Library/Application Support/3d-maker-suite` |
| Linux | `$XDG_DATA_HOME/3d-maker-suite`, or `~/.local/share/3d-maker-suite` |
| Source install | The data folder for your system above, or the folder in `APP_DATA_DIR` |
| Docker | `docker compose down -v` also deletes the `app-data` volume. If you mounted a folder instead, delete that folder |

If `APP_DATA_DIR` is set, the data is in that folder instead, and **Also delete my data** deletes that one.

Your project files are never touched. They stay where they are.

## Limits and tips

- The saved logins are encrypted with `secret.key` in the data folder. Without that file, a backup or copy of the database can't read them.
- If the hub is on, connectors keep their pairing when it moves, see [Connectors, if the hub is on](#connectors-if-the-hub-is-on). Pair a connector again only if you start the new hub without the old one's backup.

## Problems and fixes

- **The old install still starts at login.** **Uninstall…** and the Windows uninstaller remove that entry. If an install was removed by hand: on Windows, remove **3D Maker Suite** under **Settings → Apps → Startup**; on macOS, delete `~/Library/LaunchAgents/com.3dmakersuite.login.plist`; on Linux, delete `~/.config/autostart/3d-maker-suite.desktop`.
- **Uninstall… says the app couldn't start its removal.** The install folder is missing its uninstall file. Run this version's installer once, or remove it by hand, see [An older install](#an-older-install).
- **The new install shows missing folders.** Add the new project folders and use **Change project folder…**.
- **A restore on the new computer is refused.** The new version is older than the backup's. Install a newer one.

## Related pages

- [Backups and restore](Backups-and-Restore.md)
- [Updates](Updates.md)
- [Choose how to run](Choose-How-to-Run.md)
- [Configuration](Configuration.md)
