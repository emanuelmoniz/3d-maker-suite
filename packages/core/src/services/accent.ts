/**
 * The accent color: named colors (6.7.0 Step 2), the person's own `#rrggbb`, and the readable
 * versions the web theme applies (`apps/web/src/lib/theme.ts`). Pure, tested; no DOM.
 */

/** What the light theme shows for each name (`ACCENT_COLORS`); `teal` for anything else. */
export const ACCENT_HEX: Record<string, string> = {
  teal: "#007d71",
  blue: "#3a6aa7",
  violet: "#6e5ba1",
  rose: "#9d4b5a",
  amber: "#915c08",
};

/** What the dark theme shows for each name: `oklch(0.76 0.11 <hue>)` of styles.css. */
export const ACCENT_HEX_DARK: Record<string, string> = {
  teal: "#4dc8ba",
  blue: "#81b4f6",
  violet: "#b6a3f0",
  rose: "#ed93a1",
  amber: "#dea45f",
};

const HEX = /^#[0-9a-f]{6}$/i;
const TEAL = "#007d71";

/** The name's hex, a `#rrggbb` as it is, teal's for anything else. */
export function accentHex(accent: string): string {
  if (HEX.test(accent)) return accent;
  return ACCENT_HEX[accent] ?? TEAL;
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function linear(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The WCAG contrast ratio of two `#rrggbb` colors (1 to 21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * The readable text color on a background: black or white, the one with the higher WCAG
 * contrast on `hex` (white when equal). One of the two always reaches 4.5:1.
 */
export function textOn(hex: string): "#ffffff" | "#000000" {
  return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}

function mixToward(hex: string, p: number, target: 0 | 255): string {
  const mixed = channels(hex).map((v) => Math.round(v + (target - v) * (p / 100)));
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The color as it can be read: darkened (light mode) or lightened (dark mode) only as far as
 * needed, mixing black or white `p`% into each channel for `p` = 0, 5, … 100, and returning the
 * first mix whose WCAG contrast with `#ffffff` (light) or `#161b22` (dark) is at least 4.5.
 */
export function readableAccent(hex: string, mode: "light" | "dark"): string {
  const target = mode === "light" ? 0 : 255;
  const paper = mode === "light" ? "#ffffff" : "#161b22";
  for (let p = 0; p <= 100; p += 5) {
    const mixed = mixToward(hex, p, target);
    if (contrast(mixed, paper) >= 4.5) return mixed;
  }
  return mixToward(hex, 100, target);
}

/** The `#rrggbb` shown for an accent in a mode: a hex read through `readableAccent`, a name's table hex, teal's for anything else. */
export function shownAccent(accent: string, mode: "light" | "dark"): string {
  if (HEX.test(accent)) return readableAccent(accent, mode);
  const table = mode === "light" ? ACCENT_HEX : ACCENT_HEX_DARK;
  return table[accent] ?? (mode === "light" ? TEAL : "#4dc8ba");
}
