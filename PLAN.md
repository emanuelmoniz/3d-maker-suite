# 3D Maker Suite - Plan 6.8.0 (open plan)

Steps 19 to 26b, 30, 31, 46 to 46g, 47, 48 to 66 and 45 are 6.8.0 (scan codes to add spools, the Open Filament Database, logs with types, detail levels, statistics and a size alert, the email history's clean up without Delete messages, and filament polish: the read code when none is found, color search and order, the spool page's codes, the color form's layout, code edits and the database's weights, and a # column with the name alone in the Printers, Accessories, Projects, Prints and spool lists, numbers without leading zeros everywhere, and Logs settings as one full-width card) and end with the 6.8.0 release step. 6.7.0 shipped as its verified steps (alpha.1 and alpha.2 first, then the stable release) and is in its release commit, `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`. A 6.8.0 step is built only after 6.7.0 is released, so no 6.8.0 work lands in 6.7.0.

Only the plan in progress lives here. Earlier plans: 6.6.0 is in its release commit, `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R16).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.8.0 | Docs, push & stable release | ✅ verified | none | - | Haiku | Low | none | - |
| 45 | Closing: 6.8.0's screens, the sideways test again, and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 66 | Spool form: Barcode and Filament code filled from the Catalog color, and a new code offered to it | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 65 | Spool form: Name and Color name picked from the Catalog, with Add buttons | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 64 | Logs settings: one full-width card, still in two columns | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 63 | Quote and order numbers without leading zeros: "2026/1", "Order 1" | ✅ verified | none | - | Sonnet | Medium | Sonnet | Medium |
| 62 | Spool names without leading zeros: "12-Bambu Lab PLA Matte Scarlet Red" | ✅ verified | none | - | Sonnet | Medium | Sonnet | Medium |
| 61 | Project and print names without leading zeros: "3-Dragon", "42-Benchy" | ✅ verified | none | - | Sonnet | Medium | Sonnet | Medium |
| 60 | Printer and accessory names without leading zeros: "1-Bambu A1", "1-AMS lite" | ✅ verified | none | - | Sonnet | Medium | Sonnet | Medium |
| 59 | Filament page: the spool list's Number column becomes "#", first and linked, with a number filter | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 58 | Prints list: a "#" column, and the Print column shows the name alone | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 57 | Projects list: a "#" column, and the Project column shows the name alone | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 56 | Accessories list: a "#" column, and the Name column shows the name alone | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 55 | Printers list: a "#" column, and the Name column shows the name alone | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 54 | The filament database's weight and refill reach the codes, also on codes synced before | ✅ verified | none | - | Sonnet | High | Opus | High |
| 53 | Edit filament color: edit a code's weight and refill, and suggest the correction to the database | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 52 | Edit filament color: three columns, the save bar at the end, and a link to the color's database page | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 51 | Spool page: barcode and filament code, the color name linked, and Copy hex | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 50 | Filament page: the Spool column becomes Color, sorted by color name, and a Number column | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 49 | Catalog → Filament colors: a Color filter and order | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 48 | Scan: "Code not found" shows the code the app read, so the user can check it | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| Release 6.8.0-alpha.2 | Alpha release of the verified 6.8.0 steps | ✅ verified | none | - | Haiku | Low | none | - |
| 47 | Email history: remove "Delete messages", keep Delete attachments and Delete emails | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46g | Alert when the logs grow large while rotation is off: every N MB (100 by default), again after a dismiss | ✅ verified | none | - | Sonnet | High | Opus | High |
| 46f | Logs statistics, and delete the filtered entries | ✅ verified | Qwen | xhigh | Sonnet | High | Sonnet | Medium |
| 46e | Background jobs in the log: projects, slicing, backups, alerts, updates and pruning | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46d | Background jobs in the log: integrations, and the server's start | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46c | API calls in the log: what was done, to which record, and why it failed | ✅ verified | none | - | Sonnet | High | Opus | High |
| 46b | Logs settings in two columns: Types to keep, the Detail level, Log rotation or a size warning; the Logs page's Type column | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46 | Log types and detail levels: what is stored, and the upgrade to Error + Minimum | ✅ verified | none | - | Sonnet | High | Opus | High |
| 31 | README: a Credits section | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 30 | Footer: credit the Open Filament Database while its integration is on | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 26b | Suggest to the database: the dialog in the scan list and on the color's codes | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 26 | Suggest a missing code to the database: the server part | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| Release 6.8.0-alpha.1 | Alpha release of the verified 6.8.0 steps | ✅ verified | none | - | Haiku | Low | none | - |
| 25 | Scan with the phone's camera, or from a photo | ✅ verified | none | - | Opus | High | Opus | High |
| 24b | Scan: pick one of several colors, or identify a code that isn't found | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 24 | Scan codes to add spools: type a code, a list with quantities, save them all | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 23b | Save several spools at once (the scan list's save) | ✅ verified | none | - | Sonnet | High | Opus | High |
| 23 | Look a code up: the Catalog first, then the filament database | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 22e | The Open Filament Database's OrcaSlicer presets, imported as they are | ✅ verified | none | - | Sonnet | High | Opus | High |
| 22d | Catalog settings → Sources: the Open Filament Database card | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 22c | Sync brands, materials, filament names and colors from the Open Filament Database, with Choose brands and the brands' logos | ✅ verified | none | - | Opus | High | Opus | High |
| 22b | Filament names and colors become sync and import types | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 22 | The server keeps the filament database's latest copy, and checks for a newer one | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 21b | The Open Filament Database copy shipped with the app, refreshed at every release | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 21 | The Open Filament Database integration (adapter) | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 20c | Spool form: pick the filament from the Catalog's colors | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 20b | Catalog → Filament: the Filament names and Filament colors tables, entered by hand | ✅ verified | Qwen | xhigh | Sonnet | High | Sonnet | Medium |
| 20 | Catalog: filament names, filament colors and their codes (tables, API, rights) | ✅ verified | none | - | Sonnet | High | Opus | High |
| 19 | Filament codes and the filament catalog format (core) | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |

<!-- steps:end -->

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request or list>` | one or more steps below with Status `todo` |
| Build | the step's **Local builder** (Qwen, the "Qwen local" profile), or its **Claude builder** when Qwen isn't running or the step names no local one | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Local builder / Claude builder / Verifier** carry the model and the level to type in `/effort` before the command. Every step names both builders: Qwen builds when it runs, Claude when it doesn't; `none (why)` as Local builder means only Claude builds it. In the Qwen profile the level maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh. Steps 1 to 12 keep the older `**Builder:**` line (their WIP commits sit next to it); `pnpm step` reads a Qwen Builder there as Local builder, with the default Claude builder for its level.
- **Batches:** plan several steps, then build them one by one, then verify them one by one; `pnpm step` shows what is next. **Needs** names the steps that must be built first. `pnpm step run build|verify|pipeline <steps>` runs a batch by itself, one fresh session per step with each one's model and effort.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Steps

### Step 19 - Filament codes and the filament catalog format (core)
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Release 6.7.0 (the 6.8.0 steps are built after it)
**Read first:** `packages/core/src/services/spoolImportMatch.ts` (a pure service with its test, how core is written) · `packages/core/src/integrations/index.ts` lines 1-95 (the adapter contract) · `packages/core/src/index.ts` (exports)
**Copy from:** `packages/core/src/services/spoolImportMatch.ts` and its test (a pure function and its Vitest file)
**Scope:**
1. New `packages/core/src/services/filamentCodes.ts`, pure:
   - `gtinCheckOk(digits: string): boolean`: GS1 check digit of an 8, 12, 13 or 14 digit string (pad to 14 with zeros; from the left, positions 1, 3, 5 … 13 weigh 3, the others 1; check = (10 − sum mod 10) mod 10). Examples: `6977252427500` true, `6977252427501` false, `012345678905` true, `96385074` true.
   - `upcEToUpcA(code: string): string | null`: an 8-digit UPC-E (number system 0 or 1) to its 12-digit UPC-A, null for anything else. Example `01234565` → `012345000065`. Rules by the 7th digit d (code = s m1 m2 m3 m4 m5 d c): d 0-2 → s m1 m2 d 0000 m3 m4 m5 c; d 3 → s m1 m2 m3 00000 m4 m5 c; d 4 → s m1 m2 m3 m4 00000 m5 c; d 5-9 → s m1 m2 m3 m4 m5 0000 d c.
   - `parseCode(raw: string, format?: string): ParsedCode | null`, with `type ParsedCode = { kind: "gtin"; code: string } | { kind: "other"; code: string } | { kind: "invalid" }`. Trim; with `format === "UPC-E"` expand first. Remove spaces and hyphens; if the rest is only digits and 8, 12, 13 or 14 long: `gtin` with the code padded to 14 digits when the check digit is right, else `invalid`. Any other non-empty text up to 200 characters (Code 128 text, a QR code's text): `other`, trimmed, inner runs of spaces made one. Empty or longer: null. Examples: `" 6977252427500 "` → `{ gtin, "06977252427500" }`; `"6977-2524-27500"` → the same; `"6977252427501"` → `invalid`; `"A01-R3-1.75-1000-SPLFREE"` → `{ other, "A01-R3-1.75-1000-SPLFREE" }`; `"12345"` → `{ other, "12345" }`.
   - `articleKey(raw: string): string`: a filament code (OFD `article_number`) as compared: trimmed, upper case, inner spaces removed. `" 11204 "` → `"11204"`, `"dhm 00001"` → `"DHM00001"`.
2. New `packages/core/src/services/filamentCatalog.ts`:
   - `filamentCatalogSchema` (zod), the format a filament database source hands over and the bundled file holds:
     `{ source: string, version: string, license: string, notice: string, attribution: string, url: string, brands: [slug, name, logo: string | null][], colors: Color[] }`, where `Color` is the tuple `[brand (index into brands), material, materialSlug, name, nameSlug, colorName, colorSlug, hex, sizes]` and a size is `[gtin14: string | null, article: string | null, grams: number | null, refill: 0 | 1]`. `z.tuple` for each tuple; `hex` matches `^#[0-9a-f]{6}$` (lower case).
   - `findByCode(catalog, parsed: ParsedCode)`: the colors holding that code: for `gtin` the sizes whose gtin14 equals it, for `other` none (an OFD file has no text codes). Returns `CatalogHit[]` = `{ brand: string, brandSlug, material, materialSlug, name, nameSlug, colorName, colorSlug, hex, grams: number | null, refill: boolean, codes: { gtin: string[], articles: string[] } }`, one per color, in the file's order.
   - `findByArticle(catalog, brand: string, article: string)`: the colors of that brand (name compared ignoring case) with a size whose `articleKey` equals `articleKey(article)`. Several hits are possible (46 pairs in OFD today).
   - `colorsOf(catalog, brand: string, name?: string)`: for the manual pick, the names of a brand (unique, sorted) or the colors of one name, as `CatalogHit[]`.
   - Build the lookups once per catalog object (a `WeakMap<object, Index>` of maps by gtin14 and by brand|article), so a scan list doesn't scan 16,000 colors per code.
3. Same file, `materialFor(hit: { brand: string; material: string; name: string }, catalog: string[]): { name: string; exists: boolean }`: the Catalog material a color goes to.
   - `norm(s)`: lower case, the word "for" dropped, every character but a-z and 0-9 removed. `"TPU for AMS"` → `"tpuams"`, `"TPU-AMS"` → `"tpuams"`, `"ASA Aero"` and `"ASA-AERO"` → `"asaaero"`.
   - Candidates in order: the name without a leading brand name (`"123-3D Filament PLA"` of brand `123-3D` → `"Filament PLA"`), then the material. The first whose `norm` equals the `norm` of a Catalog material gives that material, written as the Catalog has it, `exists: true`.
   - None: `{ name: hit.material, exists: false }`.
   - Worked examples, Catalog `["PLA", "PA6-CF", "TPU-AMS", "ASA-AERO", "PETG"]`: PA6 / PA6-CF → PA6-CF (true); PLA / PLA Matte → PLA (true); TPU / TPU for AMS → TPU-AMS (true); ASA / ASA Aero → ASA-AERO (true); PVA / Support for PLA → PVA (false); PETG / PETG-CF → PETG (true, no PETG-CF in this Catalog).
4. `packages/core/src/integrations/index.ts`: `export interface FilamentCatalogSource { version(): Promise<string>; fetch(): Promise<FilamentCatalog> }` (`version` is the source's current version, `fetch` the whole catalog; both throw `IntegrationError` on failure); `IntegrationInstance` gets `filamentCatalog?: FilamentCatalogSource`; `IntegrationAdapter` gets `bundledCatalog?(): FilamentCatalog | null` ("the copy shipped with the app, used until a newer one is fetched; works without internet").
5. `packages/core/src/index.ts`: export both new services.
**i18n:** none
**Tests:** new `packages/core/src/services/filamentCodes.test.ts`: every example above, a 12-digit UPC-A padded to 14, EAN-8, UPC-E expansion, 201 characters → null · new `packages/core/src/services/filamentCatalog.test.ts` with a small catalog literal in the test (Bambu Lab: PLA Matte Plum `#950051` with size `[null, "11204", 1000, 0]` and PLA Basic Black with gtin `06977252400022`, article `10101`; a second brand with the same article `10101`; one gtin on two colors): the schema accepts it and refuses an upper-case hex; `findByCode` one and two hits and `other` → none; `findByArticle("bambu lab", " 11204")` → Plum; the shared article → one hit per brand only; `colorsOf`; every `materialFor` example
**Docs:** none (nothing a user sees; Step 20 writes the ADR) · screenshots: no
**Checks:** `pnpm check:changed --step 19`
**Done when:** codes are parsed and checked, a catalog in the agreed format can be searched by code and by brand + filament code, and the material of a color is found as the examples say, all with passing tests
**Commit:** `feat(filament): filament codes and the filament catalog format`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the brand index pushes in place instead of copying its list per color; `parseCode("", "UPC-E")` gives null like any empty text (test added)


### Step 20 - Catalog: filament names, filament colors and their codes (tables, API, rights)
**Status:** verified
**Local builder:** none (a schema, rights and the ADR) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 19
**Read first:** `packages/db/src/schema.ts` (`filamentBrands`, `filamentMaterials`, `spools`) · `apps/server/src/routes/catalog.ts` (`crud`, `filamentBrandsRoutes`, `filamentMaterialsRoutes`) · `apps/server/src/lib/dependents.ts` (`filamentBrands`, `filamentPresets` entries) · `apps/server/src/lib/auth.ts` lines 95-160 (`CATALOG`, the filament rules) · `docs/adr/0020-catalog-module.md` lines 118-150
**Copy from:** `catalog.ts`, `filamentMaterialsRoutes` (a Catalog table's API through `crud`) · `entities.ts`, `filamentMaterialSchema`, and `filament.ts`, `filamentMaterialInputSchema` (row and input schemas) · `apps/server/src/routes/clients.ts` (a small routes file of its own, for the codes)
**Scope:**
1. `packages/db/src/schema.ts`, three tables and a spool column, then `pnpm db:generate` (migration 0180):
   - `filament_names`: `id`, `brandId` → `filamentBrands` (nullable = generic, `restrict`), `materialId` → `filamentMaterials` (not null, `restrict`), `name` (not null, "PLA Matte"), `archivedAt`, timestamps; unique on brand, material and `name COLLATE NOCASE` (two brands may both have "PLA Matte").
   - `filament_colors`: `id`, `nameId` → `filament_names` (not null, `restrict`), `colorName` (not null, "Plum"), `colorHex` (not null, default `#808080`), `archivedAt`, timestamps; unique on `nameId` and `colorName COLLATE NOCASE`.
   - `filament_codes`: `id`, `colorId` → `filament_colors` (not null, `cascade`: codes go with their color), `kind` (`FILAMENT_CODE_KINDS` = `gtin`, `article`, `other`, with a check), `code` (not null; stored as `parseCode` / `articleKey` give it: a gtin as 14 digits), `grams` (real, nullable: the box's weight), `refill` (boolean, default false), timestamps; unique on color, kind and code; index on `code`. The same code may sit on several colors (a choice at scan time, never refused).
   - `spools.colorId` → `filament_colors` (nullable, `set null`), with an index: the catalog color a spool was made from.
2. `packages/core`: `FILAMENT_CODE_KINDS` in `schemas/enums.ts`; in `schemas/entities.ts` `filamentNameSchema` (columns plus `brand: string`, `material: string`, `colors: number`, `source: catalogSource`) and `filamentColorSchema` (columns plus `brandId`, `brand`, `materialId`, `material`, `name`, `codes: number`, `source`); in `schemas/filament.ts` their input, patch, sort fields (`name`, `brand`, `material`, `createdAt`; colors also `colorName`) and filters (`name` text, `brandId`, `materialId`; colors also `nameId`), and `filamentCodeSchema` / `filamentCodeInputSchema` (`colorId`, `kind`, `code`, `grams`, `refill`) / `filamentCodePatchSchema` (`grams`, `refill`); `spoolSchema` and `spoolInputSchema` get `colorId` (optional in the input).
3. `apps/server/src/routes/catalog.ts`: `filamentNamesRoutes` and `filamentColorsRoutes` through `crud` (kind `filamentNames` / `filamentColors`, `locked: ["name"]` / `["colorName"]`, `source: importedSource(...)` as the brands, computed columns for the brand, material and name texts and the counts, as `modelBrandName` does for models); register them in `app.ts` at `/api/filament-names` and `/api/filament-colors`.
4. New `apps/server/src/routes/filamentCodes.ts` at `/api/filament-codes`: `GET /?colorId=` (that color's codes, by kind then code); `POST /` normalizes with `parseCode` (kinds `gtin` and `other`; `invalid` → 400 `invalid_code`; `kind: "gtin"` given but `parseCode` says `other` → 400 `invalid_code`) or `articleKey` (`article`), 409 `duplicate` on the unique index, 400 `invalid_reference` for an unknown color; `PATCH /:id` (grams, refill); `DELETE /:id`.
5. Rights, `apps/server/src/lib/auth.ts`: add `filament-names|filament-colors` to `CATALOG` (read with printers, filament or catalog read; write with `catalog` manage, as the brands); new rules before the catch-all: `[p("filament-codes"), "R", either(at("filament", "read"), at("catalog", "read"))]` and `[p("filament-codes"), "W", at("filament", "write")]` (the user's decision: filament write is enough to add or remove a code; adding a brand, material, name or color by hand stays `catalog` manage). `apps/server/src/lib/logSink.ts`: the three prefixes → `filament`.
6. `apps/server/src/lib/dependents.ts`: `filamentNames` (used by its colors: 409 while it has any), `filamentColors` (its codes go with it by the FK; spools are not uses, their `colorId` is cleared: `clears: [spools.colorId]`, as `filamentPresets` does), both `source: byName`; the `ItemKind` union and the web's labels for the dependents dialog get the two kinds (`apps/web/src/locales/en/common.json`, next to the `filamentMaterials` label). `apps/server/src/routes/filament.ts`: `POST` and `PATCH /spools` accept `colorId` (unknown id → 400 `invalid_reference`, as `checkFilament` does for the brand).
7. Docs: new `docs/adr/0029-filament-codes-and-ofd.md` (Status Accepted, 2026-12-22): Context (adding many spools from one order; codes on the box; OFD as the open database), Decision (the three tables and `spools.colorId`; codes are a product's, so a spool count per line; the OFD integration of Steps 21-22e and its bundled copy refreshed at every release; the scan's lookup order: Catalog codes, then the OFD copy, then by hand; the code is never sent anywhere; rights: codes with filament write, new catalog rows by hand with catalog manage, a color found in OFD imported with filament write as a sync would; OFD's OrcaSlicer presets imported as they are, no Bambu Studio conversion; multi-color OFD colors keep their first hex; a new spool keeps 1000 g), Rejected (a "learned codes" table beside the Catalog; calling OFD's submit API, which needs the user's SimplyPrint session; converting OFD presets for Bambu Studio, for now), Consequences. `docs/adr/0020-catalog-module.md` line 145: "*Amended by ADR-0029 (6.8.0 Step 20): filament names and colors are Catalog tables now; the scan and the Open Filament Database gave the reason.*" · `docs/architecture.md`: the three tables and the four routes in the data model and API sections.
**i18n:** `common` dependents labels for `filamentNames` "Filament name" and `filamentColors` "Filament color" (copy the key form of the `filamentMaterials` one)
**Tests:** new `apps/server/src/filamentCatalog.test.ts` (set up like `apps/server/src/filament.test.ts`): create a name, a color and a gtin code; the same gtin on a second color is accepted; `6977252427501` → 400 `invalid_code`; `" 11204 "` as article is stored `11204`; a 12-digit code is stored with 14 digits; deleting a color deletes its codes and empties a spool's `colorId`; deleting a name with colors → 409; rights: an Editor (filament write, catalog write) can add and delete a code but gets 403 on `POST /api/filament-colors` and `/api/filament-names`, a Viewer can list codes and not add them, an Admin can do everything
**Docs:** as in item 7 · wiki: none yet (Step 20b adds the screens) · screenshots: no
**Checks:** `pnpm check:changed --step 20` and `pnpm db:migrate` on a copy of `data/app.sqlite`
**Done when:** the API keeps filament names, colors and codes with the rights above, a spool can name its color, the migration runs on existing data, and ADR-0029 records the design
**Commit:** `feat(catalog): filament names, filament colors and their codes`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (a builder.md line on editing a migration the dev server already applied)


### Step 20b - Catalog → Filament: the Filament names and Filament colors tables, entered by hand
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Sonnet · Medium
**Needs:** Step 12, Step 20
**Read first:** `apps/web/src/pages/filament/Catalog.tsx` (`FilamentCatalog`, two `Section`s) · `apps/web/src/pages/filament/CatalogForms.tsx` (`FilamentMaterialFormPage`, `MaterialFields`) · `apps/web/src/pages/printers/CatalogForms.tsx` lines 215-300 (`CatalogForm`) · `apps/web/src/lib/catalog.ts` lines 1-80 (`CatalogKind`, `useAll`) · `apps/web/src/router.tsx` lines 550-566 (the filament catalog form routes)
**Copy from:** `Catalog.tsx`, the Materials `Section` (a Catalog table) · `CatalogForms.tsx`, `FilamentMaterialFormPage` (a form page through `CatalogForm`) · `SpoolFormPage.tsx`, the Brand and Material `CatalogSelect`s and the Color field (lines 149-193) · `apps/web/src/pages/clients/ClientsPage.tsx` (a `DataTable` in client mode, for the codes)
**Scope:**
1. `apps/web/src/lib/catalog.ts`: `CatalogKind` and `Row` get `"filament-names": FilamentName` and `"filament-colors": FilamentColor`; `useFilamentNames()` as `useFilamentMaterials`. New `apps/web/src/lib/filamentCodes.ts`: `useFilamentCodes(colorId)`, `useAddFilamentCode()`, `useDeleteFilamentCode()` on `/api/filament-codes` (copy `apps/web/src/lib/clients.ts`; invalidate `["filament-codes", colorId]`).
2. `Catalog.tsx`, after Materials, two `Section`s (no `sync` yet: Step 22b adds it):
   - **Filament names** (`kind="filament-names"`): Name (title, link to edit, text filter), Brand (filter `brandId`, options from `useFilamentBrands`), Material (filter `materialId`), Colors (count, numeric), `sourceColumn`. Add: **Add filament name** → `/filament/names/new`.
   - **Filament colors** (`kind="filament-colors"`): Color (title: the color's `ColorChip` of Step 33b, as the spool list draws it, then the color name; link to edit), Name (the filament name, filter `nameId`), Brand (filter `brandId`), Codes (count, numeric), `sourceColumn`. Add: **Add color** → `/filament/colors/new`.
3. `CatalogForms.tsx`: `FilamentNameFormPage` (Brand and Material `CatalogSelect`s as the spool form has them, Name) and `FilamentColorFormPage`: **Filament name** (`Combobox` of `useFilamentNames`, each option "{{brand}} · {{name}}", with Add beside it opening `/filament/names/new` in the pick-and-add layout of the quote page's Project field), Color name, Color (the spool form's `type="color"` field), and, on an existing color only, a **Codes** `Section` below the form: a `DataTable` (client mode) of its codes, columns Code (title; a barcode is stored with 14 digits and shown without its first digit when that is 0, so EAN-13 and UPC codes read as printed), Kind (Barcode / Filament code / Other), Weight (`formatWeight`, none = "–"), Refill (yes/no), and a corner Delete icon button; under it an add row: Kind `Combobox`, Code input, Weight input (g), Refill checkbox and **Add code** (`busy`), which shows the server's `invalid_code` and `duplicate` errors as the field's error. A new color shows "Save the color first to add its codes" as a hint instead.
4. `router.tsx`: add `["names", FilamentNameFormPage]` and `["colors", FilamentColorFormPage]` to the filament catalog form routes (same access: `catalog` manage).
5. The dependents dialog names the two new kinds (keys added in Step 20); deleting a color says its codes go with it and its spools keep their fields (the dialog already lists `clears`; check the text reads right).
**i18n:** `filament:catalog.names.title` "Filament names" · `.add` "Add filament name" · `.addTitle` "Add filament name" · `.editTitle` "Edit filament name" · `.name` "Name" · `.hint` "A product line of a brand, like PLA Matte. Its colors are in Filament colors." · `.colors` "Colors" · `filament:catalog.colors.title` "Filament colors" · `.add` "Add color" · `.addTitle` "Add filament color" · `.editTitle` "Edit filament color" · `.filamentName` "Filament name" · `.option` "{{brand}} · {{name}}" · `.colorName` "Color name" · `.color` "Color" · `.codes` "Codes" · `filament:catalog.codes.title` "Codes" · `.hint` "The barcode on the box, the filament code printed on the label, or any other code. A scan finds this color by them." · `.code` "Code" · `.kind` "Kind" · `.kinds.gtin` "Barcode" · `.kinds.article` "Filament code" · `.kinds.other` "Other" · `.weight` "Weight" · `.refill` "Refill" · `.add` "Add code" · `.saveFirst` "Save the color first to add its codes." · `.invalid` "This barcode's check digit is wrong: check the digits." · `.duplicate` "This color already has this code."
**Tests:** e2e: new `e2e/filament-catalog.e2e.ts`: add a brand-less name "PLA Matte" (material PLA), add color "Plum" `#950051` to it, add barcode `6977252427500` (listed as `6977252427500`) and filament code `11204`, see both in the Codes list and the counts in the two tables; `6977252427501` shows the check digit error; delete a code; at 390 px the two tables have no sideways scroll
**Docs:** `wiki/Catalog.md`, Filament tab: the two tables, what a name and a color are, the codes (kinds, weight, refill), that a scan finds a color by its codes (Step 24 links here), who can add them (catalog manage; codes alone also with filament write, from the scan) · screenshots: `pnpm screenshots` for `wiki-catalog*.png` if the Filament tab has one · other docs: none
**Checks:** `pnpm check:changed --step 20b --e2e e2e/filament-catalog.e2e.ts e2e/catalog.e2e.ts`
**Done when:** Catalog → Filament lists filament names and colors; both can be added, edited, archived and deleted by hand; a color's codes can be added and removed on its page
**Commit:** `feat(catalog): filament names and colors on the Catalog's Filament tab`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 20c - Spool form: pick the filament from the Catalog's colors
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 20b
**Read first:** `apps/web/src/pages/filament/SpoolFormPage.tsx` lines 30-200 (`SpoolForm`: the fields are uncontrolled, read from `FormData` on submit) · `apps/web/src/pages/filament/CatalogSelect.tsx`
**Copy from:** `SpoolFormPage.tsx`, the **Filament preset** `Combobox` field (a `Combobox` in `FormField`) · the color swatch of Step 20b's Filament colors table (an option's swatch)
**Scope:**
1. `SpoolFormPage.tsx`: a new **Filament** field first after Number: a `Combobox` of the active Catalog colors (`useAll("filament-colors")` through a new `useFilamentColors()` in `lib/catalog.ts`), each option a swatch and "{{brand}} · {{name}} · {{color}}" (no brand: "{{name}} · {{color}}"), type to filter, with an empty choice "None". Its value goes in a hidden input `colorId`. On edit it starts at `spool.colorId`.
2. Picking a color fills Brand, Material, Name, Color and Color name with the color's values. The fields stay uncontrolled: keep the picked color in state and give the block of those five fields `key={picked?.id ?? "none"}` with their `defaultValue`s from it (else from `spool` / the props as today), so they remount with the new values; `preset` (`usePresetPick`) gets the new brand, material and name through its setters too. Every field stays editable after the pick, and changing one keeps the link (the spool keeps its own values; the link says where it came from).
3. Clearing the Filament field (None) empties only `colorId`; the five fields keep what they hold.
4. `onSubmit`: `colorId: text(f, "colorId") || null` in `values`.
5. `NewSpoolDialog.tsx` uses `SpoolForm`, so it gets the field too; nothing else to change there.
**i18n:** `filament:spools.filament` "Filament" · `filament:spools.filamentHint` "Pick a color from the Catalog to fill in the brand, material, name and color. You can still change them." · `filament:spools.filamentOption` "{{brand}} · {{name}} · {{color}}" · `filament:spools.filamentOptionNoBrand` "{{name}} · {{color}}" · `filament:spools.filamentNone` "None"
**Tests:** e2e `e2e/filament-catalog.e2e.ts` (Step 20b): seed a name and color through the API, open Add spool, pick it in **Filament**, see Brand, Material, Name, Color name filled, save, and `GET /api/filament/spools/<id>` has its `colorId`; edit that spool, change the color name, save: `colorId` is kept · the existing spool form tests (`e2e/save-bar.e2e.ts`, `e2e/quick-add.e2e.ts`) still pass
**Docs:** `wiki/Filament.md` "Fields": **Filament** (what it fills, that fields stay editable, the link to the Catalog color) and "Add a spool" in Common tasks · screenshots: no (the spool form has none) · other docs: none
**Checks:** `pnpm check:changed --step 20c --e2e e2e/filament-catalog.e2e.ts e2e/save-bar.e2e.ts e2e/quick-add.e2e.ts`
**Done when:** on Add spool and Edit spool, picking a Catalog color fills brand, material, name and color, and the spool keeps a link to that color
**Commit:** `feat(filament): pick a spool's filament from the Catalog's colors`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 21 - The Open Filament Database integration (adapter)
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 19
**Read first:** `packages/adapters/spoolman/src/index.ts` lines 1-130 (a `host` adapter with an address and no sign-in) · `packages/adapters/spoolman/src/index.test.ts` lines 1-60 and `fake.ts` (a faked API through `vi.stubGlobal("fetch")`) · `packages/core/src/services/filamentCatalog.ts` (Step 19: the format to produce) · `apps/server/src/integrations/registry.ts`
**Copy from:** `packages/adapters/spoolman` (package.json, tsconfig.json, the adapter object, the faked fetch in tests) · `apps/server/src/updates/updates.ts` line 180 (`fetch` with `AbortSignal.timeout`)
**Scope:**
1. New package `packages/adapters/ofd` (`@3d-maker-suite/adapter-ofd`, same `package.json` and `tsconfig.json` as Spoolman's, dependencies core and zod only; `node:zlib` for the unzip, no new dependency). Add it to `apps/server/package.json` and run `pnpm install`. Not to the connector: it doesn't need it.
2. `src/convert.ts`, pure: `convert(all: unknown, logos: { id: string; brand_id: string }[], base: string): { catalog: FilamentCatalog; dropped: number }` from OFD's `all.json` (shape in the comment above Step 19) to Step 19's format:
   - one color per `variants` row: brand (index), `filaments.material`, `materials.slug` (by `filaments.material_id`), `filaments.name`, `filaments.slug`, `variants.name`, `variants.slug`, hex (`color_hex` lower-cased if it is `#rrggbb`, else the first valid of `color_hexes`, else `#808080`: a multi-color filament keeps its first color), and its sizes `[gtin14, articleKey, filament_weight, spool_refill ? 1 : 0]`, identical sizes once;
   - a size's `gtin` goes through `parseCode`: `invalid` (16 today) → stored as null and counted in `dropped`; a missing gtin or article → null;
   - brands `[slug, name, logo]`, sorted by name ignoring case; the logo is `${base}/api/v1/brands/logo/${id}.${ext}` from the logo index entry with that `brand_id`, where `ext` is the word after `_logo_` in the id (`123-3D_logo_png_1029dafb` → `.png`), else null;
   - colors sorted by brand name, filament name, color name (ignoring case), so the file changes little from one version to the next;
   - `version`, `license` from the file; `source` "Open Filament Database"; `url` "https://openfilamentdatabase.org"; `attribution` = the file's `attribution.text`; `notice` = the MIT notice as a constant ("Copyright © 2025 SimplyPrint ApS and the Open Filament Database contributors" and the MIT permission text from https://github.com/SimplyPrint/open-filament-database/blob/main/LICENSE, copied in full).
   The result must pass `filamentCatalogSchema`; a file that doesn't have the five tables throws `IntegrationError("api_changed")`.
3. `src/index.ts`, `ofdAdapter()`: id `ofd`, kind `host`, `capabilities: []` (Step 22c adds the catalog lines once the server can sync them), `configSchema = z.object({ host: z.string().trim().min(1).max(255).default("api.openfilamentdatabase.org") })` (an address like Spoolman's, `https://` unless it says `http://`), `secretsSchema = z.object({})`. `create(ctx)` returns:
   - `test()`: `GET <base>/api/v1/index.json` (5 s) → `{ ok: true }` when it has a `version` string; else the `IntegrationError` codes Spoolman uses (unreachable, `api_changed`);
   - `filamentCatalog.version()`: that `version`;
   - `filamentCatalog.fetch()`: `GET <base>/json/all.json.gz` (60 s; the bytes are gunzipped when they start with `1f 8b`, whatever the headers say) and `GET <base>/api/v1/brands/logo/index.json` (`logos`; a failed logo read gives no logos, never a failed fetch), then `convert`. It logs the `dropped` count at info, never the data.
   - Never sends anything but those GETs: no code a user scanned ever reaches OFD (ADR-0029).
4. `apps/server/src/integrations/registry.ts`: `ofdAdapter()` after `spoolmanAdapter()`. One OFD per server, as Spoolman: find how the Integrations card hides **Add another source** for Spoolman once one exists (`FoldCard.tsx` `ADD_KEYS` and its caller) and make OFD do the same.
5. `apps/web/src/locales/en/integrations.json`: `adapters.ofd` with `name` and `fields.host`; the card's description line if adapters have one (copy Spoolman's keys).
**i18n:** `integrations:adapters.ofd.name` "Open Filament Database" · `integrations:adapters.ofd.fields.host` "Address (leave it as it is to use the public database)" · a description key next to Spoolman's, if the card shows one: "Filament data from the Open Filament Database: brands, colors and the codes on their boxes"
**Tests:** new `packages/adapters/ofd/src/convert.test.ts`: a small `all.json` literal (two brands, Bambu Lab with PLA Matte Plum `#950051` and article `11204`, a variant with `color_hex` null and `color_hexes: ["#112233", "#445566"]`, a size with gtin `6977252427501` and one with a 12-digit valid gtin) → the hexes, the 14-digit gtin, the dropped count 1, the logo URL, the order, and `filamentCatalogSchema` passes; a file without `variants` → `api_changed` · new `src/index.test.ts` with a faked fetch (as Spoolman's): `test()` ok and unreachable; `fetch()` with gzip bytes served as `application/gzip` and with plain JSON; the logo index failing still returns a catalog; only GET requests, only to the three paths
**Docs:** new `wiki/Open-Filament-Database.md` (copy the layout of `wiki/Spoolman.md`): what OFD is (an open, MIT-licensed filament database kept by SimplyPrint and its contributors, with a link), the credit "Filament data from [Open Filament Database](https://openfilamentdatabase.org)", setup (Integrations → Open Filament Database → Add; the address is filled in), that the app only downloads OFD's public files and never sends what you scan, and "What it adds" filled in by Steps 22 to 22e · `wiki/_Sidebar.md` and `wiki/Integrations.md` (the table of integrations, the intro sentence) · `packages/core/src/wikiRoutes.ts` if integrations have per-adapter Help anchors · screenshots: no
**Checks:** `pnpm check:changed --step 21 --e2e e2e/integrations-add.e2e.ts`
**Done when:** Integrations offers Open Filament Database, it can be added with its address filled in and tested, and the adapter turns OFD's file into the catalog format, all with passing tests
**Commit:** `feat(integrations): the Open Filament Database integration`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · a unit test for `sourceTaken` (the generic once-per-server rule), the `URL` constant in `convert.ts` renamed so it no longer hides the global, the wiki page's last newline


### Step 21b - The Open Filament Database copy shipped with the app, refreshed at every release
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 21
**Read first:** `packages/adapters/ofd/src/index.ts` and `convert.ts` (Step 21) · `.claude/skills/release/SKILL.md` steps 2 to 6 · `CONTRIBUTING.md` "Releases" · `packaging/build.mjs` lines 155-225 (what an installer keeps) · `biome.json`
**Copy from:** `scripts/release-notes.mjs` (a root script run with node) · `packages/adapters/ofd/src/index.ts`, `filamentCatalog.fetch` (the download to reuse)
**Scope:**
1. New `packages/adapters/ofd/scripts/update.ts`, root script `"filaments:update": "pnpm --filter @3d-maker-suite/server exec tsx ../../packages/adapters/ofd/scripts/update.ts"` (the server package has tsx; check the path works from there, else give the package its own `tsx` devDependency from the lockfile's version). It downloads through the adapter's `filamentCatalog.fetch()` with the default address and writes `packages/adapters/ofd/bundle/ofd-filaments.json`:
   - the header fields first, then `"brands": [` and `"colors": [` with **one entry per line**, so a release's diff shows only what changed (write it with a small writer, not `JSON.stringify(x, null, 2)`, which would put each value on its own line);
   - a pure `keepOrReplace(current: FilamentCatalog | null, next: FilamentCatalog | null): "replace" | "keep"` decides: `keep` when `next` is null (download failed), fails `filamentCatalogSchema`, or has fewer than 90 % of the current file's colors; else `replace`. On `keep` it prints a warning with the reason and exits 0, so a release goes on with the file it has. On `replace` it prints the old and new OFD versions and color counts.
2. Run it once and commit the file (about 1.6 MB). It holds `license`, `notice` and `attribution`: the MIT notice travels with the data, as OFD's licence asks.
3. `packages/adapters/ofd/src/index.ts`: `bundledCatalog()` reads that file once (`readFileSync(new URL("../bundle/ofd-filaments.json", import.meta.url))`), parses it with `filamentCatalogSchema` and keeps it in memory; missing or invalid → null and a warning, never a crash.
4. `biome.json`: `"!packages/adapters/ofd/bundle"` in `files.includes` (no lint or format of the data).
5. Shipping: the installers keep every committed file under `packages/` (`packaging/build.mjs` prunes only the connector's adapters and dev files) and the Docker image copies the tree (`COPY . .`; `.dockerignore` names no `bundle` folder). Check both by reading; change nothing unless one would drop `packages/adapters/ofd/bundle/`. Never put the file in a folder named `data`: `.gitignore` and `.dockerignore` skip those.
6. `.claude/skills/release/SKILL.md`: a new item between 2 and 3, "**Filament data.** `pnpm filaments:update`. It refreshes `packages/adapters/ofd/bundle/ofd-filaments.json` from the Open Filament Database; if it says it kept the file, go on. The file goes into the release commit." Step 4 (CHANGELOG): "name the OFD version of the bundled copy (`version` at the top of that file): `Filament data: Open Filament Database <version>.`". Step 6: the commit includes the file. `CONTRIBUTING.md` "Releases": the same item, before the checks.
**i18n:** none
**Tests:** new `packages/adapters/ofd/src/bundle.test.ts`: `keepOrReplace` (null next, an invalid next, 89 % of the colors → keep; 95 % and more → replace; no current → replace); `bundledCatalog()` returns a catalog that passes the schema, has more than 1,000 colors and a brand named Bambu Lab (a sanity check of the shipped file; the tests of later steps use their own small fixtures, never this file)
**Docs:** `README.md` "License": "Filament data from the [Open Filament Database](https://openfilamentdatabase.org) (MIT, © SimplyPrint ApS and the Open Filament Database contributors), shipped in `packages/adapters/ofd/bundle`." · `wiki/Open-Filament-Database.md`: the app ships a copy of OFD, refreshed at every release, so codes are found without internet; with internet the integration gets newer ones (Step 22) · `CONTRIBUTING.md` and the release skill as above · screenshots: no
**Checks:** `pnpm check:changed --step 21b` and `pnpm filaments:update` twice (the second prints the same version and replaces nothing that changes)
**Done when:** the repo holds the OFD copy with its licence notice, `pnpm filaments:update` refreshes it safely, the release checklist runs it, and the adapter reads it without internet
**Commit:** `feat(integrations): ship a copy of the Open Filament Database, refreshed at every release`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the "kept" warning showed the wrong percentage (toFixed(0) of a ratio); now rounds ratio × 100


### Step 22 - The server keeps the filament database's latest copy, and checks for a newer one
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 21b
**Read first:** `apps/server/src/integrations/avatar.ts` (a per-integration file in the data folder, dropped with the integration) · `apps/server/src/integrations/sync.ts` lines 249-300 (`createSyncer`, `rowOf`, `instanceFor`) and 1422-1452 (what it returns) · `apps/server/src/routes/integrations.ts` lines 95-115 (the delete that calls `dropAvatar`) · `apps/server/src/updates/updates.ts` lines 160-200 (an outgoing check with a timeout)
**Copy from:** `avatar.ts` (`fileOf`, `dropAvatar`) · `apps/server/src/routes/clients.ts` (a small routes file)
**Scope:**
1. `sync.ts`: the returned object gets `instanceOf: (id: string, signal: AbortSignal) => instanceFor(rowOf(id), signal)` (a disabled integration throws as it does for a sync).
2. New `apps/server/src/integrations/filamentCopy.ts`, `createFilamentCopies(dataDir, adapters, syncer, log)`, brand-agnostic (it talks to any adapter with `bundledCatalog` or an instance with `filamentCatalog`, never to OFD by name):
   - Files per integration in `<dataDir>/filament-catalogs/`: `<id>.json.gz` (the downloaded catalog, gzipped JSON) and `<id>.state.json` (`{ version: string | null, checkedAt: string | null }`).
   - `current(id)`: the newer of the adapter's `bundledCatalog()` and the downloaded copy, by `version` compared with `localeCompare(…, undefined, { numeric: true })`; kept in memory until either changes. After an app update the shipped copy can be the newer: it wins, and the old download stays until the next refresh replaces it.
   - `status(id)`: `{ version, from: "bundled" | "downloaded", checkedAt, colors }`.
   - `refresh(id)`: asks `instanceOf(id, AbortSignal.timeout(5_000)).filamentCatalog.version()`; if newer than `current(id)`, `fetch()` with a 60 s signal, validates it with `filamentCatalogSchema`, writes the `.json.gz` (to a `.tmp` first, then rename), and records `checkedAt`. At most one refresh per integration at a time: a second call while one runs gets the same promise. Any failure (offline, timeout, bad file) logs a warning with the code, keeps the current copy and returns `{ changed: false, error: code }`; it never throws.
   - `refreshIfDue(id)`: `refresh` only when `checkedAt` is more than 24 h ago or missing; else `{ changed: false }` at once. For the scan's lookup (Step 23).
   - `drop(id)`: removes both files and the memory copy.
3. `apps/server/src/app.ts`: create it once beside the syncer and pass it to the routes that need it (this step's, and later the sync of Step 22c and the lookup of Step 23). `routes/integrations.ts`: deleting an integration calls `drop(id)` beside `dropAvatar`.
4. New `apps/server/src/routes/filamentDatabases.ts` at `/api/catalog/filament-databases`: `GET /` the integrations whose adapter has `bundledCatalog` or a `filamentCatalog` instance, each `{ integrationId, ...status }`; `POST /:id/refresh` runs `refresh` and answers the new status (409 `integration_disabled` as a sync). Core: `filamentDatabaseStatusSchema` in `packages/core/src/schemas/integrations.ts`.
5. Rights, `apps/server/src/lib/auth.ts`: `[p("catalog/filament-databases"), "R", either(at("catalog", "read"), at("filament", "read"))]` and `"W", at("catalog", "manage")`, before any broader `catalog` rule.
**i18n:** none (Step 22d shows the status)
**Tests:** new `apps/server/src/filamentCopy.test.ts` with a test adapter (as `mockAdapter` in `packages/adapters/mock`, inline in the test) whose `bundledCatalog()` returns version `2026.12.20` and whose instance's `filamentCatalog` is faked: newer online (`2026.12.21`) → downloaded, `status.from` "downloaded", a new store over the same folder reads it back; equal → no `fetch`; `version()` throws → `{ changed: false, error }` and still the bundled copy; a `fetch()` that returns an invalid file → kept; two `refresh` calls at once → one `fetch`; `refreshIfDue` twice → one `version()`; shipped copy newer than the download → the shipped one; `drop` removes the files · `apps/server/src/filamentCatalog.test.ts` (Step 20): `GET /api/catalog/filament-databases` with a Viewer, `POST …/refresh` 403 for an Editor
**Docs:** `docs/architecture.md`: the copy, where it lives, when it is refreshed, and that only the public file is downloaded · `wiki/Open-Filament-Database.md`: the app checks for a newer OFD at most once a day when a scan misses, and when the colors line syncs (Step 22c); offline it keeps using its copy · screenshots: no
**Checks:** `pnpm check:changed --step 22`
**Done when:** each filament database integration has a current copy (the shipped one or a newer download) kept in the data folder, refreshed safely one at a time, and listed by the new route
**Commit:** `feat(integrations): keep the filament database's latest copy`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `refresh` records `checkedAt` when the online version is not newer, so `refreshIfDue` waits a day (test added)

### Step 22b - Filament names and colors become sync and import types
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 20b
**Read first:** `packages/core/src/schemas/enums.ts` lines 120-150 (`SYNC_TYPES`, `isCatalogType`) · `packages/core/src/schemas/import.ts` lines 15-55 (`IMPORT_ENTITIES`, `REVIEWED_TYPES`) and 640-670 (`filamentBrands`, `filamentMaterials` columns) · `apps/server/src/import/catalog.ts` lines 430-500 (the two filament handlers) · `apps/server/src/import/filamentPresets.ts` lines 20-190 (a handler whose rows name a brand and a material) · `packages/core/src/schemas/integrations.ts` lines 515-540 (`WEEKLY`, `defaultPolicy`)
**Copy from:** `filamentPresets.ts`, `filamentPresetImport` (targets, `matchRowsOn("brand", "material", "name")`, archived, refs, check, create, update) · `catalog.ts`, the `filamentMaterials` handler (`deletedKey`, `onConflictDoNothing`)
**Scope:**
1. Core: `SYNC_TYPES` gets `"filamentNames"` and `"filamentColors"` right after `"filamentMaterials"` (so `CAPABILITIES`, `isCatalogType` and the catalog rights take them); `IMPORT_ENTITIES` and `REVIEWED_TYPES` get both; `IMPORT_ERRORS` gets `"invalid_code"`; `WEEKLY` gets both (their default policy is the brands' and materials').
2. `IMPORT_COLUMNS`: `filamentNames`: `brand` (ref `filamentBrands`), `material` (ref `filamentMaterials`, required), `name` (text, required). `filamentColors`: `brand` (ref), `material` (ref, required), `name` (text, required: the filament name), `colorName` (text, required), `colorHex` (color), `barcodes` (text: codes separated by commas), `articles` (text: filament codes separated by commas). A sync row may also carry `sizes` (not a column): `[gtin14 | null, article | null, grams | null, 0 | 1][]`, as Step 19's format has them.
3. New `apps/server/src/import/filamentColors.ts` with `filamentNameImport` and `filamentColorImport`, registered where `filamentPresetImport` is:
   - names: targets with brand, material and name texts; `match: matchRowsOn("brand", "material", "name")`; brand and material found by name ignoring case or created (`filamentBrandIdFor`, `filamentMaterialIdFor`), as presets do; `deletedKey` = `brand|material|name` lower-cased.
   - colors: `match: matchRowsOn("brand", "material", "name", "colorName")`; create finds its filament name by brand, material and name ignoring case and creates it (with its brand and material) when missing; `deletedKey` = `brand|material|name|colorName` lower-cased.
   - codes: on create and on update, every code of `barcodes` (through `parseCode`, kind `gtin`; `other` or `invalid` → the row's `invalid_code` error on `barcodes` in `check`), `articles` (`articleKey`) and `sizes` (gtin and article, with their grams and refill) that the color doesn't have yet is added. A code is never removed by an import or a sync: codes you added by hand stay.
   - targets' `barcodes` and `articles` list the color's codes as Step 20b shows them (a 14-digit gtin starting with 0 without that 0), so an export re-imports as identical.
4. `apps/web/src/pages/filament/Catalog.tsx`: the two `Section`s of Step 20b get `sync="filamentNames"` and `sync="filamentColors"`; `apps/web/src/pages/catalog/CatalogPage.tsx` `CATALOG_SYNC_TYPES` gets both after `filamentMaterials`; `apps/web/src/pages/settings/CatalogSources.tsx` `LINES` gets both after `filamentMaterials` (keep `SYSTEM` = what a slicer shares: a slicer never offers these two, and `switchedOn` hides lines a source lacks; check `LINES.slice(0, 7)` still means the slicer's seven and fix the slice if the insert moves them).
5. Import | Export lists the two entities by itself from `IMPORT_ENTITIES`; check the page's order puts them after Filament materials and that their template downloads.
**i18n:** `integrations:capabilities.filamentNames` "Filament names" · `integrations:capabilities.filamentColors` "Filament colors" (with their codes) · `import:entities.filamentNames` "Filament names" · `import:entities.filamentColors` "Filament colors" (use the key path of `import.json` line 41) · `import:filamentNames.columns.{brand,material,name}` "Brand", "Material", "Name" · `import:filamentColors.columns.{brand,material,name,colorName,colorHex,barcodes,articles}` "Brand", "Material", "Filament name", "Color name", "Color", "Barcodes", "Filament codes" · the "added when imported" message beside `import.json` line 217 if names need one · `alerts` "View filament names" / "View filament colors" beside line 49 · `import:errors.invalid_code` "Not a valid code: check the digits"
**Tests:** new `apps/server/src/importFilamentColors.test.ts` (set up like `apps/server/src/import.test.ts`): import a file of two colors of one new name with barcodes and articles → brand, material, name, colors and codes created; the same file again → identical, nothing changes; a row with barcode `6977252427501` → `invalid_code`; a code added by hand stays after a re-import without it; export then import → identical; a `Stored` with `sizes` writes grams and refill · core: `import.test.ts` still passes with the new entities
**Docs:** `wiki/Import-and-Export.md`: the two new types and their columns (barcodes and filament codes separated by commas) · `wiki/Catalog.md`: names and colors can come from a file or a source · screenshots: no
**Checks:** `pnpm check:changed --step 22b --e2e e2e/filament-catalog.e2e.ts e2e/catalog.e2e.ts`
**Done when:** filament names and colors, with their codes, import from a file, export and re-import as identical, and are sync types a source can offer
**Commit:** `feat(catalog): filament names and colors as import and sync types`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · a `canon` for the color codes (sorted, shown form, plus the color's own) so equivalent cells and a missing hand-added code are no change, one test for it; sizes' gtins through `parseCode`; capability label "Filament colors"; stale wiki line on Catalog Import/Export buttons; Step 22c's color rows carry `barcodes` and `articles` cells


### Step 22c - Sync brands, materials, filament names and colors from the Open Filament Database, with Choose brands and the brands' logos
**Status:** verified
**Local builder:** none (the sync engine, ~1,450 lines, can't be pinned to one pattern) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** Step 22, Step 22b
**Read first:** `apps/server/src/integrations/sync.ts` (`run`, `offered` at line ~1204, `importBrands` at ~1283) · `apps/server/src/integrations/sourceRows.ts` lines 50-110 (`libraryRows`: what a slicer offers for a catalog type) · `apps/server/src/routes/import.ts` lines 240-280 (the Choose brands list and pick) · `packages/core/src/schemas/integrations.ts` `defaultPolicy` · `apps/server/src/integrations/avatar.ts` (a guarded image download) · `apps/server/src/routes/catalog.ts` `image` (where a brand's logo file lives)
**Copy from:** `libraryRows` (rows a source offers per catalog type) · `importBrands` (a pick that only adds, after one backup) · `avatar.ts` `avatar` (https only, type and size checked, timeout)
**Scope:**
1. `packages/adapters/ofd/src/index.ts`: `capabilities: ["filamentBrands", "filamentMaterials", "filamentNames", "filamentColors"]`.
2. New `apps/server/src/integrations/catalogRows.ts`, `filamentCatalogRows(db, catalog, type, opts: { brands?: Set<string> })`: the rows a filament database offers per type, from `copies.current(id)` (Step 22), brand-agnostic:
   - `filamentBrands`: `{ name }` per brand (plus `url` only if the format ever gets one: not now);
   - `filamentMaterials`: `{ name }` per distinct material after `materialFor(color, <the Catalog's material names>)` (Step 19), so OFD "PA6" + "PA6-CF" lands on your "PA6-CF";
   - `filamentNames`: `{ brand, material, name }`, material mapped the same way;
   - `filamentColors`: `{ brand, material, name, colorName, colorHex, barcodes, articles, sizes }`, `barcodes` and `articles` being the sizes' gtins and articles as comma-separated cells: the review diffs only columns, so a row with `sizes` alone is "identical" and a new code on a color you have would never be written (Step 22b's `canon` adds the color's own codes to the cells, so only a really new code is a change);
   - `opts.brands` (lower-case names) keeps only those brands' rows, materials included (only the materials their colors use).
3. `sync.ts`, `offered`: for those four types, when the integration's adapter has `bundledCatalog` or its instance has `filamentCatalog`, the rows come from `filamentCatalogRows`, not `libraryOf`. A run of any of the four first calls `copies.refresh(id)` (a sync is when the copy is renewed; offline it goes on with the copy it has, and the run doesn't fail). **Scope** `imported` (only what I have) keeps rows of brands you already have, which is the default for a filament database's four lines: `defaultPolicy` gets an optional second argument (the adapter) and answers `scope: "imported"` for an adapter with `bundledCatalog`; check every caller of `defaultPolicy` that creates a policy passes it. With scope `all` a run offers all 192 brands and ~16,700 colors: allowed, never the default.
4. Choose brands for a filament database: `GET /api/import/catalog/:id` answers `brands: []` for a source without the `brands` capability, and `filamentBrands` from the copy with `have`; `importBrands` gets two more types, `["filamentNames", filament, "brand"]` and `["filamentColors", filament, "brand"]`, and for a filament database asks `offered` with `{ brands: filament }` for materials (instead of taking them all). Order in the loop: brands, materials, names, colors (a color needs its name, Step 22b creates it otherwise).
5. Logos: after a `filamentBrands` run of a filament database writes its rows, each brand of the run whose Catalog row has no `logoPath` and whose catalog entry has a logo URL gets it: `https://` only, content type `image/png`, `image/jpeg` or `image/webp` (never SVG: it is served from the app's own origin and could carry script), at most 1 MB, 15 s; saved to `<dataDir>/filament-brands/<brandId>.<ext>` with `logoPath` set, as the brand form's upload does. A logo you uploaded or removed by hand is never replaced (removed: keep a `logo: none` mark in the brand's `import_snapshots` values, so the next run doesn't fetch it again). A failed download is a warning, never a failed run.
6. Rights stay as they are: the lines and Choose brands need `catalog` manage (`isCatalogType`).
**i18n:** none (Step 22d shows the card)
**Tests:** new `apps/server/src/ofdSync.test.ts` with a test adapter whose `bundledCatalog()` is a literal of two brands (Bambu Lab: PLA Matte Plum `#950051` with article `11204`, PA6 / PA6-CF Black; Other Brand: PLA Basic White) and a Catalog holding brand "Bambu Lab" and material "PA6-CF": a `filamentColors` run with the default scope adds only Bambu Lab's names and colors, with codes, and the PA6-CF color under material "PA6-CF"; a second run → nothing new; a color name you changed is kept (keepEdits); a deleted color doesn't come back; Choose brands "Other Brand" → its brand, material PLA, name and color; logos: a faked PNG is saved and set, a brand with its own logo keeps it, an SVG URL is skipped, a 404 leaves the run `ok`; the copy's `refresh` runs once per run and a failing one doesn't fail the run
**Docs:** `wiki/Open-Filament-Database.md` "What it adds": the four lines, the default "only brands you have", Choose brands to add others, logos for brands without one, how materials are matched (examples PA6-CF, TPU for AMS), your edits are kept · `wiki/Sources-and-Sync.md`: a filament database is a source of the Catalog · `docs/adr/0021-sources-and-data-types.md`: amendment "a source can be a database with no account (OFD, ADR-0029): kind `host`, its Catalog lines on Catalog settings → Sources (6.8.0 Step 22c)" · `docs/architecture.md`: the rows' path from the copy to the Catalog · screenshots: no
**Checks:** `pnpm check:changed --step 22c`, then `pnpm vitest run apps/server/src/sync` (every sync test: the engine changed)
**Done when:** an OFD integration syncs the four lines into the Catalog for the brands you have, Choose brands adds others, brands get OFD's logos, and slicer sources sync exactly as before
**Commit:** `feat(integrations): sync filament brands, materials, names and colors from the Open Filament Database`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the wiki named the scope "Only already imported" (the UI says "Only what I already have"); a BOM removed from ofdSync.test.ts


### Step 22d - Catalog settings → Sources: the Open Filament Database card
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 14, Step 22c
**Read first:** `apps/web/src/pages/settings/CatalogSources.tsx` lines 40-320 (`CatalogSources`, `ServerSlicer`, `AccountPresets`, `Brands`) · `apps/web/src/pages/settings/ChooseBrands.tsx` (two checklists, printer and filament) · `apps/web/src/pages/settings/Sources.tsx` (`SourceBlock`, `PolicyLines`, `AccountBlock`) · `e2e/sources.e2e.ts`
**Copy from:** `CatalogSources.tsx`, `AccountPresets` (a source's own card with its lines) and `Brands` (Choose brands for who manages the catalog)
**Scope:**
1. `apps/web/src/lib/catalog.ts`: `useFilamentDatabases()` (`GET /api/catalog/filament-databases`, Step 22) and `useRefreshFilamentDatabase(id)` (`POST …/:id/refresh`, invalidates it).
2. `CatalogSources.tsx`: a new `FilamentDatabaseBlock` per entry, after the accounts: `SourceBlock` titled with the adapter's name (`useAdapterName`), linking to Integrations (`integrations.manage`, as the server block does); under the title the copy's state ("Version 2026.12.21, shipped with the app" or "…, downloaded on {{date}}", `formatDate`) and, with `catalog` manage, **Check for a newer version** (`Button`, `busy`), which shows "You have the latest version" or the new version after it runs, and an error line when offline; then Choose brands (`ChooseBrands`), then `PolicyLines` with `filamentBrands`, `filamentMaterials`, `filamentNames`, `filamentColors` (`how={false}`, as the slicer lines), then the credit "Filament data from [Open Filament Database](https://openfilamentdatabase.org)" (`textLink`, new tab).
3. `ChooseBrands.tsx`: when the list's `brands` is empty (a source without printer brands), show only the filament checklist and its summary; `onlyHave` sets `scope: "imported"` on the source's own catalog lines (its `policies` of catalog types), not only on `SLICER_ZIP_TYPES`.
4. The empty state ("no sources yet") counts filament databases too.
5. A hint on the colors line, where the card has room for one: with "Everything" (scope all) a sync adds every brand and color of the database (about 16,700 colors).
**i18n:** `settings:sources.filamentDb.shipped` "Version {{version}}, shipped with the app" · `settings:sources.filamentDb.downloaded` "Version {{version}}, downloaded on {{date}}" · `settings:sources.filamentDb.check` "Check for a newer version" · `settings:sources.filamentDb.latest` "You have the latest version." · `settings:sources.filamentDb.updated` "Updated to version {{version}}." · `settings:sources.filamentDb.offline` "Couldn't reach the database. The app keeps using its copy." · `settings:sources.filamentDb.credit` "Filament data from <0>Open Filament Database</0>" (a `Trans` link) · `settings:sources.filamentDb.allHint` "Everything adds every brand and color of the database, about 16,700 colors. Only what I have keeps your Catalog to your brands."
**Tests:** e2e `e2e/sources.e2e.ts`: add the OFD integration through the API with its address set to a local stub that serves a small fixture (the e2e servers never call the real API: start a `node:http` server in the test as `e2e/smtpSink.ts` does, serving `/api/v1/index.json` with version `9999.01.01` and `/json/all.json.gz` gzipped from a fixture of two brands), open Catalog settings → Sources: the card, the shipped version, **Check for a newer version** → `Updated to version 9999.01.01`, Choose brands shows only filament brands, pick one → its colors appear on Catalog → Filament; at 390 px no sideways scroll
**Docs:** `wiki/Catalog-Settings.md` Sources: the Open Filament Database card (version, Check for a newer version, Choose brands, its four lines, the credit) · `wiki/Open-Filament-Database.md`: where to find its lines · screenshots: `pnpm screenshots` if `wiki-catalog-settings*.png` shows Sources · other docs: none
**Checks:** `pnpm check:changed --step 22d --e2e e2e/sources.e2e.ts e2e/catalog-row.e2e.ts` (`catalog-row` fails on a PC without OrcaSlicer installed; it must pass in CI)
**Done when:** Catalog settings → Sources shows the OFD card with its version, the check for a newer one, Choose brands and its four lines, and credits OFD with a link
**Commit:** `feat(catalog): the Open Filament Database card on Catalog sources`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 22e - The Open Filament Database's OrcaSlicer presets, imported as they are
**Status:** verified
**Local builder:** none (the user preset route of an account, ADR-0019, applied to a new kind of source) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 22d
**Read first:** `packages/core/src/integrations/index.ts` (`UserPresetSource`, `UserPresetEntry`) · `apps/server/src/integrations/cloudPresets.ts` (`fetchCloudPresets`, `placeCloudPresets`: how an account's user presets are copied and routed to a slicer library) · how Bambu Cloud implements `userPresets` in `packages/adapters/bambu/src/cloud.ts` · `packages/3mf/src` (how yauzl reads a zip) · `CatalogSources.tsx` `AccountPresets`
**Copy from:** Bambu Cloud's `userPresets` (a source whose presets belong to a slicer library) · `packages/3mf` (yauzl reading entries of a zip in memory)
**Scope:**
1. Facts (checked 2026-12-22): `https://api.openfilamentdatabase.org/orcaslicer/index.json` has `version`, `profile_count` (2,229), `name_suffix` " (OFD)" and `bundles[]` (`brand_slug`, `path`); `orcaslicer/bundles/all.zip` (1.5 MB) holds every preset as `<Brand> <Name> (OFD).json`, an OrcaSlicer user filament preset (`"from": "User"`, `"inherits": "Generic PLA @System"` and the like, `filament_vendor`, `filament_type`, temperatures, density). They work in OrcaSlicer only: Bambu Studio has no `… @System` parents. The user decided: import them into the OrcaSlicer library as they are, no conversion.
2. `packages/adapters/ofd`: `yauzl` as a dependency (the workspace already uses it in `packages/3mf`; the commit says so). The instance gets `userPresets = { library: "orca-slicer", list, get }`: `list()` downloads `all.zip` once per run (60 s) and keeps it in memory for `get`; one entry per `.json`, `{ id: <file name>, kind: "filament", name: json.name, updatedAt: <orcaslicer index version>, brand: json.filament_vendor[0] }`; `get(id)` returns that json unchanged. A failed download throws (the list must never come back short: what's missing counts as removed). `capabilities` gets `"userFilamentPresets"`.
3. Core: `UserPresetEntry` gets `brand?: string` ("the filament's brand, when the source knows it: a scope of `imported` keeps your brands' presets").
4. Server: where `fetchCloudPresets` takes `source.list()`, a policy with scope `imported` keeps only entries whose `brand` is a Catalog filament brand (ignoring case); entries without `brand` are kept (Bambu Cloud's, unchanged). A filament database's `userFilamentPresets` line defaults to scope `imported` and mode `manual` (`accountMode` already makes user preset lines manual), through the `defaultPolicy` change of Step 22c.
5. Web: the OFD card (Step 22d) shows the **Filament user presets** line under an **OrcaSlicer** group, as `AccountPresets` does for an account, with the hint "OrcaSlicer presets made from the database's temperatures and density. They need OrcaSlicer: Bambu Studio can't use them." Without OrcaSlicer's system presets on the server or the hub's slicer, the imported presets wait for a person as any user preset with an unreadable parent does (ADR-0019): no new handling.
**i18n:** `settings:sources.filamentDb.presetsHint` "OrcaSlicer presets made from the database's temperatures and density. They need OrcaSlicer: Bambu Studio can't use them."
**Tests:** `packages/adapters/ofd/src/index.test.ts`: a zip built in the test (two preset files of two brands) served by the faked fetch → `list()` entries with brand, `get` returns the file as it is, a failed download throws · server: `apps/server/src/ofdSync.test.ts` (Step 22c): a `userFilamentPresets` run with scope `imported` and Catalog brand "3DEA" places only 3DEA's preset in the OrcaSlicer route; scope `all` places both; Bambu Cloud's preset tests still pass (`pnpm vitest run apps/server/src/cloudPresets` or the file that covers it)
**Docs:** `wiki/Open-Filament-Database.md`: the presets line, OrcaSlicer only, what they set and that flow, retraction and pressure advance come from OrcaSlicer's generic preset (OFD's own words), only your brands by default · `wiki/Presets.md`: OFD as a source of OrcaSlicer user filament presets · screenshots: no
**Checks:** `pnpm check:changed --step 22e`
**Done when:** the OFD card offers OrcaSlicer filament presets, a sync imports those of your brands into the OrcaSlicer library unchanged, and Bambu Cloud's user presets work as before
**Commit:** `feat(integrations): import the Open Filament Database's OrcaSlicer presets`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 23 - Look a code up: the Catalog first, then the filament database
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 22c
**Read first:** `packages/core/src/services/filamentCodes.ts` and `filamentCatalog.ts` (Step 19) · `apps/server/src/integrations/filamentCopy.ts` (Step 22: `current`, `refreshIfDue`) · `apps/server/src/routes/filamentCodes.ts` (Step 20) · `apps/server/src/routes/filament.ts` (routes under `/api/filament`, rights `filament` read / write)
**Copy from:** `apps/server/src/routes/clients.ts` (a routes file) · `filamentCodes.ts` (Step 20, codes queried by kind and code)
**Scope:**
1. Core, `packages/core/src/schemas/filament.ts`: `scanLookupQuerySchema` = `{ code?: string, format?: string, brand?: string, article?: string }` (a code, or a brand and a filament code) and `scanLookupSchema`:
   - `parsed`: `ParsedCode` (Step 19), or `{ kind: "article", code }` for a brand + filament code;
   - `catalog`: `{ colorId, brandId, brand, materialId, material, name, colorName, colorHex, grams, refill }[]`: Catalog colors holding the code;
   - `database`: `{ integrationId, brand, brandId: string | null, material, materialId: string | null, name, colorName, colorHex, grams, refill, colorId: string | null, slugs: { brand, material, name, color }, codes: { gtin: string[], articles: string[] } }[]`: hits in a filament database copy; `brandId` / `materialId` are the Catalog's when it has them (brand by name ignoring case, material through `materialFor`), `colorId` when the Catalog already has that brand + name + color without this code;
   - `hasDatabase: boolean` (an enabled filament database integration exists), `checkedOnline: boolean` (this lookup asked for a newer version).
2. New `apps/server/src/lib/scanLookup.ts`, `lookup(db, copies, adapters, q)`, in this order, stopping at the first that finds something:
   1. **Catalog codes**: `filament_codes` of that kind and code (for an `article`: of colors of that brand), active colors only.
   2. **Filament database copies** of enabled integrations (`copies.current(id)`): `findByCode` / `findByArticle`.
   3. **A newer copy**: nothing yet and a database exists → `copies.refreshIfDue(id)` (at most once a day; offline answers at once with nothing), then 2 again; `checkedOnline: true` when it asked.
   4. Nothing: empty lists. Never an error: an `invalid` code answers `parsed.kind: "invalid"` and empty lists.
   The code is only compared on this server; nothing about it is sent anywhere (ADR-0029).
3. `GET /api/filament/scan/database-colors?brand=&name=`: from the first enabled database copy, the brand names when `brand` is absent, `colorsOf(brand)` (the names, when `name` is absent) or `colorsOf(brand, name)`, with the same `brandId` / `materialId` / `colorId` resolution, for picking a color from the database by hand (Step 24b). Empty when there is no database.
4. New `apps/server/src/routes/filamentScan.ts` registered at `/api/filament/scan` (rights: the `filament` rules, read for both GETs): `GET /lookup` and the route of item 3.
**i18n:** none
**Tests:** new `apps/server/src/scanLookup.test.ts` (a test adapter with a `bundledCatalog()` literal as in Step 22c, and a faked newer version): a code on a Catalog color → `catalog` only, the database not read; `6977252427500` not in the Catalog nor the copy → empty, `checkedOnline: true`, and a second lookup the same day doesn't ask again; the newer copy holds it → found after the refresh; Bambu Lab + `11204` → Plum `#950051` from the database with `brandId` set when the Catalog has Bambu Lab and `materialId` of "PLA"; a code on two colors → two hits; a disabled integration is not read and `hasDatabase` is false; offline refresh (version throws) → empty, no error; `invalid` code → empty; text code `A01-R3-1.75-1000-SPLFREE` saved by hand on a color (kind `other`) → found in the Catalog; rights: a Viewer with filament read can look up
**Docs:** `docs/architecture.md`: the lookup order and the routes · screenshots: no
**Checks:** `pnpm check:changed --step 23`
**Done when:** the server finds a code in the Catalog, then in the filament database (checking once a day for a newer copy), never sends the code anywhere, and answers several matches as a list
**Commit:** `feat(filament): look up a filament code in the Catalog and the filament database`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `checkedOnline` is true for an offline try too (it asked), `database-colors` reads the material names once, tests: exact Catalog ids in the Bambu Lab case, `checkedOnline` offline, and a new brand + article code found in the Catalog for that brand only


### Step 23b - Save several spools at once (the scan list's save)
**Status:** verified
**Local builder:** none (rights: what filament write may add to the Catalog) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 23
**Read first:** `apps/server/src/lib/spools.ts` (`createSpool`: number, opening ledger entry, its own transaction) · `apps/server/src/routes/filament.ts` lines 210-235 (`POST /spools`, `checkFilament`, `assertNumberFree`) · `apps/server/src/import/filamentColors.ts` (Step 22b: creating a name and color with codes) · `apps/server/src/lib/auth.ts` (`hasLevel`) · `packages/core/src/services/spoolImportMatch.ts` (why identical spools from a sync aren't matched by themselves)
**Copy from:** `POST /spools` in `filament.ts` (defaults, `createSpool`) · `filamentColorImport.create` (Step 22b) for a color from the database
**Scope:**
1. Core: `spoolBatchSchema` = `{ purchasedAt?: date, pricePaid?: money (per spool), location?: string, lines: Line[] (1 to 100) }`, a line = `{ quantity: 1..50, code?: { kind: "gtin" | "article" | "other", code: string }, source: { colorId } | { database: { integrationId, brand, material, name, colorName } } | { manual: { brandId?: string | null, brandName?: string, materialId?: string, materialName?: string, name: string, colorName: string, colorHex: string } } | { none: true }, spool: { brandId?: string | null, materialId?: string, name?: string | null, colorName?: string | null, colorHex?: string, initialGrams?: number | null }, saveToCatalog?: boolean }`, and `spoolBatchResultSchema` = `{ spools: Spool[], colorsCreated: number, codesAdded: number }`.
2. `POST /api/filament/spools/batch` (route rule: `filament` write), **one transaction for everything** (`db.transaction`, with `createSpool(tx, …)` inside: its own transaction nests as a savepoint): for each line, in order,
   - resolve the color: `colorId` must exist (400 `invalid_reference`); `database` takes that color from the integration's copy (by brand, name, color name) and creates its brand, material, name and color with all its codes as a sync would (Step 22b's handler): allowed with `filament` write; `manual` creates a brand, material, name or color that doesn't exist yet **only with `catalog` manage** (403 `catalog_manage_needed` otherwise, the whole batch refused), and uses existing ones by id with `filament` write; `none` makes spools from the line's `spool` fields alone (brand and material must exist; no color, no code saved: for a user who can't add to the Catalog);
   - add `code` to that color when it doesn't have it (`filament` write is enough; `parseCode` / `articleKey` again; `invalid` → 400 `invalid_code`);
   - `saveToCatalog` with changed `spool` fields (name, color name, hex) writes them onto the Catalog color too, only with `catalog` manage (ignored otherwise; the result says how many were saved);
   - create `quantity` spools through `createSpool` with the line's `spool` fields over the color's values, `colorId` set, `initialGrams` default 1000 (null keeps "weight not known"), `remainingGrams` = `initialGrams`, and the batch's `purchasedAt`, `pricePaid` and `location`; each gets the next number and its opening weight entry.
   Any error rolls everything back: no spool, color or code is left from a failed batch.
3. `apps/server/src/lib/auth.ts`: the route is under `p("filament")` W (filament write); the `catalog` manage checks are in the route (`hasLevel(req.user.permissions, "catalog", "manage")`), with a comment why.
**i18n:** none
**Tests:** new `apps/server/src/spoolBatch.test.ts`: two lines (3 × a Catalog color, 2 × a database color) → 5 spools with consecutive numbers, opening entries of 1000 g, `colorId`s, purchase date, price and location, and the database color created with its codes; a scanned code not on the color yet is added; a line with an unknown `colorId` after a good one → 400 and nothing saved (count spools, colors and codes before and after); an Editor (filament write, catalog write): a database line passes, a `manual` line with a new brand → 403 and nothing saved, a `manual` line with existing brand/material and a new color → 403, adding a code to an existing color passes, `saveToCatalog` is ignored; an Admin creates a manual color; `initialGrams: null` → no ledger entry
**Docs:** `docs/architecture.md`: the batch route and its all-or-nothing rule · screenshots: no
**Checks:** `pnpm check:changed --step 23b`
**Done when:** one request saves every spool of a scan list in one transaction with numbers and opening weights, adds codes with filament write, creates catalog rows by hand only with catalog manage, and saves nothing when any line fails
**Commit:** `feat(filament): save several spools at once`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `saveToCatalog` now keeps the name and color name of a database color (imported, or reached by a `database` line), as the Catalog's `name_locked` rule; a test for it; architecture line


### Step 24 - Scan codes to add spools: type a code, a list with quantities, save them all
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 12, Step 20c, Step 23b
**Read first:** `apps/web/src/pages/filament/FilamentPage.tsx` lines 74-82 (the Add spool link) · `apps/web/src/router.tsx` lines 492-499 (`/filament/spools/new`) · `apps/web/src/pages/filament/SpoolFormPage.tsx` (field layout, defaults) · `apps/web/src/pages/clients/ClientsPage.tsx` (a `DataTable` in client mode with row actions) · `docs/dev/builder.md` (the save bar, `busy`, hints) · `packages/core/src/wikiRoutes.ts` lines 110-120
**Copy from:** `ClientsPage.tsx` (the list) · `SpoolFormPage.tsx` (the Purchased, Price and Location fields; `SaveBar`) · `apps/web/src/pages/emails/EmailPage.tsx` (a `FormDialog` with its own Save and Cancel, for editing a line)
**Scope:**
1. Route `/filament/spools/scan` (same access as `/filament/spools/new`: filament write; Help link through `wikiRoutes.ts` → `Filament#scan-codes-to-add-spools`). `FilamentPage.tsx`: a **Scan codes** link (`ScanBarcode` icon) beside **Add spool**; `SpoolFormPage` for a new spool: the same link at the top ("Adding several? Scan their codes"), so a phone user who opened Add spool finds it.
2. New `apps/web/src/pages/filament/ScanPage.tsx`: `PageHeader` "Scan codes", then a **Code** field with **Add** (Enter adds; Step 25 puts the camera beside it), then the list, then **For all spools**: Purchased (date), Price per spool, Location, then `SaveBar` straight in the page, whose button reads "Save {{count}} spools" (plural keys) and is off while the list is empty. New `apps/web/src/lib/scan.ts`: `lookupCode(q)` (`GET /api/filament/scan/lookup`) and `useSaveBatch()` (`POST /api/filament/spools/batch`).
3. Adding a code: look it up (the field's button `busy`), then:
   - one hit in the Catalog → a line from that color (`source: { colorId }`); one hit in the database → a line from it (`source: { database }`); the line keeps the code to add (`code`) unless the color already has it;
   - a code already in the list → a confirm dialog "This code is already in the list. Add one more spool?" → Yes adds 1 to that line's quantity; No does nothing;
   - several hits, nothing found, or `invalid` → for this step a message under the field ("Several colors have this code" / "Code not found" / "This barcode's check digit is wrong"); Step 24b makes them choices.
   - `checkedOnline` → the field's busy text says "Checking the online database…" while it waits.
4. The list: a `DataTable` (client mode, the card design of Step 12), one row per line: Filament (title: the color's `ColorChip` of Step 33b, then "{{brand}} · {{name}} · {{color}}"), Quantity (a number field 1-50 in the row), Weight ("1,000 g", and when the box's `grams` differs, a hint "The box says {{grams}}"), and row actions **Edit** (a `FormDialog` with Brand and Material `CatalogSelect`s, Name, Color, Color name, Initial weight, and with `catalog` manage a **Save to the Catalog too** checkbox, on by default, for a Catalog or database color) and **Remove**. Defaults: initial weight 1000 g, whatever the box says (the user's decision).
5. Save: one `POST` with every line (`spool` fields only when changed in Edit), the shared fields, `saveToCatalog`; on success go to `/filament` with a toast "{{count}} spools added" (plurals); on error keep the list and show the error at the save bar. The list is kept in `sessionStorage` (`scan-list`) until saved or cleared, so a phone that reloads the page while the camera app was open (Step 25) loses nothing; a **Clear list** button (with confirm) empties it.
6. Notes on the page (as `hint`s, `docs/design-hints.md`): when an enabled integration has the `spools` capability, "A Bambu Cloud or Spoolman sync may offer these spools again. Link them to these ones in its review."; when a line came from a database, the credit "Filament data from <0>Open Filament Database</0>" under the list.
**i18n:** `filament:scan.title` "Scan codes" · `filament:scan.link` "Scan codes" · `filament:scan.linkHint` "Adding several? Scan their codes" · `filament:scan.code` "Code" · `filament:scan.codeHint` "The barcode on the box, or the filament code printed on the label." · `filament:scan.add` "Add" · `filament:scan.checking` "Checking the online database…" · `filament:scan.again` "This code is already in the list. Add one more spool?" · `filament:scan.several` "Several colors have this code." · `filament:scan.notFound` "Code not found." · `filament:scan.invalid` "This barcode's check digit is wrong." · `filament:scan.filament` "Filament" · `filament:scan.quantity` "Quantity" · `filament:scan.weight` "Weight" · `filament:scan.boxSays` "The box says {{grams}}" · `filament:scan.edit` "Edit" · `filament:scan.remove` "Remove" · `filament:scan.saveToCatalog` "Save to the Catalog too" · `filament:scan.forAll` "For all spools" · `filament:scan.pricePerSpool` "Price per spool" · `filament:scan.save_one` "Save {{count, number}} spool" · `filament:scan.save_other` "Save {{count, number}} spools" · `filament:scan.saved_one` "{{count, number}} spool added" · `filament:scan.saved_other` "{{count, number}} spools added" · `filament:scan.clear` "Clear list" · `filament:scan.clearConfirm` "Remove every line from the list?" · `filament:scan.syncNote` "A Bambu Cloud or Spoolman sync may offer these spools again. Link them to these ones in its review." · `filament:scan.credit` "Filament data from <0>Open Filament Database</0>" · `filament:scan.empty` "Scan or type a code to add a line."
**Tests:** new `e2e/scan.e2e.ts`: seed a Catalog color with barcode `6977252427500` through the API; open Filament → **Scan codes**, type the code, Add → one line; type it again → the dialog → Yes → quantity 2; set Location; Save 2 spools → back on Filament with 2 new spools with that location and `colorId`; with the OFD stub of Step 22d (fixture with Bambu Lab PLA Matte Plum and gtin `06977252400022`), type `6977252400022` → a line → save → the color is in Catalog → Filament with its codes; a wrong check digit shows the message; reload the page with one line → the line is still there; at 390 px no sideways scroll
**Docs:** `wiki/Filament.md`, new section "Scan codes to add spools": open it, type a code, the list, quantities, the same code again, Edit and Save to the Catalog too, For all spools, the sync note, where codes come from (your Catalog, then the Open Filament Database if you added it) · `wiki/Open-Filament-Database.md`: how the scan uses it · `README.md` feature list: "Add many spools at once by scanning the codes on their boxes, with the Open Filament Database's codes built in" · `packages/core/src/wikiRoutes.ts` the new route · screenshots: a new `wiki-scan.png` in `pnpm screenshots` (copy an entry of the screenshots script), referenced in the new section
**Checks:** `pnpm check:changed --step 24 --e2e e2e/scan.e2e.ts e2e/save-bar.e2e.ts`, then `pnpm wiki:check`
**Done when:** a user types codes on the Scan codes page, gets one line per product with quantities, corrects a line, sets the shared fields and saves every spool in one go
**Commit:** `feat(filament): scan codes to add several spools at once`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · Edit kept the lookup's values (a second Edit dropped the first, the title didn't change): the line now shows its edits and diffs against the hit; page spacing (a grid); the code field clears after Yes; the add form's link is a text link; the OFD wiki paragraph moved below its list; an e2e for Edit


### Step 24b - Scan: pick one of several colors, or identify a code that isn't found
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 24
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx` and `apps/web/src/lib/scan.ts` (Step 24) · `packages/core/src/schemas/filament.ts` `scanLookupSchema` and `spoolBatchSchema` (Steps 23, 23b) · `apps/web/src/pages/filament/CatalogSelect.tsx` · `docs/dev/builder.md` (a dropdown, pick and add)
**Copy from:** `ScanPage.tsx`'s Edit `FormDialog` (Step 24) · `SpoolFormPage.tsx`, the Filament `Combobox` of Step 20c (swatch options)
**Scope:**
1. **Several hits** (Catalog or database): a dialog "Which one is it?" listing each color as a choice (swatch, "{{brand}} · {{name}} · {{color}}", and "{{grams}}" and "Refill" when known); picking one adds the line as a single hit would, with the code to add to that color. Never a guess.
2. **Not found** (and `invalid` stays a message): under the Code field, a panel "Code not found. Tell the app what it is once; the next scan finds it." with:
   - **Brand**: a `Combobox` of the Catalog's filament brands and the database's brands (`GET /api/filament/scan/database-colors` with no `brand`, Step 23) merged by name, each marked when only in the database;
   - then **Filament code** (the code printed on the label, e.g. 11204) with **Find**: a lookup with `brand` and `article` (Step 23) → one hit adds the line, several → item 1's dialog, none → "No color of this brand has this filament code";
   - or **Pick the color**: a **Name** `Combobox` (the brand's names, Catalog and database) and a **Color** `Combobox` with swatches (its colors) → adds the line from that color;
   - or **Fill in by hand** (only with `catalog` manage): Material `CatalogSelect`, Name, Color name, Color → a `manual` line (`spool` fields the same);
   - without `catalog` manage, when nothing fits: "Nobody can add this color without the right to manage the Catalog. You can still add the spool: its code won't be remembered." and **Add without a color** → a `none` line from Brand, Material, Name, Color name, Color fields.
   In every case but `none` the scanned code goes with the line (`code`), so Save adds it to the color and the next scan is automatic.
3. **No database**: when `hasDatabase` is false, the panel starts with "Add the Open Filament Database to find the codes of most brands." and, with `integrations.manage`, a link **Add it in Integrations** (`/settings/integrations`, hash of the OFD card); without that right: "Ask an administrator to add the Open Filament Database integration." The rest of the panel works without it, from the Catalog alone.
4. A text code (kind `other`: Code 128 text or a QR code's text) not found goes through the same panel; it is only ever found in the Catalog later.
5. Correcting or forgetting a remembered code is done on the color's page in Catalog (Step 20b's Codes list): the panel ends with a link "Codes you taught the app are in Catalog → Filament colors" (`/catalog/filament`, hash `filament-colors`).
**i18n:** `filament:scan.which` "Which one is it?" · `filament:scan.refill` "Refill" · `filament:scan.notFoundTitle` "Code not found" · `filament:scan.notFoundBody` "Tell the app what it is once; the next scan finds it." · `filament:scan.brand` "Brand" · `filament:scan.onlyInDatabase` "From the database" · `filament:scan.articleCode` "Filament code" · `filament:scan.articleHint` "The code printed on the label, like 11204." · `filament:scan.find` "Find" · `filament:scan.noArticle` "No color of this brand has this filament code." · `filament:scan.pickColor` "Pick the color" · `filament:scan.name` "Name" · `filament:scan.color` "Color" · `filament:scan.byHand` "Fill in by hand" · `filament:scan.noRight` "Nobody can add this color without the right to manage the Catalog. You can still add the spool: its code won't be remembered." · `filament:scan.withoutColor` "Add without a color" · `filament:scan.noDatabase` "Add the Open Filament Database to find the codes of most brands." · `filament:scan.addDatabase` "Add it in Integrations" · `filament:scan.askAdmin` "Ask an administrator to add the Open Filament Database integration." · `filament:scan.taughtCodes` "Codes you taught the app are in Catalog → Filament colors."
**Tests:** e2e `e2e/scan.e2e.ts` with the OFD stub (fixture: Bambu Lab PLA Matte Plum `#950051`, article `11204`, no gtin; a gtin shared by two colors): `6977252427500` → Code not found → Brand Bambu Lab → Filament code `11204` → Find → a Plum line → Save → open the scan page again, type `6977252427500` → the line comes at once (the Catalog has the code now); the shared gtin → the Which dialog → pick the second; as an Editor (no catalog manage): Fill in by hand isn't offered, Add without a color saves a spool without `colorId`; with no OFD integration as Admin: the Add it in Integrations link; as an Editor: the ask-an-administrator line
**Docs:** `wiki/Filament.md` "Scan codes to add spools": several colors, not found (brand, filament code, pick the color, by hand, without a color), that the app remembers the code, where to correct or forget it, and what happens without the Open Filament Database · `wiki/Troubleshooting.md`: "A scanned code isn't found" (identify it once; add the Open Filament Database; check the digits) · screenshots: no
**Checks:** `pnpm check:changed --step 24b --e2e e2e/scan.e2e.ts`
**Done when:** several matches are a choice, a code that isn't found is identified once by brand and filament code, a pick or by hand, and the next scan of it is automatic; without the integration the page offers to add it
**Commit:** `feat(filament): identify a scanned code that isn't found`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · merged the duplicated by-hand and without-a-color forms into one; Find disabled until a brand and a code are given


### Step 25 - Scan with the phone's camera, or from a photo
**Status:** verified
**Local builder:** none (browser camera APIs and a wasm decoder; no phone to try on) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** Step 24b
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx` (Step 24: the add-a-code path every decode goes through) · zxing-wasm 3.1.9's README (`readBarcodes`, `ReaderOptions` with `minLineCount`, `prepareZXingModule` with `overrides.locateFile`, `writeBarcode`) through Context7 or `node_modules/zxing-wasm/README.md` · `apps/web/vite.config.ts` · `pdfjs-dist` in `apps/web` (another worker or wasm file the app serves itself, if it does)
**Copy from:** how the app serves `pdfjs-dist`'s worker (a `?url` import) for the wasm file · `SpoolFormPage.tsx`'s photo or file inputs, if any, for the file input
**Scope:**
1. Facts (checked 2026-12-21): `zxing-wasm` 3.1.9, MIT; `zxing-wasm/reader` with `zxing_reader.wasm` (959 KB, export `./reader/zxing_reader.wasm`); by default it fetches the wasm from jsDelivr, which breaks a server with no internet, so the app serves it itself; the barcode-detector wrapper doesn't expose `minLineCount`, so use `readBarcodes` directly. iPhone Safari has no usable built-in barcode reader, hence the wasm for every browser. On a real Bambu Lab label the barcode is a Code 128 holding the 13-digit GTIN; it decoded only cropped to the barcode with `minLineCount: 1`, never from the whole photo.
2. `apps/web/package.json`: `zxing-wasm` 3.1.9 (the commit says why: no barcode reader on iPhone Safari; MIT; loaded only on the scan page). New `apps/web/src/pages/filament/scan/decode.ts`, imported only through `import()` from the scan page so the main bundle doesn't grow: `prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith(".wasm") ? wasmUrl : prefix + path) } })` with `import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url"`; `decode(image: ImageData): Promise<{ text: string; format: string } | null>` with formats Code128, EAN-13, EAN-8, UPC-A, UPC-E, QRCode, `tryHarder: true`, `minLineCount: 1`; a result counts only when `parseCode(text, format)` (Step 19) isn't `invalid` (a 13-digit Code 128 with a wrong check digit is refused; text codes and QR text are `other`).
3. **Live camera**, offered when `window.isSecureContext && navigator.mediaDevices?.getUserMedia` (HTTPS or localhost): **Scan with camera** beside the Code field opens a panel with the video (`facingMode: "environment"`), an aiming frame (a wide box, about 80 % of the width and 30 % of the height, centered, with "Hold the barcode inside the frame") and **Stop**. About every 150 ms only the frame's area is drawn to a canvas and decoded. A code is accepted when the same text comes in two decodes in a row; it then goes through Step 24's add path (vibrate 50 ms where `navigator.vibrate` exists). The same code is ignored while it stays in view (until it hasn't been seen for 1.5 s), so one box adds one spool; seen again after that, Step 24's "Add one more spool?" asks. The camera stops when the panel closes, the page is left or hidden.
4. **Photo**, always offered as **Take a photo** (the only camera on plain HTTP, e.g. `http://<LAN address>:4300`): a hidden `<input type="file" accept="image/*" capture="environment">`. The photo is drawn scaled to at most 2,000 px on its long side, then decoded whole, then in five horizontal bands of a third of its height with half overlap, then the center half; the first valid code wins. Nothing found: the photo is shown with "Drag a box around the barcode" (pointer drag draws a box; **Decode** reads just that box, scaled up twice when it is small); still nothing: "No code found in the photo. Try again closer, or type the code." On plain HTTP a hint says "The live camera needs a secure address (HTTPS). Here you can take a photo instead." with a link to `wiki/Public-Access.md`.
5. Every way ends in the same add path as the typed code; typing stays available.
**i18n:** `filament:scan.camera` "Scan with camera" · `filament:scan.cameraFrame` "Hold the barcode inside the frame" · `filament:scan.stop` "Stop" · `filament:scan.cameraDenied` "The camera couldn't start. Allow the camera for this site, or take a photo." · `filament:scan.photo` "Take a photo" · `filament:scan.markBox` "Drag a box around the barcode" · `filament:scan.decode` "Decode" · `filament:scan.noCodeInPhoto` "No code found in the photo. Try again closer, or type the code." · `filament:scan.httpsHint` "The live camera needs a secure address (HTTPS). Here you can take a photo instead."
**Tests:** new `apps/web/src/pages/filament/scan/decode.test.ts` (Vitest in node: load the wasm from `node_modules` with `overrides: { wasmBinary }` instead of the URL): images made in the test with `zxing-wasm/writer` `writeBarcode` (a Code 128 of `6977252427500`, an EAN-13 of `6977252400022`, a QR code of `A01-R3-1.75-1000-SPLFREE`) decode to the right `parseCode` result; a Code 128 of `6977252427501` → null; the user's cropped label photo `apps/web/src/pages/filament/scan/fixtures/bambu-plum-label.jpg` (the user adds it before this step is built) decodes to `6977252427500`, with the band search of item 4 running on a larger canvas that holds it off-center · the writer may be a devDependency path of the same package: check `zxing-wasm/writer` is in 3.1.9 (it is: `./writer`) · e2e `e2e/scan.e2e.ts`: **Take a photo** with `setInputFiles` of the generated Code 128 PNG (write it to the test's temp folder) → the line appears; the camera itself is the R-test
**Docs:** `wiki/Filament.md` "Scan codes to add spools": the camera (frame, one box = one spool, beep or vibrate), the photo (and marking the barcode), typing; `wiki/Use-From-Another-Device.md` and `wiki/Public-Access.md`: the live camera needs HTTPS (the public address), on a plain LAN address only Take a photo works · `wiki/Troubleshooting.md`: "The camera doesn't start / no Scan with camera button" and "No code found in the photo" · new R17 in `plans/real-world-tests.md` (the format of R16): Android Chrome and iPhone Safari; live over HTTPS (the public address) and photo over HTTP on the LAN; a Bambu Lab refill box (Code 128) and a box with an EAN-13; pass = the right line, one spool per box, no second count while the box stays in view · screenshots: no
**Checks:** `pnpm check:changed --step 25 --e2e e2e/scan.e2e.ts`, then `pnpm --filter @3d-maker-suite/web build` and check the main chunk didn't grow by the decoder (it is a chunk of its own, and the wasm a file of its own)
**Done when:** on HTTPS a phone scans boxes one after the other with its camera, on plain HTTP a photo works, the wasm comes from the app itself, and the tests decode the generated codes and the real label
**Commit:** `feat(filament): scan codes with the camera or from a photo`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the real label (a whole phone photo, out of focus) didn't decode: `decode` gained a gray, contrast-stretched, brightened second pass and `decodeBox` a Catmull-Rom ×2/×3 upscale (replacing the nearest ×2); the label tests follow the app's 2,000 px path; a slow lookup no longer counts as time out of view (`CameraScan`); a camera or photo read leaves the typed field alone; the fixture's EXIF removed


### Release 6.8.0-alpha.1 - Alpha release of the verified 6.8.0 steps
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none
**Scope:** `/release alpha 6.8.0-alpha.1`: ships every verified step so far (Steps 19 to 25); the steps still open stay for later.
**Done when:** the alpha tag `v6.8.0-alpha.1` is pushed and the release workflow is green.

### Step 26 - Suggest a missing code to the database: the server part
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 24b
**Read first:** `packages/db/src/schema.ts` `filament_codes` (Step 20) · `apps/server/src/routes/filamentCodes.ts` (Step 20) · `apps/server/src/routes/filamentScan.ts` and `apps/server/src/lib/scanLookup.ts` (Step 23) · `packages/core/src/services/filamentCatalog.ts` (the slugs in the format)
**Copy from:** `filamentScan.ts`, `GET /database-colors` (a read from the copy)
**Scope:**
1. Facts (checked 2026-12-22): OFD has no public API for submissions; its `/api/anon/submit` needs the user's session on its site and has a rate limit. The app never calls it and never stores OFD, SimplyPrint or GitHub credentials. Instead the user opens OFD's own editor in a new tab: its pages are `https://openfilamentdatabase.org/brands/<brand slug>/<material slug>/<filament slug>/<color slug>` (e.g. `/brands/bambu_lab/PLA/matte/plum`), each with an **Edit** button; edits are sent anonymously or after a GitHub sign-in there. A wrong slug shows "Not Found", so links are built only from slugs the copy holds.
2. `filament_codes.suggestedAt` (text, nullable), migration through `pnpm db:generate`; `filamentCodeSchema` gets it; `PATCH /api/filament-codes/:id` accepts `suggestedAt` (filament write, as the other code fields); `spoolBatchSchema`'s line gets `suggested?: boolean`, which stamps `suggestedAt` on the code the line adds (Step 23b's route).
3. `GET /api/filament/scan/suggest?brand=&material=&name=&color=&code=`: from the first enabled database copy (none → 404 `no_database`): `{ url, level: "color" | "name" | "material" | "brand" | "brands", known: boolean }`, where `url` = the database's `url` + the deepest path whose slugs the copy has for that brand (ignoring case), its material (the OFD material whose name matches, or the color's own when the brand and name match one), name and color; `/brands` when the brand isn't there. `known` is true when the copy already holds `code` (a gtin through `findByCode`, an article through `findByArticle`): the app then doesn't offer to suggest.
**i18n:** none
**Tests:** `apps/server/src/scanLookup.test.ts` (Step 23): suggest for Bambu Lab / PLA / PLA Matte / Plum → `/brands/bambu_lab/PLA/matte/plum`, level color; an unknown color of that name → its name's path; an unknown brand → `/brands`; `known` for article `11204` of Bambu Lab, not for gtin `6977252427500`; no database → 404 · `apps/server/src/spoolBatch.test.ts` (Step 23b): `suggested: true` stamps `suggestedAt`; `PATCH` sets it
**Docs:** `docs/architecture.md`: the suggest route and that nothing is sent to OFD by the app · screenshots: no
**Checks:** `pnpm check:changed --step 26`
**Done when:** the server builds a link to OFD's editor from the copy's slugs, says when the code is already known, and remembers that a code was suggested
**Commit:** `feat(filament): suggest a missing code to the filament database (server)`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 26b - Suggest to the database: the dialog in the scan list and on the color's codes
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 25, Step 26
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx` (Steps 24-25: the list's row actions) · `apps/web/src/pages/filament/CatalogForms.tsx` (Step 20b: the color's Codes list) · `apps/web/src/components/CopyButton.tsx` (or wherever `CopyButton` lives: `AboutSection.tsx` uses it)
**Copy from:** `ScanPage.tsx`'s Edit `FormDialog` (a dialog of the scan list) · `CopyButton` (copying text)
**Scope:**
1. When to offer it: a line or code whose code is a barcode (`gtin`) or filament code, with a database integration enabled, `navigator.onLine`, the suggest route's `known` false, and no `suggestedAt`. It is never automatic and never sent by the app.
   - Scan list: a row action **Suggest to the database** on a line that the user identified (Step 24b: by filament code, picked, or by hand) or whose database color lacks the scanned code.
   - Catalog color page: the same action on each such code of the Codes list, and "Suggested on {{date}}" (`formatDate`) on a code that has `suggestedAt`.
2. New `apps/web/src/pages/filament/SuggestDialog.tsx`: title "Suggest to the Open Filament Database"; first the notice "Contributions to the Open Filament Database are public. You add the filament on its site, where you can sign in with GitHub or send it without an account, and accept its terms."; then the details as plain text, one per line: Barcode, Filament code, Brand, Material, Name, Color name, Color (hex), Weight, Spool or refill (only what is known); **Copy** (`navigator.clipboard.writeText` where `window.isSecureContext`; else the text in a read-only `textarea` that selects itself on focus, with "Select the text and copy it"); **Open the database** (a link to the route's `url`, `target="_blank"`, `rel="noreferrer"`), which marks the code suggested (`suggested: true` on the batch line; `PATCH suggestedAt` for a saved code) and closes the dialog; **Cancel**.
3. A suggested line or code no longer shows the action.
**i18n:** `filament:suggest.action` "Suggest to the database" · `filament:suggest.title` "Suggest to the Open Filament Database" · `filament:suggest.public` "Contributions to the Open Filament Database are public. You add the filament on its site, where you can sign in with GitHub or send it without an account, and accept its terms." · `filament:suggest.details` "Details to copy" · `filament:suggest.copy` "Copy" · `filament:suggest.selectToCopy` "Select the text and copy it." · `filament:suggest.open` "Open the database" · `filament:suggest.suggestedOn` "Suggested on {{date}}" · `filament:suggest.fields.{gtin,article,brand,material,name,colorName,hex,weight,kind}` "Barcode", "Filament code", "Brand", "Material", "Name", "Color name", "Color", "Weight", "Spool or refill" · `filament:suggest.spool` "Spool" · `filament:suggest.refill` "Refill"
**Tests:** e2e `e2e/scan.e2e.ts` with the OFD stub: identify `6977252427500` as Bambu Lab `11204` (Step 24b), the row shows **Suggest to the database**; open it: the public notice, the details with the barcode and Plum `#950051`, **Open the database** has `href` `https://openfilamentdatabase.org/brands/bambu_lab/PLA/matte/plum` (the stub's fixture slugs) and `target=_blank` (check the attribute, don't follow it), pressing it removes the action; save; on the color's page the code shows "Suggested on …"; with the browser offline (`context.setOffline(true)`) the action isn't offered
**Docs:** `wiki/Filament.md` "Scan codes to add spools": Suggest to the database (when it shows, that the app opens OFD's editor and copies the details, that contributions are public, that it's never automatic) · `wiki/Open-Filament-Database.md`: helping the database · `wiki/Catalog.md`: "Suggested on" on a code · screenshots: no
**Checks:** `pnpm check:changed --step 26b --e2e e2e/scan.e2e.ts e2e/filament-catalog.e2e.ts`
**Done when:** after identifying a code OFD lacks, the user can open OFD's editor at the right page with the details to copy, after a notice that it's public; the app remembers it and doesn't ask again
**Commit:** `feat(filament): suggest a missing code to the Open Filament Database`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

## Release


### Step 30 - Footer: credit the Open Filament Database while its integration is on
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 21
**Read first:** `apps/web/src/shell/AppShell.tsx` lines 403-433 (`Footer`) · `apps/web/src/lib/integrations.ts` lines 46-52 (`useIntegrations`) · `apps/web/src/locales/en/common.json` lines 263-269 (`footer`) · `e2e/updates.e2e.ts` lines 9-16 (the footer check)
**Copy from:** `AppShell.tsx`, `Footer` (a `Trans` with link `components`, `textLink`, `target="_blank" rel="noreferrer"`)
**Scope:**
1. `AppShell.tsx`, `Footer`: `const ofdOn = (useIntegrations().data ?? []).some((i) => i.adapterId === "ofd" && i.enabled);` (the adapter id is `ofd`, Step 21; "enabled and active" = the integration row exists and `enabled` is true; no row, or switched off, shows nothing).
2. When `ofdOn`, render after the existing `Trans` a second `Trans` with `i18nKey="common:footer.ofd"` and one component `ofd`: `<a href="https://openfilamentdatabase.org" target="_blank" rel="noreferrer" className={textLink}>{t("common:footer.ofdName")}</a>`. The separator "|" is part of the key's text, so the footer reads: `2026 | v6.8.0 - Stable | by AZSeashell | GitHub | Filament data from Open Filament Database`. Put a plain space between the two `Trans` elements (`{" "}`), so the line wraps as one sentence on a phone.
3. `useIntegrations` runs a query for every signed-in page already (the nav uses it); add no new request.
**i18n:** `common:footer.ofd` "| Filament data from <ofd/>" · `common:footer.ofdName` "Open Filament Database"
**Tests:** `apps/web/src/shell/AppShell.test.tsx` (copy the existing test's setup; if the file has none for `Footer`, add a small one): with a faked integrations list holding `{ adapterId: "ofd", enabled: true }` the footer shows a link "Open Filament Database" to `https://openfilamentdatabase.org`; with `enabled: false`, and with no such row, there is no such text · e2e `e2e/updates.e2e.ts` (footer test): no OFD text at first; add the OFD integration through the API as Step 21's e2e does (address of a local stub), reload → the link is in the footer; disable it through the API → gone
**Docs:** `wiki/Open-Filament-Database.md` (Step 21): one sentence under the credit: "While the integration is on, the footer of every page credits the database." · screenshots: no · other docs: none
**Checks:** `pnpm check:changed --step 30 --e2e e2e/updates.e2e.ts`
**Done when:** the footer ends with "| Filament data from Open Filament Database" (a link, new tab) only while the Open Filament Database integration exists and is enabled; with none or switched off the footer is as before
**Commit:** `feat(shell): footer credits the Open Filament Database while its integration is on`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 31 - README: a Credits section
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `README.md` lines 87-140 (the end: Supported printers, Documentation, Status, License) · `docs/adr/0006-bambu-cloud-first.md` line 37 · `packages/adapters/prusalink/fixtures/SOURCE.md` · `docs/adr/0020-catalog-module.md` line 174
**Copy from:** the README's own tables and link style
**Scope:**
1. `README.md`: a new `## Credits` section between `## Documentation` and `## Status` (anchor `#credits`), one short intro line ("This app stands on the work of these projects. Each keeps its own licence."), then a table **Project | What we use it for | Licence**. Rows (write each licence as the project's own repository states it; open the repo's LICENSE file to confirm, never from memory):
   - **[Open Filament Database](https://openfilamentdatabase.org)** (SimplyPrint ApS and its contributors): "Filament brands, colors and the codes on their boxes, when you switch on the Open Filament Database integration (a copy also ships with the app). Filament data from Open Filament Database." Licence: MIT. Check https://openfilamentdatabase.org/credit and its repo's ATTRIBUTION/LICENSE: use the wording and the badge or link it asks for, and keep the MIT notice ("Copyright © 2025 SimplyPrint ApS and the Open Filament Database contributors", the permission text) in the file `licenses/open-filament-database.txt` (create it with the full MIT text, linked from the row) because the app ships a copy of the data.
   - **[Spoolman](https://github.com/Donkie/Spoolman)** and [SpoolmanDB](https://github.com/donkie/SpoolmanDB): the Spoolman integration talks to its API; the design of vendor → filament → spool followed it (ADR-0020).
   - **[OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer)** and **[Bambu Studio](https://github.com/bambulab/BambuStudio)**: the slicers the app drives, installs on a server, and whose preset formats it reads. The app doesn't bundle their code.
   - **[OpenBambuAPI](https://github.com/Doridian/OpenBambuAPI)** and **[ha-bambulab](https://github.com/greghesp/ha-bambulab)**: the unofficial Bambu Cloud API notes the integration was written from (ADR-0006).
   - **[Home Assistant core](https://github.com/home-assistant/core)** and **[Prusa-Link-Web](https://github.com/prusa3d/Prusa-Link-Web)**: PrusaLink's test data and OpenAPI spec (`packages/adapters/prusalink/fixtures/SOURCE.md`).
   - **[BambuMate](https://github.com/MichaelDanCurtis/BambuMate)**: the sign-in finding on slicer presets (ADR-0017).
   Skip a row if the repo is only a pointer in a doc and nothing was used from it; the builder checks each with `grep -rn "<repo name>" apps packages docs wiki`.
2. For each row read the licence's attribution rule: MIT/Apache/BSD ask that the notice travels with copied code or data (only the OFD data is shipped: item 1 covers it); GPL/AGPL projects (the slicers) only need a mention since nothing of theirs is copied. A row whose licence needs more than a link (a copied file, a font) gets its notice in `licenses/` too. Don't invent a licence: if a repo has none, write "no licence stated; used as a reference only".
3. Third-party packages: add one closing line: "The npm packages the app builds on (React, Fastify, Drizzle, Three.js and others) are listed with their licences in each `package.json`; a full list: `pnpm licenses list`." (verify the command works; if it doesn't, drop the second half).
4. The README feature list line 26 ("Integrations (optional)…") also names the Open Filament Database once Step 21 lands: add ", and the Open Filament Database (brands, colors and codes)".
**i18n:** none
**Tests:** none (docs only)
**Docs:** `README.md` as above · `licenses/open-filament-database.txt` new · `wiki/Open-Filament-Database.md` (Step 21), if present: a link to the README's Credits · `CONTRIBUTING.md`: one line under adapters: "An adapter that uses another project's data or code adds it to the README's Credits, with its licence's notice in `licenses/` when the licence asks for it." · screenshots: no
**Checks:** `pnpm check:changed --step 31` (wiki:check and a link check of the README)
**Done when:** the README has a Credits section crediting the Open Filament Database as its credit page asks and every other project used or followed, each with its licence; the OFD licence text is in `licenses/`; CONTRIBUTING says where new credits go
**Commit:** `docs(readme): credits for the Open Filament Database and the projects the app builds on`
**Handoff:** -

**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · repo URLs and licences corrected from the repos (Spoolman/SpoolmanDB MIT, slicers AGPL-3.0, OpenBambuAPI GFDL-1.3, BambuMate none), OFD row worded as its credit page asks

### Step 46 - Log types and detail levels: what is stored, and the upgrade to Error + Minimum
**Status:** verified
**Local builder:** none (migrates existing logs and settings) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `apps/server/src/lib/logSink.ts` (all: the pino destination that fills `logs`) · `packages/core/src/schemas/logs.ts` · `packages/core/src/schemas/preferences.ts` lines 140-150 and 230-240 (the log preferences and defaults) · `apps/server/src/lib/preferences.ts` lines 1-22 (`DEFAULTS`, the `pnpm dev` default) · `packages/db/src/schema.ts` lines 1460-1480 (`logs`, its CHECK `logs_level_ck`) · `apps/server/src/logs.test.ts` · `packages/db/src/schema.test.ts` `migrateAcross` (line 152) and `describe("migration 0176")`
**Copy from:** `schema.test.ts`, `describe("migration 0179")` (old rows in, migrate, read them back) · `packages/db/migrations/0176_slot_without_spool.sql` (a table rebuilt for a new CHECK list, with hand-written statements added after the generated ones)
**Scope:** A log line has a **type** (`info`, `success`, `warn`, `error`; `debug` stops being a type) and the settings gain a **detail level** (`minimum`, `normal`, `debug`) that decides which lines are kept and how much of each is stored. The user's decisions: the defaults are Error + Minimum, every existing install switches to them, old `debug` rows are deleted, messages stay in English. The code names stay `LOG_LEVELS`/`logLevels` for the types, so nothing else has to be renamed; the UI calls them "Types" (Step 46b).
1. `packages/core/src/schemas/logs.ts`: `LOG_LEVELS = ["info", "success", "warn", "error"] as const` (comment: the line's type, lowest first). New `export const LOG_DETAILS = ["minimum", "normal", "debug"] as const;` and `export type LogDetail = (typeof LOG_DETAILS)[number];`, commented: "How much is stored: each level keeps what the one before keeps, and more." Export both from the package index if `LOG_LEVELS` is exported there.
2. `packages/core/src/schemas/preferences.ts`: `logDetail: z.enum(LOG_DETAILS)` after `logLevels`; defaults `logLevels: ["error"]`, `logDetail: "minimum"`. Also, after `logMaxEntries`:
   - `logRotation: z.boolean()` (default `true`, so installs keep today's hourly pruning), commented "On: entries older than `logRetentionDays` and beyond `logMaxEntries` are removed every hour, and no size alert is raised. Off: nothing is removed, and `logSizeWarningMb` raises the size alert (Step 46g).";
   - `logSizeWarningMb: z.number().int().min(1).max(100_000).nullable()` (default `100`), commented "With rotation off: an alert at every N MB of logs; null = no warning."
   The user's rule: rotation on means no warnings; rotation off means the size warning, or none.
   `apps/server/src/lib/preferences.ts` `DEFAULTS`: with `pnpm dev` (the same `npm_lifecycle_event === "dev"` test) also `logLevels: [...LOG_LEVELS]` and `logDetail: "debug"`, so a developer sees everything. `apps/server/src/lib/auth.ts`: add `"logDetail"` after `"logLevels"`, and `"logRotation"` and `"logSizeWarningMb"` at the end, to the `settings.logs` keys. `apps/server/src/app.ts`, the log pruning cron and the prune at startup: skip `pruneLogs` when `readPreferences(db).logRotation` is false.
3. `packages/db/src/schema.ts`, `logs`: add `size: integer().notNull().default(0)`, commented "Bytes of the stored line (time, level, module, actor, message and detail as stored), for the Logs statistics and the size alert." The CHECK already reads `LOG_LEVELS`. Run `pnpm db:generate` (it rebuilds the table because the CHECK changed) and add by hand, in this order, to the generated file:
   - before its `INSERT INTO __new_logs ... SELECT`: `DELETE FROM logs WHERE level = 'debug';` (the old debug rows go: the user's decision);
   - after the rename: `UPDATE logs SET size = length(CAST(time AS BLOB)) + length(CAST(level AS BLOB)) + length(CAST(module AS BLOB)) + coalesce(length(CAST(actor AS BLOB)), 0) + length(CAST(message AS BLOB)) + coalesce(length(CAST(detail AS BLOB)), 0);`
   - `DELETE FROM settings WHERE key = 'logLevels';` with the comment "-- Every install starts again at Error + Minimum (6.8.0 Step 46); logDetail has no row, so its default applies." (A stored list holding `debug` would fail to parse otherwise.) Don't touch `logActive`.
4. `apps/server/src/lib/logSink.ts`:
   - `LEVELS`: `20: "info"` (a pino `debug` call becomes an Info line kept only at Debug detail), the rest as now.
   - `Filter` adds `logDetail`; the initial value `logDetail: "minimum"`.
   - A line's **tier** is `"debug"` when pino's level is 20, else the line's own `tier` field (`"normal"` or `"debug"`), else `"minimum"`. Keep the line only when `LOG_DETAILS.indexOf(tier) <= LOG_DETAILS.indexOf(f.logDetail)` (and its type and module pass, as now).
   - **Message:** when the line has `err.message` and `msg` doesn't contain it already, store `${msg}: ${err.message}` (pino puts the message itself in `msg` for `log.error(err)`, so that case stays as it is).
   - **Detail**, from the rest of the line without `tier`: at `minimum` → `null`; at `normal` → everything except the `debug` key, with `err` without its `stack`; at `debug` → everything, `stack` and the `debug` object included. Empty → `null`, as now.
   - **Size:** `Buffer.byteLength` of time + level + module + (actor ?? "") + message + (detail ? JSON.stringify(detail) : ""), the same sum as the migration's SQL; insert it as `size`.
   - Console: a line with tier `debug` stays out of `out` too (now only level 20 does): skip it when the line starts with `{"level":2` or contains `"tier":"debug"`.
   - Export two spreads for callers: `export const NORMAL = { tier: "normal" } as const;` and `export const DEBUG = { tier: "debug" } as const;` (use: `log.info({ ...NORMAL, count }, "sync started")`), commented with the rule above.
   Worked examples (types all on, the line `log.warn({ err: { type: "Error", message: "token expired", stack: "S" }, integrationId: "i1", debug: { raw: 1 } }, "sync failed")`):
   - Minimum → message `sync failed: token expired`, detail `null`;
   - Normal → the same message, detail `{ err: { type: "Error", message: "token expired" }, integrationId: "i1" }`;
   - Debug → detail `{ err: { type: "Error", message: "token expired", stack: "S" }, integrationId: "i1", debug: { raw: 1 } }`;
   - `log.debug({ x: 1 }, "waits")` → stored only at Debug, as type `info`; `log.info({ ...NORMAL, n: 2 }, "started")` → stored at Normal and Debug, never at Minimum, and `tier` isn't in its detail.
5. `apps/server/src/app.ts`: `sink.configure(readPreferences(db))` already passes the whole preferences; check the call that reconfigures it after a preferences save passes them too. The request hook's `req.log.debug` for GETs keeps working (tier debug); Step 46c rewrites that hook.
6. Web, only what the type change breaks: remove `debug` from `LEVEL_LABELS` (`apps/web/src/pages/settings/LogSection.tsx`) and `LEVEL_CLASS` (`apps/web/src/pages/LogsPage.tsx`), and `levels.debug` from `apps/web/src/locales/en/logs.json`. The Detail field comes in Step 46b.
**i18n:** `logs:levels.debug` removed; nothing new
**Tests:** `apps/server/src/logs.test.ts`: rewrite "keeps lines by level and module" for types and detail: with `logLevels: ["info","success","warn","error"]` and `logDetail: "normal"`, a POST is kept, a GET isn't; with `logDetail: "debug"` the GET is kept as `info`; with `logDetail: "minimum"`, rows have `detail: null`. New test "detail levels shape each line": write the worked examples of Scope 4 straight to `createLogSink(db, { write() {} })` as JSON pino lines (`{"level":40,"time":...,"msg":"sync failed","err":{...},"integrationId":"i1","debug":{"raw":1}}`) and expect the three stored forms and the `size`, computed in the test by the same formula; a `"tier":"debug"` line doesn't reach `out`. A fresh app's `GET /api/preferences` gives `logLevels: ["error"]`, `logDetail: "minimum"`, `logRotation: true`, `logSizeWarningMb: 100`; "prunes by age, then by count": with `logRotation: false` the cron's prune removes nothing (if the test calls `pruneLogs` directly, test the skip through the app's prune callback or a small exported `pruneIfRotating(db)` in `logSink.ts` that `app.ts` calls). `packages/db/src/schema.test.ts`: `describe("migration <the new number>")`: `migrateAcross(<the index before it>, …)` with a `debug` and an `info` row in `logs` and a `settings` row `logLevels` = `'["debug","info"]'` → the debug row is gone, the info row's `size` equals the byte sum of its fields, the `logLevels` row is gone, and inserting a row with level `debug` throws on the CHECK
**Docs:** `wiki/Logs.md` "Levels" table: drop the Debug row; "Logs settings" table: **Levels to keep** default **Error** (Step 46b renames the field and adds Detail); "Problems and fixes" if it mentions Debug · `docs/architecture.md` and `docs/adr/0012-users-and-roles.md` / `0016-roles-permissions-alerts.md`: where they describe the log levels or the sink (`grep -n "logLevels\|debug" `), say types plus detail level (amend with "6.8.0 Step 46") · screenshots: no (Step 45 retakes them)
**Checks:** `pnpm check:changed --step 46 --e2e e2e/logs.e2e.ts` (the e2e may need Step 46b's changes to pass the default Error only: if it fails only because the POST lines aren't kept, have the test set `logLevels` through the API before its calls, and say so in the Handoff)
**Done when:** the logs table accepts only info, success, warn and error, and rows carry their size; an upgraded install has no debug rows and stores Error lines at Minimum detail by default; Normal and Debug store more, as in Scope 4's examples; `pnpm dev` stores everything at Debug; with `logRotation` off nothing is pruned
**Commit:** `feat(logs): log types and detail levels, Error at Minimum by default`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `wiki/Troubleshooting.md` still listed debug among the levels to keep; a builder.md "Mistakes seen" line


### Step 46b - Logs settings in two columns: Types to keep, the Detail level, Log rotation or a size warning; the Logs page's Type column
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 46
**Read first:** `apps/web/src/pages/settings/LogSection.tsx` (the whole card) · `apps/web/src/pages/settings/ConfigPages.tsx` lines 143-156 (a `FormField` with a `Combobox` in a settings draft) · `apps/web/src/locales/en/settings.json` `"logs"` · `apps/web/src/locales/en/logs.json` · `e2e/logs.e2e.ts` · `wiki/Logs.md`
**Copy from:** `ConfigPages.tsx`, the review level field (`FormField` → `Combobox` with `value`, `onChange` calling `set`, options mapped from a const list) · `LogSection.tsx`, the **Log active** checkbox with its `HintIcon` (for **Log rotation**)
**Scope:** Items 5 and 6 are the user's later request: rotation on uses Keep for (days) and Maximum entries, with no warnings; rotation off offers the size warning or no warning; the card goes into two columns so it doesn't leave the right side empty.
1. `LogSection.tsx`: the types fieldset stays as it is (its legend text changes through the key, item 4). After it, before the modules fieldset, add a `FormField` labelled `settings:logs.detail` with hint `settings:logs.detailHint`, holding a `Combobox` with `value={v.logDetail}`, `onChange={(x) => set({ logDetail: x as LogDetail })}` and options `LOG_DETAILS.map((d) => ({ value: d, label: t(DETAIL_LABELS[d]) }))`. Under the field, a `<p className="text-sm text-muted">` with the chosen level's text: `t(DETAIL_TEXTS[v.logDetail])`.
2. In the same file, next to `LEVEL_LABELS`, export `DETAIL_LABELS` (`minimum: "logs:details.minimum"`, …) and `DETAIL_TEXTS` (`minimum: "settings:logs.detailMinimum"`, …), written out in full like `LEVEL_LABELS` so `pnpm i18n:check` sees them.
3. `apps/web/src/pages/LogsPage.tsx`: the `level` column keeps its id, sort and filter. Its header text becomes "Type" through the key (item 4).
4. Texts of existing keys: `settings:logs.levels` "Types to keep"; `logs:columns.level` "Type". `logs:offBody` stays.
5. **Log rotation**, in `LogSection.tsx` after the modules fieldset: a checkbox `settings:logs.rotation` bound to `v.logRotation`, with a `HintIcon` `settings:logs.rotationHint`, copied from the **Log active** row.
   - **On:** the two existing number fields (**Keep for (days)** and **Maximum entries**) show under it.
   - **Off:** they're hidden (their values stay in the draft) and a `FormField` `settings:logs.sizeWarning` with hint `settings:logs.sizeWarningHint` shows instead. It holds a `Combobox` with `value={v.logSizeWarningMb === null ? "" : String(v.logSizeWarningMb)}`, `onChange={(x) => set({ logSizeWarningMb: x ? Number(x) : null })}` and the options `""` → `settings:logs.sizeWarningNone`, then 50, 100, 250, 500 and 1000 → `t("settings:logs.sizeWarningEvery", { mb: formatNumber(n) })`.
   - When the stored value is none of these (set through the API), add it as one more option, so the field still shows it.
6. **Two columns:** the card's root becomes `grid gap-4 md:grid-cols-2 md:gap-x-8 md:items-start`, holding two `div className="grid gap-4"`:
   - left: **Log active**, **Types to keep**, **Detail** with its text;
   - right: **Modules to log** (its inner grid becomes `grid-cols-2`, no longer `sm:grid-cols-3`), then **Log rotation** and the fields that go with it.
   On a phone it stays one column, in that order. Check the settings page's `SavePage` still sits at the bottom of the screen (it's outside this card; don't move it).
**i18n:** `settings:logs.levels` "Types to keep" (changed) · `logs:columns.level` "Type" (changed) · `settings:logs.detail` "Detail" · `settings:logs.detailHint` "How much each entry holds, and which entries are kept at all." · `logs:details.minimum` "Minimum" · `logs:details.normal` "Normal" · `logs:details.debug` "Debug" · `settings:logs.detailMinimum` "Changes and the results of background jobs, each in one line that says what happened, with the reason for errors." · `settings:logs.detailNormal` "Also jobs starting, refused requests and the details of each entry: records, counts, durations, the fields that changed." · `settings:logs.detailDebug` "Everything: also every page read and the request data, for finding a problem. Fills the log fast." · `settings:logs.rotation` "Log rotation" · `settings:logs.rotationHint` "Removes old entries every hour, by age and by count, so the log stays small. While it's on, no size warning is raised." · `settings:logs.sizeWarning` "Size warning" · `settings:logs.sizeWarningHint` "Nothing is removed while rotation is off. An alert is raised each time the logs grow by this much; dismiss it and the next one comes at the next step." · `settings:logs.sizeWarningNone` "No warning" · `settings:logs.sizeWarningEvery` "Every {{mb}} MB"
**Tests:** `apps/web/src/pages/settings/LogSection.test.tsx` if one exists (else none): the Detail combobox shows the three levels and the text under it follows the choice; rotation on shows the two number fields, off shows **Size warning** instead · e2e `e2e/logs.e2e.ts`: on the gear page tick **Info** (the default is Error only), pick **Normal** in **Detail**, save; the POST 201 and 409 rows appear as now, the column header reads **Type**; then pick **Minimum**, save, make one more POST: its row opens no details (no arrow). Untick **Log rotation**: **Keep for (days)** is gone and **Size warning** shows **Every 100 MB**; pick **No warning**, save, reload: **No warning** is still chosen (`GET /api/preferences` gives `logSizeWarningMb: null`); tick rotation again and save. At 1280 px, **Modules to log** sits to the right of **Log active** (its box's `x` is greater than the Log active label's)
**Docs:** `wiki/Logs.md`: "Logs tab" table, **Level** → **Type** (Info, Success, Warning or Error); "### Levels" → "### Types"; "Logs settings" table: **Types to keep** (default **Error**) and a new **Detail** row (default **Minimum**), followed by a three-row table Minimum / Normal / Debug with the texts of the `settings:logs.detail*` keys; a **Log rotation** row (default on: **Keep for (days)** and **Maximum entries** apply, no size warning) and a **Size warning** row (only while rotation is off: No warning, or every 50, 100 (default), 250, 500 or 1000 MB; nothing is removed then); "the card has two columns on a wide screen"; "Record a problem for a bug report" in Common tasks: tick every type and pick **Debug**, then go back to Error and Minimum after. Keep the headings `## Logs tab` and `## Logs settings` (the route map links them) · screenshots: no (Step 45 retakes them)
**Checks:** `pnpm check:changed --step 46b --e2e e2e/logs.e2e.ts`
**Done when:** Logs settings, in two columns on a wide screen, show "Types to keep" (Info, Success, Warning, Error), a Detail combobox (Minimum, Normal, Debug) with a line explaining the choice, and Log rotation with its two fields, or with rotation off a Size warning combobox (No warning, every 50 to 1000 MB); the Logs table's column reads Type; the wiki matches
**Commit:** `feat(logs): Logs settings in two columns, with types, detail, rotation and a size warning`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · PATCH /api/preferences now keeps null as JSON null for keys whose default isn't null (No warning persisted; was a 500 on a naive insert and read back as 100); server test and the e2e assert it

### Step 46c - API calls in the log: what was done, to which record, and why it failed
**Status:** verified
**Local builder:** none (request bodies with secrets go through a redaction) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 46
**Read first:** `apps/server/src/app.ts` lines 200-280 (the logger options with `redact`, the `onResponse` hook writing one line per API call, the error handler) · `apps/server/src/lib/logSink.ts` (after Step 46: tiers, `NORMAL`, `DEBUG`) · `apps/server/src/logs.test.ts` · `docs/adr/0027-*.md` (email addresses and subjects stay out of the log)
**Copy from:** the existing `onResponse` hook (where the line is written) · `logs.test.ts` `setup()` (requests through the app)
**Scope:** Today an API call is stored as `POST /api/clients 201`. It should say what was done and to which record, in generic English built from the route and the answer (the user chose generic over a hand-written text per route).
1. New `apps/server/src/lib/requestLog.ts`, pure and unit-tested, `export function requestLine(i: RequestInfo): { level: "info" | "warn" | "error"; msg: string; fields: Record<string, unknown> }`. `RequestInfo`: `method`, `route` (Fastify's `req.routeOptions.url`, e.g. `/api/printers/:id`; undefined when no route matched), `url`, `params`, `status`, `ms`, `answer` (the parsed JSON answer object, or undefined), `body`, `query`, `ip`, `userAgent`, `error` (`{ code, message, fields? }` from the error handler, or undefined).
   - **Target:** the route without `/api/`, each `:param` replaced by its value (`/api/printers/:id` with `id = "p1"` → `printers/p1`); with no route, the URL's path without `/api/` and the query. A 201 whose route ends without a param and whose answer has an `id` gets `/<id>` added (`POST /api/clients` → `clients/c1`).
   - **Name:** ` "<name>"` added when the answer has a string `name`, else `title`, else `displayName` (cut at 80 characters).
   - **Message and type:**
     - GET, 2xx: `Read <target>`, info;
     - POST 201: `Created <target> "<name>"`, info;
     - POST, other 2xx: `Ran <target>`, info;
     - PUT/PATCH: `Updated …`, info;
     - DELETE: `Deleted …`, info;
     - 4xx: `<METHOD> <target> refused (<status> <code>): <message>`, warn;
     - 5xx: `<METHOD> <target> failed (<status>)`, error (the sink adds the error's message, Step 46).
   - **Tier:** GET 2xx → `debug`; 4xx → `normal`; the rest → minimum (no `tier` field).
   - **Fields:**
     - At Normal: `{ method, route, status, ms, params, code? }`, plus `changed` (the sorted top-level keys of a JSON object body, for POST, PUT and PATCH) and `issues` (for a `validation_error`: the `instancePath` of each item, at most 20).
     - Under `debug`: `query`, `body`, `ip`, `userAgent`, all through `redact`.
   - **Never** `body`, `changed` or `query` for routes starting `/api/auth`, `/api/setup` or `/api/emails` (passwords; ADR-0027's addresses and subjects; the emails URL keeps its query cut as today). A body that isn't a plain object (an upload, a stream) is `"[upload]"`.
   - `export function redact(v: unknown, depth = 0): unknown`: a copy where every key matching `/password|passcode|token|secret|api[-_]?key|authorization|cookie|credential|private/i` becomes `"[Redacted]"`, strings over 500 characters are cut to 500 + `"…"`, and nesting deeper than 6 becomes `"[…]"`.
   Worked examples (what the tests expect):
   - `POST /api/clients` 201, body `{ name: "Ana", mobile: "911" }`, answer `{ id: "c1", name: "Ana" }` → info, `Created clients/c1 "Ana"`, no tier, `changed: ["mobile", "name"]`;
   - `PATCH /api/printers/:id` (`p1`), body `{ name: "A1", notes: "x" }`, answer `{ id: "p1", name: "A1" }` → `Updated printers/p1 "A1"`;
   - `DELETE /api/spools/:id` (`s9`) 204 → `Deleted spools/s9`;
   - `POST /api/integrations/:id/sync` (`i1`) 200, answer `{}` → `Ran integrations/i1/sync`;
   - `GET /api/clients` 200 → info, tier debug, `Read clients`;
   - `POST /api/clients` 409, error `{ code: "conflict", message: "Name taken" }` → warn, tier normal, `POST clients refused (409 conflict): Name taken`;
   - `PATCH /api/integrations/:id` with body `{ token: "abc", opts: { password: "p", host: "h" } }` → `debug.body` is `{ token: "[Redacted]", opts: { password: "[Redacted]", host: "h" } }`;
   - `POST /api/auth/login` → no `body`, `changed` or `query` anywhere.
2. `apps/server/src/app.ts`:
   - An `onSend` hook keeps the answer: when the payload is a string under 1 MB that starts with `{` and the content type is JSON, parse it (try/catch) into a module-level `WeakMap<FastifyRequest, object>` exported from `requestLog.ts`.
   - The error handler puts `{ code, message, fields }` for the request into a second `WeakMap` before it answers: for a validation error the 400's code, message and the `issues`, for an `HttpError` its code and message, for a 5xx `internal_error` and the error. It still logs the 5xx itself, now as `req.log.error({ err, ...fields }, msg)` with `requestLine`'s message; the `onResponse` hook skips 5xx as now.
   - The `onResponse` hook calls `requestLine` and writes `req.log[level]({ ...fields, ...(tier && { tier }) }, msg)`. The `/api/logs` skip stays.
   - The `ENOENT` 404 stays a warn line, through the same path.
3. Nothing else changes in the pino `redact` list; `redact()` covers what goes under `debug`.
**i18n:** none (log messages are stored in English, the user's decision)
**Tests:** new `apps/server/src/lib/requestLog.test.ts`: the eight worked examples, `redact` (keys, the 500-character cut, depth 6) · `apps/server/src/logs.test.ts`: the messages now expected (`Created clients/<id> "Ana"`, `POST clients refused (400 validation_error): Invalid request` with `issues` at Normal); a PATCH with a `token` in its body at Debug detail stores `"[Redacted]"` and never the value (extend "never stores secrets") · e2e `e2e/logs.e2e.ts`: the row texts become `Created clients/` … `"Ana"` and `refused (409`
**Docs:** `wiki/Logs.md` "Logs tab": a short "What an entry says" paragraph with three of the examples above and what Normal and Debug add (no bodies of sign-ins or emails; secrets are replaced by `[Redacted]`) · `docs/architecture.md` where it describes the request log line: the new message and fields · screenshots: no
**Checks:** `pnpm check:changed --step 46c --e2e e2e/logs.e2e.ts`
**Done when:** a change through the API is stored as `Created/Updated/Deleted <target> "<name>"`, a refused one with its status, code and reason, a failure with the error's message; Normal adds route, params, status, duration and the changed fields; Debug adds reads, query and the redacted body; no password, token or email address is stored
**Commit:** `feat(logs): API calls say what was done, to which record, and why it failed`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the console no longer gets a request's `debug` fields (body, query, address, browser), which it wrote on every call even with Logs off (logSink.ts, a test in logs.test.ts, architecture.md)


### Step 46d - Background jobs in the log: integrations, and the server's start
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 46
**Read first:** `apps/server/src/lib/logSink.ts` (after Step 46: `NORMAL`, `DEBUG`, `success`, the tier rule) · `apps/server/src/integrations/sync.ts` lines 370-520 (a run: `startedAt`, `runLog`, `note`, "sync failed", "sync done") and 1015-1080, 1220-1230, 1340-1380 · `apps/server/src/integrations/printerStatus.ts` lines 275-305, 370-385, 435-440, 570-575 · `apps/server/src/integrations/spoolPush.ts` lines 300-370 · `apps/server/src/integrations/managedSlicer.ts` lines 205-285 · `apps/server/src/main.ts` lines 85-105 · `apps/server/src/lib/version.ts` (`VERSION`)
**Copy from:** `sync.ts` line 503, `success(runLog, { type, trigger, created, skipped }, "sync done")` (an end line with counts)
**Scope:** The rules for every line touched here:
- a whole run failing is `error`, minimum;
- one item's problem is `warn`, minimum;
- a run's end is `success` (via `success()`), minimum, with counts and `ms` (the duration in milliseconds);
- a run's start and a recovery are `info` with `...NORMAL`;
- one line per item is `log.debug` (Debug only);
- raw adapter data (zod `issues`, payloads) goes under a `debug: { … }` key, so it is stored only at Debug.
Don't change what a message says unless listed; the sink adds an error's message itself.
1. `sync.ts`, `runSync`:
   - after `const runLog = …`: `runLog.info({ ...NORMAL, type, trigger }, "sync started")`;
   - "sync done" adds `updated` and `ms: Date.now() - Date.parse(startedAt)`;
   - "sync failed" becomes `runLog.error(...)` (it was `warn`) with `type`, `trigger` and `ms` added;
   - `note` also writes `runLog.debug({ ...e }, \`sync item ${e.event}\`)` for every entry (also the ones past `MAX_LOG`).
2. `sync.ts`, the other lines:
   - "invalid printer from adapter" (line ~1024) and "invalid print from adapter" (~1073): `issues` moves under `debug: { issues }`;
   - "grey spools took their real colour" (~1227): add `...NORMAL`;
   - "catalog check failed" and "user presets check failed": stay warn.
3. `printerStatus.ts`:
   - "invalid printer status" (two places): `issues` moves under `debug`;
   - "printer status is read again": add `...NORMAL`;
   - "tracked print not written": stays error;
   - where a tracked print is written (the call that leads to `recordPrint`; find it next to "tracked print not written"), add `success(log, { integrationId, printerId, title }, "print recorded")` after it succeeds, using the fields that code has.
4. `spoolPush.ts`: "spool usage written" becomes `success(log, { integrationId, written: done }, "spool usage written")`; "spool usage written again": add `...NORMAL`; the "waits" lines stay `debug`.
5. `managedSlicer.ts`: after `installed(id, version)` add `success(log, { integrationId: id, tag: rel.tag, ms }, "slicer installed")`, with `ms` from a `Date.now()` taken where the install job starts; "slicer install failed" becomes `log.error`; "slicer releases check failed" stays warn.
6. `main.ts`: right after `await app.listen(...)`: `app.log.info({ version: VERSION, host: config.host, port: config.port, dataDir: config.dataDir, install: process.env.APP_INSTALL ?? "local" }, \`Server ${VERSION} started on ${config.host}:${config.port}\`)`. Add `app.addHook("onClose", …)` only if `main.ts` has no shutdown line already: `app.log.info({ ...NORMAL }, "server stopping")`.
**i18n:** none
**Tests:** `apps/server/src/integrations/sync.test.ts` (find the run tests with `grep -n "sync done\|runSync" apps/server/src/*.test.ts apps/server/src/**/*.test.ts`): with a logger that collects lines (copy how an existing test passes a fake `log`, or `pino` with a stream array), a run writes "sync started" with `tier: "normal"`, "sync done" with `ms`, and a failing run writes "sync failed" at pino level 50 · `managedSlicer` and `spoolPush` tests: if they already assert log calls, update the levels; else none
**Docs:** `wiki/Logs.md`: a short list "What background jobs write", sorted by detail level: Minimum gives sync done or failed, print recorded, slicer installed, spool usage written, the server's start; Normal adds sync started and recoveries; Debug adds each item of a sync · screenshots: no
**Checks:** `pnpm check:changed --step 46d`
**Done when:** a sync, a slicer install, a spool usage push and a recorded print each leave an end line with counts and duration (a failure as Error with its reason); starts and recoveries appear at Normal, items and raw adapter data at Debug; the server's start is logged with its version and port
**Commit:** `feat(logs): integrations and the server's start write useful lines`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · server-stopping hook moved before `listen` (Fastify rejects addHook once listening)


### Step 46e - Background jobs in the log: projects, slicing, backups, alerts, updates and pruning
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 46 (and Step 46d, for the same rules: build after it)
**Read first:** Step 46d's Scope (the rules for every line) · `apps/server/src/projects/sliceQueue.ts` lines 240-340 · `apps/server/src/projects/scanner.ts` lines 590-610, 665-675, 745-790 · `apps/server/src/app.ts` lines 360-395 (log pruning, quote expiry) and 675-695 (automatic backup) · `apps/server/src/alerts/evaluate.ts` lines 592-660 (`evaluateAlerts`) · `apps/server/src/updates/updates.ts` lines 260-320
**Copy from:** Step 46d's changes to `sync.ts` (start with `...NORMAL`, end with `success` and `ms`)
**Scope:** The same rules as Step 46d, for the other jobs.
1. `sliceQueue.ts`: where a job starts running (`pump`, before `await job.run`): `log.info({ ...NORMAL, job: job.key }, "slice started")`, keeping a `Date.now()`; "plate sliced" adds `ms`; "slice failed" (`sliceErrorText`) stays warn (one plate); "slice job crashed" stays error.
2. `scanner.ts`: "project scan failed", "project rescan failed" and "project change scan failed" stay warn; at the end of a full scan of a root (find where `boot` or the rescan of a root finishes), `success(log, { root, projects, ms }, "projects scanned")` with the count the code has; "project root not watched" becomes `log.error` (that root isn't watched at all).
3. `app.ts`:
   - automatic backup: `success(log, { ms, file }, "automatic backup done")` when `runAutoBackup` returns the file name or path; if it returns nothing, `{ ms }` only;
   - before it: `log.info({ ...NORMAL }, "automatic backup started")`;
   - "backup failed" stays error;
   - log pruning: `pruneLogs` (in `lib/logSink.ts`) returns the number of rows removed (the `.changes` of both deletes), and the cron logs `app.log.info({ ...NORMAL, removed }, "logs pruned")` when `removed > 0`;
   - quote expiry: when it expires some quotes and the code knows how many, `info({ expired })`.
4. `evaluate.ts`, `evaluateAlerts`: count the alerts inserted (the `.changes` of the `onConflictDoNothing` inserts) and resolved (the rows set to `resolvedAt`). When either is above 0: `log.info({ ...NORMAL, raised, resolved }, "alerts checked")`. Widen `log`'s parameter type to `{ warn; info }` and pass the same logger. "notification failed" stays warn. After each sent notification: `log.debug({ alertId: a.id, channel: id }, "notification sent")`.
5. `updates.ts`: "update check failed" stays warn; when a newer version is found: `log.info({ version }, "update available")` (find where the `update_available` alert is raised).
**i18n:** none
**Tests:** `apps/server/src/logs.test.ts` "prunes by age, then by count": `pruneLogs` returns the number removed · an alerts test (`grep -ln "evaluateAlerts" apps/server/src/*.test.ts`), if it passes a fake log: "alerts checked" with `raised` · others: update only the tests that assert a changed level
**Docs:** `wiki/Logs.md`, Step 46d's list "What background jobs write": add projects scanned, plate sliced, automatic backup done (Minimum); slice started, backup started, logs pruned, alerts checked (Normal); notifications sent (Debug) · screenshots: no
**Checks:** `pnpm check:changed --step 46e`
**Done when:** slicing, project scans, backups, pruning, alert checks and update checks leave start and end lines by the same rules as the integrations (Step 46d)
**Commit:** `feat(logs): projects, slicing, backups, alerts and updates write useful lines`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · merged a duplicated doc comment on `runAutoBackup`


### Step 46f - Logs statistics, and delete the filtered entries
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Sonnet · Medium
**Needs:** Step 46 (the `size` column) and Step 46b (the Type labels)
**Read first:** `apps/web/src/pages/emails/EmailHistory.tsx` (all: the statistics under the table, the clean button, its `ConfirmDialog` with the count) · `apps/server/src/routes/emails.ts` lines 165-300 (`/stats`, `/clean` with `expected` and 409 `emails_changed`) · `apps/web/src/lib/emails.ts` lines 18-86 (`filtersOf`, `useSentEmailStats`, `useCleanEmails`) · the `sentEmailStatsSchema` and `cleanEmailsSchema` in `packages/core/src/schemas/` (`grep -rn "sentEmailStatsSchema =" packages/core/src`) · `apps/server/src/routes/logs.ts` · `apps/web/src/pages/LogsPage.tsx`
**Copy from:** `EmailHistory.tsx` (the `figure` helper, the statistics `dl`, the "filtered" line, the button and the `ConfirmDialog`, the `useEffect` that closes it on success) and `routes/emails.ts` `/stats` and `/clean`
**Scope:** The email history's statistics and clean, for the logs (the user's request). The page's **Clear logs** button goes: the new button deletes every entry when no filter is on (the user's decision).
1. `packages/core/src/schemas/logs.ts`:
   - `logStatsSchema = z.object({ entries: z.number().int(), size: z.number().int(), oldest: z.string().nullable(), newest: z.string().nullable(), byLevel: z.object({ info: z.number().int(), success: …, warn: …, error: … }) })`;
   - `deleteLogsSchema = z.object({ expected: z.number().int().min(0) })`;
   - `deleteLogsResultSchema = z.object({ deleted: z.number().int() })`;
   - export the types.
2. `apps/server/src/routes/logs.ts`:
   - move the `listPage` options into one `const options` used by the list and by `const whereOf = (q) => listWhere(q, options)`;
   - `GET /stats` (querystring: the list query): `count()`, `coalesce(sum(size), 0)`, `min(time)`, `max(time)` and a `GROUP BY level` count over `whereOf(req.query)`, every level present in `byLevel` (0 when none);
   - `POST /delete` (querystring: the list query, body `deleteLogsSchema`, responses 200 and 409): count the matching rows, then 409 `logs_changed` "The logs changed; check the new count" with `{ count }` when it isn't `expected`, else delete them in the same synchronous run and answer `{ deleted }`;
   - remove `DELETE /`;
   - the rights: `/api/logs` is `settings.logs` already in `lib/auth.ts`; check both new routes fall under that rule.
   The delete itself isn't logged: the request line (Step 46c) says `Ran logs/delete`, and `/api/logs` is skipped anyway. Leave it so.
3. `apps/web/src/lib/logs.ts` (new): `useLogStats(query)` and `useDeleteLogs(query)`, copies of `useSentEmailStats` and `useCleanEmails` (query keys `["logs", "stats", filters]`; on success and on a 409 `logs_changed` invalidate `["logs"]`). Reuse `filtersOf` from `lib/emails.ts` (move it to `lib/list.ts` if importing it from emails reads wrong, and update its import there).
4. `LogsPage.tsx`:
   - remove the **Clear logs** button, its `ConfirmDialog` and the `clear` mutation;
   - under the `DataTable`, a block like the email statistics: a title `logs:stats.title`; the line `logs:stats.filtered` when a filter is on; and a `dl` with Entries (`formatNumber`), Size (`formatBytes`), Oldest and Newest (`formatDateTime`, "—" when none), and one figure per type (labels `LEVEL_LABELS`, the same as the Type column);
   - then a danger `Button` `logs:delete.button` (`{{count}}` = `entries`, plural keys), disabled at 0; it opens a destructive `ConfirmDialog` titled the same, with the description `logs:delete.body` plus `logs:delete.all` when no filter is on plus `logs:delete.changed` after a 409, and the error line `logs:delete.error` on any other failure. Copy the email one line by line.
   - The empty state stays as it is.
5. `logs.json`: remove `clear`, `clearTitle`, `clearConfirm`; add the keys below.
**i18n:** `logs:stats.title` "Statistics" · `logs:stats.filtered` "These figures are for the entries the filters match." · `logs:stats.entries` "Entries" · `logs:stats.size` "Size" · `logs:stats.oldest` "Oldest" · `logs:stats.newest` "Newest" · `logs:delete.button_one` "Delete {{count}} entry" · `logs:delete.button_other` "Delete {{count}} entries" · `logs:delete.body_one` "{{count}} log entry is deleted. This can't be undone." · `logs:delete.body_other` "{{count}} log entries are deleted. This can't be undone." · `logs:delete.all` "No filter is on, so this deletes every entry." · `logs:delete.changed` "The logs changed in the meantime. Check the new count and confirm again." · `logs:delete.error` "Couldn't delete the entries." · removed: `logs:clear`, `logs:clearTitle`, `logs:clearConfirm`
**Tests:** `apps/server/src/logs.test.ts`: replace "lists with filters and sort, and clears" with "statistics and delete follow the filters": rows of two levels and two modules → `/stats` with no filter (entries, `size` = the sum of their sizes, `byLevel`), with `level=error` (only those); `POST /delete?level=error` with the right `expected` deletes only them; with a wrong `expected` → 409 `logs_changed` and nothing deleted; `DELETE /api/logs` is gone (404) · e2e `e2e/logs.e2e.ts`: after the entries exist, the statistics show **Entries**; filter Type = Warning, the button reads "Delete 1 entry", confirm → the warning row is gone and the info rows stay; clear the filter: the dialog says "No filter is on, so this deletes every entry."
**Docs:** `wiki/Logs.md`: replace "### Clear logs" with "### Statistics and delete" (what the figures are, that they follow the filters, the button and its dialog, the delete with no filter on removes everything, "logs changed" asks again); "Keep the log small" in Common tasks: filter, then delete · screenshots: no (Step 45 retakes the Logs tab)
**Checks:** `pnpm check:changed --step 46f --e2e e2e/logs.e2e.ts`
**Done when:** the Logs page shows statistics for the filtered entries (count, size, oldest, newest, per type) and deletes exactly the entries the filters match after a confirmation with the count; the header's Clear logs is gone
**Commit:** `feat(logs): statistics and delete the filtered entries`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · e2e locator regex (`entries?` never matched "entry"), a misplaced doc comment in schemas/logs.ts


### Step 46g - Alert when the logs grow large while rotation is off: every N MB (100 by default), again after a dismiss
**Status:** verified
**Local builder:** none (a new alert kind rebuilds the alerts table) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 46 (sizes) and Step 46f (the delete that must recount)
**Read first:** `packages/db/migrations/0176_slot_without_spool.sql` (the alerts rebuild that keeps `alert_states`, and the Admin role's subscription) and its test `describe("migration 0176")` in `packages/db/src/schema.test.ts` · `apps/server/src/alerts/evaluate.ts` lines 66-100 (`ONE_SHOT`: this kind is not one), 151-330 (`conditions`, the `slot_without_spool` block), 415-530 (`textOf`), 592-640 (`evaluateAlerts`) · `packages/core/src/schemas/roles.ts` lines 330-360 (a kind's `needs`, `condition`, `default`) · `apps/web/src/pages/alerts/AlertsPage.tsx` lines 250-345 and 586 · `apps/web/src/pages/settings/AlertKindsEditor.tsx` line 43 · `apps/server/src/lib/logSink.ts`
**Copy from:** every place `slot_without_spool` is named (`grep -rn "slot_without_spool" apps packages --include=*.ts --include=*.tsx --include=*.json`), for `logs_large`
**Scope:** A condition alert (not a one-shot), keyed by the step the logs have reached (a multiple of Logs settings' **Size warning**, `logSizeWarningMb`, Step 46), so dismissing one doesn't stop the next (the user's rule). Only while **Log rotation** is off and the warning isn't **No warning**: with rotation on, old entries are removed and no warning is ever raised (the user's rule).
1. **Kind:** `packages/core/src/schemas/enums.ts` adds `"logs_large"` at the end of `ALERT_KINDS`. `roles.ts`: `logs_large: { needs: (p) => p["settings.logs"], condition: true, default: "app" }`, commented "The logs passed another Size warning step with rotation off (6.8.0 Step 46g): who can clean them."
2. **Migration:** `pnpm db:generate` rebuilds `alerts` for the CHECK. Copy 0176 by hand around it: keep `alert_states` in `__keep_alert_states` first and put it back after. At the end: `UPDATE roles SET alert_kinds = json_set(alert_kinds, '$.logs_large', 'app') WHERE built_in = 'admin';` (in the app, not notify: the user's choice).
3. **Running total:** `logSink.ts` `createLogSink` keeps `let bytes: number | null = null`.
   - `bytes()` returns it, reading `SELECT coalesce(sum(size), 0) FROM logs` the first time;
   - `recount()` sets it back to `null`;
   - each insert adds the row's `size` when `bytes` isn't `null`.
   `app.ts`: call `sink?.recount()` after `pruneLogs` (the cron and the startup prune). `routes/logs.ts`: `logsRoutes(db, onDeleted = () => {})` calls `onDeleted()` after `POST /delete`; `app.ts` passes `() => sink?.recount()`.
4. **Condition:** `evaluateAlerts` gets a last parameter `logBytes = 0`, passed on to `conditions`. `app.ts`'s `evaluate` passes `sink ? sink.bytes() : 0`.
   - In `conditions`, read `const { logRotation, logSizeWarningMb: every } = readPreferences(db);`. Only when `!logRotation && every !== null`: `const MB = 1024 * 1024; const step = Math.floor(logBytes / (every * MB)) * every;` (the same 1024 base as the web's `formatBytes`).
   - When `step >= every`: `add({ kind: "logs_large", severity: "warning", module: "system", task: "logs-size", entityType: "logs", entityId: String(step), context: { mb: step } })`.
   - With rotation on or No warning, nothing is added, so an open `logs_large` is resolved by the next check.
   Worked examples (rotation off, every 100):
   - 99 MB → no alert;
   - 130 MB → alert `100` ("more than 100 MB"), which the user dismisses;
   - 180 MB → still key `100`, the dismissed row stays and nothing new is raised;
   - 205 MB → key `100` is no longer found, so it is resolved, and a new alert `200` is raised, unread;
   - the user deletes entries down to 40 MB → alert `200` is resolved.
   Other settings:
   - every 250, 600 MB → alert `500`;
   - rotation turned on while alert `500` is open → resolved at the next check, and none is raised again, whatever the size;
   - rotation off with No warning (`null`) at 900 MB → no alert.
   The logs also grow between writes (the evaluate after each write and on its schedule picks it up); no new timer. A preferences save already triggers an evaluate if `app.ts` calls `evaluate` after writes; check that a `PATCH /api/preferences` does, else call it there for the log keys.
5. **Texts:**
   - `textOf`: `case "logs_large": return { title: "Logs are large", body: \`The logs take more than ${c.mb} MB\` };`
   - `AlertsPage.tsx`: the kind's text `t("alerts:kinds.logs_large", { mb: Number(c.mb) })`, linked (`textLink`) to `/settings/logs`, and its `kindNames` entry;
   - `AlertKindsEditor.tsx`: its `kindNames` entry.
**i18n:** `alerts:kindNames.logs_large` "Logs are large" · `alerts:kinds.logs_large` "The logs take more than {{mb}} MB. Delete old entries on the Logs page, or turn on Log rotation in Logs settings."
**Tests:** `packages/db/src/schema.test.ts`: `describe("migration <the new number>")` copying 0176's: an alert and its `alert_states` row survive; the Admin role has `logs_large: "app"`; the count test near line 936 (`toHaveLength(28)`) becomes 29 with the comment extended · an alerts test (`grep -ln "evaluateAlerts" apps/server/src/*.test.ts`): Scope 4's worked examples, with `logRotation: false` saved first, calling `evaluateAlerts` with `logBytes` at 99, 130, 180 (after dismissing), 205 and 40 MB, checking the open rows' `entityId` and `dismissedAt`; then every 250 at 600 MB → `500`; rotation on → resolved and none raised; No warning at 900 MB → none · `apps/server/src/logs.test.ts`: `sink.bytes()` equals the sum of `size` after inserts, and after `POST /delete` and `pruneLogs` it reads the new sum · `apps/server/src/auth.test.ts` if it lists kinds per role (it names `slot_without_spool`): add the new kind
**Docs:** `wiki/Alerts.md` "Which alerts exist": a row **Logs are large**, under System, only while Log rotation is off: raised at the **Size warning** step (100 MB by default), then again at every further step after a dismiss, resolved when the logs shrink back or rotation is turned on · `wiki/Logs.md` "Limits and tips": the alert, that rotation on never warns, and that the size is the stored entries (the database file is somewhat larger) · `docs/adr/0016-roles-permissions-alerts.md`: the kind in its list (amend "6.8.0 Step 46g") · `docs/architecture.md`: where the alert kinds or the log sink are described, the running total · screenshots: no
**Checks:** `pnpm check:changed --step 46g --e2e e2e/alerts.e2e.ts` (if that spec doesn't exist, the alerts e2e `grep -l "Alerts" e2e/*.e2e.ts` finds)
**Done when:** with Log rotation off, past each Size warning step (100 MB by default) users with the Logs right get "Logs are large" in the app; once dismissed it comes back only at the next step; deleting entries below the step, choosing No warning or turning rotation on resolves it; with rotation on no warning is raised; upgraded installs keep their alerts and states
**Commit:** `feat(alerts): warn at each size step while log rotation is off`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the size in the alert text goes through the `number` formatter (`{{mb, number}}`)


### Step 47 - Email history: remove "Delete messages", keep Delete attachments and Delete emails
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/emails/EmailHistory.tsx` (all: `ACTIONS`, the Clean up buttons and their dialog) · `packages/core/src/schemas/sentEmails.ts` lines 82-104 (`sentEmailStatsSchema.cleanable`, `CLEAN_EMAIL_ACTIONS`) · `apps/server/src/routes/emails.ts` lines 123-142 (`targets`) and 186-298 (`/stats`, `/clean`) · `apps/server/src/emails.test.ts` lines 201-226, 267-348, 403-419 and 450-462
**Copy from:** nothing new: this step only removes the `content` action, everywhere it is named (`grep -rn '"content"\|contents\|contentBody\|Delete messages' apps/web/src/pages/emails apps/web/src/locales/en/emails.json apps/server/src/routes/emails.ts apps/server/src/emails.test.ts packages/core/src/schemas/sentEmails.ts e2e/emails.e2e.ts wiki/Emails.md docs/architecture.md`)
**Scope:** The email history's **Clean up** offers only **Delete attachments** and **Delete emails** (the user's rule: deleting an email's message while keeping its attachments has no use). The action goes from the API too, so nothing can still do it. Emails whose message was already deleted by an earlier version keep showing "The message was deleted on {date}." and keep Send again disabled: the `contentRemovedAt` column, `email_content_removed` on Send again and the `emails:detail` texts `contentRemoved` / `contentMissing` stay untouched. **Messages size** in the statistics stays.
1. `packages/core/src/schemas/sentEmails.ts`:
   - `CLEAN_EMAIL_ACTIONS = ["attachments", "emails"] as const`;
   - `cleanable: z.object({ emails: count, attachments: count })` (no `contents`).
2. `apps/server/src/routes/emails.ts`:
   - `targets`: remove the `content:` entry (only `emails` and `attachments` are left);
   - `/stats`: remove `contents: targets(db, "content", mine).length,` from `cleanable`;
   - `/clean`: the transaction becomes `if (action === "emails") db.delete(emails).where(among(emails.id, ids)).run(); else removeFiles(isNull(emailAttachments.cid));` (the old `else` branch that cleared `html`/`text` and set `contentRemovedAt` goes). Drop imports that are no longer used (`or`, `isNotNull` if nothing else uses them; `pnpm lint` tells).
3. `apps/web/src/pages/emails/EmailHistory.tsx`: remove the `content` entry from `ACTIONS` (two buttons are left, in the order Delete attachments, Delete emails). Nothing else changes in the file.
4. `apps/web/src/locales/en/emails.json` `history.clean`: remove `content`, `contentBody_one`, `contentBody_other`. Keep `stats.contentSize` and the detail page's `contentRemoved` / `contentMissing`.
**i18n:** removed: `emails:history.clean.content`, `emails:history.clean.contentBody_one`, `emails:history.clean.contentBody_other` · nothing added
**Tests:** `apps/server/src/emails.test.ts`:
- the `cleanable` objects at lines 211, 218, 455 and 460 lose `contents`;
- remove the test "deletes the message and the pictures inside it, and keeps the line and its files" (line 293);
- in "deletes nothing when another number matches than was confirmed" loop over `["emails", "attachments"]` only, and add after the loop: `expect((await clean("content", 0)).statusCode).toBe(400);` (the helper at line 128), before the existing checks that nothing changed;
- in "refuses without the message, …" (line 415) replace `await clean("content", 1, "type=quote");` with a direct update that stands for an email cleaned by an older version: `db.update(schema.emails).set({ html: null, text: null, contentSize: 0, contentRemovedAt: new Date().toISOString() }).where(eq(schema.emails.id, ids.quote)).run();` (the 409 `email_content_removed` check after it stays).
e2e `e2e/emails.e2e.ts` lines 880-887: replace the "Delete messages" block with `await page.goto("/settings/emails");` and `await expect(history.getByRole("button", { name: /Delete messages/ })).toHaveCount(0);` plus a check that `history.getByRole("button", { name: /Delete emails/ })` is visible.
**Docs:** `wiki/Emails.md`:
- "### Cleaning": "offers three actions" → "offers two actions"; remove the **Delete messages** row of the table;
- line 207: "An email whose message was deleted says …" → "An email whose message was deleted by a version before 6.8 says …" (keep the rest);
- line 209 ("without the message it is disabled and says why") stays.
`docs/architecture.md` line 446: `{ action: "attachments" | "content" | "emails", expected }` → `{ action: "attachments" | "emails", expected }`. Screenshots: no (Step 45 retakes `wiki-emails-settings.png`).
**Checks:** `pnpm check:changed --step 47 --e2e e2e/emails.e2e.ts`
**Done when:** Settings → Emails → Email history's Clean up shows only Delete attachments and Delete emails; `POST /api/emails/clean` refuses `action: "content"` with 400; an email whose message an older version deleted still says so and can't be sent again; `wiki/Emails.md` lists two actions
**Commit:** `feat(emails): the history cleans attachments or whole emails, no longer messages alone`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (the first verify run stopped on a dirty tree, not on the step)


### Release 6.8.0-alpha.2 - Alpha release of the verified 6.8.0 steps
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none
**Needs:** none
**Scope:** `/release alpha 6.8.0-alpha.2`: ships every verified step since alpha.1 (Steps 46 to 47, with 46b to 46g; 26, 26b, 30 and 31 were in alpha.1); the steps still open stay for later.
**Done when:** the alpha tag `v6.8.0-alpha.2` is pushed and the release workflow is green.

### Step 48 - Scan: "Code not found" shows the code the app read, so the user can check it
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx` lines 373-400 (`add`: `setPanel(scanned)`, `ScanCode` is `{ kind, code }`) and 682-690 (the **Code not found** panel's start) · `apps/web/src/pages/filament/CatalogForms.tsx` lines 405-420 (the Codes table's `code` cell: a barcode shown without its leading 0) · `apps/web/src/lib/filamentCodes.ts` · `e2e/scan.e2e.ts` lines 214-241
**Copy from:** the `code` cell of `ColorCodeList` in `CatalogForms.tsx` (how a barcode is shown), moved into a helper both use
**Scope:** A code the Catalog and the database don't have opens the **Code not found** panel, but today the panel never says which code was read; a camera or a photo can misread one. The panel now says it first, so the user can check it against the box (the user's rule).
1. `apps/web/src/lib/filamentCodes.ts`: add and export
   `/** A code as printed: a barcode is stored with 14 digits and shown without its first when that is 0 (ADR-0029). */ export const shownCode = (kind: string, code: string) => (kind === "gtin" && code.startsWith("0") ? code.slice(1) : code);`
2. `CatalogForms.tsx`, `ColorCodeList`'s `code` cell: replace `{c.kind === "gtin" && c.code.startsWith("0") ? c.code.slice(1) : c.code}` with `{shownCode(c.kind, c.code)}` (move the comment to the helper; nothing else changes).
3. `ScanPage.tsx`, the panel (`{panel && (<Section title={t("filament:scan.notFoundTitle")}>`): as the first child of its `grid gap-4` div, before the `notFoundBody` paragraph:
   `<p><Trans i18nKey="filament:scan.readCode" values={{ code: shownCode(panel.kind, panel.code) }} components={{ code: <span className="font-mono font-semibold" /> }} /></p>` (`panel` is the `ScanCode`, `{ kind, code }`; copy how other `<Trans>` uses in the app are written: `grep -rn "<Trans" apps/web/src | head`), then `<p className="text-muted">{t("filament:scan.readCodeHint")}</p>`.
   The `notFoundBody` paragraph stays after them.
**i18n:** `filament:scan.readCode` "The app read <code>{{code}}</code>." · `filament:scan.readCodeHint` "Check it against the box: if it's wrong, scan it again or type it."
**Tests:** e2e `e2e/scan.e2e.ts`, "scan: a code not found is identified once…" (line 214): after `Code not found` is visible, `await expect(page.getByText("The app read 6977252427500.")).toBeVisible();` (typed as 13 digits, stored as 14, shown as 13) and the hint line · `CatalogForms`' codes table still shows `6977252427500` (the existing check in `e2e/filament-catalog.e2e.ts` covers it)
**Docs:** `wiki/Filament.md` "Scan codes to add spools", item 5: after "opens a panel under the field, **Code not found**", add that it first shows the code the app read (a barcode as printed, without the leading 0), to check against the box, with **Check it against the box: if it's wrong, scan it again or type it.** · screenshots: no (Step 45 retakes `wiki-scan.png`)
**Checks:** `pnpm check:changed --step 48 --e2e e2e/scan.e2e.ts e2e/filament-catalog.e2e.ts`
**Done when:** scanning or typing a code found nowhere shows "The app read 6977252427500." at the top of the Code not found panel, with the check-it hint; the color's Codes table shows barcodes as before
**Commit:** `feat(filament): the Code not found panel shows the code that was read`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 49 - Catalog → Filament colors: a Color filter and order
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/filament/Catalog.tsx` lines 196-245 (the `Section<FilamentColor>`: its `color` column has `sort: "colorName"` and no `filter`) · `packages/core/src/schemas/filament.ts` lines 54-74 (`filamentColorSortFields`, `filamentColorFilters`: `colorName` is a text filter already) · `apps/server/src/routes/catalog.ts` lines 433-472 (`filamentColorsRoutes`: sorts and filters by `colorName` already) · `e2e/filament-catalog.e2e.ts` lines 54-63
**Copy from:** the `name` column of the `Section<FilamentName>` in the same file (`sort: "name", filter: "name"`: the title column's text filter is the list's search box)
**Scope:** The Filament colors list has no way to find a color by its name: its **Color** column (the title column, the first) has no filter, so the **Filters & Order** card has no search box. The API filters and sorts by `colorName` already; only the web column lacks it.
1. `Catalog.tsx`, the `Section<FilamentColor>` `color` column: add `filter: "colorName",` after `sort: "colorName",`. It is the title column (first), so its text filter becomes the card's search box.
2. Order: the column already sorts by `colorName`; check in the running app (`pnpm dev`, Catalog → Filament → Filament colors → Filters & Order) that **Order** offers **Color** with both directions. If it doesn't, the cause is in how `DataTable.tsx` lists the title column's sort: fix it there only if it is one line, else write it in the Handoff's Doubts.
3. Nothing else: no server or core change.
**i18n:** none
**Tests:** e2e `e2e/filament-catalog.e2e.ts`, the first test, after the visit of `/catalog/filament` (line 59): add a second color under "PLA Matte" through the API (`page.request.post("/api/filament-colors", { data: { nameId, colorName: "Sky", colorHex: "#87ceeb" } })`, with `nameId` from `GET /api/filament-names`), then `await searchList(page, "Color", "plu")` (the helper `list-cards.e2e.ts` and other specs import; `grep -rn "export async function searchList" e2e`) scoped to `#filament-colors` if the helper takes a scope, and expect the `Plum` link visible and `Sky` gone; clear it, set Order to **Color** descending (copy how another spec picks an order: `grep -rn "Order" e2e/list-cards.e2e.ts | head`) and expect `Sky` before `Plum`
**Docs:** `wiki/Catalog.md` "Filament colors": a line under the table, as other list sections have it: "Search, filter and sort in **Filters & Order** above the list: the search finds a color by its name; **Color**, **Name** and **Brand** sort and **Name**, **Brand** and **Source** filter." (check each claim against the columns) · screenshots: no
**Checks:** `pnpm check:changed --step 49 --e2e e2e/filament-catalog.e2e.ts`
**Done when:** Catalog → Filament → Filament colors' Filters & Order has a search box that finds colors by name, and its Order offers Color
**Commit:** `feat(catalog): search and order filament colors by color name`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 50 - Filament page: the Spool column becomes Color, sorted by color name, and a Number column
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/filament/FilamentPage.tsx` lines 120-150 (the `filament` column) · `apps/web/src/lib/filament.ts` lines 108-123 (`spoolName`, `spoolTitle`) · `packages/core/src/schemas/filament.ts` lines 346-372 (`spoolSortFields`, `spoolFilters`) · `apps/server/src/routes/filament.ts` lines 177-217 (`GET /spools`: `sort`, `filters`) · `apps/server/src/lib/catalog.ts` lines 288-304 (`spoolLabel`, `spoolLine`, `spoolName`) · `e2e/list-cards.e2e.ts` lines 505-540 · `wiki/Filament.md` lines 34-49
**Copy from:** the `name` sort in `GET /spools` (`sql\`... COLLATE NOCASE\``) for the new sort key; the `remaining` column in `FilamentPage.tsx` for a `numeric` column
**Scope:** The user's rules: the list's first column is called **Color** and sorts by the color's name; a **Number** column keeps the order by number (the user's choice, so number order isn't lost).
1. `packages/core/src/schemas/filament.ts` `spoolSortFields`: add `"colorName"` after `"number"`.
2. `apps/server/src/routes/filament.ts`, `GET /spools` `sort`: add, after `number`,
   `// By the color's name as shown (its hex without one) (6.8.0 Step 50).` `colorName: sql\`coalesce(nullif(${spools.colorName}, ''), ${spools.colorHex}) COLLATE NOCASE\`,`.
   `filters` stays: `filament` (the whole name with the number) is still the search box.
3. `FilamentPage.tsx`, the `filament` column becomes:
   - `header: t("filament:spools.color")` ("Color"), `sort: "colorName"`, `filter: "filament"` (unchanged);
   - its cell keeps the `ColorChip` and the link to the spool, whose text is now the color alone: `{s.colorName || s.colorHex}`.
   Right after it, a new column: `{ id: "number", header: t("filament:spools.number"), numeric: true, cell: (s) => String(s.number).padStart(3, "0"), sort: "number" }`.
   `defaultSort` stays `remainingGrams`.
4. `apps/web/src/lib/filament.ts`: remove `spoolTitle` (no other user: `grep -rn spoolTitle apps/web/src`), and its import in `FilamentPage.tsx`. `apps/web/src/locales/en/filament.json`: remove `spools.shortName`; remove `spools.spool` only if `pnpm i18n:check` reports it unused (`SliceSetup.tsx` uses `projects:` keys, not this one).
5. The spool's page title, the archive dialogs and everything else keep `spoolName` ("012-Bambu Lab PLA Matte Scarlet Red").
**i18n:** reused: `filament:spools.color` "Color", `filament:spools.number` "Number" · removed: `filament:spools.shortName` (and `filament:spools.spool` if unused)
**Tests:** `apps/server/src/filament.test.ts`: `GET /api/filament/spools?sort=colorName` returns spools colored "Scarlet Red", "plum" and one without a color name (`#00ff00`) as `#00ff00`, `plum`, `Scarlet Red` (no case, the hex for a spool without a name), and `sort=-colorName` the other way; `sort=number` still works · e2e `e2e/list-cards.e2e.ts` lines 521-533: the link's name is `Plum` (not `001-Plum`), the headers `Color` and `Number` are visible (not `Spool`), `searchList(page, "Color", "acme")`, the card's title link reads `Plum` and the card has a `Number` label with `001`; `grep -rn "001-\|columnheader.*Spool" e2e/*.e2e.ts` for any other spec on the `/filament` list (e.g. `e2e/review-tables.e2e.ts` line 89 checks that a review table has no Spool header: leave it)
**Docs:** `wiki/Filament.md` "Spools list" → "Columns": the **Spool** row becomes **Color** ("A colour tile and the colour's name, for example `Scarlet Red`. It opens the spool's page. …" keep the tile's hover and copy text), a new **Number** row ("The spool's number, for example `012`"); the paragraph under the table: **Color** sorts by the colour's name, **Number** by the number; the search (the **Color** filter) still finds a number such as `012` or a word of the whole name · screenshots: no (Step 45 retakes the Filament page's)
**Checks:** `pnpm check:changed --step 50 --e2e e2e/list-cards.e2e.ts`
**Done when:** the Filament page's spool list starts with a Color column (tile and color name, linking to the spool) that sorts by color name, then a Number column that sorts by number; searching `012` or `red` still finds the spool
**Commit:** `feat(filament): the spool list's Color column sorts by color name, and a Number column`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 51 - Spool page: barcode and filament code, the color name linked, and Copy hex
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 48 (`shownCode` in `lib/filamentCodes.ts`)
**Read first:** `apps/web/src/pages/filament/SpoolDetailPage.tsx` lines 200-245 (the details card's `dl`) · `apps/web/src/lib/filamentCodes.ts` (`useFilamentCodes`, and `shownCode` after Step 48) · `apps/web/src/components/CopyButton.tsx` · `apps/web/src/lib/auth.ts` line 34 (`useCan`) · `apps/web/src/router.tsx` line 569 (`/filament/colors/$id/edit`) · `e2e/filament-catalog.e2e.ts` lines 65-end (the second test: a spool made from a Catalog color)
**Copy from:** `SpoolPreset` in `SpoolDetailPage.tsx` (a value linked to its page with `textLink`); `CopyButton` as `HubPage.tsx` line 276 uses it
**Scope:** The **Spool details** card shows what the user asked for, all from data the app has: a spool made from a Catalog color keeps its `colorId` (ADR-0029), and that color's codes are `GET /api/filament-codes?colorId=` (readable with Filament read).
1. **Color name linked:** the `colorName` `Info` shows, when `spool.colorId` is set and `useCan("catalog", "read")`, a `<Link to="/filament/colors/$id/edit" params={{ id: spool.colorId }} className={textLink}>` with `spool.colorName ?? spool.colorHex` as its text; else the text as today (`spool.colorName ?? none`).
2. **Copy hex:** the `color` `Info` becomes `<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{spool.colorHex}</span><CopyButton value={spool.colorHex} label={t("filament:detail.copyHex")} /></span>`. `CopyButton` already says Copied / failed in its own live region.
3. **Codes:** a component `SpoolCodes({ colorId })` in the same file calls `useFilamentCodes(colorId ?? "")` (the hook is disabled for `""`). Two new `Info` rows right after **Color**:
   - **Barcode** (`t("filament:catalog.codes.kinds.gtin")`): the color's `gtin` codes, each `shownCode(c.kind, c.code)`, joined with `formatList` (`lib/format.ts`);
   - **Filament code** (`t("filament:catalog.codes.kinds.article")`): its `article` codes, as they are, joined the same way.
   Either one shows `none` ("Not set") without a color or without such a code. `other` codes are not shown. Render both rows from one `SpoolCodes` returning a fragment of the two `Info`s, so the hook runs once.
4. Nothing changes in the API.
**i18n:** `filament:detail.copyHex` "Copy hex" · reused: `filament:catalog.codes.kinds.gtin` "Barcode", `filament:catalog.codes.kinds.article` "Filament code"
**Tests:** e2e `e2e/filament-catalog.e2e.ts`, "a spool picks its filament from the Catalog's colors": before the spool is made, give its color a barcode `6977252427500` and a filament code `11204` through `POST /api/filament-codes` (body `{ colorId, kind, code }`); after the save, open the spool's page and check: `Barcode` row reads `6977252427500`, `Filament code` row `11204`, the color name is a link whose `href` ends with `/filament/colors/<colorId>/edit`, and **Copy hex** is a button (grant `clipboard-write` with `page.context().grantPermissions(["clipboard-read", "clipboard-write"])` as other specs do — `grep -rn grantPermissions e2e | head -2` — and expect `Copied` after a click, using the text of `common:copy.copied`)
**Docs:** `wiki/Filament.md` "Spool details card" table: the **Color name** row says it opens the Catalog color the spool was made from (with the right to read the Catalog); **Color** says the hex code with **Copy hex**; new rows **Barcode** and **Filament code**: the codes of the spool's Catalog color (a barcode as printed), **Not set** for a spool without a Catalog color · screenshots: no (Step 45 retakes `spool.png`)
**Checks:** `pnpm check:changed --step 51 --e2e e2e/filament-catalog.e2e.ts`
**Done when:** a spool made from a Catalog color shows its barcodes and filament codes, its color name links to that color's page, and Copy hex copies the hex; a spool entered without a color shows Not set for both codes and no link
**Commit:** `feat(filament): the spool page shows its codes, links its color and copies the hex`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 52 - Edit filament color: three columns, the save bar at the end, and a link to the color's database page
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 48 (it changes `CatalogForms.tsx` first)
**Read first:** `apps/web/src/pages/printers/CatalogForms.tsx` lines 215-332 (`CatalogForm`: the form, its `SaveBar`, then `props.below`) · `apps/web/src/components/SaveBar.tsx` lines 52-112 (`onSave`: Save is then a plain button) and 241-260 (`useFormDirty`'s `ref` is the form's) · `apps/web/src/pages/filament/CatalogForms.tsx` lines 272-355 (`FilamentColorFormPage`, `FilamentColorFields`) · `apps/server/src/lib/scanLookup.ts` lines 226-260 (`suggest`: the database's page for a brand, material, name and color, `level: "color"` when the copy has the color) · `apps/web/src/lib/scan.ts` line 25 (`suggestCode`) · `apps/web/src/pages/catalog/sources.tsx` (`sourceLabel`)
**Copy from:** `SuggestDialog.tsx`'s `useQuery({ queryKey: ["scan", "suggest", query], queryFn: () => suggestCode(query) })` for the link's lookup
**Scope:** Three of the user's requests for the color's page (`/filament/colors/$id/edit`):
1. **Save bar at the end** (all Catalog forms share `CatalogForm`, so all get it; a form with nothing `below` looks as before). In `printers/CatalogForms.tsx` `CatalogForm`:
   - take the `<SaveBar … />` out of the `<form>` and render it after `{props.below?.(row)}`, with `onSave={() => form.ref.current?.requestSubmit()}` added (`requestSubmit` runs the form's checks and its `onSubmit`, as the old submit button did) and `className="mt-4"`;
   - it stays a direct child of the page's fragment, never in a `div` of its own (CLAUDE.md: it must stay in view).
   The Codes card's own fields are outside the form, so they never make the page dirty (as today).
2. **Three columns:** `CatalogForm` gets a prop `columns?: 3` ("The fields side by side on a wide screen, a third each"). With it the form's class is `grid gap-4 lg:grid-cols-3` instead of `grid gap-4 sm:max-w-md`, and the error `<p>` gets `lg:col-span-3`. `FilamentColorFormPage` passes `columns={3}`: Filament name, Color name and Color then sit in one row from `lg` up, one under the other below it. No other form passes it.
3. **Link to the database:** in `FilamentColorFormPage`, `below={(row) => (<>{row && <DatabaseLink color={row} />}<ColorCodes color={row} /></>)}`. `DatabaseLink` (same file):
   - only when `color.source` is set and isn't `"hand"` (a color a filament database synced; names and colors come only from one, see `sync.ts` line 1411);
   - `useQuery` on `suggestCode({ brand: color.brand, material: color.material, name: color.name, color: color.colorName })`, `retry: false`;
   - shows, only when the answer's `level === "color"`, `<p className="mb-4"><a href={data.url} target="_blank" rel="noreferrer" className={textLink}>{t("filament:catalog.colors.databasePage", { source: sourceLabel(t, color.source) })}</a></p>`; anything else (another level, an error such as 403 or 404 `no_database`) shows nothing.
   Brand-agnostic: no adapter id is named; `sourceLabel` gives the database's name.
**i18n:** `filament:catalog.colors.databasePage` "View this color in {{source}}"
**Tests:** e2e `e2e/filament-catalog.e2e.ts`, the first test: on the color's page at 1280 px, the three fields' boxes share one row (`boundingBox()` of `Filament name`, `Color name` and `Color`: same `y`, increasing `x`); the `Save` button sits below the Codes card (`boundingBox().y` of Save > the Codes heading's); change the color name, press Save, and the URL is back on `/catalog/filament#filament-colors` (save still works); at 390 px the fields are one under the other and nothing scrolls sideways. A hand-made color shows no "View this color in" link (`toHaveCount(0)`). The link itself with a database copy: in `e2e/scan.e2e.ts` the OFD stub (`ofdStub()`) gives one; after the test "a code not found is identified once…" saves its spool, the Plum color exists from the database: open it from Catalog → Filament colors and expect the link `View this color in Open Filament Database` with an `href` that ends in the color's slug path (check what `suggest` returns for the stub's Plum: `/brands/…/…/…/plum` or similar) · `apps/web` unit tests for `CatalogForm` if any (`grep -rln "CatalogForm" apps/web/src --include=*.test.tsx`)
**Docs:** `wiki/Catalog.md` "Filament colors": the color's form puts **Filament name**, **Color name** and **Color** side by side on a wide screen; a color from the Open Filament Database has **View this color in Open Filament Database**, which opens its page there; the **Save** bar sits at the end of the page, under the Codes card ("Forms" section if it says where Save is) · screenshots: no (Step 45 retakes the Catalog shots)
**Checks:** `pnpm check:changed --step 52 --e2e e2e/filament-catalog.e2e.ts e2e/scan.e2e.ts e2e/catalog.e2e.ts`
**Done when:** on a filament color's page the three fields share a row on desktop; the save bar is the page's last element, under the Codes card, and still saves; a color from the database links to its page there; the other Catalog forms save as before
**Commit:** `feat(catalog): the filament color form in three columns, its save bar last, and its database link`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 53 - Edit filament color: edit a code's weight and refill, and suggest the correction to the database
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 52 (same file, `CatalogForms.tsx`)
**Read first:** `apps/web/src/pages/filament/CatalogForms.tsx` `ColorCodeList` (the actions column, `canSuggest`, the `SuggestDialog`) · `apps/web/src/lib/filamentCodes.ts` (`useSuggestFilamentCode`: a PATCH) · `apps/server/src/routes/filamentCodes.ts` lines 96-112 (`PATCH /:id` takes `grams`, `refill`, `suggestedAt`) · `apps/web/src/pages/filament/SuggestDialog.tsx` lines 1-70 (the dialog closes at once when `known`) · `packages/core/src/schemas/filament.ts` lines 160-182 (`scanSuggestQuerySchema`, `scanSuggestSchema`) · `apps/server/src/lib/scanLookup.ts` lines 216-260 (`knownCode`, `suggest`) · `apps/server/src/scanLookup.test.ts` line 293 on (`describe("the suggest link (Step 26)")`)
**Copy from:** the `FormDialog` in `ScanPage.tsx` line 901 (a small form in a dialog with Save and Cancel); `AddCode` in `CatalogForms.tsx` (the weight field and the Refill checkbox)
**Scope:** The user's choice: Edit changes a code's **Weight** and **Refill** (the code and its kind never change, ADR-0029). After an edit the code offers **Suggest to the database** again, and the dialog then works even for a code the database copy already has, when the copy's weight or refill differ: the user sends the correction.
1. `lib/filamentCodes.ts`: `useEditFilamentCode(colorId)`, a mutation `({ id, grams, refill }) => api<FilamentCode>("PATCH", \`/api/filament-codes/${id}\`, { grams, refill, suggestedAt: null })` that invalidates `["filament-codes", colorId]` (copy `useSuggestFilamentCode`). Clearing `suggestedAt` brings the Suggest action back.
2. `ColorCodeList`: an Edit icon button (`Pencil` from lucide, label `t("filament:catalog.codes.editNamed", { code: shownCode(c.kind, c.code) })`) before the Suggest and Delete buttons in the actions cell, inside the same `Write`. It opens a `FormDialog` (title `t("filament:catalog.codes.editTitle", { code })`) holding the **Weight (g)** number field (`name="grams"`, `defaultValue={c.grams ?? ""}`, min 0, step 0.01) and the **Refill** checkbox (`name="refill"`, `defaultChecked={c.refill}`), as `AddCode` draws them. Save: `grams` empty → `null`, else `Number`; `refill` = the box is ticked; on success the dialog closes. An error shows `common:archive.errors.generic` in the dialog's `error`.
3. Core `scanSuggestQuerySchema`: add `grams: z.string().regex(/^\d+(\.\d+)?$/).optional()` and `refill: z.enum(["true", "false"]).optional()` (strings: `suggestCode` drops empty values, so `false` and `0` must not be booleans or numbers). `scanSuggestSchema`: add `/** The copy holds \`code\` with another weight or refill than the query's: a correction to suggest. */ differs: z.boolean()`.
4. `scanLookup.ts`: `knownCode` becomes `hitsOf(catalog, q)` returning the hits (`findByCode` / `findByArticle`, `[]` when no code); `known = hits.length > 0`; `differs = known && (q.grams !== undefined || q.refill !== undefined) && !hits.some((h) => (q.grams === undefined || h.grams === Number(q.grams)) && (q.refill === undefined || h.refill === (q.refill === "true")))`. Every `return` of `suggest` carries `differs`.
   Worked examples (the copy has gtin `06975337030089` with `1000` g, refill true):
   - no grams, no refill → `known: true, differs: false` (as today: nothing to suggest);
   - `grams=1000&refill=true` → `differs: false`;
   - `grams=750&refill=true` → `differs: true`;
   - `refill=false` → `differs: true`;
   - a code the copy lacks → `known: false, differs: false`.
5. `SuggestDialog.tsx`: it closes at once only when `known && !differs`. With `differs` it shows, first in the dialog, `<p>{t("filament:suggest.correction")}</p>`; the rest (details, Copy, Open the database) is as for a new code.
6. `ColorCodeList`'s `SuggestDialog` `query` adds `grams: suggesting.grams == null ? undefined : String(suggesting.grams)` and `refill: String(suggesting.refill)`. The scan page's suggest stays as it is (no weight sent, so `differs` is false there).
**i18n:** `filament:catalog.codes.editNamed` "Edit {{code}}" · `filament:catalog.codes.editTitle` "Edit code {{code}}" · `filament:suggest.correction` "The database has this code with another weight or refill. Suggest your correction."
**Tests:** `apps/server/src/scanLookup.test.ts`, the suggest `describe`: give the test copy a barcode size (`["06975337030089", "11204", 1000, 1]`) and cover Scope 4's five examples through `GET /api/filament/scan/suggest?…&code=6975337030089` · `apps/server/src/filament*.test.ts` that covers `/api/filament-codes` (`grep -ln "filament-codes" apps/server/src/*.test.ts`): `PATCH` with `{ grams: 750, refill: false, suggestedAt: null }` sets them and clears `suggestedAt` · e2e `e2e/filament-catalog.e2e.ts`, the first test: press **Edit 6977252427500**, set Weight `750` and tick Refill, Save: the row shows `750 g` and Refill `Yes` (check `formatWeight`'s text in the table)
**Docs:** `wiki/Catalog.md` "Filament colors", the Codes paragraph: the pencil on a row edits the code's weight and **Refill** (not the code itself: delete it and add it again); after an edit the code offers **Suggest to the database** again, and when the database has the code with another weight or refill the dialog says **The database has this code with another weight or refill. Suggest your correction.** · `wiki/Open-Filament-Database.md` "Helping the database": a corrected weight or refill can be suggested too · `docs/architecture.md`: where `GET /api/filament/scan/suggest` is described (`grep -n "scan/suggest" docs/architecture.md`), the `grams`/`refill` query and `differs` · `docs/adr/0029-filament-codes-and-ofd.md`: the suggest section, amended "6.8.0 Step 53" · screenshots: no
**Checks:** `pnpm check:changed --step 53 --e2e e2e/filament-catalog.e2e.ts e2e/scan.e2e.ts`
**Done when:** each code on a color's page has Edit for its weight and refill; an edited code offers Suggest again; for a code the database has with another weight or refill the dialog opens with the correction line; a code the database has with the same values still offers nothing; the scan page's suggest is unchanged
**Commit:** `feat(catalog): edit a code's weight and refill, and suggest the correction`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 54 - The filament database's weight and refill reach the codes, also on codes synced before
**Status:** verified
**Local builder:** none (repairs codes already stored) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `apps/server/src/import/filamentColors.ts` lines 115-165 (`canonCodes`: finds the row's color ids) and 196-245 (`codesOf`, `addCodes`) · `apps/server/src/integrations/catalogRows.ts` lines 27-36 and 60-85 (a color's row: `barcodes` and `articles` cells built from the sizes, plus `sizes`) · `apps/server/src/integrations/sync.ts` lines 1354-1371 (`offered`: a filament database's rows) and 1383-1387 (`repairGreySpools`: a repair during a read, and its log line) · `packages/db/src/schema.ts` lines 678-698 (`filament_codes_uq` on color, kind, code) · `apps/server/src/importFilamentColors.test.ts` line 205 (the sizes test) · `apps/server/src/ofdSync.test.ts`
**Copy from:** `repairGreySpools` and its log line in `sync.ts` (a repair the sync does while it reads)
**Scope:** **Why the codes have no weight (found while planning):** a database color's row carries each code twice: once in the `barcodes` / `articles` cells (built from the sizes, for the review) and once in `sizes` with its weight and refill. `codesOf` pushes the cells' codes first, with `grams: null, refill: false`, then the sizes' codes; `addCodes` inserts them all with `onConflictDoNothing`, so the first (empty) one wins and the size's is dropped. Every synced code lost its weight and refill: the dev database has 591 codes, all with `grams` null and none a refill; *Bambu Lab PLA Matte Marine Blue*'s `06975337030089` and `06975337031369` are refills of 1000 g in the database (bundle line 2817). The sizes test (line 205) passes only because its row has no cells. And a sync never writes a row it sees no change in (the compare looks at codes, not weights), so codes stored already stay empty even after the fix: they are repaired while the sync reads.
1. **`codesOf`**: build a `Map` keyed `` `${kind}:${code}` ``. The cells' codes go in first (`grams: null, refill: false`). Then each size's code (gtin when it parses as one, and the article):
   - not in the map, or put there by a cell → set to the size's `grams` and `refill`;
   - put there by an earlier size → `grams` stays when it isn't null, else takes this one's; `refill` becomes `earlier.refill || size.refill`.
   Return the map's values. Keep a `Set` of the keys a size set, to tell them from cell ones.
   Worked example, Marine Blue: cells `barcodes: "06975337031369, 06975337030089"`, `articles: "11600"`; sizes `[["06975337031369","11600",1000,0], ["06975337031369","11600",1000,1], ["06975337030089",null,1000,1]]` → three codes: gtin `06975337031369` 1000 g refill; article `11600` 1000 g refill; gtin `06975337030089` 1000 g refill.
2. **`addCodes`**: `.onConflictDoUpdate({ target: [filamentCodes.colorId, filamentCodes.kind, filamentCodes.code], set: { grams: sql\`coalesce(${filamentCodes.grams}, excluded.grams)\`, refill: sql\`CASE WHEN ${filamentCodes.grams} IS NULL AND excluded.grams IS NOT NULL THEN excluded.refill ELSE ${filamentCodes.refill} END\` } })`: a code stored without a weight takes the row's weight and refill; one with a weight (the user's, Step 53, or an earlier sync's) keeps both. A row without sizes (a file's cells only: `grams` null) changes nothing on a stored code.
3. **Repair:** export `fillCodeWeights(db: Db, rows: StoredRow[]): number` from `filamentColors.ts`:
   - move the color-ids query of `canonCodes` into `colorIdsOf(db, v: ImportValues): string[]` and use it in both;
   - for each row with an array `sizes`, the codes of `codesOf(row.raw, row)` that have `grams !== null`: `UPDATE filament_codes SET grams = ?, refill = ? WHERE color_id IN (ids) AND kind = ? AND code = ? AND grams IS NULL`, adding up the changes;
   - all in one `db.transaction`; returns how many codes were filled.
   `sync.ts` `offered`, in the filament database branch, after `rows` is built: `if (type === "filamentColors") { const filled = fillCodeWeights(db, rows); if (filled) log.info({ ...NORMAL, integrationId: row.id, filled }, "filament codes took the database's weight and refill"); }`.
   So the next sync of **Filament colors** (or Choose brands' read) fills every empty code of the colors it offers; a code with a weight is never touched.
4. Nothing else: no migration (the repair needs the database copy, which only the sync reads), no API change. The scan then finds the Catalog's codes with their weight and refill (`catalogHits` already returns them), so a line says **The box says 1000 g** / Refill as it does for a database hit.
**i18n:** none
**Tests:** `apps/server/src/importFilamentColors.test.ts`:
- a source row with the cells **and** the sizes (Scope 1's Marine Blue example) writes the three codes with `1000` and `true`;
- the same row applied again over codes stored with `grams` null (insert them first) fills them; over a code stored with `750`/`false` keeps `750`/`false`;
- a file row (cells only) over a stored `1000`/`true` code keeps it.
`apps/server/src/ofdSync.test.ts`: a color already in the Catalog with its codes stored empty (as an older version left them) and a sync whose rows are otherwise unchanged → after the run the codes have the copy's weight and refill, the run reports no update for the color, and a code the user set to `750` is untouched.
**Docs:** `wiki/Open-Filament-Database.md` "What it adds": the colors' codes come with the box's weight and whether it is a refill; codes synced before 6.8.0 get theirs at the next **Filament colors** sync (press **Sync** on its line if it isn't on Auto), and a weight you set yourself is kept · `docs/adr/0029-filament-codes-and-ofd.md`: a code's weight and refill from the sizes win over the cells; an empty stored code is filled, a set one kept (amended "6.8.0 Step 54") · screenshots: no
**Checks:** `pnpm check:changed --step 54`
**Done when:** a fresh sync of Filament colors stores Marine Blue's `6975337030089` and `6975337031369` as 1000 g refills; on an install with empty codes the next Filament colors sync fills them and logs how many; a weight the user set stays; scanning such a code shows the box's weight and Refill
**Commit:** `fix(catalog): the database's weight and refill reach the colors' codes`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `fillCodeWeights` reads the codes still without a weight first and only looks up the colors that have one (a run with every brand read 16k colors each time)


### Step 55 - Printers list: a "#" column, and the Name column shows the name alone
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/printers/PrintersPage.tsx` lines 166-270 (the printers `DataTable`) · `apps/web/src/components/DataTable.tsx` lines 16-60 (`Column`: `title`, `numeric`, `width`, `sort`, `filter`) · `apps/web/src/components/ArchiveActions.tsx` lines 420-445 (`archiveColumn`, a column helper to copy) · `packages/core/src/schemas/printers.ts` lines 99-122 (`printerSortFields`, `printerFilters`) · `apps/server/src/routes/printers.ts` lines 195-225 (`GET /printers`: `sort`, `filters`) · `apps/server/src/lib/list.ts` line 104 (without `defaultSort` the first `sort` key is the default) · `wiki/Printers.md` lines 39-56
**Copy from:** `archiveColumn` in `ArchiveActions.tsx` (a helper that returns a `Column<T>`); the `name` sort of `GET /spools` in `apps/server/src/routes/filament.ts` (`sql\`... COLLATE NOCASE\``) for the name sort
**Scope:** The user's rules for the four numbered lists (Printers, Accessories, Projects, Prints; the spool list in Step 59), this step doing Printers and adding what the others reuse:
- a new first column **#** with the plain number (`1`, `12`, no leading zeros), linked to the same page as the name;
- the name column shows the name **without** the number (`Bambu A1`, not `01-Bambu A1`), still linked; it stays the list's title (the card's top line) with `title: true`;
- order: **#** sorts by number, the name column by the name (no case); the list starts by **#**, ascending, as it does today;
- filters: **#** gets a from–to number filter; the name column's search box still finds the number and the name (`01-Bambu A1`, so `1`, `01` or `bambu` all work), unchanged;
- everywhere else the printer keeps its full name `01-Bambu A1` (`printerName`): the Accessories list's Printer column, the Prints list, pick lists, page titles, dialogs, the archive column's `name`.
1. New `apps/web/src/components/NumberColumn.tsx`:
   ```tsx
   import type { TFunction } from "i18next";
   import type { ReactNode } from "react";
   import type { Column } from "./DataTable.tsx";

   /**
    * The "#" column of a numbered list (6.8.0 Step 55): the plain number, linked to the same page as
    * the list's title column. It sorts by the server's `number` key and filters it from–to.
    */
   export const numberColumn = <T extends { number: number }>(
     t: TFunction,
     link: (row: T, text: string) => ReactNode,
   ): Column<T> => ({
     id: "number",
     header: t("common:table.number"),
     numeric: true,
     width: "5rem",
     cell: (row) => link(row, String(row.number)),
     sort: "number",
     filter: "number",
   });
   ```
   `apps/web/src/locales/en/common.json` `table`: add `"number": "#"` after `"actions"` (or at the end of `table`).
2. `packages/core/src/schemas/printers.ts`: `printerSortFields` gets `"number"` first; `printerFilters` gets `number: { kind: "number" }` after `name`.
3. `apps/server/src/routes/printers.ts`, `GET /printers`: in `sort`, replace the `name: printers.number` line and its comment with
   `// "#" sorts by the number, the name column by the name alone (6.8.0 Step 55).` `number: printers.number,` `name: sql\`${printers.name} COLLATE NOCASE\`,`; add `defaultSort: "number",` after the `sort` object (the first key would otherwise be `number` too, but say it); in `filters` add `number: printers.number,` (`name: printerLabel` stays: the search box finds number and name).
4. `PrintersPage.tsx`, the printers `DataTable`: `defaultSort: "number"`; columns start with
   `numberColumn<…>(t, (p, text) => (<Link to="/printers/$id" params={{ id: p.id }} className={textLink}>{text}</Link>))` (the row type as the page's `archiveColumn<…>` call has it), then the `name` column with `title: true` and its link text `{p.name}` instead of `{printerName(t, p)}`. Every other `printerName` use in the file stays (the accessories table's Printer column and its filter options, the archive column's `name`).
5. Test callers that read `?sort=name` as "by number": `apps/server/src/importExport.test.ts` line 71 (`/api/printers?sort=name`) becomes `sort=number`. `grep -rn "printers?sort=\|/api/printers?.*sort" apps e2e scripts` for any other one; the web app's `usePrinters` sends no sort (the default stays by number).
**i18n:** `common:table.number` "#"
**Tests:** `apps/server/src/printers.test.ts`: three printers numbered 1, 2, 10 named "beta", "Alpha", "gamma": `sort=number` → 1, 2, 10; `sort=name` → Alpha, beta, gamma (no case); `sort=-name` the other way; no sort → by number; `number=2..10` → the printers 2 and 10; `name=10` and `name=gam` still find printer 10 · new `apps/web/src/components/NumberColumn.test.tsx`: the cell renders the link with `12` for number 12 (no zeros), header "#", `numeric`, `sort` and `filter` are `number` · e2e: `grep -rnE "[0-9]{2}-[A-Z]" e2e/*.e2e.ts` and fix the hits that read a row of the `/printers` list (cards on the dashboard, page headings and the Accessories list's Printer column keep `01-…`); add to `e2e/list-cards.e2e.ts` (beside the spool list's test, lines 505-540) a check that the `/printers` list has a `#` header, a card's title link reads the name without the number, and its `#` link opens the same page
**Docs:** `wiki/Printers.md` "Columns": a new first row **#** ("The printer's number, for example `1`. It opens the printer's page"), the **Name** row: "The printer's name, for example `Bambu A1`. It opens the printer's page"; the paragraph under the table: the list is sorted by **#** at first, **Name** sorts by the name; **#** filters from one number to another; the **Name** search finds a number or a word of the name; elsewhere a printer is still named with its number, for example `01-Bambu A1` · screenshots: no (Step 45 retakes them) · none else
**Checks:** `pnpm check:changed --step 55 --e2e e2e/list-cards.e2e.ts`
**Done when:** the Printers list starts with a `#` column (`1`, linked to the printer) and a Name column with the name alone (linked); ordering by # sorts by number and by Name alphabetically; the # filter takes a from–to range; searching `01` or `bambu` still finds the printer; every other place still shows `01-Bambu A1`
**Commit:** `feat(printers): a # column in the printers list, and the name column shows the name alone`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 56 - Accessories list: a "#" column, and the Name column shows the name alone
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 55 (`numberColumn`, `common:table.number`)
**Read first:** Step 55's Scope (the same rules) · `apps/web/src/pages/printers/PrintersPage.tsx` lines 296-380 (the accessories `DataTable`) · `packages/core/src/schemas/accessories.ts` lines 56-78 (`accessorySortFields`, `accessoryFilters`) · `apps/server/src/routes/accessories.ts` lines 130-160 (`GET /accessories`: `sort`, `filters`) · `wiki/Accessories.md` lines 30-46
**Copy from:** Step 55's printers table in `PrintersPage.tsx` (its `numberColumn` and `name` column) and its `GET /printers` changes
**Scope:** Step 55's rules for the Accessories tab: a first column **#** (`1`), linked to the accessory; the Name column shows the name alone (`AMS lite`), linked, `title: true`; **#** sorts by number (the start order, ascending), Name by the name (no case); **#** filters from–to; the Name search still finds number and name. Everywhere else the accessory keeps `01-AMS lite` (`accessoryName`): the printer page's Accessories card, maintenance, pick lists, page titles, dialogs.
1. `packages/core/src/schemas/accessories.ts`: `accessorySortFields` gets `"number"` first; `accessoryFilters` gets `number: { kind: "number" }` after `name`.
2. `apps/server/src/routes/accessories.ts`, `GET /accessories`: `sort` as in Step 55 (`number: accessories.number`, `name: sql\`${accessories.name} COLLATE NOCASE\``, the comment naming 6.8.0 Step 56), `defaultSort: "number"`, `filters` gets `number: accessories.number` (`name: accessoryLabel` stays).
3. `PrintersPage.tsx`, the accessories `DataTable`: `defaultSort: "number"`; first `numberColumn<…>(t, (a, text) => (<Link to="/printers/accessories/$id" params={{ id: a.id }} className={textLink}>{text}</Link>))`, then the `name` column with `title: true` and `{a.name}`. The Printer column keeps `printerName`.
4. `apps/server/src/importExport.test.ts` line 122 (`/api/accessories?sort=name`) becomes `sort=number`; `grep -rn "accessories?.*sort" apps e2e scripts` for any other caller (`useAccessories` sends none).
**i18n:** none (reuses `common:table.number`)
**Tests:** `apps/server/src/accessories.test.ts`: as Step 55's printers test (numbers 1, 2, 10, names "beta", "Alpha", "gamma"): `sort=number`, `sort=name` (no case), no sort → by number, `number=2..10`, `name=10` still finds number 10 · e2e `e2e/accessories.e2e.ts`: `grep -n "01-AMS\|02-" e2e/accessories.e2e.ts` and change only the hits that read the Accessories tab's rows to the name alone (`AMS Unit`); the printer page's card, region and heading keep `01-…` (for each hit, the `page.goto` or click before it says which page it is on) · `e2e/list-cards.e2e.ts`: the `/printers?tab=accessories` list has a `#` header and a title link with the name alone
**Docs:** `wiki/Accessories.md` "Columns": a first row **#** ("The accessory's number, for example `1`. It opens the accessory's page"); **Name**: "The accessory's name, for example `AMS lite`. It opens the accessory's page" (no more `01-AMS lite` here); the line under the table: sorted by **#** at first, **Name** by the name, **#** filters from one number to another, the **Name** search finds a number or a word of the name · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 56 --e2e e2e/accessories.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** the Accessories tab starts with `#` (linked) and the Name column shows the name alone (linked); the orders and the # filter work as on the Printers list; the printer page's Accessories card and every other place still show `01-AMS lite`
**Commit:** `feat(printers): a # column in the accessories list, and the name column shows the name alone`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 57 - Projects list: a "#" column, and the Project column shows the name alone
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 55 (`numberColumn`, `common:table.number`)
**Read first:** Step 55's Scope (the same rules) · `apps/web/src/pages/projects/ProjectsPage.tsx` lines 90-185 (the `DataTable`, `defaultSort: "-name"`) · `apps/web/src/lib/projects.ts` lines 30-45 (the pick lists' fetch with `sort=-name`) · `packages/core/src/schemas/projects.ts` lines 311-330 (`projectSortFields`, `projectFilters`) · `apps/server/src/routes/projects.ts` lines 410-432 (`GET /projects`: `sort`, `defaultSort`, `filters`) · `wiki/Projects.md` lines 41-70
**Copy from:** Step 55's printers table in `PrintersPage.tsx` and its `GET /printers` changes
**Scope:** Step 55's rules for the Projects list: a first column **#** (`3`), linked to the project; the Project column shows the name alone (`Dragon`), still with its Archived and Offline labels and the design-page icon, `title: true` (it already has `archivedMark: "own"`); **#** sorts by number and the list starts by **#**, **descending** (highest first, as today); Project sorts by the name (no case); **#** filters from–to; the Project search (`name` filter: label and description) is unchanged. Everywhere else a project keeps `003-Dragon` (`projectName`): the Prints list's Project column and its filter options, pick lists (`useProjects`), the spool and order pages' links, page titles, the archive column's `name`. `ProjectsTable` is also used on the spool page (`SpoolDetailPage.tsx` line 161): it gets the same columns there.
1. `packages/core/src/schemas/projects.ts`: `projectSortFields` gets `"number"`; `projectFilters` gets `number: { kind: "number" }`.
2. `apps/server/src/routes/projects.ts`, `GET /projects`: `sort` gets `number: projects.number` and `name: sql\`${projects.name} COLLATE NOCASE\`` (comment: 6.8.0 Step 57) instead of `name: projects.number`; `defaultSort: "-number"`; `filters` gets `number: projects.number`.
3. `ProjectsPage.tsx`: `defaultSort: "-number"`; first `numberColumn<ProjectListItem>(t, (p, text) => (<Link to="/projects/$id" params={{ id: p.id }} className={textLink}>{text}</Link>))`, then the `name` column with `title: true` and `{withBreaks(p.name)}` in its link.
4. `apps/web/src/lib/projects.ts` line 38: `sort=-name` becomes `sort=-number` (the pick lists stay newest number first).
5. Tests that read `?sort=name` as "by number": `apps/server/src/projects.test.ts` line 64, `apps/server/src/projects/scanner.test.ts` lines 98 and 107, `apps/server/src/importExport.test.ts` line 497, `e2e/import-projects.e2e.ts` line 66, `e2e/review-bulk-edit.e2e.ts` line 406: `sort=name` → `sort=number`. Then `grep -rn "projects?.*sort=" apps e2e scripts` for any other.
**i18n:** none (reuses `common:table.number`)
**Tests:** `apps/server/src/projects.test.ts`: three projects numbered 1, 2, 10 named "beta", "Alpha", "gamma": `sort=-number` → 10, 2, 1; no sort → the same; `sort=name` → Alpha, beta, gamma; `number=2..10`; `name=010` still finds 10 · e2e: `grep -rnE "[0-9]{3}-[A-Z]" e2e/*.e2e.ts` and change only the hits that read a row of the `/projects` list or of the spool page's projects table to the name alone (the Prints list's Project column, order and quote pages keep `001-Lamp`; `e2e/prints-project.e2e.ts` line 20 is the Prints list: keep) · `e2e/list-cards.e2e.ts`: the `/projects` list has a `#` header and a title link with the name alone
**Docs:** `wiki/Projects.md`: "A project is named by its number and name, for example `001-Dragon`." add "; the list shows them in two columns, **#** and **Project**"; "The list" table: a first row **#** ("The project's number, for example `1`. It opens the project"), **Project**: "The project's name, which opens the project, …" (rest unchanged); "Filters": **Search by Project** "Finds projects by number, name or description" (check what `name` filters: label and description), a **#** row ("From one number to another"), **Order** "By **#**, **Project** or **Cost**. It starts at **#**, descending, so the highest number comes first; **Project** sorts by the name" · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 57 --e2e e2e/list-cards.e2e.ts e2e/import-projects.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/prints-project.e2e.ts`
**Done when:** the Projects list starts with `#` (highest first, linked) and the Project column shows the name alone (linked, labels kept); Project sorts by name; the # filter works; project pick lists still read `003-Dragon`, newest first; the Prints list's Project column still reads `003-Dragon`
**Commit:** `feat(projects): a # column in the projects list, and the project column shows the name alone`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 58 - Prints list: a "#" column, and the Print column shows the name alone
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 55 (`numberColumn`, `common:table.number`)
**Read first:** Step 55's Scope (the same rules) · `apps/web/src/pages/prints/PrintsPage.tsx` lines 39-150 (`PrintsTable`, `defaultSort: "-title"`, the `title` and `project` columns) · `packages/core/src/schemas/prints.ts` lines 75-90 (`printSortFields`, `printFilters`) · `apps/server/src/routes/prints.ts` lines 405-435 (`GET /prints`: `sort`, `defaultSort`, `filters`) · `wiki/Prints.md` lines 33-45
**Copy from:** Step 55's printers table in `PrintersPage.tsx` and its `GET /printers` changes
**Scope:** Step 55's rules for the Prints list: a first column **#** (`42`), linked to the print; the Print column shows the print's name alone (`Benchy`), `title: true` (it keeps `archivedMark: true`); **#** sorts by number and the list starts by **#**, **descending** (as today); Print sorts by the name (no case); **#** filters from–to; the Print search (`title` filter, `printLabel`) still finds `0042`, `42` or `benchy`. Everywhere else a print keeps `0042-Benchy` (`printName`): the archive column's `name`, the print page's title, the filament review, pick lists, dialogs. The **Project** column keeps `003-Dragon` (`projectName`) and its sort by project number, the **Printer** column `01-Bambu A1`. `PrintsTable` is also on the order page (`OrderDetailPage.tsx` line 107) and the spool page (`SpoolDetailPage.tsx` line 176): they get the same columns.
1. `packages/core/src/schemas/prints.ts`: `printSortFields` gets `"number"` (before `"title"`); `printFilters` gets `number: { kind: "number" }`. `filamentReviewSortFields` stays.
2. `apps/server/src/routes/prints.ts`, `GET /prints`: `sort` gets `number: prints.number` and `title: sql\`${prints.title} COLLATE NOCASE\`` (comment: 6.8.0 Step 58) instead of `title: prints.number`; `defaultSort: "-number"`; `filters` gets `number: prints.number` (`title: printLabel` stays).
3. `PrintsPage.tsx` `PrintsTable`: `defaultSort: "-number"`; first `numberColumn<PrintDetail>(t, (p, text) => (<Link to="/prints/$id" params={{ id: p.id }} className={textLink}>{text}</Link>))`, then the `title` column with `title: true` and `{withBreaks(p.title)}` in its link. `projectColumn`, the Printer column and `archiveColumn`'s `name` stay.
4. `apps/server/src/prints.test.ts` line 59: `?sort=-title` (by number) becomes `?sort=-number`, same result `["B", "C", "A"]`; the line-58 `?title=3-c` stays. `grep -rn "prints?.*sort=\|sort: \"-title\"\|sort=-title" apps e2e scripts` for any other caller (`lib/prints.ts` line 30 sorts by `-startedAt`: keep).
**i18n:** none (reuses `common:table.number`)
**Tests:** `apps/server/src/prints.test.ts`, the test at line 50: add `?sort=title` → `["A", "B", "C"]` by name (with one lower-case title to show no case), `?number=3..10` → the prints 3 and 10, no sort → by number, highest first · e2e: `grep -rnE "[0-9]{4}-[A-Z]" e2e/*.e2e.ts` and change only the hits that read a row's print link in a `PrintsTable` (`e2e/orders.e2e.ts` line 49 `0001-Shade` in the order page's Prints table becomes `Shade`; line 47's pick list keeps `0001-Shade`); `e2e/prints-project.e2e.ts` line 20 (the Project column's `001-Dragon`) stays · `e2e/list-cards.e2e.ts`: the `/prints` list has a `#` header and a title link with the name alone
**Docs:** `wiki/Prints.md` "Columns": a first row **#** ("The print's number, for example `42`. It opens [the print's page](#print-details)"), **Print**: "The print's name. It opens the print's page"; the paragraph under the table: "The list is sorted by **#**, highest first. **Print** sorts by the name. **#**, **Print**, **Project**, …have filters too; **#** filters from one number to another, and the **Print** search finds a number or a word of the name." Elsewhere a print is still named `0042-Benchy` (one sentence) · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 58 --e2e e2e/list-cards.e2e.ts e2e/orders.e2e.ts e2e/prints-project.e2e.ts`
**Done when:** the Prints list (and the order and spool pages' prints tables) starts with `#` (highest first, linked) and the Print column shows the name alone (linked); Print sorts by name; the # filter works; the Project column still reads `003-Dragon` and the Printer column `01-Bambu A1`
**Commit:** `feat(prints): a # column in the prints list, and the print column shows the name alone`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 59 - Filament page: the spool list's Number column becomes "#", first and linked, with a number filter
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 50 (the Color and Number columns), Step 55 (`numberColumn`, `common:table.number`)
**Read first:** Step 50's Scope · Step 55's Scope (the same rules) · `apps/web/src/pages/filament/FilamentPage.tsx` lines 120-160 (after Step 50: the `filament` column, now **Color**, and the `number` column after it) · `packages/core/src/schemas/filament.ts` lines 346-372 (`spoolSortFields`, `spoolFilters`) · `apps/server/src/routes/filament.ts` lines 195-215 (`GET /spools`: `sort`, `filters`) · `wiki/Filament.md` "Columns" (after Step 50)
**Copy from:** Step 55's printers table in `PrintersPage.tsx`
**Scope:** The user's choice: the spool list follows Step 55's rules. After Step 50 the list is Color (tile and color name, linked, sorted by color name) then Number (`String(s.number).padStart(3, "0")`, not linked). This step makes it **#** | **Color** | …:
1. `FilamentPage.tsx`: remove the Step 50 `number` column; put `numberColumn<…>(t, (s, text) => (<Link to=… params=…>{text}</Link>))` first, its link the same as the Color column's (copy its `to` and `params`); the Color column gets `title: true` (its `filter: "filament"` stays the search box, which still finds `012` or `red`). `defaultSort` stays `remainingGrams`. The number shows plain: `12`, not `012`.
2. `packages/core/src/schemas/filament.ts` `spoolFilters`: add `number: { kind: "number" }`. `apps/server/src/routes/filament.ts` `GET /spools` `filters`: add `number: spools.number` (comment: 6.8.0 Step 59). The `number` sort is there already.
3. Remove `filament:spools.number` from `apps/web/src/locales/en/filament.json` only if `pnpm i18n:check` reports it unused.
4. Everywhere else a spool keeps `012-Bambu Lab PLA Matte Scarlet Red` (`spoolName`): the spool page's title, a print's used spools, the archive dialogs.
**i18n:** reused `common:table.number` "#" · removed `filament:spools.number` only if unused
**Tests:** `apps/server/src/filament.test.ts`: `GET /api/filament/spools?number=2..10` returns only the spools numbered 2 to 10 · e2e `e2e/list-cards.e2e.ts` (Step 50's lines in the spool list test): the header `#` (not `Number`) comes before `Color`, the card has a `#` label with `1` (not `001`), and its link opens the spool's page; the title link still reads `Plum`
**Docs:** `wiki/Filament.md` "Spools list" → "Columns": Step 50's **Number** row becomes a first row **#** ("The spool's number, for example `12`. It opens the spool's page"); the paragraph under the table: **#** sorts by number and filters from one number to another · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 59 --e2e e2e/list-cards.e2e.ts`
**Done when:** the Filament page's spool list starts with `#` (plain number, linked to the spool), then Color; the # filter takes a from–to range; the Color search still finds `012` and `red`; the spool page and a print's spools still read `012-…`
**Commit:** `feat(filament): the spool list's # column comes first, linked, with a number filter`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 60 - Printer and accessory names without leading zeros: "1-Bambu A1", "1-AMS lite"
**Status:** verified
**Local builder:** none (the same string change in about 25 files, tests and docs: over Qwen's size limit) · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 55 and 56 (their tests and wiki lines name `01-…`; this step changes them too)
**Read first:** `apps/server/src/lib/numbers.ts` lines 50-76 (`PAD`, `padded`, `printerTitle`, `accessoryTitle`) · `apps/server/src/lib/catalog.ts` lines 320-333 (`printerLabel`, `accessoryLabel`) · `apps/web/src/lib/printers.ts` lines 146-150 (`printerName`) · `apps/web/src/lib/accessories.ts` lines 90-94 (`accessoryName`) · `apps/server/src/import/prints.ts` lines 50-100 (`leadingNumber`, `refOf`, `candidates`: an import cell's leading number matches with or without zeros)
**Copy from:** none: replace the padding with the plain number
**Scope:** The user's rule: no number is shown with leading zeros anywhere, so a printer is `1-Bambu A1` (was `01-Bambu A1`) and an accessory `1-AMS lite` in every place: page titles, pick lists, the Accessories list's Printer column, the Prints list's Printer column, alerts, maintenance, import review, dialogs, stats. Only the display changes; the DB keeps plain numbers already. Import files written before (`01-Bambu A1`) still match: `refOf` rows carry `number`, and `candidates` matches a cell's leading number padded or not; keep it so.
1. `apps/server/src/lib/catalog.ts`: `printerLabel` becomes `sql<string>\`${printers.number} || '-' || ${printers.name}\``, `accessoryLabel` likewise; their comments' examples become `"2-Bambu A1"`, `"1-AMS"`.
2. `apps/server/src/lib/numbers.ts`: `printerTitle` returns `` `${p.number}-${p.name}` ``, `accessoryTitle` `` `${a.number}-${a.name}` ``; `PAD.printer` and `PAD.accessory` go (no other user: `grep -rn "PAD.printer\|PAD.accessory" apps`). The `PAD` comment says which widths are left and why (Steps 61 to 63 remove more; `PAD.project` stays for folder names on disk).
3. `apps/web/src/lib/printers.ts` `printerName`: `number: String(p.number)`; `apps/web/src/lib/accessories.ts` `accessoryName`: `number: String(a.number)`.
4. Comments with the old form: `packages/core/src/schemas/entities.ts` lines 280, 332 and 375 (`"2-Bambu A1"`, `"1-AMS"`).
5. Tests and docs that read `0N-…` for a printer or an accessory: `grep -rnE "\b0[1-9]-[A-Z]" e2e apps packages wiki docs README.md` (today: `e2e/accessories.e2e.ts`, `e2e/import-installs.e2e.ts`, `e2e/network-printer.e2e.ts`, `e2e/printer-status.e2e.ts`, `e2e/quote-slicing.e2e.ts`, `apps/server/src/accessories.test.ts`, `alerts.test.ts`, `importExport.test.ts`, `importPrints.test.ts`, `maintenance.test.ts`, `printerStatus.test.ts`, `apps/web/src/pages/printers/PrinterStatusCard.test.tsx`, `packages/core/src/services/importBulk.test.ts`, `wiki/Accessories.md`, `wiki/Hub-Management.md`, `wiki/Integrations.md`, `wiki/Printers.md`, plus what Steps 55 and 56 added): `01-Mock printer` → `1-Mock printer`. A test cell that is an import file's input (`"01-A1"` in an import row) stays as it is: it proves old files still match. Change only the expected display names.
**i18n:** none (`common:printerName` and `common:accessoryName` stay `{{number}}-{{name}}`)
**Tests:** the updated expectations above; `apps/server/src/importPrints.test.ts` (or `importExport.test.ts`): a print row whose Printer cell is `01-A1` (the old form) still matches printer 1, and one with `1-A1` too · `apps/web/src/lib/printers.test.ts` if it exists, else a case in the closest web test: `printerName` of number 2 is `2-Bambu A1`
**Docs:** every `wiki/` example `01-…`/`02-…` of a printer or accessory becomes `1-…`/`2-…` (the grep in Scope 5); `wiki/Printers.md` and `wiki/Accessories.md` lines Steps 55 and 56 wrote ("elsewhere a printer is still named `01-Bambu A1`", "the **Name** search finds `01`") become `1-Bambu A1` and `1` · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 60 --e2e e2e/accessories.e2e.ts e2e/import-installs.e2e.ts e2e/network-printer.e2e.ts e2e/printer-status.e2e.ts e2e/quote-slicing.e2e.ts`
**Done when:** a printer reads `1-Bambu A1` and an accessory `1-AMS lite` everywhere (titles, pick lists, other lists' columns, alerts, import review); an import file naming `01-Bambu A1` still finds printer 1; `grep -rnE "\b0[1-9]-[A-Z]" apps/web/src apps/server/src/lib wiki` finds no printer or accessory name
**Commit:** `feat(printers): printer and accessory names without leading zeros`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 61 - Project and print names without leading zeros: "3-Dragon", "42-Benchy"
**Status:** verified
**Local builder:** none (the same string change in about 20 files, tests and docs: over Qwen's size limit) · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 60 (the same files, `numbers.ts` and `catalog.ts`), Steps 57 and 58 (their tests and wiki lines name `003-…`, `0042-…`)
**Read first:** Step 60's Scope · `apps/server/src/lib/catalog.ts` lines 325-330 (`printLabel`, `projectLabel`) · `apps/server/src/lib/numbers.ts` (`printTitle`, `PAD`) · `apps/server/src/projects/newFolder.ts` lines 8-11 (`folderName`: keeps `PAD.project`) · `apps/web/src/lib/projects.ts` lines 314-318 (`projectName`) · `apps/web/src/lib/prints.ts` lines 95-99 (`printName`)
**Copy from:** Step 60's changes
**Scope:** The user's rule (no leading zeros anywhere) for projects (`3-Dragon`, was `003-Dragon`) and prints (`42-Benchy`, was `0042-Benchy`), in every place: page titles, the Prints list's Project column, pick lists, the order, quote and spool pages, import review, stats, dialogs. The user's choice: **project folders on disk keep the zeros** (`folderName` still gives `001_Dragon`; existing folders are never renamed; the scan reads both forms).
1. `apps/server/src/lib/catalog.ts`: `printLabel` = `sql<string>\`${prints.number} || '-' || ${prints.title}\``, `projectLabel` = `sql<string>\`${projects.number} || '-' || ${projects.name}\``; the comments' examples `"42-Benchy"`, `"1-aquaterrario"` (drop "padded like the folders").
2. `apps/server/src/lib/numbers.ts`: `printTitle` returns `` `${p.number}-${p.title}` ``; `PAD.print` goes; `PAD.project` stays, its comment saying it is only for the folder names on disk (`projects/newFolder.ts`).
3. `apps/web/src/lib/projects.ts` `projectName`: `number: String(p.number)`; `apps/web/src/lib/prints.ts` `printName`: `number: String(p.number)` (its comment: `"42-Benchy"`).
4. Comments: `packages/core/src/schemas/entities.ts` line 601 (`"42-Benchy"`), `packages/core/src/schemas/projects.ts` line 98 (`"1-aquaterrario"`; "from the folder prefix if any" stays).
5. Tests and docs that show a project or print name with zeros: `grep -rnE "(^|[^0-9/])0[0-9]{2,3}-[A-Za-z]" e2e apps packages wiki docs README.md` and change the project and print ones (spools are Step 62; folder names `001_x` and `001-Part` *folder* names in `e2e/project-folder.e2e.ts` stay when they are folders on disk, change when they are the project's shown name). Today's files: `e2e/orders.e2e.ts`, `e2e/prints-project.e2e.ts`, `e2e/project-folder.e2e.ts`, `e2e/project-slicing.e2e.ts`, `e2e/quote-slicing.e2e.ts`, `e2e/quotes.e2e.ts`, `apps/server/src/app.test.ts`, `entityFilter.test.ts`, `importPrints.test.ts`, `projects.test.ts`, `wiki/Projects.md`, `wiki/Prints.md`, `docs/architecture.md`, `docs/adr/0025-accounting-taxes-documents.md`, plus Steps 57 and 58's lines. Import input cells stay as written (old files must still match).
**i18n:** none
**Tests:** the updated expectations; `apps/server/src/importPrints.test.ts`: a print row naming project `001-Dragon` (old form) and one naming `1-Dragon` both match project 1; `apps/server/src/projects/newFolder.test.ts` (or the scanner test that makes a folder): a new project's folder is still `001_<name>`
**Docs:** `wiki/Projects.md` ("A project is named by its number and name, for example `1-Dragon`"; add: "its folder on disk keeps three digits, `001_Dragon`, so file explorers list them in order"), `wiki/Prints.md` and every other example from the grep; the lines Steps 57 and 58 wrote ("still named `0042-Benchy`", "`003-Dragon`") · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 61 --e2e e2e/orders.e2e.ts e2e/prints-project.e2e.ts e2e/project-folder.e2e.ts e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/quotes.e2e.ts`
**Done when:** projects read `3-Dragon` and prints `42-Benchy` everywhere; a new project's folder is still `003_Dragon`; import files naming `003-Dragon` or `0042-Benchy` still match
**Commit:** `feat(projects): project and print names without leading zeros`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the quote document's project number column still padded to `007` (now `7`, test too)


### Step 62 - Spool names without leading zeros: "12-Bambu Lab PLA Matte Scarlet Red"
**Status:** verified
**Local builder:** none (the same string change in about 12 files, tests and docs: over Qwen's size limit) · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 61 (the same files), Steps 50 and 59 (their tests and wiki lines name `012-…`)
**Read first:** Step 60's Scope · `apps/server/src/lib/catalog.ts` lines 298-305 (`spoolName`; import files match spools by it) · `apps/web/src/lib/filament.ts` lines 105-125 (`spoolName`; Step 50 removed `spoolTitle`) · `apps/server/src/import/spools.ts` lines 55-70 (`spoolLabels`) and its `refOf` use (line 20: rows carry `number`, so `012-…` and `12-…` both match)
**Copy from:** Step 60's changes
**Scope:** The user's rule (no leading zeros anywhere) for spools: `12-Bambu Lab PLA Matte Scarlet Red` (was `012-…`) in every place: the spool page's title, a print's used spools, cost lines, alerts, pick lists, import review, dialogs.
1. `apps/server/src/lib/catalog.ts` `spoolName`: `sql<string>\`${spools.number} || '-' || ${spoolLabel}\``, its comment's example `"12-Bambu Lab PLA Matte Scarlet Red"`.
2. `apps/server/src/lib/numbers.ts`: `PAD.spool` goes (`grep -rn "PAD.spool" apps`).
3. `apps/web/src/lib/filament.ts` `spoolName`: `number: String(s.number)` (and any other spool label left there with `padStart(3`).
4. Comment `packages/core/src/schemas/entities.ts` line 537.
5. Tests and docs with a spool name with zeros: `grep -rnE "(^|[^0-9])0[0-9]{2}-(Acme|Bambu|[A-Z][a-z]+ (PLA|PETG))" e2e apps packages wiki` and the 3-digit grep of Step 61 for what is a spool (today: `e2e/list-cards.e2e.ts`, `e2e/review-fixes.e2e.ts`, `e2e/review-tables.e2e.ts`, `e2e/quotes.e2e.ts` line 569, `apps/server/src/filament.test.ts`, `importPrints.test.ts`, `wiki/Filament.md`, plus Steps 50 and 59's lines). Import input cells stay.
**i18n:** none
**Tests:** the updated expectations; `apps/server/src/importPrints.test.ts` (or the spools import test): a cell `001-Acme PLA Basic #ff0000` (old form) still matches spool 1
**Docs:** `wiki/Filament.md` and the other pages the grep finds: `012-Scarlet Red` → `12-Scarlet Red`, the search example `012` → `12`; Step 59's "the Color search still finds `012`" → `12` · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 62 --e2e e2e/list-cards.e2e.ts e2e/review-fixes.e2e.ts e2e/review-tables.e2e.ts e2e/quotes.e2e.ts`
**Done when:** a spool reads `12-Bambu Lab PLA Matte Scarlet Red` everywhere; an import file naming `012-…` still matches spool 12
**Commit:** `feat(filament): spool names without leading zeros`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 63 - Quote and order numbers without leading zeros: "2026/1", "Order 1"
**Status:** verified
**Local builder:** none (the same string change in about 25 files, server, web, tests and docs: over Qwen's size limit) · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 62 (the same files, `numbers.ts` and `catalog.ts`)
**Read first:** Step 60's Scope · `apps/server/src/lib/catalog.ts` lines 334-338 (`quoteLabel`, `orderLabel`) · `apps/server/src/lib/quotes.ts` lines 22-32 (`quoteTitle`, `quoteFileName`) · `apps/server/src/lib/orderSend.ts` lines 70-80 and 185-195 (`order.number`, `itemLabel`) · `apps/server/src/routes/orders.ts` lines 118-127 (the `number` filter) · `apps/server/src/import/commerce.ts` lines 95-105 (quote keys) and 398-406 (order label) · `apps/server/src/import/orderProjects.ts` lines 15-25 and 60-63 · `packages/core/src/services/quoteDocument.ts` lines 508-516 (`projectNumber`) · `apps/web/src/lib/cost.ts` line 227 (`quoteName`) · `apps/web/src/lib/orders.ts` line 50 (`orderName`) · `apps/web/src/pages/orders/OrdersTable.tsx` line 64
**Copy from:** Step 60's changes
**Scope:** The user's rule: quotes go by `YYYY/N` (`2026/1`, was `2026/001`) and orders by their plain number (`Order 1`, `1`), everywhere: the quote and order pages and lists, the PDF's quote number and its file name (`2026-1.pdf`), the email placeholders `{{quote.number}}` and `{{order.number}}`, the email history's item labels, import review, the quote document's project number cell (`3`, was `003`). **Existing quotes** follow by themselves: the number is stored as `year` and `number`, never as text, so no data changes. The user's choice: **PDFs already made keep `2026/001` inside** (what the client got); the next **Make document** writes `2026/1`.
1. `apps/server/src/lib/catalog.ts`: `quoteLabel` = `sql<string>\`${quotes.year} || '/' || ${quotes.number}\``, `orderLabel` = `sql<string>\`cast(${orders.number} as text)\``; comments `"2026/1"`.
2. `apps/server/src/lib/quotes.ts`: `quoteTitle` = `` `${q.year}/${q.number}` `` (comment `"2026/1"`), `quoteFileName`'s comment `"2026-1.pdf"`. `apps/server/src/lib/orderSend.ts` lines 76 and 191: `String(o.number)`. `apps/server/src/routes/orders.ts` line 124: `number: sql\`cast(${orders.number} as text)\``.
3. Import: `apps/server/src/import/commerce.ts` line 103: the keys are `[quoteTitle(q), \`${q.year}/${String(q.number).padStart(3, "0")}\`]` with the comment `// "2026/1", and "2026/001" as files written before 6.8.0 have it.`; line 404 `label: String(o.number)`. `apps/server/src/import/orderProjects.ts` line 23: `keys: [String(o.number)]` (the rows carry `number`, so `001` still matches by its leading number), line 62 `` `${l.number} · ${project}` ``.
4. `apps/server/src/lib/numbers.ts`: `PAD.quote`, `PAD.order` go; `padded` stays only if `folderName` still uses it (else inline it there and remove `padded`). `packages/core/src/services/quoteDocument.ts` line 515: `String(l.project.number)`, comment `// As the app writes it: "3".`
5. Web: `apps/web/src/lib/cost.ts` `quoteName`: `number: String(q.number)`; `apps/web/src/lib/orders.ts` `orderName`: `number: String(o.number)`; `OrdersTable.tsx` line 64: `{o.number}`. The document template sample (`sampleDocumentModel` in `apps/server/src/lib/quoteDocument.ts`) and any example text in `apps/web/src/locales/en/*.json`: `grep -rnE "20[0-9]{2}/0[0-9]{2}|Order 0" apps/web/src/locales apps/server/src/lib`.
6. Comments and docs with the old form: `packages/core/src/schemas/cost.ts` line 277, `apps/web/src/pages/settings/documents/SectionList.tsx` line 46, `apps/server/src/routes/costs.ts` line 347, `packages/db/src/schema.ts` line 1217 (a comment only: no migration), `packages/core/src/schemas/documentSections.ts`, `quoteSend.ts`, `sentEmails.ts`.
7. Tests: `grep -rnE "20[0-9]{2}/0[0-9]{2}\b|20[0-9]{2}-0[0-9]{2}\.pdf|Order 0[0-9]{2}|\"0[0-9]{2}\"" e2e apps packages` (today: `e2e/list-cards.e2e.ts`, `e2e/orders.e2e.ts`, `apps/server/src/emails.test.ts`, `packages/db/src/schema.test.ts`, the quote and order tests under `apps/server/src`): change the expected display. `apps/server/src/fixtures/quote-document-6.4.json` is an old saved document: leave it. Import input cells stay.
**i18n:** none (`common:quoteName` `{{year}}/{{number}}` and `common:orderName` `Order {{number}}` stay)
**Tests:** the updated expectations; `apps/server/src/importExport.test.ts` (or the commerce import test): an orders file whose Quote cell is `2026/001` (old form) and one with `2026/1` both link the quote; an order-projects row with `001` and one with `1` both find order 1; `GET /api/quotes/:id/document` answers the file name `2026-1.pdf`
**Docs:** `wiki/Quotes.md`, `wiki/Orders.md`, `wiki/Emails.md`, `wiki/Import-and-Export.md`, `docs/architecture.md`, `docs/adr/0025-accounting-taxes-documents.md` (amend: numbers shown without zeros since 6.8.0 Step 63), README: `2026/001` → `2026/1`, `Order 001` → `Order 1`; `wiki/Quotes.md` adds: "Documents made before 6.8.0 keep the number as it was printed, for example `2026/001`; **Make document** writes the new form." · screenshots: no (Step 45)
**Checks:** `pnpm check:changed --step 63 --e2e e2e/list-cards.e2e.ts e2e/orders.e2e.ts e2e/quotes.e2e.ts`
**Done when:** quotes read `2026/1` and orders `1` / `Order 1` everywhere, in new PDFs, their file names and email placeholders; old PDFs are untouched; import files with `2026/001` or `001` still match; `grep -rnE "padStart\((2|3|4), \"0\"\)|printf\('%0" apps packages` finds only dates, times, hex and codes (and `folderName`'s padding)
**Commit:** `feat(costs): quote and order numbers without leading zeros`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · stale comments (cost.ts, schema.ts) and ADR-0025 `2026-001.pdf`


### Step 64 - Logs settings: one full-width card, still in two columns
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/settings/ConfigPages.tsx` lines 449-462 (`LogsConfigPage`: its one `Section` inside `cardGrid`, which makes it half wide) · `apps/web/src/components/Section.tsx` lines 7-17 (`cardGrid` is for half-width cards; a `Section` outside it is full width) · `apps/web/src/pages/settings/LogSection.tsx` line 98 (the two columns, `md:grid-cols-2`) · `e2e/logs.e2e.ts` lines 15-30 · `wiki/Logs.md` line 72
**Copy from:** none: drop the wrapper (`Section`'s own comment: full width outside a `cardGrid`)
**Scope:**
1. `ConfigPages.tsx` `LogsConfigPage`: render the `Section` straight from the `ConfigPage` child function, without `<div className={cardGrid}>`; the comment above it adds "one full-width card (6.8.0 Step 64)". The `cardGrid` import stays (other pages in the file use it).
2. `LogSection.tsx` keeps its two columns (`md:grid-cols-2`) and one column on a phone; no other change.
**i18n:** none
**Tests:** e2e `e2e/logs.e2e.ts` (the gear page test, default width 1280 px): the settings card (`page.getByRole("region", { name: "Logs" })`, the `Section` titled by `settings:sections.logs`) is at least 90% of the main content's width, and the two columns still sit side by side; at 390 px still one column
**Docs:** `wiki/Logs.md` "Logs settings": "a card the full width of the page, with two columns on a wide screen" · screenshots: no (Step 45 retakes Logs settings)
**Checks:** `pnpm check:changed --step 64 --e2e e2e/logs.e2e.ts`
**Done when:** Logs settings is one card across the page's width, its fields in two columns on a wide screen and one on a phone
**Commit:** `fix(logs): Logs settings is one full-width card`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 65 - Spool form: Name and Color name picked from the Catalog, with Add buttons
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `apps/web/src/pages/filament/SpoolFormPage.tsx` (all: `SpoolForm`, `pickFilament`, the `Fragment key={picked?.id}` block, `usePresetPick`) · `apps/web/src/pages/filament/CatalogSelect.tsx` (a picker with `PickerWithAdd` and `CatalogAddDialog`, only with `useCan("catalog", "manage")`) · `apps/web/src/components/PickerWithAdd.tsx` · `apps/web/src/pages/printers/CatalogForms.tsx` lines 76-114 (`CatalogAddDialog`) · `apps/web/src/lib/catalog.ts` (`useFilamentNames`, `useFilamentColors`; `useSaveCatalog` refreshes the lists) · `packages/core/src/schemas/entities.ts` lines 452-484 (a name has `brandId`, `materialId`, `name`; a color has `nameId`, `colorName`, `colorHex`) · `e2e/filament-catalog.e2e.ts` lines 130-190 (the test "a spool picks its filament from the Catalog's colors") · `e2e/printer-status.e2e.ts` lines 193-202 and 286-296 (the Add spool dialog types a color name "Navy")
**Copy from:** `CatalogSelect`: its `FormField` + `PickerWithAdd` + `Combobox` and its `CatalogAddDialog` (the Add button and dialog for each picker); the `colorHex` swatch option in `SpoolForm`'s **Filament** picker (`color: c.colorHex`)
**Scope:** The user's choice: **Name** and **Color name** become searchable pickers (`Combobox`, no free typing) fed by the Catalog's Filament names and Filament colors; something new is added with an **Add** button beside the picker (only with Catalog manage), as Brand and Material do today. The spool still stores the texts (`name`, `colorName`) and the link `colorId`; the API doesn't change. All in `SpoolFormPage.tsx` unless named.
1. **State.** `usePresetPick` also returns `brandId`, `materialId` (its `material`) and `name`. `SpoolForm` gets three states: `colorId` (start `spool?.colorId ?? ""`), `colorName` (start `spool?.colorName ?? ""`), `hex` (start `spool?.colorHex ?? colorHex ?? "#808080"`). Two hidden inputs inside the form carry them on Save: `<input type="hidden" name="colorId" value={colorId} />` and `<input type="hidden" name="colorName" value={colorName} />` (`onSubmit` reads them as today; `useFormDirty` reads hidden inputs too). The **Color** input becomes controlled: `value={hex}`, `onChange={(e) => setHex(e.target.value)}`, `name="color"` as now.
2. **The Filament picker (top)** stays, controlled: `value={colorId}`, no `name` (the hidden input carries it). `pickFilament(id)`: `""` → `setColorId("")` only (None clears only the link, as today); a color → as today (`setPicked`, brand, material, name) plus `setColorId(color.id)`, `setColorName(color.colorName)`, `setHex(color.colorHex)`. The `Fragment key={picked?.id ?? "none"}` stays: it remounts Brand and Material with the color's values.
3. **Name picker** replaces the `filamentName` text field, same label (`filament:spools.filamentName`) and hint:
   - `nameRows` = `useFilamentNames()` rows with `materialId === preset.materialId` and `(brandId ?? "") === preset.brandId`, by `name` (`localeCompare`);
   - `Combobox name="filamentName" value={preset.name}` with options `{ value: "", label: t("filament:spools.filamentNone") }`, each row `{ value: r.name, label: r.name }`, and the current `preset.name` as one more option when it isn't empty and no row has it (an old spool's own name stays shown);
   - `onChange(v)`: `preset.setName(v); setColorId(""); setColorName("");` (a color belongs to its name);
   - with Catalog manage, `PickerWithAdd label={t("filament:catalog.names.add")}` around it. Its dialog (`CatalogAddDialog kind="filament-names"`, title `filament:catalog.names.addTitle`) holds only a **Name** field (`name="name"`, required, label `filament:catalog.names.name`); `toBody: (f) => ({ brandId: preset.brandId || null, materialId: preset.materialId, name: text(f, "name") })`; `onSaved(row)`: `preset.setName(row.name); setColorId(""); setColorName("")`. Without a material picked the Add button is disabled and the picker's hint is `filament:spools.nameNeedsMaterial` (add `disabled?: boolean` to `PickerWithAdd`, passed to its `Button`).
4. **Color name picker** replaces the `colorName` text field, same label (`filament:spools.colorName`):
   - `nameRow` = the `nameRows` row whose `name === preset.name`; `colorRows` = `useFilamentColors()` rows with `nameId === nameRow?.id` (none without a `nameRow`), by `colorName`;
   - value `current = colorId || (colorName ? "kept" : "")`; options `{ value: "", label: t("filament:spools.filamentNone") }`, each row `{ value: r.id, label: r.colorName, color: r.colorHex }`, and `{ value: current, label: colorName }` when `current` isn't empty and no row has that id (an archived color, or a spool's own color name, stays shown). `"kept"` is a const `KEPT` in the file; it is never sent (the hidden inputs are);
   - `onChange(v)`: `""` → `setColorId(""); setColorName("")`; a row → `setColorId(r.id); setColorName(r.colorName); setHex(r.colorHex)`; `current` itself → nothing;
   - with Catalog manage, `PickerWithAdd label={t("filament:catalog.colors.add")}`, disabled without a `nameRow` (then the hint is `filament:spools.colorNeedsName`). Its dialog (`kind="filament-colors"`, title `filament:catalog.colors.addTitle`) holds **Color name** (`name="colorName"`, required, label `filament:catalog.colors.colorName`) and **Color** (`name="colorHex"`, `type="color"`, `defaultValue={hex}`, label `filament:catalog.colors.color`); `toBody: (f) => ({ nameId: nameRow.id, colorName: text(f, "colorName"), colorHex: text(f, "colorHex") })`; `onSaved(row)`: `setColorId(row.id); setColorName(row.colorName); setHex(row.colorHex)`.
   The dialogs are siblings of the pickers, as in `CatalogSelect`; inside the Add spool dialog (`NewSpoolDialog`) they open over it (a `FormDialog` is a modal; the `Combobox` list already sits above modals).
5. **Brand or Material picked** (`CatalogSelect onPick`): besides the preset setter, `setColorId("")`: the linked color is of another brand or material now. The name and color name texts stay; the Name picker then shows them as the kept option until the user picks again.
   Worked example (Catalog: no brand, PLA → names `PLA Matte` (colors Plum `#950051`, Grape `#6f2da8`) and `PLA Silk` (none)): pick Material PLA → Name lists None, PLA Matte, PLA Silk; pick PLA Matte → Color name lists None, Grape, Plum with swatches; pick Plum → Color is `#950051`, Save stores `name "PLA Matte"`, `colorName "Plum"`, `colorId` Plum's. Pick Name PLA Silk → Color name back to None, `colorId` empty, Add color enabled; Add color "Gold" `#d4af37` → Color name Gold, Color `#d4af37`, Save stores Gold's id.
6. Nothing else changes: the field order, the preset hint (it reads `preset.name`), the API.
**i18n:** `filament:spools.nameNeedsMaterial` "Choose the material first to see its names." · `filament:spools.colorNeedsName` "Pick a name from the Catalog to add a color to it." · reused: `filament:catalog.names.add` "Add filament name", `filament:catalog.names.addTitle`, `filament:catalog.names.name`, `filament:catalog.colors.add` "Add color", `filament:catalog.colors.addTitle`, `filament:catalog.colors.colorName`, `filament:catalog.colors.color`, `filament:spools.filamentNone` "None"
**Tests:** e2e `e2e/filament-catalog.e2e.ts`, "a spool picks its filament from the Catalog's colors": also make a second color `Grape` `#6f2da8` of PLA Matte through the API. After the new spool saves (it lands on `/filament`), open `/filament/spools/${spoolId}` and run the spool page's checks (codes, the link now named `Plum`, Copy hex) there; then the edit: `pick(page.getByLabel("Color name", { exact: true }), "Grape")`, expect Color `#6f2da8`, save, and expect `colorId` Grape's id and `colorName` `Grape` from the API, and the link `Grape`. (The old "fill Purple, link kept" part goes: the field takes no free text now.) New test "the spool form adds a name and a color to the Catalog" (admin, 1280 px): material PLA through the API; `/filament/spools/new`, pick Material `PLA`, **Add filament name** → dialog Name `PLA Silk` → Save: Name shows `PLA Silk` and `GET /api/filament-names` has it with the PLA material; **Add color** → Color name `Gold`, Color `#d4af37` → Save: Color name shows `Gold`, Color `#d4af37`; Save spool; the saved spool's `colorId` is Gold's (`GET /api/filament-colors`), `name` `PLA Silk`. Before Material is picked, **Add filament name** is disabled. · e2e `e2e/printer-status.e2e.ts`, both Add spool dialog tests (lines 199 and 291): drop `fill("Navy")` (no free text now) and expect the slot's spool `toHaveValue(/#123456/)` (`spoolName` shows the hex without a color name) · e2e `e2e/printer-status.e2e.ts` and `e2e/scan.e2e.ts` still pass
**Docs:** `wiki/Filament.md` "Fields": **Filament** — picking one fills Brand, Material, Name, Color name and Color (drop "the fields stay editable"; they stay changeable by picking again); **Name** — a list of the Catalog's filament names of the brand and material chosen above; **Add filament name** beside it (with the right to manage the Catalog) adds one to the Catalog for that brand and material; a spool's own older name stays in the list; **Color name** — a list of the colors of that name, with swatches; picking one sets **Color** too; **Add color** adds one to the Catalog under the name (needs a name from the Catalog); "Common tasks → Add a spool" step 3 says the same in one line; "Problems and fixes": a row "No **Add filament name** / **Add color** button" → it needs **Catalog** with **Manage**; "**Add color** is greyed out" → pick a Name from the Catalog first · `wiki/Catalog.md` "Filament names" / "Filament colors": names and colors can also be added from the spool form · screenshots: no (Step 45 retakes `wiki-spool-new.png`)
**Checks:** `pnpm check:changed --step 65 --e2e e2e/filament-catalog.e2e.ts e2e/printer-status.e2e.ts e2e/scan.e2e.ts`
**Done when:** on Add spool and Edit spool, Name and Color name are searchable lists from the Catalog (colors with swatches), filtered by the brand, material and name above; picking a color fills Color; Add filament name and Add color add to the Catalog and pick the new row (with Catalog manage only); an old spool's own name and color name still show; the top Filament picker still fills everything
**Commit:** `feat(filament): the spool form picks its name and color name from the Catalog`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (also ran quick-add, app, alert-settings and v12 e2e: pass)


### Step 66 - Spool form: Barcode and Filament code filled from the Catalog color, and a new code offered to it
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 65 (the same form: its `colorId` state)
**Read first:** `apps/web/src/pages/filament/SpoolFormPage.tsx` as Step 65 leaves it (`colorId` state, `onSubmit`, the comment on `mutateAsync`: the edit page remounts the form after a save) · `apps/web/src/lib/filamentCodes.ts` (`shownCode`, `useFilamentCodes`) · `packages/core/src/services/filamentCodes.ts` lines 45-72 (`parseCode`: a barcode → `{ kind: "gtin", code }` 14 digits, a wrong check digit → `invalid`; `articleKey`) · `apps/web/src/components/ConfirmDialog.tsx` (props) · `apps/server/src/lib/auth.ts` line 147 (adding a code needs Filament Write, as saving a spool does)
**Copy from:** `ConfirmDialog` as `SpoolDetailPage.tsx` uses it (`grep -n ConfirmDialog apps/web/src/pages/filament/SpoolDetailPage.tsx`); the two `Info` rows' labels of Step 51 (`filament:catalog.codes.kinds.gtin` / `.article`)
**Scope:** The spool has no codes of its own: they belong to its Catalog color (ADR-0029), so the form shows the color's codes and offers to add a new one to the color. The API doesn't change.
1. `lib/filamentCodes.ts`, two pure functions:
   - `firstCode(stored: FilamentCode[], kind: "gtin" | "article"): string` — the first code of that kind, `shownCode`'d, or `""`;
   - `newCodes(typed: { gtin: string; article: string }, stored: FilamentCode[]): { kind: "gtin" | "article"; code: string }[]` — the barcode when `parseCode(typed.gtin)?.kind === "gtin"` and no stored `gtin` has its `code`; the filament code `articleKey(typed.article)` when not empty and no stored `article` has it. Gtin first.
   Worked examples (stored: gtin `06977252427500`, article `11204`): typed `6977252427500` / `11204` → `[]`; `6975337030089` / ` 11204 ` → `[{ kind: "gtin", code: "06975337030089" }]`; `""` / `11205 a` → `[{ kind: "article", code: "11205A" }]`; stored none, `6977252427500` / `11204` → both; `6977252427501` (wrong check digit) / `""` → `[]`.
   - `addCodes(colorId: string, codes: …): Promise<void>` — `api("POST", "/api/filament-codes", { colorId, kind, code })` for each, one after the other.
2. **Fields.** Right after **Color name**, two text fields: **Barcode** (`name="barcode"`, `inputMode="numeric"`, label `filament:catalog.codes.kinds.gtin`) and **Filament code** (`name="filamentCode"`, label `filament:catalog.codes.kinds.article`), controlled from a state `codeText = { gtin, article }`. Both are `disabled` while `colorId` is empty, with the hint `filament:spools.codesNeedColor` on each. They sit two by two in the form's grid like the other fields.
3. **Filled from the color.** `const codes = useFilamentCodes(colorId)`, and a state `filledFor` (start `""`). During render (React's "adjust state when a prop changes" pattern, no effect):
   - `colorId && codes.data && filledFor !== colorId` → `setFilledFor(colorId); setCodeText({ gtin: firstCode(codes.data, "gtin"), article: firstCode(codes.data, "article") })`;
   - `!colorId && filledFor !== ""` → `setFilledFor(""); setCodeText({ gtin: "", article: "" })`.
   So a pick of Plum (codes `06977252427500`, `11204`) shows `6977252427500` and `11204`; then a pick of Grape (no codes) empties both; editing a spool of Plum opens with them filled. What the user types stays until another color is picked.
4. **Offer on Save** (asked before the save: the edit page remounts the form once the spool is saved, so nothing may wait on a state after it). In `onSubmit`, before building the request:
   - a barcode typed whose `parseCode` isn't `gtin` → show `filament:spools.barcodeInvalid` as the Barcode field's `error` (the `FormField` prop, or a `role="alert"` `<p>` under it if `FormField` has none) and stop;
   - `fresh = colorId ? newCodes(codeText, codes.data ?? []) : []`; when `fresh` isn't empty and a ref `choice` (`useRef<"add" | "skip" | null>(null)`) is `null` → `setOffer(fresh)` and stop.
   The dialog: `ConfirmDialog` rendered **after** the `<form>` (the component returns `<>…</>`; inside the form its buttons would submit it; the `SaveBar` stays in the form), `open={!!offer}`, title `filament:spools.addCodesTitle`, description `filament:spools.addCodesBody` with `{ color: colorName }`, children a `<ul>` of `t("filament:spools.addCodesLine", { kind: t(\`filament:catalog.codes.kinds.${c.kind}\`), code: shownCode(c.kind, c.code) })`, `confirmLabel` `filament:spools.addCodes`, `cancelLabel` `filament:spools.addCodesSkip`. Confirm → `choice.current = "add"`; Cancel → `"skip"`; both then `setOffer(null)` and `form.ref.current?.requestSubmit()` (the same Save again).
   After the save succeeds: with `choice.current === "add"`, `await addCodes(saved.colorId, fresh).catch(() => {})` and `queryClient.invalidateQueries({ queryKey: ["filament-codes", saved.colorId] })`, then `done(saved)` as now (a code the server refuses is skipped: the spool is saved, the color's page can add it). Reset `choice.current = null` after the request, also when it fails.
   Escape on the dialog counts as Cancel only if `ConfirmDialog`'s `onCancel` is what Escape calls; check it, and either way the spool isn't saved until a button is pressed.
5. Nothing on the scan page or the spool's page changes; `NewSpoolDialog` gets all of it through `SpoolForm`.
**i18n:** `filament:spools.codesNeedColor` "Pick a color from the Catalog to see and add its codes." · `filament:spools.barcodeInvalid` "This isn't a valid barcode: check the digits." · `filament:spools.addCodesTitle` "Add the codes to the Catalog?" · `filament:spools.addCodesBody` "{{color}} in the Catalog doesn't have these codes yet. Add them so a scan finds this color?" · `filament:spools.addCodesLine` "{{kind}}: {{code}}" · `filament:spools.addCodes` "Add codes" · `filament:spools.addCodesSkip` "Not now" · reused: `filament:catalog.codes.kinds.gtin` "Barcode", `filament:catalog.codes.kinds.article` "Filament code"
**Tests:** `apps/web/src/lib/filamentCodes.test.ts` (new): Scope 1's five `newCodes` examples and `firstCode` (gtin shown with 13 digits, `""` without one) · e2e `e2e/filament-catalog.e2e.ts`, "a spool picks its filament from the Catalog's colors": on Add spool, after the Plum pick, Barcode reads `6977252427500` and Filament code `11204`; on the edit, after the Grape pick, both are empty; type Barcode `6975337030089` and Save: the dialog **Add the codes to the Catalog?** lists `Barcode: 6975337030089`; **Add codes** → the spool page opens and `GET /api/filament-codes?colorId=<Grape>` has `06975337030089`. A second edit with Filament code `G1` and **Not now** → no code added. A barcode `6977252427501` shows **This isn't a valid barcode: check the digits.** and nothing is saved. · e2e `e2e/printer-status.e2e.ts` still passes (no color picked: the fields are disabled and nothing is offered)
**Docs:** `wiki/Filament.md` "Fields": rows **Barcode** and **Filament code** after **Color name**: the codes of the Catalog color picked above, filled in when it has them; greyed out without a Catalog color; a code the color doesn't have yet is offered on **Save spool**: **Add the codes to the Catalog?** with **Add codes** or **Not now** (the spool is saved either way; adding needs **Filament** with **Write**, as saving does) · `wiki/Catalog.md` "Filament colors", the Codes paragraph: codes can also come from the spool form · `docs/adr/0029-filament-codes-and-ofd.md`: one line, the spool form shows its color's codes and adds a new one to the color, amended "6.8.0 Step 66" · screenshots: no (Step 45 retakes `wiki-spool-new.png`)
**Checks:** `pnpm check:changed --step 66 --e2e e2e/filament-catalog.e2e.ts e2e/printer-status.e2e.ts`
**Done when:** picking a Catalog color on the spool form fills Barcode and Filament code from its codes; without a Catalog color they are greyed out; Save with a code the color lacks asks to add it to the Catalog, and Add codes adds it while Not now doesn't; a wrong barcode stops the save with its message
**Commit:** `feat(filament): the spool form shows its color's codes and offers a new one to the Catalog`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing


### Step 45 - Closing: 6.8.0's screens, the sideways test again, and new screenshots
**Status:** verified
**Closing step:** yes (6.8.0's last step: every new 6.8.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 19 to 26b, 30, 31, 46 to 46g, 47 and 48 to 66 (this re-runs the list and route tests on the screens they add, and photographs them)
**Read first:** Step 39's Scope (the same work for 6.7.0) · `e2e/list-cards.e2e.ts` (`LIST_ROUTES`, `seedLong`, the `for (const width of WIDTHS)` test) · `scripts/screenshots.shot.ts` (the README and wiki shots, one per screen of the route map) · `packages/core/src/wikiRoutes.ts` (the route map) · the Docs lines of Steps 19 to 31 above
**Copy from:** Step 39 (its Scope 1 to 5), for what Steps 19 to 31 changed
**Scope:** Steps 19 to 31 add the Catalog's Filament names and Filament colors tables, the spool form's color pick, the scan list and its camera, the Open Filament Database card in Catalog settings → Sources, the suggest dialog and the footer's credit. Steps 46 to 46g change Logs settings (two columns, Types to keep, Detail, Log rotation or Size warning), the Logs page (the Type column, statistics and the delete under the table, no Clear logs) and add the Logs are large alert. Step 47 leaves two buttons (Delete attachments, Delete emails) in Settings → Emails → Email history's Clean up. Step 48 shows the read code in the scan's Code not found panel; Step 49 gives Catalog → Filament colors a search box; Step 50 turns the Filament page's Spool column into Color and adds a Number column (a new column the sideways test must fit at every width); Step 51 adds Barcode, Filament code and Copy hex to the spool page; Step 52 lays the filament color form out in three columns with its save bar under the Codes card and a link to the database; Step 53 adds an Edit button and dialog to each code; Step 54 changes no screen (codes get their weights); Steps 55 to 59 add a first **#** column (plain number, linked) to the Printers, Accessories, Projects, Prints and spool lists and leave the name alone in their title column (a new column the sideways test must fit at every width, on the order and spool pages' prints and projects tables too); Steps 60 to 63 drop the leading zeros of every number shown (`1-Bambu A1`, `3-Dragon`, `42-Benchy`, `12-…` spools, `2026/1`, `Order 1`), so every picture with a name in it changes; Step 64 makes Logs settings one full-width card; Step 65 turns the spool form's Name and Color name into Catalog pickers with **Add filament name** and **Add color** (dialogs over the Add spool dialog too), and Step 66 adds its Barcode and Filament code fields and the **Add the codes to the Catalog?** dialog (the two-column spool form at 390 px must still be one column). This step proves once, after all of them, that no list scrolls sideways and every route renders at every width, and takes every picture again, so the 6.8.0 release ships tests and pictures of the final screens. No app change is planned: a fix is only what the tests find.
1. Run `e2e/list-cards.e2e.ts` (the four widths), `e2e/app.e2e.ts` (every route at several widths), `e2e/logs.e2e.ts` (Steps 46b and 46f; the two-column Logs settings at 390 px must still be one column), `e2e/filament-catalog.e2e.ts` and `e2e/scan.e2e.ts` (Steps 48 to 53, 65 and 66; the three-column color form at 390 px must be one column), `e2e/accessories.e2e.ts`, `e2e/orders.e2e.ts`, `e2e/prints-project.e2e.ts`, `e2e/import-projects.e2e.ts` and `e2e/review-bulk-edit.e2e.ts` (Steps 55 to 59), and the specs Steps 60 to 63 changed (`e2e/import-installs.e2e.ts`, `e2e/network-printer.e2e.ts`, `e2e/printer-status.e2e.ts`, `e2e/quote-slicing.e2e.ts`, `e2e/project-folder.e2e.ts`, `e2e/project-slicing.e2e.ts`, `e2e/quotes.e2e.ts`, `e2e/review-fixes.e2e.ts`, `e2e/review-tables.e2e.ts`). Stale text: `grep -rnE "\b0[1-9]-[A-Z]|(^|[^0-9])0[0-9]{2,3}-[A-Za-z]|20[0-9]{2}/0[0-9]{2}" wiki docs README.md` finds no number with leading zeros (project folder names `001_x` excepted). A failure: fix it in the page or in `DataTable.tsx` when it is a class or a column setting; anything bigger goes in the Doubts.
2. `LIST_ROUTES` in `list-cards.e2e.ts` names every page with a list, the new Catalog filament tables and the scan list included (`grep -rl "<DataTable" apps/web/src/pages`); `seedLong` gives the new tables long rows through the API Steps 20 and 22b add; add what is missing.
3. Every new screen of Steps 19 to 31 has its shot, and the Logs tab and Logs settings shots (Steps 46b, 46f) are retaken with a few entries of each type so the statistics show figures, `wiki-emails-settings.png` (Step 47) is retaken, and the Filament page, `spool.png`, `wiki-scan.png` and the Catalog's filament shots are retaken for Steps 48 to 53, and the Printers, Accessories, Projects and Prints lists for Steps 55 to 58, every shot showing a name or a quote number for Steps 60 to 63 (`pnpm screenshots` retakes them all), and Logs settings for Step 64, and `wiki-spool-new.png` for Steps 65 and 66 (a spool made from a Catalog color with a barcode and a filament code, so the spool page and its form show them), in `scripts/screenshots.shot.ts` (`wiki-<screen>.png`, one per screen of the route map) and its route in `wikiRoutes.ts`; add a missing one, as the existing shots do. Then `pnpm screenshots`, and commit only the images that changed (`git status docs/images`).
4. Stale text: the wiki pages Steps 19 to 31 changed (`git diff --stat <6.7.0 tag>..HEAD -- wiki`) still match the screens in the new pictures; fix a stale line in the page it is in. The alt texts of the pictures retaken still describe them.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts` (all of it) and `e2e/app.e2e.ts`, passing; new routes in `LIST_ROUTES` or `seedLong` if Scope 2 finds any
**Docs:** what Scope 3 and 4 find in `wiki/`, `docs/` and README · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 45 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts e2e/logs.e2e.ts e2e/filament-catalog.e2e.ts e2e/scan.e2e.ts e2e/accessories.e2e.ts e2e/orders.e2e.ts e2e/prints-project.e2e.ts e2e/import-projects.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/import-installs.e2e.ts e2e/network-printer.e2e.ts e2e/printer-status.e2e.ts e2e/quote-slicing.e2e.ts e2e/project-folder.e2e.ts e2e/project-slicing.e2e.ts e2e/quotes.e2e.ts e2e/review-fixes.e2e.ts e2e/review-tables.e2e.ts`, then `pnpm wiki:check`
**Done when:** the sideways test passes for every list, the new ones included, at 390, 768, 1280 and 1440 px; `e2e/logs.e2e.ts` passes; `docs/images` shows 6.8.0's screens, the Logs tab, Logs settings, the Emails tab (two Clean up buttons), the Filament page's # and Color columns, the # column of the Printers, Accessories, Projects and Prints lists, names and quote numbers without leading zeros, the full-width Logs settings card, the spool form's Name and Color name pickers and code fields, and the spool page's codes included; `e2e/filament-catalog.e2e.ts`, `e2e/scan.e2e.ts` and Steps 55 to 66's specs pass; `pnpm wiki:check` passes
**Commit:** `test(lists): 6.8.0's screens, the sideways test and new screenshots`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · filament-catalog.e2e.ts waits for the edit form to load (Color name) before filling, in two places (a race made it fail at 5 s and 30 s)


### Release 6.8.0 - Docs, push & stable release
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.8.0`: CHANGELOG (everything since 6.7.0, with the Open Filament Database version of the bundled copy), version `6.8.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update` (Step 21b), `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.8.0` on `main`. Check the run, the release and the wiki.
**Done when:** steps 19 to 26b, 30, 31, 46 to 46g, 47, 48 to 66 and 45 are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
