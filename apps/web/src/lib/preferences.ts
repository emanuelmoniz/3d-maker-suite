import { DEFAULT_EMAIL_PAGE, type Preferences, type PreferencesPatch } from "@3d-maker-suite/core";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { api } from "./api.ts";
import { useDraft } from "./draft.ts";

type Response = { values: Preferences; dataDir: string; defaultAccent: string };

const request = (method: "GET" | "PATCH", body?: PreferencesPatch) =>
  api<Response>(method, "/api/preferences", body);

export const preferencesQuery = queryOptions({
  queryKey: ["preferences"],
  queryFn: () => request("GET"),
});

export const usePreferences = () => useQuery(preferencesQuery);

/**
 * The `#rrggbb` emails and documents use (6.7.0 Step 3). Refetched on mount: `setTheme` saves the
 * accent without telling this query, so an editor opened right after would show the old color.
 */
export const useDefaultAccent = (): string =>
  useQuery({ ...preferencesQuery, refetchOnMount: "always" }).data?.defaultAccent ??
  DEFAULT_EMAIL_PAGE.accent ??
  "#1f4e79";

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

/**
 * Preferences edited on a page until its Save (6.4.0 Step 18b): `values` = saved + draft, and
 * `save` sends only the keys that changed. `onSaved` gets them once they are stored.
 */
export function usePrefsDraft(onSaved?: (changed: PreferencesPatch) => void) {
  const query = usePreferences();
  const mutation = useSavePreferences();
  const draft = useDraft(query.data?.values);
  const save = async () => {
    const changed = draft.changed as PreferencesPatch;
    await mutation.mutateAsync(changed);
    draft.reset();
    onSaved?.(changed);
  };
  return { ...draft, saved: query.data?.values, query, mutation, save };
}
export type PrefsDraft = ReturnType<typeof usePrefsDraft>;

/** A page's preferences draft, for the parts of it in other components (Settings → General). */
export const PrefsDraftContext = createContext<PrefsDraft | null>(null);
export function usePrefsDraftContext() {
  const draft = useContext(PrefsDraftContext);
  if (!draft) throw new Error("usePrefsDraftContext outside a PrefsDraftContext");
  return draft;
}
