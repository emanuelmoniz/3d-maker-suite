# Filament review

The waiting room for imported filament: slots of prints that no one has matched to a spool yet. You pick the spool, or choose not to track the slot.

![The filament review table](../docs/images/wiki-print-review.png)

When a printer or an account sends a print, the app tries to find the spool each filament slot came from. If it is sure, the weight is taken from that spool. If it isn't, the slot waits here, and **nothing is taken from any spool until you decide.**

## Who can use it

| You can | You need |
|---|---|
| Open the page and see the table | **Prints** with **Read** |
| Assign a spool, accept a suggestion, add a spool, or choose **Don't track** | **Prints** with **Write** |

Without **Write**, the table shows only **Print**, **Started**, **Filament** and **Used**: no tick boxes, no spool picker and no buttons.

## Before you start

- Have the spools you own in [Filament](Filament.md). The table offers only spools that are not archived and not empty. A spool you kept in use at 0 g is offered too.
- Decide how much should wait here with the review level. See [Review level](#review-level).

## Where it opens from

- On **Prints**, the line **N filament slots from imported prints need a spool.** has a **Review** link.
- Filament to review is also an alert, **1 print has filament waiting for a spool**, see the alerts settings, opened with the gear on **Alerts**.

The page is called **Filament to review**. **Back to prints** returns to the list.

## Review table

Each row is one filament slot of one print, drawn as a card: its fields under their labels when the list is narrow, one line when they all fit. With nothing waiting, the page says **Nothing to review** and **Every imported print is matched to a spool.**

### Columns

| Column | What it shows |
|---|---|
| **Print** | The print's number and name. It opens the print |
| **Started** | When the print began |
| **Filament** | The colour and material the printer reported, such as `PLA #C12E1F`, with a colour dot. If the spool ran out during the print, it is what the slot held before it ran empty. **Unknown filament** if it reported none |
| **Used** | The grams. A `~` and an input mean the grams are an estimate: a total scaled by how far the print got. For a print with an [unknown outcome](Prints.md#a-print-with-an-unknown-outcome) they are the file's whole total. Type the real grams there if you know them. An empty input that says **Unknown** means no source gave the grams: not the printer, its job file, the project plate or the print's other source. Type them before you assign the slot |
| **Spool** | A list of spools to pick from, each with its color. The field fills the card, and the picked spool's whole name shows under it |
| **Actions** | **Accept** or **Assign**, **Add new spool** and **Don't track**, on their own line at the bottom of the card |

You can search, sort and filter in the bar above the table; **Print**, **Started**, **Filament** and **Used** can be filtered. A filter that shows no rows leaves the table in place, with **Clear filters** in the bar.

### The spool list

The list holds the spools that were opened on or before the print's day. Spools that match the reported material come first, and those that match the colour too come before them. If the app has a suggestion, it is already picked, and it stays on the list even if the print's day would hide it.

### Buttons on a card

| Button | What it does |
|---|---|
| **Accept** | Shown when the picked spool is the app's suggestion. It takes the grams from that spool. If the spool has less than the slot used, a dialog opens first, see [A spool with too little filament](#a-spool-with-too-little-filament) |
| **Assign** | Shown when you picked another spool. It takes the grams from that one. It is off until a spool is picked. If the spool has less than the slot used, a dialog opens first, see [A spool with too little filament](#a-spool-with-too-little-filament) |
| **Add new spool** | Opens the new spool form with the colour and material filled in. The new spool is picked for the row, and you press **Assign** |
| **Don't track** | Skips this slot. The grams stay on the print, but no spool is deducted. You can still pick a spool on [the print's form](Prints.md#filament-used) |

If it fails, the page says **Couldn't assign that spool. Check that it has enough filament left.**

### A spool with too little filament

Pressing **Assign** or **Accept** on a spool that holds less than the slot used opens the dialog **Not enough filament on the spool**, with two choices:

- **Other spools finished the print** - pick each **Next spool** in the order you used them; **Another spool** adds one more row, and **Add new spool** creates one. Every spool but the last gives all it has and is marked **Empty**, and the last takes the rest. The print gets one filament line per spool.
- **The spool had more than recorded: correct its weight** - the weight is raised to what the print used, then taken; it is written as **Correction** and **Print** in the spool's history. Weights never go below 0 g.

Then **Is … empty now?**: **Yes, mark it empty** marks the last spool **Empty**; **No, keep it in use** keeps it **In use** at 0 g, so you can pick it again on the next print. The same dialog opens for that next print if the spool is short again. It also applies when the last of several spools is short.

## Bulk actions

Tick rows, or the box in the header, and a bar shows the count with three buttons. The ticks apply to the rows the filter shows.

| Button | What it does |
|---|---|
| **Accept suggestions** | Accepts each row's own suggestion at once |
| **Assign a spool…** | Opens **Assign a spool to N slots**. Pick one **Spool** for all of them and press **Assign**. Slots the spool doesn't fit are left as they are and listed afterwards |
| **Don't track** | Asks **Don't track N slots?** and says **The grams stay on the prints, but no spool is deducted. You can still pick a spool on each print's edit form.** Confirm with **Don't track** |

After **Assign** or **Accept suggestions**, if some rows were blocked, the page says **Assigned X of Y** and lists each blocked row with the reason. Those rows stay ticked, so you can try another spool. A row with **Unknown** grams is always blocked here (**Type the grams used first**): type its grams and assign it on its own row. A slot blocked because its spool is short: press **Assign** on its own row to split it or correct the weight.

## Review level

The review level decides which slots wait here:

| Level | What waits here |
|---|---|
| **Never** | Only slots with unknown grams, and every slot of a print with an [unknown outcome](Prints.md#a-print-with-an-unknown-outcome). A slot with no sure spool is not tracked |
| **When unsure** | A slot with no sure spool, a guess among several spools, or estimated grams. This is the default |
| **Always** | Every slot, even a sure one |

It is set for all prints in [Prints settings](Prints-Settings.md#review-of-automatic-prints). A source or a printer can set its own, and the most specific one wins: printer, then source, then global. **Use the default** follows the next level up.

## Common tasks

### Review the waiting slots

1. Open **Prints** and press **Review**.
2. For each row, check the **Spool**. A suggested one is already picked.
3. Press **Accept** or **Assign**.

### Accept all suggestions

1. Tick the header box, so all rows are ticked.
2. Press **Accept suggestions**.
3. Check any rows listed as blocked.

### Add a spool you don't have yet

1. On the row, press **Add new spool**.
2. Fill in the form and save it.
3. Press **Assign** on the row.

### Finish a print on another spool

1. Press **Assign** on the row; the dialog **Not enough filament on the spool** opens.
2. Keep **Other spools finished the print**, and pick each **Next spool** in the order you used them (**Another spool** adds one).
3. Press **Assign** in the dialog. Every spool but the last is **Empty**, and the last takes the rest.

### Correct a spool's weight

1. Press **Assign** on the row; the dialog **Not enough filament on the spool** opens.
2. Choose **The spool had more than recorded: correct its weight**, then answer **Is … empty now?**
3. Press **Assign**. The spool's weight is corrected up to what the print used, then the grams are taken.

### Fix estimated grams

1. Type the real grams into the input beside the `~`.
2. Press **Accept** or **Assign**. The spool is charged the grams you typed.

### Fill in unknown grams

A Bambu LAN print whose job file couldn't be read gets its grams from the [Bambu Cloud](Bambu-Cloud.md#print-history-and-spools) print at the next sync, if you have that source. Then the row is matched again by itself. Otherwise:

1. Type the grams into the **Unknown** input. The slicer's estimate or a weighing of the spool before and after will do.
2. Pick the spool and press **Accept** or **Assign**. Until you do, costs and stats leave the slot out and say how many slots have no grams.

## Related settings

- The review level is in [Prints settings](Prints-Settings.md#review-of-automatic-prints), on a source's **Edit** in the **Sources** tab, and on a printer's form.
- The gear on **Alerts** decides who gets the alert for filament to review.

## Limits and tips

- Nothing is charged until you decide. Weights in [Filament](Filament.md) stay as they were until then.
- A line you chose **Don't track** for does not come back to this page. The print says **Not tracked** on its page, and you can still pick a spool for it on [the print's form](Prints.md#filament-used).
- A spool learns its tag the first time a slot with that tag is charged to it, or when you load a spool that fits the slot's reading and has no other tag into it. Picking the right spool here fixes a wrong one.
- To stop waiting for every print, set the review level to **Never** or switch **Track usage** off on a source. A slot with unknown grams, or of a print with an unknown outcome, still waits, so no spool is charged 0 g, or for a print that may have failed, by mistake.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Couldn't update the review list. Is the server running?** | Check that the app is running and reload |
| **Couldn't assign that spool. Check that it has enough filament left.** | Pick a spool with more filament, lower the grams, or press **Assign** on the row and split the print or correct the weight |
| The spool you want is not on the list | It is empty, archived, or was opened after the print's day |
| No buttons, only the table | You need **Prints** with **Write** |

## Related pages

- [Prints](Prints.md)
- [Prints settings](Prints-Settings.md)
- [Filament](Filament.md)
- [Printers](Printers.md)
