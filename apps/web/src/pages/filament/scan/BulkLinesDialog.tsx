import type { FilamentBrand, FilamentMaterial } from "@3d-maker-suite/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BulkField } from "../../../components/BulkField.tsx";
import { Combobox } from "../../../components/Combobox.tsx";
import { DateInput } from "../../../components/DateInput.tsx";
import { FormDialog } from "../../../components/FormDialog.tsx";
import { inputClass } from "../../../components/FormField.tsx";
import { codeOf, type LineChange } from "./lines.ts";

type Choice = "keep" | "value" | "empty" | "yes" | "no";

const LABELS: Record<Choice, string> = {
  keep: "import:edit.keep",
  value: "import:edit.value",
  empty: "import:review.empty",
  yes: "filament:catalog.codes.yes",
  no: "filament:catalog.codes.no",
};

/** Every field of the Edit window, each on "Don't change" at first; Apply builds one `LineChange`. */
export function BulkLinesDialog({
  open,
  count,
  manage,
  brands,
  materials,
  onApply,
  onCancel,
}: {
  open: boolean;
  count: number;
  manage: boolean;
  brands: readonly FilamentBrand[];
  materials: readonly FilamentMaterial[];
  onApply: (change: LineChange) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [brandId, setBrandId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [name, setName] = useState("");
  const [colorName, setColorName] = useState("");
  const [colorHex, setColorHex] = useState("#000000");
  const [barcode, setBarcode] = useState("");
  const [price, setPrice] = useState("");
  const [purchased, setPurchased] = useState("");
  const [grams, setGrams] = useState("");
  const [barcodeError, setBarcodeError] = useState<string>();
  const choice = (key: string) => choices[key] ?? "keep";
  const choose = (key: string, c: Choice) => setChoices((f) => ({ ...f, [key]: c }));
  const options = (cs: Choice[]) => cs.map((c) => ({ value: c, label: t(LABELS[c]) }));
  const withEmpty: Choice[] = ["keep", "value", "empty"];
  const valueLabel = (label: string) => t("import:edit.valueOf", { column: label });

  const submit = () => {
    const change: LineChange = {};
    const brand = brands.find((b) => b.id === brandId);
    if (choice("brand") === "value" && brand) change.brand = { id: brand.id, name: brand.name };
    else if (choice("brand") === "empty") change.brand = null;
    const material = materials.find((m) => m.id === materialId);
    if (choice("material") === "value" && material)
      change.material = { id: material.id, name: material.name };
    if (choice("name") === "value") change.name = name.trim();
    else if (choice("name") === "empty") change.name = "";
    if (choice("colorName") === "value") change.colorName = colorName.trim();
    else if (choice("colorName") === "empty") change.colorName = "";
    if (choice("color") === "value") change.colorHex = colorHex;
    if (choice("weight") === "value" && grams.trim()) change.grams = Math.round(Number(grams));
    if (choice("price") === "value") change.price = price.trim();
    else if (choice("price") === "empty") change.price = "";
    if (choice("purchased") === "value") change.purchased = purchased;
    else if (choice("purchased") === "empty") change.purchased = "";
    if (choice("barcode") === "value") {
      const code = codeOf(barcode);
      // A wrong check digit: the message under the field, the window stays open.
      if (code === "invalid") {
        setBarcodeError(t("filament:spools.barcodeInvalid"));
        return;
      }
      setBarcodeError(undefined);
      if (code) change.code = code;
    } else if (choice("barcode") === "empty") change.code = null;
    if (manage && choice("save") === "yes") change.saveToCatalog = true;
    else if (manage && choice("save") === "no") change.saveToCatalog = false;
    onApply(change);
  };

  return (
    <FormDialog
      open={open}
      title={t("import:edit.title", { count })}
      submitLabel={t("common:table.apply")}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <BulkField
        label={t("filament:spools.brand")}
        choices={options(withEmpty)}
        value={choice("brand")}
        onChange={(v) => choose("brand", v as Choice)}
      >
        <Combobox
          required
          aria-label={valueLabel(t("filament:spools.brand"))}
          value={brandId}
          onChange={setBrandId}
          options={brands.map((b) => ({ value: b.id, label: b.name }))}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.material")}
        choices={options(["keep", "value"])}
        value={choice("material")}
        onChange={(v) => choose("material", v as Choice)}
      >
        <Combobox
          required
          aria-label={valueLabel(t("filament:spools.material"))}
          value={materialId}
          onChange={setMaterialId}
          options={materials.map((m) => ({ value: m.id, label: m.name }))}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.filamentName")}
        choices={options(withEmpty)}
        value={choice("name")}
        onChange={(v) => choose("name", v as Choice)}
      >
        <input
          required
          aria-label={valueLabel(t("filament:spools.filamentName"))}
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.color")}
        choices={options(["keep", "value"])}
        value={choice("color")}
        onChange={(v) => choose("color", v as Choice)}
      >
        <input
          required
          type="color"
          aria-label={valueLabel(t("filament:spools.color"))}
          className={inputClass}
          value={colorHex}
          onChange={(e) => setColorHex(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.colorName")}
        choices={options(withEmpty)}
        value={choice("colorName")}
        onChange={(v) => choose("colorName", v as Choice)}
      >
        <input
          required
          aria-label={valueLabel(t("filament:spools.colorName"))}
          className={inputClass}
          value={colorName}
          onChange={(e) => setColorName(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:catalog.codes.kinds.gtin")}
        choices={options(withEmpty)}
        value={choice("barcode")}
        onChange={(v) => choose("barcode", v as Choice)}
        error={barcodeError}
      >
        <input
          required
          aria-label={valueLabel(t("filament:catalog.codes.kinds.gtin"))}
          aria-invalid={barcodeError ? true : undefined}
          inputMode="numeric"
          autoComplete="off"
          className={inputClass}
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.initial")}
        choices={options(["keep", "value"])}
        value={choice("weight")}
        onChange={(v) => choose("weight", v as Choice)}
      >
        <input
          required
          type="number"
          min={0}
          step={0.01}
          aria-label={valueLabel(t("filament:spools.initial"))}
          className={inputClass}
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.price")}
        choices={options(withEmpty)}
        value={choice("price")}
        onChange={(v) => choose("price", v as Choice)}
      >
        <input
          required
          type="number"
          min={0}
          step={0.01}
          aria-label={valueLabel(t("filament:spools.price"))}
          className={inputClass}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </BulkField>
      <BulkField
        label={t("filament:spools.purchasedAt")}
        choices={options(withEmpty)}
        value={choice("purchased")}
        onChange={(v) => choose("purchased", v as Choice)}
      >
        <DateInput
          required
          aria-label={valueLabel(t("filament:spools.purchasedAt"))}
          value={purchased}
          onChange={setPurchased}
        />
      </BulkField>
      {manage && (
        <BulkField
          label={t("filament:scan.saveToCatalog")}
          choices={options(["keep", "yes", "no"])}
          value={choice("save")}
          onChange={(v) => choose("save", v as Choice)}
        />
      )}
    </FormDialog>
  );
}
