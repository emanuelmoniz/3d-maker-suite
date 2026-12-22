import { isEmailAddress, isTemplateRecipient, normalizeRecipients } from "@3d-maker-suite/core";
import { X } from "lucide-react";
import { type ClipboardEvent, type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../lib/cx.ts";
import type { ControlProps } from "./FormField.tsx";

/** Addresses in a typed or pasted text: apart by commas, semicolons or spaces. */
const split = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** `list` plus `more`, each address once whatever its case. */
const merged = (list: string[], more: string[]) => {
  const out = [...list];
  for (const a of more) if (!out.some((x) => x.toLowerCase() === a.toLowerCase())) out.push(a);
  return out;
};

/**
 * Email addresses as removable chips (6.4.0 Step 23): Enter, a comma, a semicolon, leaving the field
 * or a paste turns the text into chips, and Backspace in the empty field takes the last one back
 * to edit. A wrong address stays, marked, so it can be fixed; the form checks `isEmailAddress`.
 *
 * A template's fields (6.5.0 Step 4) also take `variables`, as chips like the addresses, each with
 * a button to add it while it isn't in the list; `field` names the list in that button's label.
 */
export function EmailListInput({
  value,
  onChange,
  control,
  variables = [],
  field,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  control: ControlProps;
  variables?: readonly string[];
  field?: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");
  const commit = (text = draft) => {
    const more = split(normalizeRecipients(text));
    if (more.length) onChange(merged(value, more));
    setDraft("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === ";") {
      // Enter adds the address, never sends the form.
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && !draft && value.length) {
      e.preventDefault();
      setDraft(value[value.length - 1] as string);
      onChange(value.slice(0, -1));
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!/[\s,;]/.test(normalizeRecipients(text).trim())) return;
    e.preventDefault();
    commit(`${draft} ${text}`);
  };
  const offered = variables.map((v) => `{{${v}}}`).filter((x) => !value.includes(x));
  const box = (
    <div
      className={cx(
        // One ring, around the box, while its text input has the focus; a chip's button has its own.
        "flex min-h-9 w-full flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent",
        control["aria-invalid"] && "border-bad",
      )}
    >
      {value.map((a) => {
        const ok = isTemplateRecipient(a, variables);
        return (
          <span
            key={a}
            className={cx(
              "inline-flex max-w-full items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5",
              ok ? "border-border bg-surface-2" : "border-bad text-bad",
            )}
          >
            <span className="wrap-anywhere">{a}</span>
            {!ok && <span className="sr-only">{t("common:email.invalidChip")}</span>}
            <button
              type="button"
              className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-surface"
              aria-label={t("common:email.remove", { address: a })}
              onClick={() => onChange(value.filter((x) => x !== a))}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </span>
        );
      })}
      {/* design-ok: the draft input sits borderless inside the chip row on purpose */}
      <input
        {...control}
        type="text"
        inputMode="email"
        autoComplete="off"
        // Important: the global `:focus-visible` ring is outside Tailwind's layers.
        className="h-7 min-w-40 flex-1 bg-transparent px-2 outline-none!"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={() => commit()}
      />
    </div>
  );
  if (!offered.length) return box;
  return (
    <>
      {box}
      <div className="flex flex-wrap gap-1">
        {offered.map((x) => (
          <button
            key={x}
            type="button"
            className="rounded-md border border-border px-2 py-0.5 font-mono text-sm hover:bg-surface-2"
            aria-label={t("common:email.addVariable", { field, variable: x })}
            onClick={() => onChange([...value, x])}
          >
            + {x}
          </button>
        ))}
      </div>
    </>
  );
}

/** The addresses of `lists` that aren't valid. */
export const invalidAddresses = (...lists: string[][]) =>
  lists.flat().filter((a) => !isEmailAddress(a));
