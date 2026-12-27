/**
 * Copies a shown element with its formatting (headings, lists, links): `text/html` and
 * `text/plain` through the clipboard API. Without it (http://<lan-ip>) it falls back like
 * `copyText`: select the element's contents and `execCommand("copy")`, which carries the
 * element's HTML. Resolves to false when neither works.
 */
export async function copyRich(element: HTMLElement): Promise<boolean> {
  const html = element.innerHTML;
  const text = element.innerText;
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        }),
      ]);
      return true;
    }
  } catch {
    // Denied or unavailable: try the fallback below.
  }
  const before = document.activeElement as HTMLElement | null;
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(element);
  sel?.removeAllRanges();
  sel?.addRange(range);
  try {
    return document.execCommand("copy") === true;
  } catch {
    return false;
  } finally {
    sel?.removeAllRanges();
    before?.focus();
  }
}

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
