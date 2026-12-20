import {
  addDays,
  type Client,
  type CostContext,
  computeCost,
  computeQuote,
  type Discounts,
  discountsForClient,
  estimateEnergyWh,
  fromClient,
  localDay,
  NO_DISCOUNTS,
  type PlateCost,
  type PlateSetupInput,
  type ProjectSlicing,
  plateCostLeftOut,
  plateCostOnPrinter,
  plateRates,
  QUOTE_LABOR_LINE_KEY,
  QUOTE_PRODUCTION_LINE_KEY,
  QUOTE_STATUSES,
  QUOTE_TAX_TARGETS,
  QUOTE_UPLOAD_PREFIX,
  QUOTE_UPLOADS_LINE_KEY,
  type Quote,
  type QuoteBreakdownLine,
  type QuoteLineDetail,
  type QuoteManualLine,
  type QuoteOverrides,
  type QuoteStatus,
  type QuoteTaxChoice,
  type QuoteTaxTarget,
  type QuoteUpload,
  quoteLinePrices,
  quoteOverridesSchema,
  toMinor,
} from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, type LinkProps, useNavigate, useParams } from "@tanstack/react-router";
import { ClipboardList, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import {
  MaterialUsage,
  PrinterHint,
  ProductionCost,
  ProductionParts,
  QuoteBreakdownView,
} from "../../components/CostBreakdown.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { DecimalInput } from "../../components/DecimalInput.tsx";
import { DiscountFields } from "../../components/DiscountFields.tsx";
import { FoldHeader } from "../../components/FoldHeader.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { PickerWithAdd } from "../../components/PickerWithAdd.tsx";
import { PlateCostFields } from "../../components/PlateCostFields.tsx";
import {
  PlateSlice,
  plateKey,
  SliceSetup,
  type SliceSetupFile,
} from "../../components/SliceSetup.tsx";
import { Write } from "../../components/Write.tsx";
import { api } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { useClient, useClients } from "../../lib/clients.ts";
import {
  changePlates,
  detailsByProject,
  estimateByProject,
  estimateSlicedPlates,
  filamentMeters,
  type QuotePlate,
  quoteFileUrl,
  quoteName,
  type SlicedPlate,
  storedUsage,
  useCostContext,
  usePatchQuote,
  useQuote,
  useQuoteSlice,
  useRunQuoteSlice,
  useSaveQuote,
  useUploadQuoteFile,
  withProjectSlices,
} from "../../lib/cost.ts";
import { useFilamentPresets, useSpools } from "../../lib/filament.ts";
import { formatDate, formatList } from "../../lib/format.ts";
import { withOwn } from "../../lib/list.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { printerName } from "../../lib/printers.ts";
import {
  projectFileUrl,
  projectName,
  useProject,
  useProjectSlicing,
  useProjects,
} from "../../lib/projects.ts";
import { useDocumentTemplates } from "../../lib/templates.ts";
import { NewClientDialog } from "../clients/NewClientDialog.tsx";
import { QuoteDocument } from "./QuoteDocument.tsx";
import { QUOTE_STATUS_LABELS } from "./QuoteStatusPill.tsx";
import { QuoteTaxes } from "./QuoteTaxes.tsx";

type Row = { label: string; grams: number; price: number | null };
/**
 * Calculator state, saved as the quote's `form`. Money is in major units here (what people type),
 * minor units in the maths. One print = every plate once, plus the part typed in by hand.
 */
type Form = {
  /** The quote's projects, in the order added (6.4.0 Step 20); saved as the quote's own. */
  projectIds: string[];
  /** 3MFs added to this quote; their plates' `file` is `upload:<id>`. */
  uploads: QuoteUpload[];
  /** Plates of the projects' or the uploaded 3MFs, each with its project, and its slice once sliced. */
  plates: QuotePlate[];
  // Typed in by hand and added to the plates (all a quote had before Step 18).
  printerId: string;
  powerW: number;
  minutes: number;
  filaments: Row[];
  /** Production cost options of that print, as on a plate; absent in older quotes (Step 23d). */
  cost?: PlateCost;
  /** Prints. */
  quantity: number;
  /** Per print. */
  laborHours: number;
  laborRate: number;
  /** For the whole quote, once (6.6.0 Step 20b). */
  projectLaborHours: number;
  projectLaborRate: number;
  failureMarginPct: number;
  markupPct: number;
  /** Per target; an amount in minor units (6.4.0 Step 21b). */
  discounts: Discounts;
  /** Per tax target, with a copy of the picked tax (6.4.0 Step 21; `other` since 6.5.0 Step 12b). */
  taxes: Record<QuoteTaxTarget, QuoteTaxChoice>;
  /**
   * Line names and prices typed over the calculated ones, in major units (what people type);
   * absent in quotes saved before overrides. Money is minor units in the maths (`computeQuote`).
   */
  overrides?: QuoteOverrides;
};

const emptyRow = (): Row => ({ label: "", grams: 0, price: null });
/** What the production cost comes from: a change here works the price out again (6.5.0 Step 6b). */
const productionOf = (f: Form) =>
  JSON.stringify([
    f.projectIds,
    f.uploads,
    f.plates.map(({ result: _, ...p }) => p),
    f.printerId,
    f.powerW,
    f.minutes,
    f.filaments,
    f.cost,
  ]);
/** The pricing settings: a change here prices the stored production cost again. */
const pricingOf = (f: Form) =>
  JSON.stringify([
    f.quantity,
    f.laborHours,
    f.laborRate,
    f.projectLaborHours,
    f.projectLaborRate,
    f.failureMarginPct,
    f.markupPct,
    f.discounts,
    f.taxes,
    f.overrides,
  ]);
const isUpload = (file: string) => file.startsWith(QUOTE_UPLOAD_PREFIX);
/** An added line's kinds (6.5.0 Step 12b). */
const KIND_LABELS = {
  production: "costs:overrides.kinds.production",
  labour: "costs:overrides.kinds.labour",
  other: "costs:overrides.kinds.other",
} as const satisfies Record<QuoteTaxTarget, string>;
/** A row of the Quote lines block: name, kind (added lines only, Step 12b), price, action. */
const lineGrid =
  "grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_7rem_auto]";
/** A plate on the quote: its project (none for uploads), file and plate. */
const sliceKey = (p: { projectId: string | null; file: string; plate: number }) =>
  `${p.projectId ?? ""}|${plateKey(p)}`;

const initial = (ctx: CostContext): Form => ({
  projectIds: [],
  uploads: [],
  plates: [],
  printerId: "",
  powerW: 0,
  minutes: 0,
  filaments: [emptyRow()],
  quantity: 1,
  laborHours: 0,
  laborRate: ctx.quoteDefaults.laborRatePerHour / 100,
  projectLaborHours: 0,
  projectLaborRate: ctx.quoteDefaults.laborRatePerHour / 100,
  failureMarginPct: ctx.quoteDefaults.failureMarginPct,
  markupPct: ctx.quoteDefaults.markupPct,
  discounts: NO_DISCOUNTS,
  taxes: {
    production: { on: false, tax: null, included: ctx.quoteDefaults.taxProductionIncluded },
    labour: { on: false, tax: null, included: ctx.quoteDefaults.taxLabourIncluded },
    other: { on: false, tax: null, included: ctx.quoteDefaults.taxOtherIncluded },
  },
});

/**
 * A saved quote's form over the defaults; quotes from before Step 18 lack the plates and had
 * `plate`. Its projects are the quote's own. Plates from before Step 20 have no `projectId`: they
 * are the quote's one project's, or uploaded; a plate of no project the quote has is dropped.
 */
function restore(ctx: CostContext, saved: Quote | undefined): Form {
  const {
    plate: _old,
    projectId: _one,
    overrides: _savedOverrides,
    ...rest
  } = (saved?.form ?? {}) as Partial<Form> & {
    plate?: unknown;
    projectId?: unknown;
    overrides?: unknown;
  };
  const projectIds = saved?.projectIds ?? [];
  const plates = (rest.plates ?? [])
    .map((p) => ({
      ...p,
      projectId: isUpload(p.file) ? null : (p.projectId ?? projectIds[0] ?? null),
    }))
    .filter((p) => (p.projectId ? projectIds.includes(p.projectId) : isUpload(p.file)));
  // Typed overrides, as saved; a quote from before them, or one with junk there, has none.
  const overrides = quoteOverridesSchema.safeParse(_savedOverrides);
  const fresh = initial(ctx);
  // A form saved before the tax on other (6.5.0 Step 12b) starts it as a copy of its production
  // tax, as migration 0175 does; one before taxes takes the defaults.
  const taxes = rest.taxes && {
    ...fresh.taxes,
    ...rest.taxes,
    other: rest.taxes.other ?? rest.taxes.production ?? fresh.taxes.other,
  };
  return {
    ...fresh,
    ...rest,
    ...(taxes && { taxes }),
    plates,
    projectIds,
    ...(overrides.success && { overrides: overrides.data }),
  };
}

/** A project's saved setup as plates; a slice counts only while it's current. */
const fromProject = (s: ProjectSlicing): SlicedPlate[] =>
  s.plates.map((p) => ({
    file: p.file,
    plate: p.plate,
    // The print counts come along (Step 24); the quote then keeps its own.
    quantity: p.quantity,
    fileQuantity: p.fileQuantity,
    printerId: p.printerId,
    machinePresetId: p.machinePresetId,
    processPresetId: p.processPresetId,
    useDefaultProcessPreset: p.useDefaultProcessPreset,
    filaments: p.filaments,
    spools: p.spools,
    kept: p.kept,
    slicerIntegrationId: p.slicerIntegrationId,
    // Production cost options come along (Step 23d); the quote then keeps its own.
    cost: p.cost ?? {},
    result: p.needsSlicing ? null : p.result,
  }));

function Num({
  label,
  value,
  onChange,
  hint,
  min,
  whole,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  hint?: string;
  min?: number;
  whole?: boolean;
}) {
  return (
    <FormField label={label} hint={hint}>
      {(p) => <DecimalInput {...p} value={value} min={min} whole={whole} onChange={onChange} />}
    </FormField>
  );
}

const panel = "grid gap-4 rounded-lg border border-border bg-surface p-4";

/** One print typed in by hand: only while the quote has no files. */
function ByHand({
  ctx,
  f,
  set,
}: {
  ctx: CostContext;
  f: Form;
  set: (patch: Partial<Form>) => void;
}) {
  const { t } = useTranslation();
  const row = (i: number, patch: Partial<Row>) =>
    set({ filaments: f.filaments.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  return (
    <>
      <h3 className="font-medium">
        {t("costs:form.byHand")} <HintIcon text={t("costs:form.byHandHint")} />
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="font-medium">{t("costs:form.printer")}</span>
          <Combobox
            value={f.printerId}
            onChange={(v) => {
              const p = ctx.printers.find((x) => x.id === v);
              set({
                printerId: v,
                powerW: p?.powerW ?? f.powerW,
                cost: plateCostOnPrinter(f.cost, p),
              });
            }}
            options={[
              { value: "", label: t("costs:form.noPrinter") },
              ...ctx.printers.map((p) => ({ value: p.id, label: printerName(t, p) })),
            ]}
          />
        </label>
        <Num
          label={t("costs:form.power")}
          value={f.powerW}
          onChange={(n) => set({ powerW: n ?? 0 })}
        />
        <Num
          label={t("costs:form.minutes")}
          value={f.minutes}
          onChange={(n) => set({ minutes: n ?? 0 })}
        />
      </div>
      {/* With a printer: what its cost counts, as on a plate (no printer: no wear to switch). */}
      <PlateCostFields
        as="h4"
        printer={ctx.printers.find((p) => p.id === f.printerId)}
        value={f.cost}
        onChange={(cost) => set({ cost })}
      />

      <h4 className="font-medium">{t("costs:form.filament")}</h4>
      <ul className="grid gap-3">
        {f.filaments.map((r, i) => (
          <li
            key={i}
            className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_7rem_8rem_auto]"
          >
            <label className="col-span-2 grid gap-1.5 sm:col-span-1">
              <span className="font-medium">{t("costs:form.material")}</span>
              <input
                className={inputClass}
                value={r.label}
                onChange={(e) => row(i, { label: e.target.value })}
              />
            </label>
            <Num
              label={t("costs:form.grams")}
              value={r.grams}
              onChange={(n) => row(i, { grams: n ?? 0 })}
            />
            <Num
              label={t("costs:form.pricePerKg")}
              value={r.price}
              onChange={(n) => row(i, { price: n })}
            />
            <Button
              variant="ghost"
              aria-label={t("costs:form.removeFilament")}
              disabled={f.filaments.length === 1}
              onClick={() => set({ filaments: f.filaments.filter((_, j) => j !== i) })}
            >
              <Trash2 className="size-4 text-bad" aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <div>
        <Button onClick={() => set({ filaments: [...f.filaments, emptyRow()] })}>
          <Plus className="size-4" aria-hidden />
          {t("costs:form.addFilament")}
        </Button>
      </div>
    </>
  );
}

/**
 * The plates of one project, or of the uploaded files: its own `SliceSetup`. A plate ticked again
 * gets back the setup it had here, else the project's saved one (`saved`).
 */
function PlateGroup({
  label,
  onRemove,
  removeLabel,
  files,
  plates,
  saved,
  onChange,
  projectSlicerId,
  defaultPrinterId,
  plateInfo,
  children,
}: {
  /** The group's name: its title and accessible name. */
  label: string;
  onRemove?: () => void;
  removeLabel?: string;
  files: SliceSetupFile[];
  plates: SlicedPlate[];
  saved: SlicedPlate[];
  onChange: (next: SlicedPlate[]) => void;
  projectSlicerId?: string | null;
  defaultPrinterId: string | null | undefined;
  plateInfo: (key: string) => ReactNode;
  children?: ReactNode;
}) {
  // Plates unticked here, so ticking one again brings its setup (and slice) back.
  const [unticked, setUnticked] = useState<SlicedPlate[]>([]);
  // A folding card, as the print setup's files: closed at first, the name and remove outside.
  const [open, setOpen] = useState(false);
  const heading = useId();
  const body = useId();
  const change = (next: PlateSetupInput[]) => {
    const keys = new Set(next.map(plateKey));
    const gone = plates.filter((p) => !keys.has(plateKey(p)));
    setUnticked([...gone, ...unticked]);
    onChange(changePlates(next, plates, [...gone, ...unticked, ...saved]));
  };
  return (
    <section aria-labelledby={heading} className="rounded-lg border border-border bg-surface">
      <FoldHeader
        as="h4"
        headingId={heading}
        bodyId={body}
        open={open}
        onToggle={() => setOpen(!open)}
        title={label}
        end={
          onRemove && (
            <Button variant="ghost" aria-label={removeLabel} onClick={onRemove}>
              <Trash2 className="size-4 text-bad" aria-hidden />
            </Button>
          )
        }
      />
      <div id={body} hidden={!open} className="grid gap-3 border-t border-border p-3 sm:p-4">
        {children}
        {files.length > 0 && (
          <SliceSetup
            files={files}
            value={plates}
            onChange={change}
            defaultPrinterId={defaultPrinterId}
            projectSlicerId={projectSlicerId}
            plateInfo={plateInfo}
            headingLevel="h5"
            fold
          />
        )}
      </div>
    </section>
  );
}

/** One project of the quote: its name, a remove button and its plates. */
function ProjectPlates({
  id,
  ...group
}: { id: string } & Pick<
  Parameters<typeof PlateGroup>[0],
  "plates" | "onChange" | "onRemove" | "defaultPrinterId" | "plateInfo"
>) {
  const { t } = useTranslation();
  const project = useProject(id).data;
  const setup = useProjectSlicing(id).data;
  const name = project ? projectName(t, project) : t("projects:hidden");
  return (
    <PlateGroup
      {...group}
      label={name}
      removeLabel={t("costs:form.removeProject", { name })}
      saved={setup ? fromProject(setup) : []}
      projectSlicerId={project?.slicerIntegrationId}
      files={(project?.meta.models ?? []).map((m) => ({
        path: m.file,
        label: m.file,
        plates: m.plates,
        printerModel: m.printerModel,
        nozzleDiameter: m.nozzleDiameter,
        processPreset: m.processPreset,
        machinePreset: m.machinePreset,
        thumbnailUrl: (entry: string) => projectFileUrl(id, m.file, entry),
      }))}
    />
  );
}

/** A new quote, or `editing` (its page, `/quotes/<id>`) restored as saved. */
function QuoteForm({ ctx, editing }: { ctx: CostContext; editing?: Quote }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const projects = useProjects().data?.items ?? [];
  const allProjects = useProjects(true).data?.items ?? [];
  const [clientId, setClientId] = useState(editing?.clientId ?? "");
  // ponytail: first 100 clients in the picker (it searches them); a server search if anyone has more.
  const clients = withOwn(
    useClients({ pageSize: "100" }).data?.items ?? [],
    useClient(clientId).data,
  );
  const client = clients.find((c) => c.id === clientId);
  // A reader sees a saved quote and may try numbers, but saves, uploads and slices nothing.
  const mayWrite = useCan("costs");
  // The templates' editor is Quotes Manage, like Settings → Documents.
  const mayManageTemplates = useCan("costs", "manage");
  const save = useSaveQuote();
  const patch = usePatchQuote();
  const qc = useQueryClient();
  const upload = useUploadQuoteFile();
  const runSlice = useRunQuoteSlice();
  const presets = useFilamentPresets().data?.items ?? [];
  const spools = useSpools().data?.items ?? [];
  const prefs = usePreferences().data?.values;
  const defaultPrinterId = prefs?.defaultPrinterId;
  // A quote saved with a tax keeps its Taxes section after "Use taxes" is switched off.
  const showTaxes = !!prefs?.taxesEnabled || !!editing?.quote.tax;
  const [f, setF] = useState<Form>(() => restore(ctx, editing));
  // A saved quote opens with what it stored (6.5.0 Step 6b): its production cost and figures stay
  // until Update, or until its plates, projects, files or typed-in print change.
  const [opened] = useState(() => ({ production: productionOf(f), pricing: pricingOf(f) }));
  const [live, setLive] = useState(!editing);
  // Update chosen: the changed projects' lines are stamped again on the next save.
  const [updated, setUpdated] = useState(false);
  // Keep: the notice is hidden for this visit; the quote stays outdated.
  const [dismissed, setDismissed] = useState(false);
  const stored = editing && !live && productionOf(f) === opened.production ? editing : undefined;
  const [notes, setNotes] = useState(editing?.notes ?? "");
  // The client's own reference, such as their order number (6.5.0 Step 6).
  const [clientReference, setClientReference] = useState(editing?.clientReference ?? "");
  // Null until typed: then today plus the validity days, also for a quote saved before the field.
  const [validUntil, setValidUntil] = useState(editing?.validUntil ?? null);
  // Its status (6.5.0 Step 6c), on a saved quote: sent only when changed here, since a send, an
  // order or a new Valid until can move it on the server too.
  const [status, setStatus] = useState<QuoteStatus>(editing?.status ?? "open");
  const [savedStatus, setSavedStatus] = useState(editing?.status);
  const defaultUntil =
    prefs && addDays(localDay(new Date().toISOString()), prefs.quoteValidityDays);
  // The document template it picks (6.4.0 Step 22a): "" = the default, also once a picked one goes.
  const [documentTemplateId, setDocumentTemplateId] = useState(editing?.documentTemplateId ?? "");
  const documentTemplates = (useDocumentTemplates().data ?? []).filter((x) => x.type === "quote");
  const defaultTemplate = documentTemplates.find((x) => x.isDefault);
  const pickedTemplate = documentTemplates.some((x) => x.id === documentTemplateId && !x.isDefault)
    ? documentTemplateId
    : "";
  const [newClient, setNewClient] = useState(false);
  // The project picked to add (Add project).
  const [toAdd, setToAdd] = useState("");
  // Replaces the page, so Back still leads to the list after a save.
  const open = (id: string) => navigate({ to: "/quotes/$id", params: { id }, replace: true });
  const set = (patch: Partial<Form>) => setF((cur) => ({ ...cur, ...patch }));
  const printer = ctx.printers.find((p) => p.id === f.printerId);
  // Only a pick moves the discounts: a saved quote opens as it was (6.4.0 Step 21c).
  const pickClient = (id: string, next: Client | undefined = clients.find((c) => c.id === id)) => {
    if (id === clientId) return;
    setClientId(id);
    setF((cur) => ({
      ...cur,
      discounts: discountsForClient(cur.discounts, client?.discounts, next?.discounts),
    }));
  };

  // Slices made here are merged in as they come, and saved with the plates. The print counts are
  // not part of a slice (Step 24), so typing one never asks the slicer again.
  const toSlice = {
    plates: f.plates
      .filter((p) => !p.result)
      .map(({ result: _, quantity: _q, fileQuantity: _f, ...setup }) => setup),
  };
  const slice = useQuoteSlice(toSlice, mayWrite);
  const sliceOf = (p: { projectId: string | null; file: string; plate: number }) =>
    slice.data?.plates.find((s) => sliceKey(s) === sliceKey(p));
  const plates: QuotePlate[] = f.plates.map((p) => ({
    ...p,
    result: p.result ?? sliceOf(p)?.result ?? null,
  }));
  const left = toSlice.plates.filter((p) => {
    const job = sliceOf(p)?.job;
    return job && job !== "waiting";
  }).length;
  const unsliced = plates.filter((p) => !p.result).length;
  // Files picked (a project's plates, or uploads): they are the print. Else it's typed in.
  const byHand = !plates.length && !f.uploads.length;
  /** One group's plates (a project's, or the uploads' with null) after a change there. */
  const setGroup = (projectId: string | null) => (next: SlicedPlate[]) =>
    set({
      plates: [
        ...plates.filter((p) => p.projectId !== projectId),
        ...next.map((p) => ({ ...p, projectId })),
      ],
    });
  const plateInfo = (projectId: string | null) => (key: string) => {
    const p = plates.find((x) => x.projectId === projectId && plateKey(x) === key);
    const s = p && sliceOf(p);
    return (
      p && (
        <PlateSlice
          plate={{
            job: p.result ? null : (s?.job ?? null),
            result: p.result,
            error: p.result ? null : (s?.error ?? null),
            needsSlicing: !p.result,
          }}
        />
      )
    );
  };

  // A project brings its saved setup (plates, printers, presets, filaments) and its slices.
  const addProject = () => {
    const id = toAdd;
    setToAdd("");
    if (!id || f.projectIds.includes(id)) return;
    setF((cur) => ({ ...cur, projectIds: [...cur.projectIds, id] }));
    void qc
      .fetchQuery({
        queryKey: ["projects", id, "slicing"],
        queryFn: () => api<ProjectSlicing>("GET", `/api/projects/${id}/slicing`),
      })
      .then((s) =>
        setF((cur) =>
          cur.projectIds.includes(id) && !cur.plates.some((p) => p.projectId === id)
            ? {
                ...cur,
                plates: [...cur.plates, ...fromProject(s).map((p) => ({ ...p, projectId: id }))],
              }
            : cur,
        ),
      );
  };
  const removeProject = (id: string) =>
    set({
      projectIds: f.projectIds.filter((x) => x !== id),
      plates: plates.filter((p) => p.projectId !== id),
    });
  const addFiles = async (files: FileList) => {
    for (const file of Array.from(files)) {
      const u = await upload.mutateAsync(file).catch(() => null);
      if (u)
        setF((cur) =>
          cur.uploads.some((x) => x.id === u.id) ? cur : { ...cur, uploads: [...cur.uploads, u] },
        );
    }
  };
  const removeUpload = (u: QuoteUpload) =>
    set({
      uploads: f.uploads.filter((x) => x.id !== u.id),
      plates: plates.filter((p) => p.file !== u.model.file),
    });

  // One print: every plate on its own printer, or the print typed in when there are no files.
  const fallback = ctx.printers.find((p) => p.id === defaultPrinterId) ?? ctx.printers[0];
  // A plate as its 3MF describes it: the slots' colours and lengths for the lines (6.5.0 Step 6).
  const plateOf = (p: { projectId?: string | null; file?: string; plate?: number }) => {
    const models = p.projectId
      ? allProjects.find((x) => x.id === p.projectId)?.meta.models
      : f.uploads.map((u) => u.model);
    return models?.find((m) => m.file === p.file)?.plates.find((x) => x.index === p.plate);
  };
  const catalog = { spools, presets, fallbackPrinterId: fallback?.id, plateOf };
  const sliced = estimateSlicedPlates(plates, ctx, catalog);
  const platesCost = sliced.cost;
  const typedGrams = new Map<string, number>();
  for (const r of f.filaments)
    if (r.label && r.grams > 0)
      typedGrams.set(r.label.toUpperCase(), (typedGrams.get(r.label.toUpperCase()) ?? 0) + r.grams);
  const usage = stored?.quote.details
    ? { spools: [], materials: storedUsage(stored.quote.details) }
    : byHand
      ? { spools: [], materials: [...typedGrams].map(([material, grams]) => ({ material, grams })) }
      : sliced;
  const durationSec = f.minutes * 60;
  const typedCost = computeCost(
    {
      durationSec,
      energyWh: estimateEnergyWh(f.powerW, durationSec),
      filaments: f.filaments.map((r) => ({
        grams: r.grams,
        pricePerKg: r.price == null ? null : toMinor(r.price),
      })),
    },
    // Its production cost options apply only with a printer, where they are shown.
    plateRates(printer, ctx.rates.energyPerKwh, printer && f.cost),
  );
  const cost = stored ? stored.cost : byHand ? typedCost : platesCost;
  const leftOut = byHand ? plateCostLeftOut(printer && f.cost) : sliced.leftOut;
  // One print's production cost per project, then for the uploaded files (6.4.0 Step 20).
  const parts = [...f.projectIds, ...(f.uploads.length ? [null] : [])];
  const production = stored
    ? stored.quote.production
    : byHand
      ? []
      : estimateByProject(plates, parts, ctx, catalog);
  // Each line's figures per print, kept with the quote (6.5.0 Step 6); the server adds the
  // projects' own details. The typed-in print's from what was typed.
  const typedMeters = f.filaments.reduce<number | null>((n, r) => {
    if (n == null || !(r.grams > 0)) return n;
    const preset = presets.find((p) => p.material.toUpperCase() === r.label.trim().toUpperCase());
    return preset ? n + filamentMeters(r.grams, preset.densityGcm3, preset.diameterMm) : null;
  }, 0);
  const liveDetails: Record<string, QuoteLineDetail> = byHand
    ? {
        [QUOTE_PRODUCTION_LINE_KEY]: {
          cost: {
            material: typedCost.material,
            energy: typedCost.energy,
            wear: typedCost.wear,
            maintenance: typedCost.maintenance,
          },
          plates: null,
          printTimeSeconds: durationSec,
          grams: f.filaments.reduce((n, r) => n + Math.max(0, r.grams), 0),
          meters: typedMeters,
          materials: [...typedGrams].map(([material, grams]) => ({
            material,
            colorName: null,
            colorHex: null,
            grams,
          })),
        },
      }
    : detailsByProject(plates, parts, ctx, catalog);
  // Stored: sent back as they are. Live: the server stamps each project line again, but a project
  // changed since that wasn't updated keeps its stored project, so it stays outdated.
  const details: Record<string, QuoteLineDetail> | undefined = stored
    ? stored.quote.details
    : Object.fromEntries(
        Object.entries(liveDetails).map(([key, d]) =>
          editing?.outdated.includes(key) && !updated
            ? [key, { ...d, project: editing.quote.details?.[key]?.project ?? null }]
            : [key, d],
        ),
      );
  const settings = {
    laborHours: f.laborHours,
    laborRatePerHour: toMinor(f.laborRate),
    projectLaborHours: f.projectLaborHours,
    projectLaborRatePerHour: toMinor(f.projectLaborRate),
    failureMarginPct: f.failureMarginPct,
    markupPct: f.markupPct,
    quantity: Math.max(1, Math.round(f.quantity)),
    discounts: f.discounts,
    taxes: f.taxes,
  };
  // Typed overrides, in minor-unit finals for the maths; a name alone changes no price. A stored
  // quote shows its own breakdown as saved until its pricing changes.
  const computed = computeQuote(
    cost.total,
    settings,
    production,
    f.overrides && {
      prices:
        f.overrides.prices &&
        Object.fromEntries(Object.entries(f.overrides.prices).map(([k, v]) => [k, toMinor(v)])),
      labor: f.overrides.labor != null ? toMinor(f.overrides.labor) : null,
      manual: f.overrides.manual?.map((m) => ({
        id: m.id,
        price: toMinor(m.price),
        kind: m.kind,
      })),
    },
  );
  const quote = stored && pricingOf(f) === opened.pricing ? stored.quote : computed;
  // The calculated lines, for the block's prefills: what each line is worth with no override.
  const calcLines = quoteLinePrices(cost.total, settings, production);
  const calcOf = (key: string) => {
    const l = calcLines.find((x) => x.key === key);
    return l ? l.unitPrice * l.quantity : 0;
  };
  const laborCalc =
    Math.round(f.laborHours * toMinor(f.laborRate)) * settings.quantity +
    Math.round(f.projectLaborHours * toMinor(f.projectLaborRate));
  const partName = (projectId: string | null) => {
    if (!projectId) return t("costs:form.uploadedFiles");
    const p = allProjects.find((x) => x.id === projectId);
    return p ? projectName(t, p) : t("projects:hidden");
  };
  // The lines the block shows: the breakdown's own production lines — a project each, the
  // uploads as one — then the added ones. A project of a by-hand quote (no plate ticked) has
  // no production part, so it gets no line: an override there would change no price.
  const lineRows: { key: string; kind: "project" | "uploads" | "manual"; name: string }[] = [
    ...production.map((p) => ({
      key: p.projectId ?? QUOTE_UPLOADS_LINE_KEY,
      kind: (p.projectId ? "project" : "uploads") as "project" | "uploads",
      name: partName(p.projectId),
    })),
    ...(f.overrides?.manual ?? []).map((m) => ({
      key: m.id,
      kind: "manual" as const,
      name: m.name,
    })),
  ];
  const setOverrides = (patch: (cur: QuoteOverrides) => QuoteOverrides) =>
    setF((cur) => ({ ...cur, overrides: patch(cur.overrides ?? {}) }));
  // A name left empty keeps the default; a price left empty is 0, the calculated one via the row's reset.
  const setName = (key: string, fallback: string, text: string) =>
    setOverrides((cur) => {
      const names = { ...cur.names };
      if (!text || text === fallback) delete names[key];
      else names[key] = text;
      return { ...cur, names };
    });
  const setPrice = (key: string, calc: number, n: number | null) =>
    setOverrides((cur) => {
      const prices = { ...cur.prices };
      const v = n ?? 0;
      if (toMinor(v) === calc) delete prices[key];
      else prices[key] = v;
      return { ...cur, prices };
    });
  const setLabor = (n: number | null) =>
    setOverrides((cur) => {
      const v = n ?? 0;
      return { ...cur, labor: toMinor(v) === laborCalc ? null : v };
    });
  const rowOverridden = (key: string) =>
    f.overrides?.names?.[key] != null || f.overrides?.prices?.[key] != null;
  // The labour line's name works like a line's: typed over "Labor", reset with its total.
  const laborName = f.overrides?.names?.[QUOTE_LABOR_LINE_KEY];
  const laborDefault = t("costs:quote.labor");
  const resetLabor = () =>
    setOverrides((cur) => {
      const names = { ...cur.names };
      delete names[QUOTE_LABOR_LINE_KEY];
      return { ...cur, names, labor: null };
    });
  const resetRow = (key: string) =>
    setOverrides((cur) => {
      const names = { ...cur.names };
      const prices = { ...cur.prices };
      delete names[key];
      delete prices[key];
      return { ...cur, names, prices };
    });
  const addLine = () =>
    setOverrides((cur) => ({
      ...cur,
      // A new line is Production, priced as added lines were before 6.5.0 Step 12b.
      manual: [
        ...(cur.manual ?? []),
        { id: crypto.randomUUID(), name: "", price: 0, kind: "production" },
      ],
    }));
  const setLine = (id: string, patch: Partial<QuoteManualLine>) =>
    setOverrides((cur) => ({
      ...cur,
      manual: (cur.manual ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  const removeLine = (id: string) =>
    setOverrides((cur) => ({
      ...cur,
      manual: (cur.manual ?? []).filter((m) => m.id !== id),
    }));
  // Every added line needs a name; the save waits for one.
  const missingNames = (f.overrides?.manual ?? []).some((m) => !m.name.trim());
  /** A breakdown line's display name: its override, else the project's or the uploads' name. */
  const lineDisplayName = (l: QuoteBreakdownLine) => {
    if (l.kind === "manual") return f.overrides?.manual?.find((m) => m.id === l.key)?.name;
    // The by-hand print has no name of its own; the panel labels it by its kind.
    if (l.kind === "production") return undefined;
    return f.overrides?.names?.[l.key] ?? partName(l.kind === "uploads" ? null : l.key);
  };
  const body = {
    notes,
    clientId: clientId || null,
    clientReference: clientReference.trim() || null,
    validUntil: validUntil || defaultUntil || null,
    ...(editing && status !== savedStatus && { status }),
    documentTemplateId: pickedTemplate || null,
    projectIds: f.projectIds,
    form: { ...f, plates },
    cost,
    quote: { ...quote, details },
  };
  // What the user changed since the quote was opened or saved, so the document waits for a save.
  // A price worked out again (Update) counts too.
  const content = JSON.stringify([
    notes,
    clientId,
    clientReference,
    validUntil,
    pickedTemplate,
    f,
    live,
  ]);
  const [savedContent, setSavedContent] = useState(content);
  const dirty = !!editing && (content !== savedContent || status !== savedStatus);
  const sliceStatus =
    slice.data && !slice.data.canSlice
      ? t("projects:slicing.noSlicer")
      : left
        ? t("projects:slicing.progress", { count: left })
        : runSlice.isError
          ? t("projects:slicing.startFailed")
          : plates.length && !unsliced
            ? t("projects:slicing.upToDate")
            : t("costs:form.sliceHint");
  const saveNew = () => save.mutate(body, { onSuccess: (q) => open(q.id) });
  // Update (6.5.0 Step 6b): the quote's plates, each with its project's newer slice where it
  // slices the same, priced with today's data.
  const update = async () => {
    const ids = [...new Set(f.plates.flatMap((p) => (p.projectId ? [p.projectId] : [])))];
    const setups = Object.fromEntries(
      await Promise.all(
        ids.map(async (id) => [
          id,
          await qc
            .fetchQuery({
              queryKey: ["projects", id, "slicing"],
              queryFn: () => api<ProjectSlicing>("GET", `/api/projects/${id}/slicing`),
            })
            .catch(() => undefined),
        ]),
      ),
    );
    setF((cur) => ({ ...cur, plates: withProjectSlices(cur.plates, setups) }));
    setLive(true);
    setUpdated(true);
  };
  const changed = stored && !dismissed ? stored.outdated : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="grid content-start gap-6">
        <section aria-labelledby="c-print" className={panel}>
          <h2 id="c-print" className="text-base font-semibold">
            {t("costs:form.print")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <label htmlFor="c-project" className="font-medium">
                {t("costs:form.project")}
              </label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <Combobox
                    id="c-project"
                    value={toAdd}
                    onChange={setToAdd}
                    options={[
                      { value: "", label: t("costs:form.pickProject") },
                      ...projects
                        .filter((p) => !p.archivedAt && !f.projectIds.includes(p.id))
                        .map((p) => ({ value: p.id, label: projectName(t, p) })),
                    ]}
                  />
                </div>
                <Button disabled={!toAdd} onClick={addProject}>
                  <Plus className="size-4" aria-hidden />
                  {t("costs:form.addProject")}
                </Button>
              </div>
            </div>
            {/* A quote has at least one print: emptied and left, it goes back to 1. */}
            <Num
              label={t("costs:form.quantity")}
              value={f.quantity}
              whole
              min={1}
              onChange={(n) => set({ quantity: n ?? 0 })}
            />
          </div>

          <h3 className="font-medium">
            {t("costs:form.plates")} <HintIcon text={t("costs:form.platesHint")} />
          </h3>
          {f.projectIds.map((id) => (
            <ProjectPlates
              key={id}
              id={id}
              plates={plates.filter((p) => p.projectId === id)}
              onChange={setGroup(id)}
              onRemove={() => removeProject(id)}
              defaultPrinterId={defaultPrinterId}
              plateInfo={plateInfo(id)}
            />
          ))}
          {f.uploads.length > 0 && (
            <PlateGroup
              label={t("costs:form.uploadedFiles")}
              files={f.uploads.map((u) => ({
                path: u.model.file,
                label: u.name,
                plates: u.model.plates,
                printerModel: u.model.printerModel,
                nozzleDiameter: u.model.nozzleDiameter,
                processPreset: u.model.processPreset,
                machinePreset: u.model.machinePreset,
                thumbnailUrl: (entry: string) => quoteFileUrl(u.id, entry),
              }))}
              plates={plates.filter((p) => p.projectId === null)}
              saved={[]}
              onChange={setGroup(null)}
              defaultPrinterId={defaultPrinterId}
              plateInfo={plateInfo(null)}
            >
              <ul className="grid gap-1">
                {f.uploads.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-all">{u.name}</span>
                    <Button
                      variant="ghost"
                      aria-label={t("costs:form.removeFile", { name: u.name })}
                      onClick={() => removeUpload(u)}
                    >
                      <Trash2 className="size-4 text-bad" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            </PlateGroup>
          )}
          {mayWrite && (
            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2 focus-within:ring-2 focus-within:ring-accent ${upload.isPending ? "opacity-60" : ""}`}
              >
                <Upload className="size-4" aria-hidden />
                {upload.isPending ? t("costs:form.uploading") : t("costs:form.addFile")}
                <input
                  type="file"
                  accept=".3mf"
                  multiple
                  className="sr-only"
                  disabled={upload.isPending}
                  onChange={(e) => {
                    if (e.target.files?.length) void addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
              <Button
                disabled={
                  !unsliced || !!left || runSlice.isPending || slice.data?.canSlice === false
                }
                onClick={() => runSlice.mutate(toSlice)}
              >
                {t("projects:slicing.slice")}
              </Button>
              {plates.length > 0 && (
                <p aria-live="polite" className={runSlice.isError ? "text-bad" : "text-muted"}>
                  {sliceStatus}
                </p>
              )}
            </div>
          )}
          {upload.isError && (
            <p role="alert" className="text-bad">
              {t("costs:form.uploadFailed")}
            </p>
          )}

          {byHand ? (
            <ByHand ctx={ctx} f={f} set={set} />
          ) : (
            <p className="text-muted">{t("costs:form.byHandHidden")}</p>
          )}
        </section>

        <section aria-labelledby="c-price" className={panel}>
          <h2 id="c-price" className="text-base font-semibold">
            {t("costs:form.pricing")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Num
              label={t("costs:form.laborHours")}
              value={f.laborHours}
              onChange={(n) => set({ laborHours: n ?? 0 })}
            />
            <Num
              label={t("costs:form.laborRate")}
              value={f.laborRate}
              onChange={(n) => set({ laborRate: n ?? 0 })}
            />
            <Num
              label={t("costs:form.projectLaborHours")}
              value={f.projectLaborHours}
              hint={t("costs:form.projectLaborHoursHint")}
              onChange={(n) => set({ projectLaborHours: n ?? 0 })}
            />
            <Num
              label={t("costs:form.projectLaborRate")}
              value={f.projectLaborRate}
              onChange={(n) => set({ projectLaborRate: n ?? 0 })}
            />
            <Num
              label={t("costs:form.failureMargin")}
              value={f.failureMarginPct}
              onChange={(n) => set({ failureMarginPct: n ?? 0 })}
            />
            <Num
              label={t("costs:form.markup")}
              value={f.markupPct}
              onChange={(n) => set({ markupPct: n ?? 0 })}
            />
          </div>
          <div className="grid gap-2 border-t border-border pt-4">
            <h3 className="font-medium">{t("costs:form.discount")}</h3>
            <p role="status" className="text-muted empty:hidden">
              {client && fromClient(f.discounts, client.discounts)
                ? t("costs:form.discountFromClient", { name: client.name })
                : null}
            </p>
            <DiscountFields value={f.discounts} onChange={(discounts) => set({ discounts })} />
          </div>
        </section>
        {showTaxes && (
          <QuoteTaxes
            className={panel}
            taxes={prefs?.taxes ?? []}
            value={f.taxes}
            onChange={(taxes) => set({ taxes })}
          />
        )}
      </div>
      <div className="grid content-start gap-6">
        {changed.length > 0 ? (
          <div role="status" className="grid gap-3 rounded-lg border border-warn/40 bg-warn/10 p-4">
            <p>
              {t("costs:stored.changed", {
                count: changed.length,
                projects: formatList(changed.map((id) => partName(id))),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void update()}>
                {t("costs:stored.update")}
              </Button>
              <Button onClick={() => setDismissed(true)}>{t("costs:stored.keep")}</Button>
            </div>
          </div>
        ) : (
          stored && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-4">
              <p className="text-muted">
                {t("costs:stored.savedOn", { date: formatDate(stored.updatedAt) })}
              </p>
              <Button onClick={() => void update()}>{t("costs:stored.update")}</Button>
            </div>
          )
        )}
        <section
          aria-labelledby="c-cost"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2 id="c-cost" className="mb-2 flex items-center gap-1.5 text-base font-semibold">
            {t("costs:project.onePrint")}
            <HintIcon text={t("costs:project.onePrintHintNoPrinter")} />
          </h2>
          <div className="mb-2">
            <PrinterHint
              printers={ctx.printers}
              used={
                byHand
                  ? [f.printerId || undefined]
                  : plates.filter((p) => p.result).map((p) => p.printerId ?? fallback?.id)
              }
            />
          </div>
          <div className="grid gap-3">
            <MaterialUsage estimate={usage} />
            <ProductionCost cost={cost} leftOut={leftOut} typed={byHand} />
            {production.length > 1 && (
              <ProductionParts
                parts={production.map((p) => ({ label: partName(p.projectId), value: p.unitCost }))}
              />
            )}
          </div>
        </section>
        <section
          aria-labelledby="c-quote"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2 id="c-quote" className="mb-2 text-base font-semibold">
            {t("costs:quote.title")}
          </h2>
          <QuoteBreakdownView quote={quote} lineName={lineDisplayName} laborName={laborName} />
          <form
            className="mt-4 grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (missingNames) return;
              const sent = content;
              if (editing)
                patch.mutate(
                  { id: editing.id, ...body },
                  {
                    onSuccess: (q) => {
                      setSavedContent(sent);
                      setStatus(q.status);
                      setSavedStatus(q.status);
                    },
                  },
                );
              else saveNew();
            }}
          >
            <FormField label={t("costs:saved.client")}>
              {(p) => {
                const picker = (
                  <Combobox
                    {...p}
                    value={clientId}
                    onChange={(id) => pickClient(id)}
                    options={[
                      { value: "", label: t("costs:saved.noClient") },
                      ...clients.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                );
                return mayWrite ? (
                  <PickerWithAdd
                    label={t("costs:saved.newClient")}
                    onAdd={() => setNewClient(true)}
                  >
                    {picker}
                  </PickerWithAdd>
                ) : (
                  picker
                );
              }}
            </FormField>
            <FormField
              label={t("costs:saved.clientReference")}
              hint={t("costs:saved.clientReferenceHint")}
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  maxLength={120}
                  value={clientReference}
                  onChange={(e) => setClientReference(e.target.value)}
                />
              )}
            </FormField>
            <FormField label={t("costs:saved.validUntil")} hint={t("costs:saved.validUntilHint")}>
              {(p) => (
                <DateInput
                  {...p}
                  className={inputClass}
                  value={validUntil ?? defaultUntil ?? ""}
                  onChange={setValidUntil}
                />
              )}
            </FormField>
            {editing && (
              <FormField label={t("costs:saved.statusLabel")} hint={t("costs:saved.statusHint")}>
                {(p) => (
                  <Combobox
                    {...p}
                    value={status}
                    onChange={(v) => setStatus(v as QuoteStatus)}
                    options={QUOTE_STATUSES.map((s) => ({
                      value: s,
                      label: t(QUOTE_STATUS_LABELS[s]),
                    }))}
                  />
                )}
              </FormField>
            )}
            {/* Line names and prices typed over the calculated ones; the PDF shows these. */}
            <fieldset className="grid gap-2">
              <legend className="font-medium">
                {t("costs:overrides.title")} <HintIcon text={t("costs:overrides.hint")} />
              </legend>
              {lineRows.map((row) => {
                const line =
                  row.kind === "manual"
                    ? f.overrides?.manual?.find((m) => m.id === row.key)
                    : undefined;
                const label = row.name || t("costs:overrides.newLine");
                return (
                  <div key={row.key} className={lineGrid}>
                    <input
                      aria-label={t("costs:overrides.nameOf", { name: label })}
                      className={inputClass}
                      value={
                        row.kind === "manual"
                          ? (line?.name ?? "")
                          : (f.overrides?.names?.[row.key] ?? row.name)
                      }
                      onChange={(e) =>
                        row.kind === "manual"
                          ? setLine(row.key, { name: e.target.value })
                          : setName(row.key, row.name, e.target.value)
                      }
                    />
                    {row.kind === "manual" ? (
                      // Its kind says the discount and tax it takes (6.5.0 Step 12b); on a
                      // narrow screen it goes under the name and price.
                      <div className="order-last col-span-3 sm:order-0 sm:col-span-1">
                        <Combobox
                          aria-label={t("costs:overrides.kindOf", { name: label })}
                          value={line?.kind ?? "production"}
                          onChange={(kind) => setLine(row.key, { kind: kind as QuoteTaxTarget })}
                          options={QUOTE_TAX_TARGETS.map((k) => ({
                            value: k,
                            label: t(KIND_LABELS[k]),
                          }))}
                        />
                      </div>
                    ) : (
                      <span className="hidden sm:block" />
                    )}
                    <DecimalInput
                      aria-label={t("costs:overrides.priceOf", { name: label })}
                      value={
                        row.kind === "manual"
                          ? (line?.price ?? 0)
                          : (f.overrides?.prices?.[row.key] ?? calcOf(row.key) / 100)
                      }
                      onChange={(n) =>
                        row.kind === "manual"
                          ? setLine(row.key, { price: n ?? 0 })
                          : setPrice(row.key, calcOf(row.key), n)
                      }
                    />
                    {row.kind === "manual" ? (
                      <Button
                        variant="ghost"
                        aria-label={t("costs:overrides.removeLine", { name: label })}
                        onClick={() => removeLine(row.key)}
                      >
                        <Trash2 className="size-4 text-bad" aria-hidden />
                      </Button>
                    ) : rowOverridden(row.key) ? (
                      <Button
                        variant="ghost"
                        aria-label={t("costs:overrides.reset")}
                        onClick={() => resetRow(row.key)}
                      >
                        <RotateCcw className="size-4" aria-hidden />
                      </Button>
                    ) : (
                      <span />
                    )}
                  </div>
                );
              })}
              <div className={lineGrid}>
                <input
                  aria-label={t("costs:overrides.nameOf", { name: laborDefault })}
                  className={inputClass}
                  value={laborName ?? laborDefault}
                  onChange={(e) => setName(QUOTE_LABOR_LINE_KEY, laborDefault, e.target.value)}
                />
                <span className="hidden sm:block" />
                <DecimalInput
                  aria-label={t("costs:overrides.labor")}
                  value={f.overrides?.labor ?? laborCalc / 100}
                  onChange={setLabor}
                />
                {f.overrides?.labor != null || laborName != null ? (
                  <Button
                    variant="ghost"
                    aria-label={t("costs:overrides.reset")}
                    onClick={resetLabor}
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </Button>
                ) : (
                  <span />
                )}
              </div>
              <div>
                <Button onClick={addLine} disabled={missingNames}>
                  <Plus className="size-4" aria-hidden />
                  {t("costs:overrides.addLine")}
                </Button>
              </div>
              {missingNames && (
                <p role="alert" className="text-bad">
                  {t("costs:overrides.nameRequired")}
                </p>
              )}
            </fieldset>
            {documentTemplates.length > 1 && (
              <FormField
                label={t("costs:saved.documentTemplate")}
                hint={t("costs:saved.documentTemplateHint")}
              >
                {(p) => (
                  <Combobox
                    {...p}
                    value={pickedTemplate}
                    onChange={setDocumentTemplateId}
                    options={[
                      {
                        value: "",
                        label: t("costs:saved.documentTemplateDefault", {
                          name: defaultTemplate?.name,
                        }),
                      },
                      ...documentTemplates
                        .filter((x) => !x.isDefault)
                        .map((x) => ({ value: x.id, label: x.name })),
                    ]}
                  />
                )}
              </FormField>
            )}
            {mayManageTemplates && (pickedTemplate || defaultTemplate) && (
              // The picked template, or the default, in its editor (6.5.0 Step 8).
              <Link
                to="/settings/documents/$id"
                params={{ id: pickedTemplate || defaultTemplate?.id || "" }}
                className="-mt-2 justify-self-start text-accent hover:underline"
              >
                {t("costs:saved.editTemplate")}
              </Link>
            )}
            <FormField label={t("costs:saved.notes")}>
              {(p) => (
                <textarea
                  {...p}
                  className={`${inputClass} h-20 py-2`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              )}
            </FormField>
            {mayWrite && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={save.isPending || patch.isPending || missingNames}
                >
                  {t(editing ? "costs:saved.update" : "costs:saved.save")}
                </Button>
                {editing && (
                  <Button disabled={save.isPending || missingNames} onClick={saveNew}>
                    {t("costs:saved.saveAsNew")}
                  </Button>
                )}
              </div>
            )}
            {patch.isSuccess && (
              <p role="status" className="text-muted">
                {t("costs:saved.updated")}
              </p>
            )}
          </form>
          {(save.isError || patch.isError) && (
            <p role="alert" className="mt-2 text-bad">
              {t("costs:saved.saveError")}
            </p>
          )}
          {editing && <QuoteDocument quote={editing} dirty={dirty} />}
          <NewClientDialog
            open={newClient}
            onClose={() => setNewClient(false)}
            onSaved={(c) => pickClient(c.id, c)}
          />
        </section>
      </div>
    </div>
  );
}

function LoadError() {
  const { t } = useTranslation();
  return (
    <p role="alert" className="text-bad">
      {t("costs:loadError")}
    </p>
  );
}

export function QuoteCreatePage() {
  const { t } = useTranslation();
  const { data, isError } = useCostContext();
  return (
    <>
      <PageHeader title={t("costs:saved.new")} backTo={{ to: "/quotes" }} />
      {isError && <LoadError />}
      {data && <QuoteForm ctx={data} />}
    </>
  );
}

export function QuoteEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false }) as { id: string };
  const ctx = useCostContext();
  const quote = useQuote(id);
  if (quote.isError)
    return (
      <>
        <PageHeader title={t("nav:items.quotes.label")} backTo={{ to: "/quotes" }} />
        <ItemMissing back="/quotes" />
      </>
    );
  return (
    <>
      <PageHeader
        title={quote.data ? quoteName(t, quote.data) : ""}
        backTo={{ to: "/quotes" }}
        description={quote.data?.archivedAt && <ArchivedBadge />}
        actions={
          <Write can="costs">
            <Link
              to={`/orders/new?${new URLSearchParams({ quoteId: id })}` as LinkProps["to"]}
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2"
            >
              <ClipboardList className="size-4" aria-hidden />
              {t("costs:saved.createOrder")}
            </Link>
            {quote.data && (
              <ArchiveActions
                path={`/api/costs/quotes/${id}`}
                name={quoteName(t, quote.data)}
                archived={quote.data.archivedAt !== null}
                onDeleted={() => navigate({ to: "/quotes" })}
              />
            )}
          </Write>
        }
      />
      {ctx.isError && <LoadError />}
      {/* Remounts with each opened quote's saved values. */}
      {ctx.data && quote.data && (
        <QuoteForm key={quote.data.id} ctx={ctx.data} editing={quote.data} />
      )}
    </>
  );
}
