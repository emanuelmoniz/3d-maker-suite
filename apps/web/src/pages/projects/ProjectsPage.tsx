import {
  type Project,
  type ProjectListItem,
  type ProjectScanStatus,
  projectFilters,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { ExternalLink, FolderKanban, Plus, ScanSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ArchivedBadge, archiveColumn } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { DataTable, type ListQuery } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { RootStateBadge } from "../../components/RootStateBadge.tsx";
import { SettingsLink, useCanSettings } from "../../components/SettingsLink.tsx";
import { Write } from "../../components/Write.tsx";
import { useMoney } from "../../lib/cost.ts";
import { cx, textLink } from "../../lib/cx.ts";
import { formatDate } from "../../lib/format.ts";
import { useHasArchived, useListPage, useUrlListQuery } from "../../lib/list.ts";
import {
  projectName,
  projectThumbnailUrl,
  useProjectMaterials,
  useScan,
} from "../../lib/projects.ts";
import { useTagColumn } from "../../lib/tags.ts";

function Thumb({ p, className }: { p: Project; className: string }) {
  return p.thumbnailPath ? (
    <img
      src={projectThumbnailUrl(p)}
      alt=""
      loading="lazy"
      className={cx("object-cover", className)}
    />
  ) : (
    <span className={cx("grid place-items-center bg-surface-2 text-muted", className)}>
      <FolderKanban className="size-5" aria-hidden />
    </span>
  );
}

const linkButton =
  "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md px-3 font-medium hover:opacity-90";

function ScanPanel({
  status,
  start,
}: {
  status: ProjectScanStatus | undefined;
  start: ReturnType<typeof useScan>["start"];
}) {
  const { t } = useTranslation();
  const running = status?.state === "running";
  const idle = !running && !status?.finishedAt && !status?.failed && !start.isError;
  if (!status || (idle && !status.missingRoots.length)) return null;
  const discovering = running && status.phase !== "scanning";
  return (
    <div className="mb-4 grid gap-2" role="status" aria-live="polite">
      {running && (
        <div className="flex flex-col gap-1 rounded-md border border-border bg-surface-2 p-3">
          <span>
            {discovering
              ? t("projects:scan.discovering")
              : t("projects:scan.progress", { done: status.done, total: status.total })}
          </span>
          <progress
            className="h-2 w-full accent-accent"
            aria-label={t("projects:scan.start")}
            {...(discovering ? {} : { value: status.done, max: Math.max(status.total, 1) })}
          />
        </div>
      )}
      {!running && status.finishedAt && (
        <p className="text-muted">
          {t("projects:scan.done", { created: status.created, updated: status.updated })}
        </p>
      )}
      {!running && status.failed > 0 && (
        <p className="text-bad">{t("projects:scan.failed", { count: status.failed })}</p>
      )}
      {!running &&
        status.missingRoots.map((path) => (
          <p key={path} className="text-bad">
            {t("projects:scan.missingRoot", { path })}
          </p>
        ))}
      {start.isError && (
        <p role="alert" className="text-bad">
          {t("projects:scan.error")}
        </p>
      )}
    </div>
  );
}

/** The projects list as a table: the main list and any other list of projects share it. */
export function ProjectsTable({
  rows,
  total,
  query,
  onQueryChange,
  scope,
}: {
  rows: ProjectListItem[];
  total: number;
  query: ListQuery;
  onQueryChange: (q: ListQuery) => void;
  /** What the list is limited to, outside `query`. */
  scope?: ListQuery;
}) {
  const { t } = useTranslation();
  const materials = useProjectMaterials().data ?? [];
  const money = useMoney();
  const tagColumn = useTagColumn<ProjectListItem>("project");
  return (
    <DataTable
      label={t("projects:list.table")}
      rows={rows}
      rowKey={(p) => p.id}
      server={{
        query,
        onQueryChange,
        total,
        filters: projectFilters,
        defaultSort: "-name",
        archivable: true,
        scope,
      }}
      columns={[
        {
          id: "name",
          archivedMark: "own",
          header: t("projects:list.columns.name"),
          cell: (p) => (
            <span className="flex items-center gap-2">
              <Thumb p={p} className="size-8 shrink-0 rounded several:size-14" />
              <Link
                to="/projects/$id"
                params={{ id: p.id }}
                className={`min-w-0 wrap-anywhere ${textLink}`}
              >
                {projectName(t, p)}
              </Link>
              {p.archivedAt && <ArchivedBadge />}
              {p.offline && <RootStateBadge state="offline" />}
              {p.sourceUrl && (
                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={t("projects:list.openSource")}
                  className="shrink-0 text-muted hover:text-fg"
                >
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </span>
          ),
          sort: "name",
          filter: "name",
        },
        {
          id: "materials",
          header: t("projects:list.columns.materials"),
          cell: (p) =>
            [
              ...p.meta.materials,
              ...(p.meta.multicolor ? [t("projects:list.multicolor")] : []),
            ].join(" · "),
          filter: "material",
          filterOptions: materials.map((m) => ({ value: m, label: m })),
        },
        {
          id: "cost",
          header: t("projects:list.columns.cost"),
          numeric: true,
          cell: (p) => (p.cost == null ? t("projects:list.noSetup") : money(p.cost)),
          sort: "cost",
        },
        {
          id: "slicing",
          header: t("projects:list.columns.slicing"),
          cell: (p) =>
            p.slicing === "needed" ? (
              <span className="text-warn">{t("projects:list.slicing.needed")}</span>
            ) : p.slicing === "done" ? (
              t("projects:list.slicing.done")
            ) : (
              ""
            ),
          filter: "slicing",
          filterOptions: [
            { value: "needed", label: t("projects:list.slicing.needed") },
            { value: "done", label: t("projects:list.slicing.done") },
            { value: "none", label: t("projects:list.slicing.none") },
          ],
        },
        {
          id: "lastPrintAt",
          header: t("projects:list.columns.lastPrintAt"),
          cell: (p) => (p.lastPrintAt ? formatDate(p.lastPrintAt) : ""),
          sort: "lastPrintAt",
          filter: "lastPrintAt",
        },
        ...tagColumn,
        {
          id: "files",
          header: t("projects:list.columns.files"),
          numeric: true,
          cell: (p) =>
            p.folderPath
              ? t("projects:list.files", { count: p.meta.files.length })
              : t("projects:list.noFolder"),
        },
        archiveColumn<ProjectListItem>(t, {
          kind: "projects",
          can: "projects",
          name: (p) => projectName(t, p),
          when: (p) => p.canEdit,
        }),
      ]}
    />
  );
}

export function ProjectsPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery();
  const { status: scanStatus, start: scanStart } = useScan();
  const scanning = scanStatus?.state === "running" || scanStart.isPending;
  const { data, isError } = useListPage<ProjectListItem>(
    ["projects", "list"],
    "/api/projects",
    query,
  );
  const hasArchived = useHasArchived(["projects", "list"], "/api/projects");
  const maySetUp = useCanSettings("projects");
  const add = (
    <Link to="/projects/new" className={`${linkButton} bg-accent text-accent-fg`}>
      <Plus className="size-4" aria-hidden />
      {t("projects:list.add")}
    </Link>
  );

  return (
    <>
      <PageHeader
        title={t("nav:items.projects.label")}
        actions={
          <>
            <Write can="projects">
              <Button busy={scanning} onClick={() => scanStart.mutate()}>
                <ScanSearch className="size-4" aria-hidden />
                {t("projects:scan.start")}
              </Button>
            </Write>
            <Write can="projects">{add}</Write>
            <SettingsLink module="projects" />
          </>
        }
      />
      {isError && (
        <p role="alert" className="text-bad">
          {t("projects:loadError")}
        </p>
      )}
      <ScanPanel status={scanStatus} start={scanStart} />
      {data && !data.total && !Object.keys(query).length && !hasArchived ? (
        <EmptyState
          icon={FolderKanban}
          title={t("projects:list.emptyTitle")}
          description={t("projects:list.emptyBody")}
          action={
            // Folders are set up in the settings: manage's (6.2.0 Step 3f).
            maySetUp && (
              <Link
                to="/projects/settings"
                className={`${linkButton} border border-border bg-surface`}
              >
                {t("projects:list.settings")}
              </Link>
            )
          }
        />
      ) : (
        data && (
          <ProjectsTable
            rows={data.items}
            total={data.total}
            query={query}
            onQueryChange={setQuery}
          />
        )
      )}
    </>
  );
}
