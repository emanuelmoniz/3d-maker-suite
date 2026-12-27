import {
  type AiEvent,
  type AiProtocol,
  type AiProvider,
  type AiRequest,
  IntegrationError,
  type IntegrationErrorCode,
} from "@3d-maker-suite/core";
import { z } from "zod";
import { IDLE_MS, sseData, ThinkFilter, type Watchdog, watchdog } from "./stream.ts";

// Two ways to talk to a model server (ADR-0031), with plain `fetch` and no SDK. Checked in the
// vendors' docs:
//  - openai: Chat Completions, https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
//    (streaming events: .../completions/streaming-events). Ollama, LM Studio, llama.cpp, vLLM and
//    most gateways speak it.
//  - anthropic: Messages, https://docs.claude.com/en/api/messages-streaming and Models,
//    https://docs.claude.com/en/api/models-list
// Nothing here logs, and no error carries the key, the request or the server's own text.

export interface AiProviderConfig {
  protocol: AiProtocol;
  baseUrl: string;
  model: string;
  apiKey?: string | null;
}

/** The first byte of the model list. */
const MODELS_FIRST_BYTE_MS = 20_000;
/** The first byte of an answer: a local model may load before it says anything. */
const RUN_FIRST_BYTE_MS = 5 * 60_000;
const ANTHROPIC_VERSION = "2023-06-01";
const ANTHROPIC_MAX_TOKENS = 8000;

/** The address without its trailing slashes. */
const trimBase = (baseUrl: string) => baseUrl.replace(/\/+$/, "");

const statusCode = (status: number): IntegrationErrorCode => {
  if (status === 401 || status === 403) return "auth_required";
  if (status === 429 || status === 529) return "rate_limited";
  if (status >= 500) return "unreachable";
  return "api_changed";
};

/** What a failure becomes: the caller's abort stays an abort; everything else is an IntegrationError. */
function failure(err: unknown, outer: AbortSignal): unknown {
  if (outer.aborted) return err instanceof Error && err.name === "AbortError" ? err : abortError();
  if (err instanceof IntegrationError) return err;
  return new IntegrationError("unreachable");
}
const abortError = () => new DOMException("The run was stopped.", "AbortError");

async function send(
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
  dog: Watchdog,
): Promise<Response> {
  const res = await fetch(url, { ...init, redirect: "error", signal: dog.signal });
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new IntegrationError(statusCode(res.status));
  }
  return res;
}

const modelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

async function readModels(url: string, headers: Record<string, string>, outer: AbortSignal) {
  const dog = watchdog(outer, MODELS_FIRST_BYTE_MS);
  try {
    const res = await send(url, { method: "GET", headers }, dog);
    dog.arm(IDLE_MS);
    const parsed = modelsSchema.safeParse(await res.json().catch(() => undefined));
    if (!parsed.success) throw new IntegrationError("api_changed");
    return [...new Set(parsed.data.data.map((m) => m.id))];
  } catch (err) {
    throw failure(err, outer);
  } finally {
    dog.stop();
  }
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** What one stream event says: some text, the end, or nothing. */
type Piece = { text?: string; end?: "done" | "cut" | "refused" };

// --- openai ---------------------------------------------------------------------------------

const openaiChunk = z.object({
  choices: z
    .array(
      z.object({
        delta: z
          .object({
            content: z.string().nullish(),
            refusal: z.string().nullish(),
          })
          .nullish(),
        finish_reason: z.string().nullish(),
      }),
    )
    .optional(),
  error: z.unknown().optional(),
});

function openaiParser() {
  let refused = false;
  return (data: string): Piece => {
    if (data.trim() === "[DONE]") return { end: refused ? "refused" : "done" };
    const raw = parseJson(data);
    const chunk = openaiChunk.safeParse(raw);
    if (!chunk.success) throw new IntegrationError("api_changed");
    if (chunk.data.error) throw new IntegrationError("unknown");
    const choice = chunk.data.choices?.[0];
    if (!choice) return {};
    // Reasoning (`reasoning_content`, `reasoning`) is its own field and is never read.
    if (choice.delta?.refusal) refused = true;
    const finish = choice.finish_reason;
    if (finish === "length") return { text: choice.delta?.content ?? "", end: "cut" };
    if (finish === "content_filter") return { text: choice.delta?.content ?? "", end: "refused" };
    if (finish) return { text: choice.delta?.content ?? "", end: refused ? "refused" : "done" };
    return { text: choice.delta?.content ?? "" };
  };
}

// --- anthropic ------------------------------------------------------------------------------

const anthropicEvent = z.object({
  type: z.string(),
  delta: z
    .object({
      type: z.string().optional(),
      text: z.string().optional(),
      stop_reason: z.string().nullish(),
    })
    .optional(),
  error: z.object({ type: z.string().optional() }).optional(),
});

const anthropicErrors: Record<string, IntegrationErrorCode> = {
  overloaded_error: "rate_limited",
  rate_limit_error: "rate_limited",
  authentication_error: "auth_required",
  permission_error: "auth_required",
};

function anthropicParser() {
  let stopReason: string | null | undefined;
  return (data: string): Piece => {
    const raw = parseJson(data);
    const ev = anthropicEvent.safeParse(raw);
    if (!ev.success) throw new IntegrationError("api_changed");
    const { type, delta } = ev.data;
    if (type === "error") {
      throw new IntegrationError(anthropicErrors[ev.data.error?.type ?? ""] ?? "unknown");
    }
    if (type === "content_block_delta" && delta?.type === "text_delta") {
      return { text: delta.text ?? "" };
    }
    if (type === "message_delta") stopReason = delta?.stop_reason;
    if (type === "message_stop") {
      if (stopReason === "refusal") return { end: "refused" };
      if (stopReason === "max_tokens" || stopReason === "model_context_window_exceeded") {
        return { end: "cut" };
      }
      return { end: "done" };
    }
    return {};
  };
}

// --- one question ---------------------------------------------------------------------------

function openaiBody(model: string, req: AiRequest) {
  const user =
    req.images.length === 0
      ? req.user
      : [
          { type: "text", text: req.user },
          ...req.images.map((i) => ({
            type: "image_url",
            image_url: { url: `data:${i.mediaType};base64,${i.base64}` },
          })),
        ];
  return {
    model,
    stream: true,
    // An empty system prompt is left out, not sent as an empty message.
    messages: [
      ...(req.system ? [{ role: "system", content: req.system }] : []),
      { role: "user", content: user },
    ],
  };
}

function anthropicBody(model: string, req: AiRequest) {
  return {
    model,
    max_tokens: ANTHROPIC_MAX_TOKENS,
    stream: true,
    ...(req.system ? { system: req.system } : {}),
    messages: [
      {
        role: "user",
        content: [
          ...req.images.map((i) => ({
            type: "image",
            source: { type: "base64", media_type: i.mediaType, data: i.base64 },
          })),
          { type: "text", text: req.user },
        ],
      },
    ],
  };
}

export function aiProvider(config: AiProviderConfig): AiProvider {
  const base = trimBase(config.baseUrl);
  const key = config.apiKey || undefined;
  const openai = config.protocol === "openai";
  const auth: Record<string, string> = openai
    ? key
      ? { authorization: `Bearer ${key}` }
      : {}
    : { "anthropic-version": ANTHROPIC_VERSION, ...(key ? { "x-api-key": key } : {}) };

  return {
    models: (signal) =>
      readModels(
        openai ? `${base}/models` : `${base}/v1/models?limit=1000`,
        { accept: "application/json", ...auth },
        signal,
      ),

    async *run(req, outer): AsyncGenerator<AiEvent> {
      const dog = watchdog(outer, RUN_FIRST_BYTE_MS);
      const parse = openai ? openaiParser() : anthropicParser();
      const filter = new ThinkFilter();
      let seen = 0;
      try {
        const res = await send(
          openai ? `${base}/chat/completions` : `${base}/v1/messages`,
          {
            method: "POST",
            headers: { "content-type": "application/json", accept: "text/event-stream", ...auth },
            body: JSON.stringify(
              openai ? openaiBody(config.model, req) : anthropicBody(config.model, req),
            ),
          },
          dog,
        );
        for await (const data of sseData(res, dog)) {
          seen++;
          const piece = parse(data);
          const text = piece.text ? filter.push(piece.text) : "";
          if (text) yield { text };
          if (piece.end) {
            const rest = filter.flush();
            if (rest) yield { text: rest };
            yield { end: piece.end };
            return;
          }
        }
        // The stream closed without saying why. Nothing at all is not an answer of this protocol;
        // an OpenAI-style server may skip its last marker, an Anthropic one never does.
        if (seen === 0) throw new IntegrationError("api_changed");
        if (!openai) throw new IntegrationError("unreachable");
        const rest = filter.flush();
        if (rest) yield { text: rest };
        yield { end: "done" };
      } catch (err) {
        throw failure(err, outer);
      } finally {
        dog.stop();
      }
    },
  };
}
