# 3D Maker Suite

The design system of 3D Maker Suite, the local-first manager for 3D printing: printers, maintenance,
filament, projects, prints, costs and stats. It is a **workbench**: calm neutral surfaces, one accent
the user picks, dense lists of cards, and nothing that competes with the data.

> **Agreed on 2026-12-22.** Taken from the code on `dev` at `a1ac48a`, with the decisions in *Decisions
> and steps* applied: 6.7.0 Steps 47 to 52 build them. In the repository this lives in `docs/design/`
> (Step 47c) and on the `/design` page of a dev build (Step 49).

## Principles

1. **The data is the figure.** Surfaces are neutral (`bg`, `surface`, `surface-2`); colour is spent on
   the accent (what you can act on) and on state (`ok`, `warn`, `bad`). A page is never decorated.
2. **One way to do each thing.** Every list is a `DataTable`, every pick list a `Combobox`, every page
   saves with the one `SaveBar`, every hint is an (i) icon, every request button uses `busy`. A new page
   copies an existing one (docs/dev/builder.md); it never invents its own layout.
3. **Mobile first, keyboard always.** Layouts start at phone width and grow; every control is reachable
   by keyboard and shows the accent focus ring.
4. **Brand-agnostic.** Printer vendors never style the app: no vendor colours, logos or thumbnails in
   lists (a colour in a card is a `ColorChip`).
5. **Multi-language ready.** No text in components: every string is an i18next key, sentences are one key
   with variables, numbers, money and dates go through `lib/format.ts`.

## Content fundamentals

- **Plain, short, sentence case.** "Unsaved changes", "No results", "Leave without saving?".
  Labels are nouns ("Filament type"), buttons are verbs ("Archive", "Restore", "Save first").
- **Name the thing.** A confirm says what it acts on: "Archive {{name}}?", "Delete {{name}}".
- **Say what happens.** "Your changes on this page aren't saved. Leave and lose them, or stay and press
  Save." No "Are you sure?".
- **No changed labels while busy** ("Deleting…"): the button's spinner says it.
- **Hints are one sentence** behind the (i) icon, never a muted paragraph.
- No exclamation marks, no emoji, no jokes in errors.
- The product name is never hard-coded: `t("common:appName")`.

## Visual foundations

**Colour.** Light is the default; dark is `<html data-theme="dark">`. Each token has a usage note
(Colors). Text is `text` (`text-fg`) or `muted`; links and primary actions are `accent`; on an accent
fill use `accent-fg`, on a `bad` fill `bad-fg`. State colours mean state only: `ok` healthy or done, `warn` needs attention,
`bad` error or destructive. A state badge is the state colour at 15% under the state colour
(`bg-warn/15 text-warn`), drawn by `Badge`. A message box on a page is a `Notice`.

**Accent.** The user picks the accent: Teal (default), Blue, Violet, Rose, Amber (`data-accent`, one
`--hue` in OKLCH at L 0.52 light / 0.76 dark, so every preset keeps the same contrast), or a custom
`#rrggbb` that `lib/theme.ts` turns into readable light and dark versions. Never hard-code a hue:
always `accent`.

**Type.** Inter Variable, 14px body, tabular figures on (`tnum`) so numbers line up in lists. Seven
styles (Typography): page title 20/600, stat value 24/600, sub-page title 18/600, section title
16/600, body 14/400, label 14/500, small 12. Weights are 400, 500 and 600 only.

**Space and layout.** Tailwind's 4px steps; the common ones are tokens (Spacing). Cards pad 16px on a
phone and 20px from `sm`; forms are `grid gap-4 lg:grid-cols-2`; page content is capped at 80rem
(`max-w-7xl`). Below `md` the sidebar becomes a header and a bottom bar.

**Shape.** `radius-md` (6px) for controls, `radius-lg` (8px) for containers, `radius-full` for pills
and discs. `rounded`, `rounded-sm`, `rounded-xs` are retired. Cards are separated by a 1px `border`, not by shadow; `shadow-lg` is only for what floats
(menus, tooltips, the sticky save bar); `shadow-sm` and `shadow-md` are retired.

**Focus.** `:focus-visible` draws a 2px `accent` outline 2px away, everywhere. Never remove it.

**Motion.** Almost none: colour transitions on hover, a chevron that turns, the busy spinner that
appears after 1s. `prefers-reduced-motion` cuts every animation and transition to 0.01ms except
the busy spinner (it carries meaning).

## Iconography

[Lucide](https://lucide.dev) icons (`lucide-react`), stroke style, `currentColor`, always
`aria-hidden` next to a text label or with an `aria-label` on their button. Sizes: 16px (`size-4`)
in buttons, menus and fold chevrons; 14px (`size-3.5`) for the (i) hint; 20px (`size-5`) inside the
EmptyState disc. No other icon set, no filled icons, no emoji.

## Logos

The mark is an isometric arrangement of cubes in `brand-teal` (#4ba09d). The horizontal lock-up adds
the wordmark and the tagline "Complete control | Creative freedom" (Assets → Logos). Use the white
mark on dark grounds and the black one where colour can't print. A user can replace the logo and hide the name in Settings (branding); components read it
through `lib/branding.ts`, never from a file path.

## Accessibility

- Text meets 4.5:1 on its surface in both themes: `warn` in light is `#9a600f`, text on a `bad` fill is
  `bad-fg`. Control edges meet 3:1 (`border-strong` on inputs).
- Touch targets are at least 36px (`control-h`); tabs 40px.
- Lists are real tables with a caption; dialogs are `<dialog>` with a title; errors are
  `role="alert"`; the save bar status is `role="status"`.

## Using this system in code

- Tokens are CSS variables in `apps/web/src/styles.css`, exposed to Tailwind v4 through
  `@theme inline` (`bg-surface`, `text-muted`, `border-border`, `bg-accent text-accent-fg`).
  Use the token utility, never an arbitrary value (`[var(--accent)]`) or a raw hex.
- Components live in `apps/web/src/components/`. The component cards here are **static renditions**
  of them (plain HTML with the same classes translated to CSS), each README naming its source file.
  The live versions are on the `/design` page of a dev build (`pnpm dev`).
- `pnpm design:check` (Step 51) fails on raw colours in classes, palette classes, bare `<select>`,
  bare `<button>` and `<textarea>` in pages, hand-written dialog widths and retired shapes. A real
  exception carries a `design-ok: <reason>` comment.
- Patterns (lists, forms, saving, dropdowns, hints, busy buttons, dialogs, notices) are in the
  *Patterns* section.

## Not synced

- Fonts: the app bundles Inter Variable from `@fontsource-variable/inter`; this page shows the hosted
  Inter face, which looks the same.
- Logos: the black, white and simple horizontal lock-ups stay in `docs/brand/` only.
- `--file-card` (a `color-mix()` of accent into surface) has no token here: the format can't hold
  `color-mix()`.
- Components are static renditions, not the React library: the app's components need the router,
  i18n and TanStack Query.
- Not shown yet: Menu, Tabs inside settings, DateRangePicker, PdfPreview, ImageViewer, richText,
  the dashboard widgets and the 3D viewer.
