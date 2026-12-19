import { type ShouldBlockFn, useBlocker, useRouter } from "@tanstack/react-router";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../lib/cx.ts";
import { Button } from "./Button.tsx";
import { ConfirmDialog } from "./ConfirmDialog.tsx";

// A stable function: `useBlocker` registers again whenever it changes. Search-only changes (a fold,
// a filter) keep the page, and its edits, so they pass.
export const leaving: ShouldBlockFn = ({ current, next }) => current.pathname !== next.pathname;

/** Asks before leaving the page (in the app, or closing the tab) while `dirty`. */
export function LeaveGuard({ dirty }: { dirty: boolean }) {
  const { t } = useTranslation();
  const blocker = useBlocker({
    shouldBlockFn: leaving,
    enableBeforeUnload: dirty,
    disabled: !dirty,
    withResolver: true,
  });
  // Rendered only while asking: a closed dialog's text would still be on every page.
  if (blocker.status !== "blocked") return null;
  return (
    <ConfirmDialog
      open
      destructive
      title={t("common:saveBar.leaveTitle")}
      description={t("common:saveBar.leaveBody")}
      confirmLabel={t("common:saveBar.leave")}
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  );
}

/** Back to the previous page without the leave question: Cancel means "drop my edits". */
export function useBack() {
  const router = useRouter();
  return () => router.history.back({ ignoreBlocker: true });
}

/**
 * The one save control of a page (6.4.0 Step 18b): says whether anything is unsaved, stays in view
 * from the first edit on (above the mobile tab bar), and asks before the page is left with edits.
 * Without `onSave` its Save submits the form it sits in. `isNew`: an add form, Save works before
 * anything is typed (the form's own checks say what is missing).
 */
export function SaveBar({
  dirty,
  busy,
  status,
  saveLabel,
  isNew,
  blocked,
  onSave,
  onCancel,
  children,
  className,
}: {
  dirty: boolean;
  busy: boolean;
  status?: ReactNode;
  saveLabel?: string;
  isNew?: boolean;
  /** Save stays off: something the form needs is missing (its own text says what). */
  blocked?: boolean;
  onSave?: () => void;
  /** A Cancel button that leaves without asking (see `useBack`). */
  onCancel?: () => void;
  children?: ReactNode;
  /** Its place in the page's grid. Never wrap the bar in an element of its own: it could not stay in view. */
  className?: string;
}) {
  const { t } = useTranslation();
  // From the first edit on it stays in view, so "Saved" (or "No changes", typed back) shows where
  // Save was pressed (6.6.0 Step 16). A status on mount counts: a template that was just created.
  const active = dirty || !!status;
  const [used, setUsed] = useState(active);
  if (active && !used) setUsed(true);
  return (
    <div
      className={cx(
        "z-10 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3",
        used && "sticky bottom-16 shadow-lg md:bottom-4",
        className,
      )}
    >
      <LeaveGuard dirty={dirty && !busy} />
      <span role="status" className="min-w-0 flex-1 text-muted">
        {status ?? (dirty ? t("common:saveBar.unsaved") : t("common:saveBar.noChanges"))}
      </span>
      {children}
      {onCancel && <Button onClick={onCancel}>{t("common:actions.cancel")}</Button>}
      <Button
        type={onSave ? "button" : "submit"}
        variant="primary"
        disabled={(!dirty && !isNew) || busy || blocked}
        onClick={onSave}
      >
        {saveLabel ?? t("common:actions.save")}
      </Button>
    </div>
  );
}

type Parts = {
  report: (id: string, dirty: boolean, save: () => Promise<unknown>) => void;
  drop: (id: string) => void;
};
const PartsContext = createContext<Parts | null>(null);

/**
 * A part of a `SavePage` that saves elsewhere (another API, its own list): the page's Save runs
 * `save` while `dirty`. A part shows its own error; a failed one stays unsaved.
 */
export function useSavePart(dirty: boolean, save: () => Promise<unknown>) {
  const parts = useContext(PartsContext);
  const id = useId();
  const latest = useRef(save);
  useLayoutEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    parts?.report(id, dirty, () => latest.current());
  }, [parts, id, dirty]);
  useEffect(() => () => parts?.drop(id), [parts, id]);
}

/**
 * A settings page with one `SaveBar` for all its parts: its own (`dirty`/`onSave`) and each
 * `useSavePart` inside. Save checks the fields first (forms nested in it, like Change password,
 * keep their own), then saves part by part, so a part's confirmation comes one at a time.
 */
export function SavePage({
  dirty = false,
  onSave,
  beforeSave,
  afterSave,
  className = "grid gap-4",
  children,
}: {
  dirty?: boolean;
  onSave?: () => Promise<unknown>;
  /** false stops the save (a question the user said no to). */
  beforeSave?: () => boolean | Promise<boolean>;
  afterSave?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const saves = useRef(new Map<string, () => Promise<unknown>>());
  const [dirtyParts, setDirtyParts] = useState<string[]>([]);
  // Parts can come and go with what the page shows (a card per integration): no part, no bar.
  const [known, setKnown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const parts = useMemo<Parts>(
    () => ({
      report: (id, d, save) => {
        saves.current.set(id, save);
        setKnown(saves.current.size);
        setDirtyParts((ids) =>
          d === ids.includes(id) ? ids : d ? [...ids, id] : ids.filter((x) => x !== id),
        );
      },
      drop: (id) => {
        saves.current.delete(id);
        setKnown(saves.current.size);
        setDirtyParts((ids) => ids.filter((x) => x !== id));
      },
    }),
    [],
  );
  const anyDirty = dirty || dirtyParts.length > 0;
  // Only a new edit ends "Saved": a part that just saved can still read as unsaved for a render,
  // until its fresh data re-mounts it.
  useEffect(() => {
    if (anyDirty) setSaved(false);
  }, [anyDirty]);

  const save = async () => {
    const fields = ref.current?.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >("input, select, textarea");
    for (const el of fields ?? [])
      if (!el.closest("form") && !el.checkValidity()) {
        el.reportValidity();
        return;
      }
    if (beforeSave && !(await beforeSave())) return;
    setBusy(true);
    let ok = true;
    // Each part shows its own error, and stays unsaved.
    const failed = () => {
      ok = false;
    };
    try {
      if (dirty && onSave) await onSave().catch(failed);
      for (const id of dirtyParts) await saves.current.get(id)?.().catch(failed);
    } finally {
      setBusy(false);
    }
    setSaved(ok);
    afterSave?.();
  };

  return (
    <PartsContext.Provider value={parts}>
      <div ref={ref} className={className}>
        {children}
        {(onSave || known > 0) && (
          <SaveBar
            dirty={anyDirty}
            busy={busy}
            status={!anyDirty && saved ? t("common:saveBar.saved") : undefined}
            onSave={() => void save()}
          />
        )}
      </div>
    </PartsContext.Provider>
  );
}

/**
 * Whether a form's fields differ from how they started, read from its FormData, so pickers that
 * keep a hidden input count too. The start is taken again at the first touch, after what loads
 * late has filled in. Attach `ref` to the form; a new `start` (a form re-keyed by what is saved)
 * starts over.
 */
export function useFormDirty(start?: unknown) {
  const ref = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const form = ref.current;
    setDirty(false);
    if (!form) return;
    const snap = () =>
      JSON.stringify(
        [...new FormData(form)].map(([k, v]) => [k, typeof v === "string" ? v : v.name]),
      );
    let first = snap();
    let touched = false;
    let frame = 0;
    const touch = () => {
      if (touched) return;
      touched = true;
      first = snap();
    };
    // After React has applied the change; on the document, as a picker's list may sit outside.
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setDirty(snap() !== first));
    };
    const before = ["focusin", "pointerdown", "keydown"];
    const after = ["input", "change", "click", "keyup"];
    for (const e of before) document.addEventListener(e, touch, true);
    for (const e of after) document.addEventListener(e, check, true);
    return () => {
      cancelAnimationFrame(frame);
      for (const e of before) document.removeEventListener(e, touch, true);
      for (const e of after) document.removeEventListener(e, check, true);
    };
  }, [start]);
  return { ref, dirty };
}

/** A question asked during a save: `await ask()` is true once the user confirms. */
export function useAsk() {
  const [answer, setAnswer] = useState<((ok: boolean) => void) | null>(null);
  const close = (ok: boolean) => {
    answer?.(ok);
    setAnswer(null);
  };
  return {
    ask: () => new Promise<boolean>((resolve) => setAnswer(() => resolve)),
    open: !!answer,
    onConfirm: () => close(true),
    onCancel: () => close(false),
  };
}

/** Whether `value` differs from what it was on mount: a form's state kept outside its fields. */
export function useChanged(value: unknown) {
  const [start] = useState(() => JSON.stringify(value));
  return JSON.stringify(value) !== start;
}
