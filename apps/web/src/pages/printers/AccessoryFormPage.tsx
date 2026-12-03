import type { Accessory, AccessoryCreate } from "@3d-maker-suite/core";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { FormField, formGrid, fullRow, inputClass } from "../../components/FormField.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar, useBack, useFormDirty } from "../../components/SaveBar.tsx";
import { TagPicker } from "../../components/TagPicker.tsx";
import {
  useAccessory,
  useAccessoryTypes,
  useCreateAccessory,
  usePatchAccessory,
} from "../../lib/accessories.ts";
import { isConflict } from "../../lib/catalog.ts";
import { dateInputToIso, isoToDateInput } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { printerName, usePrinters } from "../../lib/printers.ts";
import { useTagEditor } from "../../lib/tags.ts";
import { CostFields, readCostFields } from "./CostFields.tsx";
import { useStateLabel } from "./StateBadge.tsx";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (v: string) => v || null;
const date = (v: string) => (v ? dateInputToIso(v) : null);
const today = () => new Date().toISOString().slice(0, 10);

/** What an alert's Add fills in: a part its printer reported (6.4.0 Step 13). */
type Prefill = { name?: string; type?: string; serial?: string; printerId?: string };

/**
 * Create (no `accessory`) or edit; the printer form's fields minus the printer-only ones. A new one
 * can go on a printer at once (`install`); after that, its installs are on its page.
 */
function AccessoryForm({ accessory, prefill = {} }: { accessory?: Accessory; prefill?: Prefill }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const stateLabel = useStateLabel();
  const prefs = usePreferences().data?.values;
  const create = useCreateAccessory();
  const patch = usePatchAccessory(accessory?.id ?? "");
  const save = accessory ? patch : create;
  const states = prefs?.printerStates ?? [];
  const types = useAccessoryTypes().data ?? [];
  const typeList = useId();
  const tags = useTagEditor("accessory", accessory?.id);
  const printers = usePrinters({ archived: false }).data?.items ?? [];
  const [printerId, setPrinterId] = useState(prefill.printerId ?? "");
  const [installedAt, setInstalledAt] = useState(today);
  const form = useFormDirty();
  const back = useBack();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: AccessoryCreate = {
      number: text(f, "number") ? Number(text(f, "number")) : undefined,
      name: text(f, "name"),
      type: text(f, "type"),
      serial: orNull(text(f, "serial")),
      state: text(f, "state"),
      powerW: text(f, "powerW") ? Math.round(Number(text(f, "powerW"))) : null,
      purchasedAt: date(text(f, "purchasedAt")),
      purchasePrice: text(f, "purchasePrice")
        ? Math.round(Number(text(f, "purchasePrice")) * 100)
        : null,
      warrantyEndsAt: date(text(f, "warrantyEndsAt")),
      warrantyNotes: orNull(text(f, "warrantyNotes")),
      ...readCostFields(f),
      ...(!accessory &&
        printerId &&
        installedAt && { install: { printerId, installedAt: dateInputToIso(installedAt) } }),
    };
    // mutateAsync, not mutate's onSuccess: the save refetches the row and the edit page remounts
    // this form (key=updatedAt), which drops mutate-level callbacks.
    save
      .mutateAsync(body)
      .then(async (saved) => {
        const { id } = saved as Accessory;
        await tags.persist(id);
        navigate({ to: "/printers/accessories/$id", params: { id }, ignoreBlocker: true });
      })
      .catch(() => {}); // errors show via save.error
  };

  return (
    <form ref={form.ref} onSubmit={onSubmit} className={formGrid}>
      <FormField
        label={t("printers:form.number")}
        hint={accessory ? undefined : t("printers:form.numberHint")}
      >
        {(p) => (
          <input
            {...p}
            name="number"
            type="number"
            min={1}
            step={1}
            className={inputClass}
            defaultValue={accessory?.number}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.name")}>
        {(p) => (
          <input
            {...p}
            name="name"
            required
            className={inputClass}
            defaultValue={accessory?.name ?? prefill.name}
          />
        )}
      </FormField>
      <FormField
        label={t("printers:accessories.form.type")}
        hint={t("printers:accessories.form.typeHint")}
      >
        {(p) => (
          <>
            <input
              {...p}
              name="type"
              required
              list={typeList}
              className={inputClass}
              defaultValue={accessory?.type ?? prefill.type}
            />
            <datalist id={typeList}>
              {types.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </>
        )}
      </FormField>
      <FormField label={t("printers:form.serial")}>
        {(p) => (
          <input
            {...p}
            name="serial"
            className={inputClass}
            defaultValue={accessory?.serial ?? prefill.serial ?? ""}
          />
        )}
      </FormField>
      {!accessory && (
        <FormField label={t("printers:accessories.onPrinter.printer")}>
          {(p) => (
            <Combobox
              {...p}
              value={printerId}
              onChange={setPrinterId}
              options={[
                { value: "", label: t("printers:accessories.detail.notInstalled") },
                ...printers.map((x) => ({ value: x.id, label: printerName(t, x) })),
              ]}
            />
          )}
        </FormField>
      )}
      {!accessory && printerId && (
        <FormField label={t("printers:accessories.onPrinter.installedAt")}>
          {(p) => (
            <DateInput
              {...p}
              required
              className={inputClass}
              value={installedAt}
              onChange={setInstalledAt}
            />
          )}
        </FormField>
      )}
      <FormField label={t("printers:form.state")}>
        {(p) => (
          <Combobox
            {...p}
            name="state"
            defaultValue={accessory?.state ?? states[0]}
            // a state since removed from Settings stays selectable on accessories that have it
            options={[...new Set([...states, ...(accessory ? [accessory.state] : [])])].map(
              (s) => ({ value: s, label: stateLabel(s) }),
            )}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.power")}>
        {(p) => (
          <input
            {...p}
            name="powerW"
            type="number"
            min={0}
            step={1}
            className={inputClass}
            defaultValue={accessory?.powerW ?? ""}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.purchasedAt")}>
        {(p) => (
          <DateInput
            {...p}
            name="purchasedAt"
            className={inputClass}
            defaultValue={isoToDateInput(accessory?.purchasedAt ?? null)}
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
            defaultValue={accessory?.purchasePrice == null ? "" : accessory.purchasePrice / 100}
          />
        )}
      </FormField>
      <CostFields values={accessory} kind="accessory" />
      <FormField label={t("printers:form.warrantyEndsAt")}>
        {(p) => (
          <DateInput
            {...p}
            name="warrantyEndsAt"
            className={inputClass}
            defaultValue={isoToDateInput(accessory?.warrantyEndsAt ?? null)}
          />
        )}
      </FormField>
      <FormField label={t("printers:form.warrantyNotes")}>
        {(p) => (
          <textarea
            {...p}
            name="warrantyNotes"
            className={`${inputClass} h-20 py-2`}
            defaultValue={accessory?.warrantyNotes ?? ""}
          />
        )}
      </FormField>
      <TagPicker value={tags.value} onChange={tags.onChange} className={fullRow} />
      {save.isError && (
        <p role="alert" className={`text-bad ${fullRow}`}>
          {t(
            isConflict(save.error)
              ? "printers:accessories.form.numberTaken"
              : "printers:accessories.form.saveError",
          )}
        </p>
      )}
      <div className={fullRow}>
        <SaveBar
          dirty={form.dirty || tags.dirty}
          busy={save.isPending}
          isNew={!accessory}
          saveLabel={t("printers:form.save")}
          onCancel={back}
        />
      </div>
    </form>
  );
}

export function AccessoryCreatePage() {
  const { t } = useTranslation();
  const prefill = useSearch({ strict: false }) as Prefill;
  return (
    <>
      <PageHeader
        title={t("printers:accessories.form.addTitle")}
        backTo={{ to: "/printers/accessories" }}
      />
      <AccessoryForm prefill={prefill} />
    </>
  );
}

export function AccessoryEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = useAccessory(id);
  if (isError) return <ItemMissing back="/printers/accessories" />;
  if (!data) return null;
  return (
    <>
      <PageHeader
        title={t("printers:accessories.form.editTitle")}
        backTo={{ to: "/printers/accessories/$id", params: { id } }}
      />
      <AccessoryForm key={data.updatedAt} accessory={data} />
    </>
  );
}
