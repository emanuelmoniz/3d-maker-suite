import {
  NO_PROJECT,
  type Page,
  PRINT_OUTCOMES,
  type PrintDetail,
  printFilters,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { Layers, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArchivedBadge, archiveColumn } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { type Column, DataTable, type ListQuery } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { numberColumn } from "../../components/NumberColumn.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ProjectRef } from "../../components/ProjectRef.tsx";
import { SettingsLink } from "../../components/SettingsLink.tsx";
import { SyncButton } from "../../components/SyncButton.tsx";
import { Write } from "../../components/Write.tsx";
import { useCan } from "../../lib/auth.ts";
import { withBreaks } from "../../lib/breaks.tsx";
import { textLink } from "../../lib/cx.ts";
import { formatDateTime } from "../../lib/format.ts";
import { useHasArchived, useUrlListQuery } from "../../lib/list.ts";
import { printerName, usePrinters } from "../../lib/printers.ts";
import { OUTCOME_TONE, printName, useFilamentReview, usePrints } from "../../lib/prints.ts";
import { projectName, useProjects } from "../../lib/projects.ts";
import { useTagColumn } from "../../lib/tags.ts";

const OUTCOMES = {
  success: "prints:outcomes.success",
  failed: "prints:outcomes.failed",
  cancelled: "prints:outcomes.cancelled",
  unknown: "prints:outcomes.unknown",
} as const;

/** The prints table: the main list and any other list of prints (a spool's, an order's) share it. */
export function PrintsTable({
  data,
  query,
  onQueryChange,
  scope,
  actions,
  hideProject,
}: {
  data: Page<PrintDetail>;
  query: ListQuery;
  onQueryChange: (q: ListQuery) => void;
  /** What the list is limited to, outside `query`. */
  scope?: ListQuery;
  /** A last column of row buttons, instead of Archive and Delete. */
  actions?: (p: PrintDetail) => ReactNode;
  /** A project's own list: every row is that project. */
  hideProject?: boolean;
}) {
  const { t } = useTranslation();
  const tagColumn = useTagColumn<PrintDetail>("print");
  const printers = usePrinters({ archived: "all" }).data?.items ?? [];
  const projects = useProjects().data?.items ?? [];
  const projectColumn: Column<PrintDetail> = {
    id: "project",
    header: t("prints:list.columns.project"),
    cell: (p) => {
      if (!p.projectId) return <span className="text-muted">{t("prints:list.noProject")}</span>;
      return <ProjectRef id={p.projectId} />;
    },
    sort: "project",
    filter: "projectId",
    filterOptions: [
      { value: NO_PROJECT, label: t("prints:list.noProject") },
      ...projects.map((x) => ({ value: x.id, label: projectName(t, x) })),
    ],
  };
  return (
    <DataTable
      label={t("prints:list.table")}
      rows={data.items}
      rowKey={(p) => p.id}
      server={{
        query,
        onQueryChange,
        total: data.total,
        filters: printFilters,
        defaultSort: "-number",
        archivable: true,
        scope,
      }}
      columns={[
        numberColumn<PrintDetail>(t, (p, text) => (
          <Link to="/prints/$id" params={{ id: p.id }} className={textLink}>
            {text}
          </Link>
        )),
        {
          id: "title",
          header: t("prints:list.columns.title"),
          title: true,
          archivedMark: true,
          cell: (p) => (
            <Link to="/prints/$id" params={{ id: p.id }} className={textLink}>
              {withBreaks(p.title)}
            </Link>
          ),
          sort: "title",
          filter: "title",
        },
        ...(hideProject ? [] : [projectColumn]),
        {
          id: "startedAt",
          header: t("prints:list.columns.startedAt"),
          cell: (p) => formatDateTime(p.startedAt),
          sort: "startedAt",
          filter: "startedAt",
        },
        {
          id: "printer",
          header: t("prints:list.columns.printer"),
          cell: (p) => {
            const printer = printers.find((x) => x.id === p.printerId);
            return (
              printer && (
                <span className="flex items-center gap-2">
                  <Link to="/printers/$id" params={{ id: printer.id }} className={textLink}>
                    {printerName(t, printer)}
                  </Link>
                  {printer.archivedAt && <ArchivedBadge />}
                </span>
              )
            );
          },
          filter: "printerId",
          filterOptions: printers.map((x) => ({ value: x.id, label: printerName(t, x) })),
        },
        {
          id: "outcome",
          header: t("prints:list.columns.outcome"),
          cell: (p) => (
            <span className={OUTCOME_TONE[p.outcome]}>
              {t(OUTCOMES[p.outcome])}
              {p.failureReason && ` · ${p.failureReason}`}
            </span>
          ),
          sort: "outcome",
          filter: "outcome",
          filterOptions: PRINT_OUTCOMES.map((o) => ({ value: o, label: t(OUTCOMES[o]) })),
        },
        ...tagColumn,
        actions
          ? { id: "actions", header: t("common:table.actions"), cell: actions }
          : archiveColumn<PrintDetail>(t, {
              kind: "prints",
              can: "prints",
              name: (p) => printName(t, p),
            }),
      ]}
    />
  );
}

export function PrintsPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery();
  const { data, isError } = usePrints(query);
  const hasArchived = useHasArchived(["prints", "list"], "/api/prints");
  const mayAdd = useCan("prints");
  const waiting = useFilamentReview({ pageSize: "1" }).data?.total ?? 0;
  const add = (
    <Link
      to="/prints/new"
      className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90"
    >
      <Plus className="size-4" aria-hidden />
      {t("prints:list.add")}
    </Link>
  );

  return (
    <>
      <PageHeader
        title={t("nav:items.prints.label")}
        actions={
          <>
            <SyncButton types={["prints"]} />
            <Write can="prints">{add}</Write>
            <SettingsLink module="prints" />
          </>
        }
      />
      {isError && (
        <p role="alert" className="flex flex-wrap items-center gap-3 text-bad">
          {t("prints:loadError")}
          {Object.keys(query).length > 0 && (
            <Button variant="ghost" onClick={() => setQuery({})}>
              {t("common:actions.clear")}
            </Button>
          )}
        </p>
      )}
      {waiting > 0 && (
        <p className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface-2 p-3">
          {t("prints:review.banner", { count: waiting })}
          <Link to="/prints/review" className={textLink}>
            {t("prints:review.open")}
          </Link>
        </p>
      )}
      {data && !data.total && !Object.keys(query).length && !hasArchived ? (
        <EmptyState
          icon={Layers}
          title={t("prints:list.emptyTitle")}
          description={t("prints:list.emptyBody")}
          action={mayAdd ? add : undefined}
        />
      ) : (
        data && <PrintsTable data={data} query={query} onQueryChange={setQuery} />
      )}
    </>
  );
}
