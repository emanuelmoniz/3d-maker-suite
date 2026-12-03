# ADR-0025: Accounting: taxes, quote documents and email templates

- Status: Accepted (2026-12-03, Plan 6.4.0 Step 16). Later steps of the plan amend it.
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
