import type {
  BulkResult,
  FilamentReviewItem,
  Page,
  PrintDetail,
  PrintInput,
  PrintPatch,
} from "@3d-maker-suite/core";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { api } from "./api.ts";
import { useListPage } from "./list.ts";

/** `query` is the raw list query (page, sort, column filters), e.g. the page's URL search params. */
export const usePrints = (query: Record<string, string> = {}) =>
  useQuery({
    queryKey: ["prints", "list", query],
    queryFn: () => api<Page<PrintDetail>>("GET", `/api/prints?${new URLSearchParams(query)}`),
    placeholderData: keepPreviousData,
  });

export const usePrintsOfProject = (projectId: string) =>
  useQuery({
    queryKey: ["prints", "project", projectId],
    queryFn: () =>
      api<Page<PrintDetail>>(
        "GET",
        // Archived ones too: the project's printed cost still counts them.
        `/api/prints?pageSize=100&sort=-startedAt&archived=all&projectId=${projectId}`,
      ),
  });

export const estimateDuration = (printerId: string, grams: number) =>
  api<{ durationSec: number }>(
    "GET",
    `/api/prints/estimate-duration?${new URLSearchParams({ printerId, grams: String(grams) })}`,
  ).then((r) => r.durationSec);

export const usePrint = (id: string) =>
  useQuery({
    queryKey: ["prints", id],
    queryFn: () => api<PrintDetail>("GET", `/api/prints/${id}`),
  });

/**
 * Runs a mutation, then refreshes prints and spools (weights change with every print) and orders
 * (their prints' cost, and a linked print can add a project to its order).
 */
function useInvalidating<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["prints"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["filament"] }),
        qc.invalidateQueries({ queryKey: ["printers"] }),
      ]),
  });
}

export const useCreatePrint = () =>
  useInvalidating((v: PrintInput) => api<PrintDetail>("POST", "/api/prints", v));

export const usePatchPrint = (id: string) =>
  useInvalidating((v: PrintPatch) => api<PrintDetail>("PATCH", `/api/prints/${id}`, v));

export const useFilamentReview = (query: Record<string, string> = {}) =>
  useListPage<FilamentReviewItem>(["prints", "review"], "/api/prints/filament-review", query);

export const useAssignReview = () =>
  useInvalidating((v: { usageId: string; spoolId: string; grams?: number }) =>
    api("POST", `/api/prints/filament-review/${v.usageId}/assign`, {
      spoolId: v.spoolId,
      grams: v.grams,
    }),
  );

/** "Accept suggestions": each slot onto its own suggested spool; the ones it couldn't do come back in `blocked`. */
export const useAcceptSuggestions = () =>
  useInvalidating((usageIds: string[]) =>
    api<BulkResult>("POST", "/api/prints/filament-review/accept", { usageIds }),
  );

/** One spool for many slots; the rows it couldn't take come back in `blocked`. */
export const useBulkAssignReview = () =>
  useInvalidating((v: { usageIds: string[]; spoolId: string }) =>
    api<BulkResult>("POST", "/api/prints/filament-review/assign", v),
  );

export const useDismissReview = () =>
  useInvalidating((usageIds: string[]) =>
    api("POST", "/api/prints/filament-review/dismiss", { usageIds }),
  );

/** The name a print goes by everywhere: "0042-Benchy". The server builds the same in `printLabel`. */
export const printName = (t: TFunction, p: { number: number; title: string }) =>
  t("common:printName", { number: String(p.number).padStart(4, "0"), title: p.title });

/** How an outcome shows in a list: Unknown asks to be checked, the other ends without success are red. */
export const OUTCOME_TONE = {
  success: undefined,
  failed: "text-bad",
  cancelled: "text-bad",
  unknown: "text-warn",
} as const;
