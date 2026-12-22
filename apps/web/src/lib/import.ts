import type {
  ImportApply,
  ImportEntity,
  ImportPreview,
  ImportResult,
  ImportTemplate,
  ReviewEntity,
  ReviewedType,
  SheetFormat,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Builds the template on the server (translated texts go along) and saves it as `filename`. */
export const useTemplate = (entity: ImportEntity, kind: "template" | "export" = "template") =>
  useMutation({
    mutationFn: async (v: { filename: string; body: ImportTemplate; format: SheetFormat }) => {
      const res = await fetch(`/api/import/${entity}/${kind}?format=${v.format}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(v.body),
      });
      if (!res.ok) throw new Error(`template failed: ${res.status}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = v.filename;
      a.click();
      URL.revokeObjectURL(a.href);
    },
  });

/** Downloads a file the server builds whole, as it is (a templates export, 6.7.0 Step 4). */
export const useFileExport = (path: string) =>
  useMutation({
    mutationFn: async (v: { filename: string }) => {
      const res = await fetch(`${path}/export`);
      if (!res.ok) throw new Error(`export failed: ${res.status}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = v.filename;
      a.click();
      URL.revokeObjectURL(a.href);
    },
  });

/** Uploads a file for review. `labels` are the translated headers, so they map back to columns. */
export const usePreview = (entity: ImportEntity) =>
  useMutation({
    mutationFn: (v: { file: File; labels: Record<string, string> }) =>
      api<ImportPreview>(
        "POST",
        `/api/import/${entity}/preview?labels=${encodeURIComponent(JSON.stringify(v.labels))}&fileName=${encodeURIComponent(v.file.name)}`,
        // The browser's own type for a .csv depends on the OS, so the extension decides.
        new Blob([v.file], {
          type: /\.csv$/i.test(v.file.name)
            ? "text/csv"
            : /\.json$/i.test(v.file.name)
              ? "application/json"
              : XLSX,
        }),
      ),
  });

/**
 * What an integration (or an uploaded slicer zip) offers for one type, read when the page opens.
 * It never refetches on its own: a new read is a new review, and the decisions made so far go.
 */
export const useSourcePreview = (
  source: "integration" | "zip",
  id: string,
  type: ReviewedType,
  /** Prints only: the dates to read; none = since the last sync. `waiting`: what a sync left. */
  range: { from?: string; to?: string; waiting?: string } = {},
) =>
  useQuery({
    queryKey: ["import-source", source, id, type, range.from, range.to, range.waiting],
    queryFn: () => {
      const q = new URLSearchParams();
      if (range.from) q.set("from", range.from);
      if (range.to) q.set("to", range.to);
      if (range.waiting) q.set("waiting", "1");
      return api<ImportPreview>(
        "POST",
        source === "zip"
          ? `/api/slicer-zip/${id}/${type}`
          : `/api/import/integration/${id}/${type}?${q}`,
      );
    },
    retry: false,
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const useApply = (entity: ReviewEntity) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: ImportApply) => api<ImportResult>("POST", `/api/import/${entity}/apply`, v),
    // An import can touch any list (and adds a backup), so everything is refetched. Not awaited:
    // the caller's own `onSuccess` must run before a refetched review replaces the table.
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });
};
