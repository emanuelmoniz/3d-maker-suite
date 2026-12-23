import { parseCode } from "@3d-maker-suite/core";
import { prepareZXingModule, type ReaderOptions, readBarcodes } from "zxing-wasm/reader";
// The app serves the wasm itself: the library's default (jsDelivr) breaks a server with no internet.
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

/**
 * Barcode decoding for the scan page (Step 25), loaded only through `import()` from there so the
 * main bundle doesn't carry it. Works on raw pixels (`ImageData`, or the same shape), so the photo
 * search runs in tests without a canvas.
 */

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith(".wasm") ? wasmUrl : prefix + path,
  },
});

/** RGBA pixels: an `ImageData`, or the same shape where there is none (node). */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** One brightness value per pixel. */
export type Gray = { data: Uint8ClampedArray; width: number; height: number };

/** A decoded code: `text` as Step 24's add path takes it, `format` as the reader named it. */
export type Decoded = { text: string; format: string };

const OPTIONS: ReaderOptions = {
  formats: ["Code128", "EAN13", "EAN8", "UPCA", "UPCE", "QRCode"],
  tryHarder: true,
  // A real label's Code 128 decoded only with one line (Step 25, item 1).
  minLineCount: 1,
  maxNumberOfSymbols: 4,
};

/** The reader's first code whose text `parseCode` accepts, `null` if none. */
async function read(image: Pixels): Promise<Decoded | null> {
  const results = await readBarcodes(image as ImageData, OPTIONS);
  for (const r of results) {
    if (!r.isValid || !r.text) continue;
    const parsed = parseCode(r.text, r.format === "UPCE" ? "UPC-E" : undefined);
    if (!parsed || parsed.kind === "invalid") continue;
    return { text: parsed.code, format: r.format };
  }
  return null;
}

/**
 * The first readable code in the image whose text `parseCode` accepts, `null` if none: read as it
 * is, then `enhance`d. A 13-digit Code 128 with a wrong check digit is refused; a UPC-E is handed
 * on expanded (its 14-digit gtin).
 */
export async function decode(image: Pixels): Promise<Decoded | null> {
  if (!image.width || !image.height) return null;
  return (await read(image)) ?? read(rgba(enhance(image)));
}

/**
 * The image in gray, stretched so its darkest 1 % is black and its brightest 1 % white, then
 * brightened (square root). In a phone photo slightly out of focus, a barcode's narrow white gaps
 * blur to gray and the reader takes them for bars; brightened, they read as gaps again. A real
 * Bambu Lab label read only so (Step 25's test).
 */
export function enhance(img: Pixels): Gray {
  const n = img.width * img.height;
  const data = new Uint8ClampedArray(n);
  const histogram = new Uint32Array(256);
  const at = (i: number) => img.data[i] ?? 0;
  for (let i = 0; i < n; i++) {
    const v = (at(i * 4) * 77 + at(i * 4 + 1) * 150 + at(i * 4 + 2) * 29) >> 8;
    data[i] = v;
    histogram[v] = (histogram[v] ?? 0) + 1;
  }
  // The brightness below which 1 % of the pixels lie, and above which 1 %.
  const clip = n * 0.01;
  let low = 0;
  let seen = histogram[0] ?? 0;
  while (low < 255 && seen <= clip) seen += histogram[++low] ?? 0;
  let high = 255;
  seen = histogram[255] ?? 0;
  while (high > 0 && seen <= clip) seen += histogram[--high] ?? 0;
  const span = Math.max(1, high - low);
  const curve = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++)
    curve[v] = 255 * Math.sqrt(Math.min(1, Math.max(0, (v - low) / span)));
  for (let i = 0; i < n; i++) data[i] = curve[data[i] ?? 0] ?? 0;
  return { data, width: img.width, height: img.height };
}

/** A gray image as RGBA, the shape the reader takes. */
export function rgba(gray: Gray): Pixels {
  const data = new Uint8ClampedArray(gray.data.length * 4);
  for (let i = 0; i < gray.data.length; i++) {
    const v = gray.data[i] ?? 0;
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  return { data, width: gray.width, height: gray.height };
}

/** Catmull-Rom's weight at distance `d`: its slight overshoot keeps a bar's edges sharp. */
function cubic(d: number): number {
  const x = Math.abs(d);
  if (x < 1) return 1.5 * x ** 3 - 2.5 * x ** 2 + 1;
  if (x < 2) return -0.5 * x ** 3 + 2.5 * x ** 2 - 4 * x + 2;
  return 0;
}

/** `lines` lines of `length` values, each scaled up `factor` times (along rows, or columns). */
function stretch(
  src: Uint8ClampedArray,
  lines: number,
  length: number,
  factor: number,
  horizontal: boolean,
): Uint8ClampedArray {
  const out = length * factor;
  const dst = new Uint8ClampedArray(lines * out);
  // The four source values and their weights are the same on every line.
  const first = new Int32Array(out);
  const weights = new Float32Array(out * 4);
  for (let o = 0; o < out; o++) {
    const at = (o + 0.5) / factor - 0.5;
    const start = Math.floor(at) - 1;
    first[o] = start;
    for (let k = 0; k < 4; k++) weights[o * 4 + k] = cubic(at - (start + k));
  }
  for (let line = 0; line < lines; line++) {
    for (let o = 0; o < out; o++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const i = Math.min(length - 1, Math.max(0, (first[o] ?? 0) + k));
        const value = src[horizontal ? line * length + i : i * lines + line] ?? 0;
        sum += (weights[o * 4 + k] ?? 0) * value;
      }
      dst[horizontal ? line * out + o : o * lines + line] = sum;
    }
  }
  return dst;
}

/** A gray image `factor` times larger (Catmull-Rom): a small marked box reads better bigger. */
export function upscale(img: Gray, factor: number): Gray {
  const width = img.width * factor;
  const rows = stretch(img.data, img.height, img.width, factor, true);
  return {
    data: stretch(rows, width, img.height, factor, false),
    width,
    height: img.height * factor,
  };
}
/** A rectangle of the image, clipped to it, as its own pixels. */
export function crop(img: Pixels, x: number, y: number, w: number, h: number): Pixels {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(img.width, Math.ceil(x + w));
  const y1 = Math.min(img.height, Math.ceil(y + h));
  const width = Math.max(0, x1 - x0);
  const height = Math.max(0, y1 - y0);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((y0 + row) * img.width + x0) * 4;
    data.set(img.data.subarray(from, from + width * 4), row * width * 4);
  }
  return { data, width, height };
}

/**
 * A photo's search (Step 25, item 4): the whole photo, then five horizontal bands a third of its
 * height with half overlap, then the center half. The first valid code wins.
 */
export async function decodePhoto(img: Pixels): Promise<Decoded | null> {
  const whole = await decode(img);
  if (whole) return whole;
  const band = img.height / 3;
  for (let i = 0; i < 5; i++) {
    const hit = await decode(crop(img, 0, (i * band) / 2, img.width, band));
    if (hit) return hit;
  }
  return decode(crop(img, img.width / 4, img.height / 4, img.width / 2, img.height / 2));
}

/** A marked box's upscaled tries stop at this size on the long side, to stay quick on a phone. */
const MAX_UPSCALED = 4096;

/**
 * A marked box (Step 25, item 4): `decode`d as it is, then `enhance`d and scaled up 2 and 3 times
 * while it stays under `MAX_UPSCALED`.
 */
export async function decodeBox(img: Pixels): Promise<Decoded | null> {
  const hit = await decode(img);
  if (hit || !img.width || !img.height) return hit;
  const gray = enhance(img);
  for (const factor of [2, 3]) {
    if (Math.max(img.width, img.height) * factor > MAX_UPSCALED) break;
    const bigger = await read(rgba(upscale(gray, factor)));
    if (bigger) return bigger;
  }
  return null;
}
