import { useEffect, useRef, useState } from "react";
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

/**
 * A PDF's pages drawn on canvases, one under the other at the box's width (6.4.0 Step 22a): the
 * same on every browser, a phone's too, where an inline PDF viewer may not exist.
 */
export function PdfPages({ data, label }: { data: ArrayBuffer | undefined; label: string }) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!data || !el) return;
    let stop = false;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        // A copy: pdf.js hands the buffer to its worker, which empties the one it was given.
        const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) });
        const doc = await task.promise;
        const canvases: HTMLCanvasElement[] = [];
        for (let i = 1; i <= doc.numPages && !stop; i++) {
          const page = await doc.getPage(i);
          // Sharp on a high-density screen; CSS scales it down to the box.
          const viewport = page.getViewport({ scale: 1.5 * (window.devicePixelRatio || 1) });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = "h-auto w-full rounded-sm bg-white shadow-sm";
          canvas.setAttribute("role", "img");
          canvas.setAttribute(
            "aria-label",
            t("common:pdf.page", { label, page: i, pages: doc.numPages }),
          );
          await page.render({ canvas, viewport }).promise;
          canvases.push(canvas);
        }
        await task.destroy();
        if (stop) return;
        el.replaceChildren(...canvases);
        setPages(canvases.length);
        setFailed(false);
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
      <div ref={box} className="grid gap-3" data-pages={pages} />
      {failed && (
        <p role="alert" className="text-bad">
          {t("common:pdf.error")}
        </p>
      )}
    </div>
  );
}
