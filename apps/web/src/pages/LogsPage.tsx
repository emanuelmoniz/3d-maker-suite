import {
  LOG_LEVELS,
  LOG_MODULES,
  type LogEntry,
  type LogLevel,
  logFilters,
} from "@3d-maker-suite/core";
import { ScrollText } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/Button.tsx";
import { ConfirmDialog } from "../components/ConfirmDialog.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { SettingsLink } from "../components/SettingsLink.tsx";
import { ApiError } from "../lib/api.ts";
import { useCan } from "../lib/auth.ts";
import { formatBytes, formatDateTime, formatNumber } from "../lib/format.ts";
import { filtersOf, useListPage, useUrlListQuery } from "../lib/list.ts";
import { useDeleteLogs, useLogStats } from "../lib/logs.ts";
import { usePreferences } from "../lib/preferences.ts";
import { LEVEL_LABELS, MODULE_LABELS } from "./settings/LogSection.tsx";

const LEVEL_CLASS: Record<LogLevel, string> = {
  info: "",
  success: "text-ok",
  warn: "text-warn",
  error: "text-bad font-medium",
};

export function LogsPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery();
  const admin = useCan("settings.logs");
  const { data, isError } = useListPage<LogEntry>(["logs"], "/api/logs", query, 10_000, admin);
  const active = usePreferences().data?.values.logActive;
  const stats = useLogStats(query);
  const del = useDeleteLogs(query);
  const [confirming, setConfirming] = useState(false);
  const hasFilters = Object.keys(filtersOf(query)).length > 0;
  const changed = del.error instanceof ApiError && del.error.code === "logs_changed";
  const s = stats.data;
  // A delete that went through: the dialog closes and the refreshed statistics show.
  useEffect(() => {
    if (del.isSuccess) {
      setConfirming(false);
      del.reset();
    }
  }, [del.isSuccess, del]);
  const moduleLabel = (m: string) =>
    m in MODULE_LABELS ? t(MODULE_LABELS[m as keyof typeof MODULE_LABELS]) : m;
  const figure = (label: string, value: string) => (
    <div key={label}>
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );

  return (
    <>
      <PageHeader title={t("nav:items.logs.label")} actions={<SettingsLink module="logs" />} />
      {isError && (
        <p role="alert" className="text-bad">
          {t("logs:loadError")}
        </p>
      )}
      {data && !data.total && !Object.keys(query).length ? (
        <EmptyState
          icon={ScrollText}
          title={active === false ? t("logs:offTitle") : t("logs:emptyTitle")}
          description={active === false ? t("logs:offBody") : t("logs:emptyBody")}
        />
      ) : (
        data && (
          <DataTable
            label={t("logs:table")}
            rows={data.items}
            rowKey={(r) => String(r.id)}
            server={{
              query,
              onQueryChange: setQuery,
              total: data.total,
              filters: logFilters,
              defaultSort: "-time",
            }}
            columns={[
              {
                id: "time",
                header: t("logs:columns.time"),
                cell: (r) => <span className="whitespace-nowrap">{formatDateTime(r.time)}</span>,
                sort: "time",
                filter: "time",
              },
              {
                id: "level",
                header: t("logs:columns.level"),
                cell: (r) => (
                  <span className={LEVEL_CLASS[r.level]}>{t(LEVEL_LABELS[r.level])}</span>
                ),
                sort: "level",
                filter: "level",
                filterOptions: LOG_LEVELS.map((l) => ({ value: l, label: t(LEVEL_LABELS[l]) })),
              },
              {
                id: "module",
                header: t("logs:columns.module"),
                cell: (r) => moduleLabel(r.module),
                sort: "module",
                filter: "module",
                filterOptions: LOG_MODULES.map((m) => ({ value: m, label: moduleLabel(m) })),
              },
              {
                id: "actor",
                header: t("logs:columns.actor"),
                cell: (r) => r.actor ?? "",
                sort: "actor",
                filter: "actor",
              },
              {
                id: "message",
                header: t("logs:columns.message"),
                // The card's title and the bar's search. Its details open inside the card; the JSON
                // scrolls in its own box, so a long one never widens the card or the page.
                title: true,
                cell: (r) =>
                  r.detail ? (
                    <details>
                      <summary className="cursor-pointer wrap-anywhere">{r.message}</summary>
                      <pre className="mt-1 max-h-72 max-w-full overflow-auto rounded-md bg-surface-2 p-2 text-xs">
                        {JSON.stringify(r.detail, null, 2)}
                      </pre>
                    </details>
                  ) : (
                    <span className="wrap-anywhere">{r.message}</span>
                  ),
                sort: "message",
                filter: "message",
              },
            ]}
          />
        )
      )}
      {s && (
        <div className="grid gap-2">
          <h3 className="text-sm font-semibold">{t("logs:stats.title")}</h3>
          {hasFilters && <p className="text-sm text-muted">{t("logs:stats.filtered")}</p>}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {figure(t("logs:stats.entries"), formatNumber(s.entries))}
            {figure(t("logs:stats.size"), formatBytes(s.size))}
            {figure(t("logs:stats.oldest"), s.oldest ? formatDateTime(s.oldest) : "—")}
            {figure(t("logs:stats.newest"), s.newest ? formatDateTime(s.newest) : "—")}
            {LOG_LEVELS.map((l) => figure(t(LEVEL_LABELS[l]), formatNumber(s.byLevel[l])))}
          </dl>
        </div>
      )}
      {s && (
        <Button
          variant="danger"
          disabled={s.entries === 0}
          onClick={() => {
            del.reset();
            setConfirming(true);
          }}
        >
          {t("logs:delete.button", { count: s.entries })}
        </Button>
      )}
      {confirming && s && (
        <ConfirmDialog
          open
          title={t("logs:delete.button", { count: s.entries })}
          destructive
          busy={del.isPending}
          description={[
            t("logs:delete.body", { count: s.entries }),
            !hasFilters && t("logs:delete.all"),
            changed && t("logs:delete.changed"),
          ]
            .filter(Boolean)
            .join("\n")}
          onConfirm={() => del.mutate(s.entries)}
          onCancel={() => {
            del.reset();
            setConfirming(false);
          }}
        >
          {del.isError && !changed && (
            <p role="alert" className="text-bad">
              {t("logs:delete.error")}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
