import type { ProjectListItem, Spool } from "@3d-maker-suite/core";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { CopyButton } from "../../components/CopyButton.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { Swatch } from "../../components/Swatch.tsx";
import { TagList } from "../../components/TagList.tsx";
import { Write } from "../../components/Write.tsx";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import {
  spoolName,
  useFilamentPreset,
  useForgetSpoolTag,
  useSpool,
  useUnlinkSpool,
} from "../../lib/filament.ts";
import { shownCode, useFilamentCodes } from "../../lib/filamentCodes.ts";
import { formatCurrency, formatDate, formatList, formatWeight } from "../../lib/format.ts";
import { useAdapterName } from "../../lib/integrations.ts";
import { useHasArchived, useListPage, useUrlListQuery } from "../../lib/list.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { slotName } from "../../lib/printerStatus.ts";
import { printerName, usePrinter } from "../../lib/printers.ts";
import { usePrints } from "../../lib/prints.ts";
import { useTagsEnabled, useTagsOf } from "../../lib/tags.ts";
import { PrintsTable } from "../prints/PrintsPage.tsx";
import { ProjectsTable } from "../projects/ProjectsPage.tsx";
import { AdjustDialog } from "./AdjustDialog.tsx";
import { STATUS } from "./FilamentPage.tsx";

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

/** The preset the spool keeps, linked to its page; Automatic without one. */
function SpoolPreset({ id }: { id: string | null }) {
  const { t } = useTranslation();
  const preset = useFilamentPreset(id).data;
  if (!id) return t("filament:spools.presetAuto");
  return preset ? (
    <Link to="/catalog/filament-presets/$id" params={{ id }} className={textLink}>
      {preset.name}
    </Link>
  ) : null;
}

/**
 * The codes of the Catalog color the spool keeps (ADR-0029): its barcodes as printed and its
 * filament codes. One hook call for both rows; a spool without a color shows Not set for both.
 */
function SpoolCodes({ colorId }: { colorId: string | null }) {
  const { t } = useTranslation();
  const none = t("filament:detail.none");
  const codes = useFilamentCodes(colorId ?? "").data ?? [];
  const barcodes = codes.filter((c) => c.kind === "gtin").map((c) => shownCode(c.kind, c.code));
  const articles = codes.filter((c) => c.kind === "article").map((c) => c.code);
  return (
    <>
      <Info label={t("filament:catalog.codes.kinds.gtin")}>
        {barcodes.length > 0 ? formatList(barcodes) : none}
      </Info>
      <Info label={t("filament:catalog.codes.kinds.article")}>
        {articles.length > 0 ? formatList(articles) : none}
      </Info>
    </>
  );
}

export const linkButton =
  "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2";

/** The printer slot the spool sits in, linking to the printer. */
function LoadedIn({ printerId, slot }: { printerId: string; slot: number }) {
  const { t } = useTranslation();
  const printer = usePrinter(printerId).data;
  if (!printer) return null;
  return (
    <Link to="/printers/$id" params={{ id: printerId }} className={textLink}>
      {t("filament:detail.loadedIn", { printer: printerName(t, printer), slot: slotName(t, slot) })}
    </Link>
  );
}

/** The RFID tag the spool learned from a print (ADR-0015), and a way to forget a wrong one. */
function SpoolTag({ spoolId, rfid }: { spoolId: string; rfid: string }) {
  const { t } = useTranslation();
  const forget = useForgetSpoolTag();
  return (
    <div className="grid gap-1">
      <span className="font-mono text-sm wrap-anywhere">{rfid}</span>
      <span className="text-sm text-muted">{t("filament:detail.rfidHint")}</span>
      <Write can="filament">
        <div>
          <Button onClick={() => forget.mutate(spoolId)} disabled={forget.isPending}>
            {t("filament:detail.rfidForget")}
          </Button>
        </div>
      </Write>
    </div>
  );
}

/**
 * The spool libraries the spool is in (Bambu Cloud, Spoolman), each one it can be unlinked from;
 * the others stay. Entered by hand when there is none.
 */
function SpoolSources({ spool }: { spool: Spool }) {
  const { t } = useTranslation();
  const adapterName = useAdapterName();
  const unlink = useUnlinkSpool();
  const [asked, setAsked] = useState<string>();
  if (!spool.sources.length) return <>{t("filament:detail.manual")}</>;
  const name = asked ? adapterName(asked) : "";
  return (
    <>
      <ul className="grid gap-2">
        {spool.sources.map((s) => (
          <li key={s.library} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              {s.linkedAt
                ? t("filament:detail.linkedSince", {
                    source: adapterName(s.library),
                    date: formatDate(s.linkedAt),
                  })
                : adapterName(s.library)}
            </span>
            <Write can="filament">
              <Button
                onClick={() => setAsked(s.library)}
                aria-label={t("filament:detail.unlinkFrom", { source: adapterName(s.library) })}
              >
                {t("filament:detail.unlink")}
              </Button>
            </Write>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!asked}
        title={t("filament:detail.unlinkTitle", { source: name })}
        description={t("filament:detail.unlinkBody", { source: name })}
        confirmLabel={t("filament:detail.unlink")}
        destructive
        busy={unlink.isPending}
        onCancel={() => setAsked(undefined)}
        onConfirm={() =>
          asked &&
          unlink.mutate({ id: spool.id, library: asked }, { onSuccess: () => setAsked(undefined) })
        }
      />
    </>
  );
}

/** The projects and prints that took filament from this spool, as the main lists show them. */
function SpoolUse({ spoolId }: { spoolId: string }) {
  const { t } = useTranslation();
  const [projectQuery, setProjectQuery] = useUrlListQuery("projects.");
  const [printQuery, setPrintQuery] = useUrlListQuery("prints.");
  const projects = useListPage<ProjectListItem>(["projects", "list", "spool"], "/api/projects", {
    ...projectQuery,
    spoolId,
  });
  const prints = usePrints({ ...printQuery, spoolId });
  const archivedProjects = useHasArchived(["projects", "list", "spool"], "/api/projects", {
    spoolId,
  });
  const archivedPrints = useHasArchived(["prints", "list"], "/api/prints", { spoolId });
  return (
    <>
      <section>
        <h2 className="mb-3 text-base font-semibold">{t("filament:detail.projects")}</h2>
        {projects.data &&
          (projects.data.total || Object.keys(projectQuery).length || archivedProjects ? (
            <ProjectsTable
              rows={projects.data.items}
              total={projects.data.total}
              query={projectQuery}
              onQueryChange={setProjectQuery}
              scope={{ spoolId }}
            />
          ) : (
            <p className="text-muted">{t("filament:detail.projectsNone")}</p>
          ))}
      </section>
      <section>
        <h2 className="mb-3 text-base font-semibold">{t("filament:detail.prints")}</h2>
        {prints.data &&
          (prints.data.total || Object.keys(printQuery).length || archivedPrints ? (
            <PrintsTable
              data={prints.data}
              query={printQuery}
              onQueryChange={setPrintQuery}
              scope={{ spoolId }}
            />
          ) : (
            <p className="text-muted">{t("filament:detail.printsNone")}</p>
          ))}
      </section>
    </>
  );
}

export function SpoolDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data: spool, isError } = useSpool(id);
  const currency = usePreferences().data?.values.currency;
  const tagsOf = useTagsOf("spool");
  const tagsOn = useTagsEnabled();
  const canReadCatalog = useCan("catalog", "read");
  const [adjusting, setAdjusting] = useState(false);

  if (isError) return <ItemMissing back="/filament" />;
  if (!spool) return null;

  const none = t("filament:detail.none");
  const title = spoolName(t, spool);
  const archived = spool.archivedAt !== null;

  return (
    <>
      <PageHeader
        title={title}
        description={t(STATUS[spool.status])}
        backTo={{ to: "/filament" }}
        actions={
          <Write can="filament">
            <Link to="/filament/spools/$id/edit" params={{ id }} className={linkButton}>
              {t("filament:detail.edit")}
            </Link>
            <Button onClick={() => setAdjusting(true)}>{t("filament:spools.adjust")}</Button>
            <ArchiveActions
              path={`/api/filament/spools/${id}`}
              name={title}
              archived={archived}
              onDeleted={() => navigate({ to: "/filament" })}
            />
          </Write>
        }
      />
      {/* The container gives the cards their space; none of them brings an outer margin. */}
      <div className="grid grid-cols-1 gap-6">
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <Swatch hex={spool.colorHex} />
            {t("filament:detail.title")}
            {archived && <ArchivedBadge />}
          </h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Info label={t("filament:spools.number")}>{spool.number}</Info>
            <Info label={t("filament:spools.brand")}>{spool.brand || none}</Info>
            <Info label={t("filament:spools.material")}>{spool.material}</Info>
            <Info label={t("filament:spools.filamentName")}>{spool.name ?? none}</Info>
            <Info label={t("filament:spools.preset")}>
              <SpoolPreset id={spool.presetId} />
            </Info>
            <Info label={t("filament:spools.colorName")}>
              {spool.colorId !== null && canReadCatalog ? (
                <Link
                  to="/filament/colors/$id/edit"
                  params={{ id: spool.colorId }}
                  className={textLink}
                >
                  {spool.colorName ?? spool.colorHex}
                </Link>
              ) : (
                (spool.colorName ?? none)
              )}
            </Info>
            <Info label={t("filament:spools.color")}>
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{spool.colorHex}</span>
                <CopyButton value={spool.colorHex} label={t("filament:detail.copyHex")} />
              </span>
            </Info>
            <SpoolCodes colorId={spool.colorId} />
            <Info label={t("filament:spools.remaining")}>
              {t("filament:spoolImport.remainingOf", {
                remaining: formatWeight(spool.remainingGrams),
                initial: formatWeight(spool.initialGrams),
              })}
            </Info>
            <Info label={t("filament:spools.emptyWeight")}>
              {spool.emptyWeightGrams === null ? none : formatWeight(spool.emptyWeightGrams)}
            </Info>
            <Info label={t("filament:spools.price")}>
              {spool.pricePaid === null ? none : formatCurrency(spool.pricePaid / 100, currency)}
            </Info>
            <Info label={t("filament:spools.location")}>{spool.location ?? none}</Info>
            <Info label={t("filament:detail.loaded")}>
              {spool.loadedPrinterId ? (
                <LoadedIn printerId={spool.loadedPrinterId} slot={spool.loadedSlot ?? 0} />
              ) : (
                none
              )}
            </Info>
            <Info label={t("filament:detail.rfid")}>
              {spool.rfid ? (
                <SpoolTag spoolId={spool.id} rfid={spool.rfid} />
              ) : (
                t("filament:detail.rfidNone")
              )}
            </Info>
            <Info label={t("filament:spools.purchasedAt")}>
              {spool.purchasedAt ? formatDate(spool.purchasedAt) : none}
            </Info>
            <Info label={t("filament:spools.openedAt")}>
              {spool.openedAt ? formatDate(spool.openedAt) : none}
            </Info>
            <Info label={t("filament:detail.source")}>
              <SpoolSources spool={spool} />
            </Info>
            {tagsOn && (
              <Info label={t("tags:column")}>
                <TagList tags={tagsOf(spool.id)} />
              </Info>
            )}
          </dl>
        </section>
        <SpoolUse spoolId={id} />
      </div>
      <AdjustDialog
        spool={adjusting ? spool : null}
        title={title}
        onClose={() => setAdjusting(false)}
      />
    </>
  );
}
