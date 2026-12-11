/// <reference path="../../svg-to-pdfkit.d.ts" />
import type { DocumentLogoSize } from "@3d-maker-suite/core";
import SVGtoPDF from "svg-to-pdfkit";
import type { Box } from "./flow.ts";
import type { Align } from "./textLayout.ts";

/** The company logo (ADR-0025) or an uploaded image (6.5.0 Step 10): PNG, JPEG or SVG. */
export interface Logo {
  data: Buffer;
  type: "png" | "jpg" | "svg";
}

const MM = 72 / 25.4;
/** An automatic logo fits in here and is never enlarged. */
const LOGO = { width: 180, height: 70 };
/** A logo given a size never goes past its column, nor this high. */
const LOGO_MAX_HEIGHT = 60 * MM;

/** An SVG's width ÷ height, from its `viewBox` or its `width` and `height`; null if it says neither. */
export function svgRatio(svg: string) {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? "";
  const attr = (name: string) =>
    new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(root)?.[1];
  const box = attr("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (box?.length === 4 && (box[2] ?? 0) > 0 && (box[3] ?? 0) > 0)
    return (box[2] as number) / (box[3] as number);
  const w = Number.parseFloat(attr("width") ?? "");
  const h = Number.parseFloat(attr("height") ?? "");
  return w > 0 && h > 0 ? w / h : null;
}

/**
 * The logo's drawn size: automatic fits `LOGO` (a raster logo is never enlarged), a set size gives
 * that side and the other follows `ratio`; then both shrink together to fit `column` wide and
 * `LOGO_MAX_HEIGHT` high.
 */
export function logoBox(
  natural: { width: number; height: number },
  size: DocumentLogoSize | null,
  column: number,
  enlarge: boolean,
) {
  const ratio = natural.width / natural.height;
  let w: number;
  let h: number;
  if (!size) {
    const scale = Math.min(LOGO.width / natural.width, LOGO.height / natural.height);
    w = natural.width * (enlarge ? scale : Math.min(scale, 1));
    h = w / ratio;
  } else if (size.by === "width") {
    w = size.mm * MM;
    h = w / ratio;
  } else {
    h = size.mm * MM;
    w = h * ratio;
  }
  const fit = Math.min(1, column / w, (size ? LOGO_MAX_HEIGHT : LOGO.height) / h);
  return { width: w * fit, height: h * fit };
}

/**
 * Only images inside the SVG (`data:` PNG or JPEG) are drawn: a link to a file or a URL gives an
 * empty image, which PDFKit refuses and the logo goes on without.
 */
const svgImage = (link: string) => {
  const m = /^data:image\/(png|jpe?g);base64,(.*)$/is.exec(link.trim());
  return m?.[2] ? Buffer.from(m[2].replace(/\s+/g, ""), "base64") : Buffer.alloc(0);
};

type ImageSize = { width: number; height: number };

/**
 * The logo as a box `width` wide (the column it sits in), aligned in it; null when it can't be
 * read, which is reported through `warn` and leaves the document without it.
 */
export function logoImageBox(
  doc: PDFKit.PDFDocument,
  logo: Logo,
  size: DocumentLogoSize | null,
  align: Align,
  width: number,
  warn: (message: string) => void,
): Box | null {
  try {
    const at = (x: number, w: number) =>
      align === "right" ? x + width - w : align === "center" ? x + (width - w) / 2 : x;
    if (logo.type === "svg") {
      const svg = logo.data.toString("utf8");
      const ratio = svgRatio(svg) ?? LOGO.width / LOGO.height;
      const box = logoBox({ width: ratio, height: 1 }, size, width, true);
      return {
        height: box.height,
        spaceBefore: 0,
        draw(x, y) {
          try {
            SVGtoPDF(doc, svg, at(x, box.width), y, {
              ...box,
              preserveAspectRatio: `${align === "right" ? "xMax" : align === "center" ? "xMid" : "xMin"}YMin meet`,
              imageCallback: svgImage,
              fontCallback: (_family: string, bold: boolean) => (bold ? "Inter-SemiBold" : "Inter"),
              warningCallback: (w: string) => warn(`image: ${w}`),
            });
          } catch (e) {
            warn(`image left out: ${(e as Error).message}`);
          }
        },
      };
    }
    // In PDFKit, not in its types: the picture's size, before it is drawn.
    const img = (doc as unknown as { openImage(src: Buffer): ImageSize }).openImage(logo.data);
    const box = logoBox(img, size, width, false);
    return {
      height: box.height,
      spaceBefore: 0,
      draw(x, y) {
        doc.image(logo.data, at(x, box.width), y, box);
      },
    };
  } catch (e) {
    warn(`image left out: ${(e as Error).message}`);
    return null;
  }
}
