import { type Quote, quoteDocumentState } from "@3d-maker-suite/core";
import { Download, FileText } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { useCan } from "../../lib/auth.ts";
import { documentLabels, quoteDocumentUrl, useGenerateQuoteDocument } from "../../lib/cost.ts";
import { formatDateTime } from "../../lib/format.ts";

const download = (href: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = "";
  a.click();
};

/**
 * The saved quote's PDF (6.4.0 Step 22): made from what is saved, so only without unsaved changes.
 * Downloaded at once when made; a save after it asks to make it again.
 */
export function QuoteDocument({ quote, dirty }: { quote: Quote; dirty: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const mayWrite = useCan("costs");
  const generate = useGenerateQuoteDocument();
  const state = quoteDocumentState(quote);
  const url = quoteDocumentUrl(quote.id);
  const date = quote.documentAt ? formatDateTime(quote.documentAt) : "";
  return (
    <section aria-labelledby={`${id}-h`} className="mt-4 grid gap-2 border-t border-border pt-4">
      <h3 id={`${id}-h`} className="flex items-center gap-2 font-semibold">
        <FileText className="size-4" aria-hidden />
        {t("costs:document.heading")}
      </h3>
      <p className="text-muted">
        {state === "none"
          ? t("costs:document.none")
          : state === "stale"
            ? t("costs:document.stale", { date })
            : t("costs:document.fresh", { date })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {state === "fresh" && (
          <a
            href={url}
            download
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90"
          >
            <Download className="size-4" aria-hidden />
            {t("costs:document.download")}
          </a>
        )}
        {mayWrite && (
          <Button
            variant={state === "fresh" ? "secondary" : "primary"}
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
    </section>
  );
}
