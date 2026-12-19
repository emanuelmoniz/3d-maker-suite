# 3D Maker Suite - Plan 6.6.0 (open plan)

Only the plan in progress lives here. Earlier plans (4.1.0 to 6.5.0) were removed on 2026-12-16: `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R15).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| Release 6.6.0 | Docs, push & stable release | todo | Claude · Haiku | Low | none | - |
| Release 6.6.0-alpha.5 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 22 | Template editor: a variable as a link's address shows its value and links to it | ✅ verified | Qwen | high | Sonnet | Medium |
| 21 | Project page: with no prints yet, "Production cost of one print" takes the full width | ✅ verified | Qwen | low | Sonnet | Medium |
| 20c | Project labor in the quotes import and export | ✅ verified | Qwen | high | Sonnet | Medium |
| 20b | Project labor on a quote: the hours and rate fields, and its row on the Price card | ✅ verified | Qwen | high | Sonnet | Medium |
| 20 | Project labor on a quote: hours and a rate for the whole quote, added to the labor per print (maths and document) | ✅ verified | Qwen | xhigh | Opus | High |
| 19 | Quote page: number fields can be emptied, and take a comma or a period | ✅ verified | Qwen | high | Sonnet | Medium |
| 18 | The Admin role's alerts can be changed; its permissions stay fixed | ✅ verified | Claude · Sonnet | Medium | Opus | High |
| 17 | Alerts history: a long title shows its first 50 characters and (...), the whole text in a hint box on hover | ✅ verified | Qwen | high | Sonnet | Medium |
| Release 6.6.0-alpha.4 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 16b | The save bar stays in view on the printer, accessory, spool, order, print and project folder forms | ✅ verified | Qwen | low | Sonnet | Medium |
| 16 | After Save, the save bar stays in view and says Saved, also in the template editors | ✅ verified | Qwen | high | Sonnet | Medium |
| 15 | The mail server card says what is wrong with a value it doesn't accept | ✅ verified | Qwen | high | Sonnet | Medium |
| 14 | The sender name accepts the app name too: `{{app.name}}` next to `{{company.name}}` | ✅ verified | Qwen | high | Sonnet | Medium |
| 13 | Deleting a backup shows it is working: the Delete button is disabled with a spinner until the row is gone | ✅ verified | Qwen | high | Sonnet | Medium |
| 12 | A dialog opens with its title's hint closed: the (i) shows it only on hover, click or Tab | ✅ verified | Qwen | high | Sonnet | Medium |
| Release 6.6.0-alpha.3 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 11 | A slot that ran empty during a print keeps its colour on the review: the tracker remembers what each slot held | ✅ verified | Qwen | xhigh | Opus | High |
| 10b | Short spool on the review: the dialog to split the print or correct the weight | ✅ verified | Qwen | high | Sonnet | Medium |
| 10 | Short spool on the review: split a print over several spools or force a weight correction (API) | ✅ verified | Qwen | xhigh | Opus | High |
| Release 6.6.0-alpha.2 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 9 | Plurals in the docs: the _one/_other keys the app uses, not ICU | ✅ verified | Qwen | low | Haiku | Low |
| 8 | "Apply to X plates" says what changed, on plates and spool slots | ✅ verified | - | - | - | - |
| 7 | Docs, push & v6.6.0-alpha.1 | ✅ verified | - | - | - | - |
| 6 | Hints behind an (i) icon, with a design spec | ✅ verified | - | - | - | - |
| 5 | Collapsible sections in the document and email template editors | ✅ verified | - | - | - | - |
| 4 | Project tables: Cost instead of multicolour; the print setup file picker and collapsible sections | ✅ verified | - | - | - | - |
| 3 | Filament edit form in two columns, "Use today" on its dates | ✅ verified | - | - | - | - |
| 2 | AMS unit status and its loaded spools on the printer page | ✅ verified | - | - | - | - |
| 1 | SMTP settings below the templates table | ✅ verified | - | - | - | - |

<!-- steps:end -->

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request or list>` | one or more steps below with Status `todo` |
| Build | the step's **Builder** (usually Qwen, the "Qwen local" profile) | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Builder/Verifier** carry the model and the level to type in `/effort` before the command. In the Qwen profile it maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh.
- **Batches:** plan several steps, then build them one by one, then verify them one by one; `pnpm step` shows what is next. **Needs** names the steps that must be built first.
- Cheat sheet (cycles, do and don't, troubleshooting): `docs/dev/workflow.md`.
- **Never push `dev` while a `wip(` commit is on it.** Only release steps push.
- Open-plan directives (the user's words): "Add this to the plan: ..." → `/plan-step ...`; "Release alpha" → an alpha release step after the last verified step (`/release` runs it).

## Done before the plan/build/verify flow

Steps 1 to 8 ran as single Claude sessions and are committed (`git log v6.5.0..b9acda84`):

1. SMTP settings below the templates table (`b0cca782`)
2. AMS unit status and its loaded spools on the printer page (`bc0588d7`)
3. Filament edit form in two columns, "Use today" on its dates (`c99fce6d`, `badb1ef7`)
4. Project tables: Cost instead of multicolour; the print setup file picker and collapsible sections (`e83917aa`, `4c2362cc`)
5. Collapsible sections in the document and email template editors (`1db82f3b`, `d420b4c7`)
6. Hints behind an (i) icon, with a design spec (`fa699232`, `3c2715ec`, `eb532e30`, `c63c5d32`, `20a5ec0b`)
7. Docs, push & v6.6.0-alpha.1 (`2cff5abd`)
8. "Apply to X plates" says what changed, on plates and spool slots (`b9acda84`)

Verified on 2026-12-16; the fixes are one commit, `fix(web): verify steps 1 to 8 of 6.6.0`.

## Steps

<!-- /plan-step appends new steps here, before the release section, with the template in .claude/skills/plan-step/SKILL.md. -->

### Step 9 - Plurals in the docs: the _one/_other keys the app uses, not ICU
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Haiku · Low
**Base:** f2696e1fcf6f42bf93a624d2f3e610a6490dc58e
**Read first:** `docs/adr/0004-i18n-strategy.md` lines 10-27 (the decision: i18next suffix plurals through `Intl.PluralRules`; `i18next-icu` only if ever needed) · `apps/web/src/locales/en/common.json` lines 136-141 (real plural keys: `archivedCount_one` / `archivedCount_other` with `{{count, number}}`)
**Copy from:** `docs/dev/builder.md`, the "Text in the UI" row (the wording that already matches the code)
**Scope:** docs only, three sentences; change nothing else in these files.
Each item gives the exact old text and new text between double quotes; copy them as they are, backticks included.
1. `CLAUDE.md` line 14, golden rule "No hard-coded UI strings": replace "use ICU plurals" with "plurals as i18next suffix keys (`key_one`, `key_other`; ADR-0004)".
2. `CONTRIBUTING.md` line 59 (adding a language, item 4): replace "Use ICU-style plural keys (`_one`, `_other`) and `Intl` for dates and numbers." with "Plurals are i18next suffix keys (`key_one`, `key_other`, plus `_zero`, `_two`, `_few` or `_many` where the language has them), resolved by `Intl.PluralRules` (ADR-0004); dates and numbers go through `Intl`." Keep "Never concatenate sentences." after it.
3. `docs/adr/0018-archive-delete-bulk.md` line 119: replace "the key the web uses for ICU plurals and links" with "the key the web uses for its plural labels (`_one`/`_other` keys) and links". A wording fix, not a changed decision: no amendment note.
**i18n:** none
**Tests:** none (no code changes)
**Docs:** the three files above are the change · screenshots: no · wiki: none (`git grep -i icu -- wiki` finds nothing)
**Checks:** `pnpm check:changed --base <Base>` (wiki:check only), then `git grep -n -i "\bICU\b" -- . ":!pnpm-lock.yaml"` must list only `docs/adr/0004-i18n-strategy.md`
**Done when:** CLAUDE.md, CONTRIBUTING.md and ADR-0018 name the `_one`/`_other` suffix keys, not ICU; only ADR-0004 still says "ICU" (where it explains why it wasn't chosen); wiki:check passes
**Commit:** `docs(i18n): plurals are i18next suffix keys, as ADR-0004 decided, not ICU`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.2
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.2`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.2` are pushed; the workflow is green; the pre-release is published.

### Step 10 - Short spool on the review: split a print over several spools or force a weight correction (API)
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Base:** 3039a7f0972b6b087994dedca8e478e8e96e1af0
**Read first:** `apps/server/src/routes/prints.ts` lines 142-334 (`waiting`, `assignOne` and the four review routes) · `apps/server/src/lib/prints.ts` lines 61-100 (`shortOf`, `assertOpened`, `bookOrLink`) · `apps/server/src/lib/spools.ts` (whole, 4 KB: `setRemaining` sets status `empty` at 0 g by itself, `takeFromSpool`, `round`) · `packages/core/src/schemas/prints.ts` lines 120-135 (`reviewAssignSchema`) · `apps/server/src/integrations.test.ts` lines 1-110 (helpers `spool(colorHex, initialGrams)`, `left`, `get`, `send`) and 1400-1660 (the review `describe`: `queue()`, `syncNow()`, the test "refuses to assign more than the spool holds") · `docs/adr/0015-multi-brand-print-tracking.md` lines 116-157 ("Which spool", "Review policy")
**Copy from:** `packages/core/src/services/spoolMatch.ts`, `usableOn` (a small pure exported helper with a JSDoc) and its test file `spoolMatch.test.ts` (test style) · `routes/prints.ts`, the test "refuses to assign more than the spool holds" (the shape of each new server test)
**Scope:**
1. `packages/core/src/services/splitUsage.ts` (new): export
   `splitUsage(grams: number, chain: { id: string; remainingGrams: number | null }[]): { parts: { spoolId: string; grams: number }[]; short: number; coveredBy: string | null; unknown: string | null }`.
   JSDoc: "One slot's grams over spools in order (6.6.0 Step 10): every spool but the last gives all it holds and goes empty, the last takes the rest." Rules, with `r = (g) => Math.round(g * 1000) / 1000` on every result:
   - `left = grams`. For each spool except the last: `remainingGrams == null` → `unknown ??= id`, give 0; else `give = Math.min(Math.max(remainingGrams, 0), left)`, and when `remainingGrams >= left` → `coveredBy ??= id`. Push `{ spoolId, grams: r(give) }`, `left = r(left - give)`.
   - The last spool: push `{ spoolId, grams: left }`; `short = remainingGrams == null ? 0 : Math.max(0, r(left - Math.max(remainingGrams, 0)))`.
   - A chain of one spool is the plain case: `parts = [{ id, grams }]`, `short` = what it lacks.
2. `packages/core/src/index.ts`: `export * from "./services/splitUsage.ts";` next to the `spoolMatch.ts` line (alphabetical).
3. `packages/core/src/schemas/prints.ts`: extend `reviewAssignSchema` with three optional fields, each with a one-line comment:
   `nextSpoolIds: z.array(id).max(9).optional()` ("spools that finished the slot after `spoolId`, in order; every spool but the last gives all it holds and is marked empty"), `force: z.boolean().optional()` ("the last spool holds less than its share: its weight is corrected up to it first, a correction entry; never below 0 g"), `keepInUse: z.boolean().optional()` ("the last spool, at 0 g after the print, stays in use and on offer instead of empty"). Add `.refine((b) => new Set([b.spoolId, ...(b.nextSpoolIds ?? [])]).size === 1 + (b.nextSpoolIds?.length ?? 0), { message: "Each spool can be named once", path: ["nextSpoolIds"] })`. Export `type ReviewAssign = z.infer<typeof reviewAssignSchema>` beside the other types in that file.
4. `apps/server/src/routes/prints.ts`, `assignOne`: change the signature to `assignOne(usageId: string, body: ReviewAssign)`; the single route passes `req.body`, the bulk route `{ spoolId: req.body.spoolId }`, accept `{ spoolId }`. Inside the transaction, in this order (every check before the first write, so a refusal books nothing):
   a. `ids = [body.spoolId, ...(body.nextSpoolIds ?? [])]`; load each spool; missing or archived → the existing `invalid_spool` error. `take` and the `grams_required` check stay as they are.
   b. `assertOpened(s, row.startedAt)` for every spool.
   c. `plan = splitUsage(take, chain)`. `plan.unknown` → `HttpError(400, "split_weight_unknown", "A spool whose weight isn't known can't give all it holds")`. `plan.coveredBy` → `HttpError(400, "split_not_needed", "A spool before the last one already holds the rest")`. `plan.short > 0 && !body.force` → `throw shortOf(tx, last.id, row.title, lastPart.grams)` (for one spool this is exactly today's refusal and message).
   d. Every spool but the last: `remainingGrams > 0` → `setRemaining(tx, id, "print", 0, row.title)` (status `empty` follows); at 0 g already → `tx.update(spools).set({ status: "empty" })`.
   e. The last: when `plan.short > 0`, first `setRemaining(tx, last.id, "correction", lastPart.grams, row.title)`; then `takeFromSpool(tx, last.id, lastPart.grams, row.title)`, and if it returns false `throw shortOf(...)`. If `body.keepInUse` and the spool's weight is known and is now 0 → `tx.update(spools).set({ status: "in_use" })`.
   f. Usage rows: the parts with grams > 0 (the last always has some). The first one updates the waiting row exactly as today (`spoolId`, `suggestedSpoolId: null`, and its own `grams`). Each further part inserts a `printFilamentUsages` row copying `printId`, `slot`, `material`, `colorHex`, `sourceSpool`, `presetCode`, `chargedAtSource`, with its own `spoolId` and `grams`, `rfid: null`. Grams source on every row: when `take !== row.usage.grams` (a person typed them) `gramsSource: null, gramsEstimated: false` as today, else the waiting row's `gramsSource` and `gramsEstimated`. `learnTag` only for the first row's spool (the tag read at the print's start). Two rows may share a slot already (`syncUsages`, "which two lines can share"); the spool push keys by print, slot and vendor spool, so split rows push to their own spools.
5. `packages/core/src/services/splitUsage.test.ts` (new): one spool with enough (short 0); one short (short = lack); two spools (5 g + rest); three spools with a 0 g one in the middle (it gives 0); `coveredBy` when a non-last spool holds the rest; `unknown` for a non-last spool with null weight; last spool with null weight (short 0); rounding (`0.1 + 0.2` grams over two spools gives exact parts).
6. `apps/server/src/integrations.test.ts`, inside the review `describe` after "refuses to assign more than the spool holds", new tests:
   - "splits a slot over spools in order: each but the last is emptied": `small = await spool("#123456", 4)`, `big = await spool("#123456", 1000)`, first queue item; assign `{ spoolId: small.id, nextSpoolIds: [big.id] }` → 204; `left(small.id)` 0 and its `status` `"empty"` (GET `/api/filament/spools/:id`); `left(big.id)` `1000 - (item.grams - 4)`; the print's `usages` are two rows on the same slot with grams 4 and `item.grams - 4`; the queue is one shorter. Second case in the same test: three spools for the next item: `a = spool("#123456", 2)`; `z = spool("#123456", 1)` brought to 0 g kept in use with `POST /api/filament/spools/${z.id}/adjust` `{ kind: "manual", remainingGrams: 0 }` then `PATCH /api/filament/spools/${z.id}` `{ status: "in_use" }`; `big`. Assign `{ spoolId: a.id, nextSpoolIds: [z.id, big.id] }`: `a` and `z` end `empty`, `z` gets no usage row, the print has rows of 2 g and `item.grams - 2`.
   - "corrects a short spool's weight first, never below 0 g": `small = await spool("#123456", 1)`; assign `{ spoolId: small.id, force: true }` → 204; `left` 0, status `"empty"`; history (GET `/api/filament/spools/:id/history`, newest first) starts with a `print` entry `remainingAfter: 0` and a `correction` entry `remainingAfter: item.grams` with the print's title as note. Then `keepInUse: true` on another spool: status `"in_use"` at 0 g, and the next item can be force-assigned to it again.
   - "refuses a split that isn't one and books nothing": a first spool that holds the whole slot plus a next one → 400 `split_not_needed`; the last spool short without `force` → 400 `insufficient_filament` and the first spool keeps its weight (rolled back); the same spool twice → 400; in each case the queue keeps its length.
7. `docs/adr/0015-multi-brand-print-tracking.md`, after the "Review policy" bullets (line ~156): a paragraph **"A short spool in the review (amendment, 6.6.0 Step 10)."** Recorded weights drift, and a spool can run out mid-print. Assign takes an ordered list of spools for one slot: every spool but the last gives all it holds and is marked empty, the last takes the rest; the slot becomes one usage row per spool, sharing the slot (the tag stays on the first). Or `force`: the last spool's weight is corrected up to its share first (a `correction` entry with the print's name), so no weight goes below 0 g, and the person says whether it is empty now; one kept in use stays on offer at 0 g. It is part of charging the print, so it needs Prints write, like Assign. Bulk Assign and Accept suggestions still list a short spool as blocked.
**i18n:** none (Step 10b adds the UI)
**Tests:** `packages/core/src/services/splitUsage.test.ts` (new, the cases in item 5) · `apps/server/src/integrations.test.ts`: the three tests in item 6; the existing review tests still pass unchanged · e2e: none (no UI change)
**Docs:** `docs/adr/0015-multi-brand-print-tracking.md`: the amendment in item 7 · screenshots: no · wiki: none in this step (no UI yet; Step 10b updates `wiki/Filament-Review.md`) · `docs/architecture.md`: none (it doesn't describe the review assign)
**Checks:** `pnpm check:changed --base <Base>`
**Done when:** `POST /api/prints/filament-review/:usageId/assign` with `nextSpoolIds` empties every spool but the last and writes one usage row per spool that gave grams; with `force` it writes a `correction` then a `print` entry and the spool ends at 0 g, `empty`, or `in_use` with `keepInUse`; a refusal books nothing; a plain assign behaves and words its refusal exactly as before; bulk Assign and Accept suggestions are unchanged; the unit and server tests pass; lint, typecheck and i18n:check pass
**Commit:** `feat(prints): split a review slot over several spools or correct a short spool's weight`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 10b - Short spool on the review: the dialog to split the print or correct the weight
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** 55ec8d86654d61bad794c3cf9c6066c9033ebfc8
**Read first:** `apps/web/src/pages/prints/PrintReviewPage.tsx` (whole, 17 KB: `spoolOf`, `gramsOf`, `optionsWithSuggestion`, the row Combobox and Assign button, the `NewSpoolDialog` at the end) · `apps/web/src/components/FormDialog.tsx` (props: `submitDisabled`, `hint`, `error`, `busy`) · `packages/core/src/services/splitUsage.ts` (from Step 10) · `apps/web/src/lib/prints.ts` lines 69-90 (`useAssignReview`) · `apps/web/src/locales/en/prints.json` lines 66-108 (`review` keys) · `e2e/review-tables.e2e.ts` (whole, 9 KB) · `wiki/Filament-Review.md`
**Copy from:** `PrintReviewPage.tsx`, the `ReviewBar`'s `FormDialog` with a `FormField` + `Combobox` (the dialog shell) · `apps/web/src/pages/maintenance/TypeFormPage.tsx` lines 156-170 (a `fieldset` + `legend` of radio `label`s, for both radio groups) · `apps/web/src/pages/quotes/QuoteFormPage.tsx` lines 953-975, the Project field (label, then `flex gap-2` with the Combobox in `min-w-0 flex-1` and an Add button: each "Next spool" row) · `PrintReviewPage.tsx`, the `NewSpoolDialog` usage (the Add button of a Next spool row)
**Scope:**
1. `apps/web/src/lib/prints.ts`: `useAssignReview` takes `ReviewAssign & { usageId: string }` (type from `@3d-maker-suite/core`) and sends every field but `usageId` as the body.
2. `apps/web/src/pages/prints/ShortSpoolDialog.tsx` (new), `export function ShortSpoolDialog(props)` with props `printName: string`, `grams: number`, `first: Spool`, `spools: Spool[]` (the page's list, to look ids up), `options: { value: string; label: string; color?: string }[]` (the row's spool options, without the empty one), `newSpool: { colorHex?: string; filament?: string; openedAt?: string }`, `mayAddSpool: boolean`, `busy: boolean`, `error?: string`, `onSubmit: (v: { nextSpoolIds: string[]; force: boolean; keepInUse: boolean }) => void`, `onCancel: () => void`. Render a `FormDialog` (`open`, title `short.title`, hint `short.hint`, submit label `review.assign`).
   - State: `mode: "split" | "correct"` (default `"split"`), `next: string[]` (default `[""]`), `empty: "" | "yes" | "no"` (default `""`), `addingAt: number | null`.
   - `chain = mode === "split" ? [first, ...next.filter(Boolean).map((id) => spools.find((s) => s.id === id)).filter(Boolean)] : [first]`; `plan = splitUsage(grams, chain)`; `force = plan.short > 0` (always true in `"correct"` mode, as `first` is short).
   - Body: `short.body` with `spool: spoolName(t, first)`, `left: formatWeight(first.remainingGrams ?? 0)`, `used: formatWeight(grams)`. Then a fieldset, legend `short.what`, radios `short.split` / `short.correct` bound to `mode`.
   - Split mode: one row per `next[k]`: label `short.next` (`htmlFor` an id per row), the `Combobox` (`required`, options = `options` without `first.id` and without the other rows' picks), an Add button (`Plus` icon, `review.addSpool`) when `mayAddSpool` that sets `addingAt = k`, and for k > 0 a ghost button with an `X` icon and `aria-label={t("prints:review.short.remove")}` that removes the row. Below the rows, when the last row is picked and `plan.short > 0`, a button `short.addNext` (`Plus` icon) that appends `""`.
   - Summary, a `<ul className="grid gap-1">` from `plan.parts` once every row is picked (correct mode: always): every part but the last `short.gives` (`spool`, `grams`), the last `short.takes`; when `force`, first a line `short.corrected` (`spool` = last, `from: formatWeight(last.remainingGrams ?? 0)`, `to: formatWeight(lastPart.grams)`). `plan.coveredBy` → `short.covered` with that spool's name, `plan.unknown` → `short.unknown`, both `className="text-bad"`.
   - When `force`: a fieldset, legend `short.emptyQuestion` (`spool` = the last spool's name), radios `short.emptyYes` / `short.emptyNo` bound to `empty`, no default.
   - `submitDisabled = busy || (mode === "split" && next.some((v) => !v)) || !!plan.coveredBy || !!plan.unknown || (force && !empty)`. Submit → `onSubmit({ nextSpoolIds: mode === "split" ? next : [], force, keepInUse: force && empty === "no" })`.
   - Its own `<NewSpoolDialog open={addingAt !== null && newSpool} onClose={() => setAddingAt(null)} onSaved={(s) => set next[addingAt] = s.id} />` (both are native `<dialog>` with `showModal`, so it opens on top).
3. `apps/web/src/pages/prints/PrintReviewPage.tsx`:
   - Pull the row Combobox's option mapping out into `const spoolOptions = (i: FilamentReviewItem) => optionsWithSuggestion(i).map(...)` (same objects as now) and use it in the row Combobox (`[{ value: "", label: "" }, ...spoolOptions(i)]`).
   - `const [short, setShort] = useState<FilamentReviewItem | null>(null)`. The row's Accept/Assign `onClick`: `const take = gramsOf(i) ?? i.grams; const first = spools.find((s) => s.id === spoolOf(i));` if `first && take != null && splitUsage(take, [first]).short > 0` → `assign.reset(); setShort(i)`, else `assign.mutate` as now.
   - Render `{short && <ShortSpoolDialog key={short.usageId} ... />}` with `printName` from `printName(t, ...)`, `grams = gramsOf(short) ?? short.grams`, `first`, `spools`, `options={spoolOptions(short)}`, `newSpool={{ colorHex: short.colorHex ?? undefined, filament: short.material ?? undefined, openedAt: localDay(short.startedAt) }}` (`localDay` from `@3d-maker-suite/core`, so the new spool is usable on the print's day), `mayAddSpool`, `busy={assign.isPending}`, `error={assign.isError ? t("prints:review.assignError") : undefined}`, `onSubmit={(v) => assign.mutate({ usageId: short.usageId, spoolId: spoolOf(short), grams: gramsOf(short), ...v }, { onSuccess: () => setShort(null) })}`, `onCancel={() => setShort(null)}`. The page's top error banner leaves out `assign.isError` while `short` is open (the dialog shows it).
4. `apps/web/src/locales/en/prints.json`, under `review`, a `short` object with the keys below.
5. `e2e/review-tables.e2e.ts`: new test (below).
6. `wiki/Filament-Review.md`: the docs below.
7. `wiki/Filament.md` line 127 (History): add "A **Correction** also comes from [Filament to review](Filament-Review.md#a-spool-with-too-little-filament) when you correct a spool's weight there; its note is the print's name."
**i18n:** `prints:review.short.title` "Not enough filament on the spool" · `prints:review.short.hint` "Recorded weights are often a little off. Split the print over the spools you used, or correct the spool's weight." · `prints:review.short.body` "{{spool}} has {{left}} left, but this print used {{used}}." · `prints:review.short.what` "What happened?" · `prints:review.short.split` "Other spools finished the print" · `prints:review.short.correct` "The spool had more than recorded: correct its weight" · `prints:review.short.next` "Next spool" · `prints:review.short.addNext` "Another spool" · `prints:review.short.remove` "Remove this spool" · `prints:review.short.gives` "{{spool}} gives its last {{grams}} and is marked empty." · `prints:review.short.takes` "{{spool}} takes {{grams}}." · `prints:review.short.corrected` "{{spool}}'s weight is corrected from {{from}} to {{to}} first, so it never goes below 0 g." · `prints:review.short.covered` "{{spool}} already holds the rest: remove the spools after it." · `prints:review.short.unknown` "{{spool}} has no weight recorded, so it can't give all it holds." · `prints:review.short.emptyQuestion` "Is {{spool}} empty now?" · `prints:review.short.emptyYes` "Yes, mark it empty" · `prints:review.short.emptyNo` "No, keep it in use. It can still be picked at 0 g."
**Tests:** e2e `e2e/review-tables.e2e.ts`, new test "print review: a short spool splits the print over spools, or its weight is corrected": the mock source set up as in the first test (prints of 10, 20 and 30 g); `seedSpool(app.api, 5)`, `seedSpool(app.api, 100)`, `seedSpool(app.api, 2)` (several calls in one test are fine, as `e2e/app.e2e.ts` ~277 does); open `/prints/review`, click the **Used** header once (10 g first). Row 1: open its Combobox and click the option matching `/· 5 g left$/`, press **Assign** → dialog **Not enough filament on the spool**; **Other spools finished the print** is checked; pick **Next spool** `/· 100 g left$/`; it shows "gives its last 5 g and is marked empty" and "takes 5 g"; press **Assign** in the dialog → 2 rows left; via `app.api` the 5 g spool is `remainingGrams` 0, `status` `"empty"`, the 100 g one 95. Next row (20 g): pick `/· 2 g left$/`, **Assign**, choose **The spool had more than recorded: correct its weight**, the dialog's Assign is disabled until **No, keep it in use…** is chosen; press **Assign** → that spool is 0 g, `status` `"in_use"`, and the last row's Combobox offers `/· 0 g left$/`. No component test (the page has none; the e2e covers the dialog).
**Docs:** `wiki/Filament-Review.md`: in "Before you start" add "A spool you kept in use at 0 g is offered too."; in "Buttons on a row", **Assign** and **Accept** rows add "If the spool has less than the slot used, a dialog opens first, see [A spool with too little filament](#a-spool-with-too-little-filament)"; a new `### A spool with too little filament` section after "Buttons on a row": the dialog **Not enough filament on the spool** and its two choices: **Other spools finished the print** (pick each **Next spool** in the order used, **Another spool** adds one, **Add new spool** creates one; every spool but the last gives all it has and is marked **Empty**, the last takes the rest; the print gets one filament line per spool), **The spool had more than recorded: correct its weight** (the weight is raised to what the print used, then taken, written as **Correction** and **Print** in the spool's history; weights never go below 0 g); then **Is … empty now?**: **Yes** marks it **Empty**, **No** keeps it **In use** at 0 g so you can pick it again (the same dialog opens for the next print on it). Also when the last of several spools is short. In "Bulk actions" add "A slot blocked because its spool is short: press **Assign** on its own row to split it or correct the weight."; in "Common tasks" add "### Finish a print on another spool" and "### Correct a spool's weight" (3 steps each); in "Problems and fixes" change the fix for **Couldn't assign that spool…** to "Pick a spool with more filament, lower the grams, or press **Assign** on the row and split the print or correct the weight"; check the section's anchor `#a-spool-with-too-little-filament` with `pnpm wiki:check` · `wiki/Filament.md`: scope item 7 · screenshots: no (the table doesn't change; the dialog has no screenshot) · other docs: none (ADR-0015 is amended in Step 10)
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/review-tables.e2e.ts`
**Done when:** Assign on a row whose spool is short opens **Not enough filament on the spool** instead of failing; splitting over any number of spools empties every spool but the last and charges the rest to the last; correcting asks **Is … empty now?** and **No** leaves the spool In use at 0 g and still offered; a spool with enough filament assigns at once as before; the bulk bar is unchanged; every new text is an i18n key; the dropdowns are `Combobox`; the e2e test, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `feat(web): split a short spool's print over other spools or correct its weight on the review page`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 11 - A slot that ran empty during a print keeps its colour on the review: the tracker remembers what each slot held
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Base:** 9672dedf7313ec92714d1161561a00e57e3dc6e5
**Why:** on 2026-12-18 the LAN print "154_Catan-carina_player-tray+box_plate_6" ran slot 2's spool empty and finished on a new spool. Its slot 2 row was written as `{ slot: 2 }`: no material, colour or tag (slots 0 and 3 kept theirs), so the review showed **Unknown filament** with no colour dot. The job tracker only describes a slot from the snapshots it sees during the job (`withSlots`), and `trackerMark` doesn't include the slots, so a restart mid-print (the dev watch, a crash) also forgets a slot described after the last save. An AMS slot that ran out is no longer in `snap.slots`, so nothing describes it again.
**Read first:** `packages/core/src/services/jobTracker.ts` (whole, 12 KB: `Slot`, `TrackerState`, `withSlots`, `toPrint`, `gone`, `trackerMark`, `track`, `step`) · `packages/core/src/services/jobTracker.test.ts` lines 1-131 (`run`, the Bambu LAN `ams()` fixture, the `toEqual` of the state at line 74), 434-458 (the test "slots: the printer's plan…": slot 5 stays `{ slot: 5 }`) and 549-568 (the `trackerMark` test) · `docs/adr/0015-multi-brand-print-tracking.md` lines 47-54 (the job tracker)
**Copy from:** `jobTracker.ts`, `TrackerState.earlier` (an optional field beside the phase that `track` carries over the `step` result) and `withRead` (a small pure helper with a one-line JSDoc) · `jobTracker.test.ts`, the test "slots: the printer's plan…" (shape of the new tests: `run([...])` then `expect(prints[0]?.print.filaments).toEqual(...)`)
**Scope:** only `jobTracker.ts`, its test and the two docs below. No change in the server, the connector, the adapters or the schemas: the server (`printerStatus.ts` line 315) and the connector (`sources.ts` line 228) already save the whole `TrackerState` whenever `trackerMark` changes.
1. `packages/core/src/services/jobTracker.ts`:
   a. `TrackerState`: add to the `& { … }` part, after `earlier`, `seen?: Slot[];` with the JSDoc "Each slot as the printer last described it, also between jobs: a tray that runs empty doesn't erase it (6.6.0 Step 11). Fills a slot a job used but never saw described." Sorted by `slot`. Left out of the state when empty, so `{ phase: "idle" }` stays as it is for a printer that reports no slots.
   b. New helper above `toPrint`: `const described = (s: Slot) => !!(s.material || s.colorHex || s.rfid || s.presetCode || s.spoolId);` with JSDoc "A slot the printer said something about, beyond its number and grams."
   c. New exported pure helper `remember(seen: Slot[] = [], snap: PrinterSnapshot): Slot[]` with JSDoc "What each slot held, after this snapshot: a slot it describes replaces the one remembered, a missing or bare one keeps it." For each `{ active, unit, gramsUsed, ...s }` of `snap.slots` with `described(s)`: replace the entry of the same `slot` (or add it). Return sorted by `slot`. Return the same array instance when nothing changed is not needed.
   d. `toPrint(printerExternalId, job, end, seen: Slot[] = [])`: build `slots` as today, then map each one through `fill`: `const fill = (s: Slot) => { if (described(s)) return s; const m = seen.find((x) => x.slot === s.slot); return m ? { ...s, ...(m.material && { material: m.material }), ...(m.colorHex && { colorHex: m.colorHex }), ...(m.presetCode && { presetCode: m.presetCode }) } : s; }`. Only material, colour and preset: never `rfid` or `spoolId`, so a slot nobody saw during the job is never charged as a sure tag match on a memory; it waits in the review with its colour shown (comment that in one line). The job's own description always wins: `fill` only touches a slot with none. `gramsUsed` stays the job's.
   e. `gone(printerExternalId, job, at, seen)` passes `seen` to `toPrint`.
   f. `step(state, snap, seen)`: its one `toPrint(id, now, end)` call gets `seen` as the 4th argument.
   g. `track`: first `const seen = remember(state.seen, snap);` then `record` calls `gone(..., snap.at, seen)` and `step(state, snap, seen)`. The returned state is `next.state` with `earlier` as today and, when `seen.length`, `seen`; build it as `{ ...next.state, ...(waiting && { earlier: waiting }), ...(seen.length && { seen }) }`. Order: the snapshot that ends a job updates `seen` before `toPrint` reads it; a tray shown empty in it doesn't erase anything.
   h. `trackerMark`: add the job's slot descriptions and `seen`, without the grams that change on every read: `JSON.stringify([s.phase, s.phase === "active" && [s.job.startedAt, s.job.id, s.job.totals, s.job.slots.map(({ gramsUsed, ...d }) => d)], s.earlier?.startedAt, s.seen])`. Update its JSDoc: "…saves them when this changes (a job, its file's grams, a slot first described), not on every read."
2. `packages/core/src/services/jobTracker.test.ts`:
   - Line 74: the state now remembers the AMS: `expect(state).toEqual({ phase: "idle", seen: [{ slot: 0, material: "PLA", colorHex: "#F7D959", rfid: "AAAAAAA100000100" }, { slot: 1, material: "PLA", colorHex: "#F7CED7", rfid: "AAAAAAA200000100" }] })`. The other `toEqual({ phase: "idle" })` (lines 243, 386, 546) stay unchanged and must still pass (their snapshots describe no slot).
   - New `describe("a slot that runs empty during a job (6.6.0 Step 11)")` after the "slots: the printer's plan…" test's `describe`, with `const tray = (slot: number, colorHex: string, active = false) => ({ slot, material: "PLA", colorHex, rfid: \`TAG${slot}\`, active })` and `job = { id: "9", title: "tray", slots: [0, 2] }`:
     - "a planned slot seen only before the job keeps its colour, not its tag": `run([idle with slots [tray(0,"#111111"), tray(2,"#a3d8e1")], printing with job and slots [tray(0,"#111111", true)] (slot 2 already empty), finished with job and slots [tray(0,"#111111")]])` → filaments `[{ slot: 0, material: "PLA", colorHex: "#111111", rfid: "TAG0" }, { slot: 2, material: "PLA", colorHex: "#a3d8e1" }]` (no `rfid` on slot 2).
     - "across a restart mid-print the remembered slot survives": run idle + printing (both showing slot 2), then `JSON.parse(JSON.stringify(state))` as the next run's start, which gets a printing snapshot without slot 2 and a finished one → slot 2 has `material`, `colorHex` and `rfid: "TAG2"` (the job saw it itself, so its whole description is kept).
     - "the job's own description wins over the memory": slot 2 shows `#a3d8e1` while printing, then runs empty, then (still printing) a new spool `tray(2, "#ffffff")` appears in slot 2; finished → slot 2 is `#a3d8e1` with `TAG2` (first described in the job), and the end state's `seen` has slot 2 as `#ffffff`.
     - "an empty tray doesn't erase the memory; a bare slot doesn't replace it": `run` idle with `tray(1, "#222222")`, idle with `slots: []`, idle with `[{ slot: 1, gramsUsed: 3 }]` → `state.seen` is `[{ slot: 1, material: "PLA", colorHex: "#222222", rfid: "TAG1" }]`.
     - "a planned slot never described anywhere stays bare": the existing test's `{ slot: 5 }` already covers it; no new test.
   - In the `trackerMark` test (lines 549-568) add: a printing snapshot that only raises a slot's `gramsUsed` keeps the mark; one that first describes a new slot changes it.
3. `docs/adr/0015-multi-brand-print-tracking.md`: after the bullet "The tracker keeps a job's file and ids…" (line 51) add a bullet: "**The tracker remembers what each slot held (amendment, 6.6.0 Step 11).** A spool that runs out mid-print leaves its tray empty, so the printer no longer describes it, and a restart lost a slot described after the last save. The tracker now keeps each slot's last description per printer, also between jobs (an empty tray erases nothing), and saves it with the job's slot descriptions whenever one changes. A slot the job used but never saw described gets the material, colour and preset remembered for it, never its tag or library spool, so it waits in Filament to review with its colour instead of being charged on a memory."
4. `wiki/Filament-Review.md` line 40, the **Filament** row: after "The colour and material the printer reported, such as `PLA #C12E1F`, with a colour dot." add "If the spool ran out during the print, it is what the slot held before it ran empty." Keep "**Unknown filament** if it reported none".
**i18n:** none
**Tests:** `packages/core/src/services/jobTracker.test.ts`: the cases in item 2; every existing test passes with only the line 74 change · the server and connector tests that `vitest related` picks (`apps/server/src/printerStatus.test.ts`, `apps/connector/src/sources.test.ts`) pass unchanged · e2e: none (no UI change)
**Docs:** `docs/adr/0015-multi-brand-print-tracking.md`: item 3 · `wiki/Filament-Review.md`: item 4 · screenshots: no · README, `docs/architecture.md`: none (they don't describe the tracker's slots)
**Checks:** `pnpm check:changed --base <Base>` (it runs `vitest related` on `jobTracker.ts`, lint, typecheck, i18n:check and wiki:check)
**Done when:** a print whose planned slot ran empty before the tracker saw it during the job is written with that slot's material and colour (no tag), so the review shows the colour dot and suggests spools by colour; a restart mid-print keeps the slots the job saw; the job's own description is never replaced by the memory; an empty tray erases nothing; `trackerMark` changes when a slot is first described and not when only grams change; the unit, server and connector tests, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `fix(prints): a slot that ran empty during a print keeps its colour on the review`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.3
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.3`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.3` are pushed; the workflow is green; the pre-release is published.

### Step 12 - A dialog opens with its title's hint closed: the (i) shows it only on hover, click or Tab
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** c48ea1940ff3ed01640867eae2b05bfe887e5c8a
**Why:** on the review, Assign with a short spool opens "Not enough filament on the spool" with its hint already showing. `showModal()` focuses the dialog's first control, which is the (i) button next to the title, and `HintIcon` opens on focus. The same happens in "Correct usage" (`UsageDialog`, its title also has a `HintIcon`). Fix the first focus, not `HintIcon`: a hint must still open when a person Tabs to it.
**Read first:** `apps/web/src/components/HintIcon.tsx` (whole, 2 KB: opens on hover, focus and click) · `apps/web/src/components/AddDialog.tsx` (whole, 2 KB: the `useEffect` that calls `showModal()`, the title row with the `HintIcon`) · `apps/web/src/pages/printers/UsageDialog.tsx` lines 30-60 (its own `showModal()` and the `HintIcon` in its `h2`) · `e2e/review-tables.e2e.ts` lines 171-215 (the short spool test, where the dialog opens) · `docs/design-hints.md` (whole, 3 KB)
**Copy from:** `apps/web/src/lib/clipboard.ts` (a small DOM helper in `lib/` with a JSDoc) · `apps/web/src/components/richText/RichTextEditor.test.tsx` line 1 (the `// @vitest-environment jsdom` pragma for a test that needs a DOM)
**Scope:** only the files below; no change to `HintIcon`'s open/close logic, `FormDialog` or `ShortSpoolDialog`.
1. `apps/web/src/components/HintIcon.tsx`: add `data-hint=""` to the `<button>` (after `aria-expanded`). Nothing else.
2. `apps/web/src/lib/dialogFocus.ts` (new):
   ```ts
   /** The controls a dialog can start on, in page order. */
   const FOCUSABLE =
     'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

   /**
    * Call right after `showModal()`. The browser focuses the dialog's first control; when that is a
    * hint's (i) icon (`data-hint`, HintIcon), its tooltip would open on its own (6.6.0 Step 12).
    * Start on the first control that isn't a hint instead, or take focus off the icon.
    */
   export function focusPastHint(d: HTMLDialogElement) {
     const a = document.activeElement;
     if (!(a instanceof HTMLElement) || !d.contains(a) || !a.hasAttribute("data-hint")) return;
     const next = [...d.querySelectorAll<HTMLElement>(FOCUSABLE)].find((el) => !el.hasAttribute("data-hint"));
     if (next) next.focus();
     else a.blur();
   }
   ```
3. `apps/web/src/components/AddDialog.tsx`: import `focusPastHint` from `../lib/dialogFocus.ts`; in the `useEffect`, `if (open) { d.showModal(); focusPastHint(d); } else d.close();`.
4. `apps/web/src/pages/printers/UsageDialog.tsx`: the same, after its `d.showModal()` (line ~38), import from `../../lib/dialogFocus.ts`.
5. `apps/web/src/lib/dialogFocus.test.ts` (new), first line `// @vitest-environment jsdom`. Build the DOM with `document.body.innerHTML = ...` (no React), a `<dialog>` holding the controls; focus with `.focus()` and read `document.activeElement`. Cases:
   - focus on a `button[data-hint]` with an `<input type="hidden">`, a disabled button and a `<input name="a">` after it → focus moves to `input[name="a"]`;
   - a second `button[data-hint]` before the field is skipped too (two hints, then a radio `<input type="radio">` → the radio);
   - the hint is the only control → `document.activeElement` is no longer the hint (it's `document.body`);
   - focus on a plain button (no `data-hint`) → unchanged;
   - focus on a `button[data-hint]` outside the dialog → unchanged.
6. `e2e/review-tables.e2e.ts`, the short spool test, right after `await expect(dialog.getByText("Not enough filament on the spool")).toBeVisible();`: `await expect(dialog.getByRole("tooltip")).toHaveCount(0);` then `await dialog.getByRole("button", { name: "Hint" }).first().hover();` and `await expect(dialog.getByRole("tooltip")).toContainText("Recorded weights are often a little off");`, then `await page.mouse.move(0, 0);` and `await expect(dialog.getByRole("tooltip")).toHaveCount(0);` before the test goes on. Leave everything after it unchanged.
7. `docs/design-hints.md`, rule 4 (Accessibility): add the sentence "A dialog never opens with a hint showing: `AddDialog` and `UsageDialog` call `focusPastHint` after `showModal()`, so the first focus skips the (i) icon; a dialog with its own `showModal()` and a hint in its title does the same."
**i18n:** none
**Tests:** `apps/web/src/lib/dialogFocus.test.ts` (new, item 5) · e2e `e2e/review-tables.e2e.ts`: item 6 (the hint is closed when the dialog opens, hover opens it, moving away closes it); `e2e/record-prints.e2e.ts` and `e2e/combobox.e2e.ts` (other dialogs) pass unchanged
**Docs:** `docs/design-hints.md`: item 7 · wiki: none (no page describes when a hint opens) · screenshots: no · README, architecture, ADRs: none
**Checks:** `pnpm check:changed --base c48ea1940ff3ed01640867eae2b05bfe887e5c8a --e2e e2e/review-tables.e2e.ts e2e/record-prints.e2e.ts e2e/combobox.e2e.ts` (this machine needs the 120 s e2e limits from the timeout rules if the defaults time out)
**Done when:** Assign with a short spool opens "Not enough filament on the spool" with no tooltip showing; hovering or clicking the (i) shows the hint, and Tab to it does too; "Correct usage" opens with its title hint closed; dialogs without a title hint start on the same control as before; the unit test, the three e2e specs, lint, typecheck and i18n:check pass
**Commit:** `fix(web): a dialog opens with its title's hint closed`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 13 - Deleting a backup shows it is working: the Delete button is disabled with a spinner until the row is gone
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** 8826d5571d9c050db3c920d7c4834c97467575ba
**Why:** in Settings → Backup & export, **Delete** gives no sign that it was pressed: the row stays until the server has deleted the file and the list is read again, so people press it twice. The app already has the answer, `Button`'s `busy` prop (disabled at once, `aria-busy`, a spinner after about 1 s); this row never used it, and no document says when to use it.
**Read first:** `apps/web/src/components/Button.tsx` (whole, 1 KB: `busy`) · `apps/web/src/pages/settings/BackupSection.tsx` lines 122-180 (the mutations, `refresh`) and 258-284 (the list) · `e2e/restore.e2e.ts` lines 1-30 (the `backup` fixture and `page.route` on `**/api/backups`) · `docs/design-hints.md` (whole, 3 KB: the shape of a design spec) · `docs/dev/builder.md` lines 18-39 (the table)
**Copy from:** `BackupSection.tsx`, the **Back up now** button (`busy={create.isPending}`) · `apps/web/src/pages/settings/AccountSources.tsx` line 612 (`sync.isPending && sync.variables?.type === r.type`: which row of a list is the one running) · `e2e/restore.e2e.ts`, the first test (mocked backups)
**Scope:** only the files below; no new component, no change to the spinner's CSS or its 1 s delay, no confirmation dialog, no server change.
1. `apps/web/src/pages/settings/BackupSection.tsx`:
   - After the `remove` mutation: `const deleting = remove.isPending ? remove.variables : null;` with the comment `// The row being deleted; pending until the list is read again, as onSuccess returns refresh's promise.` Leave `remove` and `refresh` as they are (`refresh` already returns the promise, so `isPending` lasts until the row is gone).
   - The row's Delete button: `<Button variant="ghost" busy={deleting === b.name} disabled={remove.isPending} onClick={() => remove.mutate(b.name)}>`. Only the pressed one shows the spinner; the other rows' Delete buttons are disabled meanwhile (one mutation tracks one row).
   - The same row's Restore button: add `disabled={deleting === b.name}`. Download stays a link, unchanged.
2. `apps/web/src/components/Button.tsx`: only the JSDoc of `busy`: "Disables the button at once and shows a spinner after about 1 s. For every button that sends a request (docs/design-busy.md)."
3. `docs/design-busy.md` (new), this text:
   ```md
   # Busy buttons: an action in progress

   A button that sends a request shows that it is working and can't be pressed again until the result
   is on screen. The look is always the same: `Button`'s `busy` prop. Never a spinner of your own, and
   never a changed label ("Deleting…").

   ## Components

   - `apps/web/src/components/Button.tsx` (`busy` prop) — disables the button at once, sets `aria-busy`,
     and shows a spinner before the label after about 1 s, so a fast action doesn't flicker.
   - `ConfirmDialog`, `FormDialog` (`busy` prop) — the same, on the dialog's confirm or submit button.
   - `SaveBar`, `SyncButton` — already busy while they save or sync.

   ## Rules

   1. **Every button that sends a request** gets `busy={mutation.isPending}`. `disabled` alone stops a
      second press but doesn't say why; keep it for "not possible now".
   2. **Busy until the result shows**, not only until the server answers: the mutation's `onSuccess`
      returns the promise of `invalidateQueries`, so `isPending` lasts until the list is read again.
   3. **In a list, only the pressed row is busy:** `busy={m.isPending && m.variables === row.id}`. With
      one mutation for the whole list, the same button on the other rows is `disabled` meanwhile. Other
      actions on the busy row that make no sense now (Restore on a backup being deleted) are too.
   4. **An action behind a confirmation** is busy on the dialog's confirm button, and the dialog closes
      when the action ends (`onSettled`).
   5. **On an error** the button comes back and the error is shown as text (`role="alert"`).
   6. **Not a busy button:** an upload with a known size shows a `<progress>` bar; a restart or an update
      shows the full-screen overlay (`AppShell`).

   An older button that only uses `disabled` while pending moves to `busy` when a step touches it.
   ```
4. `docs/dev/builder.md`, the "Where to copy from" table, a new row after "A hint": `| A button that sends a request | `docs/design-busy.md` | `Button`'s `busy` prop (`busy={save.isPending}`); in a list, only on the pressed row (Delete in `BackupSection.tsx`). Never your own spinner or only `disabled`. |`
5. `e2e/restore.e2e.ts`: the new test below, at the end of the file.
6. `wiki/Backups-and-Restore.md` line 50: the sentence under **Docs**.
**i18n:** none
**Tests:** e2e `e2e/restore.e2e.ts`, new test "backups: Delete is busy until the backup is gone from the list". Setup: `let list = [backup, { ...backup, name: "backup-20261102000000.zip", createdAt: "2026-11-02T00:00:00.000Z" }];`, `let deletes = 0;`, `let answer = () => {};` with `const answered = new Promise<void>((r) => { answer = r; });`, and the same pair `read` / `reread` for the list. Routes: `**/api/backups` → `async (r) => { if (deletes) await reread; return r.fulfill({ json: list }); }`; `**/api/backups/${backup.name}` → `async (r) => { deletes++; await answered; list = list.slice(1); return r.fulfill({ status: 204 }); }`. Then `page.goto("/settings")`; `const rows = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Download" }) });` (2 rows); `const del = rows.first().getByRole("button", { name: "Delete" });` and click it. Check, in this order:
   - `del` is disabled and has `aria-busy="true"`; `del.locator("svg")` becomes visible (the spinner has no width for its first second, so this waits for it); the row's **Restore** is disabled; the second row's **Delete** is disabled with no `aria-busy`, and its **Restore** is enabled;
   - `await del.click({ force: true });` → `deletes` is still 1;
   - `const again = page.waitForRequest((q) => q.url().endsWith("/api/backups"));`, `answer()`, `await again` → `del` is still disabled with `aria-busy="true"` (the list isn't read yet);
   - `read()` → one row left, its **Delete** is enabled.
   The three existing tests pass unchanged. No component test (the section has none; the e2e covers it).
**Docs:** `docs/design-busy.md` (new) and `docs/dev/builder.md`: items 3 and 4 · `wiki/Backups-and-Restore.md` line 50, at the end of the paragraph: "After you click **Delete**, the button is greyed out, with a spinner if it takes longer than a second, until the backup is gone from the list." · screenshots: no (the page at rest doesn't change) · README, architecture, ADRs: none
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/restore.e2e.ts`
**Done when:** pressing Delete on a backup disables the button at once and shows the app's usual spinner after about 1 s, until the row leaves the list; a second press sends no second request; the other backups can't be deleted meanwhile and can after; if the delete fails, the button comes back and the error shows; `docs/design-busy.md` holds the rule and the builder cookbook points to it; the e2e spec, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `fix(web): deleting a backup keeps its button busy until the row is gone`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · added the final newline to docs/design-busy.md

### Step 14 - The sender name accepts the app name too: `{{app.name}}` next to `{{company.name}}`
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** c92fe824d63a161a2ce8567e5f112d8ae7a00d75
**Why:** the **Sender name** of an email template takes `{{company.name}}` only and refuses `{{app.name}}`, though the subject and the message take both. One rule (`senderNameSchema`) covers the three places a sender name is typed (the template editor, the mail server card, the Send quote window), so all three get it.
**Read first:** `packages/core/src/schemas/emails.ts` lines 20-22, 71-86 and 315-330 (`SENDER_NAME_VARIABLES`, `senderNameSchema`, `companyVars`) · `packages/core/src/services/email.ts` lines 40-56 (`resolveSenderName`) · `packages/core/src/services/email.test.ts` lines 59-113 · `apps/server/src/alerts/channels.ts` lines 182-193, 235 and 280-312 · `apps/server/src/lib/quoteSend.ts` lines 70-95 and 140-150 · `e2e/emails.e2e.ts` lines 207-262
**Copy from:** `apps/server/src/alerts/channels.ts`, `mailOf` (`companyVars(prefs, DEFAULT_APP_NAME)`: the app's name, or the default one when none is set)
**Scope:** only the files below; no variable chips under the field, no other variable, no DB change. `{{appName}}` (the name before 6.5.0) stays refused in a sender name.
1. `packages/core/src/schemas/emails.ts`: `SENDER_NAME_VARIABLES = ["app.name", "company.name"] as const`. In the JSDoc of `senderNameSchema`, "`{{company.name}}` its only variable" becomes "`{{app.name}}` and `{{company.name}}` its only variables". The schema's code doesn't change (it reads the list).
2. `packages/core/src/services/email.ts`, `resolveSenderName`: the second parameter `companyName: string` becomes `vars: Record<string, string>`, and the body calls `fillTemplate(raw ?? "", vars)`. JSDoc: "once its variables (`SENDER_NAME_VARIABLES`) are filled from `vars`", and "whatever the app or company name holds".
3. `apps/server/src/alerts/channels.ts`: `defaultSender` passes `companyVars(readPreferences(db), DEFAULT_APP_NAME)` instead of `company` (drop the `company` constant); `mailOf` passes `companyVars(prefs, DEFAULT_APP_NAME)` (put it in a `const company` and use it in the `renderEmail` call too). Comment at line 235: "may name the app or the company". `DEFAULT_APP_NAME` is declared below `defaultSender`; leave it there, it is only read when the function runs.
4. `apps/server/src/lib/quoteSend.ts`: in `quoteSendInfo` and in `sendQuote`, `const company = readPreferences(db).companyName;` becomes `const company = companyVars(readPreferences(db), DEFAULT_APP_NAME);`. The `resolveSenderName([...], company)` calls stay as they are; both imports already exist.
5. `apps/web/src/pages/settings/emails/MessageSettings.tsx` (the hint and the error of Sender name), `apps/web/src/pages/quotes/SendQuoteDialog.tsx` (the error, line 278) and `apps/web/src/pages/alerts/ChannelsSection.tsx` (the hint, line 112): `{ variable: "{{company.name}}" }` becomes `{ app: "{{app.name}}", company: "{{company.name}}" }`.
6. `apps/web/src/locales/en/emails.json` and `alerts.json`: the three texts under **i18n**.
**i18n:** (changed texts, no new key) `emails:senderNameHint` "What the mailbox shows as the sender of this email. Empty uses the name in the mail server settings. {{app}} is replaced by the app name and {{company}} by your company name." · `emails:senderNameInvalid` "Use up to 100 characters on one line, and no variable other than {{app}} and {{company}}." · `alerts:channels.email.fromNameHint` "What the mailbox shows as the sender, such as your company name. Empty shows the address alone. {{app}} is replaced by the app name and {{company}} by your company name. A template can use its own name."
**Tests:**
- `packages/core/src/services/email.test.ts`, "sender name": add `"{{app.name}}"` and `"{{app.name}} by {{company.name}}"` to the accepted names; the refused list stays (`{{appName}}` is in it). Every `resolveSenderName(…, "Acme")` call passes `{ "app.name": "Print Lab", "company.name": "Acme" }` (and the same shape for `""`, `"  "`, the line-break and the 150-character names), expected values unchanged. New checks: `["{{app.name}} by {{company.name}}"]` → `"Print Lab by Acme"`; an app name `"Lab\r\nBcc: x@y.test"` in `["{{app.name}}"]` → `"Lab Bcc: x@y.test"`.
- `apps/server/src/alerts.test.ts`, "the sender name (6.5.0 Step 3): the template's, …": after the `{{company.name}} Sales` send, `patchTest("{{app.name}} alerts")` and a test send; then `PATCH /api/preferences` `{ appName: "Print Lab" }` and another send. The list ends with `{ name: "3D Maker Suite alerts", address: "app@x.io" }` and `{ name: "Print Lab alerts", address: "app@x.io" }`.
- `apps/server/src/quoteSend.test.ts`, "the window opens with the default sender and each template's name": also a `quoteTemplate("{{app.name}} Quotes")`, whose name in `GET …/send` is `"3D Maker Suite Quotes"`. "the window's name wins …": a send with `senderName: "{{app.name}} Team"` goes out from `"3D Maker Suite Team"`; put it right after the `{{company.name}} Team` one.
- e2e `e2e/emails.e2e.ts`, "emails: the sender name shows in the mailbox, …": it uses `{{app.name}}` as the refused name, so that line fills `{{client.name}}` instead. After the "isn't valid" check, replace `await name.fill("Print desk")` with `await name.fill("{{app.name}} alerts")`, check that the "Use up to 100 characters" text is gone, and `await saveTemplate(page)`; `test(2)` then contains `From: 3D Maker Suite alerts <app@example.com>`.
- e2e `e2e/quotes.e2e.ts`: no change (`{{client.name}}` stays refused); run it because the dialog's text changes.
**Docs:** `wiki/Emails.md`: line 37 (mail server) "`{{app.name}}` is replaced by the app name and `{{company.name}}` by your company name"; line 102 (template) "`{{app.name}}` and `{{company.name}}` are the only variables it takes"; line 218 "with no variable other than `{{app.name}}` and `{{company.name}}`"; line 220 the new error text in the first column, word for word, and "drop any other variable" in the second · `wiki/Quotes.md` line 350: "with no variable other than `{{app.name}}` and `{{company.name}}`" · `docs/architecture.md` line 431: the two places that name `{{company.name}}` as the only variable name both · `docs/adr/0025-accounting-taxes-documents.md` line 97: end the bullet with "Amended in 6.6.0 Step 14, asked by the user: `{{app.name}}` is accepted too, filled with the app's name or the default one; it is known before any client or quote, like the company's." · screenshots: no (the hint is behind the (i)) · README: none
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/emails.e2e.ts e2e/quotes.e2e.ts`
**Done when:** a template with the sender name `{{app.name}}` saves and its email shows the app name (the one in App branding, else 3D Maker Suite) in the mailbox; the mail server's Sender name and the Send quote window take it too; any other variable is still refused, and the error names both accepted ones; names without `{{app.name}}` go out as before; the related tests, both e2e specs, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `feat(emails): the sender name accepts the app name`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the sender name e2e now waits for the editor before filling Sender name (it could type into the mail server card and hang)

### Step 15 - The mail server card says what is wrong with a value it doesn't accept
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** f03413299637b99f825b473d0aa7701fc9571aef
**Why:** in Settings → Emails → **Email (SMTP)**, a **Sender name** the app can't use (`{{client.name}}`) gets no error at the field. Reproduced: with **Send alerts here** off it is saved without a word; with it on, Save is refused and the only text is a grey "Fill in all required fields to turn this on.", which is wrong and stays after the name is corrected, while **Send test** stays off. **Port** (`abc`) and **From address** (`Name <a@b.c>`) do the same. Build it **after Step 14** (`{{app.name}}` accepted): it uses that step's error text.
**Read first:** `apps/web/src/pages/alerts/ChannelsSection.tsx` (whole, 6 KB) · `apps/web/src/components/FormField.tsx` (whole: the `error` prop) · `apps/web/src/components/SaveBar.tsx` lines 112-215 (`useSavePart`, and `SavePage`'s `save`: it stops at the first field whose `checkValidity()` is false, focuses it and shows its message) · `apps/web/src/pages/settings/PublicAddress.tsx` lines 66-78 · `apps/server/src/alerts/channels.ts` lines 1-22 and 64-76 (`emailConfigSchema`) · `packages/core/src/schemas/emails.ts` lines 20-30 and 71-87 · `e2e/emails.e2e.ts` lines 1-70
**Copy from:** `apps/web/src/pages/settings/emails/MessageSettings.tsx`, the **Sender name** field (`error` on a `FormField`, checked with the core schema on every render) · `PublicAddress.tsx`, `type` (`setCustomValidity`, so the page's Save stays on and stops at the field)
**Scope:** only the files below; `SaveBar.tsx`, `FormField.tsx` and the API's behavior don't change (the server still lets a switched-off channel be half-filled), the ntfy card gets no new check, and From address is not checked more strictly than today.
1. `packages/core/src/schemas/emails.ts`, after `senderNameSchema`, two schemas moved out of the server so the card and the API share them:
   ```ts
   /** The mail server's port, as typed. */
   export const smtpPortSchema = z.string().regex(/^\d+$/);
   /** The From address alone: the name the mailbox shows is the sender name (6.5.0 Step 3). */
   export const smtpFromSchema = z
     .string()
     .min(1)
     .refine((s) => !/[<>\r\n]/.test(s), "Only the address: the name goes in Sender name");
   ```
2. `apps/server/src/alerts/channels.ts`, `emailConfigSchema`: `port: smtpPortSchema`, `from: smtpFromSchema` (import both from `@3d-maker-suite/core`; drop the comment that moved).
3. `apps/web/src/pages/alerts/ChannelsSection.tsx`:
   - `Field` gets `accepts?: (value: string) => boolean;` and `error?: string;` with the comment `// A typed value the server would refuse, and the text that says so. Empty is never wrong: a channel may be half-filled while off.`
   - In `CHANNELS`, email: `port` gets `accepts: (v) => smtpPortSchema.safeParse(v).success, error: "alerts:channels.email.portInvalid"`; `from` the same with `smtpFromSchema` and `"alerts:channels.email.fromInvalid"`; `fromName` with `senderNameSchema` and `"emails:senderNameInvalid"`.
   - In `ChannelForm`: `const wrong = (x: Field) => { const v = String(draft[x.name]).trim(); return !!v && !!x.accepts && !x.accepts(v); };` and `const anyWrong = def.fields.some(wrong);`.
   - One `const vars = { app: "{{app.name}}", company: "{{company.name}}" };` for the hint (Step 14 wrote that object inline) and the error.
   - In the `def.fields.map`, the callback gets a body with `const error = wrong(x) && x.error ? t(x.error, vars) : undefined;`; `FormField` gets `error={error}`; the `<input>` gets `ref={(el) => { el?.setCustomValidity(error ?? ""); }}` with the comment `// The page's Save stops at a wrong field and says why, with the channel on or off.`
   - Both `onChange` handlers go through one `const edit = (patch: Record<string, string | boolean>) => { setDraft({ ...draft, ...patch }); save.reset(); };`, so a refused save's text goes away with the next edit.
   - The text next to **Send test** shows while `dirty || anyWrong`, and is `t(anyWrong ? "alerts:channels.fixFirst" : "common:saveBar.saveFirst")`; the button's `aria-describedby` uses the same condition. Its `disabled` doesn't change.
   - The `role="status"` span: `className` is `text-bad` when `save.isError || status === "testFailed"`, else `text-muted`; its content is `save.isError ? t("alerts:channels.status.invalid") : status && t(STATUS[status])` (one text, never two glued).
4. `apps/web/src/locales/en/alerts.json`: the keys under **i18n** (`fixFirst` after `test`; the other two after the field they belong to).
**i18n:** `alerts:channels.fixFirst` "Fix the marked fields first" · `alerts:channels.email.portInvalid` "Use digits only, such as 587." · `alerts:channels.email.fromInvalid` "Use the address only, without < or >. The name goes in Sender name." · reused as they are: `emails:senderNameInvalid`, `alerts:channels.status.invalid`, `common:saveBar.saveFirst`
**Tests:**
- `packages/core/src/services/email.test.ts`, a new `describe("mail server fields (6.6.0 Step 15)")`: `smtpPortSchema` accepts `"25"` and `"587"`, refuses `""`, `"abc"`, `"58 7"`, `"-1"`; `smtpFromSchema` accepts `"app@x.io"`, refuses `""`, `"BEKKAS <app@x.io>"`, `"app@x.io\nBcc: a@b.test"`.
- `apps/server/src/alerts.test.ts`, "the sender name and the From address are checked when the channel is on …": add `{ port: "abc" }` to `refused`.
- e2e `e2e/emails.e2e.ts`, new test after "emails: the mail server is set up and tested from Settings → Emails": "emails: the mail server card says what is wrong with a value, and Save stops there". `smtp` as in that test; `status` = `page.getByRole("status")`. In order:
  - channel off, **Sender name** filled with `{{client.name}}`: `smtp.getByText(/^Use up to 100 characters on one line/)` is visible, the field has `aria-invalid="true"`, "Fix the marked fields first" is visible and **Send test** is disabled. Click **Save** (`page.getByRole("button", { name: "Save", exact: true })`): the field is focused, `status.filter({ hasText: /^Unsaved changes$/ })` is still visible, and `GET /api/alerts/channels` has no `fromName` in the email config.
  - **Sender name** `{{app.name}} alerts`: the error and "Fix the marked fields first" are gone, "Save first" shows.
  - **Port** `abc` → "Use digits only, such as 587." shows, `1` → gone. **From address** `BEKKAS <app@example.com>` → `/^Use the address only/` shows, `app@example.com` → gone.
  - Check **Send alerts here** with **SMTP server** empty and click **Save**: "Fill in all required fields to turn this on." shows. Fill **SMTP server** `127.0.0.1`: that text is gone before saving. `saveChanges(page)`: **Send test** is enabled.
  The other tests of the file, and `e2e/quotes.e2e.ts`, pass unchanged.
**Docs:** `wiki/Emails.md`:
- the paragraph under the **Email (SMTP)** table ("A stored password shows …"), at the end: "A **Port**, **From address** or **Sender name** the app can't use is marked in red with the reason, and **Save** stops at that field until you correct or empty it, also while **Send alerts here** is off."
- "Problems and fixes": the row **Fill in all required fields to turn this on.** keeps only "Fill **SMTP server**, **Port** and **From address**, then save"; the row **Use up to 100 characters on one line, …** says "in the mail server card, a template or the **Send quote** window"; three new rows after them: **Use digits only, such as 587.** → "Type the port as a number, without spaces or letters"; **Use the address only, without < or >. The name goes in Sender name.** (write `<` and `>` as `&lt;` and `&gt;` there) → "Leave only the address in **From address** and type the name in **Sender name**"; **Fix the marked fields first** next to **Send test** → "Correct or empty the fields marked in red, save, then send the test".

`docs/architecture.md` line 431: after "(the address alone; `emailConfigSchema` refuses `<`, `>` and line breaks)" add ", with `smtpFromSchema`, `smtpPortSchema` and `senderNameSchema` from core, which the mail server card also checks as you type" inside the same parentheses · `wiki/Alerts-Settings.md`: none (the ntfy card's text is the same) · screenshots: no (the card at rest doesn't change) · README, ADRs: none
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/emails.e2e.ts e2e/quotes.e2e.ts`
**Done when:** typing a sender name, port or From address the app can't use shows a red error under that field at once, with Send alerts here on or off; Save then goes to the field and stores nothing; the text next to Send test says to fix the marked fields; correcting or emptying the field removes the error, and after Save the test button works (channel on); "Fill in all required fields" shows in red only when a required field is empty, and goes away with the next edit; the ntfy card works as before; the related tests, both e2e specs, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `fix(emails): the mail server card says what is wrong with a value`
**Handoff:**
-
**Fix list:**
-
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 16 - After Save, the save bar stays in view and says Saved, also in the template editors
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Base:** faf355884ff80e24c370646b1e542c5099a2f382
**Why:** in Settings → Emails → **Email (SMTP)**, after a change to **Sender name** the user sees a greyed **Save** and can't tell whether the change was kept. Reproduced: the change is saved, but the bar is sticky only while something is unsaved. The moment the save ends it drops back to the end of the page, so **Saved** lands below the screen (at 1400 × 900 only the top edge of a greyed Save shows). Typing back the stored name does the same with **No changes**. In the email and document template editors the bar never stays in view, not even with unsaved changes: it sits in a `div` as tall as itself, and a sticky element can't leave its parent. (The wrong "Fill in all required fields…" text that stays after a corrected name is Step 15.)
**Read first:** `apps/web/src/components/SaveBar.tsx` lines 46-105 (`SaveBar`) and 209-226 (`SavePage` renders it) · `apps/web/src/pages/settings/emails/EmailTemplatePage.tsx` lines 288-318 · `apps/web/src/pages/settings/documents/DocumentTemplatePage.tsx` lines 396-420 · `e2e/save-bar.e2e.ts` (whole, 5 KB) · `e2e/helpers.ts` lines 38-48
**Copy from:** `apps/web/src/pages/clients/ClientFormPage.tsx` line 123 (a `SaveBar` with no `div` around it, which stays in view) · `e2e/archive.e2e.ts` line 311 (`toBeInViewport({ ratio: 1 })`)
**Scope:** only the files below; no new text, no toast, no change to when Save is enabled or to the leave question. A page nobody has edited looks as it does today. The six form pages with the same `div` are Step 16b.
1. `apps/web/src/components/SaveBar.tsx`, `SaveBar`:
   - New prop `className?: string;` with the comment `/** Its place in the page's grid. Never wrap the bar in an element of its own: it could not stay in view. */`
   - After `const { t } = useTranslation();`:
     ```tsx
     // From the first edit on it stays in view, so "Saved" (or "No changes", typed back) shows where
     // Save was pressed (6.6.0 Step 16). A status on mount counts: a template that was just created.
     const active = dirty || !!status;
     const [used, setUsed] = useState(active);
     if (active && !used) setUsed(true);
     ```
   - In the `cx(…)` of the outer `div`: `dirty && "sticky …"` becomes `used && "sticky …"` (the same classes), and `className` is added as the last argument.
   - JSDoc of `SaveBar`: "stays in view while something is (above the mobile tab bar)" becomes "stays in view from the first edit on (above the mobile tab bar)".
   - `LeaveGuard`, the status text and the button's `disabled` don't change. `SavePage` doesn't change.
2. `apps/web/src/pages/settings/emails/EmailTemplatePage.tsx`: remove the `<div className="mt-4">` around `<SaveBar`, and give the bar `className="mt-4"`.
3. `apps/web/src/pages/settings/documents/DocumentTemplatePage.tsx`: the same.
4. `e2e/save-bar.e2e.ts`: the two tests below.
5. The docs below.
**i18n:** none
**Tests:** e2e `e2e/save-bar.e2e.ts`, at the end of the file. Both use `const bar = (text: string) => page.getByRole("status").filter({ hasText: new RegExp(`^${text}$`) });` and `const top = () => page.evaluate(() => window.scrollTo(0, 0));`. Call `top()` before every viewport check: filling a field scrolls the page.
- "save bar: it stays in view after a save, and says Saved": viewport 1280 × 500; `PUT /api/alerts/channels/email` with `{ enabled: false, config: { fromName: "BEKKAS" }, secrets: {} }`; `page.goto("/settings/emails")`; `const name = page.getByRole("region", { name: "Email (SMTP)" }).getByLabel("Sender name");`, wait until it has the value `BEKKAS`.
  - Nothing edited: `bar("No changes")` is not in the viewport (`await expect(…).not.toBeInViewport()`).
  - `name.fill("{{company.name}}")`: `bar("Unsaved changes")` is in the viewport (`{ ratio: 1 }`). Click Save: `bar("Saved")` is in the viewport (`{ ratio: 1 }`), Save is disabled, and `GET /api/alerts/channels` has `fromName: "{{company.name}}"` in the `email` config.
  - `name.fill("Other")`, then `name.fill("{{company.name}}")`: `bar("No changes")` is in the viewport (`{ ratio: 1 }`).
- "save bar: it stays in view in the template editors": for each of `["/settings/emails/templates/builtin-alert", "Sender name"]` and `["/settings/documents/builtin-quote", "Name"]`, and for each viewport 1280 × 500 and 390 × 600: `goto`, fill the field (`getByLabel(label, { exact: true }).first()`) with a new text each time (`Desk 1280`, `Desk 390`), `bar("Unsaved changes")` is in the viewport (`{ ratio: 1 }`); click Save; `bar("Saved")` is in the viewport (`{ ratio: 1 }`).
The three existing tests of the file, `DocumentTemplatePage.test.tsx` and `EmailTemplatePage.test.tsx` pass unchanged.
**Docs:** `wiki/Settings-General.md` lines 32-33, the first two bullets of "Save your changes": "- The bar says **No changes**, or **Unsaved changes** while something waits. From your first change on it stays in view at the bottom of the screen, also on a phone." and "- **Save** sends every change on the page at once, and the bar says **Saved**. **Save** is then greyed out until you change something else. If you type back what was already saved, the bar says **No changes**: there is nothing to save. A field that is empty or out of range stops the save and says what it needs." · `docs/architecture.md` line 504: "sticky while unsaved, and a leave guard" becomes "sticky from the first edit on (so it must not sit in an element of its own: its place in a grid goes in `className`), and a leave guard" · `docs/dev/builder.md`, "Mistakes seen", a new last line: "- A `SaveBar` inside a `div` of its own → it can't stay in view; put the classes in its `className`." · `docs/dev/builder.md`, the table row "A form page": "the save bar." becomes "the save bar (`SaveBar` straight in the form or page, never in a `div` of its own)." · `CLAUDE.md`, "Golden rules", a new bullet after the one that starts "**Dropdowns are the searchable `Combobox`.**": "- **One save bar, the same on every page.** A page or form saves with `SaveBar` (a settings page with `SavePage`), which stays in view at the bottom of the screen from the first edit on. Put it straight in the form or page, never in a `div` of its own (it could not stay in view); its place in a grid goes in its `className`. Never a page's own Save button at the end. Dialogs keep their own Save and Cancel." · `wiki/Emails.md`: none (it links to that section) · screenshots: no (a page at rest doesn't change) · README, ADRs: none
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/save-bar.e2e.ts e2e/emails.e2e.ts e2e/document-templates.e2e.ts e2e/alert-settings.e2e.ts e2e/settings-tabs.e2e.ts e2e/responsive.e2e.ts`
**Done when:** after changing the Sender name in Email (SMTP) and pressing Save, the bar is still on screen and says Saved, without scrolling; typing back the stored value leaves the bar on screen with No changes; both template editors keep the bar on screen from the first edit on, at desktop and phone width; a page nobody edited looks as before; `CLAUDE.md` has the save bar rule; the e2e specs, lint, typecheck, i18n:check and wiki:check pass
**Commit:** `fix(web): the save bar stays in view after a save and in the template editors`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 16b - The save bar stays in view on the printer, accessory, spool, order, print and project folder forms
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Sonnet · Medium
**Base:** 55a8f2fcbd79958bf1e1d4ff1f542ab13ecbae70
**Why:** six form pages put the bar in a `div` of its own, as the template editors did before Step 16, so with unsaved changes it stays at the end of the form, off screen (measured on all six at 1280 × 500 and 390 × 600). The wiki says every form keeps it in view. Build it **after Step 16**, which adds `SaveBar`'s `className`.
**Read first:** `apps/web/src/components/SaveBar.tsx` lines 46-110 (`className`) · the `<SaveBar` and the `div` around it in each file below (about 12 lines each; find it with a search for `<SaveBar`)
**Copy from:** `apps/web/src/pages/settings/emails/EmailTemplatePage.tsx`, the `SaveBar` (Step 16: the `div` is gone, its classes are in `className`)
**Scope:** only the files below. In each one remove the `div` around `<SaveBar … />` and give the bar that `div`'s classes; every other prop stays, and so does the `fullRow` import.
1. `apps/web/src/pages/filament/SpoolFormPage.tsx`: `className={twoColumns ? fullRow : undefined}`
2. `apps/web/src/pages/orders/OrderFormPage.tsx`: `className={fullRow}`
3. `apps/web/src/pages/printers/AccessoryFormPage.tsx`: `className={fullRow}`
4. `apps/web/src/pages/printers/PrinterFormPage.tsx`: `className={fullRow}`
5. `apps/web/src/pages/prints/PrintFormPage.tsx`: `className={fullRow}`
6. `apps/web/src/pages/settings/ProjectFolderPage.tsx`: `className="lg:col-span-2"`
7. `e2e/save-bar.e2e.ts`: the test below.
**i18n:** none
**Tests:** e2e `e2e/save-bar.e2e.ts`, at the end of the file, one test per page in a `for` loop, "save bar: it stays in view on <path>": `["/printers/new", "Name"]`, `["/printers/accessories/new", "Name"]`, `["/filament/spools/new", "Color name"]`, `["/orders/new", "Notes"]`, `["/prints/new", "Notes"]`, `["/projects/settings/folders/new", "Folder path"]`. Viewport 1280 × 500; `goto`; fill `getByLabel(label, { exact: true }).first()` with `X`; then at 1280 × 500 and again at 390 × 600 (`setViewportSize`, no reload): scroll to the top (`page.evaluate(() => window.scrollTo(0, 0))`) and check that the status "Unsaved changes" and the button with `type="submit"` in the bar (`bar.locator("..").locator("button[type=submit]")`, as its label differs per form) are in the viewport with `{ ratio: 1 }`.
**Docs:** none: `wiki/Settings-General.md` "Save your changes" already says it for every form, and `docs/architecture.md` has the rule since Step 16 · screenshots: no (the forms at rest don't change)
**Checks:** `pnpm check:changed --base <Base> --e2e e2e/save-bar.e2e.ts e2e/app.e2e.ts e2e/accessories.e2e.ts e2e/orders.e2e.ts e2e/print-form-slots.e2e.ts e2e/project-folder-page.e2e.ts e2e/responsive.e2e.ts`
**Done when:** on the six forms the save bar is on screen from the first edit on, at desktop and phone width, as wide as the form; a search for `<SaveBar` in `apps/web/src/pages` finds none with a `div` of its own around it; the e2e specs, lint and typecheck pass
**Commit:** `fix(web): the save bar stays in view on every form`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · one e2e test per page instead of one looping test; a builder.md line

### Release 6.6.0-alpha.4
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.4`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.4` are pushed; the workflow is green; the pre-release is published.

### Step 17 - Alerts history: a long title shows its first 50 characters and (...), the whole text in a hint box on hover
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** a title longer than its column makes the Alerts history table scroll sideways on a desktop.
**Read first:** `apps/web/src/pages/alerts/AlertsPage.tsx` lines 180-290 (`Title`, its `inList` link) and 590-640 (`History`, the `alert` column) · `apps/web/src/components/HintIcon.tsx` (whole, 2 KB: the tooltip's look) · `apps/web/src/lib/placePopover.ts` (whole) · `apps/web/src/components/Combobox.tsx` lines 120-140 and 225-240 (a `popover="manual"` placed with `placePopover`) · `e2e/alert-view.e2e.ts` lines 39-57 · `docs/design-hints.md` (whole, 3 KB)
**Copy from:** `HintIcon.tsx` (open state, Escape, the tooltip's classes) · `FormField.tsx` (`children` as a function that gets props)
**Scope:** only the Alerts history table. The **Needs attention** list, the alert's own page and `DataTable` don't change. `HintIcon` can't be used: its absolute box would be cut off by the table's scroll area, so the box is a popover (top layer).
1. `apps/web/src/lib/cutText.ts` (new): `export const cutText = (text: string, max = 50): string | null`. Count characters with `const chars = [...text]`; `chars.length > max` returns `chars.slice(0, max).join("").trimEnd()`, else `null` (it fits).
2. `apps/web/src/components/HoverText.tsx` (new): `HoverText({ text, children }: { text: string; children: (p: HoverProps) => ReactNode })`, with `HoverProps = { onMouseEnter, onMouseLeave, onFocus, onBlur }` (each `() => void`). It returns `<span ref={anchor}>{children({...})}{open && <span ref={box} popover="manual" role="tooltip" className="pointer-events-none fixed max-w-sm whitespace-normal rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs leading-snug text-fg wrap-anywhere">{text}</span>}</span>`. The box is in the page only while open, so the full text never counts twice. Mouse enter and focus open it, mouse leave and blur close it. A `useLayoutEffect` on `[open]`: when open, `box.current.showPopover()`, then `placePopover(anchor.current, box.current)`; close on Escape (`document`, `keydown`) and on any scroll (`window.addEventListener("scroll", close, true)`); remove both listeners in the cleanup.
3. `apps/web/src/pages/alerts/AlertsPage.tsx`: `Title` gets a prop `cut?: boolean` ("in the history table: a long title is cut, the whole one in a box on hover"). In the `if (inList)` branch: `const short = cut ? cutText(text) : null;`. With `short` null, the link stays as it is. Else `<HoverText text={text}>{(p) => <Link {...p} to="/alerts/$id" params={{ id: a.id }} aria-label={text} className={textLink}>{t("alerts:history.cut", { title: short })}</Link>}</HoverText>`. In `History`, the `alert` column's cell is `<Title a={a} inList cut />`.
4. `docs/design-hints.md`, "Components": one bullet: "`HoverText`: a text cut short in a table cell, its whole text in a box on hover or focus. The link or button keeps the whole text as its `aria-label`. Used by the Alerts history title; not for hints."
**i18n:** `alerts:history.cut` "{{title}} (...)"
**Tests:** `apps/web/src/lib/cutText.test.ts` (new): 50 characters → null; 51 → the first 50; a space at the cut is trimmed; emoji count as one character · e2e `e2e/alert-view.e2e.ts`, a new test "alerts history: a long title is cut and shown whole on hover": viewport 1440 × 900; `seedPrinter`; a maintenance type named `Clean the nozzle and check the whole extruder for leftover filament` with `intervalDays: 10, warnLeadDays: 10`; on `/alerts` press **Dismiss** on its list item; the table row's link (found with `getByRole("link", { name: /leftover filament/ })`) has a visible text that ends in `(...)` and doesn't contain `leftover`; no `tooltip` before; `hover()` shows `getByRole("tooltip")` with `leftover filament`; `page.mouse.move(0, 0)` removes it; focus on the link shows it and Escape closes it; the table doesn't scroll: `page.getByRole("table", { name: "Alerts history" }).locator("..").evaluate((el) => el.scrollWidth <= el.clientWidth)` is `true`
**Docs:** `wiki/Alerts.md` "Alerts history", the **Alert** row: "The title, as a link. A title over 50 characters is cut and ends in **(...)**; point at it to read it whole. Filters by kind" · `docs/design-hints.md`: item 4 · screenshots: no
**Checks:** `pnpm check:changed --step 17 --e2e e2e/alert-view.e2e.ts e2e/responsive.e2e.ts`
**Done when:** in the history table a title over 50 characters shows its first 50 and `(...)`; pointing at it or tabbing to it shows the whole title in a box that isn't cut off by the table; a shorter title looks as before and has no box; at 1440 px the table doesn't scroll sideways with a long title
**Commit:** `feat(alerts): a long title in the history is cut, and shown whole on hover`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the hover box closed on any key (now Escape only) and at once when focus scrolled the link into view; e2e case added; a test string as a template

### Step 18 - The Admin role's alerts can be changed; its permissions stay fixed
**Status:** verified
**Builder:** Claude · Sonnet · Medium · **Verifier:** Opus · High
**Needs:** none
**Why:** the whole Admin role is read-only, also its **My alerts**, so admins can't set what their role gets. This changes a rule of ADR-0016 (who may write to the Admin role), so Claude builds it.
**Read first:** `apps/server/src/routes/roles.ts` (whole, 5 KB) · `apps/server/src/routes/users.ts` lines 72-95 (`assertChange`, the `admin_only` rule) · `apps/web/src/pages/settings/RoleEditPage.tsx` (whole, 6 KB) · `apps/web/src/pages/settings/RolesSection.tsx` lines 16-27 · `apps/server/src/auth.test.ts` lines 1094-1124 and 1270-1300 · `docs/adr/0016-roles-permissions-alerts.md` lines 14-20 and 86-92
**Copy from:** `routes/users.ts` `assertChange` (the `admin_only` error) · `e2e/users.e2e.ts` "users: my alerts and delivery on My account…" (setup, `pick` on an alert kind)
**Scope:**
1. `apps/server/src/routes/roles.ts`, `PATCH /:id`: read the role with `out(...)` instead of `editable(...)`. For the Admin role: the body may hold `alertKinds` only; anything else in it, or no `alertKinds`, is 403 `role_builtin` ("Only the alerts of the Admin role can be changed"). Then a caller with a user who isn't in the Admin role (`req.user && !req.user.rights.admin`) is 403 `admin_only` ("Only admins change the Admin role's alerts"). Every other role keeps today's path. `DELETE` keeps `editable`. Update the comment above `rolesRoutes`.
2. `apps/web/src/pages/settings/RoleEditPage.tsx`: `const alertsFixed = fixed && !own?.admin;` (`own` is `useRights()`). `AlertKindsEditor` takes `disabled={alertsFixed}`; `RightsEditor`, the name and the switch keep `fixed`. The `SaveBar` shows with `!alertsFixed`. On submit, the Admin role sends `{ id: role.id, alertKinds: draft.alertKinds }` only; other roles send the whole draft as now.
3. `apps/web/src/pages/settings/RolesSection.tsx`: `ROLE_ERRORS` gets `admin_only: "users:list.errors.admin_only"`.
**i18n:** `users:roles.adminFixed` becomes "The Admin role has every permission. Only its alerts can be changed: it can't be renamed, disabled or deleted." · `users:roles.errors.role_builtin` becomes "Only the alerts of the Admin role can be changed." · no new keys
**Tests:** `apps/server/src/auth.test.ts`, the test "the Admin role is fixed…": `{ alertKinds: { maintenance_due: "off" } }` by an admin is 200, keeps every other kind, the permissions and the project rights, and an admin without an override of their own no longer gets that alert; `{ name }`, `{ disabled: true }`, `{ permissions }`, `{ alertKinds, name }` and `{}` are `role_builtin`; a manager with `users.manage` outside the Admin role gets `admin_only`; `DELETE` is still `role_builtin` · e2e `e2e/users.e2e.ts`, a new test "users: the Admin role's alerts can be changed, its rights can't": after `/api/auth/setup`, on `/users/roles/00000000-0000-4000-8000-000000000001` **Name** is disabled and a right's control too; pick **Off** for **Maintenance due**, `saveChanges(page)`, reload, it is still **Off**; on `/account` the same kind says it follows the role with **Off**
**Docs:** `wiki/Roles.md`: the **Admin** row of the roles table, the "Role form" paragraph (the new sentence; who can change them: admins only), "Limits and tips" ("The Admin role is fixed, except for its alerts…") and "Problems and fixes" (the new error text) · `wiki/Alerts.md` "**Admin** gets every kind as **Notify**": add "until someone changes it on the role" · `wiki/First-Run.md` line 74 and `wiki/Glossary.md` **Admin**: only its alerts can be changed · `docs/adr/0016-roles-permissions-alerts.md`: amend the seeded-roles line and "Nobody edits the Admin role itself" ("*amended, 6.6.0 Step 18:* its alert kinds, by Admin-role users only") · screenshots: yes, `wiki-role.png` (it shows the first role, Admin)
**Checks:** `pnpm check:changed --step 18 --e2e e2e/users.e2e.ts e2e/roles.e2e.ts`
**Done when:** an admin opens the Admin role, changes an alert kind, saves, and it stays; its name, state and rights can't be changed in the page or through the API; someone with **Users and roles** who isn't an admin sees the alerts read-only and the API refuses them; other roles work as before
**Commit:** `feat(users): the Admin role's alerts can be changed`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 19 - Quote page: number fields can be emptied, and take a comma or a period
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** the fields are `type="number"` with the value written back on each key, so a `0` can't be erased to type a new number, and the browser's language decides which decimal separator works.
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx` lines 268-404 (`Num`, `ByHand`), 813-860 (`setPrice`, `setLabor`), 977-981, 1084-1108 and 1275-1390 (the quote lines' inputs) · `apps/web/src/components/DiscountFields.tsx` (whole, 3 KB) · `apps/web/src/components/FormField.tsx` (whole) · `apps/web/src/lib/format.ts` lines 1-50 · `apps/web/src/lib/format.test.ts` lines 1-30
**Copy from:** `apps/web/src/components/PlateCostFields.tsx`, `HoursInput` (the typed text kept in state while the field has focus, dropped on blur)
**Scope:** decisions: the fields always show a comma; a period typed becomes one; empty counts as 0 and shows `0` again once left. Exceptions: **Price per kg** stays empty (unknown price, warned about), and **Prints** goes back to `1` (a quote has at least one print). The lifetime hours of a **Production cost** block (`PlateCostFields`) stay as they are: whole hours that can already be emptied.
1. `apps/web/src/lib/format.ts`, after `formatPercent`, with a JSDoc each:
   ```ts
   /** The decimal separator number fields show; a period typed becomes it (6.6.0 Step 19). */
   export const DECIMAL_MARK = ",";
   /** A number as a field shows it: "12,5", no thousands separator. */
   export const decimalText = (n: number) =>
     new Intl.NumberFormat("en", { useGrouping: false, maximumFractionDigits: 6 })
       .format(n)
       .replace(".", DECIMAL_MARK);
   /** Typed text as a field keeps it, periods as commas; null when it can't be a number. */
   export function typedDecimal(text: string) {
     const s = text.trim().replaceAll(".", DECIMAL_MARK);
     return /^\d{0,12}(,\d{0,6})?$/.test(s) ? s : null;
   }
   /** The number of a typed text; null when it has no digit. */
   export const parseDecimal = (text: string) =>
     /\d/.test(text) ? Number(text.replace(DECIMAL_MARK, ".")) : null;
   ```
2. `apps/web/src/components/DecimalInput.tsx` (new): props `value: number | null`, `onChange: (n: number | null) => void` (null: empty), `min?: number`, `max?: number`, `whole?: boolean`, plus `id`, `aria-label`, `aria-describedby`, `aria-invalid`. An `<input type="text" autoComplete="off" inputMode={whole ? "numeric" : "decimal"} className={inputClass}>` with `const [text, setText] = useState<string | null>(null)` and `value={text ?? (value == null ? "" : decimalText(value))}`.
   - `onChange`: `const next = typedDecimal(e.target.value)`; return when it is null, or when `whole` and it holds `DECIMAL_MARK` (the key is ignored). When `next !== e.target.value`, keep the caret: read `selectionStart`, set `e.target.value = next`, `setSelectionRange(at, at)`. Then `const n = parseDecimal(next)`: above `max`, `setText(decimalText(max))` and `onChange(max)`; else `setText(next)` and `onChange(n)`.
   - `onBlur`: when `min != null && (value ?? 0) < min`, `onChange(min)`; then `setText(null)`.
3. `QuoteFormPage.tsx`:
   - `Num` becomes `<FormField label={label} hint={hint}>{(p) => <DecimalInput {...p} value min whole onChange />}</FormField>` with props `label`, `value`, `onChange: (n: number | null) => void`, `hint?: string`, `min?`, `whole?`. Drop `step` and `nullable`, also where it is used: the callers already write `n ?? 0`, and **Price per kg** takes `n`.
   - **Prints**: `whole min={1}`, `onChange={(n) => set({ quantity: n ?? 0 })}` (the maths already count 0 as 1).
   - The two price inputs in the quote lines and the **Labor (total)** input become `DecimalInput` with the same `aria-label`; `value` is a number, no `String(...)`. `setPrice(key, calc, n: number | null)` and `setLabor(n: number | null)`: `const v = n ?? 0`; equal to the calculated price (`toMinor(v) === calc`) removes the override, else `v` is stored. So an emptied price is 0, and the row's reset button brings the calculated one back. Update the comment above `setName`: a name left empty keeps the default, a price left empty is 0.
4. `apps/web/src/components/DiscountFields.tsx`: the value input becomes `<DecimalInput {...p} max={d.type === "percent" ? 100 : undefined} value={shown(d)} onChange={(n) => set(withShown(d.type, n ?? 0))} />`. The client form uses this component too, and gets the same fields.
5. `docs/dev/builder.md`, "Where to copy from", after "Numbers, money, dates": a row "A number field in a quote or a discount" → `apps/web/src/components/DecimalInput.tsx`, "Can be emptied, takes a comma or a period. Inside `FormField`: `{(p) => <DecimalInput {...p} … />}`. Other pages still use `type=\"number\"`."
**i18n:** none
**Tests:** `apps/web/src/lib/format.test.ts`: `decimalText(12.5)` "12,5", `decimalText(1234)` "1234"; `typedDecimal` of "12.5", "12,", ",5", "" kept with commas, of "1,2,3", "a", "-1", "1.234,56" null; `parseDecimal("0,5")` 0.5, `(",5")` 0.5, `("")` and `(",")` null · e2e `e2e/quotes.e2e.ts`, a new test "quotes: number fields can be emptied, and take a comma or a period" on `/quotes/new`: **Labor rate per hour**: `press("Control+A")`, `press("Backspace")` → `""`, `pressSequentially("12.5")` → `12,5`; **Labor (hours per print)** typed `0,5` → the **Price** card says `Labor€6.25`; cleared and left → `0` and `Labor€0.00`; a letter typed changes nothing; **Prints** cleared and left → `1`; **Price per kg** cleared and left → `""`; **Labor (total)** cleared → the card says `Labor€0.00`, and its reset button brings the calculated value back · existing checks that show a decimal change to a comma: `e2e/quotes.e2e.ts` line 400 (`7,5`), `e2e/clients.e2e.ts` lines 57-58 (`12,5`, `2,3`)
**Docs:** `wiki/Quotes.md`: "Limits and tips", one bullet ("Number fields take a comma or a period and show a comma. An empty one counts as `0`; **Prints** goes back to `1`, and an empty **Price per kg** is an unknown price."); "Quote lines", first bullet ("A field left as it is keeps the calculated value, and so does an emptied name; an emptied price is `0`. …") · `wiki/Clients.md` "Default discount": "The value takes a comma or a period." · `docs/dev/builder.md`: item 5 · screenshots: no (Step 20b takes the quote form's)
**Checks:** `pnpm check:changed --step 19 --e2e e2e/quotes.e2e.ts e2e/clients.e2e.ts e2e/quote-slicing.e2e.ts`
**Done when:** every number field of the quote page, the discounts included, can be emptied with Backspace and typed anew; a period turns into a comma as it is typed and the price follows; the lifetime hours fields work as before; a quote saved with `12,5` opens with `12,5` and the same total
**Commit:** `feat(quotes): number fields can be emptied, and take a comma or a period`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the wiki line under "Charge your own price for a line" still said an emptied price field brings the calculated price back

### Step 20 - Project labor on a quote: hours and a rate for the whole quote, added to the labor per print (maths and document)
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** none
**Why:** labor is per print only, so work done once (design, setup) is multiplied by the prints. This step adds it to the core maths and the quote document; Step 20b adds the fields, Step 20c the import and export.
**Read first:** `packages/core/src/schemas/cost.ts` lines 52-68 and 184-225 · `packages/core/src/services/cost.ts` lines 218-235 and 305-380 (`computeQuote`) · `packages/core/src/services/quoteDocument.ts` lines 104-250 (`baseLines`, `QuoteDocumentLinesInput`) and 440-458 (`quoteDocumentTotals`) · `apps/server/src/lib/quoteDocument.ts` lines 290-340 · `packages/core/src/services/cost.test.ts` lines 262-300 and 490-560 · `packages/core/src/services/quoteDocument.test.ts` lines 14-60 and 85-140
**Copy from:** the same files' labor per print (`laborHours`, `laborRatePerHour`, `o.labor`)
**Scope:** quotes saved before have none of the new fields and must give exactly the same results. No migration: the form and the breakdown are JSON.
1. `packages/core/src/schemas/cost.ts`: `quoteSettingsSchema` gets `projectLaborHours: z.number().nonnegative().optional()` and `projectLaborRatePerHour: z.number().int().nonnegative().optional()` (JSDoc: labor for the whole quote, not multiplied by the prints; minor units per hour; absent: none). `quoteBreakdownSchema` gets `projectLabor: minor.optional()` after `laborTotal` ("Labor for the whole quote, once; absent: none. Part of `laborTotal` when that is there, and never in `labor` or `unitPrice`"). Update the JSDoc of `laborTotal`: absent is `labor` × `quantity` + `projectLabor` (`laborTotalOf`).
2. `packages/core/src/services/cost.ts`:
   - New, before `computeQuote`: `export const laborTotalOf = (q: Pick<QuoteBreakdown, "labor" | "quantity" | "laborTotal" | "projectLabor">) => q.laborTotal ?? q.labor * q.quantity + (q.projectLabor ?? 0);` with a JSDoc ("The labour line's total for the whole quote").
   - In `computeQuote`: `const projectLabor = overrides?.labor != null ? 0 : Math.round((s.projectLaborHours ?? 0) * (s.projectLaborRatePerHour ?? 0));` and `laborTotal = overrides?.labor != null ? overrides.labor : labor * s.quantity + projectLabor`. `unitPrice`, `subtotal`, the margin, the markup and the production price stay as they are. The labour target already uses `laborTotal`, so its discount and tax follow. Return `...(projectLabor && { projectLabor })` before the `lines` spread. Extend the JSDoc and the one of `QuotePriceOverrides.labor` (a typed total replaces both kinds of labor).
3. `packages/core/src/services/quoteDocument.ts`:
   - `QuoteDocumentLinesInput` gets `projectLabor?: { hours: number; ratePerHour: number }` (`labor` is per print).
   - One function `laborLine(q, o, named): Base[]` replaces the two `if (… > 0) { … lines.push({ kind: "labor" …}) }` blocks of `baseLines`; the document keeps **one** labor line with everything added together. `amount = laborTotalOf(q)`; none when it is 0 or less. Collect the hours behind it: for `q.labor > 0`, `o.labor` with its hours × `q.quantity`, when `l.hours > 0 && Math.round(l.hours * l.ratePerHour) === q.labor`; for `q.projectLabor`, `o.projectLabor` with its hours, when they give `q.projectLabor` the same way. The line is in hours (`hours: true`, `quantity` the hours added, `unitPrice` the rate) only when the two amounts add up to `amount` (a typed total doesn't), each amount above 0 has its hours, and all the rates are the same. Otherwise it is flat: without `q.lines` and without `projectLabor`, `quantity: q.quantity`, `unitPrice: q.labor` as today; else `quantity: 1`, `unitPrice: amount`. `target`, `key`, `named`, `unitCost: null` and `calculated: false` stay.
   - `quoteDocumentTotals`: the subtotal is the lines' sum + `laborTotalOf(q)` with `q.lines`, else `q.unitPrice * q.quantity + (q.projectLabor ?? 0)`.
   - Update the JSDoc of `quoteDocumentLines` ("Then labor…").
4. `apps/server/src/lib/quoteDocument.ts`, `quoteDocumentModel`: read `q.form.projectLaborHours` and `q.form.projectLaborRate` with `num(...)` as `laborHours` and `laborRate` are, and pass `projectLabor: { hours, ratePerHour: toMinor(rate) }` when both are there.
**i18n:** none
**Tests:** `packages/core/src/services/cost.test.ts`: 0.5 h × 10.00 per print and 2 h × 15.00 for the project over 3 prints: `labor` 500, `projectLabor` 3000, `unitPrice` without it, total = `unitPrice` × 3 + 3000; project labor alone; a discount and a tax on labour count it, those on production don't; with a manual line `laborTotal` holds both; a typed labor total replaces both (`projectLabor` absent); without the new settings the result equals today's (`toEqual`, no new key) and `quoteBreakdownSchema.parse(q)` equals `q` · `packages/core/src/services/quoteDocument.test.ts`: same rate → one line of 3.5 h at the rate; different rates → Qty 1 at the total; project labor alone → its hours; the lines add up to the totals' subtotal with and without overrides · `apps/server/src/quoteDocument.test.ts`: a quote whose form has project labor gives its document line
**Docs:** `docs/adr/0025-accounting-taxes-documents.md`: a section "Labor for the whole quote (6.6.0 Step 20)" after "Added lines with a kind…": the two form fields, `projectLabor`, the one labor line and when it shows hours · `docs/architecture.md`, "The quote document": one sentence on the labor line · wiki: none (no screen changes until Step 20b) · screenshots: no
**Checks:** `pnpm check:changed --step 20 --e2e e2e/quotes.e2e.ts`
**Done when:** `computeQuote` adds the project labor once, whatever the prints; discounts and taxes on labor count it; the document shows one labor line with both added together; every existing test passes unchanged
**Commit:** `feat(quotes): labor for the whole quote in the price and the document`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · formatting that failed lint; tests for project labor with typed prices and a typed labor total on the document; a stale JSDoc line; a builder.md line

### Step 20b - Project labor on a quote: the hours and rate fields, and its row on the Price card
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 19, Step 20
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`: `type Form`, `pricingOf`, `initial`, `Num`, the `settings` object, `laborCalc`, and the **Pricing** card (`c-price`) · `apps/web/src/components/CostBreakdown.tsx`, `QuoteBreakdownView` · `packages/core/src/services/cost.ts`, `laborTotalOf` (Step 20) · `e2e/quotes.e2e.ts` lines 124-192 and 324-360
**Copy from:** `QuoteFormPage.tsx`, the fields **Labor (hours per print)** and **Labor rate per hour**
**Scope:** after Step 19, `Num` is a `FormField` with a `DecimalInput` and takes `hint`; after Step 20, `quoteSettingsSchema` has `projectLaborHours` and `projectLaborRatePerHour`, and the breakdown `projectLabor`.
1. `apps/web/src/pages/quotes/QuoteFormPage.tsx`:
   - `Form`: `projectLaborHours: number; projectLaborRate: number;` after `laborRate` ("For the whole quote, once (6.6.0 Step 20b)"); both in `pricingOf`; in `initial`, hours `0` and the rate `ctx.quoteDefaults.laborRatePerHour / 100`. `restore` needs no change: an older quote takes these defaults.
   - `settings`: `projectLaborHours: f.projectLaborHours`, `projectLaborRatePerHour: toMinor(f.projectLaborRate)`.
   - `laborCalc`: add `Math.round(f.projectLaborHours * toMinor(f.projectLaborRate))`, so **Labor (total)** holds both.
   - The **Pricing** card: the two new `Num` fields right after **Labor rate per hour**, so the grid has one row per kind of labor; the hours field with the hint.
2. `apps/web/src/components/CostBreakdown.tsx`, `QuoteBreakdownView`: `laborTotal = laborTotalOf(quote)` (import it from core); `const projectLabor = quote.projectLabor ?? 0;`; the price without `lines` is `quote.unitPrice * quantity + projectLabor`. Without `lines`: a row `t("costs:quote.projectLabor")` right after **Price per print**, only when `projectLabor` isn't 0; **Price per print** is strong only when there is no project labor either; where the total row shows with `quantity > 1`, it also shows with project labor. With `lines`, the one labor row already has both.
**i18n:** `costs:form.projectLaborHours` "Project labor (hours)" · `costs:form.projectLaborHoursHint` "Work done once for the whole quote, such as design or setup. The number of prints doesn't multiply it. It is added to the labor per print." · `costs:form.projectLaborRate` "Project labor rate (per hour)" · `costs:quote.projectLabor` "Project labor"
**Tests:** e2e `e2e/quotes.e2e.ts`, a new test "quotes: labor for the whole quote is added to the labor per print": markup and margin 0; **Grams** 100, **Price per kg** 20, **Labor (hours per print)** 1, **Labor rate per hour** 10, **Prints** 2, **Project labor (hours)** 1.5, **Project labor rate (per hour)** 20: the **Price** card says `Price per print€12.00`, `Project labor€30.00`, `Total for 2 prints€54.00`, and **Labor (total)** is `50`; with **Prints** 1 the total row still shows (`Total for 1 print€42.00`); back to 2 prints, save, reopen from the list: the fields, the card and the list's total are the same; **Generate document** downloads. The existing tests pass unchanged (the new labels don't match `Labor rate per hour`)
**Docs:** `wiki/Quotes.md`: "Pricing" (two rows after **Labor rate per hour**), **Discount on labor** and **Tax on labor** (the project labor counts too), "Price" (the **Project labor** row, and that the totals include it), the document's "Lines" row and the paragraph on the labor line (one line with both added: hours × rate when both have the same rate, else Qty `1` with the total), "Worked example" (one sentence: 2 project hours at `12.00` add 24.00 once, 47.31 in all) · `wiki/Quotes-Settings.md` **Labor rate per hour**: both labor rates of a new quote start with it · README: none · screenshots: yes, `quote-new.png` and `quote.png` (the Pricing card)
**Checks:** `pnpm check:changed --step 20b --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/clients.e2e.ts e2e/responsive.e2e.ts`
**Done when:** the Pricing card has a line for the labor per print and one for the project, each with hours and a rate; the price counts the second once, whatever the prints, and the PDF shows them added together; an older quote opens with its saved price, 0 project hours, and isn't marked as changed
**Commit:** `feat(quotes): labor hours and rate for the whole project`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 20c - Project labor in the quotes import and export
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 20, Step 20b
**Why:** without these columns an exported quote loses its project labor when the file is imported.
**Read first:** `packages/core/src/schemas/import.ts` lines 368-405 (`quotes` columns) · `apps/server/src/import/commerce.ts` lines 232-320 (`typedPrint` to `targets`) and 335-360 (`create`) · `apps/web/src/locales/en/import.json` lines 284-300 · `apps/server/src/importExport.test.ts` lines 269-315
**Copy from:** the same files' `laborHours` and `laborRate`
**Scope:**
1. `packages/core/src/schemas/import.ts`: after `laborRate`, `{ key: "projectLaborHours", type: "number", label: "import:quotes.columns.projectLaborHours" }` and `{ key: "projectLaborRate", type: "money", label: "import:quotes.columns.projectLaborRate" }`.
2. `apps/server/src/import/commerce.ts`: `settingsOf` gives `projectLaborHours: num(v.projectLaborHours) ?? 0` and `projectLaborRatePerHour: num(v.projectLaborRate) ?? minor(prefs.laborRatePerHour)`; `formOf` gives `projectLaborHours: s.projectLaborHours ?? 0` and `projectLaborRate: (s.projectLaborRatePerHour ?? 0) / 100`; `targets` writes both columns as it writes `laborHours` and `laborRate` (empty for an older quote).
**i18n:** `import:quotes.columns.projectLaborHours` "Project labor hours" · `import:quotes.columns.projectLaborRate` "Project labor rate per hour" · `laborHours` keeps its label "Labor hours": files exported before have it as their header
**Tests:** `apps/server/src/importExport.test.ts`: a quotes file with `projectLaborHours` 1.5 and `projectLaborRate` 20 over 2 prints: `quote.projectLabor` 3000, in the total once, and `form.projectLaborHours` 1.5, `form.projectLaborRate` 20; its own export imported again gives a quote with the same total; the existing file without the columns gives the same totals as before.
**Docs:** `wiki/Import-and-Export.md`, the **Quotes** row: "**Project labor hours** and **Project labor rate per hour** are the labor for the whole quote, counted once." · screenshots: no
**Checks:** `pnpm check:changed --step 20c --e2e e2e/import-orders.e2e.ts`
**Done when:** a quotes export has the two columns, and importing the file gives quotes with the same project labor and total; files without the columns import as before
**Commit:** `feat(import): project labor in the quotes import and export`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 21 - Project page: with no prints yet, "Production cost of one print" takes the full width
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** the two cost cards share a two-column row. Without prints, **Cost of printed copies** isn't there and half the row stays blank.
**Read first:** `apps/web/src/pages/projects/ProjectDetailPage.tsx` lines 341-353 (`PrintedCost`, null without prints) and 445-512 (the two places the cards go) · `e2e/project-gallery.e2e.ts` lines 1-32 (a project with images) · `e2e/project-slicing.e2e.ts` lines 96-150 (a project whose estimate shows)
**Copy from:** nothing: one Tailwind variant each (`*:` is every child, `only:` an only child)
**Scope:** only the classes below; the cards don't change.
1. `ProjectDetailPage.tsx`, the cards' row under the plates (with a gallery): `className="mt-6 grid items-start gap-6 lg:grid-cols-2 *:only:lg:col-span-2"`, with the comment `// One card (no prints yet, or no estimate) takes the whole row.`
2. The same file, the cards' column at the top (without a gallery): add `only:lg:col-span-2`, so it takes the whole row when there is no preview beside it. With a 3D preview the cards stay next to it, as now: there is no blank space there.
**i18n:** none
**Tests:** e2e `e2e/project-gallery.e2e.ts`, a new test "project detail: the production cost card takes the full width until there are prints" at 1440 × 900: a project folder with `front.png` and a copy of `packages/3mf/fixtures/multi_color.3mf`, added with `addRoots` and a scan as the first test does; give it a gallery with the image through the API (`PATCH /api/projects/:id` with `{ gallery: { folders: [], images: ["front.png"] } }`); on its page, the card around the heading **Production cost of one print** (`heading.locator("..")`) is as wide as the row (`locator("../..")` of the heading, within 2 px). Then `POST /api/prints` with `projectId` as `e2e/project-empty-cards.e2e.ts` does, reload: **Cost of printed copies** shows, and the first card is less than 60 % of the row
**Docs:** `wiki/Projects.md` "Cost cards": "Until the project has prints, **Production cost of one print** takes the full width." · screenshots: no (the demo project has prints; if `project.png` changes, commit it)
**Checks:** `pnpm check:changed --step 21 --e2e e2e/project-gallery.e2e.ts e2e/project-empty-cards.e2e.ts e2e/project-slicing.e2e.ts`
**Done when:** a project with a gallery and no prints shows **Production cost of one print** over the whole row on a desktop; with prints the two cards share the row as before; on a phone nothing changes
**Commit:** `fix(projects): the production cost card takes the full width until there are prints`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 22 - Template editor: a variable as a link's address shows its value and links to it
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** with no text selected, **Link** puts its address in as plain text. For `{{company.website}}` that text is never filled, so the email says `{{company.website}}`. The link is lost too when the website is saved without `https://` (`www.example.com`, the example the settings give): the filled address isn't a safe link, so it is dropped. Documents use the same editor and the same code, and get the same fix.
**Read first:** `apps/web/src/components/richText/RichTextEditor.tsx` lines 52-75 (props, `items`), 205-215 and 296-375 (`LinkForm`) · `packages/core/src/services/richTextFill.ts` lines 1-90 · `packages/core/src/schemas/richText.ts` lines 1-100 · `packages/core/src/services/emailRender.ts` lines 98-110 (the button) and 466-500 (`bare`, `inlinesText`) · `packages/core/src/schemas/documentTemplates.test.ts` lines 370-425 · `apps/web/src/components/richText/RichTextEditor.test.tsx` lines 1-75 and 148-160
**Copy from:** `richTextFill.ts`, `fillMarks` (a regular expression over `{{name}}`) · `RichTextEditor.test.tsx`, `mount`
**Scope:**
1. `packages/core/src/schemas/richText.ts`, two exported functions after `richInlineSchema`:
   - `splitVariables(node: z.infer<typeof richTextNodeSchema>): RichInline[]`: the text cut at each `/\{\{\s*([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)\s*\}\}/g`, each match a `{ type: "variable", attrs: { name } }`, the rest text nodes (none empty), every piece with the node's `marks` when it has them. No match: `[node]`. A name without a dot (`{{nope}}`) stays text, as today.
   - `linkHref(address: string): string | null`, for a filled address: trimmed; as it is when `SAFE_LINK` fits; `mailto:` before an email (`/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/`); `https://` before a bare web address (`/^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?([/?#]\S*)?$/u`); else null (`javascript:…`, `data:…`, empty).
2. `packages/core/src/services/richTextFill.ts`: `fillMarks` uses `const safe = linkHref(href)` and keeps the mark with that address, or drops it on null. `fillInlines` first turns its text nodes into `splitVariables(n)`, before `linesOf`, so a template already saved with the plain text works without editing it. Values are filled after the split and never split again: a client called `{{company.vat}}` stays text. Say so in the file's JSDoc.
3. `packages/core/src/services/emailRender.ts`: a button's filled address goes through `linkHref` too (null: the button is left out, as now). In `inlinesText`, a label equal to the address without `https://` isn't written twice: add `shown !== href.replace(/^https:\/\//i, "")` to the condition.
4. `apps/web/src/components/richText/RichTextEditor.tsx`, `LinkForm`: takes `variables={items}`.
   - Nothing selected: `insertContent(splitVariables({ type: "text", text: value, marks: [{ type: "link", attrs: { href: value } }] }))`, so a variable goes in as its chip, linked.
   - On submit, a `{{name}}` in the address that `variables` doesn't have is an error (`editor:link.unknown`, with the name in braces) and nothing is inserted. `error` becomes `string | null`, the text to show.
   - With no variables (the **Send quote** window, where the texts are already filled) the hint is `editor:link.hintPlain`.
**i18n:** `editor:link.hintPlain` "A web address (https://), an email (mailto:) or a phone number (tel:)." · `editor:link.unknown` "This text has no variable {{name}}." (called with `name: "{{company.web}}"`, as `editor:link.hint` gets its example)
**Tests:** `packages/core/src/schemas/richText.test.ts`: `splitVariables` (a variable alone, text around it, two, spaces in the braces, marks kept, `{{nope}}` unchanged) and `linkHref` (`https://a.io`, `www.a.io`, `a.io/x?y=1`, `info@a.io`, ` https://a.io `; null for `javascript:alert(1)`, `data:x`, `a b.io`, `""`) · `packages/core/src/schemas/documentTemplates.test.ts`, `fillRichText`: a text node `{{company.website}}` linked to `{{company.website}}` gives the site's text and link, with `https://acme.io` and with `www.acme.io` (text `www.acme.io`, link `https://www.acme.io`); a value that holds `{{company.vat}}` stays as written · `packages/core/src/services/emailRender.test.ts`: the same in the HTML and the plain text, and a button to `{{company.website}}` with `www.acme.test` · `RichTextEditor.test.tsx`: Link with an empty selection and `{{company.website}}` hands out a `variable` node with the link mark; `{{company.web}}` shows the error and hands out nothing · e2e `e2e/emails.e2e.ts`, a new test "emails: a link to the company's website shows the address and opens it": `PATCH /api/preferences` with `companyWebsite: "www.acme.test"`; open the Alert template, `selectSection(page, 0)`, click at the end of the text, the toolbar's **Link** button, **Link address** `{{company.website}}`, **Apply**; the text has one more `[data-variable]` chip; the preview frame has a link named `www.acme.test` with `href` `https://www.acme.test` and no `{{company.website}}`; save, reload, the same
**Docs:** `wiki/Documents.md` "Writing text", a new paragraph: **Link** takes a web address, an email (`mailto:`), a phone (`tel:`) or a variable; with text selected, that text becomes the link; with none, the address goes in as its own text, a variable as its chip, filled when the document is made; an address from a variable without `https://` (`www.example.com`) gets it, and an email gets `mailto:` · `wiki/Emails.md`: the **Button** row (the same for an address from a variable) and, above the variables table, a link to "Writing text" for links · `docs/adr/0026-templates-built-from-sections.md`: amend the link rule ("*6.6.0 Step 22:* …") and that a typed `{{name}}` in a text node is filled · screenshots: no
**Checks:** `pnpm check:changed --step 22 --e2e e2e/emails.e2e.ts e2e/document-templates.e2e.ts e2e/quotes.e2e.ts`
**Done when:** adding `{{company.website}}` with **Link** shows a chip in the editor, and the preview and the sent email show the website's address as a working link, with or without `https://` in the settings; a template already saved with the plain `{{company.website}}` text sends right without being edited; an unsafe address is still dropped
**Commit:** `fix(templates): a variable as a link's address is filled and linked`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.5
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.5`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.5` are pushed; the workflow is green; the pre-release is published.

## Release

### Release 6.6.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.6.0`: CHANGELOG (only what changed since the last 6.6.0 pre-release, on top of its entry), version `6.6.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.6.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
