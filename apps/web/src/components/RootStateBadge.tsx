import type { Root } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { Badge } from "./Badge.tsx";

const LABELS = {
  offline: "common:rootState.offline",
  missing: "common:rootState.missing",
  unshared: "common:rootState.unshared",
} as const;

/**
 * What a root's disk means for it (Plan 6.3.0 Step 5): "Rescanned only" on a network share, where
 * only the scheduled rescan sees changes made elsewhere, and "Read-only" on a read-only mount.
 */
export function RootMountBadges({ mount }: { mount: Root["mount"] }) {
  const { t } = useTranslation();
  if (!mount || (!mount.share && !mount.readOnly)) return null;
  return (
    <>
      {mount.share && <Badge tone="warn">{t("common:rootMount.share")}</Badge>}
      {mount.readOnly && <Badge tone="warn">{t("common:rootMount.readOnly")}</Badge>}
    </>
  );
}

/**
 * "Offline" (its device isn't connected: last known data), "Not shared on the device" (also last
 * known data) or "Missing" for a root or a project in one (ADR-0014); nothing when it's there.
 */
export function RootStateBadge({ state }: { state: Root["state"] }) {
  const { t } = useTranslation();
  if (state === "ok") return null;
  return <Badge tone={state === "missing" ? "bad" : "warn"}>{t(LABELS[state])}</Badge>;
}
