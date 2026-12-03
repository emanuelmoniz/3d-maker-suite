# Accounting settings

The taxes you charge, and what your quote document says.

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

Quotes don't charge these taxes yet. Set them up here so they are ready to pick.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Use taxes** | Whether you charge taxes. Off keeps the list | No | On |
| **Name** | What the tax is called, up to 60 characters | Yes | `VAT` |
| **Percent** | From `0` to `100`, with up to three decimals | Yes | `23` |

**Add tax** adds one. The pencil changes it, and the bin removes it after you confirm. You can keep up to 50. The list changes on the page, and is stored with the page's **Save**.

### Quote document

These are kept for the quote document, which the app doesn't make yet.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Validity (days)** | How long a quote holds, from `1` to `3650` days. Starts at `30` | Yes | `15` |
| **Footer text** | A line at the foot of the document, up to 500 characters. Starts as `This document is not an invoice.` It can be empty | No | `Thank you.` |
| **Generic client name** | Who a quote with no client is for. Starts as `Final consumer` | Yes | `Walk-in` |

Every change on the page waits for **Save** at the bottom, see [Save your changes](Settings-General.md#save-your-changes).

## Common tasks

### Add a tax

1. Open **Settings**, then **Accounting**.
2. Press **Add tax**.
3. Type a **Name** and a **Percent**, then press **Save** in the dialog.
4. Press **Save** at the bottom of the page.

### Hide quotes, orders and clients

1. Open **Settings**.
2. In **General**, turn **Accounting** off and press **Save**.

## Related settings

- The currency, energy price and pricing defaults are in [Quotes settings](Quotes-Settings.md).
- Order statuses are in [Orders settings](Orders-Settings.md).

## Limits and tips

- Turning Accounting off hides pages and never deletes data. Backups and exports still hold it.

## Problems and fixes

| What you see | What to do |
|---|---|
| There is no **Accounting** tab | The switch is off, or your role has no **Manage** on **Quotes, orders and clients** |
| **Couldn't save your changes.** | Check the connection to the server, then try again |
| A percent is refused | It must be between `0` and `100` |

## Related pages

- [Settings](Settings-General.md)
- [Quotes](Quotes.md)
- [Orders](Orders.md)
- [Clients](Clients.md)
