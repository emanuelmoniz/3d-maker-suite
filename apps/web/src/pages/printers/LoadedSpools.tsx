import {
  type FilamentPreset,
  PRINT_MAX_SLOTS,
  type PrinterStatus,
  presetForCode,
  type Spool,
  samePreset,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { Lightbulb, Plus, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { Section } from "../../components/Section.tsx";
import { Swatch } from "../../components/Swatch.tsx";
import { ApiError } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { spoolName, useFilamentPresets, useLoadSpool, useSpools } from "../../lib/filament.ts";
import { formatWeight } from "../../lib/format.ts";
import { slotName, useReadPrinter } from "../../lib/printerStatus.ts";
import { NewSpoolDialog } from "../filament/NewSpoolDialog.tsx";

/** How long "Read just now" stays. */
const READ_MS = 5000;

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

type Reading = PrinterStatus["snapshot"]["slots"][number];
/**
 * A spool you pick whose colour isn't the slot's, or whose filament preset isn't the one set for
 * the slot (6.5.0 Step 12f): whether it takes the slot's.
 */
type Picked = {
  slot: number;
  label: string;
  spool: Spool;
  colorHex?: string;
  preset?: FilamentPreset;
};

/**
 * The spool in each slot (ADR-0015): a new print on a slot charges it. The slots the printer
 * reports, those with a spool, and at least one; slots of a unit up to the last of them. A printer
 * that reads its slots loads its spools itself (Step 19b), or suggests one where several fit, and
 * can be asked to report them again (**Read from printer**). A slot it reads with no spool can
 * have one picked, or a new one added from what it reads (6.5.0 Step 12d).
 */
export function LoadedSpools({ printerId, live }: { printerId: string; live?: PrinterStatus }) {
  const { t } = useTranslation();
  const can = useCan("printers.loadSpools");
  const canEditSpools = useCan("filament");
  const load = useLoadSpool(printerId);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [takeColor, setTakeColor] = useState(true);
  const [takePreset, setTakePreset] = useState(true);
  const [adding, setAdding] = useState<{ slot: number; r: Reading } | null>(null);
  const spools = (useSpools().data?.items ?? []).filter(
    (s) => !s.archivedAt && s.status !== "empty",
  );
  const presets = useFilamentPresets().data?.items ?? [];
  /** The slicer's filament id of a spool's preset; none for no preset or one not known. */
  const codeOf = (s: Spool) => presets.find((p) => p.id === s.presetId)?.presetCode;
  const reported = live?.snapshot.slots ?? [];
  const suggestions = live?.suggestions ?? [];
  const [more, setMore] = useState(0);
  const read = useReadPrinter();
  const { isSuccess: justRead, reset } = read;
  useEffect(() => {
    if (!justRead) return;
    const timer = window.setTimeout(reset, READ_MS);
    return () => window.clearTimeout(timer);
  }, [justRead, reset]);
  const used = [...reported.map((s) => s.slot)];
  for (const s of spools) if (s.loadedPrinterId === printerId) used.push(s.loadedSlot ?? 0);
  // A unit's slots are counted from 0; one of its own (128 and up, the back spool) stands alone.
  const unit = used.filter((s) => s < PRINT_MAX_SLOTS);
  // A printer with only a spool of its own (an A1 without an AMS) shows only that one.
  const first = unit.length ? Math.max(...unit) + 1 : used.length ? 0 : 1;
  const count = Math.min(first + more, PRINT_MAX_SLOTS);
  const slots = [
    ...Array.from({ length: count }, (_, i) => i),
    ...[...new Set(used.filter((s) => s >= PRINT_MAX_SLOTS))].sort((a, b) => a - b),
  ];

  return (
    <Section
      title={t("printers:loaded.title")}
      action={
        can && (
          <span className="flex flex-wrap items-center justify-end gap-2">
            {live?.canRead && (
              <>
                <span role="status" aria-live="polite" className="text-muted text-sm">
                  {justRead && t("printers:loaded.readDone")}
                </span>
                <Button
                  variant="ghost"
                  busy={read.isPending}
                  onClick={() => read.mutate(printerId)}
                >
                  <RefreshCw className="size-4" aria-hidden />
                  {t("printers:loaded.read")}
                </Button>
              </>
            )}
            {count < PRINT_MAX_SLOTS && (
              <Button variant="ghost" onClick={() => setMore((n) => n + 1)}>
                <Plus className="size-4" aria-hidden />
                {t("printers:loaded.addSlot")}
              </Button>
            )}
          </span>
        )
      }
    >
      <HintIcon text={t("printers:loaded.description")} />
      {load.isError && (
        <p role="alert" className="mb-3 text-bad">
          {t("printers:loaded.error")}
        </p>
      )}
      {read.isError && (
        <p role="alert" className="mb-3 text-bad">
          {t(
            read.error instanceof ApiError && read.error.code === "printer_busy"
              ? "integrations:errors.busy"
              : read.error instanceof ApiError && read.error.code === "printer_offline"
                ? "printers:loaded.readOffline"
                : "printers:loaded.readFailed",
          )}
        </p>
      )}
      <ul className="grid gap-3">
        {slots.map((slot) => {
          // What the printer physically reads there: a job file's colour (Moonraker) is no spool.
          const r = reported.find((s) => s.slot === slot);
          const inTray = live?.snapshot.physicalSlots ? r : undefined;
          const spool = spools.find(
            (s) => s.loadedPrinterId === printerId && s.loadedSlot === slot,
          );
          const idea = spool
            ? undefined
            : spools.find((s) => s.id === suggestions.find((x) => x.slot === slot)?.spoolId);
          const label = slotName(t, slot);
          // The spools that are what the printer reads first (material, colour and the preset when
          // both have one), then those of its material.
          const rank = (s: Spool) => {
            const material = same(s.material, r?.material);
            const color = material && same(s.colorHex, r?.colorHex);
            return (
              Number(material) +
              Number(color) +
              Number(color && samePreset(codeOf(s), r?.presetCode))
            );
          };
          const options = [...spools].sort((a, b) => rank(b) - rank(a));
          // The Catalog's preset for the filament preset set for the slot.
          const slotPreset = presetForCode(
            presets.filter((p) => !p.archivedAt),
            inTray?.presetCode,
          );
          const pick = (id: string) => {
            const s = spools.find((x) => x.id === id);
            // Another colour than the slot reads, or another preset than the one set for it: it may
            // take the slot's, so it loads by itself next time.
            const color =
              inTray?.colorHex && s && !same(s.colorHex, inTray.colorHex)
                ? inTray.colorHex
                : undefined;
            const code = s && codeOf(s);
            const preset =
              slotPreset && code && !samePreset(code, inTray?.presetCode) ? slotPreset : undefined;
            if (s && canEditSpools && (color || preset)) {
              setTakeColor(true);
              setTakePreset(true);
              return setPicked({ slot, label, spool: s, colorHex: color, preset });
            }
            load.mutate({ slot, spoolId: id || null });
          };
          const option = (s: Spool) =>
            t("prints:form.spoolOption", {
              name: spoolName(t, s),
              weight: formatWeight(s.remainingGrams),
            });
          return (
            <li key={slot} className="grid items-center gap-2 sm:grid-cols-[7rem_10rem_1fr_auto]">
              <span className="font-medium">{label}</span>
              <span className="flex items-center gap-1.5 text-muted">
                {r?.colorHex && (
                  <span
                    aria-hidden
                    className="size-3 rounded-full border border-border"
                    style={{ backgroundColor: r.colorHex }}
                  />
                )}
                {r?.material ?? (r ? t("printers:status.unknownMaterial") : "")}
              </span>
              <div className="grid gap-1">
                {can ? (
                  <Combobox
                    aria-label={t("printers:loaded.pick", { slot: label })}
                    value={spool?.id ?? ""}
                    disabled={load.isPending}
                    onChange={pick}
                    options={[
                      { value: "", label: t("printers:loaded.none") },
                      ...options.map((s) => ({ value: s.id, color: s.colorHex, label: option(s) })),
                    ]}
                  />
                ) : spool ? (
                  <Link to="/filament/spools/$id" params={{ id: spool.id }} className={textLink}>
                    {spoolName(t, spool)}
                  </Link>
                ) : (
                  <span className="text-muted">{t("printers:loaded.none")}</span>
                )}
                {spool?.loadedBy === "printer" && (
                  <span className="text-muted text-sm">{t("printers:loaded.byPrinter")}</span>
                )}
                {/* A suggestion, apart from the value, so it can't be read as the loaded spool. */}
                {idea && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border px-2 py-1 text-sm">
                    <Lightbulb className="size-4 shrink-0 text-muted" aria-hidden />
                    <Swatch hex={idea.colorHex} />
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      {t("printers:loaded.suggested", { name: option(idea) })}
                    </span>
                    {can && (
                      <Button
                        variant="ghost"
                        disabled={load.isPending}
                        aria-label={t("printers:loaded.acceptSlot", {
                          slot: label,
                          name: spoolName(t, idea),
                        })}
                        onClick={() => load.mutate({ slot, spoolId: idea.id })}
                      >
                        {t("printers:loaded.accept")}
                      </Button>
                    )}
                  </div>
                )}
              </div>
              {can && spool ? (
                <Button
                  variant="ghost"
                  disabled={load.isPending}
                  aria-label={t("printers:loaded.clearSlot", { slot: label })}
                  onClick={() => load.mutate({ slot, spoolId: null })}
                >
                  {t("printers:loaded.clear")}
                </Button>
              ) : can && canEditSpools && inTray?.material ? (
                <Button
                  variant="ghost"
                  aria-label={t("printers:loaded.addFromSlotIn", { slot: label })}
                  onClick={() => setAdding({ slot, r: inTray })}
                >
                  <Plus className="size-4" aria-hidden />
                  {t("printers:loaded.addFromSlot")}
                </Button>
              ) : (
                <span />
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!picked}
        title={
          picked
            ? t("printers:loaded.colorTitle", {
                name: spoolName(t, picked.spool),
                slot: picked.label,
              })
            : ""
        }
        description={t(
          picked?.colorHex && picked.preset
            ? "printers:loaded.colorPresetDescription"
            : picked?.preset
              ? "printers:loaded.presetDescription"
              : "printers:loaded.colorDescription",
        )}
        confirmLabel={t("printers:loaded.load")}
        busy={load.isPending}
        onCancel={() => setPicked(null)}
        onConfirm={() => {
          if (!picked) return;
          load.mutate(
            {
              slot: picked.slot,
              spoolId: picked.spool.id,
              ...(picked.colorHex && { useSlotColor: takeColor }),
              ...(picked.preset && { useSlotPreset: takePreset }),
            },
            { onSettled: () => setPicked(null) },
          );
        }}
      >
        {picked?.colorHex && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-accent"
              checked={takeColor}
              onChange={(e) => setTakeColor(e.target.checked)}
            />
            <Swatch hex={picked.colorHex} />
            {t("printers:loaded.useSlotColor", { color: picked.colorHex })}
          </label>
        )}
        {picked?.preset && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-accent"
              checked={takePreset}
              onChange={(e) => setTakePreset(e.target.checked)}
            />
            {t("printers:loaded.useSlotPreset", { name: picked.preset.name })}
          </label>
        )}
      </ConfirmDialog>
      <NewSpoolDialog
        open={
          adding && {
            colorHex: adding.r.colorHex,
            filament: adding.r.material,
            presetCode: adding.r.presetCode,
          }
        }
        onClose={() => setAdding(null)}
        onSaved={(s) => adding && load.mutate({ slot: adding.slot, spoolId: s.id })}
      />
    </Section>
  );
}
