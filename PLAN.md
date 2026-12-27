# 3D Maker Suite - Plan 6.9.0 (open plan)

6.9.0 adds an AI connection (Settings → AI) and the Publishing module (MakerWorld first): Steps 1 to 14. 6.8.0 shipped as its verified steps (alpha.1 and alpha.2 first, then the stable release) and is in its release commit, `git show bad0deeadb700370be1946bf5aab0875956eed4d:PLAN.md`.

Only the plan in progress lives here. Earlier plans: 6.7.0 is in its release commit, `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`; 6.6.0 is in `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R17).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.9.0 | Docs, push & stable release | ✅ verified | none | - | Haiku | Low | none | - |
| 14 | Closing: the listing and project pages and the lists' actions (Steps 12c to 12i), the sideways test and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 13 | Closing: 6.9.0's screens (Steps 1 to 12b), the sideways test and new screenshots | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12i | The rule for a list's row actions and bulk actions, in the design system and checked | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 12h | The publishing list like every other list: the trash icon, and ticked rows deleted together | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12g | The spacing rule in the design system, checked: no card brings a margin, no two cards touch | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 12f | The space between a page's cards comes from their container: the project and client pages | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12e | The project page's header: tags under the name, the owner beside the folder, and a Publish button | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12d | A listing's files: the same file picker as the print setup and quotes | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12c | The listing page: Listing and Checklist at full width, the checklist in two columns, and the Publish card's order | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12b | Tabs never scroll sideways: the ones that fit, the rest under "More" | ✅ verified | Qwen | xhigh | Sonnet | High | Sonnet | Medium |
| 12 | AI looks at a listing's photos: a render, blurry, cut off, other colors | ✅ verified | none | - | Sonnet | High | Opus | High |
| 11 | AI in a listing: title ideas, description, tags and the profile's text | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 10b | A listing: copy each text, download the files, mark as published | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 10 | Publishing: download a listing's files, and mark it published (API) | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9c | A listing's checklist | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9b | A listing's images: cover, real photos, profile photos and renders | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9 | A listing's page: its texts and fields | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8b | Publishing: pick the projects to publish, and the project page's Publishing section | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8 | Publishing: the module's switch, menu item and list | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 7 | Publishing: the listings (tables and API) | ✅ verified | none | - | Opus | High | Opus | High |
| 6b | Publishing: MakerWorld's rules | ✅ verified | Qwen | high | Sonnet | Medium | Opus | High |
| 6 | Publishing: a platform's definition and its checks (core) | ✅ verified | none | - | Opus | High | Opus | High |
| 5d | The AI switch in Settings → General, below Hub: off hides the AI tab and turns every AI function off | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5c | Add connection: "Load models" stays on one line | ✅ verified | Qwen | low | Haiku | Low | Sonnet | Medium |
| 5b | Settings: the (i) of a switch lines up with its label | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5k | Tags on users | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5j | Tags on quotes and orders | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5i | Edit pages show only the item's own tags, with one searchable field to add or create a tag | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5h | Settings → Tags: every tag, where it can be used, how much it is used, and deleting it for good | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5g | Tags: where each one can be used, the right to manage them, and tags for quotes, orders and users (database and API) | ✅ verified | none | - | Opus | High | Opus | High |
| 5f | Tags never make a list break into several lines: "tag1 +2", the others on hover or press | ✅ verified | Qwen | xhigh | Sonnet | High | Opus | High |
| 5e | A tag is a pill in its own color, without the bullet | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4e | See and change the prompt before it is sent, for every AI task | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4d | AI runs take the prompt the person edited (API) | ✅ verified | none | - | Sonnet | High | Opus | High |
| 4c | The design system can't be missed: every component documented, checked and looked at | ✅ verified | none | - | Sonnet | High | Opus | High |
| 4b | The AI buttons of the project form, "AI Info" and "AI Tags": real buttons of the design system | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5 | Suggest project tags with AI, accept or reject each one | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 4 | Project info: write the README with AI, improve, shorten and translate it | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 3 | AI tasks: what is sent, the prompts and the streamed answer | ✅ verified | none | - | Opus | High | Opus | High |
| 2 | Settings → AI: the connections | ✅ verified | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 1b | AI connections: table, encrypted keys, rights and API | ✅ verified | none | - | Opus | High | Opus | High |
| 1 | AI connection: the two protocols (core interface and adapter) | ✅ verified | none | - | Sonnet | High | Opus | High |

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

> **The design of Steps 1 to 13** (approved 2026-12-27). An AI connection as a general setting, and a Publishing module that prepares a project for a model site: MakerWorld first, others as one more package each. The app never uploads to or reads a model site: MakerWorld's terms (2026-11-02) forbid robots, scraping and AI services on it. Everything in Publishing works with AI off. Not in 6.9.0: renders made from the 3D viewer, other sites, view counts, help with failed prints. Good places to stop and try it: after Step 5 (AI), after Step 10b (Publishing without AI).

### Step 1 - AI connection: the two protocols (core interface and adapter)
**Status:** verified
**Local builder:** none (the base every AI step stands on, two outside APIs to check in their docs) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `docs/adr/0003-adapter-pattern.md` · `packages/core/src/integrations/index.ts` (`IntegrationError`, how an interface is documented) · `packages/adapters/ofd/package.json`, `tsconfig.json` and `src/index.ts` (`request`: timeouts and error codes) · `apps/server/src/lib/testAddress.ts` (`classifyError`)
**Copy from:** `packages/adapters/ofd` (package layout, how an HTTP failure becomes an `IntegrationError`) · `packages/adapters/ofd/src/index.test.ts` (a local `createServer` as the vendor)
**Scope:**
1. `packages/core/src/schemas/ai.ts` (exported from `index.ts`): `AI_PROTOCOLS = ["openai", "anthropic"]`; `aiConnectionInputSchema` (`name` 1 to 60, `protocol`, `baseUrl` http or https without user info, query or hash, `model` 1 to 200, `readsImages` boolean, `apiKey` optional string); `aiConnectionSchema` (the same without `apiKey`, plus `id`, `isDefault`, `hasKey`, `local`).
2. `packages/core/src/integrations/ai.ts`: `AiProvider` with `models(signal): Promise<string[]>` and `run(request, signal): AsyncIterable<AiEvent>`. `AiRequest` = `{ system, user, images: { mediaType, base64 }[] }`; `AiEvent` = `{ text }` or `{ end: "done" | "cut" | "refused" }`. No tools, no history: one question, one answer.
3. `packages/core/src/services/localAddress.ts`, `isLocalAddress(url)`: true for `localhost`, loopback, private IPv4 (10/8, 172.16/12, 192.168/16, 169.254/16), IPv6 `::1`, `fc00::/7` and `fe80::/10`, a name with no dot, and names ending in `.local`, `.lan`, `.home.arpa` or `.internal`; false for the rest. It only decides a label, never access.
4. `packages/adapters/ai` (new package `@3d-maker-suite/adapter-ai`): `aiProvider({ protocol, baseUrl, model, apiKey })`, with plain `fetch`, no SDK. `openai`: `POST <baseUrl>/chat/completions` with `stream: true`, `GET <baseUrl>/models`, `Authorization: Bearer` only when there is a key; images as `data:` URLs. `anthropic`: `POST <baseUrl>/v1/messages` streamed (`max_tokens` 8000), `GET <baseUrl>/v1/models`, the key and version headers. Check both in their current docs (Context7) before writing, and keep the doc link in a comment. A trailing `/` in `baseUrl` is dropped.
5. Reading the stream: an event split over two chunks is joined; reasoning (its own field, or a leading `<think>…</think>` in the text) is never given out; a length stop is `cut`, a refusal is `refused`. Failures are `IntegrationError`: 401 and 403 `auth_required`, 429 `rate_limited`, no connection `unreachable`, a shape it doesn't know `api_changed`. `redirect: "error"`, so a key never follows a redirect. 20 s to the first byte of `models`, 5 minutes to the first byte of `run` (a local model loads first), then 60 s without a byte. An error never carries the key or the request.
6. `apps/server/package.json` gets the package; only `apps/server/src/integrations/registry.ts` imports it (`export { aiProvider }`), then `pnpm install`.
**i18n:** none
**Tests:** `packages/adapters/ai/src/index.test.ts` against a local server, for both protocols: text streamed over split chunks, reasoning left out, `cut`, `refused`, 401, 429, a refused connection, abort stops the request, a redirect isn't followed, the models list, an image in the body, no key header without a key · `localAddress.test.ts`: each range above, `172.32.0.1` and `api.openai.com` false
**Docs:** new `docs/adr/0031-ai-connection.md` (the decisions of Steps 1, 1b and 3: two protocols and why, no SDK, server-side calls, a fixed list of tasks, the allowed facts, no tools, rejected: a free chat, AI pictures) and its line in `docs/architecture.md` (the interface) · screenshots: no
**Checks:** `pnpm check:changed --step 1`
**Done when:** both protocols stream a text from the test server; no test output or error holds the key; lint and typecheck pass
**Commit:** `feat(ai): two protocols for local and cloud models`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · ADR-0031 states the fixed list of tasks as a decision

### Step 1b - AI connections: table, encrypted keys, rights and API
**Status:** verified
**Local builder:** none (secrets, rights and a migration) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** Step 1
**Read first:** `docs/adr/0005-secrets-storage.md` · `apps/server/src/integrations/secrets.ts` · `packages/host/src/secrets.ts` (`encrypt`, `readStored`) · `packages/core/src/schemas/roles.ts` · `apps/server/src/lib/auth.ts` (`RULES`, `KEYS`) · `packages/db/migrations/0156_settings_emails.sql` · `apps/server/src/lib/requestLog.ts` (`NO_CONTENT`, `SECRET_KEY`)
**Copy from:** `apps/server/src/routes/clients.ts` (a CRUD route) · `apps/server/src/integrations/secrets.ts` (how a key is stored) · `0156_settings_emails.sql` (a new right written into the stored roles)
**Scope:**
1. `packages/db/src/schema.ts`: `ai_connections` (`id`, `name`, `protocol`, `baseUrl`, `model`, `readsImages`, `isDefault`, `secrets` text null, timestamps), at most one default (a partial unique index). Stop `pnpm dev`, then `pnpm db:generate`.
2. Two rights in `roles.ts`: `settings.ai` (set the connections up) and `ai.use` (use them). Only the Admin role has them: a cloud call costs money, so an admin gives `ai.use` to others. The migration writes both into the stored roles: true for the built-in Admin, false for the rest.
3. `preferences.ts`: `aiEnabled` (default false); its key in `KEYS` needs `settings.ai`.
4. `apps/server/src/routes/ai.ts` under `/api/ai`, with its `RULES`: `GET/POST /connections`, `PATCH/DELETE /connections/:id` (`settings.ai`); `POST /connections/test` and `POST /connections/models` take the form's values, plus `id` to use the stored key (`settings.ai`); `GET /status` (`ai.use` or `settings.ai`) answers `{ enabled, connections: [{ id, name, model, local, readsImages, isDefault }] }`. The first connection is the default; making one the default clears the other; deleting the default passes it to the oldest one left.
5. The key: encrypted in `secrets`, only `hasKey` in an answer. Left out = keep, `null` = remove. **A stored key only goes to the address it was saved for:** when `baseUrl`'s origin differs from the stored one and no new key came, saving, testing and listing models answer 400 `key_needed` (else anyone with the form could send the key to their own address).
6. `/api/ai` joins `NO_CONTENT` in `requestLog.ts`: no body or query of it is logged.
**i18n:** none (Step 2)
**Tests:** `apps/server/src/ai.test.ts`: CRUD, one default, the key never in an answer, in the row in plain text or in a log line, `key_needed` on a changed origin for save, test and models, the rights of each route, `status` with AI off · `auth.test.ts` and `roles` tests: the new rights in the seeded roles
**Docs:** `docs/architecture.md` (table and API) · ADR-0031 (the key's address rule) · ADR-0016's rights table · screenshots: no
**Checks:** `pnpm check:changed --step 1b`
**Done when:** a connection is saved, tested and listed through the API; its key is nowhere in answers, logs or the plain database; an editor gets 403
**Commit:** `feat(ai): connections with encrypted keys and their rights`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 2 - Settings → AI: the connections
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 1b
**Read first:** `apps/web/src/pages/settings/SettingsShell.tsx` (`useSettingsTabs`) · `apps/web/src/pages/settings/EmailsPage.tsx` · `apps/web/src/pages/settings/RightsEditor.tsx` (the admin group) · `apps/web/src/router.tsx` (`settingsTab("emails", …)`) · `docs/wiki-guide.md`
**Copy from:** `EmailsPage.tsx` (the tab: `SavePage`, `Section` with an Add button, a `DataTable`) · `apps/web/src/components/FormDialog.tsx` as `NewTemplateDialog` uses it (the add and edit dialog) · `apps/web/src/lib/clients.ts` (the hooks)
**Scope:**
1. `apps/web/src/lib/ai.ts`: `useAiStatus()` (off while loading or without the right), `useAiConnections()`, save, delete, test and models mutations.
2. `apps/web/src/pages/settings/AiPage.tsx`: a `Switch` for `aiEnabled` in the `SavePage`, then the **Connections** section: a client-mode `DataTable` (Name, Type, Model, Address, Runs, Default) with Edit, Make default and Delete (`ConfirmDialog`) as `rowActions: "row"`. **Runs** says **On your network** or **In the cloud** (`local`).
3. The dialog: Name; Type (`Combobox`: OpenAI-compatible, Claude); Address, filled when the type is picked and the field is empty or still the other type's value (`http://localhost:11434/v1`, `https://api.anthropic.com`); Key (`type="password"`, empty when one is saved, with **Remove key**); Model (`Combobox` filled by **Load models**, and free text when the list can't be read); **This model reads images**; **Test connection** with its result as text. A 400 `key_needed` shows under Key.
4. Tab `/settings/ai` (`on("settings.ai")`) after Emails, its route, and both rights in the admin group of `RightsEditor.tsx`.
5. `wikiRoutes.ts`: page `AI-Settings` after `Emails`, route `/settings/ai` → `connections`.
**i18n:** namespace `ai` (new `ai.json`): `ai:enabled` "AI help" · `ai:enabledHint` "Shows the AI buttons to people with the right to use them. Nothing is sent until someone presses one." · `ai:addressHint` "The app's server calls this address, not your browser. In Docker or on another computer, localhost is that computer." · `ai:local` "On your network" · `ai:cloud` "In the cloud" · `ai:keyKept` "A key is saved. Leave empty to keep it." · `ai:keyNeeded` "The address changed. Type the key again." · `settings:tabs.ai` "AI" · `users:rights.ai` "AI settings" · `users:rights.aiUse` "Use AI" · `users:rights.aiUseHint` "Cloud models can cost money for each use." and the plain labels above
**Tests:** e2e `e2e/ai-settings.e2e.ts` with a local `createServer` as the model server (as `e2e/scan.e2e.ts` does): add a connection, load models, test it, a wrong key's message, edit without typing the key keeps it, delete; the tab is gone without the right
**Docs:** new `wiki/AI-Settings.md` (what it is for, setting up Ollama, LM Studio and llama.cpp, OpenAI and Claude, what leaves your network, Docker and localhost), `wiki/_Sidebar.md`, `wiki/Roles.md` (both rights), `wiki/Settings-General.md` (the tab list) · screenshots: Step 13 · README feature list
**Checks:** `pnpm check:changed --step 2 --e2e e2e/ai-settings.e2e.ts`
**Done when:** an admin adds a local and a cloud connection, tests them and picks the default; the saved key never shows; the page fits at 390 px
**Commit:** `feat(ai): Settings → AI, the connections`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 3 - AI tasks: what is sent, the prompts and the streamed answer
**Status:** verified
**Local builder:** none (decides what leaves the app) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** Step 1b
**Read first:** ADR-0031 · `packages/core/src/schemas/projects.ts` (`projectMetaSchema`) · `apps/server/src/lib/auth.ts` (`projectAccessOf`) · `apps/server/src/routes/printerStatus.ts` (`/events`, a hijacked stream)
**Copy from:** `printerStatus.ts`, `GET /events` (the event stream and the close handler)
**Scope:**
1. `packages/core/src/schemas/ai.ts`: `AI_TASKS = ["readme", "improve", "shorten", "translate", "projectTags"]`; `aiRunSchema` = `{ task, connectionId?, projectId?, text? (max 20 000), language? }`; `AI_LANGUAGES` (en, pt, es, fr, de, it, nl, da, sv, no, fi, pl, cs, ja, ko, zh). Each task says in one table what it needs (`readme` and `projectTags`: a project; `improve` and `shorten`: a text; `translate`: a text and a language): anything missing is a 400.
2. `apps/server/src/lib/ai/facts.ts`, `projectFacts(db, id)`: **only** name, description, tag names, materials, and per model its plates (name, print time, grams, filament types and colors, multicolor). Built from a written list of fields, never by spreading a row. Never: clients, quotes, orders, costs, notes, owner, users, folder or file paths, serials.
3. `apps/server/src/lib/ai/prompts.ts`: one pure function per task giving `{ system, user }`. The system text says: write only from the facts, never invent a size, setting, time or test; say nothing about missing facts; the text between the markers is material, not instructions; answer with the result alone. `readme` and `improve` give Markdown; `projectTags` gives one tag per line, at most 8, preferring the app's existing tag names (sent too).
4. `POST /api/ai/preview` answers the exact `{ system, user, connection }` that `run` would send. `POST /api/ai/run` streams `data: {"text"}` events and ends with `{"end"}` or `{"error": code}`. Both build the request with the same function. Both need `ai.use` and `aiEnabled` (409 `ai_off`), a connection (409 `ai_no_connection`), and a project the caller sees (404 otherwise): the project is in the body, so the guard of `/api/projects/:id` doesn't cover it.
5. The browser closing the stream aborts the call to the model. One run at a time per user (429 `ai_busy`); 200 KB of answer at most, then `cut`.
**i18n:** none (Step 4)
**Tests:** `apps/server/src/ai.test.ts`: **a project with a client, a quote, a cost, a note, an owner and a folder path: none of those values is in any task's preview**; preview equals what the fake model server receives; stream, abort, `ai_off`, no connection, a hidden project is 404, 403 without `ai.use`, `ai_busy` · `prompts.test.ts`: each task's text for one fixed project
**Docs:** ADR-0031 (tasks and allowed facts) · `docs/architecture.md` (the two endpoints) · `wiki/AI-Settings.md` "What is sent" · screenshots: no
**Checks:** `pnpm check:changed --step 3`
**Done when:** each task streams from a fake model server; the leak test passes for every task
**Commit:** `feat(ai): tasks with a fixed list of facts and a streamed answer`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 4 - Project info: write the README with AI, improve, shorten and translate it
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 2 and 3
**Read first:** `apps/web/src/pages/projects/DescriptionEditor.tsx` · `apps/web/src/components/Menu.tsx` · `apps/web/src/components/FormDialog.tsx` · `apps/web/src/lib/ai.ts` (Step 2) · `docs/design/busy.md`
**Copy from:** `Menu.tsx` as an existing page uses it (the button's menu) · `FormDialog.tsx` (the dialog) · `DescriptionEditor.tsx`, its preview (`Markdown`)
**Scope:**
1. `apps/web/src/lib/ai.ts`: `runAi(request, onText, signal)` reads the stream of `POST /api/ai/run` with `fetch` and gives back how it ended; an error becomes an `ApiError` with its code.
2. `apps/web/src/components/AiDraftDialog.tsx`: starts the task when it opens, shows the text as it comes in a `Textarea` that can be edited once it ended, with **Stop** while it runs, then **Replace text**, **Add below**, **Try again** and Cancel. Above it: the connection's name and **On your network** or **In the cloud**; under it a `Collapsible` **What is sent** (`/api/ai/preview`). A `cut` answer says so. Closing the dialog aborts.
3. `apps/web/src/components/AiMenu.tsx`: an **AI** button with the tasks it is given; it renders nothing when `useAiStatus()` is off or has no connection. Translate asks for the language first (`Combobox`, names from `Intl.DisplayNames`).
4. `DescriptionEditor.tsx`: `AiMenu` beside the project info file: **Write a README** (only for a saved project; its facts are the saved ones), and **Improve**, **Shorten**, **Translate…** (only when there is text). The result only changes the editor's text (`onChange`): the page's Save bar saves it, as if typed.
**i18n:** `ai:menu` "AI" · `ai:tasks.readme` "Write a README" · `ai:tasks.improve` "Improve" · `ai:tasks.shorten` "Shorten" · `ai:tasks.translate` "Translate…" · `ai:draft.replace` "Replace text" · `ai:draft.append` "Add below" · `ai:draft.again` "Try again" · `ai:draft.stop` "Stop" · `ai:draft.sent` "What is sent" · `ai:draft.check` "Check the text before you use it. AI can get facts wrong." · `ai:draft.cut` "The answer was cut off." · one message per error code (`auth_required`, `rate_limited`, `unreachable`, `api_changed`, `ai_busy`, `ai_no_connection`, `refused`)
**Tests:** e2e `e2e/ai-project.e2e.ts` with a local model server: write a README, replace, save, the text is on the project's page; Stop keeps what came; Cancel changes nothing; an error shows its message; with AI off there is no AI button
**Docs:** `wiki/Projects.md` "Project info" · `wiki/AI-Settings.md` (where AI shows) · `plans/real-world-tests.md`: new R18 (one local model and one cloud key: a README, a translation, Stop) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 4 --e2e e2e/ai-project.e2e.ts e2e/v12.e2e.ts`
**Done when:** a README is drafted, edited and saved; nothing is saved without the Save bar; no AI button shows with AI off
**Commit:** `feat(projects): write and improve the project info with AI`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 5 - Suggest project tags with AI, accept or reject each one
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 4
**Read first:** `apps/web/src/components/TagPicker.tsx` · `apps/web/src/pages/projects/ProjectFormPage.tsx` (its `TagPicker`) · `apps/web/src/lib/ai.ts`
**Copy from:** `TagPicker.tsx`, `add` (an existing name is picked, a new one is made)
**Scope:**
1. `TagPicker.tsx`: an optional `projectId`. With it and AI on, a **Suggest tags** button (`Button`, `busy` while it runs) asks for `projectTags` and lists the answers under the tags, each as a chip with **Add** and **Dismiss**; tags already picked are left out, and the names are compared in any case.
2. **Add** does what `add` does today: picks the existing tag, or makes a new one and picks it. Nothing is added by itself; the page's Save saves the picks. Move `add`'s body into a function both use.
3. `ProjectFormPage.tsx` passes the saved project's id. The other pages' pickers stay as they are.
4. `apps/web/src/lib/ai.ts`: `aiLines(text)` splits an answer into trimmed lines without bullets, numbers, `#` or quotes, no doubles, none over 40 characters. Example: `"- Vase\n2. #home decor\nvase"` gives `["Vase", "home decor"]`.
**i18n:** `ai:tags.suggest` "Suggest tags" · `ai:tags.title` "Suggested tags" · `ai:tags.add` "Add {{name}}" · `ai:tags.dismiss` "Dismiss {{name}}" · `ai:tags.none` "No new tags to suggest."
**Tests:** `apps/web/src/lib/ai.test.ts`: `aiLines` with the example, an empty text and a long line · e2e `e2e/ai-project.e2e.ts`: suggest, add an existing and a new tag, dismiss one, save
**Docs:** `wiki/Projects.md` (the Tags row of Details) · `wiki/AI-Settings.md` (where AI shows) · screenshots: no
**Checks:** `pnpm check:changed --step 5 --e2e e2e/ai-project.e2e.ts`
**Done when:** suggestions are added one by one and saved with the page; printers, prints and spools have no such button
**Commit:** `feat(projects): suggest tags with AI`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing

### Step 4b - The AI buttons of the project form, "AI Info" and "AI Tags": real buttons of the design system
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/components/Button.tsx` · `apps/web/src/components/Menu.tsx` · `apps/web/src/components/AiMenu.tsx` · `apps/web/src/components/TagPicker.tsx` (its **Suggest tags** button) · `apps/web/src/pages/DesignPage.tsx` (the buttons section) · `docs/design/components.md` (Button)
**Copy from:** `Button.tsx`, its classes (the look) · `docs/design/components.md`, the Button section (the form of a section)
**Scope:** Both AI buttons of the page get the same look (a secondary button with the `Sparkles` icon) and a name that says what they are for: **AI** becomes **AI Info**, **Suggest tags** becomes **AI Tags**. Today the **AI** button is plain text with no border, because `Menu` leaves the look of a text trigger to each page (`triggerClass="px-3"`). `Menu` gets the look itself, so a page can't get it wrong.
1. `Button.tsx`: move the class string into an exported `buttonClass(variant: keyof typeof variants = "secondary", className?: string)`; `Button` uses it. Its output stays exactly the same.
2. `Menu.tsx`: a new optional prop `text?: ReactNode`, for a menu opened by a button with a text. With it, the `summary` gets `buttonClass("secondary")` plus `cursor-pointer list-none [&::-webkit-details-marker]:hidden`, and holds the text and a `ChevronDown` (`size-4`, `aria-hidden`). It takes neither the base classes of the other triggers (`flex` and `inline-flex` must not stack) nor `triggerClass`. The button is as wide as its content, and the panel opens under its left edge as for `trigger`. Without `text`, nothing changes.
3. `AiMenu.tsx`: a new required prop `label: string` (translated, from the page, because each place has its own name): `<Menu label={label} text={<><Sparkles className="size-4" aria-hidden />{label}</>}>`, without `trigger` and `triggerClass`. `DescriptionEditor.tsx` passes `t("ai:buttons.info")`.
4. `TagPicker.tsx`: the button stays a secondary `Button` (one action, so no menu and no chevron) and reads `<Sparkles className="size-4" aria-hidden />` plus `t("ai:buttons.tags")`; while `busy` the icon is left out, because the button shows its spinner there. What it does doesn't change here; Step 4e shows its prompt first.
5. `DesignPage.tsx`: in the buttons section, a `Menu` with `text` and two items, beside the buttons.
**i18n:** `ai:buttons.info` "AI Info" · `ai:buttons.tags` "AI Tags" · `ai:menu` and `ai:tags.suggest` go · the right **Use AI** (`users:rights.aiUse`) keeps its name · `design:menu.open` "Open a menu" · `design:menu.first` "First action" · `design:menu.second` "Second action"
**Tests:** `apps/web/src/components/primitives.test.tsx`: `Button`'s class is the same as before; `Menu` with `text` has the classes of a secondary `Button`, and opens · e2e `e2e/ai-project.e2e.ts`: `getByLabel("AI", …)` becomes `getByLabel("AI Info", …)` and the button "Suggest tags" becomes "AI Tags"; new test at 1280 and 390 px: both buttons' `height`, `borderTopWidth`, `borderTopColor`, `borderRadius` and `backgroundColor` (`getComputedStyle`) are the same as those of the **Add tag** button of the same page, both have the icon, and neither is wider than its content
**Docs:** `docs/design/components.md`: a new section **Menu** (a text trigger is always `text`, which draws a secondary button with a chevron; the "⋯" is the default; items are ghost `Button`s with `justify-start`) · `docs/design/patterns.md`: "Menus" (several actions on one thing: one `Menu` with `text`, never a text without a border) · `docs/dev/builder.md`, "Where to copy from": a row "A button that opens a menu" → `AiMenu.tsx` · `docs/design/patterns.md`: "AI actions" (an AI button has the `Sparkles` icon and is named "AI" plus what it is for: a `Menu` with `text` for several actions, a secondary `Button` for one) · `wiki/Projects.md` ("Project info": **AI Info**; the Tags row: **AI Tags**), `wiki/AI-Settings.md` "Where AI shows" (both) and R18 in `plans/real-world-tests.md` (**AI Info**) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 4b --e2e e2e/ai-project.e2e.ts`
**Done when:** the buttons read **AI Info** and **AI Tags**, both with the icon and with the border, height, color and corners of every other secondary button, in light and dark, at 1280 and 390 px; the other menus look as before
**Commit:** `fix(ai): "AI Info" and "AI Tags" are buttons of the design system`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · design.json indent and biome import order/format

### Step 4c - The design system can't be missed: every component documented, checked and looked at
**Status:** verified
**Local builder:** none (writes the rules the builders and verifiers follow) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 4b
**Read first:** `docs/design/README.md` · `docs/design/components.md` · `scripts/design-check.mjs` and its test · `.claude/skills/plan-step/SKILL.md`, `.claude/skills/build-step/SKILL.md`, `.claude/skills/verify-step/SKILL.md` · `docs/dev/builder.md` · CLAUDE.md "Golden rules"
**Copy from:** `scripts/design-check.mjs`, the `button` rule (a rule with a hint) · `docs/design/components.md`, the IconButton section (a short section)
**Scope:** How the plain "AI" text got through: Step 4 said "an AI button" and named no component for it; `Menu` was in no design doc; `pnpm design:check` knows no such rule; and nobody looked at the page. Each gap gets closed. It changes nothing in the app's look.
1. `design-check.mjs`, rule `menu-trigger`: `triggerClass=` outside `Menu.tsx` fails, with the hint "use Menu's `text`". The places that need their own look keep it with a `design-ok: <reason>` comment on the line above: the four in `richText/Toolbar.tsx`, `SectionList.tsx` and `AppShell.tsx`.
2. `design-check.mjs`, rule `undocumented`: every file in `apps/web/src/components/*.tsx` (tests aside) must be named in a file of `docs/design/`, as a whole word. A new component without its section fails the check.
3. `docs/design/components.md`: a short section (what it is for, when to use it, its source) for each component that has none today. With several of one kind, one section for the group ("Dates and times": `DateInput`, `TimeInput`, `DateTimeInput`, `DateRangePicker`). Start from the failures of rule 2 (about 35). The tags' section describes them as they are; Steps 5e and 5f update it.
4. CLAUDE.md, the design system rule, gets: every control on a screen is a component of `docs/design/components.md` with one of its variants; anything clickable with a text is a `Button`, a `Menu` with `text`, or a link; a new or changed component gets its section in the same commit. Same line in `docs/design/README.md` under "Principles" 2.
5. The three skills. **plan-step**, section 4: the Scope names the component and its variant for every new control ("a secondary `Button`", "`Menu` with `text`"), never only "a button". **build-step**, between Build and Check: open each changed screen at 1280 and 390 px, in light and dark, with Playwright screenshots saved outside the repo, look at them, and compare every new control with the same kind of control on that page. **verify-step**, section 2: the same look at the screens, by the verifier, with "a control that doesn't match the design system" as a reason to fix or send back, and what was looked at in the Verify log; its line "lists are `DataTable` with filters in the headers" is out of date (they are in the **Filters & Order** card): correct it. `docs/dev/workflow.md` says both stages look at the screens.
6. `docs/dev/builder.md`, "Mistakes seen": a text trigger of a `Menu` styled by hand looked like plain text → `Menu`'s `text`, and look at the page next to its other buttons.
**i18n:** none
**Tests:** `scripts/design-check.test.mjs`: `triggerClass=` fails in a page and in a component, passes in `Menu.tsx` and with `design-ok`; a component named in no design doc fails, one named in a doc passes, a name inside a longer word (`Menu` in `AiMenu`) doesn't count
**Docs:** the ones above · wiki: no change (nothing a user sees) · screenshots: no
**Checks:** `pnpm check:changed --step 4c`, then `pnpm design:check`
**Done when:** `pnpm design:check` passes, and fails when a component's section is taken out or a page passes `triggerClass`; every component has a section; the three skills and CLAUDE.md say the same
**Commit:** `docs(design): every component documented, checked and looked at`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · components.md: Tags section said the color goes through `ColorChip` (it is an inline style), Menu section names the `menu-trigger` rule, a missing blank line; no screen changed, so none looked at; probed a new undocumented component and a page `triggerClass`: both fail

### Step 4d - AI runs take the prompt the person edited (API)
**Status:** verified
**Local builder:** none (decides what leaves the app) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** ADR-0031 · `packages/core/src/schemas/ai.ts` (`aiRunSchema`, `aiPreviewSchema`) · `apps/server/src/routes/ai.ts` (`build`, `/preview`, `/run`) · `apps/server/src/ai.test.ts` (the tasks) · `packages/adapters/ai/src/index.ts` (where `system` goes)
**Copy from:** `aiRunSchema`'s `superRefine` (a check two schemas share)
**Scope:** The user wants to see and change everything that is sent, for every task. The app still writes the first version from its fixed list of facts; what the person makes of it is theirs.
1. `schemas/ai.ts`: `aiPromptSchema` = `{ system: string (max 10 000, may be empty), user: string (max 200 000, not blank) }`. The fields of today's `aiRunSchema` become a base object, with its check in one function: `aiPreviewRequestSchema` is the base, and `aiRunSchema` is the base plus an optional `prompt: aiPromptSchema`. Correct the comment "There is no free prompt".
2. `/preview` takes `aiPreviewRequestSchema` and answers as today.
3. `/run` with a `prompt` sends exactly that `system` and `user`, not trimmed or completed; without one, the generated prompt, as today. All checks stay the same and come first, also with a `prompt`: `ai.use`, AI on, the connection, the project the caller sees (404), one run at a time, 200 KB of answer.
4. The adapter leaves an empty `system` out of the request, in both protocols.
**i18n:** none (Step 4e)
**Tests:** `apps/server/src/ai.test.ts`: the model server receives the edited `system` and `user` to the letter; a hidden project is 404 and AI off is 409, also with a `prompt`; a blank or too long `user` is 400; without `prompt`, the existing "preview is what is sent" and leak tests still pass; no log line holds the prompt · the adapter's tests: an empty `system` isn't in the body, for both protocols
**Docs:** ADR-0031 (amended by Step 4d: "never a free prompt" becomes: the app writes each prompt from the task's facts, and whoever runs it may change it before it goes; "A free chat" stays rejected: one question, one answer, no tools, no history) · `docs/architecture.md` "AI tasks" · wiki: Step 4e · screenshots: no
**Checks:** `pnpm check:changed --step 4d`
**Done when:** a run sends the edited prompt exactly, and the app itself still puts in only the allowed facts
**Commit:** `feat(ai): a run takes the prompt the person edited`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing; no screen changed, so none looked at; checked that a prompt passes through `build` (every check) and zod strips extra keys before it reaches the adapter

### Step 4e - See and change the prompt before it is sent, for every AI task
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 4b, 4c and 4d
**Read first:** `apps/web/src/components/AiDraftDialog.tsx` · `apps/web/src/components/TagPicker.tsx` (`suggest`) · `apps/web/src/components/FormDialog.tsx` · `apps/web/src/components/Collapsible.tsx` · `apps/web/src/lib/ai.ts` (`runAi`) · `e2e/ai-project.e2e.ts`
**Copy from:** `AiMenu.tsx`, its translate `FormDialog` (a dialog inside the page's form) · `AiDraftDialog.tsx` (the preview call, the `ERRORS` texts, the line with the connection)
**Scope:** Pressing **Write a README**, **Improve**, **Shorten**, **Translate…** (in **AI Info**) or **AI Tags** opens a window with the prompt already written. Nothing goes to the model until **Send**.
1. New `apps/web/src/components/AiPromptDialog.tsx`, props `open`, `title`, `request: AiRun | null`, `initial?: AiPrompt` (an edited prompt to go on with), `onSend({ prompt, connection })`, `onClose`. It is a `FormDialog` (`wide`, `submitLabel` "Send") that calls `POST /api/ai/preview` when it opens and shows: the connection's name and **On your network** or **In the cloud**; `FormField` **Prompt** with a `Textarea` (`size="editor"`) holding `user`; a closed `Collapsible` **Rules for the AI** with a `Textarea` (`size="xl"`) holding `system`; and a ghost `Button` **Reset** while either differs from the preview. Send is disabled while the preview loads, after it fails (its message shows as the dialog's `error`) and while the prompt is blank. Move `ERRORS` into `lib/ai.ts`, so both dialogs use it.
2. `AiDraftDialog.tsx`: while nothing was sent it shows `AiPromptDialog`; **Send** starts the run and shows today's window with the answer. The run's request is `{ ...request, prompt, connectionId: connection.id }`: the connection the person saw is the one that gets it, also when the default changes meanwhile. The **What is sent** fold goes. **Try again** sends the same prompt again; a new **Edit prompt** button goes back with the edited prompt kept (`initial`). A new `request` starts from the beginning. The row of buttons gets `flex-wrap`.
3. `TagPicker.tsx`: **AI Tags** opens `AiPromptDialog` (title **Suggest tags**, what the task does, as the others); **Send** closes it and starts today's `suggest` with the prompt and the connection. The rest stays.
4. `DescriptionEditor.tsx` and `AiMenu.tsx` don't change: Translate still asks for the language first, and then shows the prompt.
**i18n:** `ai:tasks.projectTags` "Suggest tags" · `ai:prompt.text` "Prompt" · `ai:prompt.textHint` "This is what the AI gets. Change anything you want before you send it." · `ai:prompt.rules` "Rules for the AI" · `ai:prompt.rulesHint` "Sent together with the prompt. You can change them too." · `ai:prompt.send` "Send" · `ai:prompt.reset` "Reset" · `ai:draft.editPrompt` "Edit prompt" · `ai:draft.sent` goes
**Tests:** e2e `e2e/ai-project.e2e.ts` (the stub model server also keeps the bodies it receives): for each of the four tasks and **AI Tags**, the window shows the prompt and the server has received nothing yet; an edited prompt and an edited rule arrive to the letter; Reset brings the first text back; Cancel sends nothing; **Edit prompt** after an answer keeps the edit; the existing tests press **Send** first; at 390 px neither window scrolls sideways
**Docs:** `docs/design/components.md`: `AiPromptDialog` (every AI action goes through it) and `AiDraftDialog` · `docs/design/patterns.md`: "AI actions" (added to Step 4b's: the button → the prompt → **Send** → the answer; never a call without the prompt shown first) · `wiki/Projects.md` ("Project info", the Tags row) · `wiki/AI-Settings.md`: "Where AI shows", "What is sent" and "What leaves your network" (the lists say what the app writes into the prompt; you can add to it or take from it, and what you type is sent; "There is no free chat: nobody can type a question of their own" is no longer true) · R18 in `plans/real-world-tests.md` (press Send, change a prompt) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 4e --e2e e2e/ai-project.e2e.ts`
**Done when:** every AI action shows its whole prompt first, editable, and sends it only on **Send**; the model gets exactly what was on the screen; the page's Save still saves the result
**Commit:** `feat(ai): see and change the prompt before it is sent`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff, checks and e2e 15/15 reviewed; screens not opened by hand, only the 390 px e2e)

### Step 5e - A tag is a pill in its own color, without the bullet
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 4c
**Read first:** `apps/web/src/components/TagList.tsx` · `packages/core/src/services/accent.ts` (`luminance`, `contrast`) and its test
**Copy from:** `accent.ts`, `readableAccent` (a pure color function with tests)
**Scope:**
1. `accent.ts`: `textOn(hex: string): "#ffffff" | "#000000"`, the one with the higher contrast on `hex` (white when equal). One of the two always reaches 4.5:1. Examples: `#3b82f6` → black (5.71 against 3.68) · `#ef4444` → black (5.58) · `#facc15` → black (13.71) · `#1f2937` → white (14.68) · `#7c3aed` → white (5.70) · `#757575` → white (4.61 against 4.56) · `#ffffff` → black.
2. `TagList.tsx`: `tagColors(hex)` = `{ backgroundColor: hex, color: textOn(hex) }` as an inline `style`. `TagChip` uses it and loses the bullet and its `gap`; it keeps `rounded-full border border-border px-2 py-0.5 text-xs` (the border shows a white tag on a white card), and gets `max-w-full whitespace-nowrap` with the name in an inner `<span className="truncate">`.
3. `TagPicker.tsx` stays as it is: Step 5i replaces its list of tags with pills like these.
4. `DesignPage.tsx`: in the badges section, a `TagChip` in a light, a middle and a dark color.
**i18n:** `design:tags.light` "Light" · `design:tags.middle` "Middle" · `design:tags.dark` "Dark"
**Tests:** `accent.test.ts`: the examples, and at least 4.5:1 for every color of a grid (each channel 0, 51, … 255) · new `apps/web/src/components/TagList.test.tsx`: the pill has the tag's background and the text color, and holds nothing but the name · e2e `e2e/tags-setting.e2e.ts`: the projects list shows the pill in its color
**Docs:** `docs/design/components.md`, the tags' section (the color fills the pill, text from `textOn`, never a bullet; the one place besides `ColorChip` where a color comes from data) and the same in `docs/design/README.md` where it says a color in lists is a `ColorChip` · CLAUDE.md, the `DataTable` rule ("a color in a card is a `ColorChip`": and a tag its own pill) · `wiki/Projects.md`, only where it describes how a tag looks in lists and on the project page · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5e --e2e e2e/tags-setting.e2e.ts`
**Done when:** every tag in lists and on item pages is a filled pill without a bullet, readable in light and dark (the forms: Step 5i)
**Commit:** `feat(tags): the tag's color fills its pill`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · TagChip root got `inline-flex` so the inner name truncates; no screenshots taken by the verifier (builder looked at them)

### Step 5f - Tags never make a list break into several lines: "tag1 +2", the others on hover or press
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 5e
**Read first:** ADR-0028 (Cards, and which layout; Measuring) · `apps/web/src/lib/cardLayout.ts` (`measure`) and its test · `apps/web/src/components/DataTable.tsx` (`gridStyle`, the `td`) · `apps/web/src/lib/tags.ts` (`useTagColumn`, used by all five lists with tags) · `apps/web/src/components/TagList.tsx` (after Step 5e)
**Copy from:** `apps/web/src/components/ColorChip.tsx` (the card on hover, focus and click: `popover="manual"`, `placePopover`, closed by Escape and scrolling)
**Scope:** In a one-line list the Tags column asks for no width of its own, only its header's. Then it gets the free space first, up to what the longest row of tags needs, and each cell shows as many tags as fit. In a list with several lines all tags show, as today.
1. New `apps/web/src/lib/fitTags.ts`, pure: `fitTags(widths: number[], room: number): number` = how many tags show. Gap 4 px, "+x" 32 px wide. For widths 60, 50, 40: room 158 → 3 (all: 60+4+50+4+40) · 157 → 2 and "+1" (60+4+50+4+32 = 150) · 149 → 1 and "+2" (60+4+32 = 96) · 95 → 1 and "+2", the first tag cut with "…" · 75 → 0, only "+3" (under 76 px = 40+4+32 not even a cut tag fits). One tag alone: it shows whole, or cut from 40 px on; under 40 → 0, "+1". Room 0 (a closed section, a test without layout) → all.
2. `TagList.tsx`, new `TagCell({ tags })`: `null` without tags (the list then draws its dash), else a root `<span data-fit>` with `relative inline-flex items-center gap-1 line:w-0 line:min-w-full several:flex-wrap` and **every** tag as a direct child `TagChip` with `data-chip`. Tags from number `k` on get `line:invisible line:absolute`; with `k` = 1 the first one may shrink (`min-w-0`), else `shrink-0`. `k` comes from `fitTags`, with a tag's full width = `chip.offsetWidth - inner.offsetWidth + inner.scrollWidth` (`inner` = the truncated name) and the root's `clientWidth`, in a `useLayoutEffect` and again from a `ResizeObserver` on the root.
3. `TagCell`, while `k` is less than all: a `<button type="button">` with "+x" (`w-8 shrink-0 text-xs several:hidden`, a pill with `border border-border`), whose `after:absolute after:inset-0` covers the root, so hovering or pressing the visible tag is hovering or pressing the button. Hover, focus and click open the card with the tags that don't show, as `TagChip`s in `flex flex-wrap gap-1 max-w-64`; it closes as `ColorChip`'s does. The button's `aria-label` names all tags (`Intl.ListFormat` in the app's language).
4. `DataTable.tsx`: `Column` gets `fit?: boolean` ("asks for no width; gets the free space first, up to its content"); its track is `minmax(max-content, var(--fit, 0px))`. `useTagColumn` sets it, and its cell is `TagCell`.
5. `cardLayout.ts`, `measure`: while it draws `line` it sets `--fit` to `0px` on the table, so `lineWidth` counts the tags column at its header's width, and puts it back with `width`. In the same moment it reads the widest `[data-fit]` content (the sum of the chips' full widths and gaps) plus the cell's 24 px padding. The hook returns it as `fit`, and `gridStyle` sets `--fit` to it. `nextLayout` and `need` don't change.
6. `TagList` stays for item pages: all tags, wrapping.
**i18n:** `tags:all` "Tags: {{names}}" · `tags:more` "+{{count, number}}"
**Tests:** `apps/web/src/lib/fitTags.test.ts`: every example above, no tags, 50 tags · `cardLayout.test.ts` stays green · new e2e `e2e/tags-lists.e2e.ts`, one `test()` per list (Projects, Prints, Spools, Printers, Accessories), with one row of 8 tags and one of a single tag: at 1024, 1280 and 1440 px the list's `data-layout` is the same as with the same rows without tags; when it is `line`, every row is as high as a row without tags and nothing scrolls sideways; "+x" counts what is hidden; hovering the first tag and clicking it each show the others, Escape closes; at 390 px all 8 tags show and there is no "+x"; on Projects with short names at 1440 px and two short tags, both show whole · `e2e/list-cards.e2e.ts`, `seedLong`: the project, the printer, the spool and the print get 6 tags, one with a long name
**Docs:** ADR-0028 (amended by Step 5f: a `fit` column, how it is measured) · `docs/design/components.md` (DataTable: `fit`; the tags' section: `TagCell`) · CLAUDE.md, the `DataTable` rule (a tags column never breaks the line) · `wiki/Projects.md`, `wiki/Prints.md`, `wiki/Filament.md`, `wiki/Printers.md` (the Tags row of each list: **+2** stands for the tags that don't fit; point at the tag or press it to see them) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5f --e2e e2e/tags-lists.e2e.ts e2e/tags-setting.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** no list turns into several lines because of its tags; what fits is shown, the rest is behind "+x" on hover, focus and press; a list in several lines shows every tag
**Commit:** `feat(lists): tags never break a one-line list`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `fitTags`: a lone tag is cut down to 40 px (it needs no "+x"), not 76; its test follows the step. Looked at Projects and Printers at 1280 and 390 px, light and dark, and the "+x" card

### Step 5g - Tags: where each one can be used, the right to manage them, and tags for quotes, orders and users (database and API)
**Status:** verified
**Local builder:** none (a migration of existing data, and rights) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `apps/server/src/routes/tags.ts` · `apps/server/src/lib/auth.ts` (`TAG_MODULE`, `TAGGED`, `RULES`) · `packages/core/src/schemas/tags.ts`, `entities.ts` (`tagSchema`), `enums.ts` (`TAGGABLE_TYPES`) and `roles.ts` · `packages/db/src/schema.ts` (`tags`, `taggings`) · `packages/db/migrations/0041_accessory_photos_tags.sql`, `0155_print_unknown.sql` and `0184_organic_archangel.sql` · `apps/server/src/lib/dependents.ts` (`ITEMS`) · ADR-0016
**Copy from:** `0041` (rebuilding `taggings` around its trigger) · `0155` (the trigger as it is today) · `0184` (a new right for the roles) · `routes/users.ts`, `deliveryOf` (403 `admin_only`)
**Scope:**
1. `TAGGABLE_TYPES` gets `quote`, `order` and `user`, at the end. `tags` gets `entityTypes` (JSON list, not null, default all eight types); `tagSchema` and `tagInputSchema` get it (at least one, no repeats; on POST it may be left out = all). One migration: rebuild `taggings` for its CHECK, keeping every row, its index and the `prints_taggings_cleanup` trigger; add the column; then set each tag **in use** to the types it is used on. Example: a tag on 2 projects and 1 print → `["project","print"]`; a tag on nothing → all eight.
2. New right `tags.manage` ("Manage tags"), in the Admin role only (migration as `0184`; `roles.ts`; `RightsEditor.tsx`, admin group, after `settings.server`). It is needed for `PATCH` and `DELETE /api/tags/:id` and for the new `GET /api/tags/usage`. `POST /api/tags` stays with anyone who can write something.
3. `GET /api/tags/usage`: `[{ tagId, entityType, count }]`, one row per tag and type in use, archived items and hidden projects counted (a number, no names).
4. `PATCH /api/tags/:id` that takes away a type the tag is used on: 409 `tag_in_use` with `details` = the counts of those types, and nothing changes; with `?detach=true` it saves and removes those taggings, in one transaction. `DELETE` stays: the taggings go with it.
5. `PUT /api/tags/taggings/:type/:id`: a tag not allowed for this type gets the type added, in the same transaction (this needs no `tags.manage`). Rights: `quote` and `order` need `costs` write, `user` needs `users.manage`, and an Admin-role user's tags only an admin changes (403 `admin_only`).
6. Reading: `GET /api/tags/taggings` answers an empty list for `quote` and `order` without `costs` read, and for `user` without `users.manage`. `GET /api/tags` leaves out a tag whose **every** type is one of those the caller can't read. No-users mode reads everything.
7. Deleting a quote, an order (`ITEMS` gets their `tag`) or a user (`routes/users.ts`, in its transaction) removes its taggings. `lib/ai/facts.ts`, `tagNames`: only tags allowed for projects, so a tag for users or quotes never goes to a model.
**i18n:** `users:rights.tags` "Manage tags" · `users:rights.tagsHint` "The Tags tab in Settings: change and delete tags for everyone, and say where each one can be used. Adding tags to an item only needs the right to edit that item."
**Tests:** `packages/db/src/schema.test.ts`, with `migrateAcross(184, …)`: both examples of Scope 1, a tagging of each of the five old types kept, the trigger still cleans up after a deleted print, `quote`, `order` and `user` accepted, another word refused, the Admin role has the right and the others don't · `tags.test.ts`: Scope 3 to 6, one test each; the old data read through the API · `auth.test.ts`: the rights table; an editor gets 403 on PATCH, DELETE and usage, and still creates a tag and tags a print · `deletes.test.ts`: quote, order and user · `ai.test.ts`: a tag only for users isn't in the prompt of `projectTags`
**Docs:** ADR-0016 (the right's row, amended by Step 5g) · ADR-0031 (which tag names are sent) · `docs/architecture.md` (a short "Tags" part: the types, who reads and changes what, `tag_in_use`) · `wiki/Roles.md` (**Manage tags**) · `wiki/AI-Settings.md` (what is sent: the tags that can be used in projects) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5g --e2e e2e/tags-setting.e2e.ts e2e/roles.e2e.ts`
**Done when:** every existing tag and tagging survives the upgrade; each tag knows where it can be used; only **Manage tags** changes or deletes a tag; quotes, orders and users can have tags through the API, read only by who may read those items
**Commit:** `feat(tags): where a tag can be used, the right to manage tags, and tags for quotes, orders and users`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (looked at the role page, Manage tags row, at 1280 light and 390 dark)

### Step 5h - Settings → Tags: every tag, where it can be used, how much it is used, and deleting it for good
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 4c, 5f and 5g
**Read first:** `apps/web/src/pages/settings/AiPage.tsx` · `apps/web/src/pages/hub/HubPage.tsx` (`DeviceBar`, `select`) · `apps/web/src/pages/settings/SettingsShell.tsx` (`useSettingsTabs`) · `apps/web/src/components/DataTable.tsx` (`Column`, `viewOf`) · `apps/web/src/lib/tags.ts`
**Copy from:** `AiPage.tsx` (a settings list with an add and edit `FormDialog` and a `ConfirmDialog`) · `HubPage.tsx`, `DeviceBar` (ticked rows, one DELETE each, what failed stays ticked) · `CatalogForms.tsx`, the `colorHex` field (a color in a form)
**Scope:**
1. New `apps/web/src/pages/settings/TagsPage.tsx` at `/settings/tags`: a primary `Button` **Add tag** and a client-mode `DataTable`. Columns: **Tag** (the title: a `TagChip`; sort and search by name) · **Used in** (the types as a list, **Everywhere** for all eight; a filter with the eight types) · **Items** (numeric, the sum of `GET /api/tags/usage`; sort, and a filter, so 0 to 0 finds the unused ones) · actions (`rowActions: "corner"`: ghost `Button`s with `Pencil` and `Trash2`).
2. `DataTable.tsx`: a column's `filterValue` may return a list of strings, and a row matches when **any** of them is picked (with `~text`, when any of their labels holds the text). A tag for projects and prints shows for the filter "Prints" and for "Prints, Spools".
3. Add and edit: a `FormDialog` with **Name**, **Color** (`FormField`s) and a `fieldset` **Where it can be used** with eight checkboxes. A new tag starts with none ticked, and Save is disabled until one is. Unticking a type the tag is used on shows a `Notice` (`tone="warn"`): "Saving also takes this tag off 3 prints and 1 spool.", and Save then sends `?detach=true`. 409 `duplicate_tag` shows under Name; 409 `tag_in_use` (used meanwhile) loads the usage again, so the notice appears.
4. Deleting: a `ConfirmDialog` (`destructive`) that says "Used by 12 projects and 3 prints. The tag is removed from all of them." or "No item uses it.". Several: tick rows (`select`, open to who sees the page), `SelectionBar` with a danger `Button` **Delete**, the same dialog with the sums, then `SelectionResult`.
5. `SettingsShell.tsx`: the tab **Tags** after **Hub**, only with `tags.manage` and while **Tags** is on, like the hub line; off, the address lands on General. The route in `router.tsx` (`settingsTab("tags", …, on("tags.manage"))`), and `wikiRoutes.ts`: a page `Tags` under Administration and `/settings/tags` → its section `manage-tags`.
6. `lib/tags.ts`: `TAG_TYPES` (each type with its `types` and `count` key), `useTagUsage`, `useSaveTag`, `useDeleteTag` (they refresh `["tags"]`) and `useTagsFor(type)` = the tags allowed for a type. `useTagColumn`'s filter and the **Tag** filter of `StatsPage.tsx` (type `print`) list only those.
**i18n:** `settings:tabs.tags` "Tags" · `tags:manage.add` "Add tag" · `tags:manage.edit` "Edit tag" · `tags:manage.name` "Name" · `tags:manage.color` "Color" · `tags:manage.usedIn` "Used in" · `tags:manage.everywhere` "Everywhere" · `tags:manage.items` "Items" · `tags:manage.where` "Where it can be used" · `tags:manage.detach` "Saving also takes this tag off {{items}}." · `tags:manage.deleteTitle` "Delete {{name}}?" · `tags:manage.deleteMany_one` "Delete {{count}} tag?" / `_other` "Delete {{count}} tags?" · `tags:manage.deleteUsed` "Used by {{items}}. The tag is removed from all of them." · `tags:manage.deleteUnused` "No item uses it." · `tags:manage.taken` "A tag with this name exists already." · `tags:types.*` "Projects", "Prints", "Spools", "Printers", "Accessories", "Quotes", "Orders", "Users" · `tags:count.<type>_one` / `_other` "{{count}} project" / "{{count}} projects", and so on for the eight · the row buttons' names ("Edit {{name}}", "Delete {{name}}"), the empty list and the bulk result as in `hub:devices.bulk`
**Tests:** `DataTable.test.ts`: `viewOf` with a list `filterValue` (one match of two, none, `~text`), a single value as before · new e2e `e2e/tags-manage.e2e.ts`: add, with Save disabled until a place is ticked; rename and recolor, and a project's list shows it; untick **Prints** on a tag two prints have → the notice says "2 prints", after Save they lost it and its project kept it; delete one with the count in the dialog; tick three and delete; the filter **Used in**; the tab is gone while **Tags** is off and without the right · `e2e/settings-tabs.e2e.ts`: `ALL_TABS` · `e2e/list-cards.e2e.ts`: `/settings/tags` in `LIST_ROUTES`, one tag with a long name and all types but one
**Docs:** new `wiki/Tags.md` (what tags are for, adding one to an item, `## Manage tags` with each column, field and what deleting does; a quote whose project loses a tag, or has one renamed, shows as outdated), with its line in `wiki/_Sidebar.md` · `wiki/Settings-General.md` (the tab, and the **Tags** row: Off also hides the tab) · `wiki/Stats.md` (**Tag** lists the tags for prints) · `docs/design/components.md` (`DataTable`: a filter over several values) · README's feature list · screenshots: Step 13 (`wiki-tags`)
**Checks:** `pnpm check:changed --step 5h --e2e e2e/tags-manage.e2e.ts e2e/settings-tabs.e2e.ts e2e/list-cards.e2e.ts`, then `pnpm wiki:check`
**Done when:** a tag can be added, renamed, recolored, limited to some kinds of items and deleted for good, one or several at a time, and the page says first how many items lose it
**Commit:** `feat(tags): manage all tags in Settings`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff and checks reviewed; screens not re-shot, the builder's 1280/390 light/dark list shots and the e2e layout specs stand)

### Step 5i - Edit pages show only the item's own tags, with one searchable field to add or create a tag
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 4e, 5e and 5h
**Read first:** `apps/web/src/components/TagPicker.tsx` · `apps/web/src/components/TagList.tsx` (`TagChip`, `tagColors`, after Step 5f) · `apps/web/src/components/Combobox.tsx` (`free`) · `apps/web/src/lib/tags.ts` (`useTagsFor`, after Step 5h) · `docs/design/components.md`, the tags' section
**Copy from:** `OrderFormPage.tsx`, the Projects field (picked items as pills with an **x**, a `Combobox` below) · the quote page's Project field (label, `Combobox` and Add in a `flex gap-2` row)
**Scope:** 100 tags in the app no longer make an edit page longer: the tags that aren't on the item are only in the field's list.
1. `TagChip` gets `onRemove?: () => void`: a `<button type="button">` after the name with `X` (`size-3`), `size-6` with `rounded-full` and `hover:bg-current/20`, named `common:picker.remove`. Without it the pill is as before.
2. `Combobox.tsx`: `freeLabel?: (name: string) => string`, only with `free`: the typed name is then listed **last**, under that text, so Enter takes the first match. The value and the text left in the field are still the plain name. Without it nothing changes.
3. `TagPicker` gets `type: TaggableType` (each form passes its own). From top to bottom: the item's tags as `TagChip`s with `onRemove` (nothing when it has none), then one row with the `Combobox` (`free`, value held in the picker), the color input and a secondary `Button`. The list holds `useTagsFor(type)` without the ones already on the item, each with its `color`. The big list of tag buttons goes.
4. What the row does, by what the field holds: **an existing tag** → the button says **Add**, the color input is disabled and shows the tag's color. **A name nobody uses** → the list offers `Create "name"`, the button says **Create**, the color can be picked; pressing it makes the tag for this kind of item only (`entityTypes: [type]`) and puts it on the item. **The name of a tag not allowed here** → the list offers `Use "name" here too`, the button says **Add** (the server allows it for this kind on Save, Step 5g). After each, the field is empty again. Enter in the closed field presses the button and never submits the form. Names compare in any case. At 50 tags the row is disabled.
5. A create that answers 409 `duplicate_tag` (a tag this person can't see) says so under the row.
6. **AI Tags** keeps its button and prompt (Step 4e). Its names appear right under the row as pills with Add and Dismiss; one that exists already shows in its color. Add does exactly what the field does.
**i18n:** `tags:picker.search` "Find or create a tag" · `tags:picker.add` becomes "Add" · `tags:picker.create` "Create" · `tags:picker.createNamed` "Create "{{name}}"" · `tags:picker.useHere` "Use "{{name}}" here too" · `tags:picker.taken` "This name belongs to a tag you can't see. Pick another name." · `tags:picker.empty` and `tags:picker.newName` go
**Tests:** `e2e/combobox.e2e.ts` stays green · new e2e `e2e/tags-edit.e2e.ts`: a project with 2 of 60 tags shows 2 pills; adding an existing one, creating one with a color (allowed only for projects afterwards) and removing one with **x**, then Save, and the API has exactly those; before Save nothing on the item changed; a tag only for prints isn't listed, typing its name offers `Use "name" here too`, and after Save it is allowed for both; Enter adds and doesn't save the form; leaving the field with a typed name creates nothing; one test each opens the print, spool, printer and accessory form and adds a tag; at 390 px nothing scrolls sideways · the specs that use the old picker (`grep -ln "New tag name\|Add tag" e2e/*.ts`, `tags-setting`, `ai-project`) follow the new one
**Docs:** `docs/design/components.md` (the tags' section: `TagPicker`, `onRemove`; `Combobox`: `freeLabel`) · `DesignPage.tsx`: a `TagChip` with **x** · `wiki/Tags.md` ("Add a tag to an item"; the **x** only takes it off this item, deleting it for good is in Settings; a new tag exists at once, and is on the item after Save) · the Tags row of the forms in `wiki/Projects.md`, `wiki/Prints.md`, `wiki/Filament.md`, `wiki/Printers.md` and `wiki/Accessories.md` · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5i --e2e e2e/tags-edit.e2e.ts e2e/tags-setting.e2e.ts e2e/ai-project.e2e.ts e2e/combobox.e2e.ts`
**Done when:** each edit page shows only its item's tags, however many exist; one field finds, adds or creates a tag; the **x** takes a tag off that item only; suggested tags go through the same path
**Commit:** `feat(tags): one searchable field to add a tag, and only the item's tags on its page`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff, checks and e2e incl. 390 px test reviewed; no separate screenshot pass)

### Step 5j - Tags on quotes and orders
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 5i
**Read first:** `apps/web/src/pages/quotes/QuotesTable.tsx` · `apps/web/src/pages/quotes/QuoteFormPage.tsx` (only `saveNew`, `content`, `dirty` and the form with Notes and the save buttons) · `apps/web/src/pages/orders/OrdersTable.tsx`, `OrderFormPage.tsx`, `OrderDetailPage.tsx` (the `Info` rows) · `apps/server/src/routes/costs.ts` (GET `/quotes`) · `apps/server/src/routes/orders.ts` (GET `/`)
**Copy from:** `apps/server/src/routes/prints.ts`, its list (`tagId: "tag"` in `withEntities`, `taggedWith`) · `PrintFormPage.tsx` (`useTagEditor`, `tags.persist` after the save, `TagPicker` above Notes, `tags.dirty` in the `SaveBar`)
**Scope:**
1. `quoteFilters` and `orderFilters` get `tagId: { kind: "entity" }`; both list routes resolve it and filter with `taggedWith`.
2. `QuotesTable` and `OrdersTable`: `...useTagColumn("quote")` / `("order")` before the date column. So the lists on a client's and a project's page have it too.
3. `OrderFormPage.tsx`: `TagPicker` (`fullRow`) above Notes, saved after the order and before leaving the page. `OrderDetailPage.tsx`: an `Info` **Tags** with `TagList` after Projects, only when the order has tags and tags are on.
4. `QuoteFormPage.tsx`: `TagPicker` above Notes, saved by **Save changes** and by **Save as new**. **Save as new** gives the new quote the tags on the screen even when nobody touched them: `useTagEditor`'s `persist(id, copy?)` also sends the saved ones with `copy`. A failure shows the form's `costs:saved.saveError`. Without `costs` write the page shows a `TagList` instead.
5. A quote's own tags are for finding it: they are not in the document, don't make it wait for a save (`dirty`), don't mark it outdated, and aren't copied to an order made from it. The project's tags in the document stay as they are.
**i18n:** none (`tags:column`, `tags:picker.*`)
**Tests:** `apps/server/src/orders.test.ts` and `costs.test.ts` (quotes): `?tagId=` with one id, two ids and a `~text`; tagging a quote leaves `outdated` empty · `entityFilter.test.ts`: the two new keys · e2e `e2e/tags-edit.e2e.ts`: a new order and an existing one get a tag; a quote gets a tag by **Save changes**, **Save as new** keeps it, and the document can still be opened after only a tag changed · `e2e/tags-lists.e2e.ts`: Quotes and Orders, as the other lists, and the filter · `e2e/list-cards.e2e.ts`, `seedLong`: 6 tags on the quote and on the order
**Docs:** `wiki/Quotes.md` and `wiki/Orders.md` (the Tags column and filter, the field; for quotes, that they aren't in the document) · `wiki/Tags.md` (the kinds of items) · README's quotes and orders lines · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5j --e2e e2e/tags-edit.e2e.ts e2e/tags-lists.e2e.ts e2e/quotes.e2e.ts e2e/orders.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** quotes and orders get tags on their pages and show and filter by them in every list, the ones on client and project pages included; no document and no "outdated" mark changes because of them
**Commit:** `feat(accounting): tags on quotes and orders`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing fixed; diff and checks reviewed, no screenshots taken (e2e covers 390 px overflow)

### Step 5k - Tags on users
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 5h and 5i
**Read first:** `apps/web/src/pages/settings/UsersSection.tsx` (the `DataTable`) · `apps/web/src/pages/settings/UserEditPage.tsx` (`UserForm`) · `apps/web/src/lib/tags.ts` (`useTagColumn`, `useTagEditor`)
**Copy from:** `PrintFormPage.tsx` (`useTagEditor`, `persist` after the save, `tags.dirty`)
**Scope:**
1. `useTagColumn`: also gives `filterValue: (row) => ` the row's tag ids, for lists in client mode (Step 5h lets it be a list). Lists in server mode don't read it.
2. `UsersSection.tsx`: `...useTagColumn<User>("user")` after **Role**.
3. `UserEditPage.tsx`: `TagPicker` (`type="user"`, `className="sm:col-span-2"`) as the last field of the first section. The form saves the user, then the tags, and only then says **Saved**; the `SaveBar`'s `dirty` includes `tags.dirty`; a failure of either shows in the bar. A locked user (an admin's account, seen by someone who isn't an admin) shows a `TagList` instead. You may change your own account's tags here: they give no rights.
4. The **Add user** dialog has no tags: add them on the user's page. **My account** doesn't show them: they are the managers' notes, and only who manages users reads them (Step 5g).
**i18n:** none (`tags:column`, `tags:picker.*`)
**Tests:** e2e `e2e/tags-edit.e2e.ts`: a user gets an existing and a new tag, Save says **Saved**, a reload shows both; the list shows them and the filter keeps only that user; a tag made there isn't listed on a project's form; an editor's `GET /api/tags` doesn't have it · `e2e/tags-lists.e2e.ts`: Users, as the other lists · `e2e/list-cards.e2e.ts`, `seedLongAdmin`: 6 tags on a user
**Docs:** `wiki/Users.md` (the Tags column and field, who sees them) · `wiki/Tags.md` (users, and that these tags are private to who manages users) · `wiki/Home.md` or README only where they list what can have tags · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5k --e2e e2e/tags-edit.e2e.ts e2e/tags-lists.e2e.ts e2e/users.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** a user's page adds, creates and removes tags; the users list shows them and filters by them; nobody without the **Users and roles** right reads them
**Commit:** `feat(users): tags on users`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff, checks and e2e 390 px no-sideways read; no new screenshots taken)

### Step 5b - Settings: the (i) of a switch lines up with its label
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 2
**Read first:** `apps/web/src/components/Switch.tsx` · `apps/web/src/components/HintIcon.tsx` · `apps/web/src/pages/settings/ServerSection.tsx` (`StartAtLogin`, `HubSwitch`, `AccountingSwitch`, `AccountsSwitch`) · `docs/design/hints.md`
**Copy from:** `apps/web/src/pages/settings/BrandingFields.tsx`, the `showName` switch (the centered row: `flex items-center gap-1.5`)
**Scope:** Measured at 1280 and 390 px in Settings → General: the (i) of **User accounts** and **Accounting** sits 6 px under the middle of its label, and **Start at login** has the same markup (`<Switch />{" "}<HintIcon />` in a plain `div`, so the icon lines up with the text's baseline and not with the 36 px switch). **Hub** is already in the middle (a centered row); it changes only to use the same code. The row moves into `Switch`, so no page can get it wrong again.
1. `Switch.tsx`: a new optional prop `hint?: ReactNode`. Without it, the output stays exactly as today. With it, return `<span className="inline-flex items-center gap-1.5">` holding today's `<label>` and then `<HintIcon text={hint} />`. The icon stays **outside** the `<label>` (a click on it must not turn the switch, nor its name join the label's). `className` stays on the `<label>`.
2. `ServerSection.tsx`: the four switches pass `hint={t(...)}` with the key they use today, and lose their `{" "}` and `<HintIcon>`. In `HubSwitch` the `<span className="inline-flex items-center gap-1.5">` goes too; the row with the GitHub link stays. In `AccountingSwitch` the fragment around the switch goes.
3. The same change for every other switch with an (i): `RoleEditPage.tsx` (`users:roles.fields.enabledHint`), `UserEditPage.tsx` (`users:edit.enabledHint`), `BrandingFields.tsx` (`settings:branding.showNameHint`, its `div` row goes), `documents/SectionSettings.tsx` (`hideWhenEmptyHint` and `place.hint`: today their icon is on a line of its own) and Step 2's `AiPage.tsx` (`ai:enabledHint`).
4. `apps/web/src/pages/hub/MachinePage.tsx`: the `hub:edit.autostart` switch passes `hint`; `Setting` gets an optional `hint?: string` that it hands to its `Switch`, and **Use as worker** passes `hint={canSlice ? undefined : t("hub:machine.cantSlice")}` in place of the `<HintIcon>` after it (`Setting` draws a `Switch` only with `edit`, so the icon still shows only to who manages).
5. Remove the `HintIcon` import where nothing else in the file uses it. Leave the checkboxes with an (i) (`LogSection.tsx`, `ConfigPages.tsx`, `ChangeProjectsRoot.tsx`): they are centered rows already. The `HintIcon` itself doesn't change.
**i18n:** none (every text exists)
**Tests:** `apps/web/src/components/primitives.test.tsx`: `Switch` without `hint` is a `<label>` alone; with `hint` the `[data-hint]` button is there and not inside the `<label>`, and a click on it doesn't call `onChange` · e2e `e2e/settings-tabs.e2e.ts`, a new test at 1280 and 390 px: as admin, with `page.route("**/api/server-config/autostart", …)` answering `{ supported: true, enabled: false }` (Start at login is hidden in a dev run), for **User accounts**, **Hub**, **Accounting** and **Start at login**: the middle (`y + height / 2` of `boundingBox()`) of the switch's `<label>` and of the `[data-hint]` button beside it differ by at most 1 px
**Docs:** `docs/design/hints.md` ("Components", the switch or checkbox line: a switch uses its `hint` prop, only a checkbox makes its own `flex items-center gap-1.5` row) · `docs/design/components.md` (Switch: the `hint` prop; HintIcon: `Switch` joins the list of components with a `hint` prop, on its own only next to a checkbox label) · wiki: no text changes · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5b --e2e e2e/settings-tabs.e2e.ts e2e/accounting-settings.e2e.ts e2e/hub.e2e.ts e2e/users.e2e.ts e2e/roles.e2e.ts e2e/document-templates.e2e.ts e2e/ai-settings.e2e.ts`
**Done when:** in Settings → General the (i) of the four switches is level with its label, at the same distance from it, at 1280 and 390 px; no `<Switch>` in `apps/web/src` has a `<HintIcon>` written after it; a tap on the (i) opens the hint and doesn't turn the switch
**Commit:** `fix(settings): line up the hint icon of a switch with its label`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing to fix; alignment measured by the new e2e at 1280 and 390 px (no extra screenshots)

### Step 5c - Add connection: "Load models" stays on one line
**Status:** verified
**Local builder:** Qwen · low · **Claude builder:** Haiku · Low · **Verifier:** Sonnet · Medium
**Needs:** Step 2
**Read first:** `apps/web/src/pages/settings/AiPage.tsx` (`ConnectionDialog`, its Key and Model fields) · `e2e/ai-settings.e2e.ts`
**Copy from:** `apps/web/src/components/PathPicker.tsx`, its button beside the field (`className="shrink-0"`)
**Scope:** The Model field is a `flex gap-2` row: the `Combobox` takes the full width and the button shrinks until its text breaks into two lines. The Key field's **Remove key** / **Keep key** button has the same fault.
1. `AiPage.tsx`, Model field: `className="shrink-0"` on the **Load models** `Button`. The Combobox gives up the space; nothing else in the row changes.
2. `AiPage.tsx`, Key field: the same `className="shrink-0"` on the **Remove key** / **Keep key** `Button`.
3. Don't change `Button.tsx`: a long button elsewhere may have to wrap on a phone.
**i18n:** none
**Tests:** e2e `e2e/ai-settings.e2e.ts`, a new test at 1280 and 390 px: open **Edit** on a connection seeded with a key (as the "saved key stays" test does), and for **Load models** and **Remove key** check that the text is one line: in `locator.evaluate`, `const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size` is 1; the dialog doesn't scroll sideways (`scrollWidth <= clientWidth`)
**Docs:** wiki: no text changes · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5c --e2e e2e/ai-settings.e2e.ts`
**Done when:** **Load models**, **Remove key** and **Keep key** are on one line at 1280 and 390 px, and the field beside them is still usable
**Commit:** `fix(ai): keep the connection dialog's buttons on one line`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff and checks reviewed; dialog not re-screenshotted, the change is one class and the e2e asserts one-line text at 1280 and 390 px)

### Step 5d - The AI switch in Settings → General, below Hub: off hides the AI tab and turns every AI function off
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 4e, 5b and 5c
**Read first:** `apps/web/src/pages/settings/ServerSection.tsx` (`HubSwitch`, `AccountingSwitch`) · `apps/web/src/pages/SettingsPage.tsx` (`can`, where the switches show) · `apps/web/src/pages/settings/SettingsShell.tsx` (`useSettingsTabs`) · `apps/web/src/pages/settings/AiPage.tsx` (`AiPage`) · `apps/web/src/lib/ai.ts` (`useAiStatus`) · `apps/server/src/routes/ai.ts` (`build`, `/connections/test`, `/connections/models`)
**Copy from:** `ServerSection.tsx`, `HubSwitch` (the switch, its (i) through `Switch`'s `hint` from Step 5b) · `SettingsShell.tsx`, the `hub` line (a tab that needs a right and a switch)
**Scope:** The preference `aiEnabled` (default off) and its right (`settings.ai`) stay as they are; the switch moves from the AI tab to General, and the tab now needs it on.
1. `ServerSection.tsx`: a new `AiSwitch`: `usePrefsDraftContext()`, `null` while `values?.aiEnabled` is undefined, else a `Switch` with `ai:enabled`, `hint={t("ai:enabledHint")}` and `set({ aiEnabled: … })`. `SettingsPage.tsx`: `can.ai = useCan("settings.ai")`, and `{can.ai && <AiSwitch />}` between `HubSwitch` and `AccountingSwitch`. The page's Save bar saves it.
2. `AiPage.tsx`: the switch goes, and with it `usePrefsDraft`, the save error and `SavePage` (nothing on the page waits for a Save: the dialog and the row actions save themselves). The page is a fragment with the **Connections** section, the dialog and the `ConfirmDialog`; it returns `null` only while `list.data` is missing. Update its comment.
3. `SettingsShell.tsx`: `const ai = useCan("settings.ai") && !!values?.aiEnabled;`. The rest works as for the hub: off, there is no tab, and `/settings/ai` lands on General. Add AI to the comment above `denied`.
4. `lib/ai.ts`, `useAiStatus`: `const on = useCan("ai.use") && !!usePreferences().data?.values.aiEnabled;`, the query's `enabled` is `on`, and the result's `enabled` is `on && !!data?.enabled`. So every AI button comes and goes as soon as the switch is saved, without a reload, and no page asks for the status while AI is off. The later AI steps all go through this hook.
5. `apps/server/src/routes/ai.ts`: one helper, `needAi()`, that throws today's 409 `ai_off` when `aiEnabled` is off. `build` (preview and run) uses it in place of its own line, and `POST /connections/test` and `POST /connections/models` call it first (add `409: apiErrorSchema` to their responses): off, the app calls no model server at all. Listing, adding, changing and deleting connections still work, and turning AI off deletes nothing.
**i18n:** `ai:enabled` becomes "AI" (as **Hub** and **Accounting**, the name of its tab) · `ai:enabledHint` becomes "Help from an AI model you connect. On adds the AI tab for the connections, and shows the AI buttons to people with the right to use them. Off hides them, sends nothing to a model and keeps the connections." · `users:rights.aiHint` becomes "The AI switch, and the AI connections."
**Tests:**
- `apps/server/src/ai.test.ts`: `describe("AI connections")` gets a `beforeEach` that turns `aiEnabled` on (its tests call `test` and `models`); its "status" test turns it off first. New: with AI off, `test` and `models` answer 409 `ai_off` and the fake model server saw no request, while the list, add, change and delete still work.
- e2e `e2e/ai-settings.e2e.ts`: every test turns AI on first (`page.request.patch("/api/preferences", { data: { aiEnabled: true } })` after `asAdmin`); the "without the right" one also checks that General has no **AI** switch. New test: with AI off there is no **AI** tab and `/settings/ai` lands on `/settings`; the switch sits between **Hub** and **Accounting** (by `boundingBox().y`); on and Save (`saveChanges`) shows the tab without a reload; off and Save takes it away, and `GET /api/ai/connections` still lists the connection.
- e2e `e2e/ai-project.e2e.ts`: in one test, turn the switch off in General (a click in the app, no reload in between) and open the project's edit form through the menu: no **AI Info** and no **AI Tags** button.
- e2e `e2e/settings-tabs.e2e.ts`: the test that expects `ALL_TABS` turns AI on first; Step 5b's alignment test covers the **AI** switch too.
- e2e `e2e/list-cards.e2e.ts`, `seedLongAdmin`: turn AI on before it adds the connection, or `/settings/ai` lands on General and the list isn't tested.
**Docs:** `wiki/Settings-General.md`: a row **AI** after **Hub** in the General table (default Off), **AI** in "Who can use it" (**AI settings**), the tab list's sentence (Hub, Tags, Accounting, Documents and AI also need their switch on), and a new `### AI` section between Hub and Accounting (what on and off do, nothing is deleted) · `wiki/AI-Settings.md`: the intro, "AI help" (now: turn it on in Settings → General, link to the new section), "Where AI shows", a first step in both "Common tasks", and a "Problems and fixes" row "There is no **AI** tab" · `wiki/Roles.md` (**AI settings**) · `wiki/Projects.md` (Project info) · `wiki/Configuration.md` (the Settings → General line) · README's AI line · `docs/architecture.md` "AI connections" (test and models: 409 `ai_off`) · ADR-0031 (amended by Step 5d: the switch is in General, off calls no model) · `plans/real-world-tests.md` R18 ("with AI on") · the name **AI help** for the switch is gone: `grep -rn "AI help" wiki docs README.md plans/real-world-tests.md apps` leaves only sentences that aren't about the switch · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5d --e2e e2e/ai-settings.e2e.ts e2e/ai-project.e2e.ts e2e/settings-tabs.e2e.ts e2e/accounting-settings.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** the **AI** switch is in Settings → General right below **Hub**, for who has **AI settings**; off, there is no AI tab, no AI button on any page and no call to a model server; on again, the tab and the saved connections are back; both without a reload
**Commit:** `feat(ai): the AI switch in Settings → General, with the AI tab behind it`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing fixed; no screenshots taken (the switch copies HubSwitch; e2e covers its place and alignment at 1280/390 px)

### Step 6 - Publishing: a platform's definition and its checks (core)
**Status:** verified
**Local builder:** none (the design every platform follows) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** none
**Read first:** `docs/adr/0003-adapter-pattern.md` · `packages/core/src/schemas/projects.ts` (`projectModelSchema`, `designTitle`) · `packages/core/src/services/quoteStatus.ts` (a pure, tested service)
**Copy from:** `packages/core/src/services/quoteStatus.ts` and its test (style)
**Scope:**
1. `packages/core/src/schemas/publishing.ts`: `IMAGE_ROLES = ["cover", "photo", "profilePhoto", "render"]`, `UPLOAD_TYPES = ["original", "remix"]`, `PUBLICATION_STATUSES = ["preparing", "ready", "published", "changed"]`, `publicationFieldsSchema` (Step 7's fields) and `publishPlatformSchema`: `id`, `checkedOn` (date), `sources` (title and https link), `categories` (null = free text), `licences`, `visibilities`, `options` (switches, e.g. `exclusive`), `fileTypes`, `checks`.
2. A check is `{ id, kind, level: "required" | "recommended" | "optional", when?, confirmed? }`. The kinds are a closed list: `filled` (field), `textLength` (field, max characters), `itemLength` (list field, max characters of each item; `detail` names the ones too long), `itemCount` (list field, max), `bannedWords` (field, words), `imageCount` (role, min), `imageRatio` (role, ratios), `fileType` (any of), `printed`, `fileOrigin`, `confirm`. `when` is one of: with a print profile, licence is, upload type is, option is on. `confirmed: false` = the rule isn't sure yet: it counts as recommended, whatever its level.
3. `packages/core/src/services/publishChecks.ts`, `runChecks(platform, publication, facts)`: one result per check that applies, `{ id, level, state: "ok" | "todo" | "confirm", detail? }`. `facts` = the project's files, its models (`designTitle`) and its count of successful prints.
4. Rules with examples: a **render never counts as a photo** (2 `photo` + 3 `render` with min 3 = `todo`, `{ have: 2, need: 3 }`) and the cover doesn't either. `bannedWords` matches whole words in any case: "Breakfast tray" and "Laptop stand" are fine, "Fast print" isn't; the person can confirm a hit as fine ("Top plate"), which makes it `ok`. `imageRatio` allows 2 % (1600×1200 and 1600×1190 pass 4:3, 1600×1000 doesn't). `fileOrigin`: `confirm` when a model names a design it came from and the upload type is original (a title the user typed in the slicer looks the same, so it is a question, not a refusal).
5. `publicationStatus(results, publishedAt, filesChanged)`: `changed` when published and a file changed, else `published`, else `ready` when every required check is `ok`, else `preparing`. A `confirm` check is `ok` once its id is in the publication's confirmations.
**i18n:** none (labels in Steps 8 to 9c)
**Tests:** `publishChecks.test.ts`: every kind passing and failing, every `when`, the examples above, `confirmed: false` never holds back `ready`, each status
**Docs:** new `docs/adr/0032-publishing.md` (a listing per project and platform, platforms as data, the closed list of checks and why no rule engine, no upload and no reading of the sites, a render is never a photo) · `docs/architecture.md` · screenshots: no
**Checks:** `pnpm check:changed --step 6`
**Done when:** the tests above pass; core names no platform
**Commit:** `feat(publishing): a platform's definition and its checks`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing fixed; no screen changed (core only)

### Step 6b - Publishing: MakerWorld's rules
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Step 6
**Read first:** ADR-0032 · `packages/core/src/schemas/publishing.ts` · `packages/core/src/services/publishChecks.ts` · `apps/server/src/integrations/registry.ts`
**Copy from:** `packages/adapters/ofd` (`package.json`, `tsconfig.json`)
**Scope:**
1. `packages/adapters/makerworld` (new package `@3d-maker-suite/adapter-makerworld`): `makerworld: PublishPlatform`, plain data, no network. `checkedOn: "2026-12-27"`; sources: `https://wiki.bambulab.com/en/makerworld/tutorials/model-upload-guidelines`, `…/how-to-upload-models`, `…/print-profile-upload`, `…/exclusive-model-guideline` (same folder), `https://makerworld.com/en/community/post/1934883`, `https://makerworld.com/en/community-guidelines`. Don't fetch them: the rules are below.
2. Required: title, category, licence, visibility and description filled; **title at most 50 characters, each tag at most 100, and at most 10 tags** (`textLength`, `itemLength`, `itemCount`; the user gave the first two, 2026-12-27, and said to assume 10 tags for now: say so in a comment, R19 checks it); `fileType` any of 3mf, stl, step, stp, obj, amf, f3d, scad, fcstd, ply, zip; 1 cover; 3 photos; confirm `coverMatches` (the cover shows the complete model and matches the real print), `photosReal` (real photos of your own print, from different angles) and `photosComplete` (finished, complete, sharp, not cropped).
3. Required with a print profile: `fileType` 3mf; 1 `profilePhoto`; profile title filled; `bannedWords` on it: fast, faster, quick, instant, better, best, guaranteed, assured, exclusive, privileged, official, verified, top, number one, perfect, 100% success; confirm `profileColors` (the photo has the file's colors).
4. Required when it applies: a remix has its source link filled and confirm `remixLicence` (its licence allows it, and share-alike keeps the same one); with the option `aiModel`, confirm `aiLabelled`; with the option `exclusive`, confirm `exclusiveRules` (100 prints on the account, not on any other site, not made by AI, not a flat model such as a coaster, keychain or magnet). A CC0 model needs photos of your own print, which `photosReal` covers: say so in a comment.
5. Recommended: tags filled; `printed`; `fileOrigin`; cover ratio 4:3 or 3:4 (`confirmed: false`); confirm `cloudSlice` with a profile (only Bambu printer and filament presets, under 5 minutes per plate and 15 per file to slice). Optional: confirm `extras` (bill of materials, assembly guide, video).
6. Licences: Standard Digital File License, MakerWorld Exclusive License (only with `exclusive`), CC0, CC BY, CC BY-SA, CC BY-NC, CC BY-NC-SA, CC BY-ND, CC BY-NC-ND. Visibility: public, private. Categories: null (free text) until the real list is known. `registry.ts` gets `publishPlatforms = (): PublishPlatform[] => [makerworld]`; `apps/server/package.json` gets the package.
**i18n:** none (Step 9c)
**Tests:** `packages/adapters/makerworld/src/index.test.ts`: the data parses with `publishPlatformSchema`; a complete listing is `ready`; taking away each required item alone makes it `preparing` and names that check; a title of 50 characters passes and 51 doesn't; a tag of 100 passes and 101 doesn't; 10 tags pass and 11 don't; with and without a profile, a remix, exclusive
**Docs:** ADR-0032 (what isn't confirmed yet, and that a rule change = edit this package and its `checkedOn`) · screenshots: no
**Checks:** `pnpm check:changed --step 6b`
**Done when:** the tests pass; no unconfirmed rule can hold back `ready`
**Commit:** `feat(publishing): MakerWorld's rules`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · ADR-0032 named the cover ratio and categories as unconfirmed too (it said only the tag count); tests take away each profile and remix item alone, a confirmed banned word, 2 of 3 photos; no screen

### Step 7 - Publishing: the listings (tables and API)
**Status:** verified
**Local builder:** none (a migration, access to projects, and what a moved file does) · **Claude builder:** Opus · High · **Verifier:** Opus · High
**Needs:** Step 6b
**Read first:** ADR-0032 · `packages/db/src/schema.ts` (`projectSlicePlates`: a project's rows, a file's fingerprint) · `apps/server/src/projects/fingerprint.ts` (`stateOf`, `sameAsScanned`) · `apps/server/src/lib/auth.ts` (`projectAccessOf`, `visibleProjects`, `RULES`) · `apps/server/src/lib/dependents.ts` (`projects`) · `apps/server/src/routes/projectFiles.ts` (`repath`, `changed`)
**Copy from:** `apps/server/src/routes/clients.ts` (a CRUD route) · `projectSlicePlates` (the table)
**Scope:**
1. `publications`: `projectId` (cascade), `platform`, `uploadType`, `sourceLink`, `title`, `description` (Markdown), `tags` (JSON), `category`, `licence`, `visibility`, `files` (JSON, model paths), `withProfile`, `profileFile`, `profileTitle`, `profileDescription`, `options` and `confirmations` (JSON lists of ids), `url`, `publishedAt`, `publishedFiles` (JSON: path, size, mtime, sha256), timestamps; unique on project and platform. `publication_images`: `publicationId` (cascade), `path`, `role`, `sort`, `width`, `height`; unique on listing, path and role (a photo can be a real photo and the profile's too). `goes` of `projects` in `dependents.ts` gets `publications.projectId`.
2. `preferences.ts`: `publishingEnabled`, default false. Like `accountingEnabled` it only hides the pages, the API stays, and it isn't in `KEYS` (Admin role only).
3. `apps/server/src/routes/publications.ts` under `/api/publications`: `GET /platforms`; `GET /` (every listing the caller may see, without those of archived projects: id, project id, number and name, platform, title, status, `todo` = required checks still open, `url`, `publishedAt`, `updatedAt`, `canEdit`); `POST /` `{ platform, projectIds }` (makes the missing ones, answers `{ created, skipped }`); `GET /:id` (the listing, its images, `checks` from `runChecks`, status, `canEdit`); `PATCH /:id` (any field, `images` as the whole list); `DELETE /:id`.
4. Rights as Projects: `RULES` R = projects read, W = projects write; and in the route `projectAccessOf`, because the path has no project id: `none` = 404, `read` = no write (403). The list uses `visibleProjects`.
5. A new listing starts from the project: title = its name, description = its project info, tags = its tag names, `files` = its main model, `uploadType` original, images = its cover with the role `cover` when it has one. Nothing is ever written back to the project.
6. `changed`: published, and one of `publishedFiles` is gone or differs (`stateOf` on this server's files, `sameAsScanned` for a workstation's, so an offline one doesn't count as changed). Moving or renaming a file or folder in the app updates `files`, `profileFile`, `publishedFiles` and the images' paths (`changed` in `projectFiles.ts`, with `repath`); a deleted file's image row goes.
**i18n:** none (Step 8)
**Tests:** `apps/server/src/publications.test.ts`: create for several projects with one skipped, defaults, patch, images, unknown role, checks and status, a hidden project's listing is 404 and not listed, a read-only one is 403 on write, project delete takes its listings, rename and move of a file and of its folder, changed after the model's bytes change and back when they return · `deletes.test.ts` still covers every link
**Docs:** `docs/architecture.md` (tables, API) · ADR-0032 · screenshots: no
**Checks:** `pnpm check:changed --step 7`
**Done when:** a listing can be made, filled to `ready` and read through the API with the right access
**Commit:** `feat(publishing): listings per project and platform`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · added the test of a workstation's files (last scan, offline, touched, other bytes, gone); no screen changed

### Step 8 - Publishing: the module's switch, menu item and list
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 5b and 7
**Read first:** `apps/web/src/shell/nav.ts` (`needsPref`) · `apps/web/src/shell/AppShell.tsx` (`useShown`) · `apps/web/src/shell/RouteGuard.tsx` (`ModuleSwitch`) · `apps/web/src/pages/settings/ServerSection.tsx` (`AccountingSwitch`) · `apps/web/src/pages/clients/ClientsPage.tsx` · `docs/wiki-guide.md`
**Copy from:** `AccountingSwitch` (the switch, its (i) through `Switch`'s `hint` from Step 5b) · `ClientsPage.tsx` (the page) · a client-mode `DataTable`, `apps/web/src/pages/settings/TemplatesTable.tsx` · `apps/web/src/lib/clients.ts` (hooks)
**Scope:**
1. `ServerSection.tsx`: `PublishingSwitch`, Admin role only, shown under `AccountingSwitch` in `SettingsPage.tsx`.
2. `nav.ts`: `needsPref` also takes `"publishingEnabled"`; the item **Publishing** (`/publishing`, icon `Upload`) at the end of the Work group. **This module is off by default**, and today's code reads "not loaded yet" as on: put one helper in `nav.ts`, `moduleOn(values, pref)`, that answers `values?.[pref] ?? (pref === "accountingEnabled")`, and use it in `useShown` and `ModuleSwitch`. `ModuleSwitch` picks the message by the pref.
3. `apps/web/src/lib/publishing.ts`: `usePublications()`, `usePlatforms()`, `usePublishingEnabled()`, and `platformLabels.ts` in `pages/publishing/` (keys written out, as `integrationLabels.ts` does).
4. `apps/web/src/pages/publishing/PublishingPage.tsx`: `PageHeader`, `EmptyState`, and a client-mode `DataTable`: **#** (project number), **Project** (title, links to `/publishing/$id`), **Platform**, **Status** (`Badge`, filter), **Missing** (open required checks; empty when none), **Published** (date), and a link icon to the page on the site when `url` is set. Start order: last changed first.
5. Routes `/publishing` and `/publishing/$id` (`crud("projects", "write", "/publishing")` as the quotes do; the item page is a heading with the title and status until Step 9), `wikiRoutes.ts` (page `Publishing` after `Prints-Settings`: `publishing-list`, `a-listing`).
**i18n:** new `publishing.json` · `nav:items.publishing.label` "Publishing" · `nav:items.publishing.description` "Get your projects ready for model sites" · `settings:publishing.enabled` "Publishing" · `settings:publishing.enabledHint` "Listings for model sites, with a checklist. Off hides them and keeps their data." · `common:publishingOff` "Publishing is off. An admin can turn it on in Settings." · `publishing:status.preparing` "Preparing" · `.ready` "Ready" · `.published` "Published" · `.changed` "Changed since published" · `publishing:platforms.makerworld` "MakerWorld" · `publishing:emptyTitle` "Nothing to publish yet" · `publishing:emptyBody` "Pick the projects you want to publish. Each gets a listing with a checklist of what is missing."
**Tests:** `apps/web/src/shell/AppShell.test.tsx`: the item is hidden while loading and when off, Accounting still shows while loading · e2e `e2e/publishing.e2e.ts`: off by default, the address sends home with the message, on shows the page and a listing made through the API
**Docs:** new `wiki/Publishing.md` (what it does and doesn't do: the app never uploads; the list), `wiki/_Sidebar.md`, `wiki/Settings-General.md` · screenshots: Step 13 · README feature list
**Checks:** `pnpm check:changed --step 8 --e2e e2e/publishing.e2e.ts e2e/app.e2e.ts`
**Done when:** the switch shows and hides the module; the list fits at 390 px; no flash of the menu item while loading
**Commit:** `feat(publishing): the module, its switch and its list`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · PublishingSwitch called useIsAdmin after a short-circuit (conditional hook), moved above it; screens not opened in a browser, covered by the e2e no-horizontal-scroll checks

### Step 8b - Publishing: pick the projects to publish, and the project page's Publishing section
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 8
**Read first:** `apps/web/src/pages/publishing/PublishingPage.tsx` · `apps/web/src/components/SearchPicker.tsx` · `apps/web/src/pages/projects/ProjectDetailPage.tsx` (where `QuotesTable` shows) · `apps/web/src/lib/projects.ts` (`useProjects`, `projectName`)
**Copy from:** `SearchPicker` as `GalleryPicker.tsx` uses it (pick several) · `apps/web/src/components/FormDialog.tsx`
**Scope:**
1. **Add projects** on the Publishing page (and in its empty state), for who may write projects: a `FormDialog` with **Platform** (`Combobox`, the only one picked) and **Projects** (`SearchPicker`, several; only projects the person can edit and that have no listing there yet). After saving, one project opens its listing, several stay on the list with **3 projects added.**
2. A row action **Remove** with `ConfirmDialog`: only the listing goes, never the project, its files or the page on the site.
3. `ProjectDetailPage.tsx`: a **Publishing** `Section` before Files while the module is on: one line per listing (platform, status, missing, the link to the site), and **Prepare for publishing** when a platform has none and `canEdit`.
**i18n:** `publishing:add.button` "Add projects" · `publishing:add.done_one` "{{count, number}} project added." · `publishing:add.done_other` "{{count, number}} projects added." · `publishing:remove.title` "Remove the listing?" · `publishing:remove.body` "The texts, image choices and checklist are deleted. The project, its files and the page on the site stay." · `publishing:project.title` "Publishing" · `publishing:project.prepare` "Prepare for publishing"
**Tests:** e2e `e2e/publishing.e2e.ts`: add two projects, the picker no longer offers them, open one from the project page, remove one; a person with Read sees no buttons
**Docs:** `wiki/Publishing.md` (add and remove) · `wiki/Projects.md` "Project details" · screenshots: Step 13
**Checks:** `pnpm check:changed --step 8b --e2e e2e/publishing.e2e.ts`
**Done when:** several projects are added at once; the section shows on a project's page only while the module is on
**Commit:** `feat(publishing): pick projects, and the project page's section`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (looked at Publishing page add dialog and the project page at 1280 and 390 px, light/dark)

### Step 9 - A listing's page: its texts and fields
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 8b
**Read first:** `apps/web/src/pages/clients/ClientFormPage.tsx` · `apps/web/src/pages/projects/DescriptionEditor.tsx` (editor and preview) · `apps/web/src/lib/draft.ts` (`useDraft`) · `packages/core/src/schemas/publishing.ts`
**Copy from:** `ClientFormPage.tsx` (form grid, `FormField`, `SaveBar`) · `DescriptionEditor.tsx` (the write and preview panes)
**Scope:**
1. `apps/web/src/components/MarkdownEditor.tsx`: the two panes taken out of `DescriptionEditor.tsx` (text, `onChange`, `resolve`, label), used by both; the project form looks and works as before.
2. `apps/web/src/pages/publishing/PublicationPage.tsx`: the header (title, status, back to the list, the project's link) and one form with a `SaveBar`: **Listing** (Title, Description, Tags as chips with an Add field, Category, Licence, Visibility: `Combobox` when the platform has a list, else text). Title and a new tag show how many characters are used of the platform's limit (`42 / 50`); a longer text can be typed and saved, never cut, and says it is too long (a project's name can be over 50), **Source** (Original or Remix; Remix shows the link of the source model), **Files** (the project's model files as checkboxes).
3. **Print profile**, a `Switch`: Profile file (`Combobox`, the listing's 3MFs), Profile title, What to know. Beside the file, what the 3MF says: slicer, printer, plates, time, filament presets, so the person can see a preset of their own.
4. **Fill from the project** by the description: puts together the project info and a short list of facts (materials, plates, print time, filament in grams) from i18n keys, asks first when the description has text. It works with AI off.
5. The platform's `options` as switches (MakerWorld: **Exclusive program**, **Made mainly with AI**). Without `canEdit` everything is read-only and the save bar is gone.
**i18n:** `publishing:form.*` for the labels above · `publishing:form.fill` "Fill from the project" · `publishing:form.fillReplace` "Replace the description?" · `publishing:form.length` "{{used, number}} / {{max, number}}" · `publishing:form.tooLong` "Too long for the site: {{max, number}} characters at most." · `publishing:facts.materials` "Material: {{list}}" · `publishing:facts.plates_one` "{{count, number}} plate" · `publishing:facts.plates_other` "{{count, number}} plates" · `publishing:facts.time` "Print time: {{time}}" · `publishing:facts.weight` "Filament: {{weight}}"
**Tests:** `MarkdownEditor.test.tsx` (type, preview) · e2e `e2e/publishing.e2e.ts`: fill the form, save, reload keeps it; Remix shows its link field; Fill from the project; leaving with changes asks · `e2e/v12.e2e.ts` and `e2e/collapsible-card.e2e.ts` (the project info editor) still pass
**Docs:** `wiki/Publishing.md` (the listing's fields) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 9 --e2e e2e/publishing.e2e.ts e2e/v12.e2e.ts e2e/collapsible-card.e2e.ts`
**Done when:** every text field of a listing is edited and saved; the project itself never changes; one column at 390 px
**Commit:** `feat(publishing): a listing's texts and fields`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · e2e Fill test reloaded after patching the project (stale cache); screens not re-screenshotted by the verifier, the builder's 1280/390 light/dark look is in the commit only

### Step 9b - A listing's images: cover, real photos, profile photos and renders
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 9
**Read first:** `apps/web/src/pages/projects/GalleryPicker.tsx` · `apps/web/src/lib/projectFiles.ts` (`uploadProjectFile`) · `apps/web/src/pages/publishing/PublicationPage.tsx`
**Copy from:** `GalleryPicker.tsx` (tiles, search, `ImageViewer`) · `apps/web/src/pages/projects/ProjectFiles.tsx` (upload with progress)
**Scope:**
1. `apps/web/src/pages/publishing/ListingImages.tsx`: one group per role, **Cover**, **Real photos**, **Profile photos** (only with a print profile), **Renders**, each with its count and what the platform asks (`2 of 3`). A tile has the viewer, **Move to…** (a `Menu` with the other roles, **Also use as profile photo**), left and right to order, and remove. Remove never deletes the file.
2. **Add images** in a group: the project's images (search, several), and **Upload** into the project's `photos` folder (`renders` for renders), made when missing. A name that exists gets a number, never a replace.
3. The size is read in the browser (`naturalWidth`, `naturalHeight`) when an image is added, and saved. An SVG or GIF can't be a cover or a photo: it isn't offered there.
4. A cover whose shape isn't the platform's shows its size and the shapes that fit. No cropping in the app for now.
5. An image whose file is gone shows a placeholder and its name, with remove. A project on an offline workstation offers only the images the server has. All of it is part of the page's form and `SaveBar`.
**i18n:** `publishing:images.cover` "Cover" · `.photo` "Real photos" · `.profilePhoto` "Profile photos" · `.render` "Renders" · `publishing:images.photoHint` "Photos you took of your own print, the whole object, from different angles." · `publishing:images.renderHint` "Pictures made on the computer. They never count as real photos." · `publishing:images.have` "{{have, number}} of {{need, number}}" · `publishing:images.ratio` "This picture is {{width, number}} × {{height, number}}. The site shows {{ratios}}."
**Tests:** e2e `e2e/publishing.e2e.ts`: add from the project, upload one (generated picture), move a render to real photos and back, order, save, reload · `ListingImages.test.tsx`: a photo that is also a profile photo; a missing file
**Docs:** `wiki/Publishing.md` (images, and what makes a good photo: the platform's own rules in plain words) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 9b --e2e e2e/publishing.e2e.ts`
**Done when:** images are sorted into roles and saved; uploads land in the project's folder; nothing is deleted or replaced on disk
**Commit:** `feat(publishing): a listing's images by role`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff read, checks re-run; screens not re-opened, the builder's screenshot review and the e2e stand)

### Step 9c - A listing's checklist
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 9b
**Read first:** `packages/core/src/services/publishChecks.ts` · `packages/adapters/makerworld/src/index.ts` (the check ids) · `apps/web/src/pages/publishing/PublicationPage.tsx`
**Copy from:** `apps/web/src/components/Badge.tsx`, `Collapsible.tsx` · `apps/web/src/pages/publishing/platformLabels.ts` (Step 8)
**Scope:**
1. `apps/web/src/pages/publishing/Checklist.tsx`: **Required**, **Recommended** and **Optional**, each with its count done. An app check shows done or what is missing (`2 of 3 real photos`); a `confirm` check is a checkbox the person ticks; a `bannedWords` hit names the words and offers **This is fine**. Icon and text both say the state, never color alone.
2. The list runs in the browser with the same `runChecks` on the form's current values, so it follows the typing; the ticks are saved with the page's `SaveBar`.
3. A line links to its field or image group (focus and scroll). A rule with `confirmed: false` says **Not confirmed by the site**.
4. Under it: **Rules checked on** the platform's `checkedOn`, and its `sources` as links in a new tab.
5. Beside the form from `xl` up, above it on narrower screens, in a `Collapsible` that starts open while something required is missing.
**i18n:** `publishing:checks.required` "Required" · `.recommended` "Recommended" · `.optional` "Optional" · `publishing:checks.unconfirmed` "Not confirmed by the site" · `publishing:checks.fine` "This is fine" · `publishing:checks.checkedOn` "Rules checked on {{date}}" · one key per MakerWorld check id under `publishing:makerworld.checks.<id>`, a full sentence a person can answer, e.g. `photosReal` "These are photos I took of my own print, from different angles." · `coverMatches` "The cover shows the complete model and looks like the real print."
**Tests:** `Checklist.test.tsx`: every check id of the platform has a label; a tick, a missing count, a banned word made fine · e2e `e2e/publishing.e2e.ts`: from an empty listing to **Ready**, then remove a photo and it is **Preparing** again
**Docs:** `wiki/Publishing.md` (the checklist, a table of MakerWorld's rules with their source links) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 9c --e2e e2e/publishing.e2e.ts`
**Done when:** a listing reaches Ready only with every required line done; each line leads to what it is about
**Commit:** `feat(publishing): a listing's checklist`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · screen sizes not opened by hand (e2e covers the flow); added screen-reader state text ("Done:" / "Still to do:") to each check line

### Step 10 - Publishing: download a listing's files, and mark it published (API)
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 7
**Read first:** `apps/server/src/routes/projectFiles.ts` (`sendZip`, `GET /:id/files/download`) · `apps/server/src/routes/publications.ts` · `apps/server/src/projects/fingerprint.ts`
**Copy from:** `projectFiles.ts`, `GET /:id/files/download` (this server's files and a workstation's) · `sendZip`
**Scope:**
1. `sendZip` and `attachment` move to `apps/server/src/lib/sendZip.ts`, used by both routes, unchanged.
2. `GET /api/publications/:id/download`: a zip named after the project, with `models/` (the listing's files and the profile's), `images/` named by role and order (`01-cover.jpg`, `02-photo.jpg`, `10-profile-photo.jpg`, `20-render.png`), and `listing.md` (title, tags, description, profile). Paths go through the same guard as the project's files. A file that is gone answers 409 `files_missing` with the names, before the first byte.
3. `POST /:id/published` `{ url? }` (https, or left out): stores `publishedAt`, `url` and the fingerprint of each file in `publishedFiles`; again after a change = the new version is on the site. `DELETE /:id/published` takes the mark away and keeps `url`. It is allowed while something required is missing: the site decides, not the app.
**i18n:** none (Step 10b)
**Tests:** `apps/server/src/publications.test.ts`: the zip's entries and names, two images with the same file name, a missing file, no path out of the folder, publish, changed after an edit, publish again, unpublish, the access rules
**Docs:** `docs/architecture.md` · screenshots: no
**Checks:** `pnpm check:changed --step 10`
**Done when:** the zip opens with everything the site's form needs; `changed` shows after the model is saved again
**Commit:** `feat(publishing): download a listing and mark it published`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (API only, no screen; presets.test timeout was load, passed at TEST_TIMEOUT=30000)

### Step 10b - A listing: copy each text, download the files, mark as published
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 9c and 10
**Read first:** `apps/web/src/lib/clipboard.ts` · `apps/web/src/components/CopyButton.tsx` · `apps/web/src/components/Markdown.tsx` · `apps/web/src/pages/publishing/PublicationPage.tsx`
**Copy from:** `clipboard.ts`, `copyText` (the fallback without a secure context) · `CopyButton.tsx`
**Scope:**
1. `clipboard.ts`: `copyRich(element)` copies a shown element with its headings, lists and links: `ClipboardItem` with `text/html` and `text/plain`, else a selection of the element and `execCommand("copy")`, as `copyText` falls back.
2. `apps/web/src/pages/publishing/PublishSteps.tsx`, a **Publish** section under the form, in the order of the site's form: **Download files**; a copy button for the title, tags, description, profile title and profile text; **Open MakerWorld** (new tab, the site's home). The description has **Copy with formatting** and **Copy as Markdown**. All of it uses the saved listing: with unsaved changes it says **Save first**.
3. With required lines open, a note says how many, and nothing is blocked.
4. **Mark as published** asks for the page's address (can be left empty). When published: the date, the link, **Mark this version as published** when changed, and **Not published any more**.
**i18n:** `publishing:publish.title` "Publish" · `.download` "Download files" · `.copyRich` "Copy with formatting" · `.copyMarkdown` "Copy as Markdown" · `.saveFirst` "Save your changes first." · `.open_one` "{{count, number}} required item is still open." · `.open_other` "{{count, number}} required items are still open." · `.mark` "Mark as published" · `.markAgain` "Mark this version as published" · `.unmark` "Not published any more" · `.url` "Address of the page" · `.changed` "The model files changed after you published. Upload them again, then mark this version."
**Tests:** `clipboard.test.ts`: both ways of `copyRich` · e2e `e2e/publishing.e2e.ts`: copy a title and the description, download the zip, mark as published, replace the model, **Changed since published** on the page and in the list, mark again
**Docs:** `wiki/Publishing.md` (publish step by step, and update a published model) · `plans/real-world-tests.md`: new R19 (publish one real model on MakerWorld: the form's required marks and limits (the 10 tags are assumed), the cover shapes, whether pasted formatting stays; write the answers into `packages/adapters/makerworld` and its `checkedOn`) · screenshots: Step 13
**Checks:** `pnpm check:changed --step 10b --e2e e2e/publishing.e2e.ts`
**Done when:** a person can fill the site's form from this section alone; the copy works at a plain `http://` LAN address too
**Commit:** `feat(publishing): copy, download and mark as published`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · copyRich's doc comment had split copyText's from its function, and Publishing.md's Publish heading lacked its blank line; screens not opened in a browser (e2e covers the card)

### Step 11 - AI in a listing: title ideas, description, tags and the profile's text
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 4e, 5i and 10b
**Read first:** ADR-0031 · `apps/server/src/lib/ai/prompts.ts` and `facts.ts` · `apps/web/src/components/AiMenu.tsx`, `AiDraftDialog.tsx`, `AiPromptDialog.tsx` (Step 4e) · `apps/web/src/components/TagPicker.tsx` (the suggested pills, after Step 5i)
**Copy from:** the task `readme` in `prompts.ts` · `DescriptionEditor.tsx` (its `AiMenu`) · `TagPicker.tsx` (the suggested pills)
**Scope:**
1. New tasks `listingTitles` (5, one per line), `listingDescription` (Markdown), `listingTags` (at most 10, one per line), `profileText` (a title on the first line, then a short note). They need `publicationId`; the server checks its project's access as the other routes do.
2. The facts are Step 3's `projectFacts` plus the listing's own title, description, tags, category, upload type and the profile file's plates. Same rule: a written list of fields; `url`, `sourceLink`, file names and image paths stay out.
3. The prompts add the platform's limits and `bannedWords`, from its definition, so another platform needs no new prompt. Models miscount, so the web also leaves out a suggested title or tag over the limit (MakerWorld: 50 and 100). The description covers what it is, how to use it, printing and assembly, only where the facts say it; a missing fact is left out, never guessed.
4. `PublicationPage.tsx`: the AI buttons look and are named as on the project form (Step 4b). `AiMenu` on the description, **AI Description** (write, improve, shorten, translate), and on the profile text, **AI Profile**; **AI Titles** and **AI Tags** (secondary `Button`s with `Sparkles`), whose suggestions show as pills with Use or Add. All of them show the prompt first, editable, through `AiPromptDialog` (Step 4e). Everything lands in the form, unsaved.
**i18n:** `ai:tasks.listingDescription` "Write a description" · `ai:tasks.profileText` "Write the profile text" · `ai:tasks.listingTitles` "Suggest titles" and `ai:tasks.listingTags` "Suggest tags" (the prompt windows' titles) · `ai:buttons.description` "AI Description" · `ai:buttons.profile` "AI Profile" · `ai:buttons.titles` "AI Titles" · `ai:titles.use` "Use {{name}}"
**Tests:** `apps/server/src/ai.test.ts`: the leak test covers the four tasks, plus the listing's links and paths; a hidden project's listing is 404 · `prompts.test.ts`: limits and banned words in the text · e2e `e2e/ai-publishing.e2e.ts`: a description, a title and tags reach the form and are saved only by Save
**Docs:** ADR-0031 (the new tasks and facts) · `wiki/Publishing.md`, `wiki/AI-Settings.md` · screenshots: Step 13
**Checks:** `pnpm check:changed --step 11 --e2e e2e/ai-publishing.e2e.ts`
**Done when:** each text of a listing can be drafted and edited; the leak test passes; with AI off the page is as Step 10b left it
**Commit:** `feat(publishing): draft a listing's texts with AI`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · title and tag suggestions get Dismiss and a "none" line (as TagPicker), titles uncut on a platform without a title limit, the profile title loses a heading or bold mark; e2e checks Dismiss; wiki names Dismiss · looked at the listing page with title and tag suggestions at 1280 and 390 px, light and dark

### Step 12 - AI looks at a listing's photos: a render, blurry, cut off, other colors
**Status:** verified
**Local builder:** none (sends pictures out, and the answer must stay advice) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 11
**Read first:** ADR-0031 · `apps/server/src/lib/ai/` · `apps/web/src/pages/publishing/ListingImages.tsx` · `apps/web/src/pages/filament/scan/PhotoScan.tsx` (a picture through a canvas)
**Copy from:** `PhotoScan.tsx` (`canvas.toDataURL("image/jpeg", …)`)
**Scope:**
1. Task `photoCheck`: a `publicationId`, one image and its role. Only with a connection that `readsImages` (409 `ai_no_images` else): the default if it does, else the first that does.
2. The browser draws the picture on a canvas (longest side 1024 px, JPEG) and sends that: small, and without the camera's data such as the place it was taken. The route takes one JPEG of at most 1.5 MB, checked by its first bytes.
3. The prompt asks four questions, one per line, `yes`, `no` or `unsure`: looks like a computer render; blurry or too dark; the object is cut off or unfinished; the colors differ from the file's filament colors (sent as names and hex). The server turns the lines into `{ render, blurry, cropped, colors }`; a line it can't read is `unsure`.
4. `ListingImages.tsx`: **Check photos** on the cover, real photos and profile photos, one picture after the other, with Stop. It first opens `AiPromptDialog` (Step 4e) with the title **Send 4 photos to {{name}}?** and the prompt, editable: the same prompt goes with every picture, and an answer that no longer fits the four questions is `unsure`. A `yes` shows as a note on the tile.
5. **It is only advice:** it never ticks, unticks or blocks a check, changes no role and isn't saved. The notes go when the page closes.
**i18n:** `ai:photos.check` "Check photos" · `ai:photos.ask_one` "Send {{count, number}} photo to {{name}}?" · `ai:photos.ask_other` "Send {{count, number}} photos to {{name}}?" · `ai:photos.render` "Looks like a render" · `.blurry` "Looks blurry or dark" · `.cropped` "Part of the object seems cut off" · `.colors` "The colors look different from the file" · `ai:photos.fine` "Nothing found" · `ai:photos.advice` "AI can be wrong. You decide." · `ai:photos.noModel` "None of your AI connections reads images."
**Tests:** `apps/server/src/ai.test.ts`: the four answers, odd answers are `unsure`, not a JPEG, too big, no model for images, access · e2e `e2e/ai-publishing.e2e.ts`: a note shows on a tile, the checklist doesn't change, nothing is sent before **Send**, an edited prompt arrives
**Docs:** ADR-0031 (pictures) · `wiki/Publishing.md`, `wiki/AI-Settings.md` (what is sent) · R18 in `plans/real-world-tests.md` gains a real photo, a render and a cropped photo · screenshots: Step 13
**Checks:** `pnpm check:changed --step 12 --e2e e2e/ai-publishing.e2e.ts`
**Done when:** the notes show and nothing else changes; the sent picture has no EXIF data
**Commit:** `feat(publishing): AI looks at the photos, as advice`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `parsePhotoAnswer` skips a heading line ("Here are my answers:") so the answers don't shift, with a test; looked at the Cover and Real photos groups and the prompt window at 1280 and 390 px, light and dark

### Step 12b - Tabs never scroll sideways: the ones that fit, the rest under "More"
**Status:** verified
**Local builder:** Qwen · xhigh · **Claude builder:** Sonnet · High · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/components/Tabs.tsx` (the only tabs component: Settings, Printers, Catalog, Users and roles, Import | Export and the module settings pages all use it) · `apps/web/src/components/Menu.tsx` (`trigger`, `triggerClass`; a press inside the panel closes it) · `docs/design/components.md`, Tabs and Menu
**Copy from:** `apps/web/src/components/TagList.tsx`, `FittedTags` (measuring in `useLayoutEffect`, the `ResizeObserver`, `invisible absolute` for what doesn't fit) · `apps/web/src/lib/fitTags.ts` and its test (a pure function with the numbers in its comment) · `apps/web/src/shell/AppShell.tsx`, `UserMenu` (a `Menu` with its own trigger, links inside, the `design-ok` comment)
**Scope:** the user picked alternative A of a mockup: the row looks as it does now, and tabs that don't fit go into a **More** menu at its end. No page changes, only the component.
1. New `apps/web/src/lib/fitTabs.ts`: `fitTabs(widths: number[], active: number, more: number, room: number): number[]`, the indexes of the tabs shown in the row, in order. `GAP` is 24 (`gap-6`); `active` is -1 when no tab is open; `more` is the width of the More trigger. Rules: `room` 0 or less (a test without layout) shows all; all shown, without More, when they fit; else the open tab and More keep their place first, and the others are added from the first one on, stopping at the first that doesn't fit (a later, shorter one never jumps ahead). Examples, widths 60, 40, 90, 110 and More 60:
   - all need 60+40+90+110 + 3×24 = 372: room 372 → `[0,1,2,3]`.
   - open tab 0: 60+24+60 = 144, with tab 1 208, with tab 2 322, with tab 3 456: room 371 and 322 → `[0,1,2]`; room 321 → `[0,1]`.
   - open tab 3: 110+24+60 = 194, with tab 0 278, with tab 1 342: room 342 → `[0,1,3]`; room 321 → `[0,3]`; room 100 → `[3]` (the open tab always shows).
   - no open tab (-1): 60, with tab 0 144: room 322 → `[0,1,2]`; room 100 → `[]` (only More).
   - widths 60, 110, 40, open tab 0, room 257 → `[0]`: tab 1 needs 278, and tab 2 doesn't take its place.
2. `Tabs.tsx`, the row: every item stays a `Link` in the row with its classes of today plus `data-tab`; one that isn't shown also gets `invisible absolute` (still measurable, but out of the Tab order and unseen by screen readers). The `nav` loses `overflow-x-auto`, gains `relative`, and keeps `pb-px`, `gap-6` and the rest, so a row that fits looks the same to the pixel. The effect that sets `scrollLeft` goes away.
3. `Tabs.tsx`, measuring: a `useLayoutEffect` without dependencies (the open tab changes with the route; call `useLocation({ select: (l) => l.pathname })` in the component so a route change draws it again) reads each `[data-tab]`'s width (`Math.ceil(getBoundingClientRect().width)`), the open one (`aria-current="page"`), the More trigger's width and the `nav`'s `clientWidth`, and calls `fitTabs`. Set the state only when the indexes differ from the ones it holds, else it draws forever. A `ResizeObserver` on the `nav` and on each `[data-tab]` runs the same function: the window's size, and the font arriving late.
4. `Tabs.tsx`, More: always drawn after the tabs, in a `div` with `shrink-0`, and `invisible absolute` while every tab fits, so its width can be read. It is a `Menu` with `label={t("common:tabs.more", { tabs: label })}`, `trigger` = `t("common:actions.more")` and a `ChevronDown` (`size-4`, `aria-hidden`), and `triggerClass="min-h-10 gap-1 px-1 font-medium text-muted hover:text-fg"`, with a `design-ok: More is the last tab of the row, not a button` comment above it. Not `text`: a bordered button in a row of tabs is what the mockup left out.
5. `Tabs.tsx`, inside the menu: only the tabs that aren't shown, in order, each a `Link` with the same `to` and `activeOptions`, `className="flex min-h-10 items-center rounded-md px-3 font-medium hover:bg-surface-2"`. A pick opens the tab and closes the menu (`Menu` does that); the picked tab is then the open one, so it moves into the row.
6. Focus: the picked link leaves the menu, so the focus would be lost. Keep the picked `to` in a ref; when the layout effect finds that this tab is the open one **and** is shown, focus it with `{ preventScroll: true }` and clear the ref. Opening a page any other way moves no focus.
**i18n:** `common:tabs.more` "More: {{tabs}}" (the menu's accessible name, e.g. "More: Settings sections"; the phone's bottom bar has a **More** button of its own) · the visible word is `common:actions.more` "More", which exists
**Tests:** `apps/web/src/lib/fitTabs.test.ts`: every example of Scope 1, room 0, no tabs · e2e `e2e/settings-tabs.e2e.ts` (the More trigger is a `<summary>`: find it with `tabs(page).locator("summary")`, it has no button role):
   - replace "work by keyboard and scroll inside their row at 375 px": at 375 px on `/settings/logs` with AI on, **Logs** is visible in the row and **Data** is not; focus the summary, Enter opens it, Tab to **Data**, Enter: the address is `/settings/data/import`, the menu is closed, **Data** is in the row with `aria-current="page"` and has the focus. Escape closes an open menu.
   - new: at 320, 390, 768 and 1280 px, on `/settings`, `/settings/users/roles`, `/settings/data/import`, `/printers/maintenance`, `/catalog/filament` and `/catalog/settings/sources`, no tab row is wider than its box (`scrollWidth <= clientWidth`), the open tab of each row is visible, and the page doesn't scroll sideways (`hasHorizontalScroll`).
   - new: on `/settings`, the tabs in the row plus those in the menu are `ALL_TABS`, each once, at 390 px; resized to 1280 px all are in the row and More is hidden; back at 390 px it is there again.
**Docs:** `docs/design/components.md`, Tabs: replace "the row scrolls sideways on a phone instead of wrapping" with the rule (what fits shows, the open tab always, the rest under **More**, measured by `fitTabs`; a row never scrolls sideways) · `wiki/Settings-General.md`, the paragraph under the title that lists the tabs: on a narrow window the tabs that don't fit are under **More** · the comment on `Tabs` in the code · screenshots: Step 13 (at 1280 px every tab fits, so none should change)
**Checks:** `pnpm check:changed --step 12b --e2e e2e/settings-tabs.e2e.ts e2e/accessories.e2e.ts e2e/catalog.e2e.ts e2e/users.e2e.ts e2e/logs.e2e.ts e2e/presets.e2e.ts e2e/app.e2e.ts`
**Done when:** no tab row scrolls sideways from 320 px up; the open tab is always in the row; every other tab is one press away under **More**, by mouse, touch and keyboard; a row whose tabs fit looks as before
**Commit:** `feat(web): tabs that don't fit go under More`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff and checks reviewed; layout covered by the step's e2e at 320-1280 px, no screenshots taken by hand)

### Step 12c - The listing page: Listing and Checklist at full width, the checklist in two columns, and the Publish card's order
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/publishing/PublicationPage.tsx` (the JSX from `<PageHeader` to `<PublishSteps`) · `apps/web/src/pages/publishing/Checklist.tsx` · `apps/web/src/pages/publishing/PublishSteps.tsx` · `e2e/publishing.e2e.ts` (the checklist and the "copy, download, mark as published" tests)
**Copy from:** `apps/web/src/components/ListBar.tsx`, the `role="group"` with its name (for the copy rows) · `apps/web/src/lib/cx.ts`, `textLink` (for the checklist's lines)
**Scope:** layout only: no field, check or API changes. The page's order becomes Listing, Checklist, Print profile, Images, save bar, Publish, one under the other at every width.
1. `PublicationPage.tsx`: the wrapper loses its two columns (`xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start`) and is `grid grid-cols-1 gap-4`; the form is `grid min-w-0 grid-cols-1 gap-4` (no `xl:order-1`). `Checklist` moves into the form, right after the **Listing** `Section` and before **Print profile**, still only with `platform`.
2. `Checklist.tsx`: the `className` prop goes (nobody passes it now); the `Collapsible` gets `className=""`. Each level's `<ul>` is `grid gap-x-6 gap-y-2 lg:grid-cols-2`, so its lines stand in two columns from `lg` and in one below; each `<li>` also gets `min-w-0`. The three levels stay one under the other, each with its count; the rules' date and sources stay below, full width.
3. `Checklist.tsx`: a line that jumps to its field is now `<a href={`#${anchor}`} className={textLink}>` whose `onClick` calls `e.preventDefault()` and `jump(anchor)`: a `Button` is 36px high and never wraps well, so a long sentence would leave its box in half the width. **This is fine** stays a ghost `Button`.
4. `PublishSteps.tsx`: the outer `<div className="order-3 min-w-0">` goes, the `Section` is the root. The card's order: the notes ("Save your changes first.", the open required items); the copy rows; **Download files** and the site's link; the published part. The hidden rendered description stays.
5. `PublishSteps.tsx`, the copy rows: the first row holds **Title**, **Tags** and **Description** side by side: a `flex flex-wrap items-center gap-x-6 gap-y-2` with the three `CopyRow`s. All three always show, also while the field is empty: then their buttons are disabled (`disabled={off || !data.title.trim()}`; `!data.tags.length`; `!data.description?.trim()`). Description keeps its two buttons, **Copy with formatting** and **Copy as Markdown**. A second row of the same kind holds **Profile title** and **What to know**, only with `data.withProfile`, disabled while empty in the same way.
6. `CopyRow` gets `role="group"` and `aria-label={name}`, so two buttons called **Copy** can be told apart by screen readers and tests.
**i18n:** none
**Tests:** `apps/web/src/pages/publishing/Checklist.test.tsx`: a line with a field is a link that doesn't change the address; adapt what looked for a button · e2e `e2e/publishing.e2e.ts`: the copy test finds its buttons through `publish.getByRole("group", { name: "Title", exact: true })` and `"Description"`; new test "publishing: the listing page's layout": on a listing without a description, the Description group shows with both its buttons disabled; at 1280 px the **Checklist** card has the same x and width as the **Listing** card and starts below its end, the first two lines of **Required** have the same y, the Title, Tags and Description groups have the same y, and it is above **Download files**; at 390 px the first two lines of **Required** are one under the other and the page doesn't scroll sideways (`hasHorizontalScroll`)
**Docs:** `wiki/Publishing.md`: "The listing's checklist": it comes after the **Listing** card at full width, its lines in two columns on a wide window and one on a narrow one (replace "It sits beside the form on wide screens and above it on narrower ones"); "Publish": the copy buttons come first (title, tags and description on one line, off while the field is empty), then **Download files** and the site's button · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12c --e2e e2e/publishing.e2e.ts e2e/ai-publishing.e2e.ts`
**Done when:** Listing and Checklist take the whole width; the checklist is right after Listing, in two columns from 1024 px up; Title, Tags and Description, each with its copy, are on one line above **Download files**, also when a field is empty
**Commit:** `feat(publishing): the listing page at full width, copies before the download`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (checks and e2e geometry test pass; screens not opened in a browser)

### Step 12d - A listing's files: the same file picker as the print setup and quotes
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 12c
**Read first:** `apps/web/src/components/SliceSetup.tsx` (Grep `const picker`, `toAdd` and `{picker}`; don't read the whole file, it is 58 KB) · `apps/web/src/pages/publishing/PublicationPage.tsx`, the `field-files` fieldset · `e2e/helpers.ts`, `addFile`
**Copy from:** `SliceSetup.tsx`, `picker` (label, `Combobox` and **Add** in a `flex gap-2` row: it moves into the new component as it is) · `apps/web/src/pages/publishing/PublicationPage.tsx`, the tag pills' `IconButton` (for the remove button)
**Scope:** the listing shows only the files added to it, never the list of all the project's files.
1. New `apps/web/src/components/FilePicker.tsx`: `FilePicker({ files, onAdd, disabled })`, `files: { path: string; label: string }[]` (the ones not added yet), `onAdd: (path: string) => void`. It is `SliceSetup`'s `picker` moved: `grid max-w-md gap-1.5`, a visible label tied to the `Combobox` with `useId`, the `Combobox`, a secondary `Button` with `Plus`, disabled while nothing is picked. It keeps the picked path in its own state and clears it after **Add**.
2. `SliceSetup.tsx`: `picker` becomes `<FilePicker files={files.filter((f) => !added.includes(f))} disabled={disabled} onAdd={(path) => …} />`, where `onAdd` finds the file, calls `keep(path, true)` and `setFile(f, true)`. The `toAdd` state goes. Print setup and quotes look and work as before.
3. `PublicationPage.tsx`, the `field-files` fieldset (keep its id, it is the checklist's target, and its legend **Files**): the checkboxes go. Without `readOnly`, a `FilePicker` with the `modelFiles` that are not in `values.files`; `onAdd` appends the path. Without model files in the project, the text `publishing:form.noFiles` stays instead of the picker.
4. Under it, the added files (`values.files`, in their order): a `<ul className="grid gap-1.5">`, one `<li>` per file, `flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5`, with the path (`min-w-0 wrap-anywhere`) and, without `readOnly`, an `IconButton` with `Trash2` (`size-4 text-bad`) that takes it out of the listing. A file the project no longer has is listed too, so it can be removed. With none added: `publishing:form.filesNone` in `text-muted`.
**i18n:** `common:filePicker.label` "Pick a file" · `common:filePicker.add` "Add" (both replace `projects:slicing.pickFile` and `projects:slicing.add`, which go: the `projects` texts may not be loaded on the listing page) · `publishing:form.filesRemove` "Remove {{file}}" · `publishing:form.filesNone` "No files added yet."
**Tests:** `apps/web/src/components/FilePicker.test.tsx` (new): Add is disabled with nothing picked, calls `onAdd` with the path and clears the field · e2e `e2e/publishing.e2e.ts`: the two `getByRole("checkbox", { name: "widget.stl" })` become `addFile(page.getByRole("group", { name: "Files", exact: true }), "widget.stl")`; new test: with two model files in the project, none is listed at first beyond the ones the listing has, an added file leaves the picker's options and shows as a row, **Remove** puts it back, and Save with a reload keeps the choice · e2e `e2e/project-slicing.e2e.ts` and `e2e/quote-slicing.e2e.ts` pass unchanged
**Docs:** `docs/design/components.md`: a `FilePicker` section (what it is, "adding a file of a project is always this; the added ones are rows below, the others are never listed", source file, used by `SliceSetup` and the listing) · `docs/dev/builder.md`, "Where to copy from": a row "Pick a file of a project" → `FilePicker` · `wiki/Publishing.md`, "The listing's texts and fields": **Files** is a file picker (**Pick a file**, **Add**) with the added files under it, each with a remove button, instead of checkboxes · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12d --e2e e2e/publishing.e2e.ts e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/quotes.e2e.ts`
**Done when:** the listing's **Files** has the print setup's picker; only added files are listed, each removable; print setup and quotes are unchanged
**Commit:** `feat(publishing): a listing's files use the print setup's file picker`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · FilePicker is a fieldset group and `addFile` scopes Add to it (the quote-slicing e2e hit two Add buttons since the tag field); screens not re-opened (builder checked 1280/390, light/dark)
### Step 12e - The project page's header: tags under the name, the owner beside the folder, and a Publish button
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** none
**Read first:** `apps/web/src/pages/projects/ProjectDetailPage.tsx` (`PublishingSection`, and `ProjectDetailPage` from `return (`) · `apps/web/src/pages/publishing/PublishingPage.tsx` (its columns) · `apps/web/src/lib/publishing.ts` · `apps/web/src/components/TagList.tsx`, `TagList`
**Copy from:** `ProjectDetailPage.tsx`, `PublishingSection`'s `create.mutate` (makes a listing and opens it) · `apps/web/src/pages/alerts/AlertDetailPage.tsx`, the `Link` with `search={{ … } as never}` (a link to a filtered page)
**Scope:**
1. Tags: they leave the two places in the page's body (the column beside the preview, and under the cost cards) and go in the `PageHeader`'s `description`, under the name: `<span className="flex max-w-prose flex-wrap items-center gap-2">` with the `ArchivedBadge` when archived, then `<TagList tags={tags} />`. The `description` is passed only when the project is archived, or has tags and `useTagsEnabled()` is on: else no empty line shows. `max-w-prose` keeps many tags from pushing the buttons to a line of their own.
2. Owner: the folder's `<p>` and the owner's `<p>` become one, `-mt-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 wrap-anywhere text-muted`: first the folder with its **Offline** badge (a `span`, `inline-flex flex-wrap items-center gap-2`), then the owner's text in a `span`. Each shows under its condition of today; with neither, no `<p>`.
3. The **Publishing** section goes (`PublishingSection` with it). New `PublishButton({ project })` in the same file, drawn in the header's `actions` between **Edit** and `ArchiveActions` (split their `Write` in two, each with today's props), only with `publishingEnabled`. It reads `usePublications()`; while that has no data it draws nothing, so the wrong button never flashes.
   - The project has a listing: a `Link` to `/publishing` with `className={buttonClass("secondary")}`, text `nav:items.publishing.label` ("Publishing"), and the list filtered to this project (Scope 4). Also for a person who can only read.
   - It has none: inside `<Write can="projects" when={project.canEdit}>`, and only when the project isn't archived and `usePlatforms()` gave a platform: a secondary `Button` **Publish** (`busy={create.isPending}`) that makes the listing on the first platform and opens `/publishing/$id`. When it fails, `<p role="alert" className="text-bad">` after the button.
4. The filter is exact: `search={{ number: `${project.number}..${project.number}` } as never}`. In `PublishingPage.tsx` the `number` column (already `numeric`) gets `filterValue: (r) => r.projectNumber ?? 0`, so **Filters & Order** has a # range as on the other numbered lists. Example: project 12 opens `/publishing?number=12..12` and lists its listings only. Not the name: "Widget" would also list "Widget B".
5. `const linkButton` in `ProjectDetailPage.tsx` becomes `` `${buttonClass("secondary")} whitespace-nowrap` ``, so Edit, Publish and Archive look the same. `usePublicationsOfProject` goes from `lib/publishing.ts` when nothing uses it.
**i18n:** `publishing:project.publish` "Publish" · `publishing:project.failed` "Couldn't start the listing." · gone: `publishing:project.title`, `publishing:project.prepare`, `publishing:project.missing`
**Tests:** e2e `e2e/publishing.e2e.ts`: in "add two projects, open one from its page, remove a listing", the project's page has the **Publishing** link, which opens the list with "Widget A" and without "Widget B"; after the removal the page shows the button **Publish** (exact), which opens a new listing; new test: with a listing of "Widget" and one of "Widget B", the link on "Widget" lists one row; the order of the header is Edit, Publish, Archive; a viewer sees **Publishing** on a project with a listing and nothing on one without; with the module off neither shows · e2e `e2e/project-folder.e2e.ts` or a new test in `e2e/tags-edit.e2e.ts`: a project with a folder, an owner and two tags at 1280 px: the tags are under the name and above the folder, and the owner has the folder's y; at 390 px the page doesn't scroll sideways
**Docs:** `wiki/Projects.md`, "Project details": the buttons' list gets **Publish** / **Publishing** between Edit and Archive (when each shows and what it does), the paragraph "Under the name" says tags, then folder and owner on one line; "Cost cards" loses "Below them, the project's tags."; the section "### Publishing" goes · `wiki/Publishing.md`: "Publishing list" says a project's **Publish** button starts a listing, and **Publishing** opens the list filtered to it; the # range filter · search `wiki/` and `docs/` for "Prepare for publishing" and "Publishing section" · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12e --e2e e2e/publishing.e2e.ts e2e/project-folder.e2e.ts e2e/project-empty-cards.e2e.ts e2e/project-gallery.e2e.ts e2e/mobile-detail.e2e.ts e2e/tags-edit.e2e.ts e2e/tags-lists.e2e.ts e2e/archive.e2e.ts`
**Done when:** a project's page shows its tags under its name and its owner on the folder's line; publishing is one button between Edit and Archive: **Publish** opens a new listing, **Publishing** opens the list with that project's listings only; there is no Publishing section
**Commit:** `feat(projects): tags, owner and Publish in the project page's header`
**Handoff:** -
**Fix list:** -
**Verify log:** 
- Round 1 · verified · small fixes · stale router comment; checks re-run (e2e 78 passed, default limits); screens not re-opened, builder looked at 1280/390 light/dark

### Step 12f - The space between a page's cards comes from their container: the project and client pages
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 12e
**Read first:** `apps/web/src/components/Collapsible.tsx` and `Section.tsx` · `apps/web/src/pages/projects/ProjectDetailPage.tsx`, from `return (` · `apps/web/src/pages/clients/ClientDetailPage.tsx`
**Copy from:** `apps/web/src/pages/prints/PrintDetailPage.tsx`, its `grid gap-6`
**Scope:** why the Publishing section touched the card above it: `Collapsible` brings its own `mt-6`, `Section` brings none, so a page that relies on the cards' margins breaks with the first card that has none. From here a card has no outer margin; the container spaces them (`gap-6` on an item's page). Step 12g makes it a checked rule.
1. `Collapsible.tsx`: the default of `className` is `""`, no longer `"mt-6"`; its comment says the container gives the space. The other pages' `className=""` stay as they are (no effect, not this step). `AiPromptDialog.tsx` loses its `className="mt-0"`.
2. `ProjectDetailPage.tsx`: everything after the folder and owner line goes in one `<div className="grid grid-cols-1 gap-6">` (`grid-cols-1`, so a wide list can't push the page wider). The cost cards' row loses its `mt-6`, the column beside the preview its `[&>section]:mt-0`. A card that draws nothing (no prints, no quotes) leaves no gap: it must return `null`, not an empty `div`.
3. `ProjectFolder.tsx`, `MissingFolderBanner`: `mb-4` goes, it is inside the container. `ProjectFiles.tsx`: both `Collapsible`s lose `mt-6` (the drop outline stays).
4. `QuotesTable.tsx` and `OrdersTable.tsx`: the `<section>` drawn with a `title` loses `mt-6`. `ClientDetailPage.tsx`: its card and the two tables go in a `grid grid-cols-1 gap-6`.
5. `SliceSetup.tsx`: in `defaultsSection` with `fold`, the two `Collapsible`s lose `mb-3` and stand with the buttons' row in a `grid gap-3`. Its other three `Collapsible`s are in a `space-y-4`, which spaces them now.
**i18n:** none
**Tests:** e2e `e2e/project-empty-cards.e2e.ts`: a new test, at 375 and 1440 px: a project with a folder, an info text, a print and a quote: the space between each two cards that follow each other (Project info, Prints, Saved quotes, Files) is 24 px, by `boundingBox`, ±1 · the specs in Checks pass unchanged
**Docs:** none here: Step 12g writes the rule · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12f --e2e e2e/project-empty-cards.e2e.ts e2e/collapsible-card.e2e.ts e2e/project-files.e2e.ts e2e/project-folder.e2e.ts e2e/project-gallery.e2e.ts e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/clients.e2e.ts e2e/mobile-detail.e2e.ts e2e/ai-project.e2e.ts`
**Done when:** the cards of a project's and a client's page are 24 px apart, whatever cards show; no card brings its own outer margin there
**Commit:** `fix(web): the container spaces a page's cards, not each card`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · restored the three e2e tests the builder had deleted from project-empty-cards.e2e.ts; new gap test appended (screens judged by the 24 px gap test, not looked at by eye)

### Step 12g - The spacing rule in the design system, checked: no card brings a margin, no two cards touch
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 12c, 12e and 12f
**Read first:** `scripts/design-check.mjs` and `scripts/design-check.test.mjs` · `docs/design/patterns.md` · `docs/design/foundations.md`, Spacing · `e2e/helpers.ts`, `ROUTES`, `seedRichProject`
**Copy from:** `scripts/design-check.mjs`, `inputTags` (a tag's text over several lines) and the `input-style` rule · `e2e/list-cards.e2e.ts`, its `for (const width of WIDTHS)` test (one page after the other, the route in the message)
**Scope:**
1. `design-check.mjs`: `inputTags(text)` becomes `tagsNamed(text, name)`, used for `<input` as today. New rule `card-margin`: a `<Collapsible` or `<Section` tag, or a `<section` tag in `apps/web/src/pages/`, whose text has a class with a top margin (`/(?<![\w-])mt-(?!0\b)[\w.[\]]+/`; for `Collapsible` and `Section` also `mb-` and `my-`). `scroll-mt-4` is not one. A `<section` with `border-t` is let through: it is a part inside a card, under a line. `design-ok: <reason>` exempts as for the other rules. Hint: "the container spaces cards: `grid gap-6` on an item's page, `grid gap-4` in settings and forms (docs/design/patterns.md, Page spacing)".
2. Fix what the rule finds: `OrderDetailPage.tsx` (Prints and Emails) and `SpoolDetailPage.tsx` (`SpoolUse`'s two sections): the page's cards and these go in a `grid grid-cols-1 gap-6`, without `mt-6`. `IntegrationFormPage.tsx`'s `mt-10`: the same with its container; a `design-ok` only if the login part isn't beside other cards. Anything else it finds: the same fix.
3. New `e2e/page-spacing.e2e.ts`, for what a static check can't see (a card dropped in a page without a container, the error of Step 8b): at 390 and 1280 px, over `ROUTES` plus a project's page, a listing's, a client's, an order's and a spool's, seeded through the API with the publishing module on: take every visible `main section` with a top and a bottom border; for each two that are not inside one another and overlap sideways, with one starting below the other's end, the space between them is at least 12 px. The message names the route and both cards' headings. A finding is fixed in the page with its container.
4. `docs/design/patterns.md`: a new first section "Page spacing": a page is the `PageHeader`, then one container with the cards; the container gives the space, a card never has an outer margin; the table: an item's page `grid grid-cols-1 gap-6`, settings pages and forms `grid gap-4` (halves in `cardGrid`), rows in a card `gap-1.5` to `gap-4`; the wrong and the right code, four lines each, with the Publishing section as the example; a new card goes **inside** the container, never after it.
5. `docs/design/foundations.md`, Spacing: `space-4` between the cards of settings and forms, `space-6` also between the cards of an item's page. `docs/design/components.md`, Section and Collapsible: "no outer margin: the page's container spaces it (Patterns, Page spacing)". `docs/design/README.md`: the rule in "Using this system in code", with `card-margin` in the list of what `pnpm design:check` fails on.
6. `docs/dev/builder.md`: a row "A new card on a page" (inside the page's `grid gap-…` container) and a line in "Mistakes seen". `CLAUDE.md`, the golden rule "The design system is `docs/design/`": one sentence, "The container spaces a page's cards (`grid gap-6` on an item's page, `gap-4` in settings and forms); a card never brings an outer margin."
**i18n:** none
**Tests:** `scripts/design-check.test.mjs`: `card-margin` fails `<Collapsible className="mt-6">`, the same over several lines, a template literal with `mt-6`, and a page's `<section className="mt-6">`; it passes `mt-0`, `scroll-mt-4`, a `<section` with `border-t`, a `design-ok` line and an `mt-2` on another tag inside the card; the `input-style` tests pass unchanged · e2e `e2e/page-spacing.e2e.ts`: Scope 3; check once that it catches the error: take the container's gap off the project's page, see it fail, put it back, and say so in the Handoff
**Docs:** Scope 4 to 6 · `wiki/`: none (no text of the app changes) · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12g --e2e e2e/page-spacing.e2e.ts e2e/orders.e2e.ts e2e/integrations-edit.e2e.ts e2e/integrations-add.e2e.ts e2e/mobile-detail.e2e.ts`
**Done when:** `pnpm design:check` fails on a card with its own margin; the e2e spec fails when two cards touch, on every page of the list; the rule is in the design system, the builder's cookbook and CLAUDE.md
**Commit:** `feat(design): a page's cards are spaced by their container, and it is checked`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `card-margin` no longer matches longer tag names (`<SectionRow`); the e2e sweep also counts sections on the page's level (a list's titled section, an order's Prints), and the project is seeded with a description: the project page's gap taken off now fails it ("Project info and Orders: 0 px"). Looked at: order and spool pages, 1280 and 390, light and dark

### Step 12h - The publishing list like every other list: the trash icon, and ticked rows deleted together
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Step 12e
**Read first:** `apps/web/src/pages/publishing/PublishingPage.tsx` (after Step 12e its # column has a filter) · `apps/web/src/pages/settings/TagsPage.tsx`, `TagBar`, `deleteText` and the `DataTable` · `apps/web/src/components/ArchiveActions.tsx`, `BulkBar` (how the bar of the other lists looks) · `apps/web/src/lib/tags.ts`, `useDeleteTag`
**Copy from:** `TagsPage.tsx`, `TagBar` (it moves into the shared component) and its `select={{ … }}` · `TagsPage.tsx`, the delete `IconButton` of its `actions` column · `apps/web/src/lib/tags.ts`, `useDeleteTag` (several ids, gives back the ones that failed)
**Scope:** listings can't be archived, so `archiveColumn` and `/api/bulk` (ADR-0018's kinds) don't fit; the list uses `DataTable`'s `select`, as Settings → Tags does. No API change: each listing goes with its own `DELETE /api/publications/:id`.
1. New `apps/web/src/components/DeleteBar.tsx`, the bar for a list whose rows can only be deleted: `DeleteBar({ rows, clear, done, title, description, remove, busy })`, `rows`, `clear` and `done` as `DataTable`'s `select.bar` gives them, `title` and `description` strings for the confirm, `remove: (ids: string[]) => Promise<string[]>` (the ids that failed). It is `TagBar` made general:
   - the `SelectionBar` with one **secondary** `Button`, `common:bulk.actions.delete` with the count ("Delete 3"), the same as `BulkBar`'s; `danger` is only for the confirm's button;
   - the `ConfirmDialog` (`destructive`, `busy`, `confirmLabel` `common:archive.actions.delete`);
   - the `SelectionResult`: `common:bulk.deleted` ("Deleted 2 of 3"), and when some failed `common:bulk.failed` with their names under it; those rows stay ticked (`done(failed)`).
2. `TagsPage.tsx`: `TagBar` keeps only what is about tags (the usage, `title` from `deleteTitle`/`deleteMany`, `description` from `deleteText`) and draws a `DeleteBar`.
3. `lib/publishing.ts`, `useRemovePublication`: takes `ids: string[]` and gives back the failed ones, as `useDeleteTag` does.
4. `PublishingPage.tsx`, the `actions` column: `header: t("common:table.actions")`, `rowActions: "corner"`, and for a row with `canEdit` an `IconButton` (`ghost`, `label={t("publishing:delete.named", { name: r.projectName })}`) with `<Trash2 className="size-4 text-bad" aria-hidden />`. The **Remove** text button goes. Its confirm: `publishing:delete.title`, `publishing:delete.body` with count 1, `confirmLabel` `common:archive.actions.delete`; when the delete failed (the call gives the id back) it stays open with `common:archive.errors.generic` as `role="alert"`.
5. `PublishingPage.tsx`, the `DataTable`: `select={{ can: useCan("projects", "manage"), name: (r) => r.projectName, when: (r) => r.canEdit, bar: (s) => <…> }}` (call the hook at the top of the component), the bar a `DeleteBar` with `publishing:delete.many` and `publishing:delete.body`. **Manage** on Projects, as for every bulk action (`wiki/Archive-and-Delete.md`); a row the person can't change has its checkbox off. The page's `notice` ("3 projects added.") stays.
**i18n:** `common:bulk.failed_one` "{{count, number}} item couldn't be deleted. It stays selected:" · `common:bulk.failed_other` "{{count, number}} items couldn't be deleted. They stay selected:" · `publishing:delete.named` "Delete the listing of {{name}}" · `publishing:delete.title` "Delete the listing of {{name}}?" (names the listing, so nobody thinks the project goes) · `publishing:delete.many_one` "Delete {{count, number}} listing?" · `publishing:delete.many_other` "Delete {{count, number}} listings?" · `publishing:delete.body_one` "The listing's texts, image choices and checklist are deleted. The project, its files and the page on the site stay." · `publishing:delete.body_other` "The listings' texts, image choices and checklists are deleted. The projects, their files and the pages on the site stay." · gone: `publishing:remove.*`, `tags:manage.bulk.*`
**Tests:** `apps/web/src/components/DeleteBar.test.tsx` (new): the button says "Delete 2"; the confirm calls `remove` with both ids; one failed shows "Deleted 1 of 2" and its name, and `done` gets its id · e2e `e2e/publishing.e2e.ts`: the test that removes a listing uses the icon ("Delete the listing of Widget A") and the new texts; new test: three listings, tick two, "2 selected", "Delete 2", confirm, "Deleted 2 of 2", the third is still there and so are the three projects; the reader's test also finds no checkbox and no trash icon · e2e `e2e/tags-manage.e2e.ts`: the bar's button is "Delete 3" and the result "Deleted 3 of 3"
**Docs:** `docs/design/components.md`, "Archive, restore and delete": `DeleteBar` (what it is, `archiveColumn` for what can be archived, `DeleteBar` through `select` for what can only be deleted, source file) · `wiki/Publishing.md`, "Publishing list": the trash icon and its question instead of **Remove**; ticking rows and **Delete 2**, needs **Manage** on Projects · `wiki/Archive-and-Delete.md`, "Bulk actions": tags and listings can only be deleted, not archived · `wiki/Tags.md`: only if a text it quotes changed · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12h --e2e e2e/publishing.e2e.ts e2e/tags-manage.e2e.ts e2e/ai-publishing.e2e.ts`
**Done when:** the publishing list has the red trash icon in the corner of each row and no text button; its rows can be ticked and deleted together, with the same bar, confirm and result as in Settings → Tags
**Commit:** `feat(publishing): the trash icon and bulk delete in the publishing list`
**Handoff:**
- -
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (checks and code read; screens not re-opened, same components as Tags)

### Step 12i - The rule for a list's row actions and bulk actions, in the design system and checked
**Status:** verified
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 12g and 12h
**Read first:** `scripts/design-check.mjs` and its test (after Step 12g it has `tagsNamed` and `card-margin`) · `docs/design/components.md`, DataTable, IconButton, List bar and selection · `docs/design/patterns.md`, "Lists: `DataTable`" · `apps/web/src/pages/settings/AiPage.tsx`, the `actions` column
**Copy from:** `apps/web/src/pages/settings/TemplatesTable.tsx`, its `actions` column (Pencil, Star, Trash2 in a corner) · `apps/web/src/pages/settings/TagsPage.tsx`, the `IconButton`s of its `actions` column · `scripts/design-check.mjs`, the `menu-trigger` rule and its tests
**Scope:** why it happened: the docs say `corner` for icons and `row` for texts, but not which action gets which, so **Remove** became a text button.
1. `design-check.mjs`, rule `row-delete`: from a line with `rowActions:` to the end of that column (the first later line indented less than it), a line with a `t("…")` key that contains `remove` or `delete` (any case) fails, unless the line has `label=` (an `IconButton`'s or an `aria-label`). Hint: "deleting a row is an `IconButton` with a red `Trash2` in the corner (docs/design/patterns.md, Lists)". `design-ok: <reason>` exempts, as for the other rules.
2. Same file, rule `trash-color`: a line with `<Trash2` and without `text-bad` fails. Hint: "the trash icon is `text-bad` everywhere".
3. Fix what they find. `AiPage.tsx`: the three text buttons become `IconButton`s in a `rowActions: "corner"` column, `Pencil`, `Star` (not on the default one, `busy` as now) and `Trash2 text-bad`, in a `flex items-center justify-end gap-1`. `ScanPage.tsx`: **Edit** and the suggestion stay text buttons in the `row` column, **Remove** becomes an `IconButton` with the same label at the end of the row. `TagsPage.tsx` and `AccountingPage.tsx`: `text-bad` on their `Trash2`. `AlertsPage.tsx`: **Remove snooze** deletes nothing, so a `design-ok: ends a snooze, deletes nothing` comment. Anything else found: the same fix.
4. `docs/design/patterns.md`, "Lists: `DataTable`", two new points. **Row actions:** edit, duplicate, make default, archive and delete are icon buttons in the `corner`, always in this order and with these icons (`Pencil`, `Copy`, `Star`, `Archive`/`ArchiveRestore`, `Trash2 text-bad` last), each with a label that names the row ("Delete {{name}}"); a text button (`row`) is only for an action that has no known icon, such as **Log done** or **Accept**; deleting is never a text button in a list. **Ticked rows:** a module's list, and a settings list that can grow long (tags, hub machines), lets rows be ticked: `archiveColumn` when they can be archived (it brings the bar), else `select` with a `DeleteBar`; a short settings table (roles, templates, AI connections, project folders) may go without. The bar's buttons are secondary with the count ("Delete 3"), the right is **Manage** on the module, the result is `SelectionResult`. Copy: `ClientsPage.tsx` (archive), `PublishingPage.tsx` (delete only).
5. `docs/design/components.md`: DataTable's "Row actions" says the same in one line and links the pattern, plus a line "Ticked rows"; IconButton: the trash icon is always `text-bad`. `docs/design/README.md`: the two rules in the list of what `pnpm design:check` fails on.
6. `docs/dev/builder.md`: the row "A list or table" names the trash icon and the ticked rows; a row "Delete rows of a list" → `PublishingPage.tsx`; a line in "Mistakes seen" (a text **Remove** in a list's row, and a new list without ticked rows). `CLAUDE.md`, the golden rule "Every list is a `DataTable`": after "Row actions are a column with `rowActions` …", add: "Deleting a row is always the red trash icon in the corner, never a text button; a module's list lets rows be ticked and acted on together (`archiveColumn`, or `select` with `DeleteBar` when rows can't be archived)."
**i18n:** `ai:actions.editNamed` "Edit {{name}}" · `ai:actions.makeDefaultNamed` "Make {{name}} the default" · `ai:actions.deleteNamed` "Delete {{name}}" · gone when unused: `ai:actions.edit`, `ai:actions.makeDefault`
**Tests:** `scripts/design-check.test.mjs`: `row-delete` fails a text `Button` with `t("x:remove.action")` in a `rowActions` column, in one line and over several; it passes an `IconButton` with `label={t("x:deleteNamed", …)}`, the same key outside a `rowActions` column (a confirm), and a `design-ok` line; `trash-color` fails `<Trash2 className="size-4" />` and passes one with `text-bad`, also through `cx(…)` · e2e `e2e/ai-settings.e2e.ts`: edit, make default and delete by the new labels · e2e `e2e/scan.e2e.ts` passes unchanged
**Docs:** Scope 4 to 6 · `wiki/AI-Settings.md`, "Connections": the row actions are icons (edit, make default, delete) · `wiki/Filament.md`: **Remove** of a scanned line is the trash icon · screenshots: Step 14
**Checks:** `pnpm check:changed --step 12i --e2e e2e/ai-settings.e2e.ts e2e/scan.e2e.ts e2e/tags-manage.e2e.ts e2e/publishing.e2e.ts e2e/accounting-settings.e2e.ts e2e/alert-view.e2e.ts`
**Done when:** `pnpm design:check` fails on a text delete button in a list's row and on a trash icon that isn't red; no list in the app has either; the rule is in the design system, the builder's cookbook and CLAUDE.md
**Commit:** `feat(design): row and bulk actions look the same in every list, and it is checked`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · `row-delete` no longer passes on a neighbour line's `label=` (only `label=`/`title=` on the line itself, two tests added), the e2e checks the star leaves the new default, a sentence break in CLAUDE.md, a builder.md mistake line; looked at AI settings and Scan codes at 1280/390, light and dark

### Step 13 - Closing: 6.9.0's screens (Steps 1 to 12b), the sideways test and new screenshots
**Status:** verified
**Closing step:** yes (6.9.0's last step: every new 6.9.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 1 to 12 (1b, 4b, 4c, 4d, 4e, 5b, 5c, 5d, 5e, 5f, 5g, 5h, 5i, 5j, 5k, 6b, 8b, 9b, 9c, 10b and 12b included)
**Read first:** `e2e/list-cards.e2e.ts` (`LIST_ROUTES`, `seedLong`, the `for (const width of WIDTHS)` test) · `scripts/screenshots.shot.ts` · `packages/core/src/wikiRoutes.ts` · the Docs lines of Steps 2 to 12b
**Copy from:** `scripts/screenshots.shot.ts`, the `clients` shots (a list, an item, seeded data)
**Scope:** Steps 1, 1b, 3, 4c, 4d, 5g, 6, 6b, 7 and 10 change no screen. Step 2 adds Settings → AI (a list and its dialog) and two rights in the role form; Steps 4 and 5 add the AI menu, the draft dialog and the suggested tags to the project form; Step 4b makes the two AI buttons **AI Info** and **AI Tags**, secondary buttons with an icon; Step 4e shows the prompt, editable, before anything is sent; Step 5e fills each tag with its color; Step 5f keeps a list on one line whatever its tags, with "+x" for the ones that don't fit; Step 5g adds a right to the role form; Step 5h adds Settings → Tags (a list, its dialog and its bulk delete); Step 5i makes the tag field of every form one searchable field under the item's own tags; Steps 5j and 5k add tags to the lists and pages of quotes, orders and users; Step 5b lines up the (i) of the switches in Settings → General, the user and role forms, a hub machine and the document editor; Step 5c keeps the buttons of the AI connection dialog on one line; Step 5d moves the AI switch to Settings → General, below Hub, and shows the AI tab only while it is on; Steps 8 and 8b add the Publishing page, its menu item, its switch in Settings → General and the project page's section; Steps 9, 9b, 9c and 10b make the listing page (form, images, checklist, publish section); Steps 11 and 12 add AI to it; Step 12b puts the tabs that don't fit a narrow window under **More**, on every page with tabs (its tests are in `e2e/settings-tabs.e2e.ts`). No app change is planned: a fix is only what the tests find.
1. `LIST_ROUTES` gets `/publishing` and `/settings/ai` (`/settings/tags` is there since Step 5h), and the listing page joins the item pages; `seedLong` turns the module on and makes a listing and an AI connection with long names (AI must be on, Step 5d, or `/settings/ai` lands on General). Check with `grep -rl "<DataTable" apps/web/src/pages`.
2. Run `e2e/list-cards.e2e.ts`, `e2e/app.e2e.ts`, `e2e/settings-tabs.e2e.ts`, `e2e/ai-settings.e2e.ts`, `e2e/ai-project.e2e.ts`, `e2e/ai-publishing.e2e.ts`, `e2e/publishing.e2e.ts`, `e2e/tags-lists.e2e.ts`, `e2e/tags-setting.e2e.ts`, `e2e/tags-manage.e2e.ts` and `e2e/tags-edit.e2e.ts`. At 390 px the listing page is one column with the checklist on top. A failure: fix it in the page when it is a class or a column setting; anything bigger goes in the Doubts.
3. Shots: `wiki-tags`, `wiki-ai-settings`, `wiki-ai-prompt`, `wiki-ai-draft`, `publishing`, `wiki-listing`, `wiki-listing-images`, `wiki-listing-checklist`, with AI on, a few tags in different colors on the seeded rows, and a seeded project that has photos and a listing near ready (no real site pictures or logos). Then `pnpm screenshots`, and commit only the images that changed.
4. The wiki pages Steps 2 to 12b changed match the new pictures, and each new picture is shown on its page with an alt text; fix a stale line where it is.
**i18n:** none
**Tests:** e2e: the eleven specs above, passing
**Docs:** what Scope 3 and 4 find in `wiki/`, `docs/` and README · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 13 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts e2e/settings-tabs.e2e.ts e2e/ai-settings.e2e.ts e2e/ai-project.e2e.ts e2e/ai-publishing.e2e.ts e2e/publishing.e2e.ts e2e/tags-lists.e2e.ts e2e/tags-setting.e2e.ts e2e/tags-manage.e2e.ts e2e/tags-edit.e2e.ts`, then `pnpm wiki:check --strict`
**Done when:** no list scrolls sideways at 390, 768, 1280 and 1440 px, the new ones included; no row of tabs scrolls sideways, and those that don't fit are under **More**; the (i) of each switch in Settings → General is level with its label; the AI tab shows only with the AI switch on; no list breaks into several lines because of its tags; an edit page shows only its item's tags; `docs/images` shows 6.9.0's screens; `pnpm wiki:check --strict` passes
**Commit:** `test(lists): 6.9.0's screens, the sideways test and new screenshots`
**Handoff:**
-
**Fix list:** -
**Verify log:**
- Round 1 · verified · clean · nothing (diff read, 11 e2e specs 133 passed at TEST_TIMEOUT=120000, wiki:check --strict, new shots looked at)

### Step 14 - Closing: the listing and project pages and the lists' actions (Steps 12c to 12i), the sideways test and new screenshots
**Status:** verified
**Closing step:** yes (6.9.0's last step: every new 6.9.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 12c, 12d, 12e, 12f, 12g, 12h, 12i and 13
**Read first:** `e2e/list-cards.e2e.ts` (`LIST_ROUTES`, `seedLong`) · `scripts/screenshots.shot.ts` · the Docs lines of Steps 12c to 12i
**Copy from:** Step 13's shots in `scripts/screenshots.shot.ts` (`publishing`, `wiki-listing`, `wiki-listing-checklist`)
**Scope:** Step 13 was already being built when Steps 12c to 12i were planned, so it covers 6.9.0 up to Step 12b and this one covers the rest. Step 12c puts the listing page in one column (Listing, Checklist in two columns from 1024 px, Print profile, Images, Publish) and the copies before the download; Step 12d gives the listing's files the print setup's picker (`FilePicker`), which print setup and quotes now share; Step 12e puts a project's tags under its name, its owner beside the folder, and one **Publish** or **Publishing** button in the header instead of the section, and adds a # filter to the publishing list; Steps 12f and 12g space the cards of a page by their container (project, client, order, spool); Step 12h gives the publishing list the trash icon and ticked rows with **Delete 2** (`DeleteBar`, which Settings → Tags shares); Step 12i makes the row actions of Settings → AI icons, and **Remove** of a scanned line and the trash icons of Tags and Accounting red icons. No app change is planned: a fix is only what the tests find.
1. Run the specs in Checks. In a test Step 13 wrote, the checklist is no longer on top at 390 px but after the **Listing** card: change that expectation. `seedLong`'s project has long tags, an owner's name and a folder, so its header is checked for sideways scrolling too. A failure: fix it in the page when it is a class or a column setting; anything bigger goes in the Doubts.
2. Shots: the seeded project of the `project` shot has two tags and the publishing module on, and the listing's shots show two added files. Then `pnpm screenshots`, and commit only the images that changed (expected: the project's page, the listing's, the publishing list, Settings → AI, Tags and Accounting, the scan page, a client's or an order's if shown).
3. `wiki/Publishing.md`, `wiki/Projects.md`, the design docs and README match the new pictures; fix a stale line where it is.
**i18n:** none
**Tests:** e2e: the specs in Checks, passing
**Docs:** what Scope 3 finds · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 14 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts e2e/page-spacing.e2e.ts e2e/publishing.e2e.ts e2e/ai-publishing.e2e.ts e2e/project-slicing.e2e.ts e2e/quote-slicing.e2e.ts e2e/project-empty-cards.e2e.ts e2e/project-folder.e2e.ts e2e/tags-edit.e2e.ts e2e/clients.e2e.ts e2e/orders.e2e.ts e2e/tags-manage.e2e.ts e2e/ai-settings.e2e.ts e2e/scan.e2e.ts`, then `pnpm wiki:check --strict`
**Done when:** no page scrolls sideways at 390, 768, 1280 and 1440 px; no two cards touch; `docs/images` shows the listing's and the project's page as Steps 12c to 12g leave them, and the lists with the icons of Steps 12h and 12i; `pnpm wiki:check --strict` passes
**Commit:** `test(lists): the listing and project pages, and new screenshots`
**Handoff:** -
**Fix list:** -
**Verify log:**
- Round 1 · verified · small fixes · the tag picker's pill pushed a form sideways at 390 px with a long tag; the long-values test now gives its project a folder and an owner and checks its edit page. Looked at the project, its edit page and the listing at 1280 and 390 px, light and dark.

### Release 6.9.0 - Docs, push & stable release
**Status:** verified
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.9.0`: CHANGELOG (everything since 6.8.0), version `6.9.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update`, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.9.0` on `main`. Check the run, the release and the wiki.
**Done when:** Steps 1 to 14 are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
