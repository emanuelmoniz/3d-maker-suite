import {
  ALERT_KINDS,
  type AlertDetail,
  type AlertKind,
  type AlertModule,
  type AlertSeverity,
  effectiveAlertKinds,
  type MaintenanceDueItem,
  type Notification,
  type Preferences,
  SLICER_FILE_TYPES,
  type SyncLogEntry,
  type SyncType,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import {
  and,
  countDistinct,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { accessoryInPlace } from "../integrations/accessoryModules.ts";
import type { EmptySlots } from "../integrations/autoLoad.ts";
import { raisesSeverity } from "../integrations/capabilities.ts";
import type { Silent } from "../integrations/printerStatus.ts";
import { accountsOn, alertVisible } from "../lib/auth.ts";
import { spoolName } from "../lib/catalog.ts";
import { NORMAL } from "../lib/logSink.ts";
import { dueItems } from "../lib/maintenance.ts";
import { accessoryTitle, printerTitle } from "../lib/numbers.ts";
import { readPreferences } from "../lib/preferences.ts";
import { isEnabled, sessionUser } from "../lib/session.ts";
import { own } from "../routes/alerts.ts";
import { STARTED_AT } from "../routes/health.ts";
import { VERSION } from "../updates/updates.ts";
import { channels, destinationsOf, mailOf, readChannel, sendVia } from "./channels.ts";

const {
  accessories,
  accessoryInstalls,
  alerts,
  alertStates,
  devices,
  integrations,
  maintenanceTypes,
  spools,
  printers,
  printFilamentUsages,
  roles,
  slicerPresets,
  syncPolicies,
  syncRuns,
  users,
} = schema;
const DAY_MS = 86_400_000;
// ponytail: fixed lead time, make it a preference if anyone asks.
const WARRANTY_LEAD_DAYS = 30;
/** How long a connector on another version has to update itself before it alerts. */
export const CONNECTOR_UPDATE_GRACE_MS = 15 * 60_000;

/**
 * Events, not conditions: raised once by whoever saw them happen (the syncer), keyed by the event
 * (a sync run), so the open-row index never merges two. Evaluate only notifies them and re-arms
 * their snooze; they stay until dismissed.
 * ponytail: dismissed ones are never pruned; delete old dismissed rows if the table grows.
 */
const ONE_SHOT = new Set<AlertKind>([
  "sync_success",
  "sync_error",
  // Raised by auto slicing, keyed by the file's new bytes.
  "slice_setup_changed",
  "slice_failed",
  // Raised by the update check, one per release; resolved by it (updates/updates.ts).
  "update_available",
  // The same for an installed slicer (integrations/managedSlicer.ts).
  "slicer_update",
  // Raised by the reinstall at start, keyed by slicer and version; an install resolves it (6.3.0 Step 8b).
  "slicer_reinstall_failed",
  // Raised by an upload that lost to a newer version, keyed by its conflict copy (projects/hubFiles.ts).
  "hub_conflict",
  // Raised by the preset library, keyed by the preset's content (integrations/presetLibrary.ts).
  "preset_conflict",
  "preset_skipped",
  // Raised by the printer status runner once per tracked print, keyed by the print (integrations/printerStatus.ts).
  "print_finished",
  "print_failed",
  "print_cancelled",
  "print_unknown",
  // Raised by the printer status runner once per serial (integrations/accessoryModules.ts); it
  // resolves here once that accessory is on that printer.
  "accessory_found",
]);

/**
 * Overdue is an error; before that, a warning once a lead is reached: the type's own, else the
 * default from Settings per unit (a type with none of its own also warns when "upcoming"). Each can be off:
 * an overdue item with its error off stays a warning, and none at all if that is off too.
 */
function maintenanceSeverity(
  d: MaintenanceDueItem,
  t: typeof maintenanceTypes.$inferSelect | undefined,
  prefs: {
    maintenanceLeadDays: number;
    maintenanceLeadHours: number;
    maintenanceLeadPrints: number;
  },
): AlertSeverity | null {
  const warn = t?.warnEnabled !== false;
  if (d.progress >= 1) return t?.errorEnabled !== false ? "error" : warn ? "warning" : null;
  if (!warn) return null;
  const set = t && [t.warnLeadDays, t.warnLeadHours, t.warnLeadPrints].some((v) => v != null);
  // Per unit: the type's lead, else the Settings default (hours and prints: 0 = none).
  const days = t?.warnLeadDays ?? prefs.maintenanceLeadDays;
  const hours = t?.warnLeadHours ?? prefs.maintenanceLeadHours;
  const prints = t?.warnLeadPrints ?? prefs.maintenanceLeadPrints;
  const hit =
    (!set && d.status !== "ok") ||
    (d.remainingDays !== null && d.remainingDays <= days) ||
    (hours > 0 && d.remainingSec !== null && d.remainingSec <= hours * 3600) ||
    (prints > 0 && d.remainingPrints !== null && d.remainingPrints <= prints);
  return hit ? "warning" : null;
}

type Ctx = Record<string, string | number>;
/** An alert as its source raises it (ADR-0008). */
export type Raised = {
  kind: AlertKind;
  severity: AlertSeverity;
  module: AlertModule;
  /** Stable key of what raised it: `spool:<id>`, `sync:<integration>:<type>`... */
  task: string;
  entityType: string;
  entityId: string;
  context: Ctx;
  /** Unset = keep what the open alert has. */
  detail?: AlertDetail;
};
type Found = Map<string, Raised>;

/** Events (a sync run's result) are raised here once; conditions come from `evaluateAlerts`. */
export const raise = (db: Db, a: Raised) => db.insert(alerts).values(a).onConflictDoNothing().run();

/** Everything that is wrong right now, keyed like the alerts table's open-row unique index. */
function conditions(
  db: Db,
  now: Date,
  offline: Silent[],
  emptySlots: EmptySlots[],
  logBytes: number,
): Found {
  const prefs = readPreferences(db);
  const found: Found = new Map();
  const add = (a: Raised) => found.set(`${a.kind}|${a.entityType}|${a.entityId}`, a);

  for (const s of db
    .select({
      id: spools.id,
      grams: spools.remainingGrams,
      lowGrams: spools.lowGrams,
      lowAlert: spools.lowAlert,
      pricePaid: spools.pricePaid,
      openedAt: spools.openedAt,
      status: spools.status,
      name: spoolName,
    })
    .from(spools)
    .where(and(isNull(spools.archivedAt), ne(spools.status, "empty")))
    .all()) {
    const spool = { severity: "warning", module: "filament", task: `spool:${s.id}` } as const;
    const of = { entityType: "spool", entityId: s.id };
    // A spool whose weight isn't known can't be low.
    if (s.grams != null && s.lowAlert !== false && s.grams <= (s.lowGrams ?? prefs.lowSpoolGrams))
      add({
        kind: "spool_low",
        ...spool,
        ...of,
        context: { name: s.name, grams: Math.round(s.grams) },
      });
    // Always checked; who sees them is the subscription, off unless a role opts in (ADR-0016).
    if (s.pricePaid == null)
      add({ kind: "spool_no_price", ...spool, ...of, context: { name: s.name } });
    // A sealed spool has no open date to give.
    if (s.status === "in_use" && !s.openedAt)
      add({ kind: "spool_no_open_date", ...spool, ...of, context: { name: s.name } });
  }

  const types = new Map(
    db
      .select()
      .from(maintenanceTypes)
      .all()
      .map((t) => [t.id, t]),
  );
  for (const d of dueItems(db)) {
    const severity = maintenanceSeverity(d, types.get(d.typeId), prefs);
    if (severity) {
      // Printer or accessory (uuids never clash); `printer` is the target's name for either.
      const key = `${d.targetId}:${d.typeId}`;
      add({
        kind: "maintenance_due",
        // Overdue is an error; the open alert turns into one in place, without a new notification.
        severity,
        module: "maintenance",
        task: `maintenance:${key}`,
        entityType: "maintenance",
        entityId: key,
        context: { printer: d.targetName, task: d.typeName },
      });
    }
  }

  const limit = now.getTime() + WARRANTY_LEAD_DAYS * DAY_MS;
  for (const p of db.select().from(printers).where(isNull(printers.archivedAt)).all()) {
    const ends = p.warrantyEndsAt ? Date.parse(p.warrantyEndsAt) : Number.NaN;
    if (ends >= now.getTime() && ends <= limit)
      add({
        kind: "warranty_ending",
        severity: "warning",
        module: "printers",
        task: `printer:${p.id}`,
        entityType: "printer",
        entityId: p.id,
        context: { name: printerTitle(p), days: Math.ceil((ends - now.getTime()) / DAY_MS) },
      });
  }

  // Accessories: the same rule; the alert names the printer the accessory is on now, if any.
  for (const a of db.select().from(accessories).where(isNull(accessories.archivedAt)).all()) {
    const ends = a.warrantyEndsAt ? Date.parse(a.warrantyEndsAt) : Number.NaN;
    if (!(ends >= now.getTime() && ends <= limit)) continue;
    const on = db
      .select({ number: printers.number, name: printers.name })
      .from(accessoryInstalls)
      .innerJoin(printers, eq(printers.id, accessoryInstalls.printerId))
      .where(and(eq(accessoryInstalls.accessoryId, a.id), isNull(accessoryInstalls.removedAt)))
      .get();
    add({
      kind: "warranty_ending",
      severity: "warning",
      module: "printers",
      task: `accessory:${a.id}`,
      entityType: "accessory",
      entityId: a.id,
      context: {
        name: accessoryTitle(a),
        days: Math.ceil((ends - now.getTime()) / DAY_MS),
        ...(on && { printer: printerTitle(on) }),
      },
    });
  }

  // An auto sync left rows for a person (a print no spool matches, a twin preset...), or a slicer's
  // catalog or user presets did: those are looked after whatever the type's mode, unless it's off.
  for (const p of db
    .select({ policy: syncPolicies, adapterId: integrations.adapterId })
    .from(syncPolicies)
    .innerJoin(integrations, eq(integrations.id, syncPolicies.integrationId))
    .where(
      and(
        eq(integrations.enabled, true),
        gt(syncPolicies.pending, 0),
        or(
          eq(syncPolicies.mode, "auto"),
          and(ne(syncPolicies.mode, "off"), inArray(syncPolicies.type, SLICER_FILE_TYPES)),
        ),
      ),
    )
    .all()) {
    if (!raisesSeverity(p.policy, "warning")) continue;
    const { integrationId, type, pending } = p.policy;
    const key = `${integrationId}:${type}`;
    // The rows themselves come from the latest run's log; kept as is when it has none (it failed).
    const run = db
      .select({ id: syncRuns.id, log: syncRuns.log })
      .from(syncRuns)
      // Only a sync type has rows pending.
      .where(and(eq(syncRuns.integrationId, integrationId), eq(syncRuns.type, type as SyncType)))
      .orderBy(desc(syncRuns.startedAt))
      .get();
    const left = run?.log.filter((e) => e.event === "left") ?? [];
    add({
      kind: "sync_pending",
      severity: "warning",
      module: "integrations",
      task: `sync:${key}`,
      entityType: "integration",
      entityId: key,
      // `adapterId`: the web shows the adapter's name.
      context: { integrationId, adapterId: p.adapterId, type, count: pending },
      ...(run && left.length && { detail: { runId: run.id, log: left } }),
    });
  }
  // A printer that stopped answering during a print, or whose connector went away then (ADR-0015;
  // the runner decides how long is too long).
  for (const { printerId, reason, device } of offline) {
    const p = db.select().from(printers).where(eq(printers.id, printerId)).get();
    if (!p || p.archivedAt) continue;
    add({
      kind: reason === "connector" ? "printer_unreachable" : "printer_offline",
      severity: "warning",
      module: "printers",
      task: `printer:${p.id}`,
      entityType: "printer",
      entityId: p.id,
      context: { name: printerTitle(p), ...(reason === "connector" && { device: device ?? "" }) },
    });
  }
  // Slots a printer reads with no spool loaded, for a while (6.5.0 Step 12d): one per printer.
  for (const { printerId, count: n } of emptySlots) {
    const p = db.select().from(printers).where(eq(printers.id, printerId)).get();
    if (!p || p.archivedAt) continue;
    add({
      kind: "slot_without_spool",
      severity: "warning",
      module: "printers",
      task: `printer-slots:${p.id}`,
      entityType: "printer",
      entityId: p.id,
      context: { name: printerTitle(p), count: n },
    });
  }
  // The logs passed another Size warning step with rotation off (6.8.0 Step 46g): keyed by the step
  // (a multiple of the warning), so a dismissed one doesn't hide the next. Nothing with rotation on
  // or No warning, so an open one resolves.
  const { logRotation, logSizeWarningMb: every } = prefs;
  if (!logRotation && every !== null) {
    const MB = 1024 * 1024; // the web's formatBytes base
    const step = Math.floor(logBytes / (every * MB)) * every;
    if (step >= every)
      add({
        kind: "logs_large",
        severity: "warning",
        module: "system",
        task: "logs-size",
        entityType: "logs",
        entityId: String(step),
        context: { mb: step },
      });
  }
  // Recorded prints with filament that waits for a spool (Filament to review): one alert with how
  // many prints, open until the queue is empty.
  const waiting =
    db
      .select({ n: countDistinct(printFilamentUsages.printId) })
      .from(printFilamentUsages)
      .where(and(isNull(printFilamentUsages.spoolId), eq(printFilamentUsages.dismissed, false)))
      .get()?.n ?? 0;
  if (waiting)
    add({
      kind: "filament_review",
      severity: "warning",
      module: "filament",
      task: "filament-review",
      entityType: "filament_review",
      entityId: "queue",
      context: { count: waiting },
    });
  // A connector that opened its stream to this hub (since it started on this version) and is still
  // on another version: its update failed (at once), or it can't update itself (after the grace
  // period). Other requests don't count: one still downloading the update makes them too.
  if (prefs.hubEnabled)
    for (const d of db.select().from(devices).where(ne(devices.connectorVersion, VERSION)).all()) {
      if (!d.connectorVersion || !d.lastSeenAt || d.lastSeenAt < STARTED_AT) continue;
      if (d.outdatedSince?.hubVersion !== VERSION) continue;
      const waited = now.getTime() - Date.parse(d.outdatedSince.since);
      if (!d.updateFailed && waited < CONNECTOR_UPDATE_GRACE_MS) continue;
      add({
        kind: "connector_outdated",
        severity: d.updateFailed ? "error" : "warning",
        module: "hub",
        task: `device:${d.id}`,
        entityType: "device",
        entityId: d.id,
        context: {
          name: d.name,
          version: d.connectorVersion,
          hubVersion: VERSION,
          ...(d.updateFailed && { reason: d.updateFailed.reason }),
          ...(d.updateFailed?.error && { error: d.updateFailed.error }),
        },
      });
    }
  // A device that holds local deletes back (the mass delete guard): open until it reports none.
  if (prefs.hubEnabled)
    for (const d of db.select().from(devices).all()) {
      const held = d.syncState?.held ?? [];
      if (!held.length) continue;
      add({
        kind: "hub_mass_delete",
        severity: "warning",
        module: "hub",
        task: `device:${d.id}`,
        entityType: "device",
        entityId: d.id,
        context: {
          name: d.name,
          roots: held.map((h) => h.name).join(", "),
          count: held.reduce((n, h) => n + h.files, 0),
        },
      });
    }
  // An owner's preset removals on a device, held for a person (ADR-0019): open while any is held.
  if (prefs.hubEnabled) {
    const held = new Map<string, { reason: string; count: number }>();
    for (const p of db
      .select({ by: slicerPresets.heldBy, reason: slicerPresets.heldReason })
      .from(slicerPresets)
      .where(and(eq(slicerPresets.deleted, false), isNotNull(slicerPresets.heldBy)))
      .all()) {
      if (!p.by) continue;
      const h = held.get(p.by) ?? { reason: p.reason ?? "mass", count: 0 };
      held.set(p.by, { ...h, count: h.count + 1 });
    }
    for (const d of db.select({ id: devices.id, name: devices.name }).from(devices).all()) {
      const h = held.get(d.id);
      if (!h) continue;
      add({
        kind: "preset_held",
        severity: "warning",
        module: "hub",
        task: `device:${d.id}`,
        entityType: "device",
        entityId: d.id,
        context: { name: d.name, count: h.count, reason: h.reason },
      });
    }
  }
  return found;
}

// Server-side text for outside channels; the app itself translates by kind + context.
function textOf(a: typeof alerts.$inferSelect): { title: string; body: string } {
  const c = a.context;
  switch (a.kind) {
    case "spool_low":
      return { title: "Spool running low", body: `${c.name}: ${c.grams} g left` };
    case "spool_no_price":
      return { title: "Spool has no price", body: `${c.name}: add what you paid for it` };
    case "spool_no_open_date":
      return { title: "Spool has no open date", body: `${c.name}: add the day you opened it` };
    case "maintenance_due":
      return {
        title: a.severity === "error" ? "Maintenance overdue" : "Maintenance due soon",
        body: `${c.task} on ${c.printer}`,
      };
    case "warranty_ending":
      return {
        title: "Warranty ending",
        body: `${c.name}${c.printer ? ` on ${c.printer}` : ""}: ${c.days} days left`,
      };
    case "sync_pending":
      return { title: "Sync needs review", body: `${c.count} ${c.type} waiting for review` };
    case "sync_success":
      return { title: "Sync finished", body: `${c.type}: ${c.created} new, ${c.updated} updated` };
    case "sync_error":
      return { title: "Sync failed", body: `${c.type} could not sync (${c.code})` };
    case "slice_setup_changed":
      return {
        title: "Print setup needs a look",
        body: `${c.name}: ${c.file} changed its plates or filament slots`,
      };
    case "slice_failed":
      return {
        title: "Auto slice failed",
        body: `${c.name}: plate ${c.plate} of ${c.file} could not be sliced (${c.code})`,
      };
    case "update_available":
      return { title: "Update available", body: `Version ${c.version} is out` };
    case "slicer_update":
      return { title: "Slicer update available", body: `Version ${c.version} can be installed` };
    case "slicer_reinstall_failed":
      return {
        title: "Slicer not installed again",
        body: `Version ${c.version} could not be installed again after a restore or move`,
      };
    case "connector_outdated":
      return {
        title: c.reason ? "Connector update failed" : "Connector outdated",
        body: `${c.name}: connector ${c.version}, hub ${c.hubVersion}${c.error ? ` (${c.error})` : ""}`,
      };
    case "hub_conflict":
      return {
        title: "Sync conflict",
        body: c.device
          ? `${c.file} changed on the hub and on ${c.device}; their version is ${c.copy}`
          : `${c.file} changed before ${c.user}'s upload; the upload is ${c.copy}`,
      };
    case "hub_mass_delete":
      return {
        title: "Sync paused: many files deleted",
        body: `${c.name} deleted ${c.count} files in ${c.roots}; confirm or restore them on the device`,
      };
    case "preset_conflict":
      return {
        title: "Slicer preset conflict",
        body: `${c.name} changed on the hub and on ${c.device}; their version is ${c.copy}`,
      };
    case "preset_skipped":
      return {
        title: "Slicer preset skipped",
        body: `${c.name} from ${c.from} was not stored (${c.reason})`,
      };
    case "print_finished":
      return { title: "Print finished", body: `${c.title} on ${c.printer}` };
    case "print_failed":
      return { title: "Print failed", body: `${c.title} on ${c.printer}` };
    case "print_cancelled":
      return { title: "Print cancelled", body: `${c.title} on ${c.printer}` };
    case "print_unknown":
      return {
        title: "Print ended unseen",
        body: `${c.title} on ${c.printer}: check how it ended`,
      };
    case "printer_offline":
      return { title: "Printer offline", body: `${c.name} stopped answering during a print` };
    case "printer_unreachable":
      return {
        title: "Printer unreachable",
        body: `${c.name} can't be reached during a print: its connector ${c.device} is offline`,
      };
    case "filament_review":
      return {
        title: "Filament to review",
        body: `${c.count} ${c.count === 1 ? "print has" : "prints have"} filament waiting for a spool`,
      };
    case "slot_without_spool":
      return {
        title: "Slot without a spool",
        body: `${c.count} ${c.count === 1 ? "slot" : "slots"} on ${c.name} ${c.count === 1 ? "has" : "have"} no spool loaded`,
      };
    case "logs_large":
      return { title: "Logs are large", body: `The logs take more than ${c.mb} MB` };
    case "accessory_found":
      return {
        title:
          c.case === "new"
            ? "New accessory found"
            : c.case === "moved"
              ? "Accessory moved"
              : "Accessory not installed",
        body: `${c.name} (serial ${c.serial}) on ${c.printer}${c.from ? `, installed on ${c.from}` : ""}`,
      };
    case "preset_held":
      return {
        title: "Slicer preset deletes held",
        body: `${c.name} removed ${c.count} presets (${c.reason}); delete or keep them on the Presets page`,
      };
  }
}

const cap = (s: string) => s[0]?.toUpperCase() + s.slice(1);

function lineOf(e: SyncLogEntry): string {
  const label = e.label ?? "(no name)";
  switch (e.event) {
    case "created":
      return `New: ${label}`;
    case "updated":
      return `Updated: ${label}`;
    case "invalid":
      return `Could not be read: ${label}`;
    case "left":
      return `Waits for you: ${label}`;
    case "failed":
      return `Failed: ${e.code ?? "unknown"}`;
    case "truncated":
      return `…and ${e.count} more`;
    case "held":
      return `${e.count} presets left the account at once; they stay for slicing until deleted`;
  }
}

/** Severity, module and the human task come first, then the detail, then the link to the alert. */
async function messageOf(
  db: Db,
  a: typeof alerts.$inferSelect,
  prefs: Preferences,
  baseUrl?: string,
  dataDir = "",
): Promise<Notification> {
  const { title, body } = textOf(a);
  const detail = a.detail?.log.map(lineOf) ?? [];
  const url = baseUrl ? `${baseUrl}/alerts/${a.id}` : "";
  return {
    title,
    body: `${cap(a.severity)} · ${cap(a.module)}\n${body}`,
    ...(detail.length && { detail }),
    ...(url && { url }),
    // Email comes from the default alert template (6.4.0 Step 19).
    mail: await mailOf(
      db,
      prefs,
      "alert",
      {
        "alert.title": title,
        "alert.message": [body, ...detail].join("\n"),
        "alert.severity": cap(a.severity),
        "alert.module": cap(a.module),
        "alert.link": url,
      },
      dataDir,
    ),
  };
}

/** A logger a check writes its lines to (the app's `logFor("alerts")`). */
export type CheckLog = {
  warn: (o: object, m: string) => void;
  info: (o: object, m: string) => void;
  debug: (o: object, m: string) => void;
};

/**
 * Brings the alerts table in line with reality, then tells the channels about new alerts.
 * One open row per condition (unique index) = it alerts once; it resolves when the condition
 * clears, and a snooze that ended re-arms it if the condition still holds.
 */
export async function evaluateAlerts(
  db: Db,
  key: Buffer,
  log: CheckLog,
  /** The app's address for links in notifications; none = no links. */
  baseUrl?: string,
  now = new Date(),
  /** Printers silent during a print, and why (`PrinterStatusRunner.offline`). */
  offline: Silent[] = [],
  /** Where the company logo is, for emails (6.5.0 Step 11); none = emails without it. */
  dataDir = "",
  /** Printers with slots read with no spool for a while (`AutoLoad.unloaded`, 6.5.0 Step 12d). */
  emptySlots: EmptySlots[] = [],
  /** The stored log entries' size in bytes (`createLogSink().bytes`, 6.8.0 Step 46g). */
  logBytes = 0,
) {
  const stamp = now.toISOString();
  const found = conditions(db, now, offline, emptySlots, logBytes);

  let raised = 0;
  let resolved = 0;
  db.transaction((tx) => {
    for (const a of tx.select().from(alerts).where(isNull(alerts.resolvedAt)).all()) {
      const hit =
        (ONE_SHOT.has(a.kind) &&
          !(
            a.kind === "accessory_found" &&
            accessoryInPlace(db, a.entityId, String(a.context.printerId))
          )) ||
        found.has(`${a.kind}|${a.entityType}|${a.entityId}`);
      const cur = found.get(`${a.kind}|${a.entityType}|${a.entityId}`);
      // Keep open rows fresh (grams drop, due soon turns overdue) without re-notifying.
      if (cur)
        tx.update(alerts)
          .set({
            context: cur.context,
            severity: cur.severity,
            ...(cur.detail && { detail: cur.detail }),
          })
          .where(eq(alerts.id, a.id))
          .run();
      if (!hit)
        resolved += tx
          .update(alerts)
          .set({ resolvedAt: stamp, updatedAt: stamp })
          .where(eq(alerts.id, a.id))
          .run().changes;
      else if (a.snoozedUntil && a.snoozedUntil <= stamp)
        tx.update(alerts)
          .set({ snoozedUntil: null, notifiedAt: null, readAt: null, updatedAt: stamp })
          .where(eq(alerts.id, a.id))
          .run();
    }
    // A user's own snooze ends the same way, for them only: unread, and owed to them again.
    tx.update(alertStates)
      .set({ snoozedUntil: null, readAt: null, notifiedAt: OWED, updatedAt: stamp })
      .where(lte(alertStates.snoozedUntil, stamp))
      .run();
    for (const f of found.values())
      raised += tx.insert(alerts).values(f).onConflictDoNothing().run().changes;
  });
  if (raised || resolved) log.info({ ...NORMAL, raised, resolved }, "alerts checked");

  const targets = new Set(
    channels.filter((c) => readChannel(db, key, c.id).enabled).map((c) => c.id),
  );
  const prefs = readPreferences(db);
  if (accountsOn(db)) {
    await notifyUsers(db, key, log, targets, now, prefs, baseUrl, dataDir);
    return;
  }

  // No users: the global channels get the kinds the Admin role gets as notify (ADR-0016).
  const admin = db.select().from(roles).where(eq(roles.builtIn, "admin")).get();
  const kinds = effectiveAlertKinds(admin ?? {});
  const pending = db
    .select()
    .from(alerts)
    .where(
      and(
        isNull(alerts.resolvedAt),
        isNull(alerts.notifiedAt),
        isNull(alerts.dismissedAt),
        isNull(alerts.snoozedUntil),
        inArray(
          alerts.kind,
          ALERT_KINDS.filter((k) => kinds[k] === "notify"),
        ),
      ),
    )
    .all();
  for (const a of pending) {
    // Mark first: a slow channel must not let a concurrent run send the same alert twice.
    db.update(alerts).set({ notifiedAt: stamp }).where(eq(alerts.id, a.id)).run();
    const n = await messageOf(db, a, prefs, baseUrl, dataDir);
    for (const id of targets)
      try {
        await sendVia(db, key, id, n, { type: "alert", dataDir, log });
        log.debug({ alertId: a.id, channel: id }, "notification sent");
      } catch (e) {
        // ponytail: no retry; a failed delivery is logged and the alert stays in the app.
        log.warn({ err: e, channel: id }, "notification failed");
      }
  }
}

/**
 * A failing destination waits this long before its next try, so a wrong topic doesn't add a
 * timeout to every check (one runs after each write).
 * ponytail: in memory, a restart retries at once; store a failedAt per channel if that matters.
 */
const RETRY_MS = 15 * 60_000;
/** A user's alert owed again on every channel (an ended snooze). */
const OWED = Object.fromEntries(channels.map((c) => [c.id, ""]));
const failing = new Map<string, number>();

/**
 * Each new alert to every enabled user who gets it as notify, on their own destinations, once per
 * user and channel (ADR-0016). New: no check has handled it yet (`alerts.notifiedAt`), so a
 * destination, channel or notify kind turned on later gets only what comes after. In a user's state
 * a channel holds the time it was sent, or "" while still owed (a failed send, an ended snooze).
 * Stamped after the send: the evaluate queue runs one check at a time (app.ts), so nothing else
 * sends it meanwhile.
 */
async function notifyUsers(
  db: Db,
  key: Buffer,
  log: CheckLog,
  targets: Set<string>,
  now: Date,
  prefs: Preferences,
  baseUrl?: string,
  dataDir = "",
) {
  const stamp = now.toISOString();
  // Taken before the first send: an alert raised while sending waits for the next check as new.
  const fresh = new Set(
    db
      .select({ id: alerts.id })
      .from(alerts)
      .where(and(isNull(alerts.resolvedAt), isNull(alerts.notifiedAt), isNull(alerts.snoozedUntil)))
      .all()
      .map((a) => a.id),
  );
  for (const row of db
    .select({ user: users, role: roles })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .all()
    .filter(isEnabled)) {
    const dests = destinationsOf(key, row.user).filter((d) => targets.has(d.channel));
    if (!dests.length) continue;
    const u = sessionUser(row.user, row.role);
    // In app counts as off here: only the kinds they get as notify.
    const subscriptions = Object.fromEntries(
      ALERT_KINDS.map((k) => [k, u.subscriptions[k] === "notify" ? "notify" : "off"]),
    ) as typeof u.subscriptions;
    const o = own(u.id);
    const pending = db
      .select({ alert: alerts, sent: alertStates.notifiedAt })
      .from(alerts)
      .leftJoin(alertStates, and(eq(alertStates.alertId, alerts.id), eq(alertStates.userId, u.id)))
      .where(
        and(
          isNull(alerts.resolvedAt),
          sql`${o.dismissedAt} IS NULL`,
          sql`${o.snoozedUntil} IS NULL`,
          alertVisible({ ...u, subscriptions }),
        ),
      )
      .orderBy(alerts.createdAt)
      .all();
    for (const { alert, sent } of pending) {
      const next = { ...sent };
      for (const d of dests) {
        const k = `${u.id}:${d.channel}`;
        const state = next[d.channel];
        if (state || (state === undefined && !fresh.has(alert.id))) continue;
        next[d.channel] = "";
        if ((failing.get(k) ?? 0) > now.getTime()) continue;
        try {
          const n = await messageOf(db, alert, prefs, baseUrl, dataDir);
          await sendVia(db, key, d.channel, n, { type: "alert", dataDir, log }, d);
          log.debug({ alertId: alert.id, channel: d.channel }, "notification sent");
          next[d.channel] = stamp;
          failing.delete(k);
        } catch (e) {
          failing.set(k, now.getTime() + RETRY_MS);
          log.warn({ err: e, channel: d.channel, userId: u.id }, "notification failed");
        }
      }
      if (JSON.stringify(next) !== JSON.stringify(sent ?? {}))
        db.transaction((tx) => {
          // A first state row starts from what they see, like their first PATCH (routes/alerts.ts).
          const cur = tx.select(o).from(alerts).where(eq(alerts.id, alert.id)).get();
          tx.insert(alertStates)
            .values({ alertId: alert.id, userId: u.id, ...cur, notifiedAt: next })
            .onConflictDoUpdate({
              target: [alertStates.alertId, alertStates.userId],
              set: { notifiedAt: next },
            })
            .run();
        });
    }
  }
  if (fresh.size)
    db.update(alerts)
      .set({ notifiedAt: stamp })
      .where(inArray(alerts.id, [...fresh]))
      .run();
}
