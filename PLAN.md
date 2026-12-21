# 3D Maker Suite - Plan 6.6.0 (open plan)

Only the plan in progress lives here. Earlier plans (4.1.0 to 6.5.0) were removed on 2026-12-16: `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R15).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| Release 6.6.0 | Docs, push & stable release | ✅ verified | Claude · Haiku | Low | none | - |
| Release 6.6.0-alpha.8 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 34 | Quote: a project's file cards in the same accent color as an uploaded file's card | ✅ verified | Qwen | low | Sonnet | Medium |
| 33 | Quote: Add project, Select a 3MF file and Upload file as primary buttons when they are the next thing to press | ✅ verified | Qwen | low | Sonnet | Medium |
| 32 | Quote: project and file cards in two shades of the accent color, with (PROJECT) or (FILE) before the name | ✅ verified | Qwen | high | Sonnet | Medium |
| 31 | Every folding card: the name on its own full-width line when the card is narrow (Integrations, Sources, project, file and plate cards) | ✅ verified | Qwen | high | Opus | High |
| 30 | Print setup: no "Files" folding section; the file cards stand under Defaults | ✅ verified | Qwen | high | Sonnet | Medium |
| 29 | Template editor: a `mailto:` or `tel:` link from a variable shows only the email or the phone number | ✅ verified | Qwen | high | Sonnet | Medium |
| Release 6.6.0-alpha.7 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 28d | Ask to send the order's email when it is made from a quote, and when its status changes | ✅ verified | Qwen | high | Sonnet | Medium |
| 28c | Order page: a button to send each status's email, and the order's sent emails | ✅ verified | Qwen | high | Sonnet | Medium |
| 28b | Sending an order's email: the API | ✅ verified | Qwen | high | Opus | High |
| 28 | Email templates for orders, one for each order status | ✅ verified | Qwen | high | Sonnet | Medium |
| Release 6.6.0-alpha.6 | - | ✅ verified | Claude · Haiku | Low | none | - |
| 27e | Quote page: the table of the emails sent for the quote | ✅ verified | Qwen | high | Sonnet | Medium |
| 27d | An email's page: what was sent, its attachments, and sending it again | ✅ verified | Qwen | high | Sonnet | Medium |
| 27c | Settings → Emails: the email history table, its statistics and the cleaning actions | ✅ verified | Qwen | high | Opus | High |
| 27b | Sent emails: the API to list, open, count, clean and resend them | ✅ verified | Claude · Sonnet | High | Opus | High |
| 27 | Every email sent is stored, with its attachments | ✅ verified | Claude · Opus | Medium | Opus | High |
| 26e | Quote page: the Quote document section, with Generate, Send and Download in one line and the document shown | ✅ verified | Qwen | high | Sonnet | Medium |
| 26d | Quote page, Overview: the quote lines with their type, and calculated lines can be removed and restored | ✅ verified | Qwen | high | Sonnet | Medium |
| 26c | Quote page, Print by hand: pick a spool or write the material, in rows of three | ✅ verified | Qwen | high | Sonnet | Medium |
| 26b | Quote page, Print Setup: Project, Upload file, Files and plates and Print by hand as folding sections | ✅ verified | Qwen | high | Sonnet | Medium |
| 26 | Quote page: the new order and layout of its sections, top to bottom | ✅ verified | Qwen | high | Opus | High |
| 25b | Quote: a number of prints per project, per file and for the print by hand; a line per file; print by hand always there | ✅ verified | Qwen | xhigh | Opus | High |
| 25 | Quote maths: each project, file and print by hand counts its own number of times, and a line can be removed (price and document) | ✅ verified | Qwen | xhigh | Opus | High |
| 24b | Print setup: a quantity field on each file and each plate | ✅ verified | Qwen | high | Sonnet | Medium |
| 24 | Print setup: how many times each file and each plate is printed (stored, and counted in every cost) | ✅ verified | Qwen | high | Opus | High |
| 23 | Filament table: the Filament column sorts by name, not by number | ✅ verified | Qwen | high | Sonnet | Medium |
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

### Step 23 - Filament table: the Filament column sorts by name, not by number
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** the column sorts by the spool's number, because the name starts with it; people look for a filament by its name. Its filter must keep finding a spool by number too.
**Read first:** `apps/server/src/lib/catalog.ts` lines 262-272 (`filamentName`, `spoolName`) · `apps/server/src/routes/filament.ts` lines 166-204 (the `/spools` list) · `apps/server/src/app.test.ts` lines 166-195 (the spools list test)
**Copy from:** `apps/server/src/lib/catalog.ts`, `spoolName` (the new expression is the same text without the number)
**Scope:**
1. `apps/server/src/lib/catalog.ts`: new `export const spoolLabel` = the part of `spoolName` after the dash (`filamentName(spoolBrand, spoolMaterial, spools.name) || ' ' || coalesce(nullif(colorName, ''), colorHex)`), with a JSDoc ("A spool's name without its number: "Bambu Lab PLA Matte Scarlet Red"; the Filament column sorts by it"). `spoolName` becomes `printf('%03d', number) || '-' || ${spoolLabel}`; its result must not change.
2. `apps/server/src/routes/filament.ts`, the `/spools` list: `sort.filament` is `` sql`${spoolLabel} COLLATE NOCASE` `` instead of `spools.number`, with the comment "By the name as shown, without its number; two spools of the same name stay in the order they were added". The `filament` **filter** keeps `spoolName`, so typing `012` still finds spool 12. `defaultSort` stays.
**i18n:** none
**Tests:** `apps/server/src/app.test.ts`, the spools list test: spools whose numbers and names are in opposite orders (and one starting with a lowercase letter) come by name with `sort=filament` and reversed with `sort=-filament`; `?filament=002` still returns the spool with number 2. Adjust the existing `sort=-filament` expectation only if its two spools now come in another order, and say so in the Handoff.
**Docs:** `wiki/Filament.md` "Columns": **Filament** sorts by the name, without the number in front; its filter finds both, for example `012` or `red` · screenshots: no
**Checks:** `pnpm check:changed --step 23`
**Done when:** pressing the **Filament** header orders the spools by brand, filament and color, whatever their numbers; typing a number or a name in its filter finds the spool
**Commit:** `fix(filament): the Filament column sorts by name`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 24 - Print setup: how many times each file and each plate is printed (stored, and counted in every cost)
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** none
**Why:** a project of 30 items on 3 equal plates needs the same plate three times in the 3MF. A plate, and a file, get a number of prints instead. This step stores it and counts it; Step 24b adds the fields.
**Read first:** `packages/core/src/schemas/projectSlicing.ts` lines 34-60 · `packages/db/src/schema.ts`, `projectSlicePlates` · `apps/server/src/routes/projectSlicing.ts`, `read()` and the `PUT` (`stored`) · `apps/server/src/lib/cost.ts`, `projectSetupCosts` · `apps/web/src/lib/cost.ts`, `slicedWith`, `SlicedEstimate`, `estimateSlicedPlates`, `withProjectSlices` · `apps/web/src/lib/cost.test.ts` (the `estimateSlicedPlates` tests) · `apps/server/src/projects.test.ts` (Grep `slicing`)
**Copy from:** the `kept` and `costOptions` columns of `projectSlicePlates` (a column with a default, mapped by hand in `read()`)
**Scope:** the cost of a project is, over its files: file quantity × Σ (plate quantity × the plate's cost). Example: file A printed 2 times, its two plates 3 times each: 2 × (3 × plate 1 + 3 × plate 2). Cost, time, grams and metres all count this way. A plate with no quantity counts once, so every saved project and quote keeps its numbers.
1. `packages/core/src/schemas/projectSlicing.ts`: `plateSetupInputSchema` gets, after `plate`, `quantity` and `fileQuantity`, both `z.number().int().min(1).max(PLATE_QUANTITY_MAX).optional()` with `export const PLATE_QUANTITY_MAX = 999` (JSDoc: how many times the plate is printed; how many times its whole file is, the same number on every plate of the file; left out = 1). New `export const platePrints = (p: { quantity?: number; fileQuantity?: number }) => (p.quantity ?? 1) * (p.fileQuantity ?? 1);` ("How many times a plate is printed in all").
2. `packages/db/src/schema.ts`, `projectSlicePlates`: `quantity: integer().notNull().default(1)` and `fileQuantity: integer().notNull().default(1)` after `plate`, each with a JSDoc line; then `pnpm db:generate`. The migration must only be two `ALTER TABLE … ADD`.
3. `apps/server/src/routes/projectSlicing.ts`: `read()` returns both. In the `PUT`, every plate of one file is stored with the file quantity of that file's first plate in the request (they are one number), and absent values as 1. A changed quantity must **not** drop a plate's slice: check the code that decides it, which compares file, printer, presets and filaments, and leave it without the quantities.
4. `apps/server/src/lib/cost.ts`, `projectSetupCosts`: each row's `total` times `platePrints(r)`.
5. `apps/web/src/lib/cost.ts`:
   - `estimateSlicedPlates`: `const n = platePrints(p)` per sliced plate. Work the plate's cost out once with `computeCost` as today, then count it `n` times: multiply every number of that `CostBreakdown` (a small `timesCost(cost, n)` next to `estimatePlate`), the seconds, the grams per spool, material and color, the total grams, the metres, and `plates` (a plate printed 3 times counts 3). `EstimatedPlate` picks the two fields as optional.
   - `slicedWith` stays without them: changing a quantity never needs a new slice.
   - `withProjectSlices` (Update on a quote): a plate whose project still has it also takes the project plate's `quantity` and `fileQuantity`, also when its slice isn't taken. Extend its JSDoc.
6. `apps/web/src/pages/quotes/QuoteFormPage.tsx`: `fromProject` copies `quantity` and `fileQuantity`; the plates sent to slice (`toSlice`) are sent without them (`({ result: _, quantity: _q, fileQuantity: _f, ...setup }) => setup`), so typing a quantity never asks the slicer again.
7. `apps/web/src/pages/projects/SlicingSetup.tsx`, `stored`: both fields, so a save keeps them.
**i18n:** none
**Tests:** `apps/web/src/lib/cost.test.ts`: the example above gives 2 × (3a + 3b) for cost, seconds, grams, metres and plates, with the same totals by spool and material; without the fields the result is today's (`toEqual`); `withProjectSlices` takes new quantities; `keepResults` keeps a slice when only a quantity changed · `apps/server/src/projects.test.ts`: a `PUT` with quantities reads back the same, two plates of one file get one file quantity, the plate keeps its slice after a change of quantity, 0 and 1000 answer 400, and the projects list's `cost` is multiplied
**Docs:** `docs/architecture.md`, where the print setup's estimate is described: the two quantities and the formula (Grep `projectSetupCosts`, `slice_plates`) · wiki: none (no screen changes until Step 24b; say so in the Handoff) · screenshots: no
**Checks:** `pnpm check:changed --step 24 --e2e e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts`
**Done when:** the API stores and returns both quantities; the projects list, the project page and a quote count them; a project or quote saved before costs the same; changing a quantity never marks a plate as needing slicing
**Commit:** `feat(projects): count a plate or a file several times in the production cost`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · simpler quantity handling in `withProjectSlices`; the list-cost test covers the file quantity; the slicing e2e no longer depends on the scheduler tick

### Step 24b - Print setup: a quantity field on each file and each plate
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 24
**Read first:** `apps/web/src/components/SliceSetup.tsx` lines 84-95 (`sameSetup`), 306-435 (`add`, `setFile`, `setPlate`, `patch`) and 1030-1175 (the file and plate cards) · `apps/web/src/components/FoldHeader.tsx` · `apps/web/src/components/DecimalInput.tsx` · `apps/web/src/pages/projects/ProjectDetailPage.tsx` lines 280-341 (`SlicedEstimate`) · `e2e/project-slicing.e2e.ts` lines 544-620
**Copy from:** `apps/web/src/components/SliceSetup.tsx`, the file card's remove button in `FoldHeader`'s `end` (where the field goes) · `apps/web/src/pages/quotes/QuoteFormPage.tsx`, the **Prints** field (`whole`, `min={1}`)
**Scope:** `SliceSetup` is shared, so the fields show in the project's print setup and in a quote's plates. After Step 24 a plate has `quantity` and `fileQuantity` (absent = 1).
1. New `apps/web/src/components/PrintsInput.tsx`: the small number field every one of these cards uses. Props `label` (accessible name), `value`, `onChange: (n: number) => void`, `disabled`. It is a `<label>` in a row: the visible word `t("projects:slicing.prints")` in `text-sm text-muted`, then a `DecimalInput` with `whole`, `min={1}`, `max={PLATE_QUANTITY_MAX}` and `aria-label={label}` in a `w-16` box. An emptied field keeps the last number until it loses focus, then goes back to 1 (`onChange` never gives less than 1).
2. `apps/web/src/components/SliceSetup.tsx`:
   - `sameSetup` also compares `(a.quantity ?? 1)` and `(a.fileQuantity ?? 1)`.
   - **File card:** `end` holds `PrintsInput` (label `fileQuantityOf`), then the remove button, so the field is on the left of the trash icon. Its value is the `fileQuantity` of the file's first ticked plate, else the last one typed for that file (keep it in a small state map by path, so unticking every plate doesn't lose it), else 1. A change sets `fileQuantity` on every plate of that file in one `onChange`.
   - **Plate card:** `end` holds `PrintsInput` (label `quantityOf`), only while the plate is ticked; a change is `patch(key, { quantity })`.
   - Plates ticked later (`setFile`, `setPlate`, `add`) get the file's current file quantity.
   - **Defaults for all plates** (**Apply**) never changes a quantity. A plate unticked and ticked again in the project's print setup starts at 1, as its other picks start over; in a quote `changePlates` brings it back.
   - The header must stay usable on a phone (375 px): the field may wrap under the title with the trash icon, as `FoldHeader`'s `flex-wrap` does.
3. `apps/web/src/pages/projects/ProjectDetailPage.tsx`, `SlicedEstimate`: no change of layout; the figures follow. `sliced` and `total` keep counting plates, not prints.
**i18n:** `projects:slicing.prints` "Prints" · `projects:slicing.quantityOf` "Number of prints of {{plate}}" · `projects:slicing.fileQuantityOf` "Number of prints of {{file}}"
**Tests:** e2e `e2e/project-slicing.e2e.ts`, a new test "a plate and a file count several times in the production cost": a project with two plates sliced by the mock slicer (as in "slicing a project with the mock slicer"); note the project page's print time; on the edit page set one plate to 3 and the file to 2, **Save**; the project page shows 2 × (3a + b), no plate needs slicing, and the edit page opens with 3 and 2; an emptied field goes back to 1 on blur; at 375 px the field and the trash icon are both inside the screen. The existing tests pass unchanged
**Docs:** `wiki/Projects.md` "Plates" (the **Prints** field of a file and of a plate, with the worked example: file × (plate 1 × 3 + plate 2 × 3)) and "Cost cards" (the figures count it) · `wiki/Quotes.md` "Print setup" (the same fields on a quote's plates) · screenshots: yes, `wiki-print-setup.png` and the quote images (`quote.png`, `quote-new.png`) if their plates show
**Checks:** `pnpm check:changed --step 24b --e2e e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/responsive.e2e.ts`
**Done when:** each file and each ticked plate has a **Prints** field on the right of its header, left of the trash icon when there is one; it saves with the project and with the quote; the costs, the time and the filament follow it at once
**Commit:** `feat(projects): number of prints per file and per plate in the print setup`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the card headers wrap the Prints field under the title on a phone (the failing fold test); a typed 0 no longer reaches the setup; a saved file number survives unticking every plate

### Step 25 - Quote maths: each project, file and print by hand counts its own number of times, and a line can be removed (price and document)
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** none
**Why:** the new quote page (Steps 25b to 26e) gives every project, file and typed-in print its own number of prints, quotes one line per file, and lets a calculated line be removed. This step teaches the core maths and the document to do it; nothing on the screen changes yet.
**Read first:** `packages/core/src/schemas/cost.ts` lines 85-250 · `packages/core/src/services/cost.ts` from `QuotePriceOverrides` to the end · `packages/core/src/services/quoteDocument.ts` lines 100-370 · `apps/server/src/lib/quoteDocument.ts`, `quoteDocumentModel` · `packages/core/src/services/cost.test.ts` (the overrides tests) · `packages/core/src/services/quoteDocument.test.ts` lines 1-140
**Copy from:** the same files: `projectLabor` (Step 20) for an optional field that older quotes don't have; `prices` in `QuotePriceOverrides` for `removed`
**Scope:** a quote saved before, and any quote with no own quantities and nothing removed, must give **exactly** today's result (`toEqual`, no new keys). No migration: all of it is JSON.

How it counts: `unitCost` is still the cost of **one print of the quote**, which is now every part times its own quantity; `quantity` (the **Prints** field) multiplies everything again, as today.
1. `packages/core/src/schemas/cost.ts`:
   - Move `QUOTE_PRODUCTION_LINE_KEY` up next to the other two line keys (it is used earlier now).
   - `quoteBreakdownSchema.production`, each entry: keep `projectId` and `unitCost`, add all optional: `key: z.string()` (the line key when it isn't the project's id: `upload:<id>` for an uploaded file, `QUOTE_PRODUCTION_LINE_KEY` for the print typed in by hand; absent on an entry without a project = `QUOTE_UPLOADS_LINE_KEY`, one line for all files, as quotes before this step), `quantity: z.number().int().positive()` (how many of it one print of the quote takes; absent = 1; `unitCost` already has it), `unitPrice: minor` and `failureMargin: minor` (of **one** copy, written by `computeQuote`, only when some part has a quantity above 1). JSDoc each.
   - `quoteOverridesSchema`: `removed: z.array(z.string()).optional()` ("The calculated lines taken off the quote, by line key, `QUOTE_LABOR_LINE_KEY` included: they cost the client nothing and aren't on the document. Their typed name and price stay for a restore").
   - JSDoc of `quoteLineDetailSchema`: the figures are of one copy of the part.
2. `packages/core/src/services/cost.ts`:
   - Exported helpers, used everywhere a part is named (here, the document, the web): `quotePartKey(p)` = `p.key ?? p.projectId ?? QUOTE_UPLOADS_LINE_KEY`; `quotePartKind(p)` = `"project"` with a project, `"production"` when the key is `QUOTE_PRODUCTION_LINE_KEY`, else `"uploads"`; `quotePieceCost(p)` = `Math.round(p.unitCost / (p.quantity ?? 1))`.
   - `QuotePriceOverrides`: `removed?: string[]`. `hasPriceOverrides` is also true when it isn't empty.
   - `overriddenCost` also leaves out the parts in `removed`. With an empty `production` (an older typed-in print) and `QUOTE_PRODUCTION_LINE_KEY` removed, the cost left is 0.
   - A removed part gets no line, its typed price is ignored, and it carries no margin or markup. `QUOTE_LABOR_LINE_KEY` removed: `labor`, `projectLabor` and `laborTotal` are all 0, whatever was typed.
   - **Own quantities:** when some part has `quantity > 1`, the calculated parts are priced per copy so that every line adds up: `piece = quotePieceCost(p)`, `margin = Math.round(piece * failureMarginPct / 100)`, `markup = Math.round(piece * markupPct / 100)`, `price = piece + margin + markup`. The quote's `failureMargin` and `markup` (per print of the quote) are the sums of `margin × quantity` and `markup × quantity` over the calculated parts; `unitPrice`, `subtotal` and the total follow from them. `computeQuote` returns `production` with `unitPrice: price` and `failureMargin: margin` on **every** part (also overridden and removed ones). In `quoteLinePrices` a calculated line is `unitPrice: price`, `quantity: s.quantity × p.quantity`; an overridden one stays `quantity: 1` at its typed total.
   - With no quantity above 1, the code path and result stay today's, and `unitPrice`/`failureMargin` left on a stored `production` by an earlier pricing are dropped from the returned one.
   - Line `kind` and `key` come from the helpers. The old case of an empty `production` with a cost keeps its one `production` line.
   - Update the JSDoc of `quoteLinePrices` and `computeQuote`.
3. `packages/core/src/services/quoteDocument.ts`:
   - `baseLines` uses the helpers. Without `q.lines`: a part with `unitPrice` is a line at that price, `quantity: q.quantity × (p.quantity ?? 1)`; the others keep today's split. `unitCost` of a line is the cost of one copy (`quotePieceCost`), also in `costOf`.
   - A typed-in print: when it is the quote's only part and the quote has one project, the line stays the project's (kind, key, details), as today. In every other case it is a line of kind `production`.
   - `nameOf` for kind `production`: the typed name (`o.names` by its key), else the quote's one project's name when no part is that project's, else undefined. For kind `uploads`: typed, else the file's name from the new input `uploads?: { key: string; name: string }[]`, else undefined. `quoteLineValues`: a `production` line's description is `l.name ?? words.production`.
   - The margin and markup of a line whose part has `failureMargin`: that, and `unitPrice − cost − failureMargin`, per copy. Only the others share the quote's margin by weight as today.
   - A removed labor line isn't there because its amount is 0.
4. `apps/server/src/lib/quoteDocument.ts`, `quoteDocumentModel`: pass `uploads` from `q.form.uploads` when it is an array of `{ id, name }` strings (`key: QUOTE_UPLOAD_PREFIX + id`); anything else is ignored.
**i18n:** none
**Tests:** `packages/core/src/services/cost.test.ts`: a project of cost 333 twice, a file of cost 100 three times, margin 5 %, markup 30 %, Prints 2: `unitCost` 966, each line's price × quantity adds up to the production price, discounts and taxes on top; the same with a typed price on one part; a removed part, removed labor, everything removed (total 0), removed and then no longer removed = the first result; an old breakdown and one with keys but no quantities `toEqual` today's; a stored `production` with prices fed back in gives the same again · `packages/core/src/services/quoteDocument.test.ts`: the document of the first case (Qty 4 and 6, the lines add up to the subtotal with and without overrides, margin and markup per copy); one line per file with its name; a typed-in print alone with one project, and next to a project with plates; its typed name · `apps/server/src/quoteDocument.test.ts`: a quote with two uploads shows both names
**Docs:** `docs/adr/0025-accounting-taxes-documents.md`: a section "Own quantities and removed lines (6.6.0 Step 25)" with the rule above (one print of the quote, per-copy rounding, when the new fields are written) · `docs/architecture.md`, "The quote document": one sentence · wiki: none (no screen changes until Step 25b) · screenshots: no
**Checks:** `pnpm check:changed --step 25 --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts`
**Done when:** every existing test passes unchanged; parts with a quantity, one line per file, a typed-in print next to other parts, and removed lines price and print with lines that add up to the total exactly
**Commit:** `feat(quotes): own quantities per project, file and typed-in print, and removed lines, in the price and the document`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the document: a typed-in print beside other parts showed the whole quote's cost once a line was overridden, and alone with one project it lost its figures and typed name; two tests added

### Step 25b - Quote: a number of prints per project, per file and for the print by hand; a line per file; print by hand always there
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** Step 24b, Step 25
**Why:** this puts Step 25's maths behind the quote form, still in today's layout. Steps 26 and 26b then move and restyle the sections.
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx` lines 111-275, 300-345, 402-515, 586-815, 876-900 and 980-1080 · `apps/web/src/lib/cost.ts` from `SlicedEstimate` to the end · `apps/web/src/lib/cost.test.ts` lines 170-370 · `packages/core/src/services/cost.ts`, `quotePartKey`, `quotePartKind`, `computeQuote` (Step 25) · `apps/web/src/components/PrintsInput.tsx` (Step 24b) · `e2e/quote-slicing.e2e.ts` lines 70-190
**Copy from:** `QuoteFormPage.tsx`, `PlateGroup`'s remove button in `end` (the field goes on its left) · `apps/web/src/components/SliceSetup.tsx`, the file card's `PrintsInput` (Step 24b)
**Scope:**
1. New `apps/web/src/lib/quoteParts.ts`, pure functions with their own test file; the form's maths moves there:
   - `timesEstimate(e: SlicedEstimate, n)` and `sumEstimates(list)`: every number added or multiplied, spools, materials and colors merged by their key, `meters` null when one is null, `leftOut` the union. Reuse `timesCost` (Step 24).
   - `typedEstimate(...)`: the print typed in by hand as a `SlicedEstimate` (what `typedCost`, `typedGrams` and `typedMeters` do today; `plates: 0`).
   - `quoteParts({ projectIds, uploads, plates, quantities, typed })` gives the parts in the quote's order: each project that has a ticked plate, each uploaded file that has one (key `upload:<id>`, its plates are those with that `file`), then the typed-in print when it holds something (`minutes > 0` or a filament with `grams > 0`), key `QUOTE_PRODUCTION_LINE_KEY`. Each part: `key`, `projectId`, `quantity` (`quantities[key] ?? 1`), `plates`.
   - `estimateParts(parts, typed, ctx, catalog)` returns `{ production, details, estimate }`: `production` entries as Step 25 describes (`key` left out for a project, `quantity` left out when 1, `unitCost` = one copy × quantity); `details` by key, of one copy, with `plates: null` for the typed-in print; `estimate` = all parts × their quantities, for the cost card.
   - `liveOverrides(overrides, uploads)`: a quote saved with one **Uploaded files** line has its typed name and price under `uploads`. Once its price is worked out again: a typed price moves with its name to the first file and the other files go in `removed`, so the total stays what was typed; a typed name without a price moves only when there is one file. The `uploads` key then goes. Anything else comes back unchanged.
   `estimateByProject` and `detailsByProject` in `apps/web/src/lib/cost.ts` go away with their tests moved here. `storedUsage` takes the stored `production` too and multiplies each line's grams by its quantity.
2. `QuoteFormPage.tsx`, `Form`: `quantities?: Record<string, number>` ("How many of each part one print of the quote takes, by line key; absent = 1"), part of `productionOf`. Removing a project or a file drops its entry.
3. `restore`: in older quotes the typed-in print was ignored when there were plates or files. When the saved quote has plates or uploads and its stored `quote.production` has no `QUOTE_PRODUCTION_LINE_KEY` entry, take the typed-in fields (`printerId`, `powerW`, `minutes`, `filaments`, `cost`) from `initial`, so an old value nobody saw never joins the price.
4. `QuoteForm`: drop `byHand`; use the parts for `cost`, `production`, `details`, `usage`, `leftOut`. A stored quote keeps its own as today; one whose stored `production` is empty but has a cost is shown and priced as one typed-in part (`{ projectId: null, key: QUOTE_PRODUCTION_LINE_KEY, unitCost }`), which prices the same. `f.overrides` is read through `stored ? f.overrides : liveOverrides(f.overrides, f.uploads)` everywhere, also in `setOverrides` and the saved `form`.
5. The names (`partName`, `lineRows`, `lineDisplayName`): a file's part is its file name; the typed-in print is the quote's one project's name when that project has no part, else `t("costs:form.byHand")`; `uploads` (a stored older quote) stays **Uploaded files**. The **Quote lines** block lists the typed-in print too, to name and price like the others.
6. The **Print Setup** card: each project's `PlateGroup` gets `PrintsInput` in `end`, left of the remove button; the uploaded files become **one `PlateGroup` per file**, titled with the file's name, with `PrintsInput` and the remove button in `end` (the list of files inside goes); `ByHand` always shows, with a `PrintsInput` at the right end of its heading row (`flex items-center justify-between`). Delete the **byHandHidden** text.
7. `apps/web/src/components/CostBreakdown.tsx`, `ProductionParts`: a part printed several times has its quantity in its label.
**i18n:** `costs:form.quantityOf` "Number of prints of {{name}}" · `costs:form.byHandHint` becomes "No 3MF file? Enter the printer, print time and filament of one print. It is added to the projects and files above." · `costs:project.perProject` becomes "Cost per project and file" · `costs:project.partTimes` "{{name}} × {{count, number}}" · removed: `costs:form.byHandHidden`
**Tests:** `apps/web/src/lib/quoteParts.test.ts`: parts and order; quantities multiply cost, time, grams and metres; project + file + typed-in print add up; a project with no ticked plate gives no part; `liveOverrides` in its four cases · e2e `e2e/quote-slicing.e2e.ts`: in the first test the typed-in fields stay visible with plates picked, each file is its own region by file name instead of "Uploaded files"; new test "a project, a file and a print by hand count their own number of times": a project ×2, a file ×3 and 1 h typed in ×2, each with a known energy cost: the cost card, the **Quote lines** and the **Price** add up, and the saved quote opens the same · e2e `e2e/quotes.e2e.ts`: use `{ exact: true }` on `getByLabel("Prints")`, the region of `Hook.3mf` instead of "Uploaded files", and the overrides test's typed-in line; new test: a quote saved through the API in the old shape (two `uploads` in the form, one `production` entry with `projectId: null`, a typed price under `uploads`) opens with its saved total, and keeps that total after **Update**
**Docs:** `wiki/Quotes.md`: "Print setup" (each project and file has a number of prints; a card per file; the sentence "One print is every ticked plate once…"), "A print typed in by hand" (always there, its own number of prints, added to the rest), "Production cost of one print" (**Cost per project and file**), "Quote lines" and the document's "Lines" row (one line per file; the typed-in print has a line to name and price) · screenshots: yes, `quote.png` and `quote-new.png`
**Checks:** `pnpm check:changed --step 25b --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/route-access.e2e.ts e2e/orders.e2e.ts e2e/archive.e2e.ts`
**Done when:** a quote can hold projects, files and a print typed in by hand together, each with its number of prints; every file is its own line on the quote and its PDF; a quote saved before opens unmarked with its saved price
**Commit:** `feat(quotes): number of prints per project, file and print by hand, and a line per file`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · an older typed-in quote has its line to name and price; an older "Uploaded files" price goes to a file with a ticked plate (the total fell to 0); the typed-in print takes a project's name only when the quote has one project; metres stay unknown once one is; the moved cost test has its dear printer back; tests and a wiki line added

### Step 26 - Quote page: the new order and layout of its sections, top to bottom
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 25b
**Why:** the page is two long columns with the client and the save buttons deep in the right one. The user drew it as full-width sections in the order people work. This step only moves what is there; Steps 26b to 26e then rebuild the Print Setup, the print by hand, the quote lines and the document section.
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`, everything from `const body = {` to the end of `QuoteForm` · `apps/web/src/components/CostBreakdown.tsx`, `MaterialUsage`, `ProductionCost`, `ProductionParts` · `apps/web/src/components/DiscountFields.tsx` · `apps/web/src/pages/quotes/QuoteTaxes.tsx` · `apps/web/src/pages/quotes/QuoteDocument.tsx` · `e2e/quotes.e2e.ts` lines 1-125 and 846-915
**Copy from:** `QuoteFormPage.tsx`, the `panel` section with its `h2` (every section looks like it) · its `FormField`s, moved as they are
**Scope:** in `QuoteFormPage.tsx` the outer two-column grid becomes one column (`grid gap-6`) with these, in this order. On a phone every inner grid is one column.
1. **Notice**, full width, first on the page: the changed-project notice (**Update**, **Keep**), or the **Prices as saved on** line with its **Update**. Both as today.
2. **Client** (new section, `sm:grid-cols-2`): **Client** left, **Client reference** right, then **Valid until** left, **Status** right. **Status** now also shows on a new quote, starting at **Open**; `body` sends it when it isn't what was saved, and on a new quote only when it isn't `open` (the server then still makes a new quote past its date Expired).
3. **Print Setup**: as today, but without the **Prints** field.
4. **Production cost of one print**: shown only when the quote has a part (a project or file with a ticked plate, a print by hand), or a stored cost. The printer line on top, then `lg:grid-cols-2`: **Material usage** and, under it, **Cost per project and file** on the left; **Aggregated cost** on the right. With no material usage, **Aggregated cost** takes the whole width. Don't make the outer `section` a `grid` class: `e2e/quote-slicing.e2e.ts` finds the inner ones as `section.grid`.
5. **Pricing**: first **Prints** (the number for the whole quote, with the new hint), in the left half; then `lg:grid-cols-2`. Left: an `h3` **Labor** with its four fields **one per line**, then an `h3` **Margin and markup** with **Failure margin (%)** and **Markup on production cost (%)**, one per line. Right: an `h3` **Discounts** with the client's note and `DiscountFields` in one column (new prop `stacked` on `DiscountFields`: no `sm:grid-cols-2`; `apps/web/src/pages/clients` keeps two), then the **Taxes** when they show, also one under the other (`QuoteTaxes` becomes a block with an `h3` inside this card: its own `className` panel goes).
6. **Overview** (new section, `lg:grid-cols-3`): the **Quote lines** block in two thirds (`lg:col-span-2`), and in the last third a `section` **Price** (keep `aria-labelledby` so it stays the region named **Price**) with the price table, then the `<form>` with only **Notes** and the save buttons. **Save changes** and **Save as new** stay on one line (`flex gap-2`, no wrap from 375 px up); **Changes saved.** and the error go under them.
7. **Quote document**, full width, its own `panel` section (not inside the Price card any more): the **Document template** field (when there is more than one) with **Edit template** next to it, then today's `QuoteDocument` content. On a new quote the section shows the template field and the line "Save the quote first, then make its document here."
8. `NewClientDialog` stays at the end of the page.
Nothing about what is saved or priced changes, except the status of a new quote.
**i18n:** `costs:form.client` "Client" (section title) · `costs:form.quantityHint` "How many times the whole quote is printed. It multiplies every project, file and print by hand above, each with its own number of prints." · `costs:form.labor` "Labor" · `costs:form.margins` "Margin and markup" · `costs:form.discount` becomes "Discounts" · `costs:form.overview` "Overview" · `costs:document.saveFirst` "Save the quote first, then make its document here." · `costs:saved.statusHint` is kept
**Tests:** e2e `e2e/quotes.e2e.ts`: the existing tests pass with at most changed locators (say which in the Handoff); new test "quotes: the page's sections, top to bottom": on a new quote the regions **Client**, **Print Setup**, **Pricing**, **Overview** and **Quote document** come in that order, no **Production cost of one print** until a gram is typed, then it sits before **Pricing**; a new quote saved with **Status** Accepted opens as Accepted; at 1280 px **Client** and **Client reference** are side by side and the two save buttons are on one line, at 375 px nothing scrolls sideways (`hasHorizontalScroll` in `e2e/helpers.ts`)
**Docs:** `wiki/Quotes.md`: "Quote form" rewritten to the new order, its sections reordered the same way (**keep every heading's text**, other pages link to them; "Save the quote" loses the fields that moved to a new heading "Client", and says what **Status** does on a new quote), "Pricing" (**Prints** here, **Discounts**), "Quote lines", "A saved quote's page" and "The quote document" (where they are now; the template field is in that section), the worked example's places · Grep `wiki/`, `docs/` and README for "on the right" and "Under the save buttons" · screenshots: yes, `quote.png`, `quote-new.png`
**Checks:** `pnpm check:changed --step 26 --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/clients.e2e.ts e2e/route-access.e2e.ts e2e/responsive.e2e.ts e2e/orders.e2e.ts`
**Done when:** the page reads top to bottom: notice, Client, Print Setup, Production cost, Pricing, Overview, Quote document, each full width with the columns above; it works at 375 px; saving, opening, updating and the document work as before
**Commit:** `feat(quotes): the quote page in full-width sections`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the Pricing columns and the Quote lines rows no longer stretch apart, the two save buttons fit on one line at 1024 px, no empty gap above Aggregated cost (the layout test covers the first two); `wiki/Quotes.md` keeps the heading "Discount" and lists only sections in the page's order

### Step 26b - Quote page, Print Setup: Project, Upload file, Files and plates and Print by hand as folding sections
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 24b, Step 25b, Step 26
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`: `ByHand`, `PlateGroup`, `ProjectPlates`, `addProject`, `addFiles`, `removeUpload` and the **Print Setup** section · `apps/web/src/components/SliceSetup.tsx` lines 306-435, 793-835 and 1012-1140 · `apps/web/src/components/Collapsible.tsx` · `apps/web/src/components/PrintsInput.tsx` · `e2e/quote-slicing.e2e.ts` · `e2e/helpers.ts` lines 255-295 (`openSections`, `expandPlates`, `addFile`)
**Copy from:** `QuoteFormPage.tsx`, the **Project** field (pick and add) and the **Add .3mf files** label with its hidden file input · `SliceSetup.tsx`, `add` (how new plates are made)
**Scope:**
1. `apps/web/src/components/Collapsible.tsx`: new prop `as` (heading level, passed to `FoldHeader`, default `"h2"`) and `end` (shown left of the hint, for the print by hand's number of prints).
2. The **Print Setup** section of `QuoteFormPage.tsx` holds four `Collapsible as="h3"`, one under the other (`className=""`):
   - **Project**, open: one row of three columns (`sm:grid-cols-4`, the first `sm:col-span-2`): the picker, label **Select a project**, its empty option shown as `-`; **Nr. of prints** (`DecimalInput`, whole, min 1, starts at 1); the **Add project** button, aligned to the fields' bottom. Adding sets `quantities[id]` when it isn't 1, then empties the picker and puts the number back to 1.
   - **Upload file**, open, hidden for a reader (`mayWrite`): one row of four quarters (`sm:grid-cols-2 lg:grid-cols-4`): **Name** (read-only text; "No file selected to upload" in `text-muted` until one is picked, then the file's name, `wrap-anywhere`); the button **Select a 3MF file** (the `<label>` with the hidden input, `accept=".3mf"`, one file); **Nr. of prints**, starts at 1; the button **Upload file** (`Button` with `busy={upload.isPending}`, disabled until a file is picked). Picking a file uploads nothing; **Upload file** does. Then the file joins the quote with **all its plates ticked**, its number of prints goes in `quantities["upload:<id>"]`, and the row empties. A failed upload keeps the row and shows today's error. A file that is already on the quote (the server gives the same id for the same content) isn't added twice: a `role="status"` line says so.
   - **Files and plates**, open, with today's hint; not shown while the quote has no project and no file. One folding card per project and per file, as Step 25b left them, then the **Slice** button and its status line.
   - **Print by hand**: `ByHand` without its own heading; its `PrintsInput` goes in `end`. Open when the saved quote has one typed in, else closed. Always there.
3. `apps/web/src/components/SliceSetup.tsx`:
   - New prop `single?: boolean` for a card that is one uploaded file: no **Add files** section, no file card and no **Files** section around it; under **Defaults** come **Expand all** and the plates' cards of `files[0]` directly. A user can't add a file to a file. `added` is then always that file.
   - The making of new plates (`add` with `settle`) becomes an exported hook `useNewPlates(defaultPrinterId, projectSlicerId)` returning `(f: SliceSetupFile, plates?: Plate[]) => PlateSetupInput[]`; `SliceSetup` uses it, and the quote uses it to tick every plate of a file just uploaded.
4. In a quote, the uploaded files' `PlateGroup` passes `single`. Its number of prints is the card's own (`quantities`); the file quantity of Step 24 isn't shown there.
**i18n:** `costs:form.project` "Project" (kept, the section) · `costs:form.selectProject` "Select a project" · `costs:form.pickProject` becomes "-" · `costs:form.printsCount` "Nr. of prints" · `costs:form.uploadFile` "Upload file" · `costs:form.fileName` "Name" · `costs:form.noFile` "No file selected to upload" · `costs:form.selectFile` "Select a 3MF file" · `costs:form.alreadyAdded` "{{name}} is already on this quote. Change its number of prints instead." · `costs:form.byHand` becomes "Print by hand" · `costs:form.platesHint` becomes "The projects and files of this quote. Tick the plates one print takes and choose the printer, process preset and filament for each. Each project starts with its own print setup. Plates marked “Needs slicing” get their time and weight when you click Slice." · removed when unused: `costs:form.addFile`, `costs:form.uploading`
**Tests:** e2e `e2e/quote-slicing.e2e.ts`: the tests that add a file use the new row (pick, number, **Upload file**), and no longer its **Add files**; new test "the Print Setup sections: a project and a file with their number of prints": add a project with 2 and a file with 3, both cards show 2 and 3, every plate of the file is ticked, the file's card has no **Add files** and the project's has; the same file again gives the status line and no second card; **Files and plates** goes when both are removed; **Print by hand** stays · e2e `e2e/quotes.e2e.ts` and the others below: `openSections(page, "Print by hand")` before typing grams, the picker's name is **Select a project** · a small helper `uploadQuoteFile(page, name, buffer)` in `e2e/helpers.ts`
**Docs:** `wiki/Quotes.md` "Print setup" (the four sections, their fields and what each button does; a file's card has no **Add files**) and "A print typed in by hand" (the section is **Print by hand**; keep the heading's text), "Price a file you only have on your computer", "Price a project", "Price several projects together", "Price a print with no file", "Problems and fixes" (the upload's messages) · screenshots: yes, `quote.png`, `quote-new.png`
**Checks:** `pnpm check:changed --step 26b --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/project-slicing.e2e.ts e2e/route-access.e2e.ts e2e/clients.e2e.ts e2e/responsive.e2e.ts e2e/orders.e2e.ts`
**Done when:** the Print Setup has the four folding sections with the columns above; a project and a file are added with their number of prints; a file's plates are ticked at once and its card has no **Add files**; print by hand is always available
**Commit:** `feat(quotes): folding sections in the quote's print setup`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the upload test helper waits for each upload to end (it raced); **Select a 3MF file** wraps instead of being cut off at 1024 px; picking another file clears the last upload error. `project-slicing.e2e.ts` at 412 px, failing for the builder, passes now

### Step 26c - Quote page, Print by hand: pick a spool or write the material, in rows of three
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 25b, Step 26b
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`: `Row`, `emptyRow`, `ByHand`, `Num` · `apps/web/src/lib/quoteParts.ts`, `typedEstimate` (Step 25b) and its test · `apps/web/src/components/SliceSetup.tsx`, Grep `spoolOption` and `usableSpools` (the spool options with their color) · `apps/web/src/components/Combobox.tsx` lines 36-110 and 210-225 (`free`) · `apps/web/src/lib/cost.ts`, `materialPrice` and how `estimateSlicedPlates` prices a spool
**Copy from:** `SliceSetup.tsx`, the plate's **Spool** field (its options) · Grep `free` in `apps/web/src/pages` for a `Combobox` that also takes a typed name
**Scope:**
1. `QuoteFormPage.tsx`, `ByHand`:
   - First row, three columns (`sm:grid-cols-3`): **Printer** left, **Power draw (W)** center, **Print time (minutes)** right. Then the printer's **Production cost** options as today.
   - An `h4` **Filament**, then one line per filament with three columns and the remove button (`sm:grid-cols-[minmax(0,1fr)_7rem_8rem_auto]`, stacked on a phone): **Spool or material**, **Grams**, **Price per kg**. **Add filament** under them.
   - **Spool or material** is a `Combobox free`: it lists the spools as the plate's spool field does (color, name, usable ones; a picked spool that is archived or empty now stays listed), and a name typed that isn't one of them is a material, as today.
2. `Row` gets `spoolId?: string | null`. Picking a spool sets `spoolId`, `label` to its material, and `price` to its price per kg in major units: `spoolPricePerKg(spool, undefined) ?? materialPrice(ctx, spool.material)`, null when there is none. Typing a material clears `spoolId` and keeps the price. `onChange` gets the typed text on blur, so match a value against the spools' ids **and** their shown names before treating it as a material. The price stays editable after a pick. Picking another spool sets its price again.
3. **Grams** takes any number, also more than the spool has left. Then a hint under the line says so; it never blocks and never changes the number.
4. `typedEstimate`: a row with a spool counts in the spool's usage (name and grams, as a plate's) and its material; in the details its color is the spool's. A spool deleted since: the row counts as its material at its saved price.
5. The spool is only for the estimate: nothing is taken from it.
**i18n:** `costs:form.spoolOrMaterial` "Spool or material" · `costs:form.spoolOrMaterialHint` "Pick one of your spools, or write a material's name. A spool fills in its price, which you can change." · `costs:form.overSpool` "{{name}} has {{weight}} left. The quote still counts the grams you typed." · removed: `costs:form.material`
**Tests:** `apps/web/src/lib/quoteParts.test.ts`: a row with a spool in the usage and the details; a deleted spool falls back to its label and price; two rows of one material add up · e2e `e2e/quotes.e2e.ts`, new test "quotes: a print by hand takes a spool or a typed material": pick a seeded spool of 1000 g bought at 20.00: the price per kg fills with 20; grams 1500 shows the hint and prices 30.00; change the price to 10: 15.00; a second line typed `Resin` with its own price; saved and reopened the same; the cost card names the spool
**Docs:** `wiki/Quotes.md` "A print typed in by hand": the three columns, **Spool or material** with what a spool fills in, more grams than the spool holds, and that a quote takes nothing from the spool · screenshots: yes, `quote-new.png` if the section shows in it
**Checks:** `pnpm check:changed --step 26c --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/responsive.e2e.ts`
**Done when:** each filament line takes a spool or a written material; a spool fills in the price, which can be changed; more grams than the spool holds are allowed; older quotes show their materials as before
**Commit:** `feat(quotes): spools in a print typed in by hand`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · wrapped ByHand in a `grid gap-4` so the Filament heading and Add filament no longer touch the rows around them

### Step 26d - Quote page, Overview: the quote lines with their type, and calculated lines can be removed and restored
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 25, Step 26
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`: `KIND_LABELS`, `lineGrid`, from `const computed = computeQuote(` to `lineDisplayName`, and the **Quote lines** `fieldset` · `apps/web/src/components/CostBreakdown.tsx`, `QuoteBreakdownView` · `packages/core/src/services/cost.ts`, `QuotePriceOverrides.removed` (Step 25) · `e2e/quotes.e2e.ts`, the test "the line overrides block"
**Copy from:** `QuoteFormPage.tsx`, the added line's row (name, kind, price, button)
**Scope:**
1. New `apps/web/src/pages/quotes/QuoteLines.tsx` with the block, moved out of `QuoteFormPage.tsx`: it gets the rows, the overrides and `onChange`; the setters (`setName`, `setPrice`, `setLabor`, `resetRow`, `setLine`, `addLine`, `removeLine`) move with it. The rows are the projects, the files, the print by hand, then **Labor**, then the added lines **as today**.
2. Every row has the same four columns: **name** 1/2, **type** 1/4, **price** 1/4, buttons (`grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]` from `sm` up; on a phone the name takes the first line, type, price and buttons the second). From `sm` up a header row shows **Name**, **Type**, **Price** in `text-sm text-muted` (the fields keep their `aria-label`s).
   - An automatic line's name and price can be typed over, as today. Its type is plain text, not a field: **Production**, or **Labor** for labor.
   - An added line keeps its kind `Combobox` and its remove button.
3. An automatic line (labor too) has a **remove** button (`Trash2`). Pressing it puts its key in `overrides.removed`; the row stays: its fields are disabled, muted and struck through (`line-through text-muted`), and the button becomes **Restore** (`Undo2`), which takes the key out again: the line is back with the name and price it had. Keep today's separate **Reset to the calculated value** button (`RotateCcw`), left of it, only on a line typed over and not removed.
4. Pass `removed` to `computeQuote` and `quoteLinePrices`; removing a line of a stored quote prices its stored cost again, as a typed price does. A removed key whose part is gone is dropped when the quote is saved. The **Price** card doesn't list a removed line; with labor removed it has no **Labor** row (new prop `laborRemoved` on `QuoteBreakdownView`).
5. `setPrice`'s compare with the calculated price uses the line's amount from `quoteLinePrices` without `removed`, so the prefill of a removed line doesn't turn to 0.
**i18n:** `costs:overrides.columns.name` "Name" · `costs:overrides.columns.type` "Type" · `costs:overrides.columns.price` "Price" · `costs:overrides.restoreLine` "Restore {{name}}" · `costs:overrides.removed` "Removed from the quote" (a `sr-only` text on a removed row) · `costs:overrides.hint` gets a last sentence: "A removed line isn't on the quote or its PDF and costs nothing; Restore brings it back."
**Tests:** e2e `e2e/quotes.e2e.ts`: the overrides test passes with the new columns; new test "quotes: a calculated line is removed and restored": a print by hand and an hour of labor; the type cells read **Production** and **Labor** and aren't fields; remove labor: the row stays struck through and disabled, the **Price** total drops by it, no **Labor** row there; save and reopen: still removed; **Restore**: the total is back; a typed price survives remove and restore; the PDF is made with the line removed
**Docs:** `wiki/Quotes.md` "Quote lines" (the columns, the type, remove and restore, the print by hand's line), "Price" (a removed line), "The quote document" → "Lines" · screenshots: yes, `quote.png`
**Checks:** `pnpm check:changed --step 26d --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/route-access.e2e.ts e2e/responsive.e2e.ts`
**Done when:** each line shows its name, type and price in the widths above; a calculated line can be removed, stays on the page struck through, and comes back with Restore; the price and the PDF leave it out
**Commit:** `feat(quotes): remove and restore calculated quote lines`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 26e - Quote page: the Quote document section, with Generate, Send and Download in one line and the document shown
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 26
**Read first:** `apps/web/src/pages/quotes/QuoteDocument.tsx` · `apps/web/src/components/PdfPages.tsx` · `apps/web/src/pages/settings/documents/TemplatePreview.tsx` lines 165-270 (its zoom buttons and scroller) · `apps/web/src/lib/cost.ts`, `quoteDocumentUrl`, `useGenerateQuoteDocument` · `e2e/quotes.e2e.ts` lines 524-640 · `scripts/screenshots.shot.ts` lines 285-310
**Copy from:** `TemplatePreview.tsx`, the zoom row and the scroller with `PdfPages` (without the section boxes)
**Scope:**
1. `QuoteDocument.tsx`, the buttons: one line, always in this order and always all three for someone who may write: **Generate** (or **Generate again** once there is a document), **Send**, **Download**.
   - No document yet, or a stale one: **Generate**/**Generate again** is the primary button, **Send** and **Download** are disabled. Up to date: **Send** is primary, the others secondary. Unsaved changes: **Generate** and **Send** wait with **Save first**, as today.
   - Someone who may only read sees **Download** alone, as today. **Download** is a link when there is an up-to-date document, else a disabled `Button`.
2. The document itself, under the buttons, whenever the quote has one: a new `apps/web/src/components/PdfPreview.tsx` (props `data`, `label`, `busy`, `failed`): pages and zoom row, then `PdfPages` in a scroller (`max-h-[calc(100vh-12rem)]`, as in `TemplatePreview`), centered and at most `max-w-4xl` wide. A stale document still shows, with today's text above it saying the quote changed since.
3. `apps/web/src/lib/cost.ts`: `useQuoteDocumentFile(id, documentAt)`, a query that fetches `quoteDocumentUrl(id)` as an `ArrayBuffer`; `documentAt` is in its key, so a new document replaces the preview. Enabled only with a `documentAt`. While it loads, or when it fails, the box says so.
4. **Generate** still downloads the file as it does today.
5. `scripts/screenshots.shot.ts`: the button's new name.
**i18n:** `costs:document.generate` becomes "Generate" · `costs:document.download` becomes "Download" · `costs:send.open` becomes "Send" (the window keeps its title `costs:send.title`) · `costs:document.preview` "Preview of the quote document" · `costs:document.previewLoading` "Loading the document…" · `costs:document.previewError` "Couldn't show the document. You can still download it." · the zoom buttons use the existing `settings:documents.editor.preview.*` keys (the quote routes must then load the `settings` namespace: `router.tsx`, where the quote pages list theirs)
**Tests:** e2e `e2e/quotes.e2e.ts`: the document and send tests use the new names inside the **Quote document** region; before a document: three buttons in order, **Send** and **Download** disabled, no preview; after **Generate**: **Send** is enabled and a canvas shows in the preview; after a save that changes the quote: the preview stays with the stale text, **Send** and **Download** disabled; a reader sees **Download** and the preview only (`e2e/route-access.e2e.ts`, the saved quote test, if it has a document; else there)
**Docs:** `wiki/Quotes.md` "The quote document" (the three buttons, when each can be pressed, the preview), "Send a quote", "Hand a quote to a client", "Problems and fixes"; Grep `wiki/` for **Generate document**, **Download document** and **Send quote** · screenshots: yes, `quote.png`
**Checks:** `pnpm check:changed --step 26e --e2e e2e/quotes.e2e.ts e2e/route-access.e2e.ts e2e/document-templates.e2e.ts e2e/responsive.e2e.ts`
**Done when:** the section shows Generate or Generate again, Send and Download in that order on one line, with the right one highlighted; once made, the document is shown on the page
**Commit:** `feat(quotes): the quote document shown on its page`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · ADR 0025 button names

### Step 27 - Every email sent is stored, with its attachments
**Status:** verified
**Builder:** Claude · Opus · Medium · **Verifier:** Opus · High
**Needs:** none
**Why:** only quote sends are logged today, and only their addresses and subject. This step stores every email the app sends with its content and files; Steps 27b to 27e show, clean and resend them. Claude builds it: it moves existing data and adds a data folder.
**Read first:** `packages/db/src/schema.ts`, `quoteSends`, `quotes`, `orders` · `apps/server/src/alerts/channels.ts` · `apps/server/src/alerts/evaluate.ts` lines 560-780 (its `sendVia` calls) · `apps/server/src/routes/alerts.ts` lines 300-335 · `apps/server/src/lib/quoteSend.ts` · `apps/server/src/lib/quotes.ts` lines 37-95 · `apps/server/src/import/commerce.ts` lines 40-60 and 270-325 · `apps/server/src/lib/dependents.ts` lines 305-325 · `apps/server/src/backup/backup.ts` lines 30-70 · `apps/server/src/quoteSend.test.ts`
**Copy from:** `quoteSends` (its column names) · `apps/server/src/lib/images.ts` (files in a data folder)
**Scope:**
1. `packages/db/src/schema.ts`:
   - `emails`: `id`, `type` (`alert`, `test`, `quote`, `order`), `sentAt`, `quoteId` and `orderId` (both `set null`), `itemLabel` (the quote's `2026/001` or the order's `007`, as it was), `orderStatus`, `userId` (`set null`) and `userName` (who pressed Send; null for alerts), `to`, `cc`, `bcc`, `subject`, `html` and `text` (nullable), `contentSize` (bytes of html + text, 0 without), `contentRemovedAt`, `templateName`, `fromName`, `fromAddress`, `resentFromId` (an `emails` id, `set null`). Indexes on `sentAt`, `quoteId`, `orderId`.
   - `emailAttachments`: `id`, `emailId` (cascade), `filename`, `contentType`, `cid` (set = a picture inside the message), `size`, `sha256`, `removedAt`. Indexes on `emailId` and `sha256`.
   - `quotes.sentAt` (text, nullable): its last send, kept when the history is cleaned.
   - `quoteSends` goes.
2. The migration (`pnpm db:generate`, then edited by hand before it is ever applied): create the tables, add `quotes.sent_at`, fill it with each quote's last send, copy every `quote_sends` row into `emails` with the same `id` (`type` `quote`, `itemLabel` as the quote's number is shown, no content, `contentSize` 0), then drop `quote_sends`. It must not rebuild `quotes`: a rebuild would cascade into its child tables.
3. New `apps/server/src/lib/emailLog.ts`: `recordEmail(db, dataDir, mail)`, called only after the mail server took the email. Each attachment's bytes go to `<dataDir>/email-files/<sha256>`, once per content (the logo of a thousand alerts is one file); rows point to it. A failure to record is logged with `warn`, and never fails or repeats the send. Nothing of the mail server's settings or password is ever stored or logged.
4. `apps/server/src/alerts/channels.ts`: `sendVia` gets `dataDir` and the type (`alert` or `test`), and records what the email channel sent: recipient, subject, text, html, attachments, the sender it went out from, the template's name. `mailOf` returns `templateName` for it (optional on `Notification["mail"]` in core); it isn't passed to nodemailer. An email without `mail` is recorded with its text. Change all its callers.
5. `apps/server/src/lib/quoteSend.ts`: `sendQuote` records with `recordEmail` (the PDF and the pictures), sets `quotes.sentAt` without moving `updatedAt`, and moves the status as today. The response keeps `quoteSendSchema`'s shape. `quoteSendsOf` reads `emails` of type `quote`, so the page's history works until Step 27e.
6. `apps/server/src/lib/quotes.ts`: `quoteSentAt` becomes the column; `earnedStatusOf` uses it. `commerce.ts`: `sentAt` from the quote, `sentTo` from its last email, if it is still there. `dependents.ts`: `quoteSends` leaves `goes`; deleting a quote or an order keeps its emails, without the link.
7. `apps/server/src/backup/backup.ts`: `email-files` in `DIRS`.
**i18n:** none
**Tests:** a migration test beside the existing ones (Grep `packages/db/src` for one that loads an older database): two sends of one quote and one of another keep every row, id and address, and both quotes' `sentAt`; `quotes` and `quote_projects` keep their rows · new `apps/server/src/emailLog.test.ts`: an alert, a test email and a quote send each leave one row with content and files; two emails with one logo store one file; a refused send stores nothing; an unwritable folder still sends · `quoteSend.test.ts`, `importExport.test.ts`, `deletes.test.ts` (all in `apps/server/src`), `packages/db/src/schema.test.ts` and the backup tests where they name `quote_sends` (say which lines changed, and why, in the Handoff)
**Docs:** a new ADR (`docs/adr/0027-…`): what is stored, one file per content, why a quote's emails outlive it, who may read them (Step 27b) · `docs/architecture.md` (the tables, the data folder) · `wiki/Backups-and-Restore.md` (backups hold the sent emails and their files) · `wiki/Emails.md`: a short section "Email history": every email sent is kept with its content and attachments, since version 6.6 · screenshots: no
**Checks:** `pnpm check:changed --step 27 --e2e e2e/quotes.e2e.ts e2e/emails.e2e.ts e2e/restore.e2e.ts`
**Done when:** every alert, test and quote email the mail server accepts leaves a row with its content and files; quotes sent before keep their date and recipients; a restored backup has the emails
**Commit:** `feat(emails): store every email sent, with its attachments`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 27b - Sent emails: the API to list, open, count, clean and resend them
**Status:** verified
**Builder:** Claude · Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 27
**Why:** Claude builds it: who may read whose emails, and deleting them for good, are decided here.
**Read first:** `apps/server/src/lib/auth.ts` lines 55-180 · `apps/server/src/lib/list.ts` · `packages/core/src/schemas/orders.ts` (sort fields, filters) and `packages/core/src/schemas/list.ts` (`listQuery`) · `apps/server/src/routes/orders.ts` (a list route) · `apps/server/src/lib/emailLog.ts` (Step 27) · `apps/server/src/lib/quoteSend.ts`
**Copy from:** `apps/server/src/routes/orders.ts` (the list) · `apps/server/src/routes/costs.ts` (Grep `document`: sending a stored file)
**Scope:**
1. New `packages/core/src/schemas/sentEmails.ts`: `SENT_EMAIL_TYPES` (`alert`, `test`, `quote`, `order`); `sentEmailSchema` (a list row, without the content: `hasContent`, `contentSize`, `attachmentCount`, `attachmentSize`, `attachmentsRemoved`); `sentEmailDetailSchema` (plus `html`, `text`, `contentRemovedAt`, `attachments` with `id`, `filename`, `contentType`, `size`, `removedAt`); the sort fields and column filters: `sentAt` (date), `type` (select), `subject`, `to` (any of To, Cc, Bcc), `item` (`itemLabel`), `user`, `size` (range), and `quoteId`, `orderId` (for the quote's and the order's own table); `sentEmailStatsSchema`; `cleanEmailsSchema`; `resendEmailSchema` (`to`, `cc`, `bcc` as in `quoteSendInputSchema`, and `withoutAttachments`).
2. New `apps/server/src/routes/emails.ts`, under `/api/emails`:
   - `GET /`: the list, newest first.
   - `GET /stats`: same filters, same rows: `emails`, `attachments` (files still there; pictures inside messages left out), `contentSize`, `attachmentSize` (bytes on disk, pictures included: a file used by many emails counts once), `oldest`, `newest`, and `cleanable` (`emails`, `contents`, `attachments`: the number of emails each action would touch for this caller).
   - `POST /clean`: the same filters in the query, and `{ action: "attachments" | "content" | "emails", expected }` in the body. `attachments` deletes the files that aren't inside the message and keeps the line; `content` empties html and text, deletes the pictures inside, and keeps the line; `emails` deletes the rows. `expected` is the number the person confirmed: when the filters now match another number, 409 `emails_changed` and nothing is deleted. Afterwards, files no row uses any more are deleted from `email-files`. `quotes.sentAt` and the quote's status never move. The log gets the action, the count and the user, never addresses or subjects.
   - `GET /:id`: the detail. Every `cid:` picture in its `html` is put in as a `data:` address, so a sandboxed frame can show it.
   - `GET /:id/attachments/:attachmentId`: the file, always `content-disposition: attachment` and `x-content-type-options: nosniff`; 404 when removed.
   - `POST /:id/resend`: sends the same subject, content and files to the given recipients, from the mail server's address with the sender name it had, and stores it as a new email with `resentFromId`, the same quote or order, and who sent it. It doesn't touch `quotes.sentAt` or any status. 409 `email_content_removed` without content; 409 `email_attachments_removed` when files are gone and `withoutAttachments` isn't true; a missing mail server and a refused send answer as `sendQuote` does.
3. Rights, in `auth.ts` `RULES` and again per row in the route (one helper each, `mayRead(type)` and `mayChange(type)`): `alert` and `test` emails need `settings.emails`; `quote` and `order` emails need Quotes, orders and clients **Read** to see and **Write** to resend. Cleaning needs `settings.emails`, and for quote and order emails **Write** too. The list and the stats only ever hold what the caller may read; another email's id answers 404. The Admin role and the mode without users see everything.
4. What `sendQuote` does around the send itself (send, errors, record) becomes one shared function in a new `apps/server/src/lib/sendMail.ts`, used by resend too, and by Step 28b.
**i18n:** none (the codes get their texts in Steps 27c and 27d)
**Tests:** new `apps/server/src/emails.test.ts`: each filter and sort; the stats follow the filters and count a shared file once; each clean action on a filter leaves the other rows and their files alone; a file another email still uses stays; a wrong `expected` deletes nothing; a role with only `settings.emails`, one with only Read, one with Write and one with neither, on every route; the attachment's headers; resend with and without its files, after the content was removed, and with the mail server refusing it
**Docs:** ADR-0027 (Step 27): the rights and the three clean actions · `docs/architecture.md`: the routes · `wiki/Roles.md`: what the **Emails** settings right and **Quotes, orders and clients** let a person do with sent emails · screenshots: no
**Checks:** `pnpm check:changed --step 27b --e2e e2e/route-access.e2e.ts e2e/quotes.e2e.ts`
**Done when:** the API lists, opens, counts, cleans and resends emails by the same filters; each role reaches only its emails; nothing is deleted when the count changed since it was confirmed
**Commit:** `feat(emails): API for the sent emails: list, statistics, clean and resend`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 27c - Settings → Emails: the email history table, its statistics and the cleaning actions
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 27b
**Read first:** `apps/web/src/pages/settings/EmailsPage.tsx` · `apps/web/src/pages/quotes/QuotesTable.tsx` (a server table that can be fixed to one client or project) · `apps/web/src/lib/orders.ts` · `packages/core/src/schemas/sentEmails.ts` (Step 27b) · `apps/web/src/components/ConfirmDialog.tsx` · `apps/web/src/lib/format.ts` lines 115-140 (`formatSize`, `formatBytes`) · `e2e/emails.e2e.ts` lines 1-62 · `e2e/smtpSink.ts`
**Copy from:** `apps/web/src/pages/quotes/QuotesTable.tsx` (`DataTable` with `server`, `useUrlListQuery`, `fixed`) · `apps/web/src/lib/orders.ts` (the hooks)
**Scope:**
1. New `apps/web/src/lib/emails.ts`: `useSentEmails(query)`, `useSentEmailStats(query)`, `useCleanEmails()`; a clean refreshes both. The stats get the table's filters, without page and sort.
2. New `apps/web/src/pages/emails/EmailsTable.tsx`: a `DataTable` in `server` mode with `fixed?: { quoteId: string } | { orderId: string }`. Its address keys get the prefix `emails`, so they don't meet another table's on the same page. Columns: **Sent** (date and time; date filter), **Type** (select; left out when `fixed`), **Subject** (text filter), **To** (the To addresses, then "+2" when there are Cc or Bcc, all of them in its `title`; text filter), **For** (the quote or order, a link while it exists, else its label; text filter; left out when `fixed`), **Sent by** (text filter), **Attachments** (the count, or **Deleted**), **Size** (content and attachments; range filter). Sortable except **To** and **Attachments**. The page holds the list query and passes it in, so the stats can use the same one.
3. New `apps/web/src/pages/emails/EmailHistory.tsx`: the section **Email history** on `EmailsPage`, **below** the **Email (SMTP)** card (inside `SavePage`, so the save bar stays last). The table; under it the statistics; under them the cleaning actions.
   - **Statistics**, a `dl` grid of small figures: **Emails**, **Attachments**, **Messages size**, **Attachments size**, **Total size**, **Oldest email**. They follow the table's filters; with a filter on, a line says they count only the emails the filters show.
   - **Clean up**: three buttons, **Delete attachments**, **Delete messages**, **Delete emails**, each with its count from `cleanable`, disabled at 0. They act on **every** email the filters match, on all pages, and on no other. Each always opens a destructive `ConfirmDialog` that says what goes, how many, that it can't be undone, and, without a filter, that this is the whole history. It sends `expected`; on `emails_changed` the dialog says the list changed, refreshes the counts and asks again.
4. The table is the only list: no search box or filter above it.
**i18n:** `emails:history.*`: `title` "Email history" · `hint` "Every email the app sent, with its message and attachments." · `empty` "No emails sent yet." · `columns.sentAt` "Sent" · `columns.type` "Type" · `columns.subject` "Subject" · `columns.to` "To" · `columns.item` "For" · `columns.user` "Sent by" · `columns.attachments` "Attachments" · `columns.size` "Size" · `order` "Order" (the type; the others use `emails:types.*`) · `removed` "Deleted" · `more` "{{to}} +{{count}}" · `stats.title` "Statistics" · `stats.filtered` "Only the emails the filters show." · `stats.emails` "Emails" · `stats.attachments` "Attachments" · `stats.contentSize` "Messages size" · `stats.attachmentSize` "Attachments size" · `stats.total` "Total size" · `stats.oldest` "Oldest email" · `clean.title` "Clean up" · `clean.hint` "These act on every email the table's filters show, on all its pages." · `clean.attachments` "Delete attachments ({{count}})" · `clean.content` "Delete messages ({{count}})" · `clean.emails` "Delete emails ({{count}})" · `clean.attachmentsBody_one` "The attachments of {{count}} email are deleted. Its message stays. This can't be undone." and `_other` "The attachments of {{count}} emails are deleted. Their messages stay. This can't be undone." · `clean.contentBody_one` "The message of {{count}} email is deleted. Its line and attachments stay, but it can't be sent again. This can't be undone." and `_other` "The messages of {{count}} emails are deleted. Their lines and attachments stay, but they can't be sent again. This can't be undone." · `clean.emailsBody_one` "{{count}} email is deleted with its message and attachments. This can't be undone." and `_other` "{{count}} emails are deleted with their messages and attachments. This can't be undone." · `clean.all` "No filter is on: this is the whole history." · `clean.changed` "The list changed. Check the new count and confirm again."
**Tests:** e2e `e2e/emails.e2e.ts`, new test "emails: the history lists what was sent, its statistics follow the filters, and cleaning asks first": with the SMTP sink, a test email and two quote emails with a PDF: three rows, below the **Email (SMTP)** card; filtering **Type** to Quote changes **Emails** and the sizes; **Delete attachments** opens the dialog with 2; **Cancel** changes nothing; confirmed, both rows say **Deleted** and the test email is as it was; **Delete emails** with the filter on leaves the test email; at 375 px the page has no sideways scroll · any existing test that counts tables or sections on the page, if one breaks
**Docs:** `wiki/Emails.md`: "Emails tab" (three parts now) and "Email history" (columns, statistics, the three actions and what each keeps, who sees which emails) · screenshots: yes, `wiki-emails-settings.png` (if the script's data sends no email, the empty table is fine: say so in the Handoff)
**Checks:** `pnpm check:changed --step 27c --e2e e2e/emails.e2e.ts e2e/settings-tabs.e2e.ts e2e/save-bar.e2e.ts e2e/responsive.e2e.ts`
**Done when:** the Emails tab shows the history under the mail server; the statistics change with the filters; each cleaning action touches only the filtered emails and always asks first
**Commit:** `feat(emails): email history with statistics and cleaning in the settings`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the clean dialog shows other errors (new `emails:history.clean.error`); `EmailHistory`'s unused `fixed` prop removed; attachment count through `formatNumber`; wiki rights line: cleaning quote and order emails needs Emails and Write

### Step 27d - An email's page: what was sent, its attachments, and sending it again
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 27c
**Read first:** `apps/web/src/router.tsx` lines 154-215, 688-745 and 922-935 · `apps/web/src/pages/orders/OrderDetailPage.tsx` lines 120-225 (the header, the `dl` with `Info`) · `apps/web/src/pages/settings/emails/EmailPreview.tsx` · `apps/web/src/pages/quotes/SendQuoteDialog.tsx` lines 130-330 (recipients and errors) · `packages/core/src/wikiRoutes.ts` lines 150-195 · `docs/wiki-guide.md`
**Copy from:** `OrderDetailPage.tsx` (the page) · `EmailPreview.tsx` (shows the HTML in a sandboxed frame, and the text: use it as it is, never put the HTML in the page itself) · `SendQuoteDialog.tsx`, the **To**, **Cc**, **Bcc** fields with their checks
**Scope:**
1. `apps/web/src/router.tsx`: `/emails/$id`, lazy, access `either(on("settings.emails"), at("costs", "read"))`, namespaces `emails`, `settings`, `costs`, `orders`. Its entry in `wikiRoutes.ts` (page `Emails`, section `an-email`), so its Help link works.
2. New `apps/web/src/pages/emails/EmailPage.tsx`: the title is the subject; the back link goes to **Settings → Emails** for who may open that, else to the email's quote or order.
   - A card with **Type**, **Sent**, **Sent by**, **From**, **To**, **Cc**, **Bcc**, **For** (a link while the quote or order exists), **Order status**, **Template**, **Size** and, on a resent one, **Sent again from** (a link); only those with a value.
   - **Attachments**: each file's name and size with a **Download** link, or **Deleted**.
   - The message, with `EmailPreview`. Without content: "The message was deleted on {{date}}.", or, for an email from before this version, "Its message wasn't kept: it was sent before version 6.6."
3. **Send again** in the header, for who may (quote and order emails: Quotes, orders and clients **Write**; the others: the Emails settings right); disabled without content, saying why. It opens a `FormDialog` with **To**, **Cc** and **Bcc** filled with the email's own, editable, and a line that the same message and attachments go out again. With deleted attachments it names them, and sending passes `withoutAttachments`. Errors as in the Send quote window. Once sent, it opens the new email's page with "Sent again." as a `role="status"`.
4. `EmailsTable` (Step 27c): **Subject** is now a link to this page.
**i18n:** `emails:page.*`: `type` "Type" · `sentAt` "Sent" · `user` "Sent by" · `from` "From" · `item` "For" · `status` "Order status" · `template` "Template" · `size` "Size" · `resentFrom` "Sent again from" · `attachments` "Attachments" · `download` "Download {{name}}" · `message` "Message" · `contentRemoved` "The message was deleted on {{date}}." · `contentMissing` "Its message wasn't kept: it was sent before version 6.6." · `resend` "Send again" · `resendTitle` "Send this email again" · `resendBody` "The same message and attachments go out again, as they were sent on {{date}}." · `resendWithout` "These attachments were deleted and won't be sent: {{names}}" · `resent` "Sent again." · `loadError` "Couldn't load the email." · To, Cc and Bcc use `emails:recipients.*`, the errors `costs:send.*`
**Tests:** e2e `e2e/emails.e2e.ts`, new test "emails: a sent email is opened, downloaded and sent again": from the history, open a quote email: its data, the PDF downloads with its name, the message is in the frame; **Send again** to another address: the sink gets the same subject, text and PDF, the new page links to the first, and the quote's status stays; after **Delete attachments** the window names the missing file and sends without it; after **Delete messages** the button is disabled · e2e `e2e/route-access.e2e.ts`: a role with neither right gets the no-access page; a quotes reader opens a quote's email without **Send again**, and can't open an alert's
**Docs:** `wiki/Emails.md`: a new section "An email" (its anchor is `an-email`): what the page shows, **Send again**, what happens without attachments or message · screenshots: no
**Checks:** `pnpm check:changed --step 27d --e2e e2e/emails.e2e.ts e2e/route-access.e2e.ts e2e/responsive.e2e.ts`
**Done when:** every row of the history opens a page with the email as it was sent and its data; it can be sent again, to other people too; the page's Help link lands on its wiki section
**Commit:** `feat(emails): a page for each sent email, with send again`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 27e - Quote page: the table of the emails sent for the quote
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 26e, Step 27d
**Read first:** `apps/web/src/pages/quotes/QuoteDocument.tsx` (the **Sent on** line and the **History** list) · `apps/web/src/pages/emails/EmailsTable.tsx` (Step 27c) · `apps/web/src/pages/quotes/QuotesTable.tsx` (`title`, and nothing shown while there are none) · `apps/web/src/lib/cost.ts`, `useQuoteSends`, `useSendQuote` · `e2e/quotes.e2e.ts` lines 572-700 (the send test)
**Copy from:** `apps/web/src/pages/quotes/QuotesTable.tsx` (`title` and the empty case)
**Scope:**
1. `EmailsTable`: an optional `title` above it, as in `QuotesTable`; with `fixed`, a `title` and no emails at all (not only none because of a filter) it shows nothing.
2. `QuoteFormPage.tsx`: on a saved quote, after the **Quote document** section, a full-width `EmailsTable fixed={{ quoteId }}` with the title **Sent emails**.
3. `QuoteDocument.tsx`: the **History** list goes; the **Sent on … to …** line and the "changed since it was sent" warning stay. After a send, the table shows the new email (`useSendQuote` refreshes the emails' queries too).
4. The **Sent on** line takes the quote's newest email (`useSentEmails` with the quote, page size 1). Then `GET /api/costs/quotes/:id/sends`, `useQuoteSends` and `quoteSendsOf` go, if nothing else uses them (Grep).
**i18n:** `costs:send.emails` "Sent emails" · removed: `costs:send.history_one`, `history_other`, `historyBy`, `historyTo`, `historyCc`, `historyBcc`, `historyFrom`, `historySubjectTemplate`
**Tests:** e2e `e2e/quotes.e2e.ts`, the send test: instead of the **History** list, the **Sent emails** table has a row per send with its addresses, and its subject opens the email's page; a quote never sent has no such table · `apps/server/src/quoteSend.test.ts`: what read `/sends` reads `/api/emails?quoteId=`
**Docs:** `wiki/Quotes.md` "Send a quote" (the table instead of the **History** list, and that a row opens the email) · `docs/architecture.md` if it names the removed route · screenshots: yes, `quote.png` only if the section shows in it
**Checks:** `pnpm check:changed --step 27e --e2e e2e/quotes.e2e.ts e2e/emails.e2e.ts e2e/route-access.e2e.ts`
**Done when:** a quote that was sent shows its emails in a table at the end of its page, each opening the email
**Commit:** `feat(quotes): sent emails table on the quote page`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.6
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.6`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.6` are pushed; the workflow is green; the pre-release is published.

### Step 28 - Email templates for orders, one for each order status
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `packages/core/src/schemas/emails.ts` · `apps/web/src/pages/settings/emails/labels.ts`, `sampleVars.ts` · `apps/web/src/pages/settings/EmailsPage.tsx`, `NewTemplateDialog` · `apps/server/src/lib/templates.ts` lines 60-165 · `packages/core/src/schemas/preferences.ts` (Grep `orderStatuses`) · `apps/web/src/locales/en/editor.json` from `"groups"` on · `e2e/emails.e2e.ts` lines 263-295 and 359-420
**Copy from:** `packages/core/src/schemas/emails.ts`, everything the `quote` type has (recipients, variables, built-in)
**Scope:** each order status is a template **type** of its own, so the rules of today work as they are: one default per type, one built-in each, added to an existing database at the next start by `ensure`. No migration (`pnpm db:generate` must find nothing to do).
1. `packages/core/src/schemas/emails.ts`:
   - `EMAIL_TEMPLATE_TYPES` gets `order_accepted`, `order_in_progress`, `order_done`, `order_canceled` and, for any other status, `order` (people can add statuses in Orders settings). Change its comment ("`order` comes later").
   - New `orderEmailType(status: string): EmailTemplateType`: the type of one of the four default statuses, else `order`.
   - `TEMPLATE_RECIPIENTS`: all five as `quote`.
   - `EMAIL_VARIABLES`, one list for the five: the common ones, `order.number`, `order.status`, `order.price`, `quote.number`, `quote.clientReference`, `client.name`, `client.email`, the client's address, `project.names`, `user.name`.
   - `BUILT_IN_EMAIL_TEMPLATES`, ids `builtin-<type>`, built like the quote's ("Hello {{client.name}},", one paragraph, "Best regards,", the user's and the company's name). The number is bold.
     - "Order accepted", subject "Order {{order.number}} from {{company.name}}: accepted": "Thank you. Your order {{order.number}} for {{project.names}} is confirmed. The price is {{order.price}}."
     - "Order in progress", "…: in progress": "We have started on your order {{order.number}} for {{project.names}}."
     - "Order done", "…: done": "Your order {{order.number}} for {{project.names}} is done."
     - "Order canceled", "…: canceled": "Your order {{order.number}} for {{project.names}} was canceled."
     - "Order, other status", "…: {{order.status}}": "The status of your order {{order.number}} for {{project.names}} is now {{order.status}}."
2. `labels.ts`: the five types. `sampleVars.ts`: the new variables (`order.number` `007`, `order.status`, `order.price` as the quote's total).
3. The **Type** filter, **Add template** and the editor list the types by themselves: check that they read in this order: Alert, Test email, Quote, then the five. Grep `type === "quote"` and `"quote"` in `apps/web/src/pages/settings` and `apps/server/src` for places that mean "has recipients" and must take the order types too.
**i18n:** `emails:types.order_accepted` "Order accepted" · `emails:types.order_in_progress` "Order in progress" · `emails:types.order_done` "Order done" · `emails:types.order_canceled` "Order canceled" · `emails:types.order` "Order, other status" · `emails:sample.orderStatus` "In progress" · `editor:groups.order` "Order" · `editor:variables.order.number` "Order number", `.status` "Order status", `.price` "Order price" (the form of the `quote` ones beside them). Careful: i18next reads a key ending in `_other` as a plural; none of these do
**Tests:** `packages/core/src/services/email.test.ts`: `orderEmailType` for the four and for a typed status; every variable a built-in uses is one of its type's; each type has one default · `apps/server/src/templates.test.ts`: a database without the five gets them at start, a second start adds nothing and leaves an edited one alone · e2e `e2e/emails.e2e.ts`: the table lists the five; **Order accepted** opens in the editor with its recipients and a preview without unknown variables; adjust the tests that count templates
**Docs:** `wiki/Emails.md`: "Email templates" (the types), "Recipients" (order templates have them too), "Variables" (the order's, and which of the quote's and client's they share) · `wiki/Orders-Settings.md`, the statuses: a status of your own uses **Order, other status** · screenshots: yes, `wiki-emails-settings.png`
**Checks:** `pnpm check:changed --step 28 --e2e e2e/emails.e2e.ts e2e/settings-tabs.e2e.ts`
**Done when:** Settings → Emails has a built-in template for each default order status and one for the others, each editable, with the order's variables
**Commit:** `feat(emails): templates for each order status`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 28b - Sending an order's email: the API
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 27b, Step 28
**Read first:** `apps/server/src/lib/quoteSend.ts` · `apps/server/src/routes/quoteSends.ts` · `packages/core/src/schemas/quoteSend.ts` · `apps/server/src/routes/orders.ts` lines 1-75 · `apps/server/src/lib/sendMail.ts` (Step 27b) · `apps/server/src/app.ts` (Grep `quoteSendRoutes`) · `apps/server/src/quoteSend.test.ts`
**Copy from:** `apps/server/src/lib/quoteSend.ts` (the variables, the window's data, the send) · `apps/server/src/routes/quoteSends.ts` (the routes)
**Scope:**
1. New `packages/core/src/schemas/orderSend.ts`: `orderSendInputSchema` = `quoteSendInputSchema` plus `status: z.string().min(1)`; `orderSendInfoSchema` = `quoteSendInfoSchema` without `attachment`.
2. New `apps/server/src/lib/orderSend.ts`:
   - `orderEmailVars(...)`: the variables Step 28 lists, in the person's language and formats: the number padded to three, the price with the currency, the order's client (empty without one), its projects' names joined as `quoteEmailVars` joins them, its quote's number and client reference (empty without one). `order.status` is the status as stored: the window puts the translated name in (Step 28c).
   - `orderSendInfo(...)`: the templates of `orderEmailType(status)`, its default first, then those of type `order` when that is another type.
   - `sendOrderEmail(...)`: sends and records through `sendMail.ts`: type `order`, `orderId`, `itemLabel` the padded number, `orderStatus` the status the email is about, the template's name. It changes nothing on the order. Any status in the `orderStatuses` preference, or the order's own, can be sent at any time; another answers 400 `invalid_status`.
3. New `apps/server/src/routes/orderSends.ts`, registered beside `quoteSendRoutes` in `app.ts`: `GET /api/orders/:id/send?status=` and `POST /api/orders/:id/send` (201 with the stored email's list row). The rule `auth.ts` has for `orders` covers the rights: Read for the first, Write for the second.
**i18n:** none
**Tests:** new `apps/server/src/orderSend.test.ts`, like `quoteSend.test.ts`: the variables with and without a client and a quote; the templates offered for `accepted` and for a typed status; a send reaches the sink and is in `/api/emails?orderId=`; without a mail server 409; refused by it, nothing is stored; an unknown status 400; a reader can't send · `quoteSend.test.ts` passes unchanged
**Docs:** `docs/architecture.md`: the two routes · ADR-0027: order emails · wiki: none (no screen until Step 28c) · screenshots: no
**Checks:** `pnpm check:changed --step 28b --e2e e2e/orders.e2e.ts`
**Done when:** the API gives the window's data for an order and a status, sends the email and stores it with the order
**Commit:** `feat(orders): API to send an order's email`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · a generic `order` template sent for a status with its own type lost its name in the history; `order.status` named the order's status, not the one asked for; architecture: Costs right, not Orders, and no heading mid-section; two tests for those

### Step 28c - Order page: a button to send each status's email, and the order's sent emails
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 27e, Step 28b
**Read first:** `apps/web/src/pages/quotes/SendQuoteDialog.tsx` · `apps/web/src/pages/orders/OrderDetailPage.tsx` from `OrderDetailPage` to the end · `apps/web/src/lib/orders.ts` · `apps/web/src/lib/cost.ts`, `useQuoteSendInfo`, `useSendQuote` · `apps/web/src/pages/emails/EmailsTable.tsx` · `apps/web/src/router.tsx` lines 726-742 · `e2e/orders.e2e.ts` · `e2e/quotes.e2e.ts` lines 572-640 (the SMTP sink)
**Copy from:** `SendQuoteDialog.tsx` (the same window) · `QuoteFormPage.tsx`, the **Sent emails** table (Step 27e)
**Scope:**
1. New `apps/web/src/components/SendEmailDialog.tsx`: `SendForm` moved out of `SendQuoteDialog.tsx`, with the title, the window's data, the send mutation, the texts that name the quote and `onClose` as props; the attachment line only when there is an attachment. `SendQuoteDialog` stays, small, and passes the quote's. The quote's window must look and work as before.
2. `apps/web/src/lib/orders.ts`: `useOrderSendInfo(id, status)` and `useSendOrderEmail()`, as the quote's; a send refreshes the emails' queries.
3. New `apps/web/src/pages/orders/SendOrderDialog.tsx` (`order`, `status`, `onClose`): the window for one status. It replaces the `order.status` variable with the translated name (`useOrderStatusLabel`) before the texts are filled.
4. `OrderDetailPage.tsx`: a section **Emails**, after the order's details.
   - With **Write**: one button per status, in the order of Orders settings (and the order's own status, if it isn't in that list any more), each with the `Send` icon; the one of the order's current status is the primary one. Each opens the window for its status, whatever the order's status is, and changes nothing on the order. Without a mail server they are disabled, with the reason, as the quote's **Send**.
   - Under them, for everyone who sees the order, `EmailsTable fixed={{ orderId }}`.
5. `EmailsTable`: with `fixed` to an order, a column **Order status** after **Sent** (the status the email was about, translated).
6. `router.tsx`: the order routes also load `emails`, `settings` and `editor`, which the window needs.
**i18n:** `orders:emails.title` "Emails" · `orders:emails.hint` "One email for each status, from its template in Settings, Emails. Sending one doesn't change the order." · `orders:emails.send` "Send “{{status}}” email" · `orders:emails.windowTitle` "Send order email: {{status}}" · `orders:emails.none` "No emails sent for this order yet." · `orders:emails.noValue` "Left out, no value on this order: {{names}}" · `orders:emails.noSmtp` "Email isn't set up, so nothing can be sent." · `emails:history.columns.orderStatus` "Order status" · the window's other texts stay `costs:send.*`
**Tests:** e2e `e2e/orders.e2e.ts`, new test "orders: an email per status is sent from the order's page and listed there": an accepted order of a client with an email address: four buttons, the one for **Accepted** primary; the one for **In progress** opens the window with its subject and the client in **To**; sent, the sink has it, the table has a row with **In progress** whose subject opens the email, and the order is still Accepted; a status added in Orders settings has its button, and its email names it; a reader sees the table and no buttons · e2e `e2e/quotes.e2e.ts`: the send test passes unchanged
**Docs:** `wiki/Orders.md`: a new section "Emails" (the buttons, the window, the table), "Who can use it" · `wiki/Emails.md`: where order templates are used · screenshots: yes, `order.png`
**Checks:** `pnpm check:changed --step 28c --e2e e2e/orders.e2e.ts e2e/quotes.e2e.ts e2e/route-access.e2e.ts e2e/responsive.e2e.ts`
**Done when:** the order's page has a button for each status that opens its email ready to send, and lists every email sent for the order
**Commit:** `feat(orders): send an email for each status from the order page`
**Handoff:**
- Changed: `apps/web/src/components/SendEmailDialog.tsx` - new: `SendForm` moved out of `SendQuoteDialog.tsx`; title, window data (`SendInfo`), the send (`SendAction`, bound by the caller), the quote-naming texts (`SendTexts`) and `onClose` as props; the attachment line only when there is one
- Changed: `apps/web/src/pages/quotes/SendQuoteDialog.tsx` - stays, small: passes the quote's info, send and texts; loads as before
- Changed: `apps/web/src/lib/orders.ts` - `useOrderSendInfo(id, status, enabled)` (fresh, as the quote's; its `smtp` serves the page's buttons) and `useSendOrderEmail()` (a send invalidates the emails' queries)
- Changed: `apps/web/src/pages/orders/SendOrderDialog.tsx` - new: the window for one status; `order.status` replaced by its translated name in the variables before the texts are filled
- Changed: `apps/web/src/pages/orders/OrderDetailPage.tsx` - the **Emails** section after the details: one button per status (settings' order, plus the order's own), the current one primary, disabled with the reason without a mail server; `EmailsTable fixed` under them for everyone; **No emails sent for this order yet.** with none
- Changed: `apps/web/src/pages/emails/EmailsTable.tsx` - an **Order status** column after **Sent** when fixed to an order, translated
- Changed: `apps/web/src/router.tsx` - the order routes also load `emails`, `settings`, `editor`
- Changed: `apps/web/src/locales/en/orders.json`, `apps/web/src/locales/en/emails.json` - the step's keys
- Changed: `e2e/orders.e2e.ts` - the new test (four buttons, primary Accepted, the In progress window and its send, the table row and its email, the added status, the reader)
- Changed: `wiki/Orders.md` (the **Emails** section, the right to send, Related pages), `wiki/Emails.md` (where the order templates are used)
- Changed: `docs/images/order.png` - regenerated; the other screenshots only differ by today's date, left as they were
- Checks: `pnpm check:changed --step 28c --e2e e2e/orders.e2e.ts e2e/quotes.e2e.ts e2e/route-access.e2e.ts e2e/responsive.e2e.ts` → lint PASS · typecheck PASS · i18n:check PASS · wiki:check PASS · vitest related (7 files) PASS · web build PASS · e2e 24/24 PASS (default timeouts)
- Doubts: the window's other texts stay `costs:send.*` as the step says, so the order's window hint reads "The quote's values are filled in" and a generic failure "Couldn't send the quote."; the order page fetches the current status's send info (writers only) just for its `smtp` flag
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 28d - Ask to send the order's email when it is made from a quote, and when its status changes
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 28c
**Read first:** `apps/web/src/pages/orders/OrderFormPage.tsx`, `OrderForm` and `onSubmit` · `apps/web/src/pages/orders/OrderDetailPage.tsx`, the **Status** field and the **Emails** section (Step 28c) · `apps/web/src/components/ConfirmDialog.tsx` · `apps/web/src/router.tsx` lines 726-742 · `e2e/orders.e2e.ts` lines 1-130
**Copy from:** `apps/web/src/pages/orders/ProjectLeftPrompt.tsx` (a question with `ConfirmDialog` after a change to an order)
**Scope:**
1. `OrderDetailPage.tsx`: a question for one status, with **Send email…** and **Not now**. **Send email…** opens Step 28c's window for that status: nothing is sent until the person presses **Send** there. **Not now** only closes the question. It isn't a destructive dialog.
   - It comes after the **Status** field saved another status (the save's `onSuccess`).
   - It also comes when the page opens with `?ask=<status>`. The key is then taken off the address (`navigate` with `replace: true`), so a reload or Back doesn't ask again. A value that isn't the order's status is ignored.
2. `OrderFormPage.tsx`, `onSubmit`: go to the order's page with `search: { ask: <the saved status> }` when a new order has a quote (from the quote's **Create order**, or picked in the form), and when an existing order was saved with another status. Otherwise as today.
3. It never asks when email isn't set up, nor someone who may not write orders. Importing orders or changing several at once asks nothing.
4. For a new order the question is about the order confirmation; for a changed status it names the new status. How it tells them apart is `?ask=` with `&new=1`, taken off with it.
**i18n:** `orders:emails.askTitle` "Send an email to the client?" · `orders:emails.askNew` "{{order}} was created. Do you want to send the client the order confirmation?" · `orders:emails.askStatus` "{{order}} is now “{{status}}”. Do you want to send the client an email about it?" · `orders:emails.askSend` "Send email…" · `orders:emails.askLater` "Not now"
**Tests:** e2e `e2e/orders.e2e.ts`, new test "orders: a new order from a quote and a changed status ask to email the client": with the SMTP sink, **Create order** from a quote and save: the question; **Send email…** opens the window for Accepted; sent, it is in the order's table; reload: no question. Change **Status** to Done on the page: asked; **Not now**: nothing sent, and the status stays Done. Change it in the edit form: asked; save the form without a status change: not asked. An order made without a quote: not asked. The existing order tests have no mail server, so they pass unchanged
**Docs:** `wiki/Orders.md`: "Start from a quote", "Status" and "Emails" (when it asks, and that it never sends by itself) · `wiki/Quotes.md`, where a quote becomes an order · screenshots: no
**Checks:** `pnpm check:changed --step 28d --e2e e2e/orders.e2e.ts e2e/quotes.e2e.ts e2e/import-orders.e2e.ts`
**Done when:** making an order from a quote asks whether to send the confirmation; changing an order's status asks whether to send that status's email; nothing is sent without the person's **Send**
**Commit:** `feat(orders): ask to email the client on a new order and a status change`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.7
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.7`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.7` are pushed; the workflow is green; the pre-release is published.

### Step 29 - Template editor: a `mailto:` or `tel:` link from a variable shows only the email or the phone number
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** with nothing selected, **Link** with `mailto:{{company.email}}` puts in the text `mailto:` and the chip, both linked (Step 22). Filled, the preview and the sent email show `mailto:info@example.com`; the same with `tel:{{company.phone}}`. The shown text should be only the address or the number; the link keeps its scheme. Documents use the same editor and fill, and get the same fix.
**Read first:** `apps/web/src/components/richText/RichTextEditor.tsx`, `LinkForm` (lines 296-385) · `packages/core/src/services/richTextFill.ts` lines 1-100 (`fillMarks`, `fillInlines`) · `packages/core/src/schemas/richText.ts` lines 95-140 (`splitVariables`, `linkHref`) · `packages/core/src/services/emailRender.ts` lines 466-500 (`bare`, `inlinesText`: the plain text already writes `bare(href)`, keep it) · `apps/web/src/components/richText/RichTextEditor.test.tsx` lines 150-200 · `e2e/emails.e2e.ts` lines 222-259
**Copy from:** `emailRender.ts`, `bare` (the scheme regular expression `/^(mailto:|tel:)/i`) · `RichTextEditor.test.tsx`, the test "links a variable address as its chip, and refuses one the document doesn't have" · `e2e/emails.e2e.ts`, the test "emails: a link to the company's website shows the address and opens it"
**Scope:**
1. `packages/core/src/schemas/richText.ts`: export `LINK_SCHEME_SHOWN = /^(mailto:|tel:)/i` (the schemes a link's text doesn't show) and use it in `emailRender.ts`'s `bare` instead of its own copy. In `linkHref`, a `tel:` address loses its whitespace after the scheme (`tel:+351 912 345 678` → `tel:+351912345678`), so the phone link dials; nothing else changes there.
2. `RichTextEditor.tsx`, `LinkForm`, nothing selected: the inserted text is the address without `LINK_SCHEME_SHOWN` (`value.replace(LINK_SCHEME_SHOWN, "")`); the link mark keeps the whole `value`. So `mailto:{{company.email}}` goes in as the `company.email` chip alone, linked to `mailto:{{company.email}}`; `mailto:info@acme.test` as the text `info@acme.test`. When the text left is empty (`mailto:` alone), insert `value` as today. With text selected: unchanged.
3. `richTextFill.ts`, `fillInlines`, for templates already saved with the `mailto:` text: after a line is filled, a text node with a link mark whose filled `href` matches `LINK_SCHEME_SHOWN`, and whose text starts with the same scheme (any case), loses it from its text; a node left empty is dropped. Examples: text `mailto:` + chip `company.email`, both linked to `mailto:{{company.email}}`, with `info@acme.test` → one text `info@acme.test` linked to `mailto:info@acme.test`; text `tel:+351 1` linked to `tel:+351 1` (typed, no variable: `fillMarks` leaves its address as it is) → `+351 1` linked to `tel:+351 1`; text `Write to us` linked to `mailto:…` → unchanged; text `mailto:x` linked to `https://a.io` → unchanged. Add a sentence on it to the file's JSDoc ("6.6.0 Step 29").
4. Nothing else: web links (`https://…`) still show as they were typed.
**i18n:** none
**Tests:** `packages/core/src/schemas/richText.test.ts`, `linkHref`: `tel:+351 912 345 678` → `tel:+351912345678`, `mailto:a@b.io` unchanged · `packages/core/src/schemas/documentTemplates.test.ts`, `fillRichText`: the four examples of Scope 3 · `packages/core/src/services/emailRender.test.ts`: a Text section with text `mailto:` + chip `company.email` linked to `mailto:{{company.email}}` and `companyEmail: "info@acme.test"`: the HTML has `<a href="mailto:info@acme.test"` with the text `info@acme.test` and no `mailto:info@acme.test</a>`; the plain text is `info@acme.test`; the same with `tel:{{company.phone}}` and `+351 912 345 678` (`href="tel:+351912345678"`, shown `+351 912 345 678`) · `RichTextEditor.test.tsx`, in the link test's `describe`: **Link** with an empty selection and `mailto:{{company.email}}` hands out the `variable` node `company.email` alone with the mark `{ href: "mailto:{{company.email}}" }` (no `mailto:` text node); `tel:+351 1` hands out the text `+351 1` linked to `tel:+351 1` · e2e `e2e/emails.e2e.ts`, new test after the website one, "emails: an email and a phone link show the address and the number": `PATCH /api/preferences` with `companyEmail: "info@acme.test"`, `companyPhone: "+351 912 345 678"`; on the Alert template add **Link** `mailto:{{company.email}}`, then **Link** `tel:{{company.phone}}` (as the website test does); the preview frame has a link named `info@acme.test` with `href` `mailto:info@acme.test`, one named `+351 912 345 678` with `href` `tel:+351912345678`, and no text `mailto:` or `tel:`
**Docs:** `wiki/Documents.md` "Writing text", the **Link** paragraph: with nothing selected, an email or phone link (`mailto:`, `tel:`) shows only the address or the number; a phone link's spaces are taken out of the link, not out of the text · `wiki/Emails.md`: nothing (it points to "Writing text") · `docs/adr/0026-templates-built-from-sections.md`: amend the link rule ("*6.6.0 Step 29:* …") · screenshots: no
**Checks:** `pnpm check:changed --step 29 --e2e e2e/emails.e2e.ts e2e/document-templates.e2e.ts`
**Done when:** a link `mailto:{{company.email}}` or `tel:{{company.phone}}` shows the email or the phone number without `mailto:`/`tel:` in the editor's preview, the sent email and a document, also for a template saved before this step; the links still open the mail program and dial the number
**Commit:** `fix(templates): an email or phone link shows the address, not mailto: or tel:`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 30 - Print setup: no "Files" folding section; the file cards stand under Defaults
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** in a project's print setup and in each project card of a quote, the file cards sit inside a third folding section, **Files**, which is one more click and one more frame for nothing. An uploaded file's card in a quote (`single`) already shows its plates straight under **Defaults**; the other print setups do the same now.
**Read first:** `apps/web/src/components/SliceSetup.tsx` lines 1060-1075 (`expandAll`, `fileCards`) and 1405-1450 (the return: `single`, `fold`) · `e2e/helpers.ts` lines 262-290 (`openSections`, `expandPlates`) · `e2e/project-slicing.e2e.ts` lines 75-95 and 645-660
**Copy from:** `SliceSetup.tsx`, the `single` branch of the return (`{expandAll}{fileCards}` straight under **Defaults**)
**Scope:**
1. `SliceSetup.tsx`, the `fold` return: the `<Collapsible title={t("projects:slicing.files")} defaultOpen>` goes; its content stays where it was, `{added.length > 0 && (<div className="space-y-4">{expandAll}{fileCards}</div>)}`, after the **Defaults** `Collapsible`. Without `fold` (nothing uses it folded off but keep it working) it is the same block.
2. `apps/web/src/locales/en/projects.json`: `slicing.files` goes if nothing else uses it (`pnpm i18n:check` says so); the other `files` keys of that file stay.
3. `e2e/helpers.ts`, `expandPlates`: the lines about a **Files** button go; it presses **Expand all** only. Its JSDoc says the file cards stand under **Defaults** (6.6.0 Step 30).
4. The e2e specs that open the section: `openSections(page, "Print setup", "Files")` becomes `openSections(page, "Print setup")` and `openSections(page, "Files")` is removed, in `e2e/project-slicing.e2e.ts` (lines 80, 91, 653) and anywhere else `rg -n 'openSections\([^)]*"Files"' e2e` finds. Don't touch `"Files"` in `last-saved`, `project-download`, `project-files`, `project-empty-cards`, `upload-conflict` and `v13`: that is the project page's **Files** card (`ProjectFiles.tsx`), not this one.
**i18n:** removed: `projects:slicing.files` (when unused)
**Tests:** e2e `e2e/project-slicing.e2e.ts`, in the test at line 645 (`two.3mf`), after `addFile`: no button named **Files** exactly in the **Print setup** region (`toHaveCount(0)`), and the file's header button is visible right away without opening anything · the other print setup specs pass with the changed helper: `e2e/quote-slicing.e2e.ts`, `e2e/quotes.e2e.ts`, `e2e/auto-slice.e2e.ts`
**Docs:** `wiki/Projects.md` "Print setup" (line ~300: the sections are **Add files** and **Defaults**, then the file cards under them; no **Files** section) and line ~317 ("its card appears under **Defaults**") · `wiki/Quotes.md` "Print setup", the bullet at line ~80 (a project card has **Add files** and **Defaults**, its file cards under them, as an uploaded file's plates) · Grep `wiki/` for "**Files** section" and "**Files** is open" · screenshots: yes, the print setup ones `pnpm screenshots` makes (`wiki-project-edit.png` or the name the route map gives the project edit screen)
**Checks:** `pnpm check:changed --step 30 --e2e e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/quotes.e2e.ts e2e/auto-slice.e2e.ts`
**Done when:** the project print setup and each project card of a quote show **Add files**, **Defaults**, then **Expand all** and the file cards, with no **Files** section to open
**Commit:** `feat(projects): the print setup's file cards under Defaults, no Files section`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 31 - Every folding card: the name on its own full-width line when the card is narrow (Integrations, Sources, project, file and plate cards)
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 30
**Why:** every folding card in the app has the same title row, `FoldHeader`: the Integrations cards (`FoldCard`), the Sources cards (`SourceBlock`), every `Collapsible`, and the quote's and print setup's project, file and plate cards. Its name gets what the buttons, fields and badges leave, so on a phone it is squeezed. Measured (planning probe, 2026-12-21), name width at 320 px: quote project and file cards **0 px** (31 lines), the quote's **Print by hand** 36 px (4 lines), an Integrations card "Demo account with sign-in (mock)" 102 px (4 lines). The fix is in `FoldHeader` itself, for every card, with **no prop to turn it on**: a new card gets it for free. The break is on the **card's own width** (a container query), not the screen's, because the same card is nested deeper in a quote than in a project. A prototype of exactly this Scope was measured: the same names get 154, 103 and 175 px at 320 px, and nothing scrolls sideways.
**Read first:** `apps/web/src/components/FoldHeader.tsx` (all) · `apps/web/src/components/Collapsible.tsx` (all) · `apps/web/src/pages/settings/FoldCard.tsx` lines 85-145 · `apps/web/src/components/SliceSetup.tsx` lines 315-347 (`PickBox`), 1095-1165 (the plate header) and 1335-1400 (the file header, after Step 30) · `apps/web/src/pages/settings/Sources.tsx` lines 128-165 (`SourceBlock`, no change) · `apps/web/src/pages/quotes/QuoteFormPage.tsx`, `PlateGroup` (no change) · `e2e/integrations-fold.e2e.ts` · `e2e/helpers.ts`, `openSources` (line 67) and `hasHorizontalScroll`
**Copy from:** `apps/web/src/pages/settings/AccountSources.tsx` line 813, the `@container` parent with `@…:` variants on its children (Tailwind v4 container queries, no plugin)
**Scope:**
1. `FoldHeader.tsx`, props: `wrapEnd` goes. New `corner?: ReactNode`, "One icon button (the (i) hint, the ⋯ menu): always at the right of the name's line". `end` is for fields, buttons and links, which go under the name on a narrow card. `start` is for what stands before the name and goes under it on a narrow card (a checkbox, a picture). `icon` stays a small icon or avatar inside the button.
2. `FoldHeader.tsx`, the markup. The outer element is `<div className="@container">` around one row `<div className="flex flex-wrap items-center gap-x-2 pr-4 sm:pr-5">`. The row's children, **in this DOM order** (keep the two `div`s and the heading as the row's direct child: `openSources` finds `li > div > div > h3 > button`):
   - `start`, when given: `<div className="order-2 flex shrink-0 items-center gap-3 pb-2 @lg:order-none @lg:pb-0">`.
   - the `Heading`: `order-1 min-w-0 grow text-base @lg:order-none @lg:basis-0`, plus `basis-[calc(100%-3rem)]` with a `corner` or `basis-full` without, plus today's `font-medium` / `font-semibold`.
   - `end`, when given: `<div className="order-3 ml-auto flex items-center gap-2 pb-2 @lg:order-none @lg:py-1">`.
   - `corner`, when given: `<div className="order-1 flex items-center @lg:order-none">`.

   So below 32rem of card width the first line is the name (and the corner icon), the second `start` on the left and `end` on the right; from 32rem up it is one row as today.
3. `FoldHeader.tsx`, inside the button: its class keeps today's, with the padding `pl-3` and then `@lg:pl-1` with a `start` or `sm:pl-4` without. After the chevron and `icon`, one `<span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">` holds the title's `grid min-w-0` span (as today) and then `meta`. So a count or a badge ("1 account", **Error**) stays beside a short name and goes under a long one instead of squeezing it, at any width.
4. `FoldHeader.tsx`, the JSDoc: the 32rem break and why it is on the card's width, what goes in `start`, `icon`, `meta`, `end` and `corner` (6.6.0 Step 31).
5. `Collapsible.tsx`: `end={end}` and `corner={hint && <HintIcon text={hint} />}` instead of the two together in `end`. Its own props don't change.
6. `FoldCard.tsx`: `end={open && action}` and `corner={menu}` instead of the two together in `end`.
7. `SliceSetup.tsx`: `wrapEnd` goes from the plate header and the file header. The plate's thumbnail (the `img` and its empty `span`) moves from `icon` into `start`, after the `PickBox`, in a fragment. From 32rem up a plate's row is then checkbox, picture, chevron, name; a click on the picture no longer folds the card.
8. `SourceBlock` and `PlateGroup` need no change: they get the layout from `FoldHeader`. Keyboard order stays the DOM order.
**i18n:** none
**Tests:** e2e, two new tests; "one row" means that a button's vertical center lies between its heading button's top and bottom:
- `e2e/integrations-fold.e2e.ts`, "an integration card keeps its name readable on a phone": add the `mock-login` source with `app.api("POST", "/api/integrations", { adapterId: "mock-login" })`, open its card ("Demo account with sign-in (mock)"). At 320×900: the heading button is at least the card's width minus 72 px, the ⋯ (`getByLabel("More actions for Demo account with sign-in (mock)", { exact: true })`) is in one row with it, **Add another account**'s `y` is `>=` the heading button's bottom - 1, and `hasHorizontalScroll(page)` is false. Press the ⋯: the bottom of its **Remove integration** button is within 80 px of the ⋯ (the panel is `fixed`; it must still open at its button inside a container). At 1280×900: **Add another account** is in one row with the name.
- `e2e/quote-slicing.e2e.ts`, "quotes: project, file and plate cards keep their names readable on a phone": seed a project folder `Robot arm for the workshop shelf` (copy the setup of the test "quote from a project…"), add it to a new quote and upload `keychain_holder_large_v2.3mf` (`uploadQuoteFile`); open both cards and **Expand all** in the file's card. At 375×900: for the project card and the file card, the heading button is at least the card's width minus 24 px and the remove button's `y` is `>=` its bottom - 1; the first plate's checkbox is below its heading button the same way; **Print by hand**'s heading button is at least its card's width minus 72 px. `hasHorizontalScroll(page)` is false at 375×900 and 320×900. At 1280×900: the project card's remove button and the plate's checkbox are in one row with their names.
- `e2e/project-slicing.e2e.ts`, the test "files and plates fold; only a checkbox picks, and a picked spool shows its color" (line 623) clicks the plate's picture to fold the card, which Scope 7 ends: take the `img, span.size-16` target out of `targets`, and add that a click on the picture (now `first.locator("img, span.size-16").first()`, outside the button) leaves `aria-expanded` and the plate's checkbox as they were. Its comment says name and info.
- The other specs under Checks pass unchanged (they did on the prototype).
**Docs:** `wiki/Integrations.md` (where it describes the cards), `wiki/Quotes.md` "Print setup" and `wiki/Projects.md` "Print setup": one sentence each, "On a narrow screen a card's name takes the first line, with its buttons and fields under it." (Quotes and Projects: "with its checkbox, picture, buttons and fields under it.") · `docs/dev/builder.md` line 29 (the folding section row): add "On a narrow card the name takes its own line by itself: put fields and buttons in `end`, a checkbox or picture in `start`, one icon button in `corner`." · `docs/design-hints.md`, the `Collapsible` bullet: the hint stays at the right of the name's line, also on a narrow card · screenshots: yes, the print setup ones if the plate's picture shows in them (`pnpm screenshots`); check the 375 px look by hand and say so in the Handoff
**Checks:** `pnpm check:changed --step 31 --e2e e2e/integrations-fold.e2e.ts e2e/quote-slicing.e2e.ts e2e/project-slicing.e2e.ts e2e/collapsible-card.e2e.ts e2e/quotes.e2e.ts e2e/responsive.e2e.ts e2e/integrations-add.e2e.ts e2e/integrations-edit.e2e.ts e2e/sources.e2e.ts e2e/sources-table.e2e.ts e2e/accounts.e2e.ts`
**Done when:** on a phone (320 to 480 px) every folding card shows its whole name on the first line, wrapped at words, with only an (i) or ⋯ beside it, and its checkbox, picture, fields and buttons on the line under it: the Integrations cards, the Sources cards, **Print by hand**, and the project, file and plate cards of a quote and a print setup; from a card 512 px wide they are one row; no card passes a prop to get this
**Commit:** `feat(web): a folding card's name on its own line when the card is narrow`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the uploaded file's bullet in `wiki/Quotes.md` was nested under the project's; `FoldHeader`'s JSDoc reworded; a line in builder.md

### Step 32 - Quote: project and file cards in two shades of the accent color, with (PROJECT) or (FILE) before the name
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 31
**Why:** in **Files and plates** a project card and an uploaded file's card look the same, and a project's file has the same kind of name as an uploaded file. The user chose a tinted background from the accent color (the one the user picks in Settings → Appearance, so it follows that and the dark theme): a stronger tint for a project, a fainter one for a file, and a tag before the name.
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`, `PlateGroup`, `ProjectPlates` and the **Files and plates** `Collapsible` (Grep `costs:form.plates`) · `apps/web/src/components/FoldHeader.tsx` (after Step 31) · `apps/web/src/styles.css` lines 1-70 (`--accent`, `--accent-soft`, `--color-accent`) · `e2e/quote-slicing.e2e.ts` and `e2e/quotes.e2e.ts`, every locator listed under Tests
**Copy from:** `apps/web/src/pages/settings/FoldCard.tsx`, the section's `className` built with `cx` from a state (here from the kind)
**Scope:**
1. `FoldHeader.tsx`: a new prop `prefix?: ReactNode`, rendered inside the button's title span, before `title` on the same line (`<span className="wrap-anywhere">{prefix}{title}</span>`). It is part of the heading's text, so the card's accessible name starts with it.
2. `QuoteFormPage.tsx`, `PlateGroup`: a new prop `kind: "project" | "file"` (required). `ProjectPlates` passes `"project"`, the uploaded files' `PlateGroup` `"file"`.
   - The `section`'s background: `bg-accent/15` for a project, `bg-accent/5` for a file, instead of `bg-surface`; the border stays `border-border`. Use `cx` (`../../lib/cx.ts`). The fields, the **Defaults** card and the file and plate cards inside keep their own backgrounds.
   - `prefix`: `<span className="mr-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{t(kind === "project" ? "costs:form.projectTag" : "costs:form.fileTag")}</span>`. The text in the locale is "(Project)" / "(File)"; `uppercase` shows it as (PROJECT) / (FILE), and a screen reader reads the heading as "(Project) 001-Robot arm".
3. Nothing else changes: the remove button's and **Nr. of prints**' labels keep the bare name (`costs:form.removeProject`, `costs:form.quantityOf`).
**i18n:** `costs:form.projectTag` "(Project)" · `costs:form.fileTag` "(File)"
**Tests:** e2e: the card names now start with the tag. Update every locator of a quote's project or uploaded-file card by name, and only those: `openSections(page, "<name>")` → `"(Project) <name>"` or `"(File) <name>"`, `getByRole("region", { name: "<name>" })` the same, in `e2e/quotes.e2e.ts` (lines ~55-61: `002-Shade`, `Hook.3mf`) and `e2e/quote-slicing.e2e.ts` (lines ~89, 118-125, 148-151, 163, 177, 363, 367, 431-457: `001-Benchy`, `Second.3mf`, `Benchy.3mf`) plus Step 31's new test; check each: a `.3mf` name may be a **project's file** card (a `fieldset` inside the project card, not renamed) rather than an uploaded file's card. Links in the quote lines and orders (`001-Lamp`) are not cards: leave them. In `e2e/quote-slicing.e2e.ts`, the test "the Print Setup sections: a project and a file with their number of prints" (Step 26b) gets: the project card's heading text starts with `(Project)` and the file card's with `(File)`; the project card's computed `background-color` differs from the file card's, and neither is the page's `bg-surface` color (compare with the **Print Setup** section's)
**Docs:** `wiki/Quotes.md` "Print setup", the **Files and plates** bullet: a project's card has a stronger tint of the accent color and **(PROJECT)** before its name, an uploaded file's a fainter one and **(FILE)** · screenshots: yes, `quote.png` and `quote-new.png` if the cards show in them (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 32 --e2e e2e/quotes.e2e.ts e2e/quote-slicing.e2e.ts e2e/orders.e2e.ts e2e/route-access.e2e.ts`
**Done when:** in a quote's **Files and plates**, a project card is tinted with the accent color and its name reads "(PROJECT) …", an uploaded file's card is tinted more faintly and reads "(FILE) …", in the light and the dark theme and with another accent color
**Commit:** `feat(quotes): project and file cards told apart by tint and tag`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 33 - Quote: Add project, Select a 3MF file and Upload file as primary buttons when they are the next thing to press
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Sonnet · Medium
**Needs:** none
**Why:** the Print Setup's three action buttons look like every other secondary button, so the next step isn't obvious.
**Read first:** `apps/web/src/pages/quotes/QuoteFormPage.tsx`, the **Project** and **Upload file** `Collapsible`s of the **Print Setup** section (Grep `costs:form.addProject` and `costs:form.selectFile`) · `apps/web/src/components/Button.tsx` (`variants`)
**Copy from:** `Button.tsx`, `variants.primary` (`bg-accent text-accent-fg hover:opacity-90`) and `variants.secondary` (`border border-border bg-surface hover:bg-surface-2`)
**Scope:**
1. **Add project**: `variant="primary"` always (it stays disabled until a project is picked, as today).
2. **Select a 3MF file** (the `<label>` with the hidden input, not a `Button`): primary look while no file is picked (`!picked`), today's secondary look once one is. Build its class with `cx`: the shared part (`inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-1 text-center font-medium focus-within:ring-2 focus-within:ring-accent`, plus `opacity-60` while uploading) and then either `bg-accent text-accent-fg hover:opacity-90` or `border border-border bg-surface hover:bg-surface-2`. Keep a transparent border in the primary look (`border border-transparent`) so the button doesn't change size between the two.
3. **Upload file**: `variant={picked ? "primary" : "secondary"}` (disabled until a file is picked, as today). So exactly one of **Select a 3MF file** and **Upload file** is primary at a time.
**i18n:** none
**Tests:** e2e `e2e/quote-slicing.e2e.ts`, in the test "the Print Setup sections: a project and a file with their number of prints": before a file is picked, **Select a 3MF file**'s label has the class `bg-accent` and **Upload file** hasn't; after picking one, the other way round; **Add project** has `bg-accent`. (`uploadQuoteFile` needs no change)
**Docs:** none (the wiki names the buttons, not their colors) · screenshots: yes, `quote-new.png` (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 33 --e2e e2e/quote-slicing.e2e.ts e2e/quotes.e2e.ts`
**Done when:** **Add project** is a primary button; **Select a 3MF file** is primary until a file is picked, then **Upload file** is primary instead
**Commit:** `feat(quotes): the print setup's next button stands out`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 34 - Quote: a project's file cards in the same accent color as an uploaded file's card
**Status:** verified
**Builder:** Qwen · low · **Verifier:** Sonnet · Medium
**Needs:** Step 32
**Why:** after Step 32 an uploaded file's card in **Files and plates** has a faint tint of the accent color, but the file cards inside a project card are still plain white (`bg-surface`), so the same kind of thing has two looks. `bg-accent/5` can't just be copied to them: it is see-through, and on the project card's own tint (`bg-accent/15`) it would come out darker than the uploaded file's card. So both use one new solid color.
**Read first:** `apps/web/src/styles.css` lines 1-68 (the tokens) · `apps/web/src/components/SliceSetup.tsx`, `SliceSetupProps` (Grep `single?: boolean`), the start of `SliceSetup` (its destructured props) and the file card (Grep `<fieldset key={f.path}`) · `apps/web/src/pages/quotes/QuoteFormPage.tsx`, `PlateGroup` (Grep `bg-accent/5`)
**Copy from:** `styles.css`, `--accent-soft` and `--color-accent-soft` (how a token is declared and registered) · `SliceSetupProps.single` (an optional boolean prop with its comment)
**Scope:**
1. `apps/web/src/styles.css`: in the first `:root` block, after `--accent-soft`, add `--file-card: color-mix(in srgb, var(--accent) 5%, var(--surface));` with a short comment (a quote's file cards: a faint accent tint, solid, so it looks the same on any background). Only there: the dark theme and the other accent colors change `--accent` and `--surface`, and it follows them. In `@theme inline`, after `--color-accent-soft`, add `--color-file-card: var(--file-card);`. This gives the class `bg-file-card`.
2. `QuoteFormPage.tsx`, `PlateGroup`: the section's background for `kind === "file"` is `bg-file-card` instead of `bg-accent/5` (it looks the same as before). The project's stays `bg-accent/15`. Pass the new prop `tintFiles` to its `SliceSetup`.
3. `SliceSetup.tsx`: a new optional prop `tintFiles?: boolean` ("A quote's file cards have the tint of its uploaded files' cards (Step 34)"). The file card's `fieldset` gets `className={cx("min-w-0 rounded-lg border border-border", tintFiles ? "bg-file-card" : "bg-surface")}` (`cx` is already imported). `single` draws no file card, so nothing changes there.
4. Nothing else changes: the **Add files** and **Defaults** cards and the fields keep their backgrounds, the plate cards inside have none of their own and show the file card's, a project's file gets no (FILE) tag, and the project edit page (`SlicingSetup.tsx`) doesn't pass `tintFiles`, so its file cards stay as they are.
**i18n:** none
**Tests:** e2e `e2e/quote-slicing.e2e.ts`, in the test "quote from a project: filled, preset changed, sliced, file added, saved, reopened" (its first test; the project there has a ticked plate, so its file card shows), right after `await openSections(page, "(File) Second.3mf");`: the computed `background-color` of the project's file card, `page.getByRole("region", { name: "(Project) 001-Benchy", exact: true }).getByRole("group", { name: "benchy.3mf", exact: true })`, is the same as that of `page.getByRole("region", { name: "(File) Second.3mf", exact: true })`, and differs from the project card's. Copy the `evaluate((el) => getComputedStyle(el).backgroundColor)` lines from the test "the Print Setup sections: a project and a file with their number of prints", which must still pass unchanged
**Docs:** `wiki/Quotes.md` "Print setup", the **Files and plates** bullet about a project's card: replace its last sentence "Open it for its files." with "Open it for its files, whose cards have the same fainter shade as an uploaded file's." · screenshots: no (no screenshot shows an open project card)
**Checks:** `pnpm check:changed --step 34 --e2e e2e/quote-slicing.e2e.ts e2e/project-slicing.e2e.ts`
**Done when:** in a quote, every file card inside a project card has exactly the color of an uploaded file's card, in the light and the dark theme and with every accent color; the project card around them keeps its stronger tint; the file cards on a project's edit page look as before
**Commit:** `feat(quotes): a project's file cards tinted like an uploaded file's`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.6.0-alpha.8
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.6.0-alpha.8`
**Done when:** every step above is `verified`; `dev` and the tag `v6.6.0-alpha.8` are pushed; the workflow is green; the pre-release is published.

## Release

### Release 6.6.0 - Docs, push & stable release
**Status:** verified
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.6.0`: CHANGELOG (only what changed since the last 6.6.0 pre-release, on top of its entry), version `6.6.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.6.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
