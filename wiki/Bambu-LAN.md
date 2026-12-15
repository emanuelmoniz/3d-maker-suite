# Bambu LAN

Reads a Bambu Lab printer on your network: its live status, its AMS, and every print it finishes, cancels or fails, recorded the moment it ends. It works with or without [Bambu Cloud](Bambu-Cloud.md). It is read-only: the app never starts, pauses or stops a print, and it changes no setting on the printer.

![The Integrations page with an account card open](../docs/images/wiki-integrations.png)

## Who can use it

Setting it up needs **Set up integrations**. Reading its status needs nothing more. Works the same with or without a hub. With a hub on a server far from the printer, a computer next to the printer can read it for the hub, see [Hub on another network](#hub-on-another-network).

## Before you start

- The printer's **access code**. It is on the printer's screen in the network settings. On the A1 and A1 mini it is under **Settings → LAN Only Mode**, and the code shows there without switching the mode on. On the X1 and P1 it is under **Settings → Network**. Bambu Studio and Bambu Handy know it too.
- The server that runs the app on the **same network** as the printer. It must reach the printer on TCP ports 8883 (status) and 990 (the print's file).
- **No LAN Only mode and no Developer mode.** The printer stays connected to Bambu Cloud, so Bambu Handy and printing from the cloud keep working.

It was checked on an A1 (firmware 01.09.00.00). A printer with LAN Only mode on, and other models, are untried.

## Connect

1. Open **Settings**, then **Integrations**, and press **Add integration**.
2. Pick **Bambu Lab printer (LAN)**.
3. Under **Printer**, pick the printer if you already have it (added by hand, for example), or **New printer from this source**. Pick your Bambu Cloud printer to have one printer with both sources.
4. Enter the **Access code** and the printer's IP. See the fields below.
5. For a new printer, you can type a **Name**. Else it takes the name the printer announces.
6. Press **Test**, then **Add**. Saving asks the printer what it is, as **Test** does. If it doesn't answer, nothing is saved.
7. On the printer's block, switch on **Live status**.

The printer's page then shows where it is read from and whether it answers. See [Connection and monitoring](Printers.md#connection-and-monitoring).

| Field | What it means | Required | Example |
|---|---|---|---|
| **Printer** | The printer this source is, or **New printer from this source** | Yes | New printer from this source |
| **Name** | The name of a new printer. A printer you picked keeps its own name, and has **Rename on the printer page** | No | Workshop A1 |
| **Printer IP (optional when the printer's announcement reaches the server; needed in Docker without host networking)** | The printer's address on your network | The IP or the serial | `192.168.1.40` |
| **Serial number (optional when the IP is set)** | On the printer's screen under the device info, or on Bambu Studio's device page | The IP or the serial | `01P00A000000000` |
| **Access code (on the printer's screen)** | The code from the screen. Stored encrypted | Yes | |
| **Reached from** | **This server**, or a computer next to the printer. Only with a hub | No | This server |

You must give the IP, the serial, or both. If neither is filled in, the form says **Enter the printer's IP or its serial number.**

- With the IP, the app reads the serial from the printer and saves it on the printer.
- With the serial alone, the app finds the printer by the announcement it sends every 10 seconds. That needs the server, or the connector, on the same network segment. A container on a bridged network doesn't hear it (use `network_mode: host`, see [Connector setup](Connector-Setup.md)), and neither does another subnet, so give it the IP. If it can't be found, **Test** and **Save** say **The printer's announcement wasn't heard** and ask for the IP.
- With both, the IP is where it starts, and the app follows the printer by its serial when its IP changes.
- A printer you picked already has its own serial. The IP is then optional, unless it has none yet. A printer with no serial says **This printer has no serial number yet. Enter its IP.**

The serial number belongs to the printer. Its page shows it, read-only, while Bambu LAN or Bambu Cloud gives it.

One integration is one printer, so add one per Bambu printer. To link it to another printer later, press **Edit** and pick another **Printer**. The one it had stays, unlinked. Removing the integration keeps the printer. The access code is stored encrypted and never logged.

### Hub on another network

A hub on a server can't reach a printer in your workshop. A computer on the printer's network reads it through its connector. Under **Reached from**, pick that computer. It needs **Reach printers** switched on, on its page, whose **Set up in Integrations** opens this form with the computer already picked. **Test** and saving go through that computer, so it must be online. See [Integrations](Integrations.md#reach-through-a-computer) and [Connector setup](Connector-Setup.md).

To move a printer you already added, press **⋯**, then **Edit**, pick another **Reached from** and press **Save changes**. Saving a move doesn't ask the printer anything, as long as **Printer** stays the same: the old place closes its connection and the new one connects. If the new place can't connect, the printer shows **Offline**, and you can move it back the same way.

A Bambu printer takes only a few connections at once. While the old place holds one, **Test** from the new place may say the printer takes no more connections. Save anyway. A computer that has lost the hub keeps reading its printer until it hears of the move, so connect it to the hub again, or stop its connector.

## With Bambu Cloud, or alone

- **With a Bambu Cloud account** that has the same printer, the two are **one printer** in the app, matched by serial. Bambu LAN gives the live status, Bambu Cloud the history. Each print is recorded once, whichever source sees it first. A print sent through the cloud carries the cloud's task id, and any other print is matched by its start time. A print Bambu LAN recorded as **Unknown** takes its outcome from the cloud at its next sync; if it succeeded, its grams stop being estimates.
- **Alone**, with no Bambu Cloud account or a printer that isn't on the cloud, Bambu LAN brings in the printer, its AMS, its live status and its prints by itself. There is no history then: a print that ends while the app isn't running is missed. Keep the app running (a server, a NAS) to catch every print.

To stop recording this printer's prints while its live status goes on, switch off **Record prints** on its line in **Prints → Settings → Sources**. The **Prints sources** button on its block opens the line. See [Prints settings](Prints-Settings.md#record-prints). A Bambu Cloud account with the same printer still brings its prints in, until you switch off that account's line too.

To choose which of this printer's prints raise an alert (finished, failed, cancelled or unknown), **Edit** that line and tick the boxes under **Alerts**. See [Alerts for a printer's prints](Sources-and-Sync.md#alerts-for-a-printers-prints).

## What it reads

The printer pushes each change over its local connection, and the app shows it within about a second: a swapped tray, a print that starts or ends, a connection that drops. The app also reads on a timer, every 3 seconds during a print and every 15 seconds otherwise, in case a report is missed. Through a connector it is the same, plus the time to reach the hub.

| What | How |
|---|---|
| **Live status** | State, progress, time left, layer, nozzle and bed temperatures (and the chamber where the printer has a sensor), every AMS slot and the spool on the back with its material, colour, RFID tag and the filament preset set for it, and each AMS's [humidity and temperature](#ams-humidity-and-temperature) and whether it is [drying](#ams-drying) |
| **Prints** | The title, plate, start and outcome. A print stopped on the screen or in the app is **cancelled**. Any other stop is **failed**, with the printer's error code, such as `0300-8001`, which Bambu's wiki explains. A print the app didn't see end is **Unknown**: see [With the next print already running](#grams) |
| **Grams** | The printer reports none. See [Grams](#grams) |
| **Spools** | A Bambu spool's RFID tag is learned by the app's spool the first time that slot is charged to it, or when you load a spool that fits the slot's reading and has no other tag into it. After that, a print from that spool charges it for sure |
| **Loaded spools** | See [Loaded spools](#loaded-spools) |
| **Accessories** | Each time it connects, the printer lists its parts. The app keeps the ones the printer shows as its own units, such as an AMS, with their serial number and firmware. Its boards and toolhead are left out. An AMS that isn't an accessory on that printer yet raises an alert with **Add**. See [Accessories the printer reports](Accessories.md#accessories-the-printer-reports). Checked on a real A1 with an AMS 2 Pro and an AMS Lite |

### AMS humidity and temperature

| Unit | What the app shows |
|---|---|
| **AMS 2 Pro**, **AMS HT** | Humidity as a percentage, and the temperature |
| **AMS** | The printer's humidity level, **1 of 5** (wet) to **5 of 5** (dry), and the temperature |
| **AMS Lite** | Nothing: it has no sensor |

They are in the [live status](Printers.md#live-status), on the dashboard and the printer's page. What the **AMS 2 Pro** and the **AMS Lite** send is checked on a real A1. The **AMS** and the **AMS HT** are not checked on real hardware.

### AMS drying

An **AMS 2 Pro** or an **AMS HT** can dry its filament. While it does, its section of the [live status](Printers.md#live-status) says **Drying** and the time left, such as **3h 20m left**, next to its humidity and temperature. A unit that isn't drying shows nothing about it. The app only reads this: you start and stop drying on the printer's screen or in Bambu's apps, and the app keeps no history and raises no alert.

- **The target temperature** comes in front of the time (**55°C · 3h 20m left**) when the printer tells it. An **A1** doesn't: it gives the time left and the temperature inside the AMS now.
- **While printing,** an **A1** with an **AMS 2 Pro** doesn't offer drying.

Checked on a real A1 with an **AMS 2 Pro**. The **AMS HT** and other printers are not checked on real hardware.

### Grams

The app reads the print's 3MF from the printer and takes the slicer's grams per filament, on the AMS slot each filament was printed from. A cancelled or failed print gets those grams times the share of the layers it reached, marked **estimated**.

- **When it reads the file.** Once the printer has all of it: a print sent through the cloud is still downloading to the printer when it starts. If the file isn't there yet, the app tries again 10 s, 30 s and 1 minute later, then every 5 minutes while the print runs, and once more when it ends.
- **After a restart.** A print that ended while the app (or the connector) wasn't running still gets its grams: the app was following it, so it reads the file when it connects again. The printer shows **Offline** for the few seconds that takes. A printer that has sat finished since an earlier print isn't read again.
- **With the next print already running.** If the app is back only after the next print has started, the earlier print's outcome is **Unknown**: the printer keeps no record of how it ended. It still gets its grams from its own file, as long as the note the printer keeps beside the file is still that print's (printing the same file again replaces it). The grams are the file's whole total, marked **estimated**, and they wait in [Filament review](Filament-Review.md) under every level: set what was really used, and [correct the outcome](Prints.md#a-print-with-an-unknown-outcome). The next print is followed meanwhile, so the earlier one shows up about a minute later. If the app had last seen it at 100%, it is recorded as **Success**. A print that both started and ended while the app was off is never seen.
- **Prints with several colours after a restart.** The app takes each colour's slot from the note the printer keeps beside the file. A print started from the SD card may have no note: if its grams can't be put on a slot for sure, they wait in [Filament review](Filament-Review.md).
- **How long it takes.** While the printer prints it sends the file slowly, about 180 KB a second, so a 10 MB file takes about a minute. Only the first read that works counts.
- **When it can't read it.** The grams come from the project's plate, then from the same print in [Bambu Cloud](Bambu-Cloud.md#print-history-and-spools) if you have that source too, at its next sync. Failing both, the slot waits in [Filament review](Filament-Review.md) as **Unknown** grams, never as 0 g.
- **Why it couldn't.** The log says so once per print: **bambu job file not read** and the reason. That is `not_found` with the paths it looked in, `refused` (the access code), `unreachable`, or `unplaced` (the file has grams the app couldn't put on a slot). On a connector the line is in the connector's own log, and the hub's [Logs](Logs.md) say it too.

### Loaded spools

The printer says what is in each tray, also when idle, so the app loads the spools itself. It picks the tagged spool, or the only spool of exactly that material and colour, and of the tray's filament preset when the spool has one. Where several fit, it suggests one for you to accept and loads none. A spool without a Bambu tag is known only by the material, colour and filament preset set for the tray on the printer or in Bambu Studio: give the spool the same colour in the app, or use **Add as a new spool** on the slot. When you swap a spool, empty the tray, or set the tray to another preset, the spool that was there leaves the slot, also one you picked.

The printer names the tray's preset by Bambu's filament id, such as `GFA00` for Bambu PLA Basic or `GFL99` for Generic PLA. The app knows the id of each filament preset in your Catalog from the slicer's preset files. A preset of your own takes the id of the preset it is based on unless it has its own, as Bambu Studio does. Presets imported before 6.5.0 get their id at the next check of the slicer's presets, without a review. Bambu spools were checked on a real A1 with an AMS 2 Pro (`GFA01`, `GFA19`). A spool without a tag set to a preset is not checked on real hardware yet. A tray read with no spool for 2 minutes raises the alert **Slot without a spool**. **Read from printer** on that card, or **Sync** on **Filament**, asks the printer for a full report at once, directly or through a connector. The spool on the back is the slot **External spool**, and an AMS HT is a **Single-slot unit**. See [Loaded spools](Printers.md#loaded-spools).

## Common tasks

### Get live status for a printer that is on Bambu Cloud

1. Add the printer's [Bambu Cloud](Bambu-Cloud.md) account, if you haven't.
2. Add **Bambu Lab printer (LAN)**. Under **Printer**, pick the printer that came from the cloud.
3. Enter the IP and the **Access code**, press **Test**, then **Add**.
4. Switch on **Live status**.

### Use a new access code

1. On the printer's block, press **⋯**, then **Edit**.
2. Type the new **Access code**, press **Test**, then **Save changes**.

## Related settings

- **Prints → Settings → Sources** holds **Record prints** and the review level for this printer.
- **Printers → Printer page → Loaded spools** lets you set a spool by hand.

## Limits and tips

- It never controls the printer.
- A print that ends while the app is off is missed. Keep the app running.
- Only one integration per printer. Link a second source to the same printer instead of making a copy.
- Keep the access code private. Anyone with it and network access can read the printer.

## Problems and fixes

| What you see | What to do |
|---|---|
| **Sign-in required. Check the credentials.** | The access code is wrong, or the printer made a new one. It does that when LAN Only mode is switched and on a reset. Copy it again from the screen |
| **The vendor service can't be reached.** | Check the IP on the printer's screen and that the server's computer reaches it. In Docker, use the IP and a network the printer can be reached from |
| **The printer answered but takes no more connections.** | A Bambu printer takes only a few at once, and others hold them: Bambu Studio, another app, or another computer or server running 3D Maker Suite. Close one, then try again. If you are only moving the printer to another computer, **Save changes** works without it, see [Hub on another network](#hub-on-another-network) |
| **The printer's announcement wasn't heard, so it can't be found by its serial number.** | You gave the serial alone, and the server or connector doesn't get the printer's announcement: a container on a bridged network, another subnet, or a firewall. Enter the printer's IP |
| **Offline** on the dashboard | The printer is off or out of reach. A printer that goes away during a print raises a **Printer offline** alert |
| No grams on a print, or **grams unknown** | The print's file couldn't be read: see the **bambu job file not read** line in the [Logs](Logs.md) for why. A print started from the SD card may have no file the app can find. The grams come from the project's plate or the Bambu Cloud print at its next sync. To fill an older print, run a Bambu Cloud sync over its dates. To correct a wrong print, open Bambu Cloud's **Review and import a period…** over its date: see [Correct a Bambu LAN print from the cloud](Bambu-Cloud.md#print-history-and-spools). Otherwise type them in [Filament review](Filament-Review.md) |
| **Enter the printer's IP or its serial number.** | Fill in one of them |

## Related pages

- [Integrations](Integrations.md)
- [Bambu Cloud](Bambu-Cloud.md)
- [Printers](Printers.md)
- [Filament review](Filament-Review.md)
- [Connector setup](Connector-Setup.md)
