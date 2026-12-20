import {
  type CostContext,
  computeCost,
  estimateEnergyWh,
  PLATE_COST_ITEMS,
  type PlateCost,
  type PlateCostItem,
  plateCostLeftOut,
  plateRates,
  QUOTE_PRODUCTION_LINE_KEY,
  QUOTE_UPLOAD_PREFIX,
  QUOTE_UPLOADS_LINE_KEY,
  type Quote,
  type QuoteBreakdown,
  type QuoteLineDetail,
  type QuoteLineMaterial,
  type QuoteOverrides,
  type QuoteUpload,
  type Spool,
  sumCosts,
  toMinor,
} from "@3d-maker-suite/core";
import {
  type EstimateCatalog,
  estimateSlicedPlates,
  filamentMeters,
  lineDetail,
  type QuotePlate,
  type SlicedEstimate,
  timesCost,
} from "./cost.ts";

/**
 * One of the typed-in print's filament rows, as the form holds them. `spoolId`: a spool picked for
 * the estimate's usage (Step 26c); the row still counts as its `label` at its `price`.
 */
export type Row = { label: string; grams: number; price: number | null; spoolId?: string | null };

/** The print typed in by hand: what the form holds for it (Step 25b). */
export type TypedPrint = {
  printerId: string;
  powerW: number;
  minutes: number;
  filaments: Row[];
  /** Its production cost options, as on a plate (Step 23d). */
  cost?: PlateCost;
};

/** The print typed in by hand as an estimate: what was typed, `plates` 0. */
export function typedEstimate(
  typed: TypedPrint,
  ctx: CostContext,
  catalog: EstimateCatalog,
): SlicedEstimate {
  const durationSec = typed.minutes * 60;
  const printer = ctx.printers.find((p) => p.id === typed.printerId);
  const cost = computeCost(
    {
      durationSec,
      energyWh: estimateEnergyWh(typed.powerW, durationSec),
      filaments: typed.filaments.map((r) => ({
        grams: r.grams,
        pricePerKg: r.price == null ? null : toMinor(r.price),
      })),
    },
    // Its production cost options apply only with a printer, where they are shown.
    plateRates(printer, ctx.rates.energyPerKwh, printer && typed.cost),
  );
  // A row with a picked spool counts in the spool's usage and its colour, and as its material
  // (Step 26c); one whose spool is gone counts as its material at its saved price.
  const spools = new Map<string, { spool: Spool; grams: number }>();
  const materials = new Map<string, number>();
  const byColor = new Map<string, QuoteLineMaterial>();
  let meters: number | null = 0;
  for (const r of typed.filaments) {
    if (!(r.grams > 0)) continue;
    const spool = r.spoolId ? catalog.spools.find((s) => s.id === r.spoolId) : undefined;
    const material = (spool?.material ?? r.label).trim().toUpperCase();
    if (spool) {
      const seen = spools.get(spool.id) ?? { spool, grams: 0 };
      spools.set(spool.id, { spool, grams: seen.grams + r.grams });
    }
    if (material) materials.set(material, (materials.get(material) ?? 0) + r.grams);
    const colorName = spool?.colorName ?? null;
    const colorHex = spool?.colorHex ?? null;
    const key = `${material}|${colorName}|${colorHex}`;
    const seen = byColor.get(key) ?? { material, colorName, colorHex, grams: 0 };
    byColor.set(key, { ...seen, grams: seen.grams + r.grams });
    const preset = catalog.presets.find(
      (p) => p.material.toUpperCase() === r.label.trim().toUpperCase(),
    );
    meters =
      meters == null || !preset
        ? null
        : meters + filamentMeters(r.grams, preset.densityGcm3, preset.diameterMm);
  }
  return {
    cost,
    printTimeSeconds: durationSec,
    spools: [...spools.values()],
    materials: [...materials].map(([material, grams]) => ({ material, grams })),
    leftOut: plateCostLeftOut(printer && typed.cost),
    plates: 0,
    grams: typed.filaments.reduce((n, r) => n + Math.max(0, r.grams), 0),
    meters,
    filaments: [...byColor.values()],
  };
}

/** One estimate counted `n` times: every number times `n`, metres null when one is null. */
export function timesEstimate(e: SlicedEstimate, n: number): SlicedEstimate {
  return {
    cost: timesCost(e.cost, n),
    printTimeSeconds: e.printTimeSeconds * n,
    spools: e.spools.map(({ spool, grams }) => ({ spool, grams: grams * n })),
    materials: e.materials.map((m) => ({ ...m, grams: m.grams * n })),
    leftOut: e.leftOut,
    plates: e.plates * n,
    grams: e.grams * n,
    meters: e.meters == null ? null : e.meters * n,
    filaments: e.filaments.map((f) => ({ ...f, grams: f.grams * n })),
  };
}

/**
 * Several estimates added up: spools, materials and colors merged by their key, `leftOut` the
 * union, metres null when one is null.
 */
export function sumEstimates(list: SlicedEstimate[]): SlicedEstimate {
  const spools = new Map<
    string,
    { spool: SlicedEstimate["spools"][number]["spool"]; grams: number }
  >();
  const materials = new Map<string, number>();
  const byColor = new Map<string, QuoteLineMaterial>();
  const leftOut = new Set<PlateCostItem>();
  let printTimeSeconds = 0;
  let count = 0;
  let grams = 0;
  let meters: number | null = 0;
  for (const e of list) {
    for (const item of e.leftOut) leftOut.add(item);
    printTimeSeconds += e.printTimeSeconds;
    count += e.plates;
    grams += e.grams;
    meters = meters == null || e.meters == null ? null : meters + e.meters;
    for (const { spool, grams: g } of e.spools) {
      const seen = spools.get(spool.id) ?? { spool, grams: 0 };
      spools.set(spool.id, { spool, grams: seen.grams + g });
    }
    for (const m of e.materials)
      materials.set(m.material, (materials.get(m.material) ?? 0) + m.grams);
    for (const f of e.filaments) {
      const key = `${f.material}|${f.colorName}|${f.colorHex}`;
      const seen = byColor.get(key) ?? { ...f, grams: 0 };
      byColor.set(key, { ...seen, grams: seen.grams + f.grams });
    }
  }
  return {
    cost: sumCosts(list.map((e) => e.cost)),
    printTimeSeconds,
    spools: [...spools.values()],
    materials: [...materials].map(([material, g]) => ({ material, grams: g })),
    leftOut: PLATE_COST_ITEMS.filter((item) => leftOut.has(item)),
    plates: count,
    grams,
    meters,
    filaments: [...byColor.values()],
  };
}

/** One part of the quote's production: a project, an uploaded file, or the typed-in print. */
export type QuotePart = {
  /** Its line key: the project's id, `upload:<id>` for a file, `QUOTE_PRODUCTION_LINE_KEY` for the typed print. */
  key: string;
  projectId: string | null;
  /** How many of it one print of the quote takes; absent: 1. */
  quantity: number;
  /** Its plates (none for the typed print). */
  plates: QuotePlate[];
  /** The print typed in by hand: no plates of its own. */
  typed?: boolean;
};

/**
 * The quote's parts in the quote's order (Step 25b): each project that has a ticked plate, each
 * uploaded file that has one (its plates are those with that `file`), then the typed-in print when
 * it holds something.
 */
export function quoteParts(input: {
  projectIds: string[];
  uploads: QuoteUpload[];
  plates: QuotePlate[];
  quantities?: Record<string, number>;
  typed: TypedPrint;
}): QuotePart[] {
  const { projectIds, uploads, plates, quantities, typed } = input;
  const quantity = (key: string) => quantities?.[key] ?? 1;
  const parts: QuotePart[] = [];
  for (const id of projectIds) {
    const own = plates.filter((p) => p.projectId === id);
    if (own.length) parts.push({ key: id, projectId: id, quantity: quantity(id), plates: own });
  }
  for (const u of uploads) {
    const file = `${QUOTE_UPLOAD_PREFIX}${u.id}`;
    const own = plates.filter((p) => p.file === file);
    if (own.length)
      parts.push({ key: file, projectId: null, quantity: quantity(file), plates: own });
  }
  if (typed.minutes > 0 || typed.filaments.some((r) => r.grams > 0))
    parts.push({
      key: QUOTE_PRODUCTION_LINE_KEY,
      projectId: null,
      quantity: quantity(QUOTE_PRODUCTION_LINE_KEY),
      plates: [],
      typed: true,
    });
  return parts;
}

/** What the parts add up to: `production` for the quote, `details` per line key (one copy), and the whole estimate. */
export type QuoteEstimate = {
  production: QuoteBreakdown["production"];
  details: Record<string, QuoteLineDetail>;
  estimate: SlicedEstimate;
};

/**
 * The parts' figures (Step 25b): each part's plates sliced (the typed print from what was typed),
 * at one copy for `details` and at its quantity for `production`'s `unitCost` and the whole
 * estimate. `key` is left out for a project, `quantity` when 1; the typed print's detail has
 * `plates: null`.
 */
export function estimateParts(
  parts: QuotePart[],
  typed: TypedPrint,
  ctx: CostContext,
  catalog: EstimateCatalog,
): QuoteEstimate {
  const production: QuoteBreakdown["production"] = [];
  const details: Record<string, QuoteLineDetail> = {};
  const wholes: SlicedEstimate[] = [];
  for (const part of parts) {
    const one = part.typed
      ? typedEstimate(typed, ctx, catalog)
      : estimateSlicedPlates(part.plates, ctx, catalog);
    const whole = timesEstimate(one, part.quantity);
    wholes.push(whole);
    production.push({
      projectId: part.projectId,
      ...(part.key === part.projectId ? {} : { key: part.key }),
      ...(part.quantity > 1 ? { quantity: part.quantity } : {}),
      unitCost: whole.cost.total,
    });
    details[part.key] = part.typed ? { ...lineDetail(one), plates: null } : lineDetail(one);
  }
  return { production, details, estimate: sumEstimates(wholes) };
}

/**
 * A saved quote's production parts (Step 25b): a typed-in print from before Step 25 has a cost and
 * no part, and is shown and priced as one typed-in part, which prices the same.
 */
export const storedProduction = (
  q: Pick<Quote, "cost" | "quote">,
): QuoteBreakdown["production"] => {
  const production = q.quote.production ?? [];
  return production.length || !(q.cost.total > 0)
    ? production
    : [{ projectId: null, key: QUOTE_PRODUCTION_LINE_KEY, unitCost: q.cost.total }];
};

const drop = <T>(record: Record<string, T> | undefined, key: string) => {
  if (!record || !(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return Object.keys(next).length ? next : undefined;
};
const put = <T>(record: Record<string, T> | undefined, key: string, value: T | undefined) =>
  value == null ? record : { ...(record ?? {}), [key]: value };

/**
 * A quote saved with one **Uploaded files** line has its typed name and price under `uploads`
 * (Step 25b). Once its price is worked out again: a typed price moves with its name to the first
 * file and the other files go in `removed`, so the total stays what was typed; a typed name without
 * a price moves only when there is one file. The `uploads` key then goes. Only files with a ticked
 * plate count, since the others have no line to carry it (all of them when none has one). Anything
 * else comes back unchanged.
 */
export function liveOverrides(
  overrides: QuoteOverrides | undefined,
  uploads: QuoteUpload[],
  plates: Pick<QuotePlate, "file">[],
): QuoteOverrides | undefined {
  if (!overrides) return overrides;
  const { names, prices, removed } = overrides;
  if (names?.[QUOTE_UPLOADS_LINE_KEY] == null && prices?.[QUOTE_UPLOADS_LINE_KEY] == null)
    return overrides;
  const ticked = uploads.filter((u) =>
    plates.some((p) => p.file === `${QUOTE_UPLOAD_PREFIX}${u.id}`),
  );
  const files = ticked.length ? ticked : uploads;
  const first = files[0];
  if (!first)
    return {
      ...overrides,
      names: drop(names, QUOTE_UPLOADS_LINE_KEY),
      prices: drop(prices, QUOTE_UPLOADS_LINE_KEY),
    };
  const key = `${QUOTE_UPLOAD_PREFIX}${first.id}`;
  if (prices?.[QUOTE_UPLOADS_LINE_KEY] != null)
    return {
      ...overrides,
      names: put(drop(names, QUOTE_UPLOADS_LINE_KEY), key, names?.[QUOTE_UPLOADS_LINE_KEY]),
      prices: put(drop(prices, QUOTE_UPLOADS_LINE_KEY), key, prices[QUOTE_UPLOADS_LINE_KEY]),
      removed: [...(removed ?? []), ...files.slice(1).map((u) => `${QUOTE_UPLOAD_PREFIX}${u.id}`)],
    };
  // A name without a price moves only to a file on its own; with more, each keeps its own name.
  const kept = drop(names, QUOTE_UPLOADS_LINE_KEY);
  return {
    ...overrides,
    names: files.length === 1 ? put(kept, key, names?.[QUOTE_UPLOADS_LINE_KEY]) : kept,
  };
}
