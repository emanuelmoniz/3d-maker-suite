import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseCode } from "@3d-maker-suite/core";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { prepareZXingModule as prepareReader } from "zxing-wasm/reader";
import { prepareZXingModule as prepareWriter, writeBarcode } from "zxing-wasm/writer";
import { crop, decode, decodeBox, decodePhoto, type Pixels } from "./decode.ts";

// Node has no fetch for the app's wasm URL: both modules load their wasm from node_modules.
const require = createRequire(import.meta.url);
const wasm = (path: string) => {
  const b = readFileSync(require.resolve(path));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

beforeAll(async () => {
  prepareReader({ overrides: { wasmBinary: wasm("zxing-wasm/reader/zxing_reader.wasm") } });
  prepareWriter({ overrides: { wasmBinary: wasm("zxing-wasm/writer/zxing_writer.wasm") } });
});

/** A code as the writer draws it, `scale` px per module, on white with a quiet zone, as RGBA. */
async function draw(text: string, format: string, scale = 3): Promise<Pixels> {
  const { symbol, error } = await writeBarcode(text, { format: format as "QRCode" });
  if (error) throw new Error(error);
  const pad = 10 * scale;
  const width = symbol.width * scale + pad * 2;
  const height = symbol.height * scale + pad * 2;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < symbol.height * scale; y++) {
    for (let x = 0; x < symbol.width * scale; x++) {
      const v = symbol.data[Math.floor(y / scale) * symbol.width + Math.floor(x / scale)] ?? 255;
      const i = ((y + pad) * width + x + pad) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  }
  return { data, width, height };
}

/** `img` placed at (x, y) on a larger light-gray canvas. */
function place(img: Pixels, width: number, height: number, x: number, y: number): Pixels {
  const data = new Uint8ClampedArray(width * height * 4).fill(200);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (let row = 0; row < img.height; row++) {
    const from = row * img.width * 4;
    data.set(img.data.subarray(from, from + img.width * 4), ((y + row) * width + x) * 4);
  }
  return { data, width, height };
}

describe("decode", () => {
  it("reads a Code 128 holding a gtin", async () => {
    const hit = await decode(await draw("6977252427500", "Code128"));
    expect(hit?.format).toBe("Code128");
    expect(parseCode(hit?.text ?? "")).toEqual({ kind: "gtin", code: "06977252427500" });
  });

  it("reads an EAN-13", async () => {
    const hit = await decode(await draw("6977252400022", "EAN13"));
    expect(hit?.format).toBe("EAN13");
    expect(parseCode(hit?.text ?? "")).toEqual({ kind: "gtin", code: "06977252400022" });
  });

  it("reads a QR code's text as other", async () => {
    const hit = await decode(await draw("A01-R3-1.75-1000-SPLFREE", "QRCode", 6));
    expect(hit?.format).toBe("QRCode");
    expect(parseCode(hit?.text ?? "")).toEqual({ kind: "other", code: "A01-R3-1.75-1000-SPLFREE" });
  });

  it("refuses a 13-digit Code 128 with a wrong check digit", async () => {
    expect(await decode(await draw("6977252427501", "Code128"))).toBeNull();
  });

  it("finds a code off-center in a larger photo", async () => {
    const code = await draw("6977252427500", "Code128", 2);
    const photo = place(code, code.width * 4, code.height * 6, code.width * 2, code.height * 4);
    expect((await decodePhoto(photo))?.text).toBe("06977252427500");
  });
});

describe("the real label", () => {
  const fixture = fileURLToPath(new URL("./fixtures/bambu-plum-label.jpg", import.meta.url));

  /**
   * The user's phone photo of a Bambu Lab refill box (the barcode slightly out of focus), stored
   * at 2,000 px as the photo input scales a photo (`PhotoScan`'s `MAX_SIDE`), as RGBA. Shot at
   * 4096 x 3072: the boxes below are in those pixels.
   */
  async function photo(): Promise<Pixels> {
    const { data, info } = await sharp(fixture)
      .resize({ width: 2000, height: 2000, fit: "inside" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
  }

  /** A box of the 2,000 px photo, given in the 4096 px original's pixels. */
  const box = (img: Pixels, x: number, y: number, w: number, h: number) => {
    const s = img.width / 4096;
    return crop(img, x * s, y * s, w * s, h * s);
  };

  it("decodes the barcode cropped from the photo", async () => {
    const img = await photo();
    expect((await decode(box(img, 1400, 2100, 1500, 400)))?.text).toBe("06977252427500");
  });

  it("finds the barcode in the whole photo through the photo search", async () => {
    expect((await decodePhoto(await photo()))?.text).toBe("06977252427500");
  });

  it("decodes a marked box that reads only scaled up", async () => {
    const marked = box(await photo(), 1462, 2100, 1589, 380);
    // As it is, the box doesn't read; scaled up it does.
    expect(await decode(marked)).toBeNull();
    expect((await decodeBox(marked))?.text).toBe("06977252427500");
  });
});
