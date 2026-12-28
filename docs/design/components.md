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
- The **"⋯" is the default** trigger (`MoreHorizontal`). `triggerClass` restyles a trigger; outside `Menu.tsx` it fails `pnpm design:check` (rule `menu-trigger`) unless a `design-ok: <reason>` comment above it says why (the editor toolbar, the sidebar user menu).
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
- `freeLabel` (only with `free`): the typed name is listed **last**, under that text (a group head), so Enter takes the first match; the value and the text left in the field are still the plain name. `TagPicker` uses it for `Create "name"` and `Use "name" here too`.
- `onTyped` fires with every keystroke, so a parent can act on the typed name before it is picked; a changed `resetKey` clears the typed text and closes the list, after the parent consumed the name (`TagPicker` clears the field after Add/Create).
- Keyboard: arrows move, Enter picks, Escape closes.

Copy from: the Preview file field of `ProjectFormPage.tsx`. Source: `apps/web/src/components/Combobox.tsx`.

## FilePicker

The one way to add a file of a project: the label, the `Combobox` and **Add** in a `grid max-w-md gap-1.5`, **Add** a secondary `Button` with `Plus` and disabled while nothing is picked.

- Adding a file of a project is always this; the added ones are rows below, the others are never listed. The caller passes the files not added yet, so the picker offers only those; it keeps the picked path itself and clears it after **Add**.
- The rows under it are the caller's own (`<ul>` of `<li>`, each with its remove button), never the picker's.

Used by `SliceSetup` (the print setup's files) and the listing page's **Files** field. Source: `apps/web/src/components/FilePicker.tsx`.

## Switch

An on/off setting that takes effect as a value of the form: a checkbox with `role="switch"` drawn as a track and knob.

- Label on the right of the track, the whole row clickable, at least 36px tall.
- On is `accent`; off is `border`; the knob is `surface`. Focus draws the accent ring around the track.
- A hint goes in its `hint` prop: the (i) icon sits beside the label on the same line, outside the
  label (a click on it never turns the switch). Never a `<HintIcon>` written after a `<Switch>`.
- A switch is part of the form and saved with the `SaveBar`; it never saves by itself.

Source: `apps/web/src/components/Switch.tsx`.

## HintIcon

The (i) icon that holds every explanatory hint: shown on hover, keyboard focus and tap; Escape or a click outside closes it.

- Use it through the `hint` prop of `FormField`, `Section`, `PageHeader`, `AddDialog`/`FormDialog`, `Collapsible`, `SearchPicker` and `Switch`; on its own only next to a checkbox label.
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
- No outer margin: the page's container spaces it (Patterns, Page spacing).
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
- No outer margin: the page's container spaces it (Patterns, Page spacing).
- The Filters & Order card above every list is one of these.

Source: `apps/web/src/components/Collapsible.tsx` and `FoldHeader.tsx`.

## Tabs

Links between the sub-pages of one area, drawn as a row on a rule.

- Each tab is a router link; the active one (`data-status="active"`) has the accent underline and `text` colour, the others `muted`.
- At least 40px tall, `space-6` apart. The row never scrolls sideways: the tabs that fit show, the open tab always, and the rest go under **More** at the row's end, measured by `fitTabs`. A row whose tabs fit looks as before.
- Tabs switch pages, not form sections: a long form uses `Section`s.

Source: `apps/web/src/components/Tabs.tsx`.

## DataTable

Every list in the app: a table whose rows are cards, with its search, filters and sort in the Filters & Order card above it.

- **Layouts (ADR-0028):** DataTable measures and picks. **One line** under the headers when every card fits; else **several lines**, with the title on top and each other field under its label. Never a list that scrolls sideways.
- **Filters & Order:** a `Collapsible` above the list, closed at first, built from the column settings (`filterValue`, `filterOptions`, `sortValue` in client mode; `filter`, `sort` with `server`). The title column's text filter is the search box. A page never adds its own bar. It stays at the top while scrolling, with the bar of ticked rows under it.
- **A filter over several values:** `filterValue` may return a list of strings; a row matches when any of them is picked, and a `~text` when any of their labels holds it (the tags' types: a tag for projects and prints shows for "Prints" and for "Prints, Spools").
- **Columns:** `title: true` on the one that names the row; a shared width is `width: "16rem"`, never classes; numbers align right with tabular figures. A `fit` column (`fit: true`, the tags column) asks for no width of its own — it takes the free space first, up to the widest content the list measures — so its tags never break a one-line list.
- **Row actions:** a column with `rowActions` (`corner` for icon buttons, `row` for buttons with text); delete is always the red trash icon in the corner, never a text button (Patterns, Lists).
- **Ticked rows:** a module's list lets rows be ticked (`archiveColumn`, or `select` with a `DeleteBar`); a short settings table may go without (Patterns, Lists).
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
- For a small form, `FormDialog` / `AddDialog` (`max-w-dialog-md`, 30rem; `wide` is `max-w-dialog-lg`). `FormDialog`'s `before` draws content above its form, for content with forms of its own (the New spool window's **Find the color instead** fold).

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
- The trash icon is always `text-bad`, in every list.

Source: `apps/web/src/components/IconButton.tsx`.

## Notice

A message box on a page: one bordered, tinted box with the text and any buttons inside it. The tone is `info` (a border on the surface), `warn` or `bad` (the state colour at 40% under a 10% tint), like the `Badge` tones but for a whole box.

- A message about the page: a state the user must act on, a warning while something runs, an explanation with a link. A list's bulk result stays `SelectionResult` in `DataTable`'s `notice`.
- The layout classes of the box (a `grid gap-3`, a `flex` row, an `mb-5`) go in `className`; the content stays as it is.
- No `role` of its own: a caller passes `role="alert"` or `role="status"` when the box had one.

Source: `apps/web/src/components/Notice.tsx`.

## Dates and times

A date or time is typed in the format chosen in Settings, never a bare `type="date"` or `datetime-local`.

- `DateInput`: a day. Works controlled or not; with `name` the form gets the ISO day, empty if the text is not a valid day in `min`..`max`.
- `TimeInput`: a time of day, in the locale's 12 or 24 hour clock.
- `DateTimeInput`: a day and a time as `yyyy-mm-ddThh:mm`.
- `DateRangePicker`: a from and a to day for a filter (`{ from?, to? }`, ISO days).
- Inside a `FormField`: `{(p) => <DateInput {...p} … />}`. Showing a date is `formatDate` from `lib/format.ts`.

Source: `apps/web/src/components/DateInput.tsx`, `TimeInput.tsx`, `DateTimeInput.tsx`, `DateRangePicker.tsx`.

## Cost fields

The money and count fields of quotes, projects and print setups. They share one look so a figure is edited the same everywhere.

- `DiscountFields`: a discount as a percent or an amount, with the type picked beside it.
- `PlateCostFields`: a plate's cost items (labor, energy, …), each either "what the settings say" or an override.
- `PrintsInput`: the "Prints" count of a file or plate, a whole number that never drops to 0 while it is being retyped.
- A number that can be emptied is a `DecimalInput` (see [Input](#input)).

Source: `apps/web/src/components/DiscountFields.tsx`, `PlateCostFields.tsx`, `PrintsInput.tsx`.

## AI actions

Anything that sends a text to the AI model goes through these, so the person always sees what happens ([Patterns](patterns.md)).

- `AiMenu`: the **AI Info** button of a text field, a `Menu` with `text`: Write a README, Improve, Shorten, Translate.
- `AiPromptDialog`: the task's whole prompt before it goes — a `FormDialog` (`wide`, **Send**) with the connection's name, an editable **Prompt** `Textarea`, a closed **Rules for the AI** fold and **Reset**. Nothing reaches the model until **Send**.
- `AiDraftDialog`: opens with `AiPromptDialog`; **Send** runs the task with exactly that prompt and the connection that showed it, and the window with the model's answer (a draft) follows: the text, Replace text, Add below, Try again, Edit prompt or Cancel. Nothing is saved until the page's own Save.
- A one-off AI action (**AI Tags**) is a `Button` that opens `AiPromptDialog`; its answer goes through the same error texts.

Source: `apps/web/src/components/AiMenu.tsx`, `AiPromptDialog.tsx` and `AiDraftDialog.tsx`.

## Tags

A tag is a name with a color. A `TagChip` is a small pill filled with the tag's own color, the text black or white as `textOn` (in `accent.ts`) picks the readable one; never a bullet. `TagList` shows an item's tags, wrapping, and nothing at all while tags are switched off. `TagPicker` edits an item's tags in a form.

- The tag's color comes from data, so it is an inline `style` (as in `ColorChip`), never a palette class.
- `TagChip` with `onRemove` draws an **x** after the name (`common:picker.remove`); a form's pills take the tag off that item only.
- `TagPicker` (one `type`): the item's tags as `TagChip`s with `onRemove`, then one row — the `Combobox` (`free`, `freeLabel`), the color input and a secondary **Add**/**Create** button. The list holds only the tags allowed for the type and not already on the item; a name nobody uses is offered as `Create "name"` (made for this kind only), a tag not allowed here as `Use "name" here too`.
- In a list the tags go in their own `fit` column, as `TagCell`: in a one-line list as many as fit, the rest behind a **+x** pill (hover, focus and press open a card with them, as `ColorChip`'s does); in several lines, all of them, wrapping.

Source: `apps/web/src/components/TagList.tsx` (`TagChip`, `TagList`, `TagCell`) and `TagPicker.tsx`.

## Swatch and AccentField

- `Swatch`: a filament color as a small square with a mid-gray edge, decorative (the text beside it says what it is). `lg` is the square of a print setup's slots. In a list a color is a `ColorChip`.
- `AccentField`: the accent color pick in Settings: the five names plus **Custom**, which shows a color box under the `Combobox`.

Source: `apps/web/src/components/Swatch.tsx` and `AccentField.tsx`.

## Links and references

Small pieces that point somewhere. Anything clickable with a text that goes to another page is one of these, a `Button` or a router link, never a bare `<a>` with its own classes.

- `BackLink`: back in history when the app has some, else to a fixed route; the first thing in a `PageHeader` of a sub-page.
- `HelpLink`: the Help icon that opens a section of the guide in a new tab. `PageHeader` draws it; a page rarely needs it alone.
- `SettingsLink`: the link to a module's settings, shown only to who may open them (`useSettingsAccess`).
- `ProjectRef`: a project's name linked to its page, or "Other project" for one the user can't see.
- `ItemMissing`: the page of an item that is gone or private, with one text for both and a link back to its list.

Source: `apps/web/src/components/BackLink.tsx`, `HelpLink.tsx`, `SettingsLink.tsx`, `ProjectRef.tsx`, `ItemMissing.tsx`.

## Archive, restore and delete

`ArchiveActions` is the one set of buttons for an item of any of the entities that can be archived (ADR-0018): Archive or Restore, and Delete, as buttons on its page or as icons in a list row (`compact`). A delete the server refuses names what uses the item (`Dependents`) and offers Archive instead. `ArchivedBadge` is the "Archived" `Badge`. `archiveColumn` is a list's actions column for those entities: the icons, and the ticked rows with `BulkBar` (**Manage** on the module).

A list whose rows can only be deleted, not archived (Settings → Tags, the publishing list, the bulk add list), takes `DataTable`'s `select` with a `DeleteBar`: the ticked rows, more secondary buttons of the list (`children`, before **Delete N**), one **Delete N**, a confirm with the list's own title and description, then one request each; the result says how many were deleted, and the ones that failed stay ticked and are named.

Source: `apps/web/src/components/ArchiveActions.tsx`, `DeleteBar.tsx`.

## Bulk edit fields

`BulkField` is one field of a bulk edit form: a choices `Combobox` (**Don't change** first, muted until you change it, the accent border once changed), and the value's control under it while the choice is **Set a value**. `fieldClass` is its muted/changed classes, shared with the import review's bulk edit window. The bulk add list's window (`BulkLinesDialog`) builds every field of the Edit window this way, each on **Don't change** at first.

Source: `apps/web/src/components/BulkField.tsx`, `pages/filament/scan/BulkLinesDialog.tsx`.

## List bar and selection

The parts `DataTable` is made of; a page uses `DataTable`, not these.

- `ListBar`: the **Filters & Order** card above a list, built from the column settings.
- `SelectionBar` and `SelectionResult`: the bar of ticked rows under it and a bulk change's result (`DataTable`'s `select` and `notice`).
- `numberColumn`: the "#" column of a numbered list: the number, linked like the title.

Source: `apps/web/src/components/ListBar.tsx`, `SelectionBar.tsx`, `NumberColumn.tsx`.

## Root badges

`RootStateBadge` says what state a project root is in; `RootMountBadges` adds "Rescanned only" (a network share) and "Read-only" (a read-only mount). Both are `Badge`s.

Source: `apps/web/src/components/RootStateBadge.tsx`.

## Text, pictures and documents

- `Markdown`: a Markdown text as safe HTML (a README, a description); relative links and images go through `resolve`.
- `MarkdownEditor`: the write and preview panes of a markdown text — a `Textarea` (size `editor`, monospace) and the `Markdown` preview side by side from lg up, tab-like toggles below that; the text is controlled (`value`/`onChange`), `resolve` for its links and images, `plain` for a `.txt`. Used by the project's description editor and the listing's description.
- `ImageViewer`: the full-screen picture viewer (zoom, pan, next and previous), mounted only while open.
- `PdfPreview` and `PdfPages`: a PDF's pages drawn with pdf.js (loaded when first shown), with zoom steps in the editor.
- `VariableChips`: the click-to-insert `{{variables}}` of a template editor; `useVariableInsert` keeps the cursor's place.

Source: `apps/web/src/components/Markdown.tsx`, `MarkdownEditor.tsx`, `ImageViewer.tsx`, `PdfPreview.tsx`, `PdfPages.tsx`, `VariableChips.tsx`.

## Email

- `EmailListInput`: addresses as removable chips: Enter, a comma, a semicolon, leaving the field or a paste turns the text into chips. `invalidAddresses` names the ones to fix.
- `SendEmailDialog`: the window that fills a template and sends a quote or an order by email (To, Cc, Bcc, subject, text); `SendQuoteDialog` and `SendOrderDialog` wrap it.

Source: `apps/web/src/components/EmailListInput.tsx` and `SendEmailDialog.tsx`.

## Quotes and print setup

- `SliceSetup`: the plates of a project's or a quote's 3MF files with their printer, preset and filament slots, and each plate's slice state.
- `CostBreakdown`: the pieces of a cost summary (`MaterialUsage`, `ProductionCost`, …): label and value rows, the total strong.
- `ReviewLevelField`: the review level of prints recorded automatically (never, when unsure, always, or "use the default" that follows the level above, shown with whose it is).

Source: `apps/web/src/components/SliceSetup.tsx`, `CostBreakdown.tsx`, `ReviewLevelField.tsx`.

## BarSeries

A bar chart of prints, hours or a total per period, with round-number ticks (`niceTicks`), value axes on both sides and a date and value tooltip (hover, tap, keyboard). Axis and grid colors are the `muted` and `border` tokens.

Source: `apps/web/src/components/BarSeries.tsx`.

## SystemInfo

A machine's live CPU, memory, disks and addresses as one panel of meters with the same number of lines, and `SystemUpdated` for when it was read.

Source: `apps/web/src/components/SystemInfo.tsx`.

## CopyButton and Write

- `CopyButton`: copies a one-time code; the result is announced in an `aria-live` region and shown for a moment, and a failure asks the person to select the code by hand.
- `Write`: shows its children only to who has the permission (write, or a module's `level`) and only `when` that one thing can be changed. The server enforces the same; this hides dead buttons.

Source: `apps/web/src/components/CopyButton.tsx` and `Write.tsx`.
