# 3D Maker Suite - Plan 6.9.1 (open plan)

6.9.1 reworks the scan page into **Bulk add spools**: Steps 1 to 7. 6.9.0 (the AI connection and the Publishing module) is in its release commit, `git show b828fa2d75b1957ba6d42209daa2fa784e3764d4:PLAN.md`.

Only the plan in progress lives here. Earlier plans: 6.8.0 is in `git show bad0deeadb700370be1946bf5aab0875956eed4d:PLAN.md`; 6.7.0 in `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`; 6.6.0 in `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R19).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.9.1 | Docs, push & stable release | ✅ verified | none | - | Haiku | Low | none | - |
| 7 | Closing: the bulk add page (Steps 1 to 6), the sideways test and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 6 | Bulk add: tick lines, then delete or edit them together | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 5 | Bulk add: an unknown code opens a new spool window with the barcode filled in | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 4b | Bulk add: price and purchased date on each line, and in Edit with the barcode | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4 | Bulk add: a line's rules in one tested file (own price and date, barcode, editing) | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 3 | Bulk add: "Default fields for bulk add" first and folded, and icons for a line's actions | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 2 | "Scan codes" is now "Bulk add spools": the button, the page and the guide | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 1 | Bulk add: each line can have its own price and purchased date (API) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |

<!-- steps:end -->

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request or list>` | one or more steps below with Status `todo` |
| Build | the step's **Local builder** (Qwen, the "Qwen local" profile), or its **Claude builder** when Qwen isn't running or the step names no local one | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Local builder / Claude builder / Verifier** carry the model and the level to type in `/effort` before the command. Every step names both builders: Qwen builds when it runs, Claude when it doesn't; `none (why)` as Local builder means only Claude builds it. In the Qwen profile the level maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh.
- **Batches:** plan several steps, then build them one by one, then verify them one by one; `pnpm step` shows what is next. **Needs** names the steps that must be built first. `pnpm step run build|verify|pipeline <steps>` runs a batch by itself, one fresh session per step with each one's model and effort.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Steps

### Step 1 - Bulk add: each line can have its own price and purchased date (API)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `packages/core/src/schemas/filament.ts`, from the comment "Several spools at once" to `spoolBatchResultSchema` · `apps/server/src/routes/filamentSpoolBatch.ts`, the `createSpool` call at the end · `apps/server/src/spoolBatch.test.ts`, its first test and `databaseLine`
**Copy from:** `spoolBatchSchema`'s own `purchasedAt` and `pricePaid` (same schemas, but nullable) · `spool.brandId !== undefined ? … : …` in the route's `createSpool` call (absent and `null` mean different things)
**Scope:** no screen changes; Step 4b sends the two fields.
1. `packages/core/src/schemas/filament.ts`, `spoolBatchLineSchema`: `pricePaid: spoolSchema.shape.pricePaid.optional()` and `purchasedAt: spoolSchema.shape.purchasedAt.optional()` (both nullable already, so a line takes a value, `null` or nothing), beside `quantity`, not inside `spool`. The comment above `scanSpoolFieldsSchema` says: the batch's price and date are the default, a line's own wins, `null` on a line means none.
2. `apps/server/src/routes/filamentSpoolBatch.ts`, `createSpool`: `pricePaid` is `line.pricePaid !== undefined ? line.pricePaid : (req.body.pricePaid ?? null)`, `purchasedAt` the same way. Examples, with the batch at 2199: a line without the field → 2199; a line with 1850 → 1850; a line with `null` → `null`. `location` stays the batch's only.
**i18n:** none
**Tests:** `apps/server/src/spoolBatch.test.ts`, new test: a batch with `pricePaid: 2199` and `purchasedAt: "2026-12-01T00:00:00.000Z"` and three lines (nothing of its own, quantity 2; `pricePaid: 1850` and `purchasedAt: "2026-12-20T00:00:00.000Z"`; both `null`) gives those values on the four spools; a line's negative price answers 400. The existing tests pass unchanged
**Docs:** `docs/architecture.md`, "Several spools at once": a line's own `pricePaid` and `purchasedAt` win over the batch's, `null` means none (6.9.1 Step 1) · wiki: none (Step 4b) · screenshots: no
**Checks:** `pnpm check:changed --step 1`
**Done when:** a line's own price and date are on its spools, a line without them takes the batch's, `null` gives none
**Commit:** `feat(filament): a price and purchased date per line of the spool batch`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (no screen changed)

### Step 2 - "Scan codes" is now "Bulk add spools": the button, the page and the guide
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/locales/en/filament.json`, `scan` · `wiki/Filament.md`, "Scan codes to add spools" · `docs/wiki-guide.md`, the route map rules
**Copy from:** nothing: texts and links only
**Scope:** only names change; the route `/filament/spools/scan`, the i18n key names and the file names stay.
1. `apps/web/src/locales/en/filament.json`: `scan.title` and `scan.link` "Bulk add spools"; `scan.linkHint` "Adding several? Bulk add spools". The button on the Filament page, the page's title and its list's name follow by themselves.
2. `wiki/Filament.md`: the heading becomes `## Bulk add spools`, its first paragraph names the button **Bulk add spools** and the add form's link **Adding several? Bulk add spools**.
3. `packages/core/src/wikiRoutes.ts`: the section of `/filament/spools/scan` is `bulk-add-spools`.
4. Every link to `Filament.md#scan-codes-to-add-spools` and every **Scan codes** that names the page: `wiki/Catalog.md`, `wiki/Open-Filament-Database.md` (2), `wiki/Public-Access.md`, `wiki/Troubleshooting.md` (2), `wiki/Use-From-Another-Device.md`, and R-test text "Filament → Scan codes" in `plans/real-world-tests.md`. Afterwards `grep -rn "Scan codes\|scan-codes-to-add-spools" wiki docs plans/real-world-tests.md README.md apps/web/src packages/core/src e2e` finds nothing.
5. `e2e/list-cards.e2e.ts`: `table(page, "Scan codes")` → `table(page, "Bulk add spools")`.
**i18n:** `filament:scan.title` "Bulk add spools" · `filament:scan.link` "Bulk add spools" · `filament:scan.linkHint` "Adding several? Bulk add spools"
**Tests:** e2e `e2e/scan.e2e.ts`, new test: on `/filament` the link **Bulk add spools** opens the page, whose heading is "Bulk add spools"
**Docs:** Scope 2 and 4 · screenshots: Step 7 · README: none (it names no button)
**Checks:** `pnpm check:changed --step 2 --e2e e2e/scan.e2e.ts`, then `pnpm wiki:check`
**Done when:** the button, the page and the guide say **Bulk add spools**; the page's Help link opens the renamed section; nothing says "Scan codes" any more
**Commit:** `feat(filament): "Scan codes" is now "Bulk add spools"`
**Handoff:**
- -

**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (label-only change; no screen layout touched, screenshots are Step 7)

### Step 3 - Bulk add: "Default fields for bulk add" first and folded, and icons for a line's actions
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 2
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx`, `readStored`, the `useEffect` that stores the list, `onSave`, the `actions` column, the `Section` with `filament:scan.forAll` and the Clear list `ConfirmDialog` · `apps/web/src/components/Collapsible.tsx` · `docs/design/patterns.md`, "Lists: `DataTable`", Row actions
**Copy from:** `apps/web/src/pages/filament/CatalogForms.tsx`, the `actions` column of the codes table (`Pencil`, `Send`, `Trash2 text-bad` in a `corner`) · `ScanPage.tsx`, `readStored` and its `useEffect` (for the defaults)
**Scope:** all in `ScanPage.tsx`.
1. The **For all spools** `Section` becomes a `Collapsible` with the title `filament:scan.defaults`, closed at first (its default), and moves up: the first child of the page's `grid gap-6`, above the **Code** form. The same three fields (Purchased, Price per spool, Location) in the same `grid gap-4 sm:grid-cols-3`. Its `hint`: `filament:scan.defaultsHint`.
2. The three values become one state, `defaults: { purchased: string; price: string; location: string }` (`purchased` is `DateInput`'s "yyyy-mm-dd", `price` the text typed), kept in `sessionStorage` under `scan-defaults` the way the list is under `scan-list`: folded, a reload that emptied them would go unseen. Saving removes both; **Clear list** empties both.
3. The `actions` column: `rowActions: "corner"`, a `flex items-center justify-end gap-1` of `IconButton`s in this order: `Pencil` (`label` `filament:scan.editNamed`), `Send` (`filament:suggest.action`, only when `canSuggest(l)`, as now), `Trash2 text-bad` (`filament:scan.removeNamed`). `{{name}}` is the text the title column shows (`filament:spools.filamentOption`, or `filamentOptionNoBrand`): put it in one function `lineName(l)` that the title column uses too. The trash icon still drops the line at once, without a question.
**i18n:** `filament:scan.defaults` "Default fields for bulk add" · `filament:scan.defaultsHint` "Every spool of the list gets these." · `filament:scan.editNamed` "Edit {{name}}" · `filament:scan.removeNamed` "Remove {{name}}" · gone: `filament:scan.forAll`, `filament:scan.remove` (`filament:scan.edit` stays, the window's title)
**Tests:** e2e `e2e/scan.e2e.ts`: the first test opens **Default fields for bulk add** before it fills Location; new test: the section is the first card and closed, a Location typed in it is still there after a reload, and **Clear list** empties it; the Edit test finds the icon by "Edit Acme · PLA Basic · Plum"; a line's trash icon ("Remove …") drops it
**Docs:** `wiki/Filament.md`, "Bulk add spools": the defaults come first in the list of steps (the section is closed, its three fields, they stay after a reload and go with **Clear list** or a save), a line's actions are icons (pencil, send, red trash) · screenshots: Step 7
**Checks:** `pnpm check:changed --step 3 --e2e e2e/scan.e2e.ts`
**Done when:** the page starts with a closed **Default fields for bulk add**; a line's row has only icon buttons, in the corner like the other lists; the defaults survive a reload
**Commit:** `feat(filament): bulk add starts with its default fields, and a line's actions are icons`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff, checks and e2e re-run; screens not opened in a browser, covered by the e2e specs)

### Step 4 - Bulk add: a line's rules in one tested file (own price and date, barcode, editing)
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Steps 1 and 3
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx`, everything above `export function ScanPage` and the `onSubmit` of the Edit `FormDialog` · `packages/core/src/services/filamentCodes.ts`, `parseCode` · `apps/server/src/routes/filamentSpoolBatch.ts` (what it does with `source`, `spool` and `saveToCatalog`)
**Copy from:** `ScanPage.tsx`: the types and helpers move as they are; the Edit dialog's `onSubmit` holds today's rule (`hit`, `look`, `spool`) · `apps/web/src/lib/filamentCodes.ts`, `shownCode`
**Scope:** new `apps/web/src/pages/filament/scan/lines.ts`, pure functions without React. The page looks and works as before; Steps 4b, 5 and 6 build on it.
1. Move from `ScanPage.tsx` into it and export: `ScanCode`, `ScanSource`, `ManualSource`, `Look`, `ScanLine`, `ScanDefaults` (Step 3's shape), `DEFAULT_GRAMS`, `sameSource`, `lookOf`, `lineFor` (with `fromCatalog` and `fromDatabase`), `toBatchLine`, and the readers of both storage keys.
2. `ScanLine` gets `price?: string` and `purchased?: string`, the texts as `ScanDefaults` holds them. Absent = follows the default; `""` = none, on purpose. `shownOf(line, defaults)` gives `{ price, purchased }` as `line.price ?? defaults.price` and the same for the date. Default price "20": a line without `price` shows "20" and follows when the default becomes "25"; `price: "18.5"` stays "18.5"; `price: ""` stays empty. `toBatchLine` adds nothing for an absent one, `pricePaid: null` / `purchasedAt: null` for `""`, else the cents (`"18.5"` → 1850) and `dateInputToIso`.
3. `codeOf(text, current?: ScanCode)`: `null` for an empty text; `current` itself when the text is what `shownCode` shows of it (so a filament code keeps its kind); else `parseCode`'s `gtin` or `other`; `"invalid"` for a wrong check digit or a text `parseCode` refuses. "6977252427500" → `{ kind: "gtin", code: "06977252427500" }`; "6977252427501" → `"invalid"`.
4. `editLine(line, change: LineChange): ScanLine`, the one way a line changes (Edit now, bulk edit in Step 6). `LineChange` has only optional keys: `brand: { id, name } | null`, `material: { id, name }`, `name`, `colorName`, `colorHex`, `grams`, `price`, `purchased`, `code: ScanCode | null`, `saveToCatalog`. **An absent key changes nothing.** By the line's source:
   - `catalog` and `database`: as the dialog does now, the look takes the change and `spool` holds only what differs from `hit`. Hit "Plum", line "Deep purple" → `{ colorName: "Plum" }` leaves no `spool.colorName`. A brand or material the Catalog doesn't have yet (`brandId: null` with a brand name, from the database) keeps its name when the key is absent.
   - `manual` (filled in by hand, its color doesn't exist yet): brand, material, name, color name and color are written into `source.manual` (and the look and `hit`), not into `spool`, so correcting a typo doesn't make the wrong color in the Catalog. A brand with an id writes `brandId` and drops `brandName`; `null` drops both. An empty `name` or `colorName` is ignored (the server needs both).
   - `none` (no right to manage the Catalog): `spool` always holds every field, never only the differences, or the save fails with "Filament material not found". That is a bug today.
   - `grams`: `spool.initialGrams`, left out when `null` or 1000, for every source.
   - `code`: `null` removes it; another code replaces it and clears `suggested`; the same one keeps both.
5. `sameSource` for two `manual` sources compares the brand too (`brandId`, and `brandName` ignoring case): the same name and color of two brands are two lines.
6. `ScanPage.tsx` imports all this, and the Edit dialog's `onSubmit` builds a `LineChange` and calls `editLine`, with a key for `brand` or `material` only when its pick differs from the one the window opened with.
**i18n:** none
**Tests:** new `apps/web/src/pages/filament/scan/lines.test.ts`: each example of Scope 2 to 5; `editLine` for the four sources, once with an empty change (the line comes back equal), once changing the color name, once changing the brand; an edited `none` line still sends its material; two manual lines of two brands are not the same source · e2e `e2e/scan.e2e.ts` passes unchanged
**Docs:** none (nothing a user sees) · screenshots: no
**Checks:** `pnpm check:changed --step 4 --e2e e2e/scan.e2e.ts`
**Done when:** `ScanPage.tsx` holds no rule about a line any more; the tests cover the four sources; the page works as before
**Commit:** `refactor(filament): the bulk add list's rules in one tested file`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `editLine` dropped a line's `initialGrams` when `grams` was absent, now keeps it; tests for every source's color and brand change, a weight kept, and a database brand not in the Catalog; no screen changed (refactor), e2e covers the page

### Step 4b - Bulk add: price and purchased date on each line, and in Edit with the barcode
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 4
**Read first:** `apps/web/src/pages/filament/scan/lines.ts` (Step 4) · `apps/web/src/pages/filament/ScanPage.tsx`, the `quantity` column and the Edit `FormDialog` · `apps/web/src/pages/filament/CatalogSelect.tsx` · `apps/web/src/components/DateInput.tsx`, its props
**Copy from:** `ScanPage.tsx`, the `quantity` column (an input in a cell) and the Edit dialog's fields · `apps/web/src/pages/filament/SpoolFormPage.tsx`, the **Barcode** field and its `barcodeError`
**Scope:**
1. `ScanPage.tsx`, two columns after `weight`: **Price** (`numeric`, a `type="number"` input, `min={0} step={0.01}`, `inputClass` with `w-24`) and **Purchased** (a controlled `DateInput` in a `w-40` span, without `useToday`). Both show `shownOf(l, defaults)` and write the line's own `price` or `purchased` as typed; emptied is `""`, none. `aria-label` is the column's header.
2. New `apps/web/src/pages/filament/scan/LineFields.tsx`: the fields of the Edit window, moved out of `ScanPage.tsx`, for Step 5 to use too. In this order: Brand, Material, Name, Color, Color name, **Barcode**, Initial weight, **Price**, **Purchased** (`DateInput` with `name` and `useToday`), and Save to the Catalog too. Props: the start values, `required` for name and color name (a `manual` line), `barcodeError`, `saveToCatalog` (whether to show the checkbox: `catalog` and `database` lines, with `manage`).
3. The Edit window uses it: Barcode starts on the line's code (`shownCode`), Price and Purchased on `shownOf`. On Save, `codeOf` gives the code; `"invalid"` shows `filament:spools.barcodeInvalid` on the field and keeps the window open. `price` and `purchased` go in the `LineChange` only when they differ from what the window opened with, so a line that follows the default goes on following it.
4. A database line whose brand or material the Catalog doesn't have yet opens with that pick empty, and Material then blocks Save today. `CatalogSelect` gets an optional `hint` (passed to its `FormField`); the empty pick shows `filament:scan.madeOnSave` with the name, and Material is `required` only when the line has no material name.
5. The hint of **Default fields for bulk add** (`filament:scan.defaultsHint`) says a line's own value wins.
**i18n:** `filament:scan.madeOnSave` "Leave it empty to add {{name}} to the Catalog on save." · `filament:scan.defaultsHint` "Every line starts with these. A price or date changed on a line is that line's own." · reused: `filament:spools.priceColumn`, `filament:spools.purchasedAt`, `filament:spools.price`, `filament:catalog.codes.kinds.gtin`, `filament:spools.barcodeInvalid`
**Tests:** e2e `e2e/scan.e2e.ts`: the default price 20 shows on the line, the line's own price 18.50 stays when the default becomes 25, and the saved spools have 1850 and, for a second line, 2500 (cents); Edit changes the purchased date and the barcode, and after the save the color has the new barcode; a barcode with a wrong check digit keeps the window open with its message; a database line of a brand the Catalog doesn't have is edited (only its price) and saved, with its brand's name still in its title · `lines.test.ts`: only if a rule changes
**Docs:** `wiki/Filament.md`, "Bulk add spools": the line's **Price** and **Purchased**, how they follow the defaults, Edit's new fields (Barcode, Price, Purchased) · screenshots: Step 7
**Checks:** `pnpm check:changed --step 4b --e2e e2e/scan.e2e.ts`
**Done when:** each line has its price and purchased date, filled from the defaults and changeable in the list and in Edit; Edit has the barcode; the spools are saved with each line's own values
**Commit:** `feat(filament): a price, a purchased date and the barcode on each bulk add line`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (screens not opened in a browser; e2e covers the 390 px no-sideways scroll)

### Step 5 - Bulk add: an unknown code opens a new spool window with the barcode filled in
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 4b
**Read first:** `apps/web/src/pages/filament/ScanPage.tsx`: `add`, `onFind`, `onBrand`, `onPick`, `onHand`, `closePanel`, the options built for the panel, and the `Section` with `filament:scan.notFoundTitle` · `apps/web/src/pages/filament/scan/LineFields.tsx` and `lines.ts` · `apps/web/src/components/FormDialog.tsx` · `apps/web/src/pages/filament/scan/CameraScan.tsx` (how it calls `onCode`)
**Copy from:** `ScanPage.tsx`: the panel's find and pick code moves as it is, `onHand` becomes the window's Add · the Edit window of Step 4b (a `FormDialog` with `LineFields`)
**Scope:** the user's decision: the panel under the field goes; a window with Edit's fields opens instead, and its **Add** puts a line in the list, saved with the others.
1. New `apps/web/src/pages/filament/scan/NewLineDialog.tsx`: a `FormDialog` (title `filament:scan.newTitle`, `submitLabel` `filament:scan.add`), opened with the scanned code and mounted fresh for each one. First a visible paragraph, `filament:scan.notFoundBody` (without `manage`: `filament:scan.noRight`), then `LineFields` with **Barcode** filled in (`shownCode`), color `#808080`, 1000 g, Price and Purchased on the defaults, name and color name required, no "Save to the Catalog too". The Barcode field shows the hint `filament:scan.readCodeHint` (a `LineFields` prop).
2. Its **Add** makes what `onHand` makes now: with `manage` a `manual` line with the code of the Barcode field (`codeOf`; `"invalid"` shows the message and keeps the window open), without it a `none` line. Weight, price and date go on it through `editLine`; price and date only when changed from the default.
3. New `apps/web/src/pages/filament/scan/FindColor.tsx`: a `Collapsible` (`as="h3"`, closed, title `filament:scan.findInstead`) above the fields, holding the panel's other parts as they are: the note about the Open Filament Database with its link, Brand, Filament code with **Find**, Name and Color with **Add**, the "Codes you taught the app" link. A hit adds its line with the scanned code and closes the window; several open **Which one is it?**. Its queries move with it and run only while the window is open. It has forms of its own, and a form can't be inside a form: `FormDialog` gets an optional `before?: ReactNode`, drawn above its `<form>`.
4. In `ScanPage.tsx`'s `add`, before the window opens: when a line of the list already has that code (same kind and code), ask `filament:scan.again` for that line instead. Scanning a second box of the same unknown spool must not ask for everything again.
5. While the window, **Which one is it?** or **Add one more spool?** is open, `add` ignores what the camera reads.
6. After **Add** or a hit, the Code field is empty; **Cancel** keeps what was typed there and adds nothing.
**i18n:** `filament:scan.newTitle` "New spool" · `filament:scan.notFoundBody` "Nothing has this code yet. Fill in the spool once; the next scan finds it." · `filament:scan.findInstead` "Find the color instead" · gone: `filament:scan.notFoundTitle`, `filament:scan.readCode`, `filament:scan.byHand`, `filament:scan.withoutColor`
**Tests:** e2e `e2e/scan.e2e.ts`: new test: an unknown barcode opens **New spool** with the barcode in its field; filled in and added, the line has it, the same code again asks **Add one more spool?**, and after the save the next scan finds the color; Cancel adds no line. Changed: "identified once" and the two suggest tests open **Find the color instead** first (look inside `getByRole("region", { name: "Find the color instead" })`, since the window has a Brand and a Name too); the editor's test uses the window's **Add**, then edits the line and saves it; "without the database" looks in the same section · `lines.test.ts`: a manual line made here, with a price of its own and with none
**Docs:** `wiki/Filament.md`, "Bulk add spools", the steps about a code found nowhere and about working without the database · `wiki/Troubleshooting.md`, "A scanned code isn't found" · `wiki/Open-Filament-Database.md`: only if a text it quotes changed · `docs/design/components.md`, the dialog's section: `FormDialog`'s `before` · `docs/adr/0029-filament-codes-and-ofd.md`: only if it describes the panel · screenshots: Step 7
**Checks:** `pnpm check:changed --step 5 --e2e e2e/scan.e2e.ts`
**Done when:** a code found nowhere opens the **New spool** window with its barcode filled in; Add puts the line in the list; the find by filament code and the color pick still work, inside the window; `ScanPage.tsx` has no panel left
**Commit:** `feat(filament): an unknown code opens a new spool window with its barcode`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the note now comes first, above the fold, with a gap before the form (`FormDialog`'s `before` gets `mb-4`); a wrong barcode shows under its field (`barcodeError`), not at the form's end; the editor e2e test now edits the line before the save · looked at the New spool window at 1280 and 390 px, light and dark, the fold open and the wrong-barcode state

### Step 6 - Bulk add: tick lines, then delete or edit them together
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Step 5
**Read first:** `apps/web/src/pages/import/BulkEditDialog.tsx` (the look and the "Don't change" of every field) · `apps/web/src/components/DeleteBar.tsx` and its test · `apps/web/src/components/DataTable.tsx`, `selection`, `bulkRows` and `select` · `apps/web/src/pages/filament/scan/lines.ts`, `editLine` and `codeOf`
**Copy from:** `apps/web/src/pages/publishing/PublishingPage.tsx`, `select` with a `DeleteBar` · `BulkEditDialog.tsx`, the column fields (a `Combobox` for the choice, the value under it, `fieldClass`)
**Scope:**
1. `DeleteBar.tsx`: optional `children`, more secondary buttons, drawn before **Delete N**.
2. `ScanPage.tsx`, the `DataTable`: `select` with `can: true` (the lines aren't saved yet, so no right beyond the page's), `name: lineName`, and a `DeleteBar` as its bar: `remove` drops the lines from the list and gives back `[]`, `title` `filament:scan.deleteMany`, `description` `filament:scan.deleteBody`. In it a secondary `Button`, `import:edit.open` ("Bulk edit…").
3. `DataTable.tsx`: without `server`, a ticked row that is no longer in `rows` isn't ticked any more. Otherwise a ticked line dropped by its trash icon stays in "2 selected".
4. New `apps/web/src/components/BulkField.tsx`: one field of a bulk edit form. `BulkField({ label, choices, value, onChange, children })`: a `FormField` with a `Combobox` of the choices, muted on "Don't change" and with the accent border once changed (`fieldClass` moves here and `BulkEditDialog.tsx` imports it; nothing else changes there), and `children`, the value's control, under it while the choice is `value`.
5. New `apps/web/src/pages/filament/scan/BulkLinesDialog.tsx`: a `FormDialog` (title `import:edit.title` with the count, `submitLabel` `common:table.apply`) with every field of the Edit window, each on `import:edit.keep` ("Don't change") at first:
   - Don't change / Set a value / Empty: Brand (a `Combobox` of the Catalog's brands), Name, Color name, Barcode, Price, Purchased (`DateInput`);
   - Don't change / Set a value: Material (a `Combobox`), Color (`type="color"`), Initial weight;
   - Don't change / Yes / No, with `manage` only: Save to the Catalog too.
   A value's control is `required`, its `aria-label` `import:edit.valueOf`; a barcode with a wrong check digit shows `filament:spools.barcodeInvalid` and doesn't apply.
6. Apply builds one `LineChange` with only the changed fields and runs `editLine` on each ticked line: Empty is `null` for Brand and Barcode and `""` for the others (so an emptied price is none, not the default). A line filled in by hand keeps its name and color name when they are emptied (Step 4's rule). The lines stay ticked, and `DataTable`'s `notice` shows a `SelectionResult` with `import:edit.result.done`.
**i18n:** `filament:scan.deleteMany_one` "Delete {{count, number}} line from the list?" · `filament:scan.deleteMany_other` "Delete {{count, number}} lines from the list?" · `filament:scan.deleteBody` "These lines aren't saved yet. Your spools and the Catalog don't change." · reused: `import:edit.open`, `import:edit.title`, `import:edit.keep`, `import:edit.value`, `import:edit.valueOf`, `import:edit.result.done`, `import:review.empty`, `common:table.apply`, `filament:catalog.codes.yes`, `filament:catalog.codes.no`
**Tests:** `apps/web/src/components/DeleteBar.test.tsx`: its children show before Delete · `apps/web/src/components/DataTable.test.tsx`: a client list's ticked row that leaves `rows` leaves the bar's count · `apps/web/src/components/BulkField.test.tsx` (new): starts on "Don't change" without the value's control; "Set a value" shows it · e2e `e2e/scan.e2e.ts`: three lines, tick two, **Bulk edit…**: every field says "Don't change"; set Price 15 and Purchased, Apply: "2 rows changed.", the third line is as it was, and so are the names of the two; the saved spools have it; tick two, **Delete 2**, confirm: one line left; select all ticks every line · e2e `e2e/review-bulk-edit.e2e.ts` passes unchanged
**Docs:** `wiki/Filament.md`, "Bulk add spools": ticking lines, **Bulk edit…** (each field on Don't change, Set a value, Empty) and **Delete 2** · `docs/design/components.md`: a section for `BulkField`, and `DeleteBar`'s `children` in "Archive, restore and delete" · screenshots: Step 7
**Checks:** `pnpm check:changed --step 6 --e2e e2e/scan.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/publishing.e2e.ts e2e/tags-manage.e2e.ts`
**Done when:** every line has a checkbox; ticked lines are deleted together after a question, or edited together in a window that has every field of Edit, all on "Don't change" at first
**Commit:** `feat(filament): bulk add lines are edited and deleted together`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the bulk edit window lists its fields in the Edit window's order (Brand, Material, Name, Color, Color name, Barcode, Initial weight, Price, Purchased); a wrong barcode marks its input `aria-invalid` · Doubts: no Add in the Brand and Material picks is right (a bulk edit picks from the Catalog), the lint failure is outside this step · looked at the bar, the window (fresh, with values set, and Apply blocked by an empty required pick), the result and the delete question at 1280 and 390 px, light and dark

### Step 7 - Closing: the bulk add page (Steps 1 to 6), the sideways test and new screenshots
**Status:** verified
**Closing step:** yes (6.9.1's last step: every new 6.9.1 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 1, 2, 3, 4, 4b, 5 and 6
**Read first:** `e2e/list-cards.e2e.ts`, the `/filament/spools/scan` part of the `for (const width of WIDTHS)` test · `scripts/screenshots.shot.ts`, `shoot` and the `scan` shot · the Docs lines of Steps 2 to 6
**Copy from:** `scripts/screenshots.shot.ts`, the shots of `wiki-listing-checklist` (a page prepared by hand, then a screenshot)
**Scope:** Steps 1 and 4 change no screen. Step 2 renames the button and the page to **Bulk add spools**; Step 3 puts the closed **Default fields for bulk add** first and makes a line's actions icons; Step 4b adds Price and Purchased to each line, and with the barcode to Edit; Step 5 replaces the "Code not found" panel with the **New spool** window; Step 6 adds the checkboxes, the bar and the bulk edit window. No app change is planned: a fix is only what the tests find.
1. `e2e/list-cards.e2e.ts`: on the bulk add page the test also ticks the line (the bar shows) and checks that the page doesn't scroll sideways; at 390 px it opens the Edit window and **Bulk edit…** and checks each `dialog` for sideways scrolling too. A failure: fix it in the page when it is a class or a column setting; anything bigger goes in the Doubts.
2. Run the specs in Checks.
3. Shots: `wiki-scan` leaves the plain list and is prepared by hand: two lines from seeded colors with codes, a price and a date, one line ticked. New `wiki-scan-new` (the **New spool** window for an unknown barcode, 2000000000015) and `wiki-scan-bulk-edit` (the bulk edit window). No real brand's pictures or logos. Then `pnpm screenshots`, and commit only the images that changed.
4. `wiki/Filament.md`, "Bulk add spools", shows the three pictures with an alt text, and its steps read well from top to bottom after five edits; fix a stale line where it is, also in the other pages Step 2 names.
**i18n:** none
**Tests:** e2e: the specs in Checks, passing
**Docs:** what Scope 4 finds · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 7 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts e2e/scan.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/publishing.e2e.ts e2e/tags-manage.e2e.ts`, then `pnpm wiki:check --strict`
**Done when:** the bulk add page and its windows don't scroll sideways at 390, 768, 1280 and 1440 px; `docs/images` shows the page as Steps 2 to 6 leave it; `pnpm wiki:check --strict` passes
**Commit:** `test(filament): the bulk add page, the sideways test and new screenshots`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (looked at the three new screenshots at 1280 px; the 390 px sweep and window tests pass)

### Release 6.9.1 - Docs, push & stable release
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.9.1`: CHANGELOG (everything since 6.9.0), version `6.9.1` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update`, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.9.1` on `main`. Check the run, the release and the wiki.
**Done when:** Steps 1 to 7 are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
