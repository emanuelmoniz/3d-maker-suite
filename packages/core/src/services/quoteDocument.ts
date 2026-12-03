import type { QuoteBreakdown, QuoteDiscountLine } from "../schemas/cost.ts";
import type { QuoteTarget } from "../schemas/discounts.ts";
import { taxByRate } from "./cost.ts";

/** One line of the quote document. Money in minor units. */
export interface QuoteDocumentLine {
  /** A project (named), the uploaded files, a print typed in by hand, or labor. */
  kind: "project" | "uploads" | "production" | "labor";
  name?: string;
  /** Prints; hours for labor when they are known. */
  quantity: number;
  /** The labor line's quantity is hours. */
  hours: boolean;
  unitPrice: number;
  amount: number;
  tax: { percent: number; included: boolean } | null;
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

const taxOfTarget = (q: QuoteBreakdown, target: QuoteTarget) => {
  const t = q.tax?.lines.find((l) => l.target === target);
  return t ? { percent: t.percent, included: t.included } : null;
};

/**
 * The document's lines (6.4.0 Step 22): one production line per project, in the quote's order, then
 * one for the uploaded files, each at its share of the production price per print (production cost,
 * the whole failure margin and the markup) by its production cost. Then labor, hours × rate.
 *
 * Shares are rounded down and the last production line takes the rest, so the production lines add
 * up to the production price exactly and none goes below zero. The labor amount is the quote's own,
 * so any rounding of hours × rate lands on it. All lines together: `unitPrice` × `quantity`.
 */
export function quoteDocumentLines(
  q: QuoteBreakdown,
  o: {
    projects: { id: string; name: string }[];
    labor?: { hours: number; ratePerHour: number };
  },
): QuoteDocumentLine[] {
  const perPrint = q.unitPrice - q.labor;
  const productionTax = taxOfTarget(q, "production");
  const nameOf = (id: string) => o.projects.find((p) => p.id === id)?.name;
  // Typed in by hand, or saved before Step 20: one line, named after the project when there is one.
  const parts: { kind: QuoteDocumentLine["kind"]; name?: string; unitCost: number }[] = q.production
    .length
    ? q.production.map((p) =>
        p.projectId
          ? { kind: "project", name: nameOf(p.projectId) ?? "", unitCost: p.unitCost }
          : { kind: "uploads", unitCost: p.unitCost },
      )
    : o.projects.length === 1
      ? [{ kind: "project", name: o.projects[0]?.name, unitCost: q.unitCost }]
      : [{ kind: "production", unitCost: q.unitCost }];
  const costs = parts.reduce((n, p) => n + p.unitCost, 0);
  let left = perPrint;
  const lines = parts.map((p, i): QuoteDocumentLine => {
    const last = i === parts.length - 1;
    const unitPrice = last ? left : costs > 0 ? Math.floor((perPrint * p.unitCost) / costs) : 0;
    left -= unitPrice;
    return {
      kind: p.kind,
      ...(p.name !== undefined && { name: p.name }),
      quantity: q.quantity,
      hours: false,
      unitPrice,
      amount: unitPrice * q.quantity,
      tax: productionTax,
    };
  });
  if (q.labor > 0) {
    // Hours × rate when they still give the quote's labor (an older form may not hold them).
    const l = o.labor;
    const byHours = !!l && l.hours > 0 && Math.round(l.hours * l.ratePerHour) === q.labor;
    lines.push({
      kind: "labor",
      quantity: byHours ? l.hours * q.quantity : q.quantity,
      hours: byHours,
      unitPrice: byHours ? l.ratePerHour : q.labor,
      amount: q.labor * q.quantity,
      tax: taxOfTarget(q, "labour"),
    });
  }
  return lines;
}

/** The totals under the lines: subtotal and discounts when there are any, net and taxes likewise. */
export function quoteDocumentTotals(q: QuoteBreakdown): QuoteDocumentTotals {
  const discounts = q.discounts ?? [];
  return {
    ...(discounts.length && { subtotal: q.unitPrice * q.quantity }),
    discounts,
    ...(q.tax && { net: q.tax.net }),
    taxes: q.tax ? taxByRate(q.tax.lines) : [],
    total: q.total,
  };
}
