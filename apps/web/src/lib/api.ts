/** A non-2xx answer; `detail` is the server's own message (`{ error: { code, message } }`). */
export class ApiError extends Error {
  readonly code?: string;
  readonly detail?: string;
  /** The error's own data, e.g. what uses a row (`in_use`). */
  readonly details?: unknown;
  /** The HTTP status, when the server answered. */
  readonly status?: number;
  constructor(message: string, code?: string, detail?: string, details?: unknown, status?: number) {
    super(message);
    this.code = code;
    this.detail = detail;
    this.details = details;
    this.status = status;
  }
}

/**
 * Retries a failed read as React Query does (3 times), but not a 403 or 404: a missing or hidden
 * item stays so, and its page says it at once instead of after the retries (6.2.0 Step 3f).
 */
export const retryUnlessRefused = (count: number, error: unknown) =>
  count < 3 && !(error instanceof ApiError && (error.status === 403 || error.status === 404));

/**
 * Fired on a 403 to a write (a blocked GET is a hidden section, not an action), so the shell can say
 * the role isn't enough (the server enforces; ADR-0012). Its `detail` is the message's i18n key.
 */
export const FORBIDDEN_EVENT = "app:forbidden";

/** The shell's role banner with `key`: a 403, or a form the route guard sent the person away from. */
export const notifyDenied = (key = "common:forbidden") =>
  window.dispatchEvent(new CustomEvent<string>(FORBIDDEN_EVENT, { detail: key }));

/** Sends the visitor to the login page, which returns to where they were. A reload on purpose: it drops every cached query. */
export function toLogin() {
  const { pathname, search } = window.location;
  if (pathname === "/login" || pathname === "/setup") return;
  window.location.assign(`/login?next=${encodeURIComponent(pathname + search)}`);
}

/**
 * An address the server refuses (6.3.0 Step 1b): before the first admin, to the first-run screen;
 * otherwise to the page that says why. The bare pages make no call that is refused.
 */
function refusedHost(code: string | undefined) {
  const to = code === "setup_required" ? "/setup" : code === "forbidden_host" ? "/blocked" : null;
  if (to && !["/setup", "/blocked", "/login"].includes(window.location.pathname))
    window.location.assign(to);
}

/** JSON fetch for the local API. Throws on non-2xx; 204 resolves to undefined. */
export async function api<T = void>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  url: string,
  body?: unknown,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<T> {
  const raw = body instanceof Blob;
  const res = await fetch(url, {
    signal,
    method,
    headers:
      body === undefined || raw ? headers : { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  });
  if (!res.ok) {
    // A wrong password on the login form is a 401 too, but the form shows that itself.
    if (res.status === 401 && !url.startsWith("/api/auth/login")) toLogin();
    if (res.status === 403 && method !== "GET") notifyDenied();
    const e = (await res.json().catch(() => null))?.error;
    if (res.status === 403) refusedHost(e?.code);
    throw new ApiError(
      `${method} ${url} failed: ${res.status}`,
      e?.code,
      e?.message,
      e?.details,
      res.status,
    );
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/**
 * Sends `file` as the raw body with upload progress (0..1). XHR, because fetch can't report it.
 * Resolves to the JSON answer (undefined when there is none); throws `ApiError` like `api`.
 */
export const uploadWithProgress = <T = void>(
  method: "POST" | "PUT",
  url: string,
  file: Blob,
  contentType: string,
  onProgress: (fraction: number) => void,
  headers: Record<string, string> = {},
) =>
  new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.setRequestHeader("content-type", contentType);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new ApiError("upload failed"));
    xhr.onload = () => {
      let json: { error?: { code?: string; message?: string; details?: unknown } } | undefined;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 300) return resolve(json as T);
      const e = json?.error;
      reject(
        new ApiError(
          `${method} ${url} failed: ${xhr.status}`,
          e?.code,
          e?.message,
          e?.details,
          xhr.status,
        ),
      );
    };
    xhr.send(file);
  });
