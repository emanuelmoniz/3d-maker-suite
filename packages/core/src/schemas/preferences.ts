import { z } from "zod";
import { REVIEW_POLICIES, UPDATE_CHANNELS } from "./enums.ts";
import { DEVICE_SYNC_MODES } from "./hub.ts";
import { LOG_DETAILS, LOG_LEVELS, LOG_MODULES } from "./logs.ts";

export const LANGUAGES = ["en"] as const;
export const UNIT_SYSTEMS = ["metric", "imperial"] as const;
export const THEME_MODES = ["light", "dark", "system"] as const;
export const ACCENT_COLORS = ["teal", "blue", "violet", "rose", "amber"] as const;
export const DATE_FORMATS = [
  "YYYY/MM/DD",
  "YYYY-MM-DD",
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "DD.MM.YYYY",
] as const;
export const TIME_FORMATS = ["24h", "12h"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];
export type TimeFormat = (typeof TIME_FORMATS)[number];

/** One widget on the Home dashboard. `type` names a registered web widget; `settings` is its own schema. */
export const dashboardWidgetSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  settings: z.record(z.string(), z.json()),
});

/** Upper bound of `deviceFolderMaxMb`; also the device folder route's body limit. */
export const DEVICE_FOLDER_MAX_MB_LIMIT = 128;

/** A name from `ACCENT_COLORS`, or the person's own color as `#rrggbb`. */
export const accentSchema = z.union([z.enum(ACCENT_COLORS), z.string().regex(/^#[0-9a-f]{6}$/i)]);

/** A tax a quote can charge (ADR-0025). `id` is stable, so a quote can point to it. */
export const taxSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  percent: z.number().min(0).max(100),
});

const shape = {
  language: z.enum(LANGUAGES),
  units: z.enum(UNIT_SYSTEMS),
  defaultPrinterId: z.string().nullable(),
  dateFormat: z.enum(DATE_FORMATS),
  timeFormat: z.enum(TIME_FORMATS),
  themeMode: z.enum(THEME_MODES),
  accent: accentSchema,
  /** Custom app name shown in the sidebar and tab title. Empty = the default (`common:appName`). */
  appName: z.string().trim().max(60),
  /** Show the app name next to the logo in the sidebar. Off with no uploaded logo shows the horizontal logo. */
  brandShowName: z.boolean(),
  /** Company details for quote documents and emails (ADR-0025). Empty = not shown. */
  companyName: z.string().trim().max(120),
  companyAddressLine1: z.string().trim().max(200),
  companyAddressLine2: z.string().trim().max(200),
  companyPostalCode: z.string().trim().max(20),
  companyCity: z.string().trim().max(100),
  companyCountry: z.string().trim().max(100),
  companyEmail: z.string().trim().max(254),
  companyPhone: z.string().trim().max(60),
  companyWebsite: z.string().trim().max(200),
  companyVat: z.string().trim().max(40),
  /** Used only with accounts on; null = the shared `accent` (6.7.0 Step 3). */
  companyAccent: accentSchema.nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  energyCostPerKwh: z.number().nonnegative(),
  /** Printer wear: purchase price / these hours. 0 leaves wear out of the cost. Per-printer override. */
  printerLifetimeHours: z.number().nonnegative(),
  /** Pace for estimating a duration when no print of yours has both grams and a duration. */
  gramsPerHour: z.number().positive(),
  /** Review level of prints recorded automatically (ADR-0015); a source or a printer can set its own. */
  printReview: z.enum(REVIEW_POLICIES),
  /** Spread past maintenance spend over printer runtime and add it to the cost. Per-printer override. */
  includeMaintenanceCost: z.boolean(),
  /** Off: printers add no wear or maintenance (their accessories still can). Per-printer override. */
  printerCountInCosts: z.boolean(),
  /** Same three for accessories, which add to the prints made while they were on a printer. */
  accessoryLifetimeHours: z.number().nonnegative(),
  accessoryIncludeMaintenanceCost: z.boolean(),
  accessoryCountInCosts: z.boolean(),
  /** Pricing calculator defaults. Money in major units, like energyCostPerKwh. */
  laborRatePerHour: z.number().nonnegative(),
  /** Where a new quote's project labor rate starts (6.7.0 Step 32); `laborRatePerHour` starts the rate per print. */
  projectLaborRatePerHour: z.number().nonnegative(),
  failureMarginPct: z.number().nonnegative(),
  markupPct: z.number().nonnegative(),
  /** Off only hides the Accounting module (quotes, orders, clients) in the UI; the API stays. */
  accountingEnabled: z.boolean(),
  /** The "Use taxes" switch; the list is kept while it is off. */
  taxesEnabled: z.boolean(),
  taxes: z
    .array(taxSchema)
    .max(50)
    .refine((list) => new Set(list.map((x) => x.id)).size === list.length, "Tax ids repeat"),
  /** "Include tax in price", per target: what a new quote starts with (6.4.0 Step 21). */
  taxProductionIncluded: z.boolean(),
  taxLabourIncluded: z.boolean(),
  /** The same for the lines added by hand as Other (6.5.0 Step 12b). */
  taxOtherIncluded: z.boolean(),
  /** How long a quote holds (ADR-0025): a new quote's Valid until is today plus these days. */
  quoteValidityDays: z.number().int().min(1).max(3650),
  // The email and document templates were preferences until 6.5.0 Step 2; now their own tables.
  /** Files a scan lists per project folder at most; the rest can't be picked or shown. */
  projectScanMaxFiles: z.number().int().min(100).max(100_000),
  /** What one device folder's scan may send the hub (docs, cover, plate previews, gallery picks). */
  deviceFolderMaxMb: z.number().int().min(1).max(DEVICE_FOLDER_MAX_MB_LIMIT),
  /** Model files bigger than this show the plate thumbnail instead of the 3D viewer. */
  viewerMaxMb: z.number().positive(),
  /** Largest file one upload into a project folder may be. */
  projectUploadMaxMb: z.number().positive(),
  /** Integration whose slicer "Open in slicer" uses first. Missing / null = the first one. */
  defaultSlicerId: z.string().nullable(),
  lowSpoolGrams: z.number().nonnegative(),
  maintenanceLeadDays: z.number().int().nonnegative(),
  /** Default warning leads in print hours / prints before due; 0 = none. */
  maintenanceLeadHours: z.number().int().nonnegative(),
  maintenanceLeadPrints: z.number().int().nonnegative(),
  printerStates: z.array(z.string().min(1)).min(1),
  failureReasons: z.array(z.string().min(1)),
  /** An order's statuses, in order; a new order starts at the first. */
  orderStatuses: z.array(z.string().min(1)).min(1),
  dashboardLayout: z.array(dashboardWidgetSchema),
  /** Off only hides tags in the UI: data, API, backups and exports stay. */
  tagsEnabled: z.boolean(),
  /** The AI connections (ADR-0031): off hides every AI button; the connections stay. */
  aiEnabled: z.boolean(),
  /** Publishing (ADR-0032): off only hides its pages in the UI; the listings and the API stay. */
  publishingEnabled: z.boolean(),
  /**
   * Off: the no-users mode (host guard, `APP_PASSWORD`); users and roles stay. Turning it back on
   * ends every session, so the next request signs in.
   */
  accountsEnabled: z.boolean(),
  /** Hub features (ADR-0014): devices, device roots and sync. Needs user accounts. */
  hubEnabled: z.boolean(),
  /** A device that deletes more files than this from one hub root at once pauses and asks. */
  hubDeleteGuard: z.number().int().min(1).max(10_000),
  /** An accepted upload keeps the file's previous content, the newest `hubVersionsKeep` of them. */
  hubVersions: z.boolean(),
  hubVersionsKeep: z.number().int().min(1).max(100),
  /** The sync mode a newly paired device starts with. */
  hubDefaultSyncMode: z.enum(DEVICE_SYNC_MODES),
  /** Daily automatic backup, keeping this many of the newest automatic ones. */
  backupAuto: z.boolean(),
  backupKeep: z.number().int().min(1).max(100),
  /** Off: nothing is written to the `logs` table and the Logs page leaves the menu. */
  logActive: z.boolean(),
  logLevels: z.array(z.enum(LOG_LEVELS)),
  logDetail: z.enum(LOG_DETAILS),
  logModules: z.array(z.enum(LOG_MODULES)),
  /** Pruned hourly: older lines first, then the oldest beyond the max. */
  logRetentionDays: z.number().int().min(1).max(365),
  logMaxEntries: z.number().int().min(100).max(1_000_000),
  /** On: entries older than `logRetentionDays` and beyond `logMaxEntries` are removed every hour, and no size alert is raised. Off: nothing is removed, and `logSizeWarningMb` raises the size alert (Step 46g). */
  logRotation: z.boolean(),
  /** With rotation off: an alert at every N MB of logs; null = no warning. */
  logSizeWarningMb: z.number().int().min(1).max(100_000).nullable(),
  /** stable: releases from `main`; dev: pre-releases from `dev` too (ADR-0009). */
  updateChannel: z.enum(UPDATE_CHANNELS),
};

/** User preferences. Each key is one row in `settings`; missing rows fall back to these defaults. */
export const preferencesSchema = z.object(shape);

const widget = (type: string, settings: Record<string, string | number> = {}) => ({
  id: type + JSON.stringify(settings),
  type,
  settings,
});

export const PREFERENCE_DEFAULTS: z.infer<typeof preferencesSchema> = {
  language: "en",
  units: "metric",
  defaultPrinterId: null,
  dateFormat: "YYYY/MM/DD",
  timeFormat: "24h",
  themeMode: "system",
  accent: "teal",
  appName: "",
  brandShowName: true,
  companyName: "",
  companyAddressLine1: "",
  companyAddressLine2: "",
  companyPostalCode: "",
  companyCity: "",
  companyCountry: "",
  companyEmail: "",
  companyPhone: "",
  companyWebsite: "",
  companyVat: "",
  companyAccent: null,
  currency: "EUR",
  energyCostPerKwh: 0.25,
  printerLifetimeHours: 0,
  gramsPerHour: 15,
  printReview: "unmatched",
  includeMaintenanceCost: false,
  printerCountInCosts: true,
  accessoryLifetimeHours: 0,
  accessoryIncludeMaintenanceCost: false,
  accessoryCountInCosts: true,
  laborRatePerHour: 10,
  projectLaborRatePerHour: 35,
  failureMarginPct: 5,
  markupPct: 20,
  accountingEnabled: true,
  taxesEnabled: false,
  taxes: [],
  taxProductionIncluded: false,
  taxLabourIncluded: false,
  taxOtherIncluded: false,
  quoteValidityDays: 30,
  projectScanMaxFiles: 1000,
  deviceFolderMaxMb: 32,
  viewerMaxMb: 30,
  projectUploadMaxMb: 1024,
  defaultSlicerId: null,
  lowSpoolGrams: 100,
  maintenanceLeadDays: 7,
  maintenanceLeadHours: 0,
  maintenanceLeadPrints: 0,
  printerStates: ["working", "maintenance", "inop", "retired"],
  orderStatuses: ["accepted", "in_progress", "done", "canceled"],
  failureReasons: [
    "Spaghetti",
    "Bed adhesion",
    "Warping",
    "Layer shift",
    "Clog",
    "Filament runout",
    "Power loss",
    "Other",
  ],
  tagsEnabled: true,
  aiEnabled: false,
  publishingEnabled: false,
  accountsEnabled: true,
  hubEnabled: false,
  hubDeleteGuard: 20,
  hubVersions: false,
  hubVersionsKeep: 5,
  hubDefaultSyncMode: "selected",
  backupAuto: true,
  backupKeep: 7,
  logActive: false,
  logLevels: ["error"],
  logDetail: "minimum",
  logModules: [...LOG_MODULES],
  logRetentionDays: 14,
  logMaxEntries: 10_000,
  logRotation: true,
  logSizeWarningMb: 100,
  updateChannel: "stable",
  dashboardLayout: [
    widget("printerStatus"),
    widget("statCard", { metric: "prints" }),
    widget("statCard", { metric: "successRate" }),
    widget("statCard", { metric: "cost" }),
    widget("statCard", { metric: "hours" }),
    widget("seriesChart", { metric: "prints" }),
    widget("printerStates"),
    widget("maintenanceDue"),
    widget("lowSpools"),
    widget("recentPrints"),
  ],
};

type PreferenceKey = keyof z.infer<typeof preferencesSchema>;

/** ADR-0012: display keys every user (viewer too) sets for themselves, over the global value. */
export const USER_PREFERENCE_KEYS = [
  "language",
  "units",
  "dateFormat",
  "timeFormat",
  "themeMode",
  "accent",
  "dashboardLayout",
] as const satisfies readonly PreferenceKey[];

export const preferencesPatchSchema = preferencesSchema.partial().strict();

export const preferencesResponseSchema = z.object({
  values: preferencesSchema,
  /** Read-only info, shown on the settings page. */
  dataDir: z.string(),
  /** Read-only: the `#rrggbb` emails and documents use (6.7.0 Step 3). */
  defaultAccent: z.string(),
});

export type Tax = z.infer<typeof taxSchema>;
export type DashboardWidget = z.infer<typeof dashboardWidgetSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;
