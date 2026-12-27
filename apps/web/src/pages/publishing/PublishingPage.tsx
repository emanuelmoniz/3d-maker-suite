import { PUBLICATION_STATUSES, type PublicationListItem } from "@3d-maker-suite/core";
import { Link, useNavigate } from "@tanstack/react-router";
import { ExternalLink, Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "../../components/Badge.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { DeleteBar } from "../../components/DeleteBar.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SearchPicker } from "../../components/SearchPicker.tsx";
import { Write } from "../../components/Write.tsx";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { formatDate } from "../../lib/format.ts";
import { useUrlListQuery } from "../../lib/list.ts";
import { projectName, useProjects } from "../../lib/projects.ts";
import {
  useCreatePublications,
  usePlatforms,
  usePublications,
  useRemovePublication,
} from "../../lib/publishing.ts";
import { PLATFORM_LABELS, STATUS_LABELS, STATUS_TONES } from "./platformLabels.ts";

export function PublishingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useUrlListQuery();
  const { data, isError } = usePublications();
  const platforms = usePlatforms().data ?? [];
  const projects = useProjects().data?.items ?? [];
  const create = useCreatePublications();
  const remove = useRemovePublication();
  const [adding, setAdding] = useState(false);
  const [platform, setPlatform] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<PublicationListItem | null>(null);
  const mayAdd = useCan("projects");
  // Bulk delete needs Manage on Projects, as for every bulk action (ADR-0018).
  const mayManage = useCan("projects", "manage");
  const statusLabel = (s: keyof typeof STATUS_LABELS) => t(STATUS_LABELS[s]);
  const platformLabel = (p: string) => {
    const key = PLATFORM_LABELS[p];
    return key ? t(key) : p;
  };

  // The projects that may get a listing on `platform`: editable ones without one there yet.
  const listedOn = new Set(
    (data ?? []).filter((p) => p.platform === platform).map((p) => p.projectId),
  );
  const offerable = projects.filter((p) => p.canEdit && !listedOn.has(p.id));

  const openAdd = () => {
    create.reset();
    setPlatform((p) => p || platforms[0]?.id || "");
    setPicked([]);
    setNotice(null);
    setAdding(true);
  };
  const add = (
    <Button variant="primary" onClick={openAdd}>
      <Plus className="size-4" aria-hidden />
      {t("publishing:add.button")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("nav:items.publishing.label")}
        actions={<Write can="projects">{add}</Write>}
      />
      {isError && (
        <p role="alert" className="text-bad">
          {t("publishing:loadError")}
        </p>
      )}
      {data && !data.length && !Object.keys(query).length ? (
        <EmptyState
          icon={Upload}
          title={t("publishing:list.emptyTitle")}
          description={t("publishing:list.emptyBody")}
          action={mayAdd ? add : undefined}
        />
      ) : (
        data && (
          <DataTable
            label={t("publishing:list.table")}
            rows={data}
            rowKey={(r) => r.id}
            defaultSort="-updatedAt"
            notice={notice && <p role="status">{notice}</p>}
            client={{ query, onQueryChange: setQuery }}
            select={{
              can: mayManage,
              name: (r) => r.projectName,
              when: (r) => r.canEdit,
              bar: (s) => (
                <DeleteBar
                  {...s}
                  remove={remove.mutateAsync}
                  busy={remove.isPending}
                  title={t("publishing:delete.many", { count: s.rows.length })}
                  description={t("publishing:delete.body", { count: s.rows.length })}
                />
              ),
            }}
            columns={[
              {
                id: "number",
                header: t("publishing:list.columns.number"),
                cell: (r) => r.projectNumber ?? "",
                sortValue: (r) => r.projectNumber ?? 0,
                // The # range like the other numbered lists: project 12 filters to `12..12`.
                filterValue: (r) => r.projectNumber ?? 0,
                numeric: true,
              },
              {
                id: "project",
                header: t("publishing:list.columns.project"),
                title: true,
                cell: (r) => (
                  <Link to="/publishing/$id" params={{ id: r.id }} className={textLink}>
                    <span className="wrap-anywhere">{r.projectName}</span>
                  </Link>
                ),
                sortValue: (r) => r.projectName.toLowerCase(),
                filterValue: (r) => r.projectName,
              },
              {
                id: "platform",
                header: t("publishing:list.columns.platform"),
                cell: (r) => platformLabel(r.platform),
                sortValue: (r) => platformLabel(r.platform).toLowerCase(),
                filterValue: (r) => r.platform,
                filterOptions: platforms.map((p) => ({ value: p.id, label: platformLabel(p.id) })),
              },
              {
                id: "status",
                header: t("publishing:list.columns.status"),
                cell: (r) => <Badge tone={STATUS_TONES[r.status]}>{statusLabel(r.status)}</Badge>,
                sortValue: (r) => r.status,
                filterValue: (r) => r.status,
                filterOptions: PUBLICATION_STATUSES.map((s) => ({
                  value: s,
                  label: statusLabel(s),
                })),
              },
              {
                id: "missing",
                header: t("publishing:list.columns.missing"),
                cell: (r) => (r.todo ? r.todo : ""),
                sortValue: (r) => r.todo,
                numeric: true,
              },
              {
                id: "published",
                header: t("publishing:list.columns.published"),
                cell: (r) => (r.publishedAt ? formatDate(r.publishedAt) : ""),
                sortValue: (r) => r.publishedAt ?? "",
              },
              {
                id: "site",
                header: "",
                cell: (r) =>
                  r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t("publishing:list.openSite")}
                      className="shrink-0 text-muted hover:text-fg"
                    >
                      <ExternalLink className="size-4" aria-hidden />
                    </a>
                  ) : null,
              },
              {
                id: "actions",
                header: t("common:table.actions"),
                headerCell: <span className="sr-only">{t("common:table.actions")}</span>,
                rowActions: "corner",
                cell: (r) =>
                  r.canEdit ? (
                    <span className="flex items-center justify-end gap-1">
                      <IconButton
                        label={t("publishing:delete.named", { name: r.projectName })}
                        onClick={() => {
                          remove.reset();
                          setRemoving(r);
                        }}
                      >
                        <Trash2 className="size-4 text-bad" aria-hidden />
                      </IconButton>
                    </span>
                  ) : null,
              },
            ]}
          />
        )
      )}

      <FormDialog
        open={adding}
        title={t("publishing:add.button")}
        error={create.error ? t("publishing:add.failed") : undefined}
        busy={create.isPending}
        submitDisabled={!platform || !picked.length}
        onSubmit={() =>
          create.mutate(
            { platform, projectIds: picked },
            {
              onSuccess: (r) => {
                setAdding(false);
                // One project opens its listing; several stay on the list with the result.
                if (r.created.length === 1)
                  navigate({ to: "/publishing/$id", params: { id: r.created[0] } });
                else setNotice(t("publishing:add.done", { count: r.created.length }));
              },
            },
          )
        }
        onCancel={() => setAdding(false)}
      >
        <FormField label={t("publishing:list.columns.platform")}>
          {(p) => (
            <Combobox
              {...p}
              options={platforms.map((pl) => ({ value: pl.id, label: platformLabel(pl.id) }))}
              value={platform}
              onChange={setPlatform}
            />
          )}
        </FormField>
        <SearchPicker
          browse
          label={t("publishing:add.projects")}
          options={offerable.map((pr) => ({ id: pr.id, label: projectName(t, pr) }))}
          value={picked}
          onChange={setPicked}
        />
      </FormDialog>

      <ConfirmDialog
        open={!!removing}
        title={t("publishing:delete.title", { name: removing?.projectName ?? "" })}
        description={t("publishing:delete.body", { count: 1 })}
        destructive
        busy={remove.isPending}
        confirmLabel={t("common:archive.actions.delete")}
        onConfirm={() =>
          removing &&
          remove.mutate([removing.id], {
            // The call gives the failed id back: the dialog stays open with the error.
            onSuccess: (failed) => {
              if (!failed.length) setRemoving(null);
            },
          })
        }
        onCancel={() => setRemoving(null)}
      >
        {remove.data?.includes(removing?.id ?? "") && (
          <p role="alert" className="text-bad">
            {t("common:archive.errors.generic")}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
