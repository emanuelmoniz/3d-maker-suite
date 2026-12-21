# Hints: the (i) icon

Every explanatory hint in the app lives behind a small **(i) icon**, never as a paragraph of muted
text. The icon shows its hint on hover, on keyboard focus, and on click (touch); Escape or a click
outside closes it.

## Components

- `apps/web/src/components/HintIcon.tsx` — the (i) icon and its tooltip. Takes `text` (a ReactNode;
  usually one i18n string). The accessible name is `common:hint`.
- `FormField` (`hint` prop) — renders the hint as a `HintIcon` next to the field's label. Errors
  stay a red paragraph under the field (`text-bad`); only hints move behind the icon. State about
  the field's value (what was left out) goes in its `note` prop: visible muted text under it.
- `PageHeader` (`hint` prop) — renders the page's explanation as a `HintIcon` next to the title,
  after the Help link. `description` stays for content the page is about (an email, an uptime).
- `Section` (`hint` prop) — renders the hint next to the section title in its heading row.
- `AddDialog` / `FormDialog` (`hint` prop) — renders the hint next to the dialog's title.
- `Collapsible` (`hint` prop) — renders the hint in the card's title row, outside the fold button. The hint stays at the right of the name's line, also on a narrow card.
- `SearchPicker` (`hint` prop) — renders the hint next to the picker's label.
- `HoverText`: a text cut short in a table cell, its whole text in a box on hover or focus. The link
  or button keeps the whole text as its `aria-label`. Used by the Alerts history title; not for hints.
- A switch or checkbox with a hint: the icon follows its label on the same line
  (`<Switch … />{" "}<HintIcon … />`, or a `flex items-center gap-1.5` row around a `<label>`).
- A block with no title of its own gets none: give the hint to the nearest label, heading or fold
  it explains. Never an icon on a line of its own. Steps to follow (a command's "run this:") stay
  visible text.

## Rules for new hints

1. **Placement:** the icon sits next to the thing it explains — the field's label, the section
   heading, the page title. Never as a paragraph under or beside it.
2. **Text:** one i18n string, as it always was. The icon adds no strings of its own.
3. **What is a hint:** text that explains what a field, section or page means or does. Text that
   reports state (empty, loading, offline, errors, "what happened") is not a hint and stays visible.
4. **Accessibility:** the tooltip renders only while open (focus, hover or click open it), so the
   icon's text never leaks into a label's text. While open it is `aria-describedby` from the icon's
   button. The field's own `aria-describedby` carries only its error. A dialog never opens with a
   hint showing: `AddDialog` and `UsageDialog` call `focusPastHint` after `showModal()`, so the
   first focus skips the (i) icon; a dialog with its own `showModal()` and a hint in its title does
   the same.
5. **Styling:** tooltip uses theme tokens (`bg-surface`, `border-border`, `text-xs`); no arbitrary
   values, no longhand.