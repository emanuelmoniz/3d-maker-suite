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
| **Layout** | **EU envelope (DL)**, **US envelope (#10)** or **Blank** |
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

![The document template editor, its settings over the preview](../docs/images/wiki-document-template.png)

### The editor

The editor has the template's settings at the top and a **Preview** under them. The preview is the real PDF, made from the template as you change it. It uses a sample client and quote, with your [company details and logo](Settings-General.md#company-branding). **Save** in the editor stores the template and closes it.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the table calls it, up to 100 characters | Yes | `US letter` |
| **Type** | What it is for. A built-in template keeps its type | Yes | `Quote` |
| **Paper** | **A4** or **Letter** | Yes | `Letter` |
| **Layout** | Where the client's address goes. **EU envelope (DL)** (the default): in the right window of a European DL envelope (110 mm from the left, 50 mm from the top, 85 × 40 mm), with your logo and company on the left. **US envelope (#10)**: in the left window of a US #10 envelope with the page folded in three (7/8 in from the left, 2 in from the top, 4 1/2 × 1 1/8 in), with your logo and company on its right. **Blank**: no window; the client's address moves to the top of the page, above your logo. What doesn't fit in a window is cut: the US window holds about five lines | Yes | `US envelope (#10)` |
| **Generic client name** | Who the document is for when the quote has no client: the document names them where it names the client. Starts as `Final consumer` | Yes | `Walk-in` |
| **Accent color** | The colour of the title, the line under the table's header and the line over the total. Starts black | Yes | Blue |

The editor changes these settings only. A new template starts with the built-in one's texts and logo. A template made before version 6.5 keeps its own: its title, texts, logo size and client details line, as you left them.

### What the built-in template shows

From the top: your [company logo](Settings-General.md#company-branding) and your company's details (name, address, VAT number, email, phone and website), the client's name and address in the envelope's window, the title **Quote**, the quote's **Number**, **Date** and **Valid until**, the client's **VAT number**, **Email** and **Phone** under **Client details**, the lines, the totals, and the quote's notes under **Notes**. At the foot of every page: **This document is not an invoice.** and **Page 1 of 2**.

A line whose values are all empty is left out: **VAT:** disappears when you have no VAT number, and a quote with no client or no notes has no **Client details** or **Notes**.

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

- Pick the **Layout** for your envelopes, whatever the paper: a DL window envelope takes **EU envelope (DL)**, a US #10 window envelope **US envelope (#10)**. **Blank** is for a document you don't post in a window envelope.
- Up to 100 document templates, the built-in one counted.
- The fonts print €, accents and most Latin letters. Other scripts (Greek, Cyrillic, Chinese) are not drawn.
- Templates saved before version 6.5 were moved here when the app updated, and make the same document as before. **Branding on the left** is now **EU envelope (DL)**, **Branding on the right** **US envelope (#10)**.

## Problems and fixes

| What you see | What to do |
|---|---|
| There is no **Documents** tab | The Accounting switch is off, or your role has no **Manage** on **Quotes, orders and clients** |
| **The template couldn't be saved. Try again.** | Check the connection to the server, then save again |
| **There are 100 templates of this kind already. Remove one first.** | Remove a template you don't use |
| **Couldn't make the preview. Check the fields.** | Give the template a **Generic client name**, then check the connection to the server |
| A variable shows as `{{…}}` in the document | A template made before version 6.5 has it misspelled, or the type has no such variable. This version's editor can't change a template's texts: use a copy of the built-in **Quote** for now |
| A line is missing from the document | Its variables are all empty. Fill in the [company details](Settings-General.md#company-branding) or the client's |

## Related pages

- [Quotes](Quotes.md)
- [Accounting settings](Accounting-Settings.md)
- [Emails](Emails.md)
- [Settings](Settings-General.md)
