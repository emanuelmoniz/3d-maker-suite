import {
  QUOTE_LABOR_LINE_KEY,
  QUOTE_TAX_TARGETS,
  type QuoteBreakdownLine,
  type QuoteManualLine,
  type QuoteOverrides,
  type QuoteTaxTarget,
  toMinor,
} from "@3d-maker-suite/core";
import { Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { DecimalInput } from "../../components/DecimalInput.tsx";
import { inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";

/** An added line's kinds (6.5.0 Step 12b). */
const KIND_LABELS = {
  production: "costs:overrides.kinds.production",
  labour: "costs:overrides.kinds.labour",
  other: "costs:overrides.kinds.other",
} as const satisfies Record<QuoteTaxTarget, string>;

/** A row of the Quote lines block: a calculated part or an added line (Step 12b). */
export type LineRow = { key: string; kind: QuoteBreakdownLine["kind"]; name: string };

/**
 * A row: name, type, price, buttons. On a phone the name takes the first line and the type, price
 * and buttons the second (Step 26d).
 */
const lineGrid =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]";
/** The header row, from sm up: Name, Type, Price; the fields keep their aria-labels. */
const headerGrid =
  "hidden sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 text-sm text-muted";

/** A removed row's struck-through, muted text (Step 26d). */
const removedText = "text-muted line-through";

/**
 * The **Quote lines** block of the quote form (Step 26d): the calculated lines — the projects, the
 * files, the print typed in by hand — then labour, then the lines added by hand. A calculated line
 * can be removed: its key goes in `overrides.removed`, the row stays struck through and costs
 * nothing until **Restore** takes the key back out.
 */
export function QuoteLines({
  rows,
  overrides,
  calcOf,
  laborCalc,
  onChange,
}: {
  /** The calculated rows, in the quote's order; the added ones follow, as today. */
  rows: LineRow[];
  overrides: QuoteOverrides | undefined;
  /** A line's calculated amount in minor units, with no `removed` (Step 26d). */
  calcOf: (key: string) => number;
  /** The labour line's calculated total in minor units. */
  laborCalc: number;
  /** The overrides after an edit; the form stores them. */
  onChange: (next: QuoteOverrides) => void;
}) {
  const { t } = useTranslation();
  // A name left empty keeps the default; a price left empty is 0, the calculated one via the reset.
  const setName = (key: string, fallback: string, text: string) => {
    const names = { ...overrides?.names };
    if (!text || text === fallback) delete names[key];
    else names[key] = text;
    onChange({ ...overrides, names });
  };
  const setPrice = (key: string, calc: number, n: number | null) => {
    const prices = { ...overrides?.prices };
    const v = n ?? 0;
    if (toMinor(v) === calc) delete prices[key];
    else prices[key] = v;
    onChange({ ...overrides, prices });
  };
  const setLabor = (n: number | null) => {
    const v = n ?? 0;
    onChange({ ...overrides, labor: toMinor(v) === laborCalc ? null : v });
  };
  const resetRow = (key: string) => {
    const names = { ...overrides?.names };
    const prices = { ...overrides?.prices };
    delete names[key];
    delete prices[key];
    onChange({ ...overrides, names, prices });
  };
  // The labour line's name works like a line's: typed over "Labor", reset with its total.
  const laborName = overrides?.names?.[QUOTE_LABOR_LINE_KEY];
  const laborDefault = t("costs:quote.labor");
  const resetLabor = () => {
    const names = { ...overrides?.names };
    delete names[QUOTE_LABOR_LINE_KEY];
    onChange({ ...overrides, names, labor: null });
  };
  const addLine = () =>
    onChange({
      ...overrides,
      // A new line is Production, priced as added lines were before 6.5.0 Step 12b.
      manual: [
        ...(overrides?.manual ?? []),
        { id: crypto.randomUUID(), name: "", price: 0, kind: "production" },
      ],
    });
  const setLine = (id: string, patch: Partial<QuoteManualLine>) =>
    onChange({
      ...overrides,
      manual: (overrides?.manual ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  const removeLine = (id: string) =>
    onChange({
      ...overrides,
      manual: (overrides?.manual ?? []).filter((m) => m.id !== id),
    });
  /** A calculated line off the quote, and back on (Step 26d): its key in `removed`. */
  const setRemoved = (key: string, off: boolean) => {
    const next = off
      ? [...new Set([...(overrides?.removed ?? []), key])]
      : (overrides?.removed ?? []).filter((k) => k !== key);
    onChange({ ...overrides, removed: next });
  };
  const rowOverridden = (key: string) =>
    overrides?.names?.[key] != null || overrides?.prices?.[key] != null;
  const removed = overrides?.removed ?? [];
  const laborRemoved = removed.includes(QUOTE_LABOR_LINE_KEY);
  // Every added line needs a name; the save waits for one.
  const missingNames = (overrides?.manual ?? []).some((m) => !m.name.trim());

  return (
    <fieldset className="grid gap-2 lg:col-span-2">
      <legend className="font-medium">
        {t("costs:overrides.title")} <HintIcon text={t("costs:overrides.hint")} />
      </legend>
      <div className={headerGrid} aria-hidden>
        <span>{t("costs:overrides.columns.name")}</span>
        <span>{t("costs:overrides.columns.type")}</span>
        <span>{t("costs:overrides.columns.price")}</span>
        <span />
      </div>
      {/* Line names and prices typed over the calculated ones; the PDF shows these. */}
      {rows.map((row) => {
        const line =
          row.kind === "manual" ? overrides?.manual?.find((m) => m.id === row.key) : undefined;
        const label = row.name || t("costs:overrides.newLine");
        const isRemoved = row.kind !== "manual" && removed.includes(row.key);
        return (
          <div key={row.key} className={lineGrid}>
            <input
              aria-label={t("costs:overrides.nameOf", { name: label })}
              className={`${inputClass} col-span-3 sm:col-span-1${isRemoved ? " line-through text-muted" : ""}`}
              disabled={isRemoved}
              value={
                row.kind === "manual"
                  ? (line?.name ?? "")
                  : (overrides?.names?.[row.key] ?? row.name)
              }
              onChange={(e) =>
                row.kind === "manual"
                  ? setLine(row.key, { name: e.target.value })
                  : setName(row.key, row.name, e.target.value)
              }
            />
            {row.kind === "manual" ? (
              // Its kind says the discount and tax it takes (6.5.0 Step 12b).
              <Combobox
                aria-label={t("costs:overrides.kindOf", { name: label })}
                value={line?.kind ?? "production"}
                onChange={(kind) => setLine(row.key, { kind: kind as QuoteTaxTarget })}
                options={QUOTE_TAX_TARGETS.map((k) => ({ value: k, label: t(KIND_LABELS[k]) }))}
              />
            ) : (
              <span className={isRemoved ? removedText : "text-muted"}>
                {t("costs:overrides.kinds.production")}
              </span>
            )}
            <DecimalInput
              aria-label={t("costs:overrides.priceOf", { name: label })}
              className={isRemoved ? removedText : undefined}
              disabled={isRemoved}
              value={
                row.kind === "manual"
                  ? (line?.price ?? 0)
                  : (overrides?.prices?.[row.key] ?? calcOf(row.key) / 100)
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
            ) : (
              <div className="flex items-center gap-1">
                {rowOverridden(row.key) && !isRemoved && (
                  <Button
                    variant="ghost"
                    aria-label={t("costs:overrides.reset")}
                    onClick={() => resetRow(row.key)}
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </Button>
                )}
                {isRemoved ? (
                  <Button
                    variant="ghost"
                    aria-label={t("costs:overrides.restoreLine", { name: label })}
                    onClick={() => setRemoved(row.key, false)}
                  >
                    <Undo2 className="size-4" aria-hidden />
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    aria-label={t("costs:overrides.removeLine", { name: label })}
                    onClick={() => setRemoved(row.key, true)}
                  >
                    <Trash2 className="size-4 text-bad" aria-hidden />
                  </Button>
                )}
                {isRemoved && <span className="sr-only">{t("costs:overrides.removed")}</span>}
              </div>
            )}
          </div>
        );
      })}
      <div className={lineGrid}>
        <input
          aria-label={t("costs:overrides.nameOf", { name: laborDefault })}
          className={`${inputClass} col-span-3 sm:col-span-1${laborRemoved ? " line-through text-muted" : ""}`}
          disabled={laborRemoved}
          value={laborName ?? laborDefault}
          onChange={(e) => setName(QUOTE_LABOR_LINE_KEY, laborDefault, e.target.value)}
        />
        <span className={laborRemoved ? removedText : "text-muted"}>
          {t("costs:overrides.kinds.labour")}
        </span>
        <DecimalInput
          aria-label={t("costs:overrides.labor")}
          className={laborRemoved ? removedText : undefined}
          disabled={laborRemoved}
          value={overrides?.labor ?? laborCalc / 100}
          onChange={setLabor}
        />
        <div className="flex items-center gap-1">
          {!laborRemoved && (overrides?.labor != null || laborName != null) && (
            <Button variant="ghost" aria-label={t("costs:overrides.reset")} onClick={resetLabor}>
              <RotateCcw className="size-4" aria-hidden />
            </Button>
          )}
          {laborRemoved ? (
            <Button
              variant="ghost"
              aria-label={t("costs:overrides.restoreLine", { name: laborName ?? laborDefault })}
              onClick={() => setRemoved(QUOTE_LABOR_LINE_KEY, false)}
            >
              <Undo2 className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button
              variant="ghost"
              aria-label={t("costs:overrides.removeLine", { name: laborName ?? laborDefault })}
              onClick={() => setRemoved(QUOTE_LABOR_LINE_KEY, true)}
            >
              <Trash2 className="size-4 text-bad" aria-hidden />
            </Button>
          )}
          {laborRemoved && <span className="sr-only">{t("costs:overrides.removed")}</span>}
        </div>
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
  );
}
