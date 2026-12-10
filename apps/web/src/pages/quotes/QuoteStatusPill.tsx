import type { QuoteStatus } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";

/** Each status's label key (6.5.0 Step 6c), written out in full so `pnpm i18n:check` sees them. */
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  open: "costs:saved.status.open",
  sent: "costs:saved.status.sent",
  accepted: "costs:saved.status.accepted",
  canceled: "costs:saved.status.canceled",
  expired: "costs:saved.status.expired",
};

const TONES: Record<QuoteStatus, string> = {
  open: "bg-surface-2 text-fg",
  sent: "bg-accent-soft text-accent",
  accepted: "bg-ok/15 text-ok",
  canceled: "bg-bad/15 text-bad",
  expired: "bg-warn/15 text-warn",
};

/** A quote's status as a pill, for the Quotes table. */
export function QuoteStatusPill({ status }: { status: QuoteStatus }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[status]}`}
    >
      {t(QUOTE_STATUS_LABELS[status])}
    </span>
  );
}
