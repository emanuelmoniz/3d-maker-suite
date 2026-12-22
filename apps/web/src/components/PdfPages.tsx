import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/** pdf.js, loaded the first time a PDF is shown: only the pages that preview one pay for it. */
const loadPdfJs = async () => {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
};

/** Puts a canvas pdf.js drew into the page's box. */
function Canvas({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.replaceChildren(canvas);
  }, [canvas]);
  return <div ref={ref} />;
}

/**
 * A PDF's pages drawn on canvases, one under the other at the box's width (6.4.0 Step 22a): the
 * same on every browser, a phone's too, where an inline PDF viewer may not exist. Since 6.5.0
 * Step 8: `zoom` (1 = the box's width), and `overlay`, drawn over each page in a box of the page's
 * size, for the template editor's section outlines.
 */
export function PdfPages({
  data,
  label,
  zoom = 1,
  overlay,
  onPages,
}: {
  data: ArrayBuffer | undefined;
  label: string;
  zoom?: number;
  overlay?: (page: number) => ReactNode;
  /** The number of pages, once drawn. */
  onPages?: (pages: number) => void;
}) {
  const { t } = useTranslation();
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [failed, setFailed] = useState(false);
  const told = useRef(onPages);
  told.current = onPages;

  useEffect(() => {
    if (!data) return;
    let stop = false;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        // A copy: pdf.js hands the buffer to its worker, which empties the one it was given.
        const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) });
        const doc = await task.promise;
        const drawn: HTMLCanvasElement[] = [];
        for (let i = 1; i <= doc.numPages && !stop; i++) {
          const page = await doc.getPage(i);
          // Sharp on a high-density screen; CSS scales it down to the box.
          const viewport = page.getViewport({ scale: 1.5 * (window.devicePixelRatio || 1) });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = "block h-auto w-full rounded-md bg-white border border-border";
          canvas.setAttribute("role", "img");
          canvas.setAttribute(
            "aria-label",
            t("common:pdf.page", { label, page: i, pages: doc.numPages }),
          );
          await page.render({ canvas, viewport }).promise;
          drawn.push(canvas);
        }
        await task.destroy();
        if (stop) return;
        setCanvases(drawn);
        setFailed(false);
        told.current?.(drawn.length);
      } catch {
        if (!stop) setFailed(true);
      }
    })();
    return () => {
      stop = true;
    };
  }, [data, label, t]);

  return (
    <div className="grid gap-2">
      <div
        className="grid gap-3"
        data-pages={canvases.length}
        style={zoom === 1 ? undefined : { width: `${zoom * 100}%` }}
      >
        {canvases.map((canvas, i) => (
          // The pages of one PDF, in order: the index is the page.
          <div key={i} className="relative">
            <Canvas canvas={canvas} />
            {overlay && <div className="absolute inset-0">{overlay(i)}</div>}
          </div>
        ))}
      </div>
      {failed && (
        <p role="alert" className="text-bad">
          {t("common:pdf.error")}
        </p>
      )}
    </div>
  );
}
