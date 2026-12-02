import type { PrinterSnapshot } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { printerTitle } from "../lib/numbers.ts";

// Parts a printer reports (an AMS, 6.4.0 Step 13) that aren't an accessory on it yet: one alert per
// serial suggests adding, moving or installing it. Nothing is created or installed here; the alert
// resolves once an accessory with that serial is on that printer (alerts/evaluate.ts).

const { accessories, accessoryInstalls, alerts, printers } = schema;

type Module = NonNullable<PrinterSnapshot["modules"]>[number];

/** The accessory with this serial and the printer it is on now; an archived one counts as known. */
export function accessoryBySerial(db: Db, serial: string) {
  return db
    .select({
      id: accessories.id,
      archivedAt: accessories.archivedAt,
      printerId: accessoryInstalls.printerId,
      on: { number: printers.number, name: printers.name },
    })
    .from(accessories)
    .leftJoin(
      accessoryInstalls,
      and(eq(accessoryInstalls.accessoryId, accessories.id), isNull(accessoryInstalls.removedAt)),
    )
    .leftJoin(printers, eq(printers.id, accessoryInstalls.printerId))
    .where(sql`lower(${accessories.serial}) = lower(${serial})`)
    .get();
}

/** Raises or updates the open alert of each module that isn't an accessory on `printerId`. */
export function suggestAccessories(db: Db, printerId: string, modules: Module[]) {
  const printer = db.select().from(printers).where(eq(printers.id, printerId)).get();
  if (!printer || printer.archivedAt) return;
  for (const m of modules) {
    const known = accessoryBySerial(db, m.serial);
    // ponytail: an archived accessory isn't suggested again; restore it to install it.
    if (known?.archivedAt || (known && known.printerId === printerId)) continue;
    const context = {
      case: !known ? "new" : known.printerId ? "moved" : "uninstalled",
      name: m.name,
      type: m.type,
      serial: m.serial,
      ...(m.firmware && { firmware: m.firmware }),
      printerId,
      printer: printerTitle(printer),
      ...(known && { accessoryId: known.id }),
      ...(known?.on?.name != null && { from: printerTitle(known.on) }),
    };
    // One open alert per serial: kept up to date (it moved before anyone acted), and one dismissed
    // stays dismissed, so that serial isn't asked about again.
    db.insert(alerts)
      .values({
        kind: "accessory_found",
        severity: "warning",
        module: "printers",
        task: `module:${m.serial}`,
        entityType: "module",
        entityId: m.serial,
        context,
      })
      .onConflictDoUpdate({
        target: [alerts.kind, alerts.entityType, alerts.entityId],
        targetWhere: isNull(alerts.resolvedAt),
        set: { context },
      })
      .run();
  }
}

/** The module's accessory is on the printer the alert named: nothing left to suggest. */
export function accessoryInPlace(db: Db, serial: string, printerId: string) {
  return accessoryBySerial(db, serial)?.printerId === printerId;
}
