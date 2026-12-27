import type { FastifyRequest } from "fastify";

/** What the error handler knew about a failed request (it puts it here before it answers). */
export interface RequestError {
  code: string;
  message: string;
  fields?: { issues?: unknown[] };
}

/** The JSON object each request answered with, kept by an `onSend` hook for its log line. */
export const requestAnswers = new WeakMap<FastifyRequest, Record<string, unknown>>();
/** The error each failed request answered with, kept by the error handler for its log line. */
export const requestErrors = new WeakMap<FastifyRequest, RequestError>();
/** The body as the client sent it (validation adds defaults to `req.body`), kept by a `preValidation` hook. */
export const requestBodies = new WeakMap<FastifyRequest, unknown>();

export interface RequestInfo {
  method: string;
  /** Fastify's `req.routeOptions.url` (`/api/printers/:id`); undefined when no route matched. */
  route?: string;
  url: string;
  params?: Record<string, unknown>;
  status: number;
  ms: number;
  /** The parsed JSON answer object, if there was one. */
  answer?: Record<string, unknown>;
  body?: unknown;
  query?: unknown;
  ip?: string;
  userAgent?: string;
  error?: RequestError;
}

export interface RequestLine {
  level: "info" | "warn" | "error";
  msg: string;
  /** Detail tier: GET reads are `debug`, refusals `normal`, the rest none (minimum). */
  tier?: "normal" | "debug";
  fields: Record<string, unknown>;
}

const SECRET_KEY =
  /password|passcode|token|secret|api[-_]?key|authorization|cookie|credential|private|^code$/i;
/**
 * Sign-ins, setup, the email history and the AI connections (their keys, ADR-0031): no body,
 * changed keys or query (ADR-0027).
 */
const NO_CONTENT = /^\/api\/(auth|setup|emails|ai)(\/|\?|$)/;
const MAX_STRING = 500;
const MAX_DEPTH = 6;
const MAX_NAME = 80;
const MAX_ISSUES = 20;

const isPlain = (v: unknown): v is Record<string, unknown> => {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

/** A copy that is safe to store: secret keys hidden, long strings cut, deep nesting folded. */
export function redact(v: unknown, depth = 0): unknown {
  if (typeof v === "string") return v.length > MAX_STRING ? `${v.slice(0, MAX_STRING)}…` : v;
  if (typeof v !== "object" || v === null) return v;
  if (depth > MAX_DEPTH) return "[…]";
  if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1));
  if (!isPlain(v)) return "[object]";
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [
      k,
      SECRET_KEY.test(k) ? "[Redacted]" : redact(x, depth + 1),
    ]),
  );
}

const nameOf = (answer: Record<string, unknown> | undefined) => {
  for (const key of ["name", "title", "displayName"]) {
    const v = answer?.[key];
    if (typeof v === "string" && v) return v.length > MAX_NAME ? `${v.slice(0, MAX_NAME)}…` : v;
  }
  return undefined;
};

const targetOf = (i: RequestInfo, silent: boolean) => {
  let target: string;
  if (i.route) {
    target = i.route
      .replace(/^\/api\//, "")
      .replace(/:(\w+)/g, (_, p: string) => String(i.params?.[p] ?? `:${p}`));
    const id = i.answer?.id;
    if (
      i.status === 201 &&
      !/:\w+$/.test(i.route) &&
      (typeof id === "string" || typeof id === "number")
    )
      target += `/${id}`;
  } else {
    const [path = "", query] = i.url.split("?");
    target = path.replace(/^\/api\//, "");
    if (query && !silent) target += `?${query}`;
  }
  return target;
};

/** One API call, said in generic English from its route and its answer. */
export function requestLine(i: RequestInfo): RequestLine {
  const silent = NO_CONTENT.test(i.url);
  const target = targetOf(i, silent);
  const name = nameOf(i.answer);
  const named = name ? ` "${name}"` : "";
  const sent = i.answer?.error;
  const code = i.error?.code ?? (isPlain(sent) ? String(sent.code ?? "") || undefined : undefined);
  const reason =
    i.error?.message ?? (isPlain(sent) ? String(sent.message ?? "") || undefined : undefined);

  let level: RequestLine["level"] = "info";
  let tier: RequestLine["tier"];
  let msg: string;
  if (i.status >= 500) {
    level = "error";
    msg = `${i.method} ${target} failed (${i.status})`;
  } else if (i.status >= 400) {
    level = "warn";
    tier = "normal";
    msg = `${i.method} ${target} refused (${i.status}${code ? ` ${code}` : ""})${reason ? `: ${reason}` : ""}`;
  } else if (i.method === "GET") {
    tier = "debug";
    msg = `Read ${target}${named}`;
  } else if (i.method === "POST") {
    msg = i.status === 201 ? `Created ${target}${named}` : `Ran ${target}`;
  } else if (i.method === "PUT" || i.method === "PATCH") {
    msg = `Updated ${target}${named}`;
  } else if (i.method === "DELETE") {
    msg = `Deleted ${target}${named}`;
  } else {
    msg = `${i.method} ${target} ${i.status}`;
  }

  const fields: Record<string, unknown> = { method: i.method, status: i.status, ms: i.ms };
  if (i.route) fields.route = i.route;
  if (i.params && Object.keys(i.params).length) fields.params = i.params;
  if (i.status >= 400 && code) fields.code = code;
  const writes = i.method === "POST" || i.method === "PUT" || i.method === "PATCH";
  if (writes && !silent && isPlain(i.body)) fields.changed = Object.keys(i.body).sort();
  if (code === "validation_error" && i.error?.fields?.issues) {
    fields.issues = i.error.fields.issues
      .slice(0, MAX_ISSUES)
      .map((x) => (isPlain(x) ? String(x.instancePath ?? "") : ""));
  }

  const debug: Record<string, unknown> = {};
  if (!silent) {
    const q = i.query;
    if (isPlain(q) && Object.keys(q).length) debug.query = redact(q);
    if (i.body !== undefined)
      debug.body = isPlain(i.body) || Array.isArray(i.body) ? redact(i.body) : "[upload]";
  }
  if (i.ip) debug.ip = i.ip;
  if (i.userAgent) debug.userAgent = redact(i.userAgent);
  if (Object.keys(debug).length) fields.debug = debug;

  return { level, msg, ...(tier && { tier }), fields };
}
