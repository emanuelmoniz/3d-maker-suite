import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
const WILDCARD = ["0.0.0.0", "::", "[::]"];

export const isLoopback = (host: string) => LOOPBACK.includes(host) || host === "::1";

export const hostname = (header: string | undefined) => {
  try {
    return new URL(`http://${header}`).hostname; // lowercased, port stripped
  } catch {
    return null;
  }
};
const MESSAGES: Record<string, string> = { setup_required: "Create the first admin first" };
const digest = (s: string) => createHash("sha256").update(s).digest();

/**
 * Who may call the app. With a password: HTTP Basic auth (any user name), checked in constant time.
 * Without one: only requests addressed to loopback or the exact bind address, so a web page can't
 * reach the API through DNS rebinding. `allowedHosts` (`APP_ALLOWED_HOSTS`) adds the public names a
 * reverse proxy forwards; exact matches only, never a suffix or wildcard.
 */
export function accessGuard({
  host,
  password,
  allowedHosts = [],
}: {
  host: string;
  password?: string;
  allowedHosts?: string[];
}) {
  const allowed = new Set([...LOOPBACK, ...allowedHosts.map((h) => h.toLowerCase())]);
  if (!WILDCARD.includes(host)) allowed.add(host.includes(":") ? `[${host}]` : host);
  const expected = password ? digest(password) : null;

  /** `code`: what a refused address is told; before the first admin, `setup_required` (Step 1b). */
  return async (req: FastifyRequest, reply: FastifyReply, code = "forbidden_host") => {
    if (expected) {
      const [scheme, value = ""] = (req.headers.authorization ?? "").split(" ");
      const pass = Buffer.from(value, "base64").toString().split(":").slice(1).join(":");
      if (scheme === "Basic" && timingSafeEqual(digest(pass), expected)) return;
      return reply
        .status(401)
        .header("www-authenticate", 'Basic realm="3D Maker Suite", charset="UTF-8"')
        .send({ error: { code: "unauthorized", message: "Password required" } });
    }
    // The web files (the SPA, its assets, /guide/) are public and hold no data, so any address may
    // load them: the page then says why its API calls are refused (6.3.0 Step 1b).
    if ((req.method === "GET" || req.method === "HEAD") && !req.url.startsWith("/api/")) return;
    const name = hostname(req.headers.host);
    if (!name || !allowed.has(name))
      return reply
        .status(403)
        .send({ error: { code, message: MESSAGES[code] ?? "Host not allowed" } });
  };
}
