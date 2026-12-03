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
