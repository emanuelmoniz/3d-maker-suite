# ADR-0027: Every email sent is kept, with its attachments

- Status: Accepted (2026-12-20, Plan 6.6.0 Step 27). Amends ADR-0025 (the send log of quotes).
- Date: 2026-12-20

## Context
Only quote sends were logged (`quote_sends`), and only their addresses, subject and sender. Nobody could see what a client actually got, or whether an alert went out by email, and the log of a quote went with the quote.

## Decision

### What is kept
- One row in `emails` per email the mail server **accepted**: an alert, a test, a quote, and from Step 28 an order. A refused email leaves nothing: the quote window and the log already say why.
- The row holds the recipients (To, Cc, Bcc), the subject, the HTML and the plain text as sent, their size, the template's name, the sender's name and address, and who pressed Send (nobody for an alert). Names and the quote's or order's number (`itemLabel`) are copied, so the row still reads right when the user, the template or the quote is gone or renamed.
- **Never** anything of the mail server: not its address, its login or its password. A failure to record logs the cause without the message or its addresses (drizzle's own error quotes the values of the query).
- Only emails: ntfy messages aren't kept.

### One file per content
- What an email carried (the quote's PDF, the pictures its HTML shows by `cid:`) is a row in `email_attachments`, and its bytes are `<dataDir>/email-files/<sha256>`. The same bytes are stored once, so the company logo of a thousand alerts is one file. A file can go only when no row with its `sha256` still needs it.
- Files, not blobs: the database stays small for the copy every backup makes, as with quote PDFs and photos. `email-files` is in the backup's folders. Older backups don't have it, so the backup format stays the same.
- A file is written beside its place and renamed, so it is never half written.

### Recording never touches the send
- `recordEmail` runs after the send and never throws. An error there must not say the email failed, because the person (or the alert's retry) would send it again.
- When only the file can't be written, the row is kept with that attachment marked removed, rather than losing the whole email.

### A quote's emails outlive it
- `emails.quote_id`, `order_id` and `user_id` are `set null`. The history answers "what did we send, to whom", which matters most once the quote is gone. The delete map lists them under `clears`.
- `quotes.sent_at` holds the last send. It was a subquery on the log; as a column it stays when the history is cleaned (Step 27b), and with it the status the quote earned and **Changed since sent**. The quotes export takes **Last sent to** from the email of that moment, and leaves it empty once that email is gone.

### Who may read them
The content can be personal (a client's quote) or internal (an alert), so the rights follow what the email is about (`/api/emails`, Step 27b):

| Emails | See (list, statistics, message, files) | Send again | Delete |
| --- | --- | --- | --- |
| `alert`, `test` | **Emails** settings right | **Emails** settings right | **Emails** settings right |
| `quote`, `order` | Quotes, orders and clients **Read** | Quotes, orders and clients **Write** | **Emails** settings right and **Write** |

- The list, the statistics and the cleaning only ever touch what the caller may read; another email's id answers 404. The Admin role and the mode without users reach everything.
- `GET /api/costs/quotes/:id/sends` went in Step 27e: the quote page's **Sent emails** table reads the list with `quoteId`, under the same Read rule, and its **Sent on** line takes the list's newest row.
- The list's filters hold addresses and subjects, so the request log writes `/api/emails` without its query.

### Cleaning
Three actions, each on every email the list's filters match:

- **attachments**: deletes the files (not the pictures inside the message) and keeps the line.
- **content**: empties the message and deletes its pictures; the line and the files stay, and the email can't be sent again.
- **emails**: deletes the lines, with everything in them.

The request names how many emails the person confirmed (`expected`); another number now (409 `emails_changed`) deletes nothing. A file is removed from disk once no line needs it. `quotes.sent_at` and the quote's status never move. The log gets the action, the number and the user.

### Sending again
The same subject, message and files go to the recipients given, from the mail server's address with the sender name the email had, and are kept as a new email (`resent_from_id`) of the same quote or order. It moves no date and no status. Deleted files are only left out when the request says so (`withoutAttachments`).

### An order's emails (6.6.0 Step 28b)
One email per order status, made from that status's template in Settings → Emails (`orderEmailType`: the four default statuses have their own type, any other status the generic `order` one). `POST /api/orders/:id/send` (its `status`) sends it and keeps it as type `order` with the order id, the padded number as `itemLabel` and the status as `orderStatus`. Sending changes nothing on the order — no status, no date — and any status in the `orderStatuses` preference, or the order's own, can be sent at any time; another answers 400 `invalid_status`. The order's page gets a button per status and its sent emails in Step 28c.

### Export and import (6.7.0 Steps 5 to 5c)
The history leaves the app as one `.zip` file (`GET /api/emails/export`, Step 5): `manifest.json` (`emailsManifestSchema`), one `emails/<id>.json` per email the person may read, oldest first (`exportedEmailSchema`, the message as sent with its `cid:` pictures, its files with their sha256), then `files/<sha256>` once per stored file those emails still have. No `userId`: accounts differ between servers, so `userName` is kept and the links are names. Rights are the list's (`reach(user).readable`); the log takes the count alone, never an address or a subject. The import (Step 5b, its card in Step 5c) only adds: an email already here stays as it is, nothing is sent, a file's sha256 must match its name, and a quote or order that isn't here leaves its link null with its `itemLabel` kept. It needs the Emails settings and costs Write (its own rule: the file can carry every type), a backup comes first, and `userId` is null — a resent email points to its original only when that one is here or in the file.

### Moving the old log
- Migration 0179 creates the tables, adds and fills `quotes.sent_at`, copies each `quote_sends` row to `emails` with the same id and no content (it was never stored), and drops `quote_sends`. It adds the column with `ALTER TABLE`, because rebuilding `quotes` would cascade into its child tables.

## Consequences
- Data grows with every email: about 10 to 40 KB for a message, plus each quote's PDF. The cleaning actions free it.
- A backup holds what was sent to clients, one more reason to keep backup files private.
