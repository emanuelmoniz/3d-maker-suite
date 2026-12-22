# Clients

The people and companies you print for: the list of clients, the client form, and a client's page with their quotes and orders.

![The clients list](../docs/images/clients.png)

A client holds contact details and, if you give them one, a default discount. You pick one on a [quote](Quotes.md) or an [order](Orders.md), and their page gathers everything you made for them.

Clients are part of the Accounting module. An admin can hide it with the [Accounting switch](Settings-General.md#accounting); the data is kept.

## Who can use it

The right is **Quotes, orders and clients**.

| You can | You need |
|---|---|
| See the list and open a client | **Read** |
| Add a client, change one, archive, restore or delete one | **Write** |

Clients have no settings page. Works the same with or without a hub.

## Before you start

Nothing. You can also add a client without leaving a quote or an order: press **New client** next to the **Client** field.

## Clients list

Open **Clients**. With none saved, the page says **No clients yet** and **Add the people and companies you print for.**, with an **Add client** button. With **Write** the button also sits at the top right.

The table is called **Clients**:

| Column | What it shows |
|---|---|
| **Name** | The client, as a link to their page. Sorts and filters by name |
| **Mobile** | The phone number. Sorts and filters |
| **VAT** | The VAT or tax number. Sorts and filters |
| **Email** | The email address. Sorts and filters |

Search, filter and sort in **Filters & Order** above the list. The **Archived** filter, archive, restore and delete work as on every list; see [Archive and delete](Archive-and-Delete.md). A client can't be deleted while quotes or orders use them. Archive them instead.

**Couldn't load clients. Is the server running?** means the list didn't load. Check the app is running and reload.

## Add or edit a client

![A new client](../docs/images/wiki-client-new.png)

**Add client** opens the form, called **Add client**. **Edit** on a client's page opens **Edit client**. The same form opens in a window when you press **New client** in a quote or an order, and the new client is picked for you.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | The person or company | Yes | `Ana Pereira` |
| **Mobile** | The phone number | Yes | `+351 912 345 678` |
| **VAT** | The VAT or tax number | No | `PT123456789` |
| **Email** | The email address. It must look like one | No | `ana@example.com` |
| **Address line 1** | Street and number | No | `Rua das Flores 1` |
| **Address line 2** | The rest of the address | No | `2nd floor` |
| **Postal code** | The postal or ZIP code | No | `4000-000` |
| **City** | The city or town | No | `Porto` |
| **Country** | The country | No | `Portugal` |
| **Notes** | Anything you want to remember | No | `Prefers pickup` |

### Default discount

Under **Default discount**, **Filled in when you pick this client on a quote.** Give it to a client who always gets a lower price.

| Part | What the discount comes off on a quote |
|---|---|
| **Discount on production** | The production cost, the failure margin and the markup, and the quote's [added lines](Quotes.md#quote-lines) of kind **Production** |
| **Discount on labor** | The labor hours times the labor rate, and the added lines of kind **Labor** |

Each part has its own switch, and both start off. The value takes a comma or a period. With a part on:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Discount type** | **Percentage** or **Amount** of money. Changing it keeps the number you typed | Yes | **Percentage** |
| **Percentage (%)** | From `0` to `100`. Shown with **Percentage** | Yes | `10` |
| **Amount** | Money in your currency, taken once from each quote. Shown with **Amount** | Yes | `5.00` |

Picking the client on a quote copies these into its [discount](Quotes.md#a-clients-default-discount). Changing them later doesn't change saved quotes.

- **Save** saves the client and opens their page. In the window, it picks the client and closes it. **Cancel** goes back.
- **Mobile**, **VAT** and **Email** must each be unique. A second client with the same value gives **Another client has this mobile. It may be archived.** (or **VAT**, or **email**). An archived client counts too: restore that one, or change the value.
- **Couldn't save the client.** means the server refused it. Try again.

## Client details

![A client](../docs/images/client.png)

Open a client from the list. The title is their name, with an **Archived** badge when archived. The header has **Edit**, and **Archive** and **Delete**, with **Write**.

The **Details** card shows **Mobile**, **VAT**, **Email**, **Address** (the two lines, postal code and city, and country), **Discount on production**, **Discount on labor** and **Notes**. A missing value, or a discount switched off, shows `-`.

Under it are two tables:

- **Saved quotes:** their quotes, as on [Quotes](Quotes.md#quotes-list), with the same filter and sorting.
- **Orders:** their orders, as on [Orders](Orders.md#orders-list), without the **Client** column.

A table only shows when the client has any. **This doesn't exist, or you can't open it.** means the client was deleted. Go back to **Clients**.

## Common tasks

### Add a client

1. Open **Clients**, then **Add client**.
2. Fill in **Name** and **Mobile**, and anything else you know.
3. Press **Save**.

### Give a client a standing discount

1. Open the client and press **Edit**.
2. Under **Default discount**, switch on **Discount on production**, **Discount on labor** or both, and type the percentage or the amount.
3. Press **Save**. The next quote you pick them on starts with it.

### Add a client while you make a quote or an order

1. Press **New client** next to **Client**.
2. Fill in the window and press **Save**. The client is picked.

### See everything for one client

1. Open **Clients**, then the client's name.
2. Read **Saved quotes** and **Orders**.

### Stop showing a client

1. Open the client and press **Archive**.
2. The **Archived** filter on the list brings them back, and **Restore** returns them.

## Limits and tips

- Only **Name** and **Mobile** are required. Fill in **VAT** and **Address** if you send invoices.
- The pickers in the forms list the first 100 clients.
- An archived client stays on their old quotes and orders.
- Changing a client's details changes them everywhere the client is used.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Another client has this mobile. It may be archived.** | Use another number, or find the other client with the **Archived** filter and restore them |
| **Another client has this VAT. It may be archived.** | The same, for the VAT |
| **Another client has this email. It may be archived.** | The same, for the email |
| **Couldn't save the client.** | Try again. The server log has the reason |
| A client can't be deleted | Quotes or orders use them. Archive instead. See [Archive and delete](Archive-and-Delete.md) |
| No **Add client** button | Your role has no **Write** on **Quotes, orders and clients** |

## Related pages

- [Quotes](Quotes.md)
- [Orders](Orders.md)
- [Orders settings](Orders-Settings.md)
