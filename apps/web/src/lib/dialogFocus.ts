/** The controls a dialog can start on, in page order. */
const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * Call right after `showModal()`. The browser focuses the dialog's first control; when that is a
 * hint's (i) icon (`data-hint`, HintIcon), its tooltip would open on its own (6.6.0 Step 12).
 * Start on the first control that isn't a hint instead, or take focus off the icon.
 */
export function focusPastHint(d: HTMLDialogElement) {
  const a = document.activeElement;
  if (!(a instanceof HTMLElement) || !d.contains(a) || !a.hasAttribute("data-hint")) return;
  const next = [...d.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
    (el) => !el.hasAttribute("data-hint"),
  );
  if (next) next.focus();
  else a.blur();
}
