// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { focusPastHint } from "./dialogFocus.ts";

// focusPastHint (6.6.0 Step 12): the control a dialog starts on skips a hint's (i) icon.

const HINT = '<button type="button" data-hint="" aria-label="Hint"></button>';

/** An open `<dialog>` holding `inner`, with the page otherwise empty (jsdom only focuses a dialog's
 * controls while it is open). */
function dialog(inner: string): HTMLDialogElement {
  document.body.innerHTML = `<dialog open>${inner}</dialog>`;
  return document.querySelector("dialog") as HTMLDialogElement;
}

describe("focusPastHint", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("moves past a hidden input and a disabled button to the first field", () => {
    const d = dialog(
      `${HINT}<input type="hidden" name="h"><button type="button" disabled>no</button><input name="a">`,
    );
    d.querySelector("button")?.focus();
    focusPastHint(d);
    expect(document.activeElement).toBe(d.querySelector('input[name="a"]'));
  });

  it("skips a second hint too, landing on the radio", () => {
    const d = dialog(`${HINT}${HINT}<input type="radio" name="m">`);
    d.querySelector("button")?.focus();
    focusPastHint(d);
    expect(document.activeElement).toBe(d.querySelector('input[type="radio"]'));
  });

  it("takes focus off the hint when it is the only control", () => {
    const d = dialog(HINT);
    const hint = d.querySelector("button") as HTMLElement;
    hint.focus();
    focusPastHint(d);
    expect(document.activeElement).not.toBe(hint);
    expect(document.activeElement).toBe(document.body);
  });

  it("leaves a control that is not a hint alone", () => {
    const d = dialog(`<input name="a">${HINT}`);
    const field = d.querySelector('input[name="a"]') as HTMLElement;
    field.focus();
    focusPastHint(d);
    expect(document.activeElement).toBe(field);
  });

  it("leaves a hint outside the dialog alone", () => {
    const d = dialog('<input name="a">');
    document.body.insertAdjacentHTML("beforeend", HINT);
    const hint = document.body.querySelector("body > button") as HTMLElement;
    hint.focus();
    focusPastHint(d);
    expect(document.activeElement).toBe(hint);
  });
});
