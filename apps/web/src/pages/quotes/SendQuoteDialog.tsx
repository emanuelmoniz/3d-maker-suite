import type { Quote } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import { SendEmailDialog } from "../../components/SendEmailDialog.tsx";
import { useQuoteSendInfo, useSendQuote } from "../../lib/cost.ts";

/**
 * Send quote (6.4.0 Step 23): the quote's PDF by email, in the window an order's status email
 * shares since 6.6.0 Step 28c. Opened only while the document is up to date; the window's texts
 * name the quote, as its window always did.
 */
export function SendQuoteDialog({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const { t } = useTranslation();
  const info = useQuoteSendInfo(quote.id, true);
  const send = useSendQuote();
  if (info.data)
    return (
      <SendEmailDialog
        title={t("costs:send.title")}
        info={info.data}
        send={{
          mutate: (values, options) => send.mutate({ ...values, id: quote.id }, options),
          isPending: send.isPending,
          error: send.error,
        }}
        texts={{
          noValue: (names) => t("costs:send.noValue", { names }),
          noSmtp: t("costs:send.noSmtp"),
        }}
        onClose={onClose}
      />
    );
  return (
    <AddDialog open title={t("costs:send.title")} onClose={onClose}>
      <p
        role={info.isError ? "alert" : "status"}
        className={info.isError ? "text-bad" : "text-muted"}
      >
        {t(info.isError ? "costs:send.loadError" : "costs:send.loading")}
      </p>
    </AddDialog>
  );
}
