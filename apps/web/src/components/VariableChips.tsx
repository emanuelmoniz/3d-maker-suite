import { type RefObject, useRef } from "react";
import { HintIcon } from "./HintIcon.tsx";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Click-to-insert `{{variables}}` for a template editor (emails 6.4.0 Step 19, documents Step 22a):
 * a click puts the variable where the cursor was in the last text box the person was in.
 * `track` goes on each box's `onFocus`; `fallback` is the box used before any was focused.
 */
export function useVariableInsert(
  fallback: RefObject<Field | null>,
  onChange: (el: Field, value: string) => void,
) {
  const last = useRef<Field | null>(null);
  return {
    track: (e: { currentTarget: Field }) => {
      last.current = e.currentTarget;
    },
    insert: (name: string) => {
      const el = last.current ?? fallback.current;
      if (!el) return;
      el.setRangeText(`{{${name}}}`, el.selectionStart ?? 0, el.selectionEnd ?? 0, "end");
      onChange(el, el.value);
      el.focus();
    },
  };
}

export function VariableChips({
  names,
  title,
  hint,
  insertLabel,
  onInsert,
}: {
  names: readonly string[];
  title: string;
  hint: string;
  insertLabel: (name: string) => string;
  onInsert: (name: string) => void;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-1.5">
        <p className="font-medium">{title}</p>
        <HintIcon text={hint} />
      </div>
      <div className="flex flex-wrap gap-1">
        {names.map((v) => (
          <button
            key={v}
            type="button"
            className="rounded-md border border-border px-2 py-0.5 font-mono text-sm hover:bg-surface-2"
            aria-label={insertLabel(v)}
            onClick={() => onInsert(v)}
          >
            {`{{${v}}}`}
          </button>
        ))}
      </div>
    </div>
  );
}
