import { useQuery, useQueryClient } from "@tanstack/react-query";

/** What the shell overlay says while the server is away; null = no overlay. */
export type ServerState =
  | { kind: "stopped" }
  /** Uninstall… (6.3.0 Step 8f): the app stopped and its removal runs. */
  | { kind: "uninstalled" }
  | {
      kind: "restarting";
      url: string;
      timedOut: boolean;
      /** A restore is applied at this start: the restored data has its own accounts. */
      restore?: boolean;
      /** In Docker a container that doesn't come back needs `docker compose up -d`. */
      docker?: boolean;
    }
  | { kind: "updating"; phase: "preparing" | "installing" | "slow" };

const KEY = ["server-state"];

export const useServerState = () =>
  useQuery<ServerState | null>({
    queryKey: KEY,
    queryFn: () => null,
    enabled: false,
    initialData: null,
  }).data;

export function useSetServerState() {
  const qc = useQueryClient();
  return (s: ServerState | null) => qc.setQueryData(KEY, s);
}
