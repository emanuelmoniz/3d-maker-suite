# Bambu Cloud fixtures

Captured 2026-12-11 for Plan 6.5.0 Step 12c with a scratch script, with the user's OK. It sent one read-only `GET /v1/design-user-service/my/filament/v2?offset=0&limit=100` with the account's stored token, the same request the spools sync sends. The token was never printed or saved. Nothing was written to the cloud.

- A Bambu Cloud account with 17 spools in its filament manager. Most were added by an AMS 2 Pro and an AMS Lite on a Bambu Lab A1, the rest in Bambu Studio.

**Scrubbed.** `id`, `RFID`, `devId`, `amsSn` and `deviceName` are replaced by stable fakes. Everything else is as read.

| File | What |
|---|---|
| `filament-v2.json` | 4 of the 17 spools, one of each colour format, as the API sent them |

What they show:
- The response is `{ hits: [...] }`, with no `total`.
- `color` comes in three formats. Of the 17 spools:
  - 7 spools use `RRGGBBAA` with no `#` (`DE4343FF`). These are the newest spools the AMS added, and the ones the app read as grey before 6.5.0.
  - 3 use `#RRGGBBAA` (`#FFFFFFFF`).
  - 7 use `#RRGGBB` (`#F7D959`).
- `colors` holds the same value as `color` in an array, or is `null`. `colorType` was 0 or 2, and what it means is unknown.
- Every spool had a colour.
- Other fields:
  - `createType` (`ams`) and `filamentId`, the filament preset (`GFA01` = PLA Matte).
  - `RFID`, the tag's uuid.
  - `trayIdName`, Bambu's code for the filament and colour (`A01-R1`).
  - Where the spool is: `inPrinter`, `devId`, `deviceName`, `amsSn`, `amsId`, `amsType` and `slotId`. These are empty when the spool is not in a printer.
  - `depleted`, `note`, `createdAt` and `updatedAt` (in seconds), `status`, `category`, `displayName` and `isSupport`.
