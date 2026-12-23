import type { FilamentCode, FilamentCodeInput } from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

/** A code as printed: a barcode is stored with 14 digits and shown without its first when that is 0 (ADR-0029). */
export const shownCode = (kind: string, code: string) =>
  kind === "gtin" && code.startsWith("0") ? code.slice(1) : code;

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
