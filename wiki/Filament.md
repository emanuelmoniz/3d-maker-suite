# Filament

Your spools: the list, adding and editing one, a spool's page with its weight history, prints and projects, adjusting its weight, and unlinking it from a source.

![The spools list](../docs/images/filament.png)

A spool is one roll of filament you own. It knows its material, colour, price and how much is left. Prints take filament from the spool loaded in a printer's slot, and the weight goes down. The brands, materials and presets a spool uses are kept in the **Catalog**.

## Who can use it

| You can | You need |
|---|---|
| See the list and a spool's page | **Filament** with **Read** |
| Add or edit a spool, adjust its weight, forget its tag, unlink it, archive, restore or delete it | **Filament** with **Write** |
| Change the Filament settings | **Filament** with **Manage** |
| Load a spool in a printer's slot, or have **Sync** read the printers' slots | The **Load spools into printers** right, see [Printers](Printers.md#loaded-spools) |

Works the same with or without a hub.

## Before you start

- A spool needs a material. The list of materials is in the **Catalog**. You can also add a material from the spool form.
- To have prints take their filament from a spool, load the spool in a printer's slot. See [Printers](Printers.md#loaded-spools).
- To bring spools in from Bambu Cloud or Spoolman, switch on **Spools** for that account in **Settings → Integrations**. See [Filament settings](Filament-Settings.md#sources).

## Spools list

Open **Filament**. With no spools, the page says **No spools yet** and **Add the spools you own: a material is all a spool needs.**

The **Add spool** button opens [the add form](#add-or-edit-a-spool). A **Sync** button next to it fetches spools from your sources, and then asks every printer that can be read ([Bambu LAN](Bambu-LAN.md)) to report its slots again, as [Read from printer](Printers.md#loaded-spools) does. It says how many printers it read, and how many it couldn't because they are offline or refused. The button is there with a spool source on **Auto** that your role may sync, or with such a printer and the right to load spools. The gear opens [Filament settings](Filament-Settings.md).

The list starts on the spools in play: the **Status** filter is set to **New** and **In use**. Clear the filter to see **Empty** spools too.

### Columns

| Column | What it shows |
|---|---|
| **#** | The spool's number, for example `12`. It opens the spool's page |
| **Color** | A colour tile and the colour's name, for example `Scarlet Red`. It opens the spool's page. Point at the tile, or Tab to it, for a card with the colour larger, its name and hex code; click or tap the tile to copy the hex code (the card then says **HEX copied**) |
| **Brand** | The filament's brand |
| **Name** | The filament's name, for example `PLA Matte`, or its material when it has none |
| **Remaining** | The weight left. A **Low** label shows when it is at or under the low weight warning and the spool is not empty |
| **Status** | **New**, **In use** or **Empty** |
| **Tags** | The spool's tags, when tags are on. The ones that fit show; **+2** stands for the tags that don't fit — point at a tag or press it to see them |
| **Price** | What you paid. A grey price is an estimate from the material's **Default price per kg**, used when you gave no price paid |
| The last column | **Archive** or **Restore** for the row, and the selection checkbox |

Search, filter and sort in **Filters & Order** above the list. The list is sorted by **Remaining** at first; **Color** sorts by the colour's name, **#** by the number, **Brand** by the brand, then the name and the colour, **Name** by the name and the colour. **Color**, **#**, **Brand**, **Name**, **Remaining** and **Status** have filters; **#** filters the number from one number to another, and the **Color** search finds a number such as `12` or a word of the whole name, such as `red` or `matte`.

The **Archived** filter finds archived spools: **Archived** for only those, **All** for both. You can tick rows to archive, restore or delete many at once. How this works, and what blocks a delete, is on [Archive and delete](Archive-and-Delete.md).

## Add or edit a spool

![The add spool form](../docs/images/wiki-spool-new.png)

**Add spool** opens the form. On a spool's page, **Edit** opens the same form with its values, and the page's title says **Edit spool**. **Save spool** opens the spool's page, or the list for a new spool. **Cancel** goes back. On a desktop the form lays its fields out two by two.

### Fields

| Field | What it means | Required | Example |
|---|---|---|---|
| **Number** | The spool's number, shown before its name. Leave it empty for the next free number. Each number is used once, archived spools too | No | `12` |
| **Filament** | A color from the [Catalog's Filament tab](Catalog.md#filament-colors). Picking one fills Brand, Material, Name, Color name and Color with its values; you can still change them by picking again, and the spool keeps its own values with a link saying where it came from. **None** clears only the link | No | `Bambu Lab · PLA Matte · Plum` |
| **Brand** | The filament brand. **Add brand** next to it adds one | No | `Bambu Lab` |
| **Material** | The material. **Add material** next to it adds one | Yes | `PLA` |
| **Name** | The filament line: a list of the Catalog's names of the Brand and Material above. **Add filament name** beside it (with the right to manage the Catalog) adds one to the Catalog for that brand and material; a spool's own older name stays in the list. Leave it empty for the material alone | No | `PLA Basic` |
| **Filament preset** | The slicer preset you print this spool with. The list shows the presets of the spool's material, grouped by slicer. **Automatic** (empty) lets the [slice setup](Projects.md#print-setup) find one from the brand, material and name, as it always did, and the (i) icon next to the field names what it finds. A preset you pick is offered first for this spool in the slice setup. Changing the material empties it, and deleting the preset sets it back to **Automatic** | No | `Bambu PLA Matte` |
| **Color** | The colour, picked on a colour chooser. It starts grey | Yes | Red |
| **Color name** | What you call the colour: a list of the Catalog's colors of the Name above, with swatches; picking one sets **Color** too. **Add color** beside it adds one to the Catalog under that name, and needs a name from the Catalog | No | `Jade White` |
| **Barcode** | The codes of the Catalog color picked above, filled in when it has them; greyed out without a Catalog color. A code the color doesn't have yet is offered on **Save spool**: **Add the codes to the Catalog?** with **Add codes** or **Not now** (the spool is saved either way; adding needs **Filament** with **Write**, as saving does) | No | `6977252427500` |
| **Filament code** | The color's filament code, filled in and offered like the **Barcode** above | No | `11204` |
| **Initial weight (g)** | The filament on a full spool. It starts at `1000`. Leave it empty if you don't know it yet: nothing is taken from the spool until you set it. Once you set it, it can't be emptied again | No | `1000` |
| **Remaining weight (g)** | Only on a new spool. Leave it empty for a full spool | No | `640` |
| **Status** | Only when editing: **New**, **In use** or **Empty** | Yes | **In use** |
| **Empty spool weight (g)** | What the empty reel weighs. | No | `250` |
| **Low weight warning (g)** | When the spool counts as low. Leave it empty to use the default from [Filament settings](Filament-Settings.md#general) | No | `100` |
| **Warn when this spool runs low** | Switch the low alert off for this spool. It is on by default | No | On |
| **Price paid** | What you paid, in your currency | No | `22.99` |
| **Purchased** | The day you bought it | No | `2026-05-02` |
| **Opened** | The day you opened it | No | `2026-05-10` |
| **Location** | Where you keep it | No | `Shelf 2` |
| **Tags** | The spool's own tags as pills; one field finds, adds or creates a tag (see [Tags](Tags.md)). Shown when tags are on | No | `silk` |

Beside **Purchased** and **Opened**, **Use today** fills the field with today's date.

On an existing spool the remaining weight is not on the form. Change it with [**Adjust weight**](#adjust-the-weight) so the change is written in the history. If you change the initial weight, the remaining weight moves by the same amount.

If the number is taken, the form says **Another spool already has this number. It may be archived.** Any other failure says **Couldn't save the spool.**

## Bulk add spools

![The bulk add page with the Default fields card, the scan buttons, the Enter barcode manually field and two lines: the second line has its own Purchased date, and the first is ticked under the selection bar](../docs/images/wiki-scan.png)
![The New spool window for an unknown barcode, with the barcode in its Barcode field and the Find the color instead fold above it](../docs/images/wiki-scan-new.png)
![The Bulk edit window over the ticked lines, every field on Don't change](../docs/images/wiki-scan-bulk-edit.png)

**Bulk add spools** opens a page where you type the codes on the boxes of several spools and save them all at once. It sits beside **Add spool** on the Filament page, and at the top of the add form (**Adding several? Bulk add spools**). It needs **Filament** with **Write**, as adding a spool does.

1. The page starts with **Default fields for bulk add**, a card that is closed: its **Purchased** day, **Price per spool** and **Location** are what every spool of the list gets (**Every line starts with these. A price or date changed on a line is that line's own.**). Open it to fill them in; the values stay in the browser like the list, and go with it on **Clear list** or a save.
2. Scan the box with the buttons, or type its code in **Enter barcode manually** — the barcode on the box, or the filament code printed on the label — and press **Search** (Enter works too). With no barcode to type, press **Search** with the field empty to find the color by its filament code or fill in the spool by hand (step 6). The code is looked up in your Catalog's colors first, then in the [Open Filament Database](Open-Filament-Database.md) if you added it. Nothing about the code leaves your server.
   The buttons read the code for you. The highlighted one is **Scan with camera**, or **Take a photo** where the live camera can't run:
   - **Scan with camera** opens the back camera with a frame: **Hold the barcode inside the frame**. A code read twice in a row is added, with a short vibration on phones that have it. One box adds one spool: the same code is ignored while it stays in view, and shown again once it has been out of view for a moment, it asks **Add one more spool?** as a typed code does. **Stop** closes the camera; it also stops when you leave the page or switch away. The button shows only on a secure address (HTTPS, or `localhost` on the server's own computer); on a plain LAN address such as `http://192.168.1.20:4300` the page says **The live camera needs a secure address (HTTPS). Here you can use a photo instead.** ([Public access](Public-Access.md) sets up an HTTPS address). If the browser blocks the camera, the page says **The camera couldn't start. Allow the camera for this site, or use a photo.**
   - **Take a photo** opens a phone's own camera app for one picture, and **Upload a photo** picks a picture you already have. On a computer both pick a picture. They work on every address. The photo is searched for a barcode or QR code. When none is found, the photo shows with **Drag a box around the barcode**: drag a box around it and press **Decode**. Still nothing: **No code found in the photo. Try again closer, or type the code.**

   It reads EAN-13, EAN-8, UPC-A, UPC-E, Code 128 and QR codes. The barcode reader is part of the app and runs in your browser, so scanning works on a server with no internet too.
3. One hit makes one line: the color's tile, its brand, name and color name, a **Quantity** field (1–50), its **Weight**, which starts at `1,000 g` whatever the box says (when the box's weight differs, the line says **The box says …**), and its **Price** and **Purchased** fields, which start on the defaults above. A price or date changed on a line is that line's own: the saved spool keeps it, and a changed default no longer touches it.
4. The same code again asks **This code is already in the list. Add one more spool?** — confirming adds one to that line's quantity.
5. Several colors have the code: the **Which one is it?** dialog lists each color — its tile, brand, name, color name, and its weight and **Refill** when known; picking one adds the line as a single hit would. A wrong check digit says so under the field: **This barcode's check digit is wrong.**
6. A code found nowhere opens the **New spool** window with the code in its **Barcode** field, as printed (a barcode without its leading 0), to check against the box: **Check it against the box: if it's wrong, scan it again or type it.** A wrong one there says **This isn't a valid barcode: check the digits.** under the field and keeps the window open. The window's fields are Edit's — Material, Name, Color name, Color, the weight, the price and the date, the last two on the defaults above — and the note **Nothing has this code yet. Fill in the spool once; the next scan finds it.** **Add** puts the line in the list with the code. Without the right to manage the Catalog, the window says nobody can add the color and the spool is saved without one, its code not remembered. The scanned code goes with the line, so Save adds it to the color and the next scan of it is automatic. Above the fields, the closed **Find the color instead** fold holds the other ways, with the **Brand** (the Catalog's and the database's brands, merged by name) and then one of:
   - the **Filament code** printed on the label (like `11204`) with **Find** — several hits are listed there to pick one with **Use this color**, none says **No color of this brand has this filament code.**;
   - or **Pick the color**: the brand's **Name** and its **Color** (swatches), from the Catalog and the database, then **Use this color**.

   A color found this way fills in the window's fields and adds nothing yet: **The fields are filled in. Change what you need, then press Add.** The barcode, weight, price and date you had already typed stay. With the right to manage the Catalog, **Save to the Catalog too** (on by default) puts your changes on the color, as in **Edit**.

   **Search** with an empty field opens the same window without a code: **Barcode** is empty and the fold, named **Find the color**, is already open. The line has no code unless you type one in **Barcode** and fill in the spool yourself.

   A link at the fold's end opens Catalog → Filament colors, where the codes you taught the app are listed and can be corrected or forgotten.
7. Without the Open Filament Database, **Find the color instead** starts with **Add the Open Filament Database to find the codes of most brands.** and, with the right to manage integrations, a link **Add it in Integrations**; without that right it says **Ask an administrator to add the Open Filament Database integration.** The rest of the fold works from the Catalog alone.
8. A line's actions are icons at its corner: the pencil opens **Edit**, which corrects its brand, material, name, color, color name, initial weight, **Barcode**, **Price** and **Purchased** — a barcode typed there is added to the color on the save, and a wrong one says **This isn't a valid barcode: check the digits.** under the field and keeps the window open. A database line whose brand or material the Catalog doesn't have yet opens that pick empty, with **Leave it empty to add … to the Catalog on save.** under it. With the right to manage the Catalog it also has **Save to the Catalog too** (on by default), which puts the change on the color. The red trash icon drops the line at once, without a question.
9. Every line has a checkbox: tick the lines to act on them together. The bar over the list says how many are selected, with **Clear selection**, **Bulk edit…** and **Delete N**. **Bulk edit…** opens a window with every field of the Edit window, each on **Don't change** at first; **Set a value** shows the field's control, **Empty** clears it (Brand and Barcode take Empty; an emptied name or color name keeps what the line has). **Apply** changes the ticked lines at once — the window's title names how many — and the bar's message says how many changed; the lines stay ticked. **Delete N** asks **Delete 2 lines from the list?** with **These lines aren't saved yet. Your spools and the Catalog don't change.**, then drops them.
10. On a line whose code is a barcode or a filament code, when a filament database integration is on and the browser is online, its send icon offers **Suggest to the database**. It opens a dialog that says contributions to the [Open Filament Database](Open-Filament-Database.md) are public, shows the details to copy (the barcode, the filament code, brand, material, name, color name, color, weight, and spool or refill — only what is known) with **Copy**, and **Open the database**, which opens the database's own editor page at the right brand, filament and color in a new tab. There you sign in (with GitHub, or without an account) and submit the filament yourself; the app never sends anything to it, and never suggests on its own. Pressing **Open the database** marks the code suggested, and the line stops offering it.
11. **Save … spools** (the count is in the button) saves every line in one go, and the Filament page says how many spools were added. The list stays in the browser until you save or press **Clear list**, so a reload keeps it.

A line that came from the database credits the Open Filament Database under the list. When an account can sync spools, a note next to the title says a Bambu Cloud or Spoolman sync may offer these spools again — link them to these ones in its review ([Sources and sync](Sources-and-Sync.md)).

## Spool details

![A spool's page](../docs/images/spool.png)

Press a spool's name to open its page. The title is the spool's name and the line under it is its status. The buttons at the top right need **Write**:

| Button | What it does |
|---|---|
| **Edit** | Opens [the form](#add-or-edit-a-spool) |
| **Adjust weight** | Opens [the weight dialog](#adjust-the-weight) |
| **Archive** or **Restore**, and **Delete** | See [Archive and delete](Archive-and-Delete.md) |

### Spool details card

The card is called **Spool details**, with an **Archived** label when it is archived. Its rows are:

| Row | What it shows |
|---|---|
| **Number**, **Brand**, **Material**, **Name** | The values from the form |
| **Color name** | The color name. When the spool was made from a Catalog color and you can read the Catalog, it opens that color's page. **Not set** without one |
| **Color** | The hex code, with **Copy hex** that copies it |
| **Barcode**, **Filament code** | The codes of the spool's Catalog color: its barcodes as printed and its filament codes. **Not set** for a spool without a Catalog color, or without a code of that kind |
| **Filament preset** | The preset picked in the form, linked to its page, or **Automatic** |
| **Remaining** | The weight left of the initial weight, for example `640 g of 1000 g` |
| **Empty spool weight**, **Price paid**, **Location**, **Purchased**, **Opened** | The values from the form |
| **Loaded in** | The printer and slot the spool is in, for example `Workshop A1 · Slot 1`. It opens that printer. **Not set** when it is not loaded |
| **RFID tag** | The tag the spool learned from a print. **None learned yet** until then. **Forget tag** removes a wrong one. The next print that reads it teaches it again |
| **Source** | **Added by hand**, or each library the spool is linked to, for example `Bambu Cloud · linked 14 May 2026`, with an **Unlink** button |
| **Tags** | The spool's tags, when tags are on |

Empty values show **Not set**.

### Projects and prints

Two tables list the **Projects** and the **Prints** that took filament from this spool. They have the same columns and filters as the main lists on [Projects](Projects.md#projects-list) and [Prints](Prints.md#prints-list), with the **Archived** filter. With none, the page says **No project has used this spool yet.** and **No print has used this spool yet.**

## Adjust the weight

**Adjust weight** sets how much is left. It also lists every change so far.

1. On the spool's page, press **Adjust weight**.
2. Under **Reason**, pick **Manual weigh-in** if you weighed the spool, or **Correction** if you are fixing a mistake.
3. Type the **New remaining weight (g)**. It starts at the current weight.
4. Add a **Note** if you like.
5. Press **Save**.

The **History** list under the form has a line for each change with its date, the grams added or taken away, and the weight after it. A line is **Manual**, **Print** (a print took filament) or **Correction**, with your note. A **Correction** also comes from [Filament to review](Filament-Review.md#a-spool-with-too-little-filament) when you correct a spool's weight there; its note is the print's name. A new spool says **No changes yet.** If it fails, the dialog says **Couldn't adjust the weight.**

## Common tasks

### Add a spool

1. Open **Filament**.
2. Press **Add spool**.
3. Pick a **Filament** color from the Catalog: it fills the Brand, Material, Name, Color name and Color fields. Or pick the **Material**, the **Name** and the **Color name** from the Catalog lists, and the **Color** by hand.
4. Fill in the weights and the price if you want costs and a low warning.
5. Press **Save spool**.

### Use up a spool

1. Load the spool in a printer's slot. See [Printers](Printers.md#loaded-spools).
2. Print. Each print lowers the **Remaining** weight.
3. When it is empty, set the **Status** to **Empty** with **Edit**. You can archive it as well.

### Fix a wrong weight

1. Weigh the spool and take away the **Empty spool weight (g)** if you set one.
2. Open the spool and press **Adjust weight**.
3. Pick **Manual weigh-in**, type the weight, and press **Save**.

### Unlink a spool from a source

Unlink a spool when it should stop following a library such as Bambu Cloud or Spoolman.

1. Open the spool. Find **Source**.
2. Press **Unlink** next to the library. The dialog asks **Unlink this spool from …?**
3. Read what it says and press **Unlink**.

The spool stays, with its weight and history, and stays linked to its other libraries. The library's own spool is not linked to it again and is not imported as a new spool. Its next import shows it as skipped, and you can link or import it there. No print of this spool is written to that library any more.

## Related settings

- The default low weight warning is in [Filament settings](Filament-Settings.md#general).
- The gear on **Alerts** has the low spool alert and who gets it.
- Brands, materials and presets are in the **Catalog**.
- [Quotes settings](Quotes-Settings.md) has the cost figures that use a spool's price.

## Limits and tips

- Nothing is taken from a spool until it has an initial weight.
- An archived spool leaves the printer slot it was in.
- A spool with prints can't be deleted. Archive it instead. See [Archive and delete](Archive-and-Delete.md).
- Keep one number per spool. Write it on the reel, and you find it in the list at once.
- A grey price in the list is only an estimate. Fill in **Price paid** to make it exact.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Couldn't load filament. Is the server running?** | Check that the app is running and reload |
| The list is empty but you have spools | The **Status** filter hides **Empty** spools. Clear it. Archived spools need the **Archived** filter |
| No **Add spool** button | Adding needs **Filament** with **Write** |
| No **Add filament name** / **Add color** button | It needs **Catalog** with **Manage** |
| **Add color** is greyed out | Pick a Name from the Catalog first |
| A print is not taken from a spool | The spool is not loaded in the printer's slot. See [Printers](Printers.md#loaded-spools) |
| **Another spool already has this number. It may be archived.** | Use another number, or leave the field empty |
| **Couldn't save the spool.** | Check the required fields and try again. If it keeps failing, see [Troubleshooting](Troubleshooting.md) |
| **This doesn't exist, or you can't open it.** | The spool was deleted. Go back to the list |

## Related pages

- [Filament settings](Filament-Settings.md)
- [Printers](Printers.md)
- [Sources and sync](Sources-and-Sync.md)
- [Archive and delete](Archive-and-Delete.md)
