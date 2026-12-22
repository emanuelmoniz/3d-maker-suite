# Decisions and steps

Agreed on 2026-12-22. Each decision names the 6.7.0 step that builds it. The steps sit after
Step 39 and the 6.7.0-alpha.1 cut, after the alpha, and end with their own closing step (Step 52).

## Why: what the code showed

| Signal | Count | Decision |
|---|---|---|
| White on the dark-theme `bad` fill (danger button, unread alerts) | 2.9:1 | `bad-fg` token (Step 47) |
| `warn` text on white | 4.4:1 | light `warn` is `#9a600f` (Step 47) |
| `border` as the only edge of an input | 1.3:1 | `border-strong` on `inputClass` (Step 47) |
| Hand-written dialog widths (26, 28, 30, 32, 60rem) | 6 dialogs | `dialog-sm`, `dialog-md`, `dialog-lg` (Step 47b) |
| Rules spread over CLAUDE.md and two design docs | 5 places | `docs/design/` and ADR-0030 (Step 47c) |
| Icon-only buttons and textareas written by hand | 14 textareas | `Input`, `Textarea`, `IconButton` (Step 48) |
| Status pills with copied classes | 10 places | `Badge` (Steps 48b, 48c) |
| Warning boxes, each drawn differently | 13 boxes | `Notice` (Step 48d) |
| The `/design` page shows a few samples | 7 sections | every token and component (Step 49) |
| Files with a bare `<button>` in pages and the shell | 19 files | `Button`, `IconButton`, or `design-ok` (Steps 50 to 50c) |
| `<textarea>` with `inputClass` and overrides | 12 files | `Textarea` (Step 50d) |
| `rounded`, `rounded-sm`, `rounded-xs`, `shadow-sm/md`, `text-[10px]`, a palette class | about 20 files | `rounded-md`, `shadow-lg` or a ring, `text-xs`, a token (Steps 50 to 50e) |
| Nothing stops the drift coming back | - | `pnpm design:check` in `check:changed` and CI (Step 51) |

## Decided, not done

- **Inputs keep `inputClass`.** All 64 page files that style a text input already use the one shared
  class, so their look is already in one place. New code uses `Input`; the check fails on a text input
  styled any other way.
- **`role="alert"` errors stay text** (`<p role="alert" className="text-bad">`, about 150): that is the
  pattern, not drift. `Notice` is for boxes.
- **No Storybook.** The `/design` page already exists in dev builds and uses the real CSS.
- **No screenshots of `/design`.** `pnpm screenshots` runs the built app, where the page doesn't exist.

## The steps (6.7.0)

| Step | What |
|---|---|
| 47 | Colours: `bad-fg`, a darker light `warn`, `border-strong` on inputs |
| 47b | Dialogs: three named widths |
| 47c | `docs/design/`, ADR-0030, pointer pages, CLAUDE.md and builder.md link to it |
| 48 | `Input`, `Textarea`, `IconButton` |
| 48b | `Badge`, and the printers, quotes, maintenance and project-folder pills |
| 48c | `Badge` for the other pills |
| 48d | `Notice` for every warning box |
| 49 | The `/design` page shows every token and component |
| 50 | Bare buttons: import, orders, presets |
| 50b | Bare buttons: settings, documents, emails |
| 50c | Bare buttons: projects, the shell, the design page (and the palette class, `text-[10px]`) |
| 50d | Textareas onto `Textarea` |
| 50e | Retired corners and shadows |
| 51 | `pnpm design:check` |
| 52 | Closing: the tests again and new screenshots |
