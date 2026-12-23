import type {
  DatabaseColors,
  DatabaseColorsQuery,
  ScanLookup,
  ScanLookupQuery,
  ScanSuggest,
  ScanSuggestQuery,
  SpoolBatch,
  SpoolBatchResult,
} from "@3d-maker-suite/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";
import { useCapable } from "./integrations.ts";

/** Look a scanned code up: the Catalog's colors, then the filament database's copies. */
export const lookupCode = (q: ScanLookupQuery) => {
  const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return api<ScanLookup>("GET", `/api/filament/scan/lookup?${params}`);
};

/** A filament database integration is on (the suggest action needs one; the server decides). */
export const useDatabaseOn = () => useCapable("filamentColors").length > 0;

/** The database's editor page for the identified filament, and whether its copy holds the code. */
export const suggestCode = (q: ScanSuggestQuery) => {
  const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return api<ScanSuggest>("GET", `/api/filament/scan/suggest?${params}`);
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
