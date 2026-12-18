# 3D Maker Suite - Plan 6.6.0 (open plan)

Only the plan in progress lives here. Earlier plans (4.1.0 to 6.5.0) were removed on 2026-12-16: `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R15).

## How this plan works

Every step runs **plan → build → verify** (details in CLAUDE.md, "Workflow"):

| Stage | Who | Command | Ends with |
|---|---|---|---|
| Plan | Claude (Opus) | `/plan-step <request>` | a step below with Status `todo` |
| Build | the step's **Builder** (usually Qwen, the "Qwen local" profile) | `/clear`, then `/build-step N` | a `wip(...)` commit, Handoff filled, Status `built` |
| Verify | the step's **Verifier** (Claude) | `/clear`, then `/verify-step N` | one conventional commit, Status `verified` (or `rework` with a Fix list) |

- **Status:** `todo` → `built` → `verified`; verify can send a step back as `rework` (Qwen fixes only the Fix list, then verify again). After two rework rounds the Verifier takes the step over.
- **Builder/Verifier** carry the model and the level to type in `/effort` before the command. In the Qwen profile it maps to Qwen's thinking: low = off, medium = low, high = high, xhigh = xhigh.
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

## Release

### Release 6.6.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.6.0`: CHANGELOG (only what changed since the last 6.6.0 pre-release, on top of its entry), version `6.6.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.6.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
