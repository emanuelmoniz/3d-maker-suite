/**
 * Which tabs a tab row shows (Step 12b): the ones that fit `room` px, the open tab always, and the
 * rest under the **More** menu at the row's end. The gap between two tabs, and between the last tab
 * and More, is 24 px (`gap-6`). `active` is the index of the open tab, -1 when none is; `more` is the
 * More trigger's width. `room` 0 or less (a test without layout) shows every tab.
 */
const GAP = 24;

export function fitTabs(widths: number[], active: number, more: number, room: number): number[] {
  const n = widths.length;
  if (n === 0) return [];
  if (room <= 0) return widths.map((_, i) => i);
  // Every tab shown, no More: the row's width without the trigger.
  let total = (n - 1) * GAP;
  for (const w of widths) total += w;
  if (total <= room) return widths.map((_, i) => i);
  // More is needed. The open tab keeps its place, even over the room; the others are added from the
  // first on, stopping at the first that doesn't fit (a later, shorter one never jumps ahead).
  const shown: number[] = [];
  let cost = more;
  if (active >= 0) {
    shown.push(active);
    cost += GAP + (widths[active] ?? 0);
  }
  for (let i = 0; i < n; i++) {
    if (i === active) continue;
    const next = cost + GAP + (widths[i] ?? 0);
    if (next > room) break;
    cost = next;
    shown.push(i);
  }
  return shown.sort((a, b) => a - b);
}
