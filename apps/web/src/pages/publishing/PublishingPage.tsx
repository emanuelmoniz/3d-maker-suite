import { PUBLICATION_STATUSES } from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "../../components/Badge.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { textLink } from "../../lib/cx.ts";
import { formatDate } from "../../lib/format.ts";
import { useUrlListQuery } from "../../lib/list.ts";
import { usePlatforms, usePublications } from "../../lib/publishing.ts";
import { PLATFORM_LABELS, STATUS_LABELS, STATUS_TONES } from "./platformLabels.ts";

export function PublishingPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery();
  const { data, isError } = usePublications();
  const platforms = usePlatforms().data ?? [];
  const statusLabel = (s: keyof typeof STATUS_LABELS) => t(STATUS_LABELS[s]);
  const platformLabel = (p: string) => {
    const key = PLATFORM_LABELS[p];
    return key ? t(key) : p;
  };

  return (
    <>
      <PageHeader title={t("nav:items.publishing.label")} />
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
        />
      ) : (
        data && (
          <DataTable
            label={t("publishing:list.table")}
            rows={data}
            rowKey={(r) => r.id}
            defaultSort="-updatedAt"
            client={{ query, onQueryChange: setQuery }}
            columns={[
              {
                id: "number",
                header: t("publishing:list.columns.number"),
                cell: (r) => r.projectNumber ?? "",
                sortValue: (r) => r.projectNumber ?? 0,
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
            ]}
          />
        )
      )}
    </>
  );
}
