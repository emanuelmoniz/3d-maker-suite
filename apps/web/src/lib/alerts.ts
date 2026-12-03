import type {
  Alert,
  AlertHistoryItem,
  AlertKind,
  AlertWithDetail,
  ChannelInput,
  ChannelSettings,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "../components/DataTable.tsx";
import { api } from "./api.ts";
import { useCan } from "./auth.ts";
import { useListPage } from "./list.ts";

const ALERTS = ["alerts"];

export const useAlerts = () =>
  useQuery({
    queryKey: ALERTS,
    queryFn: () => api<Alert[]>("GET", "/api/alerts"),
    refetchInterval: 60_000,
  });

/** One alert with its detail (a sync log); loaded when the details are opened. */
export const useAlertDetail = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: [...ALERTS, id],
    queryFn: () => api<AlertWithDetail>("GET", `/api/alerts/${id}`),
    enabled,
  });

/** What the list shows under "needs attention": not snoozed, and not a success that was read. */
export const needsAttention = (a: Alert, now = Date.now()) =>
  !(a.snoozedUntil && Date.parse(a.snoozedUntil) > now) && !(a.severity === "success" && a.readAt);

export const useAlertHistory = (query: ListQuery) =>
  useListPage<AlertHistoryItem>([...ALERTS, "history"], "/api/alerts/history", query);

/** What the badge counts: alerts nobody has looked at, not snoozed. */
export const unreadCount = (alerts: Alert[] | undefined, now = Date.now()) =>
  (alerts ?? []).filter((a) => !a.readAt && !(a.snoozedUntil && Date.parse(a.snoozedUntil) > now))
    .length;

export function useAlertAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      id: string;
      action: "read" | "unread" | "unsnooze" | "undismiss" | "dismiss" | { snooze: number };
    }) =>
      api("PATCH", `/api/alerts/${v.id}`, {
        action: typeof v.action === "string" ? v.action : "snooze",
        days: typeof v.action === "string" ? undefined : v.action.snooze,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ALERTS }),
  });
}

/** Runs the server's check now (something was fixed), then refreshes the alerts. */
export function useEvaluateAlerts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("POST", "/api/alerts/evaluate"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ALERTS }),
  });
}

/** The channels the caller may set up: email with Settings → Emails, ntfy with Alerts settings. */
export function useChannels() {
  const alerts = useCan("settings.alerts");
  const emails = useCan("settings.emails");
  return useQuery({
    queryKey: ["alerts", "channels"],
    queryFn: () => api<ChannelSettings[]>("GET", "/api/alerts/channels"),
    enabled: alerts || emails,
  });
}

/** The condition kinds no enabled user gets (ADR-0016), for the Settings warning. */
export const useAlertCoverage = () =>
  useQuery({
    queryKey: ["alerts", "coverage"],
    queryFn: () => api<AlertKind[]>("GET", "/api/alerts/coverage"),
    enabled: useCan("settings.alerts"),
  });

export function useSaveChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; input: ChannelInput }) =>
      api("PUT", `/api/alerts/channels/${v.id}`, v.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts", "channels"] }),
  });
}

export const useTestChannel = () =>
  useMutation({
    mutationFn: (id: string) => api<{ ok: boolean }>("POST", `/api/alerts/channels/${id}/test`),
  });
