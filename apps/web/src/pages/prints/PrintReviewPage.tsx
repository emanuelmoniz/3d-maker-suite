import {
  type BulkResult,
  type FilamentReviewItem,
  filamentReviewFilters,
  localDay,
  splitUsage,
  usableOn,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { BulkRow } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { EmptyState } from "../../components/EmptyState.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SelectionBar, SelectionResult } from "../../components/SelectionBar.tsx";
import { useCan } from "../../lib/auth.ts";
import { cx, textLink } from "../../lib/cx.ts";
import { spoolName, useSpools } from "../../lib/filament.ts";
import { formatDateTime, formatWeight } from "../../lib/format.ts";
import { useUrlListQuery } from "../../lib/list.ts";
import {
  printName,
  useAcceptSuggestions,
  useAssignReview,
  useBulkAssignReview,
  useDismissReview,
  useFilamentReview,
} from "../../lib/prints.ts";
import { NewSpoolDialog } from "../filament/NewSpoolDialog.tsx";
import { ShortSpoolDialog } from "./ShortSpoolDialog.tsx";

/**
 * The bar over ticked rows: one spool for all of them, or none tracked. Assign runs at once and
 * lists the rows it couldn't do, which stay selected; Don't track takes rows off this page, so it asks.
 */
function ReviewBar({
  rows,
  clear,
  done,
  spools,
}: {
  rows: BulkRow[];
  clear: () => void;
  done: (blocked: string[]) => void;
  spools: { value: string; label: string }[];
}) {
  const { t } = useTranslation();
  const assign = useBulkAssignReview();
  const dismiss = useDismissReview();
  const accept = useAcceptSuggestions();
  const [ask, setAsk] = useState<"assign" | "dismiss" | null>(null);
  const [spoolId, setSpoolId] = useState("");
  const [outcome, setOutcome] = useState<{
    total: number;
    names: Map<string, string>;
    result: BulkResult;
  } | null>(null);

  const runAssign = () =>
    assign.mutate(
      { usageIds: rows.map((r) => r.id), spoolId },
      {
        onSuccess: (result) => {
          setAsk(null);
          setOutcome(
            result.blocked.length
              ? { total: rows.length, names: new Map(rows.map((r) => [r.id, r.name])), result }
              : null,
          );
          done(result.blocked.map((b) => b.id));
        },
      },
    );
  const runAccept = () =>
    accept.mutate(
      rows.map((r) => r.id),
      {
        onSuccess: (result) => {
          setOutcome(
            result.blocked.length
              ? { total: rows.length, names: new Map(rows.map((r) => [r.id, r.name])), result }
              : null,
          );
          done(result.blocked.map((b) => b.id));
        },
      },
    );
  const runDismiss = () =>
    dismiss.mutate(
      rows.map((r) => r.id),
      {
        onSuccess: () => {
          setAsk(null);
          setOutcome(null);
          done([]);
        },
      },
    );

  return (
    <>
      <SelectionBar count={rows.length} onClear={clear}>
        <Button disabled={accept.isPending} onClick={runAccept}>
          {t("prints:review.acceptSuggestions")}
        </Button>
        <Button
          onClick={() => {
            assign.reset();
            setAsk("assign");
          }}
        >
          {t("prints:review.bulk.assign")}
        </Button>
        <Button
          onClick={() => {
            dismiss.reset();
            setAsk("dismiss");
          }}
        >
          {t("prints:review.bulk.dismiss")}
        </Button>
      </SelectionBar>
      <SelectionResult open={!!outcome} onDismiss={() => setOutcome(null)}>
        {outcome && (
          <>
            <p className="font-medium">
              {t("prints:review.bulk.assigned", {
                done: outcome.result.done.length,
                total: outcome.total,
              })}
            </p>
            <p className="text-muted">{t("prints:review.bulk.blocked")}</p>
            <ul className="grid max-h-60 gap-1 overflow-y-auto">
              {outcome.result.blocked.map((b) => (
                <li key={b.id} className="grid gap-0.5">
                  <span className="font-medium wrap-anywhere">{outcome.names.get(b.id)}</span>
                  <span className="text-bad">{b.message}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </SelectionResult>
      <FormDialog
        open={ask === "assign"}
        title={t("prints:review.bulk.assignTitle", { count: rows.length })}
        submitLabel={assign.isPending ? t("common:bulk.working") : t("prints:review.assign")}
        busy={assign.isPending}
        error={assign.isError ? t("prints:review.assignError") : undefined}
        onSubmit={() => spoolId && !assign.isPending && runAssign()}
        onCancel={() => setAsk(null)}
      >
        <FormField label={t("prints:review.columns.spool")} hint={t("prints:review.bulk.hint")}>
          {(p) => (
            <Combobox
              {...p}
              required
              value={spoolId}
              onChange={setSpoolId}
              options={[{ value: "", label: "" }, ...spools]}
            />
          )}
        </FormField>
      </FormDialog>
      {ask === "dismiss" && (
        <ConfirmDialog
          open
          destructive
          title={t("prints:review.bulk.dismissTitle", { count: rows.length })}
          description={t("prints:review.bulk.dismissBody")}
          confirmLabel={dismiss.isPending ? t("common:bulk.working") : t("prints:review.skip")}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            if (!dismiss.isPending) runDismiss();
          }}
        >
          {dismiss.isError && (
            <p role="alert" className="text-bad">
              {t("prints:review.error")}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

/** Imported filament that couldn't be matched to exactly one spool: a person decides. */
export function PrintReviewPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery();
  const { data, isError } = useFilamentReview(query);
  const items = data?.items;
  // An empty result under a filter is not "all done": the table stays, with its Clear button.
  const filtered = Object.keys(filamentReviewFilters).some((k) => query[k]);
  const spools = (useSpools().data?.items ?? []).filter(
    (s) => !s.archivedAt && s.status !== "empty",
  );
  const assign = useAssignReview();
  const dismiss = useDismissReview();
  const mayAssign = useCan("prints"); // the routes' "prints write"
  const mayAddSpool = useCan("filament"); // a new spool is filament write's
  const [picked, setPicked] = useState<Record<string, string>>({});
  // Grams a person corrected, as typed; empty = as recorded.
  const [typed, setTyped] = useState<Record<string, string>>({});
  // What the row will assign: the pick, else the suggestion.
  const spoolOf = (i: FilamentReviewItem) => picked[i.usageId] ?? i.suggestedSpoolId ?? "";
  const gramsOf = (i: FilamentReviewItem) => {
    const n = Number(typed[i.usageId]);
    return typed[i.usageId] && n > 0 && n !== i.grams ? n : undefined;
  };
  // The slot a new spool is being added for.
  const [adding, setAdding] = useState<FilamentReviewItem | null>(null);
  // Spools opened by the print's day; the reported material and colour first, then the material.
  const optionsFor = (i: FilamentReviewItem) =>
    spools
      .filter((s) => usableOn(s, i.startedAt))
      .map((s) => {
        const material = !!i.material && s.material.toLowerCase() === i.material.toLowerCase();
        const color = !!i.colorHex && s.colorHex.toLowerCase() === i.colorHex.toLowerCase();
        return { spool: s, rank: Number(material) * (color ? 2 : 1) };
      })
      .sort((a, b) => b.rank - a.rank);
  // The suggestion is always on offer, even when the print's day would hide it.
  const optionsWithSuggestion = (i: FilamentReviewItem) => {
    const list = optionsFor(i);
    const own = spools.find((s) => s.id === i.suggestedSpoolId);
    return own && !list.some((o) => o.spool.id === own.id)
      ? [{ spool: own, rank: 0 }, ...list]
      : list;
  };
  const spoolOptions = (i: FilamentReviewItem) =>
    optionsWithSuggestion(i).map(({ spool }) => ({
      value: spool.id,
      color: spool.colorHex,
      label: t("prints:form.spoolOption", {
        name: spoolName(t, spool),
        weight: formatWeight(spool.remainingGrams),
      }),
    }));
  // A row whose picked spool is short opens the dialog: split over other spools, or correct its weight.
  const [short, setShort] = useState<FilamentReviewItem | null>(null);
  const shortFirst = short ? spools.find((s) => s.id === spoolOf(short)) : undefined;
  const shortGrams = short ? (gramsOf(short) ?? short.grams) : undefined;

  const spoolColumns: Column<FilamentReviewItem>[] = [
    {
      id: "spool",
      header: t("prints:review.columns.spool"),
      cell: (i) => {
        const chosen = spools.find((s) => s.id === spoolOf(i));
        return (
          <span className="grid gap-1">
            <Combobox
              // In `line` its width is its longest spool (the size attribute); in `several`
              // it fills the field.
              className={cx(inputClass, "line:w-auto!")}
              aria-label={t("prints:review.pick", {
                title: printName(t, { number: i.printNumber, title: i.printTitle }),
              })}
              value={spoolOf(i)}
              onChange={(v) => setPicked((p) => ({ ...p, [i.usageId]: v }))}
              options={[{ value: "", label: "" }, ...spoolOptions(i)]}
            />
            {/* The picked spool's whole name, which a narrow card's input cuts off. */}
            {chosen && (
              <span className="hidden wrap-anywhere several:block">
                {t("prints:form.spoolOption", {
                  name: spoolName(t, chosen),
                  weight: formatWeight(chosen.remainingGrams),
                })}
              </span>
            )}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: t("common:table.actions"),
      rowActions: "row",
      cell: (i) => (
        // Their own line at the bottom of the card, from the left, wrapping on a phone.
        <span className="flex w-full flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={!spoolOf(i) || (i.grams == null && !gramsOf(i)) || assign.isPending}
            onClick={() => {
              const take = gramsOf(i) ?? i.grams;
              const first = spools.find((s) => s.id === spoolOf(i));
              if (first && take != null && splitUsage(take, [first]).short > 0) {
                assign.reset();
                setShort(i);
              } else {
                assign.mutate({ usageId: i.usageId, spoolId: spoolOf(i), grams: gramsOf(i) });
              }
            }}
          >
            {t(
              i.suggestedSpoolId && spoolOf(i) === i.suggestedSpoolId
                ? "prints:review.accept"
                : "prints:review.assign",
            )}
          </Button>
          {mayAddSpool && (
            <Button onClick={() => setAdding(i)}>
              <Plus className="size-4" aria-hidden />
              {t("prints:review.addSpool")}
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate([i.usageId])}
          >
            {t("prints:review.skip")}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("prints:review.title")}
        hint={t("prints:review.description")}
        actions={
          <Link to="/prints" className={`inline-flex h-9 items-center ${textLink}`}>
            {t("prints:review.back")}
          </Link>
        }
      />
      {/* The dialog shows the assign error while it is open. */}
      {(isError || (assign.isError && !short) || dismiss.isError) && (
        <p role="alert" className="mb-4 text-bad">
          {t(assign.isError ? "prints:review.assignError" : "prints:review.error")}
        </p>
      )}
      {data && !data.total && !filtered ? (
        <EmptyState
          icon={CheckCircle2}
          title={t("prints:review.emptyTitle")}
          description={t("prints:review.emptyBody")}
        />
      ) : (
        data &&
        items && (
          <DataTable
            label={t("prints:review.table")}
            rows={items}
            rowKey={(i) => i.usageId}
            select={{
              path: "/api/prints/filament-review",
              can: mayAssign,
              name: (i) => printName(t, { number: i.printNumber, title: i.printTitle }),
              bar: (s) => (
                <ReviewBar
                  {...s}
                  spools={spools.map((sp) => ({
                    value: sp.id,
                    color: sp.colorHex,
                    label: t("prints:form.spoolOption", {
                      name: spoolName(t, sp),
                      weight: formatWeight(sp.remainingGrams),
                    }),
                  }))}
                />
              ),
            }}
            server={{
              query,
              onQueryChange: setQuery,
              total: data.total,
              filters: filamentReviewFilters,
              defaultSort: "-startedAt",
            }}
            columns={[
              {
                id: "print",
                header: t("prints:review.columns.print"),
                archivedMark: true,
                cell: (i) => (
                  <Link to="/prints/$id" params={{ id: i.printId }} className={textLink}>
                    {printName(t, { number: i.printNumber, title: i.printTitle })}
                  </Link>
                ),
                sort: "printTitle",
                filter: "printTitle",
              },
              {
                id: "startedAt",
                header: t("prints:review.columns.started"),
                cell: (i) => formatDateTime(i.startedAt),
                sort: "startedAt",
                filter: "startedAt",
              },
              {
                id: "filament",
                header: t("prints:review.columns.filament"),
                cell: (i) => (
                  <span className="inline-flex items-center gap-2">
                    {i.colorHex && (
                      <span
                        aria-hidden
                        className="size-4 rounded-full border border-border"
                        style={{ background: i.colorHex }}
                      />
                    )}
                    {[i.material, i.colorHex].filter(Boolean).join(" ") ||
                      t("prints:review.unknown")}
                  </span>
                ),
                sort: "material",
                filter: "material",
              },
              {
                id: "grams",
                header: t("prints:review.columns.grams"),
                numeric: true,
                // Without write the grams stay text: they only matter to an assign.
                cell: (i) =>
                  // No source gave them: a person types them to assign the slot (Step 8h).
                  i.grams == null ? (
                    mayAssign ? (
                      <input
                        type="number"
                        min={0.1}
                        step={0.1}
                        className={`${inputClass} w-24 line:text-right`}
                        title={t("prints:review.gramsUnknownTip")}
                        placeholder={t("prints:review.gramsUnknown")}
                        aria-label={t("prints:review.grams", {
                          title: printName(t, { number: i.printNumber, title: i.printTitle }),
                        })}
                        value={typed[i.usageId] ?? ""}
                        onChange={(e) => setTyped((p) => ({ ...p, [i.usageId]: e.target.value }))}
                      />
                    ) : (
                      <span title={t("prints:review.gramsUnknownTip")}>
                        {t("prints:review.gramsUnknown")}
                      </span>
                    )
                  ) : i.gramsEstimated && !mayAssign ? (
                    <span title={t("prints:review.estimatedTip")}>
                      {t("prints:review.estimatedMark")} {formatWeight(i.grams)}
                    </span>
                  ) : i.gramsEstimated ? (
                    // The field and the "about" mark on one line, left in `several`.
                    <span
                      className="inline-flex items-center gap-1"
                      title={t("prints:review.estimatedTip")}
                    >
                      <span aria-hidden>{t("prints:review.estimatedMark")}</span>
                      <input
                        type="number"
                        min={0.1}
                        step={0.1}
                        className={`${inputClass} w-24 line:text-right`}
                        aria-label={t("prints:review.grams", {
                          title: printName(t, { number: i.printNumber, title: i.printTitle }),
                        })}
                        value={typed[i.usageId] ?? String(Math.round(i.grams * 10) / 10)}
                        onChange={(e) => setTyped((p) => ({ ...p, [i.usageId]: e.target.value }))}
                      />
                    </span>
                  ) : (
                    formatWeight(i.grams)
                  ),
                sort: "grams",
                filter: "grams",
              },
              // The spool picker and the row buttons need prints write, as the tick boxes do.
              ...(mayAssign ? spoolColumns : []),
            ]}
          />
        )
      )}
      <NewSpoolDialog
        open={
          adding && {
            colorHex: adding.colorHex ?? undefined,
            filament: adding.material ?? undefined,
          }
        }
        onClose={() => setAdding(null)}
        onSaved={(s) => adding && setPicked((p) => ({ ...p, [adding.usageId]: s.id }))}
      />
      {/* The row's Assign is off without a spool or grams, so both are there when it opens. */}
      {short && shortFirst && shortGrams != null && (
        <ShortSpoolDialog
          key={short.usageId}
          printName={printName(t, { number: short.printNumber, title: short.printTitle })}
          grams={shortGrams}
          first={shortFirst}
          spools={spools}
          options={spoolOptions(short)}
          newSpool={{
            colorHex: short.colorHex ?? undefined,
            filament: short.material ?? undefined,
            // The new spool is usable on the print's day.
            openedAt: localDay(short.startedAt),
          }}
          mayAddSpool={mayAddSpool}
          busy={assign.isPending}
          error={assign.isError ? t("prints:review.assignError") : undefined}
          onSubmit={(v) =>
            assign.mutate(
              { usageId: short.usageId, spoolId: spoolOf(short), grams: gramsOf(short), ...v },
              { onSuccess: () => setShort(null) },
            )
          }
          onCancel={() => setShort(null)}
        />
      )}
    </>
  );
}
