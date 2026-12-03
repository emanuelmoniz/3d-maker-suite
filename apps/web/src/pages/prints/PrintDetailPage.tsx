import type { PrintDetail } from "@3d-maker-suite/core";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { CostBreakdown } from "../../components/CostBreakdown.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ProjectRef } from "../../components/ProjectRef.tsx";
import { TagList } from "../../components/TagList.tsx";
import { Write } from "../../components/Write.tsx";
import { useCatalogItem } from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { spoolName, useSpool } from "../../lib/filament.ts";
import { formatDateTime, formatNumber, formatWeight } from "../../lib/format.ts";
import { orderName, useOrder } from "../../lib/orders.ts";
import { useAccounting } from "../../lib/preferences.ts";
import { printerName, usePrinter } from "../../lib/printers.ts";
import { OUTCOME_TONE, printName, usePrint } from "../../lib/prints.ts";
import { useTagsEnabled, useTagsOf } from "../../lib/tags.ts";
import { Info, linkButton } from "../filament/SpoolDetailPage.tsx";
import { Duration } from "./Duration.tsx";

const OUTCOMES = {
  success: "prints:outcomes.success",
  failed: "prints:outcomes.failed",
  cancelled: "prints:outcomes.cancelled",
  unknown: "prints:outcomes.unknown",
} as const;

function PrinterLink({ id }: { id: string }) {
  const { t } = useTranslation();
  const printer = usePrinter(id).data;
  const name = printer && printerName(t, printer);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Link to="/printers/$id" params={{ id }} className={textLink}>
        {name}
      </Link>
      {printer?.archivedAt && <ArchivedBadge />}
    </span>
  );
}

function MachinePresetName({ id }: { id: string }) {
  return <>{useCatalogItem("machine-presets", id).data?.name}</>;
}

function OrderLink({ id }: { id: string }) {
  const { t } = useTranslation();
  const order = useOrder(id).data;
  return (
    <Link to="/orders/$id" params={{ id }} className={textLink}>
      {order && orderName(t, order)}
    </Link>
  );
}

function SpoolLink({ id }: { id: string }) {
  const { t } = useTranslation();
  const spool = useSpool(id).data;
  return (
    <Link to="/filament/spools/$id" params={{ id }} className={textLink}>
      {spool && spoolName(t, spool)}
    </Link>
  );
}

function Usage({ u }: { u: PrintDetail["usages"][number] }) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      {u.spoolId ? (
        <SpoolLink id={u.spoolId} />
      ) : (
        <span>
          {[u.material, u.colorHex].filter(Boolean).join(" ") || t("prints:review.unknown")}
          <span className="ml-2 text-muted">
            {t(u.dismissed ? "prints:detail.untracked" : "prints:detail.waiting")}
          </span>
        </span>
      )}
      <span className="tabular-nums">
        {u.gramsEstimated && (
          <span className="mr-1 text-muted">{t("prints:detail.estimated")}</span>
        )}
        {u.grams == null ? (
          <span className="text-muted">{t("prints:detail.gramsUnknown")}</span>
        ) : (
          formatWeight(u.grams)
        )}
        {u.gramsSource && (
          <span className="ml-2 text-muted">{t(`prints:detail.gramsFrom.${u.gramsSource}`)}</span>
        )}
      </span>
    </li>
  );
}

export function PrintDetailPage() {
  const accounting = useAccounting();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data: print, isError } = usePrint(id);
  const tagsOf = useTagsOf("print");
  const tagsOn = useTagsEnabled();

  if (isError) return <ItemMissing back="/prints" />;
  if (!print) return null;

  const none = t("filament:detail.none");

  return (
    <>
      <PageHeader
        title={printName(t, print)}
        description={
          <>
            {formatDateTime(print.startedAt)} {print.archivedAt && <ArchivedBadge />}
          </>
        }
        backTo={{ to: "/prints" }}
        actions={
          <Write can="prints">
            <Link to="/prints/$id/edit" params={{ id }} className={linkButton}>
              {t("prints:detail.edit")}
            </Link>
            <ArchiveActions
              path={`/api/prints/${id}`}
              name={printName(t, print)}
              archived={print.archivedAt !== null}
              deleteBody={t("prints:delete.body", { title: printName(t, print) })}
              onDeleted={() => navigate({ to: "/prints" })}
            />
          </Write>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <h2 className="mb-3 text-base font-semibold">{t("prints:detail.title")}</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Info label={t("prints:form.printer")}>
              <PrinterLink id={print.printerId} />
            </Info>
            <Info label={t("prints:detail.project")}>
              {print.projectId ? <ProjectRef id={print.projectId} className={textLink} /> : none}
            </Info>
            {accounting && print.orderId && (
              <Info label={t("orders:printOrder.label")}>
                <OrderLink id={print.orderId} />
              </Info>
            )}
            {print.machinePresetId && (
              <Info label={t("prints:form.machinePreset")}>
                <MachinePresetName id={print.machinePresetId} />
              </Info>
            )}
            <Info label={t("prints:form.outcome")}>
              <span className={OUTCOME_TONE[print.outcome]}>
                {t(OUTCOMES[print.outcome])}
                {print.failureReason && ` · ${print.failureReason}`}
              </span>
            </Info>
            <Info label={t("prints:form.duration")}>
              {print.durationSec == null ? (
                none
              ) : (
                <Duration print={{ ...print, durationSec: print.durationSec }} />
              )}
            </Info>
            <Info label={t("prints:form.energy")}>
              {print.energyWh == null ? none : formatNumber(print.energyWh)}
            </Info>
            <Info label={t("prints:detail.source")}>
              {print.sourceUrl ? (
                <a href={print.sourceUrl} target="_blank" rel="noreferrer" className={textLink}>
                  {t("prints:list.openDesign")}
                </a>
              ) : (
                none
              )}
            </Info>
            {tagsOn && (
              <Info label={t("tags:column")}>
                <TagList tags={tagsOf(print.id)} />
              </Info>
            )}
            <Info label={t("prints:form.notes")}>
              <span className="whitespace-pre-wrap">{print.notes ?? none}</span>
            </Info>
          </dl>
        </section>
        <div className="grid content-start gap-6">
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
            <h2 className="mb-1 text-base font-semibold">{t("prints:form.filament")}</h2>
            {print.usages.length ? (
              <ul className="divide-y divide-border">
                {print.usages.map((u) => (
                  <Usage key={u.id} u={u} />
                ))}
              </ul>
            ) : (
              <p className="text-muted">{none}</p>
            )}
          </section>
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
            <h2 className="mb-3 text-base font-semibold">{t("prints:list.columns.cost")}</h2>
            <CostBreakdown cost={print.cost} />
          </section>
        </div>
      </div>
    </>
  );
}
