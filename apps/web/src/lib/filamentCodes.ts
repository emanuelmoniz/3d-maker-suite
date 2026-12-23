import {
  articleKey,
  type FilamentCode,
  type FilamentCodeInput,
  parseCode,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

/** A code as printed: a barcode is stored with 14 digits and shown without its first when that is 0 (ADR-0029). */
export const shownCode = (kind: string, code: string) =>
  kind === "gtin" && code.startsWith("0") ? code.slice(1) : code;

/** The first code of that kind, as printed; "" when the color has none of it. */
export const firstCode = (stored: FilamentCode[], kind: "gtin" | "article"): string => {
  const found = stored.find((c) => c.kind === kind);
  return found ? shownCode(kind, found.code) : "";
};

/**
 * The typed codes the color doesn't have yet, gtin first: a typed barcode that parses as a gtin
 * no stored gtin has, and a filament code no stored article has.
 */
export const newCodes = (
  typed: { gtin: string; article: string },
  stored: FilamentCode[],
): { kind: "gtin" | "article"; code: string }[] => {
  const fresh: { kind: "gtin" | "article"; code: string }[] = [];
  const gtin = parseCode(typed.gtin);
  if (gtin?.kind === "gtin" && !stored.some((c) => c.kind === "gtin" && c.code === gtin.code)) {
    fresh.push({ kind: "gtin", code: gtin.code });
  }
  const article = articleKey(typed.article);
  if (article && !stored.some((c) => c.kind === "article" && c.code === article)) {
    fresh.push({ kind: "article", code: article });
  }
  return fresh;
};

/** Add codes to a color, one after the other (the API takes one per call). */
export const addCodes = async (
  colorId: string,
  codes: { kind: "gtin" | "article"; code: string }[],
): Promise<void> => {
  for (const c of codes) {
    await api("POST", "/api/filament-codes", { colorId, kind: c.kind, code: c.code });
  }
};

/** A color's codes, one list (the API has no paging for them). */
export const useFilamentCodes = (colorId: string) =>
  useQuery({
    queryKey: ["filament-codes", colorId],
    queryFn: () => api<FilamentCode[]>("GET", `/api/filament-codes?colorId=${colorId}`),
    enabled: !!colorId,
  });

/** Add a code to a color, then refresh its list. */
export function useAddFilamentCode(colorId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: FilamentCodeInput) => api<FilamentCode>("POST", "/api/filament-codes", v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["filament-codes", colorId] }),
  });
}

/** Remove a code, then refresh its list. */
export function useDeleteFilamentCode(colorId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api("DELETE", `/api/filament-codes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["filament-codes", colorId] }),
  });
}

/** Change a code's weight and refill (Step 53); clearing `suggestedAt` brings Suggest back. */
export function useEditFilamentCode(colorId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; grams: number | null; refill: boolean }) =>
      api<FilamentCode>("PATCH", `/api/filament-codes/${v.id}`, {
        grams: v.grams,
        refill: v.refill,
        suggestedAt: null,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["filament-codes", colorId] }),
  });
}

/** Mark a code suggested to the filament database (its `suggestedAt`), then refresh its list. */
export function useSuggestFilamentCode(colorId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<FilamentCode>("PATCH", `/api/filament-codes/${id}`, {
        suggestedAt: new Date().toISOString(),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["filament-codes", colorId] }),
  });
}
