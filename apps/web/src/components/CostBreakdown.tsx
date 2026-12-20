import {
  type CostBreakdown as Cost,
  laborTotalOf,
  type PlateCostItem,
  type QuoteBreakdown,
  type QuoteBreakdownLine,
  taxByRate,
} from "@3d-maker-suite/core";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type SlicedEstimate, useMoney } from "../lib/cost.ts";
import { spoolName } from "../lib/filament.ts";
import { formatList, formatPercent, formatWeight } from "../lib/format.ts";
import { printerName } from "../lib/printers.ts";
import { DISCOUNT_LABELS } from "./DiscountFields.tsx";
import { HintIcon } from "./HintIcon.tsx";
import { PLATE_COST_LEFT_OUT } from "./PlateCostFields.tsx";

type Row = { label: string; value: number; strong?: boolean; rule?: boolean };

/** Label / value rows; `strong` rows are bold, with a rule above unless `rule` is false. */
function Rows({ rows, format }: { rows: Row[]; format?: (value: number) => string }) {
  const money = useMoney();
  const show = format ?? money;
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">
      {rows.map((r, i) => (
        <div
          // Two parts can share a label ("Other project").
          key={`${i}:${r.label}`}
          className={`col-span-2 grid grid-cols-subgrid ${r.strong ? "font-semibold" : ""} ${r.strong && r.rule !== false ? "border-t border-border pt-1" : ""}`}
        >
          <dt className={r.strong ? undefined : "text-muted"}>{r.label}</dt>
          <dd className="text-right tabular-nums">{show(r.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Material usage": grams per spool, then the total per material. Nothing when there is none. */
export function MaterialUsage({
  estimate,
}: {
  estimate: Pick<SlicedEstimate, "spools" | "materials">;
}) {
  const { t } = useTranslation();
  const { spools, materials } = estimate;
  if (!spools.length && !materials.length) return null;
  return (
    <section className="grid gap-2">
      <h4 className="font-medium">{t("costs:usage.title")}</h4>
      <Rows
        format={formatWeight}
        rows={[
          ...spools.map((s) => ({
            label: spoolName(t, s.spool),
            value: s.grams,
          })),
          ...materials.map((m, i) => ({
            label: t("costs:project.materialTotal", { material: m.material }),
            value: m.grams,
            strong: true,
            // One rule under the spools; none without spools or between materials.
            rule: i === 0 && spools.length > 0,
          })),
        ]}
      />
    </section>
  );
}

/** Which printer(s) the estimate was made on; `used` holds one id per sliced plate. */
export function PrinterHint({
  printers,
  used,
}: {
  printers: { id: string; number: number; name: string }[];
  used: (string | undefined)[];
}) {
  const { t } = useTranslation();
  const ids = new Set(used.filter((id): id is string => Boolean(id)));
  const printer = ids.size === 1 ? printers.find((p) => ids.has(p.id)) : undefined;
  return (
    <p className="text-muted">
      {printer
        ? t("costs:project.onePrintHint", { printer: printerName(t, printer) })
        : ids.size > 1
          ? t("costs:project.onePrintHintPrinters")
          : t("costs:project.onePrintHintNoPrinter")}
    </p>
  );
}

/**
 * "Aggregated cost": the cost lines of one print, with how the material is priced, and what some
 * plates' production cost options left out (6.4.0 Step 23d).
 */
export function ProductionCost({
  cost,
  leftOut = [],
  typed,
}: {
  cost: Cost;
  leftOut?: PlateCostItem[];
  /** A print typed in by hand: what it leaves out, not what some plates do. */
  typed?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <section className="grid gap-2">
      <h4 className="font-medium">
        {t("costs:aggregated.title")} <HintIcon text={t("costs:aggregated.hint")} />
      </h4>
      <CostBreakdown cost={cost} />
      {leftOut.length > 0 && (
        <p className="text-muted">
          {t(typed ? "costs:aggregated.leftOutTyped" : "costs:aggregated.leftOut", {
            items: formatList(leftOut.map((item) => t(PLATE_COST_LEFT_OUT[item]))),
          })}
        </p>
      )}
    </section>
  );
}

/**
 * "Cost per project and file": one print's production cost by part; a part printed several times
 * per print says so in its label (Step 25b).
 */
export function ProductionParts({
  parts,
}: {
  parts: { label: string; value: number; count?: number }[];
}) {
  const { t } = useTranslation();
  return (
    <section className="grid gap-2">
      <h4 className="font-medium">{t("costs:project.perProject")}</h4>
      <Rows
        rows={parts.map((p) => ({
          label:
            (p.count ?? 1) > 1
              ? t("costs:project.partTimes", { name: p.label, count: p.count })
              : p.label,
          value: p.value,
        }))}
      />
    </section>
  );
}

/** Material, energy and (when on) wear and maintenance, then the total. */
export function CostBreakdown({ cost }: { cost: Cost }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2">
      <Rows
        rows={[
          { label: t("costs:lines.material"), value: cost.material },
          { label: t("costs:lines.energy"), value: cost.energy },
          ...(cost.wear ? [{ label: t("costs:lines.wear"), value: cost.wear }] : []),
          ...(cost.maintenance
            ? [{ label: t("costs:lines.maintenance"), value: cost.maintenance }]
            : []),
          { label: t("costs:lines.total"), value: cost.total, strong: true },
        ]}
      />
      {cost.unpricedGrams > 0 && (
        <p className="flex items-start gap-1.5 text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("costs:unpriced", { weight: formatWeight(cost.unpricedGrams) })}
        </p>
      )}
      {!!cost.unknownSlots && (
        <p className="flex items-start gap-1.5 text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("costs:unknownGrams", { count: cost.unknownSlots })}
        </p>
      )}
    </div>
  );
}

export function QuoteBreakdownView({
  quote,
  lineName,
  laborName,
  laborRemoved,
}: {
  quote: QuoteBreakdown;
  /**
   * A line's display name (its override, the project's name, a manual line's own); undefined: the
   * label by the line's kind. Only used with the quote's own lines (price overrides).
   */
  lineName?: (line: QuoteBreakdownLine) => string | undefined;
  /** The labour line's typed name; undefined: "Labor". */
  laborName?: string;
  /** The labour line was removed from the quote: no **Labor** row (Step 26d). */
  laborRemoved?: boolean;
}) {
  const { t } = useTranslation();
  const { tax, discounts, quantity, lines } = quote;
  // With overrides: the lines' own amounts and the labour total; else the price per print × prints.
  // `laborTotalOf` adds the project labor, which `laborTotal` (a typed override) already holds.
  const laborTotal = laborTotalOf(quote);
  // Labor for the whole quote, once: its own row without lines, and in `laborTotal` with them.
  const projectLabor = quote.projectLabor ?? 0;
  const price = lines
    ? lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0) + laborTotal
    : quote.unitPrice * quantity + projectLabor;
  const total = {
    label: t("costs:quote.total", { count: quantity }),
    value: quote.total,
    strong: true,
  };
  // With discounts: the price before them, then one row each (6.4.0 Step 21b).
  const discountRows = discounts
    ? [
        { label: t("costs:quote.beforeDiscount", { count: quantity }), value: price },
        ...discounts.map((d) => {
          const label = t(DISCOUNT_LABELS[d.target]);
          return {
            label:
              d.type === "percent"
                ? t("costs:quote.discountPercent", { label, percent: formatPercent(d.value) })
                : label,
            // Not `-amount`: a discount of nothing would read "-0.00".
            value: 0 - d.amount,
          };
        }),
      ]
    : [];
  // With taxes: the net, one row per rate, then what the client pays.
  const taxRows = tax
    ? [
        { label: t("costs:quote.net"), value: tax.net, strong: true },
        ...taxByRate(tax.lines).map((r) => ({
          label: t("costs:quote.taxLine", { name: r.name, percent: formatPercent(r.percent) }),
          value: r.amount,
        })),
        { label: t("costs:quote.totalWithTax"), value: quote.total, strong: true },
      ]
    : [];
  return (
    <Rows
      rows={
        lines
          ? // The quote's own lines (overrides): one row each, then labour, then discounts and taxes.
            // The lines are the price themselves, so the total always ends the list.
            [
              ...lines.map((l) => ({
                label: lineName?.(l) ?? (l.kind === "production" ? t("costs:form.byHand") : ""),
                value: l.unitPrice * l.quantity,
              })),
              // With the labour line removed there is no labour row (Step 26d).
              ...(laborRemoved
                ? []
                : [{ label: laborName ?? t("costs:quote.labor"), value: laborTotal }]),
              ...discountRows,
              ...(tax ? taxRows : [total]),
            ]
          : [
              { label: t("costs:quote.unitCost"), value: quote.unitCost },
              { label: laborName ?? t("costs:quote.labor"), value: quote.labor },
              { label: t("costs:quote.failureMargin"), value: quote.failureMargin },
              { label: t("costs:quote.markup"), value: quote.markup },
              {
                label: t("costs:quote.unitPrice"),
                value: quote.unitPrice,
                strong: quantity === 1 && !projectLabor && !tax && !discounts,
              },
              // The project labor is not part of the price per print: it is a row of its own.
              ...(projectLabor
                ? [{ label: t("costs:quote.projectLabor"), value: projectLabor }]
                : []),
              ...(discounts
                ? [...discountRows, ...(tax ? [] : [total])]
                : // The total also shows with project labor on one print: the price is more.
                  quantity > 1 || projectLabor
                  ? [
                      tax
                        ? { label: t("costs:quote.price", { count: quantity }), value: price }
                        : total,
                    ]
                  : []),
              ...taxRows,
            ]
      }
    />
  );
}
