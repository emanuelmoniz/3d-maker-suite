import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";

/** The live camera works only on a secure address (HTTPS or localhost). */
export const canUseCamera = () =>
  typeof window !== "undefined" &&
  window.isSecureContext &&
  typeof navigator.mediaDevices?.getUserMedia === "function";

/** How often the frame's area is read, and how long a code must be gone before it counts again. */
const TICK_MS = 150;
const GONE_MS = 1500;

/**
 * The live camera (Step 25, item 3): the back camera's video with an aiming frame. Only the frame's
 * area is decoded; a code counts when the same text comes twice in a row, and the same code is
 * ignored while it stays in view, so one box adds one spool. The camera stops when the panel
 * closes, the page is left or hidden.
 */
export function CameraScan({
  onCode,
  onClose,
}: {
  onCode: (text: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [denied, setDenied] = useState(false);
  // The latest callbacks, so the loop started once always calls the page's current add path.
  const handlers = useRef({ onCode, onClose });
  handlers.current = { onCode, onClose };

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let previous: string | null = null;
    let inView: { text: string; at: number } | null = null;

    const tick = async () => {
      if (stopped) return;
      const v = video.current;
      if (v && ctx && v.videoWidth && v.videoHeight) {
        // The aiming frame: 80 % of the width and 30 % of the height, centered.
        const w = Math.round(v.videoWidth * 0.8);
        const h = Math.round(v.videoHeight * 0.3);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
        const { decode } = await import("./decode.ts");
        const hit = await decode(ctx.getImageData(0, 0, w, h)).catch(() => null);
        const now = performance.now();
        if (inView && now - inView.at > GONE_MS) inView = null;
        if (hit && !stopped) {
          if (inView?.text === hit.text) inView.at = now;
          else if (previous === hit.text) {
            inView = { text: hit.text, at: now };
            navigator.vibrate?.(50);
            await handlers.current.onCode(hit.text);
            // A slow lookup mustn't count as time out of view: the box is still there.
            if (inView) inView.at = performance.now();
          }
        }
        previous = hit?.text ?? null;
      }
      if (!stopped) timer = setTimeout(tick, TICK_MS);
    };

    const onHidden = () => {
      if (document.hidden) handlers.current.onClose();
    };
    document.addEventListener("visibilitychange", onHidden);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        const v = video.current;
        if (stopped || !v) {
          for (const tr of s.getTracks()) tr.stop();
          return;
        }
        v.srcObject = s;
        void v.play().catch(() => undefined);
        timer = setTimeout(tick, TICK_MS);
      })
      .catch(() => setDenied(true));

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHidden);
      for (const tr of stream?.getTracks() ?? []) tr.stop();
    };
  }, []);

  return (
    <div className="grid gap-3 sm:max-w-md">
      {denied ? (
        <p role="alert" className="text-bad">
          {t("filament:scan.cameraDenied")}
        </p>
      ) : (
        <div className="relative overflow-hidden rounded-md bg-black">
          <video ref={video} muted playsInline className="block h-auto w-full" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7/20 left-1/10 h-3/10 w-4/5 rounded-md border-2 border-accent"
          />
          <p className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2 text-center text-sm text-white">
            {t("filament:scan.cameraFrame")}
          </p>
        </div>
      )}
      <Button onClick={onClose} className="justify-self-start">
        {t("filament:scan.stop")}
      </Button>
    </div>
  );
}
