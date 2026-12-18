import type { Spool } from "@3d-maker-suite/core";
import { splitUsage } from "@3d-maker-suite/core";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox, type ComboOption } from "../../components/Combobox.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { spoolName } from "../../lib/filament.ts";
import { formatWeight } from "../../lib/format.ts";
import { NewSpoolDialog } from "../filament/NewSpoolDialog.tsx";

/**
 * A review row whose spool holds less than the slot used: split the print over the spools that
 * finished it, or correct the spool's weight up to what the print used. Both go through the row's
 * assign endpoint (`nextSpoolIds`, `force`, `keepInUse`), shown here as the plan they'll write.
 */
export function ShortSpoolDialog({
  grams,
  first,
  spools,
  options,
  newSpool,
  mayAddSpool,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  /** The print's name (the step's prop list; unused inside for now). */
  printName: string;
  grams: number;
  first: Spool;
  /** The page's spool list, to look picked ids up. */
  spools: Spool[];
  /** The row's spool options, without the empty one. */
  options: ComboOption[];
  /** What a new spool form starts from. */
  newSpool: { colorHex?: string; filament?: string; openedAt?: string };
  mayAddSpool: boolean;
  busy: boolean;
  error?: string;
  onSubmit: (v: { nextSpoolIds: string[]; force: boolean; keepInUse: boolean }) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"split" | "correct">("split");
  const [next, setNext] = useState<string[]>([""]);
  const [empty, setEmpty] = useState<"" | "yes" | "no">("");
  // The next-spool row a new spool is being added for.
  const [addingAt, setAddingAt] = useState<number | null>(null);

  const byId = (id: string) => spools.find((s) => s.id === id);
  const chain: Spool[] =
    mode === "split"
      ? [
          first,
          ...next
            .filter(Boolean)
            .map((id) => byId(id))
            .filter((s): s is Spool => !!s),
        ]
      : [first];
  const plan = splitUsage(grams, chain);
  // In "correct" mode the last (only) spool is the short one, so its weight is always corrected.
  const force = plan.short > 0;
  const lastPart = plan.parts.at(-1);
  const last = chain.at(-1);
  const nameOf = (s: Spool) => spoolName(t, s);
  const allPicked = next.every(Boolean);
  const covered = plan.coveredBy ? spools.find((s) => s.id === plan.coveredBy) : undefined;
  const unknown = plan.unknown ? spools.find((s) => s.id === plan.unknown) : undefined;

  return (
    <>
      <FormDialog
        open
        title={t("prints:review.short.title")}
        hint={t("prints:review.short.hint")}
        submitLabel={busy ? t("common:bulk.working") : t("prints:review.assign")}
        busy={busy}
        error={error}
        submitDisabled={
          busy ||
          (mode === "split" && next.some((v) => !v)) ||
          !!plan.coveredBy ||
          !!plan.unknown ||
          (force && !empty)
        }
        onSubmit={() =>
          onSubmit({
            nextSpoolIds: mode === "split" ? next : [],
            force,
            keepInUse: force && empty === "no",
          })
        }
        onCancel={onCancel}
      >
        <p className="text-muted">
          {t("prints:review.short.body", {
            spool: nameOf(first),
            left: formatWeight(first.remainingGrams ?? 0),
            used: formatWeight(grams),
          })}
        </p>
        <fieldset className="grid gap-2">
          <legend className="font-medium">{t("prints:review.short.what")}</legend>
          {(
            [
              ["split", t("prints:review.short.split")],
              ["correct", t("prints:review.short.correct")],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="flex items-center gap-2">
              <input
                type="radio"
                name="shortMode"
                value={v}
                checked={mode === v}
                onChange={() => setMode(v)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {mode === "split" && (
          <div className="grid gap-2">
            {next.map((value, k) => (
              <div key={k} className="flex items-end gap-2">
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <label htmlFor={`short-next-${k}`} className="font-medium">
                    {t("prints:review.short.next")}
                  </label>
                  <Combobox
                    id={`short-next-${k}`}
                    required
                    value={value}
                    onChange={(v) => setNext((n) => n.map((x, j) => (j === k ? v : x)))}
                    options={[
                      { value: "", label: "" },
                      ...options.filter(
                        (o) =>
                          o.value !== first.id && !next.some((x, j) => j !== k && x === o.value),
                      ),
                    ]}
                  />
                </div>
                {mayAddSpool && (
                  <Button onClick={() => setAddingAt(k)}>
                    <Plus className="size-4" aria-hidden />
                    {t("prints:review.addSpool")}
                  </Button>
                )}
                {k > 0 && (
                  <Button
                    variant="ghost"
                    aria-label={t("prints:review.short.remove")}
                    onClick={() => setNext((n) => n.filter((_, j) => j !== k))}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                )}
              </div>
            ))}
            {allPicked && next.length > 0 && plan.short > 0 && (
              <Button onClick={() => setNext((n) => [...n, ""])}>
                <Plus className="size-4" aria-hidden />
                {t("prints:review.short.addNext")}
              </Button>
            )}
          </div>
        )}
        {allPicked && (
          <ul className="grid gap-1">
            {plan.parts.map((part, i) => {
              const spool = byId(part.spoolId);
              const isLast = i === plan.parts.length - 1;
              return (
                <li key={part.spoolId} className={isLast ? undefined : "text-muted"}>
                  {isLast
                    ? t("prints:review.short.takes", {
                        spool: spool ? nameOf(spool) : "",
                        grams: formatWeight(part.grams),
                      })
                    : t("prints:review.short.gives", {
                        spool: spool ? nameOf(spool) : "",
                        grams: formatWeight(part.grams),
                      })}
                </li>
              );
            })}
          </ul>
        )}
        {force && last && lastPart && (
          <p className="text-muted">
            {t("prints:review.short.corrected", {
              spool: nameOf(last),
              from: formatWeight(last.remainingGrams ?? 0),
              to: formatWeight(lastPart.grams),
            })}
          </p>
        )}
        {covered && (
          <p className="text-bad">{t("prints:review.short.covered", { spool: nameOf(covered) })}</p>
        )}
        {unknown && (
          <p className="text-bad">{t("prints:review.short.unknown", { spool: nameOf(unknown) })}</p>
        )}
        {force && last && (
          <fieldset className="grid gap-2">
            <legend className="font-medium">
              {t("prints:review.short.emptyQuestion", { spool: nameOf(last) })}
            </legend>
            {(
              [
                ["yes", t("prints:review.short.emptyYes")],
                ["no", t("prints:review.short.emptyNo")],
              ] as const
            ).map(([v, label]) => (
              <label key={v} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="shortEmpty"
                  value={v}
                  checked={empty === v}
                  onChange={() => setEmpty(v)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
      </FormDialog>
      <NewSpoolDialog
        open={addingAt !== null ? newSpool : null}
        onClose={() => setAddingAt(null)}
        onSaved={(s) => {
          const at = addingAt;
          setNext((n) => n.map((x, j) => (j === at ? s.id : x)));
          setAddingAt(null);
        }}
      />
    </>
  );
}
