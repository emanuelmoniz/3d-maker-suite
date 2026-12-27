import type {
  AiConnection,
  AiConnectionInput,
  AiConnectionPatch,
  AiConnectionProbe,
  AiModelsProbe,
  AiModelsResult,
  AiStatus,
  AiTestResult,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";
import { useCan } from "./auth.ts";

// The AI connections (ADR-0031, 6.9.0 Step 2). Every mutation refreshes the whole `ai` group:
// the page's table and the status a page with an AI button reads.

/** What the dialog saves: every field, and `apiKey` left out keeps the stored key, `null` removes it. */
export type AiConnectionForm = AiConnectionPatch &
  Pick<AiConnectionInput, "name" | "protocol" | "baseUrl" | "model" | "readsImages">;

/** Whether AI help shows: off while loading, without the right, or with the switch off. */
export function useAiStatus() {
  const may = useCan("ai.use");
  const { data } = useQuery({
    queryKey: ["ai", "status"],
    queryFn: () => api<AiStatus>("GET", "/api/ai/status"),
    enabled: may,
  });
  return { enabled: may && !!data?.enabled, connections: data?.connections ?? [] };
}

export const useAiConnections = () =>
  useQuery({
    queryKey: ["ai", "connections"],
    queryFn: () => api<AiConnection[]>("GET", "/api/ai/connections"),
  });

/** Create (no `id`) or patch; `apiKey` left out keeps the stored key, `null` removes it. */
export function useSaveAiConnection(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: AiConnectionForm) =>
      id
        ? api<AiConnection>("PATCH", `/api/ai/connections/${id}`, v)
        : api<AiConnection>("POST", "/api/ai/connections", v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

/** The row's "Make default": this one becomes the default, the others stop being. */
export function useMakeAiDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<AiConnection>("PATCH", `/api/ai/connections/${id}`, { isDefault: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

export function useDeleteAiConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>("DELETE", `/api/ai/connections/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

/** One short question against the form's values; the stored key only for its own origin. */
export function useTestAiConnection() {
  return useMutation({
    mutationFn: (v: AiConnectionProbe) => api<AiTestResult>("POST", "/api/ai/connections/test", v),
  });
}

/** The models list: like the test, but `model` is optional (the form may still be empty). */
export function useAiModels() {
  return useMutation({
    mutationFn: (v: AiModelsProbe) => api<AiModelsResult>("POST", "/api/ai/connections/models", v),
  });
}
