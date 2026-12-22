import {
  type CostAccessory,
  type CostBreakdown,
  type CostContext,
  type CostDevice,
  type CostRates,
  computeCost,
  estimateEnergyWh,
  maintenancePerHour,
  platePrints,
  plateRates,
  spoolPricePerKg,
  toMinor,
  wearPerHour,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { inArray, isNull, sql, sum } from "drizzle-orm";
import { accessoryUsageColumns } from "./maintenance.ts";
import { readPreferences } from "./preferences.ts";

const { printers, prints, maintenanceTasks, spools, filamentMaterials, accessories } = schema;
const { accessoryInstalls, usageCorrections } = schema;

export type Rate = { wearPerHour: number; maintenancePerHour: number };
export type DeviceRates = ReturnType<typeof deviceRates>;
type Install = typeof accessoryInstalls.$inferSelect;

/**
 * Every printer and accessory as its costs are worked out: price, lifetime and switches (the
 * device's own, else the Costs default) and the maintenance logged per hour of runtime, counted or
 * not (6.4.0 Step 23d: a plate can switch them).
 */
function costDevices(db: Db) {
  const prefs = readPreferences(db);
  const sumBy = (rows: { id: string | null; n: string | null }[]) =>
    new Map(rows.map((r) => [r.id, Number(r.n ?? 0)]));
  const runtime = sumBy(
    db
      .select({ id: prints.printerId, n: sum(prints.durationSec) })
      .from(prints)
      .groupBy(prints.printerId)
      .all(),
  );
  const corrections = sumBy(
    db
      .select({ id: usageCorrections.printerId, n: sum(usageCorrections.deltaSec) })
      .from(usageCorrections)
      .groupBy(usageCorrections.printerId)
      .all(),
  );
  const spent = sumBy(
    db
      .select({ id: maintenanceTasks.printerId, n: sum(maintenanceTasks.cost) })
      .from(maintenanceTasks)
      .groupBy(maintenanceTasks.printerId)
      .all(),
  );
  const spentOnAccessories = sumBy(
    db
      .select({ id: maintenanceTasks.accessoryId, n: sum(maintenanceTasks.cost) })
      .from(maintenanceTasks)
      .groupBy(maintenanceTasks.accessoryId)
      .all(),
  );

  const printerDevices = new Map<string, CostDevice>(
    db
      .select()
      .from(printers)
      .all()
      .map((p) => [
        p.id,
        {
          purchasePrice: p.purchasePrice,
          lifetimeHours: p.lifetimeHours ?? prefs.printerLifetimeHours,
          counts: p.countInCosts ?? prefs.printerCountInCosts,
          includesMaintenance: p.includeMaintenanceCost ?? prefs.includeMaintenanceCost,
          maintenancePerHour: maintenancePerHour(
            spent.get(p.id) ?? 0,
            (corrections.get(p.id) ?? 0) + (runtime.get(p.id) ?? 0),
          ),
        },
      ]),
  );
  const accessoryDevices = new Map<string, CostAccessory>(
    db
      .select({
        id: accessories.id,
        name: accessories.name,
        purchasePrice: accessories.purchasePrice,
        lifetimeHours: accessories.lifetimeHours,
        includeMaintenanceCost: accessories.includeMaintenanceCost,
        countInCosts: accessories.countInCosts,
        // Qualified: a bare "id" inside the subquery would be the print's.
        runtimeSec: accessoryUsageColumns(sql`${accessories}.${sql.identifier("id")}`).runtimeSec,
      })
      .from(accessories)
      .all()
      .map((a) => [
        a.id,
        {
          id: a.id,
          name: a.name,
          purchasePrice: a.purchasePrice,
          lifetimeHours: a.lifetimeHours ?? prefs.accessoryLifetimeHours,
          counts: a.countInCosts ?? prefs.accessoryCountInCosts,
          includesMaintenance: a.includeMaintenanceCost ?? prefs.accessoryIncludeMaintenanceCost,
          maintenancePerHour: maintenancePerHour(
            spentOnAccessories.get(a.id) ?? 0,
            Number(a.runtimeSec),
          ),
          countInCosts: a.countInCosts,
          includeMaintenanceCost: a.includeMaintenanceCost,
        },
      ]),
  );
  return { printers: printerDevices, accessories: accessoryDevices };
}

/** What a device costs per hour as the settings say: nothing when it doesn't count. */
const settingsRate = (d: CostDevice): Rate =>
  d.counts
    ? {
        wearPerHour: wearPerHour(d.purchasePrice, d.lifetimeHours),
        maintenancePerHour: d.includesMaintenance ? d.maintenancePerHour : 0,
      }
    : { wearPerHour: 0, maintenancePerHour: 0 };

/**
 * Wear and maintenance per hour of every printer and of every counted accessory, from today's
 * prices, settings (device value, else the Costs default) and maintenance history. Which
 * accessories a print pays for depends on its date: see `rateAt`.
 */
export function deviceRates(db: Db, devices = costDevices(db)) {
  // Every printer has a row, zero when it doesn't count: the stats SQL joins on it.
  const printerRates = new Map<string, Rate>(
    [...devices.printers].map(([id, d]) => [id, settingsRate(d)]),
  );
  const accessoryRates = new Map<string, Rate>();
  for (const [id, a] of devices.accessories) {
    const r = settingsRate(a);
    if (r.wearPerHour || r.maintenancePerHour) accessoryRates.set(id, r);
  }
  const installs = accessoryRates.size
    ? db
        .select()
        .from(accessoryInstalls)
        .where(inArray(accessoryInstalls.accessoryId, [...accessoryRates.keys()]))
        .all()
    : [];

  return { printers: printerRates, accessories: accessoryRates, installs };
}

/** The install puts its accessory on the printer at `at`: `[installedAt, removedAt)`. */
const installedAt = (i: Install, printerId: string, at: string) =>
  i.printerId === printerId && at >= i.installedAt && (i.removedAt == null || at < i.removedAt);

/**
 * Rates of a print started at `startedAt` on a printer: the printer's plus those of the counted
 * accessories on it then (`[installedAt, removedAt)`, as `accessoryPrints` in maintenance.ts).
 */
export function rateAt(r: DeviceRates, printerId: string, startedAt: string): Rate {
  // Accessories summed first, then the printer: the stats SQL adds in this order (same floats).
  let wear = 0;
  let maint = 0;
  for (const i of r.installs) {
    if (!installedAt(i, printerId, startedAt)) continue;
    wear += r.accessories.get(i.accessoryId)?.wearPerHour ?? 0;
    maint += r.accessories.get(i.accessoryId)?.maintenancePerHour ?? 0;
  }
  const p = r.printers.get(printerId);
  return {
    wearPerHour: (p?.wearPerHour ?? 0) + wear,
    maintenancePerHour: (p?.maintenancePerHour ?? 0) + maint,
  };
}

/** What the pricing calculator needs: rates, per-printer rates and average filament prices. */
export function costContext(db: Db): CostContext {
  const prefs = readPreferences(db);
  const list = db.select().from(printers).where(isNull(printers.archivedAt)).all();
  const devices = costDevices(db);
  const rates = deviceRates(db, devices);
  const now = new Date().toISOString();
  // The accessories on each printer now, counted ones first in `rateAt`'s order, so a plate with
  // no options adds up the same floats (`plateRates`).
  const order = new Map(rates.installs.map((i, n) => [i.id, n]));
  const installs = db
    .select()
    .from(accessoryInstalls)
    .all()
    .sort((a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size));
  const accessoriesOn = (printerId: string) =>
    installs.flatMap((i) => {
      const a = installedAt(i, printerId, now) && devices.accessories.get(i.accessoryId);
      return a ? [a] : [];
    });
  // What your spools of each material cost per kg on average, else its default price.
  const materials = db.select().from(filamentMaterials).all();
  const byMaterial = new Map<string, number[]>();
  for (const s of db.select().from(spools).where(isNull(spools.archivedAt)).all()) {
    const paid = spoolPricePerKg(s, undefined);
    const m = materials.find((x) => x.id === s.materialId);
    if (paid == null || !m) continue;
    const key = m.name.toUpperCase();
    byMaterial.set(key, [...(byMaterial.get(key) ?? []), paid]);
  }
  for (const m of materials)
    if (m.pricePerKg != null && !byMaterial.has(m.name.toUpperCase()))
      byMaterial.set(m.name.toUpperCase(), [m.pricePerKg]);
  return {
    rates: { energyPerKwh: toMinor(prefs.energyCostPerKwh) },
    quoteDefaults: {
      laborRatePerHour: toMinor(prefs.laborRatePerHour),
      projectLaborRatePerHour: toMinor(prefs.projectLaborRatePerHour),
      failureMarginPct: prefs.failureMarginPct,
      markupPct: prefs.markupPct,
      taxProductionIncluded: prefs.taxProductionIncluded,
      taxLabourIncluded: prefs.taxLabourIncluded,
      taxOtherIncluded: prefs.taxOtherIncluded,
    },
    printers: list.map((p) => ({
      id: p.id,
      number: p.number as number,
      name: p.name,
      powerW: p.powerW,
      // With the accessories on it now.
      ...rateAt(rates, p.id, now),
      device: devices.printers.get(p.id) as CostDevice,
      accessories: accessoriesOn(p.id),
    })),
    materialPrices: Object.fromEntries(
      [...byMaterial].map(([m, v]) => [m, Math.round(v.reduce((a, b) => a + b, 0) / v.length)]),
    ),
  };
}

/**
 * Estimated production cost of each project's print setup, in minor units: the sliced plates'
 * costs added up with today's prices and rates (6.6.0 Step 4), each plate counted as many times as
 * it is printed (`platePrints`, Step 24). `null` = the project has no setup (no plate rows); a
 * setup with nothing sliced yet costs 0.
 */
export function projectSetupCosts(db: Db, ids: string[]): Map<string, number | null> {
  const out = new Map<string, number | null>();
  if (!ids.length) return out;
  const ctx = costContext(db);
  const rows = db
    .select()
    .from(schema.projectSlicePlates)
    .where(inArray(schema.projectSlicePlates.projectId, ids))
    .all();
  const spoolIds = [...new Set(rows.flatMap((r) => r.spools.filter((s): s is string => !!s)))];
  const spoolById = new Map(
    (spoolIds.length ? db.select().from(spools).where(inArray(spools.id, spoolIds)).all() : []).map(
      (s) => [s.id, s],
    ),
  );
  const materialById = new Map(
    db
      .select()
      .from(filamentMaterials)
      .all()
      .map((m) => [m.id, m]),
  );
  for (const r of rows) {
    if (!out.has(r.projectId)) out.set(r.projectId, 0);
    if (r.slicedAt == null || r.printTimeSeconds == null || !r.slicedFilaments) continue;
    const printer = ctx.printers.find((p) => p.id === r.printerId);
    const total = computeCost(
      {
        durationSec: r.printTimeSeconds,
        energyWh: estimateEnergyWh(printer?.powerW ?? null, r.printTimeSeconds),
        // The spool's price, else its material's default; no spool: the reported material's.
        filaments: r.slicedFilaments.map((f) => {
          const spoolId = r.spools[f.slot - 1];
          const spool = spoolId ? spoolById.get(spoolId) : undefined;
          return {
            grams: f.grams,
            pricePerKg: spool
              ? spoolPricePerKg(spool, materialById.get(spool.materialId))
              : (ctx.materialPrices[f.material?.trim().toUpperCase() ?? ""] ?? null),
          };
        }),
      },
      plateRates(printer, ctx.rates.energyPerKwh, r.costOptions),
    ).total;
    out.set(r.projectId, (out.get(r.projectId) ?? 0) + total * platePrints(r));
  }
  return out;
}

/**
 * Every project's setup cost as a column to sort the projects list by (6.6.0): the costs go in as
 * one JSON parameter, looked up by the project's id; a project without a setup is null.
 */
export function setupCostColumn(db: Db) {
  const ids = db
    .selectDistinct({ id: schema.projectSlicePlates.projectId })
    .from(schema.projectSlicePlates)
    .all()
    .map((r) => r.id);
  const costs = JSON.stringify(Object.fromEntries(projectSetupCosts(db, ids)));
  return sql`(select value from json_each(${costs}) where key = ${schema.projects.id})`;
}

type PrintWithUsages = Pick<
  typeof prints.$inferSelect,
  "id" | "printerId" | "startedAt" | "durationSec" | "energyWh"
> & { usages: { grams: number | null; spoolId: string | null; material: string | null }[] };

/**
 * Cost of each print, with today's prices and rates (and the accessories on its printer when it
 * started). Fetches what the page needs in bulk.
 */
export function printCosts(db: Db, list: PrintWithUsages[]): Map<string, CostBreakdown> {
  const out = new Map<string, CostBreakdown>();
  if (!list.length) return out;
  const prefs = readPreferences(db);
  const ids = <T>(pick: (p: PrintWithUsages) => T[]) => [...new Set(list.flatMap(pick))];
  const printerRows = db
    .select()
    .from(printers)
    .where(
      inArray(
        printers.id,
        ids((p) => [p.printerId]),
      ),
    )
    .all();
  const rates = deviceRates(db);
  const spoolIds = ids((p) => p.usages.flatMap((u) => (u.spoolId ? [u.spoolId] : [])));
  const spoolRows = spoolIds.length
    ? db.select().from(spools).where(inArray(spools.id, spoolIds)).all()
    : [];
  const materials = db.select().from(filamentMaterials).all();
  const materialById = new Map(materials.map((m) => [m.id, m]));
  const materialByName = new Map(materials.map((m) => [m.name.toLowerCase(), m]));
  const spoolById = new Map(spoolRows.map((s) => [s.id, s]));
  for (const p of list) {
    const printer = printerRows.find((x) => x.id === p.printerId);
    const costRates: CostRates = {
      energyPerKwh: toMinor(prefs.energyCostPerKwh),
      ...rateAt(rates, p.printerId, p.startedAt),
    };
    out.set(
      p.id,
      computeCost(
        {
          durationSec: p.durationSec,
          energyWh: p.energyWh ?? estimateEnergyWh(printer?.powerW ?? null, p.durationSec),
          // The spool's price, else its material's default; no spool: the reported material's.
          filaments: p.usages.map((u) => {
            const spool = u.spoolId ? spoolById.get(u.spoolId) : undefined;
            return {
              grams: u.grams,
              pricePerKg: spool
                ? spoolPricePerKg(spool, materialById.get(spool.materialId))
                : (materialByName.get(u.material?.trim().toLowerCase() ?? "")?.pricePerKg ?? null),
            };
          }),
        },
        costRates,
      ),
    );
  }
  return out;
}
