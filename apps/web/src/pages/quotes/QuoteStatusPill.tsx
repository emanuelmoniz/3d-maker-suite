import type { QuoteStatus } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { Badge, type BadgeTone } from "../../components/Badge.tsx";

/** Each status's label key (6.5.0 Step 6c), written out in full so `pnpm i18n:check` sees them. */
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  open: "costs:saved.status.open",
  sent: "costs:saved.status.sent",
  accepted: "costs:saved.status.accepted",
  canceled: "costs:saved.status.canceled",
  expired: "costs:saved.status.expired",
};

const TONES: Record<QuoteStatus, BadgeTone> = {
  open: "neutral",
  sent: "accent",
  accepted: "ok",
  canceled: "bad",
  expired: "warn",
};

/** A quote's status as a pill, for the Quotes table. */
export function QuoteStatusPill({ status }: { status: QuoteStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONES[status]}>{t(QUOTE_STATUS_LABELS[status])}</Badge>;
}
