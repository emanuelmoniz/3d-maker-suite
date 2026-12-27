# Foundations

Every token of the design system, as it lives in `apps/web/src/styles.css` (CSS variables, exposed to
Tailwind v4 through `@theme inline`). Light is the default; dark is `<html data-theme="dark">`.

## Colors

| Token | Utility | Light | Dark | Use |
|---|---|---|---|---|
| bg | `bg-bg` | `#f6f7f9` | `#0f1318` | Page background behind every card. Never put text straight on it without a card, except page headers. |
| surface | `bg-surface` | `#ffffff` | `#161b22` | Cards, list rows, inputs, dialogs, menus and the save bar. |
| surface-2 | `bg-surface-2` | `#eef0f4` | `#1d232c` | Hover fill of secondary/ghost buttons and fold headers, the active option of a Combobox, the bar of ticked rows. |
| border | `border-border` | `#dfe3e9` | `#272e39` | Card edges, dividers, the tab rule. 1.3:1 against surface, fine for cards; control edges use border-strong. |
| border-strong | `border-border-strong` | `#8a93a0` | `#626c7a` | Edges of inputs and the Combobox (`inputClass`): 3.1:1 light, 3.3:1 dark, the 3:1 WCAG asks of controls. Also the Combobox chevron. Since 6.7.0 Step 47. |
| text | `text-fg` | `#161a20` | `#e6e9ee` | Body text and headings on bg, surface and surface-2 (the CSS variable is `--text`). 15:1 or more in both themes. |
| muted | `text-muted` | `#566070` | `#97a1af` | Secondary text: notes under fields, column headers, descriptions, the save bar status. 5.6:1 or more on every surface. Also the 1px border of a ColorChip. |
| accent | `accent` | `oklch(0.52 0.11 185)` | `oklch(0.76 0.11 185)` | The user's accent (teal shown; `--hue` changes it). Primary buttons, links (`text-accent`), focus rings, the active tab, a switch that is on. 5:1 or more as text on surface in both themes. |
| accent-fg | `text-accent-fg` | `#ffffff` | `#0b1014` | Text and icons on an accent fill. 5:1 light, 9:1 dark. |
| accent-soft | `bg-accent-soft` | `oklch(0.52 0.11 185 / 0.1)` | `oklch(0.76 0.11 185 / 0.14)` | A faint accent tint: the icon disc of an EmptyState, selected states. Never under body text without checking contrast. |
| ok | `text-ok`, `bg-ok/15` | `#3b7a57` | `#6fb58a` | Success and healthy states: printer online, saved. 4.8:1 light on bg. |
| warn | `text-warn`, `bg-warn/15` | `#9a600f` | `#d9a04a` | Needs attention: maintenance due, read-only share. 5.2:1 on white, 4.5:1 on surface-2 in light (darkened from #a96a12 in 6.7.0 Step 47), 6.8:1 or more in dark. |
| bad | `text-bad`, `bg-bad` | `#b3413a` | `#e07a70` | Errors under fields, `role=alert` messages, the danger button and unread-alerts fills, `aria-invalid` borders. Text on a bad fill is bad-fg. |
| bad-fg | `text-bad-fg` | `#ffffff` | `#0b1014` | Text and icons on a bad fill: the danger button, the unread-alerts count. 5.6:1 light, 6.5:1 dark. Since 6.7.0 Step 47 (was white, 2.9:1 in dark). |
| backdrop | `dialog::backdrop` | `rgba(8, 12, 18, 0.5)` | `rgba(8, 12, 18, 0.5)` | The dimmed page behind a modal dialog. |
| brand-teal | (logo ink) | `#4ba09d` | `#4ba09d` | The ink of the colour logo and icon (docs/brand). Marks only: 3:1 on white, too light for text. |
| accent-teal | `data-accent` | `oklch(0.52 0.11 185)` | `oklch(0.76 0.11 185)` | Accent preset Teal (the default, `--hue` 185). |
| accent-blue | `data-accent` | `oklch(0.52 0.11 255)` | `oklch(0.76 0.11 255)` | Accent preset Blue (`--hue` 255). |
| accent-violet | `data-accent` | `oklch(0.52 0.11 295)` | `oklch(0.76 0.11 295)` | Accent preset Violet (`--hue` 295). |
| accent-rose | `data-accent` | `oklch(0.52 0.11 10)` | `oklch(0.76 0.11 10)` | Accent preset Rose (`--hue` 10). |
| accent-amber | `data-accent` | `oklch(0.52 0.11 70)` | `oklch(0.76 0.11 70)` | Accent preset Amber (`--hue` 70). Every preset keeps 5:1 or more as text and under accent-fg; a custom `#rrggbb` accent gets readable light and dark versions from `lib/theme.ts`. |

## Type

Inter Variable (`Inter, system-ui, sans-serif`), 14px body, tabular figures on (`tnum`) so numbers
line up in lists. Weights are 400, 500 and 600 only.

| Style | Size / line height | Weight | Utilities | Use |
|---|---|---|---|---|
| page-title | 20px / 28px | 600 | `text-xl font-semibold tracking-tight` | PageHeader h1. One per page. |
| stat-value | 24px / 32px | 600 | `text-2xl font-semibold tracking-tight` | The number of a StatCard. Tabular figures come from the body. |
| subpage-title | 18px / 28px | 600 | `text-lg font-semibold` | PageHeader with a back link, settings sub-pages. |
| section-title | 16px / 24px | 600 | `text-base font-semibold` | Section, Collapsible, dialog and EmptyState titles. |
| body | 14px / 21px | 400 | `text-sm` | Everything else; tabular figures (`tnum`, `cv11`). |
| label | 14px / 21px | 500 | `font-medium` | Field labels, button text, tab names, links. |
| small | 12px / 16px | 400 | `text-xs` | Badges, hint tooltips, the hint line of a StatCard. The smallest size: `text-[10px]` is out. |

## Spacing

Tailwind's 4px steps; the common ones are tokens.

| Token | Value | Use |
|---|---|---|
| space-1 | 4px | Gap between a title and its number (`mt-1`). |
| space-1.5 | 6px | Label to control, label to its (i) icon, between list cards (`gap-1.5`). |
| space-2 | 8px | Between buttons in a row, inside a Combobox pick-and-add row (`gap-2`). |
| space-3 | 12px | Button side padding, between header blocks (`px-3`, `gap-3`). |
| space-4 | 16px | Card padding on a phone, the gap of a form grid, between sections and between the cards of settings and forms (`p-4`, `gap-4`). |
| space-5 | 20px | Card padding from `sm` up, dialog padding, under the page header (`sm:p-5`, `mb-5`). |
| space-6 | 24px | Between tabs and under the tab bar, and between the cards of an item's page (`gap-6`, `mb-6`). |
| space-12 | 48px | Vertical padding of an EmptyState (`py-12`). |

## Radius

| Token | Value | Use |
|---|---|---|
| radius-sm | 4px | RETIRED in 6.7.0 (Steps 50 to 50e): `rounded`, `rounded-sm` and `rounded-xs` move to radius-md. Kept here only so old code reads. |
| radius-md | 6px | Controls: buttons, icon buttons, inputs, Combobox menu, tooltips, ColorChip (`rounded-md`). |
| radius-lg | 8px | Containers: cards, list rows, sections, dialogs, the save bar (`rounded-lg`). |
| radius-full | 9999px | Pills and discs: badges, switch track and knob, the EmptyState disc, round buttons over photos (`rounded-full`). |

## Shadow

| Token | Value | Use |
|---|---|---|
| shadow-lg | `0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)` | Things that float over the page: Combobox menu, tooltips of a ColorChip, the sticky save bar, the bar of ticked rows. Cards have a border, never a shadow. |
| shadow-sm | `0 1px 3px 0 rgba(0,0,0,0.1), 0 1px 2px -1px rgba(0,0,0,0.1)` | RETIRED in 6.7.0 Step 50e: `shadow-sm` and `shadow-md` move to shadow-lg (floating), or a ring or border (in the page). |

## Sizes

| Token | Value | Use |
|---|---|---|
| control-h | 36px | Height of buttons, inputs, Combobox, switch rows (`h-9`, `min-h-9`). Also the minimum touch target. |
| page-max | 80rem | Width cap of the page content (`max-w-7xl`, 6.7.0 Step 42). |
| dialog-sm | 26rem | Confirm dialogs (`max-w-dialog-sm` with `w-11/12`; `--container-dialog-sm`). 6.7.0 Step 47b. |
| dialog-md | 30rem | Form dialogs: AddDialog, Usage, Adjust, PathPicker (`max-w-dialog-md`), replacing 28, 30 and 32rem. 6.7.0 Step 47b. |
| dialog-lg | 60rem | Wide dialogs: `AddDialog wide` (`max-w-dialog-lg`). 6.7.0 Step 47b. |

Retired: `rounded`, `rounded-sm`, `rounded-xs`, `shadow-sm`, `shadow-md`, `text-[10px]` (Steps 50 to
50e remove them).