import {
  type CostBreakdown,
  type CostContext,
  type CostRates,
  computeCost,
  DOCUMENT_TYPES,
  type DocumentPreviewInput,
  type DocumentPreviewResult,
  estimateEnergyWh,
  type FilamentPreset,
  PLATE_COST_ITEMS,
  type PlateCost,
  type PlateCostItem,
  type PlateSetup,
  type PlateSetupInput,
  type ProjectModel,
  type ProjectSlicing,
  plateCostLeftOut,
  platePrints,
  plateRates,
  QUOTE_UPLOADS_LINE_KEY,
  type Quote,
  type QuoteBreakdown,
  type QuoteDocumentLabels,
  type QuoteInput,
  type QuoteLineDetail,
  type QuoteLineMaterial,
  type QuotePatch,
  type QuotePlateInput,
  type QuoteSend,
  type QuoteSendInfo,
  type QuoteSendInput,
  type QuoteSlice,
  type QuoteSliceInput,
  type QuoteUpload,
  type SliceResultInfo,
  type Spool,
  spoolPricePerKg,
  sumCosts,
} from "@3d-maker-suite/core";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import type { ListQuery } from "../components/DataTable.tsx";
import { api } from "./api.ts";
import { formatCurrency } from "./format.ts";
import { useListPage } from "./list.ts";
import { usePreferences } from "./preferences.ts";
import { slicePoll } from "./projects.ts";

export const useCostContext = () =>
  useQuery({
    queryKey: ["costs", "context"],
    queryFn: () => api<CostContext>("GET", "/api/costs/context"),
  });

/** `query` is the table's list query plus any fixed filter (`clientId`, `projectId`). */
export const useQuotes = (query: ListQuery) =>
  useListPage<Quote>(["costs", "quotes", "list"], "/api/costs/quotes", query);

export const useQuote = (id: string | undefined) =>
  useQuery({
    queryKey: ["costs", "quotes", id],
    queryFn: () => api<Quote>("GET", `/api/costs/quotes/${id}`),
    enabled: !!id,
  });

function useQuoteMutation<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["costs", "quotes"] }),
  });
}
export const useSaveQuote = () =>
  useQuoteMutation((v: QuoteInput) => api<Quote>("POST", "/api/costs/quotes", v));
export const usePatchQuote = () =>
  useQuoteMutation((v: QuotePatch & { id: string }) => {
    const { id, ...patch } = v;
    return api<Quote>("PATCH", `/api/costs/quotes/${id}`, patch);
  });
/** Uploads a .3mf for the calculator (outside any project). */
export const useUploadQuoteFile = () =>
  useMutation({
    mutationFn: (file: File) =>
      api<QuoteUpload>(
        "POST",
        `/api/costs/files?${new URLSearchParams({ name: file.name })}`,
        new Blob([file], { type: "application/octet-stream" }),
      ),
  });

/**
 * The quote document's words in the UI language (6.4.0 Step 22): the server keeps no translations.
 * `{{…}}` stay for the server to fill. The other words are the template's own (6.5.0 Step 5).
 */
export const documentLabels = (t: TFunction): QuoteDocumentLabels => {
  const keep = (...names: string[]) => Object.fromEntries(names.map((n) => [n, `{{${n}}}`]));
  return {
    // Every column the lines table offers (6.5.0 Step 6), by the label key the type declares.
    columns: Object.fromEntries(
      DOCUMENT_TYPES.quote.tables.lines.columns.map((c) => [c.key, t(c.label)]),
    ) as QuoteDocumentLabels["columns"],
    production: t("costs:document.production"),
    uploadedFiles: t("costs:form.uploadedFiles"),
    labor: t("costs:quote.labor"),
    other: t("costs:overrides.kinds.other"),
    hours: t("costs:document.hours", keep("hours")),
    subtotal: t("costs:document.subtotal"),
    discountProduction: t("costs:form.discountProduction"),
    discountLabour: t("costs:form.discountLabour"),
    discountPercent: t("costs:quote.discountPercent", keep("label", "percent")),
    net: t("costs:quote.net"),
    taxLine: t("costs:quote.taxLine", keep("name", "percent")),
    taxIncluded: t("costs:document.taxIncluded", keep("percent")),
    total: t("costs:document.total"),
  };
};

/** Makes the saved quote's PDF again; the download is `quoteDocumentUrl`. */
export const useGenerateQuoteDocument = () =>
  useQuoteMutation((v: { id: string; labels: QuoteDocumentLabels }) =>
    api<Quote>("POST", `/api/costs/quotes/${v.id}/document`, { labels: v.labels }),
  );
export const quoteDocumentUrl = (id: string) => `/api/costs/quotes/${id}/document`;

/** What the Send quote window opens with (6.4.0 Step 23); read fresh each time it opens. */
export const useQuoteSendInfo = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["costs", "quotes", id, "send"],
    queryFn: () => api<QuoteSendInfo>("GET", `/api/costs/quotes/${id}/send`),
    enabled,
    staleTime: 0,
    gcTime: 0,
  });

/** A quote's sends, the last first. */
export const useQuoteSends = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["costs", "quotes", id, "sends"],
    queryFn: () => api<QuoteSend[]>("GET", `/api/costs/quotes/${id}/sends`),
    enabled,
  });

/** Emails the quote's PDF; the quote's `sentAt` and its sends are read again. */
export const useSendQuote = () =>
  useQuoteMutation((v: QuoteSendInput & { id: string }) => {
    const { id, ...body } = v;
    return api<QuoteSend>("POST", `/api/costs/quotes/${id}/send`, body);
  });

/**
 * A document template's preview (6.4.0 Step 22a): the PDF the server makes from the unsaved
 * template on sample data, and since 6.5.0 Step 8 where each section was drawn. The last one stays
 * shown while the next is made.
 */
export const useDocumentPreview = (body: DocumentPreviewInput | null) =>
  useQuery({
    queryKey: ["costs", "document-preview", body],
    queryFn: async () => {
      const r = await api<DocumentPreviewResult>(
        "POST",
        "/api/costs/document-templates/preview",
        body,
      );
      const bytes = Uint8Array.from(atob(r.pdf), (c) => c.charCodeAt(0));
      return { data: bytes.buffer, page: r.page, window: r.window, boxes: r.boxes };
    },
    enabled: !!body,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });

/** A plate preview inside an uploaded 3MF. */
export const quoteFileUrl = (id: string, entry: string) =>
  `/api/costs/files/${id}?${new URLSearchParams({ entry })}`;

/**
 * The calculator plates' slices (results, errors, jobs). Polls while some are being sliced. A POST
 * the server keeps for costs write: `enabled` is off for a reader (6.2.0 Step 3f).
 */
export const useQuoteSlice = (body: Omit<QuoteSliceInput, "run">, enabled = true) =>
  useQuery({
    queryKey: ["costs", "slice", body],
    queryFn: () => api<QuoteSlice>("POST", "/api/costs/slice", { ...body, run: false }),
    enabled: enabled && body.plates.length > 0,
    refetchInterval: (q) => slicePoll(q.state.data?.plates),
  });

/** Queues the plates without a result; progress comes from `useQuoteSlice`. */
export const useRunQuoteSlice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<QuoteSliceInput, "run">) =>
      api<QuoteSlice>("POST", "/api/costs/slice", { ...body, run: true }),
    onSuccess: (data, body) => qc.setQueryData(["costs", "slice", body], data),
  });
};

/** The name a quote goes by everywhere: "001-Vase". The server builds the same in `quoteLabel`. */
/** "2026/001": the year it was made in and its number in that year (6.4.0 Step 22). */
export const quoteName = (t: TFunction, q: Pick<Quote, "number" | "year">) =>
  t("common:quoteName", { year: String(q.year), number: String(q.number).padStart(3, "0") });

/** Formats minor units in the configured currency. */
export function useMoney() {
  const currency = usePreferences().data?.values.currency;
  return (minor: number) => formatCurrency(minor / 100, currency);
}

export type Plate = ProjectModel["plates"][number];

/** Price per kg of a material: your spools' average, else its default (minor units), or null. */
export const materialPrice = (ctx: CostContext, type: string | null) =>
  (type && ctx.materialPrices[type.toUpperCase()]) || null;

/** A printer's rates on a plate: as the settings say, or as its cost options set them. */
function printerRates(printerId: string | undefined, ctx: CostContext, cost?: PlateCost) {
  const printer = ctx.printers.find((p) => p.id === printerId);
  const rates: CostRates = plateRates(printer, ctx.rates.energyPerKwh, cost);
  return { printer, rates };
}

/** The cost of printing a sliced 3MF plate on a printer, before anything is printed. */
export function estimatePlate(plate: Plate, printerId: string | undefined, ctx: CostContext) {
  const { printer, rates } = printerRates(printerId, ctx);
  return computeCost(
    {
      durationSec: plate.printTimeSeconds,
      energyWh: estimateEnergyWh(printer?.powerW ?? null, plate.printTimeSeconds),
      filaments: plate.filaments
        .filter((f) => f.grams != null)
        .map((f) => ({ grams: f.grams as number, pricePerKg: materialPrice(ctx, f.type) })),
    },
    rates,
  );
}

/** A plate's breakdown counted `n` times (Step 24): every number times `n`. */
const timesCost = (cost: CostBreakdown, n: number): CostBreakdown => ({
  material: cost.material * n,
  energy: cost.energy * n,
  wear: cost.wear * n,
  maintenance: cost.maintenance * n,
  total: cost.total * n,
  unpricedGrams: cost.unpricedGrams * n,
  unknownSlots: cost.unknownSlots == null ? undefined : cost.unknownSlots * n,
});

/** A plate's slicing setup, and its slice once there is one. */
export type SlicedPlate = PlateSetupInput & { result: SliceResultInfo | null };
/** A plate on a quote: of one of its projects, or of an uploaded file (`projectId` null). */
export type QuotePlate = QuotePlateInput & { result: SliceResultInfo | null };

// What a slice depends on; a spool of the same preset only changes the price. Quotes saved
// before slicer picks have no `slicerIntegrationId`.
const slicedWith = (p: PlateSetupInput) =>
  JSON.stringify([
    p.printerId,
    p.machinePresetId ?? null,
    p.processPresetId,
    p.useDefaultProcessPreset,
    p.filaments,
    p.slicerIntegrationId ?? null,
  ]);

const samePlate = (a: { file: string; plate: number }) => (b: { file: string; plate: number }) =>
  a.file === b.file && a.plate === b.plate;

/** The plates as `SliceSetup` left them; each keeps its slice if it still slices the same. */
export function keepResults(next: PlateSetupInput[], prev: SlicedPlate[]): SlicedPlate[] {
  return next.map((v) => {
    const was = prev.find(samePlate(v));
    return { ...v, result: was && slicedWith(was) === slicedWith(v) ? was.result : null };
  });
}

/**
 * The quote's plates after a change in `SliceSetup`. A plate ticked again gets back the setup it
 * had (`remembered`: plates unticked here, then the project's saved setup) instead of the
 * defaults, so it keeps its slice; a file ticked again gets back the plates it had, not all of
 * them. Every plate keeps its slice while it slices the same.
 */
export function changePlates(
  next: PlateSetupInput[],
  current: SlicedPlate[],
  remembered: SlicedPlate[],
): SlicedPlate[] {
  const backAgain = (file: string) =>
    !current.some((p) => p.file === file) && remembered.some((p) => p.file === file);
  const restored = next
    .filter((v) => !backAgain(v.file) || remembered.some(samePlate(v)))
    .map((v) => (current.some(samePlate(v)) ? v : (remembered.find(samePlate(v)) ?? v)));
  return keepResults(restored, [...current, ...remembered]);
}

export type SlicedEstimate = {
  cost: CostBreakdown;
  /** Seconds of print time over the sliced plates. */
  printTimeSeconds: number;
  /** Grams per picked spool, over all plates, in the order first used. */
  spools: { spool: Spool; grams: number }[];
  /** Grams per material (upper case), spools or not. */
  materials: { material: string; grams: number }[];
  /** The production cost items some sliced plate switched off (6.4.0 Step 23d). */
  leftOut: PlateCostItem[];
  /** Sliced plates counted, a plate printed several times counting that many (6.6.0 Step 24). */
  plates: number;
  /** Filament grams over the sliced plates. */
  grams: number;
  /** Filament length; null when a slot's isn't known (no preset, no length in its 3MF). */
  meters: number | null;
  /** Grams per material and colour: the spool's colour, else the 3MF slot's. */
  filaments: QuoteLineMaterial[];
};

/** The plates one print takes: not those of a file the project no longer lists (state "missing"). */
export function currentPlates<T extends { state: PlateSetup["state"] }>(plates: T[]): T[] {
  return plates.filter((p) => p.state !== "missing");
}

type EstimatedPlate = Pick<
  PlateSetup,
  "printerId" | "result" | "spools" | "filaments" | "cost" | "quantity" | "fileQuantity"
> &
  Partial<Pick<PlateSetup, "file" | "plate">> & { projectId?: string | null };

/** Metres of filament in `grams`, from its density (g/cm³) and diameter (mm). */
export const filamentMeters = (grams: number, densityGcm3: number, diameterMm: number) =>
  grams / densityGcm3 / (Math.PI * (diameterMm / 20) ** 2) / 100;

export type EstimateCatalog = {
  spools: Spool[];
  presets: FilamentPreset[];
  fallbackPrinterId?: string;
  /** A plate as its 3MF describes it, for the slots' colours and lengths (6.5.0 Step 6). */
  plateOf?: (p: EstimatedPlate) => Plate | undefined;
};

/**
 * One print of a project: its sliced plates, each on its own printer (else `fallbackPrinterId`).
 * A slot costs its spool's price, else its material's (`materialPrice`); its material is the
 * spool's, else the slot preset's, else the one the slicer reports. Its colour is the spool's,
 * else the 3MF's; its length from the preset's density and diameter, else at the 3MF's metres
 * per gram for that slot.
 */
export function estimateSlicedPlates(
  plates: EstimatedPlate[],
  ctx: CostContext,
  catalog: EstimateCatalog,
): SlicedEstimate {
  const spools = new Map<string, { spool: Spool; grams: number }>();
  const materials = new Map<string, number>();
  const byColor = new Map<string, QuoteLineMaterial>();
  const leftOut = new Set<PlateCostItem>();
  let printTimeSeconds = 0;
  let count = 0;
  let grams = 0;
  let meters: number | null = 0;
  const costs = plates.flatMap((p) => {
    if (!p.result) return [];
    // A plate printed several times counts that many (Step 24); its cost is worked out once.
    const n = platePrints(p);
    count += n;
    for (const item of plateCostLeftOut(p.cost)) leftOut.add(item);
    const { printer, rates } = printerRates(p.printerId ?? catalog.fallbackPrinterId, ctx, p.cost);
    const seconds = p.result.printTimeSeconds;
    printTimeSeconds += seconds * n;
    const model = catalog.plateOf?.(p);
    const filaments = p.result.filaments.map((f) => {
      const spool = catalog.spools.find((s) => s.id === p.spools[f.slot - 1]);
      const preset = catalog.presets.find((x) => x.id === p.filaments[f.slot - 1]);
      const material = (spool?.material ?? preset?.material ?? f.material ?? "").toUpperCase();
      if (spool) {
        const seen = spools.get(spool.id) ?? { spool, grams: 0 };
        spools.set(spool.id, { spool, grams: seen.grams + f.grams * n });
      }
      if (material) materials.set(material, (materials.get(material) ?? 0) + f.grams * n);
      const slot = model?.filaments.find((x) => x.slot === f.slot);
      const colorName = spool?.colorName ?? null;
      const colorHex = spool?.colorHex ?? slot?.color ?? null;
      const key = `${material}|${colorName}|${colorHex}`;
      const seen = byColor.get(key) ?? { material, colorName, colorHex, grams: 0 };
      byColor.set(key, { ...seen, grams: seen.grams + f.grams * n });
      grams += f.grams * n;
      const length = preset
        ? filamentMeters(f.grams, preset.densityGcm3, preset.diameterMm)
        : slot?.meters && slot.grams
          ? (f.grams * slot.meters) / slot.grams
          : null;
      meters = meters == null || length == null ? null : meters + length * n;
      const own = spool && spoolPricePerKg(spool, undefined);
      return { grams: f.grams, pricePerKg: own ?? materialPrice(ctx, material) };
    });
    return [
      timesCost(
        computeCost(
          {
            durationSec: seconds,
            energyWh: estimateEnergyWh(printer?.powerW ?? null, seconds),
            filaments,
          },
          rates,
        ),
        n,
      ),
    ];
  });
  return {
    cost: sumCosts(costs),
    printTimeSeconds,
    spools: [...spools.values()],
    materials: [...materials].map(([material, grams]) => ({ material, grams })),
    leftOut: PLATE_COST_ITEMS.filter((item) => leftOut.has(item)),
    plates: count,
    grams,
    meters,
    filaments: [...byColor.values()],
  };
}

/**
 * One print's production cost by part (6.4.0 Step 20): each of `parts` is a project id, or null
 * for the uploaded files, in the order given. The parts add up to the whole print's cost.
 */
export function estimateByProject(
  plates: (EstimatedPlate & { projectId: string | null })[],
  parts: (string | null)[],
  ctx: CostContext,
  catalog: EstimateCatalog,
): QuoteBreakdown["production"] {
  return parts.map((projectId) => ({
    projectId,
    unitCost: estimateSlicedPlates(
      plates.filter((p) => p.projectId === projectId),
      ctx,
      catalog,
    ).cost.total,
  }));
}

/** A line's figures as the quote keeps them (6.5.0 Step 6), from one print's estimate. */
export const lineDetail = (e: SlicedEstimate): QuoteLineDetail => ({
  cost: {
    material: e.cost.material,
    energy: e.cost.energy,
    wear: e.cost.wear,
    maintenance: e.cost.maintenance,
  },
  plates: e.plates,
  printTimeSeconds: e.printTimeSeconds,
  grams: e.grams,
  meters: e.meters,
  materials: e.filaments,
});

/**
 * Each part's figures per print (6.5.0 Step 6), by line key: a project's id, or
 * `QUOTE_UPLOADS_LINE_KEY` for the uploaded files. The server adds each project's own details.
 */
export function detailsByProject(
  plates: (EstimatedPlate & { projectId: string | null })[],
  parts: (string | null)[],
  ctx: CostContext,
  catalog: EstimateCatalog,
): Record<string, QuoteLineDetail> {
  return Object.fromEntries(
    parts.map((projectId) => [
      projectId ?? QUOTE_UPLOADS_LINE_KEY,
      lineDetail(
        estimateSlicedPlates(
          plates.filter((p) => p.projectId === projectId),
          ctx,
          catalog,
        ),
      ),
    ]),
  );
}

/**
 * The quote's plates after Update (6.5.0 Step 6b): a project's plate takes the project's current
 * slice when the project's saved plate slices the same and needs no slicing; every other plate
 * keeps its own. A plate whose project still has it also takes the project plate's `quantity` and
 * `fileQuantity`, even when its slice isn't taken (6.6.0 Step 24). Plates the project gained since
 * don't come along.
 */
export function withProjectSlices<P extends QuotePlate>(
  plates: P[],
  setups: Record<string, Pick<ProjectSlicing, "plates"> | undefined>,
): P[] {
  return plates.map((p) => {
    const own = p.projectId ? setups[p.projectId]?.plates.find(samePlate(p)) : undefined;
    if (!own) return p;
    const quantities =
      own.quantity == null && own.fileQuantity == null
        ? {}
        : { quantity: own.quantity, fileQuantity: own.fileQuantity };
    const taken = { ...p, ...quantities };
    return own.needsSlicing === false && own.result && slicedWith(own) === slicedWith(p)
      ? { ...taken, result: own.result }
      : Object.keys(quantities).length
        ? taken
        : p;
  });
}

/** Grams per material over a quote's stored lines (6.5.0 Step 6b), for its usage when reopened. */
export function storedUsage(details: QuoteBreakdown["details"]): SlicedEstimate["materials"] {
  const materials = new Map<string, number>();
  for (const d of Object.values(details ?? {}))
    for (const m of d.materials ?? [])
      if (m.material) materials.set(m.material, (materials.get(m.material) ?? 0) + m.grams);
  return [...materials].map(([material, grams]) => ({ material, grams }));
}
