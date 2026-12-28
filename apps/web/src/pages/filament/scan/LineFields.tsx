import { useTranslation } from "react-i18next";
import { DateInput } from "../../../components/DateInput.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { shownCode } from "../../../lib/filamentCodes.ts";
import { CatalogSelect } from "../CatalogSelect.tsx";
import type { ScanCode } from "./lines.ts";

/**
 * The fields of a bulk add line's Edit window (Step 5 opens the same ones for a new line): the
 * start values, `required` for the name and color name of a `manual` line, the Barcode's error and
 * hint, and `saveToCatalog` — its value shown as the checked box (`undefined` hides it), for a
 * `catalog` or `database` line with `manage`. The Brand and Material picks name themselves through
 * `onPickBrand` / `onPickMaterial`, as the window's change reads them.
 */
export function LineFields(props: {
  brandId: string | null;
  materialId: string | null;
  /** The material's name, for the empty pick's hint and the required rule. */
  material: string;
  name: string;
  colorHex: string;
  colorName: string;
  /** The Barcode field opens on the line's code, as printed. */
  code?: ScanCode;
  /** The Barcode field's text as typed, over `code`'s. */
  barcode?: string;
  initialGrams: number | string;
  price: string;
  purchased: string;
  required?: boolean;
  barcodeError?: string;
  barcodeHint?: string;
  saveToCatalog?: boolean;
  onPickBrand?: (row: { id: string; name: string } | undefined) => void;
  onPickMaterial?: (row: { id: string; name: string } | undefined) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4">
      <CatalogSelect
        kind="filament-brands"
        name="brandId"
        label={t("filament:spools.brand")}
        addLabel={t("filament:catalog.brands.add")}
        defaultValue={props.brandId}
        onPick={props.onPickBrand}
      />
      <CatalogSelect
        kind="filament-materials"
        name="materialId"
        label={t("filament:spools.material")}
        addLabel={t("filament:catalog.materials.add")}
        // The pick blocks Save only when the line has no material name to carry.
        required={!props.material}
        defaultValue={props.materialId}
        hint={
          props.materialId === null && props.material
            ? t("filament:scan.madeOnSave", { name: props.material })
            : undefined
        }
        onPick={props.onPickMaterial}
      />
      <FormField label={t("filament:spools.filamentName")}>
        {(p) => (
          <input
            {...p}
            name="name"
            required={props.required}
            className={inputClass}
            defaultValue={props.name}
          />
        )}
      </FormField>
      <FormField label={t("filament:spools.color")}>
        {(p) => (
          <input
            {...p}
            name="colorHex"
            type="color"
            className={inputClass}
            defaultValue={props.colorHex}
          />
        )}
      </FormField>
      <FormField label={t("filament:spools.colorName")}>
        {(p) => (
          <input
            {...p}
            name="colorName"
            required={props.required}
            className={inputClass}
            defaultValue={props.colorName}
          />
        )}
      </FormField>
      <FormField
        label={t("filament:catalog.codes.kinds.gtin")}
        hint={props.barcodeHint}
        error={props.barcodeError}
      >
        {(p) => (
          <input
            {...p}
            name="barcode"
            inputMode="numeric"
            autoComplete="off"
            className={inputClass}
            defaultValue={
              props.barcode ?? (props.code ? shownCode(props.code.kind, props.code.code) : "")
            }
          />
        )}
      </FormField>
      <FormField label={t("filament:spools.initial")}>
        {(p) => (
          <input
            {...p}
            name="initialGrams"
            type="number"
            min={0}
            step={0.01}
            className={inputClass}
            defaultValue={props.initialGrams}
          />
        )}
      </FormField>
      <FormField label={t("filament:spools.price")}>
        {(p) => (
          <input
            {...p}
            name="price"
            type="number"
            min={0}
            step={0.01}
            className={inputClass}
            defaultValue={props.price}
          />
        )}
      </FormField>
      <FormField label={t("filament:spools.purchasedAt")}>
        {(p) => <DateInput {...p} name="purchased" useToday defaultValue={props.purchased} />}
      </FormField>
      {props.saveToCatalog !== undefined && (
        <label className="flex items-center gap-2">
          <input type="checkbox" name="saveToCatalog" defaultChecked={props.saveToCatalog} />
          {t("filament:scan.saveToCatalog")}
        </label>
      )}
    </div>
  );
}
