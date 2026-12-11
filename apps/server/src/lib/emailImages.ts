import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {
  EmailImage,
  EmailImageResolver,
  EmailImageSource,
  MailAttachment,
} from "@3d-maker-suite/core";

/**
 * The images an email shows (6.5.0 Step 11, ADR-0026): sent with it as inline attachments, which
 * its HTML names by `cid:`, so a local install needs no public address for them. For now the
 * company logo, and since Step 10 the images uploaded for templates. Email clients don't show SVG
 * (Gmail, Outlook): an SVG is sent as a PNG, drawn by resvg, which is loaded only when an email
 * needs it.
 */

const FONT = fileURLToPath(new URL("../../assets/fonts/Inter-Regular.ttf", import.meta.url));
/** An SVG drawn twice its size, for sharp screens, and never wider than this. */
const SVG_ZOOM = 2;
const SVG_MAX = 1600;

interface Loaded {
  data: Buffer;
  type: "png" | "jpg";
  /** The size the picture means, in CSS pixels. */
  width: number;
  height: number;
}

/** A PNG's or JPEG's size from its header; null when it isn't one. */
export function imageSize(data: Buffer): { width: number; height: number } | null {
  if (data.length > 24 && data.readUInt32BE(0) === 0x89504e47)
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) return null;
      const marker = data[i + 1] as number;
      const length = data.readUInt16BE(i + 2);
      // Start of frame: baseline, progressive and the rest, not DHT (c4), JPG (c8) or DAC (cc).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { height: data.readUInt16BE(i + 5), width: data.readUInt16BE(i + 7) };
      i += 2 + length;
    }
  }
  return null;
}

async function svgToPng(svg: Buffer): Promise<Loaded> {
  const { Resvg } = await import("@resvg/resvg-js");
  const font = { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "Inter" };
  const probe = new Resvg(svg, { font });
  const { width, height } = probe;
  const zoom = Math.min(SVG_ZOOM, SVG_MAX / Math.max(1, width));
  const png = new Resvg(svg, { font, fitTo: { mode: "zoom", value: zoom } }).render().asPng();
  return { data: png, type: "png", width, height };
}

const cache = new Map<string, Loaded>();

/** An image file as an email can show it, or null when there is none or it can't be read. */
async function loadImage(file: string | null | undefined, log?: Log): Promise<Loaded | null> {
  if (!file) return null;
  try {
    const st = statSync(file);
    const key = `${file}:${st.mtimeMs}:${st.size}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const data = readFileSync(file);
    let loaded: Loaded | null;
    if (file.endsWith(".svg")) loaded = await svgToPng(data);
    else {
      const size = imageSize(data);
      loaded = size ? { data, type: file.endsWith(".png") ? "png" : "jpg", ...size } : null;
    }
    if (!loaded || loaded.width < 1 || loaded.height < 1) return null;
    for (const k of cache.keys()) if (k.startsWith(`${file}:`)) cache.delete(k);
    cache.set(key, loaded);
    return loaded;
  } catch (err) {
    // The email goes without the image rather than not at all.
    log?.warn({ err }, "an image can't go in the email");
    return null;
  }
}

type Log = { warn: (o: object, m: string) => void };

/** The Content-ID an image is attached by: the logo's, or one per uploaded image. */
const cidOf = (source: EmailImageSource) =>
  source === "companyLogo" ? "company-logo" : `image-${source.slice("image:".length, -4)}`;

/**
 * The images of `dataDir` for `renderEmail` (`resolve`), and the attachments for those an email
 * used: the company logo, and the uploaded images in `sources` (6.5.0 Step 10: those the email's
 * content names, `uploadedImagesIn`). `alt`: what the reader sees with the logo blocked (the
 * company's name); an uploaded image has none of its own, so it is left empty, as decoration.
 */
export async function loadEmailImages(
  dataDir: string,
  o: { alt: string; log?: Log; sources?: readonly string[] },
) {
  const loaded = new Map<EmailImageSource, Loaded>();
  if (dataDir) {
    // Loaded here, not at the top: the alerts' channels use this module, and the branding routes
    // reach them through the integrations.
    const { brandingFile } = await import("../routes/branding.ts");
    const { templateImageFile } = await import("./templateImages.ts");
    const wanted: EmailImageSource[] = ["companyLogo", ...(o.sources ?? [])];
    for (const source of new Set(wanted)) {
      const file =
        source === "companyLogo"
          ? brandingFile(dataDir, "company-logo")
          : templateImageFile(dataDir, source);
      const image = await loadImage(file, o.log);
      if (image) loaded.set(source, image);
    }
  }
  const resolve: EmailImageResolver = (source) => {
    const image = loaded.get(source);
    return image
      ? ({
          src: `cid:${cidOf(source)}`,
          width: image.width,
          height: image.height,
          alt: source === "companyLogo" ? o.alt : "",
        } satisfies EmailImage)
      : null;
  };
  const attachments = (used: readonly EmailImageSource[]): MailAttachment[] =>
    [...new Set(used)].flatMap((source) => {
      const image = loaded.get(source);
      return image
        ? [
            {
              filename: `${source === "companyLogo" ? "logo" : cidOf(source)}.${image.type}`,
              content: image.data,
              contentType: image.type === "png" ? "image/png" : "image/jpeg",
              cid: cidOf(source),
            },
          ]
        : [];
    });
  return { resolve, attachments };
}
