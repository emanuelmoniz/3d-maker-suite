import { type Quote, quoteDocumentState, quoteSendState } from "@3d-maker-suite/core";
import { Download, Send } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { PdfPreview } from "../../components/PdfPreview.tsx";
import { useCan } from "../../lib/auth.ts";
import {
  documentLabels,
  quoteDocumentUrl,
  quoteName,
  useGenerateQuoteDocument,
  useQuoteDocumentFile,
  useQuoteSends,
} from "../../lib/cost.ts";
import { formatDateTime } from "../../lib/format.ts";
import { SendQuoteDialog } from "./SendQuoteDialog.tsx";

const download = (href: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = "";
  a.click();
};

/**
 * The saved quote's PDF (6.4.0 Step 22): made from what is saved, so only without unsaved changes.
 * Downloaded at once when made; a save after it asks to make it again. Once up to date it can be
 * sent by email, and the quote says when and to whom it last went (Step 23). Since Step 26e the
 * document itself shows here under the buttons. The page gives it its section and heading; this is
 * the content under them.
 */
export function QuoteDocument({ quote, dirty }: { quote: Quote; dirty: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const mayWrite = useCan("costs");
  const generate = useGenerateQuoteDocument();
  const [sending, setSending] = useState(false);
  const state = quoteDocumentState(quote);
  const fresh = state === "fresh";
  const sendState = quoteSendState(quote);
  const sends = useQuoteSends(quote.id, sendState !== "never").data ?? [];
  const last = sends[0];
  const url = quoteDocumentUrl(quote.id);
  const date = quote.documentAt ? formatDateTime(quote.documentAt) : "";
  const file = useQuoteDocumentFile(quote.id, quote.documentAt);
  return (
    <div className="grid gap-2">
      <p className="text-muted">
        {state === "none"
          ? t("costs:document.none")
          : state === "stale"
            ? t("costs:document.stale", { date })
            : t("costs:document.fresh", { date })}
      </p>
      {last && <p>{t("costs:send.sentOn", { date: formatDateTime(last.sentAt), to: last.to })}</p>}
      {sendState === "changed" && <p className="text-warn">{t("costs:send.changed")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {mayWrite && (
          <Button
            variant={fresh ? "secondary" : "primary"}
            disabled={dirty}
            busy={generate.isPending}
            aria-describedby={dirty ? `${id}-save-first` : undefined}
            onClick={() =>
              generate.mutate(
                { id: quote.id, labels: documentLabels(t) },
                { onSuccess: () => download(url) },
              )
            }
          >
            {t(state === "none" ? "costs:document.generate" : "costs:document.generateAgain")}
          </Button>
        )}
        {mayWrite && (
          <Button
            variant={fresh ? "primary" : "secondary"}
            disabled={dirty || !fresh}
            aria-describedby={dirty ? `${id}-save-first` : undefined}
            onClick={() => setSending(true)}
          >
            <Send className="size-4" aria-hidden />
            {t("costs:send.open")}
          </Button>
        )}
        {fresh ? (
          <a
            href={url}
            download
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90"
          >
            <Download className="size-4" aria-hidden />
            {t("costs:document.download")}
          </a>
        ) : (
          <Button disabled>
            <Download className="size-4" aria-hidden />
            {t("costs:document.download")}
          </Button>
        )}
        {mayWrite && dirty && (
          <span id={`${id}-save-first`} className="text-muted">
            {t("common:saveBar.saveFirst")}
          </span>
        )}
      </div>
      {generate.isError && (
        <p role="alert" className="text-bad">
          {t("costs:document.error")}
        </p>
      )}
      {quote.documentAt && (
        <PdfPreview
          data={file.data}
          label={quoteName(t, quote)}
          busy={file.isPending}
          failed={file.isError}
        />
      )}
      {sends.length > 1 && (
        <details>
          <summary className="w-fit cursor-pointer font-medium">
            {t("costs:send.history", { count: sends.length })}
          </summary>
          <ul className="mt-2 grid gap-2">
            {sends.map((s) => (
              <li key={s.id} className="grid rounded-md border border-border p-2">
                <span className="font-medium">
                  {s.userName
                    ? t("costs:send.historyBy", {
                        date: formatDateTime(s.sentAt),
                        name: s.userName,
                      })
                    : formatDateTime(s.sentAt)}
                </span>
                <span className="wrap-anywhere">{t("costs:send.historyTo", { to: s.to })}</span>
                {s.cc.length > 0 && (
                  <span className="wrap-anywhere">{t("costs:send.historyCc", { to: s.cc })}</span>
                )}
                {s.bcc.length > 0 && (
                  <span className="wrap-anywhere">{t("costs:send.historyBcc", { to: s.bcc })}</span>
                )}
                {s.fromAddress && (
                  <span className="wrap-anywhere">
                    {t("costs:send.historyFrom", {
                      from: s.fromName ? `${s.fromName} <${s.fromAddress}>` : s.fromAddress,
                    })}
                  </span>
                )}
                <span className="text-muted wrap-anywhere">
                  {s.templateName
                    ? t("costs:send.historySubjectTemplate", {
                        subject: s.subject,
                        template: s.templateName,
                      })
                    : s.subject}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {sending && <SendQuoteDialog quote={quote} onClose={() => setSending(false)} />}
    </div>
  );
}
