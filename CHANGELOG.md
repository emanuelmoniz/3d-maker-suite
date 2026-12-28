# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [6.9.1] - 2026-12-28

Stable release of 6.9.1. Lists everything since 6.9.0. It reworks the page that adds many spools at once. No migration runs on update, and updating keeps all data. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

### Added
- **Price and purchased date per spool line** on the bulk add page; a line follows the default until you change it there
- **Bulk edit and delete**: tick lines, then change any field of all of them at once, every field on "Don't change" at first, or delete them together
- **An unknown code opens a New spool window** with its barcode filled in. Finding the color by its filament code, or picking it from the list, fills the window's fields, which you can change before you press Add
- **Search with no barcode** opens the same window, to find the color by its brand and filament code
- **Upload a photo** reads the barcode from a picture you already have, beside Take a photo

### Changed
- "Scan codes" is now **Bulk add spools**, the button and the page
- "For all spools" is now **Default fields for bulk add**: first on the page, closed until you open it, and kept when the page reloads
- The scan buttons come first and share a line with the barcode field on a desktop. Scan with camera is the main one, or Take a photo where the address isn't secure
- The Code field is now "Enter barcode manually", and its button "Search"
- Edit corrects a line's barcode, price and date too, and a line's actions are icons, as in every other list

### Fixed
- Editing a line added without the right to manage the Catalog no longer makes the save fail
- Two spools filled in by hand with the same name and color but different brands are two lines
- A line from the database whose brand or material isn't in the Catalog yet can be edited without losing them

### Filament data
Filament data: Open Filament Database 2026.12.27.

### Not tested on real hardware
- Scanning boxes with a phone's camera, live and from a photo, and Upload a photo on a phone (R17)
- The items still open from earlier releases (R1 to R16, R18 and R19), as listed in `plans/real-world-tests.md`

## [6.9.0] - 2026-12-27

Stable release of 6.9.0. Lists everything since 6.8.0. Back up before updating. Migrations 0184 to 0186 run on update: they add the AI connections and the publishing listings, and record where each tag in use can be used. Updating keeps all data. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

### Added
- **AI, optional and off by default**: a switch in Settings → General, and connections in Settings → AI to a model on your network or in the cloud (OpenAI-compatible or Claude), with an encrypted key that never shows again. Only the Admin role can use it at first
- **AI on a project**: write the README, improve, shorten and translate it, and suggest tags. Every action shows its whole prompt, which you can edit, before anything is sent, and only Save keeps the result
- **Publishing, optional and off by default**: a listing per project and platform (MakerWorld first) with its texts, images by role and a checklist of what the platform asks. Download the files, copy each text and mark it as published. The app never uploads; you post it yourself
- **AI on a listing**: titles, description, tags and print profile text, and advice on its photos from a model that reads images
- **Tags**: Settings → Tags lists every tag, where it can be used and how much it is used; quotes, orders and users can be tagged; a new Manage tags right (Admin)

### Changed
- One searchable field finds, adds or creates a tag, and an item's page shows only its own tags, as pills in their color
- A list's tags never turn a one-line list into cards: what fits shows, the rest behind +x
- A project's page shows its tags under the name and its owner beside the folder, with a Publish button in the header
- Tabs that don't fit go under More
- Deleting a row in a list is always the red trash icon
- Cards on a page are spaced evenly

### Fixed
- A switch's hint icon lines up with its label
- A long tag no longer makes a page scroll sideways on a phone, and tag pills center their name

### Filament data
Filament data: Open Filament Database 2026.12.26.

### Not tested on real hardware
- One local model and one cloud key: a README, a translation, Stop and the photo check (R18)
- Publishing one real model on MakerWorld; its limits are assumed where the site couldn't be read (R19)
- The items still open from earlier releases (R1 to R17), as listed in `plans/real-world-tests.md`

## [6.8.0] - 2026-12-23

Stable release of 6.8.0. Lists everything since 6.7.0; the notes merge the sections of its two pre-releases (6.8.0-alpha.1 and alpha.2). Back up before updating. Migrations 0182 and 0183 run on update: they rebuild the logs and alerts tables. Updating keeps all other data. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

### Added
- **Spool form**: picks the spool's name, color name and color from the Catalog, shows the color's codes and offers a new one to the Catalog
- **A `#` column** comes first, linked, in the lists of printers, accessories, projects, prints and spools, with a number filter; the name column shows the name alone
- **Catalog**: search and order filament colors by color name; edit a code's weight and refill and suggest the correction to the database; the color form in three columns
- **Spool page** shows its codes, links its color and copies the hex

### Changed
- Printer, accessory, project, print, spool, quote and order names and numbers have no leading zeros
- The spool list's Color column sorts by color name
- Logs settings is one full-width card

### Fixed
- The database's weight and refill reach the colors' codes
- The Code not found panel shows the code that was read

### Filament data
Filament data: Open Filament Database 2026.12.23.

### Not tested on real hardware
- Scanning boxes with a phone's camera, live and from a photo (R17)
- A short spool's print on the review, and a slot that ran empty mid-print (R16)
- The items still open from 6.7.0 (R1 to R15), as listed in `plans/real-world-tests.md`
- The log size alert and the log statistics on a real install that has grown large

## [6.8.0-alpha.2] - 2026-12-23

Pre-release of 6.8.0. Lists what changed since 6.8.0-alpha.1. Back up before updating. Migrations 0182 and 0183 run on update: they rebuild the logs and alerts tables. Updating keeps all other data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Log types and detail levels**: the logs keep info, success, warn and error entries, with a detail level for how much each records
- **Logs settings in two columns**: Types to keep, the Detail level, and Log rotation or a size warning; the Logs page has a Type column
- **API calls in the log**: say what was done, to which record, and why it failed
- **Background jobs in the log**: integrations, projects, slicing, backups, alerts, updates, pruning and the server's start write useful lines
- **Logs statistics**, and delete the filtered entries
- **Size alert for the logs**: while log rotation is off, an alert warns at each size step (every 100 MB by default, again after a dismiss) for the Admin role

### Changed
- **Log levels reset**: every install starts again at Error + Minimum; the debug type is gone, and its existing entries are deleted
- **Email history**: "Delete messages" is removed; "Delete attachments" and "Delete emails" stay

### Filament data
Filament data: Open Filament Database 2026.12.22.

### Not tested on real hardware
- Scanning boxes with a phone's camera, live and from a photo (R17)
- A short spool's print on the review, and a slot that ran empty mid-print (R16)
- The items still open from 6.7.0 (R1 to R15), as listed in `plans/real-world-tests.md`
- The log size alert and the log statistics on a real install that has grown large

## [6.8.0-alpha.1] - 2026-12-23

Pre-release of 6.8.0. Lists everything since 6.7.0. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **The Catalog's Filament tab**: filament names and filament colors, with their codes, entered by hand or synced
- **Open Filament Database integration**: brands, materials, filament names and colors, with the brands' logos, kept as a copy shipped with the app and refreshed at every release; the latest copy is checked for in the background
- **Catalog sources: the Open Filament Database card**, with Choose brands and a sync
- **Import of the Open Filament Database's OrcaSlicer presets**, as they are
- **Spool form**: pick a spool's filament from the Catalog's colors
- **Scanning codes to add spools**: look a code up in the Catalog first, then in the filament database; type a code, save several spools at once, pick one of several colors, or identify a code that isn't found
- **Scanning with the phone's camera, or from a photo**
- **Suggest a missing code to the Open Filament Database**: a dialog in the scan list and on a color's codes sends a suggestion for a code the database lacks
- **Footer credit**: the footer credits the Open Filament Database while its integration is on
- **README credits**: the Open Filament Database and the projects the app builds on

### Changed
- Filament names and filament colors are import and sync types

### Filament data
Filament data: Open Filament Database 2026.12.22.

### Not tested on real hardware
- Scanning boxes with a phone's camera, live and from a photo (R17)
- A short spool's print on the review, and a slot that ran empty mid-print (R16)
- The items still open from 6.7.0 (R1 to R15), as listed in `plans/real-world-tests.md`

## [6.7.0] - 2026-12-22

Stable release of 6.7.0. Lists everything since 6.6.0; the notes merge the sections of its two pre-releases (6.7.0-alpha.1 and alpha.2). Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

### Changed
- **One notice box for every warning and error on a page**, the same look everywhere
- **Buttons, inputs and text areas share one look**: every text area is a text area component, and the buttons that were bare text now use the same button style
- **Corners and shadows follow the design system**: the small corner and shadow sizes are retired, so cards and boxes use the same few shapes

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.7.0-alpha.2] - 2026-12-22

Pre-release, second of 6.7.0. Lists everything since 6.7.0-alpha.1. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Changed
- **The default logo and favicon take your accent color** in the sidebar, on the sign-in page and in the browser tab. An uploaded logo or favicon is kept as it is
- **The process presets table** names its columns **Nozzle** and **Layer**
- **Cards**: a card's fields per row follow the window, so a resize never takes them back
- **Filters & Order**: **Order** moves to the next line first, and the filters wrap only after it
- **Long names wrap after an underscore**, not mid-word. No word is split mid-letter, and setting names wrap at their underscores
- **Spools list**: sort by number and by name, filter by brand and by name (the API too). A spool's title is its number and color, with **Brand** and **Name** columns
- **Buttons, inputs and status pills** share one look: a **Badge** for every status pill, and the **Input**, **Textarea** and **IconButton** components
- **Dialogs** come in three named widths
- **Colors**: readable text on a red fill, a darker warning yellow, and stronger input edges

### Fixed
- **A preset's layer chips and a catalog image row** fit a phone, so those pages no longer scroll sideways

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.7.0-alpha.1] - 2026-12-22

Pre-release, first of 6.7.0. Lists everything since 6.6.0. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Changed
- **One search, filter and sort bar above every list**: a slim card, closed at first, with **Filters** and **Order** labels. It stays in view while you scroll, and it follows the window, so a resize never takes it back
- **Typed filters**: a filter takes text as well as picked names, so "ana" lists every client with "ana" in the name. **Archived** is a filter with **Not archived**, **Archived** and **All**
- **The sort always shows the order the list is in**; "As listed" goes. A server list names the order the API sends
- **Every list's rows are cards**: one line when they fit, several lines with the title on top when they don't. The titles and labels of the main lists, of settings, sources, integrations, project folders, users, roles, templates, emails, logs, hub and stats are cards too, and so are the file versions, the filament review and the import review
- **No pictures in list cards**: thumbnails, logos and model pictures are gone. A spool's color is a bigger tile in the spool list that copies its hex when clicked
- **A card's checkbox in the middle**, its fields under the name, and the title in the one-line size with the same gap under it as between the lines
- **One-line lists**: every header sits on the same middle line
- **The projects list**: one layout, the list. No **Files** and no **Last print** columns
- **The prints list**: no **Duration**, **Filament** or **Cost** columns; the printer is a link to its page
- **The alerts history**: no **Last update**; the newest alert is raised first
- **Quotes settings**: a **Labor rate (per hour)** and a **Project labor rate (per hour)** of their own, and a default project labor rate in Costs
- **Your accent color**: pick your own accent color in Settings. A company accent is the default for emails and documents, and a template can use it ([wiki/Documents.md](wiki/Documents.md))
- **The logo opens Home**; on a phone, Quotes takes Home's place in the bottom bar
- **Settings → Data**: export and import the email and document templates, choosing per template whether to update yours or create a new one; export and import the emails sent. The API imports templates and emails too
- **The page's content** is up to 1280 px wide on a large screen
- **The import review's cells**: a cell you can change looks like an input box with a pencil; a row on **Skip** shows its cells as plain text until you pick **Create** or **Update**

### Fixed
- **Alert titles** are whole in the history, and an alert with no open date says so
- **Lists and their Filters & Order card** follow the window when it is resized, so a resize never switches a list back

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0] - 2026-12-21

Stable release of 6.6.0. Lists everything since 6.5.0; the notes merge the sections of its eight pre-releases (6.6.0-alpha.1 to alpha.8). Back up before updating. Two migrations (0178 and 0179, from alpha.6). Updating keeps all data: every saved plate counts once, so projects and quotes keep their costs and prices, and sent emails are kept from this version on. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.8] - 2026-12-21

Pre-release, eighth of 6.6.0. Lists everything since 6.6.0-alpha.7. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Changed
- **The print setup's file cards under Defaults**: a project's print setup has no **Files** section any more; its file cards stand under **Defaults** ([wiki/Projects.md](wiki/Projects.md))
- **Project and file cards told apart on a quote**: a project is a folding card with a stronger accent tint and a **(PROJECT)** tag, an uploaded file a fainter one with **(FILE)**; a project's file cards have the same fainter tint as an uploaded file's, show a **(FILE)** tag and their plate count, and have no checkbox ([wiki/Quotes.md](wiki/Quotes.md))
- **A folding card's name on its own line** when the card is narrow, with its checkbox, picture, buttons and fields under it ([wiki/Quotes.md](wiki/Quotes.md))
- **The print setup's next button stands out** ([wiki/Quotes.md](wiki/Quotes.md))

### Fixed
- **An email or phone link shows the address or the number**, not `mailto:` or `tel:`, in the editor's preview, the sent email and a document ([wiki/Documents.md](wiki/Documents.md))

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.7] - 2026-12-21

Pre-release, seventh of 6.6.0. Lists everything since 6.6.0-alpha.6. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Email templates for each order status**: accepted, in progress, done, canceled and other each have a built-in template, editable in **Settings → Emails**, with the order's variables and the quote's recipients ([wiki/Emails.md](wiki/Emails.md), [wiki/Orders-Settings.md](wiki/Orders-Settings.md))
- **Send an order's email**: the order page has an **Emails** section with one button per status that opens its email ready to send, and a table of every email sent for the order ([wiki/Orders.md](wiki/Orders.md))
- **Asked to email the client**: a new order made from a quote, and a status change, ask whether to send that status's email; nothing is sent without **Send** ([wiki/Orders.md](wiki/Orders.md), [wiki/Quotes.md](wiki/Quotes.md))

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.6] - 2026-12-20

Pre-release, sixth of 6.6.0. Lists everything since 6.6.0-alpha.5. Back up before updating. Two migrations (0178 and 0179). Updating keeps all data: every saved plate counts once, so projects and quotes keep their costs and prices, and sent emails are kept from this version on. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Number of prints per file and per plate**: the print setup has a **Prints** field on each file and each plate, and every cost, time and weight counts it, so a plate printed three times needs no copy in the 3MF ([wiki/Projects.md](wiki/Projects.md))
- **Number of prints on a quote**: each project, file and print by hand on a quote has its own number of prints, with a quote line per file; a calculated line can be removed and restored, in the price and the document ([wiki/Quotes.md](wiki/Quotes.md))
- **Email history**: every email sent is stored with its content and attachments. **Settings → Emails** lists them with statistics and three clean-up actions (attachments, messages, whole emails); each email has its own page with **Send again**; a quote's page shows the emails sent for it ([wiki/Emails.md](wiki/Emails.md), [wiki/Quotes.md](wiki/Quotes.md), [wiki/Roles.md](wiki/Roles.md), [wiki/Backups-and-Restore.md](wiki/Backups-and-Restore.md))
- **Spools in a print by hand**: a quote's print by hand picks a spool or takes a written material, in rows of three ([wiki/Quotes.md](wiki/Quotes.md))

### Changed
- **The quote page in full-width sections**, in a new order; the print setup's Project, Upload file, Files and plates and Print by hand are folding sections, and the quote document shows on the page with Generate, Send and Download in one line ([wiki/Quotes.md](wiki/Quotes.md))

### Fixed
- **The Filament column sorts by name**, not by the spool's number; its filter still finds a spool by number ([wiki/Filament.md](wiki/Filament.md))

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.5] - 2026-12-19

Pre-release, fifth of 6.6.0. Lists everything since 6.6.0-alpha.4. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Project labor on a quote**: hours and a rate for the whole quote, added to the labor per print in the price and the document, and shown as its own row on the Price card; the quotes import and export carry it too ([wiki/Quotes.md](wiki/Quotes.md), [wiki/Import-and-Export.md](wiki/Import-and-Export.md))
- **Template links take the variable's value**: a variable used as a link's address in the template editor is filled in and linked ([wiki/Documents.md](wiki/Documents.md), [wiki/Emails.md](wiki/Emails.md))

### Changed
- **The Admin role's alerts can be changed**: the alerts an Admin receives can be turned on and off; the Admin role's permissions stay fixed ([wiki/Users.md](wiki/Users.md), [wiki/Alerts-Settings.md](wiki/Alerts-Settings.md))
- **Alerts history cuts long titles**: a long title shows its first 50 characters and (...), and the whole text shows in a hint on hover ([wiki/Alerts.md](wiki/Alerts.md))
- **Quote number fields can be emptied**, and take a comma or a period as the decimal separator ([wiki/Quotes.md](wiki/Quotes.md))
- **"Production cost of one print" takes the full width** on a project with no prints yet ([wiki/Projects.md](wiki/Projects.md))

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.4] - 2026-12-19

Pre-release, fourth of 6.6.0. Lists everything since 6.6.0-alpha.3. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **The sender name takes the app name**: `{{app.name}}` works next to `{{company.name}}` in the sender name of the mail server and of each email template ([wiki/Emails.md](wiki/Emails.md))

### Changed
- **The save bar stays in view from the first edit on**: it no longer drops to the end of the page after a save, so **Saved** (or **No changes**, when you type back what was saved) shows where you pressed **Save**. This also holds on every form, the email and document template editors, and the settings pages ([wiki/Settings-General.md](wiki/Settings-General.md))

### Fixed
- **The mail server card says what is wrong with a value**: a value it doesn't accept shows the reason next to the field, and **Save** stops there ([wiki/Emails.md](wiki/Emails.md))
- **Deleting a backup stays busy until it is gone**: the Delete button is disabled with a spinner until the row disappears ([wiki/Backups-and-Restore.md](wiki/Backups-and-Restore.md))
- **A dialog opens with its title's hint closed**: the (i) icon shows its hint on hover, click or Tab, not as soon as the dialog opens

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.3] - 2026-12-18

Pre-release, third of 6.6.0. Lists everything since 6.6.0-alpha.2. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Split a short spool's print**: on the print review, a print that ran a spool short can be split over other spools, or its weight corrected, from the review page ([wiki/Filament-Review.md](wiki/Filament-Review.md))

### Fixed
- **A slot that ran empty keeps its colour on the review**: when a spool ran empty during a print and the print finished on another spool, the review shows that slot's material and colour instead of **Unknown filament**, also after the app restarts mid-print ([wiki/Filament-Review.md](wiki/Filament-Review.md))

### Not tested on real hardware
- A short spool's split and weight correction, and a slot that ran empty during a real Bambu LAN print (R16)
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.2] - 2026-12-16

Pre-release, second of 6.6.0. Lists everything since 6.6.0-alpha.1. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Apply to X plates says what changed**: after you apply a print setup to several plates, the result lists what changed on each plate and on each spool slot ([wiki/Projects.md](wiki/Projects.md))

### Changed
- **Every pick list is a searchable dropdown**: the dropdowns across the app (printers, integrations, catalog, quotes, settings and import) type-to-filter the same way ([docs/design-hints.md](docs/design-hints.md))
- **Hints sit beside their label**, so the (i) icon stays next to the field it explains ([docs/design-hints.md](docs/design-hints.md))
- **The project tables sort by Cost** ([wiki/Projects.md](wiki/Projects.md))

### Fixed
- **A file stays in print setup until you remove it**: a file in a project's print setup no longer disappears on its own ([wiki/Projects.md](wiki/Projects.md))
- **Small layout and label fixes** found while verifying 6.6.0 steps 1 to 8: date fields, the hub and machine pages, My account, the import review table and the settings pages

### Not tested on real hardware
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The filament preset an AMS slot reports for a spool without a tag (R14), envelope windows on paper and a real spool swap in the AMS (R15)
- Printers of other brands and a real Spoolman (R3), a connector on ARM64 (R4), a NAS or server with Docker and real shares (R5), Windows Server headless (R6), images with a managed slicer as the PUID user (R7), Uninstall and Undo on macOS and Linux (R9)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.6.0-alpha.1] - 2026-12-15

Pre-release, first of 6.6.0. Lists everything since 6.5.0. Back up before updating. No migrations. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **AMS units show their status**: each unit (AMS) on the printer's live status card says **Idle**, **In use** or **Drying** at its top right, like the printer's own state ([wiki/Printers.md](wiki/Printers.md))
- **Loaded spools on every printer page**: the printer's page shows its **Loaded spools** section for every printer, not only the accessory page ([wiki/Printers.md](wiki/Printers.md))
- **Hints behind an (i) icon**: every hint in the app sits in a small (i) icon next to what it explains, and shows on hover or click ([docs/design-hints.md](docs/design-hints.md))

### Changed
- **The spool form is two columns on a desktop**, and its dates have **Use today** beside **Purchased** and **Opened** ([wiki/Filament.md](wiki/Filament.md))
- **The project tables show Cost**, a single column, in place of the multicolour breakdown ([wiki/Projects.md](wiki/Projects.md))
- **Print setup gets a file picker and collapsable sections**: **Add files** (a searchable picker) and **Defaults** start closed, **Files** starts open, and a file's card has a remove button ([wiki/Projects.md](wiki/Projects.md))
- **The document template editor folds settings into blocks**, and rows and columns fold too ([wiki/Documents.md](wiki/Documents.md))
- **The SMTP card sits below the templates table** on the Emails settings page ([wiki/Emails.md](wiki/Emails.md))

### Fixed
- **A spool you load into a read slot learns its tag**, so the reads place it again ([wiki/Printers.md](wiki/Printers.md))
- **Read from printer reads the slots you emptied again**: a cleared slot no longer stays empty until the printer reads something else there ([wiki/Printers.md](wiki/Printers.md))

## [6.5.0] - 2026-12-11

Lists everything since 6.4.3. Back up before updating. Ten migrations (0168 to 0177). Updating keeps all data: every document and email template is kept and converted, a quote's PDF and email look as before, saved quotes keep their prices, their added lines become **Other**, and loaded spools stay as they are. Connectors update to the hub's version. Notes that name a 6.5.0 pre-release only matter if you ran it.

### Added
- **Layouts say what they change**: changing a document template's layout says what happened to the envelope window, and the preview draws the window dashed; a click selects it ([wiki/Documents.md](wiki/Documents.md))
- **Placed sections**: text, columns, details, image and divider sections can go at a set spot on the first page. **Check the first page** lists boxes that overlap, cover the window or leave the paper ([wiki/Documents.md](wiki/Documents.md#placing-a-section))
- **Your own pictures** in documents and emails: PNG, JPEG or SVG of up to 5 MB, in the **Image** section (the old **Logo** section) and in rich text ([wiki/Documents.md](wiki/Documents.md), [wiki/Emails.md](wiki/Emails.md))
- **Page numbers**: **Page number** and **Page count** in a document's header and footer ([wiki/Documents.md](wiki/Documents.md#page-numbers))

### Changed
- **Hide when empty** also leaves out a lines table when the quote has no lines

## [6.5.0-alpha.2] - 2026-12-11

Pre-release, second of 6.5.0. Lists everything since 6.5.0-alpha.1. Back up before updating. Three migrations (0175 to 0177). Updating keeps all data: saved quotes keep their prices, their added lines become **Other**, and loaded spools stay as they are. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Added lines have a kind**: a line added by hand to a quote is **Production**, **Labor** or **Other**. Production and Labor get their own discount and tax; Other gets no discount and the new **Tax on other**. **Accounting** has **Include tax in price on other**, and the lines table of a document template can show the line's **Type** ([wiki/Quotes.md](wiki/Quotes.md))
- **A drying AMS shows it**: the dashboard and the printer's page say that a unit is drying, with the time left, and the target temperature when the printer tells it (Bambu LAN, read only) ([wiki/Bambu-LAN.md](wiki/Bambu-LAN.md))
- **A slot with no spool raises an alert**, one per printer, after 2 minutes. **Loaded spools** also has **Suggested** with **Accept**, **Add as a new spool**, and an offer to give a picked spool the slot's colour or filament preset ([wiki/Printers.md](wiki/Printers.md), [wiki/Alerts.md](wiki/Alerts.md))
- **AMS slots are matched on the filament preset too**, so two spools of one colour on different filaments are told apart ([wiki/Printers.md](wiki/Printers.md))

### Changed
- **The failure margin applies to production only**: a quote with no production has none, and labour no longer carries it. It changes the price of new quotes and of quotes you work out again; saved quotes keep theirs
- **A spool swapped in the AMS leaves its slot**, also one you picked. A spool loads by itself only with exactly the slot's material and colour; several that fit are suggested, never loaded. A print on a spool that doesn't fit what the slot reads waits in **Filament to review** ([wiki/Printers.md](wiki/Printers.md))
- **A line without a spool shows on the print's form**: after **Don't track**, or while it waits for review, you can still pick its spool there ([wiki/Prints.md](wiki/Prints.md), [wiki/Filament-Review.md](wiki/Filament-Review.md))
- The filament alert counts prints rather than filament lines

### Fixed
- **Bambu Cloud spools came in grey**: a spool the AMS had added by itself was read as grey and then showed as changed on every review. Its colour is now read, and spools still grey from an earlier import take the real colour on the next sync. A colour that can't be read waits for you to fill it in ([wiki/Bambu-Cloud.md](wiki/Bambu-Cloud.md))

## [6.5.0-alpha.1] - 2026-12-10

Pre-release, first of 6.5.0. Lists everything since 6.4.3. Back up before updating. Seven migrations (0168 to 0174). Updating keeps all data: every document and email template is kept and converted, and a quote's PDF and email look as before. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Settings → Documents**: document templates have their own tab, a table like every list (filters and sorting in the column headers, Edit, Duplicate, Make default, Reset and Remove at the end of each row). **Accounting** no longer holds them. The email templates on **Settings → Emails** are the same kind of table ([wiki/Documents.md](wiki/Documents.md), [wiki/Emails.md](wiki/Emails.md))
- **The document template editor**: a page of its own with the page settings, sections in a header, body and footer (text, columns, details, image, envelope window, lines table, totals, spacer, divider, page break) that you add, copy, drag and move, and a live PDF preview where a click selects a section. A new template starts from the built-in one or empty ([wiki/Documents.md](wiki/Documents.md))
- **Rich text with variables**: headings, bold, italic, underline, colours and sizes, alignment, lists, links, the company logo and tables with merged cells and borders per cell. Variables are chips, picked from a menu or typed as `{{` ([wiki/Documents.md](wiki/Documents.md))
- **The lines table and the totals**: up to 12 columns chosen from every value of a quote line (grams, filament length, print time, colours, materials, the thumbnail, costs and more), each with its header, width, alignment and decimals, and the table's look. The totals' rows can be reordered, hidden, relabelled and made bold. Tables carry on over pages with their header ([wiki/Documents.md](wiki/Documents.md))
- **Email templates on the same editor**: sections of text, columns, the company logo, a button, a divider and a spacer, with a preview at computer and phone width, dark mode and a plain-text part. An SVG logo is sent as a picture. Saved templates are converted, and the alert email gets an **Open the alert** button ([wiki/Emails.md](wiki/Emails.md))
- **A sender name**: a default next to **From** in the mail server settings, one per email template, and a name the Send quote window can change for one send. The mailbox shows it before the address ([wiki/Emails.md](wiki/Emails.md))
- **Default To, Cc and Bcc** on quote email templates, with `{{client.email}}` or `{{company.email}}`. The Send quote window starts with them. Saved quote templates get the client's email in To, so sending works as before ([wiki/Emails.md](wiki/Emails.md))
- **Quote status**: Open, Sent, Accepted, Canceled or Expired. Sending makes a quote Sent, an order makes it Accepted, and the **Valid until** date makes it Expired; you can also set it by hand. The Quotes list has a **Status** column, and import and export a Status column ([wiki/Quotes.md](wiki/Quotes.md#quote-status))
- **Outdated quotes**: a quote keeps the price it was saved with. When one of its projects changed since, the quote names it and offers **Update** or **Keep**, and the list marks it **Outdated** ([wiki/Quotes.md](wiki/Quotes.md))
- **Client reference** on a quote: a form field, `{{quote.clientReference}}` in documents and quote emails, and an import and export column ([wiki/Quotes.md](wiki/Quotes.md))

### Changed
- **Settings tabs**: **Hub management** is now **Hub**, and **Users** and **Roles** are one **Users and roles** tab with two inner tabs. Old links to the roles page still work ([wiki/Users.md](wiki/Users.md), [wiki/Roles.md](wiki/Roles.md))
- The mail server card on **Settings → Emails** is full width, its fields in two columns on a computer

### Fixed
- **Editing a print moved spool tags**: saving a print on its form gave each filament line the AMS slot of its place on the form, so a tray's RFID tag could move to another spool. **Loaded spools** then put that spool in the tag's slot, and a spool you picked didn't stay. A saved line now keeps its slot, tag, material and colour; a spool changed on a line learns the line's tag. A tag moved before this fix stays wrong until you press **Forget tag** on the spool's page, or change the spool on the print's line ([wiki/Prints.md](wiki/Prints.md#filament-used))
- A project line with a typed price but no typed name had no name on the quote document; it takes the project's name
- A quote with no production no longer shows an empty production line on its document
- The email address fields showed two focus rings

## [6.4.3] - 2026-12-08

Lists everything since 6.4.2. No migration. Updating keeps all data. Connectors update to the hub's version.

### Changed
- **Currency and the energy price moved to Settings**: both are now on **Settings → General**, next to the language and units, with the same right (Quotes, orders and clients with **Manage**). **Quotes settings** keeps the pricing defaults and the wear switches, and the link under the Accounting switch is now **Cost settings: wear and pricing**. Every amount still shows in the currency you set ([wiki/Settings-General.md](wiki/Settings-General.md), [wiki/Quotes-Settings.md](wiki/Quotes-Settings.md))
- **The currency is a searchable list**: instead of typing a three-letter code, you pick from a searchable dropdown of 27 currencies, named like **Euro - EUR** and **US Dollar - USD**. A currency saved outside the list keeps showing and can be kept ([wiki/Settings-General.md](wiki/Settings-General.md))

## [6.4.2] - 2026-12-08

Lists everything since 6.4.1. No migration. Updating keeps all data. Connectors update to the hub's version.

### Added
- **Quote lines** (a quote's new and edit pages): between Valid until and Notes, each line of the quote takes a name and a production price that replace the calculated ones — each project, the uploaded files, and any line you add. An added line is a free line with a name and a price, no project or file. The labour row takes a name and the labour total for the whole quote. Each row has a reset back to the calculated value; discounts still apply, and the price card, the saved quote and the PDF document use the typed values ([wiki/Quotes.md](wiki/Quotes.md#quote-lines))

## [6.4.1] - 2026-12-07

Lists everything since 6.4.0. No migration. Updating keeps all data. Connectors update to the hub's version.

### Fixed
- **Branding images take the same types**: the app logo, the favicon and the company logo all accept a PNG, JPEG or SVG of up to 5 MB. WebP is no longer accepted, because the quote document draws the company logo and the PDF it makes cannot embed WebP. A WebP logo or favicon uploaded before 6.4.1 keeps showing until you replace or remove it ([wiki/Settings-General.md](wiki/Settings-General.md))

## [6.4.0] - 2026-12-06

Lists everything since 6.3.0. Back up before updating. Nineteen migrations (0149 to 0167). Updating keeps all data. Quote names are gone: a quote's name moves to the top of its notes. Connectors update to the hub's version. Nothing changed since 6.4.0-alpha.6. Notes that name a 6.4.0 pre-release only matter if you ran it.

## [6.4.0-alpha.6] - 2026-12-04

Pre-release, sixth of 6.4.0. Lists everything since 6.4.0-alpha.5. No migration. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Changed
- **Spool selection** (a project's Print setup, and a quote): **Auto match by color** is now three choices. **Exact color and material** takes only a spool of the slot's color and filament profile (PLA Matte is not PLA Basic), **Approximate color, exact material** the closest color of that profile, and **Approximate color and material** the closest spool there is, of the profile first, then of the material, then any ([wiki/Projects.md](wiki/Projects.md#defaults-for-all-plates))

## [6.4.0-alpha.5] - 2026-12-04

Pre-release, fifth of 6.4.0. Lists everything since 6.4.0-alpha.4. One migration (0167). Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Fixed
- Quotes saved before the cost of each project was kept (any quote from 6.3.0) vanished from the list after updating to 6.4.0-alpha.4, and couldn't be opened. Nothing was deleted: updating brings them back

## [6.4.0-alpha.4] - 2026-12-04

Pre-release, fourth of 6.4.0. Lists everything since 6.4.0-alpha.3. Thirteen migrations (0154 to 0166). Back up before updating. Updating keeps all data. Quote names are gone: a quote's name moves to the top of its notes. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Accounting switch** in **Settings → General**: off hides Quotes, Orders and Clients and keeps their data ([wiki/Settings-General.md](wiki/Settings-General.md))
- **Taxes** in a new **Settings → Accounting** tab, and on a quote: a tax on production and one on labor, each included in the price or added to it. A quote keeps the taxes it used ([wiki/Accounting-Settings.md](wiki/Accounting-Settings.md), [wiki/Quotes.md](wiki/Quotes.md))
- **Discounts** on production and on labor, by percentage or amount, and a **client's default discount** that fills in when you pick the client ([wiki/Quotes.md](wiki/Quotes.md), [wiki/Clients.md](wiki/Clients.md))
- **Several projects in one quote**, plus uploaded `.3mf` files, with the production cost of each
- **The quote document**: a PDF with your company details and logo, the client, the lines, discounts, taxes and totals, and a **Valid until** date of the quote's own
- **Document templates** in **Settings → Accounting**: A4 or Letter, branding left or right for the envelope's window, logo size, title, accent color, Markdown texts with variables, and a live PDF preview
- **Send quote** by email: To, Cc and Bcc, a message from an email template that you can edit, the PDF attached; the quote shows **Sent on**, a history and **Changed since sent**, and the list has a **Sent** column
- **Settings → Emails**: the mail server (moved from Alerts settings) and email templates for alerts, the test email and quotes, with variables and a preview, under a new **Emails** right ([wiki/Emails.md](wiki/Emails.md))
- **Company branding**: name, address, email, phone, website, NIF and a logo, for quote documents and emails
- **Spool selection** for all plates, in a project's Print setup and on a quote: match by color, one spool, or clear ([wiki/Projects.md](wiki/Projects.md))
- **Production cost options per plate**: printer wear, accessory wear, maintenance and energy on or off, with their lifetime hours; also for a quote's print typed in by hand. They change estimates only, never recorded prints
- A print outcome **Unknown** for a job that ended unseen, with a **Print ended unseen** alert ([wiki/Bambu-LAN.md](wiki/Bambu-LAN.md))

### Changed
- **Every form saves with Save**: settings, My account, the hub machine page, Print setup's slicer fields and Dashboard → Customize no longer save as you leave a field. Leaving with unsaved changes asks first
- **Quotes are numbered by year** (`2026/001`) by the app. The quote name is gone, and a file import only adds quotes
- **Print setup and quotes**: files and plates are folding cards, only a checkbox picks, a file's checkbox picks all its plates, a plate's setup takes the full width, and each slot shows a larger file color beside the picked spool's
- **Printer lifetime** and **Accessory lifetime** are edited in **Printers → Settings**, and follow its rights
- **Branding** is two cards, **App branding** and **Company branding**; a client's address is five fields, as the company's is

### Fixed
- **Turning on email or ntfy** no longer sends every open alert at once: only new alerts are sent, also after a channel is switched on or a kind is set to **Notify**
- **A Bambu LAN print that ended while the app restarted** now gets its grams from the job file
- A print that ended while the app was down, with the next one already running, was recorded with a guessed outcome and no grams
- A new print could keep the file and totals of the one before after a dropped connection
- A Bambu printer at its connection limit said **The vendor service can't be reached**; it now says it takes no more connections
- **Add widget** on the dashboard did nothing when the app was opened by a LAN address over http
- A user who can't see another user's project could still put it on a quote, order or print, and slice its files, by sending its id

### Not tested on real hardware
- A Bambu LAN print that ended while the app restarted (R11) or while it was down across two prints (R13), and a printer at its connection limit (R12)
- A cancelled print raising its warning on the A1, grams of a Bambu LAN print from the job file end to end (R10), the A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The humidity of a first AMS (a level) and of an AMS HT

## [6.4.0-alpha.3] - 2026-12-03

Pre-release, third of 6.4.0. Lists everything since 6.4.0-alpha.2. Four migrations (0150 to 0153). Back up before updating. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Load spools into printers**, a right of its own: on for Admin and Editor, off for Viewer, and switchable per role and per user. An editor loads, accepts and clears the spool in a printer's slot without managing printers ([wiki/Roles.md](wiki/Roles.md), [wiki/Printers.md](wiki/Printers.md))
- **A spool's filament preset**: an optional **Filament preset** on a spool, which the slice setup offers first for it. Empty keeps the automatic match ([wiki/Filament.md](wiki/Filament.md))
- **Read from printer** on a printer's loaded spools, and Filament's **Sync** reads every live printer's slots too, so the spools match the AMS after you change them ([wiki/Printers.md](wiki/Printers.md))
- **AMS humidity and temperature** in the live status, as a percentage or the AMS's level; an AMS Lite has no sensor and shows none ([wiki/Bambu-LAN.md](wiki/Bambu-LAN.md))
- **New accessories from the printer**: an AMS that a Bambu LAN printer reports by its serial is suggested in Alerts, with **Add** to create and install it, or to move or install a known one. Its firmware shows on its page. Nothing is created without you ([wiki/Accessories.md](wiki/Accessories.md))
- **Alerts for a printer's prints**, switched per source in its Edit dialog: **Finished** (success), **Failed** (error) and **Cancelled** (warning, new) for every live printer source ([wiki/Alerts.md](wiki/Alerts.md), [wiki/Sources-and-Sync.md](wiki/Sources-and-Sync.md))

### Changed
- **The live status card** shows each spool unit (AMS) on its own, named after its accessory with a link (for example **02-AMS Pro 2**), with its humidity, temperature and spools. A spool loaded in a slot shows by its name, linked, with the grams left. On a wide screen the printer is on the left and its units on the right; the card takes the dashboard's full width ([wiki/Printers.md](wiki/Printers.md#live-status))
- **An accessory's page shows the live status** of the printer it is on ([wiki/Accessories.md](wiki/Accessories.md#live-status))

### Fixed
- **Test connection** on a Bambu LAN source that works said **The vendor service can't be reached**: the A1 refuses another connection, so a test of the same printer and access code now uses the one already open
- **A print's grams from its job file survive a restart**: a server that stopped without closing (a crash, a power cut) during a print lost the grams the job file gave, and the print waited in Filament with grams unknown until the Bambu Cloud sync filled them
- The printer page's loaded spools showed `form.spoolOption` and `spools.name` instead of spool names when the page was opened directly

### Not tested on real hardware
- A cancelled print raising its warning on the A1 (covered by tests with the mock printer)
- Grams of a Bambu LAN print from the job file end to end, a large job file, and the Cloud twin when the file can't be read (R10)
- The A1 in LAN Only mode with a print started over LAN (R2), the A1 through a container connector (R1)
- The humidity of a first AMS (a level) and of an AMS HT
- Tested by hand on the A1 with its AMS 2 Pro: an editor loads and clears a spool, **Read from printer** and Filament's **Sync**, humidity and temperature, the AMS suggested and **Add** filled in with its serial, a spool's preset offered first in the slice setup, and a finished print with **Finished** switched off raising no alert

## [6.4.0-alpha.2] - 2026-12-02

Pre-release, second of 6.4.0. Lists everything since 6.4.0-alpha.1. One migration (0149). Back up before updating. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Changed
- **A new row you skip in a review is remembered**: confirming a **Review and import** with a new row (a spool, a print, any type) on **Skip** keeps it out of later reviews' waiting count and never creates it in an automatic sync. It stays listed, greyed, as **You skipped this**; choosing **Create** brings it back ([wiki/Sources-and-Sync.md](wiki/Sources-and-Sync.md), [wiki/Archive-and-Delete.md](wiki/Archive-and-Delete.md))
- **A LAN-tracked print shows in a Bambu Cloud review**: its differences (grams per slot, filament, spool, duration, result, title) show with **Skip** preselected, so a wrong LAN print can be corrected from the Cloud's data. It never counts as waiting and no automatic sync applies it; an automatic sync still fills empty grams ([wiki/Bambu-Cloud.md](wiki/Bambu-Cloud.md), [wiki/Bambu-LAN.md](wiki/Bambu-LAN.md))

### Fixed
- A twin's **Update** keeps a slot you chose not to track

## [6.4.0-alpha.1] - 2026-12-02

Pre-release, first of 6.4.0. Lists everything since 6.3.0. No migration. Back up before updating. Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Fixed
- **Copy works in dialogs**: the pairing code, change user, replace a machine and command **Copy** buttons copied nothing over `http://<lan-ip>`; they now copy, or say **Copy failed**. The headless pairing window has a **Copy** button too ([wiki/Hub-Management.md](wiki/Hub-Management.md))
- **A network printer is named by its printer** on **Settings → Integrations** and on a machine's page in Hub management ("A1 · Bambu Lab printer (LAN) at 192.168.1.81"), not "Bambu Lab printer (LAN) account". Its card shows a square printer icon, a spool library (Spoolman) a server icon, and no "Not synced yet", because a printer on the network is a live link ([wiki/Integrations.md](wiki/Integrations.md))
- **The footer is centered**, and every screenshot shows the sidebar with the wide logo and no app name
- **A print setup whose file is gone can be saved**: a plate of a renamed or deleted 3MF no longer makes **Save** and **Slice** fail. The page says how many plates go when you save, and **Save** removes them. The print estimate leaves them out ([wiki/Projects.md](wiki/Projects.md))

## [6.3.0] - 2026-12-01

Lists everything since 6.2.0. Back up before updating (from this version on, the app also backs up by itself before any migration). Five migrations (0144 to 0148). Updating keeps all data. Connectors update to the hub's version.

### Added
- **The connector on ARM, in Docker and on a NAS**: a Linux ARM64 archive (app and connector), multi-arch images for x64 and ARM64, and a connector image (`ghcr.io/emanuelmoniz/3d-maker-suite-connector`) for a NAS or server that keeps project files for a hub and reaches the printers on its network. `PUID` and `PGID` choose who owns the files, for the app image too. An ARM machine doesn't slice ([wiki/Connector-Setup.md](wiki/Connector-Setup.md), [wiki/Docker.md](wiki/Docker.md))
- **Headless connectors**: pair with no screen from `CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE` and `CONNECTOR_NAME` (or flags); `install.sh --headless` installs a systemd service on Linux, and the Windows installer a task that runs with nobody signed in, also as a named account for network shares. **Hub management → Pair a device** makes a 24-hour code with the commands for each kind ([wiki/Connector-Setup.md](wiki/Connector-Setup.md))
- **Files on a NAS**: shared folders say **Share** (rescanned only) and **Read-only**, and a share that drops and comes back is watched again
- **Connectors follow the hub to a new address**: a new Public address is told to every connector, which switches once the hub answers there; after a move, **Change hub address** on the connector's page or a new `CONNECTOR_HUB_URL` ([wiki/Hub-Setup.md](wiki/Hub-Setup.md#when-the-address-changes))
- **Replace a machine with a new computer**: a code that takes over the old machine's entry, with its name, folders, printers and slicer; **Change path** for a folder that moved ([wiki/Connector-Setup.md](wiki/Connector-Setup.md#move-to-a-new-computer))
- **Remove a connector**: **Unpair** tells the hub, **Remove this computer…** on the connector's page, `install.sh --uninstall`, and the Windows uninstaller unpairs it
- **A backup before every migration**, on every install (Docker, source, installers), and a rollback in Docker with the app's steps ([wiki/Updates.md](wiki/Updates.md))
- **Restore on a new install** from the first-run screen, with no account first; uploads go to disk with no size limit but the free space; **Restore and restart** in one go, and **Undo restore** for 7 days ([wiki/Backups-and-Restore.md](wiki/Backups-and-Restore.md))
- **Uninstall…** in **Settings → About & updates**, with **Also delete my data** ([wiki/Move-or-Uninstall.md](wiki/Move-or-Uninstall.md))
- **First admin from another device**: before the first account exists, any device opens **Create the admin account** with the setup token from the log, with no `APP_ALLOWED_HOSTS`. An address the app refuses shows **This address isn't allowed** with what to do, instead of raw JSON ([wiki/First-Run.md](wiki/First-Run.md))
- **Grams of a Bambu LAN print** come from the job file read from the printer, and from the Bambu Cloud twin when the file can't be read ([wiki/Bambu-LAN.md](wiki/Bambu-LAN.md))
- A Bambu LAN source asks for the printer's IP when its announcement isn't heard (a container or another subnet)

### Changed
- A backup also holds the Public address, the model images and a worker's zip system presets, and slicers the app installed are installed again after a restore
- The Public address choice **Domain or external IP** is now **Domain or other address**, and says it saves when you leave the box
- **Settings → Integrations** shows only to people with the integrations right; editors get no empty tab

### Fixed
- A database from a newer version is refused, at restore and at start, with the version to install
- **Restore and restart**, **Restart server**, updates and **Stop server** no longer hang while a page with live printer status is open
- The machine's first network address skips virtual adapters (WSL, Hyper-V, Docker, VPN), so an automatic Public address and **Internal IP** point at the real network
- The Windows uninstaller leaves no empty program folder

### Not tested on real hardware
- The A1 through a container connector (host and bridge networking), and in LAN Only mode with a print started over LAN
- Printers of other brands (Prusa, OctoPrint, Klipper) and a real Spoolman
- A real ARM64 board (Raspberry Pi), a NAS with Docker and real SMB or NFS shares, Windows Server with a reboot and a share on another machine, a managed slicer in the image as the `PUID` user, macOS and Linux **Uninstall…**
- Grams of a Bambu LAN print end to end on the A1, and a Docker update and rollback by hand
- Tested by hand on Windows 11 and an x64 Ubuntu server: update backup, newer data refused, restore on a fresh and an installed app, **Uninstall…** with and without data, the hub moved, a machine replaced and removed, a connector following a hub update, and the first admin from another device

## [6.2.0] - 2026-11-20

Stable release. Everything in 6.2.0-alpha.1 is included; the only change after alpha.1 is a test fix, so nothing a user sees changed. Three migrations (0141 to 0143). Back up before updating. Updating keeps all data. Connectors update to the hub's version. This release publishes the wiki and the documentation site.

Changes are listed under [6.2.0-alpha.1](#620-alpha1---2026-11-20) below.

## [6.2.0-alpha.1] - 2026-11-20

Pre-release, first of 6.2.0. Lists everything since 6.1.0. Back up before updating. Three migrations (0141 to 0143). Updating keeps all data. Connectors update to the hub's version. This pre-release does not publish the wiki or the documentation site.

### Added
- **Help on every page**: a Help icon in each page header opens the section of the guide for that screen, and the card help links and the sign-in and first-admin screens open it too. The guide is built from `wiki/` and ships inside the app at `/guide/` (no sign-in, no internet; about 4 MB more in the installers and the image). Without a build, `/guide/` redirects to the public site ([wiki/Home.md](wiki/Home.md))
- **A documentation site** built from `wiki/` on GitHub Pages; the GitHub wiki stays as a mirror
- **User guide in `wiki/`**: a page for every screen, with a screenshot per screen; `pnpm wiki:check` guards links, anchors, images and the sidebar. The guides in `docs/` are now pointers to it
- **Accessory warranty alert**: an accessory whose warranty ends within 30 days raises one alert that names its printer and opens the accessory
- **Maintenance history can be edited and deleted**: a task, printer or accessory lists its records; edit the date, cost and notes, or delete one (the due date falls back to the previous record). **Write** changes the person's own records, **Manage** any ([wiki/Maintenance.md](wiki/Maintenance.md))
- **A slicer on this computer is found and used with no path typed**, including a Flatpak install on Linux (run as `flatpak run <id>`); a typed path still wins. Without a program, **Use as slicer** is greyed out with the reason ([wiki/Slicers.md](wiki/Slicers.md))

### Changed
- **Every page checks the right it needs**: a form a person may only read opens its item or list with "Your role can't change this."; an area with no right shows "You can't open this"; a missing or hidden item reads "This doesn't exist, or you can't open it." Buttons follow the same rights ([wiki/Roles.md](wiki/Roles.md))
- The sidebar, the sign-in card and the guide show the same wide logo

### Fixed
- **Scan folders** on Projects only shows with **Write**, as the scan needs it
- Installing an archived accessory is refused

### Removed
- **Collections**: the `/api/collections` endpoints and the **Filter by collection** list on Projects are gone; no screen could create a collection. Tags replace them: the update turns each existing collection into a tag of the same name (an existing tag of that name is reused) on the same projects, and turns tags on if they were off, so nothing disappears. Descriptions are dropped. Scripts that call `/api/collections` use `/api/tags` instead ([wiki/Projects.md](wiki/Projects.md))

## [6.1.0] - 2026-11-18

Stable release. Everything in 6.1.0-alpha.1 to alpha.3 is included; the only change after alpha.3 is the logo below. No migration. Back up before updating. Updating keeps all data. Connectors update to the hub's version.

### Changed
- The sidebar, the sign-in card and the connector page use the simple horizontal logo, without the small tags that were hard to read in the app. README and GitHub keep the full logo, and the icon is unchanged ([docs/configuration.md](docs/configuration.md))

## [6.1.0-alpha.3] - 2026-11-18

Pre-release, third of 6.1.0. Lists what changed since 6.1.0-alpha.2. Back up before updating. No migration. Updating keeps all data. Connectors update to the hub's version.

### Added
- **Admin pages are tabs of Settings**: Integrations, Users, Roles, Data (Import and Export) and Logs, each shown with the right its page needed. Old addresses (`/integrations`, `/hub`, `/logs`, `/users`) redirect and keep their search and hash ([docs/users.md](docs/users.md))
- **Log settings on a gear page of the Logs tab**; the tab always shows and says when logging is off
- **Sources as one table**: Printers, Prints and Filament sources are a table with a row per source, an account's name before its email. Catalog and Projects settings get a **Consumers** tab for what machines get from the server ([docs/hub.md](docs/hub.md))
- **Default slicer and default install** are set from the integration card menus
- **Record prints switch for a network printer**: every printer on the network is a row of Prints > Sources. Off, no print is written (on the hub or from a connector) while live status goes on; Moonraker skips the off period when it is switched back on ([docs/prints.md](docs/prints.md))
- **Catalog is back in the sidebar**, under Filament, at `/catalog/printers` and `/catalog/filament`; old `/settings/catalog/...` addresses redirect ([docs/catalog.md](docs/catalog.md))
- **Printers has tabs**: Printers, Accessories and Maintenance (`/printers/maintenance`). Maintenance leaves the sidebar, `/maintenance` redirects, and a maintenance alert links to the tab. Maintenance shows with its own `maintenance` right ([docs/printers.md](docs/printers.md))
- **One collapsible card header** everywhere (project page and form, deleted presets, source cards): the whole title row is the button
- The sidebar logo grows to the container width when the app name is hidden, and the switch is named **Show app name**

### Changed
- A manual **Check for updates** shows its result without an alert; the scheduled check alerts only for a newer version

### Fixed
- A connector that is downloading its update is no longer reported as outdated: the hub asks it to update once per hub version and alerts after 15 minutes, or at once if the update fails
- Catalog no longer asks for the admin-only slicer zip sources when an editor or a viewer opens it (a 403 in the browser console)
- The Maintenance install dialog selects the first option when its list loads after it opens
- The Catalog link on Printers settings had no text
- Vitest runs of long synchronous test files no longer fail with "Timeout calling onTaskUpdate"

## [6.1.0-alpha.2] - 2026-11-18

Pre-release, second of 6.1.0. Lists what changed since 6.1.0-alpha.1. Back up before updating. Migration 0138 applies (a network printer's name moves to its printer). Updating keeps all data. Connectors update to the hub's version.

### Added
- **Integrations shows what is set up**: a card exists only for a source or slicer with rows, **Add integration** is the one way to add one (a slicer on a machine included), and **Remove integration** in a card's menu removes the whole card. Imported printers, prints and spools stay, unlinked ([docs/integrations.md](docs/printers.md))
- **Collapsible integration cards**, folded by default, remembered per browser, open by themselves on an error
- **Bambu Cloud sign-in inside the Add and Edit forms**: the account is saved only once sign-in works, and there's no separate sign-in page ([docs/bambu-cloud.md](docs/bambu-cloud.md))
- **System info** for machines and this server (live, from a connector about every 30 s, never stored) ([docs/hub.md](docs/hub.md))
- **Hide the app name** in the sidebar; the sign-in and connector pages follow the sidebar logo ([docs/branding.md](docs/configuration.md))
- The machine page links to Integrations by what exists

### Changed
- A network printer source asks for a name only when it creates a new printer. After that the name is the printer's, renamed on the printer page ([docs/printers.md](docs/printers.md))

### Fixed
- Unit and e2e tests honour `TEST_TIMEOUT`

## [6.1.0-alpha.1] - 2026-11-17

Pre-release, first of 6.1.0. Lists what changed since 6.0.0. Back up before updating. No migration. Updating keeps all data. Connectors update to the hub's version.

### Added
- **Sync from the page**: Printers, Filament (spools), Prints and every Catalog table get a **Sync** button, and Catalog a **Sync all**. It syncs now the enabled sources whose data type is on Auto and that you may sync; it is hidden when there are none. Manual and Off sources are skipped, and the schedule isn't touched ([docs/printers.md](docs/printers.md), [docs/filament.md](docs/filament.md), [docs/prints.md](docs/prints.md), [docs/catalog.md](docs/catalog.md))
- **Sort and filter the printers by Monitoring**, with a "States changed, refresh" hint instead of rows that move by themselves ([docs/printers.md](docs/printers.md))
- **Copy code** button on the hub's pairing code
- **Print time** of a project's sliced plates in its production cost ([docs/projects.md](docs/projects.md))
- **Scan folders** moved into the Projects page header

### Changed
- A printer whose only sources have no live status (Bambu Cloud) shows **Synced** and **Synced only**, not Not monitored, and says it syncs on its schedule ([docs/bambu-cloud.md](docs/bambu-cloud.md))

## [6.0.0] - 2026-11-17

Stable release. Everything in 6.0.0-alpha.1 to alpha.5 is included; nothing changed after alpha.5. Back up before updating. Migrations 0131 to 0137 apply as described in the pre-releases. Updating from 5.x keeps all data. Connectors update to the hub's version; one older than 6.0.0 can't reach printers.

### Added
- **Printers on the hub's network or through a connector**: Moonraker (Klipper), Bambu LAN, PrusaLink and OctoPrint join Bambu Cloud, with live status, prints and grams from the job file ([docs/printers.md](docs/printers.md), [docs/bambu-lan.md](docs/bambu-lan.md), [docs/moonraker.md](docs/moonraker.md), [docs/prusalink.md](docs/prusalink.md), [docs/octoprint.md](docs/octoprint.md))
- **Printers through a connector** and **Spoolman through a connector**: a hub on another network (a VPS) reaches printers and imports and writes back Spoolman spools through a machine on your LAN ([docs/hub.md](docs/hub.md))
- **Spoolman**: spools imported through the usual review, and each print's usage written back exactly once ([docs/spoolman.md](docs/spoolman.md))
- **Loaded by the printer**: a printer that reports its slots loads the spool there with no click; **Accept** loads the likeliest one where several fit ([docs/printers.md](docs/printers.md#grams-and-spools))
- **Faster printer status** for Bambu LAN: a change shows within about 2 seconds ([docs/bambu-lan.md](docs/bambu-lan.md))
- **Connection and monitoring**: a live Monitoring column on the Printers list and a Connection section on each printer ([docs/printers.md](docs/printers.md#connection-and-monitoring))
- **A spool linked to several libraries**, and an RFID tag on the spool page
- **Supported printers** table in the README

### Fixed
- The spool on the back of a Bambu printer (and an AMS HT) can be loaded

## [6.0.0-alpha.5] - 2026-11-17

Pre-release, fifth of 6.0.0. Lists what changed since 6.0.0-alpha.4. Back up before updating. Migration 0137 applies. Updating keeps all data. Connectors update to the hub's version.

### Added
- **Loaded by the printer**: a printer that says what is in each slot (Bambu LAN, also when idle, also through a connector) loads the spool there with no click. It loads the spool whose tag it reads, or the only spool of that material and colour. Where several fit, the printer's page shows the likeliest one and **Accept** loads it. A spool you pick stays until the printer reads another spool's tag there, and an emptied tray unloads only a spool the printer loaded. Moonraker loads the Spoolman spool a job names, never the job file's colours ([docs/printers.md](docs/printers.md#grams-and-spools))
- **Faster printer status**: a Bambu LAN printer is read the moment it reports a change, not on the next timer tick, so a swapped spool (and its auto-load) shows within about 2 seconds instead of up to 15, also through a connector. Other printers are read as before ([docs/bambu-lan.md](docs/bambu-lan.md))
- Migration 0137 (who loaded a spool; spools loaded until now count as yours)

### Fixed
- The spool on the back of a Bambu printer (and an AMS HT) can be loaded: a slot is any the printer reports, not only 1-16. The printer's page names them **External spool** and **Single-slot unit**

## [6.0.0-alpha.4] - 2026-11-17

Pre-release, fourth of 6.0.0. Lists what changed since 6.0.0-alpha.3. Back up before updating. Migration 0134 applies as described below. Updating keeps all data. Connectors update to the hub's version.

**Not yet checked on real printers or a real Spoolman:** the printer scenarios of the real test run on simulated printers first. Tell us how they work for you.

### Added
- **Printers through a connector**: a hub on another network (a VPS) reaches Moonraker, Bambu LAN, PrusaLink and OctoPrint printers through the connector of a machine on the printer's network. Pick the machine under **Reached from** when you add the printer, or on the machine's page under **Printers**. The connector reads live status and history and never controls the printer; a print that ends while the hub is down is kept on the machine and recorded when the hub is back ([docs/hub.md](docs/hub.md#printers-through-a-connector))
- **Spoolman through a connector**: a hub on another network imports the spools of a Spoolman on your LAN and writes each print's usage back, exactly once, through the connector of a machine there. Pick the machine under **Reached from** when you add Spoolman, or on the machine's page under **Printers and spool libraries**. Charges wait on the hub while the machine is offline. It is the connector's only write outside its folders: a spool's used weight and spools Spoolman doesn't have yet ([docs/hub.md](docs/hub.md#spoolman-through-a-connector))
- **Printer unreachable** alert: the connector a printer is reached through went offline during a print. **Printer offline** stays for a printer that stops answering
- **Spoolman name** (optional): name your Spoolman when you add or edit it. The card shows it instead of "Spoolman account", and so does the machine's page when Spoolman is reached through it ([docs/spoolman.md](docs/spoolman.md))
- **Connection and monitoring**: the Printers list has a live **Monitoring** column (not monitored, idle, printing with its percent, paused, offline, machine offline, source error), and a printer's page a **Connection** section with each source, its address, whether a credential is set (never its value) and where it is reached from ([docs/printers.md](docs/printers.md#connection-and-monitoring))
- Migration 0134 (a printer source's machine, the new alert kind). Connectors update to the hub's version; one older than this can't reach printers

## [6.0.0-alpha.3] - 2026-11-17

Pre-release, third of 6.0.0. Fixes only, since 6.0.0-alpha.2. No migrations. Updating keeps all data.

### Fixed
- The **Filament to review** alert has a **Review filament** button to the queue, like the other alerts, and its Task no longer reads "undefined"
- In **Filament to review**, the spool column was too narrow to show the spool you picked
- **Edit print**: the Started field's time took the whole row and squeezed the date to nothing, with the calendar button outside the field

## [6.0.0-alpha.2] - 2026-11-16

Pre-release, second of 6.0.0. Lists what changed since 6.0.0-alpha.1. Back up before updating. Migrations 0131 (learned spool tags, a printer's several sources), 0132 (usage written back to Spoolman) and 0133 (a spool's links to its libraries) apply as described below. Updating keeps all data.

**Not yet checked on real printers:** PrusaLink and OctoPrint follow printer messages others published, and Bambu LAN with LAN Only mode on, and a print started over LAN, is still to try on a real printer. Tell us how they work for you.

### Added
- **Moonraker** (Klipper printers): live status, history backfill and prints recorded when a job ends; grams from the file's totals per tool, or the length really extruded for a cancelled print; the Spoolman spool a job names goes on its slot ([docs/moonraker.md](docs/moonraker.md))
- **Bambu LAN**: Bambu Lab printers on your network, with the access code; no Developer mode needed, and it works while the printer is on the cloud. Live status and AMS slots with their RFID tag; grams from the job's 3MF, read once per print; the printer is found by its broadcast and followed when its IP changes. One printer can have Bambu Cloud and Bambu LAN, and each print is recorded once ([docs/bambu-lan.md](docs/bambu-lan.md))
- **PrusaLink** (Prusa MK4, XL, MINI, MK3): live status and prints, with grams from the job file's totals ([docs/prusalink.md](docs/prusalink.md))
- **OctoPrint**: live status and prints through its push socket, with grams from the job file's totals; a cancel is one cancelled print ([docs/octoprint.md](docs/octoprint.md))
- **Spoolman**: import its spools through the usual review and write what each print takes back to the Spoolman spool, exactly once, with retries and restarts safe. A print Moonraker already reported to Spoolman isn't written again. **Write usage back** and the number of charges waiting are on the integration's card ([docs/spoolman.md](docs/spoolman.md))
- **A spool linked to several libraries**: the same roll in Bambu Cloud's filament manager and in Spoolman is one spool. A spool another library brought in is suggested as the one you have (**Maybe a spool you have: update links it**) and never made twice. The spool's page lists each library it is in, and **Unlink** keeps the others
- **RFID tag on the spool page**: a spool learns the tag of a slot charged to it, and a print naming the tag then charges that spool. **Forget tag** drops it
- **Supported printers** table in the README

### Changed
- The double-tracking warning is server-wide: it shows when two spools lines, or a prints and a spools line, track usage
- Deleting a spool marks every library it was linked to, so none of them brings it back

### Fixed
- One Moonraker job could be recorded twice, by its start and by its history id
- The Bambu LAN setup form says on the field, translated, to enter the IP or the serial, instead of a generic save error
- The spool page named a Bambu Cloud spool's source by a missing key

## [6.0.0-alpha.1] - 2026-11-16

Pre-release, first of 6.0.0. Lists everything since 5.6.2. Back up before updating. Migrations 0127 (printer alerts), 0128 (where a usage's grams came from), 0129 (loaded spool per printer slot) and 0130 (review policy) apply as described below. Updating keeps all data.

**For Bambu Cloud users:** automatic syncs no longer hold back prints for review. Every new print is recorded at once, with or without a spool or a project; a filament slot that isn't sure waits in **Prints → Filament to review**. Prints held when you update come in with the next run. Review and import by hand is unchanged.

### Added
- **Live status** on the dashboard and each printer's page: state, progress, time left, layer, temperatures and filament slots, for printers whose source reports it. Read-only. The sources for real printers (Moonraker, Bambu LAN, PrusaLink, OctoPrint) follow in the next pre-releases; this one has the foundation and a simulated printer ([docs/printers.md](docs/printers.md#live-status))
- **Prints recorded automatically** when a printer's job ends: finished, cancelled or failed, once, with its project linked by title when one matches. A print seen half-way, a restart during a print and a double end report are handled; two sources for one printer make one print
- **Grams from the job file and the project plate** when the printer doesn't report them (OrcaSlicer, PrusaSlicer and Bambu Studio totals). A cancelled or failed print gets the share of the material it reached, marked estimated; each usage shows where its grams came from
- **Loaded spool per printer slot**: set, change and clear it on the printer's page; the spool's page says where it is loaded. It is charged when the printer can't say which spool it used, unless its material contradicts the printer's
- **Review level** (Never, When unsure, Always) in Prints settings, on a source line and on a printer's form; the most specific wins. A suggested spool is preselected in Filament to review, estimated grams are marked and can be corrected in the row, and **Accept suggestions** accepts them all ([docs/printers.md](docs/printers.md#review-level))
- **Alerts:** print finished, print failed, printer offline (during a print, after 2 minutes) and filament to review ([docs/alerts.md](docs/alerts.md#printer-alerts))
- **Host** source kind: a printer added by address and key, listed and synced like an account
- `pnpm test:battery` for running the tests on a laptop on battery

### Changed
- Bambu Cloud automatic print syncs record every print at once instead of holding back those without a single matching spool or a project. **Sync waiting for review** no longer counts prints from automatic runs

## [5.6.2] - 2026-11-14

Lists everything since 5.6.1. No migration.

### Changed
- **Use slicer as server worker off** removes the machine's slicer installs from Integrations, after a confirmation (as Remove there: a slicer the hub installed on it is uninstalled, what they imported stays), so it can't be set up as a worker while off. Before, its existing installs stayed
- A machine's page: **Sync sources configurations**, as in Integrations, is at the foot of the Slicers catalog card (with **Catalog sources**) and of the Projects card (with **Projects sources**), each while one of that card's switches is on, in place of one shared card
- The Slicers catalog card no longer has a hint under its switches

## [5.6.1] - 2026-11-14

Lists everything since 5.6.0. Migration 0126 adds a machine's Use slicer as server worker switch (on for machines that are slice workers already) and its Slicers catalog switches (on). Updating keeps all data.

### Added
- **Use slicer as server worker** on a machine's page (Slicers card, Hub management): Integrations offers a machine for a slicer install only while it's on, and the link to install or manage a slicer there shows only then. Setting a machine up as a worker in Integrations turns it on ([docs/hub.md](docs/hub.md))
- **Slicers catalog** card on a machine's page, while it has a slicer (found, or installed by the hub): **Receive from server** and **Share to server**, as Projects'. Off, the machine isn't listed that way on Catalog → Settings → Sources, and its slicers' lines in that direction go off

### Changed
- A machine's page has one **Edit Catalog/Projects sources configurations** card, shown while one of its Receive or Share switches is on, with **Catalog sources** and **Project sources** buttons, in place of a Sync sources configurations part in the Slicers and Projects cards
- **Start at login** (Settings → General) is a switch, not a checkbox
- A failed Bambu Cloud request logs why (for example `ENOTFOUND`), not only "TypeError"

### Fixed
- **"Printers from Bambu Cloud could not sync" after the PC wakes from sleep.** The overdue sync ran the moment the PC woke, before its network was back. Scheduled syncs now wait 2 minutes after a sleep
- The Bambu Cloud account photo never showed, and each page load logged a 404: Bambu's server sends it as `image/jpg`, which wasn't accepted

## [5.6.0] - 2026-11-13

Stable release of 5.6.0. Lists everything since 5.5.0. Back up before updating. Migrations 0122 (Open in slicer rights), 0123 (check-out locks, cleared on upgrade), 0124 (rescan schedule) and 0125 (usage corrections) apply as described below. Updating keeps all data.

### Added
- **Busy spinner** on actions that can take over a second (Sync now, check for updates, slicer install and remove, backup, export, import apply, empty trash, restarts). It appears after about 1 s, and screen readers get the busy state
- **Tags setting** (Settings → General): hides tags install-wide and restores them when turned back on; nothing is deleted ([docs/configuration.md](docs/configuration.md#in-app-settings)). Projects can now get tags from their form
- **User accounts switch** (Settings → General): off works like the no-users mode, for a single user. Users, roles and sessions are kept; turning it back on signs everyone in again. The hub needs accounts, so each switch blocks the other ([docs/users.md](docs/users.md))
- **Users | Roles page** in the menu, with Users and Roles tabs, in place of those two Settings sections. Old links redirect
- **Logo and icons:** the app icon in the favicon, sidebar, sign-in pages and connector page, the installers (Windows, macOS, Linux) and the README header
- Printer and project names on Stats link to their page
- **Last saved by `<user>` on `<device>`, `<time ago>`** on each project file, information only: on a hub root the last save that reached the hub, on a device root the device's user and the device as its last scan saw ([docs/hub.md](docs/hub.md#no-locks-conflicts-and-last-saved-by))
- **Uploads with a conflict check:** while the hub is on, replacing a file checks it didn't change since the page listed it. If it did, the upload is kept as `<name> (conflict <user> <date>).<ext>` and the Sync conflict alert is raised. With **Keep earlier versions of files** on, a browser upload keeps the replaced file as a version too ([docs/projects.md](docs/projects.md#uploading-files))
- **Upload into a device folder** while the device is online: its connector writes the file, with the same check. Versions of those uploads are kept on the device, in the connector's data folder, and listed on the project page ([docs/hub.md](docs/hub.md#uploading-into-a-device-folder)). Each device folder is sent once again after the update, so its files gain their hashes
- **Public address** (Settings → General): the address used for links in alerts and emails, picked from Automatic, Internal IP, or a Domain or external IP, with a test from the server. `APP_PUBLIC_URL` still works. Test notifications by email and ntfy carry the link
- **Download project files:** a file, a folder or the full project folder (as a zip) from the project page, for anyone who sees the project, hub folders and device folders alike. A device folder needs its workstation online; offline it says so
- **Rescan setting per project folder** (on, every hour by default, with the catalog sync's frequency and time). A server folder re-reads only folders that changed; a device folder is rescanned by its connector, which keeps shared folders (SMB, cloud drives) up to date ([docs/hub.md](docs/hub.md#indexing-a-shared-folder))
- **Device folders on the Projects scan status:** a bar while a device indexes its folders, dropped when it goes offline
- **Correct usage** for printers and accessories, with its history, like a spool's correction. Usage and maintenance due include the corrections ([docs/printers.md](docs/printers.md))
- A link to the latest release next to the hub switch

### Changed
- Restart and update show a full-screen overlay that blocks the page until the server is back, in place of the banner
- Catalog import and export are on **Import | Export**; the brands type is labelled Printer brands
- Two-column layout on desktop for settings cards and long forms; Alerts settings has separate Email and ntfy cards; printer, accessory, print and order forms lay fields two by two
- Projects is in the mobile bottom bar, Printers under More
- Hub device page: Restart, Stop and Revoke at the top right with the online pill next to the name; no Actions card
- Prints table: the print name comes first, the project second, with no design link icon next to the name
- The Stats printer and outcome tables are stacked; the trash icon is red everywhere
- The server's Fastify is 5.12.5 or newer, and its request logging uses `LogController`, which removes a deprecation warning in tests and CI. No change for users

### Removed
- **Open in slicer and Open folder.** Files stay where they are: the server replicates its project folders to the devices that receive them, and opening a file is your own step. The default slicer on a device page and the `machine.slicers` right go too
- **Check-out locks** (Hub management → Settings), with Done editing, force-unlock and "Being edited by". Two devices saving the same file still never overwrite each other: the later save becomes a conflict copy. Upgrading clears every lock, and files read-only on a device only because of a lock turn writable at its next sync. Read picks and download-only files stay read-only

### Fixed
- With **Tags** turned off, a page could still ask for the tag list while the settings were loading. Tag requests now wait for the settings
- After a restart, the page reloaded as soon as anything answered, which could be the old process still closing. It now waits for the new one

## [5.6.0-alpha.4] - 2026-11-13

Pre-release, fourth of 5.6.0. No migration.

### Fixed
- With **Tags** turned off, a page could still ask for the tag list while the settings were loading. Tag requests now wait for the settings

## [5.6.0-alpha.3] - 2026-11-13

Pre-release, third of 5.6.0. Same app as alpha.2: only the end-to-end tests changed, to follow the new prints table columns and the device page header. No migration.

## [5.6.0-alpha.2] - 2026-11-13

Pre-release, second of 5.6.0. Lists everything since 5.6.0-alpha.1. Back up before updating. Migrations 0122 (Open in slicer rights), 0123 (check-out locks), 0124 (rescan schedule) and 0125 (usage corrections) apply as described below.

### Added
- **Last saved by `<user>` on `<device>`, `<time ago>`** on each project file, information only: on a hub root the last save that reached the hub (a device's sync or a browser upload), on a device root the device's user and the device as its last scan saw ([docs/hub.md](docs/hub.md#no-locks-conflicts-and-last-saved-by))
- **Uploads with a conflict check:** while the hub is on, replacing a file checks it didn't change since the page listed it. If it did, the upload is kept as `<name> (conflict <user> <date>).<ext>` and the Sync conflict alert is raised. With **Keep earlier versions of files** on, a browser upload now keeps the replaced file as a version too ([docs/projects.md](docs/projects.md#uploading-files))
- **Upload into a device folder** (upload, drop, upload into a folder, replace) while the device is online: its connector writes the file, with the same check. Versions of those uploads are kept on the device, in the connector's data folder, and listed on the project page ([docs/hub.md](docs/hub.md#uploading-into-a-device-folder)). Each device folder is sent once again after the update, so its files gain their hashes
- **Public address** (Settings → General): the address used for links in alerts and emails, picked from Automatic, Internal IP, or a Domain or external IP, with a test from the server. `APP_PUBLIC_URL` still works. Test notifications by email and ntfy carry the link
- **Download project files:** a file, a folder or the full project folder (as a zip) from the project page, for anyone who sees the project, hub folders and device folders alike. A device folder needs its workstation online; offline it says so
- **Rescan setting per project folder** (on, every hour by default, with the catalog sync's frequency and time). A server folder re-reads only folders that changed; a device folder is rescanned by its connector, which keeps shared folders (SMB, cloud drives) up to date ([docs/hub.md](docs/hub.md#indexing-a-shared-folder))
- **Device folders on the Projects scan status:** a bar while a device indexes its folders, dropped when it goes offline
- **Correct usage** for printers and accessories, with its history, like a spool's correction. Usage and maintenance due include the corrections ([docs/printers.md](docs/printers.md))
- A link to the latest release next to the hub switch

### Changed
- Two-column layout on desktop for settings cards and long forms; Alerts settings has separate Email and ntfy cards; printer, accessory, print and order forms lay fields two by two
- Projects is in the mobile bottom bar, Printers under More
- Hub device page: Restart, Stop and Revoke at the top right with the online pill next to the name; no Actions card
- Prints table: the print name comes first, the project second, with no design link icon next to the name

### Removed
- **Open in slicer and Open folder.** Files stay where they are: the server replicates its project folders to the devices that receive them, and opening a file is your own step. The default slicer on a device page and the `machine.slicers` right go too
- **Check-out locks** (Hub management → Settings), with Done editing, force-unlock and "Being edited by". Two devices saving the same file still never overwrite each other: the later save becomes a conflict copy. Upgrading clears every lock, and files read-only on a device only because of a lock turn writable at its next sync. Read picks and download-only files stay read-only

## [5.6.0-alpha.1] - 2026-11-13

Pre-release, first of 5.6.0. Lists everything since 5.5.0. No migration: the new settings are preferences.

### Added
- **Busy spinner** on actions that can take over a second (Sync now, check for updates, slicer install and remove, backup, export, import apply, empty trash, restarts). It appears after about 1 s, so fast actions don't flicker, and screen readers get the busy state
- **Tags setting** (Settings → General): hides tags install-wide and restores them when turned back on; nothing is deleted ([docs/configuration.md](docs/configuration.md#in-app-settings)). Projects can now get tags from their form
- **User accounts switch** (Settings → General): off works like the no-users mode, for a single user. Users, roles and sessions are kept; turning it back on signs everyone in again. The hub needs accounts, so each switch blocks the other ([docs/users.md](docs/users.md))
- **Users | Roles page** in the menu, with Users and Roles tabs, in place of those two Settings sections. Old links redirect
- The logo and icons: the app icon in the favicon, sidebar, sign-in pages and connector page, the installers (Windows, macOS, Linux) and the README header
- Printer and project names on Stats link to their page

### Changed
- Restart and update show a full-screen overlay that blocks the page until the server is back, in place of the banner
- Catalog import and export are on **Import | Export**; the brands type is labelled Printer brands
- The Stats printer and outcome tables are stacked; the trash icon is red everywhere

### Fixed
- After a restart, the page reloaded as soon as anything answered, which could be the old process still closing. It now waits for the new one

## [5.5.0] - 2026-11-12

Stable release of 5.5.0. Lists what changed since 5.5.0-alpha.4; the earlier pre-releases' entries above cover the rest. Back up before updating. Migrations 0119 to 0121 (alpha.3) and 0112 to 0118 (alpha.2) apply as described there. No new migration.

### Changed
- The server's Fastify is 5.12.5 or newer, and its request logging uses `LogController`, which removes a deprecation warning in tests and CI. No change for users

### Tested
- Automatic: unit and integration tests (1228), Playwright e2e (221), lint, the translation check and the version check pass. No new feature since alpha.4, so the pages and screenshots are as in alpha.4

## [5.5.0-alpha.4] - 2026-11-12

Pre-release, fourth of 5.5.0. Lists everything since 5.5.0-alpha.3. No migration.

### Added
- **Unlink folders** on the selection bar of **Projects settings → Change project folder…**: the selected projects' folders are unlinked and kept as they are, and the ones that couldn't be unlinked stay selected, with the reason ([docs/projects.md](docs/projects.md#moving-projects-to-another-project-folder))
- The machine page's Projects section has **Sync sources configurations**, which opens Projects settings → Sources

### Changed
- On the machine page, **Actions** (Restart, Stop, Revoke) is at the top
- **Receive from server** shows its sync state next to the picks count, now worded *Up to date · N files*; **Share to server** shows *Up to date* next to its folder count while the machine is online. The line about where these are set is gone

### Fixed
- Unlinking a project whose folder is missing, with Keep, now just forgets the folder instead of keeping a dead link to it

### Tested
- Automatic: unit and integration tests (1228), Playwright e2e (221), lint, the translation check and the version check pass. The e2e covers Unlink folders: the project leaves the table and its files stay on disk.
- Not tested by hand: the machine page and Unlink folders on the real VPS.

## [5.5.0-alpha.3] - 2026-11-12

Pre-release, third of 5.5.0. Lists everything since 5.5.0-alpha.2. Back up before updating. Migration 0119 adds the machines' shared folders, 0120 replaces each machine's sync mode and selected projects with picks, and 0121 gives a pick a level for the machine's user.

### Added
- **Shared folders on the hub**: a machine's shared folders are set on **Projects settings → Sources → Share to server**, one card per machine, one line per folder (switch to pause it, ⋯ Remove, the project folders inside) and **Add folder**, which browses the machine's whole disk. The connector keeps the list once, then the hub's list wins ([docs/hub.md](docs/hub.md))
- **Picks**: a machine receives only its picks, each a project folder or a folder inside one, at **Read** or **Edit**, with a switch to pause it. They are set on **Projects settings → Sources → Receive from server**; **Open on a machine** adds a pick for the project. Read syncs the files read-only on the machine, and the user's own rights still cap every pick ([docs/hub.md](docs/hub.md))
- **Project folder page**: a folder's own page to add and edit it, with the source, the layout in plain words, the files levels, auto slice and who can edit, and an example tree that shows what is found

### Changed
- **Projects settings lists the project folders in a table** with the folder name, the machine, the project count and Remove, which now asks first
- "Root" is now **project folder**, and a project's own path is its **subfolder**
- **New machines receive** replaces the default sync mode: every hub project folder, or nothing until you pick. The machine's sync mode select and its selected projects are gone; an existing `all` machine gets a pick per hub project folder, and `selected` one pick per selected project
- A new project folder on a machine must be inside one of its active shared folders

### Fixed
- The folder column shows the base name on Windows paths

### Tested
- Automatic: unit and integration tests (1227), Playwright e2e (221), lint, the translation check and the version check pass. Migrations 0119 to 0121 apply to a copy of a real alpha.2 database with no row lost (139 projects, 617 prints, 36 spools; foreign keys clean). The server's tests cover picks at Read and Edit, a user who can't see a project, a subfolder pick, a paused pick and folder, and the connector's tests its entry page for a paired, an unpaired and an unreachable hub.
- Not tested by hand: the real VPS with two workstations (sharing a folder from one and adding it as a project folder, picking `root1` and `root2/project2` for the other with a user at Read and one at Edit); the connector's real icon or launcher on a paired and an unpaired machine, and with the hub stopped; upgrading a copy that has machines in `all` mode with real data (the copy had one machine in `selected` mode and no selected projects, so it got no picks; `all` is covered by the migration's own test).

## [5.5.0-alpha.2] - 2026-11-12

Pre-release, second of 5.5.0. Lists everything since 5.5.0-alpha.1. Back up before updating. Migrations 0112 to 0118 add the Receive and Share projects switches, the machine's Use as slicer and catalog switches and the hub's slicer per slicer type, make a slicer's catalog and system preset lines Automatic, merge `presets` into the `catalog` permission (everyone keeps the higher of the two), and add the server's catalog and preset receive columns.

### Added
- **One hub's slicer per slicer type**: **Server's slicer** on a slicer's card lists this server's installs and every machine's install; pick one with **Make it the hub's slicer** (another version asks first) or move it with **Change slicer machine**. A machine as the hub's slicer slices without a zip, and its jobs wait while it is offline ([docs/hub.md](docs/hub.md#catalog-source))
- **Machine page on the hub** with `machine.*` switches; the connector opens it, and its own local page is slim: the machine, user and hub, sync folder, held deletes, Restart, Stop and Unpair
- **Sources tab holds every source's and receiver's lines**: source cards start closed and remember the ones you open; **Share to server** and **Receive from server** for the server's slicer, and Receive lines say only their state, with details in their ⋯
- **Receive and Share projects** switches per machine
- **This server receives the hub's catalog and user presets**, and a machine receives System and User presets, each alone or both

### Changed
- **One Catalog module**: `presets` merged into `catalog` (rights, tabs, pages). A preset's page lives under /catalog; the Printers and Filament tabs hold the preset tables
- A slicer's catalog and system presets follow its files on their own (Automatic); a slicer update imports without a click
- A slicer install's **Enabled** only decides whether it can be the hub's slicer; installs show no status line; the slicer machine is changed from a dialog
- Alerts have a short title, with the rest inside the alert
- Integrations: one link style, Sources buttons, a devices table; no Allow or slicer switches on the cards

### Fixed
- The hub's slicer receives user presets too; Share to the hub lists one table per machine slicer and shares only the hub's slicer
- A zip's presets go by their kind
- Every Sources table lines up its columns
- The server's installed slicer is named "This server"

### Tested
- Automatic: unit and integration tests (1217), Playwright e2e (218), lint and the translation check pass, and migrations 0112 to 0118 apply to a copy of an existing database without losing rows.
- Not tested by hand: upgrading a real 5.4.0 database with data; the two-machine scenarios (Use as slicer, changing the hub's slicer, an offline machine, preset Receive and Share, Restart and Stop from the hub, a user with one machine switch); the catalog update after upgrading; Sources cards remembering which are open; two Bambu Cloud accounts with their own photo and Sources.

## [5.5.0-alpha.1] - 2026-11-11

Pre-release, first of 5.5.0. Lists everything since 5.4.0. Back up before updating. Migration 0110 renames the profile tables to presets and 0111 adds the `presets` permission, copying each role's and user's `catalog` level.

### Added
- **Presets module**: Printer, Process and Filament tabs, with its own settings (General, Sources, Library) and a `presets` permission (none, read, write, manage) that takes the preset rights from `catalog` ([docs/users.md](docs/users.md))
- **General and Sources tabs** on the settings of printers, prints, filament and presets. A Sources tab lists the accounts that allow the type, one line each with its switch, **Edit** and a **⋯** menu (Sync now, Review and import, sync log) ([docs/bambu-cloud.md](docs/bambu-cloud.md))
- **Account cards**: each Bambu Cloud account shows its photo, name, email and region, and has an **Allow** switch per type (printers, prints, spools, user presets) linking to that type's Sources tab. The photo is fetched and cached by the server ([docs/bambu-cloud.md](docs/bambu-cloud.md))

### Changed
- **Profiles are now presets**, as the slicers call them, in the UI, API and code. Old API paths, import types and page addresses still work and redirect. The hub library is the **Preset library** ([docs/import.md](docs/import.md))
- Sync settings left the Integrations cards for the Sources tabs; the "Sync from..." buttons on the Printers, Prints and Filament pages are gone. Editors with a sync or review task reach the Sources tab from the module's gear ([docs/users.md](docs/users.md))

### Fixed
- **Bambu Cloud sign-in and sync work again**: Bambu's Cloudflare protection started refusing the app's requests ("The vendor's servers blocked the request"). The app no longer sends the slicer identity headers that triggered it
- **Bambu Cloud two-step verification**: the authenticator code is sent to Bambu's API instead of its website, which now refuses the app
- A denied settings page no longer hangs the browser
- The Tabs bar no longer shows a vertical scrollbar

## [5.4.0] - 2026-11-08

Lists everything since 5.3.0. Back up before updating. Migrations 0103 to 0109 convert roles and overrides to the `catalog` permission, rebuild spools so they no longer point at a profile (filament profiles lose their price), archive hand-made filament profiles, add the printer's and the plate's machine profile, carry each device's two preset switches over to every slicer it reports, and add the preset owner and hold columns, `goneInUse` on sync policies, the `preset_routes` table and `catalogFingerprint` on integrations.

### Added
- **One Catalog module**: profiles come only from files; import and export live in Catalog, and a profile's page shows **All settings**. A **Presets** tab lists the hub's user presets, and a profile imported from one links to its entry and back ([docs/import.md](docs/import.md))
- **Machine profile per printer and per plate**: a printer keeps its machine profile and a preset keeps its default and compatible printers. A plate's setup reads top to bottom like the slicer (slicer, printer, machine profile, print profile, filaments); any pick, a nozzle swap included, slices with that system machine preset. **Defaults for all plates** apply a setup to every picked plate at once ([docs/slicing.md](docs/slicing.md))
- **A slot's spool and preset are separate picks**. The preset defaults to "As saved in the file" and lists the slicer's presets, with the spool's matching presets first. A spool on a slot gives a quiet **Use / Keep** suggestion when its brand has a preset of the same material; slicing is never blocked ([docs/slicing.md](docs/slicing.md))
- **Add a slicer by where it runs**: on this computer, downloaded to this server, or on a connected workstation. Integrations shows one card per slicer with a row per location
- **Catalog → Sources**: one section per slicer with its catalog source, every route into the library and the zip upload. With the hub on a device, a table with **Send presets** and **Install** per device and slicer ([docs/hub.md](docs/hub.md#slicer-presets))
- **A source device sends its slicer's system presets to the hub**, so a worker-only hub needs no hand-made zip ([docs/hub.md](docs/hub.md#catalog-source))
- **Bambu Cloud user presets**: optional **User presets** cards on the Bambu Cloud card (machine, print and filament), read-only. One preset has one owner whichever way it arrives ([docs/bambu-cloud.md](docs/bambu-cloud.md))
- **A preset removed in a slicer asks before its row goes**: a **Sync needs review** alert lists it under **Gone from the slicer**, with **Delete** when nothing uses it, or says what still uses it. Deletes reach other machines; a mass delete, or one on a shared account, is held for a person on the Presets page, which also has Restore ([docs/import.md](docs/import.md#from-an-integration), [docs/hub.md](docs/hub.md#deleting))
- **Spool name and material default price**: a spool has its own brand (optional), material (required) and name, and each material has a default price per kg. A spool's preset suggestion also works for a preset named after the spool ("Bambu PLA Pure" for a "PLA Matte" spool) ([docs/import.md](docs/import.md))
- **Bambu Studio and OrcaSlicer catalogs**: one Catalog row on a slicer's card with **Choose brands**, which imports only the brands you pick. OrcaSlicer's system presets are read from its `.opc` files, so Orca gets brands, models and profiles like Bambu Studio ([docs/import.md](docs/import.md#from-an-integration))
- **Presets reach the catalog on their own**: a preset you save in a slicer, or on a hub, is in the catalog within a minute, keeping the values you typed. Slicer cards run when the slicer's files change, Automatic or Manual
- **Brand and Slicer columns** in the catalog tables on the Printers and Filament pages, with filters

### Changed
- **`catalog` permission**: a module with none, read, write and manage levels replaces `presets.manage`. Built-in roles keep today's rights; a custom role and a user's overrides convert to the closest level ([docs/users.md](docs/users.md))
- Choose brands needs catalog manage as well as integrations manage, and the zip upload moved to Sources
- **Spools describe the filament, not a profile**: the spools API no longer takes `profileId`; it takes `brandId`, `materialId` and `name`. Migration 0104 fills each spool from its old profile
- **Costs and stats price a spool** by its price paid, else its material's default. Filament with no spool is priced by the material it reports. A quote's material prices are your spools' average, else the material default
- **Filament profiles have no price** and lose their unused cloud columns; Bambu Cloud fills a spool's fields and no longer needs a matching profile
- **Picking a spool on a plate no longer overwrites the slot's preset**, and a kept suggestion stays hidden until the spool or the preset changes
- A device is a catalog source only on a hub with no slicer of its own; adding a slicer on this computer warns when a device is the source. A source device's copy goes once the source moves away; a zip's copy stays

### Fixed
- An edit made in Bambu Studio no longer leaves a "(conflict bambu-cloud …)" copy when the account's copy only words the same settings differently

### Not tested on real hardware
- Two PCs on different accounts and on one account (owner and other-user deletes, the held delete), a synced preset reaching a worker and an Install device, switching the catalog source between two devices, and a plate on a second printer. They are covered by automated tests only.

## [5.4.0-alpha.4] - 2026-11-08

Pre-release. Test on a copy of your data first; back up before updating. Lists everything since 5.4.0-alpha.3. Migrations 0106 to 0109 archive hand-made filament profiles, add the printer's and the plate's machine profile, and carry each device's two preset switches over to every slicer it reports.

### Added
- **One Catalog module**: profiles come only from files; import and export live in Catalog, and a profile's page shows **All settings**. A **Presets** tab lists the hub's user presets, and a profile imported from one links to its entry and back ([docs/import.md](docs/import.md))
- **Machine profile per printer and per plate**: a printer keeps its machine profile and a preset keeps its default and compatible printers. A plate's setup reads top to bottom like the slicer (slicer, printer, machine profile, print profile, filaments); any pick, a nozzle swap included, slices with that system machine preset. The print profile defaults to the printer's, else the machine profile's. **Defaults for all plates** apply a setup to every picked plate at once ([docs/slicing.md](docs/slicing.md))
- **Add a slicer by where it runs**: on this computer, downloaded to this server, or on a connected workstation. Integrations shows one card per slicer with a row per location
- **Catalog → Sources**: one section per slicer with its catalog source, every route into the library, the zip upload, and with the hub on a device table with **Send presets** and **Install** per device and slicer ([docs/hub.md](docs/hub.md#slicer-presets))
- **A source device sends its slicer's system presets to the hub**, so a worker-only hub needs no hand-made zip. The connector uploads only when the slicer's fingerprint differs from the hub's copy, which raises the catalog change alert. A second device gets `not_source`, and an older connector answers `device_outdated` ([docs/hub.md](docs/hub.md#catalog-source))

### Changed
- Choose brands needs catalog manage as well as integrations manage, and the zip upload moved to Sources
- A device is a catalog source only on a hub with no slicer of its own; adding a slicer on this computer warns when a device is the source
- A source device's copy goes once the source moves away; a zip's copy stays

### Not tested on real hardware
- Two PCs on different accounts and on one account (owner and other-user deletes, the held delete), a synced preset reaching a worker and an Install device, switching the catalog source between two devices, and a plate on a second printer (only one printer in the test data). They are covered by automated tests only.

## [5.4.0-alpha.3] - 2026-11-06

Pre-release. Test on a copy of your data first; back up before updating. Lists everything since 5.4.0-alpha.2. Migrations 0103 to 0105 convert roles and overrides to the `catalog` permission, rebuild spools so they no longer point at a profile (filament profiles lose their price), and add the plate's kept-preset column.

### Added
- **`catalog` permission**: a module with none, read, write and manage levels replaces `presets.manage`. Catalog writes need catalog manage, the pickers still read with printers or filament read, presets read with projects or catalog read and change with catalog write, and catalog import cards need catalog manage. Built-in roles keep today's rights; a custom role and a user's overrides convert to the closest level ([docs/users.md](docs/users.md))
- **A slot's spool and preset are separate picks** on a project plate. The preset defaults to "As saved in the file" and lists the slicer's presets, with the spool's matching presets first. A spool on a slot gives a quiet **Use / Keep** suggestion when its brand has a preset of the same material, and a warning with the best match when the materials differ. Slicing is never blocked ([docs/slicing.md](docs/slicing.md))
- **A preset named after the spool gets a suggestion**: a "Bambu PLA Pure" preset suggests itself for a "PLA Matte" spool of the same brand and material. Nothing shows when the preset is already the spool's best match
- **Spool name and material default price**: a spool has its own brand (optional), material (required) and name, and each material has a default price per kg. The spool import has a name column; a print's filament column names a material ([docs/import.md](docs/import.md))

### Changed
- **Spools describe the filament, not a profile**: the spools API no longer takes `profileId`; it takes `brandId`, `materialId` and `name`. Migration 0104 fills each spool from its old profile (a leading brand name is dropped) and sets a price paid where that keeps the cost
- **Costs and stats price a spool** by its price paid, else its material's default. Filament with no spool is priced by the material it reports. A quote's material prices are your spools' average, else the material default
- **Filament profiles have no price** and lose their unused cloud columns; Bambu Cloud fills a spool's fields and no longer needs a matching profile
- **Picking a spool on a plate no longer overwrites the slot's preset**
- **Keep is saved with the plate**: a kept suggestion stays hidden until the spool or the preset changes, and doesn't mark a slice outdated. Plates saved before keep their slice

## [5.4.0-alpha.2] - 2026-11-06

Pre-release. Test on a copy of your data first; back up before updating. Lists everything since 5.4.0-alpha.1. Migrations add the preset owner and hold columns, `goneInUse` on sync policies, and the `preset_routes` table.

### Added
- **Bambu Cloud user presets**: optional **User presets** cards on the Bambu Cloud card (machine, print and filament), Manual and daily by default, read-only. A preset already in your library from Studio is counted once, an edit in Studio updates the row and keeps a typed price, and one preset has one owner whichever way it arrives ([docs/bambu-cloud.md](docs/bambu-cloud.md))
- **A preset removed in a slicer asks before its row goes.** A user preset you delete in Bambu Studio or OrcaSlicer, or a system preset a slicer update drops, raises a **Sync needs review** alert, whatever the card's mode. The review lists it under **Gone from the slicer** with **Delete** when nothing uses it (archived instead when you edited it, so a typed price stays), or says what still uses it. Once it's free, the alert asks again. Nothing is deleted without a person ([docs/import.md](docs/import.md#from-an-integration))
- **Deletes reach other machines**: a preset removed in a slicer by its owner (whoever first shared it, or a zip's uploader) is deleted on the hub once nothing uses it, and Install devices remove their unedited copy after a backup. Another user's removal changes nothing and Install writes the preset back; a mass delete, or one on an account other users' devices share, is held for a person on the Presets page, which also has Restore for deleted presets ([docs/hub.md](docs/hub.md#deleting))

### Fixed
- An edit made in Bambu Studio no longer leaves a "(conflict bambu-cloud …)" copy and a conflict alert when the account's copy only words the same settings differently (`"255"` against `["255"]`)

### Not tested on real hardware
- Two PCs on different accounts and on one account (owner and other-user deletes, the held delete), and a synced preset reaching a worker and an Install device. They are covered by automated tests only.

## [5.4.0-alpha.1] - 2026-11-05

Pre-release. Test on a copy of your data first; back up before updating. Lists everything since 5.3.0. One migration adds `catalogFingerprint` to integrations.

### Added
- **One Catalog row on a slicer's card** (Bambu Studio, OrcaSlicer): **Choose brands** lists the printer and filament brands with what's in your catalog checked, and imports only the ones you pick, with their models, profiles and materials after a backup ([docs/import.md](docs/import.md#from-an-integration))
- **Presets reach the catalog on their own**: a preset you save in a slicer, or on a hub, is in the catalog within a minute, keeping the values you typed. A preset whose parent can't be found waits for review instead of failing
- **OrcaSlicer's system presets** are read from its `.opc` files, so Orca gets brands, models and profiles like Bambu Studio. An unknown Orca format shows a message on the card
- **Brand and Slicer columns** in the catalog tables on the Printers and Filament pages, with filters; sorting by brand and slicer, and a slicer filter on brands

### Changed
- **Slicer cards run when the slicer's files change, not on a schedule.** Bambu Studio's and OrcaSlicer's cards are now the same cards as Bambu Cloud's, grouped into Catalog, System presets and User presets, and "When" is Automatic when the files change or Manual. An existing Auto schedule on one of these types becomes Automatic, and its frequency is ignored. In Manual nothing is written: on a change in the slicer's system presets a **Sync needs review** alert leads to the review, for types you imported before. Bambu Cloud's schedules don't change
- **Your user presets reach the catalog on their own.** Each kind has its own card, Automatic by default: new presets are added and changed ones updated within a minute, keeping values you typed. Under "Only what I already have", or in Manual, a new preset raises an alert and waits for you in the review. These cards decide catalog rows only: sharing and installing presets between machines still moves every preset
- **OrcaSlicer's brands, printers and system presets can now be imported.** The app reads the binary profile files Orca 2.5 ships, on a desktop install, a downloaded one or an uploaded zip, so Orca gets the same cards, Choose brands and update alerts as Bambu Studio, and your Orca user presets find their brand and material. If a newer Orca changes the format, Choose brands says so and Orca works as before until the app is updated
- **Choose brands** has Select all on each list and shows the brands already in your catalog
- An automatic run now adds the brand and material a filament preset needs, as a review already did
- The cards' "Devices and prints" heading is gone, and "Open projects in the slicer" and "Slice projects" say what they do

## [5.3.0] - 2026-11-04

Stable. Same code as 5.3.0-alpha.2; the release notes list everything since 5.2.0 (the 5.3.0-alpha sections below). No new migrations. Back up before updating from 5.2.0.

### Added
- **Bulk edit in the import review**: tick rows and a bar shows the count, with **Clear** and **Bulk edit…**. The form sets an Action (Create, Update, Skip or Use suggestion) and each column, every field starting on **Don't change**; Apply writes to the selected rows at once, and nothing is saved until Import ([docs/import.md](docs/import.md#review-rows))
- Per column in an update, keep your edits and fill the rest from the file, or overwrite with the file's values
- Bulk edit sets the **Folder** of projects (Move to root, Create folder, No folder) and the **Prints** flows: No project, a spool per filament slot, and Track usage
- A result line after Apply says what was done and why the rest wasn't; problem rows stay selected
- **Filament to review**: tick rows across pages and assign one spool to all of them with a bar and form; Track usage is confirmed for the exact count of selected rows. Spools that don't fit a row are reported, not hidden

### Changed
- The **Bulk operations** panel is replaced by the selection bar and the Bulk edit form. The seven presets, the scope dropdown, the Merge column, the **When updating** setting and the separate Project, Spool, Track and Move fields are removed
- Filter or status chips end the selection
- **Bulk change projects root** in Settings → Projects uses the same bar as the other bulk actions

### Fixed
- Spools added in a review no longer show in the Project picker of other rows
- The Skip count in the review no longer goes negative when invalid rows are fixed

## [5.3.0-alpha.2] - 2026-11-04

Pre-release. Test on a copy of your data first; back up before updating. Lists everything since 5.2.0, including 5.3.0-alpha.1. No new migrations.

### Added
- **Bulk edit in the import review**: tick rows and a bar shows the count, with **Clear** and **Bulk edit…**. The form sets an Action (Create, Update, Skip or Use suggestion) and each column, every field starting on **Don't change**; Apply writes to the selected rows at once, and nothing is saved until Import ([docs/import.md](docs/import.md#review-rows))
- Per column in an update, keep your edits and fill the rest from the file, or overwrite with the file's values
- Bulk edit sets the **Folder** of projects (Move to root, Create folder, No folder) and the **Prints** flows: No project, a spool per filament slot, and Track usage
- A result line after Apply says what was done and why the rest wasn't; problem rows stay selected
- **Filament to review**: tick rows across pages and assign one spool to all of them with a bar and form; Track usage is confirmed for the exact count of selected rows. Spools that don't fit a row are reported, not hidden

### Changed
- The **Bulk operations** panel is replaced by the selection bar and the Bulk edit form. The seven presets, the scope dropdown, the Merge column, the **When updating** setting and the separate Project, Spool, Track and Move fields are removed
- Filter or status chips end the selection
- **Bulk change projects root** in Settings → Projects uses the same bar as the other bulk actions

### Fixed
- Spools added in a review no longer show in the Project picker of other rows
- The Skip count in the review no longer goes negative when invalid rows are fixed

## [5.3.0-alpha.1] - 2026-11-04

Pre-release. Test on a copy of your data first; back up before updating. Bulk edit for the import review; no new migrations.

### Added
- **Bulk edit in the import review**: tick rows and a bar shows the count, with **Clear** and **Bulk edit…**. The form sets an Action (Create, Update, Skip or Use suggestion) and each column, every field starting on **Don't change**; Apply writes to the selected rows at once, and nothing is saved until Import ([docs/import.md](docs/import.md#review-rows))
- Per column in an update, keep your edits and fill the rest from the file, or overwrite with the file's values
- Bulk edit sets the **Folder** of projects (Move to root, Create folder, No folder) and the **Prints** flows: No project, a spool per filament slot, and Track usage
- A result line after Apply says what was done and why the rest wasn't; problem rows stay selected

### Changed
- The **Bulk operations** panel is replaced by the selection bar and the Bulk edit form. The seven presets, the scope dropdown, the Merge column, the **When updating** setting and the separate Project, Spool, Track and Move fields are removed
- Filter or status chips end the selection
- **Bulk change projects root** in Settings → Projects uses the same bar as the other bulk actions

### Fixed
- Spools added in a review no longer show in the Project picker of other rows
- The Skip count in the review no longer goes negative when invalid rows are fixed

## [5.2.0] - 2026-11-03

Stable. Same code as 5.2.0-alpha.3; the release notes list everything since 5.1.0 (the 5.2.0-alpha sections below). No new migrations. Back up before updating from 5.1.0.

## [5.2.0-alpha.3] - 2026-11-03

Pre-release. Test on a copy of your data first; back up before updating. Fixes found by running the release scenarios on a real 5.1.0 database; everything in 5.2.0-alpha.2 is included. No new migrations.

### Fixed
- Saving a new token or opening the alert channels no longer fails when the database was moved without its `secret.key`: what can't be read counts as not set, so a sync asks you to sign in again
- An image whose file is gone from the disk (thumbnail, photo, logo) answers 404 instead of a server error
- Deleting a printer used by a project's plate, or a user who owns projects, no longer fails on a database that applied those migrations before their final form

## [5.2.0-alpha.2] - 2026-11-03

Pre-release. Test on a copy of your data first; back up before updating. Adds archive, delete and bulk actions; everything in 5.2.0-alpha.1 is included. A migration adds archive columns and the record of deleted imports.

### Added
- **Archive, restore and delete on every list and detail page** for printers, accessories, maintenance types, printer brands and models, machine and print profiles, spools, filament brands, materials and profiles, projects, prints, orders, quotes and clients, with a **Show archived** filter ([docs/archive-delete.md](docs/archive-delete.md))
- A delete that something still uses is refused and lists what uses it, with links, and offers Archive instead
- **Bulk archive, restore and delete** with checkboxes and **Select all matching rows, on every page**, for users with Manage on the module; blocked rows are reported and stay selected
- A sync or import skips archived items, and shows an item you deleted as **You deleted this** instead of adding it back
- Archiving resolves the item's open alerts

### Changed
- `DELETE` on a printer or accessory now deletes it (or answers `409 in_use`) instead of archiving; archive through `PATCH`. Deleting an order, quote or client that is used is refused instead of unlinking
- Archived items keep their names and numbers, and the "already taken" messages say the other one may be archived
- Auto slice skips archived projects

## [5.2.0-alpha.1] - 2026-11-03

Pre-release. Test on a copy of your data first; back up before updating. Archive and delete come in a later 5.2.0 pre-release.

### Added
- **Bulk change projects root** in Settings → Projects: filter and select projects and point them at another root, keeping their relative folders. **Move files** also moves the files when both roots are on the server ([docs/projects.md](docs/projects.md#moving-projects-to-another-root))
- **Change a connector's user** with a one-time code from Hub management, choosing whether the projects in its folders move to the new user ([docs/hub.md](docs/hub.md#change-a-connectors-user))
- The connector's status page, and its card and edit page in Hub management, show the user it acts as
- **Move all folders to** a root in the projects review of an import, and each folder can be edited in the table ([docs/import.md](docs/import.md#projects))
- Docs: [moving to a new machine](docs/backups.md#moving-to-a-new-machine)

### Changed
- The GitHub release notes now come from this changelog
- README screenshots for roles, My account and slicer presets

### Fixed
- The Filament table on Stats shows material cost instead of total cost
- A successful sync resolves its open sync error alerts

## [5.1.0] - 2026-11-02

Stable release. Everything in 5.1.0-alpha.1 to alpha.4 is included; nothing changed after alpha.4. Test on a copy of your data first; back up before updating. Updating from 5.0.0 keeps every user's rights and alerts.

### Added
- **Alerts per role and user** and **delivery per user**, with the **My account** page ([docs/alerts.md](docs/alerts.md), [docs/users.md](docs/users.md))
- **Slicer presets library** on the hub, sharing and installing presets on workstations ([docs/hub.md](docs/hub.md#slicer-presets))

## [5.1.0-alpha.4] - 2026-11-02

Pre-release. Test on a copy of your data first; back up before updating. Same as alpha.3, whose release build failed on a slow test.

### Fixed
- The release build no longer fails when a slow runner takes longer than 20 s on a preset echo test

## [5.1.0-alpha.3] - 2026-11-02

Pre-release. Test on a copy of your data first; back up before updating.

### Added
- **Slicer presets library** on the hub: the user presets of Bambu Studio and OrcaSlicer in one place, used by the hub's slicer and every slice worker. Browse, download earlier versions and delete on the new **Slicer presets** page ([docs/hub.md](docs/hub.md#slicer-presets))
- **Share my presets**: a workstation sends the presets saved in its slicers to the hub
- **Install hub presets**: the connector writes the library into a workstation's slicer while it is closed, with a backup first, in the way Bambu Cloud and OrcaCloud expect
- **Manage slicer presets** permission (Admin and Editor), and **Preset conflict** / **Preset skipped** alerts
- A slice shows as outdated when a preset it used changes

### Changed
- Importing a slicer zip on a hub merges into the library instead of replacing the slicer's user presets
- The Slicer presets page can be reached without the hub management permission

## [5.1.0-alpha.2] - 2026-11-02

Pre-release. Test on a copy of your data first; back up before updating. Shared presets come in a later 5.1.0 pre-release.

### Added
- **Alerts per role and user**: each role sets every kind of alert to Off, In app or Notify, and a user can override any kind. Nobody gets an alert their permissions don't cover or about a project they can't see ([docs/alerts.md](docs/alerts.md))
- **Delivery per user**: each person sets their own email and ntfy topic and token, and Notify alerts go to them once. The mail and ntfy servers stay in Settings → Alerts
- **My account** page in the account menu: your name and password, your alerts and your delivery, with a test button
- Settings → Alerts warns when no enabled user gets a condition alert

### Changed
- The "alert about missing price / open date" spool switches are now part of the role alert settings
- Updating keeps notifications: the old email recipient and ntfy topic move to the oldest enabled admin

## [5.1.0-alpha.1] - 2026-11-02

Pre-release. Test on a copy of your data first; back up before updating. Alerts per user and shared presets come in later 5.1.0 pre-releases.

### Added
- **Roles and permissions**: Admin, Editor and Viewer become roles, and you can add your own under **Settings → Roles**. Each module has a step (none, read, write, manage), plus switches for syncs, imports, integrations setup, the hub, server, backups, logs, branding, alert settings and users ([docs/users.md](docs/users.md#roles))
- **Per-user overrides**: give one user more or less than their role, permission by permission, on the new user page. The project rights (see everyone's projects, edit them, edit files on other workstations) are part of it
- Users with **Users and roles** who aren't admins can manage users and roles, but never give more than they have
- Hub management: an **edit connector** page with port, start at login, restart, rename, sync and slicing
- Connector: **Unpair** from the connector side, and **Restart server** / **Stop server** on the pair screen

### Changed
- Updating keeps everyone's rights: users move to the matching role, and the old per-user project switches become overrides only where they differed
- A change of role or rights applies at once, without signing the user out
- **Settings → Users** is a table with a page per user; **Settings → Roles** lists the roles with filters
- New devices sync selected projects by default; the default is a setting in Hub management. The quote picker lists newest first
- Projects settings are organized into cards
- Connector: the status page has a new look, and shows the hub's name, logo and favicon once paired (name + "Connector")
- Connector: refuses to start on a machine where a hub is running

### Fixed
- The accent selector shows the picked color

## [5.0.0] - 2026-10-30

Stable. The hub, connectors, locks, file versions and slice workers, as in the 5.0.0 pre-releases. Nothing changed in the app since 5.0.0-alpha.6; this release only marks it stable. Back up before updating from 4.x.

## [5.0.0-alpha.6] - 2026-10-30

Pre-release. Test on a copy of your data first; back up before updating.

### Fixed
- A hub root added, changed or removed in Settings now reaches the devices that are online at once; before, they picked it up only after reconnecting

## [5.0.0-alpha.5] - 2026-10-29

Pre-release. Test on a copy of your data first; back up before updating.

### Added
- **Slice workers**: turn on **Slice worker** for a device in Hub management and it can run a slicer for the hub. New **Bambu Studio (worker)** and **OrcaSlicer (worker)** integrations pick a slicer found on the device, install the hub's managed release there, or take a typed path behind a **Manual path** switch. The worker appears in the slicer pickers named after its device ([docs/slicing.md](docs/slicing.md#slice-on-a-worker))
- A worker that is offline leaves its slices *waiting* without blocking the queue; they run when it connects, or **Slice on the server instead**

### Changed
- A connector that is too old for slice workers says so ("update it") instead of a generic error
- A Bambu Studio worker only slices, like the OrcaSlicer one: its presets come from the zip import

### Fixed
- A connector updated after the hub never learned it was a slice worker and refused slices
- A connector started in the hub's data folder deleted the hub's own server slicer installs; it now refuses to start there

## [5.0.0-alpha.4] - 2026-10-29

Pre-release. Test on a copy of your data first; back up before updating. Slice workers come in later 5.0.0 pre-releases.

### Added
- **Check-out locks** (Hub management → Settings, off by default; on or strict): opening a hub file on a workstation, or the first save there, checks it out and other devices get it read-only. It is released when the slicer exits (Windows and Linux), on **Done editing**, after an idle time, or by an admin. The project page shows who has a file checked out ([docs/hub.md](docs/hub.md#locks))
- **File versions** (off by default): a save that replaces a hub file keeps the old content, the newest N per file. The project page lists them with Download; Settings shows the disk they use; backups include them and say so ([docs/hub.md](docs/hub.md#versions))

### Changed
- **One Open button** on the project page and file rows opens the slicer on the computer you sit at: the server's own slicer on the server's computer, else that computer's connector, else your online devices (asking when several). **Open folder** follows the same order. A connector can be set to **Ask each time** instead of a default slicer
- The hub's settings have their own page under Hub management

### Fixed
- Deleting a user left the files their devices had checked out read-only on other devices

## [5.0.0-alpha.3] - 2026-10-29

Pre-release. Test on a copy of your data first; back up before updating. Locks, versions and slice workers come in later 5.0.0 pre-releases.

### Added
- **Hub roots sync**: a root on this server is kept in each device's sync folder, both ways. Conflicts keep both versions (`… (conflict <device> <date>)`) and raise an alert; deletes go to the hub's trash ([docs/hub.md](docs/hub.md))
- **Mass delete guard**: a device that deletes more files than the limit at once (Hub management, default 20) or whose root folder is missing pauses its sync until you confirm or restore on its status page. Hub management shows each device's sync state
- **Selected projects**: a device syncs everything or only the projects chosen for it
- **Open on my workstation**: on the project page and model files, opens the project in the slicer on your own online device. Connectors find installed slicers and you pick the default on the status page
- **Shared folders**: a connector shares only the folders you add on its status page. The hub can't browse or add anything outside them; a root outside them reads "Not shared on the device"

### Changed
- Upgraded connectors start by sharing the folders their roots are in

## [5.0.0-alpha.2] - 2026-10-28

Pre-release. Test on a copy of your data first; back up before updating. Syncing project folders between devices comes in later 5.0.0 pre-releases.

### Added
- **Device roots**: add a project root on a paired device. The connector watches it and sends each project's scan and 3MF details; the hub pulls a file only when slicing, downloading or viewing it. Offline devices show their last known data ([docs/hub.md](docs/hub.md))
- Device projects show plate previews and can pick a cover and gallery images, also while the device is offline. Setting: **Device folder size limit** (default 32 MB)
- **Owners and permissions**: projects have an owner (admins change it); users get "sees all projects", "edits other people's projects" and "edits files on other people's devices"; roots get "who can edit". Projects a user can't see show as "Other project" elsewhere
- Admins change a project's owner, or clear it, in the project's edit form
- **Connector updates**: Hub management marks an outdated connector or a failed update, raises an alert and offers **Update now**. The connector's status page has **Restart** and **Stop**

### Fixed
- The connector installer left out a package it needs, so the installed connector didn't start
- Import review: "keep my edits" on a row that matches a project but isn't linked yet now links it, so it isn't offered again

### Changed
- Browsing a device whose connector is too old says so instead of timing out

## [5.0.0-alpha.1] - 2026-10-28

Pre-release. Test on a copy of your data first; back up before updating. Syncing project folders and device roots come in later 5.0.0 pre-releases.

### Added
- **Hub**: a switch in Settings → Server (admins, off by default, needs user accounts). Off, nothing changes ([docs/hub.md](docs/hub.md))
- **Hub management**: a menu section for admins with the paired devices (name, user, OS, connector version, online or last seen). Pair a device with a one-time code (10 minutes), rename it or revoke it; a revoked device loses access at once
- **Connector**: a small app for workstations, a NAS or a file server, with a status page on 127.0.0.1 to pair it. It connects out to the hub (event stream and heartbeat, resuming after a reconnect), starts at login and updates to the hub's version with rollback
- Connector installers for Windows (.exe), macOS (.dmg) and Linux (.tar.gz). Releases carry `SHA256SUMS` and GitHub artifact attestations for every asset

### Changed
- Project folders are stored as roots with a relative path per project; existing installs migrate with their project links kept

## [4.2.1] - 2026-10-28

Stable. Back up before updating.

### Added
- `APP_ALLOWED_HOSTS`: public host names a reverse proxy forwards in `Host`, accepted by the loopback host guard. Setup from such a host still needs the setup token

## [4.2.0] - 2026-10-26

Stable. Back up before updating. The features are listed under 4.2.0-alpha.1 to alpha.3.

### Fixed
- Bambu Cloud spools go on Bambu Studio's filament profiles (local or server) or ones you made, never on OrcaSlicer's
- Import review: a vendor spool that matched a spool you have is no longer held for review because two profiles share its name (e.g. "Bambu PLA Matte" from Bambu Studio and OrcaSlicer)
- Import review: the same catalog name from two slicers is one name, so a spool's profile is no longer offered as overwritten with the vendor's short name ("PLA Matte")
- Alerts: the history says so when it fails to load instead of showing an empty list

## [4.2.0-alpha.3] - 2026-10-26

Pre-release. Test on a copy of your data first; back up before updating.

### Added
- Integrations: **Bambu Studio (server)** and **OrcaSlicer (server)**. The server downloads the slicer from the vendor's GitHub releases (checksum checked, licence shown), tests it and slices with it, so a NAS or headless server can slice without a desktop slicer. Install, update to a newer version or remove it from the card; the old version stays until the new one starts
- Bambu Studio (server) imports brands, printers and profiles from the download, with the same sync options as the local one. OrcaSlicer (server) can't read its download's profiles; its card explains how to import them from a zip
- OrcaSlicer (local) can slice too (OrcaSlicer 2.5 or newer)
- Docker: a **slicer image** (`:X.Y.Z-slicer`, `:latest-slicer`, `:dev-slicer`) with the libraries a server slicer needs; the default image stays small ([docs/slicing.md](docs/slicing.md))
- Slicing: pick the slicer per plate, per project (Print setup) or as the default; the first slice-capable one is the fallback
- Slicer user presets from a zip are kept for the server slicers, so slicing works with only a server slicer
- A slice remembers the slicer version; a new version marks it outdated and an install slices it again where auto slice is on
- Alert when a newer slicer release exists, with a link to the integration card
- Printer and filament settings tables show which slicer each preset came from
- Filament slots can stay "As saved in the file", and new plates start on it
- Integration cards start closed; a server slicer is named like its local twin, with a badge for the kind

### Changed
- The Docker image is built on Debian 13 (trixie), which the slicers need
- Print profile and filament pickers list the presets of the plate's slicer
- A filament preset of another slicer slices with the file's own filament and the plate notes it; the plate warns before slicing when its print or printer profile belongs to the other slicer
- Sync scope "Only what I already have" no longer adds slicer presets (machine, print, filament) of a brand you have
- Slicer presets only match presets of the same slicer, so Bambu Studio's and OrcaSlicer's "Bambu ABS" stay two profiles
- The import links on the printer and filament catalogs are gone; the Add buttons stay

### Fixed
- Slicing: an empty plate says so instead of "input model file can not be parsed"
- Projects: a slice made before slicer choice counts as the default slicer's, so picking another slicer marks it for slicing
- Import review: a bulk action picked but not applied no longer imports the rows' own suggestions; Import waits until it is applied or cleared
- Edit forms (spool, printer, accessory, client, order, maintenance type, filament profile) leave the edit page after saving

## [4.2.0-alpha.2] - 2026-10-25

Pre-release. Test on a copy of your data first; back up before updating.

### Added
- Integrations: an admin can let an editor run single tasks: **Sync now** and/or **Review** per data type ([docs/users.md](docs/users.md#integration-tasks-for-editors))
- Projects: **New folder** in the folder picker, confined to the project roots; the roots picker can create folders
- Viewers can mark alerts read or unread, snooze and dismiss them

### Changed
- Alerts are read, snoozed and dismissed per person: marking one read leaves it unread for the others. When an admin or editor fixes the cause (maintenance done, a review finished, a spool's price or open date filled in), the alert is resolved for everyone
- Printers, accessories, maintenance types, catalogs and module settings (costs, workflow) are admin-only; editors log work but don't change setup
- Settings → Branding, Server, Backup, Logs and About are admin-only; the server's stop banner shows in the app shell
- Project folder pickers show paths from the root down

### Fixed
- Projects: New folder in the picker no longer submits the page form around it

## [4.2.0-alpha.1] - 2026-10-24

Pre-release. Test on a copy of your data first; back up before updating.

### Added
- Users and roles: accounts with **viewer**, **editor** and **admin** roles. Viewers look, editors work with the data, admins also manage the server, updates, backups and users ([docs/users.md](docs/users.md))
- First run: the server prints a setup token to create the first admin from another device (in Docker, `docker compose logs app`)
- Each person changes their own name, password and display preferences (language, units, date and time format, theme, accent)
- Settings → Users to add people, change their role, disable an account or reset a password
- Logs record which user made each change
- Reset a lost admin password from the server's shell: `pnpm user:reset-password <email>` (in Docker: `docker compose exec app pnpm user:reset-password <email>`)

### Changed
- `APP_PASSWORD` is ignored once a user account exists; the server warns at start. Create accounts and remove it
- The Docker example no longer sets `APP_PASSWORD`; create accounts after the first start

## [4.1.3] - 2026-10-23

### Added
- Integrations: per sync of spools, choose what happens to a **new spool**: import its weight, leave it unset, or review it first; the same for its open date
- Alerts: optional warnings for spools with no price and for spools in use with no open date (Settings → Alerts, off by default)

### Changed
- Spools can be saved without an initial weight; nothing is taken from them until you set it
- Time and combo-box inputs in the sync policy rows are easier to use with the keyboard

## [4.1.2] - 2026-10-23

### Fixed
- Windows installer: on a PC with no default browser, the "How do you want to open this?" picker closed at once and no browser opened. Reinstall with the 4.1.2 installer to get the fix (in-app updates don't replace the launcher)

## [4.1.1] - 2026-10-23

Fixes and polish after 4.1.0.

### Added
- Settings → Server: **Restart** with a "restarting" modal; the page moves to the new port. Server actions sit at the top of the page, with the network address hint and the data folder shown as text
- Settings → General: **Start at login**
- Integrations: per type, choose what a sync adds (**Everything** or **Only what I already have**) and how it treats rows you changed (**Overwrite with the source**, **Keep my edits** or **Let me review the changes**)
- Integrations: pick the time an automatic sync runs
- Integrations: review and import a past period from a type's settings
- Clients: delete a client
- Printers: add a model or brand from modals on the add printer form; quick-add modals for profiles, models and spools
- Projects: the project page hides empty files, prints and 3D cards
- Mobile: the brand shows in a header
- Alerts: the update available alert has a call to action

### Changed
- Installed copies started at login run in the background and don't open the browser; the installer's start option opens the app

### Fixed
- Settings: the autostart check reports support instead of a 404; restarting after clearing the port goes to the default port
- Installers: the start option opened no browser
- Integrations: the green dot for an automatic sync shows in any accent colour; a sync continues from the last sync, including after a review
- Alerts: list rows keep only the read and dismiss actions
- Clients: the quotes list refreshes after deleting a client
- Tailwind: canonical classes in the projects and shell pages

## [4.1.0] - 2026-10-23

Stable release of the 4.1.0 pre-releases (alpha.1 to alpha.3). The alpha.3 build only bumped the version to test updates and rollback; the Windows install, autostart, update and rollback test found no changes to make.

### Added
- Installers for Windows (`setup.exe`), macOS (`.dmg`, Apple silicon and Intel) and Linux (`tar.gz`). They bring their own Node, so no git, pnpm or Node is needed; the install guide lists the unsigned-build warnings for each system
- Release assets: one app zip per system (what the in-app updater downloads) and `SHA256SUMS`
- Settings → Server → **Start at login**: starts the app when you sign in; the installers' "Start when I sign in" box writes the same entry
- Settings → Server → **Stop server**
- The launcher opens the browser on start and refuses a second copy, which just opens the browser again
- Updates for installed copies: **Update** downloads the app zip, checks it against `SHA256SUMS`, and keeps the previous version for **Roll back**; a new version that fails to start within 60 s is undone automatically
- Projects: create, link, unlink and switch a project folder from the project page; a banner when a folder is missing (recreate it, link another, or unlink)
- Projects: unlinking or switching a folder asks whether to move it to the root's trash or keep it as it is; a kept folder can be linked again
- Projects: delete a project with no prints or orders; an empty folder below a root goes with it
- Projects: a project can adopt a new folder whose number matches it when it has no folder or its folder is gone
- Prints: a "No project" filter and label in the prints list; prints with no project show in import, review and sync
- Integrations: cards with a header menu and an Enabled switch; collapsible sections
- Integrations: grouped sync rows with Auto or Manual mode, a Manual import button, and a to-review flag
- Integrations: Manual import for cloud printers; a printer with the same serial as a hand-added one is linked, not duplicated
- Import: review every item a source offers, archived ones included
- Footer with the year, version, stage and links
- Alerts: sync success alerts link to the module that synced

### Changed
- Installed copies log to `logs/server.log` and `logs/launcher.log` in the install folder (see [install.md](docs/install.md#where-the-installed-app-and-its-logs-live))
- Git installs keep working as before (`pnpm start`, Settings → Update)

### Fixed
- Mobile: the project page and grid children no longer widen the page on phones
- Projects: the scroll bar under gallery thumbnails is hidden
- Projects: slice plates are dropped when the folder changes
- Tables: screen-reader labels stay inside the scroll container

## [4.1.0-alpha.3] - 2026-10-23

### Changed
- Version bump to exercise the installer update and rollback path (Step 15 test build)

## [4.1.0-alpha.2] - 2026-10-23

### Added
- Installers for Windows (`setup.exe`), macOS (`.dmg`, Apple silicon and Intel) and Linux (`tar.gz`). They bring their own Node, so no git, pnpm or Node is needed; the install guide lists the unsigned-build warnings for each system
- Release assets: one app zip per system (what the in-app updater downloads) and `SHA256SUMS`
- Settings → Server → **Start at login**: starts the app when you sign in; the installers' "Start when I sign in" box writes the same entry
- Settings → Server → **Stop server**
- The launcher opens the browser on start and refuses a second copy, which just opens the browser again
- Updates for installed copies: **Update** downloads the app zip, checks it against `SHA256SUMS`, and keeps the previous version for **Roll back**; a new version that fails to start within 60 s is undone automatically

### Changed
- Installed copies log to `logs/server.log` and `logs/launcher.log` in the install folder (see [install.md](docs/install.md#where-the-installed-app-and-its-logs-live))
- Git installs keep working as before (`pnpm start`, Settings → Update)

## [4.1.0-alpha.1] - 2026-10-23

### Added
- Projects: create, link, unlink and switch a project folder from the project page; a banner when a folder is missing (recreate it, link another, or unlink)
- Projects: unlinking or switching a folder asks whether to move it to the root's trash or keep it as it is; a kept folder can be linked again
- Projects: delete a project with no prints or orders; an empty folder below a root goes with it
- Projects: a project can adopt a new folder whose number matches it when it has no folder or its folder is gone
- Prints: a "No project" filter and label in the prints list; prints with no project show in import, review and sync
- Integrations: cards with a header menu and an Enabled switch; collapsible sections
- Integrations: grouped sync rows with Auto or Manual mode, a Manual import button, and a to-review flag
- Integrations: Manual import for cloud printers; a printer with the same serial as a hand-added one is linked, not duplicated
- Import: review every item a source offers, archived ones included
- Footer with the year, version, stage and links
- Alerts: sync success alerts link to the module that synced

### Fixed
- Mobile: the project page and grid children no longer widen the page on phones
- Projects: the scroll bar under gallery thumbnails is hidden
- Projects: slice plates are dropped when the folder changes
- Tables: screen-reader labels stay inside the scroll container

## [4.0.0] - 2026-10-22

### Added
- Install: a "Start at login" guide for Windows (Task Scheduler), macOS (launchd) and Linux (systemd user unit)
- README: more screenshots of every module and detail page

### Changed
- Responsive pass: the app is checked at 375, 768 and 1440 px wide, with the sidebar footer spaced for touch
- Spool page: its translations load with the projects and prints it shows

## [4.0.0-alpha.4] - 2026-10-22

### Changed
- Version bump to test updating from and rolling back to alpha.3 on real machines; update and rollback from GitHub verified on Windows and macOS, no fixes needed

## [4.0.0-alpha.3] - 2026-10-22

### Added
- Install: a guide for Windows, macOS, Linux and Docker, with the commands for each and how to check the data folder
- Docker: a `Dockerfile`, a `docker-compose.yml` example with a data volume, a read-only project folder mount and `APP_PASSWORD`; the release workflow publishes `ghcr.io/emanuelmoniz/3d-maker-suite` (`:X.Y.Z` and `:latest`, or `:X.Y.Z-alpha.N` and `:dev`)
- Settings → About & updates: the app version, an update channel (Stable, or Dev for pre-releases), **Check now**, and the update history
- Updates: the app checks GitHub daily for a newer release and shows a banner and an alert; **Update** backs up your data, switches to the release, installs, builds and restarts, with the progress shown on the page
- Rollback: each update keeps its backup; **Roll back** returns to the version before it, restoring that backup (the last 5 updates are kept)
- Docker and non-git installs are told the exact commands to update instead of getting an Update button

### Changed
- `pnpm start` runs a small launcher that restarts the server when it asks for it, and applies an update or rollback in between. If an update fails, the previous version starts again and the reason is shown
- Restart from Settings → Network works under the launcher; without it, the previous restart method still applies
- Backups made before an update are named `update-…` and kept with their update
- `GET /api/health` also returns the app version

### Fixed
- The update banner showed raw text keys on pages other than Settings

## [4.0.0-alpha.2] - 2026-10-22

### Added
- Import: 19 import types, each also exported in the same format: maintenance types, maintenance, order projects, printer and filament catalogs (brands, models, profiles, materials)
- Import: one format for template and export; the review cells are editable in place, with an undo for each edited cell
- Import | Export: one page with the import and export sections, a slicer zip card and how-to instructions
- Logs: a log module fed from the app's logger, with settings for levels, modules, retention and maximum entries, and a Logs page (off by default) with filters and sorting

### Changed
- Import | Export: export moved out of Settings; backups keep their own section
- Import: the import history is no longer kept

## [4.0.0-alpha.1] - 2026-10-22

### Added
- Projects: each project folder root has its own project depth, files depth and auto slice, set when adding the root and in Settings → Projects. Files depth "All" (the default) lists and watches every level; the files-per-project limit stays as a safety cap
- Projects: project info can be a Markdown file in the project folder, loaded and saved back from the app; a new file can be created from the text typed so far
- Projects: the gallery shows a square viewer with previous and next buttons, touch swipe and a thumbnail strip that scrolls with buttons or touch; the cover comes first
- Integrations: a usage toggle for synced spools ("Take the remaining weight of synced spools from the vendor") and a warning when prints and spools would both track usage

### Changed
- Projects: one Save on the edit page; the sections are collapsible cards, and the print setup has a deep link
- Projects: the project folder settings use the full width, with the hints in three columns
- Stats: charts share one bar chart with value axes on both sides and a tooltip with the date and value
- Integrations: spools sync is off for newly added Bambu Cloud integrations; existing ones keep their setting
- CI: pushes to `dev` run the checks, and release tags must be on `main` (stable) or `dev` (pre-release)

## [3.0.0] - 2026-10-21

### Fixed
- Stats: a long project name no longer pushes the filters off a phone screen

## [3.0.0-alpha.3] - 2026-10-21

### Added
- Import: accessory installs from a file (template, export, review). Accessory and printer are found by number or name; unknown references and overlapping periods show as invalid rows
- Import: projects from a file (template, export, review). Each row can take a folder picked inside the project folders, a folder the app creates, or none; the prints each project gets are shown and can be changed before the import
- Projects: auto slice per project folder (on by default, overridable per project in its print setup). When a sliced file changes, its outdated plates are sliced again with their saved setup; a changed setup raises a warning instead of guessing

## [3.0.0-alpha.2] - 2026-10-21

### Added
- Alerts: one "Needs attention" list with severity, module and the task that raised each alert; the alert name opens its view
- Alerts: view with details (sync log), mark as read or unread, snooze, dismiss or restore, and actions to open the spool, task or integration
- Alerts: history table of snoozed, read, dismissed and resolved alerts, with filters and sort
- Alerts: per-task settings. Maintenance types set their own warning lead (days, hours or prints) and on/off switches; spools set a low weight; each sync type picks which of error, review and success it raises
- Alerts: ntfy and email (SMTP) channels with a test send; secrets are encrypted and never shown again
- Alerts: a warning for maintenance in print hours and prints by default

### Changed
- Alerts: live counts in the alert view, not in its title; the spool-low title is shorter and shows the weight

## [3.0.0-alpha.1] - 2026-10-21

### Added
- Projects: image gallery above the project info; pick images from the project folder, choose the cover, and open them in a viewer
- Projects: "Files per project" limit in Settings; a scan lists at most that many files per folder
- Projects: Plates, Prints, Files and the description are collapsible sections
- Projects: material usage and production cost components, shared by the project and quote pages
- Printers: success rate column and an hours filter in the printers table
- Tables: searchable choice filters on every table

### Changed
- Filament: default order by remaining weight, grams shown as whole grams everywhere
- Projects: "Set up slicing" is now "Set up print"; the project page layout and labels were reworked, and the folder label shows the project's last two folders
- Settings: config tables sort by brand and model; accessories can be exported; "Track usage" is hidden when there are no prints
- Quote page shows which printer its cost is for

### Fixed
- Folder scan does one pass per request, and the watcher scans only the folder that changed
- Scan drops gallery picks whose files were removed outside the app
- Folder labels use the path's own separator and run from the project root down
- Low-spool tag sits left of the remaining weight

## [2.0.0] - 2026-10-21

### Added
- Projects: manage the files in a project folder: upload, create folders, move (pick the destination among the folders), bulk move and remove
- Projects: choose the default 3D preview file, kept when the folder is re-scanned
- Projects: description editor with a markdown preview; saving writes the linked `.md` file
- Projects: "View all" shows a mosaic of the plate previews, plus one cost estimate for the whole print

### Fixed
- 3MF files with large meshes are parsed instead of dropped
- Preview choice works with Windows paths and returns to the project after saving
- Plate preview, description editor and slicing work on the edit page

## [2.0.0-alpha.3] - 2026-10-19

### Added
- Accounting: **Clients** with name and mobile (required), VAT, email, address and notes; VAT, mobile and email must be unique
- Quotes: numbered like the other modules, with notes, an optional client and an optional project; a list on the Costs page and tables on project and client pages
- Quote calculator reworked: picking a project fills the quote from it (printable files, plates, print profile and filament), all editable; without a project everything is manual and optional
- Orders: a number, a client, a project, an optional quote, a price, a status (accepted, in progress, done, canceled) and notes; a print can belong to one order, and the order page shows its prints and their cost
- Orders can be created from a quote; project and client pages list their orders
- Import and export of clients, quotes and orders from the file import, with a template and review like prints

### Changed
- "Pieces" on quotes becomes "Prints" and moves to the print section; labour hours are per print
- Sidebar: quotes, orders and clients sit in the Accounting group

## [2.0.0-alpha.2] - 2026-10-19

### Added
- Projects: slicing per plate with print profiles and filament per slot, run by Bambu Studio on the server's PC (set its **Slicer program** in Integrations); results are stored and cached until the file, presets or slicer change
- Projects: estimated cost of one complete print from the sliced (or typed) time and grams per plate, next to the printed-copies cost
- Projects: "Slicing" column and filter (not set up, needs slicing, sliced)
- Projects: printer per plate, the 3MF's own print profile, and spools per slot

### Changed
- Projects: filament usage is listed in rows, like the cost breakdown

### Fixed
- Painted filaments and a modifier's filament count as slots of their plate
- Slicing keeps the 3MF's own setting changes on top of the chosen print profile, and passes complete presets so purges and the prime tower count
- Clearing a plate's results when its presets were incomplete
- A printer or filament sync also imports built-in print profiles and filament presets
- Printer model labels don't repeat the brand

## [2.0.0-alpha.1] - 2026-10-18

### Added
- Accessories: data, pages and install history (put on or remove from a printer, with past periods), photos, tags, notes, typical power
- Accessory usage: prints of the printer it was on while installed, shown on the accessory page and in the accessories table
- Maintenance for accessories: types target a printer or an accessory, tasks point at one of them, and due status and alerts include both
- Lifetime hours and "include maintenance cost" per printer and accessory, with the Costs defaults as fallback; accessories also have "count in costs"
- Costs settings: a Printers section (count printers in costs, lifetime, maintenance) and accessory defaults
- A print pays for its printer plus every counted accessory installed on it when it started
- Printers: "count in costs" switch, and prints and print time columns in the printers table
- Printer and accessory import from a file, with the same cost columns and review
- Stats: material filter, outcome filter, and labels on every filter and chart control
- Estimated duration when a print is created or edited with grams and no duration

### Changed
- Stats: filament rows are split by grams, so rows add up to the totals; the filament filter counts only that filament's grams and share of time and costs
- Stats: the page opens on All time by month; series fill empty buckets so the chart and CSV keep a true time axis
- Every table can sort and filter; the project column sits on the prints table
- Sidebar: Accounting group, with Projects before Prints
- Covers are removed from prints; the Bambu cover mapping goes with them

### Fixed
- Lists keep their scroll position after search, sort and filter
- Stats project filter lists the highest number first
- Maintenance due table no longer crashes on types without a days interval

## [1.3.0] - 2026-10-16

### Added
- Sync from Bambu Cloud button on the Printers, Prints and Filament pages, for that page's data type
- Sync result alerts: new and updated rows, rows waiting for review, or an error
- Date and time format preferences in Settings → General (24- or 12-hour clock)
- Bulk set spool and bulk set project and usage tracking for print rows in the import review, in one panel with one Apply
- Searchable dropdowns replace every native select
- Default printer is a dropdown on the printers config page
- Filament default filter, and default sort orders on the lists

### Changed
- Projects: prints and printed-copies cost sit beside the preview, the description below the plates, and the prints list above the files
- Imported prints are numbered oldest first; cloud prints are renumbered on sync
- Back links go back in history, with a fixed route as the fallback

### Fixed
- Two-decimal grams accepted on every weight input
- Customize mode on the home page: controls no longer overlap widgets, touch targets are 40px
- Project folders stay renamable while the server runs
- Column filter popover stays on screen

## [1.2.0-alpha.1] - 2026-10-15

### Added
- Settings module pages for costs, prints, projects, printers, filament and alerts, with gear buttons on each page
- Path picker in Settings to choose the slicer executable, config folders and project roots
- Projects: add a project from a folder, and link a `.md` or `.txt` file as its description (`.md` is rendered as markdown)
- Projects: pick the project on the print form
- Filament: spool number and colour name, with a display name built from them; numbers are unique and padded in display names
- Printers and projects get a unique, editable number and display name
- Spool numbers and colour names in the spreadsheet import
- Prints import creates print numbers and requires a project for every imported print
- Estimated print duration when a print has grams but no time, plus an "Estimate from filament" button on the print form
- `sync_pending` alert for rows an automatic sync leaves for your review, with a Review button and a toggle
- Review synced prints and match spools added later; pick the spool per slot in the sync review
- Spool pickers for file prints in the import review, add a spool from the review, and a track-usage tick per print row

### Changed
- Spools go empty at 0 g and refuse prints from before they were opened
- Spools are matched by capacity and age; guesses are flagged for review
- Filament usage always takes grams from the spool, including for prints older than it
- Spool page lists its prints and projects; clearer filament errors
- MakerWorld prints link to projects by the model title in the 3MF
- Duration section sits after filament on the print form

### Fixed
- Import matches references by their number, padded or not
- Duplicate file-upload label focus outline removed
- Responsive layout fixes found by the end-to-end pass at 375, 768 and 1440 px

## [1.1.0-alpha.1] - 2026-10-14

### Added
- Integrations hub: one page for every account and slicer, with a sync mode, frequency and "Sync now" per data type, and a sync log
- Sync by type and date range; Bambu print history can be re-imported for a range
- Bambu Cloud and Bambu Studio are separate integrations; Studio reads a local config folder
- OrcaSlicer integration: reads its presets and can open projects in OrcaSlicer
- Import page for spreadsheets (spools, printers, prints): download a template, upload or export, review every row before saving, and see the import history
- Import printers and print history from integrations, and filament and machine profiles from a local slicer
- Import a slicer catalog from a zip, for a server with no slicer installed
- Multicolor prints: up to 16 filament slots per print in the import
- Filament brands and materials catalog; printer brands, printer models and machine profiles
- Maintenance types can apply to several printer models or to specific printers
- Projects: multicolor column and filter, last print column and sort, 3MF filament colours in the 3D viewer
- Tables use server-side paging, sorting and column filters
- Server port and host set by a command-line flag, environment variable or in Settings (with a restart button)
- Custom app name, logo and favicon in Settings
- Integrations link in the sidebar; back links on detail, edit and login pages

### Changed
- Integrations page lists each integration's enabled state; a disabled card hides its sync and import options

### Fixed
- Spool low alerts show the spool name and refresh when the spool changes
- Projects: sliced plates are told apart; sliced exports are read; 3MF scan finds more files
- Bambu print history pages by offset (the API ignores the cursor)
- Printers page loads its translations and keeps the show-archived switch when no printer is active

## [1.0.0] - 2026-10-09

### Added
- Printers with timeline, comments, warranty and purchase details
- Maintenance tasks due by hours, prints or days
- Filament profiles, spools and low-spool alerts
- Projects from 3MF files, with thumbnails, tags and collections
- Prints with outcome, filament usage per AMS slot and energy
- Cost snapshots and stats by period
- Bambu Cloud integration: printers, print history and spools
- Scheduled online backups, restore, CSV and JSON export
- Optional `APP_PASSWORD` for access from other devices
- Light and dark themes, responsive layout, keyboard navigation

### Security
- Host check on incoming requests; optional password for remote access
- Raw settings API removed; `@fastify/static` updated
