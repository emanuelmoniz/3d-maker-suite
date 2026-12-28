# Builder cookbook

For whoever builds a step with `/build-step` (usually the local Qwen model, sometimes Claude). The rules
are in CLAUDE.md; this file says **where to copy from**. Copying an existing pattern beats following a
rule from memory. The verifier adds a line under "Mistakes seen" each time a mistake repeats.

## How to work

- **Read only what the step needs:** your step in `PLAN.md` (Grep `### Step N ` and read that section),
  this file, and the files the step names. Never open `plans/`, `BACKLOG.md` or the whole CHANGELOG.
  For a large file, Grep first, then Read with `offset`/`limit`. Keep the session well under 150k tokens.
- **Edit, don't rewrite.** Use Edit on existing files. Write only new, small files; a new file over
  about 200 lines goes in parts (a reply is capped at 32k tokens, thinking included, and a long Write gets cut off).
- **Copy the pattern the step names.** If it names none, take the row below that fits, or the closest
  existing page. Never make a new component for something the table below already has.
- **Unsure? Write it in the Handoff under "Doubts".** Don't guess silently, and don't widen the scope.

## Where to copy from

| To do | Copy from | Notes |
|---|---|---|
| A list or table | `apps/web/src/pages/clients/ClientsPage.tsx` | `DataTable`; search, filters and sort in the **Filters & Order** card it draws above the list from the column settings (`filter`, `sort` with `server`; `filterValue`, `filterOptions`, `sortValue` in client mode), closed at first; row actions last, with `rowActions` (`corner` for icon buttons, `row` for buttons with text; delete is the red `Trash2` icon, never text, and a module's list lets rows be ticked — `archiveColumn` or `select` with `DeleteBar`); `title: true` on the column that names the row (a card's title). A shared width is `width: "16rem"`, never `className`. The rows are cards, one line or several, picked by `DataTable` (ADR-0028), with no pictures in them (thumbnails, logos); a color in a card is a `ColorChip`. Never a bar of a page's own. A list's start order is `defaultSort` (`server.defaultSort`; in client mode the title column unless set), shown in Order; a list whose rows come in another order passes `defaultSort`. |
| Data hooks for a page | `apps/web/src/lib/clients.ts` | `useQuery`/`useMutation` with `api()`; invalidate the entity's query key on save. |
| A form page | `apps/web/src/pages/clients/ClientFormPage.tsx` | `grid gap-4 sm:grid-cols-2`, `FormField`, the save bar (`SaveBar` straight in the form or page, never in a `div` of its own). |
| A dropdown | `ProjectFormPage.tsx`, the **Preview file** field | `<FormField label hint>{(p) => <Combobox {...p} … />}</FormField>`. Never a bare `<select>`. |
| Pick and add | `QuoteFormPage.tsx`, the **Project** field | Visible label, `Combobox` and an Add `Button` (with `Plus`) in a `flex gap-2` row. `PickerWithAdd` when Add opens a dialog. |
| Pick a file of a project | `FilePicker` | `apps/web/src/components/FilePicker.tsx`: the label, the `Combobox` and **Add**; pass the files not added yet, the added ones are rows below (as in `SliceSetup` and a listing's **Files**). |
| A hint | `docs/design/hints.md` | The `hint` prop of `FormField`, `Section`, `PageHeader`, `AddDialog`/`FormDialog`, or `HintIcon`. Never a muted paragraph. |
| A button that sends a request | `docs/design/busy.md` | `Button`'s `busy` prop (`busy={save.isPending}`); in a list, only on the pressed row (Delete in `BackupSection.tsx`). Never your own spinner or only `disabled`. |
| A button that opens a menu | `apps/web/src/components/AiMenu.tsx` | A `Menu` with `text` (a secondary `Button` with a chevron), items are ghost `Button`s; one action stays a `Button`. |
| An icon-only button | `IconButton` | `label` is required (the accessible name and the tooltip); `busy` like Button |
| Delete rows of a list | `apps/web/src/pages/publishing/PublishingPage.tsx` | `select` with a `DeleteBar` (or `archiveColumn` when the rows can be archived, `ClientsPage.tsx`); the trash icon in the row is `Trash2 text-bad`, never a text button |
| A new card on a page | `apps/web/src/pages/clients/ClientDetailPage.tsx` | Inside the page's `grid gap-…` container: `grid grid-cols-1 gap-6` on an item's page, `grid gap-4` in settings and forms (halves in `cardGrid`). The card never brings an outer margin; a new card goes **inside** the container, never after it (docs/design/patterns.md, Page spacing). |
| A folding section | `apps/web/src/components/Collapsible.tsx` | Closed by default (`defaultOpen` to change it); `FoldHeader` for a custom header. On a narrow card the name takes its own line by itself: put fields and buttons in `end`, a checkbox or picture in `start`, one icon button in `corner`. |
| Numbers, money, dates | `apps/web/src/lib/format.ts` | `formatNumber`, `formatCurrency`, `formatDate`, `formatWeight`… Never `toFixed` or hand-built dates in the UI. |
| A number field in a quote or a discount | `apps/web/src/components/DecimalInput.tsx` | Can be emptied, takes a comma or a period. Inside `FormField`: `{(p) => <DecimalInput {...p} … />}`. Other pages still use `type="number"`. |
| Text in the UI | `apps/web/src/locales/en/<namespace>.json` | `t("ns:key", { name })` with `{{name}}` in the text. Plurals are two keys, `"plates_one": "{{count, number}} plate"` and `"plates_other": "{{count, number}} plates"`, called as `t("ns:plates", { count })`. A sentence is one key with variables, never pieces joined. |
| A zod schema / type | `packages/core/src/schemas/clients.ts` | The one source of types: the API, OpenAPI and the web app import it from `@3d-maker-suite/core`. |
| An API endpoint | `apps/server/src/routes/clients.ts` | `FastifyPluginAsyncZod`, `HttpError` for errors; registered in `apps/server/src/app.ts` (`app.register(…, { prefix })`). Test: `apps/server/src/clients.test.ts`. |
| A DB change | `packages/db/src/schema.ts` | Then `pnpm db:generate` (writes `packages/db/migrations`). Never edit an existing migration. Back up `data/app.sqlite` first: `pnpm dev` migrates it. |
| A new page / route | `apps/web/src/router.tsx` | Plus its wiki section, its Help link and the route map (`packages/core/src/wikiRoutes.ts`); see `docs/wiki-guide.md`. |
| A vendor feature | `packages/adapters/<vendor>` | Core and apps never import an adapter, except the two registries (CLAUDE.md, golden rules). |
| A component test | `apps/web/src/components/Markdown.test.tsx`, `pages/printers/PrinterStatusCard.test.tsx` | Vitest + Testing Library. |
| An e2e spec | `e2e/clients.e2e.ts` | `import { expect, test } from "./fixtures.ts"`; helpers in `e2e/helpers.ts` (`pick`, `openSections`, `saveChanges`, `seedProject`, `seedSpool`…). Find elements by role and label, not CSS. Each test gets its own server and data. |
| Styling | any page above | Theme tokens (`bg-surface`, `border-border`, `text-muted`, `text-bad`, `bg-accent text-accent-fg`); no arbitrary values (`[...]`) when a token exists; no two utilities for the same CSS property. `pnpm design:check` tells you. See `docs/design/foundations.md`. |
| Wiki | `wiki/<Page>.md`, `docs/wiki-guide.md` | Update the page the screen belongs to; screenshots with `pnpm screenshots` when the screen visibly changes. |

## Checks

Run in PowerShell from `C:\3d-maker-suite` (uppercase `C:`; a lowercase path breaks component tests):

```
pnpm check:changed --step <N> --e2e <the step's e2e specs>
```

It picks lint, typecheck, i18n, wiki, the related Vitest tests and the e2e specs from what changed, and
ends with a PASS/FAIL summary. On a timeout, follow the timeout rule in CLAUDE.md (`$env:TEST_TIMEOUT`).
On any other failure, fix the code or the test and run it again. Never skip or weaken a test.

## Mistakes seen

The verifier adds one line per repeated mistake: what went wrong, and what to do instead.

- A text written straight into a component → a key in `locales/en/*.json`, then `t()`.
- A `<select>` or a hand-made list → `Combobox` (see "A dropdown").
- A search box or filter above a table → the **Filters & Order** card `DataTable` draws above the list from its columns.
- A sentence glued from pieces (`t("a") + count + t("b")`) → one key with variables, or a `_one`/`_other` plural pair.
- Two counts in one sentence built from word keys (`"plates": "plate"`, `"was_other": "were"`) → a `_one`/`_other` phrase per count with the number inside (`"{{count, number}} plates"`), passed into the sentence as a variable (`projects:slicing.defaults.plateCount`).
- A number in a sentence's variable written plain (`{{mb}} MB`) → `{{mb, number}}`, so 1000 shows as "1,000" in the user's locale.
- Steps, warnings or state (a command's "run this:", "works once, until …") behind a `HintIcon` → a visible paragraph. The (i) icon only explains, beside a title or label (`docs/design/hints.md`); a section's hint goes in `Section`'s `hint` prop.
- A `SaveBar` inside a `div` of its own → it can't stay in view; put the classes in its `className`.
- A step asks for one test per page, and one test loops over all of them → put `test()` inside the `for`, so each page gets a fresh browser page and fails by name.
- A box that "closes on Escape" with a `keydown` listener that closes on any key → check `e.key === "Escape"`, as `HintIcon` does.
- A failing test called "pre-existing" after a stash that left the built web app as it was → rebuild (`pnpm build`) before comparing, or the old bundle still has your change.
- An e2e failure called "pre-existing" after stashing the change → e2e runs the built web app, so build it again (`pnpm --filter ./apps/web exec vite build`) before and after the stash, or the result says nothing.
- Lint fails and the Handoff names only another step's file → read its whole output; when it lists your own files, run `pnpm format` before the commit.
- A line that now has its own key (the print typed in by hand, `production`) still had its name, cost or figures looked up the old way → list every lookup by that key (name, cost, `details`), and test one quote of each shape with `details`, a typed name and an override.
- A total that is `null` when one value is unknown got a partial number back (`(meters ?? 0) + …`, or the unknown one skipped) → once null it stays null: `total == null || x == null ? null : total + x`, and test the unknown value first.
- An Edit dialog for a list line opened on the line's first values and compared the form with them, so a second Edit dropped the first one's changes and the line never showed them → keep the original apart (`hit`), show and open on the current values, and store only what differs from the original.
- Two columns side by side (`lg:grid-cols-2`), each a `grid` → the shorter one stretches its rows apart; give each column `content-start`, and look at the page at 1024 and 1280 px.
- A window that offers templates of two types (a status's own and the generic `order`) whose send looks the chosen one up by one type only → the send finds its template among every type the window offered, and a test sends one of each.
- An e2e helper that returns as soon as it clicks an upload button → the next call races the running upload; wait for the input to be enabled before picking, and for the result on screen before returning.
- A bullet added to a wiki list, and the bullet above it re-indented on the way → the indent decides what belongs to what (an uploaded file's card is not inside a project's); in `git diff`, only the lines you meant to change may show.
- An import of an untrusted zip that reads every file's bytes into memory before using them → a big but valid export can run a NAS out of memory; read the JSON first, then go over the zip again and store each needed file as it comes. Check that an entry's name and the id inside it match, and that no id comes twice: a collision on the insert answers 500, not 400.
- A test that must cover "every page with a list" built from a hand-picked route list → settings tabs, item pages and sources pages were left out; start from the grep the step gives (`grep -rl "<DataTable" apps/web/src`), find each file's page, and name in the Doubts any you leave out and why. A check over cards must find the cell it checks (`td[data-role='title']`), not just any text in the row.
- A generated migration edited by hand (drizzle's `ALTER TABLE … ADD … REFERENCES` drops `ON DELETE`) after `pnpm dev` had already applied it → `data/app.sqlite` keeps the first version for good (drizzle never re-runs a migration); stop `pnpm dev` before `pnpm db:generate`, finish the SQL, then start it again.
- An import column holding a list (codes separated by commas) compared as the raw text of the file → the same codes in another order, case or form (a 14-digit gtin), or a list without an item that only adds, show as "changed" on every re-import and write nothing; give the handler a `canon` that writes the cell as the targets list it (sorted, no twins, the shown form) and, for a list an import never removes from, adds the row's existing items (`filamentColors.ts`, `canonCodes`).
- A Catalog row written straight with `db.update` outside its CRUD route (a batch's "save to the Catalog") → the route's rules are skipped: an imported row's `locked` name (409 `name_locked`, `routes/catalog.ts`) was renamed, so the next sync no longer finds it and makes a twin; keep every rule of the route the write stands in for, and test it on an imported row.
- A polling loop that times "out of view" or "gone" from its last sighting, and awaits a slow callback (a lookup) between two sightings → the wait counts as time away and the same item fires twice; restart the clock after the await (`CameraScan.tsx`, `inView.at`).
- A licence or repo URL written from memory in a credits table → wrong owners (a fork), wrong licences (Spoolman is MIT, not AGPL); run `gh api repos/<owner>/<repo> --jq .license.spdx_id` for each row and use the repo the plan links.
- A text trigger of a `Menu` styled by hand (`triggerClass`) looked like plain text next to the page's buttons → `Menu`'s `text` (a secondary `Button` with a chevron), and open the page to look at it next to its other buttons.
- A card with an outer margin (`mt-6` on a section), or dropped after the page's container and touching the card above → the container spaces the cards (`grid grid-cols-1 gap-6` on an item's page, `grid gap-4` in settings and forms, Patterns, Page spacing); `pnpm design:check` fails on `card-margin`.
- A value removed or a default changed (a log level, a field's default) and only the page the step names updated → another wiki page still listed it (`Troubleshooting.md`'s "debug, info, …"); grep all of `wiki/`, `docs/` and README for the old value and its label, not just the page you edit.
- Suggestion pills copied from `TagPicker` with only the happy path (Add, no **Dismiss**, no "none" line when a run brings nothing) → copy every state of the component you copy from: each button of its row, its empty and failed texts.
- A text **Remove** button in a list's row → the red `Trash2` `IconButton` in the `corner` (docs/design/patterns.md, Lists); `pnpm design:check` fails on it (`row-delete`).
- A new list without ticked rows → a module's list (and a long settings list) lets rows be ticked: `archiveColumn`, or `select` with `DeleteBar` (docs/design/patterns.md, Lists).
- A new `design:check` rule widened past its work order (a neighbour line's `label=` passes) so the code it finds goes quiet → keep the rule as written; fix what it finds, or exempt one spot with `design-ok:`, and name a real gap in the Handoff's Doubts.
- A long name tried only in lists, so a tag pill in a form (`TagPicker`) or a page header pushed the page sideways at 390 px → a flex or grid item around a `nowrap` text needs `min-w-0`; try the long value on the item's page and its edit page too.
- A "an absent key changes nothing" function that rebuilds an object from scratch (`spool = {}`) so a field the change didn't name (`initialGrams`) is lost → start from what the line already holds for each key the change leaves out, and test an empty change on a line that has every field set.
- A field's own check (a wrong barcode) shown as the dialog's `error` at the form's end, when the window it copies (Edit) puts it under the field → pass it to the field (`barcodeError`), as the copied window does; and the work order's order of parts ("first a paragraph, then …") is the order on screen.
