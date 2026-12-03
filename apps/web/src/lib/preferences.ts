import type { Preferences, PreferencesPatch } from "@3d-maker-suite/core";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

type Response = { values: Preferences; dataDir: string };

const request = (method: "GET" | "PATCH", body?: PreferencesPatch) =>
  api<Response>(method, "/api/preferences", body);

export const preferencesQuery = queryOptions({
  queryKey: ["preferences"],
  queryFn: () => request("GET"),
});

export const usePreferences = () => useQuery(preferencesQuery);

/** Whether the Accounting module (quotes, orders, clients) shows (ADR-0025). On while loading. */
export const useAccounting = () => usePreferences().data?.values.accountingEnabled !== false;

export function useSavePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: PreferencesPatch) => request("PATCH", patch),
    onSuccess: (data) => {
      qc.setQueryData(preferencesQuery.queryKey, data);
      // The sign-in page's copy of the name and show-name switch.
      void qc.invalidateQueries({ queryKey: ["branding", "public"] });
    },
  });
}
