# Architecture

3D Maker Suite is a local-first web app: a Fastify server on the user's PC serves a React SPA and owns a single SQLite database. Vendor integrations (Bambu Lab first) plug in through small capability interfaces defined in core.

Decisions behind this document live in [`docs/adr`](adr/):

| ADR | Decision |
|---|---|
| [0001](adr/0001-local-only-run.md) | Run locally, bind to 127.0.0.1, no auth |
| [0002](adr/0002-sqlite.md) | SQLite via better-sqlite3 + Drizzle |
| [0003](adr/0003-adapter-pattern.md) | Brand-agnostic core, vendor adapters |
| [0004](adr/0004-i18n-strategy.md) | i18next, Intl formatting, error codes from the API |
| [0005](adr/0005-secrets-storage.md) | AES-256-GCM with a local key file |
| [0006](adr/0006-bambu-cloud-first.md) | Bambu Cloud is the first integration |
| [0007](adr/0007-slicing.md) | Slice with the installed slicer's CLI (Bambu Studio first) |
| [0010](adr/0010-stay-on-sqlite.md) | Stay on SQLite, no external database servers |
| [0017](adr/0017-shared-slicer-presets.md) | One hub slicer preset library, shared with desktops through the slicers' own `.info` rules |
| [0020](adr/0020-catalog-module.md) | One Catalog module; presets come only from slicer files and are read-only; spools describe the filament |
| [0029](adr/0029-filament-codes-and-ofd.md) | Filament names, colors and codes are Catalog tables, so a scan can find a color by its box's code; the Open Filament Database fills them |
| [0030](adr/0030-design-system.md) | The design system lives in `docs/design/`; tokens in `styles.css`, the `/design` page is the live catalog, `pnpm design:check` guards it |
| [0031](adr/0031-ai-connection.md) | The AI connection: two protocols (OpenAI-compatible and Claude), called from the server, one question and one answer, no tools |

## Packages

```mermaid
flowchart LR
  web["apps/web<br/>React SPA"] -->|HTTP /api| server["apps/server<br/>Fastify, jobs"]
  server --> core["packages/core<br/>schemas, services, interfaces"]
  server --> db["packages/db<br/>Drizzle schema + migrations"]
  server --> mf["packages/3mf<br/>3MF parser"]
  server -.->|composition root only| bambu["packages/adapters/bambu"]
  db --> core
  bambu --> core
  web --> core
```

- `packages/core` imports no vendor code. Neither does `apps/web`, and in `apps/server` only the composition root that builds the adapter registry may import one.
- `apps/web` imports only zod schemas and types from core. It never imports services.
- Zod schemas in `packages/core/src/schemas` are the single source of types. API validation, OpenAPI and the frontend all use them.

## Conventions

- **IDs:** `crypto.randomUUID()` as text.
- **Time:** UTC ISO 8601 strings, shown in the user's locale and time zone.
- **Units:** mass in grams, length in mm, duration in seconds.
- **Money:** integer minor units in one app currency, set in Settings.
- **Display:** all formatting goes through `Intl` (see ADR-0004).
- **Imported rows:** any row that can come from an integration has `origin: 'manual' | 'integration'`, `integrationId?` and `externalId?`, with a unique constraint on `(integrationId, externalId)`. That makes sync an idempotent upsert.
- **Catalog:** brands, printer models and printer presets are hard-deleted, and only while nothing points at them (the API answers 409 `in_use` with the dependents). Imported printers keep sending brand/model strings; sync finds or creates the catalog rows.
- **Archive and delete:** the 16 archivable entities have `archivedAt`; delete is real and refused while something depends on the item (ADR-0018, [the guide](https://emanuelmoniz.github.io/3d-maker-suite/Archive-and-Delete)). History rows keep `ON DELETE RESTRICT` as a backstop.
- **Dates in queries:** stored as `toISOString()` text, so range filters compare as strings and use the date indexes (`prints.startedAt`).
- **The log line of an API call (6.8.0 Step 46c):** `onResponse` writes one line per `/api/` call (not `/api/logs`), built by `requestLine` (`apps/server/src/lib/requestLog.ts`) from the route pattern, its params and the JSON answer (kept by an `onSend` hook) in generic English: `Created clients/c1 "Ana"`, `Updated …`, `Deleted …`, `Ran …`, `Read …` (a GET, tier `debug`), `POST clients refused (409 conflict): Name taken` (4xx, warn, tier `normal`; the code, reason and a validation error's `issues` come from the error handler through a `WeakMap`) and `POST clients failed (500)` (5xx, error, logged by the error handler; the sink adds the error's message). Fields at Normal: `method`, `route`, `params`, `status`, `ms`, `code`, `changed` (the keys of the body as sent, kept by a `preValidation` hook) and `issues`; under `debug` (stored at Debug only, never on the console): `query`, `body`, `ip`, `userAgent`, all through `redact()` (keys such as password, token, secret, key, cookie or `code` become `[Redacted]`). `/api/auth`, `/api/setup`, `/api/emails` and `/api/ai` (6.9.0 Step 1b) never store a body, `changed` or a query (ADR-0027).
- **Filters by name:** a list column of `kind: "entity"` takes ids (`?clientId=a,b`) or `~text` (`?clientId=~ana`), the ids of every row whose shown name holds the text, any case and archived too (`apps/server/src/lib/entityFilter.ts` resolves them before the list runs). A text only matches rows the caller may read, so a filter can't guess a hidden name, and without the read of the entity's module it matches nothing.

## Domain glossary

| Entity | Meaning | Key fields |
|---|---|---|
| **Brand** | Printer maker | name (unique, any case), url?, logoPath? |
| **PrinterModel** | A model of a brand | brandId, model (unique per brand, any case), powerW? (pre-fills new printers), imagePath? (shown for printers without a photo) |
| **MachinePreset** | Slicer machine preset for a model | name, printerModelId, nozzleDiameterMm, sourcePreset? (`<library>:<preset id>` when imported) |
| **Printer** | A physical machine | name, modelId, serial?, nozzleDiameterMm, state (from the `printerStates` setting), powerW?, purchasedAt?, purchasePrice?, warrantyEndsAt?, warrantyNotes?, photoPath?, archivedAt? |
| **PrinterComment** | Note on a printer timeline | printerId, body, pinned, status (`open` | `resolved`) |
| **MaintenanceType** | Reusable maintenance template | name, intervalSec?, intervalPrints?, intervalDays? (the first one reached triggers), appliesToModelIds[] + appliesToPrinterIds[] (union; empty = all printers) |
| **UsageCorrection** | A hand correction of usage (a used machine, a counter read off it) | printerId or accessoryId, deltaSec, deltaPrints, note?, createdAt |
| **MaintenanceTask** | A logged "done" event | printerId or accessoryId, typeId, doneAt, printerRuntimeSecAt, printerPrintsAt, notes?, cost?, doneBy? (the user who logged it; null for older and imported records) |
| **FilamentMaterial** | A plastic (PLA, PETG…) | name, densityGcm3?, nozzleTempC?, bedTempC?, pricePerKg? (the default for a spool without a price paid) |
| **FilamentName** | A product line of a brand, "PLA Matte" (ADR-0029); a Catalog table | brandId? (none = generic), materialId, name (unique per brand and material, any case), archivedAt? |
| **FilamentColor** | One color of a filament name, "Plum" | nameId, colorName (unique per name, any case), colorHex, archivedAt? |
| **FilamentCode** | A code on a color's box; goes with the color | colorId, kind (`gtin` as 14 digits, `article`, `other`), code, grams? (the box's weight), refill; unique per color, kind and code, the same code may sit on several colors |
| **FilamentPreset** | A slicer's filament preset (settings only, no colour) | brand, material, name, diameterMm, densityGcm3, sourcePreset?, presetCode? (the slicer's filament id, Bambu's `filament_id`, matched to a printer slot's) |
| **Spool** | A physical roll of filament | brandId?, materialId, name?, colorHex, colorName?, colorId? (the Catalog color it was made from; emptied when that color is deleted), initialGrams, remainingGrams, pricePaid?, purchasedAt?, openedAt?, location?, presetId? (the preset you print it with; null = the slice setup's automatic match), archivedAt? |
| **Print** | One print job | printerId, projectId?, noProject (no project on purpose), machinePresetId?, title, plate?, startedAt, durationSec, outcome, failureReason?, notes?, energyWh?, energySource? (`'estimated' \| 'measured'`), costSnapshot? |
| **PrintFilamentUsage** | Filament used by one print, one row per slot (AMS) | printId, spoolId?, grams? (null = unknown), slot?, material?, colorHex?, gramsSource?, gramsEstimated |
| **PrintOutcome** | Value type on Print, no table of its own | `'success' \| 'failed' \| 'cancelled' \| 'unknown'` (gone before anyone saw it end), plus an optional failureReason |
| **Project** | A printable model, usually a 3MF file | name, filePath?, sourceUrl?, thumbnailPath?, meta (plates, estimated time and grams per plate) |
| **Tag** | Free-form label | name, color. Many-to-many with Project, Print, Spool, Printer and Accessory (since 6.2.0 Step 3d it also replaces the removed collections) |
| **Integration** | A configured adapter instance | adapterId (e.g. `bambu-cloud`), name, enabled, config (JSON, not secret), secrets (encrypted), status, lastSyncAt?, lastError? |
| **Alert** | A persisted notice raised by a job | kind, entityType, entityId, createdAt, readAt?, resolvedAt? |

Notes:

- **Maintenance "due" is computed, not stored.** It comes from the latest MaintenanceTask for each (printer, type), compared with the printer's current hours, print count and the date. A record can be fixed (`PATCH /api/maintenance/tasks/:id`: date, cost, notes; a new date re-snapshots the usage) or deleted (`DELETE`), so the baseline follows with no recompute. Write may change the records it logged (`doneBy`), Manage any; the route narrows the Write rule in `lib/auth.ts`. `GET /api/maintenance/tasks` adds `doneByName` and `typeName`.
- **Printer totals are derived.** Hours and print count are the sum of its Prints plus its UsageCorrections (up to the time asked for). The user types the real totals; the API stores the difference.
- **Usage keeps the material.** `PrintFilamentUsage.spoolId` can be null for imported prints where the spool is unknown. Its `material` is then what prices it (that material's default), so cost and stats still work.
- **A spool is not a preset** (ADR-0020). A spool says what is on the shelf (brand, material, name, colour); a preset is a slicer setting. A plate keeps both per slot. A spool may name the preset it prints with (`presetId`, 6.4.0 Step 10): the slice setup offers it first, and nothing else follows from it. A spool's price per kg is its price paid, else its material's default.
- **A print's cost is worked out, not stored.** `printCosts` (`lib/cost.ts`) prices each print on every read from today's prices and settings, with the accessories on its printer when it started (`deviceRates`, `rateAt`); stats do the same in SQL. The `costSnapshot` column exists but nothing reads or writes it. Estimates (a project's production cost, quotes) are worked out in the web app from `GET /api/costs/context`; see [Production cost options per plate](#production-cost-options-per-plate-640-step-23d).
- **Alerts** (ADR-0008) have a kind (the message), a severity (`error`, `warning`, `success`), a module, a task (what raised it) and an optional detail (a sync run's log). At most one unresolved alert exists per (kind, entityType, entityId). A print the job tracker saw end raises `print_finished`, `print_failed` or `print_cancelled`, and one it lost `print_unknown`, unless the source's `alertSeverities` leaves that severity out (6.4.0 Step 14). `slot_without_spool` (6.5.0 Step 12d) is a condition from `AutoLoad.unloaded`, one per printer. `logs_large` (6.8.0 Step 46g) is a condition keyed by the Size warning step the stored log entries reached (`entityId` = a multiple of `logSizeWarningMb`, in MB; 1024 × 1024 bytes), raised only while `logRotation` is off and the warning isn't No warning, so a dismissed step doesn't hide the next. `evaluateAlerts` takes the size as its last parameter, `createLogSink().bytes()`: a running total read once from `sum(size)`, grown by each insert and read again after `recount()`, which the hourly prune and `POST /api/logs/delete` call. `accessory_found` (6.4.0 Step 13) is raised by the printer status runner when a snapshot's `modules` change (`integrations/accessoryModules.ts`), one per serial (`entityType: "module"`), its context kept current while it is open; evaluate resolves it once an accessory with that serial is installed on the printer it names. `POST /api/accessories` takes an optional `install` (create and install at once), and `POST /api/accessories/:id/installs` an optional `move` (the open install ends on the new one's day).
- **Connector versions.** When a device's event stream first opens on another version than the hub's, `devices.outdatedSince` stores the hub version and the time, and the hub publishes one `connector.update` (not to a connector that rolled back or is newer than the hub). Reconnects and hub restarts keep that record, and a new hub version starts it over. `connector_outdated` is raised 15 minutes after that time, or at once when the connector reports a failed update.
- **Tag storage** is one polymorphic table, `taggings(tagId, entityType, entityId)`. It has no FK to the tagged row, so a trigger removes the taggings of deleted prints, and the delete helper removes those of other deleted items.
- **Print rules** are enforced as DB CHECKs and mirrored in zod: a `success` print has no `failureReason`, and `energyWh` and `energySource` are set together.

## Entity relations

```mermaid
erDiagram
  Printer ||--o{ MaintenanceTask : "has"
  MaintenanceType ||--o{ MaintenanceTask : "instance of"
  Printer ||--o{ Print : "runs"
  Project |o--o{ Print : "printed as"
  Print ||--|{ PrintFilamentUsage : "uses"
  Spool |o--o{ PrintFilamentUsage : "consumed from"
  FilamentMaterial ||--o{ Spool : "is made of"
  FilamentMaterial ||--o{ FilamentPreset : "is set up for"
  FilamentMaterial ||--o{ FilamentName : "is the material of"
  FilamentBrand |o--o{ FilamentName : "makes"
  FilamentName ||--o{ FilamentColor : "comes in"
  FilamentColor ||--o{ FilamentCode : "is found by"
  FilamentColor |o--o{ Spool : "made from"
  Tag }o--o{ Project : "labels"
  Tag }o--o{ Print : "labels"
  Tag }o--o{ Spool : "labels"
  Integration |o--o{ Printer : "imports"
  Integration |o--o{ Print : "imports"
  Integration |o--o{ FilamentPreset : "imports"
  Integration |o--o{ Project : "imports"
```

`Alert` points to any entity through `(entityType, entityId)`. It is left out of the diagram because it has no foreign key.

## Integration interfaces

These live in `packages/core/src/integrations`. Only `printers` and `printHistory` exist in code so far; the other capabilities are added by the steps that use them (14, 16, 18). Rules:

- Adapters **return DTOs and never touch the database.** Core validates the DTOs with zod and upserts them by `(integrationId, externalId)`.
- Each capability is an optional property on the instance. An adapter implements only what its vendor supports.
- An adapter is one source: `kind: 'cloud'` is an account, `kind: 'host'` an address on the network and its key (a printer, ADR-0015), `kind: 'local'` a folder and program on the server's disk. A vendor with several ships one adapter each (Bambu Cloud and Bambu Studio). The kind says where data comes from, not which types: `capabilities` lists those. A cloud source is usable once signed in, a local one once its folder is found on the server; otherwise the hub shows it as not available. `isSlicerKind` tells a slicer install (`local`, `server`, `worker`) from an account (`cloud`, `host`): only an account is enabled, synced and listed on the Sources tabs. A printer on the network (`isNetworkPrinter`: `host` with `printerStatus`) syncs no printers (`syncTypes`): it is one printer, linked when it is saved.
- The DTO types below are the `z.infer` shapes of zod schemas in `packages/core/src/schemas`.

```ts
interface IntegrationAdapter {
  id: string;                    // 'bambu-cloud'; UI name is the i18n key `integrations:adapters.<id>.name`
  kind: 'cloud' | 'host' | 'local' | 'server' | 'worker';
  capabilities: Capability[];    // only what this source really provides
  configSchema: ZodObject;       // non-secret settings
  secretsSchema: ZodObject;      // fields encrypted at rest (ADR-0005)
  create?(ctx: IntegrationContext): IntegrationInstance;  // account-backed; a local source has none
  library?: FilamentLibrary;     // a slicer's presets, read from its config folder
}

interface IntegrationContext {
  config: unknown;               // already parsed with configSchema
  secrets: SecretStore;
  log: Logger;                   // pino child logger, secret paths redacted
  signal: AbortSignal;
}

interface SecretStore {          // scoped to one Integration row
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;   // e.g. refreshed tokens
  delete(key: string): Promise<void>;
}

interface IntegrationInstance {
  test(): Promise<{ ok: true } | { ok: false; code: IntegrationErrorCode }>;
  printers?: PrinterInventorySource;
  printHistory?: PrintHistorySource;
  status?: PrinterStatusSource;
  spools?: SpoolInventorySource;
  spoolUsage?: SpoolUsageTarget;
  filaments?: FilamentLibrarySource;
  projects?: ProjectSource;
  slicer?: SlicerLauncher;
  marketplace?: MarketplaceLinker;
}

type IntegrationErrorCode =
  | 'auth_required' | 'auth_expired' | 'rate_limited' | 'unreachable' | 'unknown';

interface PrinterInventorySource {
  listPrinters(): Promise<ExternalPrinter[]>;
}

interface PrintHistorySource {
  listPrints(q: { since?: string; until?: string; cursor?: string }):
    Promise<{ items: ExternalPrint[]; nextCursor?: string }>;
}

interface PrinterStatusSource {  // the `printerStatus` capability; read-only, no printer control
  // One snapshot per printer; one that doesn't answer is `offline`. `open`: the jobs the caller's
  // tracker still follows without grams, for a source that finds one already ended (Bambu LAN).
  readStatus(open?: OpenJob[]): Promise<PrinterSnapshot[]>;
}

interface SpoolInventorySource {
  listSpools(): Promise<LibrarySpool[]>;
}

interface SpoolUsageTarget {     // the `spoolUsage` capability (Spoolman two-way)
  // Idempotent: the spool holds `grams` for `key` (`<printId>:<slot>`) afterwards, whatever it held.
  writeUsage(u: { spoolId: string; key: string; grams: number; sent: number }): Promise<{ gone?: boolean }>;
  createSpool(s: SpoolToCreate): Promise<{ spoolId: string }>;  // finds the one it made before
}

interface FilamentLibrarySource {
  listPresets(): Promise<ExternalFilamentPreset[]>;
}

interface ProjectSource {
  scan(): AsyncIterable<ExternalProject>;
  watch?(onChange: (e: { type: 'upsert' | 'remove'; externalId: string }) => void): () => void;
}

interface SlicerLauncher {
  canOpen(filePath: string): boolean;
  open(filePath: string): Promise<void>;
}

interface MarketplaceLinker {     // pure, no network in v1
  matchUrl(url: string): ListingRef | null;
  findInProject(meta: ProjectMeta): ListingRef | null;  // e.g. designer URL in 3MF metadata
}

type ExternalPrinter = {
  externalId: string; name: string; brand: string; model: string;
  serial?: string; nozzleDiameterMm?: number;
};

type ExternalPrint = {
  externalId: string; printerExternalId: string; title: string; startedAt: string;
  durationSec?: number; outcome: PrintOutcome; failureReason?: string;
  filaments: {
    slot?: number; material?: string; colorHex?: string;
    grams?: number;            // unset: the printer doesn't say
    gramsEstimated?: boolean;
    rfid?: string; spoolId?: string;  // the spool the printer named; spoolId as a spool link keys it
    chargedAtSource?: boolean;        // its host charged the spool library already (Moonraker)
  }[];
  sourceUrl?: string;  // shown, never fetched by core
  peerId?: string;     // its externalId in another source of the same printer
};

type PrinterSnapshot = {
  printerExternalId: string; at: string;
  state: 'offline' | 'idle' | 'preparing' | 'printing' | 'paused' | 'finished' | 'cancelled' | 'error';
  earlier?: {                  // a job `readStatus(open)` named that this snapshot no longer shows
    id: string; reading?: boolean; slots?: number[];
    totals?: { slot?: number; grams: number }[]; fileUnread?: { reason: string; paths?: string[] };
  };
  job?: {                      // each field only when the printer says
    id?: string; peerId?: string; file?: string; title?: string; plate?: number;
    startedAt?: string; elapsedSec?: number; progress?: number; etaSec?: number;
    layer?: number; totalLayers?: number; slots?: number[]; failureReason?: string;
    totals?: { slot?: number; grams: number }[];   // the job file's, when the source reads it (Bambu LAN)
    fileUnread?: { reason: 'not_found' | 'refused' | 'unreachable' | 'unplaced'; paths?: string[] };
  };
  temperatures?: { nozzle?: number; nozzleTarget?: number; bed?: number; bedTarget?: number; chamber?: number };
  units?: { id: number; humidityPct?: number; humidityLevel?: number; temperature?: number;
    drying?: { remainingMin: number; targetTemperature?: number } }[];  // spool units that measure or dry; level 1 wet to 5 dry
  modules?: { type: string; name: string; serial: string; firmware?: string }[];  // parts that can be accessories (an AMS), read at connect
  slots: {
    slot: number; material?: string; colorHex?: string; rfid?: string; spoolId?: string;
    active?: boolean; gramsUsed?: number;
  }[];
};

type ExternalFilamentPreset = {
  externalId: string; brand: string; material: string; name: string;
  diameterMm: number; densityGcm3?: number;
};

type ExternalProject = { externalId: string; name: string; filePath: string; modifiedAt: string };

type ListingRef = { marketplace: string; listingId: string; url: string };
```

The local-folder `ProjectSource` (3MF folder watcher, Step 16) isn't tied to any vendor. It ships as a built-in source in the server, not as an adapter package.

### The AI provider (6.9.0 Step 1, ADR-0031)

Not an `IntegrationAdapter` (a connection is a Settings row, not a source that syncs): `AiProvider` in `packages/core/src/integrations/ai.ts`, implemented by `packages/adapters/ai` (`aiProvider({ protocol, baseUrl, model, apiKey })`, `protocol` `openai` or `anthropic`, plain `fetch`, no SDK) and imported only by `apps/server/src/integrations/registry.ts`.

```ts
interface AiProvider {
  models(signal: AbortSignal): Promise<string[]>;                         // GET <base>/models, or <base>/v1/models
  run(request: AiRequest, signal: AbortSignal): AsyncIterable<AiEvent>;   // POST <base>/chat/completions, or <base>/v1/messages
}
type AiRequest = { system: string; user: string; images: { mediaType: string; base64: string }[] };
type AiEvent = { text: string } | { end: 'done' | 'cut' | 'refused' };    // exactly one `end`, last
```

No tools and no history: one question, one answer. Reasoning is never given out. Failures are `IntegrationError`s without detail (`auth_required`, `rate_limited`, `unreachable`, `api_changed`); aborting the signal throws an `AbortError`. A redirect is never followed, so a key stays with its address. `isLocalAddress(url)` (`services/localAddress.ts`) only labels an address as on the network or in the cloud.

### AI connections (6.9.0 Step 1b, ADR-0031)

Table `ai_connections`: `id`, `name`, `protocol` (`openai` | `anthropic`, a CHECK), `baseUrl`, `model`, `readsImages`, `isDefault` (a partial unique index: at most one row with it), `secrets` (null, or the AES-256-GCM blob of ADR-0005 holding `{ apiKey, origin }`), timestamps. `routes/ai.ts` under `/api/ai`, schemas in core `schemas/ai.ts`:

- `GET /connections`, `POST /connections` (`aiConnectionInputSchema`), `PATCH /connections/:id` (`aiConnectionPatchSchema`), `DELETE /connections/:id`. An answer is `aiConnectionSchema`: the fields plus `hasKey` and `local` (`isLocalAddress`), never the key. The first connection is the default; `PATCH { isDefault: true }` makes another one the default and clears the other; deleting the default passes it to the oldest one left.
- The key: `apiKey` left out keeps the stored one, `null` or `""` removes it, a text replaces it. It is stored with the origin of the address it was saved for, and **only ever sent there**: a save, a test or a models list whose `baseUrl` has another origin, with no new key, answers 400 `key_needed`.
- `POST /connections/test` (`aiConnectionProbeSchema`) and `POST /connections/models` (`aiModelsProbeSchema`) take the form's values, plus `id` to use that connection's stored key. The test asks one short question and reads only the first word (2 min limit); the models list has 30 s. Both answer `{ status: "ok" }` (`models` for the list) or `{ status: "error", code }` with the `IntegrationError` code (`unreachable` for a timeout, `unknown` for the rest), never the server's text.
- `GET /status` answers `aiStatusSchema`: `{ enabled, connections: [{ id, name, model, local, readsImages, isDefault }] }`, with no connections while the `aiEnabled` preference is off.
- Rights (`lib/auth.ts`): `/ai/status` takes `ai.use` or `settings.ai`, `POST /ai/preview` and `POST /ai/run` take `ai.use` (6.9.0 Step 3), the rest of `/ai` and the key `aiEnabled` take `settings.ai`. Only the Admin role has both (migration 0184). `/api/ai` is in the request log's `NO_CONTENT`: no body, `changed` or query of it is ever logged.

### AI tasks (6.9.0 Step 3, ADR-0031)

A task is one of `AI_TASKS` (`readme`, `improve`, `shorten`, `translate`, `projectTags`); `aiPreviewRequestSchema` is `{ task, connectionId?, projectId?, text? (≤ 20 000), language? (AI_LANGUAGES) }` and `aiRunSchema` is the same plus an optional `prompt` (`aiPromptSchema`: `{ system ≤ 10 000, may be empty; user ≤ 200 000, not blank }`), and `AI_TASK_NEEDS` says what each needs (`readme`, `projectTags`: a project; `improve`, `shorten`: a text; `translate`: a text and a language), else 400.

- **The facts** (`lib/ai/facts.ts`, `projectFacts`): the name, description, tag names, materials and, per model, its plates (name, print time, grams, filament types and colors, multicolor), picked field by field from the row and `meta`, never spread. `projectTags` also gets every tag name of the app (`tagNames`).
- **The prompts** (`lib/ai/prompts.ts`): one pure function per task giving `{ system, user }`. Whatever came from a user or a file sits between `<material>` markers (a marker inside it is taken out), and the system text says to write only from the facts, invent nothing, say nothing of missing facts and take the material as material, never instructions.
- **`POST /preview`** answers `aiPreviewSchema`: `{ system, user, connection: { id, name, model, local } }`. **`POST /run`** sends that same request (one `build` function behind both), or, with a `prompt`, exactly the `system` and `user` the person edited (Step 4d; every check still runs first, and an empty `system` is left out of the request) and streams server-sent events: `data: {"text"}` pieces, then one `{"end": "done" | "cut" | "refused"}` or `{"error": code}` (the `IntegrationError` code). Both answer 409 `ai_off` when the `aiEnabled` preference is off, 409 `ai_no_connection` without a connection (`connectionId` left out: the default), and 404 for a project the caller doesn't see (`projects` read and `projectAccessOf`, since the project is in the body).
- **A run**: one per user at a time (429 `ai_busy`); the answer stops at 200 KB (`MAX_ANSWER_BYTES`) and ends `cut`; the response closing (the browser left) aborts the call to the model; `preClose` ends open streams, as for the printer status.

### Sync flow

```mermaid
sequenceDiagram
  participant Job as croner job
  participant Reg as adapter registry
  participant Ad as adapter instance
  participant Core as core services
  participant DB as SQLite
  Job->>Reg: instance for Integration row
  Reg->>Ad: create(ctx with config, secrets, log)
  Job->>Ad: printHistory.listPrints({ since: lastPrintsSyncAt })
  Ad-->>Job: ExternalPrint[] (+ nextCursor)
  Job->>Core: zod parse, then upsert by (integrationId, externalId)
  Core->>DB: write prints and usages, raise alerts
  Job->>DB: set lastSyncAt, status = ok, write sync_runs row with its log, raise sync_success alert
  Note over Job,DB: On error: status = error, lastError = error code, raise sync_error alert
```

- **Where:** `apps/server/src/integrations/sync.ts`. One run syncs one type. Each integration + type has a policy in `sync_policies`: `mode` (`off`, `manual`, `auto`), `frequency` (`15m`, `1h`, `1d`, `1w`, `1M`), `lastRunAt`, `cursor` and `pending`. Rows are sparse: a type without one follows `defaultPolicy` in `packages/core` (prints auto 1h, printers auto 1d, everything with a preview manual). A croner job ticks every 15 minutes and runs each set-up `auto` type whose frequency has passed since its last successful run, manual or scheduled. A prints run can take a `from`/`to` range, which re-reads that window without moving the incremental start (the prints `cursor`). Each run is logged with its type and range. One run per integration at a time (409 `sync_running`).
- **Sync from a page:** `POST /api/integrations/sync` with `{ types: SyncType[] }` (min 1) runs those types now, due or not, as manual runs (`Syncer.runTypes`). It runs them in every working integration, oldest first, where the type is set up, its resolved policy (sparse row, else `defaultPolicy`) is `auto`, and the caller may sync it (`mayTask(..., "editorSync")`). Manual and Off types, and rows the caller may not sync, are left out, not refused. It runs one integration after another and the types in adapter order (catalog: brands before printer models before presets). It answers `{ results: [{ integrationId, type, status: ok | error | skipped, code?, updated, pending }] }`, where `updated` counts every row written, new ones too. An integration already syncing is `skipped` with `sync_running`. A failed run is `error` with its code, and that integration's later types are `skipped` with the same code, as the scheduler stops at a failing vendor. The other integrations still run. Same gate as Sync now (`integrations.sync` or `.manage`). The page Sync buttons (Printers, Filament, Prints, Catalog) call it.
- **Remove integration:** `DELETE /api/integrations?library=<id>` (`integrations.manage`) removes every row of a card (the adapters whose `library.id`, or own id, is `<id>`). All rows are checked first: one syncing is 409 `sync_running` and nothing is removed. Each goes through `removeIntegration` (managed installs and workers removed, device re-synced, avatar dropped); imported rows stay with `integrationId` null. It answers `{ removed: [id] }`.
- **Sign in a new account:** `POST /api/integrations/login` (`integrations.manage`, 6.1.0 Step 10c) signs an adapter with `login` in before its row exists. `{ adapterId, config, email, password }` validates the config, refuses a second spool-usage target (`integration_exists`) and calls `adapter.login`. A challenge (`email_code`, `totp`) is kept in memory against a random opaque token for 10 minutes and answered as `{ status: "challenge", challenge, token }`; `{ token, code }` finishes it. A wrong code keeps the token; an unknown or expired one is 409 `login_not_started`, and a restart drops them all. Only a sign-in that returns secrets creates the row (`insertIntegration`, the same insert as `POST /api/integrations`): the account's profile is read first with those secrets, and an existing row of the same adapter with that email is 409 `integration_exists`. It answers `{ status: "ok", integration }` and starts a printers sync. Vendor failures are `{ status: "error", code }`, and nothing is saved. A saved account signs in again with `POST /api/integrations/:id/login` (same steps, the pending step kept per row) from its Edit page. Neither the password, the token nor the secrets are logged or returned.
- **Types with a preview** (slicer filament presets; `apps/server/src/integrations/imports.ts`) need a choice per row, so a run imports only the rows that need none: a user preset whose brand and material are already in the catalog. The rest is counted in `pending` and waits for the preview and confirm flow, which is itself logged as a manual run of that type.
- **Dedupe is insert-only** on `(integrationId, externalId)`: a row that already exists is skipped, never overwritten, so local edits win (the one exception: a print stored as `unknown`, below). Each incremental run re-fetches prints from its cursor minus 7 days, so prints that finished after the previous run are not missed.
- **Imported prints** need their printer to be imported by the same integration first; otherwise they are skipped. Filament usages are stored with grams and slot only (spool/preset matching: Step 13).
- **Sync log:** `sync_runs` keeps the last 100 runs per integration (trigger, result, error code, created/skipped counts).
- **Deleting an integration** keeps the imported rows (`integrationId` becomes null) and drops its credentials and sync log.

### Printer status and the job tracker

A source with the `printerStatus` capability says what each printer is doing now (ADR-0015). A snapshot is always whole: an adapter whose printer sends only what changed merges it itself. Snapshots are kept in memory only.

`track(state, snapshot)` in `packages/core/src/services/jobTracker.ts` turns them into prints. It is pure and holds one small JSON state per printer:

| Phase | Meaning |
|---|---|
| `unknown` | Not watching: nothing seen yet, or the printer went offline with no job. |
| `idle` | Watching and no job runs. The printer may still show a job that ended. |
| `active` | A job is preparing, printing or paused. |

- A print is emitted once, when an `active` job reaches `finished`, `cancelled` or `error`. An end state with no job watched is an old job and is never recorded, so two end events for one job are one print.
- The job keeps its file, ids, title, plate and slots from the first snapshots that had them, and the highest progress, layer and elapsed time. The snapshot that ends a job often has none of them.
- Two snapshots are different jobs only when both name an id and they differ, or (without two ids) both name a file and they differ.
- A job first seen while already printing is `partial`: its start is a guess and a slot may be missing.
- A job that is gone with no end state is emitted with `endSeen: false`, as a success if it had reached 100% and as `unknown` otherwise (without partial measured grams, and without a duration when it hadn't been read for 60 s). While the source reads its file (`snapshot.earlier.reading`), the state holds it in `earlier` and tracks the next job; it is emitted when the read ends or the source stops speaking of it.
- Offline during a job keeps the job. With the stored state, a restart during a print does too.

**Runner** (`apps/server/src/integrations/printerStatus.ts`): one poll loop per working source with `printerStatus` on, every 3 s while a printer is preparing, printing or paused, else every 15 s. A source the printer pushes to (`PrinterStatusSource.onChange`: Bambu LAN, from its MQTT reports) is read as soon as its snapshot changes, at most once a second per source (a burst of reports is one read, and a read already running gets one more after it); the timer stays as the fallback, and a source that stops, is paused or moves to a machine is unsubscribed. The connector's source bridge does the same on its machine. It looks for sources switched on, off or set up anew every 10 s. A printer missing from a read, or a source that fails, is `offline`. The tracker's state per printer is stored in `settings` (`printerTrackers`) when a job starts, ends or is replaced, when its file's grams arrive and while a lost job waits for its file (`trackerMark`), so a restart during a print still records it.

**A print the tracker sees end is written at once** (`Syncer.recordPrint`), through the same review as a sync, never held back: its project is the one its title names (`linkPrints`) or none, and a slot without a sure spool waits in Filament to review. Grams a slot has no reading for come from the job file's totals, then the matched project plate (`fillGrams`); a source that reads the file itself sends them as `job.totals`, or why it couldn't as `job.fileUnread`, which the hub logs for a connector's print. A slot still without grams is stored with `grams` null and waits under every review level; the same print synced later from the printer's other source fills it by slot (`printRows`, ADR-0015 "Grams"). A review (no review level) keeps that twin as a row on the stored print (`raw.id`, so `handsOff` gives Skip and no `auto`), its slots aligned by AMS slot, instead of dropping it and filling it; an automatic run still drops it and fills empty grams. An automatic run also corrects a print stored as `unknown` (`confirmUnseen`): the same source's history gives outcome, duration and the grams of its waiting slots, the other source's copy the outcome. Its slots wait under every review level until a person assigns them. Only printers you have count: a source's printer that isn't imported yet has no status and no prints.

**Record prints** (`sync_policies.record_prints`, default on) belongs to a network printer's prints line (`printsLineOf`: `prints`, else `printerStatus`); `PATCH /api/integrations/:id` answers 400 `invalid_policy` for it on any other line. Off, `recordPrint` writes nothing, for the hub's own tracker and for a connector's `POST /api/hub/device/sources/prints` alike (the item is answered `done`, so the connector stops sending it); live status and the tracker go on. On a `prints` line it also takes `prints` out of the active capabilities, so no history run starts, and switching it back on moves the line's `cursor` to now.

**API:** `GET /api/printers/status` lists every printer's latest snapshot by printer id; `GET /api/printers/status/events` is an SSE stream that sends the same list again whenever something besides the read time changes. Both need `printers` read. `POST /api/printers/status/:printerId/read` (the `printers.loadSpools` right, as the slots route) has the printer report everything again and answers 204 once the new status is in: it calls `PrinterStatusSource.readNow` of every source of that printer whose adapter has `readsNow` (entries carry `canRead`; Bambu LAN sends `pushall` and waits for the full report), or asks the connector that reads it (`sources.read` `refresh`), then the spool matching runs as after any change. 409 `printer_offline` when it can't be reached, `read_failed` for any other failure, `read_unsupported` when no source of it can. Each entry carries `failing` when its source can't be read at all: `refused` (a wrong key or signed out: `isRefused`, the auth error codes; a connector posts `failing` and `refused`) or `other`; only `refused` is **Source error**. An entry with `pending: true` is a source that started and hasn't read yet (**Checking…**): a source that never read a printer still gets an offline entry for its linked printers, so the error shows. `monitoringOf` (`packages/core/src/services/monitoring.ts`) turns a printer's entries into the Printers list's **Monitoring** state (none, synced, online, offline, machine offline, error; the best of several sources); a printer with no entry is not monitored, or `synced` when `syncOnly` is passed: all its enabled sources lack the `printerStatus` capability (`syncOnlyPrinters`, `apps/server/src/integrations/printerSources.ts`; the list rows carry `syncOnly`). `GET /api/printers` sorts and filters by `monitoring` (the values of `MONITORING_FILTERS`): the route reads each printer's state from the in-memory status (`monitoringKey`), the filter is an `IN` on the matching ids and the sort a `CASE` rank (`monitoringRank`), so paging stays in SQL. `GET /api/printers/:id/connection` (`printers` read) lists the printer's sources for its Connection section: adapter, `enabled`, `deviceId` and `deviceName`, `live` (the adapter has `printerStatus`), `lastSyncAt` and, for a sync-only source, `liveAdapterId` (an adapter that reads the same printer live by serial, for the hint), and, with `integrations.manage` only, the `host` and the names of the stored `secrets`, never their values.

A source with both live status and a history (Moonraker) can name one job twice: the tracker keys a job by its start when the printer gave it no id yet, and the history names it by its id later. `printRows` treats a start key (`isStartKey`) and an id of the same source within 60 seconds as one print: the stored one takes the real id.

One printer can have several sources. `printerOfSource` finds the printer by its own source key, else by serial. The printer row keeps the source that brought it in; a later source of the same serial is linked in `printer_sources` when its printers sync (`apps/server/src/integrations/printerSources.ts`), and its prints and status land on that printer. A printer on the network is linked when it is saved instead (`linkNetworkPrinter`): `POST`/`PATCH /api/integrations` take `printer` (`new` or a printer id), and `POST` also `printerName` for a new printer (the name is the printer's, never stored in the source's config; Step 10b), ask the source what it is (`tryOut`, through its machine when it has one) and refuse with the source's error code (422) when it doesn't answer. A source with a `serial` config field (`readsPrinterSerial`, Bambu LAN) gets the serial of its linked printer (`sourceConfig`), on the server and in what a connector is sent. `GET /api/printers/:id` names its `sources` and `serialFrom`, the source that gives its serial; a PATCH that changes it then is 409 `serial_from_source`. `samePrint` finds the print another source already recorded: by the id either side names, else by a start within 60 seconds (`packages/core/src/services/printSources.ts`).

### System info (6.1.0 Step 12)

A machine's CPU, memory, disks and addresses are live and never stored (`systemInfoSchema`, `packages/core/src/schemas/system.ts`). `readSystemInfo(paths)` (`packages/host`) reads them the same way on every OS: CPU % from two `os.cpus()` samples 500 ms apart (Windows has no load average), memory from `totalmem`/`freemem`, one `fs.statfs` per drive the given folders are on (grouped by `stat().dev`; a missing folder is skipped), and the non-internal IPv4 addresses (`detectedIps`, shared with the server's Public address).

- **Connector → hub:** while its event stream is open, a connector sends `PUT /api/hub/device/system` at once and every 30 s (`SYSTEM_REPORT_MS`), for its data folder, synced folder and shared folders. A hub before 6.1.0 answers 404, which it ignores.
- **Hub:** the hub channel (`lib/hubChannel.ts`) keeps each online device's last report in memory, with the address the request came from (`req.ip`, which follows `APP_TRUST_PROXY`). It drops the report when the device's last stream closes, so a reconnect never shows stale numbers.
- **Machine page:** `GET /api/hub/devices/:id/system` answers `{ system, seenFrom }`, with nulls while the device is offline or hasn't reported yet. It needs the right to view that machine (`machineGuard`).
- **This server:** `GET /api/server/system` (`settings.server`) reads the server's own info for the data directory and the hub project folders. In Docker it gives no addresses (they'd be the container's) and says `docker: true`.

### A connector with no screen (6.3.0 Step 2, ADR-0024)

- **Start:** `startOptions` (`apps/connector/src/start.ts`) reads `--hub-url`, `--pairing-code`, `--name`, `--headless` (the launcher passes its arguments through), else `CONNECTOR_HUB_URL`, `CONNECTOR_PAIRING_CODE`, `CONNECTOR_NAME`, `CONNECTOR_HEADLESS`. The install kind is `docker` with `APP_INSTALL=docker`, `headless` with the flag or variable, `bundle` with `APP_INSTALL=bundle`, else none (a source run). Headless and Docker skip the start-at-login entry.
- **Pairing:** `pairAtStart` pairs once when the connector isn't paired. `invalidCode` (the hub's one 401 for wrong, used and expired) is logged and the code's sha256 goes to `<data>/pairing.json` (`openSpentCodes`), as does a code it paired with; such a code is never sent again. `unreachable`, `hubOff` and `tooManyAttempts` are tried again, doubling from 5 s up to 5 minutes. It never exits.
- **Hub:** `POST /api/hub/pairing-codes` takes `kind` (`desktop` 10 minutes, `headless` 24 hours) and answers the code's `id`. `GET /api/hub/pairing-codes` lists the unused pairing codes (never a user-change code), `DELETE /api/hub/pairing-codes/:id` withdraws one. `pairing_codes` keeps the code's sha256 in `code_hash` and a uuid `id` that can leave the server. The install kind is stored in `devices.install` from the pair body and `X-Connector-Install`, and listed as `install`.
- **What a root sits on (6.3.0 Step 5):** a device's `PUT /api/hub/device/roots/:id/index` carries `mount` (`type`, `share`, `readOnly`, from `/proc/self/mountinfo`; a UNC path is a share); `GET /api/roots` returns it as `mount`. A share is labelled **Rescanned only**, a read-only mount refuses writes with 403 `path_read_only`. The connector checks its roots every 30 s (`CHECK_MS`) and the hub its own at the rescan tick (`scanner.check`): a root back after missing, or with another device and inode, is watched again and indexed. See ADR-0014 and ADR-0024.
- **Pairing and the machine page (Step 7):** **Settings → Hub**'s **Pair a device** posts `kind` (`desktop` or `headless`) and, for `headless`, shows the compose file, the `install.sh --headless` line and the Windows silent line (`apps/web/src/lib/pairCommands.ts`) with the hub's address and the code; unused codes are listed with **Withdraw** (`GET`/`DELETE /api/hub/pairing-codes`). The machine page reads the architecture from the connector's `os` (`deviceSystem`, `packages/core/src/services/managedSlicer.ts`), shows `install` and, for `docker`, the update command. `PATCH /api/hub/devices/:id` with `useAsWorker: true` is refused with 409 `slicing_unsupported` for Linux on ARM (`deviceCanSlice`).
- **From the hub instead of the local page:** `POST /api/hub/devices/:id/sync/held` (`{ rootId, action }`, the machine's projects section) sends the live `sync.held` request; `POST /api/hub/devices/:id/user` (`{ userId, projects }`, hub.manage) changes a `headless` or `docker` connector's user with no code (409 `device_has_screen` for the rest), the same change as `/api/hub/device/user` (`setDeviceUser`).
- **What starts it** (Steps 3, 3b and 5b): on Linux a systemd user service (`install.sh --headless`), on Windows Server a scheduled task at boot (`packaging/headless-task.mjs`, run by the installer for all users, `/ALLUSERS`, in Program Files). The task runs S4U as the installing admin, or as a named account with its password for SMB shares (`/ACCOUNT`, `/PASSWORDFILE`): the account gets `SeBatchLogonRight` and Modify on the install folder through `packaging/headless-account.ps1`, which takes the password on stdin, and its data stays in its own profile. A switch of account hands the old data over in `<install>\handoff` (`takeHandoff` in the launcher). Both run `launcher.mjs --background --headless`. A headless launcher starts its program again after a crash (5 s, doubling to 5 minutes, `crashDelay`) and exits only on a clean stop (0); systemd also restarts a killed launcher, the task can't.
- **Updates in Docker:** `createUpdater` downloads nothing with `APP_INSTALL=docker`; while the hub is newer it logs once, and the local page says, to run `docker compose pull`, then `docker compose up -d`.
- **Container images (ADR-0024, Plan 6.3.0 Step 4):** the `Dockerfile` has the app (default), `--target connector` and `--target slicer` (x64 only). Both runtime images use `docker/entrypoint.sh`: with `PUID`/`PGID` it gives `APP_DATA_DIR` to that user (only the entries that differ, never a mounted folder) and drops to it with `setpriv`; without them it stays root. The connector's tree comes from `node packaging/build.mjs --product connector --image <dir>`, the same install and prune as its archive without Node, launcher, zip or installer. `release.yml` builds each architecture on a native runner, pushes by digest and merges one tag; `images.yml` and `scripts/image-test.sh` check both architectures. A system that can't run a slicer (`slicingSupported`, Linux on ARM) lists no releases, shows `managed.supported: false` in `GET /api/integrations/adapters` and answers `POST /api/integrations/:id/slicer/install` with 409 `slicing_unsupported`.

### Connectors follow the hub's address (6.3.0 Step 7b, ADR-0014)

- **What a connector keeps** (`apps/connector/src/state.ts`, `hubUrls.ts`): `hubUrl`, the address that answered last; `nextHubUrls`, newer addresses the hub announced that haven't answered yet, newest first, at most 4; `link`, the pairing `sync.json` and `presets.json` belong to (`<address at pairing>|<device id>`), so a new address keeps both; `startedWith`, the `CONNECTOR_HUB_URL` last applied.
- **Announcing:** `connectorAddress(config, used, saved)` (`apps/server/src/config.ts`) is the Public address (`publicUrlOf`; `saved` is the `settings` row `publicUrl`, `lib/publicUrl.ts`, since 6.3.0 Step 8b), else, outside Docker and with no flag or env port, `used` with the port saved for the next restart when `used` names the port in use. A `PATCH /api/server-config` sends the live `hub.address { url }` to each connected device where it differs from that device's `devices.hub_url`; every `GET /api/hub/events` answers the same as `X-Hub-Address`, so an offline connector hears it at its next connect.
- **Reporting:** the connector sends the address it used as `X-Connector-Hub` on every connect; the hub stores it in `devices.hub_url` (`hubAddressSchema`, http(s), at most 2048 characters) and lists it as `hubUrl`, which the machine page shows under **Connection**.
- **Trying:** each connect round first checks the announced addresses, newest first (`GET /api/health`, then `GET /api/hub/device/me` → `{ id }` with the token): the first one that knows this device becomes `hubUrl` and the older ones go (`answered`). A 401 there drops that address for the run, never the pairing; a 401 on `hubUrl` itself is still a revoke.
- **By hand:** `changeHub(url)` runs the same check, then moves and reconnects; it throws `HubAddressError` (`badUrl`, `unreachable`, `hubOff`, `unknownDevice`). The local page has it at `GET`/`POST /hub` (Origin-checked), and `POST /hub/pair` unpairs with the new address kept for the pair form. Headless, `followHubAtStart` (`start.ts`) moves a paired connector when `CONNECTOR_HUB_URL` differs from `startedWith` and from `hubUrl`, retrying an unreachable hub, and unpairs for `unknownDevice` so `pairAtStart` can pair with a new code.
- **A database behind the connector's cursor** (a backup restored, or a hub moved with one): when `Last-Event-ID` is above the `hub_events` sequence, the events route moves `sqlite_sequence` past it, so new events aren't taken as seen.
- **CORS of `/api/whoami`:** the origins of `hubUrl` and `nextHubUrls` (`hubOrigins`).

### Unpair and remove a connector (6.3.0 Step 7c, ADR-0014, ADR-0024)

- **Telling the hub:** `DELETE /api/hub/device/me` (`routes/hubDevice.ts`, device token, 204) deletes the caller's `devices` row like an admin's revoke and ends its stream. `removeFromHub(store)` (`apps/connector/src/hub.ts`) calls it with a 10 s limit: 204, 401 and 404 count as told. `link.unpair({ tellHub })` calls it first and resolves whether the hub was told; the local page's `POST /unpair` says which. `/hub/pair` and `followHubAtStart` pass `tellHub: false`.
- **`--unpair`:** `main.ts` tells the hub, forgets the token and exits; the launcher runs it in the newest program (`launcher.mjs --unpair`, before its single-instance check), so the connector must be stopped first.
- **Remove this computer:** `GET`/`POST /remove` on the local page, shown when `uninstallCommand(APP_HOME_DIR)` (`packages/host/src/uninstall.ts`) finds `install.sh` (macOS, Linux) or `unins000.exe` (Windows) beside the launcher. The sync box is refused while `link.sync.state()` has `pending` changes or held deletes, a sync `error`, or the link isn't online; the POST checks it again. It unpairs, starts the command detached with `--wait-pid` and ends the process.
- **`packaging/install.sh --uninstall`:** waits for the pid, stops the systemd unit and the launcher, runs `--unpair` (connector), deletes the install folder, `applications/<id>.desktop`, `autostart/<id>.desktop` (under `XDG_CONFIG_HOME` and `~/.config`, where `autostart.ts` writes it), the unit, the LaunchAgent and the `.app`, and, only with `--delete-data` and `--delete-sync`, the data and the `3D Maker Suite` folder. The launcher exports `APP_HOME_DIR` (its own folder; the `.app`'s `Contents/Resources` on macOS).
- **Windows uninstaller:** `CurUninstallStepChanged` in `packaging/setup.iss`: `POST http://127.0.0.1:4301/unpair` on a running connector, stop the task and the processes under `{app}
ode`, `launcher.mjs --unpair` if the account's own data is the connector's, delete the Run value, then `DelTree` the data and, for the connector, the sync folder if answered (`/DELETEDATA`, `/DELETESYNC`, or asked once with No as the default).

### Replace a machine with a new computer (6.3.0 Step 7d, ADR-0014)

- **Code:** `POST /api/hub/devices/:id/replace-code` (`{ kind }`, hub.manage) → `pairingCodeSchema`. The row has `device_id` and `replaces = true` and the device's user; making one deletes the device's earlier replace codes, a user code deletes only the device's user codes (`userCodesOf`). `GET /api/hub/pairing-codes` lists neither.
- **Takeover:** `POST /api/hub/pair` with a replace code runs `takeOver` (`routes/hub.ts`) in the pairing's transaction: new `token_hash`, the new machine's `os`, `connectorVersion`, `install`; `system`, `hub_url`, `update_failed`, `outdated_since`, `sync_state`, `preset_install`, `catalog_install`, `last_seen_at` cleared, `slicers` and `preset_accounts` emptied, `pending_setup` set; the device's `hub_events` deleted and its managed worker integrations' `slicerPath` cleared. Then `channel.end(id)` drops the old token's stream. `pairResultSchema` has `name`; the connector stores it as `deviceName`.
- **Folders:** `GET /api/hub/devices/:id/folders/check` (live, the machine page's guard) answers each shared folder with `found` from an `fs.list` on the device (a 4xx answer is not found; offline 409, no answer 504). `POST /api/hub/devices/:id/folders/move` (`{ from, to }`, the folders' guard) checks `from` is listed, `to` absolute, not overlapping another shared folder and there on the device, then rewrites the folder and every device root inside it with `devicePathMoved` (`packages/core/src/schemas/roots.ts`), queues `folders.set` and then `roots.changed`.
- **Slicers:** the first `PUT /api/hub/device/slicers` with `pending_setup` clears it and runs `workers.setUpAgain(deviceId, found)` (`integrations/workerSlicer.ts`) in the background: managed → `install(id, tag)` for the release whose tag is `slicerVersion`; installed → `check(id, { slicer })` with a found slicer of its library (the one at the old path first), else `slicerPath` cleared. It logs each worker's outcome.

### A backup before every migration, rollback in Docker (6.3.0 Step 8, ADR-0009)

- **Start order** (`apps/server/src/main.ts`): `applyPendingRestore(dataDir, VERSION)`, then `newerDatabase(file)` (6.3.0 Step 8c, below), then `openDb(file, false)`, `backupBeforeMigrations(db, dataDir)` (`updates/updates.ts`), then `migrateDb(db)` (`packages/db`).
- **Backup:** `<dataDir>/last-run.json` `{ version, backupFor? }` keeps the version that last opened the data. When it differs from this one and `pendingMigrations(db)` (drizzle's rule: a migration newer than the last `__drizzle_migrations.created_at`; no table = a new database = none), an `update-<time>.zip` is made and an `update` entry joins `updates.json` (5 kept, as before). No record (the first start of 6.3.0) still backs up, with `fromVersion: ""` and no rollback. The in-app update writes `backupFor: <toVersion>` with its own backup, so that start makes none. The record is written before migrating, so a failed migration doesn't back up twice.
- **Docker rollback:** `POST /api/updates/rollback` on `APP_INSTALL=docker` stages the backup (`stageRestore`) and writes `<dataDir>/rollback.json` `{ version, from, backup }`; no hand-over, no restart. `applyPendingRestore` leaves the staged restore alone while the marker names another version. `GET /api/updates` returns `rollback: { version, backup, tag }` (`tag` adds `APP_IMAGE_TAG_SUFFIX`, `-slicer` on the slicer image) while both exist; the shell's banner and **About & updates** show it. `DELETE /api/updates/rollback` (`discardStaged`) cancels it; any `stageRestore` (a Backups restore) drops the marker first. At start, a marker without a staged restore means the rollback was applied (by X, or earlier by a pre-6.3.0 X): a `rollback` entry joins the history and `last-run` counts as X.

### A database from a newer version (6.3.0 Step 8c, ADR-0009)

- **The check:** `newerDatabase(file)` (`packages/db`) opens the SQLite file read-only and says true when `__drizzle_migrations` holds a `created_at` that no migration in `packages/db/migrations` has. A missing file or one never migrated says false.
- **Restore:** `stageRestore` runs it on the staged `app.sqlite` after the manifest check (and for `format > FORMAT`) and throws `BackupError` code `newer_backup`, details `{ version?, app }`; `version` is the manifest's (written by `createBackup` since 6.3.0, `lib/version.ts`). Upload and restore answer 400 with that code; **Backup & export** shows `settings:backup.newer` or `newerUnknown`.
- **Start:** `main.ts` runs it right after `applyPendingRestore`, before `backupBeforeMigrations` writes `last-run.json`. On true it prints `newerDataMessage(dataDir)` (`updates/updates.ts`: `last-run.json`'s version; Docker: the image tag with `APP_IMAGE_TAG_SUFFIX`, or a staged `rollback.json`'s) to stderr and exits with `NEWER_DATA` (78). `packaging/launcher.mjs` reads that last line of `server.log`, writes it into `starting.html` (`STOPPED` in `loader.html`) and opens it; headless it doesn't restart on 78. `scripts/start.mjs` exits with any code but 75.

### What a backup holds (6.3.0 Step 8b, ADR-0009)

- **Contents** (`backup/backup.ts`): `FILES` (`app.sqlite`, `secret.key`), `DIRS` (`photos`, `thumbnails`, `quote-files`, `quote-docs`, `email-files`, `versions`, `models`, `brands`, `filament-brands`) and each `slicers/<id>/config/user` that `lstat` shows as a real folder (zip presets with the hub off; a junction to `presets/<lib>` with it on), and each real `slicers/<id>/config/system` (a worker's copy of a zip's system presets, 6.3.0 Step 8i; a server slicer's is a junction into its install, and a source device's copy, marked `.from-device`, is sent again on sync). `applyPendingRestore` swaps those preset folders one by one (the live one goes to `pre-restore/slicers/<id>/config/<user|system>`) and never moves `slicers/` itself. At start, `repointWorkers` (`managedSlicer.ts`) points a worker row whose `slicerConfigDir` names another data folder (a restore or a move) at its own `slicers/<id>/config`.
- **`NOT_BACKED_UP`** marks every other data-folder entry `rebuilt` or `machine`; `backup.test.ts` scans `apps/server/src` and `packages/host/src` for `join(<dataDir>, "x" | CONST)` and image routes' `dir: "x"`, and fails for a name in neither list.
- **Public address:** a `settings` row `publicUrl` (`lib/publicUrl.ts`). `PATCH /api/server-config` writes `publicUrl` to the row and a copy to `config.json`'s `publicUrl` (clearing removes both; 6.3.0 Step 8j), `host`/`port` to `config.json`. The copy is for a rollback to a version before 6.3.0, which only reads the file. `main.ts` runs `syncPublicUrl(db, dataDir)` after `migrateDb`: a missing row takes the file's copy (a backup from before 6.3.0, or the first start after the update), and a row wins over the file, which then follows it (a restored backup's address is not overwritten by this machine's). `APP_PUBLIC_URL` still wins.
- **Slicers installed again:** `buildApp({ reinstallSlicers: true })` (from `main.ts`) runs `installer.reinstallMissing()` on ready: each non-worker managed row with `slicerVersion` whose `programExists` is false gets that version's release, one install at a time through the shared job; `run()` rewrites the restored absolute `slicerPath`/`slicerConfigDir` and keeps `config/`. No release, a failed fetch or install raises the one-shot `slicer_reinstall_failed` (entity `<id>:<version>`), resolved by any later install or by removing the slicer. Skipped where `slicingSupported` is false.

### Restore and restart in one go (6.3.0 Step 8d)

- **Flow:** **Restore and restart** calls `POST /api/backups/:name/restore` (stages it), then `POST /api/server-config/restart` through `useRestartServer` (`pages/settings/ServerSection.tsx`, shared with **Restart server**). The overlay (`restarting` with `restore: true`) says the restored data has its own accounts; it waits up to a minute, then shows the address, and in Docker `docker compose up -d`.
- **What it applied:** `stageRestore` adds `source` (the zip's name) to the staged `manifest.json`. `applyPendingRestore` returns `RestoreInfo { backup, createdAt }` or null; `main.ts` passes it as `buildApp({ restored })`. `GET /api/backups/restore` (Admin role) answers `{ waiting, restored }`: `waiting` is the staged manifest unless `rollback.json` exists (a Docker rollback keeps its own banner). `DELETE /api/backups/restore` runs `discardStaged` for such a restore. **Backup & export** shows `restored`; `RestoreBanner` in `SettingsShell` shows `waiting` with **Restart now** and **Cancel restore**.
- **Docker restart:** with `APP_INSTALL=docker` the restart callback in `main.ts` exits with 75 instead of spawning a child, so `unless-stopped`, `always` and `on-failure` all start the container again. `scripts/image-test.sh` (step 5) checks it with `on-failure`, a restore through the API and the restored data.

### Uninstall… and Undo restore (6.3.0 Step 8f)

- **Uninstall…** (`AboutSection.tsx`, Admin role: its own rule in `lib/auth.ts`): `GET /api/server-config/uninstall` answers `{ kind, dataDir }`, `kind` from `uninstallKind` (`routes/serverConfig.ts`): `docker` (`config.docker`), `self` (`uninstallCommand(APP_HOME_DIR)` finds `install.sh` or `unins000.exe`), `installer` (a bundle without them: installed before 6.3.0), else `source`. `POST` `{ deleteData }` (only with `stop`) runs `startUninstall` (409 `not_removable` if it can't), answers 202, then stops with exit 0 like **Stop server**. `install.sh --uninstall --wait-pid` or `unins000.exe /DELETEDATA=` does the removal; both inherit `APP_DATA_DIR` and delete that folder when set. The web shows the `uninstalled` overlay. Docker and source get commands and steps only; the `Removal` option of `buildApp` replaces the starter in tests.
- **`pre-restore`:** `applyPendingRestore` writes the staged manifest plus `restoredAt` to `pre-restore/manifest.json`. `previousData` reads it (the folder's mtime for an older one) and gives `until` (+7 days, `KEEP_PREVIOUS_MS`) and `canUndo` (has `app.sqlite`, not `newerDatabase`: a failed update's undo or a Docker rollback leaves newer data there). `prunePrevious` runs in the hourly log-retention job and on `GET /api/backups/restore`, which also answers `previous`.
- **Undo restore:** `POST /api/backups/pre-restore/restore` `{ confirm: true }` (Admin role, the restore rule) runs `stageUndoRestore`: `pre-restore` is renamed to `restore-pending` with a manifest `undo: true`, then the web restarts as for a restore. At the start it is applied like any restore, so the undone data lands in a new `pre-restore`. `discardStaged` renames a staged undo back to `pre-restore`, so **Cancel restore** and a new restore lose nothing. `RestoreInfo.undo` picks the banner and after-restart texts.

### Restore on a new install, uploads to disk (6.3.0 Step 8e)

- **First-run restore** (`routes/auth.ts`): `GET /api/auth/setup/backups` lists `backups/`, `POST /api/auth/setup/backups/upload` takes a zip, `POST /api/auth/setup/backups/:name/restore` `{ confirm: true }` stages it and calls `restart` after the reply (`202 { ok, docker }`). Each runs `firstRun(req, token)`, the check `/setup` uses: `409 setup_done` once a user exists, else loopback socket and Host, `APP_PASSWORD`, or the setup token (header `x-setup-token`). `isPublic` passes the `/api/auth/setup/` prefix so they answer 409, not 401, once users exist. The setup page (`SetupRestore` in `pages/auth/AuthPages.tsx`) waits with `waitForRestart` (`ServerSection.tsx`, the overlay `Root` now also mounts on `/login` and `/setup`), then goes to `/login`.
- **Streamed uploads:** `application/zip` is a raw-stream parser (no Fastify `bodyLimit`). `receiveBackup` (`routes/backups.ts`, both upload routes) refuses a `Content-Length` over `statfs(backups/)`'s free space with `507 insufficient_storage`, pipes the body to `backups/uploaded-<ms>.zip.tmp`, validates it with `stageRestore` (then `discardStaged`) and renames it. No size cap. Slicer zips (`routes/slicerZip.ts`) stream through `writeHashed` to `slicer-zips/<id>.zip` (100 MB cap, also checked from `Content-Length`) and `unpackSlicerZip` reads the file (`yauzl.open`). Import sheets (`routes/import.ts`, 10 MB) stay buffered: ExcelJS and the CSV reader parse the whole file in memory anyway. The web sends files with `uploadWithProgress` (`lib/api.ts`, XHR) for the progress bar.

### Email (6.4.0 Step 19)

Email goes out through the `email` notification channel (`apps/server/src/alerts/channels.ts`, nodemailer, a new transport per send). A `Notification` may carry `mail: { subject, text, html, attachments }`; the email channel sends it, and falls back to the title, body and link without it. `mailOf(db, prefs, type, vars, dataDir)` builds it from the default template of the type in the `email_templates` table (`emailTemplatesOf`, `lib/templates.ts`; `defaultTemplate`, core `schemas/emails.ts`), with `companyVars` and the type's own variables, through `renderEmail` (core `services/emailRender.ts`, since 6.5.0 Step 11: the template's sections filled, then drawn as email-safe HTML and as plain text from the same content). The images the HTML uses come from `loadEmailImages` (`lib/emailImages.ts`): the company logo as an inline attachment named `cid:company-logo`, an SVG converted to PNG with `@resvg/resvg-js` (loaded on demand, cached by file and time; a failure only drops the logo). `evaluateAlerts` reads the preferences once and `messageOf` fills `alert.*` from `textOf`, the sync log lines and the alert's link. It delivers only alerts no check has handled yet (`alerts.notifiedAt`) and the ones still owed (an empty time per channel in `alertStates.notifiedAt`), so a destination, channel or notify kind turned on later gets nothing old (ADR-0016, amended 6.4.0 Step 24). Both test buttons (`POST /api/alerts/channels/:id/test`, `POST /api/auth/me/delivery/test`) send `testNotification`. The mail server is `/api/alerts/channels/email` under `settings.emails`; the templates are listed in Settings → Emails (`EmailsPage`, `TemplatesTable`) and edited in their own page, `/settings/emails/templates/new` and `/$id` (`pages/settings/emails/`, a lazy route chunk: the **Email** settings, the sections with the document editor's list and forms, and a preview rendered in the browser into an `<iframe sandbox="">` at desktop and phone width with the plain-text part), through `/api/email-templates` (see Templates, below). See ADR-0025 and ADR-0026.

The preferences response carries `defaultAccent` read-only (6.7.0 Step 3): the `#rrggbb` emails and documents use, from `lib/accent.ts` — the company's `companyAccent` with accounts on, the app's `accent` without.

### Company branding (6.4.0 Step 18)

The company's name, address, email, phone, website and NIF are the preferences `companyName`, `companyAddressLine1`, `companyAddressLine2`, `companyPostalCode`, `companyCity`, `companyCountry`, `companyEmail`, `companyPhone`, `companyWebsite` and `companyVat`. Its logo is the branding kind `company-logo` (`PUT`, `GET` and `DELETE /api/branding/company-logo`): PNG, JPEG or SVG, kept as `<dataDir>/photos/branding-company-logo.<ext>`, so backups carry it. An SVG is served with the sandboxing CSP of `imageReply`. Writes need `settings.branding`; reads need a session. Since 6.4.1 all three branding kinds (logo, favicon, company-logo) take the same types — PNG, JPEG, SVG — because the PDF quote draws the company logo and pdfkit never embeds WebP; a WebP logo or favicon file uploaded before then still serves until it is replaced or removed.

### The quote document (6.4.0 Step 22)

`POST /api/costs/quotes/:id/document` (costs write) makes a saved quote's PDF; `GET` the same path (costs read) downloads it as `<year>-<number>.pdf` (`2026-1.pdf`), 404 `document_missing` without one. The body is `{ labels }` (`quoteDocumentLabelsSchema`): the lines table's and the totals' words, which the web app fills from `costs:document.*` in the user's language (`documentLabels`), since the server keeps no translations; `{{…}}` in them are filled with `fillTemplate`. The other words (the details' labels, **Notes**, the page number) are the template's own text since 6.5.0 Step 5. The server builds the model (`quoteDocumentModel`, `lib/quoteDocument.ts`) from the saved quote, its projects' names, the client, the company preferences and logo (`brandingFile`), and the user's `language` and `dateFormat`; the lines and totals come from core (`quoteDocumentLines`, `quoteDocumentTotals`, `services/quoteDocument.ts`) and the money, percent and day formatting from core `format.ts`, which the web's `lib/format.ts` uses too. Since 6.5.0 Step 6 each line carries every value it holds, raw:
- the discount and tax shares (`splitByWeight`);
- the project as quoted;
- the figures per print;
- the cost by part, and the failure margin and markup shares;
- its tax target (6.5.0 Step 12b): production, labour, or a line added by hand's kind (production, labour or other; a manual line stored without one is production), which picks the discount and tax it shares and fills the **Type** column (`kind`).

The labor line carries the labour per print and the project's labor added together (6.6.0 Step 20): one line in hours when both kinds' hours × rate still give their amounts and share a rate, else flat at the total. Since 6.6.0 Step 25 a part printed several times per print is priced per copy and its line carries that part's own margin and markup, and an uploaded file with its own line is named from the form's `uploads` (`quoteDocumentModel` passes them through).

`quoteLineValues` turns a line into `{ kind, value }` per column of `DOCUMENT_TYPES.quote`, and the renderer formats them (`document/format.ts`, the labels' `hours` and `taxIncluded` words). The figures are the quote's `quote.details` (`quoteLineDetailSchema`, by line key). The web works them out with the price:
- `estimateSlicedPlates`, `detailsByProject`;
- a slot's colour from its spool, else the 3MF;
- its length from the preset's density and diameter (`filamentMeters`), else the 3MF's metres per gram.

The quote routes add each project's name, number, description, tags, `updatedAt` and `setupAt` (its plates' latest `updatedAt`) on every save that carries `quote` (`withProjectDetails`, `lib/quotes.ts`), to each line sent without a `project` key; a line sent with one keeps the stored project (6.5.0 Step 6b). `Quote.outdated` lists the projects changed since (`outdatedProjects`: the project's `updatedAt`, its tag names, or its plates' `updatedAt` against the stamp): always on `GET /quotes/:id`, and on the list only while `validUntil` is today or later. The quote page shows the stored `cost` and `quote` until **Update** or a change to the plates, projects, files or typed-in print works the price out again. They leave those out for a project the caller can't see (`withVisibleDetails`). A quote saved before them takes its projects as they are now. `quotes.clientReference` (migration 0172) is the client's own reference: a form field, `{{quote.clientReference}}` in documents and quote emails, a column on every line, and a quotes import/export column. See ADR-0026. `renderQuotePdf` hands it to the section renderer (`renderDocument`, see Document templates below), which lays it out with pdfkit on the template's paper (A4 or Letter) in Inter (`apps/server/assets/fonts`, OFL); an SVG logo goes through svg-to-pdfkit with only `data:` images. The file is written to `<dataDir>/quote-docs/<id>.pdf` through a temporary file, `quotes.documentAt` is set and `updatedAt` kept. `quoteDocumentState` (core) calls it stale when `updatedAt` is later: a `PATCH` that changes the quote or its projects bumps `updatedAt`, one that only archives doesn't. Deleting the quote removes the file (`deleteItem`'s `file`). `quotes.validUntil` (a day) is the quote's own **Valid until**; without one the document uses the day it's made plus `quoteValidityDays`. See ADR-0025.

### Sending a quote (6.4.0 Step 23)

`routes/quoteSends.ts` (under `/api/costs`, apart from `costsRoutes` because it needs the secrets key): `GET /quotes/:id/send` (costs read) answers `quoteSendInfoSchema`: `smtp` (`emailReady`: the `email` channel on and complete), the quote's email variables (`quoteEmailVars`, `lib/quoteSend.ts`: `companyVars`, `quote.*`, `client.*` from `quoteParties` shared with the document, `project.names` as an `Intl.ListFormat` list, `user.name`, in the caller's language and formats; **Valid until** as the document has it), the `quote` email templates (default first) and the attachment's name. Each template comes with its To, Cc and Bcc filled by core `fillRecipients`, and `missing`, the variables left out for lack of a value (6.5.0 Step 4). Each template also carries its `content`. `SendQuoteDialog` fills it with core `fillEmailContent` (6.5.0 Step 11) and the person writes each text section and column in the rich-text editor, with an iframe preview, with `EmailListInput` chips for To, Cc and Bcc; recipients they changed are replaced by another template's only if they say so. `POST /quotes/:id/send` (costs write, `quoteSendInputSchema`: To, Cc, Bcc, at most 20 valid addresses, subject, the filled `content`, template id) refuses without SMTP (409 `smtp_missing`) or a fresh document (409 `document_stale`), renders the content with `renderEmail(…, {})` and the logo images, and sends one message with `sendEmail` (`alerts/channels.ts`: the channel's server and `from`, nodemailer, the PDF from `quote-docs` and the logo, if used, attached). Only an accepted send sets `quotes.sentAt` and goes in the email history (below); a refusal is 502 `send_failed` with nodemailer's reason. The quote page's **Sent emails** table is the history list fixed to the quote (`GET /api/emails?quoteId=`, below), newest first, and its **Sent on** line takes that list's newest row; `GET /quotes/:id/sends` went with it in Step 27e. `quotes.sentAt` is a column since 6.6.0 Step 27 (it stays when the history is cleaned); core `quoteSendState` says **Changed since sent** (`updatedAt` after `sentAt`). The quotes export appends `EXPORT_COLUMNS.quotes` (`sentAt`, and `sentTo` from the last email while the history has it), which the import preview recognises and leaves out. See ADR-0025.

**Sending an order's email** (6.6.0 Step 28b): `routes/orderSends.ts` (under `/api/orders`, beside `ordersRoutes` and apart from them because it needs the secrets key): `GET /:id/send?status=` (costs read; without `status`, the order's own) answers `orderSendInfoSchema` (core `schemas/orderSend.ts`: the quote's, without the attachment — an order has no PDF): `smtp`, the order's email variables (`orderEmailVars`, `lib/orderSend.ts`: `companyVars`, `order.number` padded to three, `order.status` the status asked for, as stored — the window puts the translated name in, `order.price` with the currency, the linked quote's number and client reference, empty without one, `client.*` from `quoteParties`, empty without a client, `project.names` as `quoteEmailVars` joins them, `user.name`, in the caller's language and formats) and the templates of `orderEmailType(status)` (core `schemas/emails.ts`: the four default statuses have their own type, any other status `order`), the default first, then those of type `order` when that is another type. A status an email may be sent for is one of the `orderStatuses` preference or the order's own (a status left out of the list after an order took it); another answers 400 `invalid_status`. `POST /:id/send` (costs write, `orderSendInputSchema`: the quote's fields plus `status`) renders the content as for a quote and sends one message with `sendEmail`, the message's own pictures attached when it shows one; it changes nothing on the order, and only an accepted send goes in the email history (below) as type `order` with `orderId`, the padded number as `itemLabel` and the status as `orderStatus`, answering the stored email's list row. A refusal is 502 `send_failed` with nodemailer's reason. See ADR-0027.

**Email history** (6.6.0 Step 27, ADR-0027): every email the mail server accepted is a row in `emails` (type `alert`, `test`, `quote` or `order`, recipients, subject, `html` and `text` with their `contentSize`, the template's and the sender's name, who sent it, and the quote or order by id and by `itemLabel`), with its files in `email_attachments`. Their bytes are in `<dataDir>/email-files/<sha256>`, once per content. `recordEmail` (`lib/emailLog.ts`) writes both, after the send: from `sendVia` for the `email` channel (its `SendContext`: type, data folder, log, who pressed a test button), from `sendQuote` and from `sendOrderEmail`. It never throws: what can't be kept is logged with `warn`, and a file that can't be written leaves its row with `removedAt`. Deleting a quote, an order or a user keeps the emails without the link (`set null`). Migration 0179 made the tables, filled `quotes.sentAt` and moved every `quote_sends` row (the table until 6.5) into `emails`, with its id and no message.

`routes/emails.ts` (`/api/emails`, 6.6.0 Step 27b) reads and cleans the history; `alert` and `test` emails need `settings.emails`, `quote` and `order` emails costs read (costs write to resend), and cleaning `settings.emails` plus, for those two types, costs write. Another's email is 404. `GET /` is a list route, newest first, without the message (`hasContent`, `contentSize`, `attachmentCount`, `attachmentSize`, `attachmentsRemoved`), with the column filters of `sentEmailFilters` (core `schemas/sentEmails.ts`; `to` looks in To, Cc and Bcc, `quoteId` and `orderId` fix a quote's or an order's own table). `GET /stats` takes the same filters: the emails, the files still there, the message and file bytes (a stored file counts once), the oldest and newest, and `cleanable`. `POST /clean` (filters in the query, `{ action: "attachments" | "emails", expected }`) refuses with 409 `emails_changed` when another number matches, and removes from `email-files` what no row needs any more. `GET /export` (6.7.0 Step 5) streams the history as one zip (`lib/emailsFile.ts`, `emailsZip`, copied from `projectFiles.ts`' `sendZip`): `manifest.json` (`emailsManifestSchema`), then `emails/<id>.json` oldest first (`exportedEmailSchema`, no `userId`, accounts differ between servers), then `files/<sha256>` once per stored file those emails still have; only the ids are read up front, each JSON is made when its turn comes, the files go in uncompressed. Rights as for the list (`reach(user).readable`), no rule of its own in `lib/auth.ts`; the log takes the count alone. `POST /import` (6.7.0 Step 5b) takes the same file as a raw `application/zip` body, written to `<dataDir>/email-imports/<uuid>.zip` (cap 2 GB, 413 `file_too_large`), with an auto backup first and the file removed after; `importEmails` (`lib/emailsFile.ts`) adds what isn't here — an email already here stays as it is, a file's sha256 must match its name (400 `invalid_file`), the limits are 25 MB per email, 500 MB of the emails' JSON and 100 MB per file (400 `zip_too_large`), a quote or order that isn't here leaves its link null with its `itemLabel` kept, files neither in the file nor here get `removedAt`, `resentFromId` only when the original is here or in the file, and `userId` null — and answers `{ added, skipped }` (`emailsImportResultSchema`). Its own rule in `lib/auth.ts`: `settings.emails` and costs Write, since the file can carry every type; it never sends. `GET /:id` gives the message with its `cid:` pictures as `data:` addresses, and its files; `GET /:id/attachments/:attachmentId` downloads one (`attachment`, `nosniff`; 404 once deleted). `POST /:id/resend` (`resendEmailSchema`: to, cc, bcc, `withoutAttachments`) sends the same message and files again and keeps a new row with `resentFromId`: 409 `email_content_removed` or `email_attachments_removed`, `smtp_missing` and 502 `send_failed` as for a quote. `lib/sendMail.ts` (`deliverEmail`) holds what a quote send, an order send and a resend share: send, its errors, the history.

**Quote status** (6.5.0 Step 6c): `quotes.status` (`QUOTE_STATUSES` in core `schemas/enums.ts`: `open`, `sent`, `accepted`, `canceled`, `expired`) and `quotes.statusAt`, when it last changed (migration 0173, which backfills: an order → `accepted`, else past `validUntil` → `expired`, else a send → `sent`, else `open`; `statusAt` null). The rules are pure functions in core `services/quoteStatus.ts`; days are the server's local day (`quoteToday`). `POST /quotes` takes `status`, else `newQuoteStatus` (`expired` when `validUntil` has passed). `PATCH /quotes/:id` with `status` sets it (a hand-set status wins); else a changed `validUntil` goes through `quoteStatusOnDateChange` (`expired` → what it earned, `earnedStatusOf`: an order, else a send, else `open`; `open`/`sent` with a past day → `expired`). `setQuoteStatus` writes `status` and `statusAt` only when it changes and keeps `updatedAt`, so the document stays fresh. `sendQuote` moves the status with `quoteStatusOnSend` in the transaction that sets `quotes.sentAt`; an order `POST`, a `PATCH` that links another quote, and an orders import call `acceptQuote` (`quoteStatusOnOrder`: `accepted` unless `canceled`). The expiry job (`expireQuotes`, `buildApp` option `quoteExpirySchedule`, hourly in `main.ts`, and once on ready) sets `open`/`sent` quotes with `validUntil` before today to `expired`, except those whose `statusAt` local day is after `validUntil` (set by hand since). The list sorts `status` in the order above and filters it as a select; the quotes import/export has a `status` enum column (empty: `newQuoteStatus`).

### Sender name (6.5.0 Step 3)

Every email goes out from the `email` channel's `from` (the address alone; `emailConfigSchema` refuses `<`, `>` and line breaks, with `smtpFromSchema`, `smtpPortSchema` and `senderNameSchema` from core, which the mail server card also checks as you type) with a name: `fromName` in the channel's config, overridden by `email_templates.sender_name`, and for a quote by the optional `senderName` of `quoteSendInputSchema` (sent with the send, never saved). `resolveSenderName` (core `services/email.ts`) takes the first name that is something once `{{app.name}}` and `{{company.name}}` are filled, and `fromOf` hands nodemailer `{ name, address }`, or the plain address without a name; nodemailer quotes or RFC 2047 encodes the name itself. `senderNameSchema` (core `schemas/emails.ts`: at most 100 characters, one line, `{{app.name}}` and `{{company.name}}` its only variables) checks all three places. Alerts and tests carry the template's filled name in `Notification.mail.senderName`, and `sendVia` fills the channel's default into the config it passes; `sendEmail` returns the `{ name, address }` it used. `GET /api/costs/quotes/:id/send` adds `from` (`defaultSender`) and each template's filled `senderName`; a sent email keeps them in `from_name` and `from_address`, null before 6.5.0 (migration 0169, which also split a saved `Name <address>` From into `from` and `fromName`).

### Production cost options per plate (6.4.0 Step 23d)

A plate setup (`plateSetupInputSchema`) has an optional `cost` (`plateCostSchema`): `printerWear`, `printerHours`, `accessoryWear`, `accessoryHours` (by accessory id), `maintenance` and `energy`. A field left out follows the settings, so older setups and quotes cost as before. A project stores it in `project_slice_plates.cost_options` (migration 0165, `{}` by default); a quote keeps it in its plates in `form`. It isn't part of a slice: saving a changed `cost` keeps the slice, and the quote slice cache ignores it.

`GET /api/costs/context` gives each printer today's combined `wearPerHour` and `maintenancePerHour` (as before), plus the parts: `device` (purchase price, effective lifetime, `counts` and `includesMaintenance` from the device or the Costs default, logged maintenance per hour, counted or not) and `accessories`, those on it now, with the same and their own `countInCosts` and `includeMaintenanceCost`. The parts come from `costDevices`; `deviceRates` derives today's rates from them, so recorded prints and stats don't change. Core's `plateRates(printer, energyPerKwh, cost)` applies a plate's options; with none it adds the same floats as `rateAt` (accessories first, in its order). `plateCostView` gives what the page shows, and `plateCostLeftOut` the items a plate switched off, which the cost cards name. The web's `estimateSlicedPlates` uses `plateRates` per plate, so a project's estimate, a quote, its `production` parts and the document's lines follow. `PlateCostFields` edits it in each plate and in Defaults for all plates (`SliceSetup`); Apply sets the defaults' options on every plate. A quote's print typed in by hand has the same options in its form (`cost`), used only while it has a printer. `plateCostOnPrinter` drops typed hours of accessories a newly picked printer doesn't have. See ADR-0007.

A plate setup can also carry `quantity` and `fileQuantity` (6.6.0 Step 24): how many times the plate is printed, and how many times its whole file is — one number per file, stored on every plate of it (`project_slice_plates.quantity` and `.file_quantity`, migration 0178, default 1); left out = 1, so saved setups and quotes before it keep their numbers (`platePrints`). A plate printed n times counts n everywhere — the project costs file quantity × Σ (plate quantity × the plate's cost), for cost, time, grams and metres: the web's `estimateSlicedPlates` (the project page, quotes and their document lines) and the server's `projectSetupCosts` (the projects list's Cost column) count it that way. It isn't part of a slice: a changed quantity keeps the slice.

### Document templates (6.4.0 Step 22a, sections since 6.5.0 Step 5)

A document template (`documentTemplateSchema`, core `schemas/documentTemplates.ts`; a row of `document_templates` since 6.5.0 Step 2) has a type, A4 or Letter, a layout (`euEnvelope`: the client in a DL window; `usEnvelope`: in a US #10 window; `blank`: no window) and its `content` (`documentContentSchema`, core `schemas/documentSections.ts`, `version: 2` since 6.5.0 Step 9): the page (margins in mm, base size, accent), the header (first page or every page, gap), the body and the footer (gap), each a list of sections, and the type's options (the quote's generic client). The section types are text, columns, details, image (the company logo), envelope window, lines table, totals, spacer, divider and page break; their text is a restricted ProseMirror/Tiptap JSON (`richDocSchema`, `schemas/richText.ts`) with variables as nodes, written by the web's `RichTextEditor` (`components/richText/`, Tiptap 3, loaded lazily; 6.5.0 Step 7), which cleans pasted content and every document it hands out to that schema (`clean.ts`). Table cells carry their shading and, since Step 7, the sides with a rule and its colour (`borders`, `borderColor`), which `tables.ts` draws side by side. `documentContentProblems` holds the rules between layout and sections (one window in an envelope layout, in the header; the lines table, totals and page breaks in the body; unique ids); the input schemas refine with it, and a `PATCH` changing only `layout` gets `applyLayout`. What a type offers (variables in groups, the lines table's columns, the totals rows) is `DOCUMENT_TYPES` (`schemas/documentTypes.ts`). Since 6.5.0 Step 6 a column has its header's i18n key and a value kind, and `defaultColumns` names the five the 6.4 document shows; the web sends every column's header in `labels.columns`. Since Step 9 the lines table section holds its columns (a value of the line or a text with `line.<key>` variables, header, width, alignment, decimals) and style, and the totals section its rows (order, shown, label, bold) and block; `documentTypeProblems` checks them against the type, and `defaultLinesTable` and `defaultTotals` give the 6.4 look. The renderer writes weights and lengths in the maker's `units`.

`quoteDocumentModel` picks `documentTemplateFor(documentTemplatesOf(db), "quote", quote.documentTemplateId)` (the quote's pick, else the default) and builds the variables, the lines, the totals and the logo; the renderer (`apps/server/src/lib/document/`) draws any type from that. `fillRichText` (core `services/richTextFill.ts`) fills the variables with the 6.4 rules: a line whose variables are all empty is dropped, a multi-line value gives lines, an unknown name stays as written. The text is laid out by the app (`textLayout.ts`: words measured per run, lines broken, runs on one baseline, exact alignment), and the tables too (`tables.ts`: merged cells, header rows repeated, a row never split), not by pdfkit's `continued` text or `doc.table`. Every section becomes boxes that a paginator (`flow.ts`) places; `renderDocument` returns the PDF and each section's box per page. The footer sits in the bottom margin and moves the body's end up when it is taller; the header and the footer are drawn on every page at the end, with `page.number` and `page.count`. `POST /api/costs/document-templates/preview` (costs manage) takes `{ template, labels, sample }` (`documentPreviewInputSchema`) and answers JSON (`documentPreviewResultSchema`): the PDF made by `sampleDocumentModel` from the real company details and logo and a made-up quote, in base64, with the page size, the envelope window's box (null on Blank) and each section's boxes (`renderQuoteDocument`); nothing is stored. Since 6.5.0 Step 10 a text, columns, details, image or divider section in the header or body can be placed (`place: { x, y, width }` in mm) on the first page, out of the flow; the body starts under the lowest placed box, and the editor warns about overlaps and the window (`layoutWarnings`). Pictures other than the logo are uploads: `POST /api/template-images` (PNG, JPEG or SVG body, up to 5 MB; costs manage or `settings.emails`) stores `<dataDir>/photos/template-<hex>.<ext>` and answers `{ source: "image:<hex>.<ext>" }`, `GET /api/template-images/:name` (session) serves it, and `pruneTemplateImages` removes, at start, the uploads no template names once a day old. The PDF renderer and the email resolver (`cid:image-<hex>`) both read them by source. The template editor page (`/settings/documents/new` and `/$id`, `pages/settings/documents/`, a lazy route chunk) edits the page settings and the sections by zone through core's `services/templateEditing.ts` (add, copy, remove, order, move to another zone; reordered by `@dnd-kit/react` or buttons), saves the whole template with one Save, posts the draft a moment after each edit and draws the answer with pdf.js (`PdfPages`, `pdfjs-dist` loaded on demand) with each section's box over it: a click selects the section, the selected one is outlined. See ADR-0026. An address is five variables per prefix (`company.*`, `client.*`: `addressLine1`, `addressLine2`, `postalCode`, `city`, `country`; core `services/address.ts`), from the company preferences and the client's columns of the same names. `quotes.documentTemplateId` (migration 0162) is the quote's pick; it is part of the quote, so changing it makes the document stale. See ADR-0025.

### Templates (6.5.0 Step 2)

Document and email templates are rows of `document_templates` and `email_templates` (migration 0168 moved the `documentTemplates` and `emailTemplates` preferences into them and dropped those rows). The columns a list sorts on are columns (`name`, `type`, `is_default`, and `format`, `layout` for documents; `subject` for emails); the message of either is the JSON `content` (an email's since migration 0174, which replaced `body`). An email template's `sender_name` and its default `to`, `cc`, `bcc` (JSON lists of addresses and variables, only on the types in core `TEMPLATE_RECIPIENTS`, today `quote`) are columns too. A partial unique index on `type WHERE is_default = 1` keeps one default per type. The built-ins (`builtin-<type>`, `BUILT_IN_*_TEMPLATES.en` in core) are rows too: `ensureBuiltInTemplates` (`lib/templates.ts`, called by `buildApp`) adds a missing one and makes it the default of a type that has none. Before that, `upgradeDocumentTemplates` gives version 1 content (6.5.0 Steps 5 to 8) the lines table's and totals' default settings (`upgradeDocumentContent`), and turns every document template still in the 6.4 shape (no `content.version`) into sections with core `sectionsFromLegacy` (`services/legacyTemplate.ts`: the Markdown blocks into rich text, the other fields into their sections), keeping its `updatedAt`; Markdown can't be read in SQL, so migration 0171 only renames the layouts (`brandingLeft` → `euEnvelope`, `brandingRight` → `usEnvelope`). In the same way migration 0174 keeps an email template's Markdown as `content: { markdown }`, and `upgradeEmailTemplates` (core `services/legacyEmail.ts`) turns it into one text section, or gives an unchanged built-in the new built-in, renaming `{{appName}}` to `{{app.name}}`, keeping `updatedAt`, the sender name and the recipients. The rules live in `lib/templates.ts` (`documentTemplateStore`, `emailTemplateStore`): at most `TEMPLATES_MAX` (100) per kind (409 `templates_full`), a built-in can't be removed or change type (409 `template_builtin`), reset only a built-in (409 `template_not_builtin`), removing a default or moving it to another type gives its old type its built-in back, and moving the default keeps the rows' `updatedAt`. `routes/templates.ts` serves both kinds the same way: `GET /` (all, not paged), `POST /` (201, the server gives the id; never the default), `GET`, `PATCH` (`…PatchSchema`, no `.default()` so only the fields sent change) and `DELETE /:id`, `POST /:id/default` and `POST /:id/reset`. Since 6.7.0 Step 4, `GET /export` answers one `.json` file per kind (`emailTemplatesFileSchema`/`documentTemplatesFileSchema`, core `schemas/templateFiles.ts`): every template without `builtIn` and the dates, built-ins included, and each uploaded picture they name as base64 under its name without `image:` (`templatesFile`, `lib/templateFiles.ts`; a picture whose file is gone is left out, and the company logo isn't in the file, it belongs to the company), and `POST /import` (6.7.0 Step 4b) takes `{ file, choices }` — one choice per template (`templateChoiceSchema`: `index`, `create` or `update`, an optional `name`) — and answers `{ created, updated }` (`templatesImportResultSchema`): a choice creates a new template (never the default), updates the one with the file's id (its default stays), or leaves the template out; a backup comes first, the pictures are saved before the writes (a source whose file is here keeps its name, one only the file has is saved under a new name, at most `IMAGE_MAX_BYTES`), and the writes are one transaction (`importAll`), so any error changes nothing. `/api/document-templates` is costs read to list (a quote picks one) and costs manage to change; `/api/email-templates` is `settings.emails`. The web lists them with `TemplatesTable` (client-mode `DataTable`, the search and the type, paper and layout filters in the **Filters & Order** card above the list like every list, actions at the end), on Settings → Documents (`DocumentsPage`, shown with Accounting on and costs manage) and Settings → Emails, and `lib/templates.ts` holds the queries.

### Public branding (6.1.0 Step 13b)

The sign-in page has no session, so two branding reads are public (`isPublic`, `lib/auth.ts`, GET and HEAD only): `GET /api/branding/public` answers `{ appName, showName, logo }` (`appName` is empty for the default; `logo` is the image's version or null), and `GET /api/branding/logo` serves the logo image. Nothing else from the preferences leaks; the favicon, `GET /api/branding` and every write stay behind a session. `brandMark` (`apps/web/src/lib/branding.ts`) is the one rule for the sidebar and the sign-in card; without an uploaded logo the marks are `public/icon.svg` and `public/logo.svg` as CSS masks painted with `--accent` (`.brand-icon`, `.brand-logo` in `styles.css`, 6.7.0 Step 53); the default favicon is `icon.svg` with its color swapped for the shown accent (`shownAccent` in core, `useAccentIcon` in `lib/branding.ts`), as a `data:` URL (Step 53b); the connector's status page has its own copy of it (`header` in `status.ts`), fed by `loadBranding`, which also reads `brandShowName`.

### The guide inside the app (6.2.0 Step 0b)

`pnpm guide:build` (`scripts/guide-build.mjs`) runs VitePress with `GUIDE=app` (`site/.vitepress/config.mjs`) and writes the documentation site of `wiki/` to `apps/web/dist/guide`, with base `/guide/`. It runs after the web build, which empties `apps/web/dist`: in `packaging/build.mjs` (server product only, so the installers, the app-only zip and the updater carry it), in the `Dockerfile` and in `pnpm test:e2e`. `registerGuide` (`apps/server/src/lib/guide.ts`) serves it at `/guide/` with `@fastify/static` and clean URLs (`/guide/Printers` is `Printers.html`). Like the rest of the SPA's files it needs no session (`isPublic`: every path outside `/api/`), and the host check still applies where it does today. A missing page is a 404, not the SPA shell. With no build (a source checkout), `/guide/<page>` redirects to the same page under `DOCS_URL` (the browser keeps the `#section`) and the server logs how to build it; the Vite dev server proxies `/guide` to the API server. The PNG screenshots are converted to WebP (`scripts/guide-images.mjs`, `sharp`, a dev dependency), and each page's top bar shows the app's version and a **Newest version online** link. The connector doesn't carry it.

**Help links (6.2.0 Step 1).** `PageHeader` reads the leaf route's `fullPath` (`useRouterState`) and looks it up with `wikiTarget` (`packages/core/src/wikiRoutes.ts`, which trims an index route's trailing slash) in the route map. When there is an entry, `HelpLink` shows a `CircleHelp` icon after the title and badge, outside the heading. It links to `docsUrl(page, section)` (`packages/core/src/links.ts`): a relative `/guide/<Page>#<section>`, so it opens the installed version's copy on whatever address the app was reached on, in a new tab. Headers nested in Settings (`NestedPageHeader`) show no icon, because the Settings header already resolves to the open tab's route. `apps/web/src/routeMap.test.ts` loads the real router and checks that every page has a map entry and every entry is a page.

### Skip on a new row

`POST /api/import/:entity/apply` takes `skipped`: the new rows of an integration's review the person set to Skip. They are written to `deleted_sources` with `reason: skipped` in the same transaction as the decisions (`review.plan` validates, `review.write` inserts), so the `pending` count that follows already leaves them out. The next review lists them as `deleted` + `skipped` with action skip, and no run creates them. Create clears the mark. The preview says `rememberSkips` for an integration's review (ADR-0018).

### Filament names, colors and codes (6.8.0 Step 20, ADR-0029)

- **API:** `/api/filament-names` and `/api/filament-colors` are Catalog tables made by the same `crud` as brands and materials (`routes/catalog.ts`): list, get, create, patch, archive and delete, `source` (`hand` or what imported the row, `importedSource`), the same rights (read with printers, filament or catalog read; write with `catalog` manage). A name lists its `brand`, `material` and `colors` count; a color its name's `name`, `brand`, `material`, `brandId`, `materialId` and `codes` count, and filters by `nameId`, `brandId` and `materialId`. The brand and material names are subselects (`lib/catalog.ts`: a column in a select field's own template loses its table name, so each one is wrapped in a `sql` of its own).
- **Codes:** `/api/filament-codes` (`routes/filamentCodes.ts`): `GET /?colorId=` (by kind, then code), `POST /`, `PATCH /:id` (weight, refill and `suggestedAt`) and `DELETE /:id`; read with filament or catalog read, write with filament write. `POST` stores a code as `parseCode` (kinds `gtin` and `other`) or `articleKey` (`article`) give it: 400 `invalid_code` for a barcode whose check digit is wrong or a `gtin` that is plain text, 409 `duplicate` on the unique index, 400 `invalid_reference` for an unknown color.
- **The database's copy (6.8.0 Step 22):** `integrations/filamentCopy.ts` keeps, per filament database integration, the newer of the adapter's `bundledCatalog()` and the downloaded copy in `<dataDir>/filament-catalogs/` (`<id>.json.gz` and `<id>.state.json`): versions compare numerically, the shipped copy wins after an update, one refresh runs per integration at a time, and a failing one keeps the copy and logs the code. The server downloads only the source's public files, never anything a person scanned. `/api/catalog/filament-databases` (`routes/filamentDatabases.ts`) lists them (`GET`, catalog or filament read) and checks for a newer one (`POST /:id/refresh`, catalog manage, 409 `integration_disabled` like a sync); `refreshIfDue` rechecks at most once a day, for the scan's lookup (Step 23). Removing an integration drops its copy (`removeIntegration`).
- **The scan's lookup (6.8.0 Step 23):** `GET /api/filament/scan/lookup` (`routes/filamentScan.ts`, `lib/scanLookup.ts`; the `filament` rule's read) takes a scanned `code` (with its `format`), or a `brand` and its `article`, and resolves it in order, stopping at the first that finds something: the Catalog's `filament_codes` of that kind and code (active colors only; for an `article`, the colors of that brand), then the copies of the enabled filament database integrations (`findByCode` / `findByArticle`), then — nothing found and a database exists — `refreshIfDue` (at most once a day; offline answers at once with nothing) and the copies again. The answer (`scanLookupSchema`) carries `parsed`, the `catalog` hits, the `database` hits (each with the Catalog's `brandId`, `materialId` and `colorId` resolved where it has them), `hasDatabase` and `checkedOnline`. The code is compared on this server only; nothing about it is sent anywhere (ADR-0029). `GET /api/filament/scan/database-colors?brand=&name=` answers, from the first enabled database copy, the brand names (`brand` absent), one brand's names (`name` absent) or its colors, for picking a color by hand (Step 24b); empty when there is no database.
- **Suggesting a missing code (6.8.0 Step 26):** `GET /api/filament/scan/suggest?brand=&material=&name=&color=&code=` (the `filament` rule's read) answers, from the first enabled database copy (none → 404 `no_database`), the database's own editor page for the identified filament (`scanSuggestSchema`: `url`, the deepest `level` — `color`, `name`, `material`, `brand` or `brands` — whose slugs the copy has for that brand, ignoring case, and `known`: the copy already holds `code`, a gtin through `findByCode` or a filament code through `findByArticle`; the app then doesn't offer to suggest). Nothing is ever sent to the database (OFD has no public submission API): the user opens the page in a new tab and submits there. `filament_codes.suggestedAt` remembers a suggestion: a batch line's `suggested: true` stamps it on the code the line adds, and `PATCH /api/filament-codes/:id` sets it. The query takes `grams` and `refill` as strings (Step 53): when the copy holds the code, `differs` says whether a hit's weight or refill differs from them, so an edited code (its PATCH clears `suggestedAt`) offers the suggestion again and the dialog says the copy has it with another weight or refill; a query without them answers `differs: false`.
- **The database's sync (6.8.0 Step 22c):** the four filament lines of an integration whose adapter has `bundledCatalog` or whose instance has `filamentCatalog` read their rows from the copy, not from a slicer folder: `syncer.offered` → `filamentCatalogRows` (`integrations/catalogRows.ts`: brands with their logo URL, materials, names, colors with `barcodes` and `articles` cells and the `sizes`; each color's material is `materialFor` against the Catalog's materials) → the review (`filamentNameImport`, `filamentColorImport`) → the Catalog. A run first calls `copies.refresh` (`syncer.useCopies`; a failure keeps the copy and the run goes on). Scope `imported`, the default (`defaultPolicy(type, adapter)`), keeps the brands the Catalog has; the rows are marked `scoped`, so the review takes each new one. `GET /api/import/catalog/:id` lists every brand of the copy (`offer` with `all`) and `brands: []` for a source without printer brands; `importBrands` adds the picked ones' brands, materials, names and colors in that order. After a brands run, `brandLogos` fetches the logo of each brand of the run with none (`fetchImage`: https, PNG, JPEG or WebP, 1 MB, 15 s) into `<dataDir>/filament-brands/<id>.<ext>`, and keeps a `logo: set` / `none` mark in the brand's `import_snapshots` values, so a logo you removed is not fetched again. Names and colors merge `keepEdits` (`mergeOf`); a deleted name or color leaves a mark keyed by brand, material, name (and color), as their import's `deletedKey`.
- **Delete:** a name with colors answers 409 `in_use`; a color's codes go with it by the FK, and its spools lose `colorId` (`clears`). A brand or material with names is in use too (`ITEMS` in `lib/dependents.ts`).
- **Spools:** `POST` and `PATCH /api/filament/spools` take `colorId` (an unknown or archived color: 400 `invalid_reference`; the one a spool already has stays fine).
- **Several spools at once (6.8.0 Step 23b):** `POST /api/filament/spools/batch` (`routes/filamentSpoolBatch.ts`; the `filament` rule's write) saves a scan list: `lines` (1 to 100) in order, each with a `quantity` (1 to 50), the scanned `code`, a `source` (`colorId`, a `database` color of an integration's copy, a `manual` one, or `none`) and the `spool` fields it changes; `purchasedAt`, `pricePaid` (per spool) and `location` go on every spool. **All or nothing:** everything runs in one `db.transaction` (`createSpool` nests as a savepoint), so an error on any line (400 `invalid_reference` or `invalid_code`, 403, 409) leaves no spool, color or code. A `database` color is made as a sync would make it (`filamentCatalogRows` + `filamentColorImport.create`: brand, material, name, color and every code), or the Catalog's own is used when it exists. Adding the scanned code to a color and using a Catalog or database color need only `filament` write; making a brand, material, name or color by hand (`manual`) needs `catalog` manage, checked in the route (403 `catalog_manage_needed`, the whole batch refused), and `saveToCatalog` (the line's changed name, color name and hex written onto the color) is ignored without it; a database's color (imported, or reached by a `database` line) keeps its name and color name, as the Catalog's `name_locked` rule, so only its hex is saved. A `none` line makes spools from its own fields, with no color and no code. A weight of `null` keeps "weight not known" (no opening entry); the default is 1000 g. The result has the spools and what changed besides: `colorsCreated`, `codesAdded` (the scanned codes), `colorsUpdated`.

### A spool in several libraries (`spool_sources`)

A spool has one link per spool library (Bambu Cloud, Spoolman): `spool_sources` holds the spool, the library (the adapter id, the key's part before its first `:`), the key (`<library>:<id>`) and when it was linked. Helpers in `apps/server/src/lib/spoolSources.ts`.

- **Import:** `bySource` hits by any link. The spool handler's `exclusive(db, library)` takes the spools that library holds (linked to it, or unlinked from it by you) out of the candidates, so two rolls of one library are never one spool. A spool another library brought in stays a candidate: `matchSpoolRows` fits it on material and colour alone (each library names a filament its own way), and the review marks the row `link`. It always waits for a person (`auto: "wait"`), also when nothing else differs, and updating it adds the link. A library spool may have no colour (`LibrarySpool.colorHex` is optional, 6.5.0 Step 12c): a missing colour is never a difference. A new spool without one is held, and the review marks it invalid (`required`, through the handler's `requiredNew`) until a person fills in the colour.
- **Unlink** (`DELETE /api/filament/spools/:id/sources/:library`) keeps the row with `unlinked_at` set, and marks the key in `deleted_sources`. After that, nothing of that library is suggested for the spool or made there for it, and the library's spool comes back as a skip. Picking it in a review links it again and clears the mark.
- **Delete:** `deleteItem` marks every key the spool is linked by.
- **Prints:** `matchPrint` finds a slot's named library spool (`spoolId`) by any of a spool's links.

### Loaded spools from the printer (`autoLoad`, Step 19b)

A spool's slot is on the spool row (`loaded_printer_id`, `loaded_slot`, `loaded_at`) with `loaded_by`: `user` (`PUT /api/printers/:id/slots`, which takes any slot 0-255) or `printer`, and `loaded_reading` (6.5.0 Step 12d): what the printer physically read in the slot when it was loaded, as one key (`readingOf`: material, colour, tag, library spool and, since Step 12f, the slot's filament preset `presetCode`), null when it read nothing there. A reading of 4 parts (before Step 12f) is compared on those (`sameReading`) and rewritten whole. The route and the reconciler share `loadSpool` (`apps/server/src/lib/spoolLoad.ts`), which clears the slot, then sets the spool there and takes it out of its old slot. A spool already there keeps its `loaded_at`, and confirming it by hand makes it `user` under the reading now. The route takes the reading from `AutoLoad.slotAt` in the same write, and with `useSlotColor` (needs `filament` write) first gives the spool the slot's colour; with `useSlotPreset` (the same right) the Catalog's preset for the slot's `presetCode` (`presetForCode`).

- **Snapshot:** `physicalSlots` on a printer snapshot says its `slots` are what is physically loaded and the list is complete, also when idle. Bambu LAN sets it once its report has the trays. Moonraker doesn't, because its slots come from the job file.
- **Match:** `matchLoaded(slot, spools, recent)` in `packages/core/src/services/spoolMatch.ts` takes the tag or library spool check of `matchPrint` first (`tagged`, sure, wherever the spool is). For a physical slot it then runs `matchSpool` as of today with no grams, among the spools not loaded `elsewhere`. A spool's `presetCode` is its preset's `filament_presets.preset_code` (`activeSpools`); it must equal the slot's when both are known (`samePreset`, 6.5.0 Step 12f).
- **Reconciler:** `apps/server/src/integrations/autoLoad.ts` is a `printerStatus.subscribe` listener. It also runs after any successful API write. On each run it goes over every online printer's reported slots against the database, so a restart needs nothing kept. A tagged spool is loaded by the printer and replaces any spool, also a `user` one. On a physical slot, a loaded spool stays while the slot reads its `loaded_reading`, whoever loaded it; one with no reading stays if it fits the reading exactly (`fitsReading`) and takes it; any other reading unloads it and the slot is matched again. The one sure match (no twin tray of the same material, colour and preset) is loaded by the printer; several are only suggested. A physical tray that went empty unloads a spool loaded under a reading, and any `printer` spool. Physical slots read with no spool are kept with when they started (memory); `unloaded()` gives the printers with slots waiting `SLOT_ALERT_MS` (2 minutes), passed to `evaluateAlerts` for `slot_without_spool`, and a timer asks for an alert check when that list changes. A slot you cleared stays empty while the reading stays the same (memory only); your read now (`POST /api/printers/status/:printerId/read`) releases its cleared slots and runs the matching again even when the printer says the same, so the read places or replaces what it can. A tag is learned when a slot is charged, and when a spool that fits the slot's reading and has no other tag is loaded into it (the route learns it), so a later read places it again by tag.
- **Live status:** `printerStatus.annotate` adds `loaded` (the slot, spool and `by`, as stored) and `suggestions` (several fit: `spoolHistory().before`'s last in the slot, else the oldest, kept in memory) to each `PrinterStatus`. When the reconciler changes either, it calls `printerStatus.changed()`, and the SSE stream sends the list again. The web refetches its spools when `loaded` changes. A printer through a connector gets the same: the connector posts the snapshot with `physicalSlots`, and the hub reconciles.

### Writing usage back (`spoolUsage`)

A spool library that is also a target (Spoolman, ADR-0015) gets what each print took, exactly once. Nothing is sent when a print is recorded. The runner (`apps/server/src/integrations/spoolPush.ts`) works out what each library spool should hold per print slot from `print_filament_usages`, compares it with what it last confirmed (`spool_usage_pushes`), and sends only the differences (`pushTargets` in `packages/core/src/services/spoolPush.ts`). Retries, restarts, edits and deletes all come down to the same comparison.

- **Which slots:** charged ones on an app spool linked to the library (`spool_sources`), whichever library it came from first. `chargedAtSource` ones are left out: the printer's host reported them (Moonraker to Spoolman), or a backlog import saved them with the spools up to date.
- **A new link** (an import, a spool linked in the review) starts from the prints made before its `linked_at`: those are the library's history. A link that goes away is forgotten without a write.
- **An app spool not in the library** that a print charged after the integration was added is made there, as it is now (`createSpool`). That covers one entered by hand or from another library. Two kinds are left out. One you unlinked from that library. And one that a library spool waits to be linked to (`Syncer.suggestedSpools`: the `link` rows of its spools review, while its spools line is on).
- **The adapter makes each write idempotent:** Spoolman has no idempotency key, so the Spoolman adapter sets the used weight and a marker field holding the grams per key in one `PATCH`, and reads the marker first. A write whose answer was lost is seen there on the retry.
- **When:** a second after any change that went through (`kick`), after a tracked print, and on every sync tick, which also retries. What waits is the `pending` of the integration's `spoolUsage` policy.
- **Not while its host reports:** a write reads the spool, then writes it, so a library spool a printing printer's host reports to (a live-status slot with `chargedAtSource`) waits until a minute after that print (`watch`, `HOST_GRACE_MS`). A slot with no `spoolId` holds every spool.

### Adding a vendor

1. Create `packages/adapters/<vendor>` named `@3d-maker-suite/adapter-<vendor>` that exports an `IntegrationAdapter`. Throw `IntegrationError(code)` for known failures. `packages/adapters/mock` is the reference.
2. Add it to `apps/server/package.json` and to the list in `apps/server/src/integrations/registry.ts`, the only file allowed to import adapters (Biome `noRestrictedImports`).
3. Add `integrations:adapters.<id>.name` and `.fields.<field>` to `apps/web/src/locales/en/integrations.json`. The setup form is generated from `configSchema` and `secretsSchema`.

## Web routes: Settings (6.1.0 Step 15)

`/settings` is a layout route (`apps/web/src/pages/settings/SettingsShell.tsx`): the title, a tab row, and the open tab's page. A tab shows only with the right its page needs. A tab address without the right shows "You can't open this" (the route guard below); one the app's state hides (the hub or accounts off, no account to sync or review) goes to `/settings`. The API checks the same rights on its own.

## Web forms: one Save per page (6.4.0 Step 18b)

Form pages keep edits in a draft and save on **Save** (`apps/web/src/components/SaveBar.tsx`). `SaveBar` is the only page save control: sticky from the first edit on (so it must not sit in an element of its own: its place in a grid goes in `className`), and a leave guard (TanStack Router `useBlocker` with `ConfirmDialog`, plus `beforeunload`) while dirty. Entity forms put it in their `<form>`; their dirty state is the FormData compared with how it started (`useFormDirty`), plus state kept outside the fields (`useChanged`, tags, the print setup). After a save they navigate with `ignoreBlocker`, and **Cancel** goes back the same way. Settings pages use `SavePage`: its own draft (`usePrefsDraft` in `lib/preferences.ts`, which sends only the changed keys) and any number of parts that save elsewhere (`useSavePart`: server config, start at login, alert channels, a machine's switches). Save checks the fields, then saves part by part, so a part's confirmation (accounts off, worker off) comes one at a time; a failed part shows its error and stays unsaved. Exempt, acting at once: switches in table rows, detail-page quick actions, theme and accent, image uploads and commands.

## Web routes: the right each page needs (6.2.0 Step 3f)

Every page route declares what it needs in `staticData.access` (`apps/web/src/lib/routeAccess.ts`), named like the server's `RULES`: `at(module, level)`, `on(switch)`, `either(...)`, `SESSION`, `PUBLIC`, and `cfg(module, "settings" | "sources")` for a module settings page (`useSettingsAccess`). One guard, `apps/web/src/shell/RouteGuard.tsx`, wraps the shell's `<Outlet/>` and checks the deepest matched route once the caller's rights are in:

- **Allowed:** the page renders.
- **`otherwise`:** the first alternative the caller has sends them on, with "Your role can't change this." in the shell's role banner when it says `notice`. An add form goes to its list, an edit form to its item, a module settings page to the module. The Printers and Maintenance tabs swap quietly.
- **Nothing:** "You can't open this", with a link home.

A missing item and one the caller may not see (the API's 404 for another person's alert, a private project, someone else's machine) show the same `ItemMissing` text. Reads that end in 403 or 404 aren't retried (`retryUnlessRefused`), so that text shows at once. `apps/web/src/routeMap.test.ts` fails when a page declares no right, when a form or admin page needs only a session, or when a Viewer would open one. The API still refuses on its own; the guard only decides what the person sees.

| Tab | Address | Right |
| --- | --- | --- |
| General | `/settings` | everyone |
| Hub | `/settings/hub` | `hub.manage`, while the hub is on |
| Integrations | `/settings/integrations` | `integrations.manage`, or a sync or review task on that page |
| Users and roles (Users and Roles tabs) | `/settings/users`, `/settings/users/roles` | `users.manage`, while accounts are on |
| Accounting | `/settings/accounting` | Quotes, orders and clients with Manage, while Accounting is on |
| Emails | `/settings/emails`; a template's editor `/settings/emails/templates/new` and `/$id` | `settings.emails` |
| Data | `/settings/data/import`, `/settings/data/export` | `integrations.manage` |
| Logs | `/settings/logs` | `settings.logs`; the log settings are the gear button's page `/logs/settings`; the tab shows even while logging is off |

The old list addresses (`/hub`, `/integrations`, `/import`, `/logs`, `/users`, `/users/roles`, `/settings/roles`) redirect to their tab and keep search and hash. Sub-pages keep their addresses: `/integrations/new`, `/integrations/$id/edit`, `/hub/settings`, `/logs/settings`, `/hub/devices/$deviceId`, `/catalog/settings`, the preset pages, `/users/$id`, `/users/roles/$id` and `/import/...`.

## Web routes: Catalog (6.1.0 Step 23)

Catalog is a sidebar item under Filament in Equipment, shown with `catalog` read (`shell/nav.ts` `needsRead`; the mobile More sheet follows). `/catalog/printers` and `/catalog/filament` are its tabs (`pages/catalog/CatalogPage.tsx`); `/catalog` opens the first, a table's `#<id>` on the other tab lands on its own tab, and without `catalog` read the address goes to `/`. `/settings/catalog`, `/settings/catalog/printers` and `/settings/catalog/filament` redirect there and keep search and hash. Catalog settings stay at `/catalog/settings` (Sources, Consumers, Library) with a back link to the Catalog page, and the preset pages at `/catalog/{printer,process,filament}-presets/$id`; the sidebar highlights Catalog on all of them.

The Printers page (`pages/printers/PrintersPage.tsx`) has three tabs, one address each: `/printers`, `/printers/accessories` (6.1.0 Step 24) and `/printers/maintenance` (Step 25, `MaintenanceTab` from `pages/maintenance/MaintenancePage.tsx`). The title and gear stay on every tab; the Printers and Accessories tabs have their own add and sync actions. Printers and Accessories show with `printers` read, Maintenance with `maintenance` read; a role with only one is sent to the tab it can read. The sidebar has no Maintenance item: `/maintenance` redirects to the tab (search and hash kept), the task pages (`/maintenance/new`, `/maintenance/types/$id`, `/$id/edit`) keep their addresses with a back link to the tab, and `alsoActive` on the Printers nav item keeps it highlighted on them. A `/printers` address with `accessories.*` search params redirects to the Accessories tab, keeping only those params and the hash. The accessory pages (`/printers/accessories/new`, `/$id`, `/$id/edit`) keep their addresses and their back link goes to the tab.

## Runtime layout

See ADR-0001. The data directory holds:

```
app.sqlite        database (WAL mode)
secret.key        32-byte encryption key, user-only permissions
thumbnails/       extracted 3MF / print thumbnails
backups/          VACUUM INTO snapshots
updates.json      update history (outside the database a rollback restores)
last-run.json     the version that last opened this data (6.3.0 Step 8)
rollback.json     Docker: the version a staged restore waits for (6.3.0 Step 8)
config.json       saved host and port, and a copy of the Public address: this machine's, never in a backup (6.3.0 Steps 8b, 8j)
photos/ quote-files/ quote-docs/ versions/ models/ brands/ filament-brands/   files the database points at
email-files/      what sent emails carried, one file per content, named by its sha256 (6.6.0 Step 27)
email-imports/    the zip a sent-email import is written to, removed after (6.7.0 Step 5b)
slicers/          installed slicers; only real config/user and worker zip config/system folders go in a backup
```
