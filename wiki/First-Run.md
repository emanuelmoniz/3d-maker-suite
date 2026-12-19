# First run

What to do the first time you open 3D Maker Suite: create the admin account, or restore a backup from another install, then set up the basics.

## Who can use it

Whoever starts the app first. Until the first account exists, anyone who can open the page can create it. Do this right after the first start, before the app is reachable from other devices.

## Before you start

- The app is running. See [Choose how to run](Choose-How-to-Run.md) if you haven't picked how yet.
- Know where you are: on the PC or server that runs the app, or on another device. This decides if you need the setup token.

## Create the admin account

1. Open the app.
   - **On the computer that runs it**, go to <http://localhost:4300>. The app opens straight away, with no accounts: nobody has to sign in yet. Go to **Settings → Users and roles** and click **Create the first admin** (or open <http://localhost:4300/setup>). The **Create the admin account** page asks for no token there.
   - **From another device** (a NAS, a server with no screen, Docker), open the server's address, for example `http://192.168.1.20:4300`. Any page opens **Create the admin account**. No `APP_ALLOWED_HOSTS` is needed.
2. From another device, and in Docker on the server itself too, the page also asks for the **Setup token**. Find it in the app's console, see [Find the setup token](#find-the-setup-token).
3. Fill in the fields below and click **Create account**.
4. You are signed in as an admin. Further accounts are added later in **Settings**.

| Field | Required | What it means | Example |
|---|---|---|---|
| **Email** | Yes | What you sign in with | `you@example.com` |
| **Name** | Yes | How your name shows in the app and the logs | `Sam` |
| **Password** | Yes | At least 8 characters | a long phrase |
| **Repeat the password** | Yes | Must match | |
| **Setup token** | Only from another device | Proves you control the server | `Zk3p...` |

## Restore a backup instead

Moving from another install? The same page has **Restore from a backup** below the form. Use it instead of creating an account: the backup brings its own accounts.

1. Open the app as for [Create the admin account](#create-the-admin-account). From another device, enter the **Setup token** at the top first.
2. Under **Restore from a backup**, pick the backup:
   - It is listed if its `.zip` is in the `backups` folder of the data folder. In Docker, copy it into that folder of the data volume, then reload the page.
   - Or click **Upload a backup** and choose the `.zip`. A bar shows the upload. There is no size limit other than the server's free disk space.
3. Click **Restore** on it, then **Restore and restart**.
4. The page is covered while the app restarts with the backup's data. The sign-in page opens next: sign in with an account from the backup.

A backup made by a newer version is refused, and so is an upload larger than the free disk space. See [Backups and restore](Backups-and-Restore.md#restore-on-a-new-or-empty-install).

## Find the setup token

The app prints the token in its console each time it starts, until the first account exists. It prints a new token at each start.

| How you run it | Where to look |
|---|---|
| `pnpm start` or the installed app on a console | The window or terminal that started it |
| Docker | `docker compose logs app` |
| Docker on a NAS | The container's **Log** tab in the NAS's Docker app |
| Source on a NAS, over SSH | The terminal that runs `pnpm start`, or the log of the task that starts it |

The line reads `No users yet. To create the first admin from another device, use this setup token: ...`.

A request addressed to `localhost` from the server itself doesn't need the token, except in Docker: its port mapping makes the request come from the container's network, so the page asks for it there too. A request through a public name behind a reverse proxy always needs it, see [Public access](Public-Access.md#first-admin-through-the-public-name).

Until the first admin exists, another device can open only this page, the guide and what the page needs. Everything else waits for the account.

## The first things to set up

A short order that works for most people:

1. **Settings.** In **Network**, check the host and port. In **General**, set your **Currency** and **Energy cost per kWh** so costs are right from the start, and turn on **Start at login** if the app should be there after a restart. To reach the app from other devices, see [Use from another device](Use-From-Another-Device.md).
2. **Printers.** Add your printers, by hand or through an integration.
3. **Projects settings.** Open **Projects**, then the gear. Add the folders that hold your 3D files. In Docker, use the path inside the container, for example `/projects/files`.
4. **Filament.** Add your spools.
5. **Quotes settings.** Open **Quotes**, then the gear. Set the labour rate a new quote starts with, so quotes are right from the start.
6. **Settings → Users.** Add the people who need an account and choose their roles.

## Limits and tips

- The first account is always an admin. Only the Admin role's alerts can be changed; it can't be renamed, disabled or deleted.
- Another admin can reset a password with **Reset password** in **Settings → Users and roles**. Keep a second admin account in case you forget yours.
- With **User accounts** turned off, nobody signs in. Keep it on for any app that other devices can reach.

## Problems and fixes

- **The page asks for a setup token on the server itself.** You opened it with the machine's network address or a name, or the app runs in Docker. Enter the token, or use <http://localhost:4300> outside Docker.
- **The page doesn't open from another device at all.** Check the host is `0.0.0.0` and the firewall, see [Use from another device](Use-From-Another-Device.md#problems-and-fixes).
- **I can't find the token.** It only prints while no account exists. Restart the app and read the console again.
- **An admin account already exists.** Someone created it before you, or a backup was restored. Go to the sign-in page.
- **"There isn't enough free disk space on the server for this backup."** Free space on the disk of the data folder, or copy the backup into `backups` by hand.

## Related pages

- [Use from another device](Use-From-Another-Device.md)
- [Backups and restore](Backups-and-Restore.md)
- [Configuration](Configuration.md)
- [Docker](Docker.md)
- [Public access](Public-Access.md)
