# Tags

Tags are your own labels for items: a name, a color, and the kinds of items it can be used on. A tag shows as a pill on the item's page and in the lists, and the lists can filter by it.

## What tags are for

Group what you print your own way: a gift, a customer, a season, a filament you like. Tags live on the item they are added to, and a tag can be used on several kinds of items at once. The kinds of items are projects, prints, spools, printers, accessories, quotes, orders and users.

Turning tags off in [Settings](Settings-General.md#general) hides every tag, pill, column and filter, and keeps them; turning it back on restores them.

## Add a tag to an item

On the item's form, the **Tags** field shows only the item's own tags as pills; the **x** on a pill takes the tag off that item only — deleting it for good is in [Settings](Settings-General.md). Below, one searchable field: type to find a tag you can use on that kind of item and press **Add**, type a name nobody uses and press **Create** to make the tag for that kind of item only, or type the name of a tag not allowed here and the field offers **Use "name" here too**, which **Add** takes up. A created tag exists at once, and is on the item after the form is saved. Adding a tag to an item needs the right to edit that item, not **Manage tags**.

User tags are private: only people with the **Users and roles** right see a user's tags or their names, and a tag made on a user's page is not offered on other kinds of items. Tags on a user give that person no rights. See [Users](Users.md).

## Manage tags

![The Tags tab of Settings: every tag as a pill in its color, where it can be used and how many items use it](../docs/images/wiki-tags.png)

The **Tags** tab of [Settings](Settings-General.md) lists every tag, how much it is used, and deletes it for good.

| Column | What it shows |
|---|---|
| **Tag** | The tag's pill: its name in its color. Search by name |
| **Used in** | The kinds of items the tag can be used on, or **Everywhere** when it can be used on all of them. Filter by the eight kinds |
| **Items** | How many items use the tag, counted over every kind. Filter by the number, `0..0` for the unused ones |

**Add tag** opens the dialog with **Name**, **Color** and **Where it can be used** (the eight kinds as checkboxes). Save waits until at least one kind is ticked. Renaming and recoloring change the tag everywhere it is used.

Unticking a kind the tag is used on warns what saving takes off ("Saving also takes this tag off 2 prints."), and saving takes the tag off those items; the items keep their other tags.

Deleting asks first and says how many items use the tag: "Used by 12 projects and 3 prints. The tag is removed from all of them.", or "No item uses it.". The tag is removed from all of them and deleted for good. Tick rows to delete several at a time; the ones that couldn't be deleted stay ticked, and the list names them.

A saved [quote](Quotes.md) whose project loses a tag, or has one renamed or recolored, shows as [outdated](Quotes.md#a-saved-quotes-page).

### Who can use it

The tab needs **Manage tags** and the [Tags](Settings-General.md#general) switch on. Only the Admin role has **Manage tags** at first; see [Roles](Roles.md#hub-server-and-users). With the switch off, or without the right, the tab isn't there and its address lands on General.