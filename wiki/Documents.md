# Documents

How the documents the app makes look. For now that is the quote document, the PDF you hand to a client, laid out by a document template.

![The Documents tab of Settings](../docs/images/wiki-documents-settings.png)

Open **Settings**, then the **Documents** tab. The tab shows while the [Accounting switch](Settings-General.md#accounting) is on.

## Who can use it

| You can | You need |
|---|---|
| Open the tab, add, change and remove templates | **Quotes, orders and clients** with **Manage** |
| Pick a template on a quote | **Quotes, orders and clients** with **Write** |

The templates are shared by everyone who uses this server. Works the same with or without a hub.

## Before you start

The **Accounting** switch must be on. It is on by default. Fill in your [company details and logo](Settings-General.md#company-branding): the templates show them.

## Documents tab

The tab is titled **Documents** and says **How the documents the app makes look. A quote uses the default template of its type unless it picks another.** **New template** at the top right opens the editor for a new template, starting from the built-in one.

### Document templates

A template sets a document's paper, layout, title, colour and texts. Each template has a **type** (for now only **Quote**), and one template of each type is the **Default**. A [quote](Quotes.md#the-quote-document) uses the default template, unless it picks another in its **Document template** field.

The table starts with the built-in **Quote** template, on A4. Above it, **Search templates** finds templates by name, and **Type** shows one type's templates (it shows once there is more than one type). **Clear** shows them all again.

| Column | What it shows |
|---|---|
| **Name** | The template's name, with a **Built-in** badge on a shipped template |
| **Type** | What it is for: **Quote** |
| **Paper** | **A4** or **Letter** |
| **Layout** | **Branding on the left** or **Branding on the right** |
| **Default** | A **Default** badge on the default of its type |
| **Updated** | When the template last changed |
| **Actions** | The buttons below |

Click a column's header to sort by it.

| Button | What it does |
|---|---|
| Pencil | Opens the editor |
| Copy | Adds a copy named "… (copy)" |
| Star | Makes it the default of its type. Not shown on the default |
| Reset arrow | Puts a built-in template back as shipped. Only on a built-in template, which can't be removed |
| Bin | Removes the template after you confirm. Quotes that picked it use the default. Removing the default makes the built-in the default again |

Every change is saved at once: there is no **Save** at the bottom of this tab.

![The document template editor beside its preview](../docs/images/wiki-document-template.png)

### The editor

The editor has the fields on the left and a **Preview** on the right. On a narrow screen, **Write** and **Preview** switch between them. The preview is the real PDF, made from the template as you type. It uses a sample client and quote, with your [company details and logo](Settings-General.md#company-branding). **Save** in the editor stores the template and closes it.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the table calls it, up to 100 characters | Yes | `US letter` |
| **Type** | What it is for. A built-in template keeps its type | Yes | `Quote` |
| **Paper** | **A4** or **Letter** | Yes | `Letter` |
| **Layout** | Where your branding and the client go. **Branding on the left** (the default): your logo and company on the left, the client on the right, for the right window of a European DL envelope (110 mm from the left, 50 mm from the top, 85 × 40 mm). **Branding on the right**: your logo and company on the right, the client on the left, for the left window of a US #10 envelope with the page folded in three (7/8 in from the left, 2 in from the top, 4 1/2 × 1 1/8 in). On the right, the company block's lines end on the right margin | Yes | `Branding on the right` |
| **Accent color** | The colour of the title, the line under the table's header and the line over the total. Starts black | Yes | Blue |
| **Title** | One line at the top, up to 120 characters. Variables work; Markdown doesn't. Empty leaves the title out | No | `Quote {{quote.number}}` |
| **Show the company logo** | Whether the [company logo](Settings-General.md#company-branding) is at the top, on the branding's side. Starts on | No | On |
| **Logo size** | **Automatic** keeps the logo small (up to about 64 × 25 mm) and never enlarges a picture. **Width** or **Height** sets that side in **Size**, and the other follows the logo's shape. A logo too wide for its column, or higher than 60 mm (2.4 in), is made smaller. Starts as **Automatic** | No | `Height` |
| **Size (mm)** or **Size (in)** | The logo's width or height, in the [units of Settings → General](Settings-General.md): from 5 to 150 mm, or 0.2 to 5.9 in. Shown with **Width** or **Height** | Yes | `25` |
| **Show the client details line** | The client's VAT number, email and phone under the quote's number and dates. A quote with no client never has it. Starts on | No | On |
| **Generic client name** | Who the document is for when the quote has no client. The client block shows it as `{{client.name}}`. Starts as `Final consumer` | Yes | `Walk-in` |
| **Company block** | Your company's details, under the logo | No | See below |
| **Client block** | The client's name and address, in the envelope's window of the **Layout**. What doesn't fit is cut: the US window holds about five lines | No | See below |
| **Text above the lines** | A text between the quote's details and its lines | No | `Dear {{client.name}},` |
| **Footer** | A text at the foot of every page, beside the page number. What doesn't fit in a few lines is cut | No | `This document is not an invoice.` |

The built-in **Company block** is:

```
**{{company.name}}**
{{company.addressLine1}}
{{company.addressLine2}}
{{company.postalCode}} {{company.city}}
{{company.country}}
VAT: {{company.vat}}
{{company.email}}
{{company.phone}}
{{company.website}}
```

and its **Client block** is:

```
**{{client.name}}**
{{client.addressLine1}}
{{client.addressLine2}}
{{client.postalCode}} {{client.city}}
{{client.country}}
```

Remove a line you don't want, move a variable, or add your own.

### Variables

Click a variable to put it where the cursor is, in the last text box you were in. A name the type doesn't know stays as written, and the editor warns about it.

| Variable | What it gives |
|---|---|
| `{{company.name}}`, `{{company.vat}}`, `{{company.email}}`, `{{company.phone}}`, `{{company.website}}` | Your [company details](Settings-General.md#company-branding) |
| `{{company.addressLine1}}`, `{{company.addressLine2}}`, `{{company.postalCode}}`, `{{company.city}}`, `{{company.country}}` | Your company's address, one variable per field |
| `{{client.name}}`, `{{client.vat}}`, `{{client.email}}`, `{{client.phone}}` | The quote's [client](Clients.md#add-or-edit-a-client). With no client, the name is the **Generic client name** and the rest is empty |
| `{{client.addressLine1}}`, `{{client.addressLine2}}`, `{{client.postalCode}}`, `{{client.city}}`, `{{client.country}}` | The client's address, one variable per field |
| `{{quote.number}}` | The quote's number, `2026/001` |
| `{{quote.date}}`, `{{quote.validUntil}}` | The day the document is made and its **Valid until**, in your date format |
| `{{quote.total}}` | The quote's total, in your currency |

A line whose variables are all empty is left out, so `VAT: {{company.vat}}` disappears when you have no VAT number.

### Markdown

The blocks, the text above the lines and the footer take some Markdown:

| Write | You get |
|---|---|
| `**bold**` | **bold** |
| `*italic*` | *italic* |
| `- item` | A bullet list |
| `1. item` | A numbered list |
| `[text](https://example.com)` | A link. Only `https:`, `http:`, `mailto:` and `tel:` links; others show as their text |

Every line break is kept, and a blank line starts a new paragraph. Headings, tables and images are not drawn. What a variable puts in is always plain text.

A change to a template shows on the next document you make. Documents made before keep what they said; **Generate again** on the quote makes a new one.

## Common tasks

### Make a Letter template

1. Open **Settings**, then **Documents**.
2. Press the copy button on **Quote**.
3. Press the pencil on **Quote (copy)**, name it, set **Paper** to **Letter**, and press **Save** in the editor.
4. Press the star to make it the default, or pick it on a quote in **Document template**.

### Start over from the shipped template

1. Open **Settings**, then **Documents**.
2. Press the reset arrow on **Quote**. It is the shipped template again, and stays the default if it was.

## Related settings

- The company name, address and logo the templates show are in [Company branding](Settings-General.md#company-branding).
- The taxes and how long a quote holds are in [Accounting settings](Accounting-Settings.md).
- The emails a quote is sent with have their own templates, in [Emails](Emails.md#email-templates).

## Limits and tips

- Pick the **Layout** for your envelopes, whatever the paper: a DL envelope takes **Branding on the left**, a US #10 window envelope **Branding on the right**.
- Up to 100 document templates, the built-in one counted.
- The fonts print €, accents and most Latin letters. Other scripts (Greek, Cyrillic, Chinese) are not drawn.
- Templates saved before version 6.5 were moved here when the app updated, as they were.

## Problems and fixes

| What you see | What to do |
|---|---|
| There is no **Documents** tab | The Accounting switch is off, or your role has no **Manage** on **Quotes, orders and clients** |
| **The template couldn't be saved. Try again.** | Check the connection to the server, then save again |
| **There are 100 templates of this kind already. Remove one first.** | Remove a template you don't use |
| **Couldn't make the preview. Check the fields.** | Give the template a **Generic client name**, then check the connection to the server |
| A variable shows as `{{…}}` in the document | It is misspelled, or the type has no such variable. The editor lists the ones it knows |
| A line is missing from the document | Its variables are all empty. Fill in the [company details](Settings-General.md#company-branding) or the client's |

## Related pages

- [Quotes](Quotes.md)
- [Accounting settings](Accounting-Settings.md)
- [Emails](Emails.md)
- [Settings](Settings-General.md)
