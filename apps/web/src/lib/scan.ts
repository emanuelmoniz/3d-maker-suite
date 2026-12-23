import type {
  DatabaseColors,
  DatabaseColorsQuery,
  ScanLookup,
  ScanLookupQuery,
  SpoolBatch,
  SpoolBatchResult,
} from "@3d-maker-suite/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

/** Look a scanned code up: the Catalog's colors, then the filament database's copies. */
export const lookupCode = (q: ScanLookupQuery) => {
  const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return api<ScanLookup>("GET", `/api/filament/scan/lookup?${params}`);
};

/** The database's brands, one brand's names, or its colors, for the scan's manual pick (Step 24b). */
export const databaseColors = (q: DatabaseColorsQuery) => {
  const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return api<DatabaseColors>("GET", `/api/filament/scan/database-colors?${params}`);
};

/** The scan list in one POST; refreshes the spool and Catalog lists after it. */
export function useSaveBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (batch: SpoolBatch) =>
      api<SpoolBatchResult>("POST", "/api/filament/spools/batch", batch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["filament"] });
      qc.invalidateQueries({ queryKey: ["catalog"] });
    },
  });
}
