import type { DocumentSectionBox } from "@3d-maker-suite/core";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import { PdfPages } from "../../../components/PdfPages.tsx";
import { cx } from "../../../lib/cx.ts";

/**
 * The live preview of the template editor (6.5.0 Step 8): the real PDF, its page count and zoom,
 * each section's box over it. A click on the page selects the section drawn there, the smallest
 * box under the pointer; the selected section is outlined wherever it is drawn. The outlines are a
 * pointer shortcut: the section list is the keyboard's way to the same sections.
 */

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export interface PreviewResult {
  data: ArrayBuffer;
  page: { width: number; height: number };
  boxes: DocumentSectionBox[];
}

export function TemplatePreview({
  result,
  label,
  busy,
  failed,
  invalid,
  selected,
  onSelect,
}: {
  result: PreviewResult | undefined;
  label: string;
  busy: boolean;
  failed: boolean;
  /** The draft can't be previewed as it is: the last preview stays, with a word why. */
  invalid: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const at = ZOOMS.indexOf(zoom as (typeof ZOOMS)[number]);

  // The selected section's first box comes into view inside the preview, if it scrolled away from
  // it. Only the preview's box scrolls: the page stays where the user is (`scrollIntoView` would
  // also scroll the page down to the preview).
  useEffect(() => {
    const box = scroller.current;
    if (!selected || !box) return;
    const el = box.querySelector(`[data-box="${CSS.escape(selected)}"]`);
    if (!el) return;
    const at = el.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    if (at.top < view.top || at.bottom > view.bottom) box.scrollTop += at.top - view.top - 12;
    if (at.left < view.left || at.right > view.right) box.scrollLeft += at.left - view.left - 12;
  }, [selected]);

  const overlay = (page: number) => {
    if (!result) return null;
    const { width: W, height: H } = result.page;
    // Biggest first, so a smaller box inside another is on top and takes the click.
    const here = result.boxes
      .filter((b) => b.page === page)
      .sort((a, b) => b.width * b.height - a.width * a.height);
    return (
      <div aria-hidden className="absolute inset-0">
        {here.map((b, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a pointer shortcut; the section list selects by keyboard
          <div
            // A section is drawn once per page at most; with columns, once in all.
            key={`${b.sectionId}-${i}`}
            data-box={b.sectionId}
            className={cx(
              "absolute cursor-pointer rounded-xs hover:bg-accent/10",
              b.sectionId === selected && "bg-accent/5 outline-2 outline-offset-2 outline-accent",
            )}
            style={{
              left: `${(b.x / W) * 100}%`,
              top: `${(b.y / H) * 100}%`,
              width: `${(b.width / W) * 100}%`,
              height: `${(Math.max(b.height, 2) / H) * 100}%`,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(b.sectionId);
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <section
      aria-label={t("settings:documents.templates.preview")}
      aria-busy={busy}
      className="grid content-start gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t("settings:documents.templates.preview")}</h2>
        <div className="flex items-center gap-1">
          {pages > 0 && (
            <span className="mr-2 text-sm text-muted" data-testid="preview-pages">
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
      </div>
      <p className="text-muted">{t("settings:documents.editor.preview.hint")}</p>
      {failed ? (
        <p role="alert" className="text-bad">
          {t("settings:documents.templates.previewError")}
        </p>
      ) : invalid ? (
        <p role="status" className="text-warn">
          {t("settings:documents.editor.preview.invalid")}
        </p>
      ) : (
        !result && <p className="text-muted">{t("settings:documents.templates.previewing")}</p>
      )}
      <div
        ref={scroller}
        className="max-h-[calc(100vh-12rem)] overflow-auto rounded-md border border-border bg-surface-2 p-3"
      >
        <PdfPages
          data={result?.data}
          label={label}
          zoom={zoom}
          overlay={overlay}
          onPages={setPages}
        />
      </div>
    </section>
  );
}
