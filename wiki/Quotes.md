# Quotes

Prices for clients: the list of saved quotes, and the quote form, where a print setup, its production cost and your pricing become a price.

![The quotes list](../docs/images/quotes.png)

A quote works out what one print costs you, adds labor, a margin for failed prints and a markup, multiplies that by the number of prints, takes off any discount, and charges your taxes on it. You save it with a client and a date it is valid until, make a PDF, email it to the client from the app, and later turn it into an order. A quote never changes a project, a printer or a spool.

Quotes are part of the Accounting module. An admin can hide it with the [Accounting switch](Settings-General.md#accounting); the data is kept.

## Who can use it

The right is **Quotes, orders and clients** (it covers orders and clients too).

| You can | You need |
|---|---|
| See the list and open a quote: with **Read** it has no save, upload, slice or **Create order** buttons | **Read** |
| Download a quote's document, and see when and to whom it was sent | **Read** |
| Make a quote, change it, make its document, send it by email, archive, restore or delete it | **Write** |
| **Edit template** in the **Send quote** window | **Settings → Emails** (see [Emails](Emails.md#who-can-use-it)) |
| Open the Quotes settings | **Manage** |

Works the same with or without a hub.

## Before you start

- Set your currency and energy price in [Settings](Settings-General.md#general), and the pricing defaults in [Quotes settings](Quotes-Settings.md). The form starts from them.
- For a price from a real file you need one or more projects or `.3mf` files, and a slicer connected under **Settings → Integrations**. Without a file you type the print in by hand.
- Add your printers, and a price on your spools or materials, to get wear and material in the cost. See [Printers](Printers.md) and [Filament](Filament.md).
- To email quotes from the app, set up the mail server in [Emails](Emails.md#email-smtp). The message comes from a **Quote** [email template](Emails.md#email-templates).

## Quotes list

Open **Quotes**. With none saved, the page says **No saved quotes yet.** The buttons at the top right are **New quote** and the gear, which opens [Quotes settings](Quotes-Settings.md). Both need **Write**.

The table is called **Saved quotes**:

| Column | What it shows |
|---|---|
| **Quote** | The year and number, for example `2026/1`. Opens the quote. Sorts by year, then number, and filters by the text. While the quote is valid (today is on or before its **Valid until**), an **Outdated** pill follows the number when a project [changed after the quote was saved](#a-saved-quotes-page) (hint: "Project changed after quote was issued") |
| **Client** | The client, linked. Sorts and filters by client |
| **Projects** | Every project of the quote, linked. Sorts by the first, and filters by project |
| **Tags** | The quote's tags, each a pill in its color, when tags are on. The ones that fit show; **+2** stands for the tags that don't fit — point at a tag or press it to see them |
| **Created** | The date. Filters by date |
| **Prints** | How many prints the quote is for |
| **Total** | What the client pays for all the prints, after discounts and with tax included, in your currency. A quote with tax shows **Net** under it |
| **Status** | Where the quote stands, as a pill: **Open**, **Sent**, **Accepted**, **Canceled** or **Expired**; see [Quote status](#quote-status). Sorts in that order, and filters by one or more statuses |

The list starts with the newest number first. Search, filter and sort in **Filters & Order** above the list. To filter by part of a name, type it in the **Client** or **Projects** filter and press **Apply** without ticking any: the list shows every quote whose client or project has that text in its name. The **Tags** filter keeps only the quotes with that tag, shown when tags are on. The **Archived** filter, archive, restore and delete work as on every list; see [Archive and delete](Archive-and-Delete.md). A quote can't be deleted while an order uses it. Archive it instead.

The same table, with its own filter, also shows on a client's page and a [project's page](Projects.md#saved-quotes-and-orders). A section there only shows when there are quotes. A quote with several projects shows on each of their pages.

## Quote form

![A quote](../docs/images/quote.png)

**New quote** opens the form. An opened quote has the same form, filled with what you saved, and its number as the title. It is one full-width column of sections, in this order: **Client**, **Print Setup** (its four folding sections: **Project**, **Upload file**, **Files and plates** and **Print by hand**), **Production cost of one print**, **Pricing**, **Overview**, then **Quote document**. The form fits a phone with no sideways scroll.

Everything you enter works out the result at once. Nothing is saved until you press **Save quote**.

### Client

The card is called **Client**. On a wide screen its fields sit two by two: **Client** and **Client reference** share a line, and so do **Valid until** and **Status**. On a phone they stack.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Client** | **No client** or one of your clients. **New client** adds one without leaving the form. A client's [default discount](#a-clients-default-discount) fills in | No | `Ana Pereira` |
| **Client reference** | The client's own reference for this quote, such as their order number, up to 120 characters. Templates can show it as `{{quote.clientReference}}` in the [document](#the-quote-document) and the [email](Emails.md#variables) | No | `PO-1042` |
| **Valid until** | The last day the offer holds, in your date format. A new quote starts at today plus the **Validity (days)** of [Accounting settings](Accounting-Settings.md#quotes). A quote saved before this field shows that too, and keeps it on its next save | No | `2027-01-02` |
| **Status** | **Open**, **Sent**, **Accepted**, **Canceled** or **Expired**. A new quote starts at **Open** (**Expired** when its **Valid until** has already passed); pick another one and it is saved with the quote. On a saved quote the field sets it by hand and it also moves by itself, see [Quote status](#quote-status) | No | `Accepted` |

### Print setup

The card is called **Print Setup**. Under its heading sit four folding sections, one under the other: **Project**, **Upload file**, **Files and plates** and **Print by hand**.

- **Project** is open from the start. Pick a project in **Select a project** (searchable, `-` when nothing is picked), type how many of it one print of the quote takes in **Nr. of prints** (it starts at 1), and press **Add project**. A quote can have any number of projects, or none. Each one brings its plates, printers, presets, spools and slices. A project already on the quote, or archived, isn't offered. Adding empties the picker and puts the number back to 1.
- **Upload file** is open from the start, for anyone who can write. **Name** shows the picked file's name, or **No file selected to upload** until one is picked. **Select a 3MF file** opens your file picker (one `.3mf`); picking uploads nothing. **Nr. of prints** says how many of the file one print of the quote takes (it starts at 1), and **Upload file** uploads it: the file joins the quote with all its plates ticked, its number goes on its card, and the row empties. A file that isn't a `.3mf` gives **Couldn't read that file. Only .3mf files can be added.** and the row stays as it is. Uploading a file already on the quote adds no second card; a line says **Hook.3mf is already on this quote. Change its number of prints instead.**
- **Files and plates** is open from the start, and appears once the quote has a project or a file. The (i) icon beside its heading says **The projects and files of this quote. Tick the plates one print takes and choose the printer, process preset and filament for each. Each project starts with its own print setup. Plates marked “Needs slicing” get their time and weight when you click Slice.**
  - Each project is a folding card tinted with a stronger shade of the accent color, closed at first: **(PROJECT)** before its name in the title row, and on its right the **Number of prints of Dragon** field and the bin button, **Remove Dragon**, which takes the project and its plates off the quote. Open it for its files, whose cards have the same fainter shade and **(FILE)** tag as an uploaded file's.
  - Each uploaded file is a folding card tinted with a fainter shade of the accent color, closed at first, with **(FILE)** before its name in the title row, how many of its plates are ticked under it (**2 of 4 plates**), and on its right the **Number of prints of Hook.3mf** field and the bin button, **Remove Hook.3mf**, which takes the file and its plates off the quote.
  - On a narrow screen a card's name takes the first line, with its buttons and fields, and a plate's checkbox and picture, under it.
  - The quote's print setup folds like a project's: each project card has **Add files** (the file picker) and **Defaults** (the defaults for all plates) as folding cards, and the cards of its added files stand under them, as an uploaded file's plates' cards do. In a project card, a file gets a card only once you add it: pick it in the list (**Pick a file**, searchable as every dropdown in the app, lists the files not added yet) and press **Add**, and its card appears under the two sections, with all its plates ticked. Its remove button (trash icon) takes the file's plates off the quote; the picker adds them back. An uploaded file's card has no **Add files** picker: its plates' cards stand under **Defaults**, all ticked from the upload. The card is folding, closed at first (except a file or plate that changed or is gone). Open it (or press **Expand all**), tick the plates one print takes, and open a plate to set the slicer, printer, printer preset, process preset and filaments for each. The lines work as in [Print setup of a project](Projects.md#print-setup), including [Defaults for all plates](Projects.md#defaults-for-all-plates), which can also match, set or clear the spools of every slot, and each plate's [Production cost](Projects.md#production-cost) (printer wear, accessory wear, maintenance and energy, with the lifetime hours). As in a project, only a plate's checkbox picks it (a file has none: its remove button takes it off), and each slot shows the file's color and the picked spool's. Untick all of a file's plates and its card stays, with no plate ticked, until you remove it. Each project starts with its own setup. Changing it here changes only this quote.
- A plate you untick and tick again gets its setup, and its slice, back.
- **Slice** slices the plates that have no time and weight yet, of every project and file. The line next to it says **Slicing… 2 plates left.**, **Every plate is sliced and up to date.**, or what is wrong, for example **Set up a slicer in Settings → Integrations to slice.** The slicing is the one of the project: see [Slice](Projects.md#slice). A plate marked **Needs slicing** adds nothing to the cost until it is sliced.

One print is every ticked plate once, of all the projects and files together. A plate's cost uses its own printer and its own **Production cost** switches and hours. A plate with no printer uses your default printer, or else the first one. A project's plates bring the production cost options of its setup, and the quote keeps them as you change them here. Each project card and each uploaded file card also has a **Number of prints of …** field: how many of that project or of that file one print of the quote takes, one of each normally. Inside a project card, each file's and each ticked plate's header has a **Prints** field, as in a project's print setup: the file's sets how many times the whole file is printed, the plate's how many times that plate is printed. An uploaded file card has no file field inside — its header is that one — but each ticked plate's header keeps the plate's **Prints** field.

### A print typed in by hand

**Print by hand** is always at the bottom of the print setup, under the projects and files. Its title row has the **Number of prints of Print by hand** field on the right, and the (i) icon says **No 3MF file? Enter the printer, print time and filament of one print. It is added to the projects and files above.** It starts open when the saved quote has one typed in, and closed otherwise. **Printer**, **Power draw (W)** and **Print time (minutes)** sit in one row of three columns, then the printer's [production cost](#production-cost-of-one-print) options. A print typed in by hand is added to the projects and files: its cost joins the estimate, and it is a line of its own in the [quote lines](#quote-lines) — named **Print by hand**, or after the quote's one project when that project has no plate ticked.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Printer** | Whose wear and maintenance count. **No printer (no wear)** leaves them out. Picking one fills its power | No | `Workshop X1` |
| **Power draw (W)** | For the energy. `0` means no energy cost | No | `120` |
| **Print time (minutes)** | The time of one print. It sets energy, wear and maintenance | Yes | `120` |
| **Filament**, **Spool or material** | Pick one of your spools, or write a material's name. A spool fills in its price per kg, which you can change. Same names add up; the quote takes nothing from the spool | No | `PLA` |
| **Grams** | The weight of one print; any number, also more than the spool holds — a hint under the field says so | Yes | `50` |
| **Price per kg** | In your currency. Empty means unknown and the cost warns about it | No | `20.00` |

**Add filament** adds a line and the bin button, **Remove filament**, removes one. The last line can't be removed.

With a printer picked, a **Production cost** block under the printer works as a plate's [Production cost](Projects.md#production-cost): switch printer wear, accessory wear, maintenance and energy, and change the lifetime hours of the printer and its accessories. Picking another printer refills the hours you didn't type. The quote keeps them, and the cost card names what is off, for example **Left out of this print: energy.** With **No printer (no wear)** there is nothing to switch.

### Production cost of one print

This section shows once the print has something in it: a project or a file with plates ticked, a print typed in by hand with a time or grams, or a saved quote whose production hasn't changed. It has a line saying which printer it used (**According to print setup settings, using Workshop X1.**), or **using multiple printers**; with no printer it repeats the (i) icon's text.

The (i) icon beside the heading says **From the sliced plates, with the chosen spools' or filaments' prices (else the average per material). Add a printer to include energy and wear.**

- **Material usage**: the grams per spool, then the total per material.
- **Aggregated cost**: **Material**, **Energy**, then **Printer wear** and **Maintenance** when they are on, and **Total cost**. The (i) icon beside the heading says **Material cost calculated from spools or filaments selected in Print setup or an average if no selection made.** When a plate switched an item off in its [Production cost](Projects.md#production-cost), a line names it, for example **Left out on some plates: energy.**
- **Cost per project and file**: when one print takes more than one part — projects, uploaded files, the print typed in by hand — the cost of one print split by part: a project's name, a file's name, **Print by hand**. A part printed more than once per print says so, for example **Hook.3mf × 3**. The lines add up to **Total cost**.
- A warning, for example **40 g of filament has no price, so the material cost is too low. Set a price on the spool or filament preset.**

How each line is worked out:

| Line | How |
|---|---|
| **Material** | Grams of each filament times its price per kg. A picked spool uses its own price (what you paid over its starting weight). Otherwise the material's average, from your spools, or the price on the material |
| **Energy** | The printer's power times the print time, times your energy price per kWh. `0` on a plate with **Energy** off |
| **Printer wear** | The print time times the wear per hour: the printer's purchase price over its lifetime hours, plus each accessory on it now, its price over its own hours. Each plate's **Printer wear** and **Accessory wear** switches and hours decide what counts |
| **Maintenance** | The print time times the maintenance cost per hour of the printer and its accessories, when the plate's **Maintenance cost** is on |

The plates' options change only the estimate: the quote, its **Price** and the lines of its [document](#the-quote-document) follow them. The cost of prints you recorded doesn't change.

### Pricing

The **Pricing** card starts with **Prints** and its hint, **How many times the whole quote is printed. It multiplies every project, file and print by hand above, each with its own number of prints.**

| Field | What it means | Required | Example |
|---|---|---|---|
| **Prints** | How many prints the client wants. It multiplies everything above | Yes | `3` |
| **Labor (hours per print)** | Your time for one print | No | `0.5` |
| **Labor rate per hour** | Starts at **Labor rate (per hour)** in [Quotes settings](Quotes-Settings.md#costs) | No | `12.00` |
| **Project labor (hours)** | Work done once for the whole quote, such as design or setup. The number of prints doesn't multiply it; it is added to the labor per print | No | `1.5` |
| **Project labor rate (per hour)** | Starts at **Project labor rate (per hour)** in [Quotes settings](Quotes-Settings.md#costs) | No | `12.00` |
| **Failure margin (%)** | Covers failed prints. Added on production cost only, so a quote with nothing produced has none | No | `5` |
| **Markup on production cost (%)** | Your profit. Added on production cost only | No | `30` |

#### Discount

Under **Discounts** in the **Pricing** card, a discount has two parts, each with its own switch. Both start off. They work with taxes off too.

| Part | What the discount comes off |
|---|---|
| **Discount on production** | The production cost, the failure margin and the markup, over all the prints, and the [added lines](#quote-lines) of kind **Production** |
| **Discount on labor** | The labor hours times the labor rate, over all the prints, the [project labor](#pricing), and the added lines of kind **Labor** |

An added line of kind **Other** never gets a discount.

With a part on:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Discount type** | **Percentage** of the part, or an **Amount** of money. Changing it keeps the number you typed | Yes | **Percentage** |
| **Percentage (%)** | From `0` to `100`. Shown with **Percentage** | Yes | `10` |
| **Amount** | Money in your currency, taken once from the whole quote, however many prints. It never takes more than its part, so no part goes below zero. Shown with **Amount** | Yes | `15.00` |

A discount lowers the price, not your production cost. The quote keeps its discounts.

#### A client's default discount

A client can have a [default discount](Clients.md#default-discount). Picking the client in **Client** moves the quote's discount:

| You pick | What happens to the discount |
|---|---|
| A client with a default discount | Both parts become the client's, replacing what was there. A line under **Discounts** says **Default discount of Ana Pereira. You can change it here.** |
| A client without one, or **No client** | A part still exactly the previous client's is switched off. A part you typed or changed by hand stays |

- A client you add with **New client** applies its discount the same way.
- Opening a saved quote changes nothing, and changing a client's default later doesn't change saved quotes.

### Taxes

Under the discounts, the **Taxes** block shows while **Use taxes** is on in [Accounting settings](Accounting-Settings.md#taxes), and on a quote saved with a tax. It has three parts, each with its own switch. All start off.

| Part | What the tax is charged on |
|---|---|
| **Tax on production** | The production cost, the failure margin and the markup, over all the prints, and the [added lines](#quote-lines) of kind **Production** |
| **Tax on labor** | The labor hours times the labor rate, over all the prints, the [project labor](#pricing), and the added lines of kind **Labor** |
| **Tax on other** | The added lines of kind **Other** |

With a part on:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Tax** | One of the taxes of Accounting settings. Switching the part on picks the first | Yes | `VAT (23%)` |
| **Include tax in price** | On: your price already holds the tax, so the total stays the same. Off: the tax is added on top. A new quote starts with the choice in Accounting settings | No | Off |

The quote keeps the tax's name and percent as they were. Editing or removing a tax in the settings later doesn't change a saved quote. To use the new percent, pick it in **Tax**, where the quote's own one stays on offer, and save.

With no taxes in the list the switches can't be turned on: **There are no taxes to pick.** With **Manage**, **Add them in Accounting settings** opens the tab.

### Overview

The card is called **Overview**. Its left two thirds hold the **Quote lines** block: the quote's lines with their names and prices, prefilled with the calculated values (see [Quote lines](#quote-lines)). Its last third is the **Price** card below.

### Price

The card is called **Price**:

| Line | How |
|---|---|
| **Production cost** | The total cost above |
| **Labor** | Hours times the labor rate |
| **Failure margin** | The failure margin percent of the production cost only |
| **Markup** | The markup percent of the production cost only |
| **Price per print** | The four lines added. With one print this is the total |
| **Project labor** | The project labor hours times its rate, once. Shown only when the quote has project labor; it is not part of the price per print |
| **Total for 3 prints** | The price per print times the number of prints, plus the project labor. It shows with project labor on one print too |

With a discount, the lines after **Price per print** are these instead:

| Line | How |
|---|---|
| **Price for 3 prints before discount** | The price per print times the number of prints. With one print: **Price before discount** |
| **Discount on production (10%)** | What the discount takes off, as a negative number. A percentage shows after the name |
| **Discount on labor** | The same for labor |
| **Total for 3 prints** | The price less the discounts. With a tax on, the tax lines below take its place |

With a tax on, the lines end like this instead:

| Line | How |
|---|---|
| **Price for 3 prints** | The price per print times the number of prints. Left out with one print. With a discount, the discount lines above show instead |
| **Net** | The price after discounts, without any tax |
| **VAT (23%)** | One line per tax. Production, labor and other with the same tax are added up |
| **Total with tax** | **Net** plus the taxes: what the client pays |

Taxes are worked out on the discounted prices.

A tax added on top is the price times the percent ÷ 100. An included one is the price times the percent ÷ (100 + the percent), taken out of the price: at 23 %, `100.00` holds `18.70` of tax and `81.30` net. The failure margin and the markup count as production. An added line counts as its kind.

Every line is rounded to the smallest coin on its own, so the lines add up to the total you see.

With a typed price or labour in [Quote lines](#quote-lines), the card shows the lines' own amounts instead of the production-cost rows: one row per line, named after it (its typed name, or the project's, an uploaded file's, an added line's), at its final price — the typed total, or its share of the production price of one print — then the labour row, at its typed name or **Labor** and the typed total or hours × rate, then the discount and tax rows and the total as usual. A [removed](#quote-lines) line has no row, and with the labour removed there is no **Labor** row.

### Save the quote

| Field | What it means | Required | Example |
|---|---|---|---|
| **Quote lines** | The quote's lines with their names and prices, prefilled with the calculated values. The last row is labour: its price is the total for the whole quote. Type over any of them, or **Add line** — see [Quote lines](#quote-lines) | No | `Table lamp` `50.00` |
| **Tags** | The quote's own tags as pills; the **x** takes one off this quote only. One field finds, adds or creates a tag (see [Tags](Tags.md)). Shown when tags are on | No | `gift` |
| **Notes** | Anything you want to remember. They go on the [quote document](#the-quote-document) | No | `Matte finish` |

The quote's own tags are for finding it: they are not on the [document](#the-quote-document), don't make it wait for a save, never mark it outdated and aren't copied to an order made from it. The projects' tags it keeps on its lines stay as they are.

The other fields of the form sit in their own sections: **Client**, **Client reference**, **Valid until** and **Status** in the [Client](#client) card, **Prints** in **Pricing**, and **Document template** in the [quote document](#the-quote-document) section.

A quote has no name. Saving a new one gives it the year and the next number of that year, such as `2026/1`; the numbers start again at `1` each year. The page's title shows it, and it can't be changed.

- **Save quote** saves a new quote and opens its page.
- On a saved quote the buttons are **Save changes** (**Changes saved.**) and **Save as new**, which keeps the old one and makes a copy with the current values and the next number.
- **Couldn't save the quote.** means the server refused it. Try again.

### Quote status

Every quote has a status. A new quote is **Open** (or **Expired** when its **Valid until** has already passed); a different one you pick in the [Client](#client) card is saved with the quote. You can change it any time in the **Status** field and save. It also moves by itself:

| What happens | The status becomes |
|---|---|
| You [send the quote by email](#send-a-quote) | **Sent**, when it was **Open**. A quote that is **Accepted** or **Canceled** keeps its status |
| An order is made from the quote, with **Create order**, by picking the quote on an order, or by an [orders import](Import-and-Export.md) | **Accepted**, unless it is **Canceled**. Removing the order, or the quote from it, leaves the status as it is |
| **Valid until** passes (checked every hour, and when the app starts) | **Expired**, when it was **Open** or **Sent**. **Accepted** and **Canceled** quotes never expire. A quote without **Valid until** never expires |
| You change **Valid until** to today or later on an **Expired** quote | What it had earned: **Accepted** when an order uses it, else **Sent** when it was sent, else **Open** |
| You change **Valid until** to a past day on an **Open** or **Sent** quote | **Expired**, at once |

A status you pick yourself wins over these moves when you save: **Open** on a quote past its date stays **Open**, and the hourly check doesn't change it back. Changing the status alone doesn't make the [quote document](#the-quote-document) out of date.

Quotes made before version 6.5 got a status from what had happened to them: **Accepted** when an order uses them, else **Expired** when **Valid until** had passed, else **Sent** when they were sent, else **Open**.

### Quote lines

In the **Overview** card, the **Quote lines** block lists the quote's lines: one per part of the print — each project, each uploaded file named after it, the print typed in by hand — then the **labour** row, whose name works like a project's and whose price is the labour total for the whole quote, then any lines you added. Each row has three columns — **Name**, **Type** and **Price** — prefilled with the part's name and what the line is calculated to cost. The type is text on the calculated lines and the labour row: **Production**, or **Labor** on the labour row; on the added lines it is its kind, picked in the row.

- A field left as it is keeps the calculated value, and so does an emptied name; an emptied price is `0`. A typed one is used instead, on the **Price** card and on the [document](#the-quote-document).
- A typed price is the line's **final total**: the number of prints does not multiply it, and the line carries no failure margin or markup. The margin and the markup ride on the calculated lines only. The labour price works the same way for the whole quote.
- **Discounts** still come off the typed prices, and **taxes** follow each target's settings: an included tax leaves the typed price as what the client pays, an added one goes on top.
- Each added line has a **kind**, picked next to its price. It decides the discount and tax the line takes:

  | Kind | Discount | Tax |
  |---|---|---|
  | **Production** (a new line starts here) | **Discount on production** | **Tax on production** |
  | **Labor** | **Discount on labor** | **Tax on labor** |
  | **Other** | None: the price is final | **Tax on other** |

  An added line never carries a failure margin or markup, whatever its kind. The [document](#the-quote-document) can show the kind in a **Type** column.
- A row you typed over shows a **reset** button that puts the calculated value back; on the labour row it clears the typed name too.
- Every calculated line, the labour row included, has a **remove** button: the line comes off the quote — it is not on the **Price** card or the [document](#the-quote-document) and costs nothing — and the row stays, struck through and disabled. **Restore** puts it back, with the name and price it had.
- **Add line** adds a free line with a name and a price and no project or file, after the production lines. Every added line needs a name (**Every added line needs a name.**) until you type one or remove the line; its remove button takes it back.
- The typed names and prices are saved with the quote, and a quote opened later shows them again. A quote made by [importing a file](Import-and-Export.md) has none.
- A print priced by hand has a row of its own at its calculated price, unless you type over it; it can be removed and restored like any calculated line. Its labour and any added lines can still be typed.
- Quotes saved before version 6.6 have one **Uploaded files** line for all their files, and keep it until their price is worked out again (**Update**, or a change to the plates, projects, files or print by hand). Each file with a ticked plate then gets its own line. A price you had typed for **Uploaded files** goes to the first of them, with its name, and the others come off the quote, so the total stays the same. A typed name with no price is kept only when there is one such file.
- Quotes saved before version 6.5 priced an added line as production. Updating made those lines **Other**, and gave the quote a **Tax on other** like its tax on production. The quote keeps the price it was saved with until you change its pricing; then the line is priced as **Other**. Change the kind back to **Production** to price it as before.

### A saved quote's page

The header has **Create order**, and **Archive** and **Delete** with **Write**. **Create order** opens the new order with the quote already picked, its client and its total filled in, and every project of the quote added. Saving it asks on the order's page whether to send the client the order confirmation; nothing goes out until you press **Send** in its window. See the Orders page.

Opening a saved quote shows the cost and price it was saved with, the same total as the list. While none of its projects changed, a line at the top of the form says **Prices as saved on** and the date, with an **Update** button.

When one of the quote's projects changed after the quote was saved, a notice there names it: "Vase changed after this quote was saved." It has two buttons:

- **Update** keeps the plates set on the quote, takes each project's newer slice where the plate is set up the same, and works the price out again with today's prices and rates. Plates added to the project since don't come along. Press **Save changes** to keep the new price.
- **Keep** hides the notice for this visit and leaves the saved values. The quote stays outdated: the notice comes back the next time you open it, until you update it and save.

A project counts as changed when the project itself changed (its name, number, description, files, or anything else on it), its tags changed, or its plate setup was saved again or sliced again. Spool prices, filament presets, material prices and printer or energy rates aren't checked: use **Update** on the **Prices as saved on** line to take them in. Uploaded files and a print typed in by hand never go out of date.

Changing the labor, margin, markup, discounts, taxes or [quote lines](#quote-lines) prices the saved production cost again. Changing the plates, projects, files or the print typed in by hand works the whole price out again from today's data, as **Update** does. Saving without **Update** keeps a changed project marked.

Saving also keeps, for each line, what the [document](#the-quote-document) can show about it: the project's name, number, description and tags as they are at that moment, and one print's plates, filament (grams, length, materials and colours), print time and production cost by part. A project renamed or changed later changes the document only after you save the quote again. A quote saved before version 6.5 shows its projects as they are now.

### The quote document

![A quote document](../docs/images/quote-document.png)

The last section of the form, **Quote document**, makes a PDF to hand to the client. It is made from the quote as saved, in your language, date format and currency, and laid out by a [document template](Documents.md#document-templates): its paper (A4 or Letter), layout and sections.

The quote uses the default template. When there is more than one quote template, this section has a **Document template** field: **Default (…)**, or one of the others, with **Edit template** next to it. It is saved with the quote, so picking another one makes the document out of date until you generate it again. A quote whose template was removed uses the default. **Edit template** opens the template the quote uses in [the template editor](Documents.md#the-editor), if your role has **Manage** on **Quotes, orders and clients**; leaving a quote with unsaved changes asks first. A new quote shows the field and the line **Save the quote first, then make its document here.**

- **Generate** makes it and downloads it. A new quote shows the button once it's saved. Once a document exists, the button is **Generate again** — for when you changed your company details, logo or the template too.
- **Send** opens the send window. Pressable once the document is up to date: see [Send a quote](#send-a-quote).
- **Download** downloads it again. The line above says when it was made. A link once the document is up to date, greyed out before that.
- With changes you haven't saved, **Generate** and **Send** wait and say **Save first**: the document only shows what is saved.
- **Save changes** after the document was made makes it out of date: the page says the quote changed since, **Send** and **Download** wait, and **Generate again** makes a new one. Archiving the quote doesn't.
- Once a quote has a document, it shows under the buttons on the page, with the template editor's zoom controls. An out-of-date document still shows, with the line above saying it changed since.
- **Couldn't make the document.** means the server refused it. Try again.

What the built-in template holds (a template can change the paper, layout and colour; one made before version 6.5 also keeps its own title, logo size and texts):

| Part | What it shows |
|---|---|
| Company, top left | Your company logo, then under it the template's company block (right of the window with the **US envelope (#10)** layout). The built-in one has, from [Company branding](Settings-General.md#company-branding): the company name, the address lines, the postal code and city (`1000-001 Lisbon`), the country, the NIF (as **VAT**), then the email, phone and website. Empty fields are left out |
| Client, right | The template's client block: the client's name and address (the two lines, postal code and city, and country), placed for the right window of a DL envelope (110 mm from the left, 50 mm from the top, 85 × 40 mm), so a folded printout can be posted as it is. With **US envelope (#10)**, on the left for a US #10 envelope's window; with **Blank**, at the top of the page, above the logo. What doesn't fit in the window is cut. With **No client**, the template's **Generic client name** |
| **Quote** | The template's title, then on one line the **Number** (`2026/1`) on the left, the **Date** it was made in the middle and **Valid until** on the right margin |
| **Client details** | The client's **VAT number**, **Email** and **Phone** (its mobile), on one line laid out the same way. Not shown with **No client**, or when a template made before version 6.5 turned it off |
| Text above the lines | The template's text, if it has one |
| Lines | One per part of the print: each project, named after it as the quote was saved (no project number) or after its [typed name](#quote-lines), each uploaded file named after it, the print typed in by hand, then any [added lines](#quote-lines), then **Labor** — or the labour row's typed name — holding the labor per print and the [project labor](#pricing) in one line. A quote with no part of the print has no production row, and a [removed](#quote-lines) line is not on the document: a removed labour leaves out the **Labor** row. The built-in template's columns are **Description**, **Qty** (the prints, or the labor hours), **Unit price**, **Tax** (the line's percent, with **incl.** when the price holds it) and **Amount**; a template can [show others](Documents.md#lines-table) |
| Totals | With a discount: **Subtotal** (the lines) and one row per discount. With taxes: **Net**, one row per tax, then **Total**. The lines stay at full price. A template can [hide, order and rename](Documents.md#totals) these rows |
| **Notes** | The quote's notes, over as many pages as they need |
| Footer | The template's footer and the page number, on every page |

A production line is a part's share of the production price of one print: its production cost, plus the failure margin and the markup in the same share. The shares are rounded down to the coin and the last production line takes what is left, so the lines add up to the price exactly. When a part is printed more than once per print, each calculated part is priced per copy and its line is that price at the prints times the part's own count. The labor line is the quote's labor and its project labor added together: one line with the hours and their rate when both have the same rate and hours × rate still gives each of them, else Qty `1` at the total. When hours × rate rounds differently, the difference is on it.

A line with a [typed price](#quote-lines), an added line, and typed labour show their typed amounts as their own: Qty `1`, the typed price as the unit price, and no share of the margin or markup.

The downloaded file is named after the quote, with a dash for the slash: `2026-1.pdf`. Documents made before 6.8.0 keep the number as it was printed, for example `2026/001`; **Make document** writes the new form.

The PDF is kept with the quote in the data folder (`quote-docs`), so [backups](Backups-and-Restore.md) carry it, and it goes when the quote is deleted. Only the last one is kept.

### Send a quote

**Send**, under **Quote document**, emails the document to the client from the app. It is pressable once the document is up to date, and waits with **Save first** while you have unsaved changes. It opens a window:

| Field | What it means | Required | Example |
|---|---|---|---|
| **From** | Who the email is from: the sender name and the address of the mail server, such as **Acme Quotes <quotes@acme.example>**. The name comes from the picked template, else from the mail server's **Sender name**. **Change name** lets you type another name for this email | No | `Ana Desk` |
| **To** | One or more addresses. Starts with the picked template's [**To**](Emails.md#recipients): the built-in one gives the client's email | Yes | `ana@example.com` |
| **Cc**, **Bcc** | More addresses each, starting with the template's. When it has none, press **Cc/Bcc** to show them. **Bcc** addresses get the email but aren't shown to the others | No | `sales@example.com` |
| **Template** | A **Quote** [email template](Emails.md#email-templates): the default first, marked **(default)**. Picking another one fills **To**, **Cc**, **Bcc**, **Subject** and **Message** again, and puts back that template's sender name | Yes | `Quote (default)` |
| **Subject** | Filled from the template, with the quote's values. You can change it | Yes | `Quote 2026/1 from Acme` |
| **Message** | The template's texts with the quote's values in. Each text, and each column, is written here in the same editor as the template's, for this email only. Buttons, the logo and the layout stay the template's: change those in the template | No | `Hello Ana, …` |

- Type an address and press Enter, a comma or a semicolon, or leave the field, and it becomes a chip with a remove button. Pasting several addresses at once adds them all. Backspace in the empty field takes the last one back to edit.
- An address that isn't valid stays red, with **Not a valid address: …** under the field, and **Send** waits until you fix or remove it. All three fields together take at most 20 addresses.
- A template's `{{client.email}}` or `{{company.email}}` is replaced by the address. With no value, such as a client without an email or a quote without a client, it is left out, and the field says **Left out, no value on this quote: `{{client.email}}`**.
- What you change in **To**, **Cc** or **Bcc** is for this email only. If you then pick another **Template**, your addresses stay and the window asks **You changed To, Cc or Bcc. Replace them with those of {name}?**, with **Use the template's** and **Keep mine**. Untouched, they are replaced without asking.
- The email goes to exactly the addresses in the window.
- The **Preview** beside the message shows the email as it goes out, at **Desktop** or **Phone** width, and the line under them names the PDF: **Attached: 2026-1.pdf**. On a narrow screen, switch with **Write** and **Preview**.
- **Edit template** opens the template in [Settings → Emails](Emails.md#the-editor). It shows for whoever has that right. A change there is used from the next time you open the window.
- **Send** sends one email to everyone, with the PDF attached, through the mail server of [Emails](Emails.md#email-smtp), from its **From address**, and with the name shown in **From**. The address is always the mail server's; only the name changes.
- A name changed in **From** is for that email only: the template keeps its own. Empty sends from the address alone. Up to 100 characters on one line, with no variable other than `{{app.name}}` and `{{company.name}}`; if it doesn't fit, the window says so and **Send** waits.
- With no mail server set up, the window says **Email isn't set up, so the quote can't be sent.**, with a link to set it up, and **Send** is greyed out.
- When the mail server refuses the email, the window says **The email wasn't sent:** and its reason. Nothing is recorded, so you can fix it and press **Send** again.

Once sent, the quote's page says **Sent on** the date and time **to** the addresses of **To**. Under the document, the **Sent emails** table lists every email the quote went out with, newest first: when it went, its subject, its **To** (Cc and Bcc count as **+n**, and the cell's hint shows all the addresses), who sent it, its attachments and their size. The subject opens the email's page, with its message, its files and **Send again** ([Email history](Emails.md#email-history)). A quote never sent has no such table.

A quote you change and save after it was sent says **Changed since it was sent: generate the document again before sending it.** Its document is then out of date, so **Send** is greyed out until you press **Generate again**, and the client gets the new one.

Each email is kept with its message and the PDF, see [Email history](Emails.md#email-history), also when the quote is deleted, and [backups](Backups-and-Restore.md) carry it. Sending an **Open** quote makes it **Sent** (see [Quote status](#quote-status)). A [quotes export](Import-and-Export.md) has two columns more, **Last sent** and **Last sent to**, which an import leaves out.

## Worked example

Your settings: energy `0.30` per kWh. A printer bought for `360.00`, with a lifetime of `3000` hours, and a power of `120` W. A spool of PLA that cost `20.00` for 1000 g. Defaults: labor rate `12.00`, failure margin `5`, markup `30`.

A 2 hour print that uses 50 g of PLA, `0.5` hours of labor, for 3 prints:

| Line | Working | Result |
|---|---|---|
| **Material** | 50 g × 20.00 per kg | 1.00 |
| **Energy** | 120 W × 2 h = 0.24 kWh × 0.30 | 0.07 |
| **Printer wear** | 360.00 ÷ 3000 h = 0.12 per hour × 2 h | 0.24 |
| **Production cost** | 1.00 + 0.07 + 0.24 | 1.31 |
| **Labor** | 0.5 h × 12.00 | 6.00 |
| **Failure margin** | 5 % of 1.31 = 0.0655 | 0.07 |
| **Markup** | 30 % of 1.31 = 0.393 | 0.39 |
| **Price per print** | 1.31 + 6.00 + 0.07 + 0.39 | 7.77 |
| **Total for 3 prints** | 7.77 × 3 | 23.31 |

With `2` hours of project labor at `12.00`, the quote adds `24.00` once, whatever the prints: `23.31 + 24.00 = 47.31` in all.

With a `23` percent tax added on both production and labor, labor is 3 × 6.00 = 18.00 and production is the rest, 23.31 − 18.00 = 5.31:

| Line | Working | Result |
|---|---|---|
| **Net** | The price | 23.31 |
| **VAT (23%)** | 23 % of 5.31 = 1.22, and of 18.00 = 4.14 | 5.36 |
| **Total with tax** | 23.31 + 5.36 | 28.67 |

With also a `10` percent discount on production and a discount of `3.00` on labor, production is 5.31 − 0.53 = 4.78 and labor is 18.00 − 3.00 = 15.00:

| Line | Working | Result |
|---|---|---|
| **Price for 3 prints before discount** | 7.77 × 3 | 23.31 |
| **Discount on production (10%)** | 10 % of 5.31 = 0.531 | −0.53 |
| **Discount on labor** | The amount, once | −3.00 |
| **Net** | 23.31 − 0.53 − 3.00 | 19.78 |
| **VAT (23%)** | 23 % of 4.78 = 1.10, and of 15.00 = 3.45 | 4.55 |
| **Total with tax** | 19.78 + 4.55 | 24.33 |

With an added line **Shipping** of kind **Other** at `5.00` and a `6` percent **Tax on other** added on top, the total grows by 5.00 and 0.30: no discount comes off it, and no failure margin or markup is added.

## Common tasks

### Price a project

1. Open **Quotes**, then **New quote**.
2. Pick the project in **Select a project**, type how many of it one print takes in **Nr. of prints** if it isn't one, and press **Add project**. Its plates appear with its saved setup.
3. Open the file, tick the plates one print takes, and check each plate's printer and spools.
4. Press **Slice**, and wait for **Every plate is sliced and up to date.**
5. Set **Prints**, and the **Pricing** fields.
6. Pick the client and press **Save quote**. It gets the next number of the year.

### Price several projects together

1. Press **New quote**.
2. Pick a project in **Select a project** and press **Add project**. Do the same for each other project. Upload `.3mf` files too if you need them, with **Select a 3MF file** and **Upload file**.
3. Tick the plates of each project (a file you add starts with all of them ticked), press **Slice**, and set the **Pricing** fields.
4. Save the quote. **Cost per project and file** shows what each part adds to one print.

### Price a file you only have on your computer

1. Press **New quote**, then **Select a 3MF file** and **Upload file**. The file joins with all its plates ticked.
2. Open its card, choose the printer and filament, and press **Slice**.
3. Fill in **Pricing** and save the quote.

### Price a print with no file

1. Press **New quote** and add no project.
2. Open **Print by hand**, pick the printer, and enter the time, the grams and the price per kg.
3. Fill in **Pricing** and save the quote.

### Hand a quote to a client

1. Open the saved quote. Check **Valid until** and the notes, and press **Save changes** if you changed anything.
2. Under **Quote document**, press **Generate**. The PDF downloads and shows on the page.
3. Press **Send**. Check **From** and **To** (the client's email, unless the template says otherwise), add **Cc** or **Bcc** if you want, pick a **Template**, and read the **Preview**.
4. Press **Send**. The page says **Sent on** the date **to** the client.
5. After any later change, press **Save changes**, then **Generate again**, and send it again.

Without a mail server, download the PDF and send it from your own mail program.

### Turn a quote into an order

1. Open the quote and press **Create order**.
2. Check the order, which has the quote's client, projects and total, and save it. The quote becomes **Accepted**, unless it is **Canceled**.
3. The order's page asks whether to send the client the order confirmation. **Send email…** opens its window; **Not now** sends nothing. See [Orders](Orders.md#emails).

### Give a client a lower price

1. Open the quote, or fill in a new one.
2. Under **Discounts** in the **Pricing** card, switch on **Discount on production**, **Discount on labor** or both.
3. Pick the **Discount type** and type the percentage or the amount.
4. Save. The **Price** card shows the price before the discount, each discount and the total.

For a client who always gets one, set it on the client instead: see [Give a client a standing discount](Clients.md#give-a-client-a-standing-discount).

### Charge your own price for a line

1. Open the quote, or fill in a new one, and find the **Quote lines** block in the **Overview** card.
2. Type the line's name and price. The labour row's price sets the labour for the whole quote; **Add line** adds a line with no project or file. Pick its kind: **Production**, **Labor** or **Other** (see [Quote lines](#quote-lines)).
3. Press **Save quote**. The **Price** card and the [document](#the-quote-document) use the typed values.

To go back to the calculated price, press the row's reset button. An emptied price is `0`.

### Offer another amount of prints

1. Open the quote and change **Prints**.
2. Press **Save as new** to keep the old quote too, or **Save changes** to replace it.

## Related settings

- [Settings](Settings-General.md#general) has the currency and the energy price. [Quotes settings](Quotes-Settings.md) has the pricing defaults and what counts as wear and maintenance, which each plate's **Production cost** starts from.
- [Accounting settings](Accounting-Settings.md#taxes) has your taxes and what **Include tax in price** starts with, and the [validity](Accounting-Settings.md#quotes). [Documents](Documents.md#document-templates) has the document templates that lay out the quote document.
- Your company's details and logo for the document are in [Company branding](Settings-General.md#company-branding).
- A printer's own **Count in costs**, **Lifetime (hours)** and maintenance switches are on [Printers](Printers.md). An accessory's are on [Accessories](Accessories.md).
- The default printer, used for a plate that has none, is in [Printers settings](Printers-Settings.md).

## Limits and tips

- A saved quote isn't marked outdated when a spool price, a filament preset, a material price or a printer or energy rate changes. Open it and press **Update** on the **Prices as saved on** line to take today's prices in.
- Only plates that are sliced count. With some plates unsliced, the cost is too low, so slice them all first.
- A spool or material with no price counts as free, and the cost shows the warning. Set the price for a true total.
- Number fields take a comma or a period and show a comma. An empty one counts as `0`; **Prints** goes back to `1`, and an empty **Price per kg** is an unknown price.
- A quote made by [importing a file](Import-and-Export.md) has no discount, no tax and no typed [lines](#quote-lines). A file that changes the pricing of a saved quote works both out again: the same discounts, and taxes with the same name and percent.
- The failure margin and the markup are both on the production cost, never on labor or on [added lines](#quote-lines). A quote with only labor and added lines has neither.
- Files you add are kept only with the quote. They don't become a project.
- Money is shown in the currency of the settings. Changing the currency later changes the symbol only, not the amounts.
- A [template](Documents.md) changes the paper, the layout, the parts and their order, the texts, the lines table's columns and the totals' rows. The table above is the built-in template.
- Quotes from an [imported file](Import-and-Export.md) use the default template.
- The document is made in the language and date format of whoever presses **Generate**. The email's values are in those of whoever presses **Send**.
- An email to many people goes as one message: everyone in **To** and **Cc** sees the others. Put addresses in **Bcc** to keep them apart.
- The PDF must get through the mail server's size limit. A quote's document is small, but a large logo makes it bigger.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Couldn't load cost data. Is the server running?** | Check that the app is running, then reload |
| **This doesn't exist, or you can't open it.** | It was deleted. Go back to **Quotes** |
| **Set up a slicer in Settings → Integrations to slice.** | Connect a slicer, or type the print in by hand |
| **Could not start slicing.** | Try again. The server log has the reason |
| **Couldn't read that file. Only .3mf files can be added.** | Pick a `.3mf` file in **Select a 3MF file** and press **Upload file** again |
| **…is already on this quote. Change its number of prints instead.** | The file is already on the quote: change its **Number of prints** on its card |
| The material cost is too low | Set a price on the spool, or on the material or filament preset |
| Wear and maintenance are `0` | The printer has no purchase price or no lifetime ([Printers settings](Printers-Settings.md#general)), **Count in costs** is off (see [Quotes settings](Quotes-Settings.md#printers)), or the plate's [Production cost](Projects.md#production-cost) switches them off |
| Energy is `0` on some plates | Their **Energy** switch is off, or their printer has no power draw. The cost card says **Left out on some plates: energy.** for the first |
| A quote can't be deleted | An order uses it. Archive it, or change the order first. See [Archive and delete](Archive-and-Delete.md) |
| **Generate** is greyed out with **Save first** | Press **Save changes**, then make the document |
| The logo is missing from the document | The template has **Show the company logo** off, or the logo file couldn't be read. Upload it again in [Company branding](Settings-General.md#company-branding), as PNG, JPEG or SVG |
| No **New quote** button | Your role has no **Write** on **Quotes, orders and clients** |
| **Send** is greyed out | The quote has no up-to-date document: press **Generate** or **Generate again**. Or your role has no **Write** |
| **Email isn't set up, so the quote can't be sent.** | Set up the mail server and tick **Send alerts here** in [Emails](Emails.md#email-smtp), or ask someone with the **Emails** right |
| **The email wasn't sent:** and a reason | The mail server refused it. Check the reason (a wrong address, a login, a size limit) and the settings in [Emails](Emails.md#email-smtp), then send again |
| **Send** is greyed out | An address is red (fix or remove it), there are more than 20 addresses, or the subject is empty |
| **Every added line needs a name.** | Type a name for the added line, or remove it |

## Related pages

- [Quotes settings](Quotes-Settings.md)
- [Accounting settings](Accounting-Settings.md)
- [Emails](Emails.md): the mail server and the quote email templates
- [Projects](Projects.md)
- [Printers](Printers.md)
- [Filament](Filament.md)
