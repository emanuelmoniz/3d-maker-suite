# Connector setup

The connector is a small program that joins a computer to your [hub](Hub-Setup.md). This page shows how to install it on Windows, macOS and Linux (also a Raspberry Pi, a Linux server or a Windows Server with nobody signed in), or in Docker on a NAS or a server, pair it, keep it up to date and remove it.

## Who can use it

Anyone can install the connector. Only an admin of the hub can make the pairing code. The computer then acts as the user the code was made for, with that user's rights.

## What the connector does

Once paired, a computer can do any of these. An admin or the computer's own user turns each one on, on the computer's page in **Hub management**:

- **Send projects to server.** The computer shares folders, and the hub lists their projects.
- **Get projects from server.** Hub projects you pick are kept in the computer's sync folder, `3D Maker Suite` in your home folder. Save in your slicer as usual and the hub gets the change.
- **Slicer presets.** The computer sends the presets saved in its slicer to the hub, and receives the hub's.
- **Reach printers and spool libraries.** It reads printers and a Spoolman on its network for a hub that can't reach them, also when you ask the hub to [read a printer now](Printers.md#loaded-spools).
- **Slice for the hub.** It runs a slicer when the hub asks it to.

It also reports its name, system, version, disk use and slicers, so the hub can show them on the computer's page. By default a new computer receives nothing from the server until you pick what it gets.

## Before you start

- **The hub is on,** and you have its address, see [Hub setup](Hub-Setup.md).
- **An admin** makes you a pairing code, or you are the admin.
- **The right computer.** Windows 64-bit, a Mac (Apple silicon or Intel), or a 64-bit Linux computer: x64, or ARM64 such as a Raspberry Pi 4 or 5 with a 64-bit system. With a desktop you pair on the connector's page in a browser on the same computer. With no desktop, see [Linux with no desktop](#linux-with-no-desktop) and [Windows Server](#windows-server). A NAS, or a server with Docker, runs the connector as a container, see [Docker: a NAS or a server](#docker-a-nas-or-a-server). If the hub itself runs on the NAS, you don't need a connector there: mount the NAS folders into the hub as hub folders, see [Docker](Docker.md#on-a-nas).
- **The same version as the hub.** Download the connector from the same release as the hub. If it is older, it updates itself when it pairs.
- **No hub on the same computer.** The connector doesn't start where a hub is running.

## Download

1. Open the [releases page](https://github.com/emanuelmoniz/3d-maker-suite/releases) and pick the release that matches your hub.
2. Download the connector file for your system. `<version>` is the release tag, such as `v6.1.0`.

| System | File |
|---|---|
| Windows | `3d-maker-suite-connector-<version>-windows-x64-setup.exe` |
| macOS, Apple silicon | `3d-maker-suite-connector-<version>-macos-arm64.dmg` |
| macOS, Intel | `3d-maker-suite-connector-<version>-macos-x64.dmg` |
| Linux, x64 | `3d-maker-suite-connector-<version>-linux-x64.tar.gz` |
| Linux, ARM64 (Raspberry Pi) | `3d-maker-suite-connector-<version>-linux-arm64.tar.gz` |

3. Optional: check the file against `SHA256SUMS` from the same release. Run `sha256sum -c SHA256SUMS --ignore-missing`, or `Get-FileHash` in PowerShell.

Take care to pick files with `connector` in the name. The files without it are the app itself.

## Install

### Windows

1. Double-click the setup file. Windows may show a warning, see [Warnings you will see](#warnings-you-will-see).
2. Choose if you want a desktop icon. Starting at sign-in isn't a choice: the connector only helps while it runs, so the installer always turns it on.
3. Finish the setup. It installs for your user only, with no administrator rights, in `%LOCALAPPDATA%\Programs\3D Maker Suite Connector`.
4. Leave **Launch 3D Maker Suite Connector** ticked on the last page.

### macOS

1. Open the `.dmg`.
2. Drag **3D Maker Suite Connector** onto **Applications**.
3. Open it from Applications. macOS may show a warning, see [Warnings you will see](#warnings-you-will-see). Once it runs, it turns on starting at login by itself.

### Linux

1. Unpack the archive:

```bash
tar -xzf 3d-maker-suite-connector-<version>-linux-x64.tar.gz
```

On an ARM64 computer, use the `linux-arm64` file.

2. Go into the unpacked folder and run the install script:

```bash
cd 3d-maker-suite-connector
./install.sh
```

3. Open **3D Maker Suite Connector** from your application menu. Once it runs, it turns on starting at login by itself.

The script needs no administrator rights. Running a newer `install.sh` updates the install.

### Linux with no desktop

Use this on a Raspberry Pi or a Linux server you reach over SSH, where nobody signs in at a screen and there is no application menu. The connector runs as a service: it starts when the machine boots, and comes back by itself after a crash. It needs a 64-bit Linux with systemd, x64 or ARM64.

1. On the hub, press **Pair a device** in [Hub management](Hub-Management.md#pairing) and choose **A NAS, server or container**. The code works once, for 24 hours, and the dialog shows the commands below with your hub's address and the code filled in, under **Linux service**.
2. On the machine, download the connector file for its system (see [Download](#download)) and unpack it as above.
3. Go into the unpacked folder and install it as a service, with the hub's address and the code:

```bash
cd 3d-maker-suite-connector
./install.sh --headless --hub-url https://maker.example.com --pairing-code AB12-CD34 --name "Workshop Pi"
```

`--name` is optional. It starts as the machine's name.

4. If the script prints a `sudo loginctl enable-linger <your user>` line, run it once. Without it the service stops when you sign out, and doesn't start at boot.
5. In **Hub management** the machine shows **Online**.

What the script does:

- It installs the connector in the same folder as on a desktop and adds a user service, `~/.config/systemd/user/3d-maker-suite-connector.service`, that starts at boot. It adds no application menu entry and no start-at-login file.
- It needs no administrator rights, except for the `loginctl` line above.
- The address and the code are kept in the service file, which only your user can read. The first start pairs with them. The pairing stays in the connector's data folder, so after that the code is ignored.
- If the hub moves, run `./install.sh --headless --hub-url <new address>` with the new address only. The connector keeps its pairing, see [Change the hub address](#change-the-hub-address).
- If the hub is off or can't be reached yet, the connector tries again. If the hub refuses the code (wrong, used or expired), the connector keeps running, unpaired, and writes one line about it in the log. Make a new code and run `install.sh --headless` again with it. A code that was refused is never sent twice.
- It runs as your user, so the files it creates in your folders belong to you.

To look at it:

```bash
systemctl --user status 3d-maker-suite-connector
journalctl --user -u 3d-maker-suite-connector
```

The connector's own log is `logs/server.log` in its install folder. **Stop connector** in the hub, or `systemctl --user stop 3d-maker-suite-connector`, keeps it stopped until you run `systemctl --user start 3d-maker-suite-connector` or the machine restarts. If the connector crashes or is killed, it starts again after 5 seconds, then waits longer after each new crash, up to 5 minutes. systemd starts it again if its launcher is killed. Running a newer `install.sh --headless` without the address and code updates the install and keeps the ones the service has.

### Docker: a NAS or a server

Use this on a NAS (Synology, QNAP, Asustor) or any server with Docker, x64 or ARM64. It is the way for a NAS, because a NAS doesn't let you add services. The connector runs isolated in its container: it sees only the folders you mount, runs as the user you choose, and listens on nothing outside the container. It joins a hub that runs somewhere else. It is never a hub itself.

1. On the hub, press **Pair a device** in [Hub management](Hub-Management.md#pairing) and choose **A NAS, server or container**. The code works once, for 24 hours. Pick **Docker**: the dialog shows this compose file with your hub's address and the code filled in, and a **Copy compose file** button.
2. Save this as `docker-compose.connector.yml` on the NAS or server, and put in your hub's address and the code:

```yaml
services:
  connector:
    image: ghcr.io/emanuelmoniz/3d-maker-suite-connector:latest
    restart: unless-stopped
    network_mode: host
    environment:
      CONNECTOR_HUB_URL: http://your-hub:4300
      CONNECTOR_PAIRING_CODE: AB12-CD34
      # CONNECTOR_NAME: My NAS
      # PUID: 1000
      # PGID: 1000
    volumes:
      - connector-data:/data
      # - type: bind
      #   source: /volume1/3d-files
      #   target: /projects/files
      #   bind:
      #     propagation: rslave
volumes:
  connector-data:
```

3. Start it:

```bash
docker compose -f docker-compose.connector.yml up -d
```

4. In **Hub management** the machine shows **Online**.

What the lines do:

| Line | What it does |
|---|---|
| `image` | The connector's image, for x64 and ARM64. `:latest` is the newest stable release, `:X.Y.Z` one exact release and `:dev` the newest pre-release. Use the same version as the hub |
| `network_mode: host` | The connector finds a Bambu printer by the printer's announcement on your network, which a container with its own network can't hear. It also has no ports to publish. Its page listens on the machine's own loopback only, so nothing is reachable from the network |
| `CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE` | The hub's address and the code. The first start pairs with them. A new address later moves the paired connector there |
| `CONNECTOR_NAME` | The name in Hub management. It starts as the machine's name |
| `PUID`, `PGID` | Optional. The user the connector runs as, so the files it creates in your folders belong to you and not to `root`. Find the numbers with `id` over SSH, or on the NAS's user page. Set only one and the other takes the same number. Without them it runs as `root` |
| `connector-data:/data` | A volume that keeps the pairing and the connector's own files. It stays when you update the image |
| the bind mount | A folder of 3D files, which the connector shares with the hub. The path inside the container, `/projects/files`, is what you add in the hub. `rslave` makes a share that the machine mounts later show up inside the container too. Some NAS apps have no setting for it: there, restart the container after mounting a share |

What to know:

- **The pairing stays.** It is kept in the volume, so a restart, an update of the image and a container made again on the same volume all stay paired. The code is ignored after the first start. You can leave it in the file or delete it.
- **The hub moved.** Put the new address in `CONNECTOR_HUB_URL` and run `up -d` again. The connector keeps its pairing, see [Change the hub address](#change-the-hub-address). An address you leave unchanged never undoes one the hub told the connector since.
- **A wrong, used or expired code.** The connector keeps running, unpaired, and writes one line about it in its log (`docker compose -f docker-compose.connector.yml logs`). Make a new code, put it in the file and run `up -d` again. A code that was refused is never sent twice.
- **A printer you type an address for.** Bridge networking works for that: take out `network_mode: host`. A hub on the same machine is then reached at the machine's address on your network, not `localhost`.
- **Not next to a hub.** The connector doesn't start in host networking on a machine where a hub runs, because there is one hub per machine. A hub that runs on the NAS reads its folders itself.
- **Removing it.** A container can't remove itself: revoke it in Hub management, then run `docker compose -f docker-compose.connector.yml down`, see [Remove a container](#remove-a-container).
- **Updates.** The connector in a container doesn't update itself. When the hub is newer, the machine shows **Outdated** in Hub management, and its page shows this command with a **Copy command** button. In the folder with your compose file, run `docker compose -f docker-compose.connector.yml pull` and then `up -d` again.
- **Shares.** A folder on the NAS's own disk, which is where a NAS keeps its shared folders, sends change events to the connector, also in new subfolders. A share that the machine mounts from another computer sends events only for changes made through that mount. The folder shows **Rescanned only**, and the hub's scheduled rescan finds the rest, see [Network shares and live updates](Project-Folders.md#network-shares-and-live-updates).
- **A share that comes back.** If a share drops and is mounted again, the connector notices within a minute, watches it again and reads what changed. While it is gone the folder shows **Missing** and is skipped.
- **A read-only mount.** Add the bind mount with `read_only: true` (or mount the share read-only) and the folder shows **Read-only**. The hub reads and scans it, and says so when you try to upload, create or delete.
- **A share mounted after the container started.** Without `rslave` the container doesn't see it. If your NAS app can't set it, restart the container after the share is mounted.
- **A big folder.** The connector reads project folders a few at a time, so a folder with thousands of projects doesn't stop it answering the hub.

### Windows Server

Use this on a Windows Server where the connector should run from boot, with nobody signed in, also on Server Core with no desktop. The connector runs as a scheduled task, `3D Maker Suite Connector`, which starts it at boot. It runs as one of these two accounts:

- **The administrator who installs it.** No password is stored. The connector runs without its administrator rights. It can't reach network shares, because Windows gives a task without a password no network credentials.
- **An account you name, with its password.** Use this when a project folder is on a network share (`\\nas\share`), see [Network shares](#network-shares). The account doesn't need to be an administrator.

Windows Server x64 only. The setup installs for all users, so it needs an administrator and the `/ALLUSERS` switch.

1. On the hub, press **Pair a device** in [Hub management](Hub-Management.md#pairing) and choose **A NAS, server or container**. The code works once, for 24 hours. Pick **Windows Server**: the dialog shows the silent setup line below, with your hub's address and the code filled in, and the `/ACCOUNT` and `/PASSWORDFILE` switches for a named account.
2. Download the Windows connector file (see [Download](#download)) to the server.
3. In an administrator PowerShell, in the folder with the file, run the setup in one of these two ways.

**With a desktop.** Run it with `/ALLUSERS` and follow the pages. On **Pair with the hub**, fill in the hub address, the code and the name. **Run as** starts as your own account. Change it and fill in **Its password** to run as another account.

```powershell
.\3d-maker-suite-connector-<version>-windows-x64-setup.exe /ALLUSERS
```

**Server Core, or any server from the command line.** Run it silently, with the hub address and the code:

```powershell
.\3d-maker-suite-connector-<version>-windows-x64-setup.exe /VERYSILENT /SUPPRESSMSGBOXES /ALLUSERS /HEADLESS /HUBURL=https://maker.example.com /PAIRINGCODE=AB12-CD34 /NAME="Workshop server"
```

`/NAME` is optional. It starts as the server's name. To run as another account, add `/ACCOUNT` and `/PASSWORDFILE`, see [Network shares](#network-shares).

4. In **Hub management** the server shows **Online**.

If you double-click the setup file without `/ALLUSERS`, it installs a desktop connector for you only. Ticking **Start at boot with nobody signed in (headless)** there only tells you to run it again with `/ALLUSERS`. A silent `/HEADLESS` without `/ALLUSERS` stops with exit code 1. If this account already has a desktop connector, uninstall it first. Two connectors on one computer would get in each other's way.

What the setup does:

- It installs the connector for all users in `C:\Program Files\3D Maker Suite Connector` and adds the task. It adds no Start-menu entry, no desktop icon and no start at sign-in. The account the task runs as gets the right to change that folder, which updates need.
- The address and the code are kept in the task, which only administrators can read. The first start pairs with them. After that the code is ignored. A code the hub refused is never sent twice, as on Linux.
- If the hub moves, run the setup again with `/ALLUSERS /HEADLESS /HUBURL=<new address>` only. The connector keeps its pairing, see [Change the hub address](#change-the-hub-address). A task with a named account needs its `/PASSWORDFILE` again.
- The files the connector creates belong to the account it runs as. Its data is in that account's `%APPDATA%\3d-maker-suite-connector`, for example `C:\Users\svc-maker\AppData\Roaming\3d-maker-suite-connector`.

If the task couldn't be added, the setup ends with exit code 8. The reason is in `logs\headless-task.log` in the install folder:

| Message in the setup | What to do |
|---|---|
| **can't sign in with that password** | The password is wrong, or the account is disabled, locked or expired. Run the setup again with the right password |
| **There is no account** | Check the name: `DOMAIN\name`, or `.\name` for an account on this server |
| **managed service account (gMSA)** | A gMSA isn't supported yet. Use an account with a password |
| **Run setup again with the password** | The task runs as a named account. Changing the hub address, the code or the name needs its password again |
| **A policy doesn't let … run as a batch job** | On a domain, the group policy sets **Log on as a batch job**. Add the account there, then run the setup again |

To look at it, and to stop and start it:

```powershell
Get-ScheduledTask -TaskName "3D Maker Suite Connector" | Get-ScheduledTaskInfo
Stop-ScheduledTask -TaskName "3D Maker Suite Connector"
Start-ScheduledTask -TaskName "3D Maker Suite Connector"
```

The connector's own log is `logs\server.log` in its install folder. **Stop connector** in the hub, or `Stop-ScheduledTask`, keeps it stopped until you run `Start-ScheduledTask` or the server restarts. If the connector crashes or is killed, it starts again after 5 seconds, then waits longer after each new crash, up to 5 minutes. If its launcher (the `nodew.exe` that runs `launcher.mjs`) is killed, it stays stopped until `Start-ScheduledTask` or the next boot: the task can't restart it. `Start-ScheduledTask` right after `Stop-ScheduledTask` is fine: the new start waits up to 15 seconds for the old one to end. Running a newer setup with `/ALLUSERS /HEADLESS` but without `/HUBURL` and `/PAIRINGCODE` updates the install. It keeps the address, the code, the name and the account the task has, and doesn't need the password.

#### Network shares

A project folder on a network share (`\\nas\share\Models`) needs the connector to run as an account with its password. A task without a password has no network credentials, so the share isn't reached. Use an account that can open the share. On a domain, that is a domain account with rights on the share and its folders. With a NAS, it is a local account on the server whose name and password match a user on the NAS.

On a server with a desktop, enter the account in **Run as** and its password in **Its password**. From the command line, write the password to a file first, so it isn't left in the command history, and pass the file. The setup reads the file and deletes it:

```powershell
$p = Read-Host "Password of CORP\svc-maker" -AsSecureString
$f = New-TemporaryFile
[IO.File]::WriteAllText($f, [Net.NetworkCredential]::new("", $p).Password)
.\3d-maker-suite-connector-<version>-windows-x64-setup.exe /VERYSILENT /SUPPRESSMSGBOXES /ALLUSERS /HEADLESS /HUBURL=https://maker.example.com /PAIRINGCODE=AB12-CD34 /ACCOUNT=CORP\svc-maker /PASSWORDFILE=$f
```

`/ACCOUNT` is `DOMAIN\name`, or `.\name` for an account on this server. On a server that already runs the connector, leave out `/HUBURL` and `/PAIRINGCODE`.

- **What the setup changes.** Windows stores the password with the task, as it does for any task that runs with a password. It never appears in a log or in the task. The account gets the right **Log on as a batch job**, which a task needs, and the right to change the install folder. The uninstaller takes the right back if the setup granted it.
- **Switching account.** Run the setup again with the new account. The connector stays the same machine on the hub: the setup hands its data over to the new account, and its project folders and settings stay. The sync folder starts empty in the new account's home folder and fills again. To go back to the administrator, give your own account and no password.
- **A password change stops it.** If the account's password changes or expires, Windows can't start the task, and **Hub management** shows the machine offline. Run the setup again with `/PASSWORDFILE` and the new password. Nothing else is needed.
- **On a domain,** a group policy that sets **Log on as a batch job** replaces the right the setup grants. Add the account to that policy.
- **Not supported yet:** a group managed service account (gMSA), which has no password to give.
- **Change events.** The connector watches a folder on a share as any other. The folder shows **Rescanned only**, because changes made on the NAS by another computer may not arrive, and the scheduled rescan finds them, see [Network shares and live updates](Project-Folders.md#network-shares-and-live-updates).

## Warnings you will see

The installers are not code-signed, so your system warns once. Updates the connector downloads itself don't warn again.

- **Windows.** **Windows protected your PC** (SmartScreen) appears. Click **More info**, then **Run anyway**.
- **macOS 15.** It says the app can't be opened. Open the app once, go to **System Settings → Privacy & Security** and click **Open Anyway**. Or run this in Terminal:

```bash
xattr -dr com.apple.quarantine "/Applications/3D Maker Suite Connector.app"
```

- **Linux.** No warning.

## Pair the computer

Pairing links the connector to the hub. You do it once per computer.

On the hub:

1. Sign in as an admin and open **Settings → Hub management**.
2. Click **Pair a device**.
3. Pick the user the computer will act as. It gets that user's rights.
4. Click **Create code**.
5. Click **Copy code**, or write it down. It looks like `AB12-CD34`, works once, for 10 minutes, and is shown only once. This is the code for a computer with a screen. For a NAS, server or container, see [Hub management](Hub-Management.md#pairing).

On the computer:

1. Open **3D Maker Suite Connector** from the Start menu, Applications or the application menu. Your browser opens on the connector's page, <http://127.0.0.1:4301>. Until it is paired, this page shows **Pair with your hub**.
2. Fill in the form, then click **Pair**.
3. The browser goes on to the computer's page on the hub. In **Hub management** the computer shows **Online**.

| Field | What to put | Required | Example |
|---|---|---|---|
| **Hub address** | The address you open the web app at, starting with `http://` or `https://` | Yes | `https://maker.example.com` |
| **Pairing code** | The code from **Hub management**. Capitals and the dash are optional | Yes | `AB12-CD34` |
| **Device name** | How the computer is listed in **Hub management**. It starts as the computer's name | No | `Workshop PC` |

After 5 wrong codes, pairing is locked for 15 minutes.

## The connector's own page

Open it from <http://127.0.0.1:4301/local>. It only opens on the computer itself. It shows:

| Item | What it tells you |
|---|---|
| **Hub** | The address it reaches the hub at |
| **Device** | The name the hub knows it by |
| **User** | The user the computer acts as |
| **State** | **Online**, **Connecting…**, **Offline, retrying** or **The hub is turned off on this server** |
| **Connector version** | The version that runs now |
| **Sync folder** | The folder where hub projects are kept, `3D Maker Suite` in your home folder |
| **Project roots watched** | How many folders it keeps an eye on |
| **Sync** | **Up to date**, **Syncing…**, **Paused** or **Something didn't sync**, and how many changes wait |

The buttons are:

- **Open on the hub.** Opens the computer's page in the web app.
- **Open sync folder.** Opens the sync folder.
- **Delete on the hub too** and **Restore them.** They show only when the sync is paused, see [Deleted files](#deleted-files).
- **Change hub address.** See [Change the hub address](#change-the-hub-address).
- **Change user.** See [Change the computer's user](#change-the-computers-user).
- **Restart server** and **Stop server.**
- **Unpair** and **Remove this computer…**. See [Unpair or remove it](#unpair-or-remove-it).

Every other setting is on the computer's page in the web app, not here.

## Change a setting

Open **Settings → Hub management** and click the computer. Its page holds everything: its name, its user, **Local page port**, **Start with the computer**, the slicers, and the switches from [What the connector does](#what-the-connector-does). The page needs the connector online, so it can change a setting at once.

A new port applies after **Restart connector**.

## Deleted files

If a computer deletes a lot of files from one hub folder at once, the connector holds the deletes, so a mistake can't empty a folder. Its sync shows **Paused**, and **Hub management** says so too. Open the connector's page and choose:

- **Delete on the hub too.** The files go to the hub's trash.
- **Restore them.** The hub's files come back to the computer.

Nothing is deleted for good. The limit is set in the hub's **Settings** in **Hub management**.

## Change the hub address

A connector keeps its pairing when the hub gets a new address. Usually there is nothing to do: when an admin sets a new **Public address** in **Settings → Network**, the hub tells every connector, and each one switches once the hub answers there, see [Hub setup](Hub-Setup.md#when-the-address-changes).

Give it the address yourself when the hub moved before the connector heard it, for example to a new computer:

1. On the connector's page, click **Change hub address**.
2. Enter the address you now open the web app at, and click **Change address**.

The connector checks that a hub answers there and knows this computer, then reconnects. Its name, user, folders and settings stay. It knows the computer if it is the same hub, or a hub restored from its backup.

On a computer with no screen, give the new address the way you gave the first one, and the connector moves at its next start:

| Install | How |
|---|---|
| Linux with no desktop | `./install.sh --headless --hub-url <new address>` |
| Docker | The new address in `CONNECTOR_HUB_URL`, then `docker compose -f docker-compose.connector.yml up -d` |
| Windows Server | The setup again with `/ALLUSERS /HEADLESS /HUBURL=<new address>` (and `/PASSWORDFILE` for a named account) |

If the hub there can't be reached yet, the connector tries again, and keeps trying the old address meanwhile.

What the page can say:

| Message | What to do |
|---|---|
| **Could not reach a hub at this address.** | Check the address and that the hub is running |
| **This server has the hub turned off.** | Turn **Hub** on in **Settings → General** on the hub |
| **The hub at this address doesn't know this connector** | It is another hub, started without the old one's backup. Click **Pair with this hub** and pair with a new code from its **Hub management**. A connector with no screen unpairs by itself and pairs with a new `CONNECTOR_PAIRING_CODE` |

## Change the computer's user

Use this to make the computer act as someone else, without pairing again.

1. In **Hub management**, open the computer and click **Change user**. Pick the user and click **Copy code**.
2. On the connector's page, click **Change user** and enter the code. The hub must be online.
3. Choose what happens to the projects in this computer's folders: **Move to the new user** or **Stay with their owner**. Then confirm.

The computer keeps its name, folders and settings. After 5 wrong codes, wait 15 minutes.

## Move to a new computer

A new computer can take the old one's place on the hub, so nothing has to be set up again. It keeps the old computer's name, user and switches, its shared folders and their projects, its picks, the printers and spool libraries it reaches, its slicers and its part in the slicers catalog.

1. Let the old computer finish syncing: on its page, **Sync** says **Up to date**.
2. Copy the shared folders to the new computer. Keep the layout inside each one, because the projects are found again by their place in the folder. The drive or the folder's own path may change. The sync folder (`3D Maker Suite`) doesn't need copying: it downloads again.
3. [Install](#install) the connector on the new computer.
4. In **Hub management**, open the old computer and click **Replace with a new computer**. Choose where the new connector runs, and click **Create code**. The **Steps for the move** link opens this section.
5. Pair the new computer with that code, on its page as in [Pair the computer](#pair-the-computer), or for a NAS, server or container with the commands the dialog shows (`CONNECTOR_PAIRING_CODE`). It keeps the old computer's name, whatever name you type.
6. On the computer's page in the web app, look at **Shared folders** in **Projects**. Each says **Found** or **Not on this computer**. For one that isn't there, click **Change path** and enter where it is now, for example `D:\3D` instead of `C:\3D`. The project folders inside it move along, also from Windows to a Mac or Linux.
7. Remove the old computer with **Remove this computer…**, see [Unpair or remove it](#unpair-or-remove-it). Leave **Also delete the sync folders** off while you still copy from it.

What happens then:

- As soon as the new computer pairs, the old one loses access and shows **This device was removed from the hub. Pair it again to reconnect.** What it hadn't synced by then stays only on its disk.
- A slicer the hub installed on the old computer is installed again on the new one, at the same version. A slicer that was installed on the old computer is looked for on the new one. If there is none, the worker in **Settings → Integrations** says no slicer is set, until you pick one.
- The code works once: 10 minutes for a computer with a screen, 24 hours for a NAS, server or container. Only the latest code made for a computer works, and it isn't listed under **Unused pairing codes**.

To move the hub itself, see [Move or uninstall](Move-or-Uninstall.md).

## Updates

The connector follows the hub's version. After you update the hub, each connector downloads the same version (the file for its own system, ARM64 Linux included) and restarts by itself when it reconnects. The release file is checked against `SHA256SUMS` first.

In **Hub management** a computer that isn't on the hub's version shows **Outdated**. If the update failed it shows **Update failed**, with the reason: the download failed, or the new version didn't start and the connector went back to the old one. Click **Update now** on its page to try again at once. The hub raises an alert if a computer is still on another version 15 minutes after it connected.

## Restart and stop

- On the computer's page in the web app: **Restart connector** and **Stop connector**. The computer has to be online.
- On the connector's page: **Restart server** and **Stop server**.

A stopped connector keeps the computer offline for the hub until you start it again from the Start menu, Applications or the application menu, or until the next sign-in. A headless one stays stopped until its service ([Linux](#linux-with-no-desktop)) or task ([Windows Server](#windows-server)) is started again, or the machine restarts.

## Unpair or remove it

**Unpair.** On the connector's page, click **Unpair** and confirm. The connector asks the hub to remove the computer, so it leaves **Hub management** at once, and then forgets the hub. Its files stay where they are. If the hub can't be reached, the page says so: the connector is unpaired anyway, and the hub keeps listing the computer as offline until an admin presses **Revoke**.

**Revoke.** An admin can remove a computer from the hub: in **Hub management** choose **Revoke**. It takes the computer off the list at once and ends its access, also when the computer is switched off or gone for good. The connector shows **This device was removed from the hub. Pair it again to reconnect.** To use it again, make a new code and pair.

**Remove this computer.** On the connector's page, click **Remove this computer…**. The connector unpairs, as above, and then deletes the program, its menu entry and its start at sign-in. Two boxes, both off:

- **Also delete the connector's data.** Its settings and the slicers it installed.
- **Also delete the sync folders.** The `3D Maker Suite` folder in your home folder. It is greyed out while changes haven't reached the hub yet (the page says how many), while the sync has an error and while the hub can't be reached, because then nothing tells whether every file got there. Wait for the sync to finish and try again.

Your project files are never touched. The button is missing on an install made before version 6.3.0, which says **This install can't remove itself**: run the installer of the current version once, then try again, or use the table below. A connector run from source or in Docker has no button either.

From a terminal, or when the connector doesn't run, remove it with the system's own way:

| System | How to remove it |
|---|---|
| Windows | **Settings → Apps → Installed apps → 3D Maker Suite Connector → Uninstall**. It stops the connector, unpairs it with the hub, stops it starting at sign-in and asks **Also delete the data?** (No is the default). Silent: `unins000.exe /VERYSILENT /DELETEDATA=yes /DELETESYNC=yes` (both are optional, and `/DELETESYNC` is never asked) |
| macOS | In Terminal: `"/Applications/3D Maker Suite Connector.app/Contents/Resources/install.sh" --uninstall`, with the path of the app. It stops and unpairs the connector, then deletes the app, its start at login and its program folder |
| Linux | `~/.local/share/3d-maker-suite-connector/install/install.sh --uninstall`. It stops and unpairs the connector, then deletes the program folder, the menu entry and the start at sign-in |
| Linux, with no desktop | The same command. It also stops and deletes the service, and leaves `loginctl enable-linger` as it is, since other services may need it |
| Windows Server, headless | **Settings → Apps → Installed apps → 3D Maker Suite Connector → Uninstall**, or `& "$env:ProgramFiles\3D Maker Suite Connector\unins000.exe" /VERYSILENT` in an administrator PowerShell. It stops the connector, has it unpair itself (also when it runs as another account), removes the task and takes back the **Log on as a batch job** right if the setup granted it |
| Docker | See [below](#remove-a-container) |

On macOS and Linux the script asks about the data and the sync folder in a terminal, with No as the answer, or takes `--delete-data` and `--delete-sync`. `--yes` asks nothing.

### Remove a container

A container can't remove itself. In **Hub management** open the computer and press **Revoke**: the dialog shows the commands. Then, in the folder with its compose file, run:

```sh
docker compose -f docker-compose.connector.yml down
```

The pairing stays in the volume. Add `-v` to delete the volume too. A folder you mounted from the NAS, with the connector's data or your projects, is deleted by hand if you want it gone.

To remove everything of a desktop install by hand instead, delete the data folder (see the table below) and the `3D Maker Suite` folder in your home folder. The data folder holds the pairing, so the computer is unpaired once it is gone, but the hub keeps listing it until an admin presses **Revoke**.

## For company IT

| System | Program | Data and logs |
|---|---|---|
| Windows | `%LOCALAPPDATA%\Programs\3D Maker Suite Connector`, logs in `logs\` | `%APPDATA%\3d-maker-suite-connector` |
| macOS | `/Applications/3D Maker Suite Connector.app` | `~/Library/Application Support/3d-maker-suite-connector`, logs in `install/logs/` |
| Linux | `~/.local/share/3d-maker-suite-connector/install`, logs in `logs/` | `~/.local/share/3d-maker-suite-connector` |
| Linux, with no desktop | the same, run by the user's systemd through `~/.config/systemd/user/3d-maker-suite-connector.service` (with linger) | the same |
| Windows Server, headless | `C:\Program Files\3D Maker Suite Connector` (all users), logs in `logs\`, run at boot by the scheduled task `3D Maker Suite Connector` without elevation: as the installing administrator with no stored password (S4U), or as a named account with its password stored by Windows | `%APPDATA%\3d-maker-suite-connector` of the account it runs as |

- **Allow by hash.** Every release file is in `SHA256SUMS`. You can also verify one with `gh attestation verify <file> -R emanuelmoniz/3d-maker-suite`.
- **Network.** The connector connects out to the hub (HTTPS, or HTTP on a LAN) and to GitHub releases for updates. It also reaches the printers and the spool library the hub gives it, on their web or MQTT port. Its own page listens on `127.0.0.1:4301` only.
- **No admin rights.** The installers write only in the user's folders. The one exception is the Windows Server headless install, which an administrator runs for all users (`/ALLUSERS`). It adds the scheduled task, and for a named account the **Log on as a batch job** right and the right to change the install folder.
- **Secrets.** The computer's token and the printers' keys are stored encrypted and are never logged.
- **More.** What a connector can and can't do is on [Hub setup](Hub-Setup.md#for-company-it).

## Limits and tips

- **A NAS runs the connector in Docker.** A NAS can't add services, so it uses the container, see [Docker: a NAS or a server](#docker-a-nas-or-a-server). Windows (Windows Server too), macOS, Linux x64 and Linux ARM64 have installers or archives.
- **Windows Server, headless: network shares need a named account.** As the installing administrator the task has no network credentials, so a folder on `\\nas\share` isn't reached. Run it as an account with its password, see [Network shares](#network-shares). A gMSA isn't supported yet. Windows on ARM has no headless install.
- **ARM can't slice.** A connector on ARM can't be a slice worker.
- **One hub per computer,** and one pairing per computer.
- **Starts at login.** The connector has no tray icon and no window. Its Start-menu or application-menu entry opens the hub's page for the computer, or the pair page before it is paired. When the hub can't be reached, it opens the connector's own page.
- **Index a shared folder from one connector only.** If two connectors share the same network folder, every project shows twice.
- **Keep cloud files on the computer.** A cloud drive's online-only files make a scan download everything. Set the folder to **always keep on this device** first.
- **Versions in a shared folder.** The app keeps older versions only of files uploaded through it. For saves from a slicer or a network share, use your storage's own history.

## Problems and fixes

- **The pair page says it can't reach the hub.** Check the address and that the hub is running. With `APP_ALLOWED_HOSTS` set on the hub, the name you typed must be in the list.
- **The pair page says the code is wrong, used or expired.** A code works once, for 10 minutes (24 hours for a NAS, server or container). Make a new one, or check **Unused pairing codes** in Hub management.
- **The pair page says the hub is turned off.** Turn **Hub** on in **Settings → General** on the hub.
- **Too many wrong codes.** Wait 15 minutes, then try again.
- **The connector doesn't start.** A hub may be running on the same computer, or the connector's data folder is the hub's data folder. The log says which. Find it in the table above.
- **The computer shows Offline in Hub management.** The connector is stopped, the computer is asleep, or it can't reach the hub. Start it from the menu, and check the network.
- **The hub moved and the connector shows Offline, retrying.** Give it the new address, see [Change the hub address](#change-the-hub-address).
- **Update failed.** Read the reason on the computer's page. Click **Update now** when the cause is fixed. The connector stays on the old version until then.
- **A project shows twice.** Two connectors index the same shared folder. Keep only one.

## Related pages

- [Hub setup](Hub-Setup.md)
- [Choose how to run](Choose-How-to-Run.md)
- [Docker](Docker.md)
- [Public access](Public-Access.md)
