import {
  AI_PROTOCOLS,
  ALERT_KINDS,
  ALERT_MODULES,
  ALERT_SEVERITIES,
  type AlertDetail,
  type AlertKinds,
  type AlertSeverity,
  CAPABILITIES,
  type CatalogInstallSlicer,
  type CatalogInstallStatus,
  COMMENT_STATUSES,
  CONNECTOR_INSTALLS,
  type ConnectorUpdateFailure,
  type DevicePresetLibrary,
  type DeviceSlicer,
  type DeviceSyncState,
  type Discounts,
  ENERGY_SOURCES,
  FILAMENT_CODE_KINDS,
  GRAMS_SOURCES,
  IMAGE_ROLES,
  IMPORT_SOURCES,
  INTEGRATION_ERROR_CODES,
  LOG_LEVELS,
  MAINTENANCE_TARGETS,
  NEW_SPOOL_FIELD,
  ORIGINS,
  PAIRING_CODE_KINDS,
  type Permissions,
  PICK_LEVELS,
  type PlateCost,
  PRESET_HOLD_REASONS,
  PRINT_OUTCOMES,
  type PROJECT_EDITABLE_FIELDS,
  type PresetInstallSaved,
  type PresetInstallSlicer,
  type PresetInstallStatus,
  type ProjectRights,
  REVIEW_POLICIES,
  ROLE_BUILT_INS,
  ROOT_EDIT_BY,
  ROOT_RESCAN_DEFAULT,
  type RootRescan,
  type SharedFolder,
  SLICER_PRESET_KINDS,
  type SlicerSystem,
  SPOOL_LOADERS,
  SPOOL_STATUSES,
  SYNC_FREQUENCIES,
  SYNC_MERGES,
  SYNC_MODES,
  SYNC_RUN_STATUSES,
  SYNC_SCOPES,
  SYNC_TRIGGERS,
  SYNC_TYPES,
  type SyncLogEntry,
  TAGGABLE_TYPES,
  type TaggableType,
  UPLOAD_TYPES,
  WEIGHT_ENTRY_KINDS,
} from "@3d-maker-suite/core";
import { type SQL, sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// Conventions: docs/architecture.md. Dates are UTC ISO strings, grams real, seconds integer,
// money integer minor units. `archivedAt` = soft delete for rows that history points to.

const now = () => new Date().toISOString();
const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const timestamps = {
  createdAt: text().notNull().$defaultFn(now),
  updatedAt: text().notNull().$defaultFn(now).$onUpdateFn(now),
};

function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
  return sql`${column} IN (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`;
}

export const settings = sqliteTable("settings", {
  key: text().primaryKey(),
  value: text({ mode: "json" }).notNull(),
});

export const integrations = sqliteTable("integrations", {
  id: id(),
  adapterId: text().notNull(),
  // No name: the UI shows the adapter's name (`integrations:adapters.<id>.name`).
  enabled: integer({ mode: "boolean" }).notNull().default(true),
  config: text({ mode: "json" }).notNull().default({}),
  /** AES-256-GCM blob `{ v, iv, tag, data }` (ADR-0005). Never returned by the API. */
  secrets: text(),
  /** Slicer config folder override; null = detected. */
  slicerConfigDir: text(),
  /** Slicer program for "Open in slicer". */
  slicerPath: text(),
  /**
   * Arguments that go between `slicerPath` and the slicer's own: a Flatpak install runs as
   * `flatpak run <id>` (6.2.0 Step 3h). Null = `slicerPath` is the program itself.
   */
  slicerArgs: text({ mode: "json" }).$type<string[]>(),
  /** A server integration's installed slicer version (ADR-0013); null = none installed. */
  slicerVersion: text(),
  /** What the catalog check last saw of a slicer's system presets (ADR-0019); null = not yet. */
  catalogFingerprint: text(),
  /** The server's own install (a folder on this computer) receives the hub's catalog (ADR-0022). */
  catalogReceive: integer({ mode: "boolean" }).notNull().default(false),
  /** What its last look saw: the same state a machine reports (`catalogInstall`). */
  catalogInstall: text({ mode: "json" }).$type<CatalogInstallSlicer>(),
  /** The server's own install receives the hub's user presets, as a machine does (ADR-0017). */
  presetReceive: integer({ mode: "boolean" }).notNull().default(false),
  /** Its last look: the same state a machine reports (`presetInstall`). */
  presetInstall: text({ mode: "json" }).$type<PresetInstallSlicer>(),
  /**
   * A printer source reached through this device's connector (ADR-0015, LAN reach); null = this
   * server reaches it. A deleted device leaves it to the server.
   */
  deviceId: text().references((): AnySQLiteColumn => devices.id, { onDelete: "set null" }),
  /** What its install queue settled: the sha per preset and the last backup. Not in the API. */
  presetState: text({ mode: "json" }).$type<PresetInstallSaved>(),
  status: text().notNull().default("new"),
  lastSyncAt: text(),
  lastError: text(),
  ...timestamps,
});

/** A model server the app asks for text (ADR-0031, 6.9.0 Step 1b). */
export const aiConnections = sqliteTable(
  "ai_connections",
  {
    id: id(),
    name: text().notNull(),
    protocol: text({ enum: AI_PROTOCOLS }).notNull(),
    baseUrl: text().notNull(),
    model: text().notNull(),
    readsImages: integer({ mode: "boolean" }).notNull().default(false),
    isDefault: integer({ mode: "boolean" }).notNull().default(false),
    /**
     * AES-256-GCM blob `{ v, iv, tag, data }` (ADR-0005) of `{ apiKey, origin }`: the key and the
     * address origin it was saved for. Never returned by the API.
     */
    secrets: text(),
    ...timestamps,
  },
  (t) => [
    // At most one default.
    uniqueIndex("ai_connections_default_uq").on(t.isDefault).where(sql`${t.isDefault} = 1`),
    check("ai_connections_protocol_ck", oneOf(t.protocol, AI_PROTOCOLS)),
  ],
);

// Sync policy per integration + type. Sparse: a type without a row follows core's `defaultPolicy`,
// so a row appears when the user changes it or its first run finishes.
export const syncPolicies = sqliteTable(
  "sync_policies",
  {
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    type: text({ enum: CAPABILITIES }).notNull(),
    mode: text({ enum: SYNC_MODES }).notNull(),
    frequency: text({ enum: SYNC_FREQUENCIES }).notNull(),
    /** Last successful run of this type (any trigger); the scheduler's "is it due" starts here. */
    lastRunAt: text(),
    /** Where the next incremental run starts (prints: fetched up to this date). */
    cursor: text(),
    /** Rows the last run left for the preview -> confirm flow. */
    pending: integer().notNull().default(0),
    /** A slicer's presets: rows gone from it but in use when last counted; asked again once free. */
    goneInUse: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    /** Severities this task raises (pending rows = warning); null = all three, the default. */
    alertSeverities: text({ mode: "json" }).$type<AlertSeverity[]>(),
    /** Prints in `auto` mode: take the filament from the spools (off: link them only). */
    trackUsage: integer({ mode: "boolean" }).notNull().default(true),
    /** A network printer's prints line: off, it records no print; live status goes on (ADR-0015). */
    recordPrints: integer({ mode: "boolean" }).notNull().default(true),
    /** Prints: this source's review level (ADR-0015); null = the global `printReview`. */
    reviewPolicy: text({ enum: REVIEW_POLICIES }),
    /** Which rows a run takes (core's `SYNC_SCOPES`). */
    scope: text({ enum: SYNC_SCOPES }).notNull().default("all"),
    /** What a run does with a change to a row you have (`SYNC_MERGES`); default per type in core. */
    merge: text({ enum: SYNC_MERGES }).notNull().default("keepEdits"),
    /** Spools: a new spool's weight and open date (core's `NEW_SPOOL_FIELD`). */
    newWeight: text({ enum: NEW_SPOOL_FIELD }).notNull().default("import"),
    newOpenedAt: text({ enum: NEW_SPOOL_FIELD }).notNull().default("unset"),
    /** When an `auto` run happens within its frequency (the sync job's `schedulePattern`); all null
     * = every `frequency` since the last run. */
    atMinute: integer(),
    atHour: integer(),
    atWeekday: integer(),
    atDay: integer(),
    /** Editors may "Sync now" this task / review and import it (ADR-0012); admins always may. */
    editorSync: integer({ mode: "boolean" }).notNull().default(false),
    editorReview: integer({ mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.integrationId, t.type] }),
    check("sync_policies_mode_ck", oneOf(t.mode, SYNC_MODES)),
    check("sync_policies_frequency_ck", oneOf(t.frequency, SYNC_FREQUENCIES)),
    check("sync_policies_scope_ck", oneOf(t.scope, SYNC_SCOPES)),
    check("sync_policies_merge_ck", oneOf(t.merge, SYNC_MERGES)),
    check("sync_policies_new_weight_ck", oneOf(t.newWeight, NEW_SPOOL_FIELD)),
    check("sync_policies_new_opened_at_ck", oneOf(t.newOpenedAt, NEW_SPOOL_FIELD)),
  ],
);

// What an integration last imported into a row, in the import columns, so a sync tells your
// edits (row ≠ these) from a change at the source (source ≠ these). No FK to the row (one table per
// entity): its delete removes these.
export const importSnapshots = sqliteTable(
  "import_snapshots",
  {
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    entity: text().notNull(),
    rowId: text().notNull(),
    values: text({ mode: "json" }).$type<Record<string, string | number | null>>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.integrationId, t.entity, t.rowId] })],
);

// Imported rows you deleted, so a sync doesn't bring them back unnoticed (ADR-0018). `source` is
// what the row is matched by: its source key, or a catalog row's lowercase name.
export const deletedSources = sqliteTable(
  "deleted_sources",
  {
    entity: text().notNull(),
    source: text().notNull(),
    deletedAt: text().notNull().$defaultFn(now),
    // `skipped`: a new row you set to Skip in a review (6.4.0 Step 6); same effect, other label.
    reason: text({ enum: ["deleted", "skipped"] })
      .notNull()
      .default("deleted"),
  },
  (t) => [primaryKey({ columns: [t.entity, t.source] })],
);

// A user preset's one route into the catalog (ADR-0019): the integration whose card counts, reviews
// and alerts for it. The first to see it, except a cloud account, which takes the presets it lists.
// `source` is the catalog row's `sourcePreset`.
export const presetRoutes = sqliteTable(
  "preset_routes",
  {
    entity: text().notNull(),
    source: text().notNull(),
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.entity, t.source] })],
);

// Sync log: one row per run (the server keeps the last 100 per integration).
export const syncRuns = sqliteTable(
  "sync_runs",
  {
    id: id(),
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    trigger: text({ enum: SYNC_TRIGGERS }).notNull(),
    /** null on runs from before sync was split by type. */
    type: text({ enum: SYNC_TYPES }),
    /** Range of a manual prints sync; null = incremental. */
    rangeFrom: text(),
    rangeTo: text(),
    startedAt: text().notNull(),
    finishedAt: text().notNull(),
    status: text({ enum: SYNC_RUN_STATUSES }).notNull(),
    errorCode: text({ enum: INTEGRATION_ERROR_CODES }),
    created: integer().notNull().default(0),
    skipped: integer().notNull().default(0),
    /** What the run did, row by row (bounded, ADR-0008). Empty on runs before 0054. */
    log: text({ mode: "json" }).notNull().$type<SyncLogEntry[]>().default([]),
  },
  (t) => [
    index("sync_runs_integration_idx").on(t.integrationId, t.startedAt),
    check("sync_runs_trigger_ck", oneOf(t.trigger, SYNC_TRIGGERS)),
    check("sync_runs_status_ck", oneOf(t.status, SYNC_RUN_STATUSES)),
    check("sync_runs_error_code_ck", oneOf(t.errorCode, INTEGRATION_ERROR_CODES)),
  ],
);

// Rows that may come from an integration; sync upserts by (integrationId, externalId).
const imported = () => ({
  origin: text({ enum: ORIGINS }).notNull().default("manual"),
  integrationId: text().references(() => integrations.id, { onDelete: "set null" }),
  externalId: text(),
});

// Catalog: brand -> printer model -> machine preset. Archived or deleted; FKs restrict while in use.
export const brands = sqliteTable(
  "brands",
  {
    id: id(),
    name: text().notNull(),
    /** Website (support / store). */
    url: text(),
    /** Relative to the data directory (brands/<id>.<ext>). */
    logoPath: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("brands_name_uq").on(sql`${t.name} COLLATE NOCASE`)],
);

export const printerModels = sqliteTable(
  "printer_models",
  {
    id: id(),
    brandId: text()
      .notNull()
      .references(() => brands.id, { onDelete: "restrict" }),
    model: text().notNull(),
    /** Pre-fills `printers.powerW` when a printer is created from this model. */
    powerW: integer(),
    /** Relative to the data directory (models/<id>.<ext>). */
    imagePath: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("printer_models_name_uq").on(t.brandId, sql`${t.model} COLLATE NOCASE`)],
);

export const machinePresets = sqliteTable(
  "machine_presets",
  {
    id: id(),
    name: text().notNull(),
    printerModelId: text()
      .notNull()
      .references(() => printerModels.id, { onDelete: "restrict" }),
    nozzleDiameterMm: real().notNull().default(0.4),
    /** Preset this preset was imported from, `<library>:<preset id>`; null for hand-made ones. */
    sourcePreset: text(),
    /** Its `default_print_profile`, as a process preset's `sourcePreset`; null when the slicer names none. */
    defaultProcessPreset: text(),
    /** Archived by you, or an older version of a preset that prints still point at (see `sourcePreset`). */
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("machine_presets_model_idx").on(t.printerModelId),
    // Unique only among current rows: an archived version keeps its key.
    uniqueIndex("machine_presets_source_uq").on(t.sourcePreset).where(sql`${t.archivedAt} IS NULL`),
  ],
);

// A slicer process preset. Model and nozzle are null when the preset names no printer we know.
export const processPresets = sqliteTable(
  "process_presets",
  {
    id: id(),
    name: text().notNull(),
    printerModelId: text().references(() => printerModels.id, { onDelete: "restrict" }),
    nozzleDiameterMm: real(),
    layerHeightMm: real(),
    /** Preset this preset was imported from, `<library>:<preset id>`; null for hand-made ones. */
    sourcePreset: text(),
    /** Every machine of its `compatible_printers`, as machine presets' `sourcePreset`. */
    machinePresets: text({ mode: "json" }).notNull().$type<string[]>().default([]),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("process_presets_model_idx").on(t.printerModelId),
    uniqueIndex("process_presets_source_uq").on(t.sourcePreset).where(sql`${t.archivedAt} IS NULL`),
  ],
);

export const printers = sqliteTable(
  "printers",
  {
    id: id(),
    name: text().notNull(),
    // ponytail: nullable only because SQLite can't ADD a NOT NULL column without a constant
    // default; every insert sets it (nextNumber). Rebuild the table with NOT NULL if a path skips it.
    number: integer(),
    // Nullable only because SQLite can't ADD a NOT NULL FK column without rebuilding the table
    // (migration 0017); the API always requires it.
    modelId: text().references(() => printerModels.id, { onDelete: "restrict" }),
    serial: text(),
    nozzleDiameterMm: real().notNull().default(0.4),
    purchasedAt: text(),
    purchasePrice: integer(),
    warrantyEndsAt: text(),
    warrantyNotes: text(),
    // Validated against the `printerStates` preference by the API, so no CHECK here.
    state: text().notNull().default("working"),
    powerW: integer(),
    // Cost settings; null = the Costs default (`printerLifetimeHours`, `includeMaintenanceCost`,
    // `printerCountInCosts`).
    lifetimeHours: integer(),
    includeMaintenanceCost: integer({ mode: "boolean" }),
    countInCosts: integer({ mode: "boolean" }),
    // Default process preset for slicing on this printer.
    processPresetId: text().references((): AnySQLiteColumn => processPresets.id, {
      onDelete: "set null",
    }),
    // Its machine preset, set on its own from model and nozzle (`machinePresetFor`) unless picked.
    machinePresetId: text().references(() => machinePresets.id, { onDelete: "set null" }),
    // Review level of its automatic prints (ADR-0015); null = its source's, else the global one.
    reviewPolicy: text({ enum: REVIEW_POLICIES }),
    photoPath: text(),
    archivedAt: text(),
    ...imported(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("printers_external_uq").on(t.integrationId, t.externalId),
    uniqueIndex("printers_number_uq").on(t.number),
    check("printers_origin_ck", oneOf(t.origin, ORIGINS)),
  ],
);

// The other sources of one printer (ADR-0015): Bambu Cloud for its history and Bambu LAN for its
// status are one printer, matched by serial. The printer row keeps the source that brought it in;
// a later source of the same serial is linked here instead of importing it twice.
export const printerSources = sqliteTable(
  "printer_sources",
  {
    id: id(),
    printerId: text()
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    externalId: text().notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("printer_sources_external_uq").on(t.integrationId, t.externalId),
    index("printer_sources_printer_idx").on(t.printerId),
  ],
);

// A timeline: pinned first, then newest first. `status` lets an issue note be closed out.
export const printerComments = sqliteTable(
  "printer_comments",
  {
    id: id(),
    printerId: text()
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    body: text().notNull(),
    pinned: integer({ mode: "boolean" }).notNull().default(false),
    status: text({ enum: COMMENT_STATUSES }).notNull().default("open"),
    ...timestamps,
  },
  (t) => [
    index("printer_comments_printer_idx").on(t.printerId, t.createdAt),
    check("printer_comments_status_ck", oneOf(t.status, COMMENT_STATUSES)),
  ],
);

// AMS, hotend, enclosure, …: printer-like info, on one printer at a time (`accessoryInstalls`).
export const accessories = sqliteTable(
  "accessories",
  {
    id: id(),
    number: integer().notNull(),
    name: text().notNull(),
    /** Free text; the form suggests the types already used. */
    type: text().notNull(),
    serial: text(),
    purchasedAt: text(),
    purchasePrice: integer(),
    warrantyEndsAt: text(),
    warrantyNotes: text(),
    // One of the `printerStates` preference, checked by the API like printers.
    state: text().notNull().default("working"),
    powerW: integer(),
    // Cost settings; null = the Costs default (`accessoryLifetimeHours`, …).
    lifetimeHours: integer(),
    includeMaintenanceCost: integer({ mode: "boolean" }),
    countInCosts: integer({ mode: "boolean" }),
    photoPath: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("accessories_number_uq").on(t.number)],
);

// Same timeline as `printerComments`.
export const accessoryComments = sqliteTable(
  "accessory_comments",
  {
    id: id(),
    accessoryId: text()
      .notNull()
      .references(() => accessories.id, { onDelete: "cascade" }),
    body: text().notNull(),
    pinned: integer({ mode: "boolean" }).notNull().default(false),
    status: text({ enum: COMMENT_STATUSES }).notNull().default("open"),
    ...timestamps,
  },
  (t) => [
    index("accessory_comments_accessory_idx").on(t.accessoryId, t.createdAt),
    check("accessory_comments_status_ck", oneOf(t.status, COMMENT_STATUSES)),
  ],
);

// Periods `[installedAt, removedAt)` of an accessory on a printer; removedAt null = still on it.
// The API refuses overlapping periods; the DB holds at most one open period per accessory.
export const accessoryInstalls = sqliteTable(
  "accessory_installs",
  {
    id: id(),
    accessoryId: text()
      .notNull()
      .references(() => accessories.id, { onDelete: "cascade" }),
    printerId: text()
      .notNull()
      .references(() => printers.id, { onDelete: "restrict" }),
    installedAt: text().notNull(),
    removedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("accessory_installs_accessory_idx").on(t.accessoryId, t.installedAt),
    index("accessory_installs_printer_idx").on(t.printerId),
    uniqueIndex("accessory_installs_open_uq").on(t.accessoryId).where(sql`${t.removedAt} IS NULL`),
    check(
      "accessory_installs_dates_ck",
      sql`${t.removedAt} IS NULL OR ${t.removedAt} >= ${t.installedAt}`,
    ),
  ],
);

export const maintenanceTypes = sqliteTable("maintenance_types", {
  id: id(),
  name: text().notNull(),
  description: text(),
  docUrl: text(),
  intervalSec: integer(),
  intervalPrints: integer(),
  intervalDays: integer(),
  // Alert settings; null = the default (`maintenanceLead*`, both alerts on).
  warnLeadDays: integer(),
  warnLeadHours: integer(),
  warnLeadPrints: integer(),
  warnEnabled: integer({ mode: "boolean" }),
  errorEnabled: integer({ mode: "boolean" }),
  /**
   * Printers or accessories, never both. No CHECK: adding one rebuilds a table tasks point at;
   * the API's enum guards it.
   */
  target: text({ enum: MAINTENANCE_TARGETS }).notNull().default("printer"),
  appliesToModelIds: text({ mode: "json" }).notNull().$type<string[]>().default([]),
  appliesToPrinterIds: text({ mode: "json" }).notNull().$type<string[]>().default([]),
  /** Accessory types (free text, "AMS") play the role of models; both empty = every accessory. */
  appliesToAccessoryTypes: text({ mode: "json" }).notNull().$type<string[]>().default([]),
  appliesToAccessoryIds: text({ mode: "json" }).notNull().$type<string[]>().default([]),
  archivedAt: text(),
  ...timestamps,
});

export const maintenanceTasks = sqliteTable(
  "maintenance_tasks",
  {
    id: id(),
    // Exactly one target, the type's.
    printerId: text().references(() => printers.id, { onDelete: "restrict" }),
    accessoryId: text().references(() => accessories.id, { onDelete: "restrict" }),
    typeId: text()
      .notNull()
      .references(() => maintenanceTypes.id, { onDelete: "restrict" }),
    doneAt: text().notNull(),
    /** Usage of the target (printer or accessory) when done. */
    printerRuntimeSecAt: integer().notNull(),
    printerPrintsAt: integer().notNull(),
    notes: text(),
    /** Minor units. */
    cost: integer(),
    /** Who logged it. Null for older and imported records, and once the user is deleted. */
    doneBy: text().references((): AnySQLiteColumn => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("maintenance_tasks_done_by_idx").on(t.doneBy),
    index("maintenance_tasks_latest_idx").on(t.printerId, t.typeId, t.doneAt),
    index("maintenance_tasks_accessory_idx").on(t.accessoryId, t.typeId, t.doneAt),
    check(
      "maintenance_tasks_target_ck",
      sql`(${t.printerId} IS NULL) <> (${t.accessoryId} IS NULL)`,
    ),
  ],
);

/**
 * Hand corrections of a printer's or accessory's usage (a used machine's hours, a counter read
 * off the device). Its usage = logged prints + these deltas up to that time. Deleted with it.
 */
export const usageCorrections = sqliteTable(
  "usage_corrections",
  {
    id: id(),
    // Exactly one target.
    printerId: text().references(() => printers.id, { onDelete: "cascade" }),
    accessoryId: text().references(() => accessories.id, { onDelete: "cascade" }),
    deltaSec: integer().notNull(),
    deltaPrints: integer().notNull(),
    note: text(),
    createdAt: text().notNull().$defaultFn(now),
  },
  (t) => [
    index("usage_corrections_printer_idx").on(t.printerId, t.createdAt),
    index("usage_corrections_accessory_idx").on(t.accessoryId, t.createdAt),
    check(
      "usage_corrections_target_ck",
      sql`(${t.printerId} IS NULL) <> (${t.accessoryId} IS NULL)`,
    ),
  ],
);

export const filamentBrands = sqliteTable(
  "filament_brands",
  {
    id: id(),
    name: text().notNull(),
    /** Website (store / product page). */
    url: text(),
    /** Relative to the data directory (filament-brands/<id>.<ext>). */
    logoPath: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("filament_brands_name_uq").on(sql`${t.name} COLLATE NOCASE`)],
);

export const filamentMaterials = sqliteTable(
  "filament_materials",
  {
    id: id(),
    name: text().notNull(),
    /** Optional defaults that pre-fill a new preset of this material. */
    nozzleTempC: integer(),
    bedTempC: integer(),
    densityGcm3: real(),
    /** Minor units per kg: what a spool without a price paid costs. */
    pricePerKg: integer(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("filament_materials_name_uq").on(sql`${t.name} COLLATE NOCASE`)],
);

// A product line of a brand ("PLA Matte"); no brand = a generic one (ADR-0029).
export const filamentNames = sqliteTable(
  "filament_names",
  {
    id: id(),
    brandId: text().references(() => filamentBrands.id, { onDelete: "restrict" }),
    materialId: text()
      .notNull()
      .references(() => filamentMaterials.id, { onDelete: "restrict" }),
    name: text().notNull(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    // Two brands may both have "PLA Matte". NULLs are never equal in a unique index, so the
    // generic names (no brand) have an index of their own.
    uniqueIndex("filament_names_uq")
      .on(t.brandId, t.materialId, sql`${t.name} COLLATE NOCASE`)
      .where(sql`${t.brandId} IS NOT NULL`),
    uniqueIndex("filament_names_generic_uq")
      .on(t.materialId, sql`${t.name} COLLATE NOCASE`)
      .where(sql`${t.brandId} IS NULL`),
    index("filament_names_brand_idx").on(t.brandId),
    index("filament_names_material_idx").on(t.materialId),
  ],
);

// One color of a filament name ("Plum"): what a spool is made from.
export const filamentColors = sqliteTable(
  "filament_colors",
  {
    id: id(),
    nameId: text()
      .notNull()
      .references(() => filamentNames.id, { onDelete: "restrict" }),
    colorName: text().notNull(),
    colorHex: text().notNull().default("#808080"),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("filament_colors_uq").on(t.nameId, sql`${t.colorName} COLLATE NOCASE`)],
);

// The codes of a color's box: barcode, filament code, other. Gone with the color.
export const filamentCodes = sqliteTable(
  "filament_codes",
  {
    id: id(),
    colorId: text()
      .notNull()
      .references(() => filamentColors.id, { onDelete: "cascade" }),
    kind: text({ enum: FILAMENT_CODE_KINDS }).notNull(),
    // As `parseCode` / `articleKey` give it: a gtin as 14 digits.
    code: text().notNull(),
    // The box's weight; null = not known.
    grams: real(),
    refill: integer({ mode: "boolean" }).notNull().default(false),
    // When the user suggested this code to the filament database, if they did (Step 26).
    suggestedAt: text(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("filament_codes_uq").on(t.colorId, t.kind, t.code),
    index("filament_codes_code_idx").on(t.code),
    check("filament_codes_kind_ck", oneOf(t.kind, FILAMENT_CODE_KINDS)),
  ],
);

export const filamentPresets = sqliteTable(
  "filament_presets",
  {
    id: id(),
    /** Null when the brand is unknown (it was optional as free text). */
    brandId: text().references(() => filamentBrands.id, { onDelete: "restrict" }),
    /** Nullable only because SQLite can't add a NOT NULL column to a filled table; always set. */
    materialId: text().references(() => filamentMaterials.id, { onDelete: "restrict" }),
    name: text().notNull(),
    diameterMm: real().notNull().default(1.75),
    densityGcm3: real().notNull(),
    nozzleTempC: integer(),
    bedTempC: integer(),
    sourcePreset: text(),
    /**
     * The slicer's id of the filament (Bambu's `filament_id`, e.g. `GFA00`), the one a printer
     * reports for a slot set to this preset (6.5.0 Step 12f); null = not known.
     */
    presetCode: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("filament_presets_brand_idx").on(t.brandId),
    index("filament_presets_material_idx").on(t.materialId),
    uniqueIndex("filament_presets_source_uq")
      .on(t.sourcePreset)
      .where(sql`${t.archivedAt} IS NULL`),
  ],
);

export const spools = sqliteTable(
  "spools",
  {
    id: id(),
    /** Null when the brand is unknown or generic. */
    brandId: text().references(() => filamentBrands.id, { onDelete: "restrict" }),
    materialId: text()
      .notNull()
      .references(() => filamentMaterials.id, { onDelete: "restrict" }),
    /** "PLA Basic"; null = the material alone. */
    name: text(),
    // ponytail: nullable only because SQLite can't ADD a NOT NULL column without a constant
    // default; createSpool always sets it. Rebuild the table with NOT NULL if a path ever skips it.
    number: integer(),
    colorHex: text().notNull().default("#808080"),
    colorName: text(),
    // Both null = weight not known yet (a synced spool you weigh later): no ledger, nothing booked.
    initialGrams: real(),
    remainingGrams: real(),
    emptyWeightGrams: real(),
    status: text({ enum: SPOOL_STATUSES }).notNull().default("new"),
    pricePaid: integer(),
    purchasedAt: text(),
    openedAt: text(),
    location: text(),
    // Low-weight alert; null = the default (`lowSpoolGrams`, on).
    lowGrams: real(),
    lowAlert: integer({ mode: "boolean" }),
    // The printer slot it sits in (ADR-0015): a new print on that slot charges it. On the spool, so
    // it is in one place at a time. `loadedAt` keeps older prints from being charged to it.
    loadedPrinterId: text().references(() => printers.id, { onDelete: "set null" }),
    loadedSlot: integer(),
    loadedAt: text(),
    // Who loaded it (Step 19b): `printer` = the printer's reading of the slot, `user` = you. Null
    // when not loaded.
    loadedBy: text({ enum: SPOOL_LOADERS }),
    // What the printer read in the slot when it was loaded (`readingOf`, 6.5.0 Step 12d): another
    // reading there, or the tray emptied, unloads it, also one you set. Null = loaded with no
    // reading (before 12d, or the printer didn't read the slot): it stays if it fits the next one.
    loadedReading: text(),
    // The tag a printer read on it (Bambu AMS `tray_uuid`), learned the first time a slot with
    // that tag is charged to it; a print naming the tag is then this spool for sure (ADR-0015).
    rfid: text(),
    // The filament preset you print it with (6.4.0 Step 10); null = the slice setup's automatic
    // match. A deleted preset empties it.
    presetId: text().references(() => filamentPresets.id, { onDelete: "set null" }),
    // The catalog color it was made from (ADR-0029); a deleted color empties it.
    colorId: text().references(() => filamentColors.id, { onDelete: "set null" }),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("spools_color_idx").on(t.colorId),
    index("spools_brand_idx").on(t.brandId),
    index("spools_material_idx").on(t.materialId),
    uniqueIndex("spools_loaded_uq").on(t.loadedPrinterId, t.loadedSlot),
    uniqueIndex("spools_number_uq").on(t.number),
    uniqueIndex("spools_rfid_uq").on(t.rfid),
    check("spools_status_ck", oneOf(t.status, SPOOL_STATUSES)),
  ],
);

// The spool libraries a spool is in (Bambu Cloud's filament manager, Spoolman): one link per
// library, so one physical spool imported from two of them is one spool. `library` is the key's
// part before its first `:` (the adapter id); `source` is the whole key, `<library>:<id>`.
export const spoolSources = sqliteTable(
  "spool_sources",
  {
    spoolId: text()
      .notNull()
      .references(() => spools.id, { onDelete: "cascade" }),
    library: text().notNull(),
    source: text().notNull(),
    // When it was linked: prints made before it are the library spool's history, so a write-back
    // (`spoolUsage`) starts after them. Null on links made before 6.0.0: all before.
    linkedAt: text(),
    // Set = you unlinked this library from the spool: nothing of it is suggested for the spool or
    // made there for it again; picking one of its spools in a review links it again.
    unlinkedAt: text(),
  },
  (t) => [
    primaryKey({ columns: [t.spoolId, t.library] }),
    uniqueIndex("spool_sources_source_uq").on(t.source).where(sql`${t.unlinkedAt} IS NULL`),
  ],
);

// Append-only: `spools.remainingGrams` always equals the sum of its entries' deltas (none while
// the weight is unknown).
export const spoolWeightEntries = sqliteTable(
  "spool_weight_entries",
  {
    id: id(),
    spoolId: text()
      .notNull()
      .references(() => spools.id, { onDelete: "restrict" }),
    kind: text({ enum: WEIGHT_ENTRY_KINDS }).notNull(),
    deltaGrams: real().notNull(),
    remainingAfter: real().notNull(),
    note: text(),
    createdAt: text().notNull().$defaultFn(now),
  },
  (t) => [
    index("spool_weight_entries_spool_idx").on(t.spoolId, t.createdAt),
    check("spool_weight_entries_kind_ck", oneOf(t.kind, WEIGHT_ENTRY_KINDS)),
  ],
);

// A folder projects live in (ADR-0014). `location` is "hub" (a folder on this server); a device id
// once devices have roots of their own.
export const roots = sqliteTable(
  "roots",
  {
    id: id(),
    name: text().notNull(),
    location: text().notNull().default("hub"),
    // Absolute on its location, as the user picked it.
    path: text().notNull(),
    // How many folder levels below the root project folders are.
    projectDepth: integer().notNull().default(1),
    // How deep a project's files are listed; null = all.
    filesDepth: integer(),
    autoSlice: integer({ mode: "boolean" }).notNull().default(true),
    /** Its periodic rescan (`RootRescan`); the default is `ROOT_RESCAN_DEFAULT`. */
    rescan: text({ mode: "json" }).$type<RootRescan>().notNull().default(ROOT_RESCAN_DEFAULT),
    /** Who edits its files besides a device root's own user (ADR-0014); "users" = `root_editors`. */
    editBy: text({ enum: ROOT_EDIT_BY }).notNull().default("roles"),
    position: integer().notNull(),
    ...timestamps,
  },
  // No CHECK on `editBy`: adding one rebuilds the table, and dropping `roots` in the migrator's
  // transaction would cascade to its folders (zod checks it).
  (t) => [uniqueIndex("roots_location_path_uq").on(t.location, t.path)],
);

/** The users picked to edit a root whose `editBy` is "users". */
export const rootEditors = sqliteTable(
  "root_editors",
  {
    rootId: text()
      .notNull()
      .references(() => roots.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references((): AnySQLiteColumn => users.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.rootId, t.userId] })],
);

/**
 * A device root's project folders as its connector last sent them (ADR-0014): the digest of the
 * file list (the hub asks only for changed ones) and the scan, so a re-read on the hub (a
 * description file linked) needs no device. A folder without a row is missing on the device.
 */
export const deviceRootFolders = sqliteTable(
  "device_root_folders",
  {
    rootId: text()
      .notNull()
      .references(() => roots.id, { onDelete: "cascade" }),
    folder: text().notNull(),
    digest: text().notNull(),
    /** `deviceFolderSchema` without the cover and previews. */
    scan: text({ mode: "json" }).notNull(),
    updatedAt: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.rootId, t.folder] })],
);

export const projects = sqliteTable(
  "projects",
  {
    id: id(),
    // ponytail: nullable like printers.number; the scanner and routes always set it.
    number: integer(),
    name: text().notNull(),
    description: text(),
    // Folder file (relative) whose text is the description; re-read on every scan.
    descriptionFile: text(),
    // Gallery picks, relative to the folder (`/`): every image in `folders` (and below) plus `images`.
    gallery: text({ mode: "json" })
      .$type<{ folders: string[]; images: string[] }>()
      .notNull()
      .default({ folders: [], images: [] }),
    // Image (relative) the user chose as the cover; the scan's own pick when null or gone.
    coverFile: text(),
    // Set when the project comes from a folder (scan or manual): its root and the folder relative to
    // it (`/`). Together the scan key.
    rootId: text().references(() => roots.id, { onDelete: "restrict" }),
    folder: text(),
    // The folder it was unlinked from, kept on disk as it was: scans skip it until the project
    // gets a folder again (that one, with everything kept, or another).
    unlinkedRootId: text().references(() => roots.id, { onDelete: "set null" }),
    unlinkedFolder: text(),
    // The main model file, relative to the folder (`/`).
    filePath: text(),
    sourceUrl: text(),
    thumbnailPath: text(),
    meta: text({ mode: "json" }).notNull().default({}),
    // Fields the user changed; a re-scan only rewrites the others.
    editedFields: text({ mode: "json" })
      .$type<(typeof PROJECT_EDITABLE_FIELDS)[number][]>()
      .notNull()
      .default([]),
    // Slice again when a sliced file changes; null = as its project root says.
    autoSlice: integer({ mode: "boolean" }),
    /** The slicer for plates without their own; null (or one that can't slice) = the default. */
    slicerIntegrationId: text().references(() => integrations.id, { onDelete: "set null" }),
    archivedAt: text(),
    /**
     * Who it belongs to (ADR-0014): its creator, or a device root's user (or that device's earlier
     * user, if a user change left it with them); null = nobody's.
     */
    ownerId: text().references((): AnySQLiteColumn => users.id, { onDelete: "set null" }),
    ...imported(),
    ...timestamps,
  },
  (t) => [
    index("projects_owner_idx").on(t.ownerId),
    uniqueIndex("projects_external_uq").on(t.integrationId, t.externalId),
    uniqueIndex("projects_root_folder_uq").on(t.rootId, t.folder),
    uniqueIndex("projects_number_uq").on(t.number),
    check("projects_origin_ck", oneOf(t.origin, ORIGINS)),
  ],
);

// The plates a project prints, one row each; a 3MF is picked when it has a row. The file's
// size/mtime/sha256 at save time tell a later read whether it changed on disk.
export const projectSlicePlates = sqliteTable(
  "project_slice_plates",
  {
    id: id(),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** Relative to the project folder, `/` separators. */
    file: text().notNull(),
    plate: integer().notNull(),
    /** How many times the plate is printed; 1 = counted once (6.6.0 Step 24). */
    quantity: integer().notNull().default(1),
    /** How many times its whole file is; one number per file, on every plate of it. */
    fileQuantity: integer().notNull().default(1),
    /** The printer it slices for (machine preset and cost rates); null = picked by the server. */
    printerId: text().references((): AnySQLiteColumn => printers.id, { onDelete: "set null" }),
    /** Its machine preset; null = the 3MF's when the printer fits the file, else the printer's. */
    machinePresetId: text().references(() => machinePresets.id, { onDelete: "set null" }),
    // Null = the default preset with `useDefaultProcessPreset` (or when the machine isn't the
    // file's), else the 3MF's own (`resolvePlate`).
    processPresetId: text().references(() => processPresets.id, { onDelete: "set null" }),
    useDefaultProcessPreset: integer({ mode: "boolean" }).notNull().default(false),
    // Filament preset id per slot; null = the 3MF's own. Not FKs: a deleted preset reads as null.
    filaments: text({ mode: "json" }).$type<(string | null)[]>().notNull().default([]),
    /** Spool id per slot, for its price; it never sets `filaments`. Not FKs, as above. */
    spools: text({ mode: "json" }).$type<(string | null)[]>().notNull().default([]),
    /** Per slot, the spool its preset was kept for: that spool's suggestion or warning is hidden. */
    kept: text({ mode: "json" }).$type<(string | null)[]>().notNull().default([]),
    /** Its slicer; null (or one that can't slice) = the project's, then the default (`pickSlicer`). */
    slicerIntegrationId: text().references(() => integrations.id, { onDelete: "set null" }),
    /** Production cost options (6.4.0 Step 23d); `{}` = all as the settings say. Estimates only. */
    costOptions: text({ mode: "json" }).$type<PlateCost>().notNull().default({}),
    fileSize: integer().notNull(),
    fileMtimeMs: real().notNull(),
    fileSha256: text().notNull(),
    // Last slice, of the file as fingerprinted above; null = never sliced. Cleared when the
    // presets change, kept (with the fingerprint) when the setup is saved unchanged.
    slicedAt: text(),
    /** The process preset it was sliced with, after the default printer's was filled in. */
    slicedProcessPresetId: text(),
    /** The slicer integration that sliced it. Not an FK: a deleted one reads as another slicer. */
    slicedIntegrationId: text(),
    /** That integration's `slicerVersion` then; null = unknown (a local slicer, or before 0073). */
    slicedSlicerVersion: text(),
    printTimeSeconds: integer(),
    weightGrams: real(),
    slicedFilaments: text({ mode: "json" }).$type<
      { slot: number; grams: number; material: string | null }[]
    >(),
    /** The library presets it was sliced with, `slicer_presets.id` → sha256; null = before 0090. */
    slicedPresets: text({ mode: "json" }).$type<Record<string, string>>(),
    /** Why the last slice failed (the slicer's own text); cleared by a successful one. */
    sliceError: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("project_slice_plates_uq").on(t.projectId, t.file, t.plate)],
);

/** A project's listing on one publishing platform (ADR-0032); nothing in it is written back. */
export const publications = sqliteTable(
  "publications",
  {
    id: id(),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** A `PublishPlatform` id of the server's registry. */
    platform: text().notNull(),
    uploadType: text({ enum: UPLOAD_TYPES }).notNull().default("original"),
    sourceLink: text(),
    title: text().notNull().default(""),
    /** Markdown. */
    description: text(),
    tags: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    category: text(),
    licence: text(),
    visibility: text(),
    /** Model files, relative to the project folder (`/`). */
    files: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    withProfile: integer({ mode: "boolean" }).notNull().default(false),
    profileFile: text(),
    profileTitle: text(),
    profileDescription: text(),
    /** Ids of the platform's options that are on. */
    options: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    /** Ids of the checks the person confirmed. */
    confirmations: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    url: text(),
    publishedAt: text(),
    /** The files as they were when it was published: a change since makes it `changed`. */
    publishedFiles: text({ mode: "json" })
      .$type<{ path: string; size: number; mtime: number; sha256: string }[]>()
      .notNull()
      .default([]),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("publications_project_platform_uq").on(t.projectId, t.platform),
    check("publications_upload_type_ck", oneOf(t.uploadType, UPLOAD_TYPES)),
  ],
);

/** The images of a listing; one file can hold several roles (a real photo and the profile's). */
export const publicationImages = sqliteTable(
  "publication_images",
  {
    id: id(),
    publicationId: text()
      .notNull()
      .references(() => publications.id, { onDelete: "cascade" }),
    /** Relative to the project folder (`/`). */
    path: text().notNull(),
    role: text({ enum: IMAGE_ROLES }).notNull(),
    sort: integer().notNull().default(0),
    width: integer(),
    height: integer(),
  },
  (t) => [
    uniqueIndex("publication_images_uq").on(t.publicationId, t.path, t.role),
    check("publication_images_role_ck", oneOf(t.role, IMAGE_ROLES)),
  ],
);

export const prints = sqliteTable(
  "prints",
  {
    id: id(),
    printerId: text()
      .notNull()
      .references(() => printers.id, { onDelete: "restrict" }),
    projectId: text().references(() => projects.id, { onDelete: "restrict" }),
    /** No project on purpose (a calibration print): linking by title leaves it alone. */
    noProject: integer({ mode: "boolean" }).notNull().default(false),
    /** The order it was printed for; its project is one of the order's (the API keeps that true). */
    orderId: text().references((): AnySQLiteColumn => orders.id, { onDelete: "set null" }),
    // ponytail: nullable like printers.number; every insert sets it (nextNumber).
    number: integer(),
    machinePresetId: text().references(() => machinePresets.id, { onDelete: "restrict" }),
    title: text().notNull(),
    plate: integer(),
    startedAt: text().notNull(),
    durationSec: integer(),
    durationEstimated: integer({ mode: "boolean" }).notNull().default(false),
    outcome: text({ enum: PRINT_OUTCOMES }).notNull(),
    failureReason: text(),
    notes: text(),
    energyWh: real(),
    energySource: text({ enum: ENERGY_SOURCES }),
    costSnapshot: text({ mode: "json" }),
    sourceUrl: text(),
    // This print's externalId in another source of its printer, when the printer named it (Bambu
    // LAN carries the cloud's task id): the other source's copy is the same print (`samePrint`).
    peerId: text(),
    archivedAt: text(),
    ...imported(),
    ...timestamps,
  },
  (t) => [
    index("prints_started_idx").on(t.startedAt),
    index("prints_printer_started_idx").on(t.printerId, t.startedAt),
    index("prints_project_idx").on(t.projectId),
    index("prints_order_idx").on(t.orderId),
    uniqueIndex("prints_external_uq").on(t.integrationId, t.externalId),
    uniqueIndex("prints_number_uq").on(t.number),
    check("prints_origin_ck", oneOf(t.origin, ORIGINS)),
    check("prints_outcome_ck", oneOf(t.outcome, PRINT_OUTCOMES)),
    check("prints_failure_reason_ck", sql`${t.outcome} <> 'success' OR ${t.failureReason} IS NULL`),
    check("prints_energy_source_ck", oneOf(t.energySource, ENERGY_SOURCES)),
    check("prints_energy_pair_ck", sql`(${t.energyWh} IS NULL) = (${t.energySource} IS NULL)`),
  ],
);

// One row per filament slot (AMS). spoolId is null while an imported slot waits in the review
// queue, and stays null if the user dismisses it.
export const printFilamentUsages = sqliteTable(
  "print_filament_usages",
  {
    id: id(),
    printId: text()
      .notNull()
      .references(() => prints.id, { onDelete: "cascade" }),
    spoolId: text().references(() => spools.id, { onDelete: "restrict" }),
    /** Null: no source said (a slot that waits in Filament to review as "grams unknown", Step 8h). */
    grams: real(),
    slot: integer(),
    // As reported by an import; a spool is matched on these (or picked by hand in the review queue).
    // Without a spool, `material` is what prices the grams.
    material: text(),
    colorHex: text(),
    dismissed: integer({ mode: "boolean" }).notNull().default(false),
    /** Where the grams came from; null = typed by hand or imported from a file. */
    gramsSource: text({ enum: GRAMS_SOURCES }),
    /** Not measured: a total scaled by how far a stopped print got. */
    gramsEstimated: integer({ mode: "boolean" }).notNull().default(false),
    /** While it waits: the spool the match suggests; charges nothing until a person accepts it. */
    suggestedSpoolId: text().references(() => spools.id, { onDelete: "set null" }),
    /** The tag the printer read on the slot's spool; the spool it is charged to learns it. */
    rfid: text(),
    /** The spool library's spool the printer named (`<adapter>:<id>`, Moonraker's Spoolman one). */
    sourceSpool: text(),
    /** The filament preset the printer had set for the slot (`presetCode`, 6.5.0 Step 12f). */
    presetCode: text(),
    /**
     * The library already holds this slot's usage: the printer's host reported it (Moonraker to
     * Spoolman), or a backlog import whose spools were up to date. Never written back to it.
     */
    chargedAtSource: integer({ mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("print_filament_usages_print_idx").on(t.printId),
    index("print_filament_usages_spool_idx").on(t.spoolId),
  ],
);

// Spoolman two-way (`spoolUsage`): what a spool library holds per print slot (`key`, core's
// `pushKey`), as last confirmed. No FK to prints or spools: a deleted print still has its grams
// given back. Only differences from these are written (core's `pushTargets`).
export const spoolUsagePushes = sqliteTable(
  "spool_usage_pushes",
  {
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    key: text().notNull(),
    /** The library's own spool id, without the `<adapter>:` prefix. */
    vendorSpoolId: text().notNull(),
    appSpoolId: text().notNull(),
    sentGrams: real().notNull(),
    updatedAt: text().notNull().$defaultFn(now).$onUpdateFn(now),
  },
  (t) => [
    primaryKey({ columns: [t.integrationId, t.key, t.vendorSpoolId] }),
    index("spool_usage_pushes_app_spool_idx").on(t.integrationId, t.appSpoolId),
  ],
);

// The links between an app spool and a library spool a push has seen. A new one starts from what
// the spool's prints already took (they are the library's history, not new usage).
export const spoolUsageLinks = sqliteTable(
  "spool_usage_links",
  {
    integrationId: text()
      .notNull()
      .references(() => integrations.id, { onDelete: "cascade" }),
    appSpoolId: text().notNull(),
    vendorSpoolId: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.integrationId, t.appSpoolId] })],
);

export const tags = sqliteTable(
  "tags",
  {
    id: id(),
    name: text().notNull(),
    color: text().notNull(),
    // 6.9.0 Step 5g: where the tag can be used; migration 0185 set each tag in use to its types.
    entityTypes: text({ mode: "json" })
      .$type<TaggableType[]>()
      .notNull()
      .default([...TAGGABLE_TYPES]),
    ...timestamps,
  },
  (t) => [uniqueIndex("tags_name_uq").on(sql`${t.name} COLLATE NOCASE`)],
);

// Polymorphic: no FK to the tagged row. A trigger (migration 0001) removes taggings of deleted
// prints; the delete of any other tagged row removes its own.
export const taggings = sqliteTable(
  "taggings",
  {
    tagId: text()
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
    entityType: text({ enum: TAGGABLE_TYPES }).notNull(),
    entityId: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tagId, t.entityType, t.entityId] }),
    index("taggings_entity_idx").on(t.entityType, t.entityId),
    check("taggings_entity_type_ck", oneOf(t.entityType, TAGGABLE_TYPES)),
  ],
);

export const alerts = sqliteTable(
  "alerts",
  {
    id: id(),
    kind: text({ enum: ALERT_KINDS }).notNull(),
    severity: text({ enum: ALERT_SEVERITIES }).notNull(),
    module: text({ enum: ALERT_MODULES }).notNull(),
    /** What raised it (ADR-0008): `spool:<id>`, `maintenance:<target>:<type>`, `printer:<id>`, `sync:<integration>:<type>`. */
    task: text().notNull(),
    entityType: text().notNull(),
    entityId: text().notNull(),
    context: text({ mode: "json" }).notNull().$type<Record<string, string | number>>().default({}),
    /** The expanded view (a sync log); null = nothing more to show. */
    detail: text({ mode: "json" }).$type<AlertDetail>(),
    createdAt: text().notNull().$defaultFn(now),
    readAt: text(),
    /** When the channels were told; null = still to send. Re-armed when a snooze ends. */
    notifiedAt: text(),
    snoozedUntil: text(),
    /** Hidden until the condition resolves and comes back. */
    dismissedAt: text(),
    resolvedAt: text(),
    /** The last status change (read, snooze, dismiss, resolve); null = never touched. */
    updatedAt: text(),
  },
  (t) => [
    uniqueIndex("alerts_open_uq")
      .on(t.kind, t.entityType, t.entityId)
      .where(sql`${t.resolvedAt} IS NULL`),
    check("alerts_kind_ck", oneOf(t.kind, ALERT_KINDS)),
    check("alerts_severity_ck", oneOf(t.severity, ALERT_SEVERITIES)),
    check("alerts_module_ck", oneOf(t.module, ALERT_MODULES)),
  ],
);

// Saved pricing-calculator results. `form` is the calculator state; cost/quote are the numbers
// as quoted, so later price changes don't rewrite an offer already made. Its projects are in
// `quote_projects` (6.4.0 Step 20; before it, one `project_id`).
export const quotes = sqliteTable(
  "quotes",
  {
    id: id(),
    // Nullable in SQL only (added to a filled table, see 0051); the API always sets it. Counts
    // again from 1 each `year` ("2026/1", 6.4.0 Step 22); not editable.
    number: integer(),
    // The year the quote was made in; with `number`, what the quote goes by (0160). Nullable in
    // SQL only too: NOT NULL would rebuild the table, which empties `quote_projects` (see 0157).
    year: integer(),
    clientId: text().references((): AnySQLiteColumn => clients.id, { onDelete: "set null" }),
    // The client's own reference for the quote, such as their order number (6.5.0 Step 6).
    clientReference: text(),
    notes: text(),
    form: text({ mode: "json" }).notNull(),
    cost: text({ mode: "json" }).notNull(),
    quote: text({ mode: "json" }).notNull(),
    // `YYYY-MM-DD` (6.4.0 Step 22); null in quotes saved before it.
    validUntil: text(),
    // Open, sent, accepted, canceled or expired (6.5.0 Step 6c, `QUOTE_STATUSES`); moved by hand,
    // by a send, by an order made from it, and by the expiry job. `statusAt`: when it last
    // changed, null after the backfill; the job leaves a status set after Valid until alone.
    status: text().notNull().default("open"),
    statusAt: text(),
    // Its last send by email (6.6.0 Step 27); stays when the email history is cleaned.
    sentAt: text(),
    // When its PDF (`<dataDir>/quote-docs/<id>.pdf`) was made; older than `updatedAt` = stale.
    documentAt: text(),
    // The document template it picked (6.4.0 Step 22a, a `documentTemplates` id); null = the default.
    documentTemplateId: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    index("quotes_client_idx").on(t.clientId),
    uniqueIndex("quotes_year_number_uq").on(t.year, t.number),
  ],
);

// Document and email templates (6.5.0 Step 2, before it the `documentTemplates` and
// `emailTemplates` preferences). The built-ins (`builtin-<type>`) are rows too, added at start
// when missing; at most one default per type. `content` holds what the list doesn't sort on.
export const documentTemplates = sqliteTable(
  "document_templates",
  {
    id: id(),
    name: text().notNull(),
    type: text().notNull(),
    isDefault: integer({ mode: "boolean" }).notNull().default(false),
    format: text().notNull(),
    layout: text().notNull(),
    content: text({ mode: "json" }).$type<Record<string, unknown>>().notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("document_templates_default_uq").on(t.type).where(sql`${t.isDefault} = 1`)],
);

export const emailTemplates = sqliteTable(
  "email_templates",
  {
    id: id(),
    name: text().notNull(),
    type: text().notNull(),
    isDefault: integer({ mode: "boolean" }).notNull().default(false),
    subject: text().notNull(),
    /**
     * The message's sections (6.5.0 Step 11, `emailContentSchema`); `{markdown}` between migration
     * 0174 and the server's start, which converts it (`upgradeEmailTemplates`).
     */
    content: text({ mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    /** The name the mailbox shows (6.5.0 Step 3); empty = the mail server's default. */
    senderName: text().notNull().default(""),
    /** Default recipients (6.5.0 Step 4): addresses and `{{variables}}`, for types sent from a window. */
    to: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    cc: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    bcc: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [uniqueIndex("email_templates_default_uq").on(t.type).where(sql`${t.isDefault} = 1`)],
);

// One row per applied import. `backup` is the automatic backup taken just before the run.
export const importRuns = sqliteTable(
  "import_runs",
  {
    id: id(),
    source: text().$type<(typeof IMPORT_SOURCES)[number]>().notNull(),
    type: text().notNull(),
    fileName: text(),
    created: integer().notNull(),
    updated: integer().notNull(),
    skipped: integer().notNull(),
    invalid: integer().notNull(),
    /** JSON `{ row, column, code }[]`, capped. */
    errors: text({ mode: "json" }).$type<{ row: number; column: string; code: string }[]>(),
    backup: text(),
    createdAt: text().notNull().$defaultFn(now),
  },
  (t) => [check("import_runs_source_ck", oneOf(t.source, IMPORT_SOURCES))],
);

// Who quotes and orders are for. VAT, mobile and email are unique when filled (email ignoring
// case); the API stores empty ones as null and maps a violation to `client_<field>_taken`.
export const clients = sqliteTable(
  "clients",
  {
    id: id(),
    name: text().notNull(),
    mobile: text().notNull(),
    vat: text(),
    email: text(),
    addressLine1: text(),
    addressLine2: text(),
    postalCode: text(),
    city: text(),
    country: text(),
    notes: text(),
    // The default discount of a quote for this client (core `discountsSchema`).
    discounts: text({ mode: "json" }).$type<Discounts>(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("clients_vat_uq").on(t.vat).where(sql`${t.vat} IS NOT NULL`),
    uniqueIndex("clients_mobile_uq").on(t.mobile),
    uniqueIndex("clients_email_uq")
      .on(sql`${t.email} COLLATE NOCASE`)
      .where(sql`${t.email} IS NOT NULL`),
  ],
);

// Work agreed with a client (or none). `status` is one of the `orderStatuses` preference, checked
// by the API like printers.state. An order has one or more projects (API-enforced).
export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    number: integer().notNull(),
    clientId: text().references(() => clients.id, { onDelete: "set null" }),
    quoteId: text().references(() => quotes.id, { onDelete: "set null" }),
    price: integer().notNull(),
    status: text().notNull(),
    notes: text(),
    archivedAt: text(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("orders_number_uq").on(t.number),
    index("orders_client_idx").on(t.clientId),
    index("orders_quote_idx").on(t.quoteId),
    check("orders_price_ck", sql`${t.price} >= 0`),
  ],
);

export const orderProjects = sqliteTable(
  "order_projects",
  {
    orderId: text()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.orderId, t.projectId] }),
    index("order_projects_project_idx").on(t.projectId),
  ],
);

// A quote's projects, in the order added (rowid). A project a quote uses can't be deleted.
export const quoteProjects = sqliteTable(
  "quote_projects",
  {
    quoteId: text()
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.quoteId, t.projectId] }),
    index("quote_projects_project_idx").on(t.projectId),
  ],
);

// Every email the app sent (6.6.0 Step 27, ADR-0027; before it `quote_sends`, quotes only): one row
// per email the mail server accepted. Names and labels are kept as they were, so the history
// outlives the user, the template, and the quote or order it was about.
export const emails = sqliteTable(
  "emails",
  {
    id: id(),
    type: text({ enum: ["alert", "test", "quote", "order"] }).notNull(),
    sentAt: text().notNull(),
    quoteId: text().references(() => quotes.id, { onDelete: "set null" }),
    orderId: text().references((): AnySQLiteColumn => orders.id, { onDelete: "set null" }),
    /** What the quote or order was called: "2026/1", "7". */
    itemLabel: text(),
    /** The order status the email was about. */
    orderStatus: text(),
    /** Who pressed Send; null for alerts and without users. */
    userId: text().references((): AnySQLiteColumn => users.id, { onDelete: "set null" }),
    userName: text(),
    to: text({ mode: "json" }).$type<string[]>().notNull(),
    cc: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    bcc: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    subject: text().notNull(),
    /** The message as sent; null when it was never kept (before 6.6.0) or was removed. */
    html: text(),
    text: text(),
    /** Bytes of `html` and `text`; 0 without them. */
    contentSize: integer().notNull().default(0),
    contentRemovedAt: text(),
    templateName: text(),
    /** The sender it went out from (6.5.0 Step 3); null on sends from before. */
    fromName: text(),
    fromAddress: text(),
    /** The email this one sent again. */
    resentFromId: text().references((): AnySQLiteColumn => emails.id, { onDelete: "set null" }),
  },
  (t) => [
    index("emails_sent_idx").on(t.sentAt),
    index("emails_quote_idx").on(t.quoteId),
    index("emails_order_idx").on(t.orderId),
  ],
);

// What an email carried; the bytes are in `<dataDir>/email-files/<sha256>`, once per content.
export const emailAttachments = sqliteTable(
  "email_attachments",
  {
    id: id(),
    emailId: text()
      .notNull()
      .references(() => emails.id, { onDelete: "cascade" }),
    filename: text().notNull(),
    contentType: text().notNull(),
    /** Set on a picture the message shows by `cid:`. */
    cid: text(),
    size: integer().notNull(),
    sha256: text().notNull(),
    removedAt: text(),
  },
  (t) => [
    index("email_attachments_email_idx").on(t.emailId),
    index("email_attachments_sha_idx").on(t.sha256),
  ],
);

/** App log lines, fed from pino (apps/server/src/lib/logSink.ts) and pruned hourly. */
export const logs = sqliteTable(
  "logs",
  {
    // rowid, not a uuid: high volume, never referenced, gives insert order for free.
    id: integer().primaryKey(),
    time: text().notNull(),
    level: text({ enum: LOG_LEVELS }).notNull(),
    /** One of LOG_MODULES; no CHECK, so adding a module needs no table rebuild. */
    module: text().notNull(),
    message: text().notNull(),
    /** The rest of the pino line (err, url, status, ids), already redacted. */
    detail: text({ mode: "json" }).$type<Record<string, unknown>>(),
    /** User id behind a request line; null for jobs and the no-users mode. No FK: a line
     *  outlives a deleted user and keeps saying who did it. */
    actor: text(),
    /** Bytes of the stored line (time, level, module, actor, message and detail as stored), for the Logs statistics and the size alert. */
    size: integer().notNull().default(0),
  },
  (t) => [index("logs_time_idx").on(t.time), check("logs_level_ck", oneOf(t.level, LOG_LEVELS))],
);

/** Roles (ADR-0016). `builtIn = "admin"` always has every right; its stored values are for display. */
export const roles = sqliteTable(
  "roles",
  {
    id: id(),
    name: text().notNull(),
    /** The seeded role it started as; only "admin" changes behaviour. */
    builtIn: text({ enum: ROLE_BUILT_INS }),
    disabled: integer({ mode: "boolean" }).notNull().default(false),
    permissions: text({ mode: "json" }).$type<Permissions>().notNull(),
    projectRights: text({ mode: "json" }).$type<ProjectRights>().notNull(),
    /** Who of its users gets which alert kind; a missing kind = the catalog default (ADR-0016). */
    alertKinds: text({ mode: "json" }).$type<Partial<AlertKinds>>().notNull().default({}),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("roles_name_uq").on(sql`${t.name} COLLATE NOCASE`),
    uniqueIndex("roles_built_in_uq").on(t.builtIn),
    check("roles_built_in_ck", oneOf(t.builtIn, ROLE_BUILT_INS)),
  ],
);

/** Accounts (ADR-0012). The hash never leaves the server: core's `userSchema` has no hash field. */
export const users = sqliteTable(
  "users",
  {
    id: id(),
    /** Unique ignoring case, like clients.email. */
    email: text().notNull(),
    displayName: text().notNull(),
    /** `lib/password.ts` format: `scrypt$N$r$p$salt$key`. */
    passwordHash: text().notNull(),
    /** No cascade: a role with users can't be deleted (409 role_in_use). */
    roleId: text()
      .notNull()
      .references(() => roles.id),
    disabled: integer({ mode: "boolean" }).notNull().default(false),
    /** Overrides on the role (ADR-0016); a missing key = same as role. */
    permissions: text({ mode: "json" }).$type<Partial<Permissions>>().notNull().default({}),
    projectRights: text({ mode: "json" }).$type<Partial<ProjectRights>>().notNull().default({}),
    alertKinds: text({ mode: "json" }).$type<Partial<AlertKinds>>().notNull().default({}),
    /**
     * Where their notify alerts go (ADR-0016); the servers are the global channels'. `emailTo`
     * unset = the account email. `ntfyToken`: the `{ v, iv, tag, data }` blob of `{ token }` (ADR-0005).
     */
    delivery: text({ mode: "json" })
      .$type<{
        email?: boolean;
        emailTo?: string;
        ntfyTopic?: string;
        ntfyToken?: { v: 1; iv: string; tag: string; data: string };
      }>()
      .notNull()
      .default({}),
    lastLoginAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`${t.email} COLLATE NOCASE`)],
);

/** Login sessions. `id` is the sha256 of the cookie token; the token itself is never stored. */
export const sessions = sqliteTable(
  "sessions",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: text().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Per-user display preferences (ADR-0012 keys), same shape as `settings`; falls back to it. */
export const userSettings = sqliteTable(
  "user_settings",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text().notNull(),
    value: text({ mode: "json" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

/** Each user's own read, snooze and dismiss on an alert (ADR-0012); no row = the `alerts` columns. Resolving stays on `alerts`. */
export const alertStates = sqliteTable(
  "alert_states",
  {
    alertId: text()
      .notNull()
      .references(() => alerts.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: text(),
    snoozedUntil: text(),
    dismissedAt: text(),
    /** The user's last change; history sorts on it. */
    updatedAt: text(),
    /** When it went out to this user, per channel id (ADR-0016); a missing channel is (re)tried. */
    notifiedAt: text({ mode: "json" }).$type<Partial<Record<string, string>>>(),
  },
  (t) => [
    primaryKey({ columns: [t.alertId, t.userId] }),
    index("alert_states_user_idx").on(t.userId),
  ],
);

/** Connectors paired with the hub (ADR-0014). A device acts as its user; deleting the row revokes it. */
export const devices = sqliteTable(
  "devices",
  {
    id: id(),
    name: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** sha256 of the device token, like `sessions.id`; the token itself is never stored. */
    tokenHash: text().notNull(),
    os: text(),
    connectorVersion: text(),
    /** How the connector is installed (ADR-0024, `X-Connector-Install`); null = not reported. */
    install: text({ enum: CONNECTOR_INSTALLS }),
    /** The hub address the connector used when its stream last opened (`X-Connector-Hub`, 6.3.0 Step 7b). */
    hubUrl: text(),
    /** What the connector reported when its stream last opened (`X-Connector-Update`). */
    updateFailed: text({ mode: "json" }).$type<ConnectorUpdateFailure>(),
    /**
     * When its stream first opened on another version than this hub's: the alert's grace period
     * counts from `since`, and a new hub version starts it over. Null while the versions match.
     */
    outdatedSince: text({ mode: "json" }).$type<{ hubVersion: string; since: string }>(),
    /** What the connector reported last about its sync of the hub roots (`PUT .../sync/state`). */
    syncState: text({ mode: "json" }).$type<DeviceSyncState & { reportedAt: string }>(),

    /** The slicers its connector found (`PUT .../slicers`). */
    slicers: text({ mode: "json" }).$type<DeviceSlicer[]>().notNull().default([]),
    /** Worker integrations may slice on it (ADR-0014). */
    sliceWorker: integer({ mode: "boolean" }).notNull().default(false),
    /** Use slicer as server worker: only then is it offered in Integrations (worker installs). */
    useAsWorker: integer({ mode: "boolean" }).notNull().default(false),
    /** Reach printers / Reach spool libraries: may sources on its network go through its connector. */
    reachPrinters: integer({ mode: "boolean" }).notNull().default(false),
    reachSpoolLibraries: integer({ mode: "boolean" }).notNull().default(false),
    /**
     * Slicers catalog Receive from server and Share to server: off = it isn't a catalog source in
     * that direction, and its slicers' lines in it are off.
     */
    receiveCatalog: integer({ mode: "boolean" }).notNull().default(true),
    shareCatalog: integer({ mode: "boolean" }).notNull().default(true),
    /**
     * Per slicer library (ADR-0021): Catalog and Presets, Receive and Share each, the preset kinds,
     * and when a shared preset was last stored.
     */
    presetLibraries: text({ mode: "json" })
      .$type<Record<string, DevicePresetLibrary>>()
      .notNull()
      .default({}),
    /** What it last reported of Install, per library (`PUT .../presets/install`). */
    presetInstall: text({ mode: "json" }).$type<PresetInstallStatus>(),
    /** What it last reported of Receive catalog, per library (`PUT .../catalog-install`). */
    catalogInstall: text({ mode: "json" }).$type<CatalogInstallStatus>(),
    /** The slicer account folder Share last read, per library (`PUT .../presets/share`). */
    presetAccounts: text({ mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    /** Its OS, arch and glibc (`X-Connector-System`): which managed slicer build fits it. */
    system: text({ mode: "json" }).$type<SlicerSystem>(),
    /** Receive projects from the hub (ADR-0021); off = it syncs none. */
    receiveProjects: integer({ mode: "boolean" }).notNull().default(true),
    /** Share its folders with the hub (ADR-0021); off = every root on it is unshared. */
    shareProjects: integer({ mode: "boolean" }).notNull().default(true),
    /**
     * Its shared folders, picked on the hub (ADR-0021) and pushed with `folders.set`; null until its
     * connector sent its own list once (`PUT .../folders`).
     */
    sharedFolders: text({ mode: "json" }).$type<SharedFolder[]>(),
    /** Taken over by a new computer (6.3.0 Step 7d): its first connect sets up its worker slicers again. */
    pendingSetup: integer({ mode: "boolean" }).notNull().default(false),
    lastSeenAt: text(),
    ...timestamps,
  },
  (t) => [uniqueIndex("devices_token_uq").on(t.tokenHash), index("devices_user_idx").on(t.userId)],
);

/**
 * The hub folders a machine receives (ADR-0021): a hub root (`path` "") or a folder inside one, at
 * a level for the machine's user, whose own rights still cap it. Paused: kept, but synced as if removed.
 */
export const devicePicks = sqliteTable(
  "device_picks",
  {
    id: id(),
    deviceId: text()
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    rootId: text()
      .notNull()
      .references(() => roots.id, { onDelete: "cascade" }),
    /** Relative to the root, `/`-separated; "" = the whole root. */
    path: text().notNull().default(""),
    /** `read`: download-only on the machine; `edit`: its saves go back to the hub. */
    level: text({ enum: PICK_LEVELS }).notNull().default("edit"),
    paused: integer({ mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("device_picks_uq").on(t.deviceId, t.rootId, t.path),
    check("device_picks_level_ck", oneOf(t.level, PICK_LEVELS)),
  ],
);

/**
 * One-time pairing codes an admin makes for a user; used or withdrawn = deleted. Only the code's
 * sha256 is stored, and only `id` leaves the server (an 8-symbol code's hash could be brute-forced).
 */
export const pairingCodes = sqliteTable(
  "pairing_codes",
  {
    id: id(),
    codeHash: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /**
     * Set: not for pairing, it changes this device's user to `userId`; with `replaces`, it pairs a
     * new computer that takes this device over (6.3.0 Step 7d).
     */
    deviceId: text().references(() => devices.id, { onDelete: "cascade" }),
    replaces: integer({ mode: "boolean" }).notNull().default(false),
    /** A desktop's lasts 10 minutes, a NAS's, server's or container's 24 hours (ADR-0024). */
    kind: text({ enum: PAIRING_CODE_KINDS }).notNull().default("desktop"),
    expiresAt: text().notNull(),
    createdAt: text().notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("pairing_codes_hash_uq").on(t.codeHash),
    check("pairing_codes_kind_ck", oneOf(t.kind, PAIRING_CODE_KINDS)),
  ],
);

/**
 * Hub → device events waiting for the device (ADR-0014). `seq` is the SSE event id; a reconnect's
 * `Last-Event-ID` acks (deletes) everything up to it.
 */
export const hubEvents = sqliteTable(
  "hub_events",
  {
    seq: integer().primaryKey({ autoIncrement: true }),
    deviceId: text()
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    type: text().notNull(),
    data: text({ mode: "json" }).notNull(),
    createdAt: text().notNull(),
  },
  (t) => [index("hub_events_device_idx").on(t.deviceId, t.seq)],
);

/**
 * The files of hub roots as devices sync them (ADR-0014). Every add, change and delete takes the
 * next `seq`, so a device asks for "changes since my cursor". A deleted file stays as a tombstone.
 * `size` and `mtimeMs` are the hub's own, only to skip rehashing unchanged files.
 */
export const hubFiles = sqliteTable(
  "hub_files",
  {
    id: id(),
    rootId: text()
      .notNull()
      .references(() => roots.id, { onDelete: "cascade" }),
    path: text().notNull(),
    size: integer().notNull(),
    mtimeMs: real().notNull(),
    sha256: text().notNull(),
    version: integer().notNull(),
    deleted: integer({ mode: "boolean" }).notNull().default(false),
    seq: integer().notNull(),
    /** Who saved this version and when (names as they were); null for a change made on the hub. */
    savedUser: text(),
    savedDevice: text(),
    savedAt: text(),
  },
  (t) => [
    uniqueIndex("hub_files_root_path_uq").on(t.rootId, t.path),
    uniqueIndex("hub_files_seq_uq").on(t.seq),
  ],
);

/**
 * The earlier contents of a hub file (`hubVersions`), kept at
 * `<dataDir>/versions/<rootId>/<fileId>/<version>`. Who and when are those of the version itself.
 */
export const hubFileVersions = sqliteTable(
  "hub_file_versions",
  {
    id: id(),
    fileId: text()
      .notNull()
      .references(() => hubFiles.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    size: integer().notNull(),
    user: text(),
    device: text(),
    savedAt: text().notNull(),
  },
  (t) => [uniqueIndex("hub_file_versions_file_version_uq").on(t.fileId, t.version)],
);

/**
 * The hub's slicer preset library (ADR-0017), the source of truth for
 * `<dataDir>/presets/<library>/default/<kind>/`. `sha256` is of the canonical json (sorted keys,
 * no whitespace); every change takes the next `seq`, as `hub_files`. A deleted preset stays as a
 * tombstone.
 */
export const slicerPresets = sqliteTable(
  "slicer_presets",
  {
    id: id(),
    library: text().notNull(),
    kind: text({ enum: SLICER_PRESET_KINDS }).notNull(),
    name: text().notNull(),
    /** As received. */
    json: text().notNull(),
    sha256: text().notNull(),
    version: integer().notNull(),
    deleted: integer({ mode: "boolean" }).notNull().default(false),
    seq: integer().notNull(),
    /** Who saved this version, from where (names as they were); null = on the hub, or unknown. */
    savedUser: text(),
    savedDevice: text(),
    savedAt: text().notNull(),
    /**
     * The ids of the devices that deleted their copy. One of the owner's: deleted once nothing
     * uses it (ADR-0019); another user's is only shown.
     */
    removedOn: text({ mode: "json" }).$type<string[]>().notNull().default([]),
    /** Who first shared it, whose removal deletes it; null = only `presets` write (ADR-0019, ADR-0021). */
    ownerUserId: text().references(() => users.id, { onDelete: "set null" }),
    /**
     * An owner's removal on this device waits for a person, and why. ponytail: the first hold only.
     * No CHECK on the reason: one would rebuild the table, and dropping it cascades to its versions.
     */
    heldBy: text().references(() => devices.id, { onDelete: "set null" }),
    heldReason: text({ enum: PRESET_HOLD_REASONS }),
  },
  (t) => [
    uniqueIndex("slicer_presets_name_uq").on(t.library, t.kind, t.name),
    uniqueIndex("slicer_presets_seq_uq").on(t.seq),
    check("slicer_presets_kind_ck", oneOf(t.kind, SLICER_PRESET_KINDS)),
  ],
);

/** A preset's earlier versions, pruned as hub file versions (`hubVersionsKeep`). */
export const slicerPresetVersions = sqliteTable(
  "slicer_preset_versions",
  {
    id: id(),
    presetId: text()
      .notNull()
      .references(() => slicerPresets.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    json: text().notNull(),
    sha256: text().notNull(),
    savedUser: text(),
    savedDevice: text(),
    savedAt: text().notNull(),
  },
  (t) => [uniqueIndex("slicer_preset_versions_uq").on(t.presetId, t.version)],
);
