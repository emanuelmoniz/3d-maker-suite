# 3D Maker Suite - Plan 6.9.0 (open plan)

6.9.0 adds an AI connection (Settings → AI) and the Publishing module (MakerWorld first): Steps 1 to 13. 6.8.0 shipped as its verified steps (alpha.1 and alpha.2 first, then the stable release) and is in its release commit, `git show bad0deeadb700370be1946bf5aab0875956eed4d:PLAN.md`.

Only the plan in progress lives here. Earlier plans: 6.7.0 is in its release commit, `git show 4b5627b4a935f4e5e9ab6085e09708d261757553:PLAN.md`; 6.6.0 is in `git show 512acbd99bd3e7ae8ada7acb3c16fcfadc0124d0:PLAN.md`; 4.1.0 to 6.5.0 were removed on 2026-12-16, `git show b9acda840c26a709211436fe2c0b3498bfb273f0:PLAN.md`. Hardware tests still to run are in `plans/real-world-tests.md` (R1 to R17).

## Summary

<!-- steps:start (written by `pnpm step --table` from the steps below; don't edit by hand) -->

| Step | Title | Status | Local builder | Effort | Claude builder | Effort | Verifier | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Release 6.9.0 | Docs, push & stable release | todo | none | - | Haiku | Low | none | - |
| 13 | Closing: 6.9.0's screens (Steps 1 to 12), the sideways test and new screenshots | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 12 | AI looks at a listing's photos: a render, blurry, cut off, other colors | todo | none | - | Sonnet | High | Opus | High |
| 11 | AI in a listing: title ideas, description, tags and the profile's text | todo | Qwen | high | Sonnet | Medium | Opus | High |
| 10b | A listing: copy each text, download the files, mark as published | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 10 | Publishing: download a listing's files, and mark it published (API) | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9c | A listing's checklist | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9b | A listing's images: cover, real photos, profile photos and renders | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 9 | A listing's page: its texts and fields | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8b | Publishing: pick the projects to publish, and the project page's Publishing section | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 8 | Publishing: the module's switch, menu item and list | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 7 | Publishing: the listings (tables and API) | todo | none | - | Opus | High | Opus | High |
| 6b | Publishing: MakerWorld's rules | todo | Qwen | high | Sonnet | Medium | Opus | High |
| 6 | Publishing: a platform's definition and its checks (core) | todo | none | - | Opus | High | Opus | High |
| 5d | The AI switch in Settings → General, below Hub: off hides the AI tab and turns every AI function off | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
| 5c | Add connection: "Load models" stays on one line | todo | Qwen | low | Haiku | Low | Sonnet | Medium |
| 5b | Settings: the (i) of a switch lines up with its label | todo | Qwen | high | Sonnet | Medium | Sonnet | Medium |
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

### Step 5b - Settings: the (i) of a switch lines up with its label
**Status:** todo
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
**Verify log:** -

### Step 5c - Add connection: "Load models" stays on one line
**Status:** todo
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
**Verify log:** -

### Step 5d - The AI switch in Settings → General, below Hub: off hides the AI tab and turns every AI function off
**Status:** todo
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 4, 5b and 5c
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
- e2e `e2e/ai-project.e2e.ts`: in one test, turn the switch off in General (a click in the app, no reload in between) and open the project's edit form through the menu: no **AI** button.
- e2e `e2e/settings-tabs.e2e.ts`: the test that expects `ALL_TABS` turns AI on first; Step 5b's alignment test covers the **AI** switch too.
- e2e `e2e/list-cards.e2e.ts`, `seedLongAdmin`: turn AI on before it adds the connection, or `/settings/ai` lands on General and the list isn't tested.
**Docs:** `wiki/Settings-General.md`: a row **AI** after **Hub** in the General table (default Off), **AI** in "Who can use it" (**AI settings**), the tab list's sentence (Hub, Accounting, Documents and AI also need their switch on), and a new `### AI` section between Hub and Accounting (what on and off do, nothing is deleted) · `wiki/AI-Settings.md`: the intro, "AI help" (now: turn it on in Settings → General, link to the new section), "Where AI shows", a first step in both "Common tasks", and a "Problems and fixes" row "There is no **AI** tab" · `wiki/Roles.md` (**AI settings**) · `wiki/Projects.md` (Project info) · `wiki/Configuration.md` (the Settings → General line) · README's AI line · `docs/architecture.md` "AI connections" (test and models: 409 `ai_off`) · ADR-0031 (amended by Step 5d: the switch is in General, off calls no model) · `plans/real-world-tests.md` R18 ("with AI on") · the name **AI help** for the switch is gone: `grep -rn "AI help" wiki docs README.md plans/real-world-tests.md apps` leaves only sentences that aren't about the switch · screenshots: Step 13
**Checks:** `pnpm check:changed --step 5d --e2e e2e/ai-settings.e2e.ts e2e/ai-project.e2e.ts e2e/settings-tabs.e2e.ts e2e/accounting-settings.e2e.ts e2e/list-cards.e2e.ts`
**Done when:** the **AI** switch is in Settings → General right below **Hub**, for who has **AI settings**; off, there is no AI tab, no AI button on any page and no call to a model server; on again, the tab and the saved connections are back; both without a reload
**Commit:** `feat(ai): the AI switch in Settings → General, with the AI tab behind it`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 6 - Publishing: a platform's definition and its checks (core)
**Status:** todo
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
**Verify log:** -

### Step 6b - Publishing: MakerWorld's rules
**Status:** todo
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
**Verify log:** -

### Step 7 - Publishing: the listings (tables and API)
**Status:** todo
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
**Verify log:** -

### Step 8 - Publishing: the module's switch, menu item and list
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 8b - Publishing: pick the projects to publish, and the project page's Publishing section
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 9 - A listing's page: its texts and fields
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 9b - A listing's images: cover, real photos, profile photos and renders
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 9c - A listing's checklist
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 10 - Publishing: download a listing's files, and mark it published (API)
**Status:** todo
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
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 10b - A listing: copy each text, download the files, mark as published
**Status:** todo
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
**Verify log:** -

### Step 11 - AI in a listing: title ideas, description, tags and the profile's text
**Status:** todo
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Opus · High
**Needs:** Steps 5 and 10b
**Read first:** ADR-0031 · `apps/server/src/lib/ai/prompts.ts` and `facts.ts` · `apps/web/src/components/AiMenu.tsx`, `AiDraftDialog.tsx` · `apps/web/src/components/TagPicker.tsx` (the suggested chips)
**Copy from:** the task `readme` in `prompts.ts` · `DescriptionEditor.tsx` (its `AiMenu`) · `TagPicker.tsx` (the chips of Step 5)
**Scope:**
1. New tasks `listingTitles` (5, one per line), `listingDescription` (Markdown), `listingTags` (at most 10, one per line), `profileText` (a title on the first line, then a short note). They need `publicationId`; the server checks its project's access as the other routes do.
2. The facts are Step 3's `projectFacts` plus the listing's own title, description, tags, category, upload type and the profile file's plates. Same rule: a written list of fields; `url`, `sourceLink`, file names and image paths stay out.
3. The prompts add the platform's limits and `bannedWords`, from its definition, so another platform needs no new prompt. Models miscount, so the web also leaves out a suggested title or tag over the limit (MakerWorld: 50 and 100). The description covers what it is, how to use it, printing and assembly, only where the facts say it; a missing fact is left out, never guessed.
4. `PublicationPage.tsx`: `AiMenu` on the description (write, improve, shorten, translate) and the profile text; **Suggest titles** and **Suggest tags** as chips with Use or Add. Everything lands in the form, unsaved.
**i18n:** `ai:tasks.listingDescription` "Write a description" · `ai:tasks.profileText` "Write the profile text" · `ai:titles.suggest` "Suggest titles" · `ai:titles.use` "Use {{name}}"
**Tests:** `apps/server/src/ai.test.ts`: the leak test covers the four tasks, plus the listing's links and paths; a hidden project's listing is 404 · `prompts.test.ts`: limits and banned words in the text · e2e `e2e/ai-publishing.e2e.ts`: a description, a title and tags reach the form and are saved only by Save
**Docs:** ADR-0031 (the new tasks and facts) · `wiki/Publishing.md`, `wiki/AI-Settings.md` · screenshots: Step 13
**Checks:** `pnpm check:changed --step 11 --e2e e2e/ai-publishing.e2e.ts`
**Done when:** each text of a listing can be drafted and edited; the leak test passes; with AI off the page is as Step 10b left it
**Commit:** `feat(publishing): draft a listing's texts with AI`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 12 - AI looks at a listing's photos: a render, blurry, cut off, other colors
**Status:** todo
**Local builder:** none (sends pictures out, and the answer must stay advice) · **Claude builder:** Sonnet · High · **Verifier:** Opus · High
**Needs:** Step 11
**Read first:** ADR-0031 · `apps/server/src/lib/ai/` · `apps/web/src/pages/publishing/ListingImages.tsx` · `apps/web/src/pages/filament/scan/PhotoScan.tsx` (a picture through a canvas)
**Copy from:** `PhotoScan.tsx` (`canvas.toDataURL("image/jpeg", …)`)
**Scope:**
1. Task `photoCheck`: a `publicationId`, one image and its role. Only with a connection that `readsImages` (409 `ai_no_images` else): the default if it does, else the first that does.
2. The browser draws the picture on a canvas (longest side 1024 px, JPEG) and sends that: small, and without the camera's data such as the place it was taken. The route takes one JPEG of at most 1.5 MB, checked by its first bytes.
3. The prompt asks four questions, one per line, `yes`, `no` or `unsure`: looks like a computer render; blurry or too dark; the object is cut off or unfinished; the colors differ from the file's filament colors (sent as names and hex). The server turns the lines into `{ render, blurry, cropped, colors }`; a line it can't read is `unsure`.
4. `ListingImages.tsx`: **Check photos** on the cover, real photos and profile photos, one picture after the other, with Stop. Before the first one to a cloud connection it asks: **Send 4 photos to {{name}}?** A `yes` shows as a note on the tile.
5. **It is only advice:** it never ticks, unticks or blocks a check, changes no role and isn't saved. The notes go when the page closes.
**i18n:** `ai:photos.check` "Check photos" · `ai:photos.ask_one` "Send {{count, number}} photo to {{name}}?" · `ai:photos.ask_other` "Send {{count, number}} photos to {{name}}?" · `ai:photos.render` "Looks like a render" · `.blurry` "Looks blurry or dark" · `.cropped` "Part of the object seems cut off" · `.colors` "The colors look different from the file" · `ai:photos.fine` "Nothing found" · `ai:photos.advice` "AI can be wrong. You decide." · `ai:photos.noModel` "None of your AI connections reads images."
**Tests:** `apps/server/src/ai.test.ts`: the four answers, odd answers are `unsure`, not a JPEG, too big, no model for images, access · e2e `e2e/ai-publishing.e2e.ts`: a note shows on a tile, the checklist doesn't change, the cloud question
**Docs:** ADR-0031 (pictures) · `wiki/Publishing.md`, `wiki/AI-Settings.md` (what is sent) · R18 in `plans/real-world-tests.md` gains a real photo, a render and a cropped photo · screenshots: Step 13
**Checks:** `pnpm check:changed --step 12 --e2e e2e/ai-publishing.e2e.ts`
**Done when:** the notes show and nothing else changes; the sent picture has no EXIF data
**Commit:** `feat(publishing): AI looks at the photos, as advice`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Step 13 - Closing: 6.9.0's screens (Steps 1 to 12), the sideways test and new screenshots
**Status:** todo
**Closing step:** yes (6.9.0's last step: every new 6.9.0 step goes above it, into its Needs and its Scope)
**Local builder:** Qwen · high · **Claude builder:** Sonnet · Medium · **Verifier:** Sonnet · Medium
**Needs:** Steps 1 to 12 (1b, 5b, 5c, 5d, 6b, 8b, 9b, 9c and 10b included)
**Read first:** `e2e/list-cards.e2e.ts` (`LIST_ROUTES`, `seedLong`, the `for (const width of WIDTHS)` test) · `scripts/screenshots.shot.ts` · `packages/core/src/wikiRoutes.ts` · the Docs lines of Steps 2 to 12
**Copy from:** `scripts/screenshots.shot.ts`, the `clients` shots (a list, an item, seeded data)
**Scope:** Steps 1, 1b, 3, 6, 6b, 7 and 10 change no screen. Step 2 adds Settings → AI (a list and its dialog) and two rights in the role form; Steps 4 and 5 add the AI menu, the draft dialog and the suggested tags to the project form; Step 5b lines up the (i) of the switches in Settings → General, the user and role forms, a hub machine and the document editor; Step 5c keeps the buttons of the AI connection dialog on one line; Step 5d moves the AI switch to Settings → General, below Hub, and shows the AI tab only while it is on; Steps 8 and 8b add the Publishing page, its menu item, its switch in Settings → General and the project page's section; Steps 9, 9b, 9c and 10b make the listing page (form, images, checklist, publish section); Steps 11 and 12 add AI to it. No app change is planned: a fix is only what the tests find.
1. `LIST_ROUTES` gets `/publishing` and `/settings/ai`, and the listing page joins the item pages; `seedLong` turns the module on and makes a listing and an AI connection with long names (AI must be on, Step 5d, or `/settings/ai` lands on General). Check with `grep -rl "<DataTable" apps/web/src/pages`.
2. Run `e2e/list-cards.e2e.ts`, `e2e/app.e2e.ts`, `e2e/settings-tabs.e2e.ts`, `e2e/ai-settings.e2e.ts`, `e2e/ai-project.e2e.ts`, `e2e/ai-publishing.e2e.ts` and `e2e/publishing.e2e.ts`. At 390 px the listing page is one column with the checklist on top. A failure: fix it in the page when it is a class or a column setting; anything bigger goes in the Doubts.
3. Shots: `wiki-ai-settings`, `wiki-ai-draft`, `publishing`, `wiki-listing`, `wiki-listing-images`, `wiki-listing-checklist`, with AI on and a seeded project that has photos and a listing near ready (no real site pictures or logos). Then `pnpm screenshots`, and commit only the images that changed.
4. The wiki pages Steps 2 to 12 changed match the new pictures, and each new picture is shown on its page with an alt text; fix a stale line where it is.
**i18n:** none
**Tests:** e2e: the seven specs above, passing
**Docs:** what Scope 3 and 4 find in `wiki/`, `docs/` and README · screenshots: yes, all (`pnpm screenshots`)
**Checks:** `pnpm check:changed --step 13 --e2e e2e/list-cards.e2e.ts e2e/app.e2e.ts e2e/settings-tabs.e2e.ts e2e/ai-settings.e2e.ts e2e/ai-project.e2e.ts e2e/ai-publishing.e2e.ts e2e/publishing.e2e.ts`, then `pnpm wiki:check --strict`
**Done when:** no list scrolls sideways at 390, 768, 1280 and 1440 px, the new ones included; the (i) of each switch in Settings → General is level with its label; the AI tab shows only with the AI switch on; `docs/images` shows 6.9.0's screens; `pnpm wiki:check --strict` passes
**Commit:** `test(lists): 6.9.0's screens, the sideways test and new screenshots`
**Handoff:** -
**Fix list:** -
**Verify log:** -

### Release 6.9.0 - Docs, push & stable release
**Status:** todo
**Local builder:** none · **Claude builder:** Haiku · Low · **Verifier:** none (the release checks are its verification)
**Scope:** `/release stable 6.9.0`: CHANGELOG (everything since 6.8.0), version `6.9.0` in root, `apps/*` and `packages/*`, README Status line, docs naming the version, `pnpm filaments:update`, `pnpm version:check`, the full suite by the timeout rules. Commit on `dev`, fast-forward `main` to `dev`, push both, tag `v6.9.0` on `main`. Check the run, the release and the wiki.
**Done when:** Steps 1 to 13 are `verified`; `main`, `dev` and the tag are pushed; the workflow is green; the release is the latest.
