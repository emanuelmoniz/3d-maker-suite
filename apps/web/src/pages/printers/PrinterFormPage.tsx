import type { Printer, PrinterDetail, PrinterInput, ProcessPreset } from "@3d-maker-suite/core";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { FormField, formGrid, fullRow, inputClass } from "../../components/FormField.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ReviewLevelField } from "../../components/ReviewLevelField.tsx";
import { SaveBar, useBack, useFormDirty } from "../../components/SaveBar.tsx";
import { TagPicker } from "../../components/TagPicker.tsx";
import { isConflict, useCatalogPicker, useModelInfo } from "../../lib/catalog.ts";
import { dateInputToIso, formatNumber, isoToDateInput } from "../../lib/format.ts";
import { useAdapterName } from "../../lib/integrations.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { useCreatePrinter, usePatchPrinter, usePrinter } from "../../lib/printers.ts";
import { useTagEditor } from "../../lib/tags.ts";
import { ModelPicker } from "./CatalogForms.tsx";
import { CostFields, readCostFields } from "./CostFields.tsx";
import { useStateLabel } from "./StateBadge.tsx";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (v: string) => v || null;
const date = (v: string) => (v ? dateInputToIso(v) : null);
const int = (v: string, scale = 1) => (v ? Math.round(Number(v) * scale) : null);

/** Create (no `printer`) or edit. Uncontrolled inputs, read from FormData on submit. */
function PrinterForm({ printer }: { printer?: PrinterDetail }) {
  const { t } = useTranslation();
  const adapterName = useAdapterName();
  // A source gives its serial (ADR-0015): read-only here, and never sent.
  const serialFrom = printer?.sources.find((s) => s.integrationId === printer.serialFrom);
  const navigate = useNavigate();
  const stateLabel = useStateLabel();
  const prefs = usePreferences().data?.values;
  const create = useCreatePrinter();
  const patch = usePatchPrinter(printer?.id ?? "");
  const save = printer ? patch : create;
  const tags = useTagEditor("printer", printer?.id);
  const states = prefs?.printerStates ?? [];
  const models = useModelInfo();
  const power = useRef<HTMLInputElement>(null);
  const [modelId, setModelId] = useState(printer?.modelId);
  const [processPresetId, setProcessPresetId] = useState(printer?.processPresetId ?? "");
  const processPresets = useCatalogPicker("process-presets", printer?.processPresetId);
  const forModel = (p: ProcessPreset) => !!modelId && p.printerModelId === modelId;
  // "" = Automatic: the server picks by model and nozzle. A pick sets the nozzle to its own.
  const [machinePresetId, setMachinePresetId] = useState(printer?.machinePresetId ?? "");
  const machinePresets = useCatalogPicker("machine-presets", printer?.machinePresetId).filter(
    (m) => !!modelId && m.printerModelId === modelId,
  );
  const nozzle = machinePresets.find((m) => m.id === machinePresetId)?.nozzleDiameterMm;
  const nozzleChanges = nozzle != null && !!printer && nozzle !== printer.nozzleDiameterMm;
  const form = useFormDirty();
  const back = useBack();

  const pickModel = (v: string, watts = models.get(v)?.model.powerW) => {
    // Another model's machine presets don't fit: back to Automatic.
    if (v !== modelId) setMachinePresetId("");
    setModelId(v);
    // A new model's typical power fills Power, unless the user typed one.
    if (power.current && !power.current.value && watts != null) power.current.value = String(watts);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: PrinterInput = {
      number: text(f, "number") ? Number(text(f, "number")) : undefined,
      name: text(f, "name"),
      modelId: text(f, "modelId"),
      ...(!serialFrom && { serial: orNull(text(f, "serial")) }),
      state: text(f, "state"),
      powerW: int(text(f, "powerW")),
      purchasedAt: date(text(f, "purchasedAt")),
      purchasePrice: int(text(f, "purchasePrice"), 100),
      warrantyEndsAt: date(text(f, "warrantyEndsAt")),
      warrantyNotes: orNull(text(f, "warrantyNotes")),
      processPresetId: orNull(text(f, "processPresetId")),
      reviewPolicy: (orNull(text(f, "reviewPolicy")) as PrinterInput["reviewPolicy"]) ?? null,
      machinePresetId: orNull(text(f, "machinePresetId")),
      ...readCostFields(f),
    };
    // mutateAsync, not mutate's onSuccess: the save refetches the row and the edit page remounts
    // this form (key=updatedAt), which drops mutate-level callbacks.
    save
      .mutateAsync(body)
      .then(async (saved) => {
        const { id } = saved as Printer;
        await tags.persist(id);
        navigate({ to: "/printers/$id", params: { id }, ignoreBlocker: true });
      })
      .catch(() => {}); // errors show via save.error
  };

  return (
    <form ref={form.ref} onSubmit={onSubmit} className={formGrid}>
      <FormField
        label={t("printers:form.number")}
        hint={printer ? undefined : t("printers:form.numberHint")}
      >
        {(p) => (
          <input
            {...p}
            name="number"
            type="number"
            min={1}
            step={1}
            className={inputClass}
            defaultValue={printer?.number}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.name")}>
        {(p) => (
          <input {...p} name="name" required className={inputClass} defaultValue={printer?.name} />
        )}
      </FormField>
      <FormField label={t("printers:form.model")}>
        {(p) => (
          <ModelPicker
            {...p}
            name="modelId"
            required
            defaultValue={printer?.modelId}
            onChange={(v, added) => pickModel(v, added?.powerW)}
          />
        )}
      </FormField>
      <FormField
        label={t("printers:form.machinePreset")}
        hint={
          nozzleChanges
            ? t("printers:form.machinePresetNozzle", { nozzle: formatNumber(nozzle) })
            : t("printers:form.machinePresetHint")
        }
      >
        {(p) => (
          <Combobox
            {...p}
            name="machinePresetId"
            value={machinePresetId}
            onChange={setMachinePresetId}
            options={[
              { value: "", label: t("printers:form.machinePresetAuto") },
              ...machinePresets.map((m) => ({ value: m.id, label: m.name })),
            ]}
          />
        )}
      </FormField>
      <FormField
        label={t("printers:form.processPreset")}
        hint={t("printers:form.processPresetHint")}
      >
        {(p) => (
          <Combobox
            // Remount once the options arrive: an uncontrolled picker only applies defaultValue on mount.
            key={processPresets.length}
            {...p}
            name="processPresetId"
            defaultValue={processPresetId}
            onChange={setProcessPresetId}
            options={[
              { value: "", label: t("printers:form.processPresetNone") },
              ...[
                ...processPresets.filter(forModel),
                ...processPresets.filter((x) => !forModel(x)),
              ].map((x) => ({
                value: x.id,
                label: x.name,
                group: forModel(x)
                  ? t("printers:form.processPresetForModel")
                  : t("printers:form.processPresetOther"),
              })),
            ]}
          />
        )}
      </FormField>
      <FormField
        label={t("printers:form.serial")}
        hint={
          serialFrom
            ? t("printers:form.serialFrom", { source: adapterName(serialFrom.adapterId) })
            : undefined
        }
      >
        {(p) => (
          <input
            {...p}
            name="serial"
            readOnly={!!serialFrom}
            className={inputClass}
            defaultValue={printer?.serial ?? ""}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.state")}>
        {(p) => (
          <Combobox
            {...p}
            name="state"
            defaultValue={printer?.state ?? states[0]}
            // a state since removed from Settings stays selectable on printers that have it
            options={[...new Set([...states, ...(printer ? [printer.state] : [])])].map((s) => ({
              value: s,
              label: stateLabel(s),
            }))}
          />
        )}
      </FormField>
      <ReviewLevelField
        name="reviewPolicy"
        value={printer?.reviewPolicy ?? null}
        above={{ level: prefs?.printReview ?? "unmatched", from: "common:reviewLevel.fromSource" }}
      />
      <FormField label={t("printers:form.power")} hint={t("printers:form.powerHint")}>
        {(p) => (
          <input
            {...p}
            ref={power}
            name="powerW"
            type="number"
            min={0}
            step={1}
            className={inputClass}
            defaultValue={printer?.powerW ?? ""}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.purchasedAt")}>
        {(p) => (
          <DateInput
            {...p}
            name="purchasedAt"
            className={inputClass}
            defaultValue={isoToDateInput(printer?.purchasedAt ?? null)}
          />
        )}
      </FormField>
      <FormField label={`${t("printers:form.purchasePrice")} (${prefs?.currency ?? ""})`}>
        {(p) => (
          <input
            {...p}
            name="purchasePrice"
            type="number"
            min={0}
            step={0.01}
            className={inputClass}
            defaultValue={printer?.purchasePrice == null ? "" : printer.purchasePrice / 100}
          />
        )}
      </FormField>
      <CostFields values={printer} kind="printer" />
      <FormField label={t("printers:form.warrantyEndsAt")}>
        {(p) => (
          <DateInput
            {...p}
            name="warrantyEndsAt"
            className={inputClass}
            defaultValue={isoToDateInput(printer?.warrantyEndsAt ?? null)}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.warrantyNotes")}>
        {(p) => (
          <textarea
            {...p}
            name="warrantyNotes"
            className={`${inputClass} h-20 py-2`}
            defaultValue={printer?.warrantyNotes ?? ""}
          />
        )}
      </FormField>
      <TagPicker value={tags.value} onChange={tags.onChange} className={fullRow} />
      {save.isError && (
        <p role="alert" className={`text-bad ${fullRow}`}>
          {t(isConflict(save.error) ? "printers:form.numberTaken" : "printers:form.saveError")}
        </p>
      )}
      <div className={fullRow}>
        <SaveBar
          dirty={form.dirty || tags.dirty}
          busy={save.isPending}
          isNew={!printer}
          saveLabel={t("printers:form.save")}
          onCancel={back}
        />
      </div>
    </form>
  );
}

export function PrinterCreatePage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("printers:form.addTitle")} backTo={{ to: "/printers" }} />
      <PrinterForm />
    </>
  );
}

export function PrinterEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = usePrinter(id);
  if (isError) return <ItemMissing back="/printers" />;
  if (!data) return null;
  return (
    <>
      <PageHeader
        title={t("printers:form.editTitle")}
        backTo={{ to: "/printers/$id", params: { id } }}
      />
      <PrinterForm key={data.updatedAt} printer={data} />
    </>
  );
}
