# Open Filament Database

Connects the app to the [Open Filament Database](https://openfilamentdatabase.org) (OFD), an open, MIT-licensed filament database kept by SimplyPrint and its contributors. The app reads its public files and keeps a copy of the filament data: brands, materials, filament names and colors, and the codes on their boxes.

Filament data from [Open Filament Database](https://openfilamentdatabase.org).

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

The database feeds the Catalog with filament data: brands, materials, filament names and colors, and the codes on their boxes, so a scan can find a color. This update adds the database and its address and tests the connection; what each line does appears here as the updates that bring them in land.

The app ships a copy of the database with it (refreshed at every release), so codes are found without internet; with internet the integration gets newer ones. The server keeps the newer of the shipped copy and a downloaded one in its data folder, refreshes it at most once a day, and offline keeps using its copy.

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
