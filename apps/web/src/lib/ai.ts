import type {
  AiConnection,
  AiConnectionInput,
  AiConnectionPatch,
  AiConnectionProbe,
  AiModelsProbe,
  AiModelsResult,
  AiPhotoCheck,
  AiRun,
  AiStatus,
  AiTestResult,
  PhotoCheckResult,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./api.ts";
import { useCan } from "./auth.ts";
import { usePreferences } from "./preferences.ts";

// The AI connections (ADR-0031, 6.9.0 Step 2). Every mutation refreshes the whole `ai` group:
// the page's table and the status a page with an AI button reads.

/** What the dialog saves: every field, and `apiKey` left out keeps the stored key, `null` removes it. */
export type AiConnectionForm = AiConnectionPatch &
  Pick<AiConnectionInput, "name" | "protocol" | "baseUrl" | "model" | "readsImages">;

/**
 * Whether AI shows: off while loading, without the right, or with the switch off (Settings →
 * General, Step 5d). The query's `enabled` follows the switch too, so no page asks for the status
 * while AI is off.
 */
export function useAiStatus() {
  const on = useCan("ai.use") && !!usePreferences().data?.values.aiEnabled;
  const { data } = useQuery({
    queryKey: ["ai", "status"],
    queryFn: () => api<AiStatus>("GET", "/api/ai/status"),
    enabled: on,
  });
  return { enabled: on && !!data?.enabled, connections: data?.connections ?? [] };
}

export const useAiConnections = () =>
  useQuery({
    queryKey: ["ai", "connections"],
    queryFn: () => api<AiConnection[]>("GET", "/api/ai/connections"),
  });

/** Create (no `id`) or patch; `apiKey` left out keeps the stored key, `null` removes it. */
export function useSaveAiConnection(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: AiConnectionForm) =>
      id
        ? api<AiConnection>("PATCH", `/api/ai/connections/${id}`, v)
        : api<AiConnection>("POST", "/api/ai/connections", v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

/** The row's "Make default": this one becomes the default, the others stop being. */
export function useMakeAiDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<AiConnection>("PATCH", `/api/ai/connections/${id}`, { isDefault: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

export function useDeleteAiConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>("DELETE", `/api/ai/connections/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai"] }),
  });
}

/** One short question against the form's values; the stored key only for its own origin. */
export function useTestAiConnection() {
  return useMutation({
    mutationFn: (v: AiConnectionProbe) => api<AiTestResult>("POST", "/api/ai/connections/test", v),
  });
}

/** The models list: like the test, but `model` is optional (the form may still be empty). */
export function useAiModels() {
  return useMutation({
    mutationFn: (v: AiModelsProbe) => api<AiModelsResult>("POST", "/api/ai/connections/models", v),
  });
}

/** How a run ended: `cut` = the model stopped at its length limit. */
export type AiRunEnd = "done" | "cut";

/** One message per error code; anything else gets `ai:failed`. */
export const ERRORS: Record<string, string> = {
  auth_required: "ai:errors.auth_required",
  rate_limited: "ai:errors.rate_limited",
  unreachable: "ai:errors.unreachable",
  api_changed: "ai:errors.api_changed",
  ai_busy: "ai:errors.ai_busy",
  ai_no_connection: "ai:errors.ai_no_connection",
  refused: "ai:errors.refused",
  ai_no_images: "ai:errors.ai_no_images",
};

/** An error code (an `ApiError`'s) as its message, whatever the dialogs show. */
export function aiErrorText(code: string, t: (key: string) => string): string {
  return t(ERRORS[code] ?? "ai:failed");
}

/**
 * Splits an answer into its names (the tag and title tasks answer one per line): trimmed lines
 * without bullets, numbers, `#` or quotes, no doubles in any case, and none over `max` characters
 * (the platform's limit, 40 by default). Example: `"- Vase\n2. #home decor\nvase"` gives
 * `["Vase", "home decor"]`.
 */
export function aiLines(text: string, max = 40): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split("\n")) {
    const line = raw
      .trim()
      .replace(/^[-*•]\s*/, "")
      .replace(/^\d+[.)]\s*/, "")
      .replace(/^#+\s*/, "")
      .replace(/^["'`]+|["'`]+$/g, "")
      .trim();
    if (!line || line.length > max) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

/**
 * Runs a task (ADR-0031, 6.9.0 Step 3): reads the stream of `POST /api/ai/run`, gives each text
 * piece to `onText`, and resolves how it ended. A failed call or an error event becomes an
 * `ApiError` with its code; `refused` throws with that code too. Aborting `signal` stops the stream.
 */
export async function runAi(
  request: AiRun,
  onText: (chunk: string) => void,
  signal?: AbortSignal,
): Promise<AiRunEnd> {
  const res = await fetch("/api/ai/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => null))?.error;
    throw new ApiError(
      `POST /api/ai/run failed: ${res.status}`,
      e?.code,
      e?.message,
      e?.details,
      res.status,
    );
  }
  const reader = res.body?.getReader();
  if (!reader) throw new ApiError("POST /api/ai/run failed: no stream");
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let split = buffer.indexOf("\n\n");
    while (split >= 0) {
      const event = buffer.slice(0, split).trim();
      buffer = buffer.slice(split + 2);
      if (event.startsWith("data:")) {
        const ev = JSON.parse(event.slice(5).trim()) as {
          text?: string;
          end?: "done" | "cut" | "refused";
          error?: string;
        };
        if (ev.text) onText(ev.text);
        else if (ev.error) throw new ApiError(`POST /api/ai/run failed: ${ev.error}`, ev.error);
        else if (ev.end === "refused") throw new ApiError("POST /api/ai/run refused", "refused");
        else if (ev.end === "cut") return "cut";
        else if (ev.end) return "done";
      }
      split = buffer.indexOf("\n\n");
    }
  }
  return "done";
}

/** The longest side of a photo sent to a model, in pixels (Step 12). */
export const PHOTO_SIDE = 1024;

/**
 * A picture redrawn on a canvas as a JPEG of at most `PHOTO_SIDE` px on its longest side, as
 * base64 without the `data:` start. Redrawing drops what the camera wrote in the file (the place,
 * the time); only the pixels go. Throws when the picture can't be read.
 */
export async function shrinkToJpeg(src: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(src, { signal });
  if (!res.ok) throw new Error("image_unreadable");
  const bitmap = await createImageBitmap(await res.blob());
  const scale = Math.min(1, PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("image_unreadable");
  // A JPEG has no see-through: a transparent picture goes on white.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85).replace(/^data:image\/jpeg;base64,/, "");
}

/** One photo and the four questions; the answer is advice and is not saved anywhere. */
export const checkPhoto = (request: AiPhotoCheck, signal?: AbortSignal) =>
  api<PhotoCheckResult>("POST", "/api/ai/photo-check", request, {}, signal);
