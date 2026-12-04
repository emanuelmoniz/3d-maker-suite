# Emails

The mail server the app sends email through, and the templates that say what each email contains.

![The Emails tab of Settings](../docs/images/wiki-emails-settings.png)

Open **Settings**, then the **Emails** tab.

## Who can use it

| You can | You need |
|---|---|
| Open the tab, set up the mail server and edit the templates | **Emails** |
| Choose to get alerts by email | Any account, in [My account](My-Account.md#my-delivery) |
| Send a quote with a **Quote** template | **Write** on **Quotes, orders and clients**, see [Send a quote](Quotes.md#send-a-quote) |

**Emails** is a switch on a role, with the hint **The mail server (SMTP) and the email templates.** Updating to 6.4.0 gives it to every role and user that had **Alert settings**. Everything on the tab is shared by everyone who uses this server. Works the same with or without a hub.

## Before you start

You need the details of a mail server: its address, port, a sender address and, often, a login. Without one, alerts still appear in the app.

## Emails tab

The tab has two cards: **Email (SMTP)** and **Email templates**. Every change waits for **Save** at the bottom, see [Save your changes](Settings-General.md#save-your-changes).

### Email (SMTP)

| Field | What it means | Required | Example |
|---|---|---|---|
| **Send alerts here** | Turns email on, for alerts and for [sending quotes](Quotes.md#send-a-quote). Quotes can't be sent while it is off | No | On |
| **SMTP server** | The mail server's address | Yes, to turn it on | `smtp.example.com` |
| **Port** | The mail server's port. `465` uses TLS from the start | Yes, to turn it on | `587` |
| **Username (optional)** | The login, if the server asks for one | No | `alerts@example.com` |
| **Password** | The login's password. It is stored encrypted and never shown again | No | |
| **From address** | The sender shown on the email | Yes, to turn it on | `alerts@example.com` |
| **To address** | Where alert emails go when the app has no accounts. With accounts, each user sets their own | No | `me@example.com` |

A stored password shows **Saved. Leave empty to keep it.** **Send test** sends the **Test email** template to your own address and says **Test sent** or **Test failed. Check the settings.** It works once email is saved and on; while the card has unsaved changes it says **Save first**.

### Email templates

Each email is built from a template: a **Subject** and a **Message** with variables such as `{{alert.title}}`. Templates have a **type**, and each type can have several. The one marked **Default** is the one the app uses.

| Type | Used for |
|---|---|
| **Alert** | Every alert sent by email |
| **Test email** | **Send test**, here and in [My account](My-Account.md#my-delivery) |
| **Quote** | **Send quote** on a quote's page: the window starts with the default and offers the others. See [Send a quote](Quotes.md#send-a-quote) |

Each type has a **Built-in** template. You can edit it, but not remove it: **Reset to default** brings back its shipped text. The buttons on each row:

| Button | What it does |
|---|---|
| Pencil | Opens the template in the editor |
| Copy | Adds a copy named `{name} (copy)` |
| Star | Makes it the default of its type. Not shown on the default |
| Bin | Removes a template you added. If it was the default, the built-in one takes over |
| Arrow | Resets a built-in template to its shipped text |

**Add template** opens an empty editor. **Edit template** in a quote's **Send quote** window opens this tab with that template's editor open.

### The editor

| Field | What it means | Required |
|---|---|---|
| **Name** | What the template is called in the list, up to 100 characters | Yes |
| **Type** | Alert, Test email or Quote. A built-in template keeps its type | Yes |
| **Subject** | The email's subject, on one line | No |
| **Message** | The email's text, in Markdown | No |

The message is written in Markdown: `**bold**`, `*italic*`, `[text](link)` and lists. The email carries the formatted message and the plain text, so every mail program shows it.

**Variables** lists the ones the type offers. Click one to put it where the cursor is, in the subject or the message. A name the type doesn't offer is sent as written, and the editor warns **Unknown variable, sent as written: {names}**.

**Preview** shows the subject and the formatted message, filled with your company details from [Company branding](Settings-General.md#company-branding) and made-up alert and quote values. From a wide screen it sits beside the message; on a narrow one, switch with **Write** and **Preview**.

### Variables

| Variable | Types | Value |
|---|---|---|
| `{{appName}}` | All | The app name from [App branding](Settings-General.md#app-branding), or **3D Maker Suite** |
| `{{company.name}}` | All | The company name |
| `{{company.addressLine1}}`, `{{company.addressLine2}}`, `{{company.postalCode}}`, `{{company.city}}`, `{{company.country}}` | All | The company's address, one variable per field |
| `{{company.email}}`, `{{company.phone}}`, `{{company.website}}`, `{{company.vat}}` | All | The company's email, phone, website and VAT number |
| `{{alert.title}}` | Alert | The alert's title, such as `Spool running low` |
| `{{alert.message}}` | Alert | What happened, with a sync's list of changes below |
| `{{alert.severity}}` | Alert | `Error`, `Warning` or `Success` |
| `{{alert.module}}` | Alert | The part of the app, such as `Filament` |
| `{{alert.link}}` | Alert | The alert's address in the app |
| `{{quote.number}}`, `{{quote.total}}`, `{{quote.validUntil}}` | Quote | The quote's number (`2026/001`), total and **Valid until**, as its document shows them |
| `{{client.name}}`, `{{client.email}}` | Quote | The client's name (or the document template's generic client) and email |
| `{{client.addressLine1}}`, `{{client.addressLine2}}`, `{{client.postalCode}}`, `{{client.city}}`, `{{client.country}}` | Quote | The client's address, one variable per field |
| `{{project.names}}`, `{{user.name}}` | Quote | The quote's projects (`Lamp and Vase`), and who sends it (empty without accounts) |

An empty field fills in as nothing, and a line of the message whose variables are all empty is left out, so an empty **Address line 2** leaves no gap. A line made only of variables (and commas) keeps its line break in the formatted message, so an address written one variable per line stays that way:

```
{{company.addressLine1}}
{{company.addressLine2}}
{{company.postalCode}} {{company.city}}
{{company.country}}
```

Values can't add formatting of their own: a spool called `*Galaxy*` shows the stars.

## Common tasks

### Send alerts by email

1. Open **Settings**, then **Emails**.
2. Fill **SMTP server**, **Port**, **From address** and, if needed, **Username** and **Password**.
3. Tick **Send alerts here** and press **Save**.
4. Press **Send test** and check your inbox.
5. Ask each user to set their email in [My account](My-Account.md#my-delivery), and set the alert kinds they want to **Notify**.

### Change what alert emails say

1. In **Email templates**, press the pencil on **Alert**.
2. Change the **Subject** or **Message**, using the variables, and check the **Preview**.
3. Press **Save** in the dialog, then **Save** at the bottom of the page.

### Change what quote emails say

1. In **Email templates**, press the pencil on **Quote**, or **Edit template** in a quote's **Send quote** window.
2. Change the **Subject** or **Message**, using the quote variables, and check the **Preview**.
3. Press **Save** in the dialog, then **Save** at the bottom of the page. The next **Send quote** window uses it.

A change typed in the **Send quote** window goes into that one email only.

### Keep two versions and switch between them

1. Press the copy button on a template, and edit the copy.
2. Press the star on the one to use, then **Save**.

## Limits and tips

- Up to 100 templates, with a subject up to 300 characters and a message up to 20,000.
- Links in emails point to the app's public address. Set it in **Settings**, see [Public access](Public-Access.md).
- The built-in templates ship in English. Edit them to write in your language.
- The SMTP password is never returned by the API or written to the logs.
- A failing mail server never stops alerts from appearing in the app.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Fill in all required fields to turn this on.** | Fill **SMTP server**, **Port** and **From address**, then save |
| **Test failed. Check the settings.** | Check the address, port, login and that the server is reachable from this one |
| **Unknown variable, sent as written** | Pick the variable from the list under **Variables**, or fix its spelling |
| I don't get emails | Check **My delivery** in [My account](My-Account.md#my-delivery), and that the kind is set to **Notify** |
| No **Emails** tab | Your role has no **Emails** right |

## Related pages

- [Alerts settings](Alerts-Settings.md): thresholds and ntfy
- [Alerts](Alerts.md)
- [Quotes](Quotes.md#send-a-quote): sending a quote by email
- [My account](My-Account.md#my-delivery)
- [Settings](Settings-General.md#company-branding): the company details the variables use
- [Roles](Roles.md)
