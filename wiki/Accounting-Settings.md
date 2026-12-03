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

### Quote document

What the [quote document](Quotes.md#the-quote-document), the PDF you hand to a client, says.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Validity (days)** | How long a quote holds, from `1` to `3650` days. A new quote's **Valid until** starts at today plus these days. Starts at `30` | Yes | `15` |
| **Footer text** | A line at the foot of every page of the document, up to 500 characters. Starts as `This document is not an invoice.` It can be empty | No | `Thank you.` |
| **Generic client name** | Who the document is for when the quote has no client. Starts as `Final consumer` | Yes | `Walk-in` |

A change here shows on the next document you make. Documents made before keep what they said; **Generate again** on the quote makes a new one. A quote's own **Valid until** doesn't move when you change the days.

Every change on the page waits for **Save** at the bottom, see [Save your changes](Settings-General.md#save-your-changes).

## Common tasks

### Add a tax

1. Open **Settings**, then **Accounting**.
2. Press **Add tax**.
3. Type a **Name** and a **Percent**, then press **Save** in the dialog.
4. Press **Save** at the bottom of the page.
5. Turn **Use taxes** on, if it is off, and save.

### Hide quotes, orders and clients

1. Open **Settings**.
2. In **General**, turn **Accounting** off and press **Save**.

## Related settings

- The currency, energy price and pricing defaults are in [Quotes settings](Quotes-Settings.md).
- Order statuses are in [Orders settings](Orders-Settings.md).
- The company name, address and logo on the quote document are in [Company branding](Settings-General.md#company-branding).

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
