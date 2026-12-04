# ADR-0025: Accounting: taxes, quote documents, email and document templates

- Status: Accepted (2026-12-03, Plan 6.4.0 Step 16). Later steps of the plan amend it (last: Step 22a).
- Date: 2026-12-03

## Context
Quotes, orders and clients are always in the menu, also for someone who only prints for themselves. Quotes have no taxes, and the app makes no document to send a client.

## Decision

### The Accounting switch
- A global preference `accountingEnabled`, on by default so nothing disappears on update. Only the Admin role changes it.
- Off is a UI matter, like tags: the menu group, the Settings tab and the module's pages go (they redirect home with a message), and so do the quote, order and print-order parts of other pages. The API, the data, backups, import and export stay.
- `/quotes/settings` stays open: the currency, the energy price and wear count in every print's cost. Settings → General links to it while the switch is off.
- A menu item names the preference that switches it (`needsPref`, `shell/nav.ts`); the route guard sends its pages home.

### Taxes
- Preferences `taxesEnabled` and `taxes`: a list of `{ id, name, percent }`. The id is stable, so a quote can point to a tax.
- A quote keeps the name and percent it used, so editing or removing a tax doesn't change old quotes (Plan 6.4.0 Step 21).

### Quote document settings
- `quoteValidityDays` (30), `quoteFooter` ("This document is not an invoice.") and `quoteGenericClient` ("Final consumer"). Like the failure reasons, the defaults are English data a person edits, not translation keys.
- Taxes and these three need Quotes, orders and clients with Manage.
- *Amended in Step 22a:* the footer and the generic client moved into the document templates (never released; migration 0162 drops their rows). `quoteValidityDays` stays, on the **Quotes** card.

### Company branding (amended, Step 18)
- Preferences `companyName`, `companyAddressLine1`, `companyAddressLine2`, `companyPostalCode`, `companyCity`, `companyCountry`, `companyEmail`, `companyPhone`, `companyWebsite` and `companyVat`, plain text, empty by default. `settings.branding` changes them.
- The company logo is a file, like the app logo (branding kind `company-logo`): PNG, JPEG or SVG, no WebP, because the PDF quote has to draw it. An SVG is stored as uploaded and served sandboxed.

### Email templates (amended, Step 19)
- Settings → Emails holds the mail server (the `email` channel, moved from Alerts settings) and the templates. A new on/off right `settings.emails` gates both (ADR-0016 amendment).
- Templates are one preference, `emailTemplates`, like `taxes`: a list of `{ id, name, type, subject, body, isDefault }`, at most one default per type. Types are `alert`, `test` and `quote` (`order` later). The page's Save stores the list.
- Each type has a built-in template with a fixed id (`builtin-<type>`). Like the quote footer, the built-ins are English data a person edits, not translation keys: core keeps them per language (`BUILT_IN_EMAIL_TEMPLATES.en`), and readers add back a missing one as shipped (`withBuiltIns`). So a built-in can't be removed, Reset copies its shipped text back, and a new type's built-in appears on update.
- `{{name}}` variables, listed per type (`EMAIL_VARIABLES`): `appName` and `company.*` everywhere, `alert.*` for alerts, `quote.*`, `client.name`, `project.names` and `user.name` for quotes. `fillTemplate` (core) fills them; an unknown name stays as written and is reported, and the editor warns about it.
- The message is Markdown. An email carries it as an HTML part (`renderEmail`, micromark, whose default output escapes raw HTML and drops unsafe links) and as the plain text. Values are escaped as literal Markdown first, so they add no formatting or markup of their own. The editor's preview renders the same HTML with sample values and the real company details.
- Alert emails and the test email use the default template of their type; the other channels (ntfy) keep their plain text.

### Taxes on a quote (amended, Step 21)
- Two targets: `production`, the price less labour over all prints (production cost, failure margin and markup), and `labour`, hours × rate over all prints. Each has its own tax or none.
- **Include tax in price** per target. Included: tax = price × rate ÷ (100 + rate), and the total stays the price. Not included: tax = price × rate ÷ 100, added to the total. Each target is rounded on its own to minor units, in integers. The preferences `taxProductionIncluded` and `taxLabourIncluded` (off, Quotes Manage) are what a new quote starts with.
- The quote keeps its choice in `form.taxes` (a copy of the tax per target) and the result in `quote.tax`: `net` and one line per taxed target (`target`, `id`, `name`, `percent`, `included`, `amount`). `quote.total` is what the client pays, so the list's sort, an order's price and later the document and email use it as is. Without a tax there is no `quote.tax`, which is also every older quote; no migration.
- Quote import and export don't carry taxes. A file that changes a saved quote's pricing works its kept taxes out again.

### Discounts on a quote (amended, Step 21b)
- One discount per target, the two of the taxes: `production` and `labour`, each `{ on, type, value }`. `percent` is 0 to 100; `amount` is minor units, taken once from the whole quote, not each print.
- `computeQuote` takes each off its target's price over all prints, never more than the target, rounded to minor units. Taxes are worked out on what is left. The production cost doesn't change.
- The quote keeps its choice in `form.discounts` and the result in `quote.discounts`: one line per target with a discount switched on and a value (`target`, `type`, `value`, `amount`). `quote.total` is after discount. Without one there is no `quote.discounts`, which is also every older quote; no migration.
- Quote import and export don't carry discounts. A file that changes a saved quote's pricing works its kept ones out again.
- `discountSchema` (core) and `DiscountFields` (web) are also what a client's default discount uses (Step 21c).

### A client's default discount (amended, Step 21c)
- `clients.discounts`: one nullable JSON column holding both targets (`discountsSchema`, in `schemas/discounts.ts` with the targets and types). A patch that leaves it out keeps it.
- It is only a starting value, copied into the quote's `form.discounts` when the client is picked in the quote form (`discountsForClient`, core). A client with a switch on replaces both targets. Picking one without, or none, clears each target still equal to the previous client's current default; any other stays. The server applies nothing, so saved quotes and quotes from a file never follow a client.
- Client import and export carry it as a type and a value column per target. A value needs its type; `0` switches the target off.

### The quote document (amended, Step 22)
- Made on the server with `pdfkit`, because the file has to be attached to an email (Step 23), and stored as `<dataDir>/quote-docs/<id>.pdf` (in backups, deleted with the quote). Only the last one is kept. `quotes.documentAt` says when; the document is stale once `updatedAt` is later. A change to the quote or its projects bumps `updatedAt`; archiving doesn't, and making the document keeps it.
- Only a saved quote has one: the page's **Generate document** waits while there are unsaved changes ("Save first").
- **Layout** (changed by the user in Step 22): the logo top left with the company details under it (address lines, "postal code city, country", the VAT number, then email, phone and website); the client's name and address on the right, where the right window of a DL envelope shows them (110 mm from the left, 50 mm from the top, 85 × 40 mm, kept inside the right margin and cut to fit), with no "To" label; then the title, Number, Date and Valid until on one line (left, centred, on the right margin), and **Client details** (VAT number, email, phone) on a line of the same shape. The email's `{{company.address}}` keeps one part per line.
- A4, one fixed layout in this step. *Amended in Step 22a:* the paper, title, colour and texts come from a document template, see below.
- The font is Inter, embedded (OFL, `apps/server/assets/fonts`): the PDF standard fonts lack € in some encodings and most Latin Extended letters. Step 22a adds its Italic and SemiBold Italic, from the same release.
- **Lines:** one per project, in the quote's order and named after it (no project number), then the uploaded files, each at its share of the production price of one print (production cost, the whole failure margin, the markup) by production cost. Shares are rounded down and the last production line takes the rest, so the lines add up exactly and none is negative. A print typed in by hand, or a quote from before Step 20, has one line. **Labor** is last: hours × rate from the form when that gives the quote's labor, else prints × labor; its amount is the quote's, so rounding lands on it.
- **Totals:** the lines stay at full price. With discounts, **Subtotal** and one row per discount; with taxes, **Net**, one row per rate and **Total**.
- The labels are translation keys of the web app, sent with the request in the user's language; the server keeps no translations. Numbers, money and dates are formatted on the server with `Intl` in the user's language and date format (core `format.ts`, shared with the web).
- **Valid until** is a day on the quote (`quotes.validUntil`, in import and export). A new quote starts at today plus `quoteValidityDays`, and the user can change it. Quotes saved before have none, and their document uses the day it is made plus the days.
- **Quote numbers** (changed by the user in Step 22): a quote goes by `<year>/<number>` ("2026/001"), the number counted again from 1 each year (`quotes.year`, unique with `number`). The server gives both on create, from its local year, and neither can be patched. Quotes have no name: migration 0160 gave existing quotes the year they were made in and moved the name to the top of their notes, 0161 dropped the column. No table rebuild: the migrator's transaction ignores `foreign_keys=OFF`, so dropping `quotes` would empty `quote_projects` (see 0157); `year` stays nullable in SQL, like `number`. A file only adds quotes (`addOnly` in the import review): no number column, no matching, not even an export's `id`. The PDF downloads as `2026-001.pdf`. Email templates have no `{{quote.name}}`.
- An SVG logo is drawn as vectors with `svg-to-pdfkit` (a second dependency, decided in plan mode). Only `data:` PNG or JPEG images inside it are drawn; a link to a file or URL is refused, so a logo can't pull a file from the server into the PDF. A logo that can't be drawn is left out, logged, and doesn't block the document.

### Document templates (amended, Step 22a)
- Settings → Accounting holds **Document templates**, like the email templates: one preference `documentTemplates` holding a list (`documentTemplatesSchema`, core `schemas/documentTemplates.ts`), edited in the page's draft and stored with its Save. Ids don't repeat and each type has at most one default. The shared parts (`withBuiltInsFrom`, the list refinements) are in `schemas/templates.ts`, used by both kinds.
- A template has a name, a **type** (`quote`; `order` later), a **format** (`A4` or `LETTER`), and: a one-line `title` (variables, no Markdown), `showLogo`, an `accent` colour (`#rrggbb`: the title, the line under the table's header, the line over the total), `clientDetails` (the line with the client's VAT number, email and phone), `genericClient`, and four text blocks: `company` (under the logo), `client` (the DL window, cut to fit), `intro` (above the lines) and `footer` (every page, cut to its band). Decided with the user in plan mode: the company and client details are one block each, so a line is added or removed by writing it, not by switches.
- **The page's frame stays fixed:** the logo, the envelope window, the number, date and Valid until line, the lines table, the totals, the notes and the page numbers. A free page layout would need an HTML-to-PDF engine and could no longer keep the window and the totals right.
- **Blocks** are a Markdown subset read by core `documentText`: bold, italic, links (`http(s):`, `mailto:`, `tel:` only), bullet and numbered lists, paragraphs, every line break kept. No headings, tables or images. Values are put in as literal text, a value of several lines (an address) gives several lines, and a line whose variables are all empty is left out (`VAT: {{company.vat}}` without one). Unknown names stay as written and the editor warns. Variables (`DOCUMENT_VARIABLES.quote`): `company.*`, `client.name|address|vat|email|phone` (the generic client's name without a client), `quote.number|date|validUntil|total`.
- **Built-ins** are English data in core per language (`BUILT_IN_DOCUMENT_TEMPLATES`), id `builtin-<type>`, and reproduce the Step 22 page. `withBuiltInDocuments` adds a missing built-in back, as the default when its type has none; that is also Reset. A built-in can't be removed and keeps its type.
- **Per quote:** `quotes.documentTemplateId` (migration 0162), null for the default; a removed template falls back to the default (`documentTemplateFor`). It is a quote field, so picking another makes the document stale. Import and export don't carry it: an id means nothing on another install. A document already made stays as it was made until **Generate again**.
- **Preview:** `POST /api/costs/document-templates/preview` takes the unsaved template, the labels and sample words (the client, two projects, notes) in the user's language, and answers with the PDF from the same renderer, on the real company details and logo; nothing is stored. The web app draws its pages with pdf.js on canvases (`pdfjs-dist`, loaded only for the preview), so it shows the same on phones and in headless browsers, where an inline PDF viewer may be missing.
- **Rights:** Quotes, orders and clients with Manage, like the rest of the tab: the `documentTemplates` key and the preview route. No new right.
- **Layout and logo size** (asked by the user after the first Step 22a commit): `layout` is `brandingLeft` (the default: logo and company left, the client in the right window of a DL envelope, 110 mm in, 50 mm down, 85 × 40 mm) or `brandingRight` (logo and company right, lines ending on the right margin; the client in the left window of a US #10 envelope with the page folded in three, 7/8 in in, 2 in down, 4 1/2 × 1 1/8 in). The layout, not the paper, picks the window. `logoSize` is null (automatic: fits 180 × 70 pt, a picture never enlarged) or `{ by: width | height, mm }` (5-150 mm, shown in mm or inches after the `units` preference); the other side follows the logo's shape (an SVG's from its `viewBox` or `width`/`height`), and the logo shrinks to fit its column and 60 mm high. Both fields default when missing, so lists saved before them still read.
