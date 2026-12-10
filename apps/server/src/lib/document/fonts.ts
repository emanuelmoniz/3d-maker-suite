import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Inter (OFL, `assets/fonts`): €, accents and Latin Extended, which the PDF standard fonts lack. The
// only font for now (6.5.0, decided with the user).
const FONTS = fileURLToPath(new URL("../../../assets/fonts/", import.meta.url));
type Face = "regular" | "semibold" | "italic" | "semiboldItalic";
let fonts: Record<Face, Buffer> | undefined;

export const FONT_NAMES: Record<Face, string> = {
  regular: "Inter",
  semibold: "Inter-SemiBold",
  italic: "Inter-Italic",
  semiboldItalic: "Inter-SemiBoldItalic",
};

/** Registers the faces on `doc`, read once per process. */
export function registerFonts(doc: PDFKit.PDFDocument) {
  fonts ??= {
    regular: readFileSync(join(FONTS, "Inter-Regular.ttf")),
    semibold: readFileSync(join(FONTS, "Inter-SemiBold.ttf")),
    italic: readFileSync(join(FONTS, "Inter-Italic.ttf")),
    semiboldItalic: readFileSync(join(FONTS, "Inter-SemiBoldItalic.ttf")),
  };
  for (const [face, name] of Object.entries(FONT_NAMES))
    doc.registerFont(name, fonts[face as Face]);
}

export const faceOf = (bold: boolean, italic: boolean) =>
  FONT_NAMES[bold ? (italic ? "semiboldItalic" : "semibold") : italic ? "italic" : "regular"];

/** What PDFKit keeps of the current font, and doesn't type. */
interface FontMetrics {
  ascender: number;
  descender: number;
  lineGap: number;
}

/**
 * A face's vertical measures at `size`: how far its baseline is under the line's top, and the
 * line's height, as PDFKit counts them when it wraps text (`lineGap` added by the caller).
 */
export function metricsOf(doc: PDFKit.PDFDocument, face: string, size: number) {
  doc.font(face).fontSize(size);
  const f = (doc as unknown as { _font: FontMetrics })._font;
  return {
    ascent: (f.ascender / 1000) * size,
    height: doc.currentLineHeight(true),
  };
}
