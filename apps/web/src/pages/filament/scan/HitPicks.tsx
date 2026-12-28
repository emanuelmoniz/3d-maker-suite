import type { ScanCatalogHit, ScanDatabaseHit } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { Swatch } from "../../../components/Swatch.tsx";
import { formatWeight } from "../../../lib/format.ts";

/** The colors one code fits, one radio each: **Which one is it?** and the New spool window's Find. */
export function HitPicks({
  hits,
  picked,
  onPick,
}: {
  hits: (ScanCatalogHit | ScanDatabaseHit)[];
  /** The picked hit's index, -1 for none yet. */
  picked: number;
  onPick: (index: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">{t("filament:scan.which")}</legend>
      {hits.map((hit, i) => (
        <label key={i} className="flex items-center gap-2">
          <input
            type="radio"
            name="whichHit"
            value={String(i)}
            checked={picked === i}
            onChange={() => onPick(i)}
          />
          <Swatch hex={hit.colorHex} />
          <span>
            {hit.brand
              ? t("filament:spools.filamentOption", {
                  brand: hit.brand,
                  name: hit.name,
                  color: hit.colorName,
                })
              : t("filament:spools.filamentOptionNoBrand", {
                  name: hit.name,
                  color: hit.colorName,
                })}
          </span>
          {hit.grams !== null && <span className="text-muted">{formatWeight(hit.grams)}</span>}
          {hit.refill && <span className="text-muted">{t("filament:scan.refill")}</span>}
        </label>
      ))}
    </fieldset>
  );
}
