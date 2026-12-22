# Busy buttons: an action in progress

A button that sends a request shows that it is working and can't be pressed again until the result
is on screen. The look is always the same: `Button`'s `busy` prop. Never a spinner of your own, and
never a changed label ("Deleting…").

## Components

- `apps/web/src/components/Button.tsx` (`busy` prop) — disables the button at once, sets `aria-busy`,
  and shows a spinner before the label after about 1 s, so a fast action doesn't flicker.
- `ConfirmDialog`, `FormDialog` (`busy` prop) — the same, on the dialog's confirm or submit button.
- `SaveBar`, `SyncButton` — already busy while they save or sync.

## Rules

1. **Every button that sends a request** gets `busy={mutation.isPending}`. `disabled` alone stops a
   second press but doesn't say why; keep it for "not possible now".
2. **Busy until the result shows**, not only until the server answers: the mutation's `onSuccess`
   returns the promise of `invalidateQueries`, so `isPending` lasts until the list is read again.
3. **In a list, only the pressed row is busy:** `busy={m.isPending && m.variables === row.id}`. With
   one mutation for the whole list, the same button on the other rows is `disabled` meanwhile. Other
   actions on the busy row that make no sense now (Restore on a backup being deleted) are too.
4. **An action behind a confirmation** is busy on the dialog's confirm button, and the dialog closes
   when the action ends (`onSettled`).
5. **On an error** the button comes back and the error is shown as text (`role="alert"`).
6. **Not a busy button:** an upload with a known size shows a `<progress>` bar; a restart or an update
   shows the full-screen overlay (`AppShell`).

An older button that only uses `disabled` while pending moves to `busy` when a step touches it.
