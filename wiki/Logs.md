# Logs

A record of what the app does, by module and level, to help with troubleshooting.

![The Logs tab](../docs/images/wiki-logs.png)

Open it from **Settings**, on the **Logs** tab. The gear at the top right opens [Logs settings](#logs-settings).

## Who can use it

People with the **Logs** right. It lets them read the log, delete entries and change what is logged. Without the right, the tab is hidden. It works the same with or without a hub, and with or without user accounts.

## Before you start

Logging is **off** by default. Turn on **Log active** in [Logs settings](#logs-settings) first. While it is off, the tab says **Logging is off** and **Turn on Log active in the Logs settings (top right) to record what the app does.** Entries written earlier stay readable.

## Logs tab

The tab shows a table called **Logs**, newest first. It refreshes by itself every ten seconds. With no entries it says **No log entries** and **Entries appear here as the app works.**

| Column | What it shows |
|---|---|
| **Time** | When it happened, in your date and time format |
| **Type** | **Info**, **Success**, **Warning** or **Error**. Warnings and errors are coloured |
| **Module** | The part of the app that wrote it |
| **User** | Who did it. Empty for background jobs, such as an automatic sync |
| **Message** | What happened. A message with a small arrow opens to show its details |

The search box in **Filters & Order** above the table finds entries by words in the message. The other columns have filters, so you can narrow the list by time, type, module or user. The filters stay in the address, so a filtered list can be bookmarked.

Credentials, tokens and passwords are never written to the log.

### What an entry says

A change made in the app is stored as what was done, to which record. For example:

- `Created clients/c1 "Ana"`, `Updated printers/p1 "A1"` or `Deleted spools/s9`;
- `POST clients refused (409 conflict): Name taken`, for a change the app refused, with its status, reason and (for a form that wasn't valid) the fields that failed;
- `POST integrations/i1/sync failed (500)`, followed by the error's message, for something that broke.

Reading a page (`Read clients`) is kept only at **Debug** detail. **Normal** adds the route, the record's id, the status, how long it took and the names of the fields that changed. **Debug** adds the query, the body that was sent, the address and the browser. Sign-ins, setup and emails never store a body or a query, and every password, token, key or code in a body is replaced by `[Redacted]`.

### Types

| Type | Use |
|---|---|
| **Info** | Normal events |
| **Success** | Something finished well, such as a sync or a backup |
| **Warning** | Something needs a look but the app carried on |
| **Error** | Something failed |

### What background jobs write

Syncs, slicer installs, spool usage pushes, recorded prints, project scans, slices, backups, alert checks and the server's start each leave their own lines, by the [Detail](#logs-settings) level:

- **Minimum**: a run's end — `sync done` or `sync failed` with its reason — plus `print recorded`, `slicer installed`, `spool usage written`, `projects scanned`, `plate sliced`, `automatic backup done` and the server's start.
- **Normal**: also a job's start and recoveries, such as `sync started`, `slice started`, `automatic backup started`, `logs pruned`, `alerts checked` and `printer status is read again`.
- **Debug**: also each item a sync writes, one line per print, spool or printer it touched, and each notification sent.

### Modules

**System**, **Printers**, **Accessories**, **Maintenance**, **Filament**, **Projects**, **Prints**, **Quotes**, **Orders**, **Clients**, **Stats**, **Alerts**, **Import**, **Integrations**, **Backups** and **Settings**.

### Statistics and delete

**Statistics** under the table show how many entries there are, how much they take, their oldest and newest time, and how many of each type. The figures follow the filters: with a filter on, a line **These figures are for the entries the filters match.** appears under the title.

**Delete N entries** under the figures asks first, with the same count, and deletes exactly the entries the filters match. It can't be undone, and it is off when no entry matches. With no filter on, the dialog says **No filter is on, so this deletes every entry.** If the logs changed between opening the dialog and confirming, it shows the new count and asks again. Deleting doesn't turn logging off.

## Logs settings

The gear opens **Logs settings**, a card the full width of the page, with two columns on a wide screen. Changes wait for **Save** at the bottom of the page, see [Save your changes](Settings-General.md#save-your-changes).

| Field | What it means | Default |
|---|---|---|
| **Log active** | Turns logging on and off | Off |
| **Types to keep** | Which of the four types are written | **Error** |
| **Detail** | How much each entry holds, and which entries are kept at all | **Minimum** |
| **Modules to log** | Which parts of the app write entries. Untick a module to leave it out | All modules |
| **Log rotation** | On: old entries are removed every hour by age and by count, so no size warning is raised | On |
| **Keep for (days)** | While rotation is on: older entries are removed every hour. 1 to 365 | 14 |
| **Maximum entries** | While rotation is on: the oldest entries beyond this are removed every hour. 100 to 1,000,000 | 10,000 |
| **Size warning** | While rotation is off: an alert each time the logs grow by this much; nothing is removed then | Every 100 MB |

**Detail** offers three levels:

| Detail | What is stored |
|---|---|
| **Minimum** | Changes and the results of background jobs, each in one line that says what happened, with the reason for errors |
| **Normal** | Also jobs starting, refused requests and the details of each entry: records, counts, durations, the fields that changed |
| **Debug** | Everything: also every page read and the request data, for finding a problem. Fills the log fast |

**Size warning** offers **No warning**, or **Every 50, 100, 250, 500 or 1000 MB**.

The (i) icon next to **Log active** says **Keeps a record of what the app does in its database, for troubleshooting. Credentials are never written.** A number outside its range stops **Save** and says what it needs.

Entries live in the app's database, so they are kept with your data and included in a [backup](Backups-and-Restore.md).

## Common tasks

### Record a problem for a bug report

1. Open **Settings**, then **Logs**, and press the gear.
2. Turn on **Log active**, tick every type under **Types to keep** and pick **Debug** in **Detail**.
3. Do the thing that fails.
4. Open the **Logs** tab and filter **Type** to **Error** and **Warning**. Open the message to see its details.
5. Go back to **Error** and **Minimum** when you are done.

### Find what one person did

1. Open the **Logs** tab.
2. Filter **User** by their name.

### Keep the log small

1. Filter the list to what you want to remove, such as **Type** = **Info** or an older **Time**.
2. Press **Delete N entries** under the table and confirm.

The gear also helps: keep only the types you need ticked, untick the modules you don't need, keep **Log rotation** on, and lower **Keep for (days)** or **Maximum entries**.

## Related settings

- [Users](Users.md) and [Roles](Roles.md) say who has the **Logs** right.
- [Backups and restore](Backups-and-Restore.md) include the log.

## Limits and tips

- Entries of a request show the user who made it. Background jobs have no user.
- Log entries only appear for what happens while **Log active** is on.
- Ticking every type, or picking **Debug** in **Detail**, fills the log fast. Go back to **Error** and **Minimum** when you are done.
- With **Log rotation** off, an [alert](Alerts.md) **Logs are large** is raised each time the entries grow past another **Size warning** step (100 MB, 200 MB, and so on), also after you dismissed the one before. Delete old entries or turn **Log rotation** on to close it. With rotation on, no size alert is ever raised, because old entries are removed.
- The size counted is that of the stored entries. The database file is somewhat larger.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Logging is off** | Turn on **Log active** in Logs settings |
| **No log entries** | Do something in the app, or check the **Types to keep** and **Modules to log** |
| **Couldn't load the logs.** | Check the connection to the server, then reload |
| An entry I expect is missing | Its level or module is unticked, or it is older than **Keep for (days)** |
| The tab is missing | You need the **Logs** right |

## Related pages

- [Settings](Settings-General.md)
- [Users](Users.md)
- [Troubleshooting](Troubleshooting.md)
- [Backups and restore](Backups-and-Restore.md)
