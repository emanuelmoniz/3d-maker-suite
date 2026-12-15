import type { PrinterState, PrinterStatus } from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { cx, textLink } from "../../lib/cx.ts";
import { formatDuration, formatNumber, formatTime, formatWeight } from "../../lib/format.ts";
import { slotName } from "../../lib/printerStatus.ts";

// Literal keys so `pnpm i18n:check` sees them.
const STATES: Record<PrinterState, string> = {
  offline: "printers:status.states.offline",
  idle: "printers:status.states.idle",
  preparing: "printers:status.states.preparing",
  printing: "printers:status.states.printing",
  paused: "printers:status.states.paused",
  finished: "printers:status.states.finished",
  cancelled: "printers:status.states.cancelled",
  error: "printers:status.states.error",
};
const DOT: Record<PrinterState, string> = {
  offline: "bg-border",
  idle: "bg-muted",
  preparing: "bg-warn",
  printing: "bg-accent",
  paused: "bg-warn",
  finished: "bg-ok",
  cancelled: "bg-muted",
  error: "bg-bad",
};
/** The color the printed layers take: what happened to the print. */
const LAYERS: Partial<Record<PrinterState, string>> = {
  finished: "bg-ok",
  cancelled: "bg-muted",
  error: "bg-bad",
};
/** A unit's status on its heading: what it does now, in the printer's words. */
const UNIT_STATUS = {
  idle: { label: "printers:status.states.idle", dot: "bg-muted" },
  inUse: { label: "printers:status.inUse", dot: "bg-accent" },
  drying: { label: "printers:status.drying", dot: "bg-warn" },
} as const;
/** Lines in the layer stack. */
const LINES = 12;
const RUNNING = new Set<PrinterState>(["preparing", "printing", "paused"]);

const celsius = (n: number) =>
  formatNumber(n, { style: "unit", unit: "celsius", maximumFractionDigits: 0 });

/**
 * The print growing on the bed: thin lines filled from the bottom, as far as it got. By layer when
 * the printer counts them (a share of the model), else by its percent.
 */
function LayerStack({ status }: { status: PrinterStatus["snapshot"] }) {
  const { t } = useTranslation();
  const job = status.job;
  const share =
    job?.layer != null && job.totalLayers
      ? job.layer / job.totalLayers
      : job?.progress != null
        ? job.progress / 100
        : status.state === "finished"
          ? 1
          : 0;
  const filled = Math.round(Math.min(1, share) * LINES);
  const tone = LAYERS[status.state] ?? "bg-accent";
  const printing = status.state === "printing";
  const text =
    job?.layer != null && job.totalLayers
      ? t("printers:status.layer", { layer: job.layer, total: job.totalLayers })
      : formatNumber(share, { style: "percent" });
  return (
    <div
      role="progressbar"
      aria-label={t("printers:status.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={text}
      className="flex h-20 w-14 shrink-0 flex-col-reverse gap-0.5 rounded-md bg-surface-2 p-1.5"
    >
      {/* The bed, then the layers printed so far on it. */}
      <span className="h-1 shrink-0 rounded-full bg-muted" />
      {Array.from({ length: filled }, (_, i) => (
        <span
          key={i}
          className={cx(
            "mx-1 h-0.75 shrink-0 rounded-full",
            tone,
            // The layer being laid down now.
            printing && i === filled - 1 && "animate-pulse motion-reduce:animate-none",
          )}
        />
      ))}
    </div>
  );
}

type Snapshot = PrinterStatus["snapshot"];
/** Accessories by their serial, lower case: a unit the printer reports is named after its own. */
export type KnownAccessories = Map<string, { id: string; name: string }>;
/** Spools by id: a slot's matched spool shows by its name, with what is left. */
export type KnownSpools = Map<string, { name: string; remainingGrams: number | null }>;

/**
 * The spools in some slots: color and material, or the matched spool by name (linked) and what is
 * left; the one feeding now outlined.
 */
function Slots({
  slots,
  loaded = [],
  spools,
}: {
  slots: Snapshot["slots"];
  loaded?: PrinterStatus["loaded"];
  spools: KnownSpools;
}) {
  const { t } = useTranslation();
  if (!slots.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("printers:status.slots")}>
      {slots.map((slot) => (
        <li
          key={slot.slot}
          className={cx(
            "flex items-center gap-1.5 rounded-md border px-2 py-0.5",
            slot.active ? "border-accent" : "border-border",
          )}
        >
          <span
            aria-hidden
            className="size-3 rounded-full border border-border"
            style={{ backgroundColor: slot.colorHex ?? "transparent" }}
          />
          <SlotSpool
            id={loaded?.find((l) => l.slot === slot.slot)?.spoolId}
            spools={spools}
            material={slot.material ?? t("printers:status.unknownMaterial")}
          />
          {slot.active && <span className="sr-only">{t("printers:status.feeding")}</span>}
        </li>
      ))}
    </ul>
  );
}

/** A slot's matched spool, by name with a link and what is left; else its material. */
function SlotSpool({
  id,
  spools,
  material,
}: {
  id?: string;
  spools: KnownSpools;
  material: string;
}) {
  const { t } = useTranslation();
  const spool = id ? spools.get(id) : undefined;
  if (!id || !spool) return material;
  return (
    <>
      <Link to="/filament/spools/$id" params={{ id }} className={textLink}>
        {spool.name}
      </Link>
      <span className="shrink-0 whitespace-nowrap text-muted">
        {t("printers:status.spoolLeft", { weight: formatWeight(spool.remainingGrams) })}
      </span>
    </>
  );
}

/** The spool units a snapshot knows of: those holding a spool, measuring, or reported as parts. */
const unitIds = (s: Snapshot) =>
  [
    ...new Set([
      ...s.slots.flatMap((x) => (x.unit != null ? [x.unit] : [])),
      ...(s.units ?? []).map((u) => u.id),
      ...(s.modules ?? []).flatMap((m) => (m.unit != null ? [m.unit] : [])),
    ]),
  ].sort((a, b) => a - b);

/**
 * One spool unit (an AMS): named and linked as its accessory, else as the printer names it, else
 * by its number; what it measures inside, and its spools.
 */
function SpoolUnit({
  id,
  snapshot: s,
  accessories,
  loaded,
  spools,
  className,
}: {
  id: number;
  snapshot: Snapshot;
  accessories: KnownAccessories;
  loaded?: PrinterStatus["loaded"];
  spools: KnownSpools;
  className?: string;
}) {
  const { t } = useTranslation();
  const heading = useId();
  const module = s.modules?.find((m) => m.unit === id);
  const accessory = module && accessories.get(module.serial.toLowerCase());
  const u = s.units?.find((x) => x.id === id);
  const unitSlots = s.slots.filter((x) => x.unit === id);
  // What the unit is doing, like the printer's state: drying while it dries its spools, feeding
  // the print while it does, idle otherwise.
  const status =
    u?.drying != null
      ? "drying"
      : s.state === "printing" && unitSlots.some((x) => x.active)
        ? "inUse"
        : "idle";
  return (
    <section aria-labelledby={heading} className={cx("grid content-start gap-2", className)}>
      <div className="flex items-start justify-between gap-2">
        <h4 id={heading} className="min-w-0 font-medium wrap-anywhere">
          {accessory ? (
            <Link to="/printers/accessories/$id" params={{ id: accessory.id }} className={textLink}>
              {accessory.name}
            </Link>
          ) : (
            (module?.name ??
            (id < 128 ? t("printers:status.unit", { n: id + 1 }) : slotName(t, id)))
          )}
        </h4>
        <p className="flex shrink-0 items-center gap-1.5 font-medium">
          <span className={cx("size-2 rounded-full", UNIT_STATUS[status].dot)} aria-hidden />
          {t(UNIT_STATUS[status].label)}
        </p>
      </div>
      {u && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1">
          {(u.humidityPct != null || u.humidityLevel != null) && (
            <div className="flex gap-1.5">
              <dt className="text-muted">{t("printers:status.humidity")}</dt>
              <dd>
                {u.humidityPct != null
                  ? formatNumber(u.humidityPct / 100, { style: "percent" })
                  : t("printers:status.humidityLevel", { level: u.humidityLevel })}
              </dd>
            </div>
          )}
          {u.temperature != null && (
            <div className="flex gap-1.5">
              <dt className="text-muted">{t("printers:status.unitTemperature")}</dt>
              <dd>{celsius(u.temperature)}</dd>
            </div>
          )}
          {u.drying && (
            <div className="flex gap-1.5">
              <dt className="text-muted">{t("printers:status.drying")}</dt>
              <dd>
                {u.drying.targetTemperature != null
                  ? t("printers:status.dryingLeftAt", {
                      temperature: celsius(u.drying.targetTemperature),
                      left: formatDuration(u.drying.remainingMin * 60),
                    })
                  : t("printers:status.dryingLeft", {
                      left: formatDuration(u.drying.remainingMin * 60),
                    })}
              </dd>
            </div>
          )}
        </dl>
      )}
      <Slots slots={unitSlots} loaded={loaded} spools={spools} />
    </section>
  );
}

/** The state as a colored dot and its name. */
function PrinterStateLabel({ state }: { state: PrinterState }) {
  const { t } = useTranslation();
  return (
    <p aria-live="polite" className="flex shrink-0 items-center gap-1.5 font-medium">
      <span className={cx("size-2 rounded-full", DOT[state])} aria-hidden />
      {t(STATES[state])}
    </p>
  );
}

/** What one printer is doing now: state, how far, when it's done, temperatures and filament. */
export function PrinterStatusCard({
  status: { printerId, snapshot: s, via, loaded },
  name,
  link = false,
  accessories,
  spools,
}: {
  status: PrinterStatus;
  name: string;
  accessories: KnownAccessories;
  spools: KnownSpools;
  /** Its name links to the printer's page (the dashboard). */
  link?: boolean;
}) {
  const { t } = useTranslation();
  const heading = useId();
  const job = RUNNING.has(s.state) || s.state in LAYERS ? s.job : undefined;
  const offline = s.state === "offline";
  const doneAt = job?.etaSec != null ? Date.parse(s.at) + job.etaSec * 1000 : null;
  const temps = [
    {
      label: t("printers:status.nozzle"),
      now: s.temperatures?.nozzle,
      to: s.temperatures?.nozzleTarget,
    },
    { label: t("printers:status.bed"), now: s.temperatures?.bed, to: s.temperatures?.bedTarget },
    { label: t("printers:status.chamber"), now: s.temperatures?.chamber, to: undefined },
  ].filter((x) => x.now != null && !offline);
  const units = offline ? [] : unitIds(s);
  // The spools outside any unit (Bambu's back spool) are the printer's own.
  const own = s.slots.filter((x) => x.unit == null);

  return (
    <article
      aria-labelledby={heading}
      className={cx("rounded-lg border border-border bg-surface p-4", offline && "text-muted")}
    >
      {/*
       * One column, or from `lg` the printer on the left and its units on the right. By the
       * window, not the card: the sidebar narrows at `lg`, so the card's own width would cross
       * the line twice while resizing.
       */}
      <div className={cx("grid gap-4", units.length > 0 && "lg:grid-cols-2")}>
        <div className="grid content-start gap-3">
          <div className="flex gap-4">
            <LayerStack status={s} />
            <div className="grid min-w-0 flex-1 content-start gap-1">
              <div className="flex items-start justify-between gap-2">
                <h3 id={heading} className="min-w-0 font-semibold wrap-anywhere">
                  {link ? (
                    <Link to="/printers/$id" params={{ id: printerId }} className={textLink}>
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                </h3>
                <PrinterStateLabel state={s.state} />
              </div>
              {job?.title && <p className="truncate text-muted">{job.title}</p>}
              {job && RUNNING.has(s.state) && (
                <p>
                  {job.etaSec != null && doneAt != null
                    ? t("printers:status.eta", {
                        left: formatDuration(job.etaSec),
                        time: formatTime(doneAt),
                      })
                    : job.progress != null &&
                      formatNumber(job.progress / 100, { style: "percent" })}
                </p>
              )}
              {s.state === "error" && job?.failureReason && (
                <p className="text-bad wrap-anywhere">{job.failureReason}</p>
              )}
              {offline && (
                <p>
                  {via && !via.online
                    ? t("printers:status.connectorOffline", { machine: via.deviceName })
                    : t("printers:status.offlineHint")}
                </p>
              )}
              {via?.online && !offline && (
                <p className="text-muted wrap-anywhere">
                  {t("printers:status.through", { machine: via.deviceName })}
                </p>
              )}
            </div>
          </div>

          {temps.length > 0 && (
            <dl className="flex flex-wrap gap-x-5 gap-y-1">
              {temps.map((x) => (
                <div key={x.label} className="flex gap-1.5">
                  <dt className="text-muted">{x.label}</dt>
                  <dd>
                    {x.to
                      ? t("printers:status.temperature", {
                          now: celsius(x.now ?? 0),
                          target: celsius(x.to),
                        })
                      : celsius(x.now ?? 0)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <Slots slots={own} loaded={loaded} spools={spools} />
        </div>
        {units.length > 0 && (
          <div className="grid content-start gap-3 lg:border-border lg:border-l lg:pl-4">
            {units.map((id) => (
              <SpoolUnit
                key={id}
                id={id}
                snapshot={s}
                accessories={accessories}
                loaded={loaded}
                spools={spools}
                className="border-border border-t pt-3 lg:first:border-t-0 lg:first:pt-0"
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
