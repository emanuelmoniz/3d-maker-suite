import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { type AiEvent, type AiRequest, IntegrationError } from "@3d-maker-suite/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aiProvider } from "./index.ts";

// A local server stands in for the model server. `handler` answers each request; every request it
// got is kept in `seen` (method, path, headers, body) for the checks.

const KEY = "sk-secret-key-123";
const request: AiRequest = { system: "Be brief.", user: "Say hello.", images: [] };

type Seen = { method?: string; url?: string; headers: IncomingMessage["headers"]; body: string };
let server: Server;
let base: string;
let seen: Seen[];
let handler: (req: IncomingMessage, res: ServerResponse, body: string) => void | Promise<void>;

beforeEach(async () => {
  seen = [];
  handler = (_req, res) => {
    res.end();
  };
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      void handler(req, res, body);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Writes each piece as its own chunk, with a pause so they don't arrive glued together. */
async function sendChunks(res: ServerResponse, pieces: string[], status = 200) {
  res.writeHead(status, { "content-type": "text/event-stream" });
  for (const p of pieces) {
    res.write(p);
    await sleep(15);
  }
  res.end();
}

async function collect(it: AsyncIterable<AiEvent>) {
  const events: AiEvent[] = [];
  for await (const e of it) events.push(e);
  return events;
}
const textOf = (events: AiEvent[]) => events.map((e) => ("text" in e ? e.text : "")).join("");
const endOf = (events: AiEvent[]) => events.filter((e) => "end" in e);

const oai = (delta: object, finish: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
const ant = (type: string, extra: object = {}) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...extra })}\n\n`;
const antText = (text: string) =>
  ant("content_block_delta", { index: 0, delta: { type: "text_delta", text } });
const antStop = (reason: string) => [
  ant("message_delta", { delta: { stop_reason: reason } }),
  ant("message_stop"),
];

const provider = (protocol: "openai" | "anthropic", apiKey?: string) =>
  aiProvider({ protocol, baseUrl: `${base}/`, model: "m1", apiKey });

const stream = {
  openai: (pieces: string[], finish = "stop") => [
    ...pieces.map((t) => oai({ content: t })),
    oai({}, finish),
    "data: [DONE]\n\n",
  ],
  anthropic: (pieces: string[], reason = "end_turn") => [
    ant("message_start", { message: { id: "x" } }),
    ...pieces.map(antText),
    ...antStop(reason),
  ],
};

describe.each(["openai", "anthropic"] as const)("%s", (protocol) => {
  const path = protocol === "openai" ? "/chat/completions" : "/v1/messages";
  const modelsPath = protocol === "openai" ? "/models" : "/v1/models";
  const pieces = (texts: string[], arg?: string) =>
    protocol === "openai" ? stream.openai(texts, arg) : stream.anthropic(texts, arg);

  it("streams the text and ends with done; a trailing slash of the base is dropped", async () => {
    handler = (_q, res) => sendChunks(res, pieces(["Hel", "lo"]));
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("Hello");
    expect(endOf(events)).toEqual([{ end: "done" }]);
    expect(events.at(-1)).toEqual({ end: "done" });
    expect(seen[0]?.method).toBe("POST");
    expect(seen[0]?.url).toBe(path);
    const body = JSON.parse(seen[0]?.body ?? "");
    expect(body.model).toBe("m1");
    expect(body.stream).toBe(true);
    if (protocol === "anthropic") expect(body.max_tokens).toBe(8000);
  });

  it("joins an event split over two chunks, and CRLF line ends", async () => {
    const whole = pieces(["split text"]).join("").replace(/\n/g, "\r\n");
    const cut = whole.indexOf("split") + 3;
    handler = (_q, res) => sendChunks(res, [whole.slice(0, cut), whole.slice(cut)]);
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("split text");
    expect(events.at(-1)).toEqual({ end: "done" });
  });

  it("never gives out a leading <think> block, even when its tags are split", async () => {
    handler = (_q, res) =>
      sendChunks(res, pieces(["<th", "ink>plan the", " answer</thi", "nk>\n\nHi", " there"]));
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("Hi there");
  });

  it("keeps a <think> that is not the start of the text", async () => {
    handler = (_q, res) => sendChunks(res, pieces(["Use <think> tags"]));
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("Use <think> tags");
  });

  it("ends with cut at the length limit", async () => {
    handler = (_q, res) =>
      sendChunks(res, pieces(["partial"], protocol === "openai" ? "length" : "max_tokens"));
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("partial");
    expect(endOf(events)).toEqual([{ end: "cut" }]);
  });

  it("ends with refused when the model declines", async () => {
    handler = (_q, res) =>
      sendChunks(
        res,
        protocol === "openai"
          ? [oai({ refusal: "I can't" }), oai({}, "stop"), "data: [DONE]\n\n"]
          : stream.anthropic([], "refusal"),
      );
    const events = await collect(provider(protocol).run(request, new AbortController().signal));
    expect(textOf(events)).toBe("");
    expect(endOf(events)).toEqual([{ end: "refused" }]);
  });

  it.each([
    [401, "auth_required"],
    [403, "auth_required"],
    [429, "rate_limited"],
    [404, "api_changed"],
    [503, "unreachable"],
  ])(
    "a %i answer is %s, and the error holds neither the key nor the request",
    async (status, code) => {
      handler = (_q, res) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: `bad key ${KEY} for Say hello.` } }));
      };
      const err = await collect(
        provider(protocol, KEY).run(request, new AbortController().signal),
      ).catch((e) => e);
      expect(err).toBeInstanceOf(IntegrationError);
      expect(err.code).toBe(code);
      expect(JSON.stringify(err) + String(err.message) + String(err.stack)).not.toContain(KEY);
      expect(String(err.message)).not.toContain("Say hello");
      expect(err.detail).toBeUndefined();
    },
  );

  it("a refused connection is unreachable", async () => {
    await new Promise((r) => server.close(r));
    const err = await collect(
      provider(protocol, KEY).run(request, new AbortController().signal),
    ).catch((e) => e);
    expect(err).toMatchObject({ code: "unreachable" });
    expect(String(err.message)).not.toContain(KEY);
  });

  it("an answer of a shape it doesn't know is api_changed", async () => {
    handler = (_q, res) => sendChunks(res, ["data: this is not json\n\n"]);
    const err = await collect(provider(protocol).run(request, new AbortController().signal)).catch(
      (e) => e,
    );
    expect(err).toMatchObject({ code: "api_changed" });
    handler = (_q, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"hello":"world"}');
    };
    const err2 = await collect(provider(protocol).run(request, new AbortController().signal)).catch(
      (e) => e,
    );
    expect(err2).toMatchObject({ code: "api_changed" });
  });

  it("aborting stops the request", async () => {
    let closed: () => void = () => undefined;
    const serverSawClose = new Promise<void>((r) => {
      closed = r;
    });
    handler = async (_q, res) => {
      res.on("close", closed);
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const p of pieces(["one", "two", "three"]).slice(0, 3)) {
        res.write(p);
        await sleep(10);
      }
      await sleep(10_000); // then silence: only the abort can end this
    };
    const ctl = new AbortController();
    const got: AiEvent[] = [];
    const run = (async () => {
      for await (const e of provider(protocol).run(request, ctl.signal)) {
        got.push(e);
        if ("text" in e) ctl.abort();
      }
    })();
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
    await serverSawClose;
    expect(got.length).toBeGreaterThan(0);
  });

  it("does not follow a redirect, so the key never leaves", async () => {
    const other = createServer((req, res) => {
      seen.push({ method: req.method, url: `OTHER${req.url}`, headers: req.headers, body: "" });
      res.end();
    });
    await new Promise<void>((r) => other.listen(0, "127.0.0.1", r));
    const otherUrl = `http://127.0.0.1:${(other.address() as AddressInfo).port}`;
    handler = (_q, res) => {
      res.writeHead(307, { location: `${otherUrl}/stolen` });
      res.end();
    };
    try {
      const err = await collect(
        provider(protocol, KEY).run(request, new AbortController().signal),
      ).catch((e) => e);
      expect(err).toMatchObject({ code: "unreachable" });
      const err2 = await provider(protocol, KEY)
        .models(new AbortController().signal)
        .catch((e) => e);
      expect(err2).toMatchObject({ code: "unreachable" });
      expect(seen.some((s) => s.url?.startsWith("OTHER"))).toBe(false);
    } finally {
      other.closeAllConnections();
      await new Promise((r) => other.close(r));
    }
  });

  it("lists the models", async () => {
    handler = (_q, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "a" }, { id: "b" }, { id: "a" }] }));
    };
    expect(await provider(protocol).models(new AbortController().signal)).toEqual(["a", "b"]);
    expect(seen[0]?.method).toBe("GET");
    expect(seen[0]?.url?.split("?")[0]).toBe(modelsPath);
  });

  it("a models list of an unknown shape is api_changed; a 401 is auth_required", async () => {
    handler = (_q, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"models":"none"}');
    };
    await expect(provider(protocol).models(new AbortController().signal)).rejects.toMatchObject({
      code: "api_changed",
    });
    handler = (_q, res) => {
      res.writeHead(401);
      res.end();
    };
    await expect(
      provider(protocol, KEY).models(new AbortController().signal),
    ).rejects.toMatchObject({ code: "auth_required" });
  });

  it("puts an image in the body", async () => {
    handler = (_q, res) => sendChunks(res, pieces(["ok"]));
    await collect(
      provider(protocol).run(
        { ...request, images: [{ mediaType: "image/png", base64: "QUJD" }] },
        new AbortController().signal,
      ),
    );
    const body = JSON.parse(seen[0]?.body ?? "");
    if (protocol === "openai") {
      const content = body.messages[1].content;
      expect(content[0]).toEqual({ type: "text", text: "Say hello." });
      expect(content[1]).toEqual({
        type: "image_url",
        image_url: { url: "data:image/png;base64,QUJD" },
      });
      expect(body.messages[0]).toEqual({ role: "system", content: "Be brief." });
    } else {
      const content = body.messages[0].content;
      expect(content[0]).toEqual({
        type: "image",
        source: { type: "base64", media_type: "image/png", data: "QUJD" },
      });
      expect(content.at(-1)).toEqual({ type: "text", text: "Say hello." });
      expect(body.system).toBe("Be brief.");
    }
  });

  it("an empty system prompt is not in the body; a given one is", async () => {
    handler = (_q, res) => sendChunks(res, pieces(["ok"]));
    await collect(provider(protocol).run({ ...request, system: "" }, new AbortController().signal));
    await collect(provider(protocol).run(request, new AbortController().signal));
    const empty = JSON.parse(seen[0]?.body ?? "");
    const given = JSON.parse(seen[1]?.body ?? "");
    if (protocol === "openai") {
      expect(empty.messages).toEqual([{ role: "user", content: "Say hello." }]);
      expect(given.messages[0]).toEqual({ role: "system", content: "Be brief." });
    } else {
      expect("system" in empty).toBe(false);
      expect(given.system).toBe("Be brief.");
    }
  });

  it("sends no key header without a key", async () => {
    handler = (_q, res) => sendChunks(res, pieces(["ok"]));
    await collect(provider(protocol).run(request, new AbortController().signal));
    expect(seen[0]?.headers.authorization).toBeUndefined();
    expect(seen[0]?.headers["x-api-key"]).toBeUndefined();
  });
});

describe("headers", () => {
  it("openai sends the key as a Bearer token", async () => {
    handler = (_q, res) => sendChunks(res, stream.openai(["ok"]));
    await collect(provider("openai", KEY).run(request, new AbortController().signal));
    expect(seen[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("anthropic sends its key and its version", async () => {
    handler = (_q, res) => sendChunks(res, stream.anthropic(["ok"]));
    await collect(provider("anthropic", KEY).run(request, new AbortController().signal));
    expect(seen[0]?.headers["x-api-key"]).toBe(KEY);
    expect(seen[0]?.headers["anthropic-version"]).toBe("2023-06-01");
    expect(seen[0]?.headers.authorization).toBeUndefined();
  });

  it("anthropic still sends its version without a key", async () => {
    handler = (_q, res) => sendChunks(res, stream.anthropic(["ok"]));
    await collect(provider("anthropic").run(request, new AbortController().signal));
    expect(seen[0]?.headers["anthropic-version"]).toBe("2023-06-01");
  });
});

describe("what only one protocol does", () => {
  it("openai ignores reasoning fields, and a server that skips [DONE] still ends done", async () => {
    handler = (_q, res) =>
      sendChunks(res, [
        oai({ reasoning_content: "thinking..." }),
        oai({ reasoning: "more" }),
        oai({ content: "Answer" }),
        oai({}, "stop"),
      ]);
    const events = await collect(provider("openai").run(request, new AbortController().signal));
    expect(textOf(events)).toBe("Answer");
    expect(events.at(-1)).toEqual({ end: "done" });
  });

  it("anthropic ignores thinking blocks", async () => {
    handler = (_q, res) =>
      sendChunks(res, [
        ant("content_block_delta", { index: 0, delta: { type: "thinking_delta", thinking: "hm" } }),
        antText("Answer"),
        ...antStop("end_turn"),
      ]);
    const events = await collect(provider("anthropic").run(request, new AbortController().signal));
    expect(textOf(events)).toBe("Answer");
  });

  it("anthropic maps an error event in the stream", async () => {
    handler = (_q, res) =>
      sendChunks(res, [ant("error", { error: { type: "overloaded_error", message: "x" } })]);
    await expect(
      collect(provider("anthropic").run(request, new AbortController().signal)),
    ).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("anthropic cut short without message_stop is unreachable", async () => {
    handler = (_q, res) => sendChunks(res, [antText("half")]);
    await expect(
      collect(provider("anthropic").run(request, new AbortController().signal)),
    ).rejects.toMatchObject({ code: "unreachable" });
  });
});
