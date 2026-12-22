# ADR-0030: The design system lives in docs/design/, with ADR-0030 itself as its record

- Status: Accepted (2026-12-22, Plan 6.7.0 Steps 47 to 52).
- Date: 2026-12-22

## Context
The rules of how the app looks were spread over five places: CLAUDE.md's golden rules, two design
docs (`docs/design-busy.md`, `docs/design-hints.md`), the code's tokens and the agreed draft of
2026-12-22. The draft's findings table drove the decisions:

| Signal | Count | Decision |
|---|---|---|
| White on the dark-theme `bad` fill (danger button, unread alerts) | 2.9:1 | `bad-fg` token (Step 47) |
| `warn` text on white | 4.4:1 | light `warn` is `#9a600f` (Step 47) |
| `border` as the only edge of an input | 1.3:1 | `border-strong` on `inputClass` (Step 47) |
| Hand-written dialog widths (26, 28, 30, 32, 60rem) | 6 dialogs | `dialog-sm`, `dialog-md`, `dialog-lg` (Step 47b) |
| Rules spread over CLAUDE.md and two design docs | 5 places | `docs/design/` and this ADR (Step 47c) |
| Icon-only buttons and textareas written by hand | 14 textareas | `Input`, `Textarea`, `IconButton` (Step 48) |
| Status pills with copied classes | 10 places | `Badge` (Steps 48b, 48c) |
| Warning boxes, each drawn differently | 13 boxes | `Notice` (Step 48d) |
| The `/design` page shows a few samples | 7 sections | every token and component (Step 49) |
| Files with a bare `<button>` in pages and the shell | 19 files | `Button`, `IconButton`, or `design-ok` (Steps 50 to 50c) |
| `<textarea>` with `inputClass` and overrides | 12 files | `Textarea` (Step 50d) |
| `rounded`, `rounded-sm`, `rounded-xs`, `shadow-sm/md`, `text-[10px]`, a palette class | about 20 files | `rounded-md`, `shadow-lg` or a ring, `text-xs`, a token (Steps 50 to 50e) |
| Nothing stops the drift coming back | - | `pnpm design:check` in `check:changed` and CI (Step 51) |

## Decision

- Tokens stay CSS variables in `apps/web/src/styles.css`, exposed to Tailwind v4 through
  `@theme inline`. `docs/design/` is the reference (README, foundations, components, patterns,
  content, busy, hints); the `/design` page of a dev build (`pnpm dev`) is the live catalog.
- No Storybook: it would be a dependency set for what the app already shows itself.
- New building blocks only for a repeated pattern: `Input`, `Textarea`, `IconButton` (Step 48),
  `Badge` (Steps 48b, 48c), `Notice` (Step 48d).
- `pnpm design:check` (Step 51) guards the system in `check:changed` and CI; a real exception
  carries a `design-ok: <reason>` comment.

This ADR is numbered 0030 because 0029 is reserved by 6.8.0's Step 20 (filament codes and the Open
Filament Database).

## Consequences

- Inputs keep `inputClass`: every page file that styles a text input already uses the one shared
  class, so their look is already in one place. New code uses `Input`; the check fails on a text
  input styled any other way.
- `role="alert"` errors stay text (`<p role="alert" className="text-bad">`, about 150): that is the
  pattern, not drift. `Notice` is for boxes.
- `/design` isn't in `pnpm screenshots`: that command runs the built app, where the page doesn't
  exist.