<h1 align="center"><img src="docs/brand/logo-color-horizontal.svg" alt="3D Maker Suite" height="96"></h1>

A local-first manager for your 3D printing: printers, accessories, maintenance, filament, projects, prints, costs, quotes and stats. Runs on your own PC. Your data stays in a SQLite file on your disk.

![Dashboard screenshot](docs/images/dashboard.png)

## Features

- **Printers**: inventory, timeline, comments, warranty and purchase info, lifetime and maintenance cost
- **Accessories**: install on a printer with dates, usage, photos, tags, maintenance and cost; a Bambu LAN printer's AMS is suggested by its serial, added and installed in one click
- **Tags**: name them, colour them, and choose the kinds of items each can be used on (projects, prints, spools, printers, accessories, quotes, orders, users); the Settings Tags tab lists every tag, how many items use it, and deletes it for good, one or several at a time ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Tags))
- **Maintenance**: reusable tasks for printers and accessories, due by hours, prints or days (a tab of Printers)
- **Filament**: spools with numbers and colour names, remaining grams, low-spool alerts; add many spools at once by scanning the codes on their boxes, with the Open Filament Database's codes built in
- **Catalog and presets**: printer and filament brands, models and materials, and the slicer's printer, process and filament presets, by hand or from a slicer
- **Hub and connector**: workstations, a NAS or a file server join your server with a small connector app (Windows, macOS, Linux x64 and ARM64; with nobody signed in on a Raspberry Pi, a Linux server or Windows Server x64; in Docker on a NAS or server, x64 and ARM64); each machine page shows its CPU, memory, disks and addresses; connectors follow the hub to a new address without pairing again, and unpairing or removing one takes it off the hub, and a new computer can take an old one's place with its projects, printers and settings ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Hub-Setup))
- **Users and roles**: accounts for a LAN, NAS or Docker install, with viewer, editor and admin roles and a log of who changed what ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Users))
- **AI** (optional, off): a switch in Settings → General for the AI buttons, and the connections they call — a model on your network (Ollama, LM Studio, llama.cpp) or in the cloud (OpenAI-compatible, Claude) — with an encrypted key that never shows again, a test, and a model list (Settings → AI, [the guide](https://emanuelmoniz.github.io/3d-maker-suite/AI-Settings))
- **Alerts**: one list of what needs attention (low spools, maintenance, warranties, sync results), with severity, read, snooze and dismiss, a history table, and optional ntfy or email channels, the email built from templates you lay out in an editor (text, columns, your logo or pictures you upload, buttons) with a live preview at desktop and phone width and a plain-text copy, sent under a sender name of your choice, set once and per template (Settings → Emails), and every email sent kept with its attachments in an email history with statistics, clean-up and send again; each task chooses what it raises, also each printer source for its finished, failed, cancelled and unseen prints
- **Projects**: 3MF models with plates, thumbnails, tags, filament colours, files you can upload, move and remove in folders, a chosen 3D preview file, an image gallery with a cover, a markdown description (linked `.md` or `.txt` file, with an editor), and slicing per plate (Bambu Studio or OrcaSlicer, locally or on the server, automatically when a sliced file changes; defaults for all plates, with spools matched by color, and how many times each file and each plate is printed) for an estimated cost of one complete print, where each plate can switch printer wear, accessory wear, maintenance and energy and change the lifetime hours
- **Prints**: history with outcome (**Unknown**, never a guess, for a print the app didn't see end), filament usage per AMS slot (up to 16 for multicolor), energy, and an estimated duration when only the grams are known; each network printer can stop recording on its own while its live status goes on ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Prints))
- **Publishing** (optional, off): a listing per project and platform for model sites such as MakerWorld, with its texts, images and a checklist of what the platform asks; the app never uploads — it prepares the listing and you post it yourself ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Publishing))
- **Clients**: people and companies you print for, with unique VAT, mobile and email, and a default discount that fills in when you pick one on a quote
- **Quotes**: quotes numbered by year (`2026/1`) from one or more projects, uploaded `.3mf` files or typed in, each with its own number of prints and a line per file (calculated lines can be removed and restored), with notes, client, a valid-until date, its own tags to find it (never on the document), typed line names, prices and labour that replace the calculated ones (and lines added without a project, each Production, Labor or Other), markup on cost, discounts on production and labour by percentage or amount, and taxes on production, labour and other lines, included in the price or added; a PDF document with your company details and logo, laid out by a document template, emailed from the app to the client (To, Cc, Bcc, starting from the email template's own) with a message from an email template and a sender name you can change for one send, and the emails sent for each quote on its page; a status per quote (open, sent, accepted, canceled, expired) that sending, an order and the valid-until date move; a saved quote keeps its price, and is marked when a project changed after it was saved
- **Orders**: work agreed with a client, from a quote or on its own, with a status, a price, tags and the cost of its linked prints
- **Accounting settings**: one switch hides quotes, orders and clients for people who print only for themselves; a list of taxes and how long a quote holds ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Accounting-Settings))
- **Documents**: the document templates in one Settings tab, a table with search, a type filter and sorting (A4 or Letter, a layout for EU DL or US #10 window envelopes or a blank page, colour; each template built in its own editor page from sections in a header, body and footer, added, ordered by dragging or keyboard and styled, with rich text, tables and variables as chips, a lines table whose columns, widths, formats and look you choose, and totals whose rows you order, hide and rename, pictures you upload, sections placed at a set spot on the first page, and page numbers in the header or footer, beside a live PDF preview that shows the envelope window and warns when boxes overlap or cover it, where a click selects a section; templates saved earlier draw the same as before) ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Documents))
- **Costs and stats**: cost per print from today's prices and settings (printer, the accessories counted on it then, filament, energy), charts by period, filters by material and outcome
- **Live printers** (optional): status on the dashboard, each printer's page and an AMS's own page (each AMS on its own, named after its accessory, with its humidity and temperature where it measures them, the time left while it dries, and the spools loaded in it; a spool swapped in the AMS leaves its slot, and an alert names a slot with none), and prints recorded by themselves when a job ends, from Klipper (Moonraker), Bambu Lab (cloud or your network), Prusa (PrusaLink) and OctoPrint printers; a printer that reads its trays (Bambu LAN) loads its spools by itself, and **Read from printer** asks it again; see the [support matrix](#supported-printers)
- **Integrations** (optional): Bambu Cloud, Bambu Studio and OrcaSlicer (on your PC, or installed on a server or NAS from the app), Spoolman (import spools, write usage back), and the Open Filament Database (brands, colors and codes), with a sync mode and frequency per data type, cards fold (a card with an error opens by itself), and a **Sync** button on Printers, Filament, Prints and Catalog for the sources on Auto
- **Import**: 16 types as spreadsheets (your things, money, maintenance, printer and filament catalogs) and slicer catalogs from a zip, reviewed row by row before anything is saved; every type exports in the same format, and the email and document templates export as one `.json` file each, with their pictures, and import back from it, updating yours or creating new ones; the sent emails export as one `.zip` file, with their messages and files, and import back from it, adding only the emails the history doesn't have yet
- **Backups**: scheduled online SQLite backups, restore (also on a fresh install, from the first-run page) with 7 days to undo it, CSV, JSON and spreadsheet export
- **Uninstall from the app**: an installed app removes itself, with or without its data; Docker and source installs get the commands
- **Logs** (optional): what the app does, by module and level, with retention limits; off by default
- **Light and dark themes**, mobile-friendly, keyboard navigable, searchable dropdowns; a list is one line under its headers when every row fits, else cards, and it fits any screen without scrolling sideways; set your own app name, logo, favicon, date and time format, and your company's details and logo

| | |
|---|---|
| ![Printers](docs/images/printers.png) | ![Filament](docs/images/filament.png) |
| ![Prints](docs/images/prints.png) | ![Project detail](docs/images/project.png) |
| ![Stats](docs/images/stats.png) | ![Quotes](docs/images/quotes.png) |

<details>
<summary>More screenshots</summary>

| | |
|---|---|
| ![Printer](docs/images/printer.png) | ![Accessory](docs/images/accessory.png) |
| ![Maintenance](docs/images/maintenance.png) | ![Maintenance task](docs/images/maintenance-type.png) |
| ![Spool](docs/images/spool.png) | ![Filament preset](docs/images/filament-preset.png) |
| ![Print](docs/images/print.png) | ![Projects](docs/images/projects.png) |
| ![New quote](docs/images/quote-new.png) | ![Settings](docs/images/settings.png) |
| ![Orders](docs/images/orders.png) | ![Order](docs/images/order.png) |
| ![Publishing](docs/images/publishing.png) | ![A listing](docs/images/wiki-listing.png) |
| ![Clients](docs/images/clients.png) | ![Client](docs/images/client.png) |
| ![Alerts](docs/images/alerts.png) | ![Alert](docs/images/alert.png) |
| ![Import and export](docs/images/import.png) | ![Integrations](docs/images/integrations.png) |
| ![Users](docs/images/users.png) | ![Roles](docs/images/roles.png) |
| ![Sign in](docs/images/login.png) | ![My account](docs/images/my-account.png) |
| ![Hub](docs/images/hub.png) | ![File versions](docs/images/file-history.png) |
| ![Slicer presets](docs/images/presets.png) | ![Quote](docs/images/quote.png) |

</details>

## Install

**Installers (Windows, macOS, Linux x64 and ARM64)**: download the file for your system from the [latest release](https://github.com/emanuelmoniz/3d-maker-suite/releases/latest) and double-click it. No Git, Node or pnpm needed. The installers are not code-signed, so Windows and macOS show a one-time warning: see [the install guide](https://emanuelmoniz.github.io/3d-maker-suite/Install-on-Windows).

**From source** (developers): **Node.js 22 LTS** and **pnpm**.

```bash
git clone https://github.com/emanuelmoniz/3d-maker-suite.git
cd 3d-maker-suite
pnpm install
pnpm start
```

Then open <http://127.0.0.1:4300>. Steps for Windows, macOS, Linux, Docker (x64 and ARM64, also for a NAS) and from source: [the install pages](https://emanuelmoniz.github.io/3d-maker-suite/Choose-How-to-Run).

To update, use **Settings → About & updates → Update**: the app backs up, installs the new release, restarts, and lets you roll back. In Docker, `docker compose pull` and `docker compose up -d`; a new version backs up the data before it changes it, and **Roll back** works there too ([details](https://emanuelmoniz.github.io/3d-maker-suite/Updates)).

## Connect Bambu Cloud (optional)

Sign in with your Bambu account on the Integrations page. The app syncs print history every hour and printers every day by default (mode and frequency are set per type), and you can sync each type or a date range by hand. Every new print is recorded at once; a filament slot the app isn't sure about waits in **Prints → Filament to review**. Manual entry works without an account.

Details, region choice and troubleshooting: [Bambu Cloud in the guide](https://emanuelmoniz.github.io/3d-maker-suite/Bambu-Cloud).

## Using it from another device

By default the app only answers on this PC. To reach it from your phone or another computer on your network, set `HOST` (or the host in Settings → Network) and create accounts for the people who use it ([the guide](https://emanuelmoniz.github.io/3d-maker-suite/Users)). Running it on a NAS? See [Docker on a NAS](https://emanuelmoniz.github.io/3d-maker-suite/Docker#on-a-nas). See [Configuration in the guide](https://emanuelmoniz.github.io/3d-maker-suite/Configuration).

## Supported printers

A printer on your network is added by its address (and key) in Integrations, linked to a printer you already have or a new one, and is read-only: the app never controls a printer. Prints are recorded when a job ends, once, also when two sources report the same printer.

| Printer | Source | Live status | Prints recorded | Grams | Spool |
|---|---|---|---|---|---|
| Klipper | [Moonraker](https://emanuelmoniz.github.io/3d-maker-suite/Moonraker) | yes | live, and its history | file totals per tool; the length really extruded for a cancelled print | the Spoolman spool a job names |
| Bambu Lab | [Bambu LAN](https://emanuelmoniz.github.io/3d-maker-suite/Bambu-LAN) | yes | live | the job's 3MF, per AMS slot | AMS RFID tag; trays loaded by themselves, by tag or by material, colour and filament preset |
| Bambu Lab | [Bambu Cloud](https://emanuelmoniz.github.io/3d-maker-suite/Bambu-Cloud) | no | history | from the cloud | the cloud's filament manager |
| Prusa (MK4, XL, MINI, MK3) | [PrusaLink](https://emanuelmoniz.github.io/3d-maker-suite/PrusaLink) | yes | live | the job file's totals | loaded spool |
| Any printer behind OctoPrint | [OctoPrint](https://emanuelmoniz.github.io/3d-maker-suite/OctoPrint) | yes | live | the job file's totals | loaded spool |

Bambu Cloud and Bambu LAN can both be set up for one printer: it stays one printer and each print is recorded once. [Spoolman](https://emanuelmoniz.github.io/3d-maker-suite/Spoolman) is a spool library, not a printer source: it imports your spools and gets each print's usage written back.

PrusaLink and OctoPrint follow printer messages others published, and Bambu LAN with LAN Only mode on is untried: none of them is checked on a real printer yet.

## Documentation

The user guide is at [emanuelmoniz.github.io/3d-maker-suite](https://emanuelmoniz.github.io/3d-maker-suite/), with search, and every install and Docker image carries a copy for its own version at `/guide/` that works offline. The same pages are also on the [GitHub wiki](https://github.com/emanuelmoniz/3d-maker-suite/wiki). Both are written in [`wiki/`](wiki), see [the wiki guide](docs/wiki-guide.md). Its pages:

| Topic | Where |
|---|---|
| Install and first run | [Choose How to Run](https://emanuelmoniz.github.io/3d-maker-suite/Choose-How-to-Run) |
| Settings and environment variables | [Configuration](https://emanuelmoniz.github.io/3d-maker-suite/Configuration) |
| Bambu Cloud setup | [Bambu Cloud](https://emanuelmoniz.github.io/3d-maker-suite/Bambu-Cloud) |
| Klipper printers (Moonraker) setup | [Moonraker](https://emanuelmoniz.github.io/3d-maker-suite/Moonraker) |
| Bambu Lab printers on your network (Bambu LAN) setup | [Bambu LAN](https://emanuelmoniz.github.io/3d-maker-suite/Bambu-LAN) |
| Prusa printers (PrusaLink) setup | [PrusaLink](https://emanuelmoniz.github.io/3d-maker-suite/PrusaLink) |
| OctoPrint setup | [OctoPrint](https://emanuelmoniz.github.io/3d-maker-suite/OctoPrint) |
| Spoolman: import spools, write usage back | [Spoolman](https://emanuelmoniz.github.io/3d-maker-suite/Spoolman) |
| Project folders: structure, depths, Docker | [Projects](https://emanuelmoniz.github.io/3d-maker-suite/Projects) |
| Import spreadsheets and slicer catalogs | [Import and Export](https://emanuelmoniz.github.io/3d-maker-suite/Import-and-Export) |
| Printers, usage and maintenance | [Printers](https://emanuelmoniz.github.io/3d-maker-suite/Printers) |
| Archive, delete and bulk actions | [Archive and Delete](https://emanuelmoniz.github.io/3d-maker-suite/Archive-and-Delete) |
| Slicing: server slicers, presets, Docker | [Slicers](https://emanuelmoniz.github.io/3d-maker-suite/Slicers) |
| Slicer program | [Slicers](https://emanuelmoniz.github.io/3d-maker-suite/Slicers) |
| Hub and connector | [Hub Setup](https://emanuelmoniz.github.io/3d-maker-suite/Hub-Setup) |
| Users and roles | [Users](https://emanuelmoniz.github.io/3d-maker-suite/Users) |
| Backups | [Backups and Restore](https://emanuelmoniz.github.io/3d-maker-suite/Backups-and-Restore) |
| Logs | [Logs](https://emanuelmoniz.github.io/3d-maker-suite/Logs) |
| FAQ | [FAQ](https://emanuelmoniz.github.io/3d-maker-suite/FAQ) |
| Architecture and decisions | [docs/architecture.md](docs/architecture.md), [docs/adr](docs/adr/) |
| Contributing, adapters, languages | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Changes | [CHANGELOG.md](CHANGELOG.md) |

## Credits

This app stands on the work of these projects. Each keeps its own licence.

| Project | What we use it for | Licence |
|---|---|---|
| [Open Filament Database](https://openfilamentdatabase.org) (SimplyPrint ApS and its contributors) | Filament brands, colors and the codes on their boxes, when you switch on the Open Filament Database integration (a copy also ships with the app). Filament data from [Open Filament Database](https://openfilamentdatabase.org). | MIT ([notice](licenses/open-filament-database.txt)) |
| [Spoolman](https://github.com/Donkie/Spoolman), [SpoolmanDB](https://github.com/donkie/SpoolmanDB) | The Spoolman integration talks to its API; the design of vendor, filament and spool followed it (ADR-0020). | MIT |
| [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer), [Bambu Studio](https://github.com/bambulab/BambuStudio) | The slicers the app drives, installs on a server, and whose preset formats it reads. The app doesn't bundle their code. | AGPL-3.0 |
| [OpenBambuAPI](https://github.com/Doridian/OpenBambuAPI), [ha-bambulab](https://github.com/greghesp/ha-bambulab) | The unofficial Bambu Cloud API notes the integration was written from (ADR-0006). | GFDL-1.3 / MIT |
| [Home Assistant core](https://github.com/home-assistant/core), [Prusa-Link-Web](https://github.com/prusa3d/Prusa-Link-Web) | PrusaLink's test data and OpenAPI spec (`packages/adapters/prusalink/fixtures/SOURCE.md`). | Apache-2.0 / GPL-3.0 |
| [BambuMate](https://github.com/MichaelDanCurtis/BambuMate) | The sign-in finding on slicer presets (ADR-0017). | No licence stated; used as a reference only |

The npm packages the app builds on (React, Fastify, Drizzle, Three.js and others) are listed with their licences in each `package.json`.

## Status

Version 6.9.0. English only for now; the code is ready for more languages (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## License

[MIT](LICENSE). The Bambu Cloud integration uses an unofficial API and is not affiliated with Bambu Lab.
Filament data from the [Open Filament Database](https://openfilamentdatabase.org) (MIT, © SimplyPrint ApS and the Open Filament Database contributors), shipped in `packages/adapters/ofd/bundle`.
