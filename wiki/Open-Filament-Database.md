# Open Filament Database

Connects the app to the [Open Filament Database](https://openfilamentdatabase.org) (OFD), an open, MIT-licensed filament database kept by SimplyPrint and its contributors. The app reads its public files and keeps a copy of the filament data: brands, materials, filament names and colors, and the codes on their boxes.

Filament data from [Open Filament Database](https://openfilamentdatabase.org). While the integration is on, the footer of every page credits the database.

## Who can use it

Setting it up needs **Set up integrations**. Works the same with or without a hub: the database is on the internet, so the server reads it directly. No key or account is needed.

## Before you start

Nothing. The address is filled in with the public database; leave it as it is unless you keep your own copy. The app only downloads OFD's public files, and never sends anything you scan or type.

## Connect

1. Open **Settings**, then **Integrations**, and press **Add integration**.
2. Pick **Open Filament Database**.
3. Leave the **Address** as it is, or type another one. An address without `http://` or `https://` is used as `https://`.
4. Press **Test** to check the address, then **Add**.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Address (leave it as it is to use the public database)** | Where the database answers | Yes | `api.openfilamentdatabase.org` |

Only one Open Filament Database can be set up. Once it is, the card has no add button, and the form says **Already set up: find its card on the Integrations page.** To change its address later, open **Edit** on its block. The card's **⋯** menu has **Remove integration**. It asks first.

## What it adds

The database feeds the Catalog with filament data, so a scan can find a color by the code on its box. It is a source of the Catalog with four lines and one line of presets, each synced like any other [source](Sources-and-Sync.md):

- **Filament brands**: the brands.
- **Filament materials**: the materials the colors are made of.
- **Filament names**: a brand's filaments, such as *Bambu Lab PLA Matte*.
- **Filament colors**: each filament's colors with their hex color and the codes on their boxes (barcodes and filament codes), each with the box's weight and whether it is a refill. Codes synced before 6.8.0 have no weight yet: they get it at the next **Filament colors** sync (press **Sync** on its line if it isn't on **Auto**). A weight you set yourself is kept.

**The scan uses it.** On [Scan codes](Filament.md#scan-codes-to-add-spools), a code your Catalog doesn't have is looked up in the database's copy — the shipped one first, and a newer one when the day's check runs. One hit makes a line from that color; saving the list makes the color in the Catalog with its codes, so the next scan finds it there.

**Only the brands you have.** The database lists about 190 brands and over 16,000 colors, so its lines start on **Only what I already have**: a sync adds the names, colors and materials of the filament brands your Catalog has already, and no other brand. You can set a line to take everything, but it is never the default.

**Choose brands** on its card in [Catalog settings](Catalog-Settings.md) → **Sources** adds other brands (it lists only filament brands): tick the brands you want, and the app adds each one with its materials, filament names and colors, after one backup. It only adds; what you have already changes only through a sync. That card also says which copy the app has and has **Check for a newer version**, which answers with the latest version or the updated one.

**OrcaSlicer presets.** Under an **OrcaSlicer** heading its card has a fifth line, **Filament user presets**: a filament preset for each filament in the database, such as *Bambu Lab PLA Matte (OFD)*. Each one sets the filament's temperatures and density, and says which of OrcaSlicer's generic presets it builds on. Retraction and pressure advance are not in them: they come from that generic preset, as OFD says. They are imported as they are, with no conversion, so they work in OrcaSlicer only: Bambu Studio has none of the system presets they build on. Like an account's user presets, the line is read when you ask (**Manual**), and it starts on **Only what I already have**, so a sync imports the presets of your Catalog's filament brands and no others. A preset that builds on a system preset the server can't read waits for you in the review, as any user preset does.

**Logos.** A brand that has no logo gets the database's one when its brands line syncs (PNG, JPEG or WebP only, never SVG). A logo you uploaded yourself is never replaced, and one you removed is not brought back.

**How materials are matched.** A color goes to the Catalog material its filament's name names, when you have it: a filament called *PA6-CF*, listed in the database under material *PA6*, lands on your material *PA6-CF*; *TPU for AMS* lands on your *TPU AMS* (the word "for", spaces and punctuation are ignored). Without such a material, the database's own one is used and added.

**Your edits are kept.** A color's hex or a filament name you changed stays as you set it at the next sync. A row you deleted doesn't come back. The names of an imported filament and color can't be changed, because the next sync finds them by their names.

The app ships a copy of the database with it (refreshed at every release), so codes are found without internet; with internet the integration gets newer ones. The server keeps the newer of the shipped copy and a downloaded one in its data folder, refreshes it at most once a day, and offline keeps using its copy.

## Helping the database

A code the database's copy doesn't have can be suggested back to it. On [Scan codes](Filament.md#scan-codes-to-add-spools), a line whose code is a barcode or a filament code offers **Suggest to the database** when the integration is on and the browser is online; on a color's page, each such code of the Codes card offers it too. The dialog says contributions are public, gives the details to copy (the barcode, the filament code, brand, material, name, color name, color, weight, and spool or refill — only what is known), and **Open the database** opens OFD's own editor page at the right brand, filament and color in a new tab. You sign in there — with GitHub, or without an account — and submit the filament yourself, under OFD's terms. The app never sends anything to the database and never suggests on its own: you press the button. Pressing **Open the database** marks the code suggested (the app remembers it and doesn't ask again; a saved code shows **Suggested on** its date). A weight or refill you corrected on a code ([Catalog](Catalog.md)) can be suggested too: when the copy has the code with another weight or refill, the dialog says so and offers your correction.

## Limits and tips

- Only one Open Filament Database can be set up, because its data is keyed by the source.
- The app only reads OFD's public files. It never sends what you scan, and needs no key or account.
- The database is kept by SimplyPrint and its contributors under the MIT license.

## Problems and fixes

| What you see | What to do |
|---|---|
| **The vendor service can't be reached.** | Check the server's internet connection, or the address you typed. Open `https://<address>/api/v1/index.json` in a browser; it answers with the database's version |
| **The vendor changed its service and this version can't read it any more.** | Update the app |

## Related pages

- [Integrations](Integrations.md)
- [Catalog settings](Catalog-Settings.md)
- [Sources and sync](Sources-and-Sync.md)
- [Credits](https://github.com/emanuelmoniz/3d-maker-suite#credits)
