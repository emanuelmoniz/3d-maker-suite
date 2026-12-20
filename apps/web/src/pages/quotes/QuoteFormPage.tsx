import {
  addDays,
  type Client,
  type CostContext,
  computeQuote,
  type Discounts,
  discountsForClient,
  fromClient,
  localDay,
  NO_DISCOUNTS,
  type PlateCost,
  type PlateSetupInput,
  type ProjectSlicing,
  plateCostOnPrinter,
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
  quotePartKey,
  quotePartKind,
  type Spool,
  spoolPricePerKg,
  toMinor,
  usableSpool,
} from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, type LinkProps, useNavigate, useParams } from "@tanstack/react-router";
import { ClipboardList, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { Collapsible } from "../../components/Collapsible.tsx";
import { Combobox, type ComboOption } from "../../components/Combobox.tsx";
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
import { PrintsInput } from "../../components/PrintsInput.tsx";
import {
  PlateSlice,
  plateKey,
  SliceSetup,
  type SliceSetupFile,
  useNewPlates,
} from "../../components/SliceSetup.tsx";
import { Write } from "../../components/Write.tsx";
import { api } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { useClient, useClients } from "../../lib/clients.ts";
import {
  changePlates,
  materialPrice,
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
import { spoolName, useFilamentPresets, useSpools } from "../../lib/filament.ts";
import { formatDate, formatList, formatWeight } from "../../lib/format.ts";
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
import {
  estimateParts,
  liveOverrides,
  quoteParts,
  type Row,
  type TypedPrint,
} from "../../lib/quoteParts.ts";
import { useDocumentTemplates } from "../../lib/templates.ts";
import { NewClientDialog } from "../clients/NewClientDialog.tsx";
import { QuoteDocument } from "./QuoteDocument.tsx";
import { QUOTE_STATUS_LABELS } from "./QuoteStatusPill.tsx";
import { QuoteTaxes } from "./QuoteTaxes.tsx";

/**
 * Calculator state, saved as the quote's `form`. Money is in major units here (what people type),
 * minor units in the maths. One print = every part once at its own number of prints (Step 25b):
 * each project's plates, each uploaded file's, and the print typed in by hand.
 */
type Form = {
  /** The quote's projects, in the order added (6.4.0 Step 20); saved as the quote's own. */
  projectIds: string[];
  /** 3MFs added to this quote; their plates' `file` is `upload:<id>`. */
  uploads: QuoteUpload[];
  /** How many of each part one print of the quote takes, by line key; absent = 1 (Step 25b). */
  quantities?: Record<string, number>;
  /** Plates of the projects' or the uploaded 3MFs, each with its project, and its slice once sliced. */
  plates: QuotePlate[];
  // The print typed in by hand, added to the projects' and files' plates (Step 25b; all a quote
  // had before Step 18).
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
    f.quantities,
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
/** A key out of a record, leaving the rest (Step 25b: a removed part drops its quantity). */
const without = (record: Record<string, number>, key: string) => {
  const next = { ...record };
  delete next[key];
  return next;
};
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
  // Older quotes ignored the typed-in print when there were plates or files; its fields go back
  // to the defaults, unless the stored production kept a line for it (Step 25b).
  const dropTyped =
    (plates.length > 0 || (rest.uploads ?? []).length > 0) &&
    !(saved?.quote.production ?? []).some((p) => quotePartKey(p) === QUOTE_PRODUCTION_LINE_KEY);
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
    ...(dropTyped && {
      printerId: fresh.printerId,
      powerW: fresh.powerW,
      minutes: fresh.minutes,
      filaments: fresh.filaments,
      cost: undefined,
    }),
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

/**
 * The body of the print typed in by hand (Step 26b: its folding section's title row holds the
 * number of prints); always there, added to the projects' and files' plates (Step 25b).
 */
function ByHand({
  ctx,
  spools,
  f,
  set,
}: {
  ctx: CostContext;
  spools: Spool[];
  f: Form;
  set: (patch: Partial<Form>) => void;
}) {
  const { t } = useTranslation();
  const row = (i: number, patch: Partial<Row>) =>
    set({ filaments: f.filaments.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  // As on a plate: the spools you can print from, plus the one this row picked, whatever its state.
  const spoolOption = (s: Spool): ComboOption => ({
    value: s.id,
    label: t("projects:slicing.spoolOption", {
      name: spoolName(t, s),
      weight: formatWeight(s.remainingGrams),
    }),
    color: s.colorHex,
  });
  const spoolOptions = (r: Row): ComboOption[] =>
    spools.filter((s) => usableSpool(s) || s.id === r.spoolId).map(spoolOption);
  // A value names a spool by its id or its shown name; anything else is a typed material.
  const pickOf = (v: string) => spools.find((s) => s.id === v || spoolName(t, s) === v);
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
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
        {f.filaments.map((r, i) => {
          const spool = r.spoolId ? spools.find((s) => s.id === r.spoolId) : undefined;
          return (
            <li
              key={i}
              className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_auto]"
            >
              <FormField
                label={t("costs:form.spoolOrMaterial")}
                hint={t("costs:form.spoolOrMaterialHint")}
                note={
                  spool && spool.remainingGrams != null && r.grams > spool.remainingGrams
                    ? t("costs:form.overSpool", {
                        name: spoolName(t, spool),
                        weight: formatWeight(spool.remainingGrams),
                      })
                    : undefined
                }
                className="col-span-2 sm:col-span-1"
              >
                {(p) => (
                  <Combobox
                    {...p}
                    free
                    value={r.spoolId ?? r.label}
                    options={spoolOptions(r)}
                    onChange={(v) => {
                      const s = pickOf(v);
                      if (!s) {
                        row(i, { spoolId: null, label: v });
                        return;
                      }
                      const minor = spoolPricePerKg(s, undefined) ?? materialPrice(ctx, s.material);
                      row(i, {
                        spoolId: s.id,
                        label: s.material,
                        price: minor == null ? null : minor / 100,
                      });
                    }}
                  />
                )}
              </FormField>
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
          );
        })}
      </ul>
      <div>
        <Button onClick={() => set({ filaments: [...f.filaments, emptyRow()] })}>
          <Plus className="size-4" aria-hidden />
          {t("costs:form.addFilament")}
        </Button>
      </div>
    </div>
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
  prints,
  single,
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
  /** The group's number of prints (Step 25b), in the heading's end, left of the remove button. */
  prints?: { label: string; value: number; onChange: (n: number) => void };
  /** An uploaded file's own card: its plates stand alone, no Add files picker (Step 26b). */
  single?: boolean;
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
          <>
            {prints && (
              <PrintsInput label={prints.label} value={prints.value} onChange={prints.onChange} />
            )}
            {onRemove && (
              <Button variant="ghost" aria-label={removeLabel} onClick={onRemove}>
                <Trash2 className="size-4 text-bad" aria-hidden />
              </Button>
            )}
          </>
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
            single={single}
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
  "plates" | "onChange" | "onRemove" | "prints" | "defaultPrinterId" | "plateInfo"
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
  // The project picked to add (Add project), and the number of prints typed with it (Step 26b).
  const [toAdd, setToAdd] = useState("");
  const [toAddQty, setToAddQty] = useState(1);
  // The upload row: the file picked, its number of prints, and the line for a file already on
  // the quote (Step 26b).
  const [picked, setPicked] = useState<File | null>(null);
  const [upQty, setUpQty] = useState(1);
  const [alreadyAdded, setAlreadyAdded] = useState<string | null>(null);
  // Replaces the page, so Back still leads to the list after a save.
  const open = (id: string) => navigate({ to: "/quotes/$id", params: { id }, replace: true });
  const set = (patch: Partial<Form>) => setF((cur) => ({ ...cur, ...patch }));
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
  /** One project's plates after a change in its group. */
  const setGroup = (projectId: string) => (next: SlicedPlate[]) =>
    set({
      plates: [
        ...plates.filter((p) => p.projectId !== projectId),
        ...next.map((p) => ({ ...p, projectId })),
      ],
    });
  /** One uploaded file's plates after a change in its group (Step 25b: a card per file). */
  const setFileGroup = (file: string) => (next: SlicedPlate[]) =>
    set({
      plates: [
        ...plates.filter((p) => p.file !== file),
        ...next.map((p) => ({ ...p, projectId: null })),
      ],
    });
  /** How many of a part one print of the quote takes, by its line key (Step 25b). */
  const setQuantity = (key: string, n: number) =>
    set({ quantities: { ...f.quantities, [key]: n } });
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

  // A project brings its saved setup (plates, printers, presets, filaments) and its slices, at
  // the number of prints typed with it (Step 26b: only when it isn't 1).
  const addProject = () => {
    const id = toAdd;
    const n = toAddQty;
    setToAdd("");
    setToAddQty(1);
    if (!id || f.projectIds.includes(id)) return;
    setF((cur) => ({
      ...cur,
      projectIds: [...cur.projectIds, id],
      ...(n !== 1 ? { quantities: { ...cur.quantities, [id]: n } } : {}),
    }));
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
    setF((cur) => ({
      ...cur,
      projectIds: cur.projectIds.filter((x) => x !== id),
      plates: cur.plates.filter((p) => p.projectId !== id),
      ...(cur.quantities && { quantities: without(cur.quantities, id) }),
    }));
  // The plates a just-uploaded file joins with: every one ticked (Step 26b). Picking a file
  // uploads nothing; **Upload file** does.
  const newPlates = useNewPlates(defaultPrinterId);
  const uploadFile = async () => {
    const file = picked;
    if (!file) return;
    const u = await upload.mutateAsync(file).catch(() => null);
    if (!u) return; // The row stays as it is; upload.isError shows why.
    setPicked(null);
    setUpQty(1);
    // The server gives the same id for the same content: a file already on the quote is not added
    // twice; a line says so instead.
    if (f.uploads.some((x) => x.id === u.id)) {
      setAlreadyAdded(t("costs:form.alreadyAdded", { name: u.name }));
      return;
    }
    setAlreadyAdded(null);
    const path = `${QUOTE_UPLOAD_PREFIX}${u.id}`;
    setF((cur) => ({
      ...cur,
      uploads: [...cur.uploads, u],
      ...(upQty !== 1 ? { quantities: { ...cur.quantities, [path]: upQty } } : {}),
      plates: [
        ...cur.plates,
        ...newPlates({
          path,
          label: u.name,
          plates: u.model.plates,
          printerModel: u.model.printerModel,
          nozzleDiameter: u.model.nozzleDiameter,
          processPreset: u.model.processPreset,
          machinePreset: u.model.machinePreset,
        }).map((p) => ({ ...p, projectId: null, result: null })),
      ],
    }));
  };
  const removeUpload = (u: QuoteUpload) => {
    const file = `${QUOTE_UPLOAD_PREFIX}${u.id}`;
    setF((cur) => ({
      ...cur,
      uploads: cur.uploads.filter((x) => x.id !== u.id),
      plates: cur.plates.filter((p) => p.file !== file),
      ...(cur.quantities && { quantities: without(cur.quantities, file) }),
    }));
  };
  // Print by hand opens when the saved quote has one typed in (Step 26b), else it stays closed.
  const typedSaved =
    !!editing &&
    (editing.quote.production ?? []).some((p) => quotePartKey(p) === QUOTE_PRODUCTION_LINE_KEY);

  // One print: every part — each project's plates, each uploaded file's, the print typed in by
  // hand — each at its own number of prints (Step 25b).
  const fallback = ctx.printers.find((p) => p.id === defaultPrinterId) ?? ctx.printers[0];
  // A plate as its 3MF describes it: the slots' colours and lengths for the lines (6.5.0 Step 6).
  const plateOf = (p: { projectId?: string | null; file?: string; plate?: number }) => {
    const models = p.projectId
      ? allProjects.find((x) => x.id === p.projectId)?.meta.models
      : f.uploads.map((u) => u.model);
    return models?.find((m) => m.file === p.file)?.plates.find((x) => x.index === p.plate);
  };
  const catalog = { spools, presets, fallbackPrinterId: fallback?.id, plateOf };
  const typed: TypedPrint = {
    printerId: f.printerId,
    powerW: f.powerW,
    minutes: f.minutes,
    filaments: f.filaments,
    cost: f.cost,
  };
  const parts = quoteParts({
    projectIds: f.projectIds,
    uploads: f.uploads,
    plates,
    quantities: f.quantities,
    typed,
  });
  const {
    production: liveProduction,
    details: liveDetails,
    estimate,
  } = estimateParts(parts, typed, ctx, catalog);
  const cost = stored ? stored.cost : estimate.cost;
  const leftOut = estimate.leftOut;
  const usage = stored?.quote.details
    ? { spools: [], materials: storedUsage(stored.quote.details, stored.quote.production) }
    : estimate;
  const production = stored ? stored.quote.production : liveProduction;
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
  // Typed overrides, read through `liveOverrides` once the price is worked out again (Step 25b:
  // an older quote's "Uploaded files" name and price move over today's files); in minor-unit
  // finals for the maths, a name alone changes no price. A stored quote shows its own breakdown
  // as saved until its pricing changes.
  const ov = stored ? f.overrides : liveOverrides(f.overrides, f.uploads);
  const computed = computeQuote(
    cost.total,
    settings,
    production,
    ov && {
      prices:
        ov.prices && Object.fromEntries(Object.entries(ov.prices).map(([k, v]) => [k, toMinor(v)])),
      labor: ov.labor != null ? toMinor(ov.labor) : null,
      manual: ov.manual?.map((m) => ({ id: m.id, price: toMinor(m.price), kind: m.kind })),
      removed: ov.removed,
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
  const nameOfProject = (id: string) => {
    const p = allProjects.find((x) => x.id === id);
    return p ? projectName(t, p) : t("projects:hidden");
  };
  // The typed-in print: the quote's one project's name when that project has no part of its own.
  const typedName = () => {
    const [only] = f.projectIds;
    return only && !parts.some((p) => p.projectId === only)
      ? nameOfProject(only)
      : t("costs:form.byHand");
  };
  /** A part's name: its project's, its file's, or the typed print's (Step 25b). */
  const partName = (p: { projectId: string | null; key?: string }) => {
    if (p.projectId) return nameOfProject(p.projectId);
    const key = p.key ?? QUOTE_UPLOADS_LINE_KEY;
    if (key === QUOTE_PRODUCTION_LINE_KEY) return typedName();
    const u = key.startsWith(QUOTE_UPLOAD_PREFIX)
      ? f.uploads.find((x) => `${QUOTE_UPLOAD_PREFIX}${x.id}` === key)
      : undefined;
    return u ? u.name : t("costs:form.uploadedFiles");
  };
  // The lines the block shows: one per part — a project, a file, the typed print — then the
  // added ones. A project with no plate ticked has no part, so it gets no line.
  type LineRow = { key: string; kind: QuoteBreakdownLine["kind"]; name: string };
  const lineRows: LineRow[] = [
    ...production.map(
      (p): LineRow => ({ key: quotePartKey(p), kind: quotePartKind(p), name: partName(p) }),
    ),
    ...(ov?.manual ?? []).map((m): LineRow => ({ key: m.id, kind: "manual", name: m.name })),
  ];
  const setOverrides = (patch: (cur: QuoteOverrides) => QuoteOverrides) =>
    setF((cur) => ({
      ...cur,
      overrides: patch(
        stored ? (cur.overrides ?? {}) : (liveOverrides(cur.overrides, cur.uploads) ?? {}),
      ),
    }));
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
  const rowOverridden = (key: string) => ov?.names?.[key] != null || ov?.prices?.[key] != null;
  // The labour line's name works like a line's: typed over "Labor", reset with its total.
  const laborName = ov?.names?.[QUOTE_LABOR_LINE_KEY];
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
  const missingNames = (ov?.manual ?? []).some((m) => !m.name.trim());
  /** A breakdown line's display name: its override, else the part's name (Step 25b). */
  const lineDisplayName = (l: QuoteBreakdownLine) =>
    ov?.manual?.find((m) => m.id === l.key)?.name ??
    ov?.names?.[l.key] ??
    partName({ projectId: l.kind === "project" ? l.key : null, key: l.key });
  const body = {
    notes,
    clientId: clientId || null,
    clientReference: clientReference.trim() || null,
    validUntil: validUntil || defaultUntil || null,
    // A saved quote sends its status when it changed here; a new one only when it isn't Open —
    // left out, the server still makes a new quote past its date Expired.
    ...((editing ? status !== savedStatus : status !== "open") && { status }),
    documentTemplateId: pickedTemplate || null,
    projectIds: f.projectIds,
    form: { ...f, plates, ...(ov ? { overrides: ov } : {}) },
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
    <div className="grid gap-6">
      {/* The notice first on the page: the changed projects, or the prices' date, with Update. */}
      {changed.length > 0 ? (
        <div role="status" className="grid gap-3 rounded-lg border border-warn/40 bg-warn/10 p-4">
          <p>
            {t("costs:stored.changed", {
              count: changed.length,
              projects: formatList(changed.map((id) => nameOfProject(id))),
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

      <section aria-labelledby="c-client" className={panel}>
        <h2 id="c-client" className="text-base font-semibold">
          {t("costs:form.client")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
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
                <PickerWithAdd label={t("costs:saved.newClient")} onAdd={() => setNewClient(true)}>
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
        </div>
      </section>

      <section aria-labelledby="c-print" className={panel}>
        <h2 id="c-print" className="text-base font-semibold">
          {t("costs:form.print")}
        </h2>
        {/* Four folding sections (Step 26b), one under the other. */}
        <Collapsible as="h3" className="" title={t("costs:form.project")} defaultOpen>
          <div className="grid gap-4 sm:grid-cols-4 sm:items-end">
            <div className="min-w-0 sm:col-span-2">
              <FormField label={t("costs:form.selectProject")}>
                {(p) => (
                  <Combobox
                    {...p}
                    value={toAdd}
                    onChange={setToAdd}
                    options={[
                      { value: "", label: t("costs:form.pickProject") },
                      ...projects
                        .filter((p) => !p.archivedAt && !f.projectIds.includes(p.id))
                        .map((p) => ({ value: p.id, label: projectName(t, p) })),
                    ]}
                  />
                )}
              </FormField>
            </div>
            <Num
              label={t("costs:form.printsCount")}
              value={toAddQty}
              onChange={(n) => setToAddQty(n ?? 1)}
              whole
              min={1}
            />
            <Button disabled={!toAdd} onClick={addProject}>
              <Plus className="size-4" aria-hidden />
              {t("costs:form.addProject")}
            </Button>
          </div>
        </Collapsible>
        {mayWrite && (
          <Collapsible as="h3" className="" title={t("costs:form.uploadFile")} defaultOpen>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
              <div className="grid gap-1.5">
                <span className="font-medium">{t("costs:form.fileName")}</span>
                <p className={picked ? "wrap-anywhere" : "text-muted"}>
                  {picked ? picked.name : t("costs:form.noFile")}
                </p>
              </div>
              <label
                className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2 focus-within:ring-2 focus-within:ring-accent ${upload.isPending ? "opacity-60" : ""}`}
              >
                <Upload className="size-4" aria-hidden />
                {t("costs:form.selectFile")}
                <input
                  type="file"
                  accept=".3mf"
                  className="sr-only"
                  disabled={upload.isPending}
                  onChange={(e) => {
                    setAlreadyAdded(null);
                    setPicked(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
              <Num
                label={t("costs:form.printsCount")}
                value={upQty}
                onChange={(n) => setUpQty(n ?? 1)}
                whole
                min={1}
              />
              <Button busy={upload.isPending} disabled={!picked} onClick={() => void uploadFile()}>
                {t("costs:form.uploadFile")}
              </Button>
            </div>
            {alreadyAdded && (
              <p role="status" className="mt-3 text-muted">
                {alreadyAdded}
              </p>
            )}
            {upload.isError && (
              <p role="alert" className="mt-3 text-bad">
                {t("costs:form.uploadFailed")}
              </p>
            )}
          </Collapsible>
        )}
        {(f.projectIds.length > 0 || f.uploads.length > 0) && (
          <Collapsible
            as="h3"
            className=""
            title={t("costs:form.plates")}
            hint={t("costs:form.platesHint")}
            defaultOpen
          >
            <div className="grid gap-4">
              {f.projectIds.map((id) => (
                <ProjectPlates
                  key={id}
                  id={id}
                  plates={plates.filter((p) => p.projectId === id)}
                  onChange={setGroup(id)}
                  onRemove={() => removeProject(id)}
                  prints={{
                    label: t("costs:form.quantityOf", { name: nameOfProject(id) }),
                    value: f.quantities?.[id] ?? 1,
                    onChange: (n) => setQuantity(id, n),
                  }}
                  defaultPrinterId={defaultPrinterId}
                  plateInfo={plateInfo(id)}
                />
              ))}
              {/* One card per uploaded file, titled with its name (Step 25b); its own card, no
                  Add files picker (Step 26b). */}
              {f.uploads.map((u) => {
                const file = `${QUOTE_UPLOAD_PREFIX}${u.id}`;
                return (
                  <PlateGroup
                    key={u.id}
                    label={u.name}
                    single
                    onRemove={() => removeUpload(u)}
                    removeLabel={t("costs:form.removeFile", { name: u.name })}
                    prints={{
                      label: t("costs:form.quantityOf", { name: u.name }),
                      value: f.quantities?.[file] ?? 1,
                      onChange: (n) => setQuantity(file, n),
                    }}
                    files={[
                      {
                        path: u.model.file,
                        label: u.name,
                        plates: u.model.plates,
                        printerModel: u.model.printerModel,
                        nozzleDiameter: u.model.nozzleDiameter,
                        processPreset: u.model.processPreset,
                        machinePreset: u.model.machinePreset,
                        thumbnailUrl: (entry: string) => quoteFileUrl(u.id, entry),
                      },
                    ]}
                    plates={plates.filter((p) => p.file === file)}
                    saved={[]}
                    onChange={setFileGroup(file)}
                    defaultPrinterId={defaultPrinterId}
                    plateInfo={plateInfo(null)}
                  />
                );
              })}
              {mayWrite && (
                <div className="flex flex-wrap items-center gap-3">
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
            </div>
          </Collapsible>
        )}
        <Collapsible
          as="h3"
          className=""
          title={t("costs:form.byHand")}
          hint={t("costs:form.byHandHint")}
          defaultOpen={typedSaved}
          end={
            <PrintsInput
              label={t("costs:form.quantityOf", { name: t("costs:form.byHand") })}
              value={f.quantities?.[QUOTE_PRODUCTION_LINE_KEY] ?? 1}
              onChange={(n) => setQuantity(QUOTE_PRODUCTION_LINE_KEY, n)}
            />
          }
        >
          <ByHand ctx={ctx} spools={spools} f={f} set={set} />
        </Collapsible>
      </section>

      {/* Shown when the quote has a part — a project or file with a ticked plate, a print typed
            in by hand — or a stored cost. Not a `grid` class: the e2e finds its inner blocks as
            `section.grid`. */}
      {(parts.length > 0 || stored) && (
        <section
          aria-labelledby="c-cost"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2 id="c-cost" className="flex items-center gap-1.5 text-base font-semibold">
            {t("costs:project.onePrint")}
            <HintIcon text={t("costs:project.onePrintHintNoPrinter")} />
          </h2>
          <div className="mt-2">
            <PrinterHint
              printers={ctx.printers}
              used={[
                ...plates.filter((p) => p.result).map((p) => p.printerId ?? fallback?.id),
                ...(parts.some((p) => p.typed) ? [f.printerId || undefined] : []),
              ]}
            />
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="grid content-start gap-3">
              <MaterialUsage estimate={usage} />
              {production.length > 1 && (
                <ProductionParts
                  parts={production.map((p) => ({
                    label: partName(p),
                    value: p.unitCost,
                    count: p.quantity ?? 1,
                  }))}
                />
              )}
            </div>
            {/* With no material usage, the aggregated cost takes the whole width. */}
            <div
              className={
                usage.spools.length > 0 || usage.materials.length > 0 ? undefined : "lg:col-span-2"
              }
            >
              <ProductionCost cost={cost} leftOut={leftOut} typed={parts.some((p) => p.typed)} />
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="c-price" className={panel}>
        <h2 id="c-price" className="text-base font-semibold">
          {t("costs:form.pricing")}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {/* A quote has at least one print: emptied and left, it goes back to 1. */}
          <Num
            label={t("costs:form.quantity")}
            hint={t("costs:form.quantityHint")}
            value={f.quantity}
            whole
            min={1}
            onChange={(n) => set({ quantity: n ?? 0 })}
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-4">
            <h3 className="font-medium">{t("costs:form.labor")}</h3>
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
            <h3 className="font-medium">{t("costs:form.margins")}</h3>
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
          <div className="grid gap-4">
            <h3 className="font-medium">{t("costs:form.discount")}</h3>
            <p role="status" className="text-muted empty:hidden">
              {client && fromClient(f.discounts, client.discounts)
                ? t("costs:form.discountFromClient", { name: client.name })
                : null}
            </p>
            <DiscountFields
              stacked
              value={f.discounts}
              onChange={(discounts) => set({ discounts })}
            />
            {showTaxes && (
              <QuoteTaxes
                taxes={prefs?.taxes ?? []}
                value={f.taxes}
                onChange={(taxes) => set({ taxes })}
              />
            )}
          </div>
        </div>
      </section>
      <section aria-labelledby="c-overview" className={`${panel} lg:grid-cols-3`}>
        <h2 id="c-overview" className="text-base font-semibold lg:col-span-3">
          {t("costs:form.overview")}
        </h2>
        <fieldset className="grid gap-2 lg:col-span-2">
          <legend className="font-medium">
            {t("costs:overrides.title")} <HintIcon text={t("costs:overrides.hint")} />
          </legend>
          {/* Line names and prices typed over the calculated ones; the PDF shows these. */}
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
                    row.kind === "manual" ? (line?.name ?? "") : (ov?.names?.[row.key] ?? row.name)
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
                      : (ov?.prices?.[row.key] ?? calcOf(row.key) / 100)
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
              value={ov?.labor ?? laborCalc / 100}
              onChange={setLabor}
            />
            {ov?.labor != null || laborName != null ? (
              <Button variant="ghost" aria-label={t("costs:overrides.reset")} onClick={resetLabor}>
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

        {/* Overview's last third: the price table, then Notes and the save buttons. */}
        <section aria-labelledby="c-quote" className="grid content-start gap-4">
          <h3 id="c-quote" className="font-medium">
            {t("costs:quote.title")}
          </h3>
          <QuoteBreakdownView quote={quote} lineName={lineDisplayName} laborName={laborName} />
          <form
            className="grid gap-3"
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
              // Both buttons stay on one line, from 375 px up.
              <div className="flex gap-2">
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
            {(save.isError || patch.isError) && (
              <p role="alert" className="text-bad">
                {t("costs:saved.saveError")}
              </p>
            )}
          </form>
        </section>
      </section>

      <section aria-labelledby="c-document" className={panel}>
        <h2 id="c-document" className="text-base font-semibold">
          {t("costs:document.heading")}
        </h2>
        {(documentTemplates.length > 1 ||
          (mayManageTemplates && (pickedTemplate || defaultTemplate))) && (
          <div className="flex flex-wrap items-end gap-3">
            {documentTemplates.length > 1 && (
              <div className="min-w-0 flex-1">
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
              </div>
            )}
            {mayManageTemplates && (pickedTemplate || defaultTemplate) && (
              // The picked template, or the default, in its editor (6.5.0 Step 8).
              <Link
                to="/settings/documents/$id"
                params={{ id: pickedTemplate || defaultTemplate?.id || "" }}
                className="whitespace-nowrap text-accent hover:underline"
              >
                {t("costs:saved.editTemplate")}
              </Link>
            )}
          </div>
        )}
        {editing ? (
          <QuoteDocument quote={editing} dirty={dirty} />
        ) : (
          <p className="text-muted">{t("costs:document.saveFirst")}</p>
        )}
      </section>

      <NewClientDialog
        open={newClient}
        onClose={() => setNewClient(false)}
        onSaved={(c) => pickClient(c.id, c)}
      />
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
