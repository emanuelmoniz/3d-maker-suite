// svg-to-pdfkit ships no types: only what the quote document uses.
declare module "svg-to-pdfkit" {
  interface Options {
    width?: number;
    height?: number;
    preserveAspectRatio?: string;
    /** What an `<image href>` becomes: a path, a data URL or the image itself. */
    imageCallback?: (link: string) => string | Buffer;
    fontCallback?: (family: string, bold: boolean, italic: boolean) => string;
    warningCallback?: (warning: string) => void;
  }
  export default function SVGtoPDF(
    doc: PDFKit.PDFDocument,
    svg: string,
    x: number,
    y: number,
    options?: Options,
  ): void;
}
