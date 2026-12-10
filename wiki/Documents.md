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

The tab is titled **Documents** and says **How the documents the app makes look. A quote uses the default template of its type unless it picks another.** **New template** at the top right asks where to start, then opens [the editor](#the-editor):

- **Start from the built-in Quote template**: a full document to change, as the app ships it.
- **Start empty**: only what the layout needs, the envelope's window, with the lines table and the totals. You add the rest.

### Document templates

A template sets a document's paper, layout, title, colour and texts. Each template has a **type** (for now only **Quote**), and one template of each type is the **Default**. A [quote](Quotes.md#the-quote-document) uses the default template, unless it picks another in its **Document template** field.

The table starts with the built-in **Quote** template, on A4. As in every list, the search and filters are in the column headers: the filter button next to **Name** finds templates by name, and the ones next to **Type**, **Paper** and **Layout** show only the templates you tick. **Clear filters** under the table shows them all again.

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
| Pencil | Opens the template in [the editor](#the-editor) |
| Copy | Adds a copy named "… (copy)" |
| Star | Makes it the default of its type. Not shown on the default |
| Reset arrow | Puts a built-in template back as shipped. Only on a built-in template, which can't be removed |
| Bin | Removes the template after you confirm. Quotes that picked it use the default. Removing the default makes the built-in the default again |

Every change in the table is saved at once: there is no **Save** at the bottom of this tab.

![The document template editor: the sections, the selected section's settings and the preview](../docs/images/wiki-document-template.png)

### The editor

The editor is a page of its own: **Settings** → **Documents** → the pencil on a template, or **New template**. **Edit template** under a quote's **Document template** field opens the template that quote uses. The back arrow at the top goes to the table.

On a wide screen the page has three parts side by side: the list of **Sections**, the settings of what you selected in it, and the **Preview**. On a narrower screen the preview sits beside the other two. On a phone they are one under the other, and **Edit** and **Preview** at the top switch between them.

**Save** at the bottom stores the whole template. Until you save, the bar says **Unsaved changes**, and leaving the page asks first.

#### Page

**Page**, at the top of the list, holds what goes for the whole document:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the table calls it, up to 100 characters | Yes | `US letter` |
| **Type** | What it is for. A built-in template keeps its type | Yes | `Quote` |
| **Default template of its type** | Quotes that don't pick a template use this one. On the default it stays on: make another template the default to change it | No | On |
| **Paper** | **A4** or **Letter** | Yes | `Letter` |
| **Layout** | Where the client's address goes. **EU envelope (DL)** (the default): in the right window of a European DL envelope (110 mm from the left, 50 mm from the top, 85 × 40 mm). **US envelope (#10)**: in the left window of a US #10 envelope with the page folded in three (7/8 in from the left, 2 in from the top, 4 1/2 × 1 1/8 in). **Blank**: no window; what the window held becomes a text section at the top of the header | Yes | `US envelope (#10)` |
| **Margins** | **Top**, **Right**, **Bottom** and **Left**, in mm, from 0 to 60 | Yes | `20` |
| **Text size** | In points, from 6 to 16: the size of every text that doesn't set its own | Yes | `9.5` |
| **Accent color** | The colour of headings, the line under the lines table's header and the line over the total | Yes | Blue |
| **Generic client name** | Who the document is for when the quote has no client: the document names them where it names the client. Starts as `Final consumer` | Yes | `Walk-in` |
| **Logo** | Your [company logo](Settings-General.md#company-branding), with a link to change it. Its size and place are set on the **Logo** section | No | |
| **Header on** | **The first page only** or **Every page** | Yes | `Every page` |
| **Space below the header** | In mm, between the header (or the envelope's window, if lower) and the body | Yes | `8` |
| **Space above the footer** | In mm, between where the body ends and the footer | Yes | `4` |

#### Zones and sections

A template is made of sections in three zones, listed under **Page**:

- **Header**: at the top of the first page, or of every page. In an envelope layout it holds the **Envelope window**, and the other header sections sit beside it.
- **Body**: flows from page to page, as long as the quote needs.
- **Footer**: at the bottom of every page.

**Add** next to a zone's name lists the sections that zone takes. The new section goes under the selected one, or last, and its settings open:

| Section | What it shows | Zones |
|---|---|---|
| **Text** | Rich text: headings, bold, colours, lists, links, tables and variables, with the editor described in [Writing text](#writing-text) | All |
| **Columns** | Two or three texts side by side, each with its share of the width | All |
| **Details** | Rows of labelled values, such as **Number** over the quote's number | All |
| **Logo** | Your company logo | All |
| **Envelope window** | The client's address where the envelope's window shows it. Only in an envelope layout, and only one | Header |
| **Lines table** | The quote's lines. Only one | Body |
| **Totals** | The subtotal, discounts, taxes and total. Only one | Body |
| **Spacer** | Empty room of a set height | All |
| **Divider** | A line across the page | All |
| **Page break** | What follows starts on a new page | Body |

Each section in the list has these buttons:

| Button | What it does |
|---|---|
| Handle (six dots) | Drag to move the section in its zone. With the keyboard: press Space on it, move with the arrow keys, Space again to drop, Escape to cancel |
| Up and down arrows | Move the section one place in its zone |
| Copy | Adds a copy under it. Not on the window, the lines table or the totals |
| Bin | Removes the section. Not on the envelope window: the layout decides it |

Click a section's name to open its settings. Every section has **Space above (mm)**, **Space below (mm)**, **Keep together on one page** (moved to the next page whole rather than split), **Hide when empty** (left out when all its variables are empty) and, where it can go elsewhere, **Zone**, which moves it to the end of another zone.

| Section | Its own settings |
|---|---|
| **Text** | The text, **Text size (pt)** (empty uses the page's), **Text color** (or **Use the page's text color**), **Space between paragraphs (mm)** |
| **Columns** | **Columns** (2 or 3), **Gap between columns (mm)**, and per column its **Width share** (2 and 1 give two thirds and one third) and its text. The text size and colour, as for **Text** |
| **Details** | **Label size**, **Heading size**, **Label and heading color**; then the rows, each with a **Heading** (empty for none), **Value size**, **Space below the row** and up to four fields, each a **Label** and a value with variables. **Add row**, **Add field**, and the arrows and bins move and remove them |
| **Logo** | **Size**: **Automatic** (never enlarged), **Set width** or **Set height** in mm, the other side following the logo's shape; **Alignment** |
| **Envelope window** | Its text, size and colour, as for **Text**. Its place and size are fixed; what doesn't fit is cut: the US window holds about five lines |
| **Spacer** | **Height (mm)** |
| **Divider** | **Line color** and **Thickness (pt)** |
| **Lines table**, **Totals** | Only the settings every section has, for now |
| **Page break** | Only the settings every section has |

#### Writing text

Texts are written as in a word processor, with a toolbar above them. **Variable** in the toolbar, or typing `{{`, adds a value of the quote as a chip, such as the client's name or the quote's number, filled in when the document is made. A chip with a warning sign names a variable the document doesn't know: remove it and pick one from the list.

#### Preview

The **Preview** is the real PDF, made again a moment after each change, with a sample client and quote and your [company details and logo](Settings-General.md#company-branding). Above it are the number of pages, and the zoom: minus, plus and **Fit width**.

Click a section in the preview to select it: its settings open, and it is outlined in the preview wherever it is drawn. While a field holds a value the template can't take, the preview waits and says so.

A new template starts with the built-in one's texts and logo, or empty, as you chose. A template made before version 6.5 keeps its own: its title, texts, logo size and client details, as you left them, now as sections you can change.

### What the built-in template shows

From the top: your [company logo](Settings-General.md#company-branding) and your company's details (name, address, VAT number, email, phone and website), the client's name and address in the envelope's window, the title **Quote**, the quote's **Number**, **Date** and **Valid until**, the client's **VAT number**, **Email** and **Phone** under **Client details**, the lines, the totals, and the quote's notes under **Notes**. At the foot of every page: **This document is not an invoice.** and **Page 1 of 2**.

A line whose values are all empty is left out: **VAT:** disappears when you have no VAT number, and a quote with no client or no notes has no **Client details** or **Notes**.

A change to a template shows on the next document you make. Documents made before keep what they said; **Generate again** on the quote makes a new one.

## Common tasks

### Make a Letter template

1. Open **Settings**, then **Documents**.
2. Press **New template**, keep **Start from the built-in Quote template**, and press **Continue**.
3. Name it, set **Paper** to **Letter**, and press **Save**.
4. Switch on **Default template of its type**, or pick it on a quote in **Document template**.

### Add a thank-you note under the totals

1. Open the template in the editor.
2. Press **Add** next to **Body** and pick **Text**.
3. Write the note. Press **Variable** to add the client's name.
4. The text comes last; if it isn't under **Totals**, move it with the arrows. Check the preview, then press **Save**.

### Start over from the shipped template

1. Open **Settings**, then **Documents**.
2. Press the reset arrow on **Quote**. It is the shipped template again, and stays the default if it was.

## Related settings

- The company name, address and logo the templates show are in [Company branding](Settings-General.md#company-branding).
- The taxes and how long a quote holds are in [Accounting settings](Accounting-Settings.md).
- The emails a quote is sent with have their own templates, in [Emails](Emails.md#email-templates).

## Limits and tips

- Pick the **Layout** for your envelopes, whatever the paper: a DL window envelope takes **EU envelope (DL)**, a US #10 window envelope **US envelope (#10)**. **Blank** is for a document you don't post in a window envelope.
- Up to 100 document templates, the built-in one counted. A template holds up to 30 sections in the header, 80 in the body and 20 in the footer.
- The lines table's columns and the totals' rows are the app's for now; choosing them, placing a section anywhere on the first page, and pictures of your own come in later versions.
- The fonts print €, accents and most Latin letters. Other scripts (Greek, Cyrillic, Chinese) are not drawn.
- Templates saved before version 6.5 were moved here when the app updated, and make the same document as before. **Branding on the left** is now **EU envelope (DL)**, **Branding on the right** **US envelope (#10)**.

## Problems and fixes

| What you see | What to do |
|---|---|
| There is no **Documents** tab | The Accounting switch is off, or your role has no **Manage** on **Quotes, orders and clients** |
| **The template couldn't be saved. Try again.** | Check the connection to the server, then save again |
| **There are 100 templates of this kind already. Remove one first.** | Remove a template you don't use |
| **Couldn't make the preview. Check the fields.** | Check the connection to the server, then change something to try again |
| **The preview waits until the highlighted field is fixed.** | A field is out of range or empty: the field says which values it takes |
| **Give the template a name.** or **Check the settings of …** on **Save** | The page or section it names is selected: fix the field marked in red, then save again |
| A variable shows as `{{…}}` in the document | It is misspelled, or the type has no such variable: its chip has a warning sign in the editor. Remove it and pick one from **Variable** |
| A line is missing from the document | Its variables are all empty. Fill in the [company details](Settings-General.md#company-branding) or the client's |

## Related pages

- [Quotes](Quotes.md)
- [Accounting settings](Accounting-Settings.md)
- [Emails](Emails.md)
- [Settings](Settings-General.md)
