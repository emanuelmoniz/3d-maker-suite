/**
 * Copies text to the clipboard. `navigator.clipboard` exists only in a secure context, and a hub
 * opened at http://<lan-ip> isn't one, so this falls back to a hidden textarea and execCommand.
 * The textarea goes inside the open modal dialog, if any: `showModal()` makes the rest of the page
 * inert, and an inert textarea can't be selected, so nothing would be copied.
 * Resolves to false when neither works (the caller then asks the user to copy by hand).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Denied or unavailable: try the fallback below.
  }
  const before = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.opacity = "0";
  (before?.closest("dialog") ?? document.body).appendChild(area);
  area.focus();
  area.select();
  try {
    return document.execCommand("copy") === true;
  } catch {
    return false;
  } finally {
    area.remove();
    before?.focus();
  }
}
