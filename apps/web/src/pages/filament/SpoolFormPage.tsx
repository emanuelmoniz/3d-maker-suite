import {
  type FilamentColor,
  parseCode,
  SPOOL_STATUSES,
  type Spool,
  spoolPresets,
} from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ScanBarcode } from "lucide-react";
import { Fragment, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { FormField, formGrid, fullRow, inputClass } from "../../components/FormField.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { PickerWithAdd } from "../../components/PickerWithAdd.tsx";
import { SaveBar, useBack, useFormDirty } from "../../components/SaveBar.tsx";
import { TagPicker } from "../../components/TagPicker.tsx";
import { useCan } from "../../lib/auth.ts";
import {
  isConflict,
  useCatalogWithArchived,
  useFilamentColors,
  useFilamentNames,
} from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import {
  useCreateSpool,
  useFilamentPreset,
  useFilamentPresets,
  usePatchSpool,
  useSpool,
} from "../../lib/filament.ts";
import {
  addCodes,
  firstCode,
  newCodes,
  shownCode,
  useFilamentCodes,
} from "../../lib/filamentCodes.ts";
import { dateInputToIso, formatList, isoToDateInput } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { useTagEditor } from "../../lib/tags.ts";
import { CatalogAddDialog } from "../printers/CatalogForms.tsx";
import { CatalogSelect } from "./CatalogSelect.tsx";
import { STATUS } from "./FilamentPage.tsx";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (v: string, scale = 1) => (v ? Math.round(Number(v) * scale) : null);
const float = (v: string) => (v ? Number(v) : null);
/** The Color name picker's value for a name the Catalog doesn't list; never sent (hidden inputs carry the link). */
const KEPT = "kept";

/**
 * Create, or edit `spool`. The remaining weight only changes through "Adjust weight". With
 * `onSaved` (a dialog) it hands the saved spool back instead of leaving the page, with the dialog's
 * Save and Cancel; on a page, the save bar. On a page, `twoColumns` lays the fields out two by two
 * on a desktop; the dialog keeps one column.
 */
export function SpoolForm({
  spool,
  colorHex,
  brandId,
  materialId,
  presetId,
  openedAt,
  onSaved,
  onCancel,
  twoColumns,
}: {
  spool?: Spool;
  /** The new spool's colour, brand, material, filament preset and opening day to start from. */
  colorHex?: string;
  brandId?: string;
  materialId?: string;
  presetId?: string;
  openedAt?: string;
  onSaved?: (spool: Spool) => void;
  onCancel?: () => void;
  /** Fields two by two on a desktop (`formGrid`); the dialog leaves it off. */
  twoColumns?: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack();
  const form = useFormDirty();
  const create = useCreateSpool();
  const patch = usePatchSpool();
  const save = spool ? patch : create;
  const tags = useTagEditor("spool", spool?.id);
  const prefs = usePreferences().data?.values;
  const preset = usePresetPick(spool, { brandId, materialId, presetId });
  const colors = useFilamentColors().data ?? [];
  const names = useFilamentNames().data ?? [];
  const canAdd = useCan("catalog", "manage");
  // The Catalog link on Save: the hidden inputs below carry it; the pickers fill it.
  const [colorId, setColorId] = useState(spool?.colorId ?? "");
  const [colorName, setColorName] = useState(spool?.colorName ?? "");
  const [hex, setHex] = useState(spool?.colorHex ?? colorHex ?? "#808080");
  // The Catalog color the five fields were filled from; it fills the block's defaults and its key,
  // so a pick remounts them with the color's values. None keeps it: only colorId goes away.
  const [picked, setPicked] = useState<FilamentColor | undefined>(undefined);
  const [addingName, setAddingName] = useState(false);
  const [addingColor, setAddingColor] = useState(false);
  // The codes the form shows (ADR-0029: they belong to the Catalog color, not the spool).
  const codes = useFilamentCodes(colorId);
  const [codeText, setCodeText] = useState({ gtin: "", article: "" });
  // The color the fields were filled from; "" = none picked, fields cleared.
  const [filledFor, setFilledFor] = useState("");
  const [barcodeError, setBarcodeError] = useState(false);
  // The codes Save offers to add to the color, and the answer given to the offer.
  const [offer, setOffer] = useState<{ kind: "gtin" | "article"; code: string }[] | null>(null);
  const choice = useRef<"add" | "skip" | null>(null);
  const queryClient = useQueryClient();
  // React's "adjust state when a prop changes": a picked color fills the fields from its codes.
  if (colorId && codes.data && filledFor !== colorId) {
    setFilledFor(colorId);
    setCodeText({ gtin: firstCode(codes.data, "gtin"), article: firstCode(codes.data, "article") });
    setBarcodeError(false);
  }
  if (!colorId && filledFor !== "") {
    setFilledFor("");
    setCodeText({ gtin: "", article: "" });
    setBarcodeError(false);
  }
  const pickFilament = (id: string) => {
    const color = colors.find((c) => c.id === id);
    if (!color) {
      // None: only the link goes away; the fields keep the color's values.
      setColorId("");
      return;
    }
    setPicked(color);
    preset.setBrandId(color.brandId ?? "");
    preset.setMaterialId(color.materialId);
    preset.setName(color.name);
    setColorId(color.id);
    setColorName(color.colorName);
    setHex(color.colorHex);
  };
  // The pickers' rows: the names of the brand and material above, and the colors of the picked name.
  const nameRows = names
    .filter((n) => n.materialId === preset.materialId && (n.brandId ?? "") === preset.brandId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const nameRow = nameRows.find((n) => n.name === preset.name);
  const colorRows = (nameRow ? colors.filter((c) => c.nameId === nameRow.id) : []).sort((a, b) =>
    a.colorName.localeCompare(b.colorName),
  );
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    // A typed barcode must parse as one; a code the color lacks is offered on Save, before the
    // save (the edit page remounts the form once it saves, so nothing waits on a state after it).
    if (codeText.gtin.trim() && parseCode(codeText.gtin)?.kind !== "gtin") {
      setBarcodeError(true);
      return;
    }
    const fresh = colorId ? newCodes(codeText, codes.data ?? []) : [];
    if (fresh.length > 0 && choice.current === null) {
      setOffer(fresh);
      return;
    }
    const date = (k: string) => (text(f, k) ? dateInputToIso(text(f, k)) : null);
    const values = {
      brandId: text(f, "brandId") || null,
      materialId: text(f, "materialId"),
      name: text(f, "filamentName") || null,
      number: num(text(f, "number")) ?? undefined,
      colorHex: text(f, "color"),
      colorName: text(f, "colorName") || null,
      // Empty = weight not known yet; once known it can't go back.
      initialGrams: float(text(f, "initial")),
      emptyWeightGrams: float(text(f, "empty")),
      lowGrams: float(text(f, "lowGrams")),
      // On is the default, so only "off" is stored.
      lowAlert: f.has("lowAlert") ? null : false,
      pricePaid: num(text(f, "price"), 100),
      purchasedAt: date("purchasedAt"),
      openedAt: date("openedAt"),
      location: text(f, "location") || null,
      presetId: text(f, "presetId") || null,
      colorId: text(f, "colorId") || null,
    };
    const done = async (saved: Spool) => {
      if (choice.current === "add" && saved.colorId) {
        // A code the server refuses is skipped: the spool is saved, the color's page can add it.
        await addCodes(saved.colorId, fresh).catch(() => {});
        queryClient.invalidateQueries({ queryKey: ["filament-codes", saved.colorId] });
      }
      choice.current = null;
      await tags.persist(saved.id);
      if (onSaved) return onSaved(saved);
      navigate({
        ...(spool ? { to: "/filament/spools/$id", params: { id: saved.id } } : { to: "/filament" }),
        ignoreBlocker: true,
      });
    };
    // mutateAsync, not mutate's onSuccess: saving refetches the spool, the edit page remounts this
    // form (key=updatedAt) and mutate-level callbacks are dropped once the form is unmounted.
    const request = spool
      ? patch.mutateAsync({
          id: spool.id,
          patch: { ...values, status: text(f, "status") as Spool["status"] },
        })
      : create.mutateAsync({ ...values, remainingGrams: float(text(f, "remaining")) ?? undefined });
    request
      .then((saved) => done(saved as Spool))
      .catch(() => {
        choice.current = null;
      }); // errors show via save.error
  };
  const field = (
    name: string,
    key: string,
    props: React.ComponentProps<"input"> & { useToday?: boolean } = {},
    hint?: string,
  ) => {
    const { useToday, ...rest } = props;
    return (
      <FormField label={t(key)} hint={hint}>
        {(p) =>
          rest.type === "date" ? (
            <DateInput
              {...p}
              name={name}
              defaultValue={rest.defaultValue as string}
              useToday={useToday}
            />
          ) : (
            <input {...p} name={name} className={inputClass} {...rest} />
          )
        }
      </FormField>
    );
  };
  const grams = { type: "number", min: 0, step: 0.01 } as const;
  return (
    <>
      <form
        ref={form.ref}
        onSubmit={onSubmit}
        className={twoColumns ? formGrid : "grid gap-4 sm:max-w-md"}
      >
        {/* The Catalog link on Save; the pickers fill it, the form carries it. */}
        <input type="hidden" name="colorId" value={colorId} />
        <input type="hidden" name="colorName" value={colorName} />
        <FormField
          label={t("filament:spools.filament")}
          hint={t("filament:spools.filamentHint")}
          className={twoColumns ? fullRow : undefined}
        >
          {(p) => (
            <Combobox
              {...p}
              value={colorId}
              onChange={pickFilament}
              options={[
                { value: "", label: t("filament:spools.filamentNone") },
                ...colors.map((c) => ({
                  value: c.id,
                  label: c.brand
                    ? t("filament:spools.filamentOption", {
                        brand: c.brand,
                        name: c.name,
                        color: c.colorName,
                      })
                    : t("filament:spools.filamentOptionNoBrand", {
                        name: c.name,
                        color: c.colorName,
                      }),
                  color: c.colorHex,
                })),
              ]}
            />
          )}
        </FormField>
        {field(
          "number",
          "filament:spools.number",
          { type: "number", min: 1, step: 1, defaultValue: spool?.number },
          spool ? undefined : t("filament:spools.numberHint"),
        )}
        {/* key: Brand and Material are uncontrolled, so a pick remounts them with the color's values. */}
        <Fragment key={picked?.id ?? "none"}>
          <CatalogSelect
            kind="filament-brands"
            name="brandId"
            label={t("filament:spools.brand")}
            addLabel={t("filament:catalog.brands.add")}
            defaultValue={picked?.brandId ?? spool?.brandId ?? brandId}
            // The linked color is of another brand now: only the link goes away.
            onPick={(r) => {
              preset.setBrandId(r?.id ?? "");
              setColorId("");
            }}
          />
          <CatalogSelect
            kind="filament-materials"
            name="materialId"
            label={t("filament:spools.material")}
            addLabel={t("filament:catalog.materials.add")}
            required
            defaultValue={picked?.materialId ?? spool?.materialId ?? materialId}
            // The linked color is of another material now: only the link goes away.
            onPick={(r) => {
              preset.setMaterialId(r?.id ?? "");
              setColorId("");
            }}
          />
          <FormField
            label={t("filament:spools.filamentName")}
            hint={
              preset.materialId
                ? t("filament:spools.filamentNameHint")
                : t("filament:spools.nameNeedsMaterial")
            }
          >
            {(p) => {
              const picker = (
                <Combobox
                  {...p}
                  name="filamentName"
                  value={preset.name}
                  // A color belongs to its name: picking a name drops the link.
                  onChange={(v) => {
                    preset.setName(v);
                    setColorId("");
                    setColorName("");
                  }}
                  options={[
                    { value: "", label: t("filament:spools.filamentNone") },
                    ...nameRows.map((n) => ({ value: n.name, label: n.name })),
                    // The spool's own older name stays shown until the Catalog lists it.
                    ...(preset.name && !nameRows.some((n) => n.name === preset.name)
                      ? [{ value: preset.name, label: preset.name }]
                      : []),
                  ]}
                />
              );
              return canAdd ? (
                <PickerWithAdd
                  label={t("filament:catalog.names.add")}
                  onAdd={() => setAddingName(true)}
                  disabled={!preset.materialId}
                >
                  {picker}
                </PickerWithAdd>
              ) : (
                picker
              );
            }}
          </FormField>
          <CatalogAddDialog
            kind="filament-names"
            open={addingName}
            title={t("filament:catalog.names.addTitle")}
            toBody={(f) => ({
              brandId: preset.brandId || null,
              materialId: preset.materialId,
              name: text(f, "name"),
            })}
            onClose={() => setAddingName(false)}
            onSaved={(row) => {
              preset.setName(row.name);
              setColorId("");
              setColorName("");
            }}
          >
            <FormField label={t("filament:catalog.names.name")}>
              {(p) => <input {...p} name="name" required className={inputClass} />}
            </FormField>
          </CatalogAddDialog>
          <FormField label={t("filament:spools.preset")} hint={preset.hint}>
            {(p) => (
              <Combobox
                {...p}
                name="presetId"
                value={preset.value}
                onChange={preset.setPresetId}
                options={preset.options}
              />
            )}
          </FormField>
          <FormField label={t("filament:spools.color")}>
            {(p) => (
              <input
                {...p}
                name="color"
                type="color"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                className={inputClass}
              />
            )}
          </FormField>
          <FormField
            label={t("filament:spools.colorName")}
            hint={nameRow ? undefined : t("filament:spools.colorNeedsName")}
          >
            {(p) => {
              // The link's color, or the spool's own kept name ("kept" is never sent).
              const current = colorId || (colorName ? KEPT : "");
              const picker = (
                <Combobox
                  {...p}
                  value={current}
                  onChange={(v) => {
                    const row = colorRows.find((c) => c.id === v);
                    if (!v) {
                      setColorId("");
                      setColorName("");
                    } else if (row) {
                      setColorId(row.id);
                      setColorName(row.colorName);
                      setHex(row.colorHex);
                    }
                  }}
                  options={[
                    { value: "", label: t("filament:spools.filamentNone") },
                    ...colorRows.map((c) => ({
                      value: c.id,
                      label: c.colorName,
                      color: c.colorHex,
                    })),
                    // An archived color, or the spool's own name, stays shown.
                    ...(current && !colorRows.some((c) => c.id === current)
                      ? [{ value: current, label: colorName }]
                      : []),
                  ]}
                />
              );
              return canAdd ? (
                <PickerWithAdd
                  label={t("filament:catalog.colors.add")}
                  onAdd={() => setAddingColor(true)}
                  disabled={!nameRow}
                >
                  {picker}
                </PickerWithAdd>
              ) : (
                picker
              );
            }}
          </FormField>
          <FormField
            label={t("filament:catalog.codes.kinds.gtin")}
            hint={!colorId ? t("filament:spools.codesNeedColor") : undefined}
            error={barcodeError ? t("filament:spools.barcodeInvalid") : undefined}
          >
            {(p) => (
              <input
                {...p}
                name="barcode"
                inputMode="numeric"
                value={codeText.gtin}
                onChange={(e) => {
                  setCodeText((c) => ({ ...c, gtin: e.target.value }));
                  setBarcodeError(false);
                }}
                disabled={!colorId}
                className={inputClass}
              />
            )}
          </FormField>
          <FormField
            label={t("filament:catalog.codes.kinds.article")}
            hint={!colorId ? t("filament:spools.codesNeedColor") : undefined}
          >
            {(p) => (
              <input
                {...p}
                name="filamentCode"
                value={codeText.article}
                onChange={(e) => setCodeText((c) => ({ ...c, article: e.target.value }))}
                disabled={!colorId}
                className={inputClass}
              />
            )}
          </FormField>
          <CatalogAddDialog
            kind="filament-colors"
            open={addingColor}
            title={t("filament:catalog.colors.addTitle")}
            // The Add button is disabled without a name, so nameRow is there when this runs.
            toBody={(f) => ({
              nameId: nameRow?.id ?? "",
              colorName: text(f, "colorName"),
              colorHex: text(f, "colorHex"),
            })}
            onClose={() => setAddingColor(false)}
            onSaved={(row) => {
              setColorId(row.id);
              setColorName(row.colorName);
              setHex(row.colorHex);
            }}
          >
            <FormField label={t("filament:catalog.colors.colorName")}>
              {(p) => <input {...p} name="colorName" required className={inputClass} />}
            </FormField>
            <FormField label={t("filament:catalog.colors.color")}>
              {(p) => (
                <input
                  {...p}
                  name="colorHex"
                  type="color"
                  defaultValue={hex}
                  className={inputClass}
                />
              )}
            </FormField>
          </CatalogAddDialog>
        </Fragment>
        {field(
          "initial",
          "filament:spools.initial",
          {
            ...grams,
            required: spool?.initialGrams != null,
            defaultValue: spool ? (spool.initialGrams ?? undefined) : 1000,
          },
          spool?.initialGrams != null ? undefined : t("filament:spools.initialHint"),
        )}
        {spool ? (
          <FormField label={t("filament:spools.status")}>
            {(p) => (
              <Combobox
                {...p}
                name="status"
                defaultValue={spool.status}
                options={SPOOL_STATUSES.map((s) => ({ value: s, label: t(STATUS[s]) }))}
              />
            )}
          </FormField>
        ) : (
          field(
            "remaining",
            "filament:spools.remainingNow",
            grams,
            t("filament:spools.remainingHint"),
          )
        )}
        {field("empty", "filament:spools.emptyWeight", {
          ...grams,
          defaultValue: spool?.emptyWeightGrams ?? undefined,
        })}
        {field(
          "lowGrams",
          "filament:spools.lowGrams",
          { ...grams, defaultValue: spool?.lowGrams ?? undefined },
          t("filament:spools.lowGramsHint", { grams: prefs?.lowSpoolGrams }),
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" name="lowAlert" defaultChecked={spool?.lowAlert !== false} />
          {t("filament:spools.lowAlert")}
        </label>
        {field("price", "filament:spools.price", {
          type: "number",
          min: 0,
          step: 0.01,
          defaultValue: spool?.pricePaid == null ? undefined : spool.pricePaid / 100,
        })}
        {field("purchasedAt", "filament:spools.purchasedAt", {
          type: "date",
          defaultValue: isoToDateInput(spool?.purchasedAt ?? null),
          useToday: true,
        })}
        {field("openedAt", "filament:spools.openedAt", {
          type: "date",
          defaultValue: isoToDateInput(spool?.openedAt ?? openedAt ?? null),
          useToday: true,
        })}
        {field("location", "filament:spools.locationLabel", {
          defaultValue: spool?.location ?? "",
        })}
        <TagPicker
          type="spool"
          value={tags.value}
          onChange={tags.onChange}
          className={twoColumns ? fullRow : undefined}
        />
        {save.isError && (
          <p role="alert" className={twoColumns ? `text-bad ${fullRow}` : "text-bad"}>
            {t(isConflict(save.error) ? "filament:spools.numberTaken" : "filament:spools.error")}
          </p>
        )}
        {onSaved ? (
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={save.isPending}>
              {t("filament:spools.save")}
            </Button>
            <Button onClick={onCancel}>{t("common:actions.cancel")}</Button>
          </div>
        ) : (
          <SaveBar
            className={twoColumns ? fullRow : undefined}
            dirty={form.dirty || tags.dirty}
            busy={save.isPending}
            isNew={!spool}
            saveLabel={t("filament:spools.save")}
            onCancel={back}
          />
        )}
      </form>
      {/* After the form: inside it, the dialog's buttons would submit it. */}
      <ConfirmDialog
        open={!!offer}
        title={t("filament:spools.addCodesTitle")}
        description={t("filament:spools.addCodesBody", { color: colorName })}
        confirmLabel={t("filament:spools.addCodes")}
        cancelLabel={t("filament:spools.addCodesSkip")}
        onConfirm={() => {
          choice.current = "add";
          setOffer(null);
          form.ref.current?.requestSubmit();
        }}
        onCancel={() => {
          choice.current = "skip";
          setOffer(null);
          form.ref.current?.requestSubmit();
        }}
      >
        <ul>
          {(offer ?? []).map((c) => (
            <li key={`${c.kind}:${c.code}`}>
              {t("filament:spools.addCodesLine", {
                kind: t(`filament:catalog.codes.kinds.${c.kind}`),
                code: shownCode(c.kind, c.code),
              })}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </>
  );
}

/**
 * The Filament preset pick (6.4.0 Step 10): presets of the spool's material, by slicer. Empty is
 * the slice setup's automatic match, named in the hint; one of another material drops out, so
 * changing the material empties it.
 */
function usePresetPick(
  spool: Spool | undefined,
  start: { brandId?: string; materialId?: string; presetId?: string },
) {
  const { t } = useTranslation();
  const all = useFilamentPresets().data?.items ?? [];
  // The one the spool keeps stays listed once archived.
  const kept = useFilamentPreset(spool?.presetId).data;
  const active = all.filter((p) => !p.archivedAt);
  const presets = kept && !active.some((p) => p.id === kept.id) ? [...active, kept] : active;
  const brands = useCatalogWithArchived("filament-brands").data ?? [];
  const materials = useCatalogWithArchived("filament-materials").data ?? [];
  const [brandId, setBrandId] = useState(spool?.brandId ?? start.brandId ?? "");
  const [material, setMaterialId] = useState(spool?.materialId ?? start.materialId ?? "");
  const [name, setName] = useState(spool?.name ?? "");
  const [presetId, setPresetId] = useState(spool?.presetId ?? start.presetId ?? "");

  const library = (source: string | null) => source?.split(":")[0] ?? "";
  const ofMaterial = presets
    .filter((p) => p.materialId === material)
    .sort((a, b) => library(a.sourcePreset).localeCompare(library(b.sourcePreset)));
  const options = [
    { value: "", label: t("filament:spools.presetAuto") },
    ...ofMaterial.map((p) => {
      const lib = library(p.sourcePreset);
      return {
        value: p.id,
        label: p.name,
        group: lib ? t(`filament:library.sources.${lib}`, { defaultValue: lib }) : undefined,
      };
    }),
  ];
  const value = options.some((o) => o.value === presetId) ? presetId : "";

  const materialName = materials.find((m) => m.id === material)?.name;
  const auto =
    materialName &&
    spoolPresets(
      {
        brand: brands.find((b) => b.id === brandId)?.name ?? "",
        material: materialName,
        name: name.trim() || null,
      },
      active,
    );
  const names = auto ? [...new Set(auto.presets.map((p) => p.name))] : [];
  const hint = value
    ? t("filament:spools.presetHint")
    : !materialName
      ? undefined
      : !names.length
        ? t("filament:spools.presetAutoNone")
        : names.length > 3
          ? t("filament:spools.presetAutoMany", { count: names.length })
          : t("filament:spools.presetAutoHint", { names: formatList(names) });
  return {
    options,
    value,
    hint,
    brandId,
    materialId: material,
    name,
    setBrandId,
    setMaterialId,
    setName,
    setPresetId,
  };
}

export function SpoolCreatePage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("filament:spools.addTitle")} backTo={{ to: "/filament" }} />
      <p className="mb-4">
        <Link to="/filament/spools/scan" className={`inline-flex items-center gap-2 ${textLink}`}>
          <ScanBarcode className="size-4" aria-hidden />
          {t("filament:scan.linkHint")}
        </Link>
      </p>
      <SpoolForm twoColumns />
    </>
  );
}

export function SpoolEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = useSpool(id);
  if (isError) return <ItemMissing back="/filament" />;
  return (
    <>
      <PageHeader
        title={t("filament:spools.editTitle")}
        backTo={{ to: "/filament/spools/$id", params: { id } }}
      />
      {/* key: the form is uncontrolled, so remount when the saved spool arrives */}
      {data && <SpoolForm key={data.updatedAt} spool={data} twoColumns />}
    </>
  );
}
