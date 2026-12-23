# Catalog

The lists the rest of the app picks from: printer brands and models, filament brands, materials, names and colors, and the slicer presets that belong to them.

![The Catalog, Printers view](../docs/images/wiki-catalog-printers.png)

You open the **Catalog** from the sidebar. It has two views, **Printers** and **Filament**. Each view is one long page with a few tables. Brands, models and materials are yours to add by hand, or a slicer can bring them. Filament names and colors are yours to add by hand, or a file or a source can bring them, see [Import and export](Import-and-Export.md). Presets only come from a slicer. See [Presets](Presets.md).

## Who can use it

| You can | You need |
|---|---|
| See the Catalog and open a preset | **Catalog** with **Read** |
| Add, edit, archive, restore or delete a brand, model, material, filament name or filament color, and archive or delete a preset | **Catalog** with **Manage** |
| Add or remove a color's codes, by hand or from a scan | **Filament** with **Write** |
| Change the Catalog settings | **Catalog** with **Manage**, or the **Run syncs** or **Review imports** right on a source that feeds the catalog |

Without **Read** on **Catalog**, its address says **You can't open this**, with a link to the dashboard. Works the same with or without a hub.

## Before you start

- You can use the app with an empty catalog. A printer needs a model, and a spool needs a material, so add those first or bring them in from a slicer.
- To fill the catalog from a slicer, see [Catalog settings](Catalog-Settings.md#sources).

## What you see on both views

The page header has two buttons:

- **Sync all** runs every catalog table now, in each source that is set to **Auto**. It only shows when a source can sync. See [Sources and sync](Sources-and-Sync.md).
- The gear opens [Catalog settings](Catalog-Settings.md).

Under the tabs, a line says where rows come from. A row of small buttons under it jumps to each table of the view, in page order.

Every table has the same kind of controls. Above every list, **Filters & Order** opens the search, the filters and the order; it starts closed and counts the filters that are on, as **Filters & Order (2)**. The order it shows is the list's own at first, by name on most lists. Each row is a card: on one line under the column headers when the list has room, else, on a narrow screen, over several lines with the row's name on top and each other value under its label. A row you can tick has its box at the left of the card, and the values line up under the name. The **Archived** filter finds archived rows: **Archived** for only those, **All** for both. You can tick rows to archive, restore or delete many at once. How this works, and what blocks a delete, is on [Archive and delete](Archive-and-Delete.md).

![The Prints list on a phone, its cards over several lines](../docs/images/wiki-list-phone.png)

Each table has its own **Sync** button too. It runs only that table.

### The Source column

Every row says where it came from.

| You see | It means |
|---|---|
| **By hand** | You added it |
| **By hand (older)** | A preset made by hand in an older version of the app. It has no file to read |
| **Bambu Studio (system)** or **OrcaSlicer (system)** | The slicer ships it |
| **Bambu Studio (user)** or **OrcaSlicer (user)** | Someone made it in the slicer |
| An account name, such as **Bambu Cloud** | The account brought it in |

A row a source brought is found again by its **name** on the next import. That is why its name can't change in the form. See [Forms](#forms).

## Printers view

Open **Catalog** and choose **Printers**. It has four tables.

### Brands

The printer brands. **Add brand** opens [the brand form](#printer-brand-form).

| Column | What it shows |
|---|---|
| **Name** | The brand. For roles that can manage, it opens the edit form |
| **Website** | The address of the brand's website. It opens in a new tab |
| **Slicer** | The slicers whose presets use this brand |
| **Source** | Where the row came from |
| The last column | **Archive** or **Restore**, and the selection checkbox |

### Printer models

The models of each brand. **Add model** opens [the model form](#printer-model-form).

| Column | What it shows |
|---|---|
| **Model** | The model. It opens the edit form |
| **Brand** | The model's brand |
| **Typical power** | The power in watts that new printers of this model start with |
| **Slicer** | The slicers whose presets use this model |
| **Source** | Where the row came from |
| The last column | **Archive** or **Restore**, and the selection checkbox |

### Printer presets and Process presets

These two tables list what the slicer brought. They have no add button. The (i) icon next to each title says **From your slicer's files. Archive one to hide it from the pickers.** The columns are explained on [Presets](Presets.md#printer-presets).

At the end of the page, **How presets arrive** says where presets come from and links to [Integrations](Catalog-Settings.md#sources) and to the zip upload.

## Filament view

![The Catalog, Filament view](../docs/images/wiki-catalog-filament.png)

Choose **Filament**. It has five tables.

### Filament brands

Works like the printer brands. **Add brand** opens [the filament brand form](#filament-brand-form). The columns are **Name**, **Website**, **Slicer** and **Source**.

### Filament materials

**Add material** opens [the material form](#filament-material-form).

| Column | What it shows |
|---|---|
| **Name** | The material, for example `PLA`. It opens the edit form |
| **Nozzle (°C) / Bed (°C)** | The default temperatures, shown as `220 / 60 °C`. A dash means not set |
| **Default price per kg** | What a spool of this material costs when it has no price paid. It uses your currency |
| **Slicer** | The slicers whose presets use this material |
| **Source** | Where the row came from |
| The last column | **Archive** or **Restore**, and the selection checkbox |

### Filament names

A product line of a brand and a material, for example `PLA Matte`. The (i) icon next to the title says **A product line of a brand, like PLA Matte. Its colors are in Filament colors.** **Add filament name** opens the name's form: the **Brand** (optional), the **Material** and the **Name**. A name can also be added from the [spool form](Filament.md#add-or-edit-a-spool) (**Add filament name** beside its **Name** field), for the brand and material the form has; it can also come from a file or a source, see [Import and export](Import-and-Export.md); a file adds the brand and material it names.

| Column | What it shows |
|---|---|
| **Name** | The name, for example `PLA Matte`. It opens the edit form |
| **Brand** | The name's brand, when it has one |
| **Material** | The name's material |
| **Colors** | How many colors hang under the name |
| **Source** | Where the row came from |
| The last column | **Archive** or **Restore**, and the selection checkbox |

### Filament colors

One color of a filament name, for example `Plum`: what a spool is made from, and what a scan finds. **Add color** opens the color's form: the **Filament name** it belongs to (you can add one from the list), the **Color name** and the **Color** swatch. A color can also be added from the [spool form](Filament.md#add-or-edit-a-spool) (**Add color** beside its **Color name** field), under the name the form has. On a wide screen the three fields sit side by side, one under the other on a narrow one; the **Save** bar sits at the end of the page, under the color's Codes card. A color a filament database synced has **View this color in Open Filament Database** below the form, which opens the color's page there. A color can also come from a file or a source, see [Import and export](Import-and-Export.md); a file brings its barcodes and filament codes, and never removes one you added by hand.

| Column | What it shows |
|---|---|
| **Color** | The color's swatch and its name, for example `Plum`. It opens the edit form |
| **Name** | The filament name it belongs to |
| **Brand** | The name's brand |
| **Codes** | How many codes the color has |
| **Source** | Where the row came from |
| The last column | **Archive** or **Restore**, and the selection checkbox |

Search, filter and sort in **Filters & Order** above the list: the search finds a color by its name; **Color**, **Name** and **Brand** sort and **Name**, **Brand** and **Source** filter.

On a color's page, the **Codes** card lists the codes you entered: the barcode on the box (**Barcode**), the code printed on the label (**Filament code**), or anything else (**Other**). A code can carry the weight it came with, and say whether it is a **Refill**. **Add code** adds one below the list; the pencil icon on a row edits the code's weight and **Refill** (not the code itself: delete it and add it again), and the trash icon removes it. A barcode or filament code the database copy doesn't have and hasn't been suggested yet also offers **Suggest to the database** (the same dialog as on [Scan codes](Filament.md#scan-codes-to-add-spools)); pressing its **Open the database** marks the code suggested, and the code then reads **Suggested on** its date. After an edit the code offers **Suggest to the database** again, and when the database copy has the code with another weight or refill the dialog says **The database has this code with another weight or refill. Suggest your correction.** A scan finds the color by its codes. Codes can also come from the [spool form](Filament.md#add-or-edit-a-spool): saving a spool offers the codes it was given that the color doesn't have yet (**Add the codes to the Catalog?**).

### Filament presets

The slicer's filament presets. They have no add button. The columns are explained on [Presets](Presets.md#filament-presets).

## Forms

A form opens from an **Add** button, or from a row's name. The back arrow goes back to the table the row is in. **Save** keeps your changes and **Cancel** goes back. Rows that exist already also have **Archive** and **Delete** in the header.

If you save a name that is used already, the form says **An entry with this name already exists. It may be archived.** Look for it with the **Archived** filter.

### Printer brand form

![The printer brand form](../docs/images/wiki-printer-brand-new.png)

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | The brand's name. Locked when a slicer brought the brand | Yes | `Bambu Lab` |
| **Website** | The brand's address, starting with `https://` | No | `https://bambulab.com` |
| **Logo** | A PNG, JPEG or WebP picture. **Remove image** takes it away when you press **Save** | No | |

### Printer model form

![The printer model form](../docs/images/wiki-printer-model-new.png)

| Field | What it means | Required | Example |
|---|---|---|---|
| **Brand** | The model's brand. You can add a brand from the list. With no brands, it says **Add a brand first.** Locked when a slicer brought the model | Yes | `Bambu Lab` |
| **Model** | The model's name. Locked when a slicer brought it | Yes | `A1` |
| **Typical power (W)** | Pre-filled on new printers of this model | No | `95` |
| **Image** | A PNG, JPEG or WebP picture of the model | No | |

### Filament brand form

![The filament brand form](../docs/images/wiki-filament-brand-new.png)

The same fields as the printer brand form: **Name**, **Website** and **Logo**.

### Filament material form

![The filament material form](../docs/images/wiki-filament-material-new.png)

**Nozzle (°C)**, **Bed (°C)** and **Density (g/cm³)** sit under **Defaults for new presets**, whose (i) icon says **Optional defaults, applied when you pick this material on a new preset.**

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | The material's name. Locked when a slicer brought it | Yes | `PLA` |
| **Nozzle (°C)** | The default nozzle temperature | No | `220` |
| **Bed (°C)** | The default bed temperature | No | `60` |
| **Density (g/cm³)** | The default density | No | `1.24` |
| **Default price per kg** (in your currency) | What a spool of this material costs when it has no price paid | No | `22.00` |

## Common tasks

### Add a printer model by hand

1. Open **Catalog** and choose **Printers**.
2. Under **Printer models**, press **Add model**.
3. Pick the **Brand**, or add one from the list, and type the **Model**.
4. Press **Save**.

### Bring brands and models from a slicer

1. Connect the slicer, or upload its config folder as a zip. See [Catalog settings](Catalog-Settings.md#sources).
2. Press **Sync all**, or let **Auto** do it.

### Hide something you don't use

1. Find the row and press **Archive**.
2. It no longer shows in the pickers. The **Archived** filter finds it again, and **Restore** brings it back.

## Related settings

- [Catalog settings](Catalog-Settings.md) has the sources, the consumers and the preset library.
- [Quotes settings](Quotes-Settings.md) has the figures that use a material's price and a model's power.

## Limits and tips

- A row a slicer brought has a locked name. To rename it, rename it in the slicer. Archive it if you don't want it.
- An archived brand, model or material stays on the things that use it. It just isn't offered for new ones.
- Deleting a filament color takes its codes with it. A spool made from it keeps its brand, material, name and color; it only loses the link to the color.
- A delete is blocked while something uses the row. Archive it instead. See [Archive and delete](Archive-and-Delete.md).

## Problems and fixes

| What you see | What to do |
|---|---|
| The Catalog says **You can't open this** | Your role has no **Read** on **Catalog** |
| The add buttons don't show | Your role has no **Manage** on **Catalog** |
| **Sync all** doesn't show | No source has a catalog table on **Auto**, or your role can't run syncs |
| A name can't be changed | A slicer brought the row. Its name is locked |
| **An entry with this name already exists** | Look for it with the **Archived** filter, then restore it |
| A table is empty | Add rows by hand, or connect a slicer. See [Catalog settings](Catalog-Settings.md#sources) |

## Related pages

- [Presets](Presets.md)
- [Catalog settings](Catalog-Settings.md)
- [Printers](Printers.md)
- [Filament](Filament.md)
- [Sources and sync](Sources-and-Sync.md)
- [Archive and delete](Archive-and-Delete.md)
