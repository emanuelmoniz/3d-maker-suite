import {
  SPOOL_STATUSES,
  type Spool,
  spoolFilament,
  spoolFilters,
  spoolPricePerKg,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { Plus, ScanBarcode, Spool as SpoolIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { archiveColumn } from "../../components/ArchiveActions.tsx";
import { Badge } from "../../components/Badge.tsx";
import { ColorChip } from "../../components/ColorChip.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { numberColumn } from "../../components/NumberColumn.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SettingsLink } from "../../components/SettingsLink.tsx";
import { SyncButton } from "../../components/SyncButton.tsx";
import { Write } from "../../components/Write.tsx";
import { useCatalogWithArchived } from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { spoolName } from "../../lib/filament.ts";
import { formatCurrency, formatWeight } from "../../lib/format.ts";
import { useListPage, useUrlListQuery } from "../../lib/list.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { useTagColumn } from "../../lib/tags.ts";

export const STATUS = {
  new: "filament:spools.statuses.new",
  in_use: "filament:spools.statuses.in_use",
  empty: "filament:spools.statuses.empty",
} as const;
const addClass =
  "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90";

const AddLink = ({ to, children }: { to: string; children: string }) => (
  <Write can="filament">
    <Link to={to} className={addClass}>
      <Plus className="size-4" aria-hidden />
      {children}
    </Link>
  </Write>
);

export function FilamentPage() {
  const { t } = useTranslation();
  const prefs = usePreferences().data?.values;
  // The scan page's save hands the count back through storage: the default status filter below
  // replaces the location, which would drop a router state. Read once, then gone.
  const [added] = useState(() => {
    try {
      const value = sessionStorage.getItem("scan-saved");
      if (value === null) return null;
      sessionStorage.removeItem("scan-saved");
      return Number(value);
    } catch {
      return null;
    }
  });
  const [spoolQuery, setSpoolQuery] = useUrlListQuery("spools.");
  // A fresh visit starts on the spools in play; clearing the filter later shows all.
  useEffect(() => {
    if (!Object.keys(spoolQuery).length) setSpoolQuery({ status: "new,in_use" });
  }, []);
  const spools = useListPage<Spool>(
    ["filament", "spools", "table"],
    "/api/filament/spools",
    spoolQuery,
  );
  // Archived ones too: a spool keeps the material it has.
  const materials = useCatalogWithArchived("filament-materials").data;
  const brands = useCatalogWithArchived("filament-brands").data;
  const tagColumn = useTagColumn<Spool>("spool");
  const spoolPrice = (s: Spool) => {
    const perKg = spoolPricePerKg(
      s,
      materials?.find((m) => m.id === s.materialId),
    );
    return perKg === null || s.initialGrams == null ? null : (perKg * s.initialGrams) / 1000;
  };

  return (
    <>
      <PageHeader
        title={t("nav:items.filament.label")}
        actions={<SettingsLink module="filament" />}
      />
      {spools.isError && (
        <p role="alert" className="text-bad">
          {t("filament:loadError")}
        </p>
      )}
      {added != null && (
        <p role="status" className="font-medium text-ok">
          {t("filament:scan.saved", { count: added })}
        </p>
      )}
      <div className="grid gap-8">
        <section className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">{t("filament:spools.title")}</h2>
            <span className="flex flex-wrap gap-2">
              <SyncButton types={["spools"]} readPrinters />
              <AddLink to="/filament/spools/new">{t("filament:spools.add")}</AddLink>
              <Write can="filament">
                <Link to="/filament/spools/scan" className={addClass}>
                  <ScanBarcode className="size-4" aria-hidden />
                  {t("filament:scan.link")}
                </Link>
              </Write>
            </span>
          </div>
          {spools.data && !spools.data.total && !Object.keys(spoolQuery).length ? (
            <EmptyState
              icon={SpoolIcon}
              title={t("filament:spools.emptyTitle")}
              description={t("filament:spools.emptyBody")}
            />
          ) : (
            spools.data && (
              <DataTable
                label={t("filament:spools.table")}
                rows={spools.data.items}
                rowKey={(s) => s.id}
                server={{
                  query: spoolQuery,
                  onQueryChange: setSpoolQuery,
                  total: spools.data.total,
                  filters: spoolFilters,
                  defaultSort: "remainingGrams",
                  archivable: true,
                }}
                columns={[
                  numberColumn<Spool>(t, (s, text) => (
                    <Link to="/filament/spools/$id" params={{ id: s.id }} className={textLink}>
                      {text}
                    </Link>
                  )),
                  {
                    id: "filament",
                    header: t("filament:spools.color"),
                    title: true,
                    cell: (s) => (
                      <span className="flex items-center gap-2">
                        <ColorChip hex={s.colorHex} name={s.colorName} />
                        <Link to="/filament/spools/$id" params={{ id: s.id }} className={textLink}>
                          {s.colorName || s.colorHex}
                        </Link>
                      </span>
                    ),
                    sort: "colorName",
                    filter: "filament",
                  },
                  {
                    id: "brand",
                    header: t("filament:spools.brand"),
                    cell: (s) => s.brand,
                    sort: "filament",
                    filter: "brandId",
                    filterOptions: (brands ?? []).map((b) => ({ value: b.id, label: b.name })),
                  },
                  {
                    id: "name",
                    header: t("filament:spools.filamentName"),
                    cell: (s) => spoolFilament({ material: s.material, name: s.name }),
                    sort: "name",
                    filter: "name",
                  },
                  {
                    id: "remaining",
                    header: t("filament:spools.remaining"),
                    numeric: true,
                    cell: (s) => (
                      <>
                        {s.remainingGrams != null &&
                          s.remainingGrams <= (prefs?.lowSpoolGrams ?? 0) &&
                          s.status !== "empty" && (
                            <Badge tone="warn" className="mr-2">
                              {t("filament:spools.low")}
                            </Badge>
                          )}
                        {formatWeight(s.remainingGrams)}
                      </>
                    ),
                    sort: "remainingGrams",
                    filter: "remainingGrams",
                  },
                  {
                    id: "status",
                    header: t("filament:spools.status"),
                    cell: (s) => t(STATUS[s.status]),
                    sort: "status",
                    filter: "status",
                    filterOptions: SPOOL_STATUSES.map((v) => ({ value: v, label: t(STATUS[v]) })),
                  },
                  ...tagColumn,
                  {
                    id: "price",
                    header: t("filament:spools.priceColumn"),
                    numeric: true,
                    cell: (s) => {
                      const price = spoolPrice(s);
                      if (price === null) return "";
                      const text = formatCurrency(price / 100, prefs?.currency);
                      // No price paid: estimated from the preset's price per kg.
                      return s.pricePaid === null ? (
                        <span className="text-muted" title={t("filament:spools.listPrice")}>
                          {text}
                        </span>
                      ) : (
                        text
                      );
                    },
                  },
                  archiveColumn<Spool>(t, {
                    kind: "spools",
                    can: "filament",
                    name: (s) => spoolName(t, s),
                  }),
                ]}
              />
            )
          )}
        </section>
      </div>
    </>
  );
}
