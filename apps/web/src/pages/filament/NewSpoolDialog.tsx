import { presetForCode, type Spool } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import { useFilamentMaterials } from "../../lib/catalog.ts";
import { useFilamentPresets } from "../../lib/filament.ts";
import { SpoolForm } from "./SpoolFormPage.tsx";

/**
 * Modal: add a spool without leaving the page (a review picking spools). `open` starts it from
 * what the slot says: a colour, a filament (a material and maybe a colour), the filament preset
 * set for it (a slicer's filament id, 6.5.0 Step 12f: the Catalog's preset with it, its brand and
 * material) and the day it was open by; null closes it.
 */
export function NewSpoolDialog({
  open,
  onClose,
  onSaved,
}: {
  open: { colorHex?: string; filament?: string; presetCode?: string; openedAt?: string } | null;
  onClose: () => void;
  onSaved: (spool: Spool) => void;
}) {
  const { t } = useTranslation();
  const materials = useFilamentMaterials().data;
  const presets = useFilamentPresets();
  const preset = presetForCode(
    (presets.data?.items ?? []).filter((p) => !p.archivedAt),
    open?.presetCode,
  );
  // "PLA #ff8800": the material without the colour.
  const said = open?.filament
    ?.replace(/#[0-9a-f]{6}\b/i, "")
    .trim()
    .toLowerCase();
  const material = said
    ? (materials?.find((m) => m.name.toLowerCase() === said) ??
      materials?.find((m) => said.startsWith(m.name.toLowerCase())))
    : undefined;
  // Once the presets are in too when the slot names one, so the form starts on it.
  const ready = !!materials && (!open?.presetCode || !presets.isPending);
  return (
    <AddDialog open={!!open} title={t("filament:spools.addTitle")} onClose={onClose}>
      {/* Once the materials are in, so the form starts on the one the slot names. */}
      {open && ready && (
        <SpoolForm
          colorHex={open.colorHex}
          brandId={preset?.brandId ?? undefined}
          materialId={preset?.materialId ?? material?.id}
          presetId={preset?.id}
          openedAt={open.openedAt}
          onCancel={onClose}
          onSaved={(s) => {
            onSaved(s);
            onClose();
          }}
        />
      )}
    </AddDialog>
  );
}
