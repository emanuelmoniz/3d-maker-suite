# Patterns

How the components combine into pages. Each rule is already a standing rule in CLAUDE.md or a
design doc; this page puts them in one place with the code to copy.

## Page spacing

- A page is the `PageHeader`, then **one container with the cards**. The container gives the space;
  a card never has an outer margin (`mt-`, `mb-`, `my-` on a card fail `pnpm design:check`).
- The table: an item's page `grid grid-cols-1 gap-6`, settings pages and forms `grid gap-4` (halves
  in `cardGrid`), rows in a card `gap-1.5` to `gap-4`.
- A new card goes **inside** the container, never after it — after it, the card touches the one above:

  ```jsx
  // wrong: the card is after the page's grid
  <div className="grid gap-6 lg:grid-cols-2">…</div>
  {publishingEnabled && (
    <PublishingSection project={project} />
  )}
  ```

  ```jsx
  // right: the same card inside the container
  <div className="grid grid-cols-1 gap-6">
    <div className="grid gap-6 lg:grid-cols-2">…</div>
    {publishingEnabled && <PublishingSection project={project} />}
  </div>
  ```

- **Copy:** `apps/web/src/pages/clients/ClientDetailPage.tsx`.

## Lists: `DataTable`

- **Every list is a `DataTable`.** Rows are cards (ADR-0028), no pictures in them; a colour is a
  `ColorChip`.
- `DataTable` measures and picks the layout: **one line** under the headers when every card fits,
  else **several lines** with the title on top and each field under its label. Never a list that
  scrolls sideways.
- Search, filters and sort live in the **Filters & Order** card above the list, closed at first,
  built from the column settings (`filterValue`, `filterOptions`, `sortValue`; `filter`, `sort` with
  `server`). The title column's text filter is the search box. A page never adds its own bar.
- The card stays at the top while scrolling, with the bar of ticked rows under it. A bulk change's
  result goes in `DataTable`'s `notice`.
- Start order is `defaultSort`. Row actions are a column with `rowActions` (`corner` for icon
  buttons, `row` for text buttons). A shared column width is `width: "16rem"`.
- **Row actions:** edit, duplicate, make default, archive and delete are icon buttons in the
  `corner`, always in this order and with these icons (`Pencil`, `Copy`, `Star`,
  `Archive`/`ArchiveRestore`, `Trash2 text-bad` last), each with a label that names the row
  ("Delete {{name}}"); a text button (`row`) is only for an action that has no known icon, such as
  **Log done** or **Accept**; deleting is never a text button in a list.
- **Ticked rows:** a module's list, and a settings list that can grow long (tags, hub machines), lets
  rows be ticked: `archiveColumn` when they can be archived (it brings the bar), else `select` with a
  `DeleteBar`; a short settings table (roles, templates, AI connections, project folders) may go
  without. The bar's buttons are secondary with the count ("Delete 3"), the right is **Manage** on the
  module, the result is `SelectionResult`. Copy: `ClientsPage.tsx` (archive), `PublishingPage.tsx`
  (delete only).
- **Copy:** `apps/web/src/pages/clients/ClientsPage.tsx`.

## Forms and saving

- Fields are `FormField` (label, optional `hint`, `note`, error) in `grid items-start gap-4
  lg:grid-cols-2`; a `wide` field spans the row.
- **One save bar.** `SaveBar` (or `SavePage` on settings) straight in the form, never in a `div` of its
  own; from the first edit it sticks to the bottom of the screen and says "Unsaved changes", then
  "Saved". Never a Save button at the end of a page. Dialogs keep their own Save and Cancel.
- Leaving with unsaved changes asks "Leave without saving?".
- **Copy:** `apps/web/src/pages/clients/ClientFormPage.tsx`.

## Dropdowns: `Combobox`

- Every pick list is the searchable `Combobox`: type to filter, same look everywhere. Never a bare
  `<select>` or a hand-made list.
- **Pick and add:** visible label, the Combobox and an Add `Button` with a `Plus` icon in a
  `flex gap-2` row (the quote page's Project field); `PickerWithAdd` when Add opens a dialog.
- **Copy:** the Preview file field of `ProjectFormPage.tsx`.

## Menus

- Several actions on one thing: one `Menu` with `text` (a secondary `Button` with a chevron), never a
  text without a border. A single action is a `Button`, not a menu.
- Items are ghost `Button`s with `justify-start`. The "⋯" stays the default for a row or a corner.
- Source: [Menu](components.md#menu).

## AI actions

- An AI button carries the `Sparkles` icon and is named "AI" plus what it is for: **AI Info**,
  **AI Tags** — never a bare "AI". Several actions: a `Menu` with `text`; one action: a secondary
  `Button`.
- Every AI action is the same path: the button → the prompt window (`AiPromptDialog`, the whole
  prompt editable, **Send**) → the answer. Never a call without the prompt shown first: the model
  gets exactly what was on the screen.
- Source: `AiMenu.tsx`, `AiPromptDialog.tsx`, `TagPicker.tsx`.

## Hints: the (i) icon

- Explanations live behind `HintIcon`, through the `hint` prop of `FormField`, `Section`,
  `PageHeader`, `AddDialog`/`FormDialog`, `Collapsible`, `SearchPicker`.
- The icon sits next to what it explains, never on a line of its own. Errors stay visible red text;
  state about a value goes in `note`.
- Source: [Hints](hints.md).

## Busy buttons

- Every button that sends a request gets `busy={mutation.isPending}`: disabled at once, spinner after
  about 1s, `aria-busy`. Busy until the result is on screen.
- In a list only the pressed row is busy. An action behind a confirm is busy on the dialog's
  button. On error the button comes back and the error shows as `role="alert"` text.
- Not for uploads with a known size (`<progress>`) or restarts (the full-screen overlay).
- Source: [Busy](busy.md).

## Dialogs

- `ConfirmDialog` for a yes/no on one named thing ("Archive {{name}}?"); `FormDialog` / `AddDialog`
  for a small form. Native `<dialog>`, `backdrop` behind, title in `section-title`, actions at the
  bottom right, the destructive one `danger`.
- Widths are named: `w-11/12 max-w-dialog-sm` for a confirm, `max-w-dialog-md` for a form,
  `max-w-dialog-lg` for a wide one (Step 47b). Never `w-[min(92vw,…)]`.

## Folding sections

- `Collapsible` is closed by default (`defaultOpen` to change). On a narrow card the name takes its own
  line: fields and buttons in `end`, a checkbox or picture in `start`, one icon button in `corner`.

## Notices and badges

- A message that belongs to the page (a backup is due, a template has a problem, the server needs a
  restart) is a `Notice` with a `tone` (`info`, `warn`, `bad`): a tinted box with the text and any
  buttons. Never a hand-made bordered box (Step 48d).
- A state of a row or a record is a `Badge` with a `tone` (`neutral`, `accent`, `ok`, `warn`, `bad`,
  `outline`). Never hand-written pill classes (Steps 48b, 48c).
- A list's bulk result stays in `DataTable`'s `notice` (`SelectionResult`).

## Empty, loading and error states

- An empty page is an `EmptyState`: accent disc with the page's icon, one title, one sentence, one
  action. An empty filtered list says "No results" inside the list.
- Errors from the server show as `role="alert"` text in `bad` where the action was.