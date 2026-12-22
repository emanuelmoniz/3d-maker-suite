import { useTranslation } from "react-i18next";
import { Badge, type BadgeTone } from "../../components/Badge.tsx";

const LABELS = {
  working: "printers:state.working",
  maintenance: "printers:state.maintenance",
  inop: "printers:state.inop",
  retired: "printers:state.retired",
} as const;

/** Translated name for the built-in states; custom states show as typed. */
export function useStateLabel() {
  const { t } = useTranslation();
  return (state: string) => (state in LABELS ? t(LABELS[state as keyof typeof LABELS]) : state);
}

const TONE: Record<string, BadgeTone> = {
  working: "ok",
  maintenance: "warn",
  inop: "bad",
};

export function StateBadge({ state }: { state: string }) {
  const label = useStateLabel();
  return <Badge tone={TONE[state] ?? "neutral"}>{label(state)}</Badge>;
}
