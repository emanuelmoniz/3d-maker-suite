import { IntegrationError } from "@3d-maker-suite/core";

/** After the first byte of an answer, a stream that sends nothing for this long is dead. */
export const IDLE_MS = 60_000;

/**
 * One timer over a request: it aborts the request when the next byte doesn't come in time. `arm`
 * restarts it, `stop` ends it. `signal` also follows the caller's.
 */
export function watchdog(outer: AbortSignal, firstMs: number) {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(timer);
  const arm = (ms: number) => {
    stop();
    timer = setTimeout(() => ctl.abort(), ms);
  };
  arm(firstMs);
  return { signal: AbortSignal.any([outer, ctl.signal]), arm, stop };
}
export type Watchdog = ReturnType<typeof watchdog>;

/** The `data:` payload of each event of a Server-Sent Events body; an event split over chunks is joined. */
export async function* sseData(res: Response, dog: Watchdog): AsyncGenerator<string> {
  if (!res.body) throw new IntegrationError("api_changed");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  const dataOf = (block: string) =>
    block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).replace(/^ /, ""))
      .join("\n");
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      dog.arm(IDLE_MS);
      buf = (buf + decoder.decode(value, { stream: true })).replace(/\r\n/g, "\n");
      for (let i = buf.indexOf("\n\n"); i >= 0; i = buf.indexOf("\n\n")) {
        const data = dataOf(buf.slice(0, i));
        buf = buf.slice(i + 2);
        if (data) yield data;
      }
    }
    const rest = dataOf((buf + decoder.decode()).replace(/\r\n/g, "\n"));
    if (rest) yield rest;
  } finally {
    reader.cancel().catch(() => undefined);
  }
}

const OPEN = "<think>";
const CLOSE = "</think>";

/**
 * Leaves out a reasoning block some models put in front of their text: a leading `<think>…</think>`,
 * which may be split over any number of chunks. A `<think>` anywhere else is the answer's own text.
 */
export class ThinkFilter {
  private state: "start" | "think" | "text" = "start";
  private buf = "";

  /** The part of `chunk` that belongs to the answer (may be empty). */
  push(chunk: string): string {
    if (this.state === "text") return chunk;
    this.buf += chunk;
    if (this.state === "start") {
      const head = this.buf.trimStart();
      if (head.startsWith(OPEN)) {
        this.state = "think";
        this.buf = head.slice(OPEN.length);
      } else if (OPEN.startsWith(head)) {
        return ""; // `<th` so far: wait for the rest (or an empty start: only spaces so far)
      } else {
        this.state = "text";
        return this.take();
      }
    }
    const end = this.buf.indexOf(CLOSE);
    if (end < 0) {
      this.buf = this.buf.slice(-(CLOSE.length - 1)); // only a partial `</think` can still matter
      return "";
    }
    this.state = "text";
    this.buf = this.buf.slice(end + CLOSE.length).trimStart();
    return this.take();
  }

  /** What is still held when the stream ends: a start that never became a tag; an unclosed block is dropped. */
  flush(): string {
    return this.state === "start" ? this.take() : "";
  }

  private take() {
    const out = this.buf;
    this.buf = "";
    return out;
  }
}
