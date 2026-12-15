# Alerts settings

When low spools and maintenance alerts start, and the ntfy server that sends alerts to a phone. The mail server and the email text are in [Emails](Emails.md).

![The Alerts settings](../docs/images/wiki-alerts-settings.png)

Open it with the gear button at the top right of [Alerts](Alerts.md). The back arrow returns to **Alerts**. The page is called **Alerts settings**. It has no tabs and no **Sources**, because alerts are raised by the app, not imported. It has two cards: **Alerts** and **ntfy**.

## Who can use it

| You can | You need |
|---|---|
| Open the page and change it | **Alert settings** |

**Alert settings** is a switch on a role; its (i) icon says **Thresholds and the ntfy channel.** Someone without it doesn't get the gear and is sent back to **Alerts**. The thresholds and the channels save together with **Save** at the bottom of the page, see [Save your changes](Settings-General.md#save-your-changes). The settings are shared by everyone who uses this server. Works the same with or without a hub.

## Before you start

For ntfy, you need the address of an ntfy server. Without it, alerts still appear in the app. Email is set up in [Emails](Emails.md).

## Thresholds

The first card, called **Alerts**, repeats what the page is for: **Alerts appear in the Alerts page. Optionally also send them to a phone or inbox.** With the **Emails** right it also says **The mail server and the alert email's text are in Settings → Emails.**, with a link there.

If a kind of alert reaches nobody, an orange line says **No enabled user gets the {kind} alert.** (or **No enabled user gets these alerts: {kinds}.**). Users with the right to manage users also get an **Edit roles** link, which opens the roles so you can turn the kind on for one of them.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Low spool warning (grams left)** | A spool at or under this many grams gets the **Low** label and raises **Spool running low**. A spool can set its own value in its form | Yes | `100` |
| **Maintenance warning (days before due)** | How many days ahead a maintenance alert appears. A task can set its own | Yes | `7` |
| **Maintenance warning (print hours before due, 0 = none)** | The same, counted in print hours | Yes | `0` |
| **Maintenance warning (prints before due, 0 = none)** | The same, counted in prints | Yes | `0` |

The app starts with `100`, `7`, `0` and `0`. The values are whole numbers, and the grams can't be negative. A task's own limits, set in its form, win over these. See [Maintenance](Maintenance.md).

The low spool field is the same as the one in [Filament settings](Filament-Settings.md). Change it in either place and both show it.

### Who gets which alert

These settings don't decide who gets an alert. Each role sets **Off**, **In app** or **Notify** per kind on the [Roles](Roles.md) tab, and each user can follow the role or choose their own in [My account](My-Account.md#my-alerts). See [Alerts](Alerts.md#who-can-use-it).

## Email (SMTP)

The mail server moved to [Emails](Emails.md#email-smtp) in 6.4.0, with the templates that set what an alert email says.

## ntfy

[ntfy](https://ntfy.sh) sends a message to a phone or computer through a topic.

| Field | What it means | Required | Example |
|---|---|---|---|
| **Send alerts here** | Turns the channel on | No | On |
| **Server** | The ntfy server's address | Yes, to turn it on | `https://ntfy.sh` |
| **Topic** | The topic to send to when the app has no accounts. With accounts, each user sets their own | No | `my-printers` |
| **Access token (optional)** | For a protected topic. Stored encrypted and never shown again | No | |

**Topic** and **Access token** carry the hint **Used only while the app has no accounts. With accounts, each user sets their own.**

### Save and test a channel

- **Save** at the bottom of the page stores the card with the thresholds, and the bar says **Saved**. If a required field is empty, the card says **Fill in all required fields to turn this on.** and stays unsaved.
- A token that is stored shows **Saved. Leave empty to keep it.** Leave the box empty to keep it, or type a new one to replace it.
- **Send test** sends a test message and says **Test sent** or **Test failed. Check the settings.** It is only available once the channel is saved and on, and the test goes to your own topic. While a card has unsaved changes, it is off and says **Save first**.
- Email and ntfy get only new alerts: turning them on, adding a topic, switching a server on or setting a kind to **Notify** doesn't send the ones already open.
- An alert is sent once per person and channel. A destination that fails is tried again at a later check.

## Common tasks

### Warn sooner about a low spool

1. Open **Alerts**, then the gear.
2. Raise **Low spool warning (grams left)**, for example to `200`.
3. Press **Save**.

### Send alerts by email

Set up the mail server in [Emails](Emails.md#send-alerts-by-email).

### Send alerts to a phone with ntfy

1. Fill **Server**, tick **Send alerts here** and press **Save**.
2. Install the ntfy app on the phone and subscribe to a topic.
3. Each user puts their topic in [My account](My-Account.md#my-delivery), then presses **Send a test**.

## Limits and tips

- Links in email and ntfy messages point to the app's public address. Set it in **Settings**, see [Public access](Public-Access.md).
- Without user accounts, the **Topic** and **Access token** here are the only destination.
- The ntfy token is never returned by the API or written to the logs.
- A channel that is off, or that fails, never stops alerts from appearing in the app.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Fill in all required fields to turn this on.** | Fill the server, then save |
| **Test failed. Check the settings.** | Check the address, port, login and that the server is reachable from this one |
| **No enabled user gets the {kind} alert.** | Turn the kind on for a role, or use **Edit roles** |
| I don't get emails | See [Emails](Emails.md#problems-and-fixes) |
| No gear on **Alerts** | Your role has no **Alert settings** |

## Related pages

- [Alerts](Alerts.md)
- [Maintenance](Maintenance.md)
- [Filament settings](Filament-Settings.md)
- [Public access](Public-Access.md)
