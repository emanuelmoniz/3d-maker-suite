# ADR-0015: Every printer: live status, automatic prints and spool usage from any brand

- Status: Accepted (after the Plan 6.0.0 Step 1 spikes, see Spike results). Revised 2026-11-14 against 5.6: prints are recorded at once, the spool chain keeps today's matcher, the review policy has a shape, and printer alerts are in.
- Date: 2026-10-27

## Context
Bambu Cloud is the only source that fills data in on its own (ADR-0006): prints through `PrintHistorySource`, spools through `SpoolInventorySource`, and spool usage through those two. A Prusa, Klipper, OctoPrint, Elegoo or Creality user, and a Bambu user who doesn't use the cloud, logs every print by hand. The app should be the one place where prints arrive from the printer systems people really use, with live status and grams per slot, so spool usage follows.

Requirements from the 2026-10-27 discussion:
- Prints are recorded automatically, and the dashboard shows what each printer is doing now.
- The first wave covers the most used systems; more come in later minors.
- When a printer can't say which spool it used: a loaded spool per printer slot, Spoolman, and an option to review every print.
- A hub on a VPS (ADR-0014) must reach printers that sit on a LAN.
- Printers with no network keep the manual flow.

### Which systems people use
Nobody publishes counts per protocol, so each brand's share is mapped to the protocol its printers speak. The numbers are estimates; the order matters, not the digits.

| Brand | Share | Protocol |
|---|---|---|
| Bambu Lab | 37% of entry-level shipments in 2025 (Context); ~20–25% of desktop units (printingxyz 2026) | Bambu Cloud (done), LAN MQTT |
| Creality | ~25–30% (printingxyz) | K1/K2/Hi/Ender-3 V3 stock: Creality OS websocket; rooted: Moonraker; older Marlin machines: no network, OctoPrint only |
| Elegoo | ~15%, much of it resin | Neptune 4: Moonraker; Centauri Carbon and resin: SDCP |
| Anycubic | ~12%, much of it resin | closed cloud and MQTT (the Rinkhals mod adds Moonraker) |
| Prusa | ~4–5% | PrusaLink (MK4/S, Core One, XL, MINI); MK3S through OctoPrint or PrusaLink on a Pi |
| Sovol, Qidi, Snapmaker U1, Voron, RatRig | ~10–15% together | Moonraker |

- OctoPrint: 66k (7 days) / 91k (30 days) opted-in instances at the last public count, with 0.7–1M real installs estimated by its maintainer. Old figures.
- Home Assistant: PrusaLink is on 2,911 installs; OctoPrint on ~1.5% of ~712k installs.
- Prior art: 3D Print Log's open-source `printlog-bridge` picked the same order: Moonraker, Bambu LAN, PrusaLink, then OctoPrint, Elegoo SDCP, Creality stock, Anycubic, FlashForge, Duet.

Sources: [Tom's Hardware on Context's data](https://www.tomshardware.com/3d-printing/tariff-fears-caused-a-surge-in-entry-level-3d-printer-sales-chinese-companies-accounted-for-95-percent-of-entry-level-machines-shipped-globally), [tt3dprint](https://tt3dprint.com/bambu-lab-overtakes-creality-top-budget-3d-printer-2025/), [printingxyz](https://printingxyz.com/stats/3d-printer-sales-by-brand/), [OctoPrint on Wikipedia](https://en.wikipedia.org/wiki/OctoPrint), [HA PrusaLink](https://www.home-assistant.io/integrations/prusalink/), [HA OctoPrint](https://www.home-assistant.io/integrations/octoprint/), [printlog-bridge#102](https://github.com/HoffmanEngineering/printlog-bridge/issues/102).

## Decision

### Waves
- **6.0.0:** Moonraker, Bambu LAN, PrusaLink, OctoPrint. Moonraker covers the most brands with one adapter. OctoPrint is the only route for the large base of Marlin printers without a network.
- **6.x:** Creality stock websocket, Elegoo SDCP.
- **Later:** Anycubic, FlashForge, Duet, a Home Assistant bridge.

Each one is an adapter package in `packages/adapters/<id>` (ADR-0003), configured with a host and its key or access code (secrets per ADR-0005).

**Integration kind `host`, new:** an address on the network and its key. `local`, `server` and `worker` name a slicer install, and the code reads "not `cloud`" as "a slicer" in 20 places; a `host` source is enabled, synced and listed on the Sources tabs as an account is, except printers (amended in 6.0.0 Step 17): a printer on the network (`host` with a live status) is **one printer, linked when it is saved**, a new one from what it says or one you have that no other network source is. It has no printers sync, line or schedule; Moonraker, PrusaLink and OctoPrint name no serial, so a sync could never match a printer added by hand. Saving asks the printer what it is (`tryOut`, through its machine when it has one): nothing is saved if it doesn't answer. Spoolman is a `host` too. A printer reached through a connector is the same kind, with the device in its config.

**Discovery:** printers are added by host or IP. In 6.0.0 the Bambu adapter also listens for the printer's own broadcast (SSDP, no dependency): it finds the printer and follows it by serial when its IP changes. It doesn't reach a server in a bridged Docker network, so the host field stays. mDNS (Moonraker, OctoPrint, PrusaLink) comes in 6.x: it needs a dependency.

### Printer status and the job tracker
- A new optional capability on `IntegrationInstance`: **`PrinterStatusSource`**. It returns a snapshot per printer: state, job file, progress, ETA, current layer, temperatures and slots (material, colour, RFID or spool id when known). An adapter can poll or subscribe; the server calls it the same way.
- One **job tracker in core** watches the snapshots. idle → printing → finished, failed or cancelled becomes an `ExternalPrint` (the existing `externalPrintSchema`, which gains the spool a printer named per slot and an estimated mark on grams), which then goes through the existing upsert and dedupe. Adapters stay thin and the state logic is written once.
- Adapters that also have history (`PrintHistorySource`: Moonraker, Bambu Cloud) backfill the prints that ended while the app was off.
- The tracker keeps a job's file and ids from its first messages: the message that ends a job often has neither (Bambu LAN, Moonraker after a cancel).
- **The tracker remembers what each slot held (amendment, 6.6.0 Step 11).** A spool that runs out mid-print leaves its tray empty, so the printer no longer describes it, and a restart lost a slot described after the last save. The tracker now keeps each slot's last description per printer, also between jobs (an empty tray erases nothing), and saves it with the job's slot descriptions whenever one changes. A slot the job used but never saw described gets the material, colour and preset remembered for it, never its tag or library spool, so it waits in Filament to review with its colour instead of being charged on a memory.
- OctoPrint is read through its push socket: its REST job looks the same after a cancel as before a print. A cancel raises both `PrintCancelled` and `PrintFailed` there; it is one cancelled print.
- An adapter never logs a raw printer message: Bambu's local feed also carries the access code when another client asks for it.
- **A print recorded automatically is written when it ends, never held back.** Until 5.6 an automatic Bambu Cloud sync held a print with no sure spool or project and read it again from the cloud's history at review time; PrusaLink and OctoPrint have no history to read it from. So the print is written at once, its project linked by title or left empty, and a slot without a sure spool waits in **Filament to review**. Bambu Cloud's automatic sync follows the same rule, so one printer on cloud and LAN has one behaviour. Review and import by hand stays as it is.

### Live status
- The latest snapshot per printer lives **in memory only**. Nothing is stored as telemetry history.
- The server pushes it to the web app over SSE, the same channel pattern as ADR-0014. The dashboard shows a card per printer: state, progress, ETA, temperatures.
- **Monitoring (amended in 6.0.0 Step 18).** The Printers list shows a display-only **Monitoring** column and a printer's page a **Connection** section, both from the same snapshots: not monitored (no source, or a paused integration), synced only (its enabled sources give no live status, Bambu Cloud alone; 6.1.0 Step 3b), the printer's state, offline, machine offline (its connector is away), or source error (the source refuses its key or sign-in; any other failure of the source reads offline). A printer with several sources shows the best one. It isn't sortable or filterable: the status is in memory and the list is queried from the database. The Connection section shows no secret, only that one is set, and the host only to `integrations.manage`.
- **Spool units (amendment, 6.4.0 Step 12).** A snapshot may carry `units[]`: what each spool unit measures inside, as `humidityPct`, or `humidityLevel` (1 wet to 5 dry) for a unit that gives no percent, and `temperature`. `id` is the unit's number as its slots are numbered (128 and up: the single-slot unit's slot). Only units that measure something are listed. Live status only: nothing is stored and no alert reads it. Bambu LAN fills it from each AMS's `humidity_raw`, `humidity` and `temp`; a 0 is not a measurement (an AMS Lite sends `"5"`, `"0"`, `"0.0"` with no sensor).
- **Drying (amendment, 6.5.0 Step 12).** A unit may also carry `drying: { remainingMin, targetTemperature? }`, set only while it dries; read only, the app never starts or stops a cycle. Bambu LAN takes `remainingMin` from the unit's `dry_time` (minutes left, 0 otherwise) and shows nothing for a time past 24 h, which no cycle can have. The target is `dry_setting.dry_temperature`, which Bambu Studio reads and the A1 (firmware 01.09.00.00) does not send. The drying state in bits 4-7 of `info` is not used: `dry_time` is enough.
- **Modules (amendment, 6.4.0 Step 13).** A snapshot may carry `modules[]`: the parts the printer reports that can be accessories, each with `type` (the accessory type to suggest, "AMS"), `name`, `serial` and `firmware`. Not the printer's own boards. Bambu LAN fills it from the `get_version` reply it already asked for at each connect: the modules with `visible: true` other than `ota` (the printer itself), named by `product_name` without its unit number ("AMS 2 Pro (1)" → "AMS 2 Pro"), firmware `sw_ver`. On the A1 that leaves its AMS; `mc`, `th` and `esp32` are hidden. A connector sends it inside the status it relays, so no new hub operation (ADR-0014). The hub suggests a module that isn't an accessory on that printer with one `accessory_found` alert per serial; nothing is created or installed without a person.
- **Which unit (amendment, 6.4.0 Step 15).** A slot and a module may carry `unit`, the spool unit it belongs to, as `units[].id`; a slot without one is the printer's own (Bambu's back spool). The live status card shows each unit on its own, named after the accessory with the module's serial. Bambu LAN takes a tray's unit from its AMS id, and a module's from the number after the slash in its `get_version` name (`n3f/0`, `ams_f1/0`). Live status only: the job tracker doesn't keep it. Another change of this step: the hub stores its trackers when a job file's grams arrive too, not only when a job starts or ends, so a restart that never closed the app keeps them.
- **Read on change (amendment, 6.0.0 Step 19c).** A `PrinterStatusSource` may have `onChange(listener)`, which an adapter whose printer pushes (Bambu LAN, from its MQTT reports) calls when its snapshot changed, not for the read time alone, and on connect, close and a refused key. The server and the connector then read that source at once instead of waiting for the timer: at most one read per second per source, and a change during a read gets one more read after it (`createReadGate` in core). The timer stays as the fallback at its usual pace, and a source without `onChange` (Moonraker, PrusaLink, OctoPrint) is read on it as before. A source that stops, is paused or moves to another machine is unsubscribed.
- **Read now (amendment, 6.4.0 Step 11).** A `PrinterStatusSource` may have `readNow()`, named by the adapter's `readsNow`: it asks the printer to report everything again and resolves once it has (Bambu LAN: `pushall`, answered by a full `push_status` with `msg` 0, 10 s at most; not connected is `unreachable`). The user asks for it (**Read from printer**, and **Sync** on Filament); nothing sends it on a timer. The status that follows is handled as any other, so the spool matching runs as it always does. PrusaLink, OctoPrint and Moonraker have none.
- **Connection limit (amendment, 6.4.0 Step 15c).** A Bambu printer takes only a few connections: at its limit the A1 accepts TCP on 8883 and never finishes the TLS handshake. Bambu LAN says `busy` (an `IntegrationError` code of its own) when TCP connected and the sign-in didn't go through, in a test, a listing and a read now (409 `printer_busy`); nothing answering stays `unreachable`, and a printer signed in to that sends no report too. A Test of a printer a live feed already reads answers over that feed (Step 15). Saving a linked source's move to another machine never asks the printer: only a new source, one with no link yet, or another printer pick does. The old place's feed stops on save and the new place retries until the printer has room.
- **No printer control.** Nothing pauses, stops or starts a print.

### One printer, several sources
A Bambu printer can come from Bambu Cloud and from Bambu LAN. Sources are matched by serial: the printer keeps the source that brought it in, and a later source of the same serial is linked to it (`printer_sources`) when its printers sync, or a printer on the network when it is saved, never imported as a second printer. **The serial belongs to the printer** (6.0.0 Step 17): a source that names its printer by serial (Bambu LAN, a `serial` config field) reads it from the printer it is linked to, and one the printer gives (its certificate) is written to the printer at save. The printer page shows it read-only while such a source, or the account that brought the printer in, gives it. **The name belongs to the printer too** (6.1.0 Step 10b): a network source no longer stores `config.name`. The create body's `printerName` names a *new* printer; a printer you pick keeps its own name, and a PATCH can't rename (migration 0138 removes the stored name from linked sources). Live status comes from LAN, history from the cloud. Prints are deduped per printer: by the cloud's task id, which the LAN feed carries for a print started through the cloud, else by start time within **60 seconds**.

**Bambu LAN works alone.** It needs no Bambu Cloud integration and no cloud-bound printer: the printer, its slots, live status and prints come from the LAN source. Without the cloud there is no history, so a print that ends while nothing watches is missed, as with PrusaLink and OctoPrint. A print started over LAN has no cloud task id; its start is when the tracker first saw it.

### Grams
The first that answers wins:
1. what the printer reports;
2. the slicer totals in the job file's header (G-code or 3MF);
3. the slice result of the matched project plate;
4. the same print in the printer's other source (amended in 6.3.0 Step 8h, below);
5. the review queue: the slot waits as "grams unknown".

| System | Grams of a finished print | Grams really used when cancelled or failed |
|---|---|---|
| Moonraker | its history: the file's totals per tool | **reported**: the length really extruded, against the file's totals |
| Bambu LAN | the job's 3MF on the printer (`slice_info.config`, per filament, with the slot) | not reported |
| Bambu Cloud | the cloud's sliced weight per slot | not reported |
| PrusaLink | the job file's header | not reported |
| OctoPrint | the job file's header (its own analysis has length and volume only) | not reported |

A cancelled or failed print whose printer doesn't report the grams really used gets the file's or the plate's total × the progress it reached, marked **estimated**. Progress is the share of the material, not of the time: on Bambu the layer reached over the layer count (or the job file's G-code summed up to that layer), never the printer's percent, which counts preparation and said 40% when 16% was extruded. A usage keeps where its grams came from.

**When the file is read, the twin, and no grams (amendment, 6.3.0 Step 8h).** Print #623, a cloud-sent A1 print recorded by Bambu LAN through a connector, got 0 g:
- **Bambu LAN reads the job file once the printer has all of it,** and keeps trying until it reads. That is when `gcode_file_prepare_percent` is 100 or the job runs. After a failed try it tries again 10 s, 30 s and 1 min later, then every 5 min while the job runs. A `.3mf` that isn't a whole zip yet counts as not there.
- **The file name is kept for the job.** The end message clears `gcode_file`, so the end waits for one last try under the kept name. Reads return the job as it was until that try settles. The print keeps the end message's time.
- **FTPS gives up after 30 s with nothing received,** not after 60 s for the whole file. The A1 sends about 180 KB/s while it prints, so an 11 MB file takes about a minute. The old limit also left the read pending for good, which stopped every later read on that connection.
- **A job without grams says why, once.** The reasons are `not_found` (with the paths tried), `refused`, `unreachable` and `unplaced` (no total could go on a slot). The source logs it as `info` and puts it on the end snapshot as `job.fileUnread`. A connector sends it with the print, and the hub logs it too. Never the access code.
- **Rule 4, the twin.** When a print from one source is the same print as one another source of the printer stored (ADR "One printer"), the stored print isn't written again. The twin's per-slot grams fill the stored print's slots that have none, matched by slot. It never overwrites grams that came from the printer, the file or the plate, nor a person's. The grams it brings keep their own source, and the printer's own grams become `gramsSource` `cloud` (Bambu Cloud's sliced weight). A filled slot waits again, also one the review level had dropped, and the next re-match charges it or suggests a spool. A ranged Bambu Cloud sync fills prints stored before.
- **Rule 5, no grams is not 0 g.** `print_filament_usages.grams` is nullable (migration 0148, which turned the 0 g waiting rows of integration prints into null). Such a slot waits in Filament to review under every review level, also `never`, and a person types the grams to assign it. Costs and stats leave it out and count it (`unknownSlots`), as they count unpriced grams.
- **Rule 4 in a review (amendment, 6.4.0 Step 7).** A review of a source's prints keeps the twin instead of dropping it, so a wrong print can be corrected from the other source's data. The row is on the stored print (`raw.id`), its slots aligned by AMS slot (a slot the source lacks is kept; one without grams is left out), with the stored start time, so it never differs. Skip is preselected and it is never `auto`: it doesn't count as waiting, and no automatic run applies it. **Update** writes through `printImport.update`, and the grams it brings are `gramsSource` `cloud`. An automatic run is as before: the twin is dropped and its grams fill empty slots. The other source's id is not stored on the print: the twin is found again by `samePrint`, and an updated print is identical on the next review. The plate is not a print column and is not compared.

**A job that ended while nobody watched (amendment, 6.4.0 Step 15b).** Print #644 ended while the app restarted. After an end the A1's report names no file and no tray; it keeps `task_id`, `subtask_id` and `subtask_name` (`fixtures/lan/SOURCE.md`).
- **The caller says which jobs it still follows.** `PrinterStatusSource.readStatus(open?)` gets the tracker's active jobs that have no grams yet, from the server or the connector that reads. Other adapters ignore it.
- **Bambu LAN reads the file only for one of them.** When the first state it sees is already `FINISH` or `FAILED` and its `task_id` (without one, its name) is an open job's, it reads that job's file by the name the tracker kept, else `<subtask_name>.3mf`. Until that one try settles the printer reads `offline`, which keeps the job open. A printer that has sat finished has no open job, so a restart downloads nothing.
- **The slots without the start command** come from the printer's own note, `/cache/<plate>_<subtask_name>.bbl`, with the plate from the 3MF, and only when its `subtask id` is the report's. Its `ams mapping` places a multicolour job's totals and names the job's slots, also for a job first seen while printing. Without the note, a total that can't be placed is dropped as before and waits in the review.
- **Rejected:** listing `/cache` to find the note (13 s on the A1); reading the last file on every connect.

**A job gone with the next one on the printer (amendment, 6.4.0 Step 15d, migration 0155).** An app back only after the next print started closed the earlier job from the last progress it had saved, almost always as **failed**, and read no file. Checked on the A1: the report names only the current or last job, `/cache` holds each job's file and note, written at its start, and the printer's logs are encrypted. Nothing says how an earlier job ended (`fixtures/lan/SOURCE.md`).
- **A fourth outcome, `unknown`.** A job gone with no end state is a success at 100% and `unknown` below it, on every adapter, watched or not. Its partial measured grams are dropped, and its duration too when the last read of it is over 60 s old (estimated from the grams instead). `fillGrams` gives it the file's or plate's whole total, marked estimated.
- **Its slots wait under every review level,** as unknown grams do: under **Never** a whole total would otherwise be charged for a print that may have failed. A success rate leaves it out.
- **The tracker holds it while its file is read.** `PrinterSnapshot.earlier` (`id`, `reading`, then `slots` and `totals`, or `fileUnread`) names a job from `readStatus(open)` that the snapshot no longer shows. `TrackerState.earlier` keeps that job, the next one is tracked at once, and the print is written when the read ends or the source stops speaking of it. Offline keeps it. One per printer. It is saved with the trackers (`trackerMark`), which now also saves a job replaced by another in the same phase. A connector carries `earlier` in the snapshot, so no new hub operation (ADR-0014).
- **Bambu LAN reads it only with proof.** An open job with an id that the report doesn't show: its `.3mf` by the kept name, the plate from it, then `/cache/<plate>_<name>.bbl`, whose `subtask id` must be that job's (a reprint of the same name replaces both). One try. Downloads on a feed run one at a time. A job with no id (sent over LAN) is never read.
- **A new `task_id` without its start command starts a fresh job** in the adapter, so after a dropped connection a print can't take the one before's file and totals.
- **A later source corrects it** (`printRows`, automatic runs): the source's own history sets outcome, failure reason, duration and the measured grams of the waiting slots, although a history run otherwise only adds prints; the other source's copy (rule 4) sets outcome and failure reason, and on a success the waiting file grams stop being estimates. An outcome a person set stays.
- **Rejected:** keeping success or failed with a "not confirmed" mark (stats would count a guess, and every place that shows an outcome would need the mark); not recording the print until someone says how it ended (a new queue, and the filament missing meanwhile); delaying the new job's tracking until the earlier file is read.

### Which spool
The first that answers wins:
1. the printer says: AMS or CFS RFID, the Spoolman spool a Moonraker job names. A spool learns its tag the first time a slot with it is charged to it (a sure match, a loaded spool, a person's pick in the review, a spool changed on a line of the print's form, or a fitting spool loaded into a slot read by its tag); the latest charge wins, so a wrong pick is mended by the next. An edit on the print's form names each line by its id, never by its slot, and the line keeps its slot, tag, material and colour (amended in 6.5.0 Step 11b: the form sent each row's place as its slot, so a save moved a tray's tag to another spool);
2. the **loaded spool per printer slot**, which the user sets on the printer page, or the printer loads by itself (amended in 6.0.0 Step 19b, below). One whose material differs from what the printer reported for the slot isn't sure; nor, when it was loaded under a reading, one whose colour differs from the slot's at the print's start, unless that is the very reading it was loaded under (amended in 6.5.0 Step 12d);
3. a sure material + colour match, as Bambu Cloud prints are matched today (`matchPrint`);
4. the review queue (Filament to review): a `print_filament_usages` row with `spoolId` null, as today.

**Loaded by the printer (amendment, 6.0.0 Step 19b).** A printer that reports what is in each slot no longer needs a spool picked by hand. Any adapter that fills the live slots gets this, also through a connector. The slot numbers are any the adapter reports (0-255): Bambu's back spool is 254, an AMS HT 128 and up. A snapshot flag (`physicalSlots`) says the slots are what is physically loaded and the list is complete (Bambu LAN). While a printer is online, the server works out each reported slot against the database:
- A tag or library spool match is loaded by the printer, from any other slot, replacing any spool there, also one the user set.
- A spool the user set stays otherwise. A material mismatch is handled at print end, as before. *(Superseded on physical slots by 6.5.0 Step 12d, below.)*
- One sure material + colour match among spools not loaded elsewhere is loaded, for physical slots only. A job file's colours (Moonraker) say nothing of the spool.
- Several fit: a suggestion in the live status, accepted with one click as the user's.
- A tray that went empty unloads a spool the printer loaded, never one the user set. *(Superseded by 6.5.0 Step 12d, below.)*

`spools.loaded_by` (`user` | `printer`) tells the two apart. A tag is learned when a slot is charged, and when a spool that fits the slot's reading and has no other tag is loaded into it (amended in a 6.5.0 dev fix), so a wrong load never teaches a tag.

**A swapped spool leaves its slot (amendment, 6.5.0 Step 12d).** A spool the user set stayed when the AMS read another spool in its slot (Charcoal under an Ice Blue reading), and the next print was charged to it for sure. Now each load stores the slot's reading (`spools.loaded_reading`: material, colour, tag and library spool as one key, `readingOf`), taken from the live status when the user loads it and when the printer does. On a physical slot:
- The same reading keeps the spool, also one the user set: their word holds for that reading, even when the spool's colour is another.
- Another reading unloads it, and the slot is matched like an empty one in the same pass.
- A spool loaded with no reading (before this step, or on an empty tray) stays only if it fits the next reading exactly (`fitsReading`: material and colour, the tag when both have one), and takes it.
- A tray that went empty unloads any spool loaded under a reading there; one set on an empty tray waits for the spool to go in.
- A fit is exact material and colour, never a near colour: a spool without a tag is known by these two alone, so the user gives it the slot's colour (offered when they pick it) or adds it from the slot.
- Spools of the same material and colour are never loaded by themselves; the slot gets a suggestion. The tag rule is unchanged.

At print end, a loaded spool loaded under a reading is sure only when the slot's reading at the print's start has its colour, or is that reading. A spool loaded with no reading (a printer that doesn't read its slots, Bambu Cloud alone) is held to the material only, as before. A slot read with no spool for 2 minutes raises `slot_without_spool` (Alerts, below).

**The slot's filament preset (amendment, 6.5.0 Step 12f).** Two spools without a tag, of one material and colour and different filaments (Bambu PLA Basic and Generic PLA), couldn't be told apart. The printer also reports the preset set for each slot: Bambu's `tray_info_idx`, the preset's `filament_id` (`GFA00`, `GFL99`), a snapshot slot's `presetCode`. The Catalog's filament presets store the same id (`filament_presets.preset_code`), read from the preset's file through its `inherits` chain at import (a user preset usually has none of its own and takes its parent's, as Studio sends it to the printer). It is an identifier, not a reviewed column: every read of a library writes it by source key (`storePresetCodes`), and the catalog check reads a library once per start while an imported preset has none (`missingPresetCodes`), so presets imported before this step get theirs without a review.
- A spool's preset id is its preset's. A spool fits a slot only when its preset is the slot's, when both are known (`samePreset`): a Generic slot doesn't fit a Bambu PLA Basic spool. A spool on Automatic (no preset), or whose preset has no id, is matched on material and colour as before. This holds in `matchSpool`, `fitsReading` and the twin check (two trays of one colour and different presets are two filaments, both sure).
- The preset is the fifth part of the reading (`readingOf`). A reading stored before this step has four parts and is compared on those (`sameReading`), then rewritten whole, so the upgrade unloads nothing. After that, a tray set to another preset is another reading.
- Print lines keep the slot's preset (`print_filament_usages.preset_code`), like its tag, so `matchPrint` compares the same reading.
- A pick of a spool whose preset isn't the slot's offers `useSlotPreset` on `PUT /printers/:id/slots` (Filament write): the spool takes the Catalog's preset for the slot's id (`presetForCode`: the slicer's system preset first, as user presets share its id, else the oldest). **Add as a new spool** starts on that preset.
- Checked on the A1 only for Bambu spools (`GFA01`, `GFA19`, fixtures); a spool without a tag set to a system or a user preset is an open real-world test.

**Review policy** `never` · `unmatched` · `always` (in the UI: Never · When unsure · Always), set globally and overridden per source and per printer; the most specific setting wins. It applies to prints recorded automatically, from any source.
- **Unsure** means: no spool, a guess among several, a loaded spool that contradicts the printer, or estimated grams.
- `never`: a sure spool is charged, estimated grams too; anything else is written as not tracked and nothing waits.
- `unmatched`: a sure spool with real grams is charged; an unsure slot waits, with the best guess suggested.
- `always`: every slot waits, with its match suggested.
- A suggestion (`suggestedSpoolId` on the usage) **charges nothing until a person accepts it**. Accepting, or picking another spool, books the spool's history once.
- The global level is a preference, a source's is on its `sync_policies` row for prints (set in Prints settings → Sources, ADR-0021), a printer's on the printer. A source with no print history (PrusaLink, OctoPrint) keeps it, and its track-usage switch, on its `printerStatus` row instead; a source with both reads `prints`.
- **Record prints (amendment, 6.1.0 Step 19).** The same row of a network printer has `record_prints`, default on. Off, the tracker keeps running and live status goes on, but `recordPrint` writes nothing, also for a print a connector sends. Mode couldn't carry this: `off` on `printerStatus` stops live status. A source with a history (Moonraker) stops reading it too, and switching back on moves its cursor to now, so the off period stays out unless a person reviews that period.

**A short spool in the review (amendment, 6.6.0 Step 10).** Recorded weights drift, and a spool can run out mid-print. Assign takes an ordered list of spools for one slot: every spool but the last gives all it holds and is marked empty, the last takes the rest; the slot becomes one usage row per spool, sharing the slot (the tag stays on the first). Or `force`: the last spool's weight is corrected up to its share first (a `correction` entry with the print's name), so no weight goes below 0 g, and the person says whether it is empty now; one kept in use stays on offer at 0 g. It is part of charging the print, so it needs Prints write, like Assign. Bulk Assign and Accept suggestions still list a short spool as blocked.

### Alerts
New kinds in the kind catalog (ADR-0016):
- `print_finished`, `print_failed`, `print_cancelled` and (6.4.0 Step 15d) `print_unknown`: event kinds, one per print the tracker saw end or lost; a backfilled one raises none. A cancelled print raised none until 6.4.0 Step 14, which added its kind and a per-source switch for the three (ADR-0008).
- `printer_offline`: a condition kind, raised when a printer stops answering during a print and resolved when it answers. A printer that is off while idle raises nothing.
- `filament_review`: a condition kind with the count of prints with filament waiting in Filament to review (slots until 6.5.0 Step 12d), resolved when the queue is empty. It replaces `sync_pending` for automatic print runs.
- `slot_without_spool` (6.5.0 Step 12d): a condition kind, one per printer, with the count of physical slots the printer reads with no spool loaded for 2 minutes (`AutoLoad.unloaded`, in memory; a slot the user cleared doesn't count). It resolves when a spool is loaded or the tray empties. It needs `printers.loadSpools`.
- `printer_unreachable` (6.0.0 Step 14): a condition kind for a printer reached through a connector, raised when the connector goes offline during a print for as long as `printer_offline` waits, and resolved when the printer answers again. It names the machine: the printer may be fine, the way to it isn't.

### Spoolman, two-way
- An integration of its own. It imports spools, writes usage back after each print, and reads the active spool.
- Each usage it writes carries an idempotency key (print id + slot), so a retry never charges a spool twice.
- **The app's own spool is always charged**, with or without Spoolman.
- **Moonraker reports usage to Spoolman on its own** when its `[spoolman]` is set up. A job that Moonraker reported (it names its Spoolman spool) is not written to Spoolman again. Every other print is: another printer, or a Moonraker that doesn't report to Spoolman.
- Our spool database stays the app's own. Spoolman is a source and a target, not the master.
- **Through a connector (6.0.0 Step 14b):** a hub on another network reaches Spoolman as it reaches a printer there (LAN reach): the connector runs the Spoolman adapter. The import is a live read. The writes are the two of `SpoolUsageTarget` and nothing else: one spool's used weight with the app's marker field for one print-slot key, and one spool of the app's made there (with its vendor, filament and the marker field if missing). The same keys, the same marker: a retry after a lost answer never charges twice. What the hub can't write while the machine is offline waits on the hub (`spool_usage_pushes`), not on the connector. Details in ADR-0014's 2026-11-17 Step 14b amendment.
- **A spool has one link per library** (6.0.0 Step 12b, `spool_sources`). The same roll in Bambu Cloud's filament manager and in Spoolman is one spool. A second library's spool is suggested as the one you have: same material and colour, because each library names a filament its own way. A person confirms that link. Usage goes to every library the spool is linked to that takes it back. Only one library's spools line should track usage (set the weight).

### LAN reach
- A server on the same LAN talks to printers directly.
- A hub elsewhere reaches them through the ADR-0014 connector. The connector gets one new fixed operation: relay status and history for the printer hosts the hub assigns to it. It still never runs a command the hub sends, and it never sends commands to a printer.
- The connector keeps the end of a job until the hub has it, not only the latest status: a print that ends while the hub is away must not be lost on a printer without history.
- **As built (6.0.0 Step 14):** the connector runs the printer's adapter itself, and core's job tracker on what it reads, rather than tunnelling the adapter's HTTP, WebSocket and MQTT traffic for the hub (that needs an allow-list per protocol to stay read-only, and Bambu's MQTT is hard to relay). It posts the latest status, and each print its tracker saw end from a file it keeps until the hub has it. The hub doesn't track a source a connector reads. The printer's keys reach the connector over its paired channel and are kept there encrypted. Spoolman behind a connector came in Step 14b, with the connector's only write (see Spoolman, two-way). Details in ADR-0014's 2026-11-17 amendments.
- **Opt-in (6.0.0 Step 15):** a machine reaches printers only with **Reach printers** on, and spool libraries only with **Reach spool libraries** on; the server checks it on every assignment and relay (ADR-0014's 2026-11-17 amendment). A test before saving (Step 16) through a machine follows the same switch, and the connector checks it itself as well.
- So 6.0.0 builds on 5.0.0.

### Printers with no network
Manual logging from a project plate's slice result, as today.

**A line without a spool on the print's form (amendment, 6.5.0 Step 12e).** A waiting or not-tracked line was invisible on the print's edit form, so **Don't track** couldn't be taken back. `PATCH /api/prints/:id` still takes only lines with a spool in `usages`. A row naming such a line's `id` books it (it keeps its slot, tag, material and colour), `removedUsages` deletes such lines, and a line neither names is kept, so a client that sends only spooled lines loses nothing.

## Rejected options
- **A Home Assistant bridge as the main path:** it needs Home Assistant, and every HA integration names its entities differently. It stays a later adapter for brands nobody else covers.
- **Printer control (pause, stop, start):** safety, and a much bigger scope. The app records; it doesn't drive the printer.
- **Spoolman as the master spool database:** our spool model would depend on theirs, and users without Spoolman would lose features.
- **Storing telemetry history:** a lot of rows for little use. The finished print keeps what matters.
- **Capturing slicer uploads (the app as an OctoPrint host):** covers SD-card printers only half (it doesn't know whether the print ran). Kept in the backlog.
- **Recording prints only, without live status:** the job tracker needs the same polling anyway, and live status was asked for.
- **Holding an automatic print back until it is reviewed** (Bambu Cloud until 5.6): a printer without history can't offer the print again, and two rules (held for the cloud, recorded for the rest) would give the review policy two meanings and make the cloud + LAN dedupe look at held prints too.
- **Charging the matched spool at once under `always`:** a wrong pick needs two correction entries in the spool's history and can raise a false low-spool alert in between. Someone who picks `always` reviews anyway.
- **An alert whenever a printer is offline:** printers are switched off when idle; only contact lost during a print is worth an alert.

## Risks and mitigations
- **Bambu's authorization firmware:** reading status and files works with the access code while the printer stays on the cloud, with Developer mode off (A1, firmware 01.09.00.00). Not tested: LAN Only mode, Developer mode, other models. Step 9 checks LAN Only on a real printer, and the setup docs say where the access code is.
- **Bambu's job file can't be read in part** (FTPS refuses an offset): the whole 3MF is downloaded once per print.
- **PrusaLink is not verified on a printer:** its payloads come from Home Assistant's tests and Prusa's source. A real printer confirms the adapter before it ships.
- **PrusaLink, OctoPrint and Bambu LAN without the cloud have no history:** a print that ends while nothing watches is missed. An always-on server or connector watches; a print first seen half-way is recorded from that point and flagged for review.
- **Vendor APIs change:** real payloads are kept as test fixtures, and an adapter that fails maps to `IntegrationErrorCode` and raises the usual sync alert.
- **Polling load on small printers:** a few seconds while printing, slower when idle, per adapter.
- **Dependencies:** `mqtt` for Bambu LAN, since Node has no MQTT client. Moonraker and OctoPrint use HTTP or Node 22's global `WebSocket`, with no new dependency.

## Consequences
- Plan 6.0.0: the status capability and job tracker, live status, printer alerts, the grams chain, loaded spools, the review policy, four adapters, Spoolman and the connector's printer bridge.
- Bambu Cloud users see a change: an automatic sync records every print, and a print whose title matches no project arrives without one instead of waiting. The CHANGELOG says so.
- `docs/architecture.md` lists `PrinterStatusSource`. The README gets a support matrix of printers and what each one provides.
- The backlog ideas "Live status module", "Spoolman & other integrations" and "Other slicer integrations" are covered by this plan, except the camera snapshot.

## Spike results (2026-11-14)
Scripts and details: branch `spike/printers` (`spike/printers/NOTES.md`, not merged). Fixtures: `packages/adapters/<moonraker|octoprint|prusalink>/fixtures`, `packages/adapters/bambu/fixtures/lan` and `packages/3mf/fixtures/job-headers`, each with a `SOURCE.md`. Windows 11 Pro, Node 24.19.0, Docker Desktop 29.9.2.

| System | Evidence | Hands-on |
|---|---|---|
| Bambu LAN | an A1 with AMS Lite, firmware 01.09.00.00, on the cloud | yes: a finished and a cancelled print |
| Moonraker API 1.5.0, Klipper `282db76` | the `virtual-klipper-printer` image and Spoolman 0.27.1 | real software, simulated printer |
| OctoPrint 1.11.8 | the official image with its virtual printer | real software, simulated printer |
| PrusaLink | Home Assistant's test payloads (XL, firmware 6.1.2), Prusa's OpenAPI spec and firmware source | no |

**1. Payloads.**
- *Bambu LAN:* MQTT over TLS on 8883 and FTPS on 990 answer with the access code while the printer is on the cloud, LAN Only and Developer mode off. A full status is 4.9 KB, then changes about every 2 s (134 B). The cloud's start command is echoed with its task id, the plate and the AMS slot of each filament. A cancel is `FAILED` with `print_error` `0x0300400C`. No grams; the AMS `remain` stayed at 100 through both prints. Another client's answers are broadcast too, the access code among them.
- *Moonraker:* `print_stats.state` is `standby`, `printing`, `paused`, `complete`, `cancelled` or `error`. A history job has the length really extruded, the file's totals per tool and the Spoolman spool it used. Layer numbers are null unless the slicer sends them. Moonraker wrote each job's usage to Spoolman itself.
- *OctoPrint:* `/api/job` has state, progress and the file's length and volume. After a cancel it is empty; the push socket (it works with Node's `WebSocket`) says `PrintCancelled`, then also `PrintFailed` with `reason: "cancelled"`.
- *PrusaLink:* `/api/v1/status` and `/api/v1/job` (204 when there is none); no push, no history. The file `meta` of the spec is not sent by the MK4, XL and MINI firmware.

**Grams when cancelled.** Moonraker: 76.50 of 331.1 mm extruded, 0.23 of 0.99 g, in the history job. Bambu: the printer said 40% on layer 6 of 45; the job's G-code summed to 15.9% (0.69 of 4.35 g); total × percent gives 1.74 g, total × layer 0.58 g. OctoPrint and PrusaLink report nothing.

**2. Slicer totals.**

| Slicer | Where |
|---|---|
| OrcaSlicer 2.5.0-rc | the last 253 bytes: `; filament used [g] = …`, one value per filament |
| PrusaSlicer 2.9.7 `.gcode` | 11 KB before the end, the same keys |
| PrusaSlicer 2.9.7 `.bgcode` | the Printer metadata block at byte 90, not compressed |
| Bambu Studio 02.09.01.70 `.gcode` | the first 300 bytes; only the filaments used, so position is not the slot |
| Bambu Studio `.gcode.3mf` | `Metadata/slice_info.config`, with the slot |

Reading the file: Moonraker's metadata endpoint has the totals already; OctoPrint's download honours `Range`; PrusaLink gives a download link (a ranged read is not confirmed); Bambu's FTPS gives the whole file only (532 KB in 3.5 s).

**3. Dedupe.** The cloud's task id is the LAN's `task_id` in both prints, and the start command's `timestamp` is the cloud's start time to the second. The LAN saw the start 2.3–2.7 s later, `PREPARE` after 4.4–4.7 s, `RUNNING` after 13.3–19.8 s, the end 2.5–3.9 s after the cloud's. Two prints of one model. In 222 synced prints the two closest starts are 106 s apart, so 60 s.

**4. Discovery.** A Bambu printer broadcasts every 10 s on UDP 2021 and 1990 with its IP, serial, model, name and firmware; a `node:dgram` listener reads it; it doesn't answer a search. From source: Moonraker announces `_moonraker._tcp` only with its optional `[zeroconf]`, OctoPrint `_octoprint._tcp`, PrusaLink `_prusalink._tcp`. Node has no mDNS, and multicast doesn't reach a bridged container.

**5. Connector relay.** A stand-in hub in a container that can't reach the printer, a stand-in connector on the host, SSE down and POST up. A snapshot is 271 B: 8.1 KB a minute while printing (one per 2 s), 1.5 KB idle (one per 10 s). A history request from the hub came back in 24–30 ms. After a hub restart mid-print the connector was back 1.0 s after the hub. Same PC, so no real network delay. It held only the latest status, which is why the connector must keep job endings.

**Not tested:** Bambu in LAN Only or Developer mode, a print started over LAN, Bambu models other than the A1, any PrusaLink printer, real Klipper and OctoPrint hardware.
