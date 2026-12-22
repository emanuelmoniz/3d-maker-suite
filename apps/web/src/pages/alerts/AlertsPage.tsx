import {
  type Alert,
  type AlertKind,
  type AlertModule,
  type AlertSeverity,
  type AlertStatus,
  alertHistoryFilters,
  type Capability,
  type IntegrationErrorCode,
  isCatalogType,
  type ReviewedType,
  type SyncLogEntry,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { BellOff, CircleAlert, CircleCheck, type LucideIcon, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { HoverText } from "../../components/HoverText.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SettingsLink } from "../../components/SettingsLink.tsx";
import {
  needsAttention,
  useAlertAction,
  useAlertDetail,
  useAlertHistory,
  useAlerts,
} from "../../lib/alerts.ts";
import { useCan } from "../../lib/auth.ts";
import { cutText } from "../../lib/cutText.ts";
import { textLink } from "../../lib/cx.ts";
import { formatDateTime } from "../../lib/format.ts";
import { useAdapterName, useMayTask } from "../../lib/integrations.ts";
import { useUrlListQuery } from "../../lib/list.ts";
import { useProject } from "../../lib/projects.ts";
import { SYNC_TARGETS } from "../../lib/syncTargets.ts";
import { TITLE } from "../import/SourceReviewPage.tsx";
import { CAPS, ERRORS } from "../settings/integrationLabels.ts";

export const SEVERITY: Record<AlertSeverity, { icon: LucideIcon; color: string; label: string }> = {
  error: { icon: CircleAlert, color: "text-bad", label: "alerts:severity.error" },
  warning: { icon: TriangleAlert, color: "text-warn", label: "alerts:severity.warning" },
  success: { icon: CircleCheck, color: "text-ok", label: "alerts:severity.success" },
};
export const MODULE: Record<AlertModule, string> = {
  filament: "nav:items.filament.label",
  maintenance: "nav:items.maintenance.label",
  printers: "nav:items.printers.label",
  integrations: "nav:items.integrations.label",
  projects: "nav:items.projects.label",
  system: "alerts:system",
  hub: "nav:items.hub.label",
};
const LOG: Record<Exclude<SyncLogEntry["event"], "left">, string> = {
  created: "alerts:log.created",
  updated: "alerts:log.updated",
  invalid: "alerts:log.invalid",
  failed: "alerts:log.failed",
  truncated: "alerts:log.truncated",
  held: "alerts:log.held",
};
const LEFT: Record<NonNullable<SyncLogEntry["reason"]>, string> = {
  pick: "alerts:log.left.pick",
  unsure: "alerts:log.left.unsure",
  review: "alerts:log.left.review",
  removed: "alerts:log.left.removed",
};

export const buttonLink =
  "inline-flex h-9 items-center whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90";

const SIGNED_OUT = new Set(["auth_required", "auth_expired", "login_failed", "code_invalid"]);
/** A sync that failed because the account is signed out: fixed on its Edit page (6.1.0 Step 10c). */
export const signedOutAlert = (a: Alert) =>
  a.kind === "sync_error" && SIGNED_OUT.has(String(a.context.code));

/** The integration's card on the integrations page. */
export const integrationHash = (a: Alert) => `integration-${a.context.integrationId}`;

const SOURCES_TAB: Record<string, string> = {
  printers: "/printers/settings/sources",
  prints: "/prints/settings/sources",
  spools: "/filament/settings/sources",
};
/**
 * Where a sync alert's task is set up: an account's printers, prints and spools on their line of a
 * Sources tab (ADR-0021), anything else on the integration's card. Without integrations.manage a
 * catalog or preset task is on Catalog → Sources (6.3.0 Step 8g).
 */
export const syncTaskLink = (a: Alert, manage: boolean) => {
  const type = String(a.context.type);
  const tab =
    SOURCES_TAB[type] ?? (!manage && isCatalogType(type) ? "/catalog/settings/sources" : undefined);
  return tab
    ? ({
        to: tab as "/",
        hash: `source-${a.context.integrationId}-${a.context.type}`,
        sources: true,
      } as const)
    : ({ to: "/settings/integrations", hash: integrationHash(a), sources: false } as const);
};

/** Whether the caller may open this sync alert's task (`syncTaskLink`, ADR-0012). */
export function useMayOpenTask() {
  const may = useMayTask();
  return (a: Alert) => may(String(a.context.integrationId), String(a.context.type), "any");
}

/**
 * A finished sync's call to action: the module or catalog section it filled. For whoever may run
 * the task; a catalog section or a preset tab also needs `catalog` read (ADR-0023).
 */
export function SyncTargetLink({ a }: { a: Alert }) {
  const { t } = useTranslation();
  const mayOpen = useMayOpenTask();
  const target = SYNC_TARGETS[a.context.type as Capability];
  const catalog = useCan("catalog", "read");
  if (a.kind !== "sync_success" || !target || !mayOpen(a)) return null;
  if (!catalog && /^\/(catalog|presets)/.test(target.to)) return null;
  return (
    <Link to={target.to} hash={target.hash} className={buttonLink}>
      {t(target.label)}
    </Link>
  );
}

/**
 * The rest of an alert, under its short title in its own view (the why, the versions, what was kept);
 * null when the title says it all.
 */
export function AlertMore({ a }: { a: Alert }) {
  const { t } = useTranslation();
  const c = a.context;
  const more: Partial<Record<Alert["kind"], () => string>> = {
    sync_error: () =>
      t("alerts:more.sync_error", {
        reason: t(ERRORS[c.code as IntegrationErrorCode] ?? ERRORS.unknown),
      }),
    slice_setup_changed: () => t("alerts:more.slice_setup_changed", { name: c.name }),
    slice_failed: () => t("alerts:more.slice_failed", { name: c.name }),
    connector_outdated: () =>
      t(c.reason ? "alerts:more.connector_update_failed" : "alerts:more.connector_outdated", {
        version: c.version,
        hubVersion: c.hubVersion,
      }),
    // A device's sync names the device, a web upload its user.
    hub_conflict: () =>
      c.device
        ? t("alerts:more.hub_conflict", { device: c.device, copy: c.copy })
        : t("alerts:more.hub_conflict_upload", { user: c.user, copy: c.copy }),
    preset_conflict: () => t("alerts:more.preset_conflict", { device: c.device, copy: c.copy }),
    preset_skipped: () =>
      t(
        c.reason === "missing_parent"
          ? "alerts:more.preset_skipped_parent"
          : "alerts:more.preset_skipped_json",
      ),
    hub_mass_delete: () =>
      t("alerts:more.hub_mass_delete", { count: Number(c.count), roots: c.roots }),
    preset_held: () =>
      t(c.reason === "shared" ? "alerts:more.preset_held_shared" : "alerts:more.preset_held_mass", {
        count: Number(c.count),
      }),
  };
  const text = more[a.kind]?.();
  return text ? <p>{text}</p> : null;
}

/** The alert's short title. In the list it opens the alert; in its own view, what it is about. */
/**
 * Whether the person may open a slicing alert's project for editing: projects write, and that
 * project editable for them (not download-only, not someone else's without the right). Only read on
 * the alert's own page (`enabled`), not for each alert in the list.
 */
export function useMayEditAlertProject(a: Alert | undefined, enabled = true) {
  const may = useCan("projects");
  const id = enabled && may && a?.kind.startsWith("slice_") ? String(a.context.projectId) : "";
  return !!useProject(id).data?.canEdit;
}

export function Title({
  a,
  inList,
  /** In the history table: a long title is cut, the whole one in a box on hover. */
  cut,
}: {
  a: Alert;
  inList?: boolean;
  cut?: boolean;
}) {
  const { t } = useTranslation();
  const adapterName = useAdapterName();
  const mayOpen = useMayOpenTask();
  const integrationsManage = useCan("integrations.manage");
  const hubManage = useCan("hub.manage");
  // The title opens a form only for someone who may save it, else the item's page (6.2.0 Step 3f).
  const mayEditSpool = useCan("filament");
  const mayEditProject = useMayEditAlertProject(a, !inList);
  const c = a.context;
  const type = t(CAPS[c.type as Capability] ?? "");
  const text = {
    spool_low: () => t("alerts:kinds.spool_low", { name: c.name }),
    spool_no_price: () => t("alerts:kinds.spool_no_price", { name: c.name }),
    spool_no_open_date: () => t("alerts:kinds.spool_no_open_date", { name: c.name }),
    maintenance_due: () =>
      t(
        a.severity === "error"
          ? "alerts:kinds.maintenance_overdue"
          : "alerts:kinds.maintenance_due",
        { task: c.task, printer: c.printer },
      ),
    warranty_ending: () =>
      c.printer
        ? t("alerts:kinds.warranty_ending_on", {
            name: c.name,
            printer: c.printer,
            count: Number(c.days),
          })
        : t("alerts:kinds.warranty_ending", { name: c.name, count: Number(c.days) }),
    sync_pending: () =>
      t("alerts:kinds.sync_pending", {
        name: adapterName(String(c.adapterId)),
        type: t(TITLE[c.type as ReviewedType] ?? ""),
        count: Number(c.count),
      }),
    sync_success: () =>
      t("alerts:kinds.sync_success", {
        name: adapterName(String(c.adapterId)),
        type,
      }),
    sync_error: () =>
      t("alerts:kinds.sync_error", { name: adapterName(String(c.adapterId)), type }),
    slice_setup_changed: () => t("alerts:kinds.slice_setup_changed", { file: c.file }),
    slice_failed: () => t("alerts:kinds.slice_failed", { file: c.file, plate: c.plate }),
    update_available: () => t("alerts:kinds.update_available", { version: c.version }),
    slicer_reinstall_failed: () =>
      t("alerts:kinds.slicer_reinstall_failed", {
        name: adapterName(String(c.adapterId)),
        version: c.version,
      }),
    slicer_update: () =>
      t("alerts:kinds.slicer_update", {
        name: adapterName(String(c.adapterId)),
        version: c.version,
      }),
    connector_outdated: () =>
      t(c.reason ? "alerts:kinds.connector_update_failed" : "alerts:kinds.connector_outdated", {
        name: c.name,
      }),
    hub_conflict: () => t("alerts:kinds.hub_conflict", { file: c.file }),
    hub_mass_delete: () =>
      t("alerts:kinds.hub_mass_delete", { name: c.name, count: Number(c.count) }),
    preset_conflict: () => t("alerts:kinds.preset_conflict", { name: c.name }),
    preset_skipped: () =>
      t(
        c.reason === "missing_parent"
          ? "alerts:kinds.preset_skipped_parent"
          : "alerts:kinds.preset_skipped_json",
        { name: c.name },
      ),
    preset_held: () => t("alerts:kinds.preset_held", { name: c.name, count: Number(c.count) }),
    print_finished: () => t("alerts:kinds.print_finished", { title: c.title, printer: c.printer }),
    print_failed: () => t("alerts:kinds.print_failed", { title: c.title, printer: c.printer }),
    print_cancelled: () =>
      t("alerts:kinds.print_cancelled", { title: c.title, printer: c.printer }),
    print_unknown: () => t("alerts:kinds.print_unknown", { title: c.title, printer: c.printer }),
    printer_offline: () => t("alerts:kinds.printer_offline", { name: c.name }),
    printer_unreachable: () =>
      t("alerts:kinds.printer_unreachable", { name: c.name, device: c.device }),
    filament_review: () => t("alerts:kinds.filament_review", { count: Number(c.count) }),
    slot_without_spool: () =>
      t("alerts:kinds.slot_without_spool", { name: c.name, count: Number(c.count) }),
    accessory_found: () =>
      t(
        c.case === "moved"
          ? "alerts:kinds.accessory_found_moved"
          : c.case === "uninstalled"
            ? "alerts:kinds.accessory_found_uninstalled"
            : "alerts:kinds.accessory_found_new",
        { name: c.name, serial: c.serial, printer: c.printer, from: c.from },
      ),
  }[a.kind]();
  if (inList) {
    const short = cut ? cutText(text) : null;
    if (!short)
      return (
        <Link to="/alerts/$id" params={{ id: a.id }} className={textLink}>
          {text}
        </Link>
      );
    // On one line the title is cut, the whole one in a box on hover; on cards it wraps whole.
    // One link per layout: each carries its own text, so neither needs an `aria-label` (one over
    // both would make each match a name query for the whole text).
    return (
      <HoverText text={text}>
        {(p) => (
          <>
            <Link
              {...p}
              to="/alerts/$id"
              params={{ id: a.id }}
              className={`${textLink} line:hidden`}
            >
              {text}
            </Link>
            <Link
              {...p}
              to="/alerts/$id"
              params={{ id: a.id }}
              className={`${textLink} several:hidden`}
            >
              {t("alerts:history.cut", { title: short })}
            </Link>
          </>
        )}
      </HoverText>
    );
  }
  switch (a.kind) {
    case "spool_low":
      return (
        <Link to="/filament/spools/$id" params={{ id: a.entityId }} className={textLink}>
          {text}
        </Link>
      );
    case "spool_no_price":
    case "spool_no_open_date":
      return (
        <Link
          to={mayEditSpool ? "/filament/spools/$id/edit" : "/filament/spools/$id"}
          params={{ id: a.entityId }}
          className={textLink}
        >
          {text}
        </Link>
      );
    case "filament_review":
      return (
        <Link to="/prints/review" className={textLink}>
          {text}
        </Link>
      );
    case "print_finished":
    case "print_failed":
    case "print_cancelled":
    case "print_unknown":
      return (
        <Link to="/prints/$id" params={{ id: a.entityId }} className={textLink}>
          {text}
        </Link>
      );
    case "warranty_ending":
      return a.entityType === "accessory" ? (
        <Link to="/printers/accessories/$id" params={{ id: a.entityId }} className={textLink}>
          {text}
        </Link>
      ) : (
        <Link to="/printers/$id" params={{ id: a.entityId }} className={textLink}>
          {text}
        </Link>
      );
    case "printer_offline":
    case "printer_unreachable":
    case "slot_without_spool":
      return (
        <Link to="/printers/$id" params={{ id: a.entityId }} className={textLink}>
          {text}
        </Link>
      );
    // The accessory it is, else the printer that reported it.
    case "accessory_found":
      return c.accessoryId ? (
        <Link
          to="/printers/accessories/$id"
          params={{ id: String(c.accessoryId) }}
          className={textLink}
        >
          {text}
        </Link>
      ) : (
        <Link to="/printers/$id" params={{ id: String(c.printerId) }} className={textLink}>
          {text}
        </Link>
      );
    case "maintenance_due":
      return (
        <Link to="/printers/maintenance" className={textLink}>
          {text}
        </Link>
      );
    case "sync_success":
    case "sync_error":
      if (signedOutAlert(a) && integrationsManage)
        return (
          <Link
            to="/integrations/$id/edit"
            params={{ id: String(c.integrationId) }}
            className={textLink}
          >
            {text}
          </Link>
        );
      if (!mayOpen(a)) return <span className="font-medium">{text}</span>;
      return (
        <Link
          to={syncTaskLink(a, integrationsManage).to}
          hash={syncTaskLink(a, integrationsManage).hash}
          className={textLink}
        >
          {text}
        </Link>
      );
    case "slice_setup_changed":
    case "slice_failed":
      return mayEditProject ? (
        <Link
          to="/projects/$id/edit"
          params={{ id: String(c.projectId) }}
          hash="slicing"
          className={textLink}
        >
          {text}
        </Link>
      ) : (
        <Link to="/projects/$id" params={{ id: String(c.projectId) }} className={textLink}>
          {text}
        </Link>
      );
    case "update_available":
      return (
        <Link to="/settings" hash="updates" className={textLink}>
          {text}
        </Link>
      );
    case "slicer_update":
    case "slicer_reinstall_failed":
      if (!integrationsManage) return <span className="font-medium">{text}</span>;
      return (
        <Link to="/settings/integrations" hash={integrationHash(a)} className={textLink}>
          {text}
        </Link>
      );
    case "connector_outdated":
    case "hub_mass_delete":
      if (!hubManage) return <span className="font-medium">{text}</span>;
      return (
        <Link to="/settings/hub" className={textLink}>
          {text}
        </Link>
      );
    case "preset_conflict":
    case "preset_skipped":
    case "preset_held":
      return (
        <Link to="/catalog/settings/library" className={textLink}>
          {text}
        </Link>
      );
    case "hub_conflict":
      // A file in no project has no page to open.
      if (!c.projectId) return <span className="font-medium">{text}</span>;
      return (
        <Link to="/projects/$id" params={{ id: String(c.projectId) }} className={textLink}>
          {text}
        </Link>
      );
    default:
      return <span className="font-medium">{text}</span>;
  }
}

export function LogList({ log }: { log: SyncLogEntry[] }) {
  const { t } = useTranslation();
  return (
    <ul className="mt-1 space-y-0.5 text-muted">
      {log.map((e, i) => (
        // Log lines have no id and never reorder.
        <li key={i} className={e.event === "failed" ? "text-bad" : undefined}>
          {t(e.event === "left" ? LEFT[e.reason ?? "review"] : LOG[e.event], {
            label: e.label ?? t("alerts:log.noName"),
            count: e.count,
            reason: t(ERRORS[e.code ?? "unknown"]),
          })}
        </li>
      ))}
    </ul>
  );
}

/** A sync run's log, loaded when opened. */
function Detail({ id }: { id: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data } = useAlertDetail(id, open);
  return (
    <details className="mt-1" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-muted hover:text-fg">{t("alerts:details")}</summary>
      {data?.detail && <LogList log={data.detail.log} />}
    </details>
  );
}

/** Read or unread, snooze (or remove it) and dismiss, for every role: each user's own state. The list only gets read and dismiss. */
export function AlertButtons({
  a,
  snoozed,
  postpone,
  inList,
  onHidden,
}: {
  a: Alert;
  snoozed?: boolean;
  /** Snooze is worded "postpone" (maintenance). */
  postpone?: boolean;
  /** In the list: no snooze, the alert's own view has it. */
  inList?: boolean;
  /** After a snooze or dismiss took the alert off the list. */
  onHidden?: () => void;
}) {
  const { t } = useTranslation();
  const act = useAlertAction();
  // Not mutate's onSuccess: the refetch that hides the alert unmounts these buttons first, and
  // React Query skips a per-call callback once its component is gone. The promise still settles.
  const run = (action: Parameters<typeof act.mutate>[0]["action"]) =>
    act
      .mutateAsync({ id: a.id, action })
      .then(() => (action === "dismiss" || typeof action === "object") && onHidden?.())
      .catch(() => {}); // as with mutate: a failed action leaves the alert as it was
  const snooze = (days: number) => (
    <Button key={days} onClick={() => run({ snooze: days })}>
      {t(postpone ? "alerts:postpone" : "alerts:snooze", { count: days })}
    </Button>
  );
  return (
    <>
      {snoozed ? (
        <Button onClick={() => run("unsnooze")}>{t("alerts:removeSnooze")}</Button>
      ) : (
        <>
          <Button onClick={() => run(a.readAt ? "unread" : "read")}>
            {t(a.readAt ? "alerts:markUnread" : "alerts:markRead")}
          </Button>
          {!inList && [1, 7].map(snooze)}
        </>
      )}
      <Button variant="ghost" onClick={() => run("dismiss")}>
        {t("alerts:dismiss")}
      </Button>
    </>
  );
}

function Row({ a }: { a: Alert }) {
  const { t } = useTranslation();
  const s = SEVERITY[a.severity];
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="flex min-w-0 items-start gap-2">
        {!a.readAt && (
          <span
            className="mt-2 size-2 shrink-0 rounded-full bg-accent"
            title={t("alerts:unread")}
          />
        )}
        <s.icon
          className={`mt-0.5 size-4 shrink-0 ${s.color}`}
          role="img"
          aria-label={t(s.label)}
        />
        <div className="min-w-0">
          <Title a={a} inList />
          <p className="text-muted">
            {t("alerts:meta", { module: t(MODULE[a.module]), date: formatDateTime(a.createdAt) })}
          </p>
          {a.hasDetail && <Detail id={a.id} />}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <AlertButtons a={a} inList />
      </div>
    </li>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6 grid gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
        {children}
      </ul>
    </section>
  );
}

const KIND_NAMES: Record<AlertKind, string> = {
  spool_low: "alerts:kindNames.spool_low",
  spool_no_price: "alerts:kindNames.spool_no_price",
  spool_no_open_date: "alerts:kindNames.spool_no_open_date",
  maintenance_due: "alerts:kindNames.maintenance_due",
  warranty_ending: "alerts:kindNames.warranty_ending",
  sync_pending: "alerts:kindNames.sync_pending",
  sync_success: "alerts:kindNames.sync_success",
  sync_error: "alerts:kindNames.sync_error",
  slice_setup_changed: "alerts:kindNames.slice_setup_changed",
  slice_failed: "alerts:kindNames.slice_failed",
  update_available: "alerts:kindNames.update_available",
  slicer_update: "alerts:kindNames.slicer_update",
  slicer_reinstall_failed: "alerts:kindNames.slicer_reinstall_failed",
  connector_outdated: "alerts:kindNames.connector_outdated",
  hub_conflict: "alerts:kindNames.hub_conflict",
  hub_mass_delete: "alerts:kindNames.hub_mass_delete",
  preset_conflict: "alerts:kindNames.preset_conflict",
  preset_skipped: "alerts:kindNames.preset_skipped",
  preset_held: "alerts:kindNames.preset_held",
  print_finished: "alerts:kindNames.print_finished",
  print_failed: "alerts:kindNames.print_failed",
  print_cancelled: "alerts:kindNames.print_cancelled",
  print_unknown: "alerts:kindNames.print_unknown",
  accessory_found: "alerts:kindNames.accessory_found",
  printer_offline: "alerts:kindNames.printer_offline",
  printer_unreachable: "alerts:kindNames.printer_unreachable",
  filament_review: "alerts:kindNames.filament_review",
  slot_without_spool: "alerts:kindNames.slot_without_spool",
};
const STATUS: Record<AlertStatus, string> = {
  snoozed: "alerts:status.snoozed",
  read: "alerts:status.read",
  dismissed: "alerts:status.dismissed",
  resolved: "alerts:status.resolved",
};
const SEVERITY_NAMES = Object.fromEntries(
  Object.entries(SEVERITY).map(([k, v]) => [k, v.label]),
) as Record<AlertSeverity, string>;

/** Everything that no longer needs attention, as a table. */
function History() {
  const { t } = useTranslation();
  const act = useAlertAction();
  const [query, setQuery] = useUrlListQuery();
  const { data, isError } = useAlertHistory(query);
  const options = <K extends string>(map: Record<K, string>) =>
    (Object.keys(map) as K[]).map((value) => ({ value, label: t(map[value]) }));
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{t("alerts:history.title")}</h2>
      {isError && !data && (
        <p role="alert" className="text-bad">
          {t("alerts:history.error")}
        </p>
      )}
      {data && (
        <DataTable
          label={t("alerts:history.table")}
          rows={data.items}
          rowKey={(a) => a.id}
          server={{
            query,
            onQueryChange: setQuery,
            total: data.total,
            filters: alertHistoryFilters,
            defaultSort: "-updatedAt",
          }}
          columns={[
            {
              id: "alert",
              header: t("alerts:history.columns.alert"),
              cell: (a) => <Title a={a} inList cut />,
              filter: "kind",
              filterOptions: options(KIND_NAMES),
            },
            {
              id: "module",
              header: t("alerts:history.columns.module"),
              cell: (a) => t(MODULE[a.module]),
              sort: "module",
              filter: "module",
              filterOptions: options(MODULE),
            },
            {
              id: "severity",
              header: t("alerts:history.columns.severity"),
              cell: (a) => {
                const s = SEVERITY[a.severity];
                return (
                  <span className={`inline-flex items-center gap-1.5 ${s.color}`}>
                    <s.icon className="size-4" aria-hidden />
                    {t(s.label)}
                  </span>
                );
              },
              sort: "severity",
              filter: "severity",
              filterOptions: options(SEVERITY_NAMES),
            },
            {
              id: "createdAt",
              header: t("alerts:history.columns.raised"),
              cell: (a) => formatDateTime(a.createdAt),
              sort: "createdAt",
              filter: "createdAt",
            },
            {
              id: "status",
              header: t("alerts:history.columns.status"),
              cell: (a) => t(STATUS[a.status]),
              sort: "status",
              filter: "status",
              filterOptions: options(STATUS),
            },
            {
              id: "updatedAt",
              header: t("alerts:history.columns.updated"),
              cell: (a) => formatDateTime(a.updatedAt),
              sort: "updatedAt",
              filter: "updatedAt",
            },
            {
              id: "action",
              header: t("common:table.actions"),
              rowActions: "row",
              cell: (a) =>
                a.status === "snoozed" ? (
                  <Button onClick={() => act.mutate({ id: a.id, action: "unsnooze" })}>
                    {t("alerts:removeSnooze")}
                  </Button>
                ) : null,
            },
          ]}
        />
      )}
    </section>
  );
}

export function AlertsPage() {
  const { t } = useTranslation();
  const { data } = useAlerts();
  const now = Date.now();
  const active = (data ?? []).filter((a) => needsAttention(a, now));
  return (
    <>
      <PageHeader title={t("nav:items.alerts.label")} actions={<SettingsLink module="alerts" />} />
      {data && !active.length && (
        <div className="mb-6">
          <EmptyState
            icon={BellOff}
            title={t("alerts:empty.title")}
            description={t("alerts:empty.body")}
          />
        </div>
      )}
      {active.length > 0 && (
        <Group title={t("alerts:active")}>
          {active.map((a) => (
            <Row key={a.id} a={a} />
          ))}
        </Group>
      )}
      <History />
    </>
  );
}
