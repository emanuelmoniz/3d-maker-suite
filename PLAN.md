# 3D Maker Suite - Plan 6.7.0 (open plan)

Only the plan in progress lives here. Earlier plans: 6.6.0 is in its release commit, `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R16).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| Release 6.7.0 | Docs, push & stable release | todo | Claude · Haiku | Low | none | - |
| 5c | Settings → Data: import emails | todo | Qwen | high | Sonnet | Medium |
| 5b | Import emails, the server part | todo | Qwen | xhigh | Opus | High |
| 5 | Settings → Data: export the emails sent | todo | Qwen | high | Opus | High |
| 4c | Settings → Data: import templates, choosing per template | todo | Qwen | high | Sonnet | Medium |
| 4b | Import templates, the server part: update a template you have, or create a new one | todo | Qwen | xhigh | Opus | High |
| 4 | Settings → Data: export the email and document templates | todo | Qwen | high | Sonnet | Medium |
| 3c | Document templates: "Use the default accent color" | todo | Qwen | high | Sonnet | Medium |
| 3b | Email templates: "Use the default accent color" | todo | Qwen | high | Sonnet | Medium |
| 3 | The default accent for emails and documents: the app's, or the company's with user accounts | todo | Qwen | high | Opus | High |
| 2 | Settings: pick your own accent color | todo | Qwen | high | Sonnet | Medium |
| 1 | App logo links to Home; on a phone, Quotes takes Home's place in the bottom bar | todo | Qwen | high | Sonnet | Medium |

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
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 2 - Settings: pick your own accent color
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 3 - The default accent for emails and documents: the app's, or the company's with user accounts
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 3b - Email templates: "Use the default accent color"
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 3c - Document templates: "Use the default accent color"
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 4 - Settings → Data: export the email and document templates
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 4b - Import templates, the server part: update a template you have, or create a new one
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 4c - Settings → Data: import templates, choosing per template
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 5 - Settings → Data: export the emails sent
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 5b - Import emails, the server part
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 5c - Settings → Data: import emails
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

## Release

### Release 6.7.0 - Docs, push & stable release
**Status:** todo
**Builder:** Claude · Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.7.0`: CHANGELOG (only what changed since the last 6.7.0 pre-release, on top of its entry), version `6.7.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.7.0` on `main`. Check the run, the release and the wiki.
**Done when:** every step above is `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
