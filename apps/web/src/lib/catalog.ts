import {
  type Brand,
  type FilamentBrand,
  type FilamentColor,
  type FilamentDatabaseStatus,
  type FilamentMaterial,
  type FilamentName,
  type MachinePreset,
  modelLabel,
  type Page,
  type PrinterModel,
  type ProcessPreset,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";
import { withOwn } from "./list.ts";

/** API path segment of each catalog entity, and its image endpoint (if any). */
export type CatalogKind =
  | "brands"
  | "printer-models"
  | "machine-presets"
  | "process-presets"
  | "filament-brands"
  | "filament-materials"
  | "filament-names"
  | "filament-colors";
type Row = {
  brands: Brand;
  "printer-models": PrinterModel;
  "machine-presets": MachinePreset;
  "process-presets": ProcessPreset;
  "filament-brands": FilamentBrand;
  "filament-materials": FilamentMaterial;
  "filament-names": FilamentName;
  "filament-colors": FilamentColor;
};
export type CatalogRow<K extends CatalogKind> = Row[K];

export const IMAGE_OF = {
  brands: "logo",
  "printer-models": "image",
  "filament-brands": "logo",
} as const;

/** Every active row of a catalog (the API caps a page at 100); archived too to name what a row points at. */
const useAll = <K extends CatalogKind>(kind: K, withArchived = false) =>
  useQuery({
    queryKey: ["catalog", kind, withArchived ? "withArchived" : "all"],
    queryFn: async () => {
      const get = (page: number) =>
        api<Page<Row[K]>>(
          "GET",
          `/api/${kind}?pageSize=100&page=${page}${withArchived ? "&archived=all" : ""}`,
        );
      const first = await get(1);
      const rest = await Promise.all(
        Array.from({ length: Math.ceil(first.total / 100) - 1 }, (_, i) => get(i + 2)),
      );
      return [first, ...rest].flatMap((p) => p.items);
    },
  });
export const useBrands = () => useAll("brands");
export const usePrinterModels = () => useAll("printer-models");
export const useMachinePresets = () => useAll("machine-presets");
export const useProcessPresets = () => useAll("process-presets");
export const useFilamentBrands = () => useAll("filament-brands");
export const useFilamentMaterials = () => useAll("filament-materials");
export const useFilamentNames = () => useAll("filament-names");
export const useFilamentColors = () => useAll("filament-colors");
export const useCatalogWithArchived = <K extends CatalogKind>(kind: K) => useAll(kind, true);

/** One row; idle without `id` (create forms). */
export const useCatalogItem = <K extends CatalogKind>(kind: K, id?: string) =>
  useQuery({
    queryKey: ["catalog", kind, id],
    queryFn: () => api<Row[K]>("GET", `/api/${kind}/${id}`),
    enabled: Boolean(id),
  });

/** A picker's active rows, plus the one the row already has: saving must not lose it. */
export const useCatalogPicker = <K extends CatalogKind>(kind: K, own?: string | null) =>
  withOwn<Row[K]>(useAll(kind).data ?? [], useCatalogItem(kind, own ?? undefined).data);

/** Brand + model rows joined, by model id ("Bambu Lab P1S"), archived ones too: pickers filter them. */
export function useModelInfo() {
  const brands = new Map(useAll("brands", true).data?.map((b) => [b.id, b]));
  const models = useAll("printer-models", true).data ?? [];
  return new Map(
    models.map((m) => {
      const brand = brands.get(m.brandId);
      return [m.id, { model: m, brand, label: modelLabel(brand?.name, m.model) }];
    }),
  );
}

/** Catalog edits change printer and filament labels too, so those caches are refreshed. */
function useInvalidating<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["catalog"] }),
        qc.invalidateQueries({ queryKey: ["printers"] }),
        qc.invalidateQueries({ queryKey: ["filament"] }),
      ]),
  });
}

/** Create (no `id`) or patch. */
export const useSaveCatalog = <K extends CatalogKind>(kind: K, id?: string) =>
  useInvalidating((v: object) =>
    api<Row[K]>(id ? "PATCH" : "POST", id ? `/api/${kind}/${id}` : `/api/${kind}`, v),
  );

export const useCatalogImage = (kind: keyof typeof IMAGE_OF) =>
  useInvalidating((v: { id: string; file: File | null }) =>
    api(v.file ? "PUT" : "DELETE", `/api/${kind}/${v.id}/${IMAGE_OF[kind]}`, v.file ?? undefined),
  );

export const imageUrl = (kind: keyof typeof IMAGE_OF, row: { id: string; updatedAt: string }) =>
  `/api/${kind}/${row.id}/${IMAGE_OF[kind]}?v=${row.updatedAt}`;

/** `api()` errors end with the HTTP status; 409 = duplicate name on save. */
export const isConflict = (e: unknown) => String(e).endsWith(": 409");

/** The filament databases' copies (ADR-0029): what the app has, and where it came from. */
export const useFilamentDatabases = () =>
  useQuery({
    queryKey: ["catalog", "filament-databases"],
    queryFn: () => api<FilamentDatabaseStatus[]>("GET", "/api/catalog/filament-databases"),
  });

/** A refresh's answer: the copy's new state, whether it changed, and why not when it didn't. */
export type FilamentDatabaseRefresh = FilamentDatabaseStatus & {
  changed: boolean;
  error?: string;
};

/** The check for a newer version, on the card that shows the database. */
export const useRefreshFilamentDatabase = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<FilamentDatabaseRefresh>("POST", `/api/catalog/filament-databases/${id}/refresh`),
    // A new copy changes what the source lists, so its brand picker reads again.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["catalog", "filament-databases"] }),
        qc.invalidateQueries({ queryKey: ["integrations", id, "catalog"] }),
      ]),
  });
};
