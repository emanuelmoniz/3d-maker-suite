# Bambu LAN fixtures

Captured 2026-11-14 for ADR-0015 (Plan 6.0.0 Step 1) with `spike/printers/bambu.mjs` and `ssdp.mjs` on branch `spike/printers`, hands-on.

- **Bambu Lab A1 with AMS Lite, firmware 01.09.00.00**, connected to Bambu Cloud, LAN Only Mode off, Developer Mode off.
- MQTT over TLS on port 8883, user `bblp`, password = the printer's access code, topic `device/<serial>/report`. Two read requests were sent on `device/<serial>/request`: `get_version` and `pushall`. Nothing else.
- Two prints of the same plate, sent from Bambu Studio through the cloud: one finished, one cancelled on the printer at 40%.

**Scrubbed.** Serial numbers, RFID tag ids, spool uuids, task, project, profile and model ids are replaced by stable fakes (the same real value gets the same fake). The job's name, file name, download URL and MD5 are replaced, the IP is zeroed. Messages of the `system` and `security` kind are dropped: the first carries the access code, the second the printer's certificate.

| File | What |
|---|---|
| `ssdp-notify.txt` | the printer's discovery broadcast (UDP 2021 and 1990, every 10 s) |
| `version.json` | the answer to `get_version` |
| `pushall-idle.json` | a full status while idle (4.9 KB) |
| `print-1-finish.json` | the finished print, from the cloud's `project_file` command to the first messages after `FINISH`, with the time each arrived |
| `print-2-failed.json` | the cancelled print, the same way |
| `pushall-finish.json` | a full status about 45 min after a finished print, with an AMS 2 Pro (2026-12-03); its job is renamed to the one of `print-1-finish.json` |
| `pushall-drying.json` | a full status about 5 min into a drying cycle on the AMS 2 Pro (2026-12-11), cut to the state and the AMS |
| `job.bbl` | the note beside that job's file, renamed the same way, its size and MD5 not real |
| `two-filaments.3mf` | only a `slice_info.config`, cut by hand to plate 3's two filaments of the job from 26 November |

The two print files keep what a job tracker reads (state, percent, layer, remaining time, ids, AMS, errors); messages that only changed a temperature, a fan or the Wi-Fi signal are dropped.

What they show:
- After the first full status the printer sends only what changed, about every 2 s (134 B on average). A full status comes on `pushall`.
- The cloud's start command is echoed on the report topic: `task_id` (the cloud's task id), `plate_idx`, `ams_mapping` (the AMS slot of each filament) and `timestamp` (the cloud's start time, to the second).
- States: `IDLE` → `PREPARE` → `RUNNING` → `FINISH` or `FAILED`. A cancel is `FAILED` with `print_error: 50348044` (`0x0300400C`); four seconds later `mc_percent` and `print_error` are back to 0.
- The message that ends a job has an empty `gcode_file` and `print_type: "idle"`; the ids are in the messages before it.
- No grams anywhere, and the AMS `remain` stayed at 100 for all four slots through both prints.
- `mc_percent` is time, preparation included: it reached 29% before the first layer. At the cancel it said 40% on layer 6 of 45, when 16% of the filament had been extruded (summed from the job file's G-code).

## AMS humidity and temperature (6.4.0 Step 12)

The AMS Lite of the captures above (`pushall-idle.json`, `info: "1002"`) has no sensor and still sends `humidity: "5"`, `humidity_raw: "0"`, `temp: "0.0"`.

Checked on 2026-12-02 on the same A1, read-only (`get_version`, `pushall`, then 100 s of listening), now with an **AMS 2 Pro** (`n3f/0`, `product_name: "AMS 2 Pro (1)"`, `hw_ver: "N3F05"`, firmware 04.01.21.95; printer firmware 01.09.00.00):

- Its unit: `id: "0"`, `humidity: "2"`, `humidity_raw: "39"`, `temp: "21.8"`, `dry_time: 0`, `info: "2003"` (the low 4 bits are the unit's type: 2 AMS Lite, 3 AMS 2 Pro).
- `humidity_raw` is the relative humidity in percent. `humidity` is a level, 1 (wet) to 5 (dry): not from Bambu's documentation but from the ha-bambulab integration, which turns it round to match Bambu Studio's display.
- The partial reports send the whole `ams.ams` list, every unit with all its fields and trays; only the temperature moved (21.7 / 21.8).
- Not checked: the first AMS and the AMS HT.

## Modules from `get_version` (6.4.0 Step 13)

Checked on 2026-12-02 on the same A1 with its AMS 2 Pro, read-only (one `get_version`). Every module has `name`, `sw_ver`, `hw_ver`, `loader_ver`, `sn`, `product_name`, `visible` and `flag`:

- `ota`: the printer itself (`product_name: "Bambu Lab A1"`, `visible: true`, `sn` = the printer's serial).
- `esp32` (`AP05`), `mc` (`MC02`), `th` (`TH01`): Wi-Fi, main board and toolhead, `visible: false`, empty `product_name`. `esp32` repeats the printer's serial; `mc` and `th` have their own.
- `n3f/0`: the AMS 2 Pro, `product_name: "AMS 2 Pro (1)"`, `hw_ver: "N3F05"`, `sw_ver: "04.01.21.95"`, `visible: true`, its own serial. The `(1)` is the unit's number; `/0` its index.

`version.json` (2026-11-14) has the AMS Lite in the same shape: `ams_f1/0`, `product_name: "AMS Lite"`, `visible: true`. The adapter keeps the visible modules other than `ota` as accessories. Not checked: the first AMS and the AMS HT.

## The job file (Step 8h)

Checked on 2026-11-30 on the same A1, read-only, during a print sent from Bambu Studio through the cloud: one `pushall`, an FTPS `LIST` of `/` and `/cache`, and `RETR` of three files from `/cache`.

- **Where it lands.** A cloud-sent job is `/cache/<gcode_file>`, the sliced `.3mf` named in the report's `gcode_file` (`AMS2Pro-Vertical-Stand-Bracket_Left Bracket.3mf`, 6.3 MB). Beside it is `<plate>_<name>.bbl`, a small JSON that names it as `/sdcard/cache/<gcode_file>` with its size, MD5, subtask id and `ams mapping`. `/cache` keeps older jobs as well: `.3mf` files and `<name>_plate_<n>.gcode` files (prints sent as G-code or started from the SD card). Not checked: a job sent from Studio over LAN.
- **When it is complete.** In `print-2-failed.json` the first `PREPARE` report says `gcode_file_prepare_percent: "0"`, and it is `"100"` once the printer runs (16 s later). In `print-1-finish.json` `RUNNING` came 15 s after `PREPARE`. A file read in the first `PREPARE` reports may still be downloading.
- **How fast it reads.** While the A1 prints, FTPS sends about 180 KB/s: the 6.3 MB file took 36 s, an 11 MB one (26 November, the day of #623) took 52 s and 67 s, and the first reply took 1 to 6 s. The old client gave up after 60 s for the whole download, and the destroyed sockets left its read pending for good, so no later job file was read on that connection. It now gives up only after 30 s with nothing received.
- Both `.3mf` files open as zips and give their totals (244.37 g and 87.58 g, one filament each). A name that isn't there answers `550`.

## After a print ended (6.4.0 Step 15b)

Checked on 2026-12-03 on the same A1, read-only, about 45 min after a one-filament print sent through the cloud finished, with nothing printed since: `get_version`, `pushall`, an FTPS `LIST` of `/cache` and `/`, and `RETR` of two `.3mf` and three `.bbl` files.

- **The full report no longer names the file.** `gcode_state: "FINISH"`, `gcode_file: ""`, `print_type: "idle"`.
- **It keeps the job.** `task_id` and `subtask_id` (the same value), `subtask_name`, `layer_num` = `total_layer_num`, `mc_percent: 100`, `gcode_file_prepare_percent: "100"`.
- **It says no tray.** `ams.tray_now`, `tray_tar` and `tray_pre` are `"255"`, and there is no `mapping` field.
- **The files stay.** The job is `/cache/<subtask_name>.3mf` (368 KB, 2.7 s, 22.19 g on the file's filament 1). Beside it, `/cache/<plate>_<subtask_name>.bbl` (446 B, 1 s) is JSON with `"file path": "/sdcard/cache/<name>.3mf"`, `"subtask_name"`, `"subtask id"` (the report's `subtask_id`), `"use ams"` and `"ams mapping"`.
- **`"ams mapping"` is the start command's:** one slot per file filament, in filament order. A two-filament job from 26 November has `[0, 2]` for the file's filaments 1 and 2 (1.66 g and 0.12 g).
- **The plate** in the `.bbl` name is `Metadata/slice_info.config`'s `index` in the 3MF (1 and 3 in the two files read).
- **`file_size` and `md5` in a `.bbl` can't be trusted:** two of the three named a size that wasn't their own job's file.
- `LIST /cache` (425 lines, 37 KB) took 13 s.

## How an earlier job ended (6.4.0 Step 15d)

Checked on 2026-12-03 on the same A1, read-only, while it showed a finished job: one `pushall`, FTPS `LIST` of `/`, `/cache`, `/logger`, `/recorder`, `/corelogger`, `/image`, `/ipcam` and `/timelapse`, and `RETR` of one file from `/logger`, `/recorder`, `/corelogger`, `/image` and `/cache`.

- **The report names one job,** the current or last one. No field holds an earlier job or a history.
- **`/cache` says nothing of an end.** A job's `.3mf` and `.bbl` are written at its start; nothing there is dated at its end, and the `.bbl` has no result.
- **`/logger`, `/recorder` and `/corelogger` are encrypted** (8 bits of entropy per byte, no job name or state readable).
- **`/timelapse` and `/ipcam`:** timelapse and recording are off on this printer.

With the new adapter and a tracker in memory holding print #642 while the printer showed #644: it read #642's `.3mf` (136 KB, 1.6 s) and its `.bbl` (470 B, 1 s) and gave 1.63 g on slot 3, what the app had stored for it.

## AMS drying (6.5.0 Step 12)

Checked on 2026-12-11 on the same A1 with its AMS 2 Pro (printer firmware 01.09.00.00, AMS 04.01.21.95), read-only: `get_version`, `pushall` about every 5 min, and everything the printer sent from an idle AMS through a cycle started and stopped by hand on the printer's side (12 h asked, stopped after 15 min).

- **While printing, the A1 offers no drying:** the option is greyed out.
- **`dry_time` is the time left in minutes,** 0 when the unit isn't drying. It started at 719 for a 12 h cycle and counts down by the minute. It is in every report, partial ones too.
- **Bits 4-7 of `info` are the drying state:** `2003` idle, `2013` checking (2 s, `dry_time` still 0), `2023` drying. The names are Bambu Studio's (`DryStatus`: 0 off, 1 checking, 2 drying, 3 cooling, 4 stopping, 5 error). Bits 18-21 (`0x140000`) are its two drying fans.
- **No target temperature, duration or filament.** A full report while drying has the same fields as an idle one: no `dry_setting` object, where Bambu Studio and ha-bambulab read `dry_temperature`, `dry_duration` and `dry_filament`. Only `temp`, the temperature inside now, moves (23 to 45 °C in about 6 min), and `humidity_raw` (41 to 31 in 15 min).
- **The stop sends an impossible time.** Within 5 s: `info: "142003"` (off, fans still on) with `dry_time` still 705, then `2003` with `dry_time: 71582` (about 2^32 ms in minutes), then `dry_time: 0`. ha-bambulab reports 715827 after a repeated drying command. The app takes nothing past 24 h.
- Not checked: a cycle that runs to its end, a cooling state, an AMS HT, and a printer that sends `dry_setting`.

## Filament preset per slot (6.5.0 Step 12f)

Not checked live: the A1 was printing during the step (open as R14 in `plans/real-world-tests.md`). What the files already show:

- **Every loaded tray has `tray_info_idx`,** the `filament_id` of the filament preset set for it: `GFA01` (Bambu PLA Matte) and `GFA19` (Bambu PLA Pure) for the Bambu spools of `pushall-idle.json`, `pushall-finish.json` and `pushall-drying.json`, read from their tags. An empty tray has no `tray_info_idx`; the empty back spool (`vt_tray`) has `""`.
- **Bambu Studio's presets** (the author's PC, 2026-12-11): the system `Bambu PLA Pure @base` has `filament_id: "GFA19"`, `Generic PLA @base` has `GFL99`, and the per-printer presets (`@BBL A1`) inherit it. The user's two presets (`Bambu PLA Pure Flow Rate Calibrated`, `Generic PLA Flow Rate Calibrated`) have no `filament_id` of their own, so through `inherits` they are `GFA19` and `GFL99`.
- Bambu Cloud's preset API gives a user preset's `filament_id` beside its `setting` (`GFA00` for one based on Bambu PLA Basic, `index.test.ts`): its parent's.

Not seen: what the printer reports for a spool without a tag set by hand to a system preset, and to a user preset.
