import type { DeleteLogsResult, LogStats } from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "../components/DataTable.tsx";
import { ApiError, api } from "./api.ts";
import { filtersOf } from "./list.ts";

/** What the filtered entries hold (6.8.0 Step 46f). */
export const useLogStats = (query: ListQuery) => {
  const filters = filtersOf(query);
  return useQuery({
    queryKey: ["logs", "stats", filters],
    queryFn: () => api<LogStats>("GET", `/api/logs/stats?${new URLSearchParams(filters)}`),
  });
};

/** Deletes every entry the filters match, on all pages. `expected` guards against a change in
 * between: the server refuses when the count moved (409 `logs_changed`). */
export function useDeleteLogs(query: ListQuery) {
  const qc = useQueryClient();
  const filters = filtersOf(query);
  return useMutation({
    mutationFn: (expected: number) =>
      api<DeleteLogsResult>("POST", `/api/logs/delete?${new URLSearchParams(filters)}`, {
        expected,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["logs"] }),
    // The count moved in between: refresh so the dialog can show the new one and ask again.
    onError: (err) => {
      if (err instanceof ApiError && err.code === "logs_changed")
        qc.invalidateQueries({ queryKey: ["logs"] });
    },
  });
}
