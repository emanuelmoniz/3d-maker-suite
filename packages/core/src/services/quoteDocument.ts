import {
  type CostBreakdown,
  QUOTE_LABOR_LINE_KEY,
  QUOTE_PRODUCTION_LINE_KEY,
  type QuoteBreakdown,
  type QuoteDiscountLine,
} from "../schemas/cost.ts";
import { QUOTE_TAX_TARGETS, type QuoteTaxTarget } from "../schemas/discounts.ts";
import type { DocumentValue, QuoteLineColumnKey } from "../schemas/documentTypes.ts";
import { laborTotalOf, quotePartKey, quotePartKind, quotePieceCost, taxByRate } from "./cost.ts";

/** A filament of a line, per print: its colour from the spool, else from the 3MF. */
export interface QuoteDocumentMaterial {
  material: string;
  colorName: string | null;
  colorHex: string | null;
  grams: number;
}

/**
 * One line of the quote document, with every value it holds (6.5.0 Step 6). Money in minor units,
 * figures per print; null where the line has no such value (labour has no grams, a manual line no
 * cost, a quote saved before Step 6 no figures).
 */
export interface QuoteDocumentLine {
  /** A project (named), the uploaded files, a print typed in by hand, a line added by hand, or labor. */
  kind: "project" | "uploads" | "production" | "manual" | "labor";
  /**
   * The discount and tax it takes (6.5.0 Step 12b): `labour` for labor, a manual line's kind, else
   * `production`. A manual line priced before Step 12b has no kind: it was production then.
   */
  target: QuoteTaxTarget;
  /** The line key: a project's id, `uploads`, `production`, a manual line's id, or `labor`. */
  key: string;
  name?: string;
  /** Prints; hours for labor when they are known. */
  quantity: number;
  /** The labor line's quantity is hours. */
  hours: boolean;
  unitPrice: number;
  /** At full price: the discount is shown on its own. */
  amount: number;
  /** The line's share of its target's discount; `percent` when the discount is one. */
  discount: { amount: number; percent: number | null } | null;
  /** Its target's tax, and the line's share of that tax's amount. */
  tax: { name: string; percent: number; included: boolean; amount: number } | null;
  /** The project as the quote was saved (older quotes: as it is now). */
  project: {
    name: string;
    number: number | null;
    description: string | null;
    tags: string[];
  } | null;
  clientReference: string | null;
  plates: number | null;
  materials: QuoteDocumentMaterial[] | null;
  grams: number | null;
  meters: number | null;
  printTimeSeconds: number | null;
  /** The production cost of one print of the line, and its parts when known. */
  cost: {
    total: number;
    parts: { material: number; energy: number; wear: number; maintenance: number } | null;
  } | null;
  /** Per print: the line's share of the failure margin and of the markup. */
  failureMargin: number | null;
  markup: number | null;
}

export interface QuoteDocumentTotals {
  /** The lines' sum, shown only with discounts (the lines stay at full price). */
  subtotal?: number;
  discounts: QuoteDiscountLine[];
  /** Shown only with taxes: what is left without any of them. */
  net?: number;
  taxes: { name: string; percent: number; amount: number }[];
  total: number;
}

/**
 * `total` split by `weights`, in whole minor units that add up to it exactly: each share is the
 * floor of the running total's share less the shares before it, so none goes below zero or above
 * its exact share rounded up. With no weight, the whole goes on the last.
 */
export function splitByWeight(total: number, weights: number[]): number[] {
  const sum = weights.reduce((n, w) => n + Math.max(0, w), 0);
  if (sum <= 0) return weights.map((_, i) => (i === weights.length - 1 ? total : 0));
  let running = 0;
  let given = 0;
  return weights.map((w) => {
    running += Math.max(0, w);
    const upTo = Math.floor((total * running) / sum);
    const share = upTo - given;
    given = upTo;
    return share;
  });
}

type Base = Pick<
  QuoteDocumentLine,
  "kind" | "target" | "key" | "name" | "quantity" | "hours" | "unitPrice" | "amount"
> & {
  /** The part's production cost per print, when the line is a production one. */
  unitCost: number | null;
  /** Priced by the quote's maths: it carries a share of the margin and the markup. */
  calculated: boolean;
  /** The part's own per-copy failure margin, when it was priced with quantities (Step 25). */
  ownMargin?: number;
};

/**
 * The document's labor line: the labour per print and the project's, added together in one line.
 * In hours when both kinds' hours × rate still give their amount and all the rates are the same;
 * else a flat total.
 */
function laborLine(
  q: QuoteBreakdown,
  o: QuoteDocumentLinesInput,
  named: (key: string, kind: QuoteDocumentLine["kind"]) => { name?: string },
): Base[] {
  const amount = laborTotalOf(q);
  if (amount <= 0) return [];
  // Each kind's hours: its hours × its rate when they still give that kind's amount (a quote saved
  // before may not hold them, and a typed labour total replaces both kinds).
  const l = q.labor > 0 ? o.labor : undefined;
  const perPrint = !!l && l.hours > 0 && Math.round(l.hours * l.ratePerHour) === q.labor;
  const p = q.projectLabor ? o.projectLabor : undefined;
  const project = !!p && p.hours > 0 && Math.round(p.hours * p.ratePerHour) === q.projectLabor;
  const hours = (perPrint && l ? l.hours * q.quantity : 0) + (project && p ? p.hours : 0);
  const rates = [perPrint && l ? l.ratePerHour : null, project && p ? p.ratePerHour : null].filter(
    (r): r is number => r != null,
  );
  const byHours =
    q.labor * q.quantity + (q.projectLabor ?? 0) === amount &&
    (q.labor <= 0 || perPrint) &&
    ((q.projectLabor ?? 0) <= 0 || project) &&
    new Set(rates).size <= 1;
  return [
    {
      kind: "labor",
      target: "labour",
      key: QUOTE_LABOR_LINE_KEY,
      // A name-only override still names the labour line (the quote keeps no lines then).
      ...named(QUOTE_LABOR_LINE_KEY, "labor"),
      ...(byHours
        ? { quantity: hours, hours: true, unitPrice: rates[0] ?? 0 }
        : !q.lines && !q.projectLabor
          ? { quantity: q.quantity, hours: false, unitPrice: q.labor }
          : { quantity: 1, hours: false, unitPrice: amount }),
      amount,
      unitCost: null,
      calculated: false,
    },
  ];
}

/** The lines' prices as the quote set them; the values around them come after. */
function baseLines(
  q: QuoteBreakdown,
  o: QuoteDocumentLinesInput,
  nameOf: (key: string, kind: QuoteDocumentLine["kind"]) => string | undefined,
): Base[] {
  const named = (key: string, kind: QuoteDocumentLine["kind"]) => {
    const name = nameOf(key, kind);
    return name !== undefined ? { name } : {};
  };
  if (q.lines) {
    const partOf = (key: string) => q.production.find((p) => quotePartKey(p) === key);
    const costOf = (key: string, kind: string) => {
      const part = partOf(key);
      if (part) return quotePieceCost(part);
      // The print typed in by hand on a quote that keeps no parts: the whole cost is its own.
      return kind === "production" ? q.unitCost : null;
    };
    const lines: Base[] = q.lines.map((l) => ({
      kind: l.kind,
      target: l.kind === "manual" ? (l.target ?? "production") : "production",
      key: l.key,
      ...named(l.key, l.kind),
      quantity: l.quantity,
      hours: false,
      unitPrice: l.unitPrice,
      amount: l.unitPrice * l.quantity,
      unitCost: l.kind === "manual" ? null : costOf(l.key, l.kind),
      // The part's own per-copy margin (6.6.0 Step 25), when it was priced with quantities.
      ownMargin: l.kind === "manual" ? undefined : partOf(l.key)?.failureMargin,
      // An overridden line is a flat total, not multiplied by the prints.
      calculated:
        l.kind !== "manual" && !o.priced?.includes(l.key) && !(l.quantity === 1 && q.quantity > 1),
    }));
    return [...lines, ...laborLine(q, o, named)];
  }
  const perPrint = q.unitPrice - q.labor;
  // A part with `unitPrice` is a line at that price, the prints times its own quantity (6.6.0
  // Step 25); the others keep the split below. The print typed in by hand alone, with the quote's
  // one project, keeps the project's kind, key and details, as today.
  const alone = q.production.length === 1 && o.projects.length === 1 && o.projects[0];
  const first = q.production[0];
  const typedAlone = !!alone && !!first && quotePartKind(first) === "production";
  const parts: {
    kind: QuoteDocumentLine["kind"];
    key: string;
    unitCost: number;
    quantity: number;
    ownPrice: number | null;
    ownMargin: number | undefined;
  }[] = q.production.length
    ? q.production.map((p) => ({
        kind: typedAlone ? "project" : quotePartKind(p),
        key: typedAlone && alone ? alone.id : quotePartKey(p),
        unitCost: quotePieceCost(p),
        quantity: p.unitPrice == null ? q.quantity : q.quantity * (p.quantity ?? 1),
        ownPrice: p.unitPrice ?? null,
        ownMargin: p.failureMargin,
      }))
    : o.projects.length === 1 && o.projects[0]
      ? // Typed in by hand, or saved before Step 20: one line, named after the project.
        [
          {
            kind: "project",
            key: o.projects[0].id,
            unitCost: q.unitCost,
            quantity: q.quantity,
            ownPrice: null,
            ownMargin: undefined,
          },
        ]
      : // No project, no files and no print typed in: no production line to show (6.5.0 Step 9).
        q.unitCost > 0 || perPrint > 0
        ? [
            {
              kind: "production",
              key: QUOTE_PRODUCTION_LINE_KEY,
              unitCost: q.unitCost,
              quantity: q.quantity,
              ownPrice: null,
              ownMargin: undefined,
            },
          ]
        : [];
  // The split of the production price over the parts without their own price, by cost; the last
  // takes the rest.
  const split = parts.filter((p) => p.ownPrice == null);
  const costs = split.reduce((n, p) => n + p.unitCost, 0);
  const shares = new Map<(typeof parts)[number], number>();
  let left = perPrint;
  for (const [i, p] of split.entries()) {
    const share =
      i === split.length - 1 ? left : costs > 0 ? Math.floor((perPrint * p.unitCost) / costs) : 0;
    shares.set(p, share);
    left -= share;
  }
  const lines: Base[] = parts.map((p): Base => {
    const unitPrice = p.ownPrice ?? shares.get(p) ?? 0;
    return {
      kind: p.kind,
      target: "production",
      key: p.key,
      ...named(p.key, p.kind),
      quantity: p.quantity,
      hours: false,
      unitPrice,
      amount: unitPrice * p.quantity,
      unitCost: p.unitCost,
      ownMargin: p.ownMargin,
      calculated: true,
    };
  });
  return [...lines, ...laborLine(q, o, named)];
}

export interface QuoteDocumentLinesInput {
  /** The quote's projects, live, for the names of a quote saved before their snapshot. */
  projects: { id: string; name: string }[];
  /** The labour per print: its hours and rate. */
  labor?: { hours: number; ratePerHour: number };
  /** The labor for the whole quote, once (6.6.0 Step 20); absent: none. */
  projectLabor?: { hours: number; ratePerHour: number };
  /** The lines' names the quote typed over its defaults (overrides), by line key. */
  names?: Record<string, string>;
  /** The line keys whose price the quote typed over the calculated one (overrides). */
  priced?: string[];
  /**
   * The uploaded files' names by line key (`upload:<id>`, 6.6.0 Step 25); absent: each uploads
   * line keeps its default name.
   */
  uploads?: { key: string; name: string }[];
  /** The whole print's cost by part, which every quote keeps: the parts of a single line. */
  cost?: Pick<CostBreakdown, "material" | "energy" | "wear" | "maintenance" | "total">;
  clientReference?: string | null;
}

/**
 * The document's lines (6.4.0 Step 22), with every value they hold (6.5.0 Step 6). One production
 * line per project, in the quote's order, then one for the uploaded files, each at its share of the
 * production price per print (production cost, the whole failure margin and the markup) by its
 * production cost. Then labor: the labour per print and the project's added together in one line,
 * hours × rate when both kinds share a rate, else a flat total.
 *
 * Shares are rounded down and the last production line takes the rest, so the production lines add
 * up to the production price exactly and none goes below zero. The labor amount is the quote's own,
 * so any rounding of hours × rate lands on it. All lines together: `unitPrice` × `quantity`,
 * plus the project labor.
 *
 * With overrides (`q.lines`), the lines are the quote's own: each at its final price — an overridden
 * or manual line flat, the prints not multiplying it — named by `o.names` over the project's name,
 * and labor at the quote's labour total, named by `o.names` too when the labour line has one.
 *
 * With a part printed several times per print (6.6.0 Step 25), each calculated line is at its
 * part's own per-copy price and carries that part's margin and markup; an uploaded file with its
 * own line is named from `o.uploads`.
 *
 * The values around the price (`splitByWeight`, so each adds up exactly):
 * - a calculated line's price above its cost is its failure margin and markup: the quote's margin
 *   split over those lines by that amount, the markup the rest. An overridden or manual line has
 *   neither. (A quote priced before 6.5.0 Step 12b had margin on labour too; it rides on the
 *   production lines, as it did in the price.)
 * - each target's discount is split over its lines by amount, its tax over its lines by what is
 *   left after the discount. A manual line is in the target of its kind.
 * - the figures (project, cost parts, plates, grams, length, print time, materials) are the quote's
 *   `details`, per print; a quote saved without them takes the cost parts of its one line from `o.cost`.
 */
export function quoteDocumentLines(
  q: QuoteBreakdown,
  o: QuoteDocumentLinesInput,
): QuoteDocumentLine[] {
  const details = q.details ?? {};
  // The print typed in by hand is the quote's only part (6.6.0 Step 25): on its one project's line,
  // its figures and its typed name are still under `production`.
  const [only] = q.production;
  const typedOnly = q.production.length === 1 && !!only && quotePartKind(only) === "production";
  // A typed-in print keeps its figures as `production` even when named after its one project.
  const detailOf = (key: string) =>
    typedOnly
      ? { ...details[QUOTE_PRODUCTION_LINE_KEY], ...details[key] }
      : (details[key] ?? (q.production.length ? undefined : details[QUOTE_PRODUCTION_LINE_KEY]));
  const nameOf = (key: string, kind: QuoteDocumentLine["kind"]) => {
    const typed =
      (typedOnly && kind === "project" ? o.names?.[QUOTE_PRODUCTION_LINE_KEY] : undefined) ??
      o.names?.[key];
    if (typed != null) return typed;
    // A typed name wins over the project's; the uploads and labour lines keep theirs unless typed.
    if (kind === "project")
      return detailOf(key)?.project?.name ?? o.projects.find((p) => p.id === key)?.name ?? "";
    // The print typed in by hand: the quote's one project's name when no part is that project's.
    if (kind === "production") {
      const project = o.projects.length === 1 ? o.projects[0] : undefined;
      return project && !q.production.some((p) => p.projectId === project.id)
        ? project.name
        : undefined;
    }
    // An uploaded file of its own (6.6.0 Step 25): the name the quote holds for it.
    if (kind === "uploads") return o.uploads?.find((u) => u.key === key)?.name;
    return undefined;
  };
  const base = baseLines(q, o, nameOf);

  // The failure margin and markup of the calculated lines: a line whose part carries its own
  // per-copy margin (6.6.0 Step 25) keeps it, the markup the rest; the others share the quote's
  // margin by weight, as today.
  const calc = base.filter((l) => l.calculated && l.unitCost != null);
  const ownLines = calc.filter((l) => l.ownMargin != null);
  const rest = calc.filter((l) => l.ownMargin == null);
  const surplus = rest.map((l) => Math.max(0, l.unitPrice - (l.unitCost ?? 0)));
  const room = surplus.reduce((n, s) => n + s, 0);
  const margins = splitByWeight(Math.min(q.failureMargin, room), surplus);
  const shares = new Map<Base, { failureMargin: number; markup: number }>();
  for (const l of ownLines) {
    const margin = l.ownMargin ?? 0;
    shares.set(l, { failureMargin: margin, markup: l.unitPrice - (l.unitCost ?? 0) - margin });
  }
  for (const [i, l] of rest.entries()) {
    const margin = margins[i] ?? 0;
    shares.set(l, { failureMargin: margin, markup: (surplus[i] ?? 0) - margin });
  }

  // Each target's discount and tax, split over its lines.
  const discountOf = new Map<Base, QuoteDocumentLine["discount"]>();
  const taxOf = new Map<Base, QuoteDocumentLine["tax"]>();
  for (const target of QUOTE_TAX_TARGETS) {
    const lines = base.filter((l) => l.target === target);
    if (!lines.length) continue;
    const d = q.discounts?.find((x) => x.target === target);
    const off = d
      ? splitByWeight(
          d.amount,
          lines.map((l) => l.amount),
        )
      : lines.map(() => 0);
    if (d)
      lines.forEach((l, i) => {
        discountOf.set(l, {
          amount: off[i] ?? 0,
          percent: d.type === "percent" ? d.value : null,
        });
      });
    const t = q.tax?.lines.find((x) => x.target === target);
    if (t) {
      const amounts = splitByWeight(
        t.amount,
        lines.map((l, i) => l.amount - (off[i] ?? 0)),
      );
      lines.forEach((l, i) => {
        taxOf.set(l, {
          name: t.name,
          percent: t.percent,
          included: t.included,
          amount: amounts[i] ?? 0,
        });
      });
    }
  }

  // The whole print's cost parts fit a quote with one production line (one part, or typed in).
  const production = base.filter((l) => l.kind !== "labor" && l.kind !== "manual");
  const single = production.length === 1 ? production[0] : undefined;

  return base.map((l): QuoteDocumentLine => {
    const { unitCost, ownMargin: _m, calculated: _, ...line } = l;
    const d = l.kind === "labor" || l.kind === "manual" ? undefined : detailOf(l.key);
    const p = l.kind === "project" ? d?.project : undefined;
    const parts =
      d?.cost ??
      (l === single && o.cost && o.cost.total === unitCost
        ? {
            material: o.cost.material,
            energy: o.cost.energy,
            wear: o.cost.wear,
            maintenance: o.cost.maintenance,
          }
        : null);
    const share = shares.get(l);
    return {
      ...line,
      discount: discountOf.get(l) ?? null,
      tax: taxOf.get(l) ?? null,
      project: p
        ? { name: p.name, number: p.number, description: p.description, tags: p.tags }
        : null,
      clientReference: o.clientReference ?? null,
      plates: d?.plates ?? null,
      materials: d?.materials ?? null,
      grams: d?.grams ?? null,
      meters: d?.meters ?? null,
      printTimeSeconds: d?.printTimeSeconds ?? null,
      cost: unitCost == null ? null : { total: unitCost, parts },
      failureMargin: share?.failureMargin ?? null,
      markup: share?.markup ?? null,
    };
  });
}

/** The words a line's description falls back to: the type's, in the document's language. */
export interface QuoteLineWords {
  production: string;
  uploadedFiles: string;
  labor: string;
  /** A line added by hand as Other, in the `kind` column (6.5.0 Step 12b). */
  other: string;
}

/**
 * A line's value for each column the quote's lines table offers (`DOCUMENT_TYPES.quote`), raw:
 * the renderer formats them. Null: the line has no such value, and the cell stays empty.
 */
export function quoteLineValues(
  l: QuoteDocumentLine,
  words: QuoteLineWords,
): Record<QuoteLineColumnKey, DocumentValue | null> {
  const text = (v: string | null | undefined): DocumentValue | null =>
    v ? { kind: "text", value: v } : null;
  const money = (v: number | null | undefined): DocumentValue | null =>
    v == null ? null : { kind: "money", value: v };
  const percent = (v: number | null | undefined): DocumentValue | null =>
    v == null ? null : { kind: "percent", value: v };
  const list = (v: string[] | null | undefined): DocumentValue | null =>
    v?.length ? { kind: "list", value: v } : null;
  const description =
    l.kind === "labor"
      ? // An override names the labour line; without one it stays "Labor".
        (l.name ?? words.labor)
      : l.kind === "uploads"
        ? // An override names the uploads line; without one it stays "Uploaded files".
          (l.name ?? words.uploadedFiles)
        : l.kind === "production"
          ? // A typed name names the print by hand; without one it stays the type's word.
            (l.name ?? words.production)
          : (l.name ?? "");
  const materials = l.materials ?? [];
  const colors = materials
    .filter((m) => m.colorName || m.colorHex)
    .map((m) => ({ name: m.colorName, hex: m.colorHex }));
  const unique = <T>(xs: T[], key: (x: T) => string) =>
    xs.filter((x, i) => xs.findIndex((y) => key(y) === key(x)) === i);
  const kindWord = { production: words.production, labour: words.labor, other: words.other };
  return {
    description: { kind: "text", value: description },
    kind: { kind: "text", value: kindWord[l.target] },
    quantity: { kind: "number", value: l.quantity, ...(l.hours && { hours: true }) },
    unitPrice: money(l.unitPrice),
    tax: l.tax
      ? { kind: "percent", value: l.tax.percent, ...(l.tax.included && { included: true }) }
      : null,
    amount: money(l.amount),
    taxName: text(l.tax?.name),
    taxRate: percent(l.tax?.percent),
    taxAmount: money(l.tax?.amount),
    discount: money(l.discount?.amount),
    discountPercent: percent(l.discount?.percent),
    projectName: text(l.project?.name),
    // As the app writes it: "001".
    projectNumber:
      l.project?.number == null
        ? null
        : { kind: "text", value: String(l.project.number).padStart(3, "0") },
    projectDescription: text(l.project?.description),
    projectTags: list(l.project?.tags),
    clientReference: text(l.clientReference),
    plates: l.plates == null ? null : { kind: "number", value: l.plates },
    materials: list(unique(materials.map((m) => m.material).filter(Boolean), (m) => m)),
    colors: colors.length
      ? { kind: "colors", value: unique(colors, (c) => `${c.name}|${c.hex}`) }
      : null,
    grams: l.grams == null ? null : { kind: "weight", value: l.grams },
    length: l.meters == null ? null : { kind: "length", value: l.meters },
    printTime: l.printTimeSeconds == null ? null : { kind: "duration", value: l.printTimeSeconds },
    productionCost: money(l.cost?.total),
    materialCost: money(l.cost?.parts?.material),
    energyCost: money(l.cost?.parts?.energy),
    wearCost: money(l.cost?.parts?.wear),
    maintenanceCost: money(l.cost?.parts?.maintenance),
    failureMargin: money(l.failureMargin),
    markup: money(l.markup),
  };
}

/** The totals under the lines: subtotal and discounts when there are any, net and taxes likewise. */
export function quoteDocumentTotals(q: QuoteBreakdown): QuoteDocumentTotals {
  const discounts = q.discounts ?? [];
  // The lines' own sum when overrides are in play, else the price per print times the prints plus
  // the project labor.
  const subtotal = q.lines
    ? q.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0) + laborTotalOf(q)
    : q.unitPrice * q.quantity + (q.projectLabor ?? 0);
  return {
    ...(discounts.length && { subtotal }),
    discounts,
    ...(q.tax && { net: q.tax.net }),
    taxes: q.tax ? taxByRate(q.tax.lines) : [],
    total: q.total,
  };
}
