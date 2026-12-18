/**
 * One slot's grams over spools in order (6.6.0 Step 10): every spool but the last gives all it
 * holds and goes empty, the last takes the rest.
 */
export function splitUsage(
  grams: number,
  chain: { id: string; remainingGrams: number | null }[],
): {
  parts: { spoolId: string; grams: number }[];
  /** What the last spool lacks, when its weight is known. */
  short: number;
  /** A spool before the last that already holds the rest: the split isn't needed. */
  coveredBy: string | null;
  /** A spool before the last whose weight isn't known: it can't give all it holds. */
  unknown: string | null;
} {
  const r = (g: number) => Math.round(g * 1000) / 1000;
  let left = grams;
  let coveredBy: string | null = null;
  let unknown: string | null = null;
  const parts: { spoolId: string; grams: number }[] = [];
  for (const spool of chain.slice(0, -1)) {
    let give = 0;
    if (spool.remainingGrams == null) unknown ??= spool.id;
    else {
      give = Math.min(Math.max(spool.remainingGrams, 0), left);
      if (spool.remainingGrams >= left) coveredBy ??= spool.id;
    }
    parts.push({ spoolId: spool.id, grams: r(give) });
    left = r(left - give);
  }
  const last = chain.at(-1);
  if (!last) return { parts, short: 0, coveredBy, unknown };
  parts.push({ spoolId: last.id, grams: left });
  const short =
    last.remainingGrams == null ? 0 : Math.max(0, r(left - Math.max(last.remainingGrams, 0)));
  return { parts, short, coveredBy, unknown };
}
