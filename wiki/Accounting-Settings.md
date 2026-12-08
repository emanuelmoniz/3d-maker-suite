# Accounting settings

The taxes you charge, how long a quote holds, and how your quote documents look.

![The Accounting tab of Settings](../docs/images/wiki-accounting-settings.png)

Open **Settings**, then the **Accounting** tab. The tab shows while the [Accounting switch](Settings-General.md#accounting) is on.

## Who can use it

| You can | You need |
|---|---|
| Open the tab and change it | **Quotes, orders and clients** with **Manage** |
| Turn the whole Accounting module on or off | The Admin role |

Everything on the tab is shared by everyone who uses this server. Works the same with or without a hub.

## Before you start

The **Accounting** switch must be on. It is on by default.

## Accounting tab

### Taxes

The taxes a [quote can charge](Quotes.md#taxes) on its production price and on its labor.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Use taxes** | Whether you charge taxes. On, quotes have a **Taxes** card. Off keeps the list, and quotes saved with a tax keep it | No | On |
| **Name** | What the tax is called, up to 60 characters | Yes | `VAT` |
| **Percent** | From `0` to `100`, with up to three decimals | Yes | `23` |
| **Include tax in price on production** | What a new quote starts with for production. On: the price already holds the tax. Off: the tax is added to it. Starts off | No | Off |
| **Include tax in price on labor** | The same for labor. Starts off | No | Off |

**Add tax** adds one. The pencil changes it, and the bin removes it after you confirm. You can keep up to 50. The list changes on the page, and is stored with the page's **Save**.

A saved quote keeps the name and percent it used and its own **Include tax in price** choices, so changing anything here leaves it as it was.

### Quotes

| Field | What it means | Required | Example |
|---|---|---|---|
| **Validity (days)** | How long a quote holds, from `1` to `3650` days. A new quote's **Valid until** starts at today plus these days. Starts at `30` | Yes | `15` |

A quote's own **Valid until** doesn't move when you change the days.

### Document templates

How the [quote document](Quotes.md#the-quote-document), the PDF you hand to a client, looks: its paper, title, colour and texts. Each template has a **type** (for now only **Quote**) and one template of each type is the **Default**. A quote uses the default template, unless it picks another in its **Document template** field.

The list starts with the built-in **Quote** template, on A4. Each row shows its name, its paper and its badges.

| Button | What it does |
|---|---|
| **Add template** | Opens the editor for a new template, starting from the built-in one |
| Pencil | Opens the editor |
| Copy | Adds a copy named "… (copy)" |
| Star | Makes it the default of its type. Not shown on the default |
| Reset arrow | Puts a built-in template back as shipped. Only on a built-in template, which can't be removed |
| Bin | Removes the template after you confirm. Quotes that picked it use the default. Removing the default makes the built-in the default again |

The list changes on the page, and is stored with the page's **Save**.

![The document template editor beside its preview](../docs/images/wiki-document-template.png)

#### The editor

The editor has the fields on the left and a **Preview** on the right. On a narrow screen, **Write** and **Preview** switch between them. The preview is the real PDF, made from the template as you type. It uses a sample client and quote, with your [company details and logo](Settings-General.md#company-branding).

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the list calls it, up to 100 characters | Yes | `US letter` |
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

#### Variables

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

#### Markdown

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

Every change on the page waits for **Save** at the bottom, see [Save your changes](Settings-General.md#save-your-changes).

## Common tasks

### Add a tax

1. Open **Settings**, then **Accounting**.
2. Press **Add tax**.
3. Type a **Name** and a **Percent**, then press **Save** in the dialog.
4. Press **Save** at the bottom of the page.
5. Turn **Use taxes** on, if it is off, and save.

### Make a Letter template

1. Open **Settings**, then **Accounting**.
2. Under **Document templates**, press the copy button on **Quote**.
3. Press the pencil on **Quote (copy)**, name it, set **Paper** to **Letter**, and press **Save** in the dialog.
4. Press the star to make it the default, or pick it on a quote in **Document template**.
5. Press **Save** at the bottom of the page.

### Hide quotes, orders and clients

1. Open **Settings**.
2. In **General**, turn **Accounting** off and press **Save**.

## Related settings

- The currency and energy price are in [Settings](Settings-General.md#general); the pricing defaults are in [Quotes settings](Quotes-Settings.md).
- Order statuses are in [Orders settings](Orders-Settings.md).
- The company name, address and logo the templates show are in [Company branding](Settings-General.md#company-branding).

## Limits and tips

- Turning Accounting off hides pages and never deletes data. Backups and exports still hold it.
- Pick the **Layout** for your envelopes, whatever the paper: a DL envelope takes **Branding on the left**, a US #10 window envelope **Branding on the right**.
- Up to 100 document templates. The built-in template comes back as shipped if it goes missing.
- The fonts print €, accents and most Latin letters. Other scripts (Greek, Cyrillic, Chinese) are not drawn.

## Problems and fixes

| What you see | What to do |
|---|---|
| There is no **Accounting** tab | The switch is off, or your role has no **Manage** on **Quotes, orders and clients** |
| **Couldn't save your changes.** | Check the connection to the server, then try again |
| A percent is refused | It must be between `0` and `100` |
| **Couldn't make the preview. Check the fields.** | Give the template a **Generic client name**, then check the connection to the server |
| A variable shows as `{{…}}` in the document | It is misspelled, or the type has no such variable. The editor lists the ones it knows |
| A line is missing from the document | Its variables are all empty. Fill in the [company details](Settings-General.md#company-branding) or the client's |

## Related pages

- [Settings](Settings-General.md)
- [Quotes](Quotes.md)
- [Orders](Orders.md)
- [Clients](Clients.md)
