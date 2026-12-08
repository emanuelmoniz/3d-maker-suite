import {
  QUOTE_LABOR_LINE_KEY,
  QUOTE_UPLOADS_LINE_KEY,
  type QuoteBreakdown,
  type QuoteDiscountLine,
} from "../schemas/cost.ts";
import type { QuoteTarget } from "../schemas/discounts.ts";
import { taxByRate } from "./cost.ts";

/** One line of the quote document. Money in minor units. */
export interface QuoteDocumentLine {
  /** A project (named), the uploaded files, a print typed in by hand, a line added by hand, or labor. */
  kind: "project" | "uploads" | "production" | "manual" | "labor";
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
 *
 * With overrides (`q.lines`), the lines are the quote's own: each at its final price — an overridden
 * or manual line flat, the prints not multiplying it — named by `o.names` over the project's name,
 * and labor at the quote's labour total, named by `o.names` too when the labour line has one.
 */
export function quoteDocumentLines(
  q: QuoteBreakdown,
  o: {
    projects: { id: string; name: string }[];
    labor?: { hours: number; ratePerHour: number };
    /** The lines' names the quote typed over its defaults (overrides), by line key. */
    names?: Record<string, string>;
  },
): QuoteDocumentLine[] {
  const productionTax = taxOfTarget(q, "production");
  if (q.lines) {
    const laborTotal = q.laborTotal ?? q.labor * q.quantity;
    const lines: QuoteDocumentLine[] = q.lines.map((l) => ({
      kind: l.kind,
      ...(o.names?.[l.key] != null && { name: o.names[l.key] }),
      quantity: l.quantity,
      hours: false,
      unitPrice: l.unitPrice,
      amount: l.unitPrice * l.quantity,
      tax: productionTax,
    }));
    if (laborTotal > 0) {
      // Hours × rate when they still give the quote's labor; an overridden one is a flat total.
      const l = o.labor;
      const byHours = !!l && l.hours > 0 && Math.round(l.hours * l.ratePerHour) === q.labor;
      lines.push({
        kind: "labor",
        ...(o.names?.[QUOTE_LABOR_LINE_KEY] != null && { name: o.names[QUOTE_LABOR_LINE_KEY] }),
        quantity: byHours ? l.hours * q.quantity : 1,
        hours: byHours,
        unitPrice: byHours ? l.ratePerHour : laborTotal,
        amount: laborTotal,
        tax: taxOfTarget(q, "labour"),
      });
    }
    return lines;
  }
  const perPrint = q.unitPrice - q.labor;
  // A typed name wins over the project's; the uploads line keeps its name unless one is typed.
  const nameOf = (id: string) => o.names?.[id] ?? o.projects.find((p) => p.id === id)?.name;
  // Typed in by hand, or saved before Step 20: one line, named after the project when there is one.
  const parts: { kind: QuoteDocumentLine["kind"]; name?: string; unitCost: number }[] = q.production
    .length
    ? q.production.map((p) =>
        p.projectId
          ? { kind: "project", name: nameOf(p.projectId) ?? "", unitCost: p.unitCost }
          : {
              kind: "uploads",
              ...(o.names?.[QUOTE_UPLOADS_LINE_KEY] != null && {
                name: o.names[QUOTE_UPLOADS_LINE_KEY],
              }),
              unitCost: p.unitCost,
            },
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
      // A name-only override still names the labour line (the quote keeps no lines then).
      ...(o.names?.[QUOTE_LABOR_LINE_KEY] != null && { name: o.names[QUOTE_LABOR_LINE_KEY] }),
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
  // The lines' own sum when overrides are in play, else the price per print times the prints.
  const subtotal = q.lines
    ? q.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0) +
      (q.laborTotal ?? q.labor * q.quantity)
    : q.unitPrice * q.quantity;
  return {
    ...(discounts.length && { subtotal }),
    discounts,
    ...(q.tax && { net: q.tax.net }),
    taxes: q.tax ? taxByRate(q.tax.lines) : [],
    total: q.total,
  };
}
