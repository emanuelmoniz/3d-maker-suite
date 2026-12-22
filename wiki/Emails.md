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
| See the email history, open an email, clean it and send one again | **Emails** for alerts and tests; **Quotes, orders and clients** Read to see and Write to send again, for quote and order emails; cleaning those needs **Emails** and Write, see [Who sees which emails](#who-sees-which-emails) |

**Emails** is a switch on a role; its (i) icon says **The mail server (SMTP) and the email templates.** Updating to 6.4.0 gives it to every role and user that had **Alert settings**. Everything on the tab is shared by everyone who uses this server. Works the same with or without a hub.

## Before you start

You need the details of a mail server: its address, port, a sender address and, often, a login. Without one, alerts still appear in the app.

## Emails tab

The tab has three parts: the **Email templates** table, where every change is saved at once; below it the **Email (SMTP)** card, whose changes wait for **Save** at the bottom (see [Save your changes](Settings-General.md#save-your-changes)); and below that the **Email history**, the list of every email the app sent, with its statistics and cleaning.

### Email (SMTP)

| Field | What it means | Required | Example |
|---|---|---|---|
| **Send alerts here** | Turns email on, for alerts and for [sending quotes](Quotes.md#send-a-quote). Quotes can't be sent while it is off | No | On |
| **SMTP server** | The mail server's address | Yes, to turn it on | `smtp.example.com` |
| **Port** | The mail server's port. `465` uses TLS from the start | Yes, to turn it on | `587` |
| **Username (optional)** | The login, if the server asks for one | No | `alerts@example.com` |
| **Password** | The login's password. It is stored encrypted and never shown again | No | |
| **From address** | The address the emails are sent from. The address only: the name the mailbox shows goes in **Sender name** | Yes, to turn it on | `alerts@example.com` |
| **Sender name** | The name the mailbox shows as the sender, before the address. Up to 100 characters, on one line. Empty shows the address alone. `{{app.name}}` is replaced by the app name and `{{company.name}}` by your company name | No | `BEKKAS` |
| **To address** | Where alert emails go when the app has no accounts. With accounts, each user sets their own | No | `me@example.com` |

A stored password shows **Saved. Leave empty to keep it.** **Send test** sends the **Test email** template to your own address and says **Test sent** or **Test failed. Check the settings.** It works once email is saved and on; while the card has unsaved changes it says **Save first**. A **Port**, **From address** or **Sender name** the app can't use is marked in red with the reason, and **Save** stops at that field until you correct or empty it, also while **Send alerts here** is off.

### The sender name

Every email the app sends, alerts, tests and quotes, goes out from the **From address**. **Sender name** is what the person's mailbox shows with it: with `BEKKAS` and `no-reply@bekkas.example`, the mailbox shows **BEKKAS**, and the address next to it. Without a name it shows the address alone, as before.

- The mail server decides which addresses it sends from, so the name changes only what is shown. The address stays the one in **From address**.
- Each [email template](#email-templates) can have its own **Sender name**. The template's name wins; a template with none uses the one set here.
- Names with accents, emoji, quotes or commas work: the app encodes them for the mail.
- A name saved together with the address, as `BEKKAS <no-reply@bekkas.example>`, in a version before 6.5 was split into the two fields when the app updated, so nothing changed in the mailbox. **From address** now takes the address only.
- In the [Send quote](Quotes.md#send-a-quote) window the name can be changed for that one email.

### Email templates

Each email is built from a template: a **Subject** and a **Message** made of sections (text, columns, an image, a button), both with variables such as `{{alert.title}}`. Templates have a **type**, and each type can have several. The one marked **Default** is the one the app uses.

| Type | Used for |
|---|---|
| **Alert** | Every alert sent by email |
| **Test email** | **Send test**, here and in [My account](My-Account.md#my-delivery) |
| **Quote** | **Send** on a quote's page: the window starts with the default and offers the others. See [Send a quote](Quotes.md#send-a-quote) |
| **Order accepted** | The email for an order whose status is **Accepted** |
| **Order in progress** | The email for an order whose status is **In progress** |
| **Order done** | The email for an order whose status is **Done** |
| **Order canceled** | The email for an order whose status is **Canceled** |
| **Order, other status** | The email for any other status, such as one you added in [Orders settings](Orders-Settings.md#order-statuses) |

Each type has a **Built-in** template. You can edit it, but not remove it: the reset arrow brings back its shipped subject and message. The order types are sent from the **Emails** section on an order's page: one button per status opens that status's email, see [Orders](Orders.md#emails).

As in every list, the search and the filters are in **Filters & Order** above the table: the search box finds templates by name, the **Subject** filter finds them by what they contain, and **Type** shows only the types you tick. **Clear** shows them all again. Every template exports as one `.json` file with its pictures, see [Import and export](Import-and-Export.md#templates).

| Column | What it shows |
|---|---|
| **Name** | The template's name, with a **Built-in** badge on a shipped template |
| **Type** | **Alert**, **Test email**, **Quote**, one of the four order statuses, or **Order, other status** |
| **Subject** | The email's subject, with its variables |
| **Default** | A **Default** badge on the default of its type |
| **Updated** | When the template last changed |
| **Actions** | The buttons below |

Sort with **Order** in **Filters & Order** above the list, or click a column's header. The buttons at the end of each row:

| Button | What it does |
|---|---|
| Pencil | Opens the template in [the editor](#the-editor), a page of its own |
| Copy | Adds a copy named `{name} (copy)` |
| Star | Makes it the default of its type. Not shown on the default |
| Reset arrow | Puts a built-in template back as shipped. Only on a built-in template |
| Bin | Removes a template you added, after you confirm. If it was the default, the built-in one takes over |

**Add template** asks for the **Type** and where to start: **Start from the built-in {type} email** (its subject, sections and recipients) or **Start empty** (no subject, and one empty text section). **Create** opens the editor; its **Save** stores the template. **Edit template** in a quote's **Send quote** window opens that template's editor.

### The editor

![The email template editor: the alert's sections, the button's settings and the preview](../docs/images/wiki-email-template.png)

The editor is a page of its own, **Settings** → **Emails** → a template. On the left, **Email** and the message's sections; next to them, the settings of the one you click; under them, the **Preview**. On a phone, switch between them with **Edit** and **Preview**. **Save** at the bottom stores the template; leaving with unsaved changes asks first.

The settings fold into blocks, as in the [document editor](Documents.md#the-editor): the template's into **Email** (open at first) and **Look**; a section's into **Content** (its own settings, open at first) and **Spacing and placement**.

**Email** holds what isn't a section:

| Field | What it means | Required |
|---|---|---|
| **Name** | What the template is called in the table, up to 100 characters | Yes |
| **Type** | Alert, Test email, Quote, one of the four order statuses, or **Order, other status**. A built-in template keeps its type | Yes |
| **Default template of its type** | Makes it the one the app uses. To change the default, make another template the default | No |
| **Sender name** | The name the mailbox shows as the sender of this email. Empty uses the **Sender name** of the mail server above. Up to 100 characters, on one line; `{{app.name}}` and `{{company.name}}` are the only variables it takes | No |
| **To**, **Cc**, **Bcc** | **Quote** and order templates only: who the send window starts with, see [Recipients](#recipients) | No |
| **Subject** | The email's subject, on one line. The variables under it go in where the cursor is | No |
| **Look** | **Width (px)** of the message on a large screen (400 to 800; phones use their own width), **Text size (pt)**, **Accent color** (headings, links and buttons without a color of their own) and **Background color** around the message. **Use the default accent color** takes the accent of [Settings](Settings-General.md#appearance), or with user accounts the one in [Company branding](Settings-General.md#company-branding), and follows it when it changes; emails already sent stay as they were | Yes |

**Message** lists the sections, top to bottom. **Add** lists the ones an email takes; the new section goes under the selected one, or last. The handle, the arrows, copy and bin work as in the [document editor](Documents.md#zones-and-sections).

| Section | What it shows | Its own settings |
|---|---|---|
| **Text** | Rich text with variables, written as in a document, see [Writing text](Documents.md#writing-text) | **Text size (pt)**, **Text color**, **Space between paragraphs (mm)** |
| **Columns** | Two or three texts side by side. On a phone they show one under the other | **Columns**, **Gap between columns (mm)**, each column a fold (**Column 1** open at first, the rest when you need them) with its **Width share** and text |
| **Image** | Your [company logo](Settings-General.md#company-branding), or a picture you upload. Mail apps that block images show the company name for the logo, and nothing for an uploaded picture | **Picture**: the company logo, or **Upload image** for a PNG, JPEG or SVG of up to 5 MB (**Use the company logo** goes back); **Size**: **Automatic** (never enlarged) or a set width or height; **Alignment** |
| **Button** | A link drawn as a button, such as **Open the alert** | **Button text** (one line, variables allowed), **Link** (an `https://`, `http://` or `mailto:` address, or one that starts with a variable such as `{{alert.link}}`; an address from a variable without a scheme gets one, an email `mailto:`), **Alignment**, **Button color** or **Use the accent color** |
| **Divider** | A line across the message | **Line color**, **Thickness (pt)** |
| **Spacer** | Empty room | **Height (mm)** |

Every section also has **Space above**, **Space below** and **Hide when empty** (left out when all its variables are empty). A button whose text or link is empty once filled is left out, so an alert sent with no [public address](Public-Access.md) has no **Open the alert** button.

**Preview** shows the subject and the email as it is sent, filled with your company details from [Company branding](Settings-General.md#company-branding) and made-up alert, quote and order values. **Desktop** and **Phone** show it at a computer's and a phone's width. A variable the type doesn't offer is sent as written, and the preview warns **Unknown variable, sent as written: {names}**. Under it, **Plain-text part** shows the text-only copy sent with every email, made from the same sections, for mail apps that show only text: a button there is its text and link, a divider a dashed line.

### Recipients

A **Quote** or order template holds default **To**, **Cc** and **Bcc**. The [Send quote](Quotes.md#send-a-quote) window starts with them, and you can change them there before sending. **Alert** and **Test email** templates don't have these fields: an alert goes to the user it is for, and the test to the **To address** of the mail server.

- Each field takes email addresses and two variables: `{{client.email}}`, the email of the quote's client, and `{{company.email}}`, your company's. Anything else stays red with **Not an address or a variable of this email: …**, and **Save** waits until you remove it.
- Type an address or a variable and press Enter or a comma, or press the **+ `{{client.email}}`** and **+ `{{company.email}}`** buttons under a field.
- The three fields together take at most 20 entries.
- The built-in **Quote** and order templates have `{{client.email}}` in **To**, and a new template of those types starts the same way. Quote templates made before version 6.5 got it when the app was updated, so they send to the client as before.
- **Reset** puts the built-in template's **To** back to `{{client.email}}` and empties **Cc** and **Bcc**. **Duplicate** copies all three.

A link's address, in a text section or in a button's **Link**, is filled when the email is made, as [Writing text](Documents.md#writing-text) describes: a variable's address gets the scheme its shape says, and an unsafe one is left out.

### Variables

| Variable | Types | Value |
|---|---|---|
| `{{app.name}}` | All | The app name from [App branding](Settings-General.md#app-branding), or **3D Maker Suite**. Called `{{appName}}` before version 6.5: templates that used it were changed when the app updated |
| `{{company.name}}` | All | The company name |
| `{{company.addressLine1}}`, `{{company.addressLine2}}`, `{{company.postalCode}}`, `{{company.city}}`, `{{company.country}}` | All | The company's address, one variable per field |
| `{{company.email}}`, `{{company.phone}}`, `{{company.website}}`, `{{company.vat}}` | All | The company's email, phone, website and VAT number |
| `{{alert.title}}` | Alert | The alert's title, such as `Spool running low` |
| `{{alert.message}}` | Alert | What happened, with a sync's list of changes below |
| `{{alert.severity}}` | Alert | `Error`, `Warning` or `Success` |
| `{{alert.module}}` | Alert | The part of the app, such as `Filament` |
| `{{alert.link}}` | Alert | The alert's address in the app |
| `{{quote.number}}` | Quote and the order types | The quote's number (`2026/001`), as its document shows it |
| `{{quote.total}}`, `{{quote.validUntil}}` | Quote | The quote's total and **Valid until**, as its document shows them |
| `{{quote.clientReference}}` | Quote and the order types | The quote's [**Client reference**](Quotes.md#client), such as `PO-1042`; empty without one |
| `{{order.number}}`, `{{order.status}}`, `{{order.price}}` | The order types | The order's number (`007`), its status as stored, and its price with the currency |
| `{{client.name}}`, `{{client.email}}` | Quote and the order types | The client's name (or the document template's generic client) and email |
| `{{client.addressLine1}}`, `{{client.addressLine2}}`, `{{client.postalCode}}`, `{{client.city}}`, `{{client.country}}` | Quote and the order types | The client's address, one variable per field |
| `{{project.names}}`, `{{user.name}}` | Quote and the order types | The quote's or order's projects (`Lamp and Vase`), and who sends it (empty without accounts) |

An empty field fills in as nothing, and a line of a text whose variables are all empty is left out, so an address written one variable per line (with Shift+Enter between them) leaves no gap for an empty **Address line 2**. Values can't add formatting of their own: a spool called `*Galaxy*` shows the stars.

### Email history

Since version 6.6, every email the app sends is kept: alerts, tests and quotes, each with its recipients, subject, message and attachments.

- Only emails the mail server accepted are kept. One it refused isn't. Messages sent through ntfy aren't either.
- Quotes sent before version 6.6 keep their date, recipients and subject, but not the message or the PDF, which weren't stored then.
- Deleting a quote keeps its emails.
- The same attachment is stored once, however many emails carried it, such as your logo. The files are in the data folder (`email-files`), and [backups](Backups-and-Restore.md#what-a-backup-holds) hold the emails and their files.
- The mail server's login and password are never part of it.
- The emails you may read leave the app as one `.zip` file, each with its message and its files, and come back on the **Import** tab of [Import and export](Import-and-Export.md#emails-from-a-file), which adds them to the history without sending anything.

You also see a quote's emails on its page, under **History**, see [Send a quote](Quotes.md#send-a-quote). An order's emails are on its page too, in its **Emails** section, with the status each was about, see [Orders](Orders.md#emails).

### The history table

The **Email history** table lists every email, newest first. The search box in **Filters & Order** above the table finds emails by their subject, and the other columns have filters (sent date, type, recipient, quote or order, sender, size).

| Column | What it shows |
|---|---|
| **Sent** | When it was sent, with its date and time |
| **Type** | **Alert**, **Test email**, **Quote** or **Order** |
| **Subject** | The email's subject; it opens [the email's page](#an-email) |
| **To** | The To addresses, with **+n** when the email also went to Cc or Bcc; all of them when you point at the cell |
| **For** | The quote or order it was for, a link while it still exists, else the name it had |
| **Sent by** | Who sent it, as named then; empty for alerts and without accounts |
| **Attachments** | How many files it carries, or **Deleted** once some of them were removed |
| **Size** | The message and the files together |

### An email

Press a **Subject** in the history to open that email's page: what went where, the files it carried, and the message as it was sent. The back link goes to **Settings** → **Emails** when you have that right, and to the quote or the order otherwise.

| What it shows | |
|---|---|
| **Type**, **Sent**, **Sent by**, **From** | The email's type, when it went, who sent it as named then, and the address and name it went out from |
| **To**, **Cc**, **Bcc** | Who it went to. Cc and Bcc show only when they had addresses |
| **For** | The quote or the order it was for, a link while it still exists, else the name it had |
| **Order status** | The status an order email was about, only on one |
| **Template** | The template it was built from |
| **Size** | The message and the files together |
| **Sent again from** | On an email that was sent again, a link to the one it was sent from |

Under them, **Attachments** lists each file with its name and size and a **Download** button that saves it under its own name, or says **Deleted** once its file was removed. Below that, the **Preview** shows the message as it was sent, at a computer's and a phone's width.

An email whose message was deleted says **The message was deleted on {date}.** One sent before version 6.6 says **Its message wasn't kept: it was sent before version 6.6.**

**Send again** sends the same message and the same files to other people. It needs **Write** on **Quotes, orders and clients** for a quote's or an order's email, and the **Emails** right for alerts and tests; without the message it is disabled and says why. The window starts with the email's own **To**, **Cc** and **Bcc**, which you can change, and says that the same message and attachments go out again. Attachments already deleted are named and left out, and the email goes without them. Once sent, the page opens on the new email and says **Sent again.** Sending again changes nothing on the quote or the order.

### The statistics

Under the table, **Statistics** counts what the table's filters show: **Emails**, **Attachments**, **Messages size**, **Attachments size**, **Total size** and **Oldest email**. With a filter on, a line says the figures count only the emails the filters show. The figures follow the filters, not the page: paging and sorting don't change them.

### Cleaning

Below the statistics, **Clean up** offers three actions, each with the count it would touch and each asking first with what goes, how many, and that it can't be undone:

| Action | What it deletes | What stays |
|---|---|---|
| **Delete attachments** | The files the matched emails carry | Their messages and their lines |
| **Delete messages** | The matched emails' message | Their lines and their attachments; the email can't be sent again |
| **Delete emails** | The matched emails, message and files together | Nothing of them |

Each acts on **every** email the table's filters match, on all its pages, and on no other: with a filter on, only those emails are touched. Without a filter, the action says this is the whole history. If the count changed in between, the dialog says the list changed, refreshes the counts and asks again.

### Who sees which emails

Alerts and tests belong to the **Emails** settings: seeing, cleaning and sending one of them again needs **Emails**. A quote's or order's emails need **Quotes, orders and clients**: Read to see them, Write to send one again; cleaning them needs **Emails** and Write. Someone without a right sees none of those emails, and the counts leave them out. Without accounts, every email is reached.

## Common tasks

### Send alerts by email

1. Open **Settings**, then **Emails**.
2. Fill **SMTP server**, **Port**, **From address** and, if needed, **Username** and **Password**.
3. Tick **Send alerts here** and press **Save**.
4. Press **Send test** and check your inbox.
5. Ask each user to set their email in [My account](My-Account.md#my-delivery), and set the alert kinds they want to **Notify**.

### Show a name instead of the bare address

1. Open **Settings**, then **Emails**.
2. In the **Email (SMTP)** card, type the name in **Sender name**, such as your company's, and press **Save**.
3. Press **Send test** and look at the sender in your inbox.
4. For one kind of email to come from another name, press the pencil on its template, fill **Sender name** under **Email** and press **Save**.

### Get a copy of every quote you send

1. In **Email templates**, press the pencil on **Quote**.
2. Under **Bcc**, press **+ `{{company.email}}`**, or type another address. `{{company.email}}` is the email of [Company branding](Settings-General.md#company-branding).
3. Press **Save** at the bottom of the editor. The **Send quote** window now starts with it in **Bcc**.

### Change what alert emails say

1. In **Email templates**, press the pencil on **Alert**.
2. Change the **Subject** under **Email**, or click a section of the message and change it, using the variables. Check the **Preview**, at **Phone** width too.
3. Press **Save**.

### Change what quote emails say

1. In **Email templates**, press the pencil on **Quote**, or **Edit template** in a quote's **Send quote** window.
2. Change the **Subject** or the message's sections, using the quote variables, and check the **Preview**.
3. Press **Save**. The next **Send quote** window uses it.

A change typed in the **Send quote** window goes into that one email only.

### Add your logo and a button

1. Set your logo in [Company branding](Settings-General.md#company-branding).
2. Open a template, click the section the logo goes under (or **Email** to add it last), and in **Message** press **Add**, then **Image**. It shows the company logo; **Upload image** under **Picture** takes another picture instead.
3. Press **Add**, then **Button**. Fill **Button text** and **Link**, such as `https://example.com/shop`.
4. Check the **Preview**, press **Save**, then **Send test** on the tab to see it in your mailbox.

### Keep two versions and switch between them

1. Press the copy button on a template, and edit the copy.
2. Press the star on the one to use.

### Bring your templates from another server

Export them there and import them here, see [Import and export](Import-and-Export.md#templates-from-a-file).

## Limits and tips

- Up to 100 email templates, the built-in ones counted, with a subject up to 300 characters and up to 50 sections.
- Templates saved before version 6.5 were moved into the table when the app updated, as they were. In 6.5 their Markdown message became a text section with the same words, bold, italics, lists and links; built-in templates you hadn't changed got the new built-in, with its **Open the alert** button. Sender names and recipients stayed.
- Pictures are the company logo or PNG, JPEG and SVG files you upload, up to 5 MB each.
- A picture in SVG is sent as a PNG, because mail apps don't show SVG. Pictures go inside the email, not as links, so they show without loading anything from your server.
- Mail apps in dark mode show the message dark, with light text. Some change your colors there too; check the **Send test** email in yours.
- Links in emails point to the app's public address. Set it in **Settings**, see [Public access](Public-Access.md).
- The built-in templates ship in English. Edit them to write in your language.
- The SMTP password is never returned by the API or written to the logs.
- A failing mail server never stops alerts from appearing in the app.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Fill in all required fields to turn this on.** | Fill **SMTP server**, **Port** and **From address**, then save |
| **Test failed. Check the settings.** | Check the address, port, login and that the server is reachable from this one |
| **Use up to 100 characters on one line, and no variable other than `{{app.name}}` and `{{company.name}}`.** in the mail server card, a template or the **Send quote** window | Shorten the name, put it on one line and drop any other variable |
| **Use digits only, such as 587.** | Type the port as a number, without spaces or letters |
| **Use the address only, without &lt; or &gt;. The name goes in Sender name.** | Leave only the address in **From address** and type the name in **Sender name** |
| **Fix the marked fields first** next to **Send test** | Correct or empty the fields marked in red, save, then send the test |
| **Unknown variable, sent as written** | Pick the variable from the list under **Variables**, or fix its spelling |
| **The template couldn't be saved. Try again.** | Check the connection to the server, then save again |
| **There are 100 templates of this kind already. Remove one first.** | Remove a template you don't use |
| I don't get emails | Check **My delivery** in [My account](My-Account.md#my-delivery), and that the kind is set to **Notify** |
| No **Emails** tab | Your role has no **Emails** right |

## Related pages

- [Alerts settings](Alerts-Settings.md): thresholds and ntfy
- [Alerts](Alerts.md)
- [Quotes](Quotes.md#send-a-quote): sending a quote by email
- [My account](My-Account.md#my-delivery)
- [Settings](Settings-General.md#company-branding): the company details the variables use
- [Roles](Roles.md)
