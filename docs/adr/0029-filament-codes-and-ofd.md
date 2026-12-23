# ADR-0029: Filament names, colors and codes in the Catalog, and the Open Filament Database

- Status: Accepted (2026-12-22, Plan 6.8.0 Step 20).
- Date: 2026-12-22

## Context
Adding many spools from one order is slow: each spool needs its brand, material, name, color name and hex typed or picked. The box already says all of it in a code: a barcode (GTIN, EAN or UPC) and, on many brands, the maker's own filament code. The Open Filament Database (OFD) is an open, MIT-licensed database of brands, filaments, colors and those codes, kept by SimplyPrint and its contributors. A scan can turn one code into a filled spool form, if the Catalog knows the color the code belongs to. Until now the Catalog had brands, materials and presets, and ADR-0020 rejected a filament product table.

## Decision
- **Three tables and a spool link** (migration 0180):
  - `filament_names`: a product line of a brand ("PLA Matte"), with its material. No brand = a generic one. Unique on brand, material and name (any case); two brands may both have "PLA Matte".
  - `filament_colors`: one color of a name ("Plum", with its hex). Unique on name and color name.
  - `filament_codes`: the codes of a color's box. Kind `gtin` (stored as 14 digits, as `parseCode` gives it), `article` (the maker's code, as `articleKey` gives it) or `other`; the box's weight (`grams`, optional) and `refill`. They go with their color. The same code may sit on several colors: a choice at scan time, never refused.
  - `spools.colorId`: the Catalog color a spool was made from; it empties when the color is deleted. The spool keeps its own brand, material, name and color: the link says where they came from.
- **Codes are a product's**, not a spool's: a spool count per line, with no code table beside each spool. The spool form shows the picked color's codes and offers a new one to the color on Save (amended 6.8.0 Step 66).
- **Open Filament Database.** Steps 21 to 22e add the OFD integration (an adapter that only downloads OFD's public files), its sync into these tables, and a copy of OFD bundled with the app and refreshed at every release. The scan looks a code up in this order: the Catalog's codes, then the bundled OFD copy, then by hand. The code a person scans is never sent anywhere. Suggesting (Step 26) never sends anything either: the dialog gives the details to copy and links OFD's own editor page. A code's weight and refill can change (`PATCH /api/filament-codes/:id`, Step 53), which clears `suggestedAt` so the code offers the suggestion again; the suggest query carries them and answers `differs` when the copy holds the code with another weight or refill, so a correction can be suggested too (amended 6.8.0 Step 53). A database color's row carries each code twice, in its barcode and article cells (no weight) and in its sizes (weight and refill): the sizes' weight and refill win over the cells' empty ones, and a code in two sizes keeps its first weight and is a refill when any size says so. A sync fills a stored code that has no weight (the ones an older version left empty) while it reads, and logs how many; a code with a weight, the user's or an earlier sync's, is never changed (amended 6.8.0 Step 54).
- **Rights.** Names and colors are Catalog tables: adding or changing one by hand needs `catalog` manage, like brands and materials. A code is the filament's: filament write adds, changes or removes one (a scan does it). A color found in OFD is imported with filament write, as a sync would do it. Reading follows the other Catalog tables (printers, filament or catalog read; codes: filament or catalog read).
- **OFD's OrcaSlicer presets** are imported as they are, with no conversion for Bambu Studio (Step 22e: the source's `userFilamentPresets` line, manual, scope `imported` by default, into the OrcaSlicer library like an account's user presets, ADR-0019). A multi-color OFD color keeps its first hex. A new spool keeps 1000 g.
- **Deleting.** A name with colors can't be deleted (409 `in_use`); a color's codes go with it, and its spools only lose the link. A brand or material with names can't be deleted either.

## Rejected options
- **A "learned codes" table beside the Catalog.** Two places to look up a code, and no color to attach it to.
- **Calling OFD's submit API** to send codes back. It needs the user's SimplyPrint session, and sends what a person scanned.
- **Converting OFD's presets for Bambu Studio**, for now: they are imported as they are.

## Consequences
- The Catalog's Filament tab grows two tables (Step 20b) and the spool form can pick a color (Step 20c).
- Every FK to a name, a color or a code is in the delete map (`apps/server/src/lib/dependents.ts`), so `deletes.test.ts` now covers 18 items.
- A sync of OFD adds many rows; the lists page their data and filter by brand, material and name in SQL.
