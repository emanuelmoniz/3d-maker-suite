/** Names of a private network: `.local` (mDNS), `.lan`, `.home.arpa` (RFC 8375) and `.internal`. */
const LOCAL_SUFFIXES = [".local", ".lan", ".home.arpa", ".internal"];

const ipv4 = (host: string): number[] | null => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((n) => n <= 255) ? parts : null;
};

/** The first 16-bit group of an IPv6 address (`::1` and `::` count as 0), or null if it isn't one. */
const ipv6First = (host: string): number | null => {
  if (!host.includes(":") || !/^[0-9a-f:.]+$/i.test(host)) return null;
  if (host === "::1" || host === "::") return 0;
  const first = host.split(":")[0] ?? "";
  return first === "" ? 0 : Number.parseInt(first, 16);
};

/**
 * Whether `url` points at this machine or its own network: `localhost`, loopback, private IPv4
 * (10/8, 172.16/12, 192.168/16, 169.254/16), IPv6 `::1`, `fc00::/7` and `fe80::/10`, a name with
 * no dot, and names ending in `.local`, `.lan`, `.home.arpa` or `.internal`. It only decides a
 * label ("on your network" or "in the cloud"), never access.
 */
export function isLocalAddress(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const host = new URL(url).hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  if (!host) return false;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  const v4 = ipv4(host);
  if (v4) {
    const [a, b] = v4 as [number, number, number, number];
    return (
      a === 127 ||
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    );
  }
  const g = ipv6First(host);
  if (g !== null) {
    if (host === "::1") return true;
    return (g & 0xfe00) === 0xfc00 || (g & 0xffc0) === 0xfe80;
  }
  if (!host.includes(".")) return true;
  return LOCAL_SUFFIXES.some((s) => host.endsWith(s));
}
