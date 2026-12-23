import {
  FILAMENT_CODE_KINDS,
  type FilamentCode,
  type FilamentCodeKind,
  type FilamentColor,
  type FilamentName,
} from "@3d-maker-suite/core";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Pencil, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { PickerWithAdd } from "../../components/PickerWithAdd.tsx";
import { Section } from "../../components/Section.tsx";
import { Write } from "../../components/Write.tsx";
import { ApiError } from "../../lib/api.ts";
import { useFilamentNames } from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { nameLabel } from "../../lib/filament.ts";
import {
  shownCode,
  useAddFilamentCode,
  useDeleteFilamentCode,
  useEditFilamentCode,
  useFilamentCodes,
  useSuggestFilamentCode,
} from "../../lib/filamentCodes.ts";
import { formatDate, formatWeight } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { suggestCode, useDatabaseOn } from "../../lib/scan.ts";
import { sourceLabel } from "../catalog/sources.tsx";
import { CatalogForm, useLockHint } from "../printers/CatalogForms.tsx";
import { CatalogSelect } from "./CatalogSelect.tsx";
import { SuggestDialog } from "./SuggestDialog.tsx";

// Static keys so `pnpm i18n:check` sees them.
const KIND_TEXT = {
  gtin: "filament:catalog.codes.kinds.gtin",
  article: "filament:catalog.codes.kinds.article",
  other: "filament:catalog.codes.kinds.other",
} as const;

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (v: string) => v || null;
const int = (v: string) => (v ? Math.round(Number(v)) : null);
const float = (v: string) => (v ? Number(v) : null);
const minor = (v: string) => (v ? Math.round(Number(v) * 100) : null);

export function FilamentBrandFormPage() {
  return (
    <CatalogForm
      kind="filament-brands"
      backTo="/catalog/filament"
      titles={["filament:catalog.brands.addTitle", "filament:catalog.brands.editTitle"]}
      imageLabel="filament:catalog.brands.logo"
      toBody={(f) => ({ name: text(f, "name"), url: orNull(text(f, "url")) })}
    >
      {(b) => <FilamentBrandFields b={b} />}
    </CatalogForm>
  );
}

function FilamentBrandFields({ b }: { b?: { name: string; url: string | null; source?: string } }) {
  const { t } = useTranslation();
  const locked = useLockHint(b);
  return (
    <>
      <FormField label={t("filament:catalog.brands.name")} hint={locked}>
        {(p) => (
          <input
            {...p}
            name="name"
            required
            readOnly={!!locked}
            className={inputClass}
            defaultValue={b?.name}
          />
        )}
      </FormField>
      <FormField label={t("filament:catalog.brands.url")}>
        {(p) => (
          <input
            {...p}
            name="url"
            type="url"
            placeholder="https://"
            className={inputClass}
            defaultValue={b?.url ?? ""}
          />
        )}
      </FormField>
    </>
  );
}

export function MaterialFields({
  m,
}: {
  m?: {
    name: string;
    nozzleTempC: number | null;
    bedTempC: number | null;
    densityGcm3: number | null;
    pricePerKg: number | null;
    source?: string;
  };
}) {
  const { t } = useTranslation();
  const currency = usePreferences().data?.values.currency ?? "";
  const locked = useLockHint(m);
  return (
    <>
      <FormField label={t("filament:catalog.materials.name")} hint={locked}>
        {(p) => (
          <input
            {...p}
            name="name"
            required
            readOnly={!!locked}
            className={inputClass}
            defaultValue={m?.name}
          />
        )}
      </FormField>
      <fieldset className="grid gap-4">
        <legend className="mb-2 inline-flex items-center gap-1.5 font-medium">
          {t("filament:catalog.materials.defaults")}
          <HintIcon text={t("filament:catalog.materials.defaultsHint")} />
        </legend>
        <FormField label={t("filament:presets.nozzleTemp")}>
          {(p) => (
            <input
              {...p}
              name="nozzle"
              type="number"
              min={1}
              step={1}
              className={inputClass}
              defaultValue={m?.nozzleTempC ?? ""}
            />
          )}
        </FormField>
        <FormField label={t("filament:presets.bedTemp")}>
          {(p) => (
            <input
              {...p}
              name="bed"
              type="number"
              min={0}
              step={1}
              className={inputClass}
              defaultValue={m?.bedTempC ?? ""}
            />
          )}
        </FormField>
        <FormField label={t("filament:presets.density")}>
          {(p) => (
            <input
              {...p}
              name="density"
              type="number"
              min={0.1}
              step={0.01}
              className={inputClass}
              defaultValue={m?.densityGcm3 ?? ""}
            />
          )}
        </FormField>
      </fieldset>
      <FormField
        label={`${t("filament:catalog.materials.pricePerKg")} (${currency})`}
        hint={t("filament:catalog.materials.pricePerKgHint")}
      >
        {(p) => (
          <input
            {...p}
            name="price"
            type="number"
            min={0}
            step={0.01}
            className={inputClass}
            defaultValue={m?.pricePerKg == null ? "" : m.pricePerKg / 100}
          />
        )}
      </FormField>
    </>
  );
}

export const materialBody = (f: FormData) => ({
  name: text(f, "name"),
  nozzleTempC: int(text(f, "nozzle")),
  bedTempC: int(text(f, "bed")),
  densityGcm3: float(text(f, "density")),
  pricePerKg: minor(text(f, "price")),
});

export function FilamentMaterialFormPage() {
  return (
    <CatalogForm
      kind="filament-materials"
      backTo="/catalog/filament"
      titles={["filament:catalog.materials.addTitle", "filament:catalog.materials.editTitle"]}
      toBody={materialBody}
    >
      {(m) => <MaterialFields m={m} />}
    </CatalogForm>
  );
}

/** A product line of a brand and material, "PLA Matte" (ADR-0029): its colors hang under it. */
export function FilamentNameFormPage() {
  return (
    <CatalogForm
      kind="filament-names"
      backTo="/catalog/filament"
      titles={["filament:catalog.names.addTitle", "filament:catalog.names.editTitle"]}
      toBody={(f) => ({
        brandId: orNull(text(f, "brandId")),
        materialId: text(f, "materialId"),
        name: text(f, "name"),
      })}
    >
      {(n) => <FilamentNameFields n={n} />}
    </CatalogForm>
  );
}

function FilamentNameFields({
  n,
}: {
  n?: Pick<FilamentName, "brandId" | "materialId" | "name"> & { source?: string };
}) {
  const { t } = useTranslation();
  const locked = useLockHint(n);
  return (
    <>
      <CatalogSelect
        kind="filament-brands"
        name="brandId"
        label={t("filament:spools.brand")}
        addLabel={t("filament:catalog.brands.add")}
        defaultValue={n?.brandId ?? ""}
      />
      <CatalogSelect
        kind="filament-materials"
        name="materialId"
        label={t("filament:spools.material")}
        addLabel={t("filament:catalog.materials.add")}
        required
        defaultValue={n?.materialId ?? ""}
      />
      <FormField label={t("filament:catalog.names.name")} hint={locked}>
        {(p) => (
          <input
            {...p}
            name="name"
            required
            readOnly={!!locked}
            className={inputClass}
            defaultValue={n?.name}
          />
        )}
      </FormField>
    </>
  );
}

/** One color of a filament name, "Plum" (ADR-0029): what a spool is made from, and what a scan finds. */
export function FilamentColorFormPage() {
  const { t } = useTranslation();
  return (
    <CatalogForm
      kind="filament-colors"
      backTo="/catalog/filament"
      titles={["filament:catalog.colors.addTitle", "filament:catalog.colors.editTitle"]}
      deleteBody={t("filament:catalog.colors.deleteBody")}
      toBody={(f) => {
        const hex = text(f, "colorHex");
        return {
          nameId: text(f, "nameId"),
          colorName: text(f, "colorName"),
          ...(hex ? { colorHex: hex } : {}),
        };
      }}
      columns={3}
      below={(row) => (
        <>
          {row && <DatabaseLink color={row} />}
          <ColorCodes color={row} />
        </>
      )}
    >
      {(c) => <FilamentColorFields c={c} />}
    </CatalogForm>
  );
}

/**
 * The color's page on its filament database (Step 52), below the form: only a color a database
 * synced (`source` set, never `"hand"` — names and colors come only from one), and only when the
 * copy has this exact color (`level: "color"`). Nothing is sent: the link opens the database's
 * own page. A brand-agnostic name comes from `sourceLabel`.
 */
function DatabaseLink({ color }: { color: FilamentColor }) {
  const { t } = useTranslation();
  const source = color.source;
  const show = !!source && source !== "hand";
  const query = {
    brand: color.brand,
    material: color.material,
    name: color.name,
    color: color.colorName,
  };
  const suggest = useQuery({
    queryKey: ["scan", "suggest", query],
    queryFn: () => suggestCode(query),
    enabled: show,
    retry: false,
  });
  if (!show || !source || suggest.data?.level !== "color") return null;
  return (
    <p className="mb-4">
      <a href={suggest.data.url} target="_blank" rel="noreferrer" className={textLink}>
        {t("filament:catalog.colors.databasePage", { source: sourceLabel(t, source) })}
      </a>
    </p>
  );
}

function FilamentColorFields({
  c,
}: {
  c?: Pick<FilamentColor, "nameId" | "colorName" | "colorHex"> & { source?: string };
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const locked = useLockHint(c);
  const names = useFilamentNames().data ?? [];
  return (
    <>
      <FormField label={t("filament:catalog.colors.filamentName")}>
        {(p) => (
          <PickerWithAdd
            label={t("filament:catalog.names.add")}
            onAdd={() => navigate({ to: "/filament/names/new" })}
          >
            <Combobox
              {...p}
              name="nameId"
              required
              defaultValue={c?.nameId ?? ""}
              options={[
                { value: "", label: t("filament:catalog.choose") },
                ...names.map((n) => ({ value: n.id, label: nameLabel(t, n) })),
              ]}
            />
          </PickerWithAdd>
        )}
      </FormField>
      <FormField label={t("filament:catalog.colors.colorName")} hint={locked}>
        {(p) => (
          <input
            {...p}
            name="colorName"
            required
            readOnly={!!locked}
            className={inputClass}
            defaultValue={c?.colorName}
          />
        )}
      </FormField>
      <FormField label={t("filament:catalog.colors.color")}>
        {(p) => (
          <input
            {...p}
            name="colorHex"
            type="color"
            defaultValue={c?.colorHex ?? "#808080"}
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}

/**
 * The codes of one color, below its form (ADR-0029). A color that is not saved yet has no codes
 * to show: it says to save it first.
 */
function ColorCodes({ color }: { color?: FilamentColor }) {
  const { t } = useTranslation();
  if (!color?.id)
    return (
      <Section title={t("filament:catalog.codes.title")}>
        <p className="text-muted">{t("filament:catalog.codes.saveFirst")}</p>
      </Section>
    );
  return <ColorCodeList colorId={color.id} color={color} />;
}

function ColorCodeList({ colorId, color }: { colorId: string; color?: FilamentColor }) {
  const { t } = useTranslation();
  const { data: codes, isError } = useFilamentCodes(colorId);
  const [deleting, setDeleting] = useState<FilamentCode | null>(null);
  const remove = useDeleteFilamentCode(colorId);
  // The code's weight and refill (Step 53): the code and its kind never change.
  const [editing, setEditing] = useState<FilamentCode | null>(null);
  const edit = useEditFilamentCode(colorId);
  // The offer to suggest a code the database copy lacks (Step 26b).
  const databaseOn = useDatabaseOn();
  const [suggesting, setSuggesting] = useState<FilamentCode | null>(null);
  const suggest = useSuggestFilamentCode(colorId);
  const canSuggest = (c: FilamentCode) =>
    (c.kind === "gtin" || c.kind === "article") && databaseOn && navigator.onLine && !c.suggestedAt;
  return (
    <Section title={t("filament:catalog.codes.title")} hint={t("filament:catalog.codes.hint")}>
      {isError && (
        <p role="alert" className="text-bad">
          {t("filament:loadError")}
        </p>
      )}
      {codes && (
        <DataTable
          label={t("filament:catalog.codes.title")}
          rows={codes}
          rowKey={(c) => c.id}
          columns={[
            {
              id: "code",
              header: t("filament:catalog.codes.code"),
              title: true,
              cell: (c) => (
                <span>
                  {shownCode(c.kind, c.code)}
                  {c.suggestedAt && (
                    <span className="block text-xs text-muted">
                      {t("filament:suggest.suggestedOn", { date: formatDate(c.suggestedAt) })}
                    </span>
                  )}
                </span>
              ),
              sortValue: (c) => c.code,
              filterValue: (c) => c.code,
            },
            {
              id: "kind",
              header: t("filament:catalog.codes.kind"),
              cell: (c) => t(KIND_TEXT[c.kind]),
              sortValue: (c) => c.kind,
              filterValue: (c) => c.kind,
              filterOptions: FILAMENT_CODE_KINDS.map((k) => ({
                value: k,
                label: t(KIND_TEXT[k]),
              })),
            },
            {
              id: "grams",
              header: t("filament:catalog.codes.weight"),
              numeric: true,
              cell: (c) => formatWeight(c.grams),
            },
            {
              id: "refill",
              header: t("filament:catalog.codes.refill"),
              cell: (c) =>
                c.refill ? t("filament:catalog.codes.yes") : t("filament:catalog.codes.no"),
              filterValue: (c) => (c.refill ? "yes" : "no"),
              filterOptions: [
                { value: "yes", label: t("filament:catalog.codes.yes") },
                { value: "no", label: t("filament:catalog.codes.no") },
              ],
            },
            {
              id: "actions",
              header: t("common:table.actions"),
              rowActions: "corner",
              cell: (c) => (
                <Write can="filament" level="write">
                  <span className="flex gap-1">
                    <IconButton
                      label={t("filament:catalog.codes.editNamed", {
                        code: shownCode(c.kind, c.code),
                      })}
                      onClick={() => {
                        edit.reset();
                        setEditing(c);
                      }}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </IconButton>
                    {canSuggest(c) && (
                      <IconButton
                        label={t("filament:suggest.action")}
                        onClick={() => setSuggesting(c)}
                      >
                        <Send className="size-4" aria-hidden />
                      </IconButton>
                    )}
                    <IconButton
                      label={t("common:archive.named.delete", { name: c.code })}
                      onClick={() => {
                        remove.reset();
                        setDeleting(c);
                      }}
                    >
                      <Trash2 className="size-4 text-bad" aria-hidden />
                    </IconButton>
                  </span>
                </Write>
              ),
            },
          ]}
        />
      )}
      <Write can="filament" level="write">
        <AddCode colorId={colorId} />
      </Write>
      <ConfirmDialog
        open={!!deleting}
        destructive
        title={t("common:archive.deleteTitle", { name: deleting?.code ?? "" })}
        description={
          remove.isError ? t("common:archive.errors.generic") : t("common:archive.deleteBody")
        }
        confirmLabel={t("common:archive.actions.delete")}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
      <FormDialog
        open={editing !== null}
        title={t("filament:catalog.codes.editTitle", {
          code: editing ? shownCode(editing.kind, editing.code) : "",
        })}
        busy={edit.isPending}
        error={edit.error ? t("common:archive.errors.generic") : undefined}
        onSubmit={(f) => {
          if (!editing) return;
          const grams = text(f, "grams");
          edit.mutate(
            {
              id: editing.id,
              grams: grams ? Number(grams) : null,
              refill: f.get("refill") !== null,
            },
            { onSuccess: () => setEditing(null) },
          );
        }}
        onCancel={() => setEditing(null)}
      >
        {editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={`${t("filament:catalog.codes.weight")} (g)`}>
              {(p) => (
                <input
                  {...p}
                  name="grams"
                  type="number"
                  min={0}
                  step={0.01}
                  defaultValue={editing.grams ?? ""}
                  className={inputClass}
                />
              )}
            </FormField>
            <label className="flex items-center gap-2">
              <input name="refill" type="checkbox" defaultChecked={editing.refill} />
              {t("filament:catalog.codes.refill")}
            </label>
          </div>
        )}
      </FormDialog>
      <SuggestDialog
        open={suggesting !== null}
        details={
          suggesting
            ? {
                gtin: suggesting.kind === "gtin" ? suggesting.code : undefined,
                article: suggesting.kind === "article" ? suggesting.code : undefined,
                brand: color?.brand,
                material: color?.material,
                name: color?.name,
                colorName: color?.colorName,
                hex: color?.colorHex,
                grams: suggesting.grams,
                refill: suggesting.refill,
              }
            : {}
        }
        query={
          suggesting
            ? {
                brand: color?.brand,
                material: color?.material,
                name: color?.name,
                color: color?.colorName,
                code: suggesting.code,
                grams: suggesting.grams == null ? undefined : String(suggesting.grams),
                refill: suggesting.refill ? "true" : "false",
              }
            : {}
        }
        onSuggested={() => {
          if (suggesting) suggest.mutate(suggesting.id);
          setSuggesting(null);
        }}
        onCancel={() => setSuggesting(null)}
      />
    </Section>
  );
}

/** The row under a color's codes: kind, code, weight and refill, and the Add button. */
function AddCode({ colorId }: { colorId: string }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<FilamentCodeKind>("gtin");
  const [code, setCode] = useState("");
  const [grams, setGrams] = useState("");
  const [refill, setRefill] = useState(false);
  const add = useAddFilamentCode(colorId);
  const error = add.error instanceof ApiError ? add.error : undefined;
  const errorText =
    error?.code === "invalid_code"
      ? t("filament:catalog.codes.invalid")
      : error?.code === "duplicate"
        ? t("filament:catalog.codes.duplicate")
        : error
          ? t("common:archive.errors.generic")
          : undefined;
  const submit = () =>
    add.mutate(
      { colorId, kind, code, grams: grams ? Number(grams) : null, refill },
      {
        onSuccess: () => {
          setCode("");
          setGrams("");
          setRefill(false);
        },
      },
    );
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      <FormField label={t("filament:catalog.codes.kind")}>
        {(p) => (
          <Combobox
            {...p}
            value={kind}
            onChange={(v) => setKind(v as FilamentCodeKind)}
            options={FILAMENT_CODE_KINDS.map((k) => ({ value: k, label: t(KIND_TEXT[k]) }))}
          />
        )}
      </FormField>
      <FormField label={t("filament:catalog.codes.code")} error={errorText}>
        {(p) => (
          <input
            {...p}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={inputClass}
          />
        )}
      </FormField>
      <FormField label={`${t("filament:catalog.codes.weight")} (g)`}>
        {(p) => (
          <input
            {...p}
            type="number"
            min={0}
            step={0.01}
            value={grams}
            onChange={(e) => setGrams(e.target.value)}
            className={inputClass}
          />
        )}
      </FormField>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={refill} onChange={(e) => setRefill(e.target.checked)} />
          {t("filament:catalog.codes.refill")}
        </label>
        <Button busy={add.isPending} disabled={!code.trim()} onClick={submit}>
          {t("filament:catalog.codes.add")}
        </Button>
      </div>
    </div>
  );
}
