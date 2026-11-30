import type { UpdatesResponse } from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "./api.ts";
import { useCan } from "./auth.ts";
import { useSetServerState } from "./serverState.ts";

const KEY = ["updates"];

export const useUpdates = () => {
  const admin = useCan("settings.server");
  return useQuery({
    queryKey: KEY,
    queryFn: () => api<UpdatesResponse>("GET", "/api/updates"),
    enabled: admin,
  });
};

export function useCheckUpdates() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<UpdatesResponse>("POST", "/api/updates/check"),
    onSuccess: (v) => {
      qc.setQueryData(KEY, v);
      void qc.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

/** Docker: stages a rollback for the older image, or cancels it; the server keeps running. */
export function useDockerRollback() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    stage: useMutation({
      mutationFn: (backup: string) => api("POST", "/api/updates/rollback", { backup }),
      onSuccess: done,
    }),
    cancel: useMutation({
      mutationFn: () => api("DELETE", "/api/updates/rollback"),
      onSuccess: done,
    }),
  };
}

/** The health route on this origin; null while the server is away (a proxy error counts as away). */
export const health = () =>
  fetch("/api/health", { cache: "no-store" }).then(
    (r) => (r.ok ? (r.json() as Promise<{ version: string; startedAt: string }>) : null),
    () => null,
  );

/** The running version, from the public health route: the footer shows it to every role. */
export const useVersion = () =>
  useQuery({ queryKey: ["health"], queryFn: health, staleTime: Number.POSITIVE_INFINITY }).data
    ?.version;

/**
 * Update or rollback: the server backs up and hands over, then goes away while the launcher
 * installs and builds (ADR-0009). Waits for it to go down and come back; a new version reloads
 * the page, the same one means it went back (the history says why).
 */
export function useRunUpdate() {
  const qc = useQueryClient();
  const setServer = useSetServerState();
  const [phase, setPhaseOnly] = useState<"idle" | "preparing" | "installing" | "back" | "slow">(
    "idle",
  );
  // The shell overlay blocks the page while the server is away; idle and back close it.
  const setPhase = (p: typeof phase) => {
    setPhaseOnly(p);
    setServer(p === "idle" || p === "back" ? null : { kind: "updating", phase: p });
  };
  const run = useMutation({
    mutationFn: async (v: { tag: string } | { backup: string }) => {
      setPhase("preparing");
      const before = (await health())?.version;
      await api("POST", "tag" in v ? "/api/updates/apply" : "/api/updates/rollback", v);
      setPhase("installing");
      let down = false;
      // ponytail: 15 minutes, then the page stops waiting; the terminal shows the launcher.
      for (let i = 0; i < 450; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const up = await health();
        if (!up) down = true;
        else if (down || up.version !== before) {
          if (up.version !== before) return location.reload();
          await qc.invalidateQueries();
          return setPhase("back");
        }
      }
      setPhase("slow");
    },
    onError: () => setPhase("idle"),
  });
  return { ...run, phase };
}
