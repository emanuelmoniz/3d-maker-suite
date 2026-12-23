import type {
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
