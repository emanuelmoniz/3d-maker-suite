# Settings

The page for how the app looks and behaves for you, and for the server it runs on: language, units, theme, app and company branding, network address, backups and updates.

![The Settings page](../docs/images/wiki-settings.png)

Open **Settings** at the bottom of the menu. The page opens on its **General** tab, which holds the cards below. The other tabs (**Hub**, **Tags**, **Integrations**, **Users and roles**, **Accounting**, **Documents**, **Emails**, **AI**, **Data** and **Logs**) have their own pages, and each shows only if you have its right. **Hub**, **Tags**, **Accounting**, **Documents** and **AI** also need their switch on this tab. On a narrow window the tabs that don't fit the row go under **More** at its end; the open tab always stays in the row. At the top, the title shows **Server up time**, counting from when the app last started.

## Who can use it

Everyone can open **Settings**. Which cards you see depends on your rights:

| Card or control | You need |
|---|---|
| **General** (language, units, date and time format), **Appearance**, **Data directory** | Nothing. These are yours |
| **Tags**, **Start at login**, **Network**, **This server**, **About & updates**, **Restart server**, **Stop server** | **Server and updates** |
| **User accounts**, **Accounting** | The Admin role |
| **Hub** | **Manage the hub** |
| **AI** | **AI settings** |
| **App branding**, **Company branding** | **Branding** |
| **Backup & export** | **Backups**. Only the Admin role restores a backup |

With user accounts on, **Language**, **Units**, **Date format**, **Time format**, **Theme** and **Accent colour** belong to you alone. Everything else on the page is shared by everyone who uses this server. Without accounts, there is one set of settings and whoever opens the app has every right.

## Before you start

Nothing. Your changes wait for **Save**, see [Save your changes](#save-your-changes).

## Save your changes

Every settings page and form in the app works the same way: change what you need, then press **Save** in the bar at the bottom of the page.

- The bar says **No changes**, or **Unsaved changes** while something waits. From your first change on it stays in view at the bottom of the screen, also on a phone.
- **Save** sends every change on the page at once, and the bar says **Saved**. **Save** is then greyed out until you change something else. If you type back what was already saved, the bar says **No changes**: there is nothing to save. A field that is empty or out of range stops the save and says what it needs.
- If a part can't be saved, it says so in its card and stays unsaved. The rest is saved. On this page the message is **Couldn't save your changes.**
- Leaving the page with unsaved changes asks **Leave without saving?** **Leave** drops them, **Cancel** stays on the page. Closing the tab asks too.
- A form for one item (a printer, a spool, a project) also has **Cancel**, which drops your changes and goes back without asking.

Some controls still act at once, because they are actions, not settings: switches in the rows of a table, the theme and the accent, uploading or removing an image, and buttons such as **Back up now**, **Restart server** or **Test**.

## General

| Field | What it means | Example |
|---|---|---|
| **Language** | The language of the app. Only **English** is available for now | English |
| **Units** | **Metric (g, mm)** or **Imperial (oz, in)**. Quote documents you make write weights and lengths in them (g and m, or oz and ft), and the [document editor](Documents.md#lines-table) takes widths in mm or inches | Metric (g, mm) |
| **Date format** | How dates are written: `YYYY/MM/DD`, `YYYY-MM-DD`, `DD/MM/YYYY`, `MM/DD/YYYY` or `DD.MM.YYYY` | `DD/MM/YYYY` |
| **Time format** | **24-hour (14:30)** or **12-hour (2:30 PM)** | 24-hour (14:30) |
| **Currency** | A searchable list of currencies, named like **Euro - EUR**. It sets how every amount is shown, in the app and in quote documents. Needs **Quotes, orders and clients** with **Manage** | `EUR` |
| **Energy cost per kWh** | What a kilowatt hour costs you. Energy of a print is its power times its time, at this price. Needs **Quotes, orders and clients** with **Manage** | `0.25` |
| **Tags** | Turns tags on or off everywhere. Off hides them but keeps them, and hides the [Tags](Tags.md) tab of Settings. Turning it back on restores them | On |
| **User accounts** | Turns sign-in on or off, see [User accounts](#user-accounts) | On |
| **Hub** | Lets other computers join this server, see [Hub](#hub) | Off |
| **AI** | Shows or hides the AI tab and the AI buttons, see [AI](#ai) | Off |
| **Accounting** | Shows or hides quotes, orders and clients, see [Accounting](#accounting) | On |
| **Publishing** | Shows or hides the publishing module, see [Publishing](#publishing) | Off |
| **Start at login** | Starts the app when you sign in to this computer. Shown only when your install can do it: the installed app and `pnpm start`. It is hidden in Docker and in `pnpm dev` | On |
| **Data directory** | The folder that holds your database, photos and backups. Read only | `C:\Users\you\AppData\Roaming\3d-maker-suite` |

### User accounts

**User accounts** is a switch for the Admin role. It reads **Off: nobody signs in and the app works for a single user, as before accounts existed. Users and roles are kept, and turning this back on restores them; then everyone signs in again.**

- Turned **off**, **Save** asks **Turn off user accounts?** Nobody needs to sign in any more, and everyone who reaches the app has full access. If this server has no `APP_PASSWORD`, the dialog adds that only this computer will reach the app. Confirm with **Turn off**, and the page reloads. **Cancel** saves nothing else either.
- Turned **on**, **Save** sends everyone to the sign-in page. If no account exists yet, you create the admin first, see [Sign in](Sign-In.md#create-the-admin-account).
- It stays on while the hub is on. The line **Turn the hub off first: it needs user accounts.** says so.
- It only shows once you are signed in, or while it is off.

### Hub

The **Hub** switch lets workstations, a NAS or a file server join this server with a small connector app, so project folders on those devices show up here. Off, nothing changes. The link **Latest release on GitHub** opens the connector download.

The switch needs user accounts, because each device acts as a user. Without them it stays off and the page says **The hub needs user accounts**. It tells you to add an admin account first, or to turn on user accounts. See [Hub setup](Hub-Setup.md).

### AI

The **AI** switch is for people with **AI settings**, and is off by default. It reads **Help from an AI model you connect. On adds the AI tab for the connections, and shows the AI buttons to people with the right to use them. Off hides them, sends nothing to a model and keeps the connections.**

Turned on, Settings gains its [AI](AI-Settings.md) tab for the connections, and the AI buttons show to people with **Use AI**. Turned off, the tab is gone, its address opens **General**, and no page asks a model server anything. The saved connections are never deleted: turn it on again and they are back. See [AI settings](AI-Settings.md).

### Accounting

The **Accounting** switch is for the Admin role and is on by default. It reads **Quotes, orders and clients. Off hides them and keeps their data.**

Turned off:

- The menu loses its **Accounting** group (**Quotes**, **Orders** and **Clients**), and Settings loses its [Accounting](Accounting-Settings.md) and [Documents](Documents.md) tabs. On a phone, the bottom bar loses **Quotes**.
- An address of those pages opens the dashboard and says **Accounting is off. An admin can turn it on in Settings.**
- A project's page loses its **Saved quotes** and **Orders** sections, and a print loses its **Order**. A print that is in an order stays in it.
- The link **Cost settings: wear and pricing** appears under the switch, for people who may change the wear count and the pricing defaults. The currency and the energy price moved to **General** above; the wear count still counts in every print's cost, so [Quotes settings](Quotes-Settings.md) stays open.

Nothing is deleted. Turn it on again and everything is back.

### Publishing

The **Publishing** switch is for the Admin role and is off by default. It reads **Listings for model sites, with a checklist. Off hides them and keeps their data.**

Turned on, the menu gains **Publishing** under Work and its address opens the [publishing list](Publishing.md#publishing-list). Turned off, the item is gone, its pages open the dashboard and say **Publishing is off. An admin can turn it on in Settings.** Nothing is deleted. See [Publishing](Publishing.md).

## Appearance

| Field | What it means | Example |
|---|---|---|
| **Theme** | **Light**, **Dark** or **System**, which follows your device | System |
| **Accent colour** | The colour of buttons, highlights and the app's own logo and favicon: **Teal**, **Blue**, **Violet**, **Rose**, **Amber** or **Custom**, which shows **Your own color** to pick any color | Teal |

The theme and the accent are remembered in your browser, and saved to your account when you have one. The app darkens or lightens your own color when it would be hard to read on the theme. Without user accounts, this accent is also the default of [emails](Emails.md) and documents; with accounts, [Company branding](#company-branding) sets one.

## App branding

For people with the **Branding** right. The card says **Applies to everyone who uses this server.**

| Field | What it means | Required | Example |
|---|---|---|---|
| **App name** | Shown in the sidebar and the browser tab. Up to 60 characters. Leave it empty for the default, 3D Maker Suite | No | `Sam's Print Farm` |
| **Show app name** | Shows the name next to the logo in the sidebar, on the sign-in page and on the connector page. Off, the logo stands alone and centred | No | On |
| **Logo** | Replaces the icon in the sidebar. **Upload image** picks a file, **Reset to default** goes back | No | A PNG |
| **Favicon** | The small icon in the browser tab. Same two buttons | No | A PNG |

An image must be a PNG, JPEG or SVG of up to 5 MB — the same types as the [company logo](#company-branding) below. Otherwise the card says **Couldn't update the image. Use a PNG, JPEG or SVG up to 5 MB.** A WebP logo or favicon uploaded before 6.4.1 keeps showing until you replace or remove it. The sign-in page uses the same name and logo, so people see them before they sign in. Until you upload a logo or a favicon, the app's own is drawn in your **Accent colour**, on the sign-in page too; an uploaded one keeps its own colours.

## Company branding

For people with the **Branding** right. Your company's details, shown at the top of every [quote document](Quotes.md#the-quote-document) and kept for emails. Every field is optional, and anyone who is signed in can read them.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Company name** | Up to 120 characters | No | `Sam's Prints Lda` |
| **Address line 1** | Street and number, up to 200 characters | No | `Rua das Flores 1` |
| **Address line 2** | The rest of the address, up to 200 characters | No | `2nd floor` |
| **Postal code** | Up to 20 characters | No | `4000-000` |
| **City** | Up to 100 characters | No | `Porto` |
| **Country** | Up to 100 characters | No | `Portugal` |
| **Email** | The company's email | No | `hello@example.com` |
| **Phone** | The company's phone number | No | `+351 220 000 000` |
| **Website** | The company's website | No | `www.example.com` |
| **NIF** | The tax number | No | `500000000` |
| **Accent color of emails and documents** | What a template uses when set to the default accent color. Shown only with user accounts, where the accent in [Appearance](#appearance) is each person's own | No | Blue |
| **Company logo** | Separate from the app's logo. **Upload image** picks a file, **Remove image** takes it away | No | An SVG |

The company logo must be a PNG, JPEG or SVG of up to 5 MB — the same types as the [app logo and favicon](#app-branding) above. On the quote document it fits a box at the top left; an SVG is drawn sharp at any size, but pictures linked from inside it are left out (pictures embedded in it are kept). Otherwise the card says **Couldn't update the image. Use a PNG, JPEG or SVG up to 5 MB.** The details and the logo are part of [backups](Backups-and-Restore.md).

## Network

For people with **Server and updates**. This card sets where the app listens, and the address that alert links point to.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Host** | The address the app listens on. `127.0.0.1` is this computer only. `0.0.0.0` is every device on your network | No | `0.0.0.0` |
| **Port** | The port, 1 to 65535 | No | `4300` |
| **Public address** | The address other devices reach this app at: links in alert emails and ntfy messages open it, and paired connectors use it. See below | No | `https://3d.example.com` |

Under **Host** and **Port**, a line says what is in use and where it comes from: **In use: {value} ({source})**. The source is **command-line flag**, **environment variable**, **saved setting** or **default**. Leave a box empty to use the default.

- A change to **Host** or **Port** applies after a restart. The green line **Restart required** says so. A flag or an environment variable still overrides what you save here.
- A red line, **Reaching the app from other devices needs the APP_PASSWORD environment variable**, shows when the host is open to other devices and no password is set. Without it, only requests addressed to localhost or this host are accepted. With user accounts on, sign-in protects the app instead.

### Public address

Pick one of three choices:

| Choice | What it does |
|---|---|
| **Automatic** | Links use the host and port above, or this computer's first network address. Virtual adapters (WSL, Hyper-V, Docker, VPN) come last, so it is the real network's address |
| **Internal IP** | An address of this computer on your network, for links opened from home or the office. Pick it from the list (virtual adapters are at the end), or type it in Docker. Picking this choice takes the first address in the list |
| **Domain or other address** | Any other address that reaches the app: a domain, an external IP, a reverse proxy or another port. Start it with `http://` or `https://` |

A typed address has the button **Use this address**, which fills in the address you are using right now. An address that doesn't start with `http://` or `https://` shows **Enter an address that starts with http:// or https://.**, and **Save** waits until it does.

The line under the choices says what an alert links to with what is saved, for example **Alerts link to {address}. Applies at once, no restart.** With **Automatic** and no address found, it says **Alerts carry no link.** If the `APP_PUBLIC_URL` variable is set, the choices are locked and the line says **Set by the APP_PUBLIC_URL environment variable**.

The Public address is saved in the database, so a backup carries it to a new machine. **Host** and **Port** stay with this machine and a restore leaves them as they are.

With the hub on, paired connectors are told a new Public address, and switch to it once the hub answers there. Without a Public address, a new **Port** is told the same way, with each connector's own address. A line under the choices says so. See [When the address changes](Hub-Setup.md#when-the-address-changes).

**Test** asks the server to open the saved address, and **Open address** opens it in a new tab. The test says one of:

| Result | What to do |
|---|---|
| **Reached this server.** | Nothing, it works |
| **The name wasn't found. Check the spelling and your DNS.** | Fix the name |
| **Nothing answered at this address and port.** | Check the port and that the app is running |
| **The HTTPS certificate isn't valid for this address.** | Fix the certificate |
| **No answer within 5 seconds.** | Check the network and any firewall |
| **Something answered, but it isn't this server (or it redirected).** | Check the proxy points at the app |
| **This server refused the name. Add it to APP_ALLOWED_HOSTS.** | See [Configuration](Configuration.md) |

The test runs from the server, and a home router often can't reach its own external address from inside. A failure can be a false alarm. You can still save the address, and **Open address** checks it from your device.

### Restart server and Stop server

Two buttons at the top right of the page, for people with **Server and updates**.

- **Restart server** restarts the app and reloads the page when it is back. It reads the saved host and port, and comes back at the new address if they changed. If it doesn't answer within about a minute, the page tells you; in Docker it shows `docker compose up -d`.
- **Stop server** asks **Stop the server?** and warns that every open tab loses its connection. Start the app again from the desktop or Start-menu shortcut.

## This server

A live view of the computer or container the app runs on, refreshed every 30 seconds while the page is open. **Updated {time}** shows the last refresh.

| Row | What it shows |
|---|---|
| **CPU** | The load, as a percent across all cores |
| **Memory** | How much is used, of the total |
| **Disk {name}** | How full the disk is, and which of your folders it holds (the data directory and the project folders) |
| **Addresses** | The addresses of this computer on your network. Use one of them from another device |

In Docker, the host's address isn't visible from the container. The card says to use the address of the NAS or server that runs it. If the info can't be read, the card says **The system info could not be read.**

## Backup & export

For people with **Backups**. It makes, downloads, uploads and restores backups, and sets the automatic ones.

| Field | What it means | Default |
|---|---|---|
| **Back up automatically every night** | A backup at 03:00 | On |
| **Automatic backups to keep** | How many automatic backups stay, 1 to 100 | 7 |

Buttons: **Back up now**, **Upload a backup**. Each backup in the list shows its date, size, **Automatic** and **Includes file versions** where they apply, with **Download**, **Restore** (Admin only) and **Delete**. **Restore** asks **Restore this backup?**, and **Restore and restart** restarts the app at once. Your data from before is kept for 7 days. Host and port stay as they are on this machine, and slicers installed from the app are installed again after the restart. After it, the card says **Restored from backup X (made on date)** and **The data from before the restore is kept until** a date, with **Undo restore** (Admin only), which asks **Undo the restore?** and restarts with **Undo and restart**. See [Undo a restore](Backups-and-Restore.md#undo-a-restore). While a restore waits for a start, every Settings tab shows **A restore is waiting** with **Restart now** and **Cancel restore**.

The full guide, including restoring on a new install, is [Backups and restore](Backups-and-Restore.md). Exporting your data to files is on the **Data** tab, not on this card.

## About & updates

For people with **Server and updates**. It shows **Version {x}**, the update channel and the update history.

| Control | What it does |
|---|---|
| **Update channel** | **Stable** gets releases only. **Dev (pre-releases)** also gets pre-releases, for testers |
| **Check now** | Looks for a new version right away. The app also checks once a day |
| **Update to {version}** | Shown when your install can update itself. Confirm, and the app backs up, installs and restarts |
| **What's new** | The release notes of the new version |
| **Roll back** | In **Update history**, goes back to the version before an update and restores its backup. In Docker it prepares the backup and shows the image tag and command to run, with **Cancel rollback** |
| **Uninstall…** | Admin only. An installed app removes itself: **Download a backup**, **Also delete my data (can't be undone)** (off by default), then **Uninstall**. Docker and source installs show the commands and steps instead. See [Move or uninstall](Move-or-Uninstall.md#uninstall) |

**Update history** also lists Docker and manual updates: a new version backs up the data before it changes the database. When your install can't update itself (Docker, a source copy), the card shows the commands to run instead. The full guide is [Updates](Updates.md). The banner **Version {x} is available** in the app links straight to this card.

## Common tasks

### Show dates and times the way you read them

1. Open **Settings**.
2. In **General**, pick **Date format** and **Time format**.
3. Pick **Imperial (oz, in)** in **Units** if you want it.
4. Press **Save**.

### Use your own name and logo

1. In **App branding**, type an **App name** and press **Save**.
2. Press **Upload image** under **Logo**, and choose a PNG, JPEG or SVG of up to 5 MB. An image is stored as soon as you pick it.
3. Do the same under **Favicon** for the browser tab.

### Add your company's details

1. In **Company branding**, fill in the fields, then press **Save**.
2. Press **Upload image** under **Company logo**, and choose a PNG, JPEG or SVG of up to 5 MB. It is stored as soon as you pick it.

### Reach the app from another device

1. In **Network**, set **Host** to `0.0.0.0` and press **Save**.
2. Press **Restart server**.
3. Read the addresses under **This server** and open one from the other device.
4. Turn on **User accounts** so people sign in. See [Use from another device](Use-From-Another-Device.md).

### Make alert links open the right address

1. In **Network**, under **Public address**, pick **Internal IP** or **Domain or other address**.
2. Pick or type the address, press **Save**, then press **Test**.
3. Press **Open address** to check it from your device.

## Related settings

- [Alerts settings](Alerts-Settings.md) uses the public address in its email and ntfy links.
- [My account](My-Account.md) holds your name, password and where your alerts go.
- **Users and roles** holds the people and what each may do. The right to see each card is a switch on a role.

## Limits and tips

- The theme and the accent follow you from device to device only when you have an account. Without one they are kept in this browser.
- Turning **User accounts** off doesn't delete users or roles.
- A saved host and port apply only after a restart. A command-line flag or an environment variable wins over them. See [Configuration](Configuration.md).
- Keep **Back up automatically every night** on. A backup holds your database and the key to saved logins, so keep the files private.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Couldn't save your changes.** | Check the connection to the server, then press **Save** again |
| **Leave without saving?** | Something on the page isn't saved. **Cancel**, then **Save**, or **Leave** to drop it |
| A card is missing | Your role lacks the right for it, see [Who can use it](#who-can-use-it) |
| **Start at login** is missing | Your install can't do it, for example Docker or `pnpm dev` |
| **Restart required** | Press **Restart server** |
| The **Network** change has no effect | A flag or an environment variable overrides it. **In use** shows which |
| **Turn the hub off first: it needs user accounts.** | Turn off **Hub**, then **User accounts** |
| **Couldn't update the image. Use a PNG, JPEG or SVG up to 5 MB.** | Use a smaller image in one of those formats |
| **Could not reach GitHub to check for updates.** | Check the server's internet connection |

## Related pages

- [My account](My-Account.md)
- [Sign in](Sign-In.md)
- [Configuration](Configuration.md)
- [Backups and restore](Backups-and-Restore.md)
- [Updates](Updates.md)
- [Public access](Public-Access.md)
- [Hub setup](Hub-Setup.md)
