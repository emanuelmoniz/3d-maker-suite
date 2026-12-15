import { type PrintDetail, type PrintInput, type Spool, usableOn } from "@3d-maker-suite/core";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { DateTimeInput } from "../../components/DateTimeInput.tsx";
import { FormField, formGrid, fullRow, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { PickerWithAdd } from "../../components/PickerWithAdd.tsx";
import { SaveBar, useBack, useChanged, useFormDirty } from "../../components/SaveBar.tsx";
import { TagPicker } from "../../components/TagPicker.tsx";
import { useCan } from "../../lib/auth.ts";
import { isConflict, useCatalogItem, useMachinePresets } from "../../lib/catalog.ts";
import { spoolName, useFilamentPresets, useSpools } from "../../lib/filament.ts";
import { formatWeight, toLocalInput } from "../../lib/format.ts";
import { withOwn } from "../../lib/list.ts";
import { orderName, useOrder, useOrders } from "../../lib/orders.ts";
import { useAccounting, usePreferences } from "../../lib/preferences.ts";
import { printerName, usePrinters } from "../../lib/printers.ts";
import { estimateDuration, useCreatePrint, usePatchPrint, usePrint } from "../../lib/prints.ts";
import { projectName, useProject, useProjects } from "../../lib/projects.ts";
import { useTagEditor } from "../../lib/tags.ts";
import { NewSpoolDialog } from "../filament/NewSpoolDialog.tsx";
import { useProjectLeftPrompt } from "../orders/ProjectLeftPrompt.tsx";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Only a print that is known to have gone wrong has a reason. */
const hasReason = (outcome: string) => outcome === "failed" || outcome === "cancelled";

const OUTCOMES = {
  success: "prints:outcomes.success",
  failed: "prints:outcomes.failed",
  cancelled: "prints:outcomes.cancelled",
  unknown: "prints:outcomes.unknown",
} as const;

/**
 * `id`: the print's line the row shows; a row added here has none. `loose`: that line has no spool
 * yet (waiting for review, or not tracked).
 */
type Row = {
  key: number;
  id?: string;
  spoolId: string;
  grams: string;
  loose?: PrintDetail["usages"][number];
};

function PrintForm({ print }: { print?: PrintDetail }) {
  // Adding a spool is filament write's (6.2.0 Step 3f).
  const canAddSpool = useCan("filament");
  const mayChangeOrder = useCan("costs");
  const accounting = useAccounting();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const printers = usePrinters({ archived: false }).data?.items ?? [];
  // Active projects by number, plus the print's own: the list leaves an archived one out, and
  // saving without it would unlink the print.
  const active = useProjects().data?.items ?? [];
  const own = useProject(print?.projectId ?? "").data;
  const projects = [...active, ...(own && !active.some((p) => p.id === own.id) ? [own] : [])].sort(
    (a, b) => a.number - b.number,
  );
  // ponytail: the newest 100 orders; a search if anyone keeps more open.
  const orders = withOwn(
    useOrders({ pageSize: "100" }).data?.items ?? [],
    useOrder(print?.orderId ?? "").data,
  );
  const projectLeft = useProjectLeftPrompt();
  const spools = useSpools().data?.items ?? [];
  const _presets = useFilamentPresets().data?.items ?? [];
  const reasons = usePreferences().data?.values.failureReasons ?? [];
  const create = useCreatePrint();
  const patch = usePatchPrint(print?.id ?? "");
  const save = print ? patch : create;
  const tags = useTagEditor("print", print?.id);
  const [outcome, setOutcome] = useState<string>(print?.outcome ?? "success");
  // The select starts on the first printer until the user picks one.
  const [printerId, setPrinterId] = useState(print?.printerId ?? "");
  const modelId = printers.find((p) => p.id === (printerId || printers[0]?.id))?.modelId;
  // Presets for the printer's model, plus the one already saved (even if the model changed).
  const saved = useCatalogItem("machine-presets", print?.machinePresetId ?? undefined).data;
  const listed = useMachinePresets().data ?? [];
  // An archived preset isn't listed, but the print keeps it.
  const machinePresets = (
    saved && !listed.some((mp) => mp.id === saved.id) ? [...listed, saved] : listed
  ).filter((mp) => mp.printerModelId === modelId || mp.id === print?.machinePresetId);
  const [machinePresetId, setMachinePresetId] = useState(print?.machinePresetId ?? "");
  // The filament row a new spool is for.
  const [addSpoolTo, setAddSpoolTo] = useState<Row | null>(null);
  const [rows, setRows] = useState<Row[]>(
    (print?.usages ?? []).map((u, key) => ({
      key,
      id: u.id,
      spoolId: u.spoolId ?? "",
      grams: String(u.grams ?? ""),
      loose: u.spoolId ? undefined : u,
    })),
  );
  const [estimated, setEstimated] = useState(print?.durationEstimated ?? false);
  const [nextKey, setNextKey] = useState(rows.length);
  const form = useFormDirty();
  const back = useBack();
  const picked = useChanged([outcome, printerId, machinePresetId, rows, estimated]);
  const [startedAt, setStartedAt] = useState(
    toLocalInput(print?.startedAt ?? new Date().toISOString()),
  );
  const startedIso = Number.isNaN(Date.parse(startedAt)) ? null : new Date(startedAt).toISOString();
  // Spools that can take the print: not empty, not opened after it started; plus the slot's own.
  const spoolsFor = (r: Row) =>
    spools.filter(
      (s) =>
        s.id === r.spoolId ||
        (!s.archivedAt && s.status !== "empty" && (!startedIso || usableOn(s, startedIso))),
    );
  const setRow = (key: number, p: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  // What the printer said about a line without a spool, and why it has none.
  const looseHint = (u: NonNullable<Row["loose"]>) => (
    <span className="inline-flex items-center gap-2">
      {u.colorHex && (
        <span
          aria-hidden
          className="size-4 rounded-full border border-border"
          style={{ background: u.colorHex }}
        />
      )}
      {t("prints:form.looseHint", {
        filament: [u.material, u.colorHex].filter(Boolean).join(" ") || t("prints:review.unknown"),
        state: t(u.dismissed ? "prints:detail.untracked" : "prints:detail.waiting"),
      })}
    </span>
  );
  const spoolLabel = (s: Spool) =>
    t("prints:form.spoolOption", {
      name: spoolName(t, s),
      weight: formatWeight(s.remainingGrams),
    });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const hours = Number(text(f, "hours") || 0);
    const minutes = Number(text(f, "minutes") || 0);
    const body: PrintInput = {
      number: text(f, "number") ? Number(text(f, "number")) : undefined,
      printerId: text(f, "printer"),
      projectId: text(f, "project") || null,
      // Accounting off has no field: the print stays in its order while it has a project.
      orderId: accounting
        ? text(f, "order") || null
        : text(f, "project")
          ? (print?.orderId ?? null)
          : null,
      machinePresetId: text(f, "machinePreset") || null,
      title: text(f, "title"),
      startedAt: new Date(text(f, "startedAt")).toISOString(),
      durationSec: hours || minutes ? Math.round(hours * 3600 + minutes * 60) : null,
      durationEstimated: estimated && !!(hours || minutes),
      outcome: outcome as PrintInput["outcome"],
      failureReason: hasReason(outcome) ? text(f, "failureReason") || null : null,
      notes: text(f, "notes") || null,
      energyWh: text(f, "energy") ? Number(text(f, "energy")) : null,
      // A line without a spool left empty is not sent: the server keeps it as it is.
      usages: rows
        .filter((r) => r.spoolId && Number(r.grams) > 0)
        // Each line keeps its own slot and tag on the server; a new row has neither.
        .map((r) => ({ id: r.id, spoolId: r.spoolId, grams: Number(r.grams) })),
    };
    // It leaves its order, or takes its project out of it: maybe the project goes too.
    const left =
      print?.orderId && (body.orderId !== print.orderId || body.projectId !== print.projectId)
        ? { orderId: print.orderId, projectId: print.projectId }
        : null;
    // Dropping the project changes the order (costs write); without it the print only leaves it.
    const drop =
      left && mayChangeOrder && accounting
        ? await projectLeft.confirm(left.orderId, left.projectId, print?.id ?? "")
        : false;
    // Rows of lines without a spool that were taken off the form.
    const removedUsages = (print?.usages ?? [])
      .filter((u) => !u.spoolId && !rows.some((r) => r.id === u.id))
      .map((u) => u.id);
    // mutateAsync, not mutate's callbacks: saving an edit remounts this form (see PrintEditPage),
    // which would drop them.
    const saved = (await (print
      ? patch.mutateAsync({ ...body, removedUsages })
      : create.mutateAsync(body)
    ).catch(() => null)) as PrintDetail | null;
    if (!saved) return;
    await tags.persist(saved.id);
    if (drop && left?.projectId) await projectLeft.drop(left.orderId, left.projectId);
    if (print) navigate({ to: "/prints/$id", params: { id: saved.id }, ignoreBlocker: true });
    else navigate({ to: "/prints", ignoreBlocker: true });
  };

  const totalGrams = rows.reduce((sum, r) => sum + (Number(r.grams) > 0 ? Number(r.grams) : 0), 0);
  const dur = print?.durationSec ?? 0;
  const hasDur = print?.durationSec != null;
  const reasonOptions = [
    ...new Set([...reasons, ...(print?.failureReason ? [print.failureReason] : [])]),
  ];
  return (
    <>
      <form ref={form.ref} onSubmit={onSubmit} className={formGrid}>
        <FormField
          label={t("prints:form.number")}
          hint={print ? undefined : t("prints:form.numberHint")}
        >
          {(p) => (
            <input
              {...p}
              name="number"
              type="number"
              min={1}
              step={1}
              className={inputClass}
              defaultValue={print?.number}
            />
          )}
        </FormField>
        <FormField label={t("prints:form.title")}>
          {(p) => (
            <input
              {...p}
              name="title"
              required
              className={inputClass}
              defaultValue={print?.title}
            />
          )}
        </FormField>
        <FormField label={t("prints:form.printer")}>
          {(p) => (
            <Combobox
              {...p}
              name="printer"
              required
              defaultValue={print?.printerId}
              onChange={setPrinterId}
              options={printers.map((pr) => ({ value: pr.id, label: printerName(t, pr) }))}
            />
          )}
        </FormField>
        <FormField label={t("prints:form.project")}>
          {(p) => (
            <Combobox
              // Options arrive after the form: remount so defaultValue applies.
              key={projects.length}
              {...p}
              name="project"
              // A new print needs one; an old one may be saved while it has none yet.
              required={!print}
              defaultValue={print?.projectId ?? ""}
              options={[
                {
                  value: "",
                  label: t(print ? "prints:form.noProject" : "prints:form.pickProject"),
                },
                ...projects.map((pr) => ({ value: pr.id, label: projectName(t, pr) })),
              ]}
            />
          )}
        </FormField>
        {accounting && (
          <FormField label={t("orders:printOrder.label")} hint={t("orders:printOrder.hint")}>
            {(p) => (
              <Combobox
                // Options arrive after the form: remount so defaultValue applies.
                key={orders.length}
                {...p}
                name="order"
                defaultValue={print?.orderId ?? ""}
                options={[
                  { value: "", label: t("orders:printOrder.none") },
                  ...orders.map((o) => ({ value: o.id, label: orderName(t, o) })),
                ]}
              />
            )}
          </FormField>
        )}
        {modelId && (
          <FormField label={t("prints:form.machinePreset")}>
            {(p) => (
              <Combobox
                // Options change with the printer; remount so defaultValue applies.
                key={`${modelId}:${machinePresets.length}`}
                {...p}
                name="machinePreset"
                defaultValue={machinePresetId}
                onChange={setMachinePresetId}
                options={[
                  { value: "", label: "" },
                  ...machinePresets.map((mp) => ({ value: mp.id, label: mp.name })),
                ]}
              />
            )}
          </FormField>
        )}
        <FormField label={t("prints:form.startedAt")}>
          {(p) => (
            <DateTimeInput
              {...p}
              name="startedAt"
              required
              value={startedAt}
              onChange={setStartedAt}
            />
          )}
        </FormField>
        <FormField label={t("prints:form.outcome")}>
          {(p) => (
            <Combobox
              {...p}
              value={outcome}
              onChange={setOutcome}
              options={Object.entries(OUTCOMES).map(([k, key]) => ({ value: k, label: t(key) }))}
            />
          )}
        </FormField>
        {hasReason(outcome) && (
          <FormField label={t("prints:form.failureReason")}>
            {(p) => (
              <Combobox
                {...p}
                name="failureReason"
                defaultValue={print?.failureReason ?? ""}
                options={[
                  { value: "", label: t("prints:form.noReason") },
                  ...reasonOptions.map((r) => ({ value: r, label: r })),
                ]}
              />
            )}
          </FormField>
        )}
        <fieldset className="grid gap-3">
          <legend className="font-medium">
            {t("prints:form.filament")} <HintIcon text={t("prints:form.filamentHint")} />
          </legend>
          {rows.map((r) => (
            <div key={r.key} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <FormField label={t("prints:form.spool")} hint={r.loose && looseHint(r.loose)}>
                  {(p) => {
                    const picker = (
                      <Combobox
                        {...p}
                        required={!r.loose}
                        value={r.spoolId}
                        onChange={(v) => setRow(r.key, { spoolId: v })}
                        options={[
                          { value: "", label: "" },
                          ...spoolsFor(r).map((s) => ({
                            value: s.id,
                            label: spoolLabel(s),
                            color: s.colorHex,
                          })),
                        ]}
                      />
                    );
                    return canAddSpool ? (
                      <PickerWithAdd
                        label={t("prints:form.newSpool")}
                        onAdd={() => setAddSpoolTo(r)}
                      >
                        {picker}
                      </PickerWithAdd>
                    ) : (
                      picker
                    );
                  }}
                </FormField>
              </div>
              <div className="w-24">
                <FormField label={t("prints:form.grams")}>
                  {(p) => (
                    <input
                      {...p}
                      required
                      // Without a spool the line stays as it is, grams included.
                      disabled={!!r.loose && !r.spoolId}
                      placeholder={r.loose ? t("prints:review.gramsUnknown") : undefined}
                      type="number"
                      min={0.01}
                      step={0.01}
                      className={inputClass}
                      value={r.grams}
                      onChange={(e) => setRow(r.key, { grams: e.target.value })}
                    />
                  )}
                </FormField>
              </div>
              <Button
                aria-label={t("prints:form.removeSpool")}
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Trash2 className="size-4 text-bad" aria-hidden />
              </Button>
            </div>
          ))}
          <div>
            <Button
              onClick={() => {
                setRows((rs) => [...rs, { key: nextKey, spoolId: "", grams: "" }]);
                setNextKey(nextKey + 1);
              }}
            >
              <Plus className="size-4" aria-hidden />
              {t("prints:form.addSpool")}
            </Button>
          </div>
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-4" onInput={() => setEstimated(false)}>
          <legend className="mb-1.5 font-medium">{t("prints:form.duration")}</legend>
          <FormField label={t("prints:form.hours")}>
            {(p) => (
              <input
                {...p}
                name="hours"
                type="number"
                min={0}
                step={1}
                className={inputClass}
                defaultValue={hasDur ? Math.floor(dur / 3600) : ""}
              />
            )}
          </FormField>
          <FormField label={t("prints:form.minutes")}>
            {(p) => (
              <input
                {...p}
                name="minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                className={inputClass}
                defaultValue={hasDur ? Math.floor((dur % 3600) / 60) : ""}
              />
            )}
          </FormField>
          <Button
            type="button"
            variant="secondary"
            className="col-span-2 justify-self-start"
            disabled={!totalGrams}
            title={totalGrams ? undefined : t("prints:form.estimateNeedsFilament")}
            onClick={async (e) => {
              const form = e.currentTarget.form;
              const sec = await estimateDuration(printerId || printers[0]?.id || "", totalGrams);
              const set = (name: string, v: number) => {
                const el = form?.elements.namedItem(name);
                if (el instanceof HTMLInputElement) el.value = String(v);
              };
              const min = Math.round(sec / 60);
              set("hours", Math.floor(min / 60));
              set("minutes", min % 60);
              setEstimated(true);
            }}
          >
            {t("prints:form.estimate")}
          </Button>
        </fieldset>
        <FormField label={t("prints:form.energy")} hint={t("prints:form.energyHint")}>
          {(p) => (
            <input
              {...p}
              name="energy"
              type="number"
              min={0}
              step="any"
              className={inputClass}
              defaultValue={print?.energySource === "measured" ? (print.energyWh ?? "") : ""}
            />
          )}
        </FormField>
        <TagPicker value={tags.value} onChange={tags.onChange} className={fullRow} />
        <FormField label={t("prints:form.notes")} wide>
          {(p) => (
            <textarea
              {...p}
              name="notes"
              className={`${inputClass} h-24 py-2`}
              defaultValue={print?.notes ?? ""}
            />
          )}
        </FormField>
        {save.isError && (
          <p role="alert" className={`text-bad ${fullRow}`}>
            {t(isConflict(save.error) ? "prints:form.numberTaken" : "prints:form.error")}
          </p>
        )}
        <div className={fullRow}>
          <SaveBar
            dirty={form.dirty || picked || tags.dirty}
            busy={save.isPending}
            isNew={!print}
            blocked={!printers.length}
            saveLabel={t("prints:form.save")}
            onCancel={back}
          />
        </div>
        {projectLeft.dialog}
      </form>
      <NewSpoolDialog
        open={
          addSpoolTo && {
            colorHex: addSpoolTo.loose?.colorHex ?? undefined,
            filament: addSpoolTo.loose?.material ?? undefined,
          }
        }
        onClose={() => setAddSpoolTo(null)}
        onSaved={(sp) => addSpoolTo && setRow(addSpoolTo.key, { spoolId: sp.id })}
      />
    </>
  );
}

export function PrintCreatePage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("prints:form.addTitle")} backTo={{ to: "/prints" }} />
      <PrintForm />
    </>
  );
}

export function PrintEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = usePrint(id);
  if (isError) return <ItemMissing back="/prints" />;
  return (
    <>
      <PageHeader
        title={t("prints:form.editTitle")}
        backTo={{ to: "/prints/$id", params: { id } }}
      />
      {/* key: the form is uncontrolled, so remount when the saved print arrives */}
      {data && <PrintForm key={data.updatedAt} print={data} />}
    </>
  );
}
