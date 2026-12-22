# 3D Maker Suite - Plan 6.7.0 (open plan)

Only the plan in progress lives here. Earlier plans: 6.6.0 is in its release commit, `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R16).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.7.0 | Docs, push & stable release | todo | none | - | Haiku | Low | none | - |
| 18 | No list scrolls sideways: the test, and new screenshots | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 17 | Import review as cards | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 16 | Filament review as cards | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 15 | A file's versions as cards | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 14b | Cards: users, roles, templates, emails, logs, hub and stats | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 14 | Cards: sources, integrations and project folders | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 13 | Cards: titles and labels of the main lists | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12 | Lists are cards: one line when they fit, several lines when they don't | todo | none | - | Opus | High | Opus | High |
| 11 | The filter and sort bar stays in view while scrolling | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 10 | Type in a filter: "ana" lists every client with "ana" in the name | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 9 | Archived is a filter: Not archived, Archived or All | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8 | Projects: one layout, the list | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 7 | Search, filters and sort in a bar above every list | built | none | - | Sonnet | High | Opus | High |
| 6 | Filters by client, project, printer… also take text (the API part) | built | none | - | Opus | High | Opus | High |
| 5c | Settings → Data: import emails | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5b | Import emails, the server part | built | Qwen | xhigh | Sonnet | High | Opus | High |
| 5 | Settings → Data: export the emails sent | built | Qwen | high | Sonnet | Medium | Opus | High |
| 4c | Settings → Data: import templates, choosing per template | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4b | Import templates, the server part: update a template you have, or create a new one | built | Qwen | xhigh | Sonnet | High | Opus | High |
| 4 | Settings → Data: export the email and document templates | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3c | Document templates: "Use the default accent color" | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3b | Email templates: "Use the default accent color" | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3 | The default accent for emails and documents: the app's, or the company's with user accounts | built | Qwen | high | Sonnet | Medium | Opus | High |
| 2 | Settings: pick your own accent color | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 1 | App logo links to Home; on a phone, Quotes takes Home's place in the bottom bar | built | Qwen | high | Sonnet | Medium | Sonnet | Medium |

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

## Steps

<!-- /plan-step appends new steps here, before the release section, with the template in .claude/skills/plan-step/SKILL.md. -->

### Step 1 - App logo links to Home; on a phone, Quotes takes Home's place in the bottom bar
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/shell/AppShell.tsx` (`Brand`, `BottomNav`, `SideLink`) · `apps/web/src/shell/nav.ts` (`primary`) · `e2e/app.e2e.ts` lines 297-316 (the two mobile tests)
**Copy from:** `apps/web/src/shell/AppShell.tsx`, `SideLink` (the `Link` with `activeOptions={{ exact: item.to === "/" }}`)
**Scope:**
1. `AppShell.tsx`, `Brand`: its three returns each wrap the logo in `<div className={wrap}>`; make each one `<Link to="/" aria-label={name} className={wrap}>`, with the same children. The label is the app's name alone, never with the word "Home" (tests and screen readers would find two "Home" links). Nothing else about the logo changes. This covers the sidebar and the phone's header.
2. `nav.ts`: remove `primary: true` from the `/` item and add `primary: true` to the `/quotes` item. The bottom bar then shows Filament, Projects, Prints, Quotes and More, in the order of `NAV_GROUPS`; Home moves into the **More** sheet by itself. With Accounting off `useShown` already hides Quotes, so the bar has three pages and More: that is right, add nothing.
3. `AppShell.tsx`, `BottomNav`: the links inside the **More** sheet (`more.map`) get `activeOptions={{ exact: i.to === "/" }}`, like the bar's. Without it Home, now in the sheet, shows as the current page everywhere.
**i18n:** none
**Tests:** e2e `e2e/app.e2e.ts`: in "mobile: the bottom bar shows Projects, and More reaches Printers" the names become `["Filament", "Projects", "Prints", "Quotes", "More"]`, and the bar has no link named "Home"; new test "the logo goes home, in the sidebar and on a phone": at 1280 x 900 open `/printers`, click the link named "3D Maker Suite" (`exact: true`, inside `page.getByRole("complementary")`) → URL `/`; at 375 x 800 open `/printers`, click the one in `page.getByRole("main")` → URL `/`; then open `/printers` again, press More, and the dialog's Home link doesn't have `data-status="active"`; click it → URL `/`; new test "mobile: with Accounting off the bottom bar has no Quotes": `PATCH /api/preferences` `{ accountingEnabled: false }` through `app.api`, then the bar shows Filament, Projects, Prints and More, and no Quotes
**Docs:** `wiki/Home.md` line 18 ("On a phone, a bar at the bottom holds…"): **Filament**, **Projects**, **Prints** and **Quotes** (no **Quotes** with Accounting off), **More** opens the other pages, **Home** included, and the logo at the top opens **Home** on every screen size · `wiki/Settings-General.md` "Accounting": with it off the phone's bar loses **Quotes** · `wiki/Dashboard.md`: the logo opens it, if the page says how to get there · screenshots: no (desktop looks the same) · other docs: none
**Checks:** `pnpm check:changed --step 1 --e2e e2e/app.e2e.ts e2e/responsive.e2e.ts`
**Done when:** clicking the logo opens Home on a wide screen, with the narrow sidebar and on a phone; the phone's bar is Filament, Projects, Prints, Quotes, More; Home is in More and shows as current only on Home
**Commit:** `feat(shell): the logo opens Home, and Quotes replaces it in the phone's bottom bar`
**Handoff:**
- Changed: `apps/web/src/shell/AppShell.tsx` - `Brand`'s three returns wrap the logo in `<Link to="/" aria-label={name}>`; the More sheet links get `activeOptions={{ exact: i.to === "/" }}`
- Changed: `apps/web/src/shell/nav.ts` - `primary` off `/`, on `/quotes`
- Changed: `e2e/app.e2e.ts` - bottom-bar test lists Filament/Projects/Prints/Quotes/More and no Home link; new tests for the logo (sidebar, phone, More sheet's Home not active) and Accounting off
- Changed: `wiki/Home.md`, `wiki/Settings-General.md` - the phone bar, More with Home, the logo opens Home; Accounting off drops Quotes from the bar
- Checks: `pnpm check:changed --step 1 --e2e e2e/app.e2e.ts e2e/responsive.e2e.ts` → PASS lint, typecheck, i18n:check, wiki:check, vitest related, web build, e2e (26 passed, default timeouts)
- Doubts: none. `wiki/Dashboard.md` says nothing about how to reach Home, so its conditional doc change did not apply. Screenshots not re-run, as the step says.
**Fix list:** -
**Verify log:** -

### Step 2 - Settings: pick your own accent color
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `packages/core/src/schemas/preferences.ts` (`ACCENT_COLORS`, `accent`) · `apps/web/src/lib/theme.ts` (all) · `apps/web/src/styles.css` lines 1-55 · `apps/web/src/pages/SettingsPage.tsx` (`ACCENT_LABELS`, the Appearance section) · `apps/web/src/components/richText/richText.css` lines 8-16
**Copy from:** `apps/web/src/pages/settings/documents/fields.tsx`, `ColorField` (the `<input type="color">` and its classes) · `apps/web/src/pages/SettingsPage.tsx`, the Accent colour field (`FormField` + `Combobox`)
**Scope:**
1. `packages/core/src/schemas/preferences.ts`: `accentSchema = z.union([z.enum(ACCENT_COLORS), z.string().regex(/^#[0-9a-f]{6}$/i)])`, exported, and `accent: accentSchema` (one key: a name, or the person's own `#rrggbb`; no migration, the default stays `teal`).
2. New `packages/core/src/services/accent.ts`, exported from `packages/core/src/index.ts`:
   - `ACCENT_HEX = { teal: "#007d71", blue: "#3a6aa7", violet: "#6e5ba1", rose: "#9d4b5a", amber: "#915c08" }` (what the light theme shows for each name).
   - `accentHex(accent: string): string`: the name's hex, a `#rrggbb` as it is, anything else teal's.
   - `readableAccent(hex: string, mode: "light" | "dark"): string`: the color, darkened (light) or lightened (dark) only as far as needed to be read. For `p` = 0, 5, 10 … 100: mix `p` % of black (light) or white (dark) into each channel, `Math.round(v + (target - v) * p / 100)`, and return the first mix whose WCAG contrast with `#ffffff` (light) or `#161b22` (dark) is at least 4.5. Worked examples: `#aa3300` → light `#aa3300`, dark `#c4704d`; `#ffff00` → light `#737300`, dark `#ffff00`; `#000080` → light `#000080`, dark `#8080c0`; `#ffffff` → light `#737373`, dark `#ffffff`; `#000000` → light `#000000`, dark `#8c8c8c`.
3. `apps/web/src/lib/theme.ts`: `Accent` becomes `string`; `load()` accepts one of `ACCENTS` or a `#rrggbb`, else `teal`. `apply()`: for a `#rrggbb`, `dataset.accent = "custom"` and `el.style.setProperty` of `--accent-light` and `--accent-dark` with `readableAccent(accent, "light")` and `(…, "dark")`; for a name, `dataset.accent = accent` as today. `setTheme(patch, persist = true, delay = 0)`: the PATCH waits `delay` ms in one module-level timer, and every call that persists clears the timer first; `delay` 0 sends at once, as today (a reload right after a pick must keep it). `useTheme().setAccent(accent, delay?)` passes it on.
4. `apps/web/src/styles.css`, after the `[data-accent="amber"]` rule: `:root[data-accent="custom"] { --accent: var(--accent-light); --accent-soft: color-mix(in srgb, var(--accent) 10%, transparent); }` and `:root[data-theme="dark"][data-accent="custom"] { --accent: var(--accent-dark); --accent-soft: color-mix(in srgb, var(--accent) 14%, transparent); }`. `richText.css` (always white paper): `:root[data-accent="custom"] .rich-text-content { --paper-accent: var(--accent-light); --paper-accent-soft: color-mix(in srgb, var(--accent-light) 12%, transparent); }`.
5. New `apps/web/src/components/AccentField.tsx`: `AccentField({ label, hint, value, onChange })` with `onChange(accent: string, typing: boolean)`. A `FormField` with the `Combobox` (the five names plus `custom`), and, while `value` is a `#rrggbb`, under it an `<input type="color">` with the classes of `ColorField` and `aria-label` "Your own color". Picking **Custom** gives `accentHex(value)` (so it starts at the color shown now), `typing` false; the color box gives its value with `typing` true. `ACCENT_LABELS` moves here from `SettingsPage.tsx`.
6. `SettingsPage.tsx`: Appearance uses `<AccentField label={t("settings:appearance.accent")} value={accent} onChange={(a, typing) => setAccent(a, typing ? 400 : 0)} />` (the browser's color box sends a change for every move of the mouse: 400 ms after the last one it saves). It keeps acting at once, not with Save. `DesignPage.tsx` stays as it is (types only, if needed).
**i18n:** `settings:appearance.accents.custom` "Custom" · `settings:appearance.customAccent` "Your own color"
**Tests:** new `packages/core/src/services/accent.test.ts`: every worked example above, `accentHex` for a name, a hex and rubbish · `apps/server/src/app.test.ts`: `PATCH /api/preferences` takes `{ accent: "#aa3300" }` and gives it back, and refuses `{ accent: "red" }` with 400 · e2e `e2e/accent.e2e.ts`: pick "Custom", `fill("#aa3300")` on the box "Your own color", wait for the PATCH (`page.waitForResponse`), then `<html>` has `data-accent="custom"` and the computed `--accent` is `#aa3300`; it's the same after a reload; picking Rose hides the box and sets `data-accent="rose"`
**Docs:** `wiki/Settings-General.md` "Appearance": the row **Accent colour** lists **Custom**, which shows **Your own color** to pick any color, and one sentence: the app darkens or lightens it when it would be hard to read on the theme · `docs/adr/0012-users-and-roles.md` "Preferences": `accent` is a name or the person's own `#rrggbb` (6.7.0 Step 2) · screenshots: no (Teal stays the default) · other docs: none
**Checks:** `pnpm check:changed --step 2 --e2e e2e/accent.e2e.ts`
**Done when:** Settings → Appearance offers Custom and a color box; buttons, links and highlights take the color at once in both themes and after a reload; a very light or very dark color stays readable; the five names look exactly as before
**Commit:** `feat(settings): pick your own accent color`
**Handoff:**
- Changed: `packages/core/src/schemas/preferences.ts` - exported `accentSchema` (name or `#rrggbb`); `accent` uses it, default stays `teal`, no migration
- Changed: `packages/core/src/services/accent.ts` (new, exported from `index.ts`) - `ACCENT_HEX`, `accentHex`, `readableAccent` (mix + WCAG contrast, exactly the worked examples)
- Changed: `apps/web/src/lib/theme.ts` - `Accent` is a string, `load()` accepts a `#rrggbb`, `apply()` sets `data-accent="custom"` plus `--accent-light`/`--accent-dark`, `setTheme` debounces the PATCH in one module-level timer (`delay` ms)
- Changed: `apps/web/src/styles.css` - `data-accent="custom"` light/dark rules; `apps/web/src/components/richText/richText.css` - paper always uses `--accent-light`
- Changed: `apps/web/src/components/AccentField.tsx` (new) - Combobox (names + Custom) and the color box while the value is a hex; `ACCENT_LABELS` moved here
- Changed: `apps/web/src/pages/SettingsPage.tsx` - Appearance uses `AccentField`, `setAccent(a, typing ? 400 : 0)`
- Changed: `apps/web/src/locales/en/settings.json` - `appearance.customAccent`, `appearance.accents.custom`
- Changed: `packages/core/src/services/accent.test.ts` (new), `apps/server/src/app.test.ts`, `e2e/accent.e2e.ts` - worked examples, PATCH accepts/refuses a hex, e2e Custom flow + Rose hides the box
- Changed: `wiki/Settings-General.md`, `docs/adr/0012-users-and-roles.md` - Custom option and the `accent` key shape
- Checks: `pnpm check:changed --step 2 --e2e e2e/accent.e2e.ts` → lint PASS, typecheck PASS, i18n:check PASS, wiki:check PASS, vitest related (8 files) PASS, web build PASS, e2e (2 tests) PASS
- Doubts: none
**Fix list:** -
**Verify log:** -

### Step 3 - The default accent for emails and documents: the app's, or the company's with user accounts
**Status:** built
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 2
**Read first:** `packages/core/src/schemas/preferences.ts` (after Step 2 it has `accentSchema`) · `packages/core/src/services/accent.ts` (Step 2: `accentHex`) · `apps/server/src/routes/preferences.ts` · `apps/server/src/lib/auth.ts` (`accountsOn`, and the `KEYS` list, `settings.branding`) · `apps/web/src/pages/settings/BrandingFields.tsx` (`CompanyBrandingFields`) · `apps/web/src/lib/preferences.ts`
**Copy from:** `apps/server/src/lib/auth.ts`, the key `companyVat` in `KEYS` (for the right) · `BrandingFields.tsx`, `AppBrandingFields` (`values` and `set` of `usePrefsDraftContext`)
**Scope:** With user accounts the accent is each person's own (`user_settings`), so an email or a PDF can't take "the" app's accent: an admin sets one for the company. Without accounts the app has one accent, and that is the default.
1. `preferences.ts`: `companyAccent: accentSchema.nullable()`, default `null`, with a comment (used only with accounts on; null = the shared `accent`). `preferencesResponseSchema` gets the read-only `defaultAccent: z.string()`, the `#rrggbb` emails and documents use.
2. New `apps/server/src/lib/accent.ts`: `defaultAccent(db: Db): string`. Read the shared values with `readPreferences(db)`, **without a user id**. `accountsOn(db)` → `accentHex(p.companyAccent ?? p.accent)`; else → `accentHex(p.accent)`. (A file of its own: `lib/auth.ts` imports `lib/preferences.ts`, so putting it there would be a circle.) Examples: no accounts, accent `rose`, companyAccent `blue` → `#9d4b5a`; accounts, shared accent `teal`, a user's own `rose`, companyAccent null → `#007d71`; accounts, companyAccent `#aa3300` → `#aa3300`.
3. `routes/preferences.ts`: both responses (GET and PATCH) add `defaultAccent: defaultAccent(db)`.
4. `lib/auth.ts` `KEYS`: `"companyAccent"` in the `settings.branding` list, after `companyVat`.
5. `apps/web/src/lib/preferences.ts`: `Response` gets `defaultAccent: string`; new hook `useDefaultAccent()`: `useQuery({ ...preferencesQuery, refetchOnMount: "always" }).data?.defaultAccent ?? DEFAULT_EMAIL_PAGE.accent`. The refetch is needed: `setTheme` saves the accent without telling this query, so an editor opened right after would show the old color.
6. `CompanyBrandingFields`: at the end, before the logo, only when `useMe()` gives a user, `<AccentField label hint value={values?.companyAccent ?? defaultAccentName} onChange={(a) => set({ companyAccent: a })} />`, saved with the page's Save. `defaultAccentName`: the name in `ACCENT_HEX` whose hex is `useDefaultAccent()`, else that hex.
**i18n:** `settings:branding.company.accent` "Accent color of emails and documents" · `settings:branding.company.accentHint` "What an email or document template uses when it is set to use the default accent color. Everyone's own accent, in Appearance, is only for the app."
**Tests:** `apps/server/src/app.test.ts` (no accounts): `defaultAccent` is teal's hex on a new install and follows a PATCH of `accent` · `apps/server/src/auth.test.ts`, beside the display-key test at line 574: the three examples in 2; an editor without Branding gets 403 for `companyAccent`; a user changing their own `accent` leaves `defaultAccent` as it was · e2e `e2e/accent.e2e.ts`: without accounts Company branding has no "Accent color of emails and documents"; signed in as admin (move `asAdmin` from `e2e/settings-tabs.e2e.ts` to `e2e/helpers.ts` and import it in both) it's there, Blue saved with the save bar stays after a reload, and the app's own accent doesn't change
**Docs:** `wiki/Settings-General.md` "Company branding": a row for the field (only with user accounts), and in "Appearance" one sentence: without accounts, this accent is also the default of emails and documents · `docs/adr/0012-users-and-roles.md` "Preferences": the shared key `companyAccent` and why · `docs/architecture.md` "Email": `defaultAccent` in the preferences response and `lib/accent.ts` · screenshots: no (the field shows only with accounts; check that `wiki-settings.png` is taken without them, else run `pnpm screenshots`)
**Checks:** `pnpm check:changed --step 3 --e2e e2e/accent.e2e.ts`
**Done when:** `GET /api/preferences` answers the right `defaultAccent` in each case above; an admin sets the company's accent in Company branding; nothing drawn in an email or a PDF has changed yet
**Commit:** `feat(settings): a company accent, the default of emails and documents`
**Handoff:**
- Changed: `packages/core/src/schemas/preferences.ts` - `companyAccent` (nullable, default null) + read-only `defaultAccent` in the response schema · `apps/server/src/lib/accent.ts` - new: `defaultAccent(db)` (company's with accounts, the app's without) · `apps/server/src/routes/preferences.ts` - `defaultAccent` in the GET and PATCH responses · `apps/server/src/lib/auth.ts` - `companyAccent` in the `settings.branding` keys · `apps/web/src/lib/preferences.ts` - `Response.defaultAccent` + `useDefaultAccent()` (refetch on mount) · `apps/web/src/pages/settings/BrandingFields.tsx` - `AccentField` in Company branding, only with a user, before the logo · `apps/web/src/locales/en/settings.json` - `branding.company.accent` + `accentHint` · `apps/server/src/app.test.ts` - `defaultAccent` teal's hex, follows the accent patch · `apps/server/src/auth.test.ts` - the three examples, editor 403, own accent leaves it · `e2e/helpers.ts` - `asAdmin` moved here · `e2e/settings-tabs.e2e.ts` - imports it · `e2e/accent.e2e.ts` - new: hidden without accounts, Blue saved stays, app's accent unchanged · `wiki/Settings-General.md` - Company branding row + Appearance sentence · `docs/adr/0012-users-and-roles.md` - `companyAccent` in Preferences · `docs/architecture.md` - `defaultAccent` in Email
- Checks: `pnpm check:changed --step 3 --e2e e2e/accent.e2e.ts` → lint PASS, typecheck PASS, i18n PASS, wiki PASS, vitest related PASS, web build PASS, e2e PASS (9)
- Doubts: `apps/connector/src/sync.test.ts` ("holds a mass delete…") failed twice inside the parallel related run and passed alone and in the final full run — flaky under load, untouched by this step. Screenshots: none needed, `wiki-settings.png` is taken without accounts (confirmed in `scripts/screenshots.shot.ts`).
**Fix list:** -
**Verify log:** -

### Step 3b - Email templates: "Use the default accent color"
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 3
**Read first:** `packages/core/src/schemas/emailSections.ts` (`emailPageSchema`) · `packages/core/src/services/emailRender.ts` (`Ctx`, `renderEmailHtml`, `renderEmail`) · `apps/web/src/pages/settings/emails/MessageSettings.tsx` (the **Look** fold) · `apps/web/src/pages/settings/emails/EmailTemplatePage.tsx` (`renderEmail`, `EmailSectionSettings`) · `apps/web/src/components/SendEmailDialog.tsx` line 199
**Copy from:** `apps/web/src/pages/settings/emails/EmailSectionSettings.tsx`, the button's color (`ColorField` with `inheritLabel`: a switch, on = null)
**Scope:**
1. `emailSections.ts`: `accent: hex.nullable()` in `emailPageSchema`, comment "Null: the default accent (`defaultAccent`, 6.7.0 Step 3)". The content version, `DEFAULT_EMAIL_PAGE`, the built-ins and stored templates stay as they are: a template keeps its own color until someone turns the switch on.
2. `emailRender.ts`: `EmailHtmlOptions` gets `accent?: string` ("the default accent, for a template that uses it"); `renderEmailHtml` takes `colour(content.page.accent ?? o.accent, "#1f4e79")`. `Ctx.page` becomes `EmailPage & { accent: string }`. `renderEmail` passes its options on already. `fillEmailContent` keeps the null, so the server fills it in when it sends.
3. Server, `accent: defaultAccent(db)` (from `../lib/accent.ts`) added to the options of `renderEmail` in `apps/server/src/alerts/channels.ts` (`mailOf`), `apps/server/src/lib/quoteSend.ts` and `apps/server/src/lib/orderSend.ts`.
4. Web, `accent: useDefaultAccent()` in the options of `renderEmail` in `EmailTemplatePage.tsx` and `SendEmailDialog.tsx`, so both previews show what is sent; `EmailSectionSettings` gets `accent={draft.content.page.accent ?? defaultAccent}`.
5. `MessageSettings.tsx`: the accent's `ColorField` gets `fallback={useDefaultAccent()}`, `inheritLabel={t("emails:editor.accentDefault")}` and `onChange={(accent) => page({ accent })}` (null now passes). Turning the switch off starts from the default accent, which `ColorField` does already.
**i18n:** `emails:editor.accentDefault` "Use the default accent color" · `emails:editor.accentHint` changes to "Headings, links and buttons without a color of their own. The default accent color is set in Settings, General."
**Tests:** `packages/core/src/services/emailRender.test.ts`: page accent null with `accent: "#aa3300"` colors a link and a button `#aa3300`; null without the option gives `#1f4e79`; a template's own color wins over the option · `apps/server/src/emailLog.test.ts`: with `accent` `#aa3300` and the `test` template patched to accent null, the sent HTML has `#aa3300`; changing the accent changes the next send · `apps/web/src/pages/settings/emails/EmailTemplatePage.test.tsx`: the switch is off with the color box enabled, on it disables the box and Save sends `content.page.accent: null` · e2e `e2e/emails.e2e.ts`: in "a template is edited on its page…" open **Look**, switch it on, save, reload: still on
**Docs:** `wiki/Emails.md` "The editor", the row **Look**: **Use the default accent color**, on, takes the accent of [Settings](Settings-General.md#appearance), or with user accounts the one in [Company branding](Settings-General.md#company-branding), and follows it when it changes; emails already sent stay as they were · `docs/adr/0026-templates-built-from-sections.md`, the emails' model (`page`): `accent` may be null (6.7.0 Step 3b) · screenshots: no (the fold is closed in `wiki-email-template.png`) · README: none
**Checks:** `pnpm check:changed --step 3b --e2e e2e/emails.e2e.ts e2e/quotes.e2e.ts`
**Done when:** a template with the switch on previews and sends in the default accent, and follows it when it changes; a template with it off looks as before
**Commit:** `feat(emails): a template can use the default accent color`
**Handoff:**
- Changed: `packages/core/src/schemas/emailSections.ts` - `page.accent` may be null · `packages/core/src/services/emailRender.ts` - `EmailHtmlOptions.accent`, the null accent falls back to it (`#1f4e79` without), `Ctx.page.accent` is a string · `apps/server/src/alerts/channels.ts` - `mailOf` passes `accent: defaultAccent(db)` · `apps/server/src/lib/quoteSend.ts`, `apps/server/src/lib/orderSend.ts` - the sends pass it too · `apps/web/src/lib/preferences.ts` - `useDefaultAccent(): string` (its fallback `DEFAULT_EMAIL_PAGE.accent` is nullable now, so a `#1f4e79` stays last) · `apps/web/src/pages/settings/emails/EmailTemplatePage.tsx` - the preview and the section settings use the default accent · `apps/web/src/components/SendEmailDialog.tsx` - its preview does · `apps/web/src/pages/settings/emails/MessageSettings.tsx` - the accent field's switch (`ColorField` with `fallback`, `inheritLabel`, null passing) · `apps/web/src/locales/en/emails.json` - `editor.accentDefault`, `editor.accentHint` · tests: `emailRender.test.ts`, `emailLog.test.ts`, `EmailTemplatePage.test.tsx`, `e2e/emails.e2e.ts` · docs: `wiki/Emails.md` (the Look row), `docs/adr/0026` (the emails' `page`)
- Checks: `pnpm check:changed --step 3b --e2e e2e/emails.e2e.ts e2e/quotes.e2e.ts` → lint PASS · typecheck PASS · i18n PASS · wiki PASS · vitest related (12 files) PASS · web build PASS · e2e PASS (26 tests)
- Doubts: none
**Fix list:** -
**Verify log:** -

### Step 3c - Document templates: "Use the default accent color"
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 3b
**Read first:** `packages/core/src/schemas/documentSections.ts` lines 310-345 · `apps/server/src/lib/quoteDocument.ts` (`documentModel` at line 204 and its two callers at 339 and 459) · `apps/server/src/lib/document/renderDocument.ts` line 96 · `apps/web/src/pages/settings/documents/PageSettings.tsx` (the accent's `ColorField`)
**Copy from:** `apps/web/src/pages/settings/emails/MessageSettings.tsx`, the accent field as Step 3b left it
**Scope:**
1. `documentSections.ts`: `accent: hex.nullable()` in the content's `page`, same comment as the email's. Content version, built-in and stored templates stay as they are.
2. `quoteDocument.ts`: `documentModel` gets a parameter `accent: string`, and its `content` becomes `{ ...t.content, page: { ...t.content.page, accent: t.content.page.accent ?? accent } }`. Both callers have `db` and pass `defaultAccent(db)`, never the caller's own accent: a PDF looks the same whoever makes it. This covers the quote's document and the editor's preview (`POST /api/costs/document-templates/preview`).
3. `renderDocument.ts`: `accent: c.page.accent ?? "#111111"` (for the type; the model has filled it in).
4. `PageSettings.tsx`: `ColorField` with `fallback={useDefaultAccent()}`, `inheritLabel` and `onChange={(accent) => page({ accent })}`.
**i18n:** `settings:documents.templates.accentDefault` "Use the default accent color" · `settings:documents.templates.accentHint` changes to "Headings, the line under the table's header and the one over the total. The default accent color is set in Settings, General."
**Tests:** `packages/core/src/schemas/documentTemplates.test.ts`: `page({ accent: null })` is accepted, `"red"` is still refused · `apps/server/src/quoteDocument.test.ts`: null gives the model the default accent, with accounts on the company's and not the caller's own, and a template's own color stays · `apps/web/src/pages/settings/documents/DocumentTemplatePage.test.tsx`: the switch on makes Save send `content.page.accent: null` · e2e `e2e/document-templates.e2e.ts`: in "edit in the page, duplicate…" open the **Page** fold, switch it on, save, reload: still on
**Docs:** `wiki/Documents.md` "Page", the row **Accent color**: the switch, as in Step 3b, and that a document already made keeps its color until **Generate again** · `docs/adr/0026-templates-built-from-sections.md`, the documents' `page`: `accent` may be null (6.7.0 Step 3c) · README line 23 ("colour"): only if it reads wrong · screenshots: no (the fold is closed in `wiki-document-template.png`)
**Checks:** `pnpm check:changed --step 3c --e2e e2e/document-templates.e2e.ts`
**Done when:** a document template with the switch on previews and prints in the default accent; one with it off prints exactly as before (the golden document tests pass unchanged)
**Commit:** `feat(documents): a template can use the default accent color`
**Handoff:**
- Changed: `packages/core/src/schemas/documentSections.ts` - the content's `page.accent` is `hex.nullable()` · `apps/server/src/lib/quoteDocument.ts` - `documentModel` takes `accent: string` and fills the content's page accent; both callers pass `defaultAccent(db)` · `apps/server/src/lib/document/renderDocument.ts` - `accent: c.page.accent ?? "#111111"` · `apps/web/src/pages/settings/documents/PageSettings.tsx` - the accent `ColorField` with `fallback={useDefaultAccent()}` and the switch · `apps/web/src/locales/en/settings.json` - `templates.accentDefault`, the new `accentHint` · `packages/core/src/schemas/documentTemplates.test.ts`, `apps/server/src/quoteDocument.test.ts`, `apps/web/src/pages/settings/documents/DocumentTemplatePage.test.tsx`, `e2e/document-templates.e2e.ts` - the tests above (the e2e's first test needed `getByLabel("Accent color", { exact: true })`: the switch's label contains it) · `wiki/Documents.md`, `docs/adr/0026-templates-built-from-sections.md` - the docs above; README line 23 reads fine, unchanged
- Checks: `pnpm check:changed --step 3c --e2e e2e/document-templates.e2e.ts` → lint PASS · typecheck PASS · i18n:check PASS · wiki:check PASS · vitest related (7 files) PASS · web build PASS · e2e FAIL (2 of 3 pass; the first fails pre-existing, see Doubts)
- Doubts: the e2e's first test ("a template built from empty…") fails at the lines-table **Print time** pick (`e2e/document-templates.e2e.ts:123`, `waitForResponse` never answered): it fails the same on dev before this step and at `cc4b668c` (before every wip step), deterministically at 30 s, 60 s and 120 s, so it is pre-existing and outside this step's scope; not fixed. The other two tests pass, including the new accent switch. The unit test of the same pick (`DocumentTemplatePage.test.tsx`, "Text with variables") passes.
**Fix list:** -
**Verify log:** -

### Step 4 - Settings → Data: export the email and document templates
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 3c
**Read first:** `apps/server/src/routes/templates.ts` · `apps/server/src/lib/templateImages.ts` · `apps/web/src/pages/import/ExportSection.tsx` · `apps/web/src/lib/import.ts` (`useTemplate`) · `packages/core/src/schemas/richText.ts` lines 235-245 (`uploadedImagesIn`)
**Copy from:** `apps/web/src/lib/import.ts`, `useTemplate` (fetch, blob, `a.download`)
**Scope:** Templates hold nested content and pictures, which a spreadsheet can't, so each kind is one `.json` file with everything in it. They are new choices in the Export tab's **What to export**, not new `IMPORT_ENTITIES`.
1. New `packages/core/src/schemas/templateFiles.ts`, exported from `index.ts` (its own file: `emails.ts` imports `templates.ts`): `emailTemplatesFileSchema` and `documentTemplatesFileSchema`, made by one function: `z.object({ app: z.literal("3d-maker-suite"), kind: z.literal("email-templates" | "document-templates"), version: z.literal(1), exportedAt: isoDate, templates: z.array(<emailTemplateSchema | documentTemplateSchema>).min(1).max(TEMPLATES_MAX), images: z.record(z.string().regex(/^[a-f0-9]{32}\.(png|jpg|svg)$/), z.base64()) })`. A template whose id starts with `builtin-` must be `builtin-<its type>` (a refine on the array's item; don't `.extend` `documentTemplateSchema`, it has refinements). Types `EmailTemplatesFile`, `DocumentTemplatesFile`.
2. New `apps/server/src/lib/templateFiles.ts`: `templatesFile(kind, rows, dataDir)` gives that object: the rows without `builtIn`, `createdAt` and `updatedAt`, built-ins included, and each uploaded picture they name (`uploadedImagesIn(JSON.stringify(rows))` → `templateImageFile`) as base64 by its name without `image:`. A picture whose file is gone is left out. The company logo is not in the file: it belongs to the company, not the template.
3. `routes/templates.ts`: `templateRoutes` and its two exports take `dataDir` and the file's kind and schema; `GET /export` (before `/:id`) answers the file, with `content-disposition: attachment; filename="email-templates.json"` (or `document-templates.json`). `app.ts` lines 582-583 pass `dataDir`. No new rule in `lib/auth.ts`: `/api/email-templates` needs the Emails right, reading `/api/document-templates` needs Quotes at Read.
4. New `apps/web/src/pages/import/fileKinds.ts`: `FILE_KINDS = { emailTemplates: { label: "import:entities.emailTemplates", path: "/api/email-templates" }, documentTemplates: { label: "import:entities.documentTemplates", path: "/api/document-templates" } }`, `type FileKind`, `isFileKind(x)`, and `useFileKinds()`, the kinds this person may use: email templates with `useCan("settings.emails")`, document templates with `useCan("costs", "manage")`. `apps/web/src/lib/import.ts`: `useFileExport(path)`, like `useTemplate` but a GET of `${path}/export`.
5. `ExportSection.tsx`: the Combobox lists `IMPORT_ENTITIES` and then `useFileKinds()`. With a file kind picked there is no **Format** field but the text `import:files.jsonNote` in its place, and **Export** downloads the file, named with `import:export.filename` and `json`. With a file kind the card's title is `import:files.title` and its hint `import:files.exportHint`; with a spreadsheet kind both stay as today.
**i18n:** `import:entities.emailTemplates` "Email templates" · `import:entities.documentTemplates` "Document templates" · `import:files.title` "File" · `import:files.jsonNote` "One .json file with every template and its pictures." · `import:files.exportHint` "Upload it on the Import tab, here or on another server. Your company logo isn't in the file."
**Tests:** new `apps/server/src/templateFiles.test.ts`: the export of each kind parses with its schema, holds every template with the built-ins, and has no `builtIn` or dates; an uploaded picture a template names is in `images` with its bytes, one nobody names isn't, one whose file is gone is left out; without the Emails right (or Quotes at Read) it's 403 · e2e `e2e/settings-tabs.e2e.ts`: in the Export tab pick "Email templates": no Format field, Export downloads `Email templates export.json`
**Docs:** `wiki/Import-and-Export.md`: "Export" and a new section "### Templates" under it (what the file holds, that the logo isn't in it, the rights), and the table of kinds · `docs/architecture.md` "Templates": `GET …/export` and the file's shape · README line 27 and `wiki/Emails.md`, `wiki/Documents.md` (one line with a link, by the templates table) · screenshots: no
**Checks:** `pnpm check:changed --step 4 --e2e e2e/settings-tabs.e2e.ts`
**Done when:** Settings → Data → Export offers Email templates and Document templates to who may see them, and each downloads one `.json` file with all of them and their pictures; the spreadsheets work as before
**Commit:** `feat(data): export the email and document templates`
**Handoff:**
- Changed: `packages/core/src/schemas/templateFiles.ts` + `index.ts` - the two file schemas, made by one function, with the built-in id refine · `apps/server/src/lib/templateFiles.ts` - `templatesFile`: rows without `builtIn` and the dates, named pictures as base64, a gone file left out · `apps/server/src/routes/templates.ts` - `GET /export` before `/:id`, content-disposition, takes `dataDir`, kind and schema · `apps/server/src/app.ts` - passes `dataDir` · `apps/web/src/pages/import/fileKinds.ts` - `FILE_KINDS`, `isFileKind`, `useFileKinds` · `apps/web/src/lib/import.ts` - `useFileExport` · `apps/web/src/pages/import/ExportSection.tsx` - picker lists the kinds after `IMPORT_ENTITIES`, a file kind shows the note in place of Format and downloads the file · `apps/web/src/locales/en/import.json` - the five keys · `apps/server/src/templateFiles.test.ts` - schema and contents, pictures, rights · `e2e/settings-tabs.e2e.ts` - the Export tab file-kind test · `wiki/Import-and-Export.md` (Spreadsheet and Templates sections), `wiki/Emails.md`, `wiki/Documents.md` - one line each · `docs/architecture.md` Templates · README feature line
- Checks: `pnpm check:changed --step 4 --e2e e2e/settings-tabs.e2e.ts` → lint PASS, typecheck PASS, i18n PASS, wiki PASS, vitest related PASS, web build PASS, e2e PASS (8 tests)
- Doubts: none
**Fix list:** -
**Verify log:** -

### Step 4b - Import templates, the server part: update a template you have, or create a new one
**Status:** built
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** Step 4
**Read first:** `apps/server/src/lib/templates.ts` (`store`) · `apps/server/src/lib/templateFiles.ts` and `packages/core/src/schemas/templateFiles.ts` (Step 4) · `apps/server/src/routes/templates.ts` · `apps/server/src/lib/templateImages.ts` · `apps/server/src/lib/images.ts` (`IMAGE_MAX_BYTES`)
**Copy from:** `apps/server/src/lib/templates.ts`, `remove` (`db.transaction((tx) => … store(tx, kind) …)`) · `apps/server/src/routes/import.ts`, the `apply` route (`createBackup(db, dataDir, "auto")` before the writes)
**Scope:**
1. `schemas/templateFiles.ts`: `templateChoiceSchema = z.object({ index: z.number().int().nonnegative(), action: z.enum(["create", "update"]), name: z.string().trim().min(1).max(100).optional() })`; for each kind an import body `{ file, choices: z.array(templateChoiceSchema).min(1).max(TEMPLATES_MAX) }`, where a `choices` with the same `index` twice is refused; the answer `templatesImportResultSchema = { created, updated }` (counts). A template in the file with no choice is skipped.
2. `lib/templates.ts`, in `store`: `importAll(items: { action: "create" | "update"; id: string; input: I }[])`: one `db.transaction`, and in it, with `store(tx, kind)`, `create(input)` or `patch(id, input)` per item; returns the counts. Any error undoes all of it. The rules stay where they are: 409 `templates_full` past `TEMPLATES_MAX`, 409 `template_builtin` for a built-in sent with another type, 404 for an update of a template that isn't here.
3. `lib/templateFiles.ts`: `importTemplates(store, dataDir, body)`. For each choice take `file.templates[index]` (out of range: 400 `invalid_row`), drop `id` and `isDefault`, and use `choice.name ?? its name`. **The default never moves:** a new template isn't the default, an updated one stays what it was.
4. Pictures, before the transaction: for each `image:<name>` the picked templates name: a file of that name here (`templateImageFile`) → keep the name; else, if the file's `images` has it → `saveTemplateImage` under a new name and write the new name in the content (`JSON.stringify(content).replaceAll("image:" + old, newSource)`, then parse); else leave it (the template shows no picture there, as today). A picture over `IMAGE_MAX_BYTES` is 400 `file_too_large`. A picture saved for an import that then fails is removed by `pruneTemplateImages` a day later.
5. `routes/templates.ts`: `POST /import`, `bodyLimit` 64 MB; `createBackup(db, dataDir, "auto")` first, only when `dataDir` is set (tests run without one). Rights come with the paths: the Emails right, or Quotes at Manage.
Worked example: a file with `builtin-quote` (changed) and `a1b2` "Christmas", on a server that has never seen `a1b2`. Choices `[{index 0, update}, {index 1, create}]` → `{ created: 1, updated: 1 }`: the built-in Quote has the file's subject and message and is still the default, "Christmas" is new with an id of its own, not the default. Choices `[{index 0, create, name: "Quote (imported)"}]` → the built-in is untouched and there is a new, ordinary template that can be removed.
**i18n:** none (Step 4c shows the errors)
**Tests:** `apps/server/src/templateFiles.test.ts`: the worked example, both ways; a file exported from one database imported into another gives the same content, pictures included, with the picture's file on disk; a picture already here isn't stored twice; an index out of range, the same index twice, a file of the other kind, `version: 2` and a built-in id with another type are refused and change nothing; an update of a template that isn't here is 404 and undoes the creates before it; over 100 templates is 409 and creates none; the default of each type is the same before and after; 403 without the right (Quotes at Read can't import documents)
**Docs:** `docs/architecture.md` "Templates": `POST …/import`, the choices, the pictures and the default · `docs/adr/0026-templates-built-from-sections.md`: a short "Export and import (6.7.0 Steps 4 to 4c)": why one `.json` per kind, and why built-ins ask · wiki: none (Step 4c) · screenshots: no
**Checks:** `pnpm check:changed --step 4b`
**Done when:** the API imports a file Step 4 exported, on the same server and on another one, with a choice per template; any error changes nothing
**Commit:** `feat(templates): import email and document templates through the API`
**Handoff:**
- Changed: `packages/core/src/schemas/templateFiles.ts` - `templateChoiceSchema`, the per-kind import body (one choice per index), `templatesImportResultSchema`
- Changed: `apps/server/src/lib/templates.ts` - `store.importAll`: one transaction, `create` or `patch` per item, the counts
- Changed: `apps/server/src/lib/templateFiles.ts` - `importTemplates`: choices, name override, pictures saved before the writes, default never moves
- Changed: `apps/server/src/routes/templates.ts` - `POST /import` (64 MB body), `createBackup` first when `dataDir` is set
- Changed: `apps/server/src/templateFiles.test.ts` - the import tests (worked example both ways, cross-server with pictures, refusals, 404 undo, over 100, defaults, rights)
- Changed: `docs/architecture.md`, `docs/adr/0026-templates-built-from-sections.md` - the import and the "Export and import" section
- Checks: `pnpm check:changed --step 4b` → lint PASS, typecheck PASS, i18n:check PASS, wiki:check PASS, vitest related PASS
- Doubts: pictures are skipped when `dataDir` is empty (tests run without one), as `templateImageFile` already does; a built-in id with another type is refused by the file schema (400) before the store's 409 rule, which stays for `PATCH`
**Fix list:** -
**Verify log:** -

### Step 4c - Settings → Data: import templates, choosing per template
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 4b
**Read first:** `apps/web/src/pages/import/ImportPage.tsx` · `apps/web/src/pages/import/ImportFlow.tsx` · `apps/web/src/pages/import/fileKinds.ts` (Step 4) · `apps/web/src/lib/templates.ts` · `apps/web/src/lib/same.ts` · `packages/core/src/schemas/templateFiles.ts`
**Copy from:** `ImportFlow.tsx` (the two-part card, the upload label and the done line) · `apps/web/src/pages/settings/TemplatesTable.tsx` (the Name column with its **Built-in** badge, the Type column, the `ERRORS` map) · `apps/web/src/components/ConfirmDialog.tsx`
**Scope:**
1. `ImportPage.tsx`: the picker lists `IMPORT_ENTITIES` and then `useFileKinds()`; with `emailTemplates` or `documentTemplates` it renders the new `TemplatesImport` instead of `ImportFlow`, keyed by the kind, with the same `picker`.
2. New `apps/web/src/pages/import/TemplatesImport.tsx`: a card with the picker and **Upload a file** (`accept=".json"`). The file is read in the browser (`file.text()`, `JSON.parse`, the kind's schema with `safeParse`); if that fails, `role="alert"` with `import:files.templates.invalid`. Nothing is sent yet.
3. After a good file, a `DataTable` (client mode) with a row per template: **Name** (search and sort in the header, **Built-in** badge when the id is a built-in's), **Type** (the labels `EMAIL_TYPE_LABELS` or `DOCUMENT_TYPE_LABELS`, filter in the header), and **What to do**, a `Combobox` with `aria-label` `import:files.templates.actionOf`. A template is *one you have* when a template with the same id is here (every built-in is). Its choices: **Create a new one**, **Update mine**, **Skip**; for one you don't have: **Create a new one**, **Skip**.
4. What each row starts with: not here → Create. Here and the same (name, type and every setting; compare with `same()`, both sides without `id`, `isDefault`, `builtIn`, `createdAt`, `updatedAt`) → Skip, with `import:files.templates.same` under the choice. Here and different → Create, so nothing of yours changes unless you say so.
5. Under the table, **Cancel** (drops the file) and a primary button `import:files.templates.submit` with the number of rows not on Skip, disabled at 0. It opens a `ConfirmDialog` (`confirmTitle`, `confirmBody`, `busy`), then sends the `POST …/import`. A created template whose name a template here already has is sent with `name` = `import:files.templates.importedName` (cut to 100 characters). The request goes through a new `importFile` mutation in `useTemplateActions` (`lib/templates.ts`), with the same `refresh`.
6. After it, `role="status"` with `import:files.templates.done` and a link to the kind's settings page (`/settings/emails` or `/settings/documents`). An error stays in the dialog: `templates_full` uses `settings:templateTable.errors.templates_full`, any other `import:files.templates.failed`.
**i18n:** `import:files.templates.uploadHint` "The .json file you exported from this list. Nothing is saved until you confirm." · `import:files.templates.invalid` "This isn't a file with these templates. Use the .json file from the Export tab." · `import:files.templates.table` "Templates in the file" · `import:files.templates.action` "What to do" · `import:files.templates.actionOf` "What to do with {{name}}" · `import:files.templates.create` "Create a new one" · `import:files.templates.update` "Update mine" · `import:files.templates.skip` "Skip" · `import:files.templates.same` "The same as yours" · `import:files.templates.importedName` "{{name}} (imported)" · `import:files.templates.submit_one` "Import {{count, number}} template" · `import:files.templates.submit_other` "Import {{count, number}} templates" · `import:files.templates.confirmTitle` "Import the templates?" · `import:files.templates.confirmBody` "Update mine replaces your template with the one in the file. Your default templates stay the default. A backup is taken first." · `import:files.templates.done` "Import finished: {{created, number}} created, {{updated, number}} updated." · `import:files.templates.view` "View templates" · `import:files.templates.failed` "Couldn't import, so nothing was changed."
**Tests:** new `apps/web/src/pages/import/TemplatesImport.test.tsx` (set up like `EmailTemplatePage.test.tsx`): the starting choice of a new, a same and a different template; what is sent for Update mine and for Create with a taken name; a wrong file shows the message and sends nothing · new e2e `e2e/import-templates.e2e.ts`: change the subject of the built-in Quote email through `app.api`, export on the Export tab, reset the built-in, upload the file: Quote offers the three choices and starts on Create, the other built-ins on Skip with "The same as yours"; import with **Update mine** → the subject is back and Quote is still the default; upload again after another reset with **Create a new one** → "Quote (imported)" is in the table and the built-in is as shipped; the same once for a document template
**Docs:** `wiki/Import-and-Export.md`: "Import" gets "### Templates" (the choices, that built-ins always ask, "The same as yours", names, the default, the backup, moving templates to another server), the number of kinds, "Problems and fixes" (the two messages) · `wiki/Emails.md` and `wiki/Documents.md` "Common tasks": one line with a link · README line 27 · screenshots: run `pnpm screenshots` only if `import.png` changed
**Checks:** `pnpm check:changed --step 4c --e2e e2e/import-templates.e2e.ts e2e/settings-tabs.e2e.ts`
**Done when:** a file exported in Step 4 is imported from the Import tab, on the same or another server; each built-in in it asks update or create new; nothing changes before the confirm
**Commit:** `feat(data): import templates, updating yours or creating new ones`
**Handoff:**
- Changed: `apps/web/src/pages/import/ImportPage.tsx` - the picker lists the file kinds and renders `TemplatesImport` for them · `apps/web/src/pages/import/TemplatesImport.tsx` - new: reads the exported `.json` in the browser, a choice per template, confirm, `POST …/import` · `apps/web/src/lib/templates.ts` - the new `importFile` mutation · `apps/web/src/router.tsx` - the Data tab loads `settings` and `emails` · `apps/web/src/locales/en/import.json` - the 16 `files.templates` keys · `apps/web/src/pages/import/TemplatesImport.test.tsx` - new component test (3) · `e2e/import-templates.e2e.ts` - new e2e (2) · `wiki/Import-and-Export.md` - "Templates from a file", 18 kinds, a Problems row · `wiki/Emails.md`, `wiki/Documents.md` - a Common tasks line · `README.md` - the Import bullet
- Checks: `pnpm check:changed --step 4c --e2e e2e/import-templates.e2e.ts e2e/settings-tabs.e2e.ts` → lint PASS · typecheck PASS · i18n:check PASS · wiki:check PASS · vitest related (27 tests) PASS · web build PASS · e2e PASS (10 tests, default timeouts)
- Doubts: the wiki section under "Import" is "### Templates from a file", not the step's "### Templates": the Export section already owns the `#templates` anchor, and `Emails.md`/`Documents.md` link there for exporting, so a second "Templates" heading would re-point those links to the Import section. Screenshots not re-run: the default Import view is spools, so `import.png` is unchanged.
**Fix list:** -
**Verify log:** -

### Step 5 - Settings → Data: export the emails sent
**Status:** built
**Builder:** Qwen · high · **Verifier:** Opus · High
**Needs:** Step 4c
**Read first:** `apps/server/src/routes/emails.ts` (`reach`, `filesOf`) · `apps/server/src/lib/emailLog.ts` · `packages/core/src/schemas/sentEmails.ts` · `apps/server/src/routes/projectFiles.ts` lines 100-122 (`sendZip`) · `apps/web/src/pages/import/fileKinds.ts` and `ExportSection.tsx` (Step 4)
**Copy from:** `apps/server/src/routes/projectFiles.ts`, `sendZip` (a zip streamed as it's made, a failure cuts the connection)
**Scope:** "Emails" is the email history: every email the app sent, with its message and files. It is a zip, because of the files.
1. `schemas/sentEmails.ts`: `exportedEmailSchema`: `id`, `type`, `sentAt`, `quoteId`, `orderId`, `itemLabel`, `orderStatus`, `userName`, `to`, `cc`, `bcc`, `subject`, `html`, `text`, `contentRemovedAt`, `templateName`, `fromName`, `fromAddress`, `resentFromId`, and `attachments: [{ filename, contentType, cid, size, sha256, removedAt }]`; `sha256` is 64 lowercase hex, `contentType` at most 200 printable ASCII characters (`/^[\x20-\x7e]+$/`). No `userId`: accounts differ between servers. `emailsManifestSchema`: `{ app: "3d-maker-suite", kind: "emails", version: 1, exportedAt }`.
2. New `apps/server/src/lib/emailsFile.ts`: `emailsZip(db, dataDir, types)` gives the zip's stream: `manifest.json`, then `emails/<id>.json` per email of those types, oldest first, then `files/<sha256>` once per stored file those emails still have (`removedAt` null and the file there), pictures inside messages included. Read only the ids first; each email's JSON is read when its turn comes (`addReadStreamLazy`, `Readable.from([json])`), so a long history isn't held in memory. Files are stored without compression, the JSON with it.
3. `routes/emails.ts`: `GET /export`, before `/:id`: the emails the caller may read (`reach(req.user).readable`), `content-disposition: attachment; filename="emails.zip"`. No new rule in `lib/auth.ts` (`emails` R). Log the count, never an address or a subject.
4. Web: `FILE_KINDS.emails = { label: "import:entities.emails", path: "/api/emails" }`, first of the file kinds, offered with `useCan("settings.emails")` or `useCan("costs", "read")`. Each kind gets its `ext` (`json` or `zip`) and its note, so `ExportSection` names the file `Emails export.zip` and shows `import:files.zipNote`. `ImportPage` must not offer `emails` yet (Step 5c): give the kind `import: false`.
**i18n:** `import:entities.emails` "Emails" · `import:files.zipNote` "One .zip file with every email you may see, its message and its attachments."
**Tests:** `apps/server/src/emails.test.ts`, with its `seed()`: unzip the export (`yauzl`, as `slicerZip.test.ts` does): the manifest, four emails that parse with `exportedEmailSchema`, each stored file once although two emails carry it; after cleaning the attachments the files are gone from the zip and their rows say `removedAt`; a user with only the Emails right gets `alert` and `test` emails alone, one with only Quotes at Read the quote's and the order's, one with neither 403; the log has no address · e2e `e2e/settings-tabs.e2e.ts`: Export → Emails downloads `Emails export.zip`, and the Import tab doesn't list Emails yet
**Docs:** `wiki/Import-and-Export.md` "Export": **Emails** (what the zip holds, that it has your clients' addresses and messages, who gets which) · `wiki/Emails.md` "Email history": one line with a link · `docs/architecture.md`, the paragraph of `routes/emails.ts` · `docs/adr/0027-sent-email-history.md`: "Export and import (6.7.0 Steps 5 to 5c)" · screenshots: no
**Checks:** `pnpm check:changed --step 5 --e2e e2e/settings-tabs.e2e.ts`
**Done when:** Settings → Data → Export → Emails downloads a zip with every email the person may see, and its files once each
**Commit:** `feat(data): export the emails sent`
**Handoff:**
- Changed:
  - `packages/core/src/schemas/sentEmails.ts` - `emailsManifestSchema`, `exportedEmailSchema` (no `userId`, sha256 as 64 hex, contentType at most 200 printable ASCII) and their types
  - `apps/server/src/lib/emailsFile.ts` - new: `emailsZip(db, dataDir, types)` streams manifest.json, `emails/<id>.json` oldest first (`addReadStreamLazy` + `Readable.from`, so a long history isn't held), then `files/<sha256>` once per stored file still there, uncompressed
  - `apps/server/src/routes/emails.ts` - `GET /export` before `/:id`, `reach(req.user).readable`, `content-disposition: attachment; filename="emails.zip"`, logs the count alone
  - `apps/web/src/pages/import/fileKinds.ts` - `emails` first, with `ext` and `note`, `import: false`; `useFileKinds("import" | "export")` (rights read in one go, so the hooks keep their order)
  - `apps/web/src/pages/import/ExportSection.tsx` - the kind's `ext` in the file name and its `note` under the picker
  - `apps/web/src/pages/import/ImportPage.tsx` - `useFileKinds("import")`
  - `apps/web/src/locales/en/import.json` - `import:entities.emails`, `import:files.zipNote`
  - `apps/server/src/emails.test.ts` - the export: manifest, four emails parsing, each file once, the files a clean took out, the rights, the log
  - `e2e/settings-tabs.e2e.ts` - Export → Emails downloads `Emails export.zip`; the Import tab has no Emails
  - `docs/architecture.md`, `docs/adr/0027-sent-email-history.md`, `wiki/Import-and-Export.md`, `wiki/Emails.md` - the export
- Checks: `pnpm check:changed --step 5 --e2e e2e/settings-tabs.e2e.ts` → lint PASS · typecheck PASS · i18n:check PASS · wiki:check PASS · vitest related (7 files) PASS (120 files, 1759 tests) · web build PASS · e2e PASS (9)
- Doubts: `apps/connector/src/sync.test.ts` ("keeps two devices and the hub in sync") failed once in the parallel related run and passes alone and on the rerun; nothing of it is touched by this step. `FILE_KINDS.emails.import` stays `false` until Step 5c flips it. Screenshots: none, as the step says.
**Fix list:** -
**Verify log:** -

### Step 5b - Import emails, the server part
**Status:** built
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** Step 5
**Read first:** `apps/server/src/lib/emailsFile.ts` and `exportedEmailSchema` (Step 5) · `apps/server/src/lib/emailLog.ts` (`storeFile`, `recordEmail`) · `apps/server/src/routes/slicerZip.ts` lines 40-105 (the upload) · `apps/server/src/integrations/slicerZip.ts` lines 30-80 (reading a zip with limits) · `apps/server/src/lib/auth.ts` (`LOAD_SPOOLS` and the `emails` rules)
**Copy from:** `apps/server/src/routes/slicerZip.ts`, `POST /:source` (raw zip stream, `writeHashed` to a temporary file, removed in `finally`)
**Scope:** The import only adds: an email already here (same id) is left as it is. It never sends anything.
1. `lib/emailsFile.ts`: `importEmails(db, dataDir, zipPath, log)`. The zip is not to be trusted: read only `manifest.json`, `emails/<uuid>.json` and `files/<64 hex>`, ignore every other name, and never use a name from the zip as a path. Limits by `uncompressedSize`: 25 MB per email, 500 MB for all the emails' JSON, 100 MB per file; past one, 400 `zip_too_large`. No manifest, another `kind` or `version`, or an email that doesn't parse: 400 `invalid_file`, nothing changed.
2. In this order: read and check every email; drop the ones already here; for the rest store the files they name (export `storeFile` from `emailLog.ts`), checking that the content's sha256 is the entry's name (if not, 400 `invalid_file`); then one transaction for all rows. A file stored for an import that then fails is harmless: it's named by its content.
3. What a row takes: `contentSize` counted again from `html` and `text`; `userId` null, `userName` kept; `quoteId` and `orderId` only if that quote or order is here, else null (`itemLabel` keeps its name); an attachment whose file is neither in the zip nor here gets `removedAt` now. Insert all with `resentFromId` null, then set it on those whose original is here or in the file.
4. `routes/emails.ts`: `POST /import` with an `application/zip` raw stream parser, saved to `<dataDir>/email-imports/<uuid>.zip` (cap 2 GB, 413 `file_too_large`), `createBackup(db, dataDir, "auto")` before the import, the file removed in `finally`. Answers `{ added, skipped }` (`emailsImportResultSchema`). `lib/auth.ts`, before the other `emails` rules: `/^\/api\/emails\/import$/`, POST, needs `settings.emails` **and** `costs` at Write (a `Need` like `LOAD_SPOOLS`): the file can hold every type.
**i18n:** none (Step 5c shows the errors)
**Tests:** `apps/server/src/emails.test.ts`: export the `seed()` and import it into an empty database: the same list, detail and statistics, the PDF downloads with the same bytes, no quote or order link but the labels kept, `sendMail` never called; importing it again adds 0 and skips 4; into the database it came from after deleting one email: adds that one, with its quote link; a resent email points to its original; a zip with a wrong sha256, a missing manifest, a broken email JSON and one with an entry `files/../../x` (written by hand) leaves no row and no file outside `email-files`; `email-imports` is empty afterwards, also after an error; 403 with only one of the two rights
**Docs:** `docs/architecture.md`, the paragraph of `routes/emails.ts`, and `email-imports/` in its "Runtime layout" · `docs/adr/0027-sent-email-history.md`, the section of Step 5 · wiki: none (Step 5c) · screenshots: no
**Checks:** `pnpm check:changed --step 5b`
**Done when:** the API imports a zip from Step 5 on the same server and on another one; nothing is sent, no email already here changes, and a second import adds nothing; a bad zip changes nothing
**Commit:** `feat(emails): import sent emails through the API`
**Handoff:**
- Changed: `packages/core/src/schemas/sentEmails.ts` - `emailsImportResultSchema` (`{ added, skipped }`) and its type
- Changed: `apps/server/src/lib/emailLog.ts` - `storeFile` exported for the import
- Changed: `apps/server/src/lib/emailsFile.ts` - `importEmails`: reads only `manifest.json`, `emails/<uuid>.json` and `files/<64 hex>` (limits 25 MB per email, 500 MB of JSON, 100 MB per file, also while reading), sha256 checked against the name, one transaction, `resentFromId` set after the inserts; `userId` null, quote/order links null when not here, missing files get `removedAt`
- Changed: `apps/server/src/routes/emails.ts` - `POST /import`: raw `application/zip` stream to `<dataDir>/email-imports/<uuid>.zip` (cap 2 GB, 413 `file_too_large`), auto backup, import, file removed in `finally`
- Changed: `apps/server/src/lib/auth.ts` - `IMPORT_EMAILS` rule before the other `emails` rules: `settings.emails` and costs Write
- Changed: `apps/server/src/backup/backup.ts` - `email-imports` in `NOT_BACKED_UP` (temporary, removed after the import); the backup guard test needs it
- Changed: `apps/server/src/emails.test.ts` - five import tests (empty server, clean-deleted email back, resent link, four bad zips, the two rights); the traversal zip is written by hand
- Changed: `docs/architecture.md` - the `routes/emails.ts` paragraph and `email-imports/` in the Runtime layout
- Changed: `docs/adr/0027-sent-email-history.md` - the Step 5 section: rights, backup, `userId` null, resent link
- Checks: `pnpm check:changed --step 5b` → lint PASS, typecheck PASS, i18n:check PASS, wiki:check PASS, vitest related PASS (120 files, 1764 tests)
- Doubts: yauzl refuses the entry name `files/../../x` when reading the zip, so that zip answers 400 `invalid_file` (fail closed, nothing written, no row) — the step's sentence holds for all four bad zips; the zip is written by hand because yazl refuses the name. `apps/connector/src/presets.test.ts` failed once in the first parallel run (cleanup, line 426) and passed alone and in the second full run — a load flake, unrelated to this step.
**Fix list:** -
**Verify log:** -

### Step 5c - Settings → Data: import emails
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 5b
**Read first:** `apps/web/src/pages/import/TemplatesImport.tsx` (Step 4c) · `apps/web/src/pages/import/ImportPage.tsx` · `apps/web/src/pages/import/fileKinds.ts` · `apps/web/src/lib/emails.ts` · `apps/web/src/pages/settings/BackupSection.tsx` lines 140-200 (an upload with progress)
**Copy from:** `TemplatesImport.tsx` (the card, the confirm and the done line) · `BackupSection.tsx`, its `uploadWithProgress` mutation and progress bar
**Scope:**
1. `fileKinds.ts`: `emails` can be imported too, by who has `settings.emails` **and** `costs` at Write (the API's rule); with only one of them the Export tab lists Emails and the Import tab doesn't.
2. `apps/web/src/lib/emails.ts`: `useImportEmails(onProgress)`: `uploadWithProgress` to `POST /api/emails/import` as `application/zip`; on success invalidate `["emails"]`.
3. New `apps/web/src/pages/import/EmailsImport.tsx`, rendered by `ImportPage` for `emails`: the card with the picker and **Upload a file** (`accept=".zip"`). A chosen file opens a `ConfirmDialog` with its name; confirming uploads it, with the progress bar in the dialog; then `role="status"` with `done` and a link to `/settings/emails`. `added` and `skipped` are two plural phrases passed into `done`.
4. Errors stay in the dialog: `invalid_file` → `invalid`, `zip_too_large` and `file_too_large` → `tooLarge`, anything else → `failed`.
**i18n:** `import:files.emails.uploadHint` "The .zip file you exported from this list. Nothing is saved until you confirm." · `import:files.emails.confirmTitle` "Import emails?" · `import:files.emails.confirmBody` "Adds the emails in {{name}} that aren't in your history yet. Nothing is sent, and the emails you have stay as they are. A backup is taken first." · `import:files.emails.confirm` "Import" · `import:files.emails.added_one` "{{count, number}} email added" · `import:files.emails.added_other` "{{count, number}} emails added" · `import:files.emails.skipped_one` "{{count, number}} was already there" · `import:files.emails.skipped_other` "{{count, number}} were already there" · `import:files.emails.done` "Import finished: {{added}}, {{skipped}}." · `import:files.emails.view` "View emails" · `import:files.emails.invalid` "This isn't a file with emails. Use the .zip file from the Export tab." · `import:files.emails.tooLarge` "The file is too large to import." · `import:files.emails.failed` "Couldn't import, so nothing was changed."
**Tests:** e2e `e2e/emails.e2e.ts`: at the end of the history test, export the emails in Settings → Data, delete all of them with Clean, import the file: the history shows them again and the mail sink got nothing new; import it again: it says they were already there; a `.zip` that isn't an export shows its message
**Docs:** `wiki/Import-and-Export.md` "Import": **Emails** (only adds, never sends, the rights, what happens to links with quotes and orders on another server), the number of kinds, "Problems and fixes" · `wiki/Emails.md` "Email history": one line with a link · README line 27 (templates and emails too) · screenshots: no
**Checks:** `pnpm check:changed --step 5c --e2e e2e/emails.e2e.ts e2e/settings-tabs.e2e.ts`
**Done when:** a zip from Step 5 is imported from the Import tab, on the same or another server, and its emails show in the history with their messages and files
**Commit:** `feat(data): import emails into the history`
**Handoff:**
- Changed: `apps/web/src/pages/import/fileKinds.ts` - the Emails kind is importable; the Import tab offers it with `settings.emails` and `costs` at Write (the API's rule), the Export tab unchanged
- Changed: `apps/web/src/lib/emails.ts` - `useImportEmails(onProgress)`: `uploadWithProgress` to `POST /api/emails/import` as `application/zip`, invalidates `["emails"]`
- Changed: `apps/web/src/pages/import/EmailsImport.tsx` - new: the card (picker, **Upload a file** `accept=".zip"`), the `ConfirmDialog` with the file's name and the progress bar, the errors in the dialog (`invalid_file`, `zip_too_large`, `file_too_large`), the `role="status"` done line with the **View emails** link
- Changed: `apps/web/src/pages/import/ImportPage.tsx` - renders `EmailsImport` for the `emails` kind
- Changed: `apps/web/src/locales/en/import.json` - `files.emails.*` keys (uploadHint, confirm, added/skipped plurals, done, view, invalid, tooLarge, failed)
- Changed: `e2e/emails.e2e.ts` - the history test ends with: export the zip, Clean the last email, import it back (history shows it, sink got nothing new), import again (already there), a non-export `.zip` shows its message
- Changed: `e2e/settings-tabs.e2e.ts` - the Import tab offers Emails now
- Changed: `wiki/Import-and-Export.md` - 19 kinds, the History row and **Emails from a file** (adds only, never sends, the rights, links on another server), two **Problems and fixes** rows · `wiki/Emails.md` - the history bullet links the import · README line 27 - emails in the Import bullet
- Checks: `pnpm check:changed --step 5c --e2e e2e/emails.e2e.ts e2e/settings-tabs.e2e.ts` → lint PASS, typecheck PASS, i18n:check PASS, wiki:check PASS, vitest related (4 files) PASS, web build PASS, e2e (21 tests) PASS
- Doubts: the progress bar's aria-label reuses `projects:files.uploading` ("Uploading {{name}}…") since the step's key list has none; the "too large" row's fix ("clean older emails, then export and import again") is my wording, not the step's
**Fix list:** -
**Verify log:** -

<!-- Steps 6 to 18: every list becomes cards. The design all of them share, approved by the user on 2026-12-21:
- A list is a set of cards. One line per card, with column headers on top, when every card fits on one line without wrapping; else all cards of the page show several lines: the title without a label, every other field under its label. The list measures itself, no screen sizes.
- Search, filters, sort and Archived sit in one bar above the cards, in both layouts, never in the headers. Pressing a header of a one-line list still sorts.
- An empty field shows a dash. The bar stays at the top of the window while scrolling.
- `DataTable` keeps its name, its columns and its query in the URL; pages keep using it. -->

### Step 6 - Filters by client, project, printer… also take text (the API part)
**Status:** built
**Builder:** Claude · Opus · High (what a text may match depends on rights) · **Verifier:** Opus · High
**Needs:** none
**Read first:** `packages/core/src/schemas/list.ts` (`ColumnFilter`, `idList`, `filterSchema`) · `apps/server/src/lib/list.ts` · `apps/server/src/lib/catalog.ts` lines 1-20 and 290-312 (the labels) · `apps/server/src/lib/auth.ts` (`Rights`, `projectVisible`) · `apps/server/src/routes/orders.ts` lines 100-150
**Copy from:** `apps/server/src/lib/list.ts`, `taggedWith` (a small helper for `where`) · `apps/server/src/projectAccess.test.ts` (users with and without See everyone's projects)
**Scope:**
1. `list.ts` (core): a new kind `{ kind: "entity" }`, for ids of another table. Its value is ids (`?clientId=a,b`, as today) or, starting with `~`, text (`?clientId=~ana`). `export type EntityFilter = string[] | { contains: string }`; `filterSchema` gives `{ contains }` for `~` plus 1 to 200 characters after trimming, else what `idList` gives. `~` with nothing after it is a 400.
2. These keys change from `select` to `entity`, no others: `accessoryFilters` printerId, tagId · `printerModelFilters` brandId · `machinePresetFilters` and `processPresetFilters` printerModelId, brandId · `quoteFilters` and `orderFilters` clientId, projectId · `filamentPresetFilters` brandId, materialId · `spoolFilters`, `printerFilters`, `projectFilters` tagId · `printFilters` printerId, projectId, tagId. (`orderId`, `spoolId`, `state`, `source`, `slicer`, `material` stay `select`.)
3. New `apps/server/src/lib/entityFilter.ts`: `withEntities(db, user, q, { clientId: "client", … })` returns `q` with each named key as `string[] | undefined`: ids as they are, a text as the ids of every row (archived too, no limit of 100) whose shown name contains it, any case. Names: client `clients.name`; project `projectLabel`; printer `printerLabel`; printerModel `printerModelLabel`; brand `brands.name`; filamentBrand, filamentMaterial and tag their `name`. No match = `[]`, which lists nothing.
4. Rights, in the same function: a text only matches rows the user may read, so a filter can't be used to guess a hidden name. Projects: `projectVisible(user)` too. Without read on the entity's module (client: costs, project: projects, printer: printers, the catalog ones: catalog; a tag needs none) a text matches nothing. No user (accounts off) or an admin: everything.
5. `routes/accessories.ts`, `catalog.ts` (its `crud` gets an `entities` option), `costs.ts`, `filament.ts`, `orders.ts`, `printers.ts`, `prints.ts`, `projects.ts`: the list handlers call `withEntities` first and use its result everywhere they used `req.query`. `NO_PROJECT` keeps working among the ids of prints; a text never matches it.
6. `columnFilter` (server) throws on a value with `contains`: a list that forgot `withEntities` must fail a test, not ignore the filter. `DataTable.tsx`: `entity` is drawn like `select` (types only; typing comes in Step 10).
**i18n:** none
**Tests:** `packages/core/src/schemas/list.test.ts`: `~ana` → `{ contains: "ana" }`, `a,b` → ids, `~` and `~  ` refused · new `apps/server/src/entityFilter.test.ts`: clients Ana Pereira, Joana, Rui: orders and quotes with `clientId=~ANA` give those of the first two, `~zzz` gives none, ids still work; prints by `projectId=~dragon`, `projectId=~001` and `printerId=~x1`; one case for each other key of item 2; 101 matching clients all count · `apps/server/src/projectAccess.test.ts`: a user without See everyone's projects gets nothing for the name of someone else's project, in prints, quotes and orders; one without costs read gets 403 as today
**Docs:** `docs/architecture.md`, where list filters are described (or a new line next to "Dates in queries"): the `entity` kind, `~text` and the rights rule · wiki: none (Step 10) · screenshots: no
**Checks:** `pnpm check:changed --step 6 --e2e e2e/orders.e2e.ts e2e/quotes.e2e.ts`
**Done when:** `GET /api/orders?clientId=~ana` lists the orders of every client with "ana" in the name; nothing a user can't open can be found by text; lists by id answer as before
**Commit:** `feat(api): list filters by client, project or printer take text`
**Handoff:**
- Changed: `packages/core/src/schemas/list.ts` - the `{ kind: "entity" }` kind, `EntityFilter`, `filterSchema`'s branch; `packages/core/src/schemas/{accessories,catalog,cost,filament,orders,printers,prints,projects}.ts` - the keys of item 2 now `entity`; `apps/server/src/lib/entityFilter.ts` (new) - `withEntities`, the names and the rights; `apps/server/src/lib/list.ts` - `columnFilter` throws on a `contains`; `apps/server/src/routes/{accessories,catalog,costs,filament,orders,printers,prints,projects}.ts` - the list handlers resolve the keys first (catalog's `crud` takes an `entities` option); `apps/web/src/components/DataTable.tsx` - `entity` drawn as `select`; tests: `packages/core/src/schemas/list.test.ts`, new `apps/server/src/entityFilter.test.ts`, `apps/server/src/projectAccess.test.ts`; docs: `docs/architecture.md` - "Filters by name" next to "Dates in queries"
- Checks: `pnpm check:changed --step 6 --e2e e2e/orders.e2e.ts e2e/quotes.e2e.ts` → PASS lint, PASS typecheck, PASS i18n:check, PASS wiki:check, PASS vitest related (23 files), PASS web build, PASS e2e (19 passed)
- Doubts: the first run of the two e2e specs failed 3 tests (the quotes list's `2026/001` link and two orders tests) and they passed unchanged on the run after, so I read it as a flake of 16 workers, not of the change; the `entity` columns are still drawn as `select` with no options, per the step (typing is Step 10); `NO_PROJECT` has no row, so a text never matches it, and an id list still does
**Fix list:** -
**Verify log:** -

### Step 7 - Search, filters and sort in a bar above every list
**Status:** built
**Builder:** Claude · Sonnet · High (one component, but about 20 files with the tests and docs that name the header filters) · **Verifier:** Opus · High
**Needs:** Step 6
**Read first:** `apps/web/src/components/DataTable.tsx` · `apps/web/src/components/FilterBar.tsx` (the search box) · `apps/web/src/pages/projects/ProjectsPage.tsx` (`set`, the Sort by Combobox) · `apps/web/src/components/FoldHeader.tsx` (`@container`)
**Copy from:** `DataTable.tsx`, `ColumnFilterButton` (moves, with its popover and form) · `FilterBar.tsx` (the search input with its icon)
**Scope:**
1. New `apps/web/src/components/ListBar.tsx`, drawn by `DataTable` from its columns; a page never uses it. It takes over `ColumnFilterButton`, `filterKey`, `sortKey` and the choice of a column's filter kind. Order: search, filter buttons, **Clear filters**, then at the right Show archived (as it is, until Step 9), **Sort** and its direction. A list with nothing to search, filter, sort or archive has no bar.
2. **Search:** `Column` gets `title?: boolean`; the title is the column with it, else the first. When the title's filter is text, it is a search box ("Search by Name") that filters while typing, as the Projects page does now (`set` drops a value of only spaces). Otherwise the title gets a filter button like the others.
3. **Filter buttons:** one per other column with a filter, as tall as a `Button` (`h-9`), with the column's name and a chevron. With a value: `border-accent bg-accent-soft text-accent` and the value: one option → `Client: Ana Pereira`; several → `Client: 3`; text → `Notes: glue`; a range → `Started: from 2026/12/01`, `up to …` or `… to …` (`formatDate`, `formatNumber`, in the units of `filterScale`). The accessible name stays "Filter by {{column}}", with the value when there is one. The popover and its fields don't change.
4. **Folding:** `DataTable`'s root gets `@container`. Below `@2xl`, or at any width when there are more than 8 filter buttons (import review can have 20), the buttons are behind one **Filters** button (`Filter` icon, `aria-expanded`, `aria-controls`) that shows how many are on: `Filters (2)`. Search, sort and Clear filters stay out. Below `@2xl` the search takes its own line.
5. **Sort:** a `Combobox` with the sortable columns, and an icon button that turns the direction around. It reads and writes `query.sort` as the headers do; a client list with no sort shows "As listed". **Headers:** they keep the click to sort and `aria-sort`, and lose the filter button. **Clear filters** leaves `Pager` (remove its `onClear`) for the bar; it keeps sort, page size and archived as today.
6. `e2e/helpers.ts`: `openFilter(scope, column)` presses **Filters** first if it's there and closed, presses the button named `^Filter by <column>` and returns the open popover; `sortBy(scope, column, "ascending" | "descending")` uses the bar. The specs that opened a filter in a header or sorted by one use them.
**i18n:** `common:table.searchBy` "Search by {{column}}" · `common:table.filters` "Filters" · `common:table.filtersOn` "Filters ({{count, number}})" · `common:table.filterValue` "{{column}}: {{value}}" · `common:table.filterActive` becomes "Filter by {{column}}: {{value}}" · `common:table.from` "from {{value}}" · `common:table.upTo` "up to {{value}}" · `common:table.between` "{{from}} to {{to}}" · `common:table.sort` "Sort" · `common:table.asListed` "As listed" · `common:table.ascending` "Ascending" · `common:table.descending` "Descending"
**Tests:** new `apps/web/src/components/ListBar.test.tsx` (jsdom, set up like `EmailTemplatePage.test.tsx`): the text of each kind of value; 8 filters stay out, 9 fold; no bar without filters and sorts; Clear filters keeps the sort · e2e: `document-templates`, `emails`, `project-folder`, `quotes`, `review-bulk-edit`, `review-tables`, `v11` use the helpers; new `e2e/list-bar.e2e.ts`: on Clients search by name, filter by email, sort both ways, clear, and a reload keeps them; at 390 px the filters fold and `Filters (1)` counts
**Docs:** CLAUDE.md, the "Every list is a `DataTable`" rule: search, filters and sort are in the bar `DataTable` draws above the list from the same column settings; a page never adds its own · `docs/dev/builder.md`, the "A list or table" row and the "A search box or filter above a table" mistake · new `docs/adr/0028-card-lists.md`: the design in the comment above Step 6 and why (tables scrolled sideways, on a 1280 px screen too) · `docs/adr/0021-sources-and-data-types.md` line 338 and `docs/architecture.md` line 457 (filters in the headers) · wiki, every "column header" that filters or sorts: `Accessories`, `Alerts` line 134, `Catalog`, `Clients`, `Documents` line 33, `Emails` lines 70 and 177, `Filament`, `Filament-Review` line 45, `Maintenance`, `Orders`, `Printers`, `Prints`, `Projects`, `Projects-Settings`, `Quotes`, `Stats` lines 78 and 111 · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 7`, then all of `pnpm test:e2e`: every list changes
**Done when:** every list has its search, filters and sort above it and none in its headers; a saved link with filters shows the same rows as before; at 390 px the filters are behind **Filters**
**Commit:** `feat(lists): search, filters and sort in a bar above every list`
**Handoff:**
- Changed: `apps/web/src/components/ListBar.tsx` - new: the bar DataTable draws (search box from the title column's text filter, one filter button per other filterable column with its value text, Clear filters, Show archived, Sort + direction; folds below `@2xl` or past 8 buttons). `apps/web/src/components/DataTable.tsx` - draws the ListBar, `Column.title`, root `@container`; headers keep sort and `aria-sort`, lose the filter buttons; Pager loses `onClear`. `apps/web/src/components/ListBar.test.tsx` - new jsdom test. `apps/web/src/locales/en/common.json` - the `table.*` keys. `e2e/helpers.ts` - `openFilter`, `sortBy`. `e2e/list-bar.e2e.ts` - new spec. `e2e/{document-templates,emails,project-folder,quotes,review-bulk-edit,review-tables,v11}.e2e.ts` - use the helpers (v11's Brands name filter is now a search box). `apps/web/src/pages/import/TemplatesImport.test.tsx` - counts only the choice comboboxes; the preview table's bar adds a Sort one. Docs: CLAUDE.md rule, `docs/dev/builder.md` row and mistake, new `docs/adr/0028-card-lists.md`, `docs/adr/0021-sources-and-data-types.md`, `docs/architecture.md`, `TemplatesTable.tsx` comment, 16 wiki pages.
- Checks: `pnpm check:changed --step 7` → PASS (lint, typecheck, i18n:check, wiki:check, vitest related: 5 files, 14 tests) · `pnpm test:e2e` → PASS (390 passed, 8 skipped, 0 failed; default timeouts, no TEST_TIMEOUT needed).
- Doubts: two fixes the e2e run forced, beyond the step's letter: the filter-button region and the right group got `flex-wrap` (eight inline buttons overflowed 1024 px, the right group overflowed 320 px), and the button's value text is only computed when it has a value (an empty date filter formatted `""` and threw, crashing every list page in the built app). Screenshots are Step 18, as the step says.
**Fix list:** -
**Verify log:** -

### Step 8 - Projects: one layout, the list
**Status:** built
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 7
**Read first:** `apps/web/src/pages/projects/ProjectsPage.tsx` · `apps/web/src/pages/DesignPage.tsx` lines 140-165 · `e2e/scroll.e2e.ts` · `wiki/Projects.md` lines 38-80
**Copy from:** `apps/web/src/pages/clients/ClientsPage.tsx` (a page with only its table)
**Scope:**
1. `ProjectsPage.tsx`: the picture grid, the two view buttons, the `FilterBar`, the grid's `Pager` and "No projects match these filters." go away; the page always shows `ProjectsTable`. Remove `View`, `VIEW_KEY`, `storedView`, `tagline`, `pick`, `set` and the imports nothing uses. The empty state stays, shown when `data && !data.total && !Object.keys(query).length && !hasArchived` (as on the Clients page).
2. **Multicolor**, which only the grid showed, goes to the Materials cell: the materials and then `projects:list.multicolor`, joined with " · " as `tagline` did.
3. Delete `components/FilterBar.tsx` and `components/TagFilter.tsx`. In `DesignPage.tsx` remove the `FilterBar` demo with its `search` and `range` state, unless something else on the page uses it; keep a `DateRangePicker` demo if it's the only one.
4. Remove the i18n keys nothing uses any more (`pnpm i18n:check` lists them): `projects:view.*`, `projects:filters.*`, `projects:sort.*`, `tags:filter.*`, `design:filters.*`.
**i18n:** none new
**Tests:** e2e `archive.e2e.ts`: no "List view" press and no `listView`; the grid test uses the table row of "Lamp" · `scroll.e2e.ts`: the search box is "Search by Project" · `tags-setting.e2e.ts`: with tags off no button named "Filter by Tags" · `project-slicing.e2e.ts` lines 172 and 233: "No results"
**Docs:** `wiki/Projects.md`: "Grid and list" becomes "The list" (one layout, the picture beside the name, Multicolor under Materials), "Filters" describes the bar's search and filters; keep the headings the app links to (`packages/core/src/wikiRoutes.ts`) · README if it names the grid · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 8 --e2e e2e/archive.e2e.ts e2e/scroll.e2e.ts e2e/tags-setting.e2e.ts e2e/project-slicing.e2e.ts e2e/projects-scan-header.e2e.ts e2e/app.e2e.ts`
**Done when:** Projects shows only the list, also for someone whose browser remembered the grid; the search, tag, material and slicing filters work from the bar
**Commit:** `feat(projects): one layout, the list`
**Handoff:**
- Changed: `apps/web/src/pages/projects/ProjectsPage.tsx` - only `ProjectsTable`; grid, view buttons, `FilterBar`, `Pager`, "no match" text, `View`/`VIEW_KEY`/`storedView`/`tagline`/`pick`/`set` and unused imports removed; empty state as on Clients; Materials cell adds Multicolor
- Changed: `apps/web/src/components/FilterBar.tsx`, `apps/web/src/components/TagFilter.tsx` - deleted
- Changed: `apps/web/src/pages/DesignPage.tsx` - FilterBar demo and `search` state removed; the table shows all sample rows
- Changed: `apps/web/src/locales/en/{design,projects,tags}.json` - removed `design:filters.*`, `projects:filters.*`, `projects:sort.*`, `projects:view.*`, `tags:filter.*`
- Changed: `e2e/archive.e2e.ts` - no `listView`/"List view"; the archived-mark test uses the "Lamp" table row (renamed "the projects list and the other tables mark archived rows")
- Changed: `e2e/scroll.e2e.ts` - "Search by Project" · `e2e/tags-setting.e2e.ts` - no "Filter by Tags" button · `e2e/project-slicing.e2e.ts` - "No results" (both lines)
- Changed: `wiki/Projects.md` - "Grid and list" → "The list" (picture beside the name, Multicolor under Materials); "Filters" describes the bar; anchors `projects-list` and the others the route map names kept. README names no grid: unchanged
- Checks: `pnpm check:changed --step 8 --e2e e2e/archive.e2e.ts e2e/scroll.e2e.ts e2e/tags-setting.e2e.ts e2e/project-slicing.e2e.ts e2e/projects-scan-header.e2e.ts e2e/app.e2e.ts` → lint FAIL first (format of archive.e2e.ts), fixed with `biome format --write`, `pnpm lint` PASS; typecheck PASS, i18n:check PASS, wiki:check PASS, vitest related PASS, web build PASS, e2e PASS (60 passed, default limits). Tailwind diagnostics on both .tsx files: none
- Doubts: DesignPage keeps its `DateRangePicker` demo, the only one on the page, so its `range` state stays (Scope 3 named `range` among the removed state but also says to keep that demo)
**Fix list:** -
**Verify log:** -

### Step 9 - Archived is a filter: Not archived, Archived or All
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 8
**Read first:** `apps/web/src/components/ListBar.tsx` · `apps/web/src/components/DataTable.tsx` (`archivable`, `ShowArchived`) · `packages/core/src/schemas/list.ts` line 34 (`archivedFilter`; the API already knows all three)
**Copy from:** `ListBar.tsx`, the filter button and its popover of a `select` filter
**Scope:**
1. `ListBar.tsx`: on an `archivable` list the last filter button is Archived, among the other filters (so it folds with them). Its popover has three radio buttons and **Apply**: **Not archived** (the default, no `archived` in the query), **Archived** (`archived=true`), **All** (`archived=all`).
2. The button always says what the list shows: "Not archived" in the plain look, "Archived" and "With archived" in the look of a filter that is on. Its accessible name is "Filter by Archived: {{value}}" with that same text.
3. It counts as a filter: in `Filters (2)` when it isn't on the default, not among the 8 of Step 7, and **Clear filters** shows for it and sets it back to Not archived.
4. `DataTable.tsx`: remove `ShowArchived`. The **Archived** pill on a row stays, and so does ending a selection when the filter changes.
5. `e2e/helpers.ts`: `showArchived(scope, "Not archived" | "Archived" | "All")` opens the filter with `openFilter`'s way of unfolding, picks and applies.
**i18n:** `common:table.archived.label` "Archived" · `common:table.archived.no` "Not archived" · `common:table.archived.only` "Archived" · `common:table.archived.all` "All" · `common:table.archived.withAll` "With archived" · `common:table.showArchived` goes away
**Tests:** `ListBar.test.tsx`: the three choices and the query each gives; Clear filters · e2e `archive.e2e.ts` (every "Show archived" uses the helper), with a new case: **Archived** lists only the archived client, **All** both · `real-data.e2e.ts` line 123 · `roles.e2e.ts` line 269 (no checkbox at all now)
**Docs:** every "**Show archived**" in the wiki becomes the **Archived** filter (**Archived** for only those, **All** for both): `grep -rn "Show archived" wiki docs README.md` lists them (`Accessories`, `Archive-and-Delete`, `Catalog`, `Clients`, `Filament`, `Maintenance`, `Orders`, `Printers`, `Prints`, `Projects`, `Quotes`), one sentence each; the full explanation once, in `Archive-and-Delete` · `docs/adr/0018-archive-delete-bulk.md`: amend, saying this step · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 9 --e2e e2e/archive.e2e.ts e2e/roles.e2e.ts e2e/real-data.e2e.ts e2e/list-bar.e2e.ts`
**Done when:** each list with archived rows has an Archived filter that starts at Not archived and can show only the archived ones or all; an old link with `archived=all` still works
**Commit:** `feat(lists): Archived is a filter with Not archived, Archived and All`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 10 - Type in a filter: "ana" lists every client with "ana" in the name
**Status:** verified
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** Step 9
**Read first:** `apps/web/src/components/ListBar.tsx` (the filter's form: `q`, `submit`) · `apps/web/src/components/DataTable.tsx` (`viewOf`, `Column`) · `packages/core/src/schemas/list.ts` (the `entity` kind of Step 6)
**Copy from:** `ListBar.tsx`, the form as it is: typing already narrows the options shown
**Scope:** the rules of **Apply** in a filter with options, with the clients Ana Pereira (`c1`), Joana (`c2`) and Rui (`c3`) as the example:
1. Something ticked: the ticked ids, whatever is typed. Type "ana", tick Joana → `clientId=c2`.
2. Nothing ticked, text typed, a filter by an entity: the text itself. Type "ana" → `clientId=~ana`, which lists the rows of Ana Pereira, of Joana, and of any client with "ana" added later. It works even if no option shows, because the server knows more clients than the options loaded.
3. Nothing ticked, text typed, a fixed list (a status, an outcome): the values of the options shown. Outcome, type "fail" → `outcome=failed`. With no option shown **Apply** is disabled.
4. Nothing ticked, nothing typed: no filter, as today.
5. Opening a filter whose value is `~ana` puts "ana" in the box, ticks nothing, and the button says `Client: ana`. While text is typed and nothing is ticked, a line under the options says what Apply will do (`role="status"`). Enter in the box applies.
6. Client lists: `Column` gets `filterEntity?: boolean`, and `viewOf` keeps, for a `~text` value, the rows whose option's **label** contains the text, any case (check for `~` before splitting on commas). Set it on the role in `UsersSection.tsx` and the folder in `ChangeProjectsRoot.tsx`; every other client filter with options is a fixed list.
**i18n:** `common:table.typedAll` "Apply shows everything with \"{{text}}\"." · `common:table.searchOptions` becomes "Type to search {{column}}"
**Tests:** `ListBar.test.tsx`: rules 1 to 5 with that example · new `apps/web/src/components/DataTable.test.ts`: `viewOf` with `~text`, ids and a label with a comma · e2e `list-bar.e2e.ts`: on Orders type "ana" in Client, only the matching names stay in the list, Apply without ticking → the orders of both clients, the address has `clientId=~ana`, a reload keeps it, select all takes exactly those rows; tick one → only theirs
**Docs:** `docs/adr/0028-card-lists.md`: the typed filter · `wiki/Orders.md`, `wiki/Quotes.md`, `wiki/Prints.md`: how to filter by part of a name, one sentence each · screenshots: no
**Checks:** `pnpm check:changed --step 10 --e2e e2e/list-bar.e2e.ts e2e/orders.e2e.ts e2e/users.e2e.ts e2e/project-folder.e2e.ts`
**Done when:** in any filter by client, project, printer, brand, model, material, tag, role or folder, typing narrows the names, and Apply without a pick lists every row whose name contains the text
**Commit:** `feat(lists): filter by typed text, not only by picked names`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · reopening a filter reads "ticked" from its boxes, so a box ticked and closed without Apply no longer gets the "Apply shows everything" line

### Step 11 - The filter and sort bar stays in view while scrolling
**Status:** verified
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 10
**Read first:** `apps/web/src/components/SaveBar.tsx` lines 88-100 (how it sticks) · `apps/web/src/components/SelectionBar.tsx` · `apps/web/src/components/DataTable.tsx` (where the bars are drawn) · `apps/web/src/pages/import/ReviewTable.tsx` lines 775-815 · `apps/web/src/pages/settings/ChangeProjectsRoot.tsx` lines 224-265
**Copy from:** `SaveBar.tsx`, its box (`rounded-lg border border-border bg-surface`) and `sticky`
**Scope:**
1. `DataTable.tsx`: one `sticky top-2 z-10 grid gap-2` element, a direct child of the root (a `div` around it would stop it from sticking), holds the `ListBar`, then `notice`, then the selection's bar. So they stack and never cover each other.
2. `ListBar.tsx`: its box looks like the save bar's: `rounded-lg border border-border bg-surface p-2 shadow-sm`, no transparency.
3. `DataTable` gets `notice?: ReactNode`. `ReviewTable.tsx` and `ChangeProjectsRoot.tsx` pass their `SelectionResult` and `SelectionBar` in it and lose their own `sticky` element. `SelectionBar.tsx` loses `sticky top-2 z-10`: it is always inside this one now.
4. On a narrow list, while **Filters** is open the bar scrolls with the page (it can be taller than half a phone): `@2xl:sticky @2xl:top-2` instead of `sticky top-2`.
5. A control reached with Tab must not end up under the bar: links, buttons and fields in the list get `scroll-mt-36`.
6. Check on the pages with several lists (Catalog, Stats, Maintenance) that each bar leaves with its own list, and in the dialog of Change folder that it sticks inside the dialog.
**i18n:** none
**Tests:** e2e `list-bar.e2e.ts`: 40 clients, 1280 x 600: after scrolling to the last row the search box is in the viewport, a filter opened there shows below its button, and with a row ticked both bars are visible and don't overlap (`boundingBox`); the same at 390 x 800 with Filters closed · `review-bulk-edit.e2e.ts` passes unchanged
**Docs:** CLAUDE.md, the list rule: the bar stays in view, a page puts its own messages in `notice` · `docs/adr/0028-card-lists.md` · wiki: `Projects.md` "The list" and `Archive-and-Delete.md` (the bar of ticked rows), one sentence each · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 11 --e2e e2e/list-bar.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/project-folder.e2e.ts e2e/archive.e2e.ts e2e/scroll.e2e.ts`
**Done when:** on a long list the search, filters and sort stay at the top of the window, as the save bar stays at the bottom; the bar of ticked rows sits right under it
**Commit:** `feat(lists): the filter bar stays in view while scrolling`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 12 - Lists are cards: one line when they fit, several lines when they don't
**Status:** todo
**Builder:** Claude · Opus · High (measuring, focus and screen readers) · **Verifier:** Opus · High
**Needs:** Step 11
**Read first:** `apps/web/src/components/DataTable.tsx` · `apps/web/src/styles.css` (the `.grid > * { min-width: 0 }` rule) · `apps/web/src/pages/settings/Sources.tsx` (`LINE_COLUMNS`) · `e2e/helpers.ts`
**Copy from:** `apps/web/src/pages/presets/AllSettings.tsx`, its rows (a table that stacks with classes on the same elements)
**Scope:**
1. **Same elements, two layouts.** `DataTable` keeps `table`, `thead`, `tbody`, `tr`, `th`, `td`, with explicit ARIA roles, because `display: grid` can drop them (spread from one constant: Biome refuses them written out). `data-layout="line"` or `"several"` on the table, and classes, do the rest, so changing layout never re-creates a cell and what is typed in it stays. The `section` with the list's name stays, without `tabIndex` and `overflow-x-auto`.
2. **line:** the table is a grid of one track per column, header and cards are subgrids; each `tr` is a card (`rounded-lg border bg-surface`, a small gap between them), headers on top, numbers at the right. `className` on `Column` becomes `width?: string` (`"16rem"`), the track `minmax(max-content, <width>)`, else `auto`; `LINE_COLUMNS` and `ProjectRoots.tsx` use it. Cells don't wrap and need `min-w-max`: without it the `min-width: 0` rule lets them shrink and the overflow is never seen (it happened in the mockup).
3. **several:** a card is a wrapping flex row: checkbox, title (no label, larger), the row's actions in the corner, then a line break and the other fields, each its label over its value. Fields are spread evenly: `max = floor((w + 20) / (min + 20))` with `min` 150, or 130 when the list is under 600 px; `rows = ceil(n / max)`; `per = ceil(n / rows)`. Examples: 8 fields in 964 px → 5 at most, 2 rows, 4 per row; 6 in 332 px → 2 per row; 9 in 964 px → 5 per row. The labels are `aria-hidden`; the header row stays for screen readers (`sr-only`, no buttons in it). **Select all** moves to a line above the cards, with the same accessible name.
4. **Which one:** new `apps/web/src/lib/cardLayout.ts` with the hook and its pure parts. All cards of the page share the layout: draw `line`; if it is wider than its box, keep that width as `need` and switch to `several`, before the browser paints (`useLayoutEffect`). Measure again when the rows, the columns or the fonts change; when the box changes size (`ResizeObserver`), go back to `line` once it is at least `need` wide. New rows don't switch the layout while the focus is in a field inside a card: it waits until the focus leaves.
5. `Column` gets `rowActions?: "corner" | "row"`: `corner` for icon buttons (set by `archiveColumn`), `row` for buttons with text, on a line of their own at the bottom of the card. Neither has a label.
6. An empty field shows a dash in both layouts, also when the cell's component draws nothing: the value sits in an element with `empty:before:content-['–']`; not for the checkbox and the actions. In `line` a bar that would hold only a sort isn't shown, since the headers sort; in `several` it is.
**i18n:** none
**Tests:** new `apps/web/src/lib/cardLayout.test.ts`: the examples of 3 and the switch both ways, including a box that grows to exactly `need` · new `apps/web/src/components/DataTable.test.tsx` (jsdom, with `scrollWidth` faked): labels but none on the title, dash, select all, a cell's input keeps its text and focus when the layout changes · e2e new `list-cards.e2e.ts`: Clients at 1280 px is `line` and at 390 px `several`; one client with a very long email turns all cards of that page to `several`; `getByRole("table" | "row" | "columnheader" | "cell")` find the same in both; pressing a header sorts · specs that pressed a header to sort where the list is now `several` use `sortBy`
**Docs:** CLAUDE.md, the list rule: cards, the title, `rowActions`, `width`; never a list that scrolls sideways · `docs/dev/builder.md`, the "A list or table" row · `docs/adr/0028-card-lists.md`: layouts and measuring · `wiki/Catalog.md` line 33: how a list shows on a narrow screen, once · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 12`, then all of `pnpm test:e2e`: every list changes
**Done when:** lists that fitted before are still one line per row, with headers; the others show cards with labels; no `DataTable` scrolls sideways at any width
**Commit:** `feat(lists): rows are cards, on one line when they fit`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 13 - Cards: titles and labels of the main lists
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 12
**Read first:** `apps/web/src/components/DataTable.tsx` (`Column`) · the files of the Scope, only their columns
**Copy from:** `apps/web/src/components/ArchiveActions.tsx`, `archiveColumn` (`rowActions: "corner"`)
**Scope:** every list below at 1280 and 390 px; the title is the field that opens the row's page.
1. `ProjectsPage.tsx`: the picture is larger in several lines (`size-8 in-data-[layout=several]:size-14`), and a long name wraps there instead of pushing the card (`wrap-anywhere`, no `shrink-0`).
2. `PrintsPage.tsx`: the Cost cell is aligned left in several lines (`in-data-[layout=several]:text-left` on its `summary`); its breakdown opens inside the card.
3. `MaintenancePage.tsx`, due list: the `action` column gets the header `common:table.actions` and `rowActions: "row"` (**Log done**). `MaintenanceHistory.tsx`: `title: true` on `task` (on a task's own page, which has no such column, the date is the title) and `rowActions: "corner"`.
4. `AlertsPage.tsx`: the `action` column gets `common:table.actions` and `rowActions: "row"`; the title isn't cut in several lines.
5. Check, and fix only what is wrong (a label missing, a cell with its own minimum width, a long address or link that doesn't wrap in several lines): `PrintersPage.tsx` (printers, accessories), `Catalog.tsx` of printers and filament, `PresetTables.tsx`, `FilamentPage.tsx`, `ClientsPage.tsx`, `QuotesTable.tsx`, `OrdersTable.tsx`. A cell that draws an empty element where it has no value draws nothing, so the dash shows.
**i18n:** none new
**Tests:** e2e `list-cards.e2e.ts`: at 390 px, for prints, printers, quotes and alerts: the title has no label, the other fields have theirs, the actions work (archive one print from its card; end a snooze)
**Docs:** none, unless a wiki page names a column that changed · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 13 --e2e e2e/list-cards.e2e.ts e2e/prints-project.e2e.ts e2e/maintenance-history.e2e.ts e2e/alert-view.e2e.ts`
**Done when:** on each of these lists a card reads well at 390 px: a title, labelled fields, nothing cut off or outside the card
**Commit:** `feat(lists): titles and labels on the cards of the main lists`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 14 - Cards: sources, integrations and project folders
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 12
**Read first:** `apps/web/src/pages/settings/AccountSources.tsx` lines 55-70 (`COL`), 170-240 and 540-665 · `apps/web/src/pages/settings/Sources.tsx` lines 225-290 · `e2e/sources-table.e2e.ts`
**Copy from:** `apps/web/src/components/ArchiveActions.tsx`, `archiveColumn` (`rowActions`)
**Scope:**
1. `AccountSources.tsx` and `Sources.tsx`: the actions columns get `rowActions: "corner"`. The minimum widths in `COL`, `ROW_TEXT` and the `min-w-44` of the item cell are for one line only (`in-data-[layout=line]:min-w-…`), and the texts that wrap don't in one line: the list itself now decides what fits. Update the two comments that say cells never wrap.
2. `ProjectRoots.tsx`: the `remove` column gets the header `common:table.actions` and `rowActions: "corner"`.
3. `IntegrationCard.tsx` (sync runs) and `ReceiveSources.tsx`: check only; the first column is the title.
4. `ChangeProjectsRoot.tsx`: its own `select` column goes away; the list uses `DataTable`'s `select` (`when: (r) => r.canEdit`, `bar` with its two buttons), so select all sits where the other lists have it. The names `settings:projects.relink.select…` go if nothing uses them. What select all takes stays the same: every row the filters leave that you can edit.
**i18n:** none new
**Tests:** e2e `sources-table.e2e.ts` at 375 and 1440 px, `project-folder.e2e.ts` and `integrations-edit.e2e.ts` pass, changed only where they name what moved
**Docs:** `wiki/Sources-and-Sync.md`, `wiki/Projects-Settings.md`: only what they say about the table's look · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 14 --e2e e2e/sources-table.e2e.ts e2e/project-folder.e2e.ts e2e/integrations-edit.e2e.ts e2e/consumers.e2e.ts`
**Done when:** the Sources and Consumers tabs, an integration's runs and the project folders are cards that never scroll sideways; every switch, Edit and `⋯` works in both layouts
**Commit:** `feat(settings): sources and project folders as cards`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 14b - Cards: users, roles, templates, emails, logs, hub and stats
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Steps 4c and 12
**Read first:** the files of the Scope, only their columns
**Copy from:** `apps/web/src/components/ArchiveActions.tsx`, `archiveColumn` (`rowActions`)
**Scope:**
1. `UsersSection.tsx`, `RolesSection.tsx`, `TemplatesTable.tsx`: the actions columns get `rowActions: "corner"`. At 390 px the four icons of a template must leave room for its name: if they don't, `rowActions: "row"` there.
2. `EmailsTable.tsx`: `title: true` on `subject`, the field that opens the email. The bar's search is then the subject, and Sent is a date filter.
3. `LogsPage.tsx`: `title: true` on `message`; its details open inside the card and only their own box scrolls (JSON).
4. `TemplatesImport.tsx` (Step 4c): Name is the title, **What to do** a labelled field as wide as its column.
5. Check, and fix only what is wrong: `HubPage.tsx` (devices), `StatsPage.tsx` (four lists), `DesignPage.tsx`.
**i18n:** none new
**Tests:** e2e `list-cards.e2e.ts`: at 390 px, for users, email templates and logs: title, labels, one action each · `emails.e2e.ts`: the history's search finds a subject
**Docs:** `wiki/Emails.md` "Email history" and `wiki/Logs.md` line 29: what the search box finds · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 14b --e2e e2e/list-cards.e2e.ts e2e/users.e2e.ts e2e/roles.e2e.ts e2e/emails.e2e.ts e2e/document-templates.e2e.ts e2e/hub.e2e.ts e2e/import-templates.e2e.ts`
**Done when:** on each of these lists a card reads well at 390 px, and its actions work
**Commit:** `feat(lists): titles and labels on the cards of settings, hub and stats`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 15 - A file's versions as cards
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 12
**Read first:** `apps/web/src/pages/projects/ProjectFiles.tsx` (`VersionsDialog`) · `e2e/upload-conflict.e2e.ts` lines 45-75
**Copy from:** `apps/web/src/pages/settings/ReceiveSources.tsx`, its `DataTable` (client mode, no filters)
**Scope:**
1. `VersionsDialog`: its hand-made `table` becomes a `DataTable` with the same five columns: Version (the title), Saved by, Date, Size, and Download with `rowActions: "corner"`. No filters and no sort, so no bar; the order stays the API's.
2. The list's name is the dialog's title (`projects:files.versions.title`).
**i18n:** none new
**Tests:** e2e `upload-conflict.e2e.ts`: the versions show and Download works, at 1280 and 390 px, with no sideways scroll in the dialog
**Docs:** none · screenshots: in Step 18 (`file-history.png`)
**Checks:** `pnpm check:changed --step 15 --e2e e2e/upload-conflict.e2e.ts`
**Done when:** the versions of a file are cards like every other list
**Commit:** `feat(projects): a file's versions as cards`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 16 - Filament review as cards
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Step 12
**Read first:** `apps/web/src/pages/prints/PrintReviewPage.tsx` lines 250-460 · `e2e/review-tables.e2e.ts` lines 1-85
**Copy from:** `PrintReviewPage.tsx` itself: the columns and their cells stay
**Scope:**
1. The `actions` column gets the header `common:table.actions` and `rowActions: "row"`: Accept or Assign, Add new spool and Don't track on their own line at the bottom of the card, from the left, wrapping on a phone.
2. The Spool picker fills its field in several lines (`in-data-[layout=several]:w-full!`); in one line it keeps the width of its longest spool.
3. The weight you type (Used) is aligned left in several lines, with its field and the "about" mark on one line.
4. Picking a spool can make a card wider: the layout must not change while the picker has the focus (Step 12, item 4). Check it here, and fix it there if it does.
**i18n:** none new
**Tests:** e2e `review-tables.e2e.ts`: at 390 px pick a spool and assign from the card, and tick two rows and assign them together; no sideways scroll at 390 and 1280 px
**Docs:** `wiki/Filament-Review.md` "Review table": cards, where the buttons are · screenshots: in Step 18 (`wiki-print-review.png`)
**Checks:** `pnpm check:changed --step 16 --e2e e2e/review-tables.e2e.ts e2e/v11.e2e.ts`
**Done when:** the review is cards with the spool and the weight as labelled fields and the three buttons under them, on every width
**Commit:** `feat(prints): the filament review as cards`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 17 - Import review as cards
**Status:** todo
**Builder:** Qwen · xhigh · **Verifier:** Opus · High
**Needs:** Step 12
**Read first:** `apps/web/src/pages/import/ReviewTable.tsx` lines 380-480 and 640-815 · `apps/web/src/pages/import/EditCell.tsx` · `apps/web/src/pages/import/ProjectCells.tsx` · `e2e/review-bulk-edit.e2e.ts` · `packages/core/src/schemas/import.ts` lines 130-700 (the column keys)
**Copy from:** `ReviewTable.tsx` itself: the cells stay · `ChangeProjectsRoot.tsx` after Step 14 is not a model here: this list keeps its own selection, because its rows are not what the API lists
**Scope:**
1. The title is the row's own name: `title: true` on the first shown column whose key is `title`, `name` or `model`, in that order; without one, on Row. It has no link, and stays a cell you can edit.
2. The `select` column stays the page's own. `DataTable` knows it by its id `select`: in several lines its `headerCell` goes to the line above the cards and its cells to the corner before the title, as for the built-in selection.
3. In several lines the pickers fill their field instead of `max-w-72` and `max-w-96` (`in-data-[layout=several]:max-w-none`), a message (`import:review.noSpool`, `needsRef`, …) goes under its picker, and an old value struck out stays beside the new one.
4. The status chips stay above the bar. The filters fold behind **Filters** when there are more than 8 (Step 7), which is the case for most files.
5. Editing a cell never changes the layout under the user's hands: open one, type a value longer than the card, and the layout may change only after leaving the field, with the value kept.
**i18n:** none new
**Tests:** e2e `review-tables.e2e.ts` and `review-bulk-edit.e2e.ts` at 1280 px, using `openFilter` and `sortBy` · in the second, a new case at 390 px: edit a title and a date in a card, pick another record in **Update which**, select all, bulk edit, import · `list-cards.e2e.ts`: an import of 20 columns doesn't scroll sideways at 390, 768 and 1280 px
**Docs:** `wiki/Import-and-Export.md` "Review rows": cards, the title, where select all and the filters are · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 17 --e2e e2e/review-tables.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/review-fixes.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** a file of any kind can be reviewed, edited and imported on a phone without scrolling sideways, and works as before on a wide screen
**Commit:** `feat(import): the import review as cards`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 18 - No list scrolls sideways: the test, and new screenshots
**Status:** todo
**Builder:** Qwen · high · **Verifier:** Sonnet · Medium
**Needs:** Steps 13, 14, 14b, 15, 16 and 17
**Read first:** `e2e/list-cards.e2e.ts` · `e2e/app.e2e.ts` lines 255-290 (every route at several widths) · `scripts/screenshots.shot.ts`
**Copy from:** `e2e/app.e2e.ts`, its loop over the routes
**Scope:**
1. `list-cards.e2e.ts`: a test per width (390, 768, 1280, 1440), each `test()` inside the `for`. It seeds one row with long values (a name of 60 characters, a long email, three tags) for each kind the API can add, opens every page with a list (all the pages with a `DataTable`: `grep -rl "<DataTable" apps/web/src`), and fails with the page and the list's name if the page, or a list, is wider than its box (`scrollWidth > clientWidth`).
2. The same loop checks that a page's lists have their bar, and that every card in several lines has a title that isn't empty.
3. Fix what the test finds in the page it finds it in. More than a class or a column setting: say so in the Doubts instead.
4. `pnpm screenshots`: all the lists' pictures in `docs/images` again. In `scripts/screenshots.shot.ts` add one at 390 x 844, `wiki-list-phone.png` (Prints).
5. Read the texts of Steps 7 to 17 once more against the app: `grep -rniE "column header|Show archived|List view|Grid view|click a heading" wiki docs README.md CLAUDE.md` finds nothing that is no longer true.
**i18n:** none
**Tests:** the ones above
**Docs:** `wiki/Catalog.md` or the page that explains how a list works: `wiki-list-phone.png` with its alt text · README "features": lists fit any screen, one line · `docs/adr/0028-card-lists.md`: accepted, with the widths tested · screenshots: yes, all
**Checks:** `pnpm check:changed --step 18 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts`
**Done when:** the test passes for every list at the four widths, and the pictures show the new lists
**Commit:** `test(lists): no list scrolls sideways, and new screenshots`
**Handoff:** -
**Fix list:** -
**Verify log:** -

## Release

### Release 6.7.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.7.0`: CHANGELOG (only what changed since the last 6.7.0 pre-release, on top of its entry), version `6.7.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.7.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
