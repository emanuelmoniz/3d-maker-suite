import {
  type FilamentName,
  type FilamentPreset,
  type Page,
  type Spool,
  type SpoolAdjust,
  type SpoolInput,
  type SpoolLoad,
  type SpoolPatch,
  type SpoolWeightEntry,
  spoolFilament,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { api } from "./api.ts";

/** Every page of a list (the API caps a page at 100), as one page: for selects and labels. */
async function allOf<T>(url: string): Promise<Page<T>> {
  const get = (page: number) => api<Page<T>>("GET", `${url}&pageSize=100&page=${page}`);
  const first = await get(1);
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.total / 100) - 1 }, (_, i) => get(i + 2)),
  );
  return { ...first, items: [first, ...rest].flatMap((p) => p.items) };
}

// A slicer's catalog brings hundreds of presets: a select must offer them all.
export const useFilamentPresets = () =>
  useQuery({
    queryKey: ["filament", "presets"],
    queryFn: () => allOf<FilamentPreset>("/api/filament/presets?"),
  });

/** One preset, archived too; none without an id. */
export const useFilamentPreset = (id: string | null | undefined) =>
  useQuery({
    queryKey: ["filament", "preset", id],
    queryFn: () => api<FilamentPreset>("GET", `/api/filament/presets/${id}`),
    enabled: !!id,
  });

export const useSpools = (tagId = "") =>
  useQuery({
    queryKey: ["filament", "spools", tagId],
    queryFn: () => allOf<Spool>(`/api/filament/spools?${tagId ? `tagId=${tagId}` : ""}`),
  });

export const useSpool = (id: string) =>
  useQuery({
    queryKey: ["filament", "spool", id],
    queryFn: () => api<Spool>("GET", `/api/filament/spools/${id}`),
  });

export const useSpoolHistory = (id: string | undefined) =>
  useQuery({
    queryKey: ["filament", "history", id],
    queryFn: () => api<SpoolWeightEntry[]>("GET", `/api/filament/spools/${id}/history`),
    enabled: !!id,
  });

/** Runs a mutation, then refreshes all filament data. */
function useInvalidating<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["filament"] }),
  });
}

export const useCreateSpool = () =>
  useInvalidating((v: SpoolInput) => api("POST", "/api/filament/spools", v));

export const usePatchSpool = () =>
  useInvalidating((v: { id: string; patch: SpoolPatch }) =>
    api("PATCH", `/api/filament/spools/${v.id}`, v.patch),
  );

export const useAdjustSpool = () =>
  useInvalidating((v: { id: string } & SpoolAdjust) =>
    api("POST", `/api/filament/spools/${v.id}/adjust`, {
      kind: v.kind,
      remainingGrams: v.remainingGrams,
      note: v.note,
    }),
  );

/** Drops the RFID tag a spool learned from a print. */
export const useForgetSpoolTag = () =>
  useInvalidating((id: string) => api("DELETE", `/api/filament/spools/${id}/rfid`));

/** Lets go of one library a spool is in (`library`: its adapter id); the others stay. */
export const useUnlinkSpool = () =>
  useInvalidating((v: { id: string; library: string }) =>
    api("DELETE", `/api/filament/spools/${v.id}/sources/${encodeURIComponent(v.library)}`),
  );

/** Put a spool in a printer slot, or empty it (`spoolId: null`). */
export const useLoadSpool = (printerId: string) =>
  useInvalidating((v: SpoolLoad) => api("PUT", `/api/printers/${printerId}/slots`, v));

export const filamentLabel = (p?: FilamentPreset) =>
  p ? p.name || [p.brand, p.material].filter(Boolean).join(" ") : "";

/**
 * The name a spool goes by everywhere: "012-Bambu Lab PLA Matte Scarlet Red" (the hex without a
 * colour name). The server builds the same in `lib/catalog.ts` `spoolName`, for sort, filter and
 * imports.
 */
export const spoolName = (t: TFunction, s: Spool) =>
  t("filament:spools.name", {
    number: String(s.number).padStart(3, "0"),
    filament: spoolFilament(s),
    color: s.colorName || s.colorHex,
  });

/** A spool's title in the Spools list: "012-Scarlet Red", its number and colour (6.7.0 Step 58b). */
export const spoolTitle = (t: TFunction, s: Spool) =>
  t("filament:spools.shortName", {
    number: String(s.number).padStart(3, "0"),
    color: s.colorName || s.colorHex,
  });

/** A filament name's label in pickers and filters: its brand when it has one, else the name. */
export const nameLabel = (t: TFunction, n: FilamentName) =>
  n.brand ? t("filament:catalog.colors.option", { brand: n.brand, name: n.name }) : n.name;

/**
 * The spools by id, with their names and what is left: a printer's live status shows the spool
 * matched to each slot (6.4.0 Step 15). Empty without the right to read filament.
 */
export function useKnownSpools() {
  const { t } = useTranslation();
  const items = useSpools().data?.items;
  return useMemo(
    () =>
      new Map(
        (items ?? []).map((s) => [
          s.id,
          { name: spoolName(t, s), remainingGrams: s.remainingGrams },
        ]),
      ),
    [items, t],
  );
}
