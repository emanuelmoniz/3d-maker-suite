import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./Button.tsx";
import { PdfPages } from "./PdfPages.tsx";

/** The template editor's zoom steps (6.5.0 Step 8), the same here (Step 26e). */
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

/**
 * A PDF shown on the page itself (Step 26e), as the template editor's preview shows one: the pages
 * at the box's width in a scroller, centered and at most `max-w-4xl`, with the editor's zoom row
 * above. No section boxes: this only shows a finished document, never edits one.
 */
export function PdfPreview({
  data,
  label,
  busy,
  failed,
}: {
  data: ArrayBuffer | undefined;
  label: string;
  /** The bytes are loading: the box says so above the pages. */
  busy: boolean;
  /** The bytes could not be fetched: the box says so, and the download still works. */
  failed: boolean;
}) {
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState(0);
  const at = ZOOMS.indexOf(zoom as (typeof ZOOMS)[number]);
  return (
    <section
      aria-label={t("costs:document.preview")}
      aria-busy={busy}
      className="grid content-start gap-2"
    >
      <div className="flex items-center gap-1">
        {pages > 0 && (
          <span className="mr-2 text-sm text-muted">
            {t("settings:documents.editor.preview.pages", { count: pages })}
          </span>
        )}
        <Button
          variant="ghost"
          className="size-10 px-0"
          aria-label={t("settings:documents.editor.preview.zoomOut")}
          disabled={at <= 0}
          onClick={() => setZoom(ZOOMS[Math.max(0, at - 1)] ?? 1)}
        >
          <ZoomOut className="size-5" aria-hidden />
        </Button>
        <span className="w-12 text-center text-sm tabular-nums" aria-live="polite">
          {t("settings:documents.editor.preview.zoom", { percent: Math.round(zoom * 100) })}
        </span>
        <Button
          variant="ghost"
          className="size-10 px-0"
          aria-label={t("settings:documents.editor.preview.zoomIn")}
          disabled={at >= ZOOMS.length - 1}
          onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, at + 1)] ?? 1)}
        >
          <ZoomIn className="size-5" aria-hidden />
        </Button>
        <Button
          variant="ghost"
          className="size-10 px-0"
          aria-label={t("settings:documents.editor.preview.fit")}
          title={t("settings:documents.editor.preview.fit")}
          disabled={zoom === 1}
          onClick={() => setZoom(1)}
        >
          <Maximize2 className="size-5" aria-hidden />
        </Button>
      </div>
      {failed ? (
        <p role="alert" className="text-bad">
          {t("costs:document.previewError")}
        </p>
      ) : (
        busy && (
          <p role="status" className="text-muted">
            {t("costs:document.previewLoading")}
          </p>
        )
      )}
      <div className="mx-auto w-full max-w-4xl">
        <div className="max-h-[calc(100vh-12rem)] overflow-auto rounded-md border border-border bg-surface-2 p-3">
          <PdfPages data={data} label={label} zoom={zoom} onPages={setPages} />
        </div>
      </div>
    </section>
  );
}
