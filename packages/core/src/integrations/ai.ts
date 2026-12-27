// A model server the app asks one question (ADR-0031). The adapter (`packages/adapters/ai`) speaks
// the two protocols; the server decides what is sent and to whom. No tools, no history: one question,
// one answer. Failures are `IntegrationError`: `auth_required` (401, 403), `rate_limited` (429),
// `unreachable` (no connection, a timeout), `api_changed` (an answer of a shape the adapter doesn't
// know). An error never carries the key or the request.

/** A picture sent along with the question. */
export interface AiImage {
  /** e.g. "image/png". */
  mediaType: string;
  base64: string;
}

export interface AiRequest {
  system: string;
  user: string;
  images: AiImage[];
}

/**
 * What a run gives out: pieces of the answer, then how it ended. `cut`: the model stopped at its
 * length limit; `refused`: the model or its filter declined. Reasoning is never given out.
 */
export type AiEvent = { text: string } | { end: "done" | "cut" | "refused" };

export interface AiProvider {
  /** The model names the server lists. Throws `IntegrationError`. */
  models(signal: AbortSignal): Promise<string[]>;
  /** One question; ends with exactly one `{ end }` event. Aborting `signal` stops the request and throws an `AbortError`. */
  run(request: AiRequest, signal: AbortSignal): AsyncIterable<AiEvent>;
}
