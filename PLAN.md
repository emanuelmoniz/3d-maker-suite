# 3D Maker Suite - Plan 6.8.0 (open plan)

Steps 19 to 26b, 30, 31 and 45 are 6.8.0 (scan codes to add spools, the Open Filament Database) and end with the 6.8.0 release step. 6.7.0 shipped as its verified steps (alpha.1 and alpha.2 first, then the stable release) and is in its release commit, `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`. A 6.8.0 step is built only after 6.7.0 is released, so no 6.8.0 work lands in 6.7.0.

Only the plan in progress lives here. Earlier plans: 6.6.0 is in its release commit, `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R16).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.8.0 | Docs, push & stable release | todo | none | - | Haiku | Low | none | - |
| 45 | Closing: 6.8.0's screens, the sideways test again, and new screenshots | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 31 | README: a Credits section | todo | Qwen | low | Haiku | Low | Sonnet | Medium |
| 30 | Footer: credit the Open Filament Database while its integration is on | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 26b | Suggest to the database: the dialog in the scan list and on the color's codes | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 26 | Suggest a missing code to the database: the server part | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 25 | Scan with the phone's camera, or from a photo | todo | none | - | Opus | High | Opus | High |
| 24b | Scan: pick one of several colors, or identify a code that isn't found | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 24 | Scan codes to add spools: type a code, a list with quantities, save them all | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 23b | Save several spools at once (the scan list's save) | todo | none | - | Sonnet | High | Opus | High |
| 23 | Look a code up: the Catalog first, then the filament database | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 22e | The Open Filament Database's OrcaSlicer presets, imported as they are | todo | none | - | Sonnet | High | Opus | High |
| 22d | Catalog settings → Sources: the Open Filament Database card | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 22c | Sync brands, materials, filament names and colors from the Open Filament Database, with Choose brands and the brands' logos | todo | none | - | Opus | High | Opus | High |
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
**Status:** todo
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
   - `filamentColors`: `{ brand, material, name, colorName, colorHex, sizes }`;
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
**Verify log:** -


### Step 22d - Catalog settings → Sources: the Open Filament Database card
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -


### Step 22e - The Open Filament Database's OrcaSlicer presets, imported as they are
**Status:** todo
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
**Verify log:** -


### Step 23 - Look a code up: the Catalog first, then the filament database
**Status:** todo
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
**Verify log:** -


### Step 23b - Save several spools at once (the scan list's save)
**Status:** todo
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
**Verify log:** -


### Step 24 - Scan codes to add spools: type a code, a list with quantities, save them all
**Status:** todo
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
**Verify log:** -


### Step 24b - Scan: pick one of several colors, or identify a code that isn't found
**Status:** todo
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
**Verify log:** -


### Step 25 - Scan with the phone's camera, or from a photo
**Status:** todo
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
**Verify log:** -


### Step 26 - Suggest a missing code to the database: the server part
**Status:** todo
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
**Verify log:** -


### Step 26b - Suggest to the database: the dialog in the scan list and on the color's codes
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

## Release


### Step 30 - Footer: credit the Open Filament Database while its integration is on
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -


### Step 31 - README: a Credits section
**Status:** todo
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
**Verify log:** -


### Step 45 - Closing: 6.8.0's screens, the sideways test again, and new screenshots
**Status:** todo
**Closing step:** yes (6.8.0's last step: every new 6.8.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 19 to 26b, 30 and 31 (this re-runs the list and route tests on the screens they add, and photographs them)
**Read first:** Step 39's Scope (the same work for 6.7.0) · `e2e/list-cards.e2e.ts` (`LIST_ROUTES`, `seedLong`, the `for (const width of WIDTHS)` test) · `scripts/screenshots.shot.ts` (the README and wiki shots, one per screen of the route map) · `packages/core/src/wikiRoutes.ts` (the route map) · the Docs lines of Steps 19 to 31 above
**Copy from:** Step 39 (its Scope 1 to 5), for what Steps 19 to 31 changed
**Scope:** Steps 19 to 31 add the Catalog's Filament names and Filament colors tables, the spool form's color pick, the scan list and its camera, the Open Filament Database card in Catalog settings → Sources, the suggest dialog and the footer's credit. This step proves once, after all of them, that no list scrolls sideways and every route renders at every width, and takes every picture again, so the 6.8.0 release ships tests and pictures of the final screens. No app change is planned: a fix is only what the tests find.
1. Run `e2e/list-cards.e2e.ts` (the four widths) and `e2e/app.e2e.ts` (every route at several widths). A failure: fix it in the page or in `DataTable.tsx` when it is a class or a column setting; anything bigger goes in the Doubts.
2. `LIST_ROUTES` in `list-cards.e2e.ts` names every page with a list, the new Catalog filament tables and the scan list included (`grep -rl "<DataTable" apps/web/src/pages`); `seedLong` gives the new tables long rows through the API Steps 20 and 22b add; add what is missing.
3. Every new screen of Steps 19 to 31 has its shot in `scripts/screenshots.shot.ts` (`wiki-<screen>.png`, one per screen of the route map) and its route in `wikiRoutes.ts`; add a missing one, as the existing shots do. Then `pnpm screenshots`, and commit only the images that changed (`git status docs/images`).
4. Stale text: the wiki pages Steps 19 to 31 changed (`git diff --stat <6.7.0 tag>..HEAD -- wiki`) still match the screens in the new pictures; fix a stale line in the page it is in. The alt texts of the pictures retaken still describe them.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts` (all of it) and `e2e/app.e2e.ts`, passing; new routes in `LIST_ROUTES` or `seedLong` if Scope 2 finds any
**Docs:** what Scope 3 and 4 find in `wiki/`, `docs/` and README · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 45 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts`, then `pnpm wiki:check`
**Done when:** the sideways test passes for every list, the new ones included, at 390, 768, 1280 and 1440 px; `docs/images` shows 6.8.0's screens; `pnpm wiki:check` passes
**Commit:** `test(lists): 6.8.0's screens, the sideways test and new screenshots`
**Handoff:** -
**Fix list:** -
**Verify log:** -


### Release 6.8.0 - Docs, push & stable release
**Status:** todo
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.8.0`: CHANGELOG (everything since 6.7.0, with the Open Filament Database version of the bundled copy), version `6.8.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update` (Step 21b), `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.8.0` on `main`. Check the run, the release and the wiki.
**Done when:** steps 19 to 26b, 30, 31 and 45 are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
