# 3D Maker Suite - Plan 6.7.0 (open plan), then 6.8.0

Steps 1 to 18, 27 to 29, 32 to 44, 46, 46b, 53, 53b, 54, 55 to 59 and 47 to 52 are 6.7.0 (27 to 29 and 32 to 34 sit before Step 18, 35 to 46b after it; 6.7.0-alpha.1 shipped up to Step 39, its closing step; 6.7.0-alpha.2 ships 53 to 59 and the design system's verified steps 47 to 48c; then the design system 48d to 51, and Step 52 last: the closing step) and end with its release step; steps 19 to 26b are 6.8.0 (scan codes to add spools, the Open Filament Database) and end with the 6.8.0 release step. A 6.8.0 step is built only after 6.7.0 is released, so no 6.8.0 work lands in 6.7.0.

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
| 22b | Filament names and colors become sync and import types | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 22 | The server keeps the filament database's latest copy, and checks for a newer one | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 21b | The Open Filament Database copy shipped with the app, refreshed at every release | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 21 | The Open Filament Database integration (adapter) | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| 20c | Spool form: pick the filament from the Catalog's colors | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 20b | Catalog → Filament: the Filament names and Filament colors tables, entered by hand | todo | Qwen | xhigh | Sonnet | High | Sonnet | Medium |
| 20 | Catalog: filament names, filament colors and their codes (tables, API, rights) | todo | none | - | Sonnet | High | Opus | High |
| 19 | Filament codes and the filament catalog format (core) | todo | Qwen | xhigh | Sonnet | High | Opus | High |
| Release 6.7.0 | Docs, push & stable release | ✅ verified | none | - | Haiku | Low | none | - |
| 52 | Closing: the default logo, the process presets' headers, the resize and wrapping fixes and the design system's screens, the tests again, and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 51 | pnpm design:check: the design system's rules, checked | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 50e | Retired shapes: small corners and small shadows | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 50d | Textareas: every one is a Textarea | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 50c | Bare buttons: projects, the shell and the design page | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 50b | Bare buttons: settings, documents and emails | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 50 | Bare buttons: import, orders and presets | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 49 | The /design page shows every token and component | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 48d | Notice: one box for warnings and errors on a page | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| Release 6.7.0-alpha.2 | - | ✅ verified | none | - | Haiku | Low | none | - |
| 48c | Badge: the other pills (catalog sources, accounts, archive, filament, quotes list) | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 48b | Badge: one pill for every state (printers, quotes, maintenance, project folders) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 48 | Input, Textarea and IconButton | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 47c | The design system's docs: docs/design/, ADR-0030 | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 47b | Dialogs: three named widths | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 47 | Colors: text on a red fill, a darker warning yellow, and stronger input edges | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 59 | Long names wrap after an underscore, not mid-word | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 58b | Spools list: the title is the number and the colour, with Brand and Name columns | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 58 | Spools list: sort by number and by name, filter by brand and by name (the API) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 57b | Two pages that scroll sideways on a phone: a preset's layer chips and a catalog image row | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 57 | No word split mid-letter: `break-all` goes, setting names wrap at their `_` | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 56b | Filters & Order: Order moves to the next line first, the filters wrap only after | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 56 | Filters & Order: the rule that moves Order first, and its measure (the maths) | ✅ verified | Qwen | xhigh | Sonnet | High | Sonnet | Medium |
| 55 | Cards: a card's fields per row follow the window, so a resize never takes them back | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 54 | Process presets table: "Nozzle" and "Layer" as column names | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 53b | The default favicon takes the accent color | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 53 | The default logo takes the accent color (sidebar and sign-in page) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| Release 6.7.0-alpha.1 | - | ✅ verified | none | - | Haiku | Low | none | - |
| 39 | Closing: the lists after Steps 35 to 46b, the sideways test again, and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46b | Review screens: a row on Skip shows plain text, until you pick Create or Update | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 46 | Review screens: every editable cell looks like an input box | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 44 | Lists: one line or cards follows the window, so a resize never takes it back | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 40 | Filters & Order: the card's layout follows the window, so a resize never takes it back | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 42 | The page's content up to 7xl wide (1280 px) | ✅ verified | Qwen | medium | Sonnet | Low | Sonnet | Medium |
| 41 | One-line lists: every header on the same middle line | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 43 | `pnpm step run` runs a step's Needs first, and keeps the closing step last | ✅ verified | none | - | Sonnet | High | Sonnet | Medium |
| 38 | Cards: the title in the one-line size, and the same gap under it as between the lines | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 37 | Alerts history: no Last update; newest raised first | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 36 | Prints list: no Duration, Filament or Cost, and the printer is a link | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 35 | Projects list: no Files and no Last print | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 18 | No list scrolls sideways: the test, and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 34 | Cards with a checkbox: the box in the middle, the second line under the name | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 33b | Spool color: a bigger tile with a color card, a click copies the HEX | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 33 | No pictures in list cards: thumbnails, logos and model pictures go | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 32b | Quotes settings: "Labor rate (per hour)" and "Project labor rate (per hour)" | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 32 | Quote settings: a labor rate and a project labor rate of their own (the setting and the server) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 29 | Filters & Order: a slim card, closed at first, with Filters and Order labels | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 28b | Server lists name the order the API sends | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 28 | Sort always shows the order a list is in; "As listed" goes | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 27 | Alerts: the whole title in the history, and "has no open date" | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 17 | Import review as cards | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 16 | Filament review as cards | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 15 | A file's versions as cards | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 14b | Cards: users, roles, templates, emails, logs, hub and stats | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 14 | Cards: sources, integrations and project folders | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 13 | Cards: titles and labels of the main lists | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12 | Lists are cards: one line when they fit, several lines when they don't | ✅ verified | none | - | Opus | High | Opus | High |
| 11 | The filter and sort bar stays in view while scrolling | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 10 | Type in a filter: "ana" lists every client with "ana" in the name | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 9 | Archived is a filter: Not archived, Archived or All | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8 | Projects: one layout, the list | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 7 | Search, filters and sort in a bar above every list | ✅ verified | none | - | Sonnet | High | Opus | High |
| 6 | Filters by client, project, printer… also take text (the API part) | ✅ verified | none | - | Opus | High | Opus | High |
| 5c | Settings → Data: import emails | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5b | Import emails, the server part | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 5 | Settings → Data: export the emails sent | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 4c | Settings → Data: import templates, choosing per template | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4b | Import templates, the server part: update a template you have, or create a new one | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 4 | Settings → Data: export the email and document templates | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3c | Document templates: "Use the default accent color" | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3b | Email templates: "Use the default accent color" | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3 | The default accent for emails and documents: the app's, or the company's with user accounts | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 2 | Settings: pick your own accent color | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 1 | App logo links to Home; on a phone, Quotes takes Home's place in the bottom bar | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |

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

<!-- /plan-step appends new steps here, before the release section, with the template in .claude/skills/plan-step/SKILL.md. -->

### Step 1 - App logo links to Home; on a phone, Quotes takes Home's place in the bottom bar
**Status:** verified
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
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 2 - Settings: pick your own accent color
**Status:** verified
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
**Verify log:**
- Round 1 · verified · small fixes · step 3 had overwritten e2e/accent.e2e.ts; restored step 2's two tests next to step 3's

### Step 3 - The default accent for emails and documents: the app's, or the company's with user accounts
**Status:** verified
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
**Verify log:**
- Round 1 · verified · small fixes · ADR-0012 listed `companyAccent` as an admin-only infrastructure key: moved it to `settings.branding`, and ADR-0025 notes it

### Step 3b - Email templates: "Use the default accent color"
**Status:** verified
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
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 3c - Document templates: "Use the default accent color"
**Status:** verified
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 4 - Settings → Data: export the email and document templates
**Status:** verified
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 4b - Import templates, the server part: update a template you have, or create a new one
**Status:** verified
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
**Verify log:**
- Round 1 · verified · small fixes · the import's JSDoc moved from its store type onto `importTemplates`

### Step 4c - Settings → Data: import templates, choosing per template
**Status:** verified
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 5 - Settings → Data: export the emails sent
**Status:** verified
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
**Verify log:**
- Round 1 · verified · small fixes · the export's files query takes the emails by subquery, not every id as a bound value (SQLite's limit on a long history), ties in date order by id; the wiki's who-may-export table names the right "Quotes, orders and clients"

### Step 5b - Import emails, the server part
**Status:** verified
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
**Verify log:**
- Round 1 · verified · small fixes · the import reads the zip twice (JSON first, then each needed file stored as it comes) instead of holding every file in memory; an email's entry name must match its id, once (else 400, not a 500 on the insert), with a test

### Step 5c - Settings → Data: import emails
**Status:** verified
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
**Verify log:**
- Round 1 · verified · clean · nothing

<!-- Steps 6 to 18: every list becomes cards. The design all of them share, approved by the user on 2026-12-21:
- A list is a set of cards. One line per card, with column headers on top, when every card fits on one line without wrapping; else all cards of the page show several lines: the title without a label, every other field under its label. The list measures itself, no screen sizes.
- Search, filters, sort and Archived sit in one bar above the cards, in both layouts, never in the headers. Pressing a header of a one-line list still sorts.
- An empty field shows a dash. The bar stays at the top of the window while scrolling.
- `DataTable` keeps its name, its columns and its query in the URL; pages keep using it. -->

### Step 6 - Filters by client, project, printer… also take text (the API part)
**Status:** verified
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
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · projectAccess test: the hidden project's rows shown by id first, and a printer's name matching nothing without printers read

### Step 7 - Search, filters and sort in a bar above every list
**Status:** verified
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
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · four stale wiki lines (Documents, Emails sort sentence; Maintenance due list; Filament-Review's Clear filters)

### Step 8 - Projects: one layout, the list
**Status:** verified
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
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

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
**Status:** verified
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
**Verify log:**
- Round 1 · verified · clean · nothing (the review-fixes phone-width failure, a spool name wider than a 375 px card, moved to Step 16 item 5)

### Step 13 - Cards: titles and labels of the main lists
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 14 - Cards: sources, integrations and project folders
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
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
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 14b - Cards: users, roles, templates, emails, logs, hub and stats
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 15 - A file's versions as cards
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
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
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 16 - Filament review as cards
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 12
**Read first:** `apps/web/src/pages/prints/PrintReviewPage.tsx` lines 250-460 · `e2e/review-tables.e2e.ts` lines 1-85
**Copy from:** `PrintReviewPage.tsx` itself: the columns and their cells stay
**Scope:**
1. The `actions` column gets the header `common:table.actions` and `rowActions: "row"`: Accept or Assign, Add new spool and Don't track on their own line at the bottom of the card, from the left, wrapping on a phone.
2. The Spool picker fills its field in several lines (`in-data-[layout=several]:w-full!`); in one line it keeps the width of its longest spool.
3. The weight you type (Used) is aligned left in several lines, with its field and the "about" mark on one line.
4. Picking a spool can make a card wider: the layout must not change while the picker has the focus (Step 12, item 4). Check it here, and fix it there if it does.
5. (From Step 12's verify) A picked spool's whole name must be readable on a phone. `e2e/review-fixes.e2e.ts` "…at phone width" fails since Step 12: `001-Acme PLA Basic #ff8800 · 1,000 g left` needs 335 px in the Spool combobox, and a card at 375 px has 317 (the old table only fitted it by scrolling sideways, which lists no longer do). With item 2 the field fills the card; if the name still doesn't fit, show the picked spool's whole name in the card (e.g. a line under the field that wraps) and make the test check that instead of the input's `scrollWidth`. Don't skip that test, or check less than that the whole name shows.
**i18n:** none new
**Tests:** e2e `review-tables.e2e.ts`: at 390 px pick a spool and assign from the card, and tick two rows and assign them together; no sideways scroll at 390 and 1280 px · `review-fixes.e2e.ts` at both widths passes (item 5)
**Docs:** `wiki/Filament-Review.md` "Review table": cards, where the buttons are · screenshots: in Step 18 (`wiki-print-review.png`)
**Checks:** `pnpm check:changed --step 16 --e2e e2e/review-tables.e2e.ts e2e/v11.e2e.ts e2e/review-fixes.e2e.ts`
**Done when:** the review is cards with the spool and the weight as labelled fields and the three buttons under them, on every width
**Commit:** `feat(prints): the filament review as cards`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 17 - Import review as cards
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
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
**Verify log:**
- Round 1 · verified · small fixes · the pickers use the `several:` variant; the wiki names the title columns in their order (Title, Name, Model); the phone e2e checks the record picked is the one updated; the Move to root e2e uses an empty root (the scan on a new root raced the import under load)

<!-- Steps 27 to 29 were added on 2026-12-22 for 6.7.0: they sit here, before Step 18 (its screenshots and its no-sideways test come after them), although their numbers follow 26b. -->

### Step 27 - Alerts: the whole title in the history, and "has no open date"
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 13 (it changes the history's columns in `AlertsPage.tsx`)
**Read first:** `apps/web/src/pages/alerts/AlertsPage.tsx` lines 180-310 (`Title`, its `cut` branch) and 627-720 (`History`) · `e2e/alert-view.e2e.ts` lines 59-104
**Copy from:** `AlertsPage.tsx`, `Title`'s own `inList` branch without `cut` (the plain `Link` it already returns)
**Scope:**
1. `AlertsPage.tsx`: `Title` loses the `cut` prop and its comment; with `inList` it always returns the plain `<Link to="/alerts/$id" …>{text}</Link>` (delete `short` and the `HoverText` branch). The history's `alert` column: `cell: (a) => <Title a={a} inList />`. Remove the `HoverText` and `cutText` imports.
2. Delete `apps/web/src/components/HoverText.tsx`, `apps/web/src/lib/cutText.ts` and `apps/web/src/lib/cutText.test.ts`: the history was their only user (`grep -rn "HoverText\|cutText" apps packages` finds nothing else).
3. `apps/web/src/locales/en/alerts.json`: delete `history.cut`; `kinds.spool_no_open_date` becomes "Spool {{name}} has no open date" (the alert's title in the list, the history and the alert's page). `kindNames.spool_no_open_date` ("Spool without open date") and the server's notification text (`apps/server/src/alerts/evaluate.ts` line 423) stay.
4. A long title now makes the history's cards several lines (Step 12 measures it), where the title wraps. Nothing else to do for it.
**i18n:** `alerts:kinds.spool_no_open_date` "Spool {{name}} has no open date" · `alerts:history.cut` removed
**Tests:** e2e `e2e/alert-view.e2e.ts`, the test at line 59 becomes "alerts history: a long title is shown whole": same seed and Dismiss; the link has the text `Clean the nozzle and check the whole extruder for leftover filament` and doesn't end in `(...)`; no tooltip after hovering it; the page doesn't scroll sideways (`document.documentElement.scrollWidth <= document.documentElement.clientWidth`). Drop the focus, Escape and Shift parts (they tested the cut box)
**Docs:** `wiki/Alerts.md` line 126, the **Alert** row: "The title, as a link, always whole. Filters by kind" (drop the 50 characters and **(...)**) · `docs/design-hints.md` lines 20-21: delete the `HoverText` bullet · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 27 --e2e e2e/alert-view.e2e.ts`
**Done when:** the alerts history shows every title whole, with no **(...)**; a spool in use without an open date raises "Spool 046-Bambu Lab PLA Marble White Marble has no open date"
**Commit:** `fix(alerts): whole titles in the history, and "has no open date"`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 28 - Sort always shows the order a list is in; "As listed" goes
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 12, 13, 14b and 17 (they change `DataTable.tsx`, `ListBar.tsx`, `StatsPage.tsx`, `MaintenancePage.tsx` and `ReviewTable.tsx`)
**Read first:** `apps/web/src/components/ListBar.tsx` (`sortKey`, the Sort `Combobox` with its `asListed` option, the direction button's `disabled`) · `apps/web/src/components/DataTable.tsx` (`viewOf`, `currentSort`, the `<ListBar` props) · `apps/server/src/lib/stats.ts` lines 146 and 198 (the stats tables come sorted by total, highest first)
**Copy from:** `ListBar.tsx`, `sortKey` (the new helper sits next to it, in the same style)
**Scope:**
1. `ListBar.tsx`: new exported `startSort<T>(columns: Column<T>[], server: boolean, given?: string): string`, the order a list is in when `query.sort` is absent: `given` when set; else the title column's (`columns.find((c) => c.title) ?? columns[0]`) `sortKey` when it has one; else the first column with a `sortKey`; else `""`. Ascending, so no `-`.
2. `ListBar.tsx`: a top-level prop `defaultSort?: string` replaces `server.defaultSort` (`server` keeps only `filters`); `currentSort = query.sort ?? defaultSort ?? ""`. The Combobox's options are only the sortable columns (delete the `asListed` entry) and its value is `activeSort`. The direction button loses `disabled`: there is always a sort to turn around.
3. `DataTable.tsx`: new prop `defaultSort?: string`, commented "Client mode: the order the rows start in, e.g. `-total`; without it the title column, ascending (`startSort`)". In the component: `const start = startSort(columns, !!server, server?.defaultSort ?? defaultSort)`; `viewOf(columns, rows, { ...query, sort: query.sort ?? start })` (the URL and the query stay without it); `currentSort = query.sort ?? start` (the headers' `aria-sort`); `<ListBar defaultSort={start} server={server ? { filters: server.filters } : undefined} …>`. Until Step 28b, a server list without `defaultSort` falls back to its title column too (right for every one but the filament presets).
4. Client lists whose rows come in another order keep it, by passing `defaultSort`: `StatsPage.tsx`, the Printer, Outcome and Project tables `defaultSort="-total"`, the Filament table `defaultSort="-material"` (its cost column); `ReviewTable.tsx` `defaultSort="row"` (the file's order); `MaintenancePage.tsx`, the due list, `defaultSort="due"` (most due first, as the server sends it). Every other client list starts by its title, ascending (Hub devices, Users, Roles, templates, project folders: by name).
5. Picking the start column in Sort writes it to the query (`sort=name`), as any pick does; Clear filters keeps the sort as today.
**i18n:** `common:table.asListed` removed
**Tests:** `apps/web/src/components/DataTable.test.ts`: `startSort`: `given` wins; the title column; the first sortable column when the title has none; `""` with none · `apps/web/src/components/ListBar.test.tsx`: no "As listed" option; with no `query.sort` and `defaultSort="name"` the Sort combobox shows "Name" and the direction button is enabled · `apps/web/src/components/DataTable.test.tsx`: a client list without a sort shows its rows by the title, ascending; with `defaultSort="-n"` descending · e2e `e2e/list-bar.e2e.ts`: on Clients, Sort shows **Name** at first and offers no **As listed**; on Stats the Project table's first row is the costliest
**Docs:** `wiki/Catalog.md` line 33, after "Search, filter and sort in the bar above the list.": "**Sort** always shows the order the list is in: at first the list's own, by name on most lists." · `wiki/Stats.md` line 78 stays true (check) · `grep -rn "starts with\|is sorted\|sorted by" wiki`: keep every sentence true · `docs/adr/0028-card-lists.md`: the start order (`startSort`, client `defaultSort`) · CLAUDE.md, the "Every list is a `DataTable`" rule: add "a list's start order is `defaultSort` (`server.defaultSort`; in client mode the title column unless set), shown in Sort" · `docs/dev/builder.md`, the "A list or table" row: the same · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 28`, then all of `pnpm test:e2e`: every client list's start order changes
**Done when:** no list shows "As listed"; Sort names the order the rows are in from the first view; Stats, import review and the due list keep their order; the other client lists start by name
**Commit:** `feat(lists): sort always shows the order a list is in`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 28b - Server lists name the order the API sends
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 28
**Read first:** `apps/server/src/lib/list.ts` lines 68-112 (`listPage`: the route's `defaultSort`, else the first key of `sort`) · `apps/web/src/components/DataTable.tsx` (`ServerProps`) · `apps/web/src/pages/printers/Catalog.tsx` (`Section`'s props and its `<DataTable server={…}>`)
**Copy from:** `apps/web/src/pages/orders/OrdersTable.tsx` line 53 (`defaultSort: "-number"` in `server`, matching `apps/server/src/routes/orders.ts` line 122)
**Scope:**
1. `DataTable.tsx`: `ServerProps.defaultSort` becomes required (`defaultSort: string`), commented "The API's sort when `query.sort` is absent: the route's `defaultSort`, else the first key of its `sort` (`listPage`)". `startSort`'s fallback is then only reached in client mode.
2. Set it where it is missing, each from its route: `ClientsPage.tsx` `"name"` (`routes/clients.ts` line 46) · `PrintersPage.tsx`, printers `"name"` (`routes/printers.ts` line 197) and accessories `"name"` (`routes/accessories.ts` line 136) · `MaintenancePage.tsx`, Maintenance tasks `"name"` (`routes/maintenance.ts` line 77) · `PresetTables.tsx`, filament presets `"brand"` (`routes/filament.ts` line 117: brand is first, so the list starts by brand, and Sort says **Brand**).
3. `printers/Catalog.tsx`: `Section` gets the prop `defaultSort: string` and passes it in `server`. Its call sites (`routes/catalog.ts` lines 223-368): `printers/Catalog.tsx` brands `"name"`, printer-models `"model"`; `filament/Catalog.tsx` filament-brands `"name"`, filament-materials `"name"`; `PresetTables.tsx` machine-presets `"name"`, process-presets `"name"`.
4. `pnpm typecheck` then lists any server list still without one: give it its route's value the same way. Don't change a route.
**i18n:** none
**Tests:** typecheck is the guard · e2e `e2e/list-bar.e2e.ts`: on Catalog → Filament presets, Sort shows **Brand** at first; on Printers, **Name**
**Docs:** `wiki/Presets.md`, where the filament presets list is described: one sentence, "The list starts sorted by **Brand**." · `docs/adr/0028-card-lists.md`: a server list always names its route's order · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 28b --e2e e2e/list-bar.e2e.ts e2e/presets.e2e.ts e2e/v11.e2e.ts`
**Done when:** every server list's Sort names the order the API sends at first; a server `DataTable` without `defaultSort` doesn't compile
**Commit:** `feat(lists): server lists name the order the API sends`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 29 - Filters & Order: a slim card, closed at first, with Filters and Order labels
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 28 and 28b
**Read first:** `apps/web/src/components/ListBar.tsx` (the whole bar) · `apps/web/src/components/Collapsible.tsx` (a body that stays mounted while `hidden`) · `apps/web/src/components/DataTable.tsx` (where `ListBar` is drawn, `filtersOpen` and the sticky group) · `e2e/helpers.ts` lines 232-280 (`openFilter`, `sortBy`) · `e2e/list-bar.e2e.ts`
**Copy from:** `Collapsible.tsx`, its `aria-expanded` / `aria-controls` / `hidden` body (not its look: this card is slimmer) · `ListBar.tsx`'s own box (`rounded-lg border border-border bg-surface shadow-sm`)
**Scope:**
1. **The card** (`ListBar.tsx`): the root keeps the box, without its `p-2`. First child: one toggle `button` (`aria-expanded={open}`, `aria-controls` = the body's id, `title` = its text), closed by default. Its text: `table.filtersAndOrder` ("Filters & Order"), or `table.filtersAndOrderOn` ("Filters & Order (2)") when anything is on; a list with no sort uses `table.filters` / `table.filtersOn`; a list with only a sort uses `table.order`. "On" counts the filter buttons with a value, the Archived filter when not at its default, and a search text (1).
   - **Closed:** the button takes the whole line: `flex h-9 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium`, the `SlidersHorizontal` icon (lucide, `size-4`, `aria-hidden`) then the text. About 38 px tall, against 56 px for a `Collapsible`'s title row.
   - **Open:** the same button shows only the icon: `inline-flex size-9 items-center justify-center rounded-lg text-accent`, the text moves to its `aria-label`.
2. **The body:** `<div id hidden={!open} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-3 pb-3">` (mounted while hidden, so typed text and open popovers keep their state). Two groups:
   - **Filters** (when there is a search, a filter button or Archived): `<div role="group" aria-labelledby={id} className="flex min-w-0 grow flex-col gap-1">`, the label `<span id className="text-sm font-medium text-muted">` "Filters", then `<div className="flex flex-wrap items-center gap-2">` with the search box (its classes stay), the filter buttons, Archived and **Clear**.
   - **Order** (when there are sortable columns): `<div className="flex flex-col gap-1">`, `<label htmlFor={orderId} className="text-sm font-medium text-muted">` "Order", then `<div className="flex items-center gap-2">` the `Combobox` (`id={orderId}`, no `aria-label`) and the direction button.
   - Why the Order goes left on a second line: the Filters group `grow`s to fill its line, so when both fit Order sits at the right end; when it doesn't fit, `flex-wrap` puts it on the next line, where it starts at the left (no `ml-auto`, no `justify-end`). Example: a 1000 px list, filters 600 px, Order 260 px → one line, Order at the right; at 390 px → Order on the second line, left-aligned with Filters.
3. **The old fold goes:** delete the **Filters** fold button, `MAX_INLINE`, `alwaysFold` and the `@2xl:hidden` / `@2xl:flex` classes of the buttons' region; the card replaces them at every width. `open` / `onOpenChange` stay (DataTable needs them). Step 12's rule stays: a `line` list whose card would hold only Order has no card.
4. `DataTable.tsx`: the sticky group keeps `filtersOpen ? "@2xl:sticky @2xl:top-2" : "sticky top-2"` (an open card can be half a phone tall); only its comment changes ("With the Filters & Order card open on a narrow list…").
5. `e2e/helpers.ts`: new `openListBar(scope)`: the first button of `scope` named `/^(Filters & Order|Filters|Order)( \(\d+\))?$/`; when its `aria-expanded` is `"false"`, click it. `openFilter` calls it instead of its fold code; `sortBy` calls it and picks in the combobox named **Order**; new `searchList(scope, column, text)` (opens, then fills the searchbox "Search by <column>") and `clearFilters(scope)` (opens, then presses **Clear**).
6. Specs that touch the bar directly use the helpers: `document-templates.e2e.ts` line 253, `scroll.e2e.ts` line 15, `v11.e2e.ts` line 57 → `searchList`; `v13.e2e.ts` line 316 → `clearFilters`. The full e2e run finds any other one: change it to a helper, never weaken it.
**i18n:** `common:table.filtersAndOrder` "Filters & Order" · `common:table.filtersAndOrderOn` "Filters & Order ({{count, number}})" · `common:table.order` "Order" · `common:table.sort` removed (Order replaces it) · `common:table.filters` and `common:table.filtersOn` stay (the label, and the toggle of a list with no sort)
**Tests:** `apps/web/src/components/ListBar.test.tsx`: replace "8 stay out, 9 fold" with: closed at first (filter buttons and the combobox not visible, `aria-expanded="false"`); the toggle's text in its four forms, with a count when a filter or a search text is on; opened, the "Filters" group and the combobox named "Order"; the toggle then has only its `aria-label` · `apps/web/src/pages/import/TemplatesImport.test.tsx`: adjust its combobox count only if the hidden body changes it · e2e `e2e/list-bar.e2e.ts`: the 390 px "Filters (1)" checks (lines 60-75 and 131) become: Clients shows **Filters & Order** closed; open, the labels **Filters** and **Order** are visible; with an email filter on and the card closed it reads **Filters & Order (1)**; at 1280 px the Order group's top equals the Filters group's top, and at 390 px it is below the Filters group with the same left (±1 px) · the sticky tests of Step 11 open the card first
**Docs:** CLAUDE.md, the "Every list is a `DataTable`" rule: search, filters and sort are in the **Filters & Order** card `DataTable` draws above the list, closed at first; "The bar stays at the top" → "The card stays at the top" · `docs/dev/builder.md`, the "A list or table" row and the "A search box or filter above a table" mistake · `docs/adr/0028-card-lists.md`: the bar paragraph (line 18) describes the card instead of the fold, and line 24's "with **Filters** open" · wiki: `wiki/Catalog.md` line 33, the one place that explains it: "Above every list, **Filters & Order** opens the search, the filters and the order; it starts closed and counts the filters that are on, as **Filters & Order (2)**." · `wiki/Projects.md` lines 60-69: the card, and the **Sort** row becomes **Order** · every other "in the bar above the list / table / it / each table" (`grep -rn "bar above" wiki`: Accessories, Alerts, Clients, Documents, Emails ×2, Filament-Review, Filament, Maintenance, Orders, Printers, Prints, Projects-Settings, Quotes, Stats ×2) becomes "in **Filters & Order** above the list" (same noun as before) · `wiki/Stats.md` line 111: "pick **Total cost** under **Order** in **Filters & Order** above it" · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 29`, then all of `pnpm test:e2e`: every list's bar changes
**Done when:** every list shows a slim **Filters & Order** card, closed, with the count of the filters on; open, it shows only the icon, **Filters** over the search and filters, **Order** over the order; when Order doesn't fit beside the filters it is on the second line at the left
**Commit:** `feat(lists): filters and order in a slim card, closed at first`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · stale docs: CLAUDE.md "shown in Sort" → Order, ADR-0018 amended for the card's count and Clear, architecture.md "bar above the list" → the Filters & Order card

<!-- Steps 32 to 34 were added on 2026-12-22 for 6.7.0: they sit here, before Step 18, like 27 to 29. -->

### Step 32 - Quote settings: a labor rate and a project labor rate of their own (the setting and the server)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `packages/core/src/schemas/preferences.ts` lines 80-90 and 185-200 (`laborRatePerHour`, `PREFERENCE_DEFAULTS`) · `packages/core/src/schemas/cost.ts` lines 388-400 (`costContextSchema.quoteDefaults`) · `apps/server/src/lib/cost.ts` lines 210-222 · `apps/server/src/import/commerce.ts` lines 249-262 (`settingsOf`) · `apps/server/src/lib/preferences.ts` (stored rows over the defaults)
**Copy from:** `laborRatePerHour` everywhere it appears in these files (the new key is its twin)
**Scope:** Today one preference, `laborRatePerHour` (default `0`), starts both of a new quote's labor rates. After this step each has its own: `laborRatePerHour` default `10`, new `projectLaborRatePerHour` default `35`, both money in major units.
1. `packages/core/src/schemas/preferences.ts`: after `laborRatePerHour`, `projectLaborRatePerHour: z.number().nonnegative(),` with the comment "Where a new quote's project labor rate starts (6.7.0 Step 32); `laborRatePerHour` starts the rate per print." In `PREFERENCE_DEFAULTS`: `laborRatePerHour: 10,` and `projectLaborRatePerHour: 35,`.
2. No migration: `readPreferences` lays the stored rows over the defaults. An install that never saved a labor rate gets 10 and 35; one that saved `laborRatePerHour` keeps its value, and gets 35 for the project rate. Don't copy the saved rate into the new key.
3. `packages/core/src/schemas/cost.ts`, `costContextSchema.quoteDefaults`: `projectLaborRatePerHour: z.number().int(),` after `laborRatePerHour`. `apps/server/src/lib/cost.ts`: `projectLaborRatePerHour: toMinor(prefs.projectLaborRatePerHour),` after `laborRatePerHour` (35 → `3500`).
4. `apps/server/src/import/commerce.ts`, `settingsOf`: an empty `projectLaborRate` cell takes `minor(prefs.projectLaborRatePerHour)` instead of `prefs.laborRatePerHour`; the comment above says "empty = the Quotes settings defaults".
5. `apps/server/src/lib/auth.ts`: `"projectLaborRatePerHour"` after `"laborRatePerHour"` in the `at("costs", "manage")` list (only Manage on Quotes, orders and clients changes it).
6. The web's test fixtures of a cost context (`apps/web/src/lib/cost.test.ts` line 17, `apps/web/src/lib/quoteParts.test.ts` line 24): add `projectLaborRatePerHour: 0,` beside `laborRatePerHour: 0,` so they still typecheck. Nothing in `apps/web/src` outside tests changes here (Step 32b).
**i18n:** none
**Tests:** `apps/server/src/costs.test.ts`: new test "the labor rates start at 10 and 35, each from its own setting": `GET /api/costs/context` → `quoteDefaults` has `laborRatePerHour: 1000` and `projectLaborRatePerHour: 3500`; `PATCH /api/preferences` `{ laborRatePerHour: 12, projectLaborRatePerHour: 40 }` → `1200` and `4000` · `apps/server/src/auth.test.ts`: if it lists the keys of `costs` manage, add the new one; a user without Manage on costs gets 403 patching `projectLaborRatePerHour` (copy the nearest such case) · `apps/server/src/importExport.test.ts` line 371: a file without the labor columns now gives `{ projectLaborHours: 0, projectLaborRate: 35 }` and `laborRate: 10`; the total stays `2000` (no hours, so the rates add nothing)
**Docs:** `docs/adr/0016-roles-permissions-alerts.md` line 36, the `costs` M keys: add `projectLaborRatePerHour` · `docs/adr/0025-accounting-taxes-documents.md`, after the "Two new quote settings" bullet (line 127): "A new quote's project labor rate starts from its own preference, `projectLaborRatePerHour` (default 35), and the rate per print from `laborRatePerHour` (default 10, was 0) (6.7.0 Step 32)." · the wiki changes with the page in Step 32b · screenshots: no
**Checks:** `pnpm check:changed --step 32`
**Done when:** `GET /api/costs/context` gives both rates, 10 and 35 by default; each can be set apart through `PATCH /api/preferences`; an imported quote without the rate columns takes them
**Commit:** `feat(costs): a default project labor rate of its own`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 32b - Quotes settings: "Labor rate (per hour)" and "Project labor rate (per hour)"
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 32
**Read first:** `apps/web/src/pages/settings/ConfigPages.tsx` lines 35-65 (`CostsConfigPage`, the Costs `Section`) · `apps/web/src/pages/settings/ConfigPage.tsx` lines 20-40 (the number keys) and 115-150 (`num`) · `apps/web/src/pages/quotes/QuoteFormPage.tsx` lines 205-225 (the new quote's start values) · `e2e/accounting-settings.e2e.ts` line 62
**Copy from:** `ConfigPages.tsx`, the **Labor rate** `FormField` (`num("laborRatePerHour", p)`); the `hint` of the Pace field in `PrintsConfigPage`
**Scope:**
1. `ConfigPage.tsx`: add `"projectLaborRatePerHour"` to the union of number keys (next to `"laborRatePerHour"`, line 29) and to the `step` 0.01 case (`key === "energyCostPerKwh" || key === "laborRatePerHour" || key === "projectLaborRatePerHour"`).
2. `ConfigPages.tsx`, the Costs section: the first field becomes `<FormField label={t("settings:costs.laborRate")} hint={t("settings:costs.laborRateHint")}>` (same `num("laborRatePerHour", p)`); right after it a second one, `label={t("settings:costs.projectLaborRate")} hint={t("settings:costs.projectLaborRateHint")}`, `num("projectLaborRatePerHour", p)`. Failure margin and Markup follow, unchanged. The page saves with its `SavePage` as today: nothing else to add.
3. `QuoteFormPage.tsx` line 215: `projectLaborRate: ctx.quoteDefaults.projectLaborRatePerHour / 100,` (line 213 keeps `laborRatePerHour`). A saved quote keeps its own rates: only a new quote starts from these.
**i18n:** `settings:costs.laborRate` "Labor rate (per hour)" (was "Labor rate per hour (pricing calculator)") · new `settings:costs.laborRateHint` "Where a new quote's labor rate per print starts." · new `settings:costs.projectLaborRate` "Project labor rate (per hour)" · new `settings:costs.projectLaborRateHint` "Where a new quote's project labor rate starts: work done once for the whole quote, such as design or setup."
**Tests:** e2e `e2e/accounting-settings.e2e.ts` line 62: `getByLabel("Labor rate (per hour)", { exact: true })` (without `exact` it also finds "Project labor rate (per hour)") · e2e `e2e/quotes.e2e.ts`, new test "Quotes settings: both labor rates start a new quote": open `/quotes/settings`; `getByLabel("Labor rate (per hour)", { exact: true })` has `10` and `getByLabel("Project labor rate (per hour)")` has `35`; fill `12` and `40`, `saveChanges(page)`, reload, they show `12` and `40`; open `/quotes/new`: `getByLabel("Labor rate per hour")` has `12` and `getByLabel("Project labor rate (per hour)")` has `40` (open the section that holds them first, as the test at line 592 does)
**Docs:** `wiki/Quotes-Settings.md` "Costs": the table's first row becomes **Labor rate (per hour)**, "The rate a new quote's labor per print starts with", example `10.00`; a new second row **Project labor rate (per hour)**, "The rate a new quote's [project labor](Quotes.md#pricing) starts with: work done once, such as design or setup", example `35.00`; a sentence under the table: "Out of the box they are `10` and `35`." "The last three are only starting values" → "All four are only starting values" · same page, "How each value reaches a price": **Labor rate**, **Project labor rate**, **Failure margin**, **Markup** · "Change what a new quote starts with", step 2: **Labor rate (per hour)**, **Project labor rate (per hour)**, **Failure margin %** and **Markup %** · `wiki/Quotes.md` lines 134 and 136: "Starts at **Labor rate (per hour)** in [Quotes settings](Quotes-Settings.md#costs)" and "Starts at **Project labor rate (per hour)** in [Quotes settings](Quotes-Settings.md#costs)" · screenshots: `wiki-quotes-settings.png`, in Step 18
**Checks:** `pnpm check:changed --step 32b --e2e e2e/quotes.e2e.ts e2e/accounting-settings.e2e.ts`
**Done when:** Quotes settings shows **Labor rate (per hour)** (10) and **Project labor rate (per hour)** (35) in Costs; a new quote's **Labor rate per hour** and **Project labor rate (per hour)** start from them, each from its own
**Commit:** `feat(quotes): a project labor rate in Quotes settings`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 33 - No pictures in list cards: thumbnails, logos and model pictures go
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 13 (it changed the Projects picture's classes)
**Read first:** `apps/web/src/pages/projects/ProjectsPage.tsx` lines 1-45 (`Thumb`) and 125-160 (the `name` column) · `apps/web/src/pages/printers/Catalog.tsx` lines 15-45 (`Thumb`) and 195-255 (the brands' `name` and the models' `model` columns) · `apps/web/src/pages/filament/Catalog.tsx` lines 1-20 and 60-80
**Copy from:** the `url` column next to them (a cell that draws its text and nothing else)
**Scope:** The user's rule: no thumbnail or picture in any list's cards. The pictures stay where they are shown large: a project's page and its edit page, the brand and model forms, the branding settings. A spool's color is not a picture: Step 33b gives it its own tile. No server change, no image route goes.
1. `ProjectsPage.tsx`: delete `Thumb` (lines 30-43) and `<Thumb p={p} … />` in the `name` cell; the cell keeps its `span` with the link, **Archived**, **Offline** and the design-page link. Remove the imports that are then unused (`projectThumbnailUrl`; `FolderKanban` stays, the empty state uses it; `cx` if nothing else uses it).
2. `printers/Catalog.tsx`: delete the exported `Thumb`. The brands' `name` cell becomes `editLink("/printers/brands/$id/edit", b.id, b.name)` and the models' `model` cell `editLink("/printers/models/$id/edit", m.id, info.get(m.id)?.label ?? m.model)` (no fragment). Remove `imageUrl` from the imports if nothing else in the file uses it.
3. `filament/Catalog.tsx`: `Thumb` leaves the import from `../printers/Catalog.tsx`; the brands' `name` cell becomes `editLink("/filament/brands/$id/edit", b.id, b.name)`; `imageUrl` leaves the import if unused.
4. Check, don't guess: `grep -rln "<DataTable" apps/web/src | xargs grep -ln "<img\|Thumb"` finds nothing. `apps/web/src/lib/cardLayout.ts` keeps its `load` listener (harmless; a cell may load something later).
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts`, new test "lists show no pictures": `seedProject(app.api, "Card project")`, `seedModel(app.api)`; at 1280 and at 390 px, on `/projects`, `/catalog/printers` and `/catalog/filament`, every `table(page, …)` of the page has `locator("img")` count 0, and the Projects card has no folder icon (`locator(".lucide-folder-kanban")` count 0) · the specs that open these lists still pass: `e2e/v12.e2e.ts`, `e2e/projects-list.e2e.ts` if it exists (`grep -rl "goto(\"/projects\")" e2e` lists them)
**Docs:** `wiki/Projects.md` line 43: "The projects show as one table, with each project's picture beside its name. A project with no picture shows a folder icon." → "The projects show as one list of cards. A project's pictures are on its page." · line 47, the **Project** row: "The name, which opens the project, …" (drop "The picture,") · `wiki/Catalog.md` line 61: "The brand. For roles that can manage, it opens the edit form" · line 73: "The model. It opens the edit form" · `grep -n -i "picture\|logo\|thumbnail" wiki/Catalog.md wiki/Filament.md wiki/Printers.md` once more: no sentence may say a list shows one · CLAUDE.md, the "Every list is a `DataTable`" rule, after "Rows are cards (ADR-0028)": "with no pictures in them (thumbnails, logos)" · `docs/dev/builder.md`, the "A list or table" row: the same · `docs/adr/0028-card-lists.md`, a new bullet after **several:**: "A card holds no pictures (thumbnails, logos, model pictures): they are on the item's page or form (6.7.0 Step 33)." · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 33 --e2e e2e/list-cards.e2e.ts e2e/v12.e2e.ts`
**Done when:** Projects, the printer brands and models, and the filament brands lists show no picture or placeholder icon, on any width; the pictures still show on the project page and the edit forms
**Commit:** `feat(lists): no pictures in list cards`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 33b - Spool color: a bigger tile with a color card, a click copies the HEX
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 27 (it deletes `HoverText.tsx`, whose popover this copies; use `git show cc6a13d8:apps/web/src/components/HoverText.tsx` to read it)
**Read first:** `apps/web/src/components/Swatch.tsx` · `apps/web/src/components/HintIcon.tsx` (opens on hover, focus and click; Escape) · `apps/web/src/lib/placePopover.ts` · `apps/web/src/lib/clipboard.ts` (`copyText`) · `apps/web/src/components/CopyButton.tsx` (the copied state and its `role="status"`) · `apps/web/src/pages/filament/FilamentPage.tsx` lines 100-118 (the `filament` column)
**Copy from:** HoverText (before Step 27) for the popover: `popover="manual"`, `showPopover()`, `placePopover(anchor, el)`, closed on Escape and on scroll · `CopyButton.tsx` for the copy and its message
**Scope:** The design the user picked on 2026-12-22 (demo: https://claude.ai/artifact/CKdGfcq8XwKiy6cX77Ky6m, option A with option C's card): the 16 px dot before a spool's name becomes a 28 px tile (40 px on a phone card); pointing at it, or Tab to it, opens a small card with the color large, its name and its hex code; a click (a tap on a phone) copies the hex code.
1. New `apps/web/src/components/ColorChip.tsx`, `export function ColorChip({ hex, name }: { hex: string; name?: string | null })`, commented "A color in a list card (6.7.0 Step 33b): a tile that opens a card with the color large, its name and hex; a click copies the hex. Elsewhere `Swatch` stays."
   - `const code = hex.toUpperCase();` (stored `#rrggbb`, shown and copied as `#RRGGBB`).
   - A `<button type="button">` with `aria-label={name ? t("common:color.named", { name, hex: code }) : t("common:color.hex", { hex: code })}`, `aria-describedby` = the card's id while it is open, `style={{ backgroundColor: hex }}`, classes `size-7 shrink-0 cursor-pointer rounded-md border border-muted several:size-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`.
   - State `open` and `copied: "idle" | "copied" | "failed"`. `onMouseEnter` / `onFocus` → open; `onMouseLeave` / `onBlur` → closed and `copied` back to `"idle"`; Escape and scroll close it (as HoverText). `onClick`: `setOpen(true)`, then `setCopied((await copyText(code)) ? "copied" : "failed")`.
   - The card, while open: `<span ref popover="manual" role="tooltip" id className="pointer-events-none fixed w-44 rounded-lg border border-border bg-surface p-2.5 text-sm text-fg shadow-lg">`, placed with `placePopover(button, el)` in a `useLayoutEffect` (call `el.showPopover?.()`: jsdom has none). Inside: `<span aria-hidden className="block h-18 rounded-md border border-muted" style={{ backgroundColor: hex }} />`; the name (`mt-2 block font-medium`) when there is one; the code (`block text-xs text-muted`); then one line (`mt-1.5 block text-xs`): `t("common:color.clickToCopy")` while idle, `t("common:color.copied")` in `text-accent` once copied, `t("common:color.copyFailed")` in `text-bad` if it failed.
   - Beside the button, `<span role="status" aria-live="polite" className="sr-only">` with the copied / failed text, so a screen reader hears it (the card is `pointer-events-none` and only described).
2. `FilamentPage.tsx`, the `filament` column: `<Swatch hex={s.colorHex} />` → `<ColorChip hex={s.colorHex} name={s.colorName} />`; drop the `Swatch` import if unused. The cell's `span` keeps `flex items-center gap-2`. The tile is not inside the link, so a click copies and doesn't open the spool.
3. `Swatch` stays for everything that isn't a list card (pick lists, print setup, the spool's page, loaded spools). Any list that later shows a color uses `ColorChip` (6.8.0 Steps 20b and 24 say so).
**i18n:** `common:color.named` "Color: {{name}}, {{hex}}" · `common:color.hex` "Color: {{hex}}" · `common:color.clickToCopy` "Click to copy HEX" · `common:color.copied` "HEX copied" · `common:color.copyFailed` "Couldn't copy the HEX"
**Tests:** new `apps/web/src/components/ColorChip.test.tsx` (jsdom, set up like `DataTable.test.tsx`; `vi.mock("../lib/clipboard.ts", () => ({ copyText: vi.fn(async () => true) }))`): the button is named "Color: Plum, #950051" for `hex="#950051" name="Plum"`, and "Color: #950051" without a name; focus → a tooltip with "Plum", "#950051" and "Click to copy HEX"; click → `copyText` called with `"#950051"`, the tooltip and the status say "HEX copied"; blur → no tooltip; focus again → "Click to copy HEX"; Escape closes it; `copyText` resolving `false` → "Couldn't copy the HEX" · e2e `e2e/list-cards.e2e.ts`, new test "filament: a spool's color tile opens its card and copies the HEX": `context.grantPermissions(["clipboard-read", "clipboard-write"])`; a spool like `seedSpool` with `colorHex: "#950051"` and `colorName: "Plum"`; at 1280 px on `/filament` the button "Color: Plum, #950051" is 28 px wide (±1); hover → the tooltip shows "Click to copy HEX"; click → it shows "HEX copied" and `page.evaluate(() => navigator.clipboard.readText())` is `"#950051"`; the URL is still `/filament`; at 390 px the button is 40 px wide (±1)
**Docs:** `wiki/Filament.md` line 38, the **Filament** row: "A colour tile and the spool's name, made of its number, filament and colour, for example `01-PLA Basic Red`. The name opens the spool's page. Point at the tile, or Tab to it, for a card with the colour larger, its name and hex code; click or tap the tile to copy the hex code (the card then says **HEX copied**)." · CLAUDE.md, the list rule: "a color in a card is a `ColorChip`" (after Step 33's "no pictures") · `docs/dev/builder.md`, the "A list or table" row: the same · `docs/adr/0028-card-lists.md`, Step 33's bullet: "A color is a `ColorChip`: a tile (28 px, 40 px in `several`) with a card on hover or focus, and a click copies its hex (Step 33b)." · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 33b --e2e e2e/list-cards.e2e.ts`
**Done when:** the Filament list shows each spool's color as a 28 px tile (40 px on a phone card); hovering or Tab shows a card with the color, its name, its hex and "Click to copy HEX"; a click or tap copies `#RRGGBB` and the card says "HEX copied"
**Commit:** `feat(filament): a bigger color tile in the spool list that copies its hex`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · CLAUDE.md list rule sentence reworded (it ran "ColorChip: one line under the headers")

### Step 34 - Cards with a checkbox: the box in the middle, the second line under the name
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 17, 28 and 29 (they change `DataTable.tsx` before this)
**Read first:** `apps/web/src/components/DataTable.tsx` lines 320-345 (`roleOf`, `fieldsPerRow`) and 490-560 (the card's `tr` and its cells' classes) · `e2e/list-cards.e2e.ts` lines 95-127 (the prints card test) · `docs/adr/0028-card-lists.md` line 29
**Copy from:** `DataTable.tsx` itself: the `several:` classes of the `tr` and of the `select` cell
**Scope:** In `several`, a card is a wrapping flex row today: the checkbox first, then the title, then (after a line break) the fields, which start at the card's left edge, under the checkbox. After this step the checkbox sits at the card's left, in the middle of its height, and everything else (title, fields, the `row` actions) starts at the same left, the title's. `line` doesn't change: its rows are one line and already `items-center`.
1. `DataTable.tsx`, after `roleOf`: `const hasSelect = shown.some((c) => roleOf(c) === "select");` (the built-in selection and a page's own `select` column, as in the import review).
2. The card's `tr`: add `hasSelect && "several:relative several:pl-12"`. `pl-12` (48 px) = the card's `p-3` (12 px) + the checkbox (about 16 px) + the `gap-x-5` (20 px) that was between them, so the title stays where it was and the fields move under it.
3. The `select` cell: replace `"several:order-1 several:pt-0.5"` with `"several:absolute several:top-1/2 several:left-3 several:flex several:-translate-y-1/2"` (out of the flow, centered on the card's height; `flex` so the line height doesn't push the box down). Its `px-3` / `several:px-0` stay.
4. The fields' even share counts the narrower box: `fieldsPerRow(fields, Math.max(0, width - 26 - (hasSelect ? 36 : 0)))`, the comment "The card's border and padding (p-3, and pl-12 beside a checkbox) come off the list's width." Example: Prints at 390 px, list 366 px wide → 304 px for the fields, `max = floor((304 + 20) / 150) = 2`.
5. A card that can't be ticked (`disabled` box) keeps the same layout. The empty-list row ("No rows") has no checkbox and doesn't change. The **Select all** line above the cards stays as it is.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts`, "prints: a card has its title…": before archiving, with `boundingBox()`: the checkbox (`card.getByRole("checkbox")`)'s vertical center is within 2 px of the card's; the Outcome field's cell (`labels(card, "Outcome")`'s cell) starts within 1 px of the title cell's left; the checkbox ends left of the title · a new test "users: a card without checkboxes keeps its fields at the card's left": the Users list at 390 px (no selection there): the first field's left equals the title's left, within 1 px, and both are 13 px (border + `p-3`) from the card's left, within 1 px · `apps/web/src/components/DataTable.test.tsx`: none (jsdom can't measure)
**Docs:** `docs/adr/0028-card-lists.md` line 29, **several:** "a card is a wrapping flex row: the checkbox, the title…" → "a card is a wrapping flex row: the title…; with a checkbox the card gets `pl-12` and the box sits out of the flow at its left, centered on its height, so the fields start under the title (6.7.0 Step 34)" · `wiki/Catalog.md` line 33, after "…each other value under its label.": "A row you can tick has its box at the left of the card, and the values line up under the name." · screenshots: in Step 18
**Checks:** `pnpm check:changed --step 34 --e2e e2e/list-cards.e2e.ts e2e/review-tables.e2e.ts e2e/review-bulk-edit.e2e.ts`
**Done when:** at 390 px every card with a checkbox has the box at its left, in the middle of the card's height, and its second and later lines start under the name; cards without a checkbox and every one-line list look as before
**Commit:** `feat(lists): a card's checkbox in the middle, its fields under the name`
**Handoff:**
- -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 18 - No list scrolls sideways: the test, and new screenshots
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 13, 14, 14b, 15, 16, 17, 27, 28, 28b, 29, 32b, 33, 33b and 34
**Read first:** `e2e/list-cards.e2e.ts` · `e2e/app.e2e.ts` lines 255-290 (every route at several widths) · `scripts/screenshots.shot.ts`
**Copy from:** `e2e/app.e2e.ts`, its loop over the routes
**Scope:**
1. `list-cards.e2e.ts`: a test per width (390, 768, 1280, 1440), each `test()` inside the `for`. It seeds one row with long values (a name of 60 characters, a long email, three tags) for each kind the API can add, opens every page with a list (all the pages with a `DataTable`: `grep -rl "<DataTable" apps/web/src`), and fails with the page and the list's name if the page, or a list, is wider than its box (`scrollWidth > clientWidth`).
2. The same loop checks that a page's lists have their bar, and that every card in several lines has a title that isn't empty.
3. Fix what the test finds in the page it finds it in. More than a class or a column setting: say so in the Doubts instead.
4. `pnpm screenshots`: all the lists' pictures in `docs/images` again. In `scripts/screenshots.shot.ts` add one at 390 x 844, `wiki-list-phone.png` (Prints).
5. Read the texts of Steps 7 to 17 and 27 to 29 once more against the app: `grep -rniE "column header|Show archived|List view|Grid view|click a heading|As listed|bar above|\*\*Sort\*\*" wiki docs README.md CLAUDE.md` finds nothing that is no longer true.
**i18n:** none
**Tests:** the ones above
**Docs:** `wiki/Catalog.md` or the page that explains how a list works: `wiki-list-phone.png` with its alt text · README "features": lists fit any screen, one line · `docs/adr/0028-card-lists.md`: accepted, with the widths tested · screenshots: yes, all
**Checks:** `pnpm check:changed --step 18 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts`
**Done when:** the test passes for every list at the four widths, and the pictures show the new lists
**Commit:** `test(lists): no list scrolls sideways, and new screenshots`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the test also opens the settings, sources, documents, import and catalog library pages and a printer's and a project's page; DataTable cells carry `data-role`, so the title check looks at the title cell

### Step 35 - Projects list: no Files and no Last print
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/projects/ProjectsPage.tsx` lines 1-20 (imports) and 76-200 (`ProjectsTable`) · `apps/web/src/locales/en/projects.json` lines 8-25 · `wiki/Projects.md` lines 40-72
**Copy from:** none (columns go, nothing is added)
**Scope:** The user's words: "in projects table remove these values from cards and from filters and order: Files, Last print". `ProjectsTable` is also the projects list on other pages (a client's), which lose them too. The Filters & Order card is drawn from the columns, so removing a column removes its filter and its Order entry. **No server change:** the API keeps `lastPrintAt` as a sort and a filter (`projectFilters`) and `meta.files` in the rows.
1. `ProjectsPage.tsx`, `ProjectsTable`'s `columns`: delete the whole `lastPrintAt` column (`id: "lastPrintAt"`, with its `sort` and `filter`) and the whole `files` column (`id: "files"`). The other columns keep their order: name, materials, cost, slicing, tags, archive.
2. `ProjectsPage.tsx`: remove the import of `formatDate` from `../../lib/format.ts` (its only use was the Last print cell; `grep -n formatDate` must then find nothing).
3. `apps/web/src/locales/en/projects.json`: delete `list.columns.files` ("Files"), `list.columns.lastPrintAt` ("Last print"), `list.files_one`, `list.files_other` and `list.noFolder`. Keep every other `files` key in the file (line ~181 and the `files` block ~315 are the project page's). `pnpm i18n:check` must pass (no unused, no missing).
**i18n:** removed: `projects:list.columns.files`, `projects:list.columns.lastPrintAt`, `projects:list.files_one`, `projects:list.files_other`, `projects:list.noFolder`; none added
**Tests:** e2e `e2e/list-cards.e2e.ts`, new test "projects: no Files or Last print in the cards, the filters or the order": `seedProject(app.api, "Card project")`; at 390 px on `/projects` the card (`table(page, "Projects")`, the row with "Card project") has no field label "Files" or "Last print" (`labels(card, "Files")` and `labels(card, "Last print")` count 0); open the **Filters & Order** card: no button whose name starts with "Last print"; the order combobox's options (open it) don't include "Last print"; at 1280 px no column header "Files" or "Last print" (`getByRole("columnheader")`) · the specs that open `/projects` still pass: `e2e/archive.e2e.ts`, `e2e/v12.e2e.ts`, `e2e/v13.e2e.ts`, `e2e/scroll.e2e.ts`, `e2e/projects-scan-header.e2e.ts`
**Docs:** `wiki/Projects.md`, "The list" table: delete the **Last print** row and the **Files** row · "Filters" table: delete the **Last print** row; the **Order** row: "By **Project** or **Cost**. It starts at **Project**, descending, so the highest number comes first" · `grep -n "Last print\|No folder" wiki/*.md README.md docs/*.md`: only the project page's plate line (`wiki/Projects.md` ~206, "**Last print:** with the time and weight…", which is the project page, not the list) may stay · screenshots: in Step 39
**Checks:** `pnpm check:changed --step 35 --e2e e2e/list-cards.e2e.ts e2e/archive.e2e.ts e2e/v12.e2e.ts`
**Done when:** the Projects list shows no Files and no Last print, on one line or as cards; Filters & Order has no Last print filter and its Order lists only Project and Cost; `pnpm i18n:check` passes
**Commit:** `feat(projects): no Files and no Last print in the projects list`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 36 - Prints list: no Duration, Filament or Cost, and the printer is a link
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/prints/PrintsPage.tsx` lines 1-180 (imports and `PrintsTable`) · `apps/web/src/locales/en/prints.json` lines 8-21 · `wiki/Prints.md` lines 34-48
**Copy from:** `apps/web/src/pages/prints/PrintDetailPage.tsx` line ~36, the printer link: `<Link to="/printers/$id" params={{ id }} className={textLink}>`
**Scope:** The user's words: "in prints table remove these values from cards and from filters and order: Duration, Filament, Cost" and "the printer value should be a link". `PrintsTable` is also the prints list on a spool's, an order's and a project's page: they change the same way. **No server change:** the API keeps `durationSec` as a sort and a filter (`printFilters`). The print's page keeps its duration, filament and cost.
1. `PrintsPage.tsx`, `PrintsTable`'s `columns`: delete the whole `duration` column (with its `sort`, `filter`, `filterScale`, `filterHint`), the whole `filament` column and the whole `cost` column (the `details` with `CostBreakdown`).
2. Then remove what only they used: the `grams` helper in `PrintsTable`, `const money = useMoney();`, and the imports `CostBreakdown`, `useMoney`, `Duration` (`./Duration.tsx`, still used by `PrintDetailPage.tsx`: don't delete the file) and `formatWeight` (keep `formatDateTime` in that import). `pnpm typecheck` and `pnpm lint` show anything left over.
3. The `printer` column's cell: the name becomes a link to the printer's page, the **Archived** label stays after it:
   ```tsx
   <span className="flex items-center gap-2">
     <Link to="/printers/$id" params={{ id: printer.id }} className={textLink}>
       {printerName(t, printer)}
     </Link>
     {printer.archivedAt && <ArchivedBadge />}
   </span>
   ```
   (`Link` and `textLink` are already imported.) A print whose printer isn't in the list (`printer` undefined) still draws nothing, as now.
4. `apps/web/src/locales/en/prints.json`: delete `list.columns.duration` ("Duration"), `list.columns.filament` ("Filament") and `list.durationUnit` ("In minutes"). **Keep** `list.columns.cost`: `PrintDetailPage.tsx` line ~207 uses it for its Cost heading. `pnpm i18n:check` must pass.
**i18n:** removed: `prints:list.columns.duration`, `prints:list.columns.filament`, `prints:list.durationUnit`; none added
**Tests:** e2e `e2e/list-cards.e2e.ts`, "prints: a card has its title…" (keep what it checks): after the existing label checks, `labels(card, "Duration")`, `labels(card, "Filament")` and `labels(card, "Cost")` have count 0, and `card.getByRole("link", { name: "Test Printer" })` (`seedPrinter`'s default name; it returns only `{ id }`) is visible and has `href` ending in `/printers/<printer.id>`; new test "prints: no Duration, Filament or Cost in the filters or the order, and the printer opens its page": a print seeded as in that test with `durationSec: 3600`; at 1280 px on `/prints`: no column header "Duration", "Filament" or "Cost"; open **Filters & Order**: no button whose name starts with "Duration"; the order combobox's options don't include "Duration"; click the printer's link in the row → the URL is `/printers/<id>` · the specs that open `/prints` still pass: `e2e/archive.e2e.ts`, `e2e/prints-project.e2e.ts`, `e2e/v12.e2e.ts`, `e2e/v13.e2e.ts`, `e2e/roles.e2e.ts`, `e2e/orders.e2e.ts` (an order's prints list)
**Docs:** `wiki/Prints.md`, the list table: the **Printer** row: "The printer's name, which opens its page, with an **Archived** label if it is archived"; delete the **Duration**, **Filament** and **Cost** rows · line 48: "**Print**, **Project**, **Started**, **Printer** and **Outcome** have filters too." (drop "and **Duration**" and the sentence "In the **Duration** filter, type minutes.") · "Estimated durations" (~99) stays: the print's page shows the `~` duration; check its text names no list column · `grep -rn "Duration\|grams used" wiki/Filament.md wiki/Orders.md wiki/Projects.md`: a page that describes its embedded prints list's columns follows the same change · screenshots: in Step 39
**Checks:** `pnpm check:changed --step 36 --e2e e2e/list-cards.e2e.ts e2e/archive.e2e.ts e2e/prints-project.e2e.ts e2e/orders.e2e.ts`
**Done when:** the Prints list (and a spool's, an order's and a project's prints list) shows no Duration, Filament or Cost, on one line or as cards; Filters & Order has no Duration filter or order; the printer's name opens the printer's page; the print's own page still shows duration, filament and cost
**Commit:** `feat(prints): a leaner prints list whose printer opens its page`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 37 - Alerts history: no Last update; newest raised first
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/alerts/AlertsPage.tsx` lines 598-690 (`History`, its `DataTable`) · `apps/server/src/routes/alerts.ts` lines 140-185 (the history route's `listPage`) · `apps/server/src/alerts.test.ts` lines 334-375 (the history test and its direct `db.insert(schema.alerts)`) · `docs/adr/0028-card-lists.md` line 18 (Order names the list's order; `server.defaultSort` is the route's)
**Copy from:** `alerts.test.ts` line ~358, the read `sync_success` insert (a row that is in the history at once)
**Scope:** The user's words: "in alerts history table remove last update from card and from filter and order". The list is sorted by Last update today (`defaultSort: "-updatedAt"` in the page and the route). A list's order must be one Order can name (Step 28/28b), so with the column gone the history starts at **Raised**, newest first, in the page **and** the API (decided here). The API keeps `updatedAt` in the rows, as a sort and as a filter (`alertHistoryFilters`, `alertHistorySortFields`): only the default changes.
1. `AlertsPage.tsx`, the history `DataTable`: delete the whole `updatedAt` column (`id: "updatedAt"`, header `alerts:history.columns.updated`); `server.defaultSort: "-updatedAt"` → `"-createdAt"`. `formatDateTime` stays (Raised uses it).
2. `apps/server/src/routes/alerts.ts`, the history route's `listPage(…)`: `defaultSort: "-updatedAt"` → `defaultSort: "-createdAt"`. Nothing else in the route changes (`sort.updatedAt` stays).
3. `apps/web/src/locales/en/alerts.json`: delete `history.columns.updated` ("Last update").
**i18n:** removed: `alerts:history.columns.updated`; none added
**Tests:** `apps/server/src/alerts.test.ts`, new `it("history starts at the newest raised; updatedAt still sorts")`: insert two read `sync_success` rows as at line ~358 (`entityId` `"run-a"` and `"run-b"`), A with `createdAt: "2026-12-01T00:00:00.000Z"`, `updatedAt: "2026-12-20T00:00:00.000Z"`, B with `createdAt: "2026-12-10T00:00:00.000Z"`, `updatedAt: "2026-12-11T00:00:00.000Z"`; `GET /api/alerts/history` → items in the order B, A; `?sort=-updatedAt` → A, B · e2e `e2e/list-cards.e2e.ts`, "alerts: a card shows its whole title…": after the existing label checks, `labels(card, "Last update")` has count 0; then at 1280 px no column header "Last update", and in the open **Filters & Order** no button whose name starts with "Last update", the Order combobox shows "Raised" and its options don't include "Last update" · `e2e/alert-view.e2e.ts` and `e2e/v13.e2e.ts` still pass
**Docs:** `wiki/Alerts.md`, "Alerts history" table: delete the **Last update** row; the **Raised** row: "When it appeared. Sorts and filters by date. The newest are first" · `docs/architecture.md`: `grep -n "alerts/history" docs/architecture.md`; where it names the history's order, "newest raised first (`-createdAt`, 6.7.0 Step 37)" · screenshots: in Step 39
**Checks:** `pnpm check:changed --step 37 --e2e e2e/list-cards.e2e.ts e2e/alert-view.e2e.ts`
**Done when:** the Alerts history shows no Last update, on one line or as cards, and Filters & Order has no Last update filter or order; the list opens newest raised first and Order says **Raised**; the API's default history order is `-createdAt`
**Commit:** `feat(alerts): no Last update in the alerts history, newest raised first`
**Handoff:** -
**Fix list:** -
**Verify log:** Round 1 · verified · clean · nothing

### Step 38 - Cards: the title in the one-line size, and the same gap under it as between the lines
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 36 (the prints card test here counts the four fields Step 36 leaves)
**Read first:** `apps/web/src/components/DataTable.tsx` lines 505-575 (the card's `tr` and its cells' classes) · `e2e/list-cards.e2e.ts` lines 100-160 (the prints card test, `labels`, `titleCell`) · `docs/adr/0028-card-lists.md` line 29
**Copy from:** `DataTable.tsx` itself (classes only)
**Scope:** The user's words: "if the card is in 2 lines, the title has a bigger font than when it has 1 line; keep this consistent, use the same font size as in the one-line card. Also reduce the spacing between the title line and the second line: the same as from the 2nd line to the 3rd." Classes only; `line` doesn't change.
1. **Font size.** The title cell (`role === "title"`): delete `several:text-lg`. Keep `several:font-medium` (the title still stands out by its weight). The title is then the body size (16 px), as in a one-line card.
2. **Why the gap is too big (measured on 2026-12-22 in Chrome with the card's flex box):** the card is a wrapping flex row with `gap-y-2` (8 px). The line break under the title is the row's `::after` (`basis-full`, 0 high) with `-mb-2`, meant to cancel one gap. But a flex line is never shorter than 0, so the negative margin does nothing: title → fields is 8 + 0 + 8 = **16 px**, between field lines **8 px**. And the `corner` actions are 36 px buttons (`Button`'s `h-9`) on a 24 px title line, so on a list with Archive/Delete the fields start 12 px lower still (28 px under the title text).
3. **The fix** (measured the same way: title → fields 8 px, field line → field line 8 px, with and without corner buttons, with a title over several lines; a card with no fields keeps its 12 px bottom padding instead of 20):
   - the card's `tr`: in `"several:after:order-4 several:after:-mb-2 several:after:basis-full several:after:content-['']"` delete `several:after:-mb-2`;
   - the title cell: add `several:-mb-2` (the title line ends 8 px early, so its gap and the 0-high break line add up to the 8 px of one gap);
   - the corner cell (`role === "corner"`): add `several:-mt-1.5 several:-mb-3.5` (the 36 px buttons sit centered on the 24 px title line, 6 px above and below it, and take no more room than the title: 36 − 6 − 14 = 16 = 24 − 8).
   - Change the comment above the `tr`'s classes to: "The `after` box breaks the line under the title, before the fields. A flex line is never shorter than 0, so the title line itself ends 8 px early (`-mb-2` on the title, the corner's buttons centered on it): the gap under the title is one `gap-y-2`, as between the fields' lines."
4. Nothing else moves: the checkbox (Step 34, absolutely placed), the fields' widths, the `row` actions line, the `line` layout.
5. No screenshots here: Step 39 takes them all once Steps 35 to 38 are in.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts`, "prints: a card has its title…" (after Step 36 the seeded print's card at 390 px has 4 fields, 2 per line: Project and Started, then Printer and Outcome): with `boundingBox()` on the title cell (as the test already finds it), the "No project" cell and the Printer cell (`card.getByRole("cell").filter({ hasText: "Test Printer" })`): `projectBox.y - (titleBox.y + titleBox.height)` and `printerBox.y - (projectBox.y + projectBox.height)` are both 8 within 1 px; the title cell's computed `font-size` (`evaluate((el) => getComputedStyle(el).fontSize)`) equals the Project cell's; then at 1280 px (the list is `line`) the title cell's `font-size` is the same value as at 390 px · `apps/web/src/components/DataTable.test.tsx`: none (jsdom can't measure) · `e2e/review-tables.e2e.ts` and `e2e/review-bulk-edit.e2e.ts` still pass (cards with a checkbox)
**Docs:** `docs/adr/0028-card-lists.md` line 29, **several:** "the title (no label, larger)" → "the title (no label, the body size like a one-line card's, in `font-medium`)"; add after "…then the `row` actions on a line of their own": "The line under the title is one `gap-y-2`, as between the fields' lines: the title ends 8 px early (`-mb-2`) and the corner's 36 px buttons sit centered on its line (`-mt-1.5 -mb-3.5`), since the 0-high break line can't take a negative margin (6.7.0 Step 38)." · `wiki/`: none (`wiki/Catalog.md`'s card paragraph names no size or spacing) · screenshots: in Step 39
**Checks:** `pnpm check:changed --step 38 --e2e e2e/list-cards.e2e.ts e2e/review-tables.e2e.ts e2e/review-bulk-edit.e2e.ts`
**Done when:** on every list a card's title is the same size as in a one-line list; the gap from the title to the second line equals the gap between the second and third lines (8 px), with or without Archive/Delete buttons in the corner
**Commit:** `feat(lists): a card's title in the one-line size, with one gap under it`
**Handoff:** -
**Fix list:** -
**Verify log:** Round 1 · verified · clean · nothing

### Step 43 - `pnpm step run` runs a step's Needs first, and keeps the closing step last
**Status:** verified
**Local builder:** none (the runner that starts Qwen's sessions: changed through Claude, docs/dev/workflow.md) · **Claude builder:** Sonnet · High · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `scripts/step-run.mjs` lines 25-100 (`STAGES`, `MODES`, `expandIds`, `stepsToRun`) and 400-550 (`runCommand`: the dry run, the loop over `picked`, `stopped`, `finish`) · `scripts/step.mjs` lines 53-90 (`parsePlan`) and 461-494 (`overview`, what `pnpm step` prints) · `scripts/step-run.test.mjs` (the `plan()` helper, "picking the steps", "a run" with its fake `claude` and `setStatus`) · `scripts/step.test.mjs` lines 1-50 · `docs/dev/workflow.md` sections "Run a batch by itself" and "Troubleshooting"
**Copy from:** `expandIds` in `step-run.mjs` (ids and ranges in PLAN.md's order, the error for an unknown id); the "a run" tests in `step-run.test.mjs` (fake sessions that set a Status and commit)
**Scope:** The user's words: "Step 39 is not building, I don't know why; fix that, so the pipeline can be executed without errors." What happened (`logs/steps/39-build-20261222-111742.jsonl`, `pnpm step run --status`): `pnpm step run pipeline 35,36,37,38,39` started at 10:44; at 11:0x the plan gained Steps 41 and 42 and Step 39's **Needs** named them; the run reached 39 at 11:17, the build session saw two `todo` Needs, refused (rightly) and the run stopped: "step 39 is todo, not built". The runner never reads **Needs**, nor PLAN.md again during a run. The fix: a run builds a step's open Needs first, also those added to PLAN.md while it runs, and a release's **closing step** (the sideways test and the screenshots, marked `**Closing step:** yes`, always the release's last step) stands on every step before it.
1. `scripts/step.mjs`, `parsePlan`: each step also gets `needs`, the text of its `**Needs:**` line before the first ` (` (trimmed; `""` with no such line), and `closing`, `true` when a line starts with `**Closing step:** yes` (else `false`). Nothing else in it changes.
2. `scripts/step-run.mjs`, new `export function needsOf(step, steps)`: the ids of the Steps it stands on, in PLAN.md's order, no duplicates. From `step.needs`: empty or starting with `none` → none; else drop the words `Steps`, `Step`, `and` and commas, and read each `\d+[a-z]?` id or `A to B` range (every Step from A to B in PLAN.md's order, as `expandIds` reads `A-B`). An id PLAN.md has no `### Step` for is an earlier plan's (done): skip it. A `closing` step also stands on every `Step` above it up to the previous `### Release` (the start of the file when none). Examples: `"Steps 18, 35, 36, 37, 38, 41 and 42"` → `18, 35, 36, 37, 38, 41, 42`; `"Step 36"` → `36`; `"none"` → none; `"Steps 35 to 38 and 41"` → `35, 36, 37, 38, 41`; `"Step 7"` when PLAN.md has no Step 7 → none.
3. `scripts/step-run.mjs`, new `export function planRun(mode, ids, steps)` → `{ picked, added }`, used by `runCommand` instead of calling `stepsToRun` on the ids alone. A need is **met** when it is `verified`, or `built` in a `build` run, or already earlier in this run. Each unmet need whose Status is one `MODES[mode]` takes goes into the run right **before** the step that needs it, its own unmet needs first (recursively, PLAN.md's order); a need that is unmet and that this mode can't take throws before anything starts: ``Step 39 needs step 41, which is todo: run `pnpm step run pipeline 41,39`.``; two steps that need each other throw `Steps 41 and 39 need each other.` `added` lists the ids it put in. Then `stepsToRun` checks the whole list as today. Worked example (PLAN.md order 43, 41, 42, 40, 44, 39 then `### Release 6.7.0`; 39 is closing and names `Steps 18, 35, 36, 37, 38, 40, 41, 42, 43 and 44`; 18 and 35-38 verified, the rest todo): `planRun("pipeline", ["39"])` → picked `43, 41, 42, 40, 44, 39`, added `43, 41, 42, 40, 44`; `planRun("build", ["41", "39"])` → `41, 43, 42, 40, 44, 39`; `planRun("verify", ["39"])` with 39 built and 42 todo → throws naming 42.
4. `scripts/step-run.mjs`, `runCommand`: print `Added to the run: 43, 41, 42, 40, 44 (step 39 needs them).` (one line per step that pulled some in) before the first session, also on `--dry-run` (whose list then shows them). The loop works on a queue: before a step's first session it reads PLAN.md again and calls `planRun(mode, [id], fresh)` with the steps this run already finished counted as met; new needs (PLAN.md edited during the run) go in front of it, printed `Step 39 now needs 41, 42 (PLAN.md changed): running them first.`, and `status.ids` (what `--status` shows) is updated. A need that can't be taken then stops the run with that message, as `stopped(...)` does today. `Not started:` lists the queue.
5. `scripts/step.mjs`, `overview` (`pnpm step`): after the list, for each closing step that is still open, a warning for every open Step that sits after it and before the next `### Release`: `⚠ Step 45 comes after the closing step 39: move it above, and add it to 39's Needs.`
6. `docs/dev/workflow.md`: in "Run a batch by itself", a paragraph: "A run reads each step's **Needs** and runs the open ones first, in PLAN.md's order, also those added while it runs; a release's closing step (`**Closing step:** yes`: the sideways test and the screenshots) stands on every step above it, so `pnpm step run pipeline 39` builds and verifies the whole release. A need the stage can't take (a `verify` run and a `todo` need) stops it before it starts." Troubleshooting: change the row "Stopped at step N: step N is todo, not built" cause to "…a guard in the skill (tree, a refused permission) or a give-up; Needs are run first since Step 43" and add a row `"Step N needs step M, which is todo"` → "Run a pipeline, or build M first". In "Where things are", `scripts/step-run.mjs` says it also follows Needs.
**i18n:** none
**Tests:** `scripts/step.test.mjs`, `parsePlan`: reads `needs` (the text before ` (`) and `closing` · `scripts/step-run.test.mjs`, "picking the steps": `needsOf` with the five examples of Scope 2 plus a closing step; `planRun` with the three results of Scope 3's worked example, a cycle, and an id in Needs PLAN.md doesn't have · "a run": `build 11` where Step 11 names `**Needs:** Step 10` builds 10, then 11; a run of `build 10,11` where the fake build of step 10 also writes `**Needs:** Step 10b` into step 11 (and commits) builds 10, 10b, then 11, and prints "now needs" (extend the `plan()` helper with an optional Needs and closing line) · dry run: prints `Added to the run`
**Docs:** `docs/dev/workflow.md` as Scope 6 · wiki: none (developer tooling) · screenshots: no · CLAUDE.md: none (its Workflow line on the closing step is added with this plan)
**Checks:** `pnpm check:changed --step 43`, and `pnpm vitest run scripts/step.test.mjs scripts/step-run.test.mjs` passing
**Done when:** `pnpm step run pipeline 39 --dry-run` lists 43, 41, 42, 40, 44 before 39 with `Added to the run`; a plan edited during a run gets its new Needs run first instead of a stopped run; `pnpm step` warns about a step placed after a closing step; the tests pass
**Commit:** `feat(scripts): pnpm step run runs a step's Needs first and keeps the closing step last`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 41 - One-line lists: every header on the same middle line
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none (Step 38 also changes `DataTable.tsx`, in the cards' `tbody`; this step changes one class in the `thead`: plan for the file as Step 38 leaves it)
**Read first:** `apps/web/src/components/DataTable.tsx` lines 454-505 (the `thead`, its `th` and the span inside it) · `e2e/list-cards.e2e.ts` lines 1-45 (imports, `table`, `layout`) and 423-454 (the color tile test: how it seeds a spool) · `docs/adr/0028-card-lists.md` line 28
**Copy from:** the color tile test in `e2e/list-cards.e2e.ts` (`seedFilament`, `filamentOf`, the spool POST) for the seed; the sort button's `h-9` in `DataTable.tsx` line 490 for the fix
**Scope:** The user's words: "in a table layout where the item cards have only one line, it shows headers before the table. Some of them are not vertically aligned; they need to be aligned with each other, e.g. the printers page's Actions header. Check all headers."
1. **What is wrong (measured on 2026-12-22 at a 1600 px window, every list, the middle of each header's text or control against the middle of the header row):** a header with a sort button is centered (0 px), because the button is `h-9` like the `th`. Every other header sits at the top of its 36 px `th`: plain text **7.5 px** above the middle, the **Select all** checkbox **8.5 px** above. The plain headers found: Actions (every list with row actions), Tags (Printers, Spools, Prints, Projects), Price (Spools), Printer (Prints), Interval (Maintenance types), Materials and Slicing (Projects), Website and Slicer (Catalog brands and presets), Nozzle (°C) / Bed (°C) and Default price per kg (Catalog filament), Alert (Alerts), Enabled (Roles). Lists with only sort buttons (Stats, Logs, Users but Actions, Documents but Actions) were fine.
2. **The fix (tried on 2026-12-22 and measured the same way: every header of every list at 0 px, checkbox included):** `DataTable.tsx`, the span inside the `th` (line 480): `"inline-flex items-center gap-1 several:hidden"` → `"inline-flex h-9 items-center gap-1 several:hidden"`. Add above the span the comment `{/* `h-9`, as a sort button: a plain header and a header control sit on the row's middle, not at its top. */}`.
3. Nothing else changes: the `th` keeps `h-9`, the sort button keeps its own `h-9`, the `several` layout (headers `sr-only`) and the cells are untouched. Check the tailwindcss-intellisense diagnostics for `DataTable.tsx` (CLAUDE.md, canonical classes).
4. No screenshots here: Step 39 retakes them all.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts`, new test `"line: every header sits on the header row's middle"`: seed a printer (`seedPrinter(app.api, "P1")`) and a spool as the color tile test does, `asAdmin(page)`, `page.setViewportSize({ width: 1600, height: 900 })`; for each of `"/printers"` (Select all, sort headers, Tags, Actions) and `"/filament"` (Price, Tags, Actions): `page.goto(route)`, wait until the first table's `data-layout` is `"line"` (`expect.poll`), then in one `page.evaluate` take the `thead tr` of `table[data-layout='line']` and, for each `th`, the box of its first visible text (a `TreeWalker` over `NodeFilter.SHOW_TEXT`, skipping blank nodes, `range.selectNodeContents(node)`, the first `getBoundingClientRect()` with `height > 0`; the hidden `several:inline` copy has no height), or, with no visible text, of its first visible `input`; return `{ header: th.textContent, off: boxMiddle - rowMiddle }`. Expect every `Math.abs(off) <= 1`, the failure message naming the route and the header. Before the fix this test fails on Actions (−7.5) and Select all (−8.5). Unit tests: none (jsdom doesn't lay out) · `e2e/list-cards.e2e.ts` and `e2e/review-tables.e2e.ts` still pass
**Docs:** `docs/adr/0028-card-lists.md` line 28 (**line:**), after "…the rest `auto`.": add "Every header's content is a 36 px (`h-9`) box with its text centered, a plain header and the **Select all** box as a sort button, so all headers share the row's middle (6.7.0 Step 41)." · `wiki/`: none (no page describes the headers' alignment) · screenshots: in Step 39
**Checks:** `pnpm check:changed --step 41 --e2e e2e/list-cards.e2e.ts e2e/review-tables.e2e.ts`
**Done when:** on every list in the one-line layout the plain headers (Actions, Tags, Price…), the sort headers and the **Select all** box sit on one middle line (the Printers page's Actions level with Name); the new test passes
**Commit:** `fix(lists): every header of a one-line list on the same middle line`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 42 - The page's content up to 7xl wide (1280 px)
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/shell/AppShell.tsx` lines 501-519 (`main` and its two centered boxes) · `e2e/app.e2e.ts` (its first test, for the imports and how it opens a page)
**Copy from:** none (two classes)
**Scope:** The user's words: "expand the main content area of the page to 7xl or 8xl". Chosen: **7xl** (80rem, 1280 px), Tailwind's widest registered `max-w-*` token; `8xl` isn't one and would need a theme token of its own (CLAUDE.md: canonical classes).
1. `AppShell.tsx` line 507: `"mx-auto w-full max-w-6xl flex-1"` → `"mx-auto w-full max-w-7xl flex-1"`.
2. `AppShell.tsx` line 516 (the footer's box): `"mx-auto w-full max-w-6xl"` → `"mx-auto w-full max-w-7xl"`, so the footer lines up with the page.
3. What it changes: the content is the window − 288 px (224 px sidebar + 2 × 32 px padding) from a 1024 px window; it used to stop at 1152 px (from a 1440 px window), now at 1280 px (from a 1568 px window). Below a 1440 px window nothing moves, so the 1280 px screenshots don't change from this step. Pages with their own `max-w-*` (forms, settings) keep it.
4. Nothing else: no page's own classes, no `DataTable` change (its line/cards choice follows its own width by itself).
**i18n:** none
**Tests:** e2e `e2e/app.e2e.ts`, new test `"the page's content is at most 1280 px wide"`: `page.setViewportSize({ width: 1920, height: 900 })`, `page.goto("/clients")`, `page.locator("#main > div").first().boundingBox()`: width 1280 (±1); then at `{ width: 1440, height: 900 }` the width is 1152 (±1, 1440 − 288). Unit tests: none · `e2e/list-cards.e2e.ts` still passes (its sideways test at 1440 px is unchanged)
**Docs:** `wiki/`: none (`grep -rniE "6xl|1152|max.width" wiki docs README.md` names no content width; if it finds one, change it to 1280 px) · screenshots: no (the shots are at 1280 and 390 px) · none
**Checks:** `pnpm check:changed --step 42 --e2e e2e/app.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** on a 1920 px window the page's content and its footer are 1280 px wide, centered; at 1440 px and below nothing moved; the new test passes
**Commit:** `feat(shell): the page's content up to 1280 px wide`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 40 - Filters & Order: the card's layout follows the window, so a resize never takes it back
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none (Step 38 may also touch `DataTable.tsx`; this step changes one line of it, plan for the file as Step 38 leaves it)
**Read first:** `apps/web/src/components/ListBar.tsx` lines 127-245 (the card's body: the Filters group, the search box, the Order group) · `apps/web/src/components/DataTable.tsx` lines 369-381 (the `@container` root and the sticky group) · `apps/web/src/shell/AppShell.tsx` lines 374 and 505 (the sidebar's widths and the page padding: why) · `e2e/list-bar.e2e.ts` lines 60-105 (the 390 / 1280 px layout checks) · `docs/adr/0028-card-lists.md` lines 18 and 24
**Copy from:** the 390 / 1280 px checks in `e2e/list-bar.e2e.ts` (bounding boxes of the **Filters** group and the **Order** label) for the new sweep test
**Scope:**
The problem (measured on Clients, 2026-12-22): resizing the window, the open card goes 1 line → 2 lines → back to 1 → 2 again, then 3 lines with the search full width → back to 2 → 3 again. The cause is the shell, not a bug in the card's CSS: the list gets **wider** when the window gets narrower at two points. From 1024 px the sidebar is 224 px (`lg:w-56`), from 768 to 1023 it is a 56 px rail (`w-14`), below 768 it is gone and the padding drops from 32 to 16 px a side. So the list is `window − 288` from 1024 up, `window − 120` from 768 to 1023, `window − 32` below 768 (window 1024 → list 736, window 1020 → list 900; window 768 → list 648, window 764 → list 732). Today the card picks its layout from the list's own width: Order wraps below Filters when they don't fit together (at 876 px on Clients, 709 to 1490 px on other lists), and the search goes full width under `@2xl` (list < 672 px). Both thresholds fall inside the widths the list takes twice, so they flip back. The fix: the card's two layout switches follow the **window**, at 1024 px, the same point where the sidebar changes, and never the list's width.
1. `ListBar.tsx`, the Filters group (`role="group"`): `className="flex min-w-0 grow flex-col gap-1"` → `"flex min-w-48 grow basis-full flex-col gap-1 lg:basis-0"`. Below 1024 px its `basis-full` fills the line, so **Order is always on the next line**, at the left. From 1024 px `basis-0` lets Order sit **always at its right**: it would wrap only when the list is narrower than `min-w-48` (192 px) + the 24 px gap + Order (173 to 285 px) + the 24 px padding, about 525 px at most, and a list across the page is at least 736 px wide from 1024 px on. That fallback is only for a list in a narrow box. Don't add `flex-nowrap`.
2. `ListBar.tsx`, the search box's wrapper: `"relative min-w-48 grow basis-full @2xl:basis-0 @2xl:max-w-xs"` → `"relative min-w-48 grow basis-full lg:max-w-xs lg:basis-0"`. Below 1024 px the search has a line of its own at the Filters group's width, with the filter buttons under it; from 1024 px it sits before the buttons, 192 to 320 px wide.
3. `DataTable.tsx` line 379, the sticky group: `filtersOpen ? "@2xl:sticky @2xl:top-2" : "sticky top-2"` → `filtersOpen ? "md:sticky md:top-2" : "sticky top-2"`. The open card stops sticking only in the phone layout (window below 768 px, no sidebar), not at a list width that comes back. Change the comment above it: "With the Filters & Order card open in the phone layout (window below 768 px) it scrolls away (an open card can be half a phone tall)." No other `@2xl`, `@container` or class changes in `DataTable.tsx`.
4. `ListBar.tsx`, the doc comment above `export function ListBar` (lines 38-46): replace "the Filters group grows, so Order sits at its right when both fit on one line and wraps below it, left-aligned, when they don't" with "from a 1024 px window Order sits at the right of the Filters group and the search before the filter buttons; below it the search has a line of its own and Order is under Filters, left-aligned. The window decides, not the list's width: the sidebar gives the list more room when the window narrows past 1024 and 768 px, so a width rule would flip back (6.7.0 Step 40)."
5. What stays: the filter buttons still wrap inside the Filters group, one by one, when they run out of room. Within each window range that only goes one way. At 1024 px the number of lines can only drop when widening (the search's own line and Order's own line go). At 768 px the list jumps by 88 px, so on a list whose buttons need between about 624 and 711 px a button can move one line there, together with the sidebar. That is accepted: say it in the Handoff if the sweep test shows it on a list other than Clients. Don't add JavaScript, `ResizeObserver` or a hysteresis for it.
Worked example (Clients: search, Mobile, VAT, Email, Not archived; Order 173 px). Window 1400 → list 1112: one line, search 320, Order at the right. Window 1100 → list 812: Filters group 812 − 24 − 24 − 173 = 591 wide; search 192 + buttons 409 + gaps don't fit in 591, so the last button goes to a second line **inside** Filters; Order stays at the right. Window 1020 → list 900: search on its own line (900 − 24 = 876 wide), buttons on the next line, Order under them: 3 lines. Window 700 → list 668: the same 3 lines. Never 1 → 2 → 1 again.
**i18n:** none
**Tests:** e2e `e2e/list-bar.e2e.ts`: the existing checks stay (390 px: Order below Filters at the same left; 1280 px: same top). New test `"clients: resizing the window, the card's layout changes once, at 1024 px"`: seed 3 clients with `app.api("POST", "/api/clients", …)` as the first test does, `page.goto("/clients")`, `openListBar(page)`. Then for each width in `1400, 1384, …, 360` (steps of 16) plus `1030, 1024, 1023, 1018, 774, 768, 767, 762`, sorted from wide to narrow, `page.setViewportSize({ width, height: 800 })` and read in one `page.evaluate`: the top of the **Filters** group and of the **Order** label, the width of the Filters group and of the search box's wrapper, and the count of distinct tops (rounded) of the card body's visible `button` and `input` elements (skip the hidden popovers: `getBoundingClientRect().height > 0` and `position` not `fixed`). Expect: from 1024 up, Order's top equals Filters' top (±1) and the search is narrower than the Filters group; below 1024, Order's top is greater and the search is as wide as the Filters group (±1); and the line count never goes down as the window narrows (each width's count ≥ the one before). A failure message names the width. Unit tests: none (jsdom doesn't lay out).
**Docs:** `docs/adr/0028-card-lists.md` line 18: replace "The Filters group grows, so Order sits at its right when both fit on one line and wraps below it, left-aligned, when they don't." with "From a 1024 px window Order sits at the right of the Filters group and the search before the filter buttons; below it the search has a line of its own and Order is under Filters, left-aligned (6.7.0 Step 40). The window decides, not the list's width: the list is the window − 288 px from 1024 px (the sidebar), − 120 px from 768 to 1023 (the rail), − 32 px below, so it gets wider when the window narrows past 1024 and 768, and a rule on its width flipped the card back and forth." · line 24: "On a narrow list with the **Filters & Order** card open the group scrolls with the page" → "In the phone layout (window below 768 px) with the **Filters & Order** card open the group scrolls with the page" · wiki: none (no page says where Order or the search sit; `grep -rniE "order.{0,40}(right|below|beside)" wiki` stays empty of the card) · screenshots: no (every shot has the card closed)
**Checks:** `pnpm check:changed --step 40 --e2e e2e/list-bar.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** resizing the window slowly from 1400 to 360 px with the card open on Clients, it goes from one line to more lines and never back; Order is at the right of Filters from 1024 px and under it below; the search has its own line below 1024 px and sits before the buttons from it; the open card sticks from 768 px; the new sweep test passes
**Commit:** `fix(lists): the Filters & Order card follows the window, so a resize never takes it back`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 44 - Lists: one line or cards follows the window, so a resize never takes it back
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none (Step 40 fixes the same flip for the Filters & Order card and also amends `docs/adr/0028-card-lists.md`, other lines; plan for the ADR as Step 40 leaves it)
**Read first:** `apps/web/src/lib/cardLayout.ts` (all: `nextLayout`, `useCardLayout`, its `measure` and its `ResizeObserver`) · `apps/web/src/lib/cardLayout.test.ts` (the `nextLayout` tests) · `apps/web/src/shell/AppShell.tsx` line 374 (`w-14 … md:flex lg:w-56`, the sidebar) and line 505 (`px-4 … md:px-8`, the padding) · `docs/adr/0028-card-lists.md` line 32 (**Measuring**) · Step 40's Scope above (the same cause, for the card)
**Copy from:** the `nextLayout` tests in `cardLayout.test.ts` (for `shellBonus`'s); Step 40's sweep test in `e2e/list-bar.e2e.ts` once it exists, else its description in Step 40's Tests (widths from 1400 to 360 in steps of 16 plus the breakpoints)
**Scope:** The user's words: "same problem with table cards: resizing changes from one to the other, back and forward." The cause is Step 40's: a list is the window − 288 px from a 1024 px window (224 px sidebar, 2 × 32 px padding), − 120 px from 768 to 1023 (56 px rail), − 32 px below 768 (no sidebar, 2 × 16). So it gets **wider** when the window narrows past 1024 (736 → 903 px) and past 768 (648 → 735 px), and `useCardLayout`, which compares the list's `line` width with the box, goes from cards back to one line there, and to cards again a little further. The fix: the layout is chosen against the box **minus the room the shell gives back** in the window's range, so the width it judges by never grows as the window narrows. The cards and fields still use the real width.
1. `apps/web/src/lib/cardLayout.ts`, new exported function, above `nextLayout`, with this doc comment and body:
   ```ts
   /**
    * The px a list gains in this window's width range over its width at the next wider range's
    * narrowest window, because the shell's sidebar shrinks (AppShell: 224 px `lg:w-56` from 1024 px,
    * a 56 px rail `w-14` from 768, none below, with 2 × 32 px padding from 768 and 2 × 16 below).
    * The layout is judged on the box minus this, so a narrower window never gets a wider list.
    */
   export function shellBonus(windowWidth: number): number {
     if (windowWidth >= 1024) return 0;
     if (windowWidth >= 768) return Math.max(0, windowWidth - 120 - (1024 - 288));
     return Math.max(0, windowWidth - 32 - (768 - 120));
   }
   ```
   Values: 1400 → 0; 1024 → 0; 1023 → 167; 900 → 44; 856 → 0; 800 → 0; 768 → 0; 767 → 87; 700 → 20; 680 → 0; 390 → 0.
2. `useCardLayout`: add `const room = (b: HTMLElement) => b.clientWidth - shellBonus(window.innerWidth);` inside the hook, and pass `box: room(b)` to `nextLayout` in `measure` (line 84) and in the `ResizeObserver` callback (lines 159-162) instead of `b.clientWidth`. `setWidth(b.clientWidth)` stays the real width (the cards' fields per row use it). `nextLayout` itself doesn't change. Add to the hook's doc comment: "The box is judged minus `shellBonus`, so the layout follows the window: narrowing it never brings `line` back (6.7.0 Step 44)."
3. Worked example, a list whose `line` needs 800 px (window → box → judged): 1100 → 812 → 812, line; 1080 → 792 → 792, cards; 1024 → 736 → 736, cards; 1023 → 903 → 736, cards (today: line again); 900 → 780 → 736, cards; 767 → 735 → 648, cards. A list needing 700 px: 1023 → 903 → 736, line; 856 → 736 → 736, line; 830 → 710 → 710, line; 815 → 695 → 695, cards; 767 → 735 → 648, cards (today: line again). Widening runs the same numbers back: cards turn into line at one window width only.
4. Accepted: from 768 to 1023 px a list now shows cards up to 167 px earlier than its own width would allow (it judges by the width it will have at 1024). A list in a narrower box (an item page's section) gets the same bonus taken off: it only makes cards a little sooner. No JavaScript beyond this, no hysteresis, no `matchMedia`.
**i18n:** none
**Tests:** `apps/web/src/lib/cardLayout.test.ts`: `describe("shellBonus")` with the 11 values of Scope 1, and a check that `w - shellBonus(w)` (window − its list) never grows as `w` goes down: for every `w` from 1600 to 320, `listWidth(w) - shellBonus(w)` with `listWidth = (w) => (w >= 1024 ? w - 288 : w >= 768 ? w - 120 : w - 32)` is ≤ the value at `w + 1` · e2e `e2e/list-cards.e2e.ts`, new test `"resizing the window, a list goes from one line to cards once, never back"`: seed with `seedPrinter(app.api, "P1")` and the `seed` clients, `asAdmin(page)`; for `"/printers"` and `"/clients"`: for each width in 1400, 1384, … 360 (steps of 16) plus 1030, 1024, 1023, 1018, 774, 768, 767, 762, sorted from wide to narrow: `page.setViewportSize({ width, height: 800 })`, wait two frames (`page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`), read the first table's `data-layout`; expect that once it is `several` it never reads `line` again at a narrower width (failure message: route and width). Run it once without the change (`git stash`) to see it fail on at least one of the two lists; if neither flips today, add `"/filament"` and `"/catalog/printers"` until one does, and say which in the Handoff.
**Docs:** `docs/adr/0028-card-lists.md` line 32 (**Measuring**), after "wider than its box, it keeps that width as `need` and turns `several`.": add "The box is judged minus `shellBonus(window)`, the room the shell's sidebar gives back between 768 and 1023 px and below 768 px, so a narrower window never brings `line` back (6.7.0 Step 44)." · `wiki/`: none (no page says when a list turns into cards by width) · screenshots: no (the shots are at 1280 and 390 px, where the bonus is 0)
**Checks:** `pnpm check:changed --step 44 --e2e e2e/list-cards.e2e.ts e2e/list-bar.e2e.ts`
**Done when:** resizing the window slowly from 1400 to 360 px on Printers and Clients, each list goes from one line to cards once and never back, and the same backwards; at 1280 and 390 px nothing changed; the tests pass
**Commit:** `fix(lists): one line or cards follows the window, so a resize never takes it back`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 46 - Review screens: every editable cell looks like an input box
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/import/EditCell.tsx` (all, 150 lines: the idle render is lines 86-113) · `apps/web/src/pages/import/ReviewTable.tsx` lines 618-670 (`edit`, `shown`, `editor`, and its three call sites) · `apps/web/src/components/ColorChip.test.tsx` lines 1-35 (a small component test to copy)
**Copy from:** the Combobox next to the cells (`selectClass` in `ReviewTable.tsx` line 164 = `inputClass` + `w-auto! min-w-28`, `inputClass` in `components/FormField.tsx` line 5-6) for the box's look; `ColorChip.test.tsx` for the test's `render` and `afterEach`; the `Lock` icon in `ReviewTable.tsx` line 626 for how an icon sits in a cell
**Scope:** The user's words: "in the review screens, the changeable fields need to be clear where to input. Example: if an item is marked as update, the open date does not show the input box, so the user needs to guess and click the zone to edit it." Design agreed with the user on 2026-12-22 (option **A** of the mockup https://claude.ai/artifact/39YNsicSn5eDGKtZM1py4F). Today a review cell at rest is a bare text button (`hover:bg-surface-2` only): an empty cell shows nothing, and a value an update keeps from your record is muted text that reads as not editable. After this step every `EditCell` at rest is a box like the Combobox beside it, with a pencil, and an empty one says **Empty**. Only the look changes: the button, its accessible name, the click, Enter, Escape and the editing input stay as they are. The integration review (`SourceReviewPage`) uses the same `ReviewTable`, so it changes too; the prints review (`PrintReviewPage`) has real inputs already and doesn't change.
1. `EditCell.tsx`, new prop `empty?: boolean` (doc comment: "Nothing to show: the box says Empty."), and `import { Pencil, RotateCcw } from "lucide-react";`.
2. `EditCell.tsx`, the idle render (`if (!edit) return …`):
   - outer `<span>`: `className="inline-flex flex-col gap-1"` (the edited cell's left bar `border-l-2 border-accent pl-1.5` goes: the box's border shows it now).
   - the edit `<button>`: `className={cx("inline-flex min-h-8 min-w-28 items-center gap-1.5 rounded-md border bg-surface px-2 text-left hover:bg-surface-2", error ? "border-bad" : edited ? "border-accent" : "border-border hover:border-muted")}`. Exactly one `border-*` color class at a time (the ternary), so no two classes set the same property. Keep the two `sr-only` spans as they are.
   - inside the button, after the first `sr-only` span: `{empty ? <span className="text-muted italic">{t("import:review.emptyCell")}</span> : children}`, then `<Pencil aria-hidden="true" className="ml-auto size-3.5 shrink-0 text-muted" />`, then the `edited` `sr-only` span.
   - the Undo button and the error line stay as they are.
3. `ReviewTable.tsx`, `editor` (line 621): `const editor = (view: ReactNode, empty: boolean) =>`; pass `empty={empty}` to `<EditCell>`. The locked Number branch ignores `empty` (no box, as today).
4. `ReviewTable.tsx`, the three calls:
   - line 651: `if (!target || now.error) return editor(shown, shown === "");` (`format` returns `""` for an empty value; a cell in error shows the raw text, `""` when there is none).
   - line 666, the value an update writes: `editor(<ins …>{value}</ins>, value === "")`.
   - line 669, the value an update keeps: compute `const kept = format(c, target.values[c.key]);` above the `return`, then `editor(<span className="text-muted">{kept}</span>, kept === "")`. The struck-out `<del>` (line 664) stays outside the box, as today.
5. Widths: the box keeps `min-w-28`, as the Combobox; it doesn't stretch in cards (no `several:` class). Check `pnpm dev` → Import → a spools CSV with an Identical row, at 1280 px and at 390 px (cards): no list scrolls sideways (Step 18's rule), and the boxes line up with the Action Combobox.
**i18n:** `import:review.emptyCell` "Empty" (in `apps/web/src/locales/en/import.json`, in `review`, next to `"edited"`)
**Tests:** new `apps/web/src/pages/import/EditCell.test.tsx` (jsdom, copy `ColorChip.test.tsx`'s setup; load the `import` namespace with `loadNamespace("import")` from `../../i18n.ts` in a `beforeAll`, as `TemplatesImport.test.tsx` line 94): render `EditCell` with `col={{ key: "location", type: "text", label: "x" }}`, `label="Location"`, `row={2}`, `optionLabel={(o) => o}`, `errorText={(c) => c}`, `onCommit`/`onReset` as `vi.fn()`. Cases: (1) a value: the button's name starts with "Edit Location, row 2", it has `border-border`, holds the value and an `svg`; (2) `empty` with `text=""`: the button shows "Empty"; (3) `edited`: the button has `border-accent` and the "Undo the edit of Location, row 2" button is there; (4) `error="Not a date"` and `edited`: the button has `border-bad`, not `border-accent`, and "Not a date" shows; (5) a click on the button opens the input (`fieldset` named "Location, row 2") and Escape closes it without calling `onCommit` · e2e `e2e/import-edit.e2e.ts`: right before the `Edit Location, row 2` click, `await expect(page.getByRole("button", { name: /^Edit Location, row 2/ })).toContainText("Empty");` (the seeded spool has no location). The other specs that click review cells (`import-brands`, `import-maintenance`, `review-bulk-edit`, `sync-options`) find the button by the same name and must still pass.
**Docs:** `wiki/Import-and-Export.md` line 105, **Edit a cell.**: replace "Click it." with "Every cell you can change is a box with a pencil, like the fields beside it; an empty one says **Empty**. Click it." and "An edited cell has a bar on its left and an undo button." with "An edited cell has a coloured border and an undo button." · screenshots: no (no shot shows the import review; Step 39 retakes them all) · `docs/`, README: none
**Checks:** `pnpm check:changed --step 46 --e2e e2e/import-edit.e2e.ts e2e/import-brands.e2e.ts e2e/import-maintenance.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/sync-options.e2e.ts`
**Done when:** in the import review, every editable cell at rest shows a box with a pencil, on Create, Skip and Update rows alike; a value an update keeps from your record is muted text inside a box; an empty cell says Empty; an edited cell has an accent border and Undo, a cell in error a red border; the Number of an update row is still a lock with no box; the tests pass
**Commit:** `feat(import): review cells you can change look like input boxes`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 46b - Review screens: a row on Skip shows plain text, until you pick Create or Update
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 46
**Read first:** `apps/web/src/pages/import/ReviewTable.tsx` lines 492-520 (the cell function's start: `d`, the `TRACK` and folder branches) and 616-651 (`edit`, `shown`, `editor`, as Step 46 leaves them) · `packages/core/src/services/import.ts` line 197 (an invalid row starts on Skip)
**Copy from:** the `TRACK` branch in `ReviewTable.tsx` lines 494-504 (`d.action === "skip"` → no control) for the rule
**Scope:** Part of the same mockup (option A): a row on **Skip** imports nothing, so its cells show as plain muted text, not boxes, until you pick **Create** or **Update**. A bulk edit already refuses rows on Skip (`onSkip`); this makes the one-cell edit agree. **Exception: an Invalid row.** It starts on Skip (`import.ts` line 197) and its Action is disabled until its cells are fixed (`disabled={broken(r)}`, line 421), so its cells stay editable boxes, also after the fix. Edits made before a row was set to Skip are kept (in `edits`) and show again when it goes back to Create or Update, as today.
1. `ReviewTable.tsx`, in the column cell function, right after `const shown = …` (line 620) and before `const editor`: 
   ```tsx
   // A row on Skip imports nothing: plain text until it's Create or Update. An invalid row starts
   // on Skip and can't change action until it's fixed, so its cells stay editable.
   if (d.action === "skip" && r.status !== "invalid")
     return <span className="text-muted">{shown}</span>;
   ```
   Use `r.status` (fixed by the file), not `broken(r)`, so a fixed row's cells don't turn into text under the pointer.
2. Nothing else changes: the pick Comboboxes only show on Create, the slot spool picker only on Update, the usage tick and the folder are already hidden on Skip.
3. e2e specs that edit a cell of an Identical row (it starts on Skip) before picking Update: move the `pick(page.getByRole("combobox", { name: "Action for row 2" }), "Update")` line up to right after `await expect(page.getByRole("button", { name: "Identical (1)" })).toBeVisible();`, in `e2e/import-edit.e2e.ts` (line 42 → after line 25; Step 46's `"Empty"` check then sees a kept, empty cell of an update), `e2e/import-brands.e2e.ts` (line 30 → after line 26) and `e2e/import-maintenance.e2e.ts` (line 42 → after line 38). The test's purpose is unchanged: the edit is imported.
4. `e2e/sync-options.e2e.ts` line 175-177 checks a review cell's button of the prints offered again; those rows are Identical, so on Skip. Replace it with `await expect(page.getByRole("row").filter({ hasText: "Mock print 1" }).first()).toBeVisible();` (the point is that the review lists them again, not that the cell can be edited).
5. `e2e/review-bulk-edit.e2e.ts` line 354: run it first. If row 2 starts on Skip there, add `await pick(card.getByRole("combobox", { name: "Action for row 2" }), "Update");` before the Name edit (the test later sets Update by a bulk edit anyway); say in the Handoff whether it was needed.
**i18n:** none
**Tests:** e2e `e2e/import-edit.e2e.ts`: new test `"a row on Skip shows its cells as text, an invalid one stays editable"`: upload `buffer: Buffer.from("Brand;Material;Name;Opened\nAcme;PLA;Basic;2026-01-01\nAcme;PLA;Bad;31/02/2026\n")` as `spools.csv` (`mimeType: "text/csv"`, as `review-bulk-edit.e2e.ts` line 347); pick **Skip** in "Action for row 2" → `page.getByRole("button", { name: /^Edit Name, row 2/ })` has count 0 and the row contains "Basic"; pick **Create** → the button is visible again; row 3 (Invalid, on Skip) → `page.getByRole("button", { name: /^Edit Opened, row 3/ })` is visible · plus the specs moved in Scope 3 to 5, passing
**Docs:** `wiki/Import-and-Export.md` line 105, **Edit a cell.** (after Step 46's text): add after "Click it.": "A row on **Skip** shows its cells as plain text, as it imports nothing: pick **Create** or **Update** to change them. An **Invalid** row stays editable, to fix it." · screenshots: no · `docs/`, README: none
**Checks:** `pnpm check:changed --step 46b --e2e e2e/import-edit.e2e.ts e2e/import-brands.e2e.ts e2e/import-maintenance.e2e.ts e2e/review-bulk-edit.e2e.ts e2e/sync-options.e2e.ts`
**Done when:** a row on Skip shows its cells as muted text with no box; Create or Update brings the boxes back, with any earlier edits; an Invalid row's cells stay boxes on Skip, also after the fix; the moved specs and the new test pass
**Commit:** `feat(import): a row on Skip shows its cells as text until it's Create or Update`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 39 - Closing: the lists after Steps 35 to 46b, the sideways test again, and new screenshots
**Status:** verified
**Closing step:** yes (6.7.0-alpha.1's last step: a new step for the alpha goes above it, into its Needs and its Scope; later 6.7.0 steps go above Step 52)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 18, 35, 36, 37, 38, 40, 41, 42, 43, 44, 46 and 46b (this re-runs Step 18's test on the lists they change, and photographs them)
**Read first:** `e2e/list-cards.e2e.ts` lines 380-515 (`LIST_ROUTES`, `seedLong`, the `for (const width of WIDTHS)` test Step 18 added) · `scripts/screenshots.shot.ts` lines 27-60 (README shots) and 459-610 (wiki shots, `wiki-list-phone.png`) · the Docs lines of Steps 35 to 44 above
**Copy from:** Step 18 (its Scope 1, 4 and 5): the same test, the same `pnpm screenshots`, the same stale-text grep, for what Steps 35 to 44 changed
**Scope:** Steps 35 to 38 change the Projects, Prints and Alerts history lists (columns gone, a link in a card) and every card's title size and spacing (Step 38); Step 40 the Filters & Order card's layout; Step 41 the one-line lists' headers (all on one middle line); Step 42 the page's width (up to 1280 px); Step 44 when a list turns into cards (it follows the window); Steps 46 and 46b the import review's cells (a box with a pencil, plain text on a Skip row), which must not make the review scroll sideways in cards. Step 43 changes only the step runner. Step 18 proved no list scrolls sideways and took every list's picture before them; this step does the same after them, once, so the 6.7.0 release ships tests and pictures of the final lists. No app change is planned: a fix is only what the tests find.
1. Run `e2e/list-cards.e2e.ts` (Step 18's four widths, 390, 768, 1280 and 1440, plus the tests Steps 35 to 44 added), `e2e/list-bar.e2e.ts` (Step 40's sweep), `e2e/app.e2e.ts` (every route at several widths, Step 42's width test) and `e2e/import-edit.e2e.ts` (Steps 46 and 46b). A failure: fix it in the page or in `DataTable.tsx` when it is a class or a column setting; anything bigger goes in the Doubts, not fixed here.
2. `LIST_ROUTES` in `list-cards.e2e.ts` must still name every page with a list: `grep -rl "<DataTable\|<ProjectsTable\|<PrintsTable" apps/web/src/pages` and check each page's route is in `LIST_ROUTES` or in `seedLong`'s returned item pages; add a missing one. The pages that embed `PrintsTable` (a spool's, an order's, a project's) are reached through `seedLong`'s item pages: add `/spools/<id>` and `/orders/<id>` from the rows `seedLong` already creates, if they're missing (keep `return [...]` as the list of item pages).
3. `pnpm screenshots`: every picture in `docs/images` again (README's and the wiki's, `wiki-list-phone.png` included). Look at `projects.png`, `prints.png`, `alerts.png`, `printers.png`, `wiki-list-phone.png` and one card list on a phone: no Files, Last print, Duration, Filament, Cost or Last update column; the cards' titles in the body size; on a one-line list the Actions and Tags headers level with the sortable ones. Commit only the images that changed (`git status docs/images`).
4. Stale text, as Step 18's Scope 5: `grep -rniE "Last print|Last update|No folder|grams used|\*\*Duration\*\*|\*\*Filament\*\*|\*\*Files\*\*|\*\*Cost\*\*|larger" wiki docs/adr/0028-card-lists.md README.md` finds no line that describes one of those three lists' columns or a card's title as larger. Lines about an item's own page (a project's plate **Last print**, a print's duration, filament and cost) stay. Fix a stale line in the page it is in.
5. The alt texts of the pictures retaken (`grep -rn "projects.png\|prints.png\|alerts.png\|printers.png\|wiki-list-phone.png" wiki README.md`) still describe them; change one only if it names something no longer shown.
**i18n:** none
**Tests:** e2e `e2e/list-cards.e2e.ts` (all of it, at the four widths), `e2e/list-bar.e2e.ts` and `e2e/app.e2e.ts`, all passing; new routes in `LIST_ROUTES` or `seedLong`'s item pages if Scope 2 finds any
**Docs:** what Scope 4 and 5 find in `wiki/`, `docs/` and README · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 39 --e2e e2e/list-cards.e2e.ts e2e/list-bar.e2e.ts e2e/app.e2e.ts e2e/import-edit.e2e.ts`, then `pnpm wiki:check`
**Done when:** the sideways test passes for every list at 390, 768, 1280 and 1440 px after Steps 35 to 46b; the import review's tests pass with its boxed cells; `docs/images` shows the Projects, Prints and Alerts lists without their removed columns, cards with the one-line title size and one-line headers on one middle line; no doc describes a removed column or a larger card title
**Commit:** `test(lists): the lists after 6.7.0's last changes, and new screenshots`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.7.0-alpha.1
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.7.0-alpha.1`: the steps above it (1 to 18, 27 to 29, 32 to 44, 46, 46b and their closing Step 39). The steps below (53, 53b, the accent logo, and 47 to 52, the design system) stay out of it and ship in 6.7.0.
**Done when:** every step above is `verified`; `dev` and the tag `v6.7.0-alpha.1` are pushed; the workflow is green; the pre-release is published.

<!-- The default logo and favicon in the accent color, asked on 2026-12-22: only the app's own marks (public/icon.svg, public/logo.svg, color #4ba09d / #47a19d), never an uploaded logo or favicon. Agreed: the color is the accent exactly as the app shows it, so it follows light and dark (Teal gets a little darker than #4ba09d in light). Steps 53 and 53b ship in 6.7.0, before the design system; Step 52 closes them too. -->

### Step 53 - The default logo takes the accent color (sidebar and sign-in page)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 39 (6.7.0-alpha.1 is cut first)
**Read first:** `apps/web/src/shell/AppShell.tsx` `Brand` (lines ~86-128: the `wordmark` and `icon+name` branches) · `apps/web/src/pages/auth/AuthPages.tsx` `AuthBrand` (lines ~37-58) · `apps/web/src/styles.css` lines 1-70 (`--accent`, light, dark, `[data-accent=…]`, `custom`) and `.busy-spinner` (a plain class of its own) · `e2e/accent.e2e.ts` (the accent tests)
**Copy from:** `.busy-spinner` in `styles.css` (a plain CSS class outside Tailwind) · the custom-accent test in `e2e/accent.e2e.ts` (pick an accent, then read computed styles with `page.evaluate`)
**Scope:** Today the sidebar, the phone header and the sign-in card show `/icon.svg` and `/logo.svg` as `<img>`, always light teal (`#4ba09d`), whatever accent the person picked. The files stay as they are and become CSS masks painted with `var(--accent)`, so the marks follow the accent name, Custom and light/dark with no JavaScript. An uploaded logo (`/api/branding/logo`) stays an `<img>` and keeps its own colors.
1. `apps/web/src/styles.css`, after the `.busy-spinner` keyframes, add:
   ```css
   /* The app's own marks (public/icon.svg, public/logo.svg) in the accent: the file is the shape, the accent the paint. An uploaded logo stays an <img>. */
   .brand-icon,
   .brand-logo {
     background-color: var(--accent);
     mask-position: center;
     mask-repeat: no-repeat;
     mask-size: contain;
   }
   .brand-icon {
     mask-image: url("/icon.svg");
     aspect-ratio: 1;
   }
   .brand-logo {
     mask-image: url("/logo.svg");
     aspect-ratio: 8954.615906 / 2048;
   }
   ```
   (`8954.615906 / 2048` is `logo.svg`'s viewBox, so the box has the logo's shape like the `<img>` had.)
2. `apps/web/src/shell/AppShell.tsx`, `Brand`: replace only the three `<img>` that show `/logo.svg` or `/icon.svg` (the uploaded `logo` ones stay):
   - wordmark: `<img src="/logo.svg" alt={name} className={cx("h-auto max-h-16 w-full object-contain", !mobile && "hidden lg:block")} />` → `<span role="img" aria-label={name} className={cx("brand-logo max-h-16 w-full", !mobile && "hidden lg:block")} />`
   - wordmark, narrow sidebar: `<img src="/icon.svg" alt={name} className="size-8 shrink-0 object-contain lg:hidden" />` → `<span role="img" aria-label={name} className="brand-icon size-8 shrink-0 lg:hidden" />`
   - icon + name: `<img src="/icon.svg" alt={name} className="size-8 shrink-0 object-contain" />` → `<span role="img" aria-label={name} className="brand-icon size-8 shrink-0" />`
3. `apps/web/src/pages/auth/AuthPages.tsx`, `AuthBrand`:
   - wordmark: `<img src="/logo.svg" alt={name} className={fill} />` → `<span role="img" aria-label={name} className="brand-logo max-h-16 w-full" />`
   - the icon branch `<img src={logo ?? "/icon.svg"} alt="" className={logo ? img : "size-8 object-contain"} />` becomes `{logo ? <img src={logo} alt="" className={img} /> : <span aria-hidden className="brand-icon size-8" />}` (it was decorative, `alt=""`: the name is next to it).
   - Drop `fill` if nothing uses it any more.
4. Nothing else: no change to `brandMark`, the connector page (`apps/connector`, it has no person's accent) or the files in `public/`.
**i18n:** none
**Tests:** e2e `e2e/accent.e2e.ts`, a new test "the app's own logo takes the accent": `page.goto("/")`; `const mark = page.getByRole("img", { name: "3D Maker Suite" }).first()` (the sidebar's icon, shown at 1280 px); a helper in the test `const paint = () => page.evaluate(() => { const p = document.createElement("div"); p.style.backgroundColor = "var(--accent)"; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; })` and `const bg = () => mark.evaluate((el) => getComputedStyle(el).backgroundColor)`; expect `await bg()` to be `await paint()` and `mark.evaluate((el) => getComputedStyle(el).maskImage)` to contain `icon.svg`; then in `/settings` pick **Rose** (as the test above), `page.goto("/")`, and expect `bg()` to equal `paint()` again and to differ from the Teal value read first · existing `e2e/app.e2e.ts` (every route) and `e2e/v11.e2e.ts` (an uploaded logo, "Current logo") still pass
**Docs:** `wiki/Settings-General.md`: the **Accent colour** row says "The colour of buttons, highlights and the app's own logo: …" (rest of the row as it is); in "App branding", after the table's paragraph, one sentence: "Until you upload a logo, the app's own logo is drawn in your **Accent colour**, on the sign-in page too; an uploaded logo keeps its own colours." · `docs/architecture.md` line ~464 (the `brandMark` paragraph): "Without an uploaded logo the marks are `public/icon.svg` and `public/logo.svg` as CSS masks painted with `--accent` (`.brand-icon`, `.brand-logo` in `styles.css`, 6.7.0 Step 53)." · screenshots: no (Step 52 takes them all)
**Checks:** `pnpm check:changed --step 53 --e2e e2e/accent.e2e.ts e2e/app.e2e.ts e2e/v11.e2e.ts`
**Done when:** with Rose, Custom or any accent, the sidebar icon, the narrow sidebar's icon, the phone header's mark and the sign-in card's mark are that accent, in light and dark; with **Show app name** off the horizontal logo (text "3D MAKER SUITE" included) is the accent too; an uploaded logo looks as before; the marks keep their size and their accessible name
**Commit:** `feat(branding): the app's own logo takes the accent color`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · moved the wiki sentence from Appearance to App branding

### Step 53b - The default favicon takes the accent color
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 53 (both edit `AuthPages.tsx`, `e2e/accent.e2e.ts` and the same wiki lines)
**Read first:** `packages/core/src/services/accent.ts` (`ACCENT_HEX`, `readableAccent`) · `apps/web/src/lib/theme.ts` (all: `apply`, `useTheme`, the `dark` media query) · `apps/web/src/lib/branding.ts` `useApplyBranding` · `apps/web/public/icon.svg` (one path, `style="fill: #4ba09d;"`)
**Copy from:** `ACCENT_HEX` and its tests in `accent.test.ts` (a table of hexes) · `useBranding` in `branding.ts` (a `useQuery` with a fixed key)
**Scope:** The tab's icon is `/icon.svg`, light teal, unless an admin uploaded a favicon. Without an upload it becomes `icon.svg` with its color swapped for the accent as the app shows it now (light or dark), set as a `data:` URL. A favicon can't use a CSS mask, so the color is worked out in code: a name's light and dark hex (the light ones are `ACCENT_HEX`; the dark ones were computed from `oklch(0.76 0.11 <hue>)` in `styles.css`, the same way), a `#rrggbb` through `readableAccent`.
1. `packages/core/src/services/accent.ts`:
   - after `ACCENT_HEX`: `/** What the dark theme shows for each name: oklch(0.76 0.11 <hue>) of styles.css. */ export const ACCENT_HEX_DARK: Record<string, string> = { teal: "#4dc8ba", blue: "#81b4f6", violet: "#b6a3f0", rose: "#ed93a1", amber: "#dea45f" };`
   - `export function shownAccent(accent: string, mode: "light" | "dark"): string`: a `#rrggbb` → `readableAccent(accent, mode)`; a name in `ACCENT_HEX` → `(mode === "light" ? ACCENT_HEX : ACCENT_HEX_DARK)[accent]`; anything else → teal's of that mode. Worked examples: `("rose", "light")` → `#9d4b5a`; `("rose", "dark")` → `#ed93a1`; `("#ffff00", "light")` → `#737300`; `("#aa3300", "dark")` → `#c4704d`; `("red", "dark")` → `#4dc8ba`. It's exported from `packages/core/src/index.ts` the way `accentHex` is (check how: `export *` from the file, or by name).
2. `apps/web/src/lib/theme.ts`:
   - `export function shownMode(): "light" | "dark"`: `theme.mode === "system" ? (dark.matches ? "dark" : "light") : theme.mode`; `apply()` uses it for `el.dataset.theme`.
   - `dark.addEventListener("change", apply)` → `dark.addEventListener("change", () => { theme = { ...theme }; apply(); for (const l of listeners) l(); })` (a new object, so `useSyncExternalStore` re-renders when the system theme flips).
   - `useTheme()` also returns `shown: shownMode()`.
3. `apps/web/src/lib/branding.ts`:
   - `export const ICON_COLOR = "#4ba09d";` (the color in `public/icon.svg`) and a pure `export function tintedIcon(svg: string, color: string): string` returning `` `data:image/svg+xml,${encodeURIComponent(svg.replaceAll(ICON_COLOR, color).replaceAll(ICON_COLOR.toUpperCase(), color))}` ``.
   - `export function useAccentIcon(): string`: `const { accent, shown } = useTheme();` `const svg = useQuery({ queryKey: ["brand-icon"], queryFn: () => fetch("/icon.svg").then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))), staleTime: Number.POSITIVE_INFINITY, retry: false }).data;` returns `svg ? tintedIcon(svg, shownAccent(accent, shown)) : "/icon.svg"` (until it loads, or if it fails, today's file).
   - `export function useFavicon(href: string)`: the `useEffect` that today sets the `<link rel="icon">` (find it, `removeAttribute("type")`, set `href`), on `[href]`.
   - `useApplyBranding`: its favicon effect becomes `useFavicon(favicon ?? accentIcon)` with `const accentIcon = useAccentIcon();`.
4. `apps/web/src/pages/auth/AuthPages.tsx`, `AuthCard`: `useFavicon(useAccentIcon())` at the top (the sign-in page has no session, so an uploaded favicon isn't readable there; the default one follows the accent kept in the browser).
**i18n:** none
**Tests:** `packages/core/src/services/accent.test.ts`: `shownAccent`, every worked example of Scope 1, and each name of `ACCENT_HEX_DARK` in dark · `apps/web/src/lib/branding.test.ts`: `tintedIcon('<path style="fill: #4ba09d;"/>', "#9d4b5a")` starts with `data:image/svg+xml,`, and `decodeURIComponent` of the part after the comma is `<path style="fill: #9d4b5a;"/>`; the same with `#4BA09D` in the input · e2e `e2e/accent.e2e.ts`, new test "the tab's icon takes the accent": `/settings`, pick **Rose**; `await expect.poll(() => page.evaluate(() => { const href = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? ""; const dark = document.documentElement.dataset.theme === "dark"; return href.startsWith("data:image/svg+xml,") && decodeURIComponent(href).includes(dark ? "#ed93a1" : "#9d4b5a"); })).toBe(true)`; then Custom with `#aa3300` (as the custom test, wait for the PATCH) and poll the same for `#aa3300` (light) or `#c4704d` (dark)
**Docs:** `wiki/Settings-General.md`: the **Accent colour** row (after Step 53): "…and the app's own logo and favicon: …"; Step 53's sentence in "App branding" becomes "Until you upload a logo or a favicon, the app's own is drawn in your **Accent colour**, on the sign-in page too; an uploaded one keeps its own colours." · `docs/architecture.md`, after Step 53's sentence: "The default favicon is `icon.svg` with its color swapped for the shown accent (`shownAccent` in core, `useAccentIcon` in `lib/branding.ts`), as a `data:` URL (Step 53b)." · screenshots: no
**Checks:** `pnpm check:changed --step 53b --e2e e2e/accent.e2e.ts`
**Done when:** without an uploaded favicon the browser tab's icon is the accent the app shows, changes at once on a new pick, on a light/dark switch and after a reload, and on the sign-in page too; an uploaded favicon still wins; with the network down for `/icon.svg` the tab shows today's icon
**Commit:** `feat(branding): the app's own favicon takes the accent color`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · moved shownAccent below readableAccent so its doc comment is back on it

### Step 54 - Process presets table: "Nozzle" and "Layer" as column names
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/presets/PresetTables.tsx` `ProcessPresets` (lines ~102-150: the `nozzle` and `layer` columns) · `apps/web/src/pages/presets/PresetPage.tsx` lines ~84-92 (the preset page's Info rows) · `apps/web/src/locales/en/printers.json` `catalog.processPresets` (lines ~232-238)
**Copy from:** the `Info` row of `printers:catalog.presets.nozzle` in `PresetPage.tsx` (a page label of its own, next to the table's)
**Scope:** The user's words: in the process presets table rename "Nozzle diameter (mm)" to "Nozzle" and "Layer height (mm)" to "Layer". The cells already say the unit (`0.4 mm`, key `printers:catalog.mm`), so the headers drop it. Only the **Process presets** table under **Catalog → Printers** changes: the Printer presets table and the preset's own page keep their labels. The Filters & Order card takes its labels from the column headers, so its **Nozzle** and **Layer** filters and sort follow with no code.
1. `apps/web/src/locales/en/printers.json`, `catalog.processPresets`: `"nozzle": "Nozzle"`, `"layer": "Layer"`, and a new key after `layer`: `"layerHeight": "Layer height (mm)"`. Both old keys are used only by `ProcessPresets` in `PresetTables.tsx` (lines ~132 and ~140), apart from `layer` on the preset page (point 2), so the table needs no code change.
2. `apps/web/src/pages/presets/PresetPage.tsx` line ~90: `t("printers:catalog.processPresets.layer")` → `t("printers:catalog.processPresets.layerHeight")`, so a process preset's page still says **Layer height (mm)**.
3. Nothing else: `printers:catalog.presets.nozzle` (Printer presets table and the preset page) and `import:…layerHeightMm` (the import review) stay as they are.
**i18n:** `printers:catalog.processPresets.nozzle` "Nozzle" (was "Nozzle diameter (mm)") · `printers:catalog.processPresets.layer` "Layer" (was "Layer height (mm)") · `printers:catalog.processPresets.layerHeight` "Layer height (mm)" (new)
**Tests:** e2e `e2e/catalog.e2e.ts`, in the first test ("old catalog and Presets addresses…"; it already seeds the process preset "Fine"), after the `for (const name of ["Brands", …])` headings loop at 1280 px: `const process = page.locator("#process-presets");` then `for (const name of ["Nozzle", "Layer"]) await expect(process.getByRole("columnheader", { name, exact: true })).toBeVisible();` and `await expect(process.getByRole("columnheader", { name: /diameter|height/i })).toHaveCount(0);` (copy `e2e/hub.e2e.ts` ~line 139, the `columnheader` loop) · no unit test covers these labels
**Docs:** `wiki/Presets.md` "Process presets" (line ~58): "It has the same columns as printer presets, with **Layer height (mm)** after the nozzle." → "It has the same columns as printer presets, but the nozzle's is called **Nozzle**, and **Layer** (the layer height) comes after it." The preset page's table in "What the app uses" (lines ~92-93) stays: that page keeps its labels · screenshots: no (Step 52 takes them all) · no other doc names these headers (`grep -rn "Nozzle diameter (mm)\|Layer height (mm)" wiki docs README.md`)
**Checks:** `pnpm check:changed --step 54 --e2e e2e/catalog.e2e.ts`, then `pnpm wiki:check`
**Done when:** under **Catalog → Printers** the Process presets table's headers read **Nozzle** and **Layer** (and its Filters & Order card too); the Printer presets table still says **Nozzle diameter (mm)**; a process preset's page still says **Layer height (mm)**; `pnpm i18n:check` reports no missing or unused key
**Commit:** `feat(presets): the process presets table says Nozzle and Layer`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

<!-- Resizing and wrapping, asked on 2026-12-22 and measured that day on a copy of the user's data (every page reached by a link, 1440 to 360 px and back, real 15 px scrollbars): Steps 55 to 57b ship in 6.7.0 after the 6.7.0-alpha.1 cut and before the design system; Step 52 closes them too. Steps 58 to 59 are the user's decisions on what the sweep reported (2026-12-22): spool titles become `NNN-Colour` with Brand and Name columns; file-style names wrap after `_`. Left as it is, agreed: a page's sections change height when the sidebar shrinks at 1024 and 768 px (the text uses the room). -->

### Step 55 - Cards: a card's fields per row follow the window, so a resize never takes them back
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/lib/cardLayout.ts` (`fieldsPerRow`, `shellBonus`, `useCardLayout`: `room` and the two `setWidth` calls, lines 75-107 and 180-190) · `apps/web/src/lib/cardLayout.test.ts` (the `fieldsPerRow` and `shellBonus` tests) · `apps/web/src/components/DataTable.tsx` lines 331-366 (`useCardLayout`'s `width` → `per` → `--per`) · Step 44's Scope above (the same cause, for one line or cards)
**Copy from:** Step 44's `shellBonus` monotone test in `cardLayout.test.ts` (for the `fieldsPerRow` one) · Step 44's e2e test `"resizing the window, a list goes from one line to cards once, never back"` in `e2e/list-cards.e2e.ts` (its widths, the two-frame wait, the failure message) for the new e2e test
**Scope:** The user's words: "the card item for tables still have problems going back and forward, in particular in prints page." Measured on 2026-12-22 on a copy of the user's data (window narrowed in 4 px steps, real 15 px scrollbars): Step 44 fixed when a list turns into cards, but **inside** the cards the fields still jump. A print card (4 fields and a checkbox) goes 1 line of fields → 2 → **1** → 2 → **1** → 2 → **1** while the window narrows, at 1024, 800 and 712 px; Printers' card 3 lines → 2 at 784 and 696 px; the Users card at 1024; the Alerts history card at 767 and 680. Two causes, both in `cardLayout.ts`:
- `fieldsPerRow` gets the list's **real** width (`setWidth(b.clientWidth)`), which grows by up to 167 px when the window narrows past 1024 and 768 px (the sidebar shrinks; Step 44's `shellBonus`).
- `fieldsPerRow`'s least field width is 150 px, but 130 px **under 600 px**, so a card 599 px wide fits 4 fields per row and one 600 px wide only 3: narrowing past 600 px gives **more** fields per row.
The fix: judge the fields per row on the same width as the layout (the box minus `shellBonus`), and move the 130 px rule to under 680 px, where both rules give 4, so a wider card never gets fewer fields per row. The card itself still takes its real width (its fields share it); only how many fields share a row changes.
1. `apps/web/src/lib/cardLayout.ts`, `fieldsPerRow`: `const min = width < 600 ? 130 : 150;` → `const min = width < 680 ? 130 : 150;`. Doc comment: "(150 px, 130 under 600 px)" → "(150 px, 130 under 680 px: at 679 and 680 px both give 4, so a wider card never gets fewer fields per row, 6.7.0 Step 55)". Values: `fieldsPerRow(4, 599)` 4 (today 4); `fieldsPerRow(4, 600)` **4** (today 2: 3 fit, so 2 rows of 2); `fieldsPerRow(4, 679)` 4; `fieldsPerRow(4, 680)` 4; `fieldsPerRow(5, 679)` 3; `fieldsPerRow(5, 680)` 3; `fieldsPerRow(4, 579)` 2; `fieldsPerRow(4, 580)` 4.
2. `useCardLayout`: both `setWidth(b.clientWidth)` (in `measure`, line 107, and in the `ResizeObserver` callback, line 185) → `setWidth(Math.max(0, room(b)))`. The comment above `room` (lines 78-79): "the fields per row still use the real width (`setWidth`)" → "the fields per row use the same width (`setWidth`), so they don't jump back either (6.7.0 Step 55)". The hook's return type stays `{ layout, width }`; add to its doc comment: "`width` is the box minus `shellBonus`: what the fields per row are judged on, not the card's drawn width."
3. `DataTable.tsx` line 353, the comment only: "The card's border and padding (p-3, and pl-12 beside a checkbox) come off the list's width." → "The card's border and padding (p-3, and pl-12 beside a checkbox) come off the width the layout is judged on (the list's, minus `shellBonus`: 6.7.0 Step 55)." No code change in `DataTable.tsx`.
4. Worked example, the Prints list (4 fields, a checkbox: the card's inside is the judged width − 62; window → list box with a 15 px scrollbar → judged → inside → fields per row → lines of fields). 1259 → 956 → 956 → 894 → 4 → 1 line (the list just turned into cards); 1024 → 721 → 721 → 659 → 4 → 1 (today 2); 1023 → 888 → 721 → 659 → 4 → 1; 800 → 665 → 665 → 603 → 4 → 1 (today 2); 778 → 643 → 643 → 581 → 4 → 1; 776 → 641 → 641 → 579 → 2 → 2 lines; 767 → 720 → 633 (`shellBonus(767)` 87) → 571 → 2 → 2 (today 1); 704 → 657 → 633 (`shellBonus(704)` 24) → 571 → 2 → 2 (today 1); 390 → 343 → 343 → 281 → 2 → 2; 360 → 313 → 313 → 251 → 1 → 4 lines. Narrowing, the print card goes 1 → 2 → 4 lines of fields and never back.
5. A list in a closed section (a project's Prints, Catalog settings' "What Bambu Studio syncs": its box is 0 px wide) is measured against nothing today: the sweep saw it turn `several` at 1023 px (0 − 167 < 0) and `line` again at 624. Nobody sees it, but when the section opens its first frame can be the wrong layout. In `measure` and in the `ResizeObserver` callback, return at once when `b.clientWidth === 0` (after the `if (!b || !t) return;` in `measure`; first thing in the callback): a hidden list keeps its layout, and opening it (0 → its width) fires the `ResizeObserver`, which measures. jsdom's boxes are 0 wide too: the layout there stays `line`, as today.
6. Accepted: between 768 and 1023 px and between 680 and 767 px a card is up to 167 px wider than the width its fields per row are judged on, so its fields are wider than at the next wider window (they share the card's real width). A long title or a field whose content is wider than its share may take one line fewer there: that is the text using the room, not the fields changing rows. No JavaScript beyond this, no hysteresis.
**i18n:** none
**Tests:** `apps/web/src/lib/cardLayout.test.ts`, in `describe("fieldsPerRow")`: the 8 values of Scope 1 in a new `it("…at 600 and 680 px…")`, and `it("never gives fewer fields per row to a wider card")`: for `n` from 1 to 12 and `w` from 1 to 1600, `fieldsPerRow(n, w) >= fieldsPerRow(n, w - 1)` (collect the failures as `"n=… w=…"` strings and `expect(bad).toEqual([])`); the existing three cases stay (they don't change) · e2e `e2e/list-cards.e2e.ts`, new test after Step 44's, `"resizing the window, a card's fields never go back to fewer lines"`: `const printer = await seedPrinter(app.api);` then 3 prints with `app.api("POST", "/api/prints", { printerId: printer.id, startedAt: new Date().toISOString(), usages: [], title: \`Print ${i}\`, outcome: "success" })` (as the `"prints: a card has its title…"` test), and `seed(app.api)`, then `asAdmin(page)` (as Step 44's test); for `"/prints"` and `"/printers"`: Step 44's widths (1400 to 360 in steps of 16, plus 1030, 1024, 1023, 1018, 790, 782, 781, 774, 768, 767, 762, 700, 690, 680, sorted wide to narrow), the two-frame wait, then in one `page.evaluate` on the first `table[data-layout]`: when its `data-layout` is `several`, the number of distinct rounded tops of `tbody tr:first-child > td[data-role='field']`, else 0; expect each width's count ≥ the one before (failure message: route, width, before → now). Run it once without the change (`git stash`) and see it fail on `/prints` (today 600 px inside is crossed at a 782 px window); say in the Handoff if it didn't
**Docs:** `docs/adr/0028-card-lists.md` line 29 (**several**): "with `min` 150 px, or 130 px when the list is under 600 px" → "with `min` 150 px, or 130 px under 680 px (both give 4 there, so a wider card never gets fewer per row), and `w` the list's width minus `shellBonus`, the width the layout is judged on (6.7.0 Step 55)" · line 32 (**Measuring**), after Step 44's sentence: "The fields per row are judged on the same width, so they don't jump back either (6.7.0 Step 55)." · `wiki/`: none (no page says how many fields a card puts on a row) · screenshots: no (1280 and 390 px change nothing: at 390 the list is 358 px, under 600 before and after)
**Checks:** `pnpm check:changed --step 55 --e2e e2e/list-cards.e2e.ts`
**Done when:** a list in a closed section isn't measured until it opens; narrowing the window slowly from 1400 to 360 px on Prints, Printers, Users and Alerts, a card's fields only ever take more lines, never fewer, and the same backwards; `fieldsPerRow` never gives a wider card fewer fields per row; the tests pass
**Commit:** `fix(lists): a card's fields per row follow the window, so a resize never takes them back`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 56 - Filters & Order: the rule that moves Order first, and its measure (the maths)
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/lib/cardLayout.ts` (all: `shellBonus`, and `useCardLayout`'s `measure`, which draws a moment in another layout and puts it back, its `ResizeObserver`, `MutationObserver` and `document.fonts` effects: the hook below is built the same way) · `apps/web/src/lib/cardLayout.test.ts` (the test style) · `apps/web/src/components/ListBar.tsx` lines 150-260 (the card's body: the Filters group, its row, the search's wrapper, the Order group; Step 56b gives them the `data-bar-*` attributes this hook reads)
**Copy from:** `useCardLayout` in `cardLayout.ts` (its `measure` with a momentary style and the restore, its effects) · `cardLayout.test.ts`'s `shellBonus` tests (for `barLayout`'s)
**Scope:** The user's words: "regarding the filters card. the first thing to break is the order to be in the second line, not the break of filters in 2 lines. Only after the order already is in 2nd line and if no space is left for filters they can break to 2 lines." Measured on 2026-12-22 on a copy of the user's data with the card open: from a 1024 px window Order always sits at the right of Filters (Step 40), so the filters wrap first. Printers' card has its filters on **2** lines with Order still beside them at 1440 px, 3 lines from 1135 px; Prints' filters wrap to 2 lines beside Order from 1279 down to 1024 px, Clients' from 1119, Quotes' from 1263, Filament's from 1183, Projects' from 1071, every list with filters the same way (Catalog, Stats, Logs, Hub, the import review…). The Alerts card's filters go 2 lines → back to **1** when the window narrows past 1024 px (Order moves down there). The new rule, in three layouts, narrowing:
- `one`: the Filters group's controls (the search at its least, 192 px, and the buttons) on one line, and Order at their right;
- `below`: Order no longer fits at their right: it moves to the next line, left-aligned; the controls stay on one line;
- `wrap`: the controls don't fit on one line even alone: the search takes a line of its own and the buttons wrap under it, Order on the line after.
As in Steps 40 and 44 the layout is judged on the card's inside **minus `shellBonus`**, so a narrower window never brings a layout back; in `wrap` the Filters group is also kept to that width, so its buttons wrap at the same points whatever the sidebar does. This step writes the rule and the hook; Step 56b uses them in `ListBar`.
1. New `apps/web/src/lib/barLayout.ts`, with:
   ```ts
   import { type RefObject, useCallback, useEffect, useLayoutEffect, useState } from "react";
   import { shellBonus } from "./cardLayout.ts";

   /** The Filters & Order card's layout (6.7.0 Step 56), widest first: `one`, `below`, `wrap`. */
   export type BarLayout = "one" | "below" | "wrap";

   /** The gap between the Filters and the Order groups, in px (`gap-x-6`). */
   export const GROUP_GAP = 24;

   /**
    * Which layout fits `room` px (the card's inside minus `shellBonus`): `filters` is the Filters
    * group's controls on one line with the search at its least (0 without the group), `order` the
    * Order group's width (0 without it). Order moves to the next line before the filters wrap.
    * A pixel of rounding is not an overflow.
    */
   export function barLayout(m: { room: number; filters: number; order: number }): BarLayout {
     if (m.filters === 0 || m.order === 0) return m.filters <= m.room + 1 ? "one" : "wrap";
     if (m.filters + GROUP_GAP + m.order <= m.room + 1) return "one";
     if (m.filters <= m.room + 1) return "below";
     return "wrap";
   }
   ```
   Values: `{ room: 900, filters: 600, order: 180 }` → `one` (804 ≤ 901); `{ room: 804, filters: 600, order: 180 }` → `one`; `{ room: 803, filters: 600, order: 180 }` → `one` (the pixel of rounding); `{ room: 802, … }` → `below`; `{ room: 600, … }` → `below`; `{ room: 598, … }` → `wrap`; `{ room: 300, filters: 0, order: 180 }` → `one` (Order alone); `{ room: 500, filters: 600, order: 0 }` → `wrap`; `{ room: 700, filters: 600, order: 0 }` → `one`.
2. Same file, the hook, below `barLayout`:
   ```ts
   /**
    * Picks the Filters & Order card's layout before the browser paints, while it is open. Reads
    * `[data-bar-filters]` (the Filters group's row of controls), `[data-bar-search]` (the search's
    * wrapper, inside it) and `[data-bar-order]` (the Order group) inside `body`, each drawn for a
    * moment on one line with the search at its least (inline styles, put back at once), so what it
    * measures never depends on the layout it picks. `content` changes when the controls do (a
    * filter's value, the order). Sets `--bar-room` on `body` (px), the width `wrap` keeps the
    * Filters group to. Judged minus `shellBonus`, so narrowing the window never brings a wider
    * layout back (6.7.0 Step 56).
    */
   export function useBarLayout(
     body: RefObject<HTMLElement | null>,
     open: boolean,
     content: string,
   ): BarLayout
   ```
   Body of the hook:
   - `const [layout, setLayout] = useState<BarLayout>("one");`
   - `const measure = useCallback(() => { … }, [body]);`: `const b = body.current; if (!b || b.hidden || b.clientWidth === 0) return;` (0: not laid out, as in jsdom: keep `one`) then `row = b.querySelector<HTMLElement>("[data-bar-filters]")`, `search = row?.querySelector<HTMLElement>("[data-bar-search]") ?? null`, `order = b.querySelector<HTMLElement>("[data-bar-order]")`. Keep `row.style.cssText` and `search.style.cssText`; set `row.style.flexWrap = "nowrap"`, `row.style.width = "max-content"`, and on `search` `flexBasis = "12rem"`, `flexGrow = "0"`, `maxWidth = "none"`; read `filters = row ? Math.ceil(row.getBoundingClientRect().width) : 0` and `orderWidth = order ? Math.ceil(order.getBoundingClientRect().width) : 0`; put both `cssText` back. Then `const room = b.clientWidth - 24 - shellBonus(window.innerWidth);` (24: the body's `px-3`, both sides), `b.style.setProperty("--bar-room", \`${Math.max(0, room)}px\`)`, and `setLayout(barLayout({ room, filters, order: orderWidth }))` (React skips the render when it's the same string).
   - `useLayoutEffect(measure, [open, content, measure])` with the `biome-ignore lint/correctness/useExhaustiveDependencies` comment `useCardLayout` uses ("`open` and `content` are the triggers").
   - One `useEffect` on `[open, measure, body]`: when `open` and `body.current`: a `ResizeObserver` on the body calling `measure`; a `MutationObserver` on the body (`{ childList: true, subtree: true, characterData: true }`, not attributes: `measure` writes styles) calling `measure`; `document.fonts?.ready.then(…)` with a `live` flag, as `useCardLayout`'s fonts effect; disconnect all in the cleanup. Guard `typeof ResizeObserver === "undefined"` / `MutationObserver` as `useCardLayout` does (jsdom).
   - `return layout;`
3. Why it can't flip back: the three widths it compares (`filters`, `order`, `room`) don't depend on the layout it picks (the measure draws its own one-line state), the first two don't change with the window, and `room` only ever goes down as the window narrows (`shellBonus`, Step 44). So narrowing goes `one` → `below` → `wrap` at one window width each, and widening the same back. No hysteresis, no `matchMedia`, no timers.
**i18n:** none
**Tests:** new `apps/web/src/lib/barLayout.test.ts` (copy `cardLayout.test.ts`'s imports): `describe("barLayout")` with the 9 values of Scope 1; `it("never goes back to a wider layout as the room shrinks")`: for `filters` in `[0, 300, 600, 900]`, `order` in `[0, 180, 285]`, `room` from 1200 down to 100, the index of the result in `["one", "below", "wrap"]` never goes down (collect failures as strings, `expect(bad).toEqual([])`); `it("moves Order before the filters wrap")`: with `filters: 600, order: 180`, every `room` that gives `wrap` is < 599, and every room from 599 to 802 gives `below`. No hook test (jsdom doesn't lay out; Step 56b's e2e covers it)
**Docs:** none in this step (Step 56b changes the ADR when the card uses it) · screenshots: no
**Checks:** `pnpm check:changed --step 56`
**Done when:** `barLayout` gives the 9 values of Scope 1; its result never goes back to a wider layout as the room shrinks; `useBarLayout` measures as Scope 2 says; nothing uses it yet; the tests pass
**Commit:** `feat(lists): the Filters & Order card's layout rule, Order moving first`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 56b - Filters & Order: Order moves to the next line first, the filters wrap only after
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 56
**Read first:** `apps/web/src/lib/barLayout.ts` (Step 56: `BarLayout`, `useBarLayout`, the `data-bar-*` attributes it reads, `--bar-room`) · `apps/web/src/components/ListBar.tsx` lines 38-50 (the doc comment) and 150-260 (the body, the Filters group, its row, the search's wrapper, the Order group) · `e2e/list-bar.e2e.ts` lines 64-181 (the "placing Order" test and Step 40's sweep test, which this step rewrites) · `docs/adr/0028-card-lists.md` line 18
**Copy from:** Step 40's sweep test in `e2e/list-bar.e2e.ts` (`"clients: resizing the window, the card's layout changes once, at 1024 px"`: its widths, its one `page.evaluate`, its failure messages) for the new one · the prints seed of `"prints: a card has its title…"` in `e2e/list-cards.e2e.ts` lines 113-120
**Scope:** Step 56's rule in the card (its Scope says why). Today, from a 1024 px window, Order always sits at the right of Filters and the filters wrap first (Step 40's `lg:` classes); after this step the layout is `one`, `below` or `wrap` by what fits, judged minus `shellBonus`. 
1. `ListBar.tsx`: `import { useBarLayout } from "../lib/barLayout.ts";`, add `useRef` to the React import. After `const orderInputId = useId();`: `const bodyRef = useRef<HTMLDivElement>(null);` and `const layout = useBarLayout(bodyRef, open, JSON.stringify(query));`. Hooks before the `if (… ) return null;` line, as the others.
2. The body `<div id={bodyId} …>`: add `ref={bodyRef}` and `data-bar={layout}`; its `className` stays.
3. The Filters group (`role="group"`): `className="flex min-w-48 grow basis-full flex-col gap-1 lg:basis-0"` → `className={cx("flex min-w-0 flex-col gap-1", layout === "one" ? "grow basis-0" : "basis-full", layout === "wrap" && "max-w-(--bar-room)")}`. In `one` it grows beside Order (it fits: Step 56 measured it); in `below` and `wrap` it fills the line, so Order goes to the next; in `wrap` it is kept to the width the layout is judged on, so its buttons wrap at the same points whatever the sidebar does.
4. Its row of controls, `<div className="flex flex-wrap items-center gap-2">`: add `data-bar-filters`.
5. The search's wrapper: `className="relative min-w-48 grow basis-full lg:max-w-xs lg:basis-0"` → `className={cx("relative min-w-48 grow", layout === "wrap" ? "basis-full" : "max-w-xs basis-0")}` and add `data-bar-search`. In `wrap` the search has a line of its own (as on a phone today); else it sits before the buttons, 192 to 320 px.
6. The Order group, `<div className="flex flex-col gap-1">` (the one holding the `Order` label): add `data-bar-order`.
7. The doc comment above `export function ListBar`: replace "from a 1024 px window Order sits at the right of the Filters group and the search before the filter buttons; below it the search has a line of its own and Order is under Filters, left-aligned. The window decides, not the list's width: the sidebar gives the list more room when the window narrows past 1024 and 768 px, so a width rule would flip back (6.7.0 Step 40)." with "Order sits at the right of the Filters group while both fit on one line; when they don't, Order moves to the next line first, and only when the filters don't fit on one line even alone does the search take a line of its own and the buttons wrap (`useBarLayout`, 6.7.0 Step 56). It is judged minus `shellBonus`, so narrowing the window never brings a wider layout back."
8. Nothing else: `DataTable.tsx`'s `md:sticky` (Step 40) stays; no `lg:` or `@2xl:` class is left in the body (`grep -n "lg:\|@2xl" apps/web/src/components/ListBar.tsx` finds none).
9. Worked examples, measured on the user's data (`filters`: the Filters controls on one line with the search at 192 px; `order`: the Order group; the list is the window − 288 px from 1024, the card's inside is the list − 26 px (border and `px-3`), minus `shellBonus`; no scrollbar, as in the e2e browser):
   - Prints (`filters` 759, `order` 181; `one` needs 964): window 1440 → list 1152 → room 1126: `one`. 1277 → 989 → 963: `one`. 1276 → 962: `below`. 1072 → 784 → 758: `below`. 1071 → 757: `wrap`. 1023 → list 903 → room 877 − 167 = 710: `wrap`. Today it is one line down to 1280, then the filters on 2 lines beside Order to 1024.
   - Clients (`filters` 609, `order` 173; `one` needs 806): `one` from 1119 px; `below` from 1118 down to 666 (from 856 to 1023 the room stays 710, from 680 to 767 it stays 622); `wrap` below 666 (at 390: the search on its own line, the buttons under it, Order after: as today).
   - Printers (`filters` 1106, `order` 221; `one` needs 1351): never `one` (the list is at most 1280 px wide since Step 42); `below` from a 1419 px window (room ≥ 1105); `wrap` under it. At 1440: its filters on one line and Order under them, where today they take 2 lines beside Order.
**i18n:** none
**Tests:** e2e `e2e/list-bar.e2e.ts`: the `"placing Order"` test stays as it is (390 px: `wrap`, Order below Filters at the same left; 1280 px: `one`, the same top); add after its 1280 check `await expect(page.locator("[data-bar]")).toHaveAttribute("data-bar", "one");`. Replace Step 40's sweep test with `"resizing the window, Order moves under Filters before the filters wrap, and never back"`: seed the 3 clients as it does, plus `const printer = await seedPrinter(app.api, "P1");` and one print (`app.api("POST", "/api/prints", { printerId: printer.id, startedAt: new Date().toISOString(), usages: [], title: "Bar print", outcome: "success" })`); for `"/clients"`, `"/prints"` and `"/printers"`: `page.setViewportSize({ width: 1400, height: 800 })`, `page.goto(route)`, `openListBar(page)`; then the same widths (1400 to 360 in steps of 16 plus 1030, 1024, 1023, 1018, 774, 768, 767, 762) narrowing, and again widening (reversed). At each width, after the two-frame wait (`requestAnimationFrame` twice), one `page.evaluate` on `[data-bar]` reads: `bar` (its `data-bar`), the tops of `[role=group]` (Filters) and `[data-bar-order]`, `controlLines` (the distinct rounded vertical middles, `top + height / 2`, of `[data-bar-filters] > *`: the search box and the buttons differ by a pixel in height, so tops would count one line as two), and `lines` (Step 40's count of the body's visible `button` and `input`, by their middles too). Expect at each width (message: route, width, direction): `controlLines > 1` → Order's top > Filters' top (Order moved first); `bar === "one"` → Order's top within 1 px of Filters' top and `controlLines === 1`; narrowing, the index of `bar` in `["one", "below", "wrap"]` and `lines` never go down from one width to the next; widening, never up. Unit: `apps/web/src/components/ListBar.test.tsx` must still pass unchanged (jsdom: `useBarLayout` keeps `one`)
**Docs:** `docs/adr/0028-card-lists.md` line 18: replace "From a 1024 px window Order sits at the right of the Filters group and the search before the filter buttons; below it the search has a line of its own and Order is under Filters, left-aligned (6.7.0 Step 40). The window decides, not the list’s width: … flipped the card back and forth." with "Order sits at the right of the Filters group while both fit on one line; narrowing, Order moves to the next line first (left-aligned), and only when the Filters group's controls don't fit on one line even alone does the search take a line of its own and the buttons wrap (`one`, `below`, `wrap`: `useBarLayout` in `apps/web/src/lib/barLayout.ts`, 6.7.0 Step 56, which replaced Step 40's fixed switch at 1024 px). The layout is judged on the card's inside minus `shellBonus`, as the cards are (Step 44): the list is the window − 288 px from 1024 px (the sidebar), − 120 px from 768 to 1023 (the rail), − 32 px below, so it gets wider when the window narrows past 1024 and 768, and a rule on its real width would flip the card back and forth." · `wiki/`: none (no page says where Order sits: `grep -rniE "order.{0,40}(right|below|beside|next line)" wiki` finds nothing about the card) · screenshots: no (every shot has the card closed)
**Checks:** `pnpm check:changed --step 56b --e2e e2e/list-bar.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** with the card open, narrowing the window slowly from 1400 to 360 px on Clients, Prints and Printers, Order moves under Filters before any filter wraps, the filters wrap only after, and no step comes back; Printers at 1440 px shows its filters on one line and Order under them, not 2 lines with Order beside; the tests pass
**Commit:** `fix(lists): Order moves to the next line before the filters wrap`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 57 - No word split mid-letter: `break-all` goes, setting names wrap at their `_`
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** the lines of Scope 1 (each one class) · `apps/web/src/pages/presets/AllSettings.tsx` lines 1-12 (imports) and 222-252 (the settings table: the key's `th`) · `e2e/preset-settings.e2e.ts` lines 47-75 (the preset page test this step extends)
**Copy from:** `wrap-anywhere`, as `EmailsTable.tsx` line 112 and the card titles in `DataTable.tsx` line 554 use it
**Scope:** The user's words: "no text breaking in multiple lines by single word or even letters, as they were in the case of the plate and files cards before the fix." Measured on 2026-12-22 on a copy of the user's data: the Logs cards break ordinary words in the middle ("Set", "404", "app", "accepted." split over two lines, at every width from 360 to 1280 px), and a preset's settings table breaks every long key mid-letter ("machine_max_acceleration_extru" / "ding") even at 1440 px. The cause is `break-all` (CSS `word-break: break-all`): it splits **any** word at the line's end, even one that would fit whole on the next line. `wrap-anywhere` (`overflow-wrap: anywhere`) splits a word only when it can't fit on a line of its own (a 60-letter file name on a phone). Every other place in the app already uses `wrap-anywhere`; these are the last `break-all`s.
1. Replace the class `break-all` with `wrap-anywhere`, nothing else on the line, in: `apps/web/src/pages/LogsPage.tsx` lines 127 (the `summary`) and 133 (the `span`); `apps/web/src/components/PathPicker.tsx` lines 262, 333 and 359; `apps/web/src/pages/projects/ProjectFiles.tsx` lines 293, 298, 478, 913 and 938; `apps/web/src/pages/projects/GalleryPicker.tsx` line 119; `apps/web/src/pages/projects/ProjectDetailPage.tsx` line 434; `apps/web/src/pages/import/ProjectCells.tsx` line 117. Keep each class list's other classes and their order (Biome's `useSortedClasses` may reorder: run `pnpm format`).
2. `apps/web/src/pages/presets/AllSettings.tsx`: the key's `<th scope="row">` (line 234): `break-all` → `wrap-anywhere`, and its content `{s.key}` → `{atUnderscores(s.key)}`, a new function above `Value` (add `Fragment` to the `react` import):
   ```tsx
   /** A setting's key with a break chance after each `_`, so a long one wraps at its words. */
   function atUnderscores(text: string) {
     let at = 0;
     return text.split(/(?<=_)/).map((part) => {
       const start = at;
       at += part.length;
       return (
         <Fragment key={start}>
           {start > 0 && <wbr />}
           {part}
         </Fragment>
       );
     });
   }
   ```
   `machine_max_acceleration_extruding` then wraps as `machine_max_acceleration_` / `extruding`; `<wbr>` adds no text, so the row's text, the search and copy-paste stay the same. A key with no `_` is one part, as today.
3. After the change `grep -rn "break-all" apps/web/src` finds nothing.
**i18n:** none
**Tests:** new `apps/web/src/noBreakAll.test.ts` (node, no DOM; copy the `readFileSync` / `join(import.meta.dirname, …)` use of `components/Markdown.test.tsx`): list every `.tsx` and `.ts` file under `apps/web/src` with `readdirSync(dir, { recursive: true })`, skip `*.test.*` files, and `expect(files.filter((f) => /\bbreak-all\b/.test(readFileSync(f, "utf8")))).toEqual([])` with a comment "`break-all` splits words that would fit on the next line: use `wrap-anywhere` (6.7.0 Step 57)" · e2e `e2e/preset-settings.e2e.ts`, in the first test after the `cool_plate_temp` check: `await expect(row("cool_plate_temp").locator("th wbr")).toHaveCount(2);` (`cool_` and `plate_`), and `await expect(row("cool_plate_temp").locator("th")).toHaveText("cool_plate_temp");` · the specs that cover the other changed screens must still pass: `e2e/logs.e2e.ts`, `e2e/project-files.e2e.ts`, `e2e/project-gallery.e2e.ts`, `e2e/import-projects.e2e.ts`
**Docs:** none: no wiki page describes how text wraps (`grep -rniE "break|wrap" wiki/Logs.md wiki/Catalog.md` has no such line) · screenshots: no (the shots' text is short enough to fit) · `docs/adr/0028-card-lists.md` line 29, after "what a page draws in it may not be wider (`*:min-w-0`, `*:max-w-full`)": add "; long text wraps with `wrap-anywhere`, never `break-all`, which splits words that would fit on the next line (6.7.0 Step 57)"
**Checks:** `pnpm check:changed --step 57 --e2e e2e/preset-settings.e2e.ts e2e/logs.e2e.ts e2e/project-files.e2e.ts e2e/project-gallery.e2e.ts e2e/import-projects.e2e.ts`
**Done when:** no `break-all` is left in `apps/web/src`; on Logs at 390 px a message's words are whole on their lines; a preset's long setting names wrap after a `_`, not mid-word; the tests pass
**Commit:** `fix(ui): words never split mid-letter; setting names wrap at their underscores`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 57b - Two pages that scroll sideways on a phone: a preset's layer chips and a catalog image row
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 57 (it changes `AllSettings.tsx` too; plan for the file as Step 57 leaves it)
**Read first:** `apps/web/src/pages/presets/AllSettings.tsx` lines 120-200 (`chip`, the layers `fieldset`) · `apps/web/src/pages/printers/CatalogForms.tsx` lines 278-310 (the image field: picture, file input, **Remove image**) · `e2e/preset-settings.e2e.ts` lines 19-45 (`studioFolder`) · `e2e/helpers.ts` `png`, `seedModel`, `hasHorizontalScroll`
**Copy from:** `studioFolder` in `e2e/preset-settings.e2e.ts` (a slicer folder with a parent preset) · the `hasHorizontalScroll` checks of `e2e/app.e2e.ts` lines 285-298
**Scope:** Found by the 2026-12-22 sweep of every page (a copy of the user's data, 1440 to 360 px): two pages scroll sideways below about 480 px. (a) A printer preset's page (`/catalog/printer-presets/<id>`, and the filament and process ones, same component): the layer chips above **All settings** (`This preset`, then each parent: `fdm_bbl_3dp_001_common`, `Bambu Lab A1 0.4 nozzle template`, …) are `whitespace-nowrap`, so a chip with a long parent name is wider than a phone: +75 px at 390 px, +120 at 360. (b) A printer model's or a brand's edit form (`/printers/models/<id>/edit`, `CatalogForms.tsx`, the image or logo field): the picture (64 px), the file input (about 310 px) and **Remove image** sit in a `flex` row that can't wrap: +101 px at 390 px.
1. `AllSettings.tsx`, `chip`: add `max-w-full` to the base classes (so a chip is never wider than the list), and in the layers' `map` wrap the parent's name in `<span className="min-w-0 truncate" title={l ?? undefined}>…</span>` (only the name; the count `<span className="text-muted">` after it stays whole). `This preset` and `All (n)` are short and need nothing. A long name shows its start and `…`; the full name is in the tooltip and in each row's **From** column. Keep `whitespace-nowrap` (a chip is one line).
2. `CatalogForms.tsx` line 284, the image field's row: `className="flex items-center gap-3"` → `className="flex flex-wrap items-center gap-3"`, and the file `<input>` gets `className="min-w-0 max-w-full"` (it has none today). On a phone the **Remove image** button goes under the input; at 1280 px nothing moves.
3. Nothing else: the other `type="file"` inputs were not found sticking out by the sweep.
**i18n:** none
**Tests:** e2e `e2e/preset-settings.e2e.ts`, new test `"a long parent's chip doesn't widen the page on a phone"`: a copy of `studioFolder` whose `Mine.json` inherits a parent named `"Bambu PLA Basic @BBL X1C 0.4 nozzle with a long template name for phones"` (write that parent file in `system/BBL/filament/` with `inherits: "fdm_filament_common"`, `instantiation: "true"`), set up as the first test does (integration, `slicerConfigDir`, `filament(app, "Mine", "bambu-studio:user/Mine")`); `page.setViewportSize({ width: 360, height: 800 })`, open the user preset, wait for the `All settings` heading, `expect(await hasHorizontalScroll(page)).toBe(false)`, and the chip `page.getByRole("button", { name: /^Bambu PLA Basic @BBL X1C 0\.4 nozzle/ })` is visible with that `title`. Run it once without Scope 1 and see it fail · e2e `e2e/catalog.e2e.ts`, new test `"a model's image row wraps on a phone"`: `const model = await seedModel(app.api);`, `page.goto(\`/printers/models/${model.id}/edit\`)`, set the image input (`page.getByLabel("Image")`) to `{ name: "x.png", mimeType: "image/png", buffer: png(0) }`, save (`saveChanges(page)`), reload the edit page so **Remove image** shows, then `page.setViewportSize({ width: 360, height: 800 })` and `expect(await hasHorizontalScroll(page)).toBe(false)`; if the label isn't "Image" use the one `CatalogForms` gives the model form (`imageLabel`), and say which in the Handoff
**Docs:** none (nothing a user does changes; no wiki page describes the chips' width or the image row) · screenshots: no
**Checks:** `pnpm check:changed --step 57b --e2e e2e/preset-settings.e2e.ts e2e/catalog.e2e.ts`
**Done when:** a preset page with a long parent name and a model's edit form with an image don't scroll sideways at 360 px; at 1280 px both look as before; the tests pass
**Commit:** `fix(catalog): a preset's layer chips and a catalog image row fit a phone`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 58 - Spools list: sort by number and by name, filter by brand and by name (the API)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `packages/core/src/schemas/filament.ts` lines 110-140 (`spoolSortFields`, `spoolFilters`) · `apps/server/src/routes/filament.ts` lines 100-135 (the presets list: its `brandId` filter and `withEntities`) and 172-205 (the spools list) · `apps/server/src/lib/catalog.ts` lines 250-280 (`spoolBrand`, `spoolMaterial`, `filamentName`, `spoolLabel`, `spoolName`) · `apps/server/src/app.test.ts` lines 172-218 (the spools' sort and filter test) · `apps/server/src/entityFilter.test.ts` lines 130-145
**Copy from:** the presets list's `brandId` (`filamentPresetFilters.brandId`, `withEntities(… { brandId: "filamentBrand" })`, `filters.brandId`) for the spools' · the spools test in `app.test.ts` (its three spools) for the new checks
**Scope:** The user's decision (2026-12-22) on spool cards whose titles take 4 lines on a phone ("032-Bambu Lab PLA Matte Mandarin Orange" gets 103 px at 360 px beside the card's buttons): the title becomes the number and the colour, with **Brand** and **Name** as columns of their own (Step 58b). This step gives the API the sorts and filters those columns need; nothing changes on screen.
1. `packages/core/src/schemas/filament.ts`: `spoolSortFields` gets `"number"` and `"name"` (after `"filament"`); `spoolFilters` gets `brandId: { kind: "entity" }` and `name: { kind: "text" }` (after `filament`). Update the comment above `spoolFilters` if it lists them.
2. `apps/server/src/lib/catalog.ts`, below `spoolLabel`: 
   ```ts
   /**
    * A spool's filament without its brand, then its colour: "PLA Matte Scarlet Red" (the material
    * alone when it has no name). The Name column sorts and filters by it (6.7.0 Step 58).
    */
   export const spoolLine = sql<string>`${filamentName(sql`''`, spoolMaterial, spools.name)} || ' ' || coalesce(nullif(${spools.colorName}, ''), ${spools.colorHex})`;
   ```
3. `apps/server/src/routes/filament.ts`, the spools list: `withEntities(db, req.user, req.query, { tagId: "tag", brandId: "filamentBrand" })`; `sort` gets `number: spools.number` and `name: sql\`${spoolLine} COLLATE NOCASE\`` (import `spoolLine`); `filters` gets `brandId: spools.brandId` and `name: spoolLine`. `filament` (sort and filter) stays as it is: the Brand column sorts by it (the brand, then the filament, then the colour) and the search still matches the whole name.
4. Worked example, the three spools of the `app.test.ts` test (1: Acme PLA Basic, 1000 g; 2: Zed PETG, 500 g; 3: amber PLA, 750 g; all `#808080`): `sort=number` → 1000, 500, 750; `sort=-number` → 750, 500, 1000; `sort=name` → `PETG #808080` (500), `PLA #808080` (750), `PLA Basic #808080` (1000): 500, 750, 1000 (`' #'` sorts before `' B'`); `name=basic` → [1000]; `name=pla` → 750, 1000 (the default order, by Remaining); `brandId=<Zed's id>` → [500]; `brandId=~acm` → [1000].
**i18n:** none
**Tests:** `apps/server/src/app.test.ts`, in the spools test after the `filament=002` check: the 7 results of Scope 4 with its `names(…, "initialGrams")` helper · `apps/server/src/entityFilter.test.ts` line 141's list: add `["/api/filament/spools", "brandId=~acme", [<the test's spool id>]]` if that test has a spool of brand Acme, else leave it (Scope 4's `~acm` covers it) and say so in the Handoff
**Docs:** `docs/architecture.md`: if it lists the spools list's sorts or filters (`grep -n "spools" docs/architecture.md`), add `number`, `name` and `brandId`; else none · wiki: none (Step 58b) · screenshots: no
**Checks:** `pnpm check:changed --step 58`
**Done when:** `GET /api/filament/spools` sorts by `number` and `name` and filters by `brandId` (an id or `~text`) and `name`, as Scope 4; the OpenAPI document lists them; the tests pass
**Commit:** `feat(filament): the spools list sorts by number and name, filters by brand and name`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 58b - Spools list: the title is the number and the colour, with Brand and Name columns
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 58
**Read first:** `apps/web/src/pages/filament/FilamentPage.tsx` (all, 190 lines: the columns) · `apps/web/src/lib/filament.ts` lines 100-116 (`spoolName`) · `apps/web/src/pages/presets/PresetTables.tsx` lines 46-54 (a Brand column with `filter: "brandId"` and `filterOptions`) · `wiki/Filament.md` lines 34-46 (the Columns table and the paragraph under it) · `e2e/list-cards.e2e.ts` the `"filament: a spool's color tile…"` test
**Copy from:** the Brand column in `PresetTables.tsx` (`filter`, `filterOptions`) · `useCatalogWithArchived("filament-materials")` in `FilamentPage.tsx` (for the brands: `"filament-brands"`) · `spoolName` in `lib/filament.ts` (for `spoolTitle`)
**Scope:** Step 58's Scope says why. Only the **Spools list** changes: everywhere else (a printer's slots, a print's filament, the archive dialog, imports) a spool keeps its whole name, "012-Bambu Lab PLA Matte Scarlet Red".
1. `apps/web/src/lib/filament.ts`, below `spoolName`: 
   ```ts
   /** A spool's title in the Spools list: "012-Scarlet Red", its number and colour (6.7.0 Step 58b). */
   export const spoolTitle = (t: TFunction, s: Spool) =>
     t("filament:spools.shortName", {
       number: String(s.number).padStart(3, "0"),
       color: s.colorName || s.colorHex,
     });
   ```
2. `FilamentPage.tsx`, the first column (`id: "filament"`, keep the id): `header: t("filament:spools.spool")`; the link's text `spoolTitle(t, s)` (the `ColorChip` stays); `sort: "number"`; `filter: "filament"` stays (the search finds the number, brand, name or colour, as today).
3. Two new columns right after it:
   - `{ id: "brand", header: t("filament:spools.brand"), cell: (s) => s.brand, sort: "filament", filter: "brandId", filterOptions: (brands ?? []).map((b) => ({ value: b.id, label: b.name })) }` with `const brands = useCatalogWithArchived("filament-brands").data;` next to `materials`. An empty brand shows the table's `–`.
   - `{ id: "name", header: t("filament:spools.filamentName"), cell: (s) => spoolFilament({ material: s.material, name: s.name }), sort: "name", filter: "name" }` (`spoolFilament` from `@3d-maker-suite/core`: "PLA Matte", the material alone when the spool has no name).
   The rest (Remaining, Status, Tags, Price, the archive column with `spoolName`) stays, in that order.
4. `PresetTables.tsx` line 197 also uses `filament:spools.filament`: leave it (the key stays in use).
5. What the user sees, a spool 32 of Bambu Lab, PLA Matte, Mandarin Orange: one line `[tile] 032-Mandarin Orange · Bambu Lab · PLA Matte · 800 g · In use …`; a card's title `032-Mandarin Orange` with **Brand** and **Name** as labelled fields under it.
**i18n:** `filament:spools.spool` "Spool" · `filament:spools.shortName` "{{number}}-{{color}}" (both in `spools`, next to `name`)
**Tests:** e2e `e2e/list-cards.e2e.ts`, new test `"filament: a spool's title is its number and colour, with Brand and Name"`: `const preset = await seedFilament(app.api);` and a spool `{ ...filamentOf(preset), name: "Basic", colorHex: "#950051", colorName: "Plum", initialGrams: 1000 }` (as the color tile test); at 1280 px `/filament`: the table "Spools" has a link named exactly `001-Plum`, column headers `Spool`, `Brand` and `Name`, and the row contains `Acme` and `PLA Basic`; `searchList(page, "Spool", "acme")` still lists it; at 390 px (`phone`) the card's title is `001-Plum` and it has the `Brand` and `Name` labels (`labels(card, "Brand")`). The specs that open `/filament` must still pass: `e2e/list-cards.e2e.ts`, `e2e/printer-status.e2e.ts`, `e2e/v13.e2e.ts`, `e2e/list-bar.e2e.ts`
**Docs:** `wiki/Filament.md`, **Columns**: the **Filament** row becomes **Spool**: "A colour tile and the spool's number and colour, for example `012-Scarlet Red`. It opens the spool's page. Point at the tile …" (the tile's text as it is); new rows after it: **Brand** "The filament's brand" and **Name** "The filament's name, for example `PLA Matte`, or its material when it has none". The paragraph under the table: "**Filament** sorts by the name, without the number in front. **Filament**, **Remaining** and **Status** have filters, and the **Filament** filter finds both, a number such as `012` or a word such as `red`." → "**Spool** sorts by the number, **Brand** by the brand, then the name and the colour, **Name** by the name and the colour. **Spool**, **Brand**, **Name**, **Remaining** and **Status** have filters; the **Spool** search finds a number such as `012` or a word of the whole name, such as `red` or `matte`." Elsewhere a spool keeps its whole name: leave the other pages' `012-Bambu Lab …` examples. · screenshots: no (Step 52 retakes them all) · README: none
**Checks:** `pnpm check:changed --step 58b --e2e e2e/list-cards.e2e.ts e2e/printer-status.e2e.ts e2e/v13.e2e.ts e2e/list-bar.e2e.ts`, then `pnpm wiki:check`
**Done when:** the Spools list's title is `NNN-Colour` and opens the spool; Brand and Name are columns that sort and filter; the search still finds any word of the whole name; on a phone a spool card's title is one short line; other pages still show the whole name; the tests pass
**Commit:** `feat(filament): a spool's title is its number and colour, with Brand and Name columns`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 59 - Long names wrap after an underscore, not mid-word
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 57 and 57b (they change `AllSettings.tsx` and `ProjectFiles.tsx`; plan for them as those steps leave them)
**Read first:** `apps/web/src/pages/presets/AllSettings.tsx` (`atUnderscores`, Step 57, and its use in the key's `th`) · `apps/web/src/components/PageHeader.tsx` lines 45-55 (the `h1` / `h2`) · `apps/web/src/pages/prints/PrintsPage.tsx` lines 88-100 (the title column) · `apps/web/src/pages/projects/ProjectsPage.tsx` lines 108-120 (the name link) · `apps/web/src/pages/projects/ProjectFiles.tsx` the four name `span`s Step 57 left with `wrap-anywhere` (were lines 293, 298, 913, 938)
**Copy from:** `atUnderscores` in `AllSettings.tsx` (Step 57): it moves to a shared file and becomes `withBreaks`
**Scope:** The user agreed (2026-12-22) to break long names after `_` as Step 57 does for setting names. File-style names, one long word (`0707-senna-helmet-keychain_thick-visor-line_inlays`, `0729-171_mm-coasters_coasters 4`), break at a `-` but nowhere at a `_`, so on a phone `wrap-anywhere` splits them mid-word (`…keychain_thi` / `ck-visor…`). A `<wbr>` after each `_` gives the browser a word's end there.
1. New `apps/web/src/lib/breaks.tsx`: move `atUnderscores` from `AllSettings.tsx` here as `export function withBreaks(text: string): ReactNode[]`, same body, doc comment: "`text` with a break chance (`<wbr>`) after each `_`, so a long file-style name wraps at its parts, not mid-word. Adds no text: searching, copying and tests see the same string (6.7.0 Steps 57 and 59)." `AllSettings.tsx` imports it instead of its own (remove the local function and the `Fragment` import if unused).
2. Use it on the long names that show whole:
   - `PrintsPage.tsx`, the title column's link: `{withBreaks(printName(t, p))}` (every prints list: the page, a spool's, an order's, a project's).
   - `ProjectsPage.tsx`, the name link: `{withBreaks(projectName(t, p))}`.
   - `PageHeader.tsx`: the `h1` and the `h2` show `{withBreaks(title)}` (`title` is a `string`): a print's, project's or spool's page title.
   - `ProjectFiles.tsx`: the four file and folder name `span`s: `{withBreaks(entry.name)}`, `{withBreaks(entry.name)}`, `{withBreaks(name)}`, `{withBreaks(file)}` (use the variable each one shows today).
3. Not here: alert titles (translated sentences with the name inside: `wrap-anywhere` stays the fallback), log messages and paths.
**i18n:** none
**Tests:** new `apps/web/src/lib/breaks.test.tsx` (copy `components/Markdown.test.tsx`'s `renderToStaticMarkup`): `withBreaks("a_b_c")` renders `a_<wbr/>b_<wbr/>c`; `withBreaks("abc")` renders `abc`; `withBreaks("_x")` renders `_<wbr/>x`; `withBreaks("")` renders nothing · e2e `e2e/list-cards.e2e.ts`, in the `"prints: a card has its title…"` test or a new one: a print titled `0707-senna_helmet_keychain_thick` shows a title link that `toContainText("0707-senna_helmet_keychain_thick")` and has 3 `wbr` in it (after `senna_`, `helmet_`, `keychain_`) (`link.locator("wbr")`) · the specs Step 57 named, and `e2e/prints-project.e2e.ts`, `e2e/project-files.e2e.ts`, `e2e/preset-settings.e2e.ts`, pass (names found by text stay the same)
**Docs:** none (no page says where names wrap) · screenshots: no · `docs/adr/0028-card-lists.md` line 29, after Step 57's "never `break-all`…": add "; file-style names (prints, projects, files, page titles) also get a break chance after each `_` (`withBreaks`, 6.7.0 Step 59)"
**Checks:** `pnpm check:changed --step 59 --e2e e2e/list-cards.e2e.ts e2e/prints-project.e2e.ts e2e/project-files.e2e.ts e2e/preset-settings.e2e.ts`
**Done when:** at 390 px a print, project or file named with underscores wraps after a `_` or a `-`, not mid-word, in the lists and in the page title; its text, search and copy are unchanged; the tests pass
**Commit:** `fix(ui): long file-style names wrap after an underscore, not mid-word`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

<!-- The design system, agreed with the user on 2026-12-22 (the draft, with every decision applied, is in plans/design-draft/: README.md, foundations-tokens.json, components.md, patterns.md, decisions.md). Steps 47 to 51 build it; Step 52 is their closing step. ADR-0029 is taken by 6.8.0's Step 20, so the design system's ADR is 0030. -->

### Step 47 - Colors: text on a red fill, a darker warning yellow, and stronger input edges
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 39 (6.7.0-alpha.1 is cut before the design system starts)
**Read first:** `apps/web/src/styles.css` lines 1-90 (the tokens: `:root`, `[data-theme="dark"]`, `@theme inline`) · `plans/design-draft/foundations-tokens.json` (`bad-fg`, `border-strong`, `warn`: the agreed values and why)
**Copy from:** `--accent-fg` / `--color-accent-fg` in `styles.css` (a text-on-fill token, light and dark, exposed to Tailwind)
**Scope:** Three contrast fixes found in the design review: white on the dark theme's `bad` fill is 2.9:1 (the danger button, the unread-alerts count), light `warn` text is 4.4:1 on white and 3.9:1 on `surface-2`, and inputs' only edge is `border` at 1.3:1 (controls need 3:1).
1. `apps/web/src/styles.css`: in `:root` add `--bad-fg: #ffffff;` after `--bad`, and `--border-strong: #8a93a0;` after `--border`; change `--warn: #a96a12;` to `--warn: #9a600f;`. In `:root[data-theme="dark"]` add `--bad-fg: #0b1014;` after `--bad` and `--border-strong: #626c7a;` after `--border` (dark `--warn` stays). In `@theme inline` add `--color-bad-fg: var(--bad-fg);` and `--color-border-strong: var(--border-strong);` next to `--color-bad` / `--color-border`.
2. `apps/web/src/components/Button.tsx`: `danger: "bg-bad text-white hover:opacity-90"` → `danger: "bg-bad text-bad-fg hover:opacity-90"`.
3. `apps/web/src/shell/AppShell.tsx` line ~44 (the unread-alerts count, `bg-bad … text-white`): `text-white` → `text-bad-fg`. Leave its `text-[10px]` for Step 50c.
4. `apps/web/src/components/FormField.tsx`: in `inputClass`, `border-border` → `border-border-strong` (the Combobox, DataTable's search and DateInput use `inputClass` too, so they follow).
5. Don't touch `text-white` on photos and the image viewer (`ImageViewer.tsx`, `GalleryPicker.tsx`, `ProjectGallery.tsx`): white on a dark photo overlay is right.
**i18n:** none
**Tests:** e2e `e2e/accent.e2e.ts`, `e2e/combobox.e2e.ts` and `e2e/archive.e2e.ts` (a confirm with the danger button) still pass; no test pins the old colors (`grep -rn "a96a12\|text-white" e2e apps/web/src --include=*.test.*` finds none to change)
**Docs:** none here (Step 47c writes `docs/design/` with these values) · screenshots: no (Step 52 takes them)
**Checks:** `pnpm check:changed --step 47 --e2e e2e/accent.e2e.ts e2e/combobox.e2e.ts e2e/archive.e2e.ts`
**Done when:** in the dark theme the danger button's label and the unread-alerts count are near-black on the red; light `warn` text is `#9a600f`; input and Combobox edges are `#8a93a0` light and `#626c7a` dark; nothing else changes color
**Commit:** `fix(theme): readable text on red, a darker warning color and stronger input edges`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 47b - Dialogs: three named widths
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 47 (both edit `styles.css`)
**Read first:** the `className` of the `<dialog>` in each file of Scope 2 · `apps/web/src/styles.css` `@theme inline`
**Copy from:** `--radius-md` in `@theme inline` (a theme token Tailwind turns into utilities; Tailwind v4's `--container-*` namespace makes `max-w-*` utilities)
**Scope:** Six dialogs set their width by hand: `w-[min(92vw,26rem)]`, 28, 30, 32 and 60rem. They get three names.
1. `apps/web/src/styles.css`, `@theme inline`: add `--container-dialog-sm: 26rem;`, `--container-dialog-md: 30rem;`, `--container-dialog-lg: 60rem;` (this makes `max-w-dialog-sm`, `max-w-dialog-md`, `max-w-dialog-lg`).
2. Replace each hand width with `w-11/12` plus a named max width, keeping every other class:
   - `components/ConfirmDialog.tsx` line ~53 `w-[min(92vw,26rem)]` → `w-11/12 max-w-dialog-sm`
   - `pages/maintenance/MaintenancePage.tsx` line ~111 `w-[min(92vw,26rem)]` → `w-11/12 max-w-dialog-sm`
   - `pages/filament/AdjustDialog.tsx` line ~62 `w-[min(92vw,28rem)]` → `w-11/12 max-w-dialog-md`
   - `pages/printers/UsageDialog.tsx` line ~55 `w-[min(92vw,30rem)]` → `w-11/12 max-w-dialog-md`
   - `components/PathPicker.tsx` line ~210 `w-[min(92vw,32rem)]` → `w-11/12 max-w-dialog-md`
   - `components/AddDialog.tsx` line ~51: `${wide ? "w-[min(92vw,60rem)]" : "w-[min(92vw,30rem)]"}` → `w-11/12 ${wide ? "max-w-dialog-lg" : "max-w-dialog-md"}`
3. `grep -rn "92vw" apps/web/src --include=*.tsx` finds nothing after.
**i18n:** none
**Tests:** e2e `e2e/archive.e2e.ts` (ConfirmDialog), `e2e/accessories.e2e.ts` (the usage dialog) and `e2e/app.e2e.ts` pass
**Docs:** none here (Step 47c) · screenshots: no
**Checks:** `pnpm check:changed --step 47b --e2e e2e/archive.e2e.ts e2e/accessories.e2e.ts e2e/app.e2e.ts`
**Done when:** the six dialogs use `max-w-dialog-sm|md|lg`; the PathPicker and Adjust dialogs are 30rem wide (were 32 and 28), the others keep their width; on a 390 px phone each is 11/12 of the screen
**Commit:** `refactor(dialogs): three named dialog widths`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 47c - The design system's docs: docs/design/, ADR-0030
**Status:** verified
**Local builder:** Qwen · medium · **Claude builder:** Sonnet · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 47b (the docs give the values Steps 47 and 47b set)
**Read first:** `plans/design-draft/` (all of it: the agreed draft, about 40 KB) · `docs/design-busy.md`, `docs/design-hints.md` · `docs/adr/0028-card-lists.md` (the ADR form) · CLAUDE.md "Golden rules" · `docs/dev/builder.md` "Where to copy from"
**Copy from:** `docs/adr/0028-card-lists.md` (Status, Date, Context, Decision, Consequences)
**Scope:** The rules of how the app looks live in five places. They move into one folder, from the draft the user agreed (plans/design-draft/). Write in the docs' plain style; no links to claude.ai.
1. `docs/design/README.md`: from `plans/design-draft/README.md`. Keep Principles, Visual foundations, Iconography, Logos, Accessibility, Using this system in code; drop the "Agreed on" box, the "static renditions" sentence and "Not synced"; move "Content fundamentals" to `content.md` and link it. Add at the top a contents list linking the files below, and a line: "The live components are on the `/design` page of a dev build (`pnpm dev`)."
2. `docs/design/foundations.md`: every token of `plans/design-draft/foundations-tokens.json` as tables, one per family (Colors: name, Tailwind utility, light, dark, use; Type: style, size/line height, weight, utility classes, use; Spacing; Radius; Shadow; Sizes), the `usage` notes as the last column. Drop the `meta` block. Under the tables: "Retired: `rounded`, `rounded-sm`, `rounded-xs`, `shadow-sm`, `shadow-md`, `text-[10px]`" (Steps 50 to 50e remove them).
3. `docs/design/components.md`: from `plans/design-draft/components.md`, one `##` section per component, the "Static rendition of …" lines turned into "Source: `path`". Mark `Input`, `Textarea`, `IconButton` (Step 48), `Badge` (Steps 48b, 48c) and `Notice` (Step 48d) as "(coming in 6.7.0)" with one line each from the draft; the steps that build them replace that line.
4. `docs/design/patterns.md`: from `plans/design-draft/patterns.md`. `docs/design/content.md`: the draft README's "Content fundamentals", plus CLAUDE.md's i18n rule in two lines (one key per sentence with variables, plurals as `_one`/`_other`).
5. `git mv docs/design-busy.md docs/design/busy.md` and `git mv docs/design-hints.md docs/design/hints.md`; then a new `docs/design-busy.md` and `docs/design-hints.md` of two lines each: `# Moved` and "This page is now [docs/design/busy.md](design/busy.md)." (hints likewise). Update the paths in the code comments that name them: `grep -rln "design-busy.md\|design-hints.md" apps docs/dev CLAUDE.md` (Button, Collapsible, HintIcon, PageHeader, Section, builder.md). Leave CHANGELOG.md as it is.
6. `docs/adr/0030-design-system.md`: Status Accepted (2026-12-22, Plan 6.7.0 Steps 47 to 52). Decision: tokens stay CSS variables in `styles.css` exposed through `@theme inline`; `docs/design/` is the reference, the `/design` page (dev builds) the live catalog, no Storybook (a dependency set for what the app shows itself); new building blocks only for a repeated pattern (`Input`, `Textarea`, `IconButton`, `Badge`, `Notice`); `pnpm design:check` (Step 51) guards it, with a `design-ok: <reason>` comment for a real exception. Context: the findings table of `plans/design-draft/decisions.md`. Consequences: inputs keep `inputClass` (already one shared style), `role="alert"` errors stay text, `/design` isn't in `pnpm screenshots` (it runs the built app). Say why 0030: 0029 is reserved by 6.8.0's Step 20.
7. `docs/architecture.md`: a row for 0030 at the end of the ADR table. CLAUDE.md "Golden rules": one new bullet after "Canonical Tailwind classes": "**The design system is `docs/design/`.** Tokens, components and patterns are there; use a token and an existing component before writing classes of your own." `docs/dev/builder.md`: in the Styling row, "see `docs/design/foundations.md`"; the hint and busy rows point to `docs/design/hints.md` and `docs/design/busy.md`.
8. `git rm -r plans/design-draft` at the end: the folder was only this step's source.
**i18n:** none
**Tests:** none (docs; the comment edits change no code)
**Docs:** this step is the docs · screenshots: no · `pnpm wiki:check` (the wiki doesn't link the moved files: `grep -rn "design-busy\|design-hints" wiki` finds none)
**Checks:** `pnpm check:changed --step 47c`, then `pnpm wiki:check`
**Done when:** `docs/design/` holds README, foundations, components, patterns, content, busy and hints; the two old paths are pointer pages; ADR-0030 exists and is in architecture.md's table; CLAUDE.md and builder.md point to `docs/design/`; no file names `design-busy.md` or `design-hints.md` but the pointers and CHANGELOG; `plans/design-draft` is gone
**Commit:** `docs(design): the design system in docs/design, and ADR-0030`
**Handoff:**
- Changed: `docs/design/README.md` - new, from the draft README (Agreed box, static-rendition sentence, Not synced dropped; contents list + `/design` line added; Content fundamentals moved out) · `docs/design/foundations.md` - new, every token as tables, meta dropped, retired line under · `docs/design/components.md` - new, one `##` per component, `Source:` lines, Input/Textarea/IconButton/Badge/Notice marked "(coming in 6.7.0)" · `docs/design/patterns.md` - new, from the draft, sources point to the new paths · `docs/design/content.md` - new, Content fundamentals + the i18n rule in two lines · `docs/design/busy.md`, `docs/design/hints.md` - git mv from docs/, unchanged · `docs/design-busy.md`, `docs/design-hints.md` - two-line pointer pages · `apps/web/src/components/{Button,Collapsible,HintIcon,PageHeader,Section}.tsx` - comment paths updated · `docs/adr/0030-design-system.md` - new, findings table as Context, Decision and Consequences per the step · `docs/architecture.md` - 0030 row at the end of the ADR table · `CLAUDE.md` - golden-rules bullet after "Canonical Tailwind classes" · `docs/dev/builder.md` - hint and busy rows point to `docs/design/`, Styling row names foundations.md · `plans/design-draft/` - removed
- Checks: `pnpm check:changed --step 47c` → PASS lint, typecheck, i18n:check, wiki:check, vitest related (5 files); `pnpm wiki:check` PASS
- Doubts: none
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 48 - Input, Textarea and IconButton
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 47c (it documents them in `docs/design/components.md`)
**Read first:** `apps/web/src/components/Button.tsx` (variants, `busy`) · `apps/web/src/components/FormField.tsx` (`inputClass`, `ControlProps`) · `apps/web/src/styles.css` the `.busy-spinner` rules at the end · `apps/web/src/components/SelectionBar.tsx` (the dismiss button, lines ~60-70)
**Copy from:** `Button.tsx` (props spread, `cx`, `busy` → `disabled` + `aria-busy`)
**Scope:** Three small building blocks. React 19: `ref` is a plain prop, no `forwardRef`.
1. `apps/web/src/components/Input.tsx`: `export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> })` renders `<input className={cx(inputClass, className)} {...props} />`. Works in a FormField render prop: `{(p) => <Input {...p} value… />}`.
2. `apps/web/src/components/Textarea.tsx`: `export const textareaClass = "w-full rounded-md border border-border-strong bg-surface px-3 py-2 aria-[invalid=true]:border-bad";` and `export function Textarea({ size = "md", className, ...props })` with `size: "md" | "lg"` → `h-20` / `h-24` added to `textareaClass` (today's textareas are `${inputClass} h-20 py-2` or `h-24 py-2`, which stacks `h-9` with `h-20`: this ends that). Same `ref` prop as Input.
3. `apps/web/src/components/IconButton.tsx`: props `label: string` (required: `aria-label` and `title`), `variant?: "ghost" | "secondary"` (default ghost), `busy?: boolean`, `children` (one lucide icon), the rest of `ButtonHTMLAttributes` without `aria-label`. Classes: `"inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-50"` + ghost `"text-muted hover:bg-surface-2 hover:text-fg"` / secondary `"border border-border bg-surface hover:bg-surface-2"`. `type="button"`, `disabled={disabled || busy}`, `aria-busy={busy || undefined}`. Busy keeps the icon for the first second, then shows the spinner in its place: render `<span className="busy-swap">{busy && <LoaderCircle aria-hidden className="busy-spinner size-4" />}{children}</span>`.
4. `apps/web/src/styles.css`, after the `.busy-spinner` rules: `/* An icon button keeps its icon for the first second, then the spinner takes its place. */ .busy-swap { display: grid; } .busy-swap > * { grid-area: 1 / 1; } .busy-swap > .busy-spinner + * { animation: busy-hide 0s 1s forwards; } @keyframes busy-hide { to { opacity: 0; } }` (one rule per line, as the file does).
5. `apps/web/src/components/SelectionBar.tsx`: the dismiss `<button>` → `<IconButton label={t("common:bulk.dismiss")} onClick={onDismiss}><X className="size-4" aria-hidden /></IconButton>`.
6. `docs/design/components.md`: replace the "(coming in 6.7.0)" lines of Input, Textarea and IconButton with their sections (when to use, props, the busy behaviour); `docs/dev/builder.md`: a row "An icon-only button | `IconButton` | `label` is required (the accessible name and the tooltip); `busy` like Button".
**i18n:** none
**Tests:** `apps/web/src/components/primitives.test.tsx` (copy the setup of `ListBar.test.tsx`: `createRoot`, `act`, `import "../i18n.ts"`): Input merges `className` after `inputClass`; Textarea `size="lg"` has `h-24` and not `h-20`; IconButton has `aria-label` and `title` = label, `type="button"`, and with `busy` is disabled with `aria-busy="true"` and a `.busy-spinner`. e2e `e2e/import-edit.e2e.ts` (the selection bar's dismiss) passes. Run vitest from an uppercase `C:` path in PowerShell.
**Docs:** `docs/design/components.md`, `docs/dev/builder.md` (Scope 6) · screenshots: no
**Checks:** `pnpm check:changed --step 48 --e2e e2e/import-edit.e2e.ts`
**Done when:** the three components exist with their tests; the selection bar's dismiss is an IconButton that looks as before; the docs describe them
**Commit:** `feat(ui): Input, Textarea and IconButton`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 48b - Badge: one pill for every state (printers, quotes, maintenance, project folders)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 48 (the same docs file), Step 47b (MaintenancePage)
**Read first:** `apps/web/src/components/RootStateBadge.tsx` · `apps/web/src/pages/printers/StateBadge.tsx` · `apps/web/src/pages/quotes/QuoteStatusPill.tsx` · `apps/web/src/pages/maintenance/MaintenancePage.tsx` lines 25-35 and ~250-260
**Copy from:** `StateBadge.tsx` (a tone map and one pill)
**Scope:** Ten places draw the same pill with copied classes (`inline-block rounded-full px-2 py-0.5 text-xs font-medium` + a tone). One component draws it; this step moves the first four.
1. `apps/web/src/components/Badge.tsx`: `export type BadgeTone = "neutral" | "accent" | "ok" | "warn" | "bad" | "outline";` `export function Badge({ tone = "neutral", className, children })` → `<span className={cx("inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone], className)}>`. `TONES`: neutral `"bg-surface-2 text-muted"`, accent `"bg-accent-soft text-accent"`, ok `"bg-ok/15 text-ok"`, warn `"bg-warn/15 text-warn"`, bad `"bg-bad/15 text-bad"`, outline `"border border-border text-muted"`. Pass other span props through (`role`, `title`, `aria-label`).
2. `RootStateBadge.tsx`: both pills (the `badge` const and line ~40) → `<Badge tone="warn">` / `<Badge tone={state === "missing" ? "bad" : "warn"}>`; drop the `badge` const.
3. `pages/printers/StateBadge.tsx`: `TONE` becomes `Record<string, BadgeTone>` (`working: "ok"`, `maintenance: "warn"`, `inop: "bad"`), fallback `"neutral"`; render `<Badge tone=…>`.
4. `pages/quotes/QuoteStatusPill.tsx`: `TONES` → `BadgeTone` (open `neutral`, sent `accent`, accepted `ok`, canceled `bad`, expired `warn`). Open turns from `text-fg` to `text-muted`: agreed, a not-yet-sent quote is the quiet one.
5. `pages/maintenance/MaintenancePage.tsx`: `TONE` (ok `ok`, upcoming `warn`, overdue `bad`) and line ~254 → `<Badge tone={TONE[i.status]}>`.
6. `docs/design/components.md`: the Badge section from the draft (tones, when to use), replacing its "(coming in 6.7.0)" line.
**i18n:** none
**Tests:** `apps/web/src/components/Badge.test.tsx` (copy `primitives.test.tsx`'s setup): each tone's classes, `className` appended, default neutral. e2e `e2e/printer-status.e2e.ts`, `e2e/quotes.e2e.ts`, `e2e/maintenance-history.e2e.ts`, `e2e/project-folder-page.e2e.ts` pass
**Docs:** `docs/design/components.md` · screenshots: no (Step 52)
**Checks:** `pnpm check:changed --step 48b --e2e e2e/printer-status.e2e.ts e2e/quotes.e2e.ts e2e/maintenance-history.e2e.ts e2e/project-folder-page.e2e.ts`
**Done when:** the four files draw their pills with `Badge` and look as before (an open quote's pill is muted); `Badge` has its test and docs
**Commit:** `refactor(ui): one Badge for printer, quote, maintenance and folder states`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 48c - Badge: the other pills (catalog sources, accounts, archive, filament, quotes list)
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 48b (Badge)
**Read first:** `apps/web/src/components/Badge.tsx` · each line of Scope 1
**Copy from:** Step 48b's `StateBadge.tsx` (a pill as `<Badge tone>`)
**Scope:** The six pills left. The rule for each: `bg-X/15 text-X` → `tone="X"`; `bg-accent-soft text-accent` → `"accent"`; `bg-surface-2 text-muted` or `text-fg` → `"neutral"`; `border border-border text-muted` → `"outline"`; spacing classes (`mr-2`, `ml-2`) go in `className`; the pill classes (`inline-block`, `inline-flex items-center`, `whitespace-nowrap`, `shrink-0`, `rounded-full`, `px-2`, `py-0.5`, `text-xs`, `font-medium`) go.
1. `pages/catalog/sources.tsx` line ~31 (accent / outline / warn by `hand` and `preset`) · `pages/settings/AccountCard.tsx` (`badgeClass` and its uses) · `pages/settings/AccountSources.tsx` (`BADGE` and its uses) · `components/ArchiveActions.tsx` line ~98 · `pages/filament/FilamentPage.tsx` line ~127 · `pages/quotes/QuotesTable.tsx` line ~67. Drop the class consts that are left unused.
2. `grep -rn "rounded-full px-2 py-0.5 text-xs" apps/web/src --include=*.tsx` finds only `Badge.tsx`.
**i18n:** none
**Tests:** e2e `e2e/sources-table.e2e.ts`, `e2e/accounts.e2e.ts`, `e2e/archive.e2e.ts`, `e2e/quotes.e2e.ts` pass
**Docs:** none (Step 48b documented Badge) · screenshots: no
**Checks:** `pnpm check:changed --step 48c --e2e e2e/sources-table.e2e.ts e2e/accounts.e2e.ts e2e/archive.e2e.ts e2e/quotes.e2e.ts`
**Done when:** every status pill in the app is a `Badge` and looks as before
**Commit:** `refactor(ui): Badge for every other status pill`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.7.0-alpha.2
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release alpha 6.7.0-alpha.2`: every verified step above the Step 48d line that alpha.1 doesn't ship (53, 53b, 54, 55, 56, 56b, 57, 57b, 58, 58b, 59, 47, 47b, 47c, 48, 48b, 48c). The steps below (48d to 52, the rest of the design system and its closing step) stay out of it and ship in 6.7.0.
**Done when:** every step above is `verified`; `dev` and the tag `v6.7.0-alpha.2` are pushed; the workflow is green; the pre-release is published.

### Step 48d - Notice: one box for warnings and errors on a page
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 48c (the same docs file), Step 47 (AppShell)
**Read first:** each line of Scope 2 and the element it opens (to keep its content and layout) · `apps/web/src/components/Badge.tsx` (the tone-map form)
**Copy from:** `Badge.tsx` (tones in a map, `className` appended)
**Scope:** Thirteen warning and error boxes in nine files, each drawn differently (`rounded-md border border-warn p-3`, `rounded-lg border border-warn/40 bg-warn/10 p-4`, `bg-surface-2` banners…). One component draws them.
1. `apps/web/src/components/Notice.tsx`: `export function Notice({ tone = "info", className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: "info" | "warn" | "bad" })` → `<div className={cx("rounded-lg border px-4 py-3", TONES[tone], className)} {...rest}>`. `TONES`: info `"border-border bg-surface-2"`, warn `"border-warn/40 bg-warn/10"`, bad `"border-bad/40 bg-bad/10"`. No role of its own: a caller passes `role="alert"` or `role="status"` when it had one.
2. Replace each box's border, background, radius and padding classes with `<Notice tone=…>`, keeping its layout classes (`grid gap-3`, `flex flex-wrap items-center gap-x-4 gap-y-2`, `mb-4`, `mb-5`) in `className` and its content as it is: `components/SendEmailDialog.tsx` lines ~262 and ~334 (warn) · `pages/presets/AllSettings.tsx` ~135 and ~157 (warn) · `pages/projects/ProjectFolder.tsx` ~269 (warn) · `pages/quotes/QuoteFormPage.tsx` ~1049 (warn) · `pages/settings/BackupSection.tsx` ~80 (warn) · `pages/settings/documents/DocumentTemplatePage.tsx` ~373 (warn) · `shell/AppShell.tsx` ~173 (warn) and ~205 (bad). The two `bg-surface-2` banners (BackupSection, AppShell) get the warn and bad tints: agreed.
3. `docs/design/components.md`: the Notice section (tones, when to use: a message about the page, not a list's bulk result, which stays `SelectionResult` in DataTable's `notice`), replacing its "(coming in 6.7.0)" line.
**i18n:** none
**Tests:** `apps/web/src/components/Notice.test.tsx` (copy `Badge.test.tsx`): tones, `className`, `role` passed through. e2e `e2e/emails.e2e.ts` (SendEmailDialog), `e2e/presets.e2e.ts`, `e2e/project-folder.e2e.ts`, `e2e/quotes.e2e.ts`, `e2e/restore.e2e.ts` (backups), `e2e/document-templates.e2e.ts`, `e2e/updates.e2e.ts` (the shell's banners) pass
**Docs:** `docs/design/components.md` · screenshots: no (Step 52)
**Checks:** `pnpm check:changed --step 48d --e2e e2e/emails.e2e.ts e2e/presets.e2e.ts e2e/project-folder.e2e.ts e2e/quotes.e2e.ts e2e/restore.e2e.ts e2e/document-templates.e2e.ts e2e/updates.e2e.ts`
**Done when:** the thirteen boxes are `Notice`s with the same content and layout; `grep -rnE "bg-(warn|bad)/10" apps/web/src --include=*.tsx` finds only Notice.tsx
**Commit:** `refactor(ui): one Notice for every warning and error box`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 49 - The /design page shows every token and component
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 48d (it shows Input, Textarea, IconButton, Badge and Notice)
**Read first:** `apps/web/src/pages/DesignPage.tsx` (the dev-only page at `/design`, `router.tsx` `import.meta.env.DEV`) · `apps/web/src/locales/en/design.json` · `docs/design/foundations.md` (the token list)
**Copy from:** `DesignPage.tsx`'s own `Section` helper and its accent picker
**Scope:** The page already shows the accent picker, stats, a table, a form, a dialog, an empty state and rich text. It becomes the live catalog the docs point to. Keep the existing sections; add, in this order after the accent picker:
1. **Colors:** a grid of swatches, one per token: `bg`, `surface`, `surface-2`, `border`, `border-strong`, `fg`, `muted`, `accent`, `accent-fg`, `accent-soft`, `ok`, `warn`, `bad`, `bad-fg`. Each is a `size-10 rounded-md border border-border` square with the token's own `bg-*` class (write the full class names in a const array, so Tailwind sees them), its name under it in `text-xs`. The theme toggle in the shell switches them.
2. **Type:** one line per style (page title `text-xl font-semibold tracking-tight`, stat value `text-2xl font-semibold tracking-tight`, sub-page title `text-lg font-semibold`, section title `text-base font-semibold`, body, label `font-medium`, small `text-xs`), each a sample text from `design.json`.
3. **Buttons:** `Button` primary, secondary, ghost, danger, one `busy`, one `disabled`; `IconButton` ghost and secondary (a `Pencil` icon), one busy.
4. **Fields:** `Input` with a hint, an `Input` with an error, `Textarea` md and lg, a `Combobox`, a `Switch` (copy the existing form section's FormField use).
5. **Badges** (the six tones) and **Notices** (info, warn, bad, each one sentence).
6. **Shapes:** three boxes `rounded-md`, `rounded-lg`, `rounded-full` and one `shadow-lg` card, each named.
7. Every new text is a key in `locales/en/design.json` under `sections.*` and `samples.*` (names of tokens and class names are code, shown as they are, not keys).
**i18n:** `design:sections.colors` "Colors" · `design:sections.type` "Type" · `design:sections.buttons` "Buttons" · `design:sections.fields` "Fields" · `design:sections.badges` "Badges and notices" · `design:sections.shapes` "Shapes" · `design:samples.pageTitle` "Printers" · `design:samples.statValue` "1,284.5 g" · `design:samples.subpageTitle` "Edit spool" · `design:samples.sectionTitle` "Maintenance" · `design:samples.body` "Last printed 3 hours ago on the A1." · `design:samples.label` "Filament type" · `design:samples.small` "Updated 2 min ago" · `design:samples.primary` "Add printer" · `design:samples.secondary` "Export" · `design:samples.ghost` "Cancel" · `design:samples.danger` "Delete" · `design:samples.busy` "Saving" · `design:samples.disabled` "Not possible now" · `design:samples.edit` "Edit" · `design:samples.fieldName` "Name" · `design:samples.fieldHint` "Shown in lists and on labels." · `design:samples.fieldWeight` "Spool weight (g)" · `design:samples.fieldError` "Enter a weight above 0." · `design:samples.notes` "Notes" · `design:samples.badgeNeutral` "Archived" · `design:samples.badgeAccent` "New" · `design:samples.badgeOk` "Online" · `design:samples.badgeWarn` "Read-only" · `design:samples.badgeBad` "Missing" · `design:samples.badgeOutline` "By hand" · `design:samples.noticeInfo` "A newer version is ready to install." · `design:samples.noticeWarn` "The last backup is 9 days old." · `design:samples.noticeBad` "The server can't reach the printers' folder." (reuse keys the page already has where they fit)
**Tests:** `apps/web/src/pages/DesignPage.test.tsx` (copy `ListBar.test.tsx`'s `createRoot` + `act` setup and `loadNamespace("design")` from `PrinterStatusCard.test.tsx`): the page renders every section's heading and one swatch per token name, in light and with `document.documentElement.dataset.theme = "dark"`. Mock `LazyRichTextEditor` if it suspends. Not in e2e or `pnpm screenshots`: they run the built app, where `/design` doesn't exist.
**Docs:** `docs/design/README.md`: the `/design` line lists what the page shows · screenshots: no
**Checks:** `pnpm check:changed --step 49`
**Done when:** `pnpm dev` → `/design` shows colors, type, buttons, fields, badges, notices and shapes, in both themes and every accent; the test passes; `pnpm i18n:check` finds no missing or unused key
**Commit:** `feat(design): the /design page shows every token and component`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 50 - Bare buttons: import, orders and presets
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 49, Steps 46 and 46b (they change `EditCell.tsx` and `ReviewTable.tsx`)
**Read first:** each `<button` in the Scope's files with ten lines around it · `apps/web/src/components/Button.tsx`, `IconButton.tsx`
**Copy from:** `SelectionBar.tsx`'s dismiss (Step 48: an icon button as `IconButton`)
**Scope:** The rule for every bare `<button>` (`grep -n "<button" <file>`):
- a button with a text label that looks like a button (border and surface, or a plain hover) → `Button` (`variant="secondary"` for bordered, `"ghost"` for a plain hover, `"primary"` for an accent fill), keeping `onClick`, `disabled`, `aria-*`, `data-*` and `type`;
- an icon-only button → `IconButton` with `label` = the text its `aria-label` (or `title`) gives now, the icon as its child;
- anything else (a cell you click to edit, a tile, a swatch, a menu row, a tab-like toggle, a button over a photo) stays a `<button>`, with `{/* design-ok: <what it is, in a few words> */}` on the line above (`// design-ok: …` outside JSX). Step 51's check reads that comment.
Keep every behaviour, test id and accessible name: a test that finds a button by role and name must still find it. In the same files, `rounded` / `rounded-sm` / `rounded-xs` → `rounded-md`.
1. `pages/import/CellInput.tsx` · `pages/import/EditCell.tsx` · `pages/import/ReviewTable.tsx` · `pages/orders/OrderFormPage.tsx` · `pages/presets/AllSettings.tsx` · `pages/presets/LibraryTab.tsx`.
**i18n:** none (labels already exist)
**Tests:** `apps/web/src/pages/import/EditCell.test.tsx` (it asserts classes: update the expected classes only where a button became `Button`/`IconButton`, never the behaviour); e2e `e2e/import-edit.e2e.ts`, `e2e/review-tables.e2e.ts`, `e2e/orders.e2e.ts`, `e2e/presets.e2e.ts`, `e2e/preset-settings.e2e.ts` pass
**Docs:** none · screenshots: no
**Checks:** `pnpm check:changed --step 50 --e2e e2e/import-edit.e2e.ts e2e/review-tables.e2e.ts e2e/orders.e2e.ts e2e/presets.e2e.ts e2e/preset-settings.e2e.ts`
**Done when:** every `<button` left in the six files has a `design-ok:` comment above it; the screens look and behave as before
**Commit:** `refactor(ui): Button and IconButton in import, orders and presets`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 50b - Bare buttons: settings, documents and emails
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 50 (the same rule), Step 48d (DocumentTemplatePage)
**Read first:** Step 50's Scope (the rule) · each `<button` in the files below with ten lines around it
**Copy from:** Step 50's result (`git show` of its commit)
**Scope:** Step 50's rule, in: `pages/settings/documents/DocumentTemplatePage.tsx` · `pages/settings/documents/SectionList.tsx` · `pages/settings/emails/EmailPreview.tsx` · `pages/settings/emails/EmailTemplatePage.tsx` · `pages/settings/IntegrationCard.tsx`. In the same files `rounded` / `rounded-sm` / `rounded-xs` → `rounded-md`.
**i18n:** none
**Tests:** e2e `e2e/document-templates.e2e.ts`, `e2e/emails.e2e.ts`, `e2e/integrations-edit.e2e.ts` pass
**Docs:** none · screenshots: no
**Checks:** `pnpm check:changed --step 50b --e2e e2e/document-templates.e2e.ts e2e/emails.e2e.ts e2e/integrations-edit.e2e.ts`
**Done when:** every `<button` left in the five files has a `design-ok:` comment above it; the screens behave as before
**Commit:** `refactor(ui): Button and IconButton in settings, documents and emails`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 50c - Bare buttons: projects, the shell and the design page
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 50b (the same rule), Step 49 (DesignPage), Step 48d (AppShell)
**Read first:** Step 50's Scope (the rule) · each `<button` in the files below with ten lines around it
**Copy from:** Step 50's result
**Scope:** Step 50's rule, in: `pages/projects/DescriptionEditor.tsx` · `pages/projects/GalleryPicker.tsx` · `pages/projects/ProjectDetailPage.tsx` · `pages/projects/ProjectFiles.tsx` · `pages/projects/ProjectGallery.tsx` · `shell/AppShell.tsx` · `shell/ThemeToggle.tsx` · `pages/DesignPage.tsx`. The round buttons over photos (`bg-black/60 text-white rounded-full`) in GalleryPicker and ProjectGallery stay, with `design-ok: over a photo`. In the same files `rounded` / `rounded-sm` / `rounded-xs` → `rounded-md`; in `GalleryPicker.tsx` line ~92 the cover star's `fill-yellow-400 text-yellow-400` → `fill-warn text-warn`; in `ThemeToggle.tsx` the active segment's `shadow-sm` → `ring-1 ring-border`; in `AppShell.tsx` line ~44 `text-[10px]` → `text-xs` (and the `max-lg:` size classes around it stay).
**i18n:** none
**Tests:** e2e `e2e/project-gallery.e2e.ts`, `e2e/project-files.e2e.ts`, `e2e/mobile-detail.e2e.ts`, `e2e/responsive.e2e.ts`, `e2e/app.e2e.ts` pass; `DesignPage.test.tsx` passes
**Docs:** none · screenshots: no
**Checks:** `pnpm check:changed --step 50c --e2e e2e/project-gallery.e2e.ts e2e/project-files.e2e.ts e2e/mobile-detail.e2e.ts e2e/responsive.e2e.ts e2e/app.e2e.ts`
**Done when:** `grep -rn "<button" apps/web/src/pages apps/web/src/shell --include=*.tsx` lists only lines under a `design-ok:` comment; the unread-alerts count is `text-xs`; the cover star is the warn color
**Commit:** `refactor(ui): Button and IconButton in projects and the shell`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · ThemeToggle `rounded-[5px]` → `rounded-md`

### Step 50d - Textareas: every one is a Textarea
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 50c (the same files: OrderFormPage, DescriptionEditor, EmailPreview), Step 48d (QuoteFormPage)
**Read first:** `apps/web/src/components/Textarea.tsx` · each `<textarea` below with five lines around it
**Copy from:** Step 48's `Textarea` (`size`)
**Scope:** Twelve textareas are `<textarea className={`${inputClass} h-20 py-2`}>` (or `h-24`). Each becomes `<Textarea …>` with the same props, `size="lg"` where it was `h-24`; a FormField render prop `{(p) => <textarea {...p} …/>}` becomes `{(p) => <Textarea {...p} …/>}`. Drop the `inputClass` import where it is left unused.
1. `pages/clients/ClientFormPage.tsx` · `pages/maintenance/MaintenanceHistory.tsx` · `pages/maintenance/MaintenancePage.tsx` · `pages/orders/OrderFormPage.tsx` · `pages/printers/AccessoryFormPage.tsx` · `pages/printers/Comments.tsx` · `pages/printers/PrinterFormPage.tsx` · `pages/prints/PrintFormPage.tsx` · `pages/projects/DescriptionEditor.tsx` · `pages/quotes/QuoteFormPage.tsx` · `pages/settings/ConfigPages.tsx` · `pages/settings/emails/EmailPreview.tsx`.
2. `grep -rn "<textarea" apps/web/src --include=*.tsx` finds only `Textarea.tsx`.
**i18n:** none
**Tests:** e2e `e2e/clients.e2e.ts`, `e2e/maintenance-history.e2e.ts`, `e2e/orders.e2e.ts`, `e2e/accessories.e2e.ts`, `e2e/record-prints.e2e.ts`, `e2e/quotes.e2e.ts` pass
**Docs:** none · screenshots: no
**Checks:** `pnpm check:changed --step 50d --e2e e2e/clients.e2e.ts e2e/maintenance-history.e2e.ts e2e/orders.e2e.ts e2e/accessories.e2e.ts e2e/record-prints.e2e.ts e2e/quotes.e2e.ts`
**Done when:** no bare `<textarea>` is left; the fields look as before, with the stronger edge of Step 47
**Commit:** `refactor(ui): every textarea is a Textarea`
**Handoff:**
- Changed: `apps/web/src/pages/clients/ClientFormPage.tsx` · `pages/maintenance/MaintenanceHistory.tsx` · `pages/maintenance/MaintenancePage.tsx` · `pages/orders/OrderFormPage.tsx` · `pages/printers/AccessoryFormPage.tsx` · `pages/printers/Comments.tsx` · `pages/printers/PrinterFormPage.tsx` · `pages/prints/PrintFormPage.tsx` · `pages/projects/DescriptionEditor.tsx` · `pages/quotes/QuoteFormPage.tsx` · `pages/settings/ConfigPages.tsx` (two textareas, both `size="lg"`) · `pages/settings/emails/EmailPreview.tsx` - bare `<textarea>` → `<Textarea>`, `size="lg"` where it was `h-24`; `inputClass` import dropped in Comments and EmailPreview
- Checks: `pnpm check:changed --step 50d --e2e e2e/clients.e2e.ts e2e/maintenance-history.e2e.ts e2e/orders.e2e.ts e2e/accessories.e2e.ts e2e/record-prints.e2e.ts e2e/quotes.e2e.ts` → PASS (lint, typecheck, i18n:check, vitest related 12 files, web build, e2e 28 tests)
- Doubts: `grep -rn "<textarea" apps/web/src --include=*.tsx` still finds the test-file mocks (`DocumentTemplatePage.test.tsx`, `EmailTemplatePage.test.tsx`) that stand in for the rich-text editors; they are not app code, so left as they are

### Step 50e - Retired shapes: small corners and small shadows
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 50d (Steps 50 to 50c already fixed their own files)
**Read first:** each line below
**Copy from:** none (one class each)
**Scope:** The design system keeps `rounded-md` (controls), `rounded-lg` (containers), `rounded-full` (pills) and `shadow-lg` (what floats). Replace, keeping every other class:
1. `rounded` (alone), `rounded-sm`, `rounded-xs` → `rounded-md` in: `components/Markdown.tsx` (~38, ~43) · `components/PdfPages.tsx` (~66) · `components/SliceSetup.tsx` (~1124, ~1127) · `components/Tabs.tsx` (~39, `focus-visible:rounded-sm` → `focus-visible:rounded-md`) · `components/TimeInput.tsx` (~171) · `pages/settings/RightsEditor.tsx` (~195) · `pages/settings/RolesSection.tsx` (~70) · `pages/settings/documents/ImageSourceField.tsx` (~44) · `pages/settings/documents/PageSettings.tsx` (~222) · `pages/settings/documents/TemplatePreview.tsx` (~95, ~114).
2. Shadows: `components/BarSeries.tsx` ~80 (a chart tooltip) `shadow-md` → `shadow-lg` · `components/ListBar.tsx` ~131 (the Filters & Order card, which sticks over the list like the selection bar under it) `shadow-sm` → `shadow-lg` · `components/PdfPages.tsx` ~66 (a page sheet) `shadow-sm` → `border border-border` · `components/TimeInput.tsx` ~172 (the active segment) `shadow-sm` → `ring-1 ring-border`.
3. After: `grep -rnE "\brounded(-sm|-xs)?[\"\` ]|\bshadow-(xs|sm|md)\b|text-\[[0-9]+px\]" apps/web/src --include=*.tsx` finds nothing.
**i18n:** none
**Tests:** `ListBar.test.tsx` and `DataTable.test.tsx` pass; e2e `e2e/list-bar.e2e.ts`, `e2e/settings-tabs.e2e.ts`, `e2e/document-templates.e2e.ts`, `e2e/roles.e2e.ts` pass
**Docs:** none · screenshots: no (Step 52)
**Checks:** `pnpm check:changed --step 50e --e2e e2e/list-bar.e2e.ts e2e/settings-tabs.e2e.ts e2e/document-templates.e2e.ts e2e/roles.e2e.ts`
**Done when:** the grep of Scope 3 finds nothing; the Filters & Order card has the same shadow as the selection bar
**Commit:** `style(ui): the design system's corners and shadows only`
**Handoff:**
-
**Verify log:**
- Round 1 · verified · small fixes · restored bg-white on the PDF page canvas

### Step 51 - pnpm design:check: the design system's rules, checked
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 50e (the tree must pass the check when it lands)
**Read first:** `scripts/i18n-check.mjs` (a repo check: walk, collect, print, exit code) · `scripts/check-changed.mjs` lines 15-40 and 90-100 (`planChecks` and the list of commands) · `scripts/check-changed.test.mjs` · `scripts/wiki-check.test.mjs` (how a script's rules are unit-tested) · `.github/workflows/ci.yml`, `release.yml` (the `pnpm i18n:check` lines)
**Copy from:** `scripts/i18n-check.mjs` and the `i18n` entry of `planChecks`
**Scope:**
1. `scripts/design-check.mjs`: exports `checkFile(path, text)` → a list of `{ line, rule, text }`, and when run, walks `apps/web/src` for `*.tsx` (skipping `*.test.tsx`), prints `path:line  rule  text` per finding and exits 1 if any. A line is exempt when it, or the line above it, contains `design-ok:`. Rules:
   - `raw-color`: a Tailwind arbitrary colour (`-[#`, `-[rgb(`, `-[rgba(`, `-[hsl(`, `-[oklch(`) anywhere, or a colour literal (`#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(`, `rgba(`, `hsl(`, `oklch(`) on a line with `style=` (colours as data, such as a picker's default or a 3D light, are fine);
   - `palette`: `(bg|text|border|ring|fill|stroke|outline|divide|from|via|to)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}`;
   - `select`: `<select` (every pick list is a Combobox);
   - `button`: `<button` in a file under `pages/` or `shell/` (use `Button` or `IconButton`);
   - `textarea`: `<textarea` anywhere but `components/Textarea.tsx`;
   - `input-style`: an `<input` tag (its text from `<input` to the `/>` or `>` that closes it, over several lines) with a `className` that doesn't contain `inputClass`, and a `type` of `text`, `number`, `email`, `password`, `search`, `url`, `tel` or none (use `Input`; checkboxes, radios, files, colors, ranges and hidden inputs are fine); the finding's line is the `<input` line;
   - `dialog-width`: `w-[min(92vw`;
   - `retired`: `\brounded(-sm|-xs)?(?=["\` ])`, `\bshadow-(xs|sm|md)\b`, `text-\[\d+px\]`;
   - `var-class`: `[var(--` inside a class (a token utility exists).
2. `scripts/design-check.test.mjs`: one passing and one failing line per rule, the `design-ok:` exemption on the same and on the line above, and that `rounded-md`, `rounded-t-lg`, `shadow-lg`, `bg-black/60` and a `type="checkbox"` input pass.
3. `package.json`: `"design:check": "node scripts/design-check.mjs"` next to `i18n:check`. `scripts/check-changed.mjs`: `design: code.some((f) => f.startsWith("apps/web/src/"))` in `planChecks`, and `plan.design && ["design:check", ["design:check"]]` after i18n; `check-changed.test.mjs`: the expected lists for app code gain `"design"`. `.github/workflows/ci.yml` and `release.yml`: `- run: pnpm design:check` after `pnpm i18n:check`.
4. Run it on the tree: it must pass. A finding is fixed in its file (or gets a `design-ok:` with the reason when it is a real exception, such as `DesignPage.tsx`'s accent swatch `style={{ background: "oklch(0.6 0.12 var(--hue))" }}`); list each one in the Handoff.
5. Docs: CLAUDE.md "Commands": `- \`pnpm design:check\` - the design system's rules (docs/design/foundations.md)`; CLAUDE.md "What to check" (app code): add `pnpm design:check`; `docs/design/README.md` "Using this system in code": the rules and the `design-ok:` comment; `docs/dev/builder.md` Styling row: "`pnpm design:check` tells you".
**i18n:** none
**Tests:** `scripts/design-check.test.mjs`, `scripts/check-changed.test.mjs`
**Docs:** CLAUDE.md, `docs/design/README.md`, `docs/dev/builder.md` (Scope 5) · screenshots: no
**Checks:** `pnpm check:changed --step 51`, then `pnpm design:check`
**Done when:** `pnpm design:check` passes on the tree and fails on a test line for each rule; `pnpm check:changed` runs it for app code; CI and the release workflow run it
**Commit:** `feat(scripts): pnpm design:check guards the design system`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 52 - Closing: the default logo, the process presets' headers, the resize and wrapping fixes and the design system's screens, the tests again, and new screenshots
**Status:** verified
**Closing step:** yes (6.7.0's last step, after the 6.7.0-alpha.1 cut: every new 6.7.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 53, 53b, 54, 55 to 59 and 47 to 51 (53, 53b, 54, 55, 56, 56b, 57, 57b, 58, 58b, 59, 47, 47b, 47c, 48, 48b, 48c, 48d, 49, 50, 50b, 50c, 50d, 50e and 51)
**Read first:** Step 39 (the form of a closing step) · `scripts/screenshots.shot.ts` lines 27-60 and 459-610 · the Docs lines of Steps 53, 53b, 54, 55 to 59 and 47 to 51
**Copy from:** Step 39 (Scope 1, 3 and 4)
**Scope:** Steps 53 and 53b draw the app's own logo and favicon in the accent (with Teal, the sidebar icon is `#007d71` in light, darker than the old `#4ba09d`; in every picture with the sidebar or the sign-in card). Step 54 renames two headers of the Process presets table (**Nozzle**, **Layer**; e2e `e2e/catalog.e2e.ts`). Step 55 keeps a card's fields per row from jumping back when the window narrows (e2e in `e2e/list-cards.e2e.ts`); Steps 56 and 56b move Order under Filters before the filters wrap (`useBarLayout`, the sweep in `e2e/list-bar.e2e.ts`); Step 57 replaces every `break-all` with `wrap-anywhere` and wraps a preset's setting names at their `_` (`e2e/preset-settings.e2e.ts`); Step 57b keeps a preset's layer chips and a catalog image row on a phone's width (`e2e/preset-settings.e2e.ts`, `e2e/catalog.e2e.ts`); Steps 58 and 58b make a spool's title in the Spools list `NNN-Colour` with **Brand** and **Name** columns (`e2e/list-cards.e2e.ts`; the Filament page's pictures change); Step 59 lets file-style names wrap after `_` (`e2e/list-cards.e2e.ts`). Steps 47 to 51 change colors (the danger button and unread count in dark, light warn, input edges), dialog widths, every status pill (Badge), every warning box (Notice), the buttons and textareas of many pages, small corners and shadows, and add `pnpm design:check`. Step 47c and 51 change docs and tooling only. This step runs the tests over all of it once and photographs the result, so 6.7.0 ships pictures of the final look. No app change is planned: a fix is only what the tests find.
1. Run `e2e/app.e2e.ts` (every route at several widths), `e2e/responsive.e2e.ts`, `e2e/list-cards.e2e.ts`, `e2e/list-bar.e2e.ts`, `e2e/accent.e2e.ts`, `e2e/archive.e2e.ts`, `e2e/catalog.e2e.ts` (Steps 54 and 57b) and `e2e/preset-settings.e2e.ts` (Steps 57 and 57b). A failure: fix it in the page when it is a class; anything bigger goes in the Doubts.
2. `pnpm design:check` and `pnpm i18n:check` pass.
3. `pnpm screenshots`: every picture in `docs/images` again. Look at a page with badges (`printers.png`), the Spools list (Spool, Brand and Name columns; a card's title `NNN-Colour`), a confirm dialog and one dark-theme picture if there is one: badges as before, the danger button readable, input edges visible, the sidebar's logo in the accent (not blank, not a grey box). Commit only the images that changed (`git status docs/images`).
4. Stale text: `grep -rniE "design-busy|design-hints|92vw|text-white" wiki docs README.md` finds only the two pointer pages and CHANGELOG; fix a stale line where it is.
**i18n:** none
**Tests:** e2e of Scope 1, all passing
**Docs:** what Scope 4 finds · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 52 --e2e e2e/app.e2e.ts e2e/responsive.e2e.ts e2e/list-cards.e2e.ts e2e/list-bar.e2e.ts e2e/accent.e2e.ts e2e/archive.e2e.ts e2e/catalog.e2e.ts e2e/preset-settings.e2e.ts`, then `pnpm design:check` and `pnpm wiki:check`
**Done when:** the e2e of Scope 1 pass, Steps 55 and 56b's resize sweeps included; `pnpm design:check` passes; `docs/images` shows the final look of 6.7.0, the logo in the accent and the Process presets table's **Nozzle** and **Layer** headers included
**Commit:** `test(design): the app after the accent logo and the design system, and new screenshots`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Release 6.7.0 - Docs, push & stable release
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.7.0`: CHANGELOG (only what changed since the last 6.7.0 pre-release, on top of its entry), version `6.7.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.7.0` on `main`. Check the run, the release and the wiki.
**Done when:** steps 1 to 18, 27 to 29, 32 to 44, 46, 46b, 53, 53b, 54, 55 to 59, 47 to 47c, 48 to 48d, 49, 50 to 50e, 51 and 52 are `verified` (steps 19 to 26b are the 6.8.0 plan: they stay out of this release, verified or not); `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.

<!-- 6.8.0 plan, steps 19 to 26b, built after Release 6.7.0 above: add spools by scanning the code on the box, with the Open Filament Database (OFD, https://openfilamentdatabase.org, MIT) as an integration. Design agreed with the user on 2026-12-22; the decisions are written into docs/adr/0029-filament-codes-and-ofd.md by Step 20. Facts checked that day against OFD 2026.12.21: all.json.gz is 3.7 MB, served as application/gzip with no content-encoding (unzip in code); tables brands, materials, filaments, variants, sizes linked by id (sizes.variant_id > variants.filament_id > filaments.brand_id, filaments.material_id); sizes.gtin (the old `ean` is gone), sizes.article_number, filament_weight, spool_refill; variants.name, color_hex, color_hexes, slug; 97 barcodes and 46 brand + filament code pairs point to more than one color; 784 barcodes are 12 digits; 16 have a wrong check digit; the OFD site's pages are /brands/<brand slug>/<material slug>/<filament slug>/<color slug> (Bambu Lab PLA Matte Plum = /brands/bambu_lab/PLA/matte/plum; names can't be turned into slugs); test case: GTIN 6977252427500 is not in OFD, Bambu Lab filament code 11204 = PLA / PLA Matte / Plum / #950051 / 1000 g. -->

### Step 19 - Filament codes and the filament catalog format (core)
**Status:** todo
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
**Verify log:** -

### Step 20 - Catalog: filament names, filament colors and their codes (tables, API, rights)
**Status:** todo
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
**Verify log:** -

### Step 20b - Catalog → Filament: the Filament names and Filament colors tables, entered by hand
**Status:** todo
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
**Verify log:** -

### Step 20c - Spool form: pick the filament from the Catalog's colors
**Status:** todo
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
**Verify log:** -

### Step 21 - The Open Filament Database integration (adapter)
**Status:** todo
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
**Verify log:** -

### Step 21b - The Open Filament Database copy shipped with the app, refreshed at every release
**Status:** todo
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
**Verify log:** -

### Step 22 - The server keeps the filament database's latest copy, and checks for a newer one
**Status:** todo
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
**Verify log:** -

### Step 22b - Filament names and colors become sync and import types
**Status:** todo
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
**Verify log:** -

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
