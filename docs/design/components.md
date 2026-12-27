# Components

One section per building block, each naming its source file. The live versions are on the `/design`
page of a dev build (`pnpm dev`).

## Button

Every clickable action that isn't a link: four variants, one height, and a `busy` state for requests.

- **Variants:** `primary` (accent fill) for the one action a view is for, at most once per view; `secondary` (the default: bordered surface) for everything else; `ghost` for quiet actions in toolbars and rows; `danger` (bad fill) only for the destructive button inside a confirm.
- **Busy:** every button that sends a request gets `busy={mutation.isPending}`. It disables at once, sets `aria-busy`, and shows the spinner after about 1 s (a fast action doesn't flicker). Never change the label to "Saving…", never a spinner of your own ([Busy](busy.md)).
- **Icons:** a lucide icon at 16px before the label (`<Plus />` for Add). An icon-only button is an `IconButton` ([IconButton](#iconbutton-coming-in-670)): it requires a `label`, the accessible name and the tooltip.
- **Text:** a verb in sentence case: "Archive", "Restore", "Save first".
- Height is `control-h` (36px), radius `radius-md`, label weight 500.
- `danger` text is `bad-fg` (Step 47): 5.6:1 light, 6.5:1 dark.

Consumer supplies: `variant`, `busy`, children (an i18n string, optionally an icon), and the usual button props. `type` defaults to `"button"`.

Source: `apps/web/src/components/Button.tsx`. The class string is exported as `buttonClass(variant, className)`; anything drawn as a button takes it, so the look is never copied by hand.

## Menu

Several actions on one thing: native `<details>`, Enter/Space open it, a click outside, Escape or a pick closes it. The panel is fixed and follows the trigger, so a scrolling table doesn't clip it.

- **A text trigger is always `text`**: `<Menu label text={<>…</>}>` draws a secondary `Button` (via `buttonClass`) with the text and a `ChevronDown`, as wide as its content, and the panel opens under its left edge. Never a text trigger styled by hand: a plain text with no border reads as a label, not a button.
- The **"⋯" is the default** trigger (`MoreHorizontal`, `triggerClass` styles it).
- Items are ghost `Button`s with `justify-start`.

Source: `apps/web/src/components/Menu.tsx`. Copy from: `AiMenu.tsx`.

## FormField

A labelled form control: the label, an optional (i) hint, the control, then a note or an error under it.

- The control comes from a render prop: `<FormField label hint>{(p) => <input {...p} className={inputClass} />}</FormField>`. `p` carries `id`, `aria-describedby` and `aria-invalid`, so the label, note and error are wired for screen readers.
- **hint** is the (i) icon next to the label ([Hints](hints.md)); never a muted paragraph.
- **note** is visible muted text about the value ("2 files were left out").
- **error** is red text under the field (`text-bad`) and turns the input border `bad`.
- Forms lay fields two by two from `lg`: `formGrid` (`grid items-start gap-4 lg:grid-cols-2`); a `wide` field spans the row.
- Inputs use `inputClass` (36px, `radius-md`, `border-strong`, `surface`). New code uses the `Input` and `Textarea` components (Step 48), which wrap it; a textarea is always `Textarea`. Existing `inputClass` inputs stay: they already share the one style.

Source: `apps/web/src/components/FormField.tsx`.

## Combobox

The one pick list of the app: an input you type into to filter, with a list of options under it.

- **Every dropdown is a Combobox**, never a bare `<select>` or a hand-made list.
- Inside a `FormField`: `{(p) => <Combobox {...p} options={…} value onChange />}`. The chevron is painted on the input (no wrapper element).
- The open list floats: `radius-md`, `border`, `surface`, `shadow-lg`, at most 16rem tall. The active option has `surface-2`; the selected one a check; a disabled one is `muted`.
- **Pick and add:** label, Combobox and an Add button (with `Plus`) in a `flex gap-2` row; `PickerWithAdd` when Add opens a dialog.
- Keyboard: arrows move, Enter picks, Escape closes.

Copy from: the Preview file field of `ProjectFormPage.tsx`. Source: `apps/web/src/components/Combobox.tsx`.

## Switch

An on/off setting that takes effect as a value of the form: a checkbox with `role="switch"` drawn as a track and knob.

- Label on the right of the track, the whole row clickable, at least 36px tall.
- On is `accent`; off is `border`; the knob is `surface`. Focus draws the accent ring around the track.
- A switch with a hint: the (i) icon follows the label on the same line.
- A switch is part of the form and saved with the `SaveBar`; it never saves by itself.

Source: `apps/web/src/components/Switch.tsx`.

## HintIcon

The (i) icon that holds every explanatory hint: shown on hover, keyboard focus and tap; Escape or a click outside closes it.

- Use it through the `hint` prop of `FormField`, `Section`, `PageHeader`, `AddDialog`/`FormDialog`, `Collapsible` and `SearchPicker`; on its own only next to a switch or checkbox label.
- It sits next to what it explains, never on a line of its own and never as a paragraph.
- Text: one i18n string. The accessible name is `common:hint` ("Hint").
- Icon 14px `muted`, tooltip `small` text on `surface` with a `border`, at most 16rem wide.

Rules: [Hints](hints.md). Source: `apps/web/src/components/HintIcon.tsx`.

## Badge

A pill of one or two words that says a state: the state colour at 15% under text in that colour. Every state pill in the app is a `Badge` — printer and root states, quote status, maintenance due, catalog sources, accounts, archive, filament and the quotes list. A page never writes its own pill classes.

- `tone` picks the colour: `neutral` (`bg-surface-2 text-muted`, the quiet default), `accent`, `ok`, `warn`, `bad` or `outline` (`border border-border text-muted`, for a state that is not bad, only different — e.g. "By hand").
- One or two words, never a sentence: a longer message is a `Notice` or plain text.
- `className` appends layout only (a margin next to a sibling); the pill's own classes live in the component.
- `warn` text is 4.5:1 or more on every surface since Step 47.

Source: `apps/web/src/components/Badge.tsx`.

## EmptyState

What a page shows before it has anything: the page's icon in an accent disc, one title, one sentence, one action.

- Dashed `border`, `radius-lg`, centred, `space-12` top and bottom.
- Title in `section-title`; the sentence `muted`, at most 24rem wide.
- The action is usually the page's primary Add button.
- A list that is empty because of filters doesn't use it: `DataTable` says "No results" inside the list.

Source: `apps/web/src/components/EmptyState.tsx`.

## SaveBar

The one way a page or form saves: a bar with the status on the left and Save on the right, which sticks to the bottom of the screen from the first edit on.

- Put it straight in the form or page (`SavePage` on settings pages), never in a `div` of its own: it could not stay in view. Its grid place goes in its `className`.
- Status: "No changes", "Unsaved changes", then "Saved" where Save was pressed (`role="status"`).
- Sticky: `bottom-16` on phones (above the bottom bar), `bottom-4` from `md`, with `shadow-lg`.
- Leaving with unsaved changes asks "Leave without saving?".
- Never a Save button at the end of a page. Dialogs keep their own Save and Cancel.

Source: `apps/web/src/components/SaveBar.tsx`.

## PageHeader

The top of every page: an optional back link, the title with its Help link and (i) hint, a description, and the page's actions on the right.

- Top-level pages: `page-title` (h1, 20px). Pages with a back link: `subpage-title` (h2, 18px).
- `hint` goes behind the (i) icon after the Help link; `description` is only for content the page is about (an email address, an uptime).
- Actions wrap under the title on a phone; the primary one is the page's main Add.
- The title is never hard-coded: an i18n key, or the record's name.

Source: `apps/web/src/components/PageHeader.tsx`.

## Section

A titled card that groups related fields or content on a page.

- `radius-lg`, `border`, `surface`; padding 16px on a phone, 20px from `sm`. No shadow.
- Heading row: `section-title` (h2) with its optional (i) hint on the left and an optional link on the right.
- Content is a `grid gap-4`.
- For content that can be hidden, use `Collapsible` instead.

Source: `apps/web/src/components/Section.tsx`.

## Collapsible

A card that folds: a header button with a chevron, the name and an optional subtitle, and its content below a line.

- Closed by default; `defaultOpen` to change.
- The header is at least 56px, `surface-2` on hover, with the accent focus ring. The chevron turns 90° when open.
- On a narrow card the name takes its own line: fields and buttons go in `end`, a checkbox or picture in `start`, one icon button in `corner`. The hint stays at the right of the name's line.
- `FoldHeader` for a custom header with the same behaviour.
- The Filters & Order card above every list is one of these.

Source: `apps/web/src/components/Collapsible.tsx` and `FoldHeader.tsx`.

## Tabs

Links between the sub-pages of one area, drawn as a row on a rule.

- Each tab is a router link; the active one (`data-status="active"`) has the accent underline and `text` colour, the others `muted`.
- At least 40px tall, `space-6` apart; the row scrolls sideways on a phone instead of wrapping.
- Tabs switch pages, not form sections: a long form uses `Section`s.

Source: `apps/web/src/components/Tabs.tsx`.

## DataTable

Every list in the app: a table whose rows are cards, with its search, filters and sort in the Filters & Order card above it.

- **Layouts (ADR-0028):** DataTable measures and picks. **One line** under the headers when every card fits; else **several lines**, with the title on top and each other field under its label. Never a list that scrolls sideways.
- **Filters & Order:** a `Collapsible` above the list, closed at first, built from the column settings (`filterValue`, `filterOptions`, `sortValue` in client mode; `filter`, `sort` with `server`). The title column's text filter is the search box. A page never adds its own bar. It stays at the top while scrolling, with the bar of ticked rows under it.
- **Columns:** `title: true` on the one that names the row; a shared width is `width: "16rem"`, never classes; numbers align right with tabular figures.
- **Row actions:** a column with `rowActions` (`corner` for icon buttons, `row` for buttons with text).
- **No pictures** in rows (thumbnails, logos); a colour is a `ColorChip`.
- Start order is `defaultSort`, shown in Order. A bulk change's result goes in `notice`.

Copy from: `apps/web/src/pages/clients/ClientsPage.tsx`. Source: `apps/web/src/components/DataTable.tsx`.

## StatCard

One number with its label and an optional hint line, for dashboards and summary rows.

- `radius-lg` card with a `border`, 16px padding.
- Label `muted`; value in `stat-value` (24px, 600, tight); hint in `small` `muted`.
- The value is formatted with `lib/format.ts` (`formatNumber`, `formatCurrency`, `formatWeight`), never `toFixed`.

Source: `apps/web/src/components/StatCard.tsx`.

## ColorChip

How a colour appears anywhere in the app: a small square of that colour with a `muted` 1px edge, which shows a larger swatch with its name and code on hover or focus.

- The only picture allowed in a list card; 28px in one-line lists, 40px in several-line cards.
- The edge (`muted`) keeps white and black chips visible in both themes.
- The colour comes from data (a spool, a filament); the hex is the one place raw colours belong.

Source: `apps/web/src/components/ColorChip.tsx`.

## ConfirmDialog

A modal yes/no about one named thing: a title that asks, one sentence that says what happens, and two buttons.

- Native `<dialog>` over `backdrop`; `radius-lg`, `border`, `surface`, 20px padding; `w-11/12 max-w-dialog-sm` (26rem).
- Title names the thing: "Archive {{name}}?". The description says the result, not "Are you sure?".
- Buttons at the bottom right: Cancel (secondary), then the action: `primary`, or `danger` when it destroys data.
- The action is `busy` while it runs and the dialog closes when it ends (`onSettled`); an error shows inside as `role="alert"`.
- For a small form, `FormDialog` / `AddDialog` (`max-w-dialog-md`, 30rem; `wide` is `max-w-dialog-lg`).

Source: `apps/web/src/components/ConfirmDialog.tsx`.

## Input

A styled text input built on `FormField`'s `inputClass`: the same border, height and error tint every field draws.

- Use it in a `FormField` render prop: `{(p) => <Input {...p} … />}`. A number field in a quote or a discount is `DecimalInput`.
- `className` appends after `inputClass`, for a field's own size.
- `ref` is a plain prop (React 19), no `forwardRef`.

Source: `apps/web/src/components/Input.tsx`.

## Textarea

A styled textarea, the same border and error tint as an `Input`, with its own padding.

- `size` is `"md"` (a note, `h-20`), `"lg"` (a longer answer, `h-24`), `"xl"` (a read-only text, `h-40`) or `"editor"` (a full editor, `h-96`). A textarea is always `Textarea`; the height comes from `size`, never a stacked class on `className`.
- Use it in a `FormField` render prop, as `Input`.

Source: `apps/web/src/components/Textarea.tsx`.

## IconButton

An icon-only button: one lucide icon as its child, no text of its own.

- `label` is required: the accessible name and the tooltip.
- `variant` is `ghost` (a plain hover, the default) or `secondary` (bordered, as a `Button`).
- `busy` disables it and swaps the icon for a spinner after about 1 s, like `Button`'s `busy` ([Busy](busy.md)).

Source: `apps/web/src/components/IconButton.tsx`.

## Notice

A message box on a page: one bordered, tinted box with the text and any buttons inside it. The tone is `info` (a border on the surface), `warn` or `bad` (the state colour at 40% under a 10% tint), like the `Badge` tones but for a whole box.

- A message about the page: a state the user must act on, a warning while something runs, an explanation with a link. A list's bulk result stays `SelectionResult` in `DataTable`'s `notice`.
- The layout classes of the box (a `grid gap-3`, a `flex` row, an `mb-5`) go in `className`; the content stays as it is.
- No `role` of its own: a caller passes `role="alert"` or `role="status"` when the box had one.

Source: `apps/web/src/components/Notice.tsx`.