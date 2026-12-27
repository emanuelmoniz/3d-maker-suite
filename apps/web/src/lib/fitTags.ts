/**
 * How many tags a one-line list's cell shows (Step 5f): as many as fit `room` px at their full
 * width, the rest behind the "+x" button. The gap between two tags is 4 px (`gap-1`), the "+x"
 * pill 32 px (`w-8`). The first tag may be cut ("…") down to 40 px (plus the "+x" when others
 * stay hidden); under that, none shows.
 * `room` 0 (a closed section, a test without layout) shows them all.
 */
const GAP = 4;
const MORE = 32;
const MIN = 40;

export function fitTags(widths: number[], room: number): number {
  const n = widths.length;
  if (n === 0) return 0;
  if (room <= 0) return n;
  let total = (n - 1) * GAP;
  for (const w of widths) total += w;
  if (total <= room) return n;
  // k tags at their full width, plus the "+x" button when some stay hidden.
  for (let k = n - 1; k >= 1; k--) {
    let cost = (k - 1) * GAP + GAP + MORE;
    for (const w of widths.slice(0, k)) cost += w;
    if (cost <= room) return k;
  }
  // The first tag cut ("…"): alone it needs no "+x" (40 px), else 40 + 4 + 32; under that, only "+x".
  return room >= (n === 1 ? MIN : MIN + GAP + MORE) ? 1 : 0;
}
