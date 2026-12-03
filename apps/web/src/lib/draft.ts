import { useState } from "react";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The keys of `draft` whose value differs from `saved`'s. */
export function changedKeys<T extends object>(saved: T, draft: Partial<T>): Partial<T> {
  return Object.fromEntries(
    Object.entries(draft).filter(([k, v]) => !same(v, saved[k as keyof T])),
  ) as Partial<T>;
}

/**
 * Edits over saved values, kept until Save (6.4.0 Step 18b). `values` is what the page shows,
 * `changed` only the keys that differ from what is saved, so a value typed back is no change.
 */
export function useDraft<T extends object>(saved: T | undefined) {
  const [draft, setDraft] = useState<Partial<T>>({});
  const changed: Partial<T> = saved ? changedKeys(saved, draft) : {};
  return {
    values: saved && { ...saved, ...draft },
    set: (patch: Partial<T>) => setDraft((d) => ({ ...d, ...patch })),
    changed,
    dirty: Object.keys(changed).length > 0,
    reset: () => setDraft({}),
  };
}
