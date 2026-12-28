import { Camera, ImageUp } from "lucide-react";
import { type ChangeEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";

/** A photo is read at most this many pixels on its long side. */
const MAX_SIDE = 2000;

type Box = { x0: number; y0: number; x1: number; y1: number };

/** A point of the pointer as fractions (0..1) of the element it is over. */
const fractionOf = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
};

/** The photo's pixels, scaled to at most `MAX_SIDE` on the long side. */
async function pixelsOf(file: File): Promise<{ image: ImageData; url: string } | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return {
    image: ctx.getImageData(0, 0, canvas.width, canvas.height),
    url: canvas.toDataURL("image/jpeg", 0.85),
  };
}

/**
 * A photo of the barcode (Step 25, item 4), which works on plain HTTP too. **Take a photo** opens a
 * phone's camera app, **Upload a photo** picks a picture it already has. The photo is searched
 * whole, in bands and in its center; nothing found, the user drags a box around the barcode and
 * Decode reads just that box. `before` is a button drawn before the two and `children` what follows
 * them on the line; the photo to mark shows under it all.
 */
export function PhotoScan({
  onCode,
  primary,
  before,
  children,
}: {
  onCode: (text: string) => Promise<void>;
  /** **Take a photo** is the page's main button: there is no live camera. */
  primary?: boolean;
  before?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const takeInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<{ image: ImageData; url: string } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [missed, setMissed] = useState(false);
  const dragging = useRef(false);

  const onFile = async (file: File) => {
    setBusy(true);
    setMissed(false);
    setPhoto(null);
    setBox(null);
    try {
      const read = await pixelsOf(file);
      if (!read) return setMissed(true);
      const { decodePhoto } = await import("./decode.ts");
      const hit = await decodePhoto(read.image).catch(() => null);
      if (hit) await onCode(hit.text);
      else setPhoto(read);
    } finally {
      setBusy(false);
    }
  };

  const onDecode = async () => {
    if (!photo || !box) return;
    const { image } = photo;
    const x = Math.min(box.x0, box.x1) * image.width;
    const y = Math.min(box.y0, box.y1) * image.height;
    const w = Math.abs(box.x1 - box.x0) * image.width;
    const h = Math.abs(box.y1 - box.y0) * image.height;
    if (w < 4 || h < 4) return;
    setBusy(true);
    setMissed(false);
    try {
      const { crop, decodeBox } = await import("./decode.ts");
      const hit = await decodeBox(crop(image, x, y, w, h)).catch(() => null);
      if (!hit) return setMissed(true);
      setPhoto(null);
      setBox(null);
      await onCode(hit.text);
    } finally {
      setBusy(false);
    }
  };

  const shown = box && {
    left: `${Math.min(box.x0, box.x1) * 100}%`,
    top: `${Math.min(box.y0, box.y1) * 100}%`,
    width: `${Math.abs(box.x1 - box.x0) * 100}%`,
    height: `${Math.abs(box.y1 - box.y0) * 100}%`,
  };

  const fileInput = {
    accept: "image/*",
    className: "sr-only",
    tabIndex: -1,
    "aria-hidden": true,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) void onFile(file);
    },
  };

  return (
    <>
      <div className="grid gap-6 xl:flex xl:items-start xl:gap-4">
        <div className="grid gap-1.5">
          {/* As high as the field's label, so the buttons are level with the field itself. */}
          <span aria-hidden="true" className="hidden font-medium xl:block">
            &nbsp;
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {before}
            <Button
              variant={primary ? "primary" : "secondary"}
              onClick={() => takeInput.current?.click()}
              busy={busy && !photo}
            >
              <Camera aria-hidden="true" className="size-4" />
              {t("filament:scan.takePhoto")}
            </Button>
            <Button onClick={() => uploadInput.current?.click()} busy={busy && !photo}>
              <ImageUp aria-hidden="true" className="size-4" />
              {t("filament:scan.uploadPhoto")}
            </Button>
            {/* `capture` is what sends a phone straight to its camera; a computer ignores it. */}
            <input type="file" {...fileInput} ref={takeInput} capture="environment" />
            <input type="file" {...fileInput} ref={uploadInput} />
          </div>
        </div>
        {children}
      </div>
      {photo && (
        <div className="grid w-full gap-3 sm:max-w-md">
          <p>{t("filament:scan.markBox")}</p>
          <div
            className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-md border border-border"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragging.current = true;
              const p = fractionOf(e);
              setBox({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
            }}
            onPointerMove={(e) => {
              if (!dragging.current) return;
              const p = fractionOf(e);
              setBox((b) => b && { ...b, x1: p.x, y1: p.y });
            }}
            onPointerUp={() => {
              dragging.current = false;
            }}
          >
            <img src={photo.url} alt="" draggable={false} className="block h-auto w-full" />
            {shown && (
              <div
                aria-hidden="true"
                style={shown}
                className="pointer-events-none absolute border-2 border-accent bg-accent/10"
              />
            )}
          </div>
          <Button
            variant="primary"
            onClick={() => void onDecode()}
            busy={busy}
            disabled={!box}
            className="justify-self-start"
          >
            {t("filament:scan.decode")}
          </Button>
        </div>
      )}
      {missed && (
        <p role="alert" className="w-full text-bad">
          {t("filament:scan.noCodeInPhoto")}
        </p>
      )}
    </>
  );
}
