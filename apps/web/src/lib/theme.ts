import { readableAccent } from "@3d-maker-suite/core";
import { useSyncExternalStore } from "react";

export const MODES = ["light", "dark", "system"] as const;
export const ACCENTS = ["teal", "blue", "violet", "rose", "amber"] as const;
export type Mode = (typeof MODES)[number];
/** A name from `ACCENTS`, or the person's own `#rrggbb`. */
export type Accent = string;
type Theme = { mode: Mode; accent: Accent };

const KEY = "theme";
const HEX = /^#[0-9a-f]{6}$/i;
// jsdom and node have no matchMedia; a test that imports this module gets light, always.
const dark: Pick<MediaQueryList, "matches" | "addEventListener"> = globalThis.matchMedia?.(
  "(prefers-color-scheme: dark)",
) ?? { matches: false, addEventListener() {} };

function load(): Theme {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      mode: MODES.includes(s.mode) ? s.mode : "system",
      accent: ACCENTS.includes(s.accent) || HEX.test(s.accent) ? s.accent : "teal",
    };
  } catch {
    return { mode: "system", accent: "teal" };
  }
}

let theme = load();
const listeners = new Set<() => void>();

/** The theme the app shows now, with `system` resolved. */
export function shownMode(): "light" | "dark" {
  return theme.mode === "system" ? (dark.matches ? "dark" : "light") : theme.mode;
}

function apply() {
  const el = document.documentElement;
  el.dataset.theme = shownMode();
  if (HEX.test(theme.accent)) {
    el.dataset.accent = "custom";
    el.style.setProperty("--accent-light", readableAccent(theme.accent, "light"));
    el.style.setProperty("--accent-dark", readableAccent(theme.accent, "dark"));
  } else {
    el.dataset.accent = theme.accent;
  }
}

let patchTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * `persist: false` when the change came from the server. `delay` > 0 waits that many ms before the
 * PATCH (the color box sends a change for every move of the mouse), so a reload right after a pick
 * still keeps it: localStorage has it the moment the change happens.
 */
export function setTheme(patch: Partial<Theme>, persist = true, delay = 0) {
  theme = { ...theme, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(theme));
  } catch {}
  apply();
  if (persist) {
    clearTimeout(patchTimer);
    const send = () =>
      void fetch("/api/preferences", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ themeMode: theme.mode, accent: theme.accent }),
      }).catch(() => {}); // localStorage already has it; the next change retries
    if (delay > 0) patchTimer = setTimeout(send, delay);
    else send();
  }
  for (const l of listeners) l();
}

dark.addEventListener("change", () => {
  theme = { ...theme };
  apply();
  for (const l of listeners) l();
});
apply();

export function useTheme() {
  const t = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => theme,
  );
  return {
    ...t,
    shown: shownMode(),
    setMode: (mode: Mode) => setTheme({ mode }),
    setAccent: (accent: Accent, delay = 0) => setTheme({ accent }, true, delay),
  };
}
