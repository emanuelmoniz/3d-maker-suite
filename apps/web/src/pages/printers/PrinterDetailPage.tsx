import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ImageOff } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { type DateRange, DateRangePicker } from "../../components/DateRangePicker.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { StatCard } from "../../components/StatCard.tsx";
import { Write } from "../../components/Write.tsx";
import { useKnownAccessories } from "../../lib/accessories.ts";
import { imageUrl, useModelInfo } from "../../lib/catalog.ts";
import { useKnownSpools } from "../../lib/filament.ts";
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatEnergy,
  formatNumber,
} from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { usePrinterStatus } from "../../lib/printerStatus.ts";
import {
  photoUrl,
  printerName,
  usePrinter,
  usePrinterStats,
  useRemovePhoto,
  useUploadPhoto,
  useUsage,
} from "../../lib/printers.ts";
import { MaintenanceHistory } from "../maintenance/MaintenanceHistory.tsx";
import { Comments } from "./Comments.tsx";
import { ConnectionSection } from "./ConnectionSection.tsx";
import { useCostInfo } from "./CostFields.tsx";
import { LoadedSpools } from "./LoadedSpools.tsx";
import { PrinterAccessories } from "./PrinterAccessories.tsx";
import { PrinterStatusCard } from "./PrinterStatusCard.tsx";
import { StateBadge } from "./StateBadge.tsx";
import { UsageDialog } from "./UsageDialog.tsx";

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export const linkButton =
  "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2";

/** Photo with upload/remove, for printers and accessories. `own` = it has a photo of its own to remove. */
export function Photo({
  src,
  alt,
  own,
  onUpload,
  onRemove,
}: {
  src: string | null;
  alt: string;
  own: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid content-start gap-2">
      {src ? (
        <img
          src={src}
          alt={alt}
          className="aspect-square w-full rounded-md border border-border object-cover"
        />
      ) : (
        <div className="grid aspect-square w-full place-items-center rounded-md border border-dashed border-border text-muted">
          <span className="grid justify-items-center gap-1">
            <ImageOff className="size-6" aria-hidden />
            {t("printers:detail.photo.empty")}
          </span>
        </div>
      )}
      <Write can="printers" level="manage">
        <div className="flex flex-wrap gap-2">
          <label className={`${linkButton} cursor-pointer focus-within:outline-2`}>
            {t("printers:detail.photo.upload")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
                e.target.value = "";
              }}
            />
          </label>
          {own && (
            <Button variant="ghost" onClick={onRemove}>
              {t("printers:detail.photo.remove")}
            </Button>
          )}
        </div>
      </Write>
    </div>
  );
}

export function PrinterDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data: printer, isError } = usePrinter(id);
  const currency = usePreferences().data?.values.currency ?? "EUR";
  const [period, setPeriod] = useState<DateRange>({});
  const stats = usePrinterStats(id, period);
  const upload = useUploadPhoto(id);
  const removePhoto = useRemovePhoto(id);
  const models = useModelInfo();
  const costInfo = useCostInfo(printer, "printer");
  const usage = useUsage(`/api/printers/${id}`).data;
  const [correcting, setCorrecting] = useState(false);
  const allLive = usePrinterStatus().data ?? [];
  const live = allLive.find((s) => s.printerId === id);
  const accessories = useKnownAccessories();
  const spools = useKnownSpools();

  if (isError) return <ItemMissing back="/printers" />;
  if (!printer) return null;

  const none = t("printers:detail.info.none");
  const model = models.get(printer.modelId);
  // No photo of its own: show the model's picture.
  const photo = printer.photoPath
    ? photoUrl(printer)
    : model?.model.imagePath
      ? imageUrl("printer-models", model.model)
      : null;
  const s = stats.data;
  const done = s ? s.successCount + s.failedCount + s.cancelledCount : 0;
  const archived = printer.archivedAt !== null;

  return (
    <>
      <PageHeader
        title={printerName(t, printer)}
        backTo={{ to: "/printers" }}
        description={
          <>
            {model?.label} {archived && <ArchivedBadge />}
          </>
        }
        actions={
          <Write can="printers" level="manage">
            <Button onClick={() => setCorrecting(true)}>{t("printers:usage.action")}</Button>
            <Link to="/printers/$id/edit" params={{ id }} className={linkButton}>
              {t("printers:detail.edit")}
            </Link>
            <ArchiveActions
              path={`/api/printers/${id}`}
              name={printerName(t, printer)}
              archived={archived}
              onDeleted={() => navigate({ to: "/printers" })}
            />
          </Write>
        }
      />
      <UsageDialog
        base={`/api/printers/${id}`}
        name={printerName(t, printer)}
        open={correcting}
        onClose={() => setCorrecting(false)}
      />
      {(upload.isError || removePhoto.isError) && (
        <p role="alert" className="mb-4 text-bad">
          {t("printers:detail.actionError")}
        </p>
      )}

      <div className="grid gap-4">
        {live && (
          <PrinterStatusCard
            status={live}
            name={printerName(t, printer)}
            accessories={accessories}
            spools={spools}
          />
        )}
        <section className="grid gap-5 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[14rem_1fr] sm:p-5">
          <Photo
            src={photo}
            alt={t("printers:detail.photo.alt", { name: printerName(t, printer) })}
            own={printer.photoPath !== null}
            onUpload={(file) => upload.mutate(file)}
            onRemove={() => removePhoto.mutate()}
          />
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
              {t("printers:detail.info.title")}
              <StateBadge state={printer.state} />
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Info label={t("printers:detail.info.serial")}>{printer.serial ?? none}</Info>
              {/* Lifetime: logged prints plus corrections. */}
              {usage && (
                <>
                  <Info label={t("printers:usage.totalPrints")}>{formatNumber(usage.prints)}</Info>
                  <Info label={t("printers:usage.totalTime")}>
                    {formatDuration(usage.runtimeSec)}
                  </Info>
                </>
              )}
              <Info label={t("printers:detail.info.power")}>
                {printer.powerW === null
                  ? none
                  : t("printers:detail.info.powerValue", { value: printer.powerW })}
              </Info>
              <Info label={t("printers:detail.info.purchased")}>
                {printer.purchasedAt ? formatDate(printer.purchasedAt) : none}
              </Info>
              <Info label={t("printers:detail.info.price")}>
                {printer.purchasePrice === null
                  ? none
                  : formatCurrency(printer.purchasePrice / 100, currency)}
              </Info>
              <Info label={t("printers:detail.info.warranty")}>
                {printer.warrantyEndsAt ? formatDate(printer.warrantyEndsAt) : none}
              </Info>
              <Info label={t("printers:detail.info.warrantyNotes")}>
                {printer.warrantyNotes ?? none}
              </Info>
              {costInfo.map((r) => (
                <Info key={r.label} label={r.label}>
                  {r.value}
                </Info>
              ))}
            </dl>
          </div>
        </section>

        {!archived && <ConnectionSection printerId={id} live={allLive} />}

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">{t("printers:detail.stats.title")}</h2>
            <DateRangePicker value={period} onChange={setPeriod} />
          </div>
          {stats.isError && (
            <p role="alert" className="text-bad">
              {t("printers:detail.stats.error")}
            </p>
          )}
          {s && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label={t("printers:detail.stats.prints")}
                value={formatNumber(s.printCount)}
              />
              <StatCard
                label={t("printers:detail.stats.time")}
                value={formatDuration(s.totalSec)}
              />
              <StatCard
                label={t("printers:detail.stats.energy")}
                value={formatEnergy(s.energyWh / 1000)}
              />
              <StatCard
                label={t("printers:detail.stats.successRate")}
                value={done ? formatNumber(s.successCount / done, { style: "percent" }) : none}
                hint={t(
                  s.unknownCount
                    ? "printers:detail.stats.successHintUnknown"
                    : "printers:detail.stats.successHint",
                  {
                    success: s.successCount,
                    failed: s.failedCount,
                    cancelled: s.cancelledCount,
                    unknown: s.unknownCount,
                  },
                )}
              />
            </div>
          )}
        </section>

        {!archived && <LoadedSpools printerId={id} live={live} />}

        <PrinterAccessories printerId={id} />

        <MaintenanceHistory printerId={id} />

        <Comments base={`/api/printers/${id}`} />
      </div>
    </>
  );
}
