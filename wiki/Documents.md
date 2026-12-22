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

The tab is titled **Documents**. **New template** at the top right asks where to start, then opens [the editor](#the-editor):

- **Start from the built-in Quote template**: a full document to change, as the app ships it.
- **Start empty**: only what the layout needs, the envelope's window, with the lines table and the totals. You add the rest.

### Document templates

A template sets a document's paper, layout, title, colour and texts. Each template has a **type** (for now only **Quote**), and one template of each type is the **Default**. A [quote](Quotes.md#the-quote-document) uses the default template, unless it picks another in its **Document template** field.

The table starts with the built-in **Quote** template, on A4. As in every list, the search and the filters are in **Filters & Order** above the table: the search box finds templates by name, and the filter buttons next to it — **Type**, **Paper** and **Layout** — show only the templates you tick. **Clear** shows them all again. Every template exports as one `.json` file with its pictures, see [Import and export](Import-and-Export.md#templates).

| Column | What it shows |
|---|---|
| **Name** | The template's name, with a **Built-in** badge on a shipped template |
| **Type** | What it is for: **Quote** |
| **Paper** | **A4** or **Letter** |
| **Layout** | **EU envelope (DL)**, **US envelope (#10)** or **Blank** |
| **Default** | A **Default** badge on the default of its type |
| **Updated** | When the template last changed |
| **Actions** | The buttons below |

Sort with **Order** in **Filters & Order** above the list, or click a column's header.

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

On a wide screen the list of **Sections** and the settings of what you selected in it sit side by side, and the **Preview** takes the full width under them. On a phone the list and the settings are one under the other, and **Edit** and **Preview** at the top switch between them and the preview.

The settings fold into blocks, to keep the page compact: the first block is open, the rest open when you need them. The page's settings fold into **Template**, **Page** and **Header and footer**; a section's into **Content** (its own settings), **Position** where it can be placed, and **Spacing and placement**.

**Save** at the bottom stores the whole template. Until you save, the bar says **Unsaved changes**, and leaving the page asks first.

#### Page

**Page**, at the top of the list, holds what goes for the whole document. **Template** (open at first) has the name, type, default, paper and layout; **Page** has the margins, text size, accent colour, generic client and logo; **Header and footer** has the header's and footer's rules:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the table calls it, up to 100 characters | Yes | `US letter` |
| **Type** | What it is for. A built-in template keeps its type | Yes | `Quote` |
| **Default template of its type** | Quotes that don't pick a template use this one. On the default it stays on: make another template the default to change it | No | On |
| **Paper** | **A4** or **Letter** | Yes | `Letter` |
| **Layout** | Where the client's address goes. **EU envelope (DL)** (the default): in the right window of a European DL envelope (110 mm from the left, 50 mm from the top, 85 × 40 mm). **US envelope (#10)**: in the left window of a US #10 envelope with the page folded in three (7/8 in from the left, 2 in from the top, 4 1/2 × 1 1/8 in). **Blank**: no window, and the most room for [placed sections](#placing-a-section). When you change it, a note behind the (i) icon next to the field says what happened to the window: between the envelopes it moves and keeps its text; to **Blank** its text becomes a **Text** section at the top of the header; from **Blank** an empty **Envelope window** section is added to the header | Yes | `US envelope (#10)` |
| **Margins** | **Top**, **Right**, **Bottom** and **Left**, in mm, from 0 to 60 | Yes | `20` |
| **Text size** | In points, from 6 to 16: the size of every text that doesn't set its own | Yes | `9.5` |
| **Accent color** | The colour of headings, the line under the lines table's header and the line over the total. **Use the default accent color** takes the accent of [Settings](Settings-General.md#appearance), or with user accounts the one in [Company branding](Settings-General.md#company-branding), and follows it when it changes; a document already made keeps its colour until **Generate again** | Yes | Blue |
| **Generic client name** | Who the document is for when the quote has no client: the document names them where it names the client. Starts as `Final consumer` | Yes | `Walk-in` |
| **Logo** | Your [company logo](Settings-General.md#company-branding), with a link to change it. Its size and place are set on the **Image** section | No | |
| **Header on** | **The first page only** or **Every page**. Either way, [page numbers](#page-numbers) in it are the page's own | Yes | `Every page` |
| **Space below the header** | In mm, between the header (or the envelope's window, if lower) and the body | Yes | `8` |
| **Space above the footer** | In mm, between where the body ends and the footer | Yes | `4` |

#### Zones and sections

A template is made of sections in three zones, listed under **Page**:

- **Header**: at the top of the first page, or of every page. In an envelope layout it holds the **Envelope window**, and the other header sections sit beside it. The window's place and size are fixed by the layout and drawn dashed in the preview: you edit only what it shows.
- **Body**: flows from page to page, as long as the quote needs.
- **Footer**: at the bottom of every page.

**Add** next to a zone's name lists the sections that zone takes. The new section goes under the selected one, or last, and its settings open:

| Section | What it shows | Zones |
|---|---|---|
| **Text** | Rich text: headings, bold, colours, lists, links, tables and variables, with the editor described in [Writing text](#writing-text) | All |
| **Columns** | Two or three texts side by side, each with its share of the width | All |
| **Details** | Rows of labelled values, such as **Number** over the quote's number | All |
| **Image** | Your company logo, or a picture you upload | All |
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

Click a section's name to open its settings, folded into **Content** (its own settings, open at first), **Position** where it can be placed and **Spacing and placement**. Every section has **Space above (mm)**, **Space below (mm)**, **Keep together on one page** (moved to the next page whole rather than split), **Hide when empty** (left out when all its variables are empty; a lines table, when the quote has no lines) and, where it can go elsewhere, **Zone**, which moves it to the end of another zone. Text, columns, details, images and dividers in the header or the body also have **Place on the first page**, see [Placing a section](#placing-a-section).

| Section | Its own settings |
|---|---|
| **Text** | The text, **Text size (pt)** (empty uses the page's), **Text color** (or **Use the page's text color**), **Space between paragraphs (mm)** |
| **Columns** | **Columns** (2 or 3), **Gap between columns (mm)**, and per column a fold — **Column 1**, **Column 2**, **Column 3**, the first open, the rest when you need them — each with its **Width share** (2 and 1 give two thirds and one third) and its text. The text size and colour, as for **Text** |
| **Details** | **Label size**, **Heading size**, **Label and heading color**; then the rows fold — the first open, the rest when you need them — each titled with its heading (**Row 1: Number**), each with a **Heading** (empty for none), **Value size**, **Space below the row** and up to four fields, each a **Label** and a value with variables. **Add row**, **Add field**, and the arrows and bins move and remove them |
| **Image** | **Picture**: the company logo, or **Upload image** to pick a PNG, JPEG or SVG of up to 5 MB (**Use the company logo** goes back). **Size**: **Automatic** (never enlarged), **Set width** or **Set height** in mm, the other side following the picture's shape; **Alignment** |
| **Envelope window** | Its text, size and colour, as for **Text**. Its place and size are fixed by the layout; what doesn't fit is cut: the US window holds about five lines |
| **Spacer** | **Height (mm)** |
| **Divider** | **Line color** and **Thickness (pt)** |
| **Lines table** | Its columns and look, see [Lines table](#lines-table) |
| **Totals** | Its rows and look, see [Totals](#totals) |
| **Page break** | Only the settings every section has |

#### Placing a section

A section that flows sits under the one before it. A placed section is drawn on the first page exactly where you put it, out of the flow: a stamp, a second logo, a note beside the address. Open **Position** in its settings, switch on **Place on the first page**, then set:

![An Image section's settings: its picture, then its position on the first page](../docs/images/wiki-document-placing.png)

| Field | What it means | Example |
|---|---|---|
| **From the left edge** | From the page's left edge to the section's left side | `150` |
| **From the top edge** | From the page's top edge to the section's top | `20` |
| **Width** | How wide the section is; its height follows what it holds | `40` |

The three are in mm, or in inches with [Imperial units](Settings-General.md#general). Switched on, the section starts where the preview drew it, so nothing moves until you change a number. The body starts under the lowest placed section; a placed section in the header shows on the first page only, even when the header repeats. The footer, which every page has, holds no placed sections: moving one there makes it flow again. The lines table, the totals, spacers, page breaks and the envelope window are never placed. Placing works in every layout; **Blank** leaves the most room for it.

Under the preview, **Check the first page** lists what to look at: two sections drawn over each other, a section over the envelope's window, or a section past the page's edge. Those sections are outlined in the preview; click a line to select the section.

#### Lines table

The lines table shows every line of the quote, one row each: the projects, the uploaded files, a print typed in by hand, the lines you added and the labor. A quote without a project, files or a typed-in print has no production row. Its header goes again at the top of each page, and a row is never split over two pages.

![The lines table's settings: its columns, then its look](../docs/images/wiki-document-lines.png)

Under **Columns**, each column folds — its title its number and what it shows, the first open, the rest when you need them. The arrows move it left or right in the table, the bin removes it (a table keeps at least one column), and **Add column** adds the first value the table doesn't show yet, up to 12 columns.

| Field | What it means | Example |
|---|---|---|
| **Shows** | One of the line's values, or **Text with variables**. The values: description, quantity, unit price, tax, amount, the tax's name, rate and amount, the discount and its percent, the project's name, number, description and tags, the client's reference, plates, materials, colors, filament weight and length, print time, the production cost and its material, energy, wear and maintenance parts, the failure margin and the markup, and the line's type (**Production**, **Labor** or **Other**: a project's line is Production, the labor line Labor, an [added line](Quotes.md#quote-lines) its kind) | `Print time` |
| **Header** | The column's title. Empty: the value's name in your language | `Time` |
| **Width** | **Automatic**: as wide as its widest cell. **Fixed**: the width you type, in mm, or in inches with [Imperial units](Settings-General.md#general). **Share**: a share of what the other columns leave, 2 and 1 giving two thirds and one third | `Share`, `1` |
| **Alignment** | **Left**, **Center** or **Right** | `Right` |
| **Decimals** | On numbers, money, percents, weights, lengths and print times: **Automatic** writes them as the app does, a number fixes the decimals. A print time with decimals is written in hours: `2.25 h` | `1` |

A **Text with variables** column has a text field under its settings. **Variable** offers the **Line** group, each value of the line written as its column writes it, besides the company, client and quote: `#` then the project's number, then its name, makes `#004 Desk lamp`.

Weights are in grams and lengths in metres, or ounces and feet when your [Units](Settings-General.md#general) are Imperial. The document uses the units of whoever makes it.

Under **Look**:

| Field | What it means |
|---|---|
| **Text size (pt)** | The header's and the rows' text |
| **Space in each cell (mm)** | Between a cell's edges and its text (in inches with Imperial units) |
| **Header background** | A color, or **No background** |
| **Header text color**, **Text color** | The header's text, the rows' text |
| **Every other row** | A background on every second row, or **No stripes** |
| **Lines** | **Under each row**, **Around every cell** or **None** |
| **Line color**, **Line thickness (pt)** | Of those lines and of the line under the header |
| **Color of the line under the header** | A color, or **Use the accent color** |
| **Bold header** | The header in bold |
| **Line under the header** | Off: no line under the header |

The built-in template's table has **Description** (share), **Qty**, **Unit price**, **Tax** and **Amount**, in grey bold headers over a line in the accent color, with a light line under each row.

#### Totals

The totals sit together in a block under the lines. Under **Rows**, each row is a box: the arrows move it up or down, **Show** turns it on or off, **Bold** writes it in bold, and **Label** replaces its words (empty: the app's words, shown greyed in the field).

| Row | What it shows | In its label |
|---|---|---|
| **Subtotal** | The lines' sum. Only when there is a discount | |
| **Discount on production**, **Discount on labor** | The discount, as a negative amount. Only when the quote gives one | `{{discount.percent}}`: the percent, empty for an amount |
| **Net** | What is left without the taxes. Only when there are taxes | |
| **Taxes, one row per rate** | One row for each tax and rate | `{{tax.name}}` and `{{tax.rate}}` |
| **Total** | What the client pays | |

Under **Block**: **Alignment** (where the block sits: left, center or right), **Width (mm)**, **Text size (pt)** and **Text color**. Under **Total**: the **Total's text size (pt)**, the **Total's color** (or **Same as the other rows**) and **Line above the total, in the accent color**.

The built-in template shows every row in this order, the net and the total in bold, in a block 92 mm wide on the right, the total larger under a line in the accent color.

#### Writing text

Texts are written as in a word processor, with a toolbar above them. **Variable** in the toolbar, or typing `{{`, adds a value of the quote as a chip, such as the client's name or the quote's number, filled in when the document is made. A chip with a warning sign names a variable the document doesn't know: remove it and pick one from the list.

**Link** in the toolbar takes a web address, an email (`mailto:`), a phone number (`tel:`) or a variable, such as `{{company.website}}`. With text selected, that text becomes the link; with none selected, the address goes in as its own text, a variable as its chip, filled in when the document is made. An address from a variable without `https://` (`www.example.com`, the example the settings give) gets it, and an email gets `mailto:`. With nothing selected, an email or phone link (`mailto:`, `tel:`) shows only the address or the number, not the scheme; a phone link's spaces are taken out of the link, so it dials, not out of the text it shows.

**Company logo** in the toolbar adds your logo as a block, and **Upload image** a PNG, JPEG or SVG of your own. Select a picture to set its **Alignment** and **Width (mm)**; an empty width is its own size.

A text can hold tables of your own. The toolbar's table tools add and remove rows and columns, merge and split cells, make the first row a header, and set each cell's background, its lines and their color; drag a column's edge to change its width. Cells can hold variables. A table goes on over as many pages as it needs: its header row repeats at the top of each page, and a row, or rows a merged cell spans, is never split. A row taller than a whole page is cut at the page's end.

#### Page numbers

In the header and the footer, **Variable** offers the **Page** group: **Page number** (`{{page.number}}`) and **Page count** (`{{page.count}}`). Each page gets its own number, the first included, and the count is the document's: `Page {{page.number}} of {{page.count}}` writes **Page 1 of 3**, **Page 2 of 3** and **Page 3 of 3**.

#### Preview

The **Preview** is the real PDF, made again a moment after each change, with a sample client and quote and your [company details and logo](Settings-General.md#company-branding). Above it are the number of pages, and the zoom: minus, plus and **Fit width**.

Click a section in the preview to select it: its settings open, and it is outlined in the preview wherever it is drawn. In an envelope layout the window is drawn dashed where the envelope shows the page; clicking it selects the **Envelope window** section. While a field holds a value the template can't take, the preview waits and says so.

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

### Put a picture at a set place on the first page

1. Open the template in the editor.
2. Press **Add** next to **Header** and pick **Image**.
3. Under **Picture**, press **Upload image** and pick a PNG, JPEG or SVG.
4. Open **Position**, switch on **Place on the first page**, and type how far from the left and top edges it goes, and its width.
5. If **Check the first page** lists it, move it until the list is gone. Press **Save**.

### Start over from the shipped template

1. Open **Settings**, then **Documents**.
2. Press the reset arrow on **Quote**. It is the shipped template again, and stays the default if it was.

### Bring your templates from another server

Export them there and import them here, see [Import and export](Import-and-Export.md#templates-from-a-file).

## Related settings

- The company name, address and logo the templates show are in [Company branding](Settings-General.md#company-branding).
- The taxes and how long a quote holds are in [Accounting settings](Accounting-Settings.md).
- The emails a quote is sent with have their own templates, in [Emails](Emails.md#email-templates).

## Limits and tips

- Pick the **Layout** for your envelopes, whatever the paper: a DL window envelope takes **EU envelope (DL)**, a US #10 window envelope **US envelope (#10)**. **Blank** is for a document you don't post in a window envelope.
- Up to 100 document templates, the built-in one counted. A template holds up to 30 sections in the header, 80 in the body and 20 in the footer.
- A lines table holds up to 12 columns.
- Pictures are PNG, JPEG or SVG files of up to 5 MB. An SVG draws only pictures stored inside it, not ones it links to. An uploaded picture no template uses is removed a day later, when the app starts.
- Placed sections are on the first page only. The body starts under the lowest one, so a section placed near the bottom sends the body to the second page.
- A row taller than a page, in the lines table or a table of your own, is cut at the page's end: shorten its text or widen its column.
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
| A total row is missing | The row is off under **Show**, or has nothing to show: the subtotal needs a discount, the net needs taxes |
| **Check the first page** lists sections | Two sections overlap, one covers the envelope window, or one goes past the edge: select it and change its place or width, or switch off **Place on the first page** |
| **The image couldn't be uploaded. Use a PNG, JPEG or SVG file of up to 5 MB.** | The file is another type or too large: save it as PNG, JPEG or SVG, smaller |
| The body starts on the second page | A placed section sits low on the first page: move it up, or switch off **Place on the first page** |
| A column is too narrow and its text wraps | Give it **Automatic** or a bigger **Fixed** width, or a larger **Share** |

## Related pages

- [Quotes](Quotes.md)
- [Accounting settings](Accounting-Settings.md)
- [Emails](Emails.md)
- [Settings](Settings-General.md)
