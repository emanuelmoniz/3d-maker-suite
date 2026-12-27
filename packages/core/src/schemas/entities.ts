import { z } from "zod";
import { discountsSchema } from "./discounts.ts";
import {
  ALERT_KINDS,
  ALERT_MODULES,
  ALERT_SEVERITIES,
  CAPABILITIES,
  COMMENT_STATUSES,
  ENERGY_SOURCES,
  FILAMENT_CODE_KINDS,
  GRAMS_SOURCES,
  INTEGRATION_ERROR_CODES,
  INTEGRATION_KINDS,
  INTEGRATION_STATUSES,
  MAINTENANCE_TARGETS,
  NEW_SPOOL_FIELD,
  ORIGINS,
  PRINT_OUTCOMES,
  REVIEW_POLICIES,
  SLICER_PRESET_KINDS,
  SPOOL_LOADERS,
  SPOOL_STATUSES,
  SYNC_FREQUENCIES,
  SYNC_MERGES,
  SYNC_MODES,
  SYNC_SCOPES,
  TAGGABLE_TYPES,
  WEIGHT_ENTRY_KINDS,
} from "./enums.ts";

// Row shapes as stored in the DB (nullable columns are `null`, not `undefined`).
// Dates are UTC `toISOString()` strings so they sort and range-compare as text.
export const id = z.uuid();
export const isoDate = z.iso.datetime({ precision: 3 });
const grams = z.number().nonnegative();
const seconds = z.number().int().nonnegative();
const money = z.number().int().nonnegative(); // minor units
const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);

const timestamps = { createdAt: isoDate, updatedAt: isoDate };
const imported = {
  origin: z.enum(ORIGINS),
  integrationId: id.nullable(),
  externalId: z.string().nullable(),
};

/** One type's sync policy, as stored or (no row yet) its default. */
export const syncPolicySchema = z.object({
  type: z.enum(CAPABILITIES),
  /** `slice` is an action: only `off` or `manual` (= on). */
  mode: z.enum(SYNC_MODES),
  /** Only used by `auto`. */
  frequency: z.enum(SYNC_FREQUENCIES),
  /** Last successful run of this type, manual or scheduled. */
  lastRunAt: isoDate.nullable(),
  /** Rows the last run left for the preview -> confirm flow. */
  pending: z.number().int().nonnegative(),
  /** Severities this task raises (error: failed run, warning: rows left pending, success). Null = all. */
  alertSeverities: z.array(z.enum(ALERT_SEVERITIES)).nullable(),
  /** Prints in `auto` mode: take the filament from the spools (off: link them only). */
  trackUsage: z.boolean(),
  /**
   * A network printer's prints line (`printsLineOf`): off, its job tracker writes no print and its
   * history isn't read, while live status goes on (ADR-0015).
   */
  recordPrints: z.boolean(),
  /** Prints: this source's review level (ADR-0015); null = the global `printReview`. */
  reviewPolicy: z.enum(REVIEW_POLICIES).nullable(),
  /** Reviewed types except prints: which rows a run takes, and what it does with a change. */
  scope: z.enum(SYNC_SCOPES),
  merge: z.enum(SYNC_MERGES),
  /** Spools: a new spool's weight and open date (`NEW_SPOOL_FIELD`). */
  newWeight: z.enum(NEW_SPOOL_FIELD),
  newOpenedAt: z.enum(NEW_SPOOL_FIELD),
  /**
   * When an `auto` run happens; null = unset. 15m: minute offset (mod 15); 1h: minute; 1d: hour +
   * minute; 1w: weekday (0 = Sunday) + hour; 1M: day + hour. All unset = every `frequency` since
   * the last run.
   */
  atMinute: z.number().int().min(0).max(59).nullable(),
  atHour: z.number().int().min(0).max(23).nullable(),
  atWeekday: z.number().int().min(0).max(6).nullable(),
  atDay: z.number().int().min(1).max(28).nullable(),
  /** Editors may "Sync now" / review and import this task (ADR-0012); admins always may. */
  editorSync: z.boolean(),
  editorReview: z.boolean(),
});

/**
 * What the server keeps in a cloud integration's `config` next to the adapter's own fields: the
 * profile it last read (`IntegrationInstance.profile`). Never set by a client. An `allow` key from
 * before the Allow switches went (ADR-0021) is ignored.
 */
export const accountConfigSchema = z.object({
  email: z.string().optional(),
  name: z.string().optional(),
  avatarUrl: z.string().optional(),
});
export type AccountConfig = z.infer<typeof accountConfigSchema>;
export const accountConfigOf = (config: unknown): AccountConfig =>
  accountConfigSchema.safeParse(config).data ?? {};

/** A cloud integration's account, for its card and the Sources tabs. */
export const accountSchema = z.object({
  email: z.string().nullable(),
  name: z.string().nullable(),
  /** A photo is cached: `GET /api/integrations/:id/avatar`. */
  avatar: z.boolean(),
});

/**
 * Receive catalog on one slicer: a device's (`PUT /api/hub/device/catalog-install`), or the
 * server's own install (`integrations.catalogInstall`).
 */
export const catalogInstallSlicerSchema = z.object({
  library: z.string().max(100),
  /** The hub copy's fingerprint it was told; null = the hub has none yet. */
  hub: z.string().max(10_000).nullable(),
  /** Its own `system/`'s; equal to `hub` = up to date. */
  fingerprint: z.string().max(10_000).nullable(),
  /** The slicer is open: the write waits until it closes. */
  waiting: z.boolean(),
  /** The zip of `system/` made before the last write. */
  backup: z.object({ path: z.string().max(4096), at: isoDate }).nullable(),
  /** The last write failed. */
  error: z.string().max(1000).nullable(),
});

// Shared with the hub's preset library (presets.ts), which imports this file.
export const presetRef = {
  library: z.string().max(100),
  kind: z.enum(SLICER_PRESET_KINDS),
  /** The file's name, for a preset without a `name` inside. */
  name: z.string().min(1).max(255),
};

/** How many queued names a connector reports; `queued` still counts them all. */
export const PRESET_QUEUE_SHOWN = 100;

/** Install hub presets on one slicer of a device (`PUT /api/hub/device/presets/install`). */
export const presetInstallSlicerSchema = z.object({
  library: z.string().max(100),
  /** The user preset folder it writes to. */
  folder: z.string().max(4096),
  /** The slicer is open: the queue waits until it closes. */
  waiting: z.boolean(),
  queued: z.number().int().nonnegative(),
  queue: z.array(z.object(presetRef)).max(PRESET_QUEUE_SHOWN),
  /** The zip made before the last writes. */
  backup: z.object({ path: z.string().max(4096), at: isoDate }).nullable(),
  /** An account folder of a slicer whose cloud doesn't take edits written to disk. */
  editsStayLocal: z.boolean(),
  /** Deleted on the hub, still here: this slicer's account can only delete them in the slicer. */
  deleteHere: z.array(z.object(presetRef)).max(PRESET_QUEUE_SHOWN).default([]),
});

/** API shape: the encrypted `secrets` column is never exposed, only whether it is set. */
export const integrationSchema = z.object({
  id,
  adapterId: z.string().min(1),
  /** The adapter's kind; the hub groups by it. */
  kind: z.enum(INTEGRATION_KINDS),
  /** Its presets are `<presetLibrary>:<preset>` presets (a slicer's local and server kinds share it). */
  presetLibrary: z.string().nullable(),
  /** A worker's device name ("Bambu Studio (WS-3)"); null for other kinds. */
  deviceName: z.string().nullable().optional(),
  /**
   * A printer source reached through this device's connector (ADR-0015, LAN reach); null = this
   * server reaches it itself.
   */
  deviceId: id.nullable().optional(),
  /** That device's name. */
  viaDeviceName: z.string().nullable().optional(),
  enabled: z.boolean(),
  // The setup fields below are left out for non-admins (ADR-0012).
  config: z.json().optional(),
  hasSecrets: z.boolean().optional(),
  /** The names of the stored secrets, never their values: the edit form keeps them when left empty. */
  storedKeys: z.array(z.string()).optional(),
  /** Slicer config folder override; null = the detected one. */
  slicerConfigDir: z.string().nullable().optional(),
  /** Slicer program used by "Open in slicer". */
  slicerPath: z.string().nullable().optional(),
  /** Arguments after `slicerPath` (a Flatpak install: `flatpak run <id>`); null = it is the program. */
  slicerArgs: z.array(z.string()).nullable().optional(),
  /** A server integration's installed slicer version; null = none. */
  slicerVersion: z.string().nullable().optional(),
  /** A local slicer whose program isn't on this computer (none set, or the file is gone). */
  slicerProgramMissing: z.boolean().optional(),
  /** The server's own install receives the hub's catalog (ADR-0022); local slicers only. */
  catalogReceive: z.boolean().optional(),
  /** Its last look; null = none yet. */
  catalogInstall: catalogInstallSlicerSchema.nullable().optional(),
  /** The server's own install receives the hub's user presets; local slicers only. */
  presetReceive: z.boolean().optional(),
  /** Its last look; null = none yet. */
  presetInstall: presetInstallSlicerSchema.nullable().optional(),
  /** Supported, switched on and set up: the only thing the UI looks at to offer actions. */
  capabilities: z.array(z.enum(CAPABILITIES)),
  /** One per type it syncs, in the adapter's order (a printer on the network: no printers). */
  policies: z.array(syncPolicySchema),
  /** A printer on the network: the one printer it is (ADR-0015); null = none linked yet. */
  printerId: id.nullable().optional(),
  status: z.enum(INTEGRATION_STATUSES),
  lastSyncAt: isoDate.nullable(),
  lastError: z.enum(INTEGRATION_ERROR_CODES).nullable(),
  /** Cloud only, else null. */
  account: accountSchema.nullable(),
  ...timestamps,
});

/**
 * Where a catalog row came from (ADR-0020), in lists and gets: "hand", a preset's
 * `<library>:system` / `<library>:user`, or the adapter that imported one of the four catalog types.
 */
export const catalogSource = z.string().optional();
/** A preset's "in use" (ADR-0019, presets that inherit from it aside), in lists. */
export const presetUse = z.enum(["used", "unused"]).optional();

export const brandSchema = z.object({
  id,
  name: z.string().min(1),
  url: z.url().nullable(),
  /** Relative to the data directory. */
  logoPath: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

export const printerModelSchema = z.object({
  id,
  brandId: id,
  model: z.string().min(1),
  /** Pre-fills a new printer's `powerW`. */
  powerW: z.number().int().nonnegative().nullable(),
  /** Relative to the data directory. Shown for printers without a photo of their own. */
  imagePath: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

export const machinePresetSchema = z.object({
  id,
  name: z.string().min(1),
  printerModelId: id,
  nozzleDiameterMm: z.number().positive(),
  /** Preset this preset was imported from, `<library>:<preset id>`; null for an older hand-made one. */
  sourcePreset: z.string().nullable(),
  /** Its `default_print_profile`, as a process preset's `sourcePreset`; null when the slicer names none. */
  defaultProcessPreset: z.string().nullable(),
  /** Archived by you, or an older version of an imported preset that prints still point at. */
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  use: presetUse,
  ...timestamps,
});

/** A slicer process preset: layer height, walls, infill, supports, speeds. */
export const processPresetSchema = z.object({
  id,
  name: z.string().min(1),
  /** The printer model it is made for; null when the preset names none we know. */
  printerModelId: id.nullable(),
  nozzleDiameterMm: z.number().positive().nullable(),
  layerHeightMm: z.number().positive().nullable(),
  /** Preset this preset was imported from, `<library>:<preset id>`; null for an older hand-made one. */
  sourcePreset: z.string().nullable(),
  /** Every machine of its `compatible_printers`, as machine presets' `sourcePreset`. */
  machinePresets: z.array(z.string()),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  use: presetUse,
  ...timestamps,
});

export const printerSchema = z.object({
  id,
  /** Short unique number the printer goes by ("2-Bambu A1"). */
  number: z.number().int().positive(),
  name: z.string().min(1),
  modelId: id,
  serial: z.string().nullable(),
  nozzleDiameterMm: z.number().positive(),
  purchasedAt: isoDate.nullable(),
  purchasePrice: money.nullable(),
  warrantyEndsAt: isoDate.nullable(),
  warrantyNotes: z.string().nullable(),
  /** One of `Preferences.printerStates`. */
  state: z.string().min(1),
  /** Typical draw while printing, used to estimate energy when a print has none. */
  powerW: z.number().int().nonnegative().nullable(),
  /** Wear: purchase price / these hours. Null = `Preferences.printerLifetimeHours`. */
  lifetimeHours: z.number().int().nonnegative().nullable(),
  /** Null = `Preferences.includeMaintenanceCost`. */
  includeMaintenanceCost: z.boolean().nullable(),
  /** Off: adds no wear or maintenance. Null = `Preferences.printerCountInCosts`. */
  countInCosts: z.boolean().nullable(),
  /** Default process preset for slicing a project's plates on this printer. */
  processPresetId: id.nullable(),
  /** Its machine preset: picked, else set on its own from model and nozzle. */
  machinePresetId: id.nullable(),
  /** Its review level for prints recorded automatically (ADR-0015); null = its source's, else the global one. */
  reviewPolicy: z.enum(REVIEW_POLICIES).nullable(),
  /** Relative to the data directory. */
  photoPath: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  ...imported,
  ...timestamps,
});

/** One printer, as its page reads it: where it comes from (ADR-0015, one printer, several sources). */
export const printerDetailSchema = printerSchema.extend({
  /** The source that brought it in, then the ones linked to it. */
  sources: z.array(z.object({ integrationId: id, adapterId: z.string() })),
  /** The source its serial comes from, read-only while there is one; null = you edit it. */
  serialFrom: id.nullable(),
});

export const printerCommentSchema = z.object({
  id,
  printerId: id,
  body: z.string().min(1),
  pinned: z.boolean(),
  status: z.enum(COMMENT_STATUSES),
  ...timestamps,
});

export const accessorySchema = z.object({
  id,
  /** Short unique number the accessory goes by ("1-AMS"). */
  number: z.number().int().positive(),
  name: z.string().min(1),
  /** Free text ("AMS", "Hotend", …). */
  type: z.string().min(1),
  serial: z.string().nullable(),
  purchasedAt: isoDate.nullable(),
  purchasePrice: money.nullable(),
  warrantyEndsAt: isoDate.nullable(),
  warrantyNotes: z.string().nullable(),
  /** One of `Preferences.printerStates`. */
  state: z.string().min(1),
  /** Typical draw while in use. */
  powerW: z.number().int().nonnegative().nullable(),
  /** Cost settings like the printer's; null = the `accessory*` preference. */
  lifetimeHours: z.number().int().nonnegative().nullable(),
  includeMaintenanceCost: z.boolean().nullable(),
  /** Adds its wear and maintenance to prints of the printer it was on. */
  countInCosts: z.boolean().nullable(),
  /** Relative to the data directory. */
  photoPath: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  /** Its open install (printer it is on now), else null. Not columns. */
  printerId: id.nullable(),
  installId: id.nullable(),
  installedAt: isoDate.nullable(),
  /** Usage: prints of the printers it was on, inside its install periods. Not columns. */
  runtimeSec: seconds,
  prints: z.number().int().nonnegative(),
  ...timestamps,
});

export const accessoryCommentSchema = printerCommentSchema
  .omit({ printerId: true })
  .extend({ accessoryId: id });

/** One period of an accessory on a printer, `[installedAt, removedAt)`; removedAt null = on it now. */
export const accessoryInstallSchema = z.object({
  id,
  accessoryId: id,
  printerId: id,
  installedAt: isoDate,
  removedAt: isoDate.nullable(),
  /** "2-Bambu A1", for the history list. Not a column. */
  printerLabel: z.string(),
  ...timestamps,
});

export const maintenanceTypeSchema = z.object({
  id,
  name: z.string().min(1),
  description: z.string().nullable(),
  /** Link to the documentation / how-to for this task. */
  docUrl: z.url().nullable(),
  intervalSec: seconds.positive().nullable(),
  intervalPrints: z.number().int().positive().nullable(),
  intervalDays: z.number().int().positive().nullable(),
  /** Alert settings; null = the default (Settings' lead days, both alerts on). */
  warnLeadDays: z.number().int().nonnegative().nullable(),
  warnLeadHours: z.number().int().nonnegative().nullable(),
  warnLeadPrints: z.number().int().nonnegative().nullable(),
  warnEnabled: z.boolean().nullable(),
  errorEnabled: z.boolean().nullable(),
  /** Printers or accessories, never both. */
  target: z.enum(MAINTENANCE_TARGETS),
  /** Models and/or specific printers it applies to (union); both empty = every printer. */
  appliesToModelIds: z.array(id),
  appliesToPrinterIds: z.array(id),
  /** Same for accessories: their (free-text) types and/or specific ones. */
  appliesToAccessoryTypes: z.array(z.string().min(1)),
  appliesToAccessoryIds: z.array(id),
  archivedAt: isoDate.nullable(),
  ...timestamps,
});

export const maintenanceTaskSchema = z.object({
  id,
  /** Exactly one of them, the type's target. */
  printerId: id.nullable(),
  accessoryId: id.nullable(),
  typeId: id,
  doneAt: isoDate,
  printerRuntimeSecAt: seconds,
  printerPrintsAt: z.number().int().nonnegative(),
  notes: z.string().nullable(),
  cost: money.nullable(),
  /** The user who logged it; null for older and imported records. */
  doneBy: id.nullable(),
  /** That user's display name, filled by the list. */
  doneByName: z.string().nullable().optional(),
  /** The task's name, filled by the list. */
  typeName: z.string().optional(),
  ...timestamps,
});

export const filamentBrandSchema = z.object({
  id,
  name: z.string().min(1),
  url: z.url().nullable(),
  /** Relative to the data directory. */
  logoPath: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

export const filamentMaterialSchema = z.object({
  id,
  name: z.string().min(1),
  /** Pre-fill a new preset of this material. */
  nozzleTempC: z.number().int().positive().nullable(),
  bedTempC: z.number().int().nonnegative().nullable(),
  densityGcm3: z.number().positive().nullable(),
  /** What a spool without a price paid costs per kg. */
  pricePerKg: money.nullable(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

/** A product line of a brand, "PLA Matte" (ADR-0029); no brand = a generic one. */
export const filamentNameSchema = z.object({
  id,
  brandId: id.nullable(),
  materialId: id,
  /** Names of the brand (empty = none) and material above, and its color count. Read only. */
  brand: z.string(),
  material: z.string().min(1),
  name: z.string().trim().min(1),
  colors: z.number().int().nonnegative(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

/** One color of a filament name, "Plum" (ADR-0029): what a spool is made from. */
export const filamentColorSchema = z.object({
  id,
  nameId: id,
  /** The name's brand and material, and its name, filled by the list. Read only. */
  brandId: id.nullable(),
  brand: z.string(),
  materialId: id,
  material: z.string().min(1),
  name: z.string().min(1),
  colorName: z.string().trim().min(1),
  colorHex: hexColor,
  /** How many codes it has. Read only. */
  codes: z.number().int().nonnegative(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  ...timestamps,
});

/** A code on a color's box: a barcode (14 digits), the maker's filament code, or other text. */
export const filamentCodeSchema = z.object({
  id,
  colorId: id,
  kind: z.enum(FILAMENT_CODE_KINDS),
  code: z.string().min(1),
  /** The box's weight; null = not known. */
  grams: grams.nullable(),
  /** The box holds a refill (no spool). */
  refill: z.boolean(),
  /** When the user suggested this code to the filament database; null = never. */
  suggestedAt: isoDate.nullable(),
  ...timestamps,
});

export const filamentPresetSchema = z.object({
  id,
  brandId: id.nullable(),
  materialId: id,
  /** Names of the brand and material above (empty brand = none), for labels, sort and filters. */
  brand: z.string(),
  material: z.string().min(1),
  name: z.string(),
  diameterMm: z.number().positive(),
  densityGcm3: z.number().positive(),
  nozzleTempC: z.number().int().positive().nullable(),
  bedTempC: z.number().int().nonnegative().nullable(),
  /** Preset this preset was imported from, `<library>:<preset id>`; null for an older hand-made one. */
  sourcePreset: z.string().nullable(),
  /**
   * The slicer's id of the filament (Bambu's `filament_id`, e.g. `GFA00`), read from the preset's
   * file (or the parent it inherits from) at import: what a printer reports for a slot set to this
   * preset (6.5.0 Step 12f). Null = not known.
   */
  presetCode: z.string().nullable(),
  archivedAt: isoDate.nullable(),
  source: catalogSource,
  use: presetUse,
  ...timestamps,
});

export const spoolSchema = z.object({
  id,
  /** Null when the brand is unknown or generic. */
  brandId: id.nullable(),
  materialId: id,
  /** Names of the brand and material above (empty brand = none), for labels. Read only. */
  brand: z.string(),
  material: z.string().min(1),
  /** "PLA Basic"; null = the material alone. */
  name: z.string().trim().min(1).nullable(),
  /** Short unique number the spool goes by ("12-Bambu Lab PLA Matte Scarlet Red"). */
  number: z.number().int().positive(),
  colorHex: hexColor,
  /** e.g. "Scarlet Red"; the display name falls back to the hex without it. */
  colorName: z.string().trim().min(1).nullable(),
  /** Null = not known yet (a synced spool you weigh later): nothing is booked from it. */
  initialGrams: grams.nullable(),
  remainingGrams: grams.nullable(),
  /** Weight of the empty spool, to turn a scale reading into filament left. */
  emptyWeightGrams: grams.nullable(),
  status: z.enum(SPOOL_STATUSES),
  pricePaid: money.nullable(),
  purchasedAt: isoDate.nullable(),
  openedAt: isoDate.nullable(),
  location: z.string().nullable(),
  /**
   * The spool libraries it is in (Bambu Cloud, Spoolman), one link each, oldest first; none for a
   * spool entered by hand. `linkedAt` is null for a link made before 6.0.0. Read only.
   */
  sources: z.array(z.object({ library: z.string().min(1), linkedAt: isoDate.nullable() })),
  /** Low-weight alert; null = the default (`lowSpoolGrams`, on). */
  lowGrams: grams.nullable(),
  lowAlert: z.boolean().nullable(),
  /** The printer slot it sits in (`PUT /printers/:id/slots`): new prints there charge it. Read only. */
  loadedPrinterId: id.nullable(),
  loadedSlot: z.number().int().nonnegative().nullable(),
  loadedAt: isoDate.nullable(),
  /** Who loaded it: you, or the printer's reading of the slot (Step 19b). Null when not loaded. */
  loadedBy: z.enum(SPOOL_LOADERS).nullable(),
  /** The tag a printer read on it, learned when a slot with it was charged to it. Read only. */
  rfid: z.string().nullable(),
  /** The filament preset you print it with; null = the slice setup's automatic match. */
  presetId: id.nullable(),
  /** The Catalog color it was made from (ADR-0029); it keeps its own values. */
  colorId: id.nullable(),
  archivedAt: isoDate.nullable(),
  ...timestamps,
});

/** Immutable ledger: every change of `Spool.remainingGrams` is one row. */
export const spoolWeightEntrySchema = z.object({
  id,
  spoolId: id,
  kind: z.enum(WEIGHT_ENTRY_KINDS),
  /** Signed change in grams; the first entry of a spool is +initial remaining. */
  deltaGrams: z.number(),
  remainingAfter: grams,
  note: z.string().nullable(),
  createdAt: isoDate,
});

/** A hand correction of a printer's or accessory's usage: the difference from its total then. */
export const usageCorrectionSchema = z.object({
  id,
  deltaSec: z.number().int(),
  deltaPrints: z.number().int(),
  note: z.string().nullable(),
  createdAt: isoDate,
});

// Refinements mirror the CHECK constraints on `prints`.
export const printSchema = z
  .object({
    id,
    /** Short unique number the print goes by ("42-Benchy"). */
    number: z.number().int().positive(),
    printerId: id,
    projectId: id.nullable(),
    /** The order it was printed for; its project is one of the order's. */
    orderId: id.nullable(),
    machinePresetId: id.nullable(),
    title: z.string().min(1),
    plate: z.number().int().positive().nullable(),
    startedAt: isoDate,
    durationSec: seconds.nullable(),
    /** Worked out from the grams (see `estimateDurationSec`); a real duration clears it. */
    durationEstimated: z.boolean(),
    outcome: z.enum(PRINT_OUTCOMES),
    failureReason: z.string().min(1).nullable(),
    notes: z.string().nullable(),
    energyWh: z.number().nonnegative().nullable(),
    energySource: z.enum(ENERGY_SOURCES).nullable(),
    costSnapshot: z.json().nullable(),
    /** Imported prints: the design page (e.g. MakerWorld), when the vendor gives it. */
    sourceUrl: z.string().nullable(),
    archivedAt: isoDate.nullable(),
    ...imported,
    ...timestamps,
  })
  .refine((p) => p.outcome !== "success" || p.failureReason === null, {
    path: ["failureReason"],
    error: "failure_reason_not_allowed",
  })
  .refine((p) => (p.energyWh === null) === (p.energySource === null), {
    path: ["energySource"],
    error: "energy_source_mismatch",
  });

export const printFilamentUsageSchema = z.object({
  id,
  printId: id,
  spoolId: id.nullable(),
  /** Null: no source said ("grams unknown"); such a slot waits in the review, never charged. */
  grams: grams.nullable(),
  slot: z.number().int().nonnegative().nullable(),
  /** What an import reported for this slot; used to match a spool, and prices it without one. */
  material: z.string().nullable(),
  colorHex: hexColor.nullable(),
  /** The user chose not to track this filament (review queue). */
  dismissed: z.boolean(),
  /** Where the grams came from; null = typed by hand or imported from a file. */
  gramsSource: z.enum(GRAMS_SOURCES).nullable(),
  /** Not measured: a total scaled by how far a stopped print got. */
  gramsEstimated: z.boolean(),
  /** While it waits: the spool the match suggests. Nothing is charged until a person accepts it. */
  suggestedSpoolId: id.nullable(),
});

/** Where a tag can be used (6.9.0 Step 5g): at least one type, none twice. */
export const tagEntityTypesSchema = z
  .array(z.enum(TAGGABLE_TYPES))
  .min(1)
  .refine((v) => new Set(v).size === v.length, { message: "A type is listed twice" });
export const tagSchema = z.object({
  id,
  name: z.string().min(1),
  color: hexColor,
  entityTypes: tagEntityTypesSchema,
  ...timestamps,
});
export const taggingSchema = z.object({
  tagId: id,
  entityType: z.enum(TAGGABLE_TYPES),
  entityId: id,
});

export const alertSchema = z.object({
  id,
  kind: z.enum(ALERT_KINDS),
  severity: z.enum(ALERT_SEVERITIES),
  module: z.enum(ALERT_MODULES),
  /** What raised it: `spool:<id>`, `maintenance:<target>:<type>`, `printer:<id>`, `sync:<integration>:<type>`. */
  task: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  createdAt: isoDate,
  /** Names and numbers for display, captured when the alert was raised. */
  context: z.record(z.string(), z.union([z.string(), z.number()])),
  readAt: isoDate.nullable(),
  snoozedUntil: isoDate.nullable(),
  dismissedAt: isoDate.nullable(),
  resolvedAt: isoDate.nullable(),
  /** The last status change (read, snooze, dismiss, resolve); null = never touched. */
  updatedAt: isoDate.nullable(),
  /** There is a detail (`GET /api/alerts/:id`); the list leaves it out. */
  hasDetail: z.boolean(),
});

export type Integration = z.infer<typeof integrationSchema>;
export type Brand = z.infer<typeof brandSchema>;
export type PrinterModel = z.infer<typeof printerModelSchema>;
export type MachinePreset = z.infer<typeof machinePresetSchema>;
export type ProcessPreset = z.infer<typeof processPresetSchema>;
export type Printer = z.infer<typeof printerSchema>;
export type PrinterDetail = z.infer<typeof printerDetailSchema>;
export type PrinterComment = z.infer<typeof printerCommentSchema>;
export type Accessory = z.infer<typeof accessorySchema>;
export type AccessoryComment = z.infer<typeof accessoryCommentSchema>;
export type AccessoryInstall = z.infer<typeof accessoryInstallSchema>;
export type MaintenanceType = z.infer<typeof maintenanceTypeSchema>;
export type MaintenanceTask = z.infer<typeof maintenanceTaskSchema>;
export type FilamentBrand = z.infer<typeof filamentBrandSchema>;
export type FilamentMaterial = z.infer<typeof filamentMaterialSchema>;
export type FilamentName = z.infer<typeof filamentNameSchema>;
export type FilamentColor = z.infer<typeof filamentColorSchema>;
export type FilamentCode = z.infer<typeof filamentCodeSchema>;
export type FilamentPreset = z.infer<typeof filamentPresetSchema>;
export type Spool = z.infer<typeof spoolSchema>;
export type SpoolWeightEntry = z.infer<typeof spoolWeightEntrySchema>;
export type UsageCorrection = z.infer<typeof usageCorrectionSchema>;
export type Print = z.infer<typeof printSchema>;
export type PrintFilamentUsage = z.infer<typeof printFilamentUsageSchema>;
export type Tag = z.infer<typeof tagSchema>;
export type Tagging = z.infer<typeof taggingSchema>;
export type Alert = z.infer<typeof alertSchema>;

export const clientSchema = z.object({
  id,
  name: z.string().min(1),
  mobile: z.string().min(1),
  /** VAT, mobile and email are unique when filled (email ignoring case). */
  vat: z.string().nullable(),
  email: z.string().nullable(),
  addressLine1: z.string().nullable(),
  addressLine2: z.string().nullable(),
  postalCode: z.string().nullable(),
  city: z.string().nullable(),
  country: z.string().nullable(),
  notes: z.string().nullable(),
  /** The default discount a quote takes when this client is picked (6.4.0 Step 21c). */
  discounts: discountsSchema.nullable(),
  archivedAt: isoDate.nullable(),
  ...timestamps,
});
