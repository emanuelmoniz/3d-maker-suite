import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readJobTotals } from "@3d-maker-suite/3mf";
import { fixture, type MockState, mockAdapter, pushChange } from "@3d-maker-suite/adapter-mock";
import { ALERT_SEVERITIES, type PrinterSnapshot, type PrinterStatus } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { loadKey } from "@3d-maker-suite/host";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { evaluateAlerts } from "./alerts/evaluate.ts";
import { buildApp } from "./app.ts";
import { createSyncer } from "./integrations/sync.ts";
import { modelIdFor } from "./lib/catalog.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let state: MockState;
let dataDir: string;
let integrationId: string;

const build = () => buildApp(db, false, dataDir, { adapters: [mockAdapter(state)] });

beforeEach(async () => {
  db = openDb(":memory:");
  state = { ...fixture(), status: [] };
  dataDir = mkdtempSync(join(tmpdir(), "printer-status-"));
  app = await build();
  integrationId = (
    await app.inject({
      method: "POST",
      url: "/api/integrations",
      payload: { adapterId: "mock", secrets: { token: "t" } },
    })
  ).json().id;
  // Its printer first: status and prints are only kept for printers you have.
  await app.inject({
    method: "POST",
    url: `/api/integrations/${integrationId}/sync`,
    payload: { type: "printers" },
  });
  app.printerStatus.refresh();
});
afterEach(async () => {
  await app.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const at = (s: number) => new Date(Date.UTC(2026, 10, 15, 10, 0, s)).toISOString();
const snap = (s: number, over: Partial<PrinterSnapshot> = {}): PrinterSnapshot => ({
  printerExternalId: "mock-1",
  at: at(s),
  state: "printing",
  job: { id: "j1", file: "benchy.gcode", progress: 50 },
  slots: [{ slot: 0, material: "PLA", colorHex: "#ff8800", active: true, gramsUsed: 4 }],
  ...over,
});
/** Each snapshot read once, in order. */
async function reads(...snaps: PrinterSnapshot[][]) {
  for (const s of snaps) {
    state.status = s;
    await app.printerStatus.pollAll();
  }
}
const statuses = async (): Promise<PrinterStatus[]> =>
  (await app.inject("/api/printers/status")).json();
const tracked = () =>
  db.select().from(schema.prints).where(eq(schema.prints.externalId, "j1")).all();
const usagesOf = (printId: string) =>
  db
    .select()
    .from(schema.printFilamentUsages)
    .where(eq(schema.printFilamentUsages.printId, printId))
    .all();
const spool = async (colorHex: string) => {
  const material =
    (await app.inject("/api/filament-materials")).json().items[0] ??
    (
      await app.inject({ method: "POST", url: "/api/filament-materials", payload: { name: "PLA" } })
    ).json();
  return (
    await app.inject({
      method: "POST",
      url: "/api/filament/spools",
      payload: { materialId: material.id, colorHex, initialGrams: 1000 },
    })
  ).json();
};

describe("live status", () => {
  it("lists what each printer you have is doing, by your printer's id", async () => {
    await reads([snap(0), snap(0, { printerExternalId: "not-imported" })]);
    const printer = db.select().from(schema.printers).get();
    expect(await statuses()).toEqual([
      { printerId: printer?.id, integrationId, snapshot: snap(0), canRead: true },
    ]);
  });

  it("a printer that stops answering, or a source that fails, is offline", async () => {
    await reads([snap(0)], []);
    expect((await statuses())[0]?.snapshot.state).toBe("offline");
    await reads([snap(10)]);
    state.fail = "unreachable";
    await app.printerStatus.pollAll();
    expect((await statuses())[0]?.snapshot).toMatchObject({ state: "offline", slots: [] });
  });

  it("a sync of the same source doesn't restart its status", async () => {
    await reads([snap(0)]);
    await app.inject({
      method: "POST",
      url: `/api/integrations/${integrationId}/sync`,
      payload: { type: "printers" },
    });
    app.printerStatus.refresh();
    await reads([]);
    expect((await statuses())[0]?.snapshot.state).toBe("offline");
  });

  it("a source switched off has no status any more", async () => {
    await reads([snap(0)]);
    await app.inject({
      method: "PATCH",
      url: `/api/integrations/${integrationId}`,
      payload: { policies: [{ type: "printerStatus", mode: "off" }] },
    });
    app.printerStatus.refresh();
    expect(await statuses()).toEqual([]);
  });
});

describe("a printer that pushes a change (Step 19c)", () => {
  it("is read at once, a burst once, and no more after it is switched off", async () => {
    state.push = new Set();
    app.printerStatus.refresh(); // unchanged setup: still the source made without push
    await app.close();
    app = await build();
    app.printerStatus.refresh();
    expect(state.push.size).toBe(1);
    state.status = [snap(0)];
    for (let i = 0; i < 5; i++) pushChange(state);
    await new Promise((r) => setTimeout(r, 50));
    expect((await statuses())[0]?.snapshot.state).toBe("printing");
    await app.inject({
      method: "PATCH",
      url: `/api/integrations/${integrationId}`,
      payload: { policies: [{ type: "printerStatus", mode: "off" }] },
    });
    app.printerStatus.refresh();
    expect(state.push.size).toBe(0);
  });
});

describe("monitoring (6.0.0 Step 18)", () => {
  it("a source that fails whole says so on its printers, also before it ever read one", async () => {
    state.fail = "auth_required";
    await app.printerStatus.pollAll();
    const [one] = await statuses();
    expect(one).toMatchObject({ failing: "refused", snapshot: { state: "offline" } });
    // Any other failure is not a wrong key.
    state.fail = "unreachable";
    await app.printerStatus.pollAll();
    expect((await statuses())[0]?.failing).toBe("other");
    // Read again: the flag goes.
    state.fail = undefined;
    await reads([snap(10)]);
    expect((await statuses())[0]?.failing).toBeUndefined();
  });

  it("a source that started and hasn't read yet is checking, not unmonitored", async () => {
    const [one] = await statuses();
    expect(one).toMatchObject({ pending: true, snapshot: { state: "offline" } });
    await reads([snap(0)]);
    expect((await statuses())[0]?.pending).toBeUndefined();
  });

  it("the connection names the source, its secrets and where it is reached from, never a value", async () => {
    const printer = db.select().from(schema.printers).get();
    const body = (await app.inject(`/api/printers/${printer?.id}/connection`)).json();
    expect(body.sources).toEqual([
      expect.objectContaining({
        integrationId,
        adapterId: "mock",
        enabled: true,
        deviceId: null,
        deviceName: null,
        host: null,
        secrets: ["token"],
      }),
    ]);
    expect(JSON.stringify(body)).not.toContain('"t"');
    await app.inject({
      method: "PATCH",
      url: `/api/integrations/${integrationId}`,
      payload: { enabled: false },
    });
    expect(
      (await app.inject(`/api/printers/${printer?.id}/connection`)).json().sources[0].enabled,
    ).toBe(false);
    expect(
      (await app.inject("/api/printers/00000000-0000-4000-8000-000000000000/connection"))
        .statusCode,
    ).toBe(404);
  });
});

describe("prints from the job tracker", () => {
  it("a print is written once, when it ends; a sure spool is charged", async () => {
    const orange = await spool("#ff8800");
    await reads([snap(0, { state: "idle", job: undefined })], [snap(10)]);
    expect(tracked()).toEqual([]);
    const end = snap(70, { state: "finished", job: { id: "j1" } });
    await reads([end], [end], [snap(80, { state: "idle", job: undefined })]);
    const [print] = tracked();
    expect(print).toMatchObject({
      origin: "integration",
      integrationId,
      title: "benchy",
      startedAt: at(10),
      durationSec: 60,
      outcome: "success",
    });
    expect(tracked()).toHaveLength(1);
    expect(usagesOf(print?.id ?? "")).toMatchObject([{ slot: 0, grams: 4, spoolId: orange.id }]);
  });

  it("is never held back: no project, no sure spool, its slot waits in Filament to review", async () => {
    // Two spools fit: a guess, so nobody's spool is charged; the oldest is only suggested.
    const oldest = await spool("#ff8800");
    await spool("#ff8800");
    await reads(
      [snap(0, { state: "idle", job: undefined })],
      [snap(10)],
      [snap(70, { state: "cancelled" })],
    );
    const [print] = tracked();
    expect(print).toMatchObject({ outcome: "cancelled", projectId: null, noProject: false });
    expect(usagesOf(print?.id ?? "")).toMatchObject([
      { spoolId: null, grams: 4, suggestedSpoolId: oldest.id, dismissed: false },
    ]);
  });

  it("a slot keeps the filament preset the printer had set for it (6.5.0 Step 12f)", async () => {
    const orange = await spool("#ff8800");
    const slots = [
      {
        slot: 0,
        material: "PLA",
        colorHex: "#ff8800",
        presetCode: "GFA00",
        active: true,
        gramsUsed: 4,
      },
    ];
    const end = snap(70, { state: "finished", job: { id: "j1" }, slots });
    await reads([snap(0, { state: "idle", job: undefined })], [snap(10, { slots })], [end]);
    const [print] = tracked();
    expect(usagesOf(print?.id ?? "")).toMatchObject([
      { slot: 0, spoolId: orange.id, presetCode: "GFA00" },
    ]);
  });

  it("its project is the one its title names", async () => {
    const project = db
      .insert(schema.projects)
      .values({
        number: 7,
        name: "Benchy",
        meta: { files: [{ path: "benchy.3mf", kind: "model", size: 1 }] },
      })
      .returning()
      .get();
    await reads(
      [snap(0, { state: "idle", job: undefined })],
      [snap(10)],
      [snap(70, { state: "finished" })],
    );
    expect(tracked()[0]?.projectId).toBe(project.id);
  });

  it("a restart during a print keeps the job: its start is when it was first seen", async () => {
    await reads([snap(0, { state: "idle", job: undefined })], [snap(10)]);
    await app.close();
    app = await build();
    app.printerStatus.refresh();
    await reads([snap(600, { state: "finished" })]);
    expect(tracked()[0]).toMatchObject({ startedAt: at(10), durationSec: 590 });
  });

  // 6.4.0 Step 15: a dev server's watch restart (or a crash) never closes the app, and the A1's
  // print #644 lost the grams its job file gave; the end, read after the restart, had none.
  it("the job file's grams survive a restart that doesn't close the app", async () => {
    const noGrams = [{ slot: 0, material: "PLA", colorHex: "#ff8800", active: true }];
    const job = { id: "j1", file: "benchy.3mf", progress: 50 };
    await reads(
      [snap(0, { state: "idle", job: undefined, slots: noGrams })],
      [snap(10, { job, slots: noGrams })],
      [snap(20, { job: { ...job, totals: [{ slot: 0, grams: 22.19 }] }, slots: noGrams })],
    );
    const old = app;
    app = await build(); // the old one isn't closed: nothing was saved on the way out
    app.printerStatus.refresh();
    await reads([snap(600, { state: "finished", job, slots: noGrams })]);
    await old.close();
    const [print] = tracked();
    expect(usagesOf(print?.id ?? "")).toMatchObject([{ slot: 0, grams: 22.19 }]);
  });

  // 6.4.0 Step 15b: a source that reads a job's grams only around the print (Bambu LAN) is told
  // which jobs ended unseen could still be waiting for them.
  it("each read says which jobs are still followed and have no grams, also after a restart", async () => {
    const job = { id: "j1", file: "benchy.3mf", title: "benchy" };
    await reads([snap(0, { state: "idle", job: undefined })], [snap(10, { job })]);
    await app.close();
    app = await build();
    app.printerStatus.refresh();
    await reads([snap(600, { state: "offline", job: undefined, slots: [] })]);
    expect(state.open).toEqual([{ printerExternalId: "mock-1", ...job }]);
    await reads([snap(610, { job: { ...job, totals: [{ slot: 0, grams: 22.19 }] } })]);
    await reads([snap(620, { job })]);
    expect(state.open).toEqual([]);
  });
});

describe("the spool loaded in a slot", () => {
  const printerId = () => db.select().from(schema.printers).get()?.id ?? "";
  const load = (slot: number, spoolId: string | null) =>
    app.inject({
      method: "PUT",
      url: `/api/printers/${printerId()}/slots`,
      payload: { slot, spoolId },
    });
  const placeOf = async (id: string) => {
    const s = (await app.inject(`/api/filament/spools/${id}`)).json();
    return [s.loadedPrinterId, s.loadedSlot];
  };
  const print = (material = "PLA") =>
    reads(
      [snap(0, { state: "idle", job: undefined })],
      [
        snap(10, {
          slots: [{ slot: 0, material, colorHex: "#ff8800", active: true, gramsUsed: 4 }],
        }),
      ],
      [snap(70, { state: "finished" })],
    );

  it("is set, moved, replaced and cleared; an archived spool leaves its slot", async () => {
    const [a, b] = [await spool("#ff8800"), await spool("#0000ff")];
    expect((await load(0, a.id)).statusCode).toBe(204);
    expect(await placeOf(a.id)).toEqual([printerId(), 0]);
    // Moved to another slot: one place at a time.
    await load(2, a.id);
    expect(await placeOf(a.id)).toEqual([printerId(), 2]);
    // Another spool in its slot takes it out.
    await load(2, b.id);
    expect(await placeOf(a.id)).toEqual([null, null]);
    await load(2, null);
    expect(await placeOf(b.id)).toEqual([null, null]);
    await load(1, b.id);
    await app.inject({
      method: "PATCH",
      url: `/api/filament/spools/${b.id}`,
      payload: { archived: true },
    });
    expect(await placeOf(b.id)).toEqual([null, null]);
    expect((await load(1, b.id)).statusCode).toBe(400);
  });

  it("a print on that slot charges it, though another spool of its colour fits too", async () => {
    const [, loaded] = [await spool("#ff8800"), await spool("#ff8800")];
    await load(0, loaded.id);
    // Loaded before the print ended.
    db.update(schema.spools)
      .set({ loadedAt: at(30) })
      .where(eq(schema.spools.id, loaded.id))
      .run();
    await print();
    expect(usagesOf(tracked()[0]?.id ?? "")).toMatchObject([{ spoolId: loaded.id, grams: 4 }]);
  });

  it("isn't charged for a print that ended before it was loaded", async () => {
    const [, loaded] = [await spool("#ff8800"), await spool("#ff8800")];
    await load(0, loaded.id);
    await print();
    // Loaded now, after the print: two spools fit, a guess.
    expect(usagesOf(tracked()[0]?.id ?? "")).toMatchObject([{ spoolId: null }]);
  });

  it("a PLA spool on a slot the printer reports as PETG waits for review, after a sync too", async () => {
    const loaded = await spool("#ff8800");
    const petg = (
      await app.inject({
        method: "POST",
        url: "/api/filament-materials",
        payload: { name: "PETG" },
      })
    ).json();
    // A PETG spool of the colour would be a sure match; the loaded spool says otherwise.
    await app.inject({
      method: "POST",
      url: "/api/filament/spools",
      payload: { materialId: petg.id, colorHex: "#ff8800", initialGrams: 1000 },
    });
    await load(0, loaded.id);
    db.update(schema.spools)
      .set({ loadedAt: at(0) })
      .where(eq(schema.spools.id, loaded.id))
      .run();
    await print("PETG");
    const id = tracked()[0]?.id ?? "";
    // The loaded spool is only the suggestion.
    const waits = { spoolId: null, material: "PETG", suggestedSpoolId: loaded.id };
    expect(usagesOf(id)).toMatchObject([waits]);
    // A prints sync matches what waits again: still nothing charged for this slot.
    await app.inject({
      method: "POST",
      url: `/api/integrations/${integrationId}/sync`,
      payload: { type: "prints" },
    });
    expect(usagesOf(id)).toMatchObject([waits]);
  });
});

describe("spools loaded by the printer (Step 19b)", () => {
  const printerId = () => db.select().from(schema.printers).get()?.id ?? "";
  const load = (slot: number, spoolId: string | null) =>
    app.inject({
      method: "PUT",
      url: `/api/printers/${printerId()}/slots`,
      payload: { slot, spoolId },
    });
  const row = (id: string) => db.select().from(schema.spools).where(eq(schema.spools.id, id)).get();
  const placeOf = (id: string) => {
    const s = row(id);
    return [s?.loadedSlot ?? null, s?.loadedBy ?? null];
  };
  type Tray = PrinterSnapshot["slots"][number];
  const tray = (slot: number, over: Partial<Tray> = {}): Tray => ({
    slot,
    material: "PLA",
    colorHex: "#ff8800",
    ...over,
  });
  /** An idle printer that reads its trays (Bambu LAN). */
  const trays = (...slots: Tray[]) =>
    reads([snap(0, { state: "idle", job: undefined, slots, physicalSlots: true })]);
  const tag = (id: string, rfid: string) =>
    db.update(schema.spools).set({ rfid }).where(eq(schema.spools.id, id)).run();

  it("the only spool that fits is loaded with no click, and the status says so", async () => {
    const a = await spool("#ff8800");
    await spool("#0000ff");
    await trays(tray(0));
    expect(placeOf(a.id)).toEqual([0, "printer"]);
    expect((await statuses())[0]?.loaded).toEqual([{ slot: 0, spoolId: a.id, by: "printer" }]);
    expect((await app.inject(`/api/filament/spools/${a.id}`)).json().loadedBy).toBe("printer");
  });

  it("the back spool (254) is loaded, by the printer or by hand", async () => {
    const a = await spool("#ff8800");
    await trays(tray(254));
    expect(placeOf(a.id)).toEqual([254, "printer"]);
    expect((await load(254, null)).statusCode).toBe(204);
    expect((await load(254, a.id)).statusCode).toBe(204);
    expect(placeOf(a.id)).toEqual([254, "user"]);
    expect((await load(256, a.id)).statusCode).toBe(400);
  });

  it("several fit: a suggestion one click accepts, as yours", async () => {
    const [a, b] = [await spool("#ff8800"), await spool("#ff8800")];
    await trays(tray(0));
    expect(placeOf(a.id)).toEqual([null, null]);
    const [s] = await statuses();
    expect(s?.suggestions).toHaveLength(1);
    const idea = s?.suggestions?.[0]?.spoolId ?? "";
    expect([a.id, b.id]).toContain(idea);
    await load(0, idea);
    expect(placeOf(idea)).toEqual([0, "user"]);
    expect((await statuses())[0]?.suggestions).toBeUndefined();
  });

  it("a spool you set stays while the slot reads what it read then; another reading unloads it (6.5.0 Step 12d)", async () => {
    const [mine, a] = [await spool("#0000ff"), await spool("#ff8800")];
    // The printer reads green; you say it is your blue spool: your word, under that reading.
    await trays(tray(0, { colorHex: "#00ff00" }));
    await load(0, mine.id);
    expect(placeOf(mine.id)).toEqual([0, "user"]);
    expect(row(mine.id)?.loadedReading).toBe("pla|#00ff00|||");
    await trays(tray(0, { colorHex: "#00ff00" }));
    expect(placeOf(mine.id)).toEqual([0, "user"]);
    // Swapped for an orange spool: yours leaves, and the only orange one is loaded.
    await trays(tray(0));
    expect(placeOf(mine.id)).toEqual([null, null]);
    expect(placeOf(a.id)).toEqual([0, "printer"]);
    expect(row(mine.id)?.loadedReading).toBeNull();
  });

  it("a swapped slot where several fit is left empty with a suggestion, never loaded", async () => {
    const [mine, a, b] = [await spool("#0000ff"), await spool("#ff8800"), await spool("#ff8800")];
    await trays(tray(0, { colorHex: "#0000ff" }));
    await load(0, mine.id);
    await trays(tray(0));
    expect([placeOf(mine.id), placeOf(a.id), placeOf(b.id)]).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ]);
    expect([a.id, b.id]).toContain((await statuses())[0]?.suggestions?.[0]?.spoolId);
  });

  it("a tag still wins, from wherever the tagged spool is", async () => {
    const [mine, tagged] = [await spool("#0000ff"), await spool("#ff8800")];
    await trays(tray(0), tray(1, { colorHex: "#00ff00" }));
    await load(0, mine.id);
    await load(1, tagged.id);
    tag(tagged.id, "T1");
    await trays(tray(0, { rfid: "T1" }), tray(1, { colorHex: "#00ff00" }));
    expect(placeOf(tagged.id)).toEqual([0, "printer"]);
    expect(placeOf(mine.id)).toEqual([null, null]);
  });

  it("a spool loaded before the slot was read stays only if it is exactly what the printer reads", async () => {
    const [fits, other] = [await spool("#0000ff"), await spool("#123456")];
    // Loaded with no reading, as before 6.5.0 Step 12d.
    await load(0, fits.id);
    await load(1, other.id);
    expect(row(fits.id)?.loadedReading).toBeNull();
    await trays(tray(0, { colorHex: "#0000FF" }), tray(1, { colorHex: "#123457" }));
    expect(placeOf(fits.id)).toEqual([0, "user"]);
    expect(row(fits.id)?.loadedReading).toBe("pla|#0000ff|||");
    expect(placeOf(other.id)).toEqual([null, null]);
  });

  it("an emptied tray unloads a spool loaded under a reading; one set on an empty tray waits", async () => {
    const [a, mine] = [await spool("#ff8800"), await spool("#0000ff")];
    await trays(tray(0));
    await load(1, mine.id);
    await trays();
    expect(placeOf(a.id)).toEqual([null, null]);
    expect(placeOf(mine.id)).toEqual([1, "user"]);
    // It goes in: it fits, so it stays and takes the reading; out again, it leaves.
    await trays(tray(1, { colorHex: "#0000ff" }));
    expect(placeOf(mine.id)).toEqual([1, "user"]);
    await trays();
    expect(placeOf(mine.id)).toEqual([null, null]);
    // Back in, the only one that fits: loaded again.
    await trays(tray(1, { colorHex: "#0000ff" }));
    expect(placeOf(mine.id)).toEqual([1, "printer"]);
  });

  it("the reading a spool was set under survives a restart", async () => {
    const mine = await spool("#0000ff");
    await trays(tray(0, { colorHex: "#00ff00" }));
    await load(0, mine.id);
    await app.close();
    app = await build();
    app.printerStatus.refresh();
    await trays(tray(0, { colorHex: "#00ff00" }));
    expect(placeOf(mine.id)).toEqual([0, "user"]);
    await trays(tray(0, { colorHex: "#ff0000" }));
    expect(placeOf(mine.id)).toEqual([null, null]);
  });

  it("a spool you load can take the slot's colour, so it loads by itself next time", async () => {
    const mine = await spool("#0000ff");
    await trays(tray(0, { colorHex: "#00ccff" }));
    const res = await app.inject({
      method: "PUT",
      url: `/api/printers/${printerId()}/slots`,
      payload: { slot: 0, spoolId: mine.id, useSlotColor: true },
    });
    expect(res.statusCode).toBe(204);
    expect(row(mine.id)).toMatchObject({ colorHex: "#00ccff", loadedSlot: 0, loadedBy: "user" });
    await trays();
    await trays(tray(0, { colorHex: "#00ccff" }));
    expect(placeOf(mine.id)).toEqual([0, "printer"]);
  });

  describe("the slot's filament preset (6.5.0 Step 12f)", () => {
    /** A Catalog preset with the slicer's filament id, as an import of Studio's presets stores it. */
    const preset = (code: string, source: string) => {
      const materialId = db.select().from(schema.filamentMaterials).get()?.id ?? "";
      return db
        .insert(schema.filamentPresets)
        .values({
          materialId,
          name: source,
          densityGcm3: 1.24,
          sourcePreset: source,
          presetCode: code,
        })
        .returning()
        .get().id;
    };
    const black = async (presetCode?: string, source = `bambu-studio:system/${presetCode}`) => {
      const s = await spool("#000000");
      if (presetCode)
        db.update(schema.spools)
          .set({ presetId: preset(presetCode, source) })
          .where(eq(schema.spools.id, s.id))
          .run();
      return s;
    };
    const set = (presetCode: string) => tray(0, { colorHex: "#000000", presetCode });

    it("of two black PLA spools, the one of the slot's preset loads by itself", async () => {
      const [basic, generic] = [await black("GFA00"), await black("GFL99")];
      await trays(set("GFL99"));
      expect(placeOf(generic.id)).toEqual([0, "printer"]);
      expect(placeOf(basic.id)).toEqual([null, null]);
      expect(row(generic.id)?.loadedReading).toBe("pla|#000000|||gfl99");
      // The other spool goes in, set to its preset: it takes the slot.
      await trays(set("GFA00"));
      expect(placeOf(basic.id)).toEqual([0, "printer"]);
      expect(placeOf(generic.id)).toEqual([null, null]);
    });

    it("a Generic slot doesn't take a spool of a specific preset; one with none fits", async () => {
      const basic = await black("GFA00");
      await trays(set("GFL99"));
      expect(placeOf(basic.id)).toEqual([null, null]);
      expect((await statuses())[0]?.suggestions).toBeUndefined();
      const auto = await black();
      await trays(set("GFL99"));
      expect(placeOf(auto.id)).toEqual([0, "printer"]);
    });

    it("two trays of one colour and other presets are no twins: each loads its own", async () => {
      const [basic, generic] = [await black("GFA00"), await black("GFL99")];
      await trays(set("GFA00"), { ...set("GFL99"), slot: 1 });
      expect([placeOf(basic.id), placeOf(generic.id)]).toEqual([
        [0, "printer"],
        [1, "printer"],
      ]);
    });

    it("a spool set under a reading of before the preset stays and takes the full one", async () => {
      const mine = await black("GFA00");
      await trays(tray(0, { colorHex: "#000000" }));
      await load(0, mine.id);
      // As Step 12d stored it, 4 parts.
      db.update(schema.spools)
        .set({ loadedReading: "pla|#000000||" })
        .where(eq(schema.spools.id, mine.id))
        .run();
      await trays(set("GFA00"));
      expect(placeOf(mine.id)).toEqual([0, "user"]);
      expect(row(mine.id)?.loadedReading).toBe("pla|#000000|||gfa00");
      // From now on another preset is another reading, and a spool of another preset leaves.
      await trays(set("GFL99"));
      expect(placeOf(mine.id)).toEqual([null, null]);
    });

    it("a spool you load can take the Catalog's preset for the slot's, its slicer's first", async () => {
      const basic = await black("GFA00");
      const mine = preset("GFL99", "bambu-studio:user/Generic PLA Flow Rate Calibrated");
      const generic = preset("GFL99", "bambu-studio:system/Generic PLA");
      await trays(set("GFL99"));
      expect(placeOf(basic.id)).toEqual([null, null]);
      const res = await app.inject({
        method: "PUT",
        url: `/api/printers/${printerId()}/slots`,
        payload: { slot: 0, spoolId: basic.id, useSlotPreset: true },
      });
      expect(res.statusCode).toBe(204);
      expect(row(basic.id)).toMatchObject({ presetId: generic, loadedSlot: 0, loadedBy: "user" });
      expect(row(basic.id)?.presetId).not.toBe(mine);
      await trays();
      await trays(set("GFL99"));
      expect(placeOf(basic.id)).toEqual([0, "printer"]);
    });
  });

  it("a slot read with no spool raises one alert per printer after a while, gone once loaded", async () => {
    const a = await spool("#123456");
    await trays(tray(0), tray(1, { colorHex: "#00ff00" }));
    expect(app.autoLoad.unloaded()).toEqual([]);
    const later = Date.now() + 2 * 60_000;
    expect(app.autoLoad.unloaded(later)).toEqual([{ printerId: printerId(), count: 2 }]);
    const log = { warn: () => {}, info: () => {}, debug: () => {} };
    const key = Buffer.alloc(32);
    const open = () =>
      db
        .select()
        .from(schema.alerts)
        .all()
        .filter((x) => x.kind === "slot_without_spool");
    await evaluateAlerts(db, key, log, undefined, undefined, [], "", app.autoLoad.unloaded(later));
    expect(open()).toMatchObject([
      { entityId: printerId(), context: { count: 2, name: expect.any(String) }, resolvedAt: null },
    ]);
    // A slot you cleared on purpose isn't waiting; one you load isn't either.
    await load(1, null);
    await load(0, a.id);
    expect(app.autoLoad.unloaded(later)).toEqual([]);
    await evaluateAlerts(db, key, log, undefined, undefined, [], "", app.autoLoad.unloaded(later));
    expect(open()[0]?.resolvedAt).not.toBeNull();
  });

  it("a slot you empty stays empty until the printer reads something else there", async () => {
    const a = await spool("#ff8800");
    await trays(tray(0));
    await load(0, null);
    await trays(tray(0, { colorHex: "#ff8800" }));
    expect(placeOf(a.id)).toEqual([null, null]);
    await trays();
    await trays(tray(0));
    expect(placeOf(a.id)).toEqual([0, "printer"]);
  });

  it("your read now reads the slots you emptied again, also when nothing changed", async () => {
    const a = await spool("#ff8800");
    await trays(tray(0));
    expect(placeOf(a.id)).toEqual([0, "printer"]);
    await load(0, null);
    // The printer says the same: the slot stays empty, the read places it again.
    const res = await app.inject({
      method: "POST",
      url: `/api/printers/status/${printerId()}/read`,
    });
    expect(res.statusCode).toBe(204);
    expect(placeOf(a.id)).toEqual([0, "printer"]);
  });

  it("loading a fitting spool into a slot read by tag learns the tag, when the spool has none", async () => {
    const a = await spool("#ff8800");
    const b = await spool("#0000ff");
    await trays(tray(0, { rfid: "T1" }));
    await load(0, a.id);
    expect(row(a.id)?.rfid).toBe("T1");
    // A spool that doesn't fit the reading learns nothing; one with another tag keeps it.
    await load(0, b.id);
    expect(row(b.id)?.rfid).toBeNull();
    tag(b.id, "T2");
    await load(0, b.id);
    expect(row(b.id)?.rfid).toBe("T2");
  });

  it("a job file's colours (Moonraker) load nothing; its Spoolman spool does", async () => {
    const a = await spool("#ff8800");
    await reads([snap(0, { slots: [tray(0)] })]);
    expect(placeOf(a.id)).toEqual([null, null]);
    db.insert(schema.spoolSources)
      .values({ spoolId: a.id, library: "spoolman", source: "spoolman:9" })
      .run();
    await reads([snap(10, { slots: [tray(0, { spoolId: "spoolman:9" })] })]);
    expect(placeOf(a.id)).toEqual([0, "printer"]);
  });
});

describe("read now (6.4.0 Step 11)", () => {
  const printerId = () => db.select().from(schema.printers).get()?.id ?? "";
  const read = () =>
    app.inject({ method: "POST", url: `/api/printers/status/${printerId()}/read` });

  it("makes the printer report again: the slots update and the matching runs", async () => {
    const orange = await spool("#ff8800");
    const idle = { state: "idle" as const, job: undefined, physicalSlots: true };
    await reads([snap(0, { ...idle, slots: [] })]);
    expect((await statuses())[0]?.canRead).toBe(true);
    // Only the printer's answer to the request has the tray.
    state.onRead = () => {
      state.status = [
        snap(1, { ...idle, slots: [{ slot: 0, material: "PLA", colorHex: "#ff8800" }] }),
      ];
    };
    expect((await read()).statusCode).toBe(204);
    expect((await statuses())[0]).toMatchObject({
      snapshot: { slots: [{ slot: 0 }] },
      loaded: [{ slot: 0, spoolId: orange.id, by: "printer" }],
    });
  });

  it("says the printer is offline, or that it couldn't be read", async () => {
    await reads([snap(0)]);
    state.fail = "unreachable";
    expect((await read()).json()).toMatchObject({ error: { code: "printer_offline" } });
    state.fail = "auth_required";
    expect((await read()).json()).toMatchObject({ error: { code: "read_failed" } });
  });

  it("is not offered for a source that can't", async () => {
    await app.close();
    const { readsNow: _, ...plain } = mockAdapter(state);
    app = await buildApp(db, false, dataDir, { adapters: [plain] });
    app.printerStatus.refresh();
    await reads([snap(0)]);
    expect((await statuses())[0]).not.toHaveProperty("canRead");
    expect((await read()).json()).toMatchObject({ error: { code: "read_unsupported" } });
  });
});

describe("printer alerts", () => {
  // The setup sync raised its own.
  const mine = () =>
    db
      .select()
      .from(schema.alerts)
      .all()
      .filter((a) => a.kind.startsWith("print"));
  const alertKinds = () => mine().map((a) => a.kind);
  const idle = snap(0, { state: "idle", job: undefined });

  it("a finished print raises print_finished once, a failed one print_failed", async () => {
    const end = snap(70, { state: "finished" });
    await reads([idle], [snap(10)], [end], [end], [snap(80, { state: "idle", job: undefined })]);
    expect(alertKinds()).toEqual(["print_finished"]);
    const [alert] = mine();
    expect(alert).toMatchObject({
      severity: "success",
      entityType: "print",
      entityId: tracked()[0]?.id,
    });

    const fail = (id: string) => snap(70, { state: "error", job: { id, failureReason: "clog" } });
    await reads([snap(90, { job: { id: "j2", file: "b.gcode" } })], [fail("j2")]);
    expect(alertKinds()).toEqual(["print_finished", "print_failed"]);
  });

  it("a cancelled print raises a warning (6.4.0 Step 14)", async () => {
    await reads([idle], [snap(10)], [snap(70, { state: "cancelled" })]);
    expect(mine()).toMatchObject([
      { kind: "print_cancelled", severity: "warning", entityId: tracked()[0]?.id },
    ]);
  });

  it.each([
    ["success", "finished"],
    ["error", "error"],
    ["warning", "cancelled"],
  ] as const)("with %s switched off, a print that ends %s raises nothing", async (off, end) => {
    const alertSeverities = ALERT_SEVERITIES.filter((s) => s !== off);
    await app.inject({
      method: "PATCH",
      url: `/api/integrations/${integrationId}`,
      payload: { policies: [{ type: "prints", alertSeverities }] },
    });
    await reads([idle], [snap(10)], [snap(70, { state: end })]);
    expect(tracked()).toHaveLength(1);
    expect(alertKinds()).toEqual([]);
  });

  it("a printer silent during a print is offline after the threshold, and back when it answers", async () => {
    await reads([idle], [snap(10)], []);
    const printer = db.select().from(schema.printers).get();
    expect(app.printerStatus.offline()).toEqual([]);
    expect(app.printerStatus.offline(Date.now() + 3 * 60_000)).toEqual([
      { printerId: printer?.id, reason: "printer" },
    ]);
    await reads([snap(100)]);
    expect(app.printerStatus.offline(Date.now() + 3 * 60_000)).toEqual([]);
  });

  it("a printer off while idle is never offline", async () => {
    await reads([idle], []);
    expect(app.printerStatus.offline(Date.now() + 3_600_000)).toEqual([]);
  });

  it("evaluate raises printer_offline for the printers given and resolves it when they answer", async () => {
    const printer = db.select().from(schema.printers).get();
    const log = { warn: () => {}, info: () => {}, debug: () => {} };
    const key = Buffer.alloc(32);
    const printerId = printer?.id ?? "";
    await evaluateAlerts(db, key, log, undefined, undefined, [{ printerId, reason: "printer" }]);
    expect(mine()).toMatchObject([
      { kind: "printer_offline", severity: "warning", entityId: printer?.id, resolvedAt: null },
    ]);
    await evaluateAlerts(db, key, log, undefined, undefined, []);
    expect(mine()[0]?.resolvedAt).not.toBeNull();
  });

  it("evaluate raises printer_unreachable, naming the connector, when the connector went away", async () => {
    const printerId = db.select().from(schema.printers).get()?.id ?? "";
    const log = { warn: () => {}, info: () => {}, debug: () => {} };
    const key = Buffer.alloc(32);
    const silent = [{ printerId, reason: "connector" as const, device: "WS-3" }];
    await evaluateAlerts(db, key, log, undefined, undefined, silent);
    expect(mine()).toMatchObject([
      { kind: "printer_unreachable", context: { device: "WS-3" }, resolvedAt: null },
    ]);
    await evaluateAlerts(db, key, log, undefined, undefined, []);
    expect(mine()[0]?.resolvedAt).not.toBeNull();
  });
});

it("sends every printer's status over SSE, again when one changes", async () => {
  await reads([snap(0)]);
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api/printers/status/events`);
  expect(res.headers.get("content-type")).toBe("text/event-stream");
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const next = async () => {
    const text = new TextDecoder().decode((await reader.read()).value);
    return JSON.parse(text.replace(/^data: /, "")) as PrinterStatus[];
  };
  expect((await next())[0]?.snapshot.state).toBe("printing");
  // A newer read time alone is no change.
  await reads([snap(5)], [snap(6, { state: "paused" })]);
  expect((await next())[0]?.snapshot).toMatchObject({ state: "paused", at: at(6) });
  await reader.cancel();
});

it("a page left open on the stream doesn't hold up close, so a restart goes on (6.3.0 Step 9)", async () => {
  await reads([snap(0)]);
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api/printers/status/events`);
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  await reader.read();
  // Fastify waits for in-flight requests before onClose: the stream must end before that.
  await app.close();
  while (!(await reader.read()).done);
});

describe("a job gone before anyone saw it end (6.4.0 Step 15d)", () => {
  const idle = snap(0, { state: "idle", job: undefined });
  const next = { id: "j2", file: "b.gcode", progress: 1 };
  const reading = { id: "j1", reading: true };
  const read = { id: "j1", slots: [0], totals: [{ slot: 0, grams: 22 }] };
  const printAlerts = () =>
    db
      .select()
      .from(schema.alerts)
      .all()
      .filter((a) => a.kind.startsWith("print_"));
  const syncPrints = () =>
    app.inject({
      method: "POST",
      url: `/api/integrations/${integrationId}/sync`,
      payload: { type: "prints" },
    });
  /** What the source's own history says of it. */
  const history = (outcome: "success" | "failed", grams: number) => [
    {
      externalId: "j1",
      printerExternalId: "mock-1",
      title: "benchy",
      startedAt: at(10),
      durationSec: 4000,
      outcome,
      ...(outcome === "failed" && { failureReason: "clog" }),
      filaments: [{ slot: 0, material: "PLA", colorHex: "#ff8800", grams }],
    },
  ];

  it("is Unknown, raises a warning, and waits even under `never`", async () => {
    await spool("#ff8800");
    db.update(schema.printers).set({ reviewPolicy: "never" }).run();
    await reads([idle], [snap(10)], [snap(700, { job: next, earlier: read })]);
    const [print] = tracked();
    expect(print).toMatchObject({ outcome: "unknown", failureReason: null });
    expect(printAlerts()).toMatchObject([{ kind: "print_unknown", severity: "warning" }]);
    const waiting = { spoolId: null, grams: 22, gramsEstimated: true, dismissed: false };
    expect(usagesOf(print?.id ?? "")).toMatchObject([waiting]);
    // The re-match after a sync leaves it waiting too.
    state.prints = [];
    await syncPrints();
    expect(usagesOf(print?.id ?? "")).toMatchObject([waiting]);
  });

  it("is recorded once its file is read, also after a restart that didn't close the app", async () => {
    await reads([idle], [snap(10)], [snap(700, { job: next, earlier: reading })]);
    expect(tracked()).toEqual([]);
    const stuck = app;
    app = await build();
    app.printerStatus.refresh();
    await reads([snap(710, { job: next, earlier: read })]);
    const [print] = tracked();
    expect(usagesOf(print?.id ?? "")).toMatchObject([{ grams: 22, gramsSource: "file" }]);
    await stuck.close();
  });

  it.each([
    ["success", null],
    ["failed", "clog"],
  ] as const)(
    "takes the outcome the source's own history gives later: %s",
    async (outcome, failureReason) => {
      const s = await spool("#ff8800");
      await reads([idle], [snap(10)], [snap(700, { job: next, earlier: read })]);
      state.prints = history(outcome, 9);
      expect((await syncPrints()).statusCode).toBe(200);
      const [print] = tracked();
      expect(print).toMatchObject({
        outcome,
        failureReason,
        durationSec: 4000,
        durationEstimated: false,
      });
      // The history measured the grams: no longer a guess, so the spool is charged.
      expect(usagesOf(print?.id ?? "")).toMatchObject([
        { spoolId: s.id, grams: 9, gramsEstimated: false, gramsSource: "printer" },
      ]);
    },
  );

  it("an outcome someone set stays", async () => {
    await reads([idle], [snap(10)], [snap(700, { job: next, earlier: read })]);
    const [print] = tracked();
    await app.inject({
      method: "PATCH",
      url: `/api/prints/${print?.id}`,
      payload: { outcome: "cancelled" },
    });
    state.prints = history("success", 9);
    await syncPrints();
    expect(tracked()[0]?.outcome).toBe("cancelled");
  });

  it("is left out of the success rate", async () => {
    await reads(
      [idle],
      [snap(10)],
      [snap(70, { state: "finished" })],
      [snap(90, { job: next })],
      [snap(800, { state: "idle", job: undefined })],
    );
    const printer = db.select().from(schema.printers).get();
    const row = (await app.inject("/api/printers")).json().items[0];
    expect(row.successRate).toBe(100);
    expect((await app.inject(`/api/printers/${printer?.id}/stats`)).json()).toMatchObject({
      printCount: 2,
      successCount: 1,
      unknownCount: 1,
      cancelledCount: 0,
    });
    expect((await app.inject("/api/stats")).json().totals).toMatchObject({
      prints: 2,
      successes: 1,
      unknownOutcomes: 1,
    });
  });
});

describe("accessories the printer reports (6.4.0 Step 13)", () => {
  const ams = { type: "AMS", name: "AMS Lite", serial: "AMS-SN-1", firmware: "00.00.08.15" };
  const idle = (s = 0) => snap(s, { state: "idle", job: undefined, slots: [], modules: [ams] });
  const found = () =>
    db
      .select()
      .from(schema.alerts)
      .all()
      .filter((a) => a.kind === "accessory_found");
  const printerId = () => db.select().from(schema.printers).get()?.id ?? "";
  const accessory = async (install?: { printerId: string }) =>
    (
      await app.inject({
        method: "POST",
        url: "/api/accessories",
        payload: {
          name: "AMS",
          type: "AMS",
          serial: "ams-sn-1",
          ...(install && { install: { ...install, installedAt: at(0) } }),
        },
      })
    ).json();
  const evaluate = () =>
    evaluateAlerts(db, Buffer.alloc(32), { warn: () => {}, info: () => {}, debug: () => {} });

  it("a new one: one alert per serial, with what Add fills in; another read adds none", async () => {
    await reads([idle()], [idle(10)]);
    expect(found()).toMatchObject([
      {
        severity: "warning",
        module: "printers",
        entityType: "module",
        entityId: "AMS-SN-1",
        resolvedAt: null,
        context: {
          case: "new",
          name: "AMS Lite",
          type: "AMS",
          serial: "AMS-SN-1",
          firmware: "00.00.08.15",
          printerId: printerId(),
          printer: "01-Mock printer",
        },
      },
    ]);
    // Added and put on this printer: it resolves, and the printer's next reads raise nothing.
    await accessory({ printerId: printerId() });
    await evaluate();
    expect(found()[0]?.resolvedAt).not.toBeNull();
    await reads([], [idle(20)]);
    expect(found()).toHaveLength(1);
  });

  it("known and on this printer: nothing", async () => {
    await accessory({ printerId: printerId() });
    await reads([idle()]);
    expect(found()).toEqual([]);
  });

  it("known, not installed or on another printer: install or move it", async () => {
    const a = await accessory();
    await reads([idle()]);
    expect(found()[0]?.context).toMatchObject({ case: "uninstalled", accessoryId: a.id });
    const other = (
      await app.inject({
        method: "POST",
        url: "/api/printers",
        payload: { name: "P1S", modelId: modelIdFor(db, "Bambu Lab", "P1S") },
      })
    ).json();
    await app.inject({
      method: "POST",
      url: `/api/accessories/${a.id}/installs`,
      payload: { printerId: other.id, installedAt: at(0) },
    });
    // Reconnected: the same alert, now a move.
    await reads([], [idle(10)]);
    expect(found()).toHaveLength(1);
    expect(found()[0]?.context).toMatchObject({ case: "moved", from: "02-P1S" });
  });

  it("dismissed: that serial isn't asked about again", async () => {
    await reads([idle()]);
    const id = found()[0]?.id;
    await app.inject({ method: "PATCH", url: `/api/alerts/${id}`, payload: { action: "dismiss" } });
    await evaluate();
    await reads([], [idle(10)]);
    expect(found()).toMatchObject([{ id, resolvedAt: null }]);
    expect(found()[0]?.dismissedAt).not.toBeNull();
  });
});

describe("grams the printer didn't report (ADR-0015)", () => {
  const job = (name: string) =>
    new Uint8Array(
      readFileSync(new URL(`../../../packages/3mf/fixtures/job-headers/${name}`, import.meta.url)),
    );
  const record = (
    outcome: "success" | "cancelled",
    progress: { layer?: number; totalLayers?: number; progress?: number },
    file?: Awaited<ReturnType<typeof readJobTotals>>,
    title = "benchy",
    plate?: number,
  ) => {
    const syncer = createSyncer(db, [mockAdapter(state)], loadKey(dataDir), app.log, dataDir);
    syncer.recordPrint(
      integrationId,
      {
        print: {
          externalId: "j9",
          printerExternalId: "mock-1",
          title,
          ...(plate && { plate }),
          startedAt: at(0),
          outcome,
          filaments: [{ slot: 0, material: "PLA", colorHex: "#ff8800" }],
        },
        partial: false,
        endSeen: true,
        job: progress,
      },
      file,
    );
    const [print] = db.select().from(schema.prints).where(eq(schema.prints.externalId, "j9")).all();
    return usagesOf(print?.id ?? "");
  };

  it("a file's totals from the fixtures; none for a slicer that wrote none", async () => {
    for (const [name, grams] of [
      ["orcaslicer-klipper.gcode", 0.99],
      ["prusaslicer-klipper.gcode", 1.2],
      ["prusaslicer.bgcode", 1.2],
    ] as const) {
      const [u] = record("success", {}, await readJobTotals(job(name)), `t-${name}`);
      expect(u).toMatchObject({ grams, gramsSource: "file", gramsEstimated: false });
      db.delete(schema.printFilamentUsages).run();
      db.delete(schema.prints).run();
    }
  });

  it("a print cancelled on layer 6 of 45 at 40% gets 6/45 of the file's grams, estimated", async () => {
    const totals = [{ slot: 0, grams: 4.35 }];
    const [u] = record("cancelled", { layer: 6, totalLayers: 45, progress: 40 }, totals);
    expect(u).toMatchObject({ grams: 0.58, gramsSource: "file", gramsEstimated: true });
  });

  it("the project plate answers when there is no file, and says it is the plate", async () => {
    const project = db
      .insert(schema.projects)
      .values({
        number: 7,
        name: "Benchy",
        meta: { files: [{ path: "benchy.3mf", kind: "model", size: 1 }] },
      })
      .returning()
      .get();
    db.insert(schema.projectSlicePlates)
      .values({
        projectId: project.id,
        file: "benchy.3mf",
        plate: 1,
        fileSize: 1,
        fileMtimeMs: 1,
        fileSha256: "x",
        slicedFilaments: [{ slot: 1, grams: 8, material: "PLA" }],
      })
      .run();
    const [u] = record("cancelled", { layer: 15, totalLayers: 30 });
    expect(u).toMatchObject({ grams: 4, gramsSource: "plate", gramsEstimated: true });
  });

  it("nothing to go on: the slot waits in Filament to review, grams unknown, never booked", async () => {
    const s = await spool("#ff8800");
    expect(record("success", {})).toMatchObject([
      { spoolId: null, grams: null, slot: 0, gramsSource: null, suggestedSpoolId: s.id },
    ]);
  });

  it("grams unknown wait under every review level, never 0 g (Step 8h)", async () => {
    await spool("#ff8800");
    db.update(schema.printers).set({ reviewPolicy: "never" }).run();
    expect(record("success", {})).toMatchObject([{ spoolId: null, grams: null, dismissed: false }]);
    const review = (await app.inject("/api/prints/filament-review")).json();
    expect(review.items).toMatchObject([{ grams: null }]);
    const [print] = db.select().from(schema.prints).where(eq(schema.prints.externalId, "j9")).all();
    const detail = (await app.inject(`/api/prints/${print?.id}`)).json();
    // Left out of the cost and counted, as unpriced grams are.
    expect(detail.cost).toMatchObject({ material: 0, unknownSlots: 1 });
  });

  it("an unknown slot takes a spool only with the grams a person types", async () => {
    const s = await spool("#ff8800");
    const [u] = record("success", {});
    const assign = (grams?: number) =>
      app.inject({
        method: "POST",
        url: `/api/prints/filament-review/${u?.id}/assign`,
        payload: { spoolId: s.id, ...(grams && { grams }) },
      });
    expect((await assign()).json().error).toMatchObject({ code: "grams_required" });
    const bulk = await app.inject({
      method: "POST",
      url: "/api/prints/filament-review/accept",
      payload: { usageIds: [u?.id] },
    });
    expect(bulk.json()).toMatchObject({ done: [], blocked: [{ code: "grams_required" }] });
    expect((await assign(6)).statusCode).toBe(204);
    expect(usagesOf(u?.printId ?? "")).toMatchObject([
      { spoolId: s.id, grams: 6, gramsSource: null },
    ]);
  });

  it("a source with no print history keeps its level and tracking on its live status policy", async () => {
    const s = await spool("#ff8800");
    const patch = (policies: object[]) =>
      app.inject({
        method: "PATCH",
        url: `/api/integrations/${integrationId}`,
        payload: { policies },
      });
    // Its print history settings would say otherwise: a status-only source has none to read.
    expect((await patch([{ type: "prints", reviewPolicy: "never" }])).statusCode).toBe(200);
    const live = await patch([
      { type: "printerStatus", reviewPolicy: "always", trackUsage: false },
    ]);
    expect(live.statusCode).toBe(200);
    expect(
      live.json().policies.find((p: { type: string }) => p.type === "printerStatus"),
    ).toMatchObject({ reviewPolicy: "always", trackUsage: false });

    // PrusaLink, OctoPrint: live status, no print history.
    const statusOnly = {
      ...mockAdapter(state),
      capabilities: ["printers", "printerStatus"] as const,
    };
    const syncer = createSyncer(db, [statusOnly], loadKey(dataDir), app.log, dataDir);
    // Each its own start: one printer, two starts within a minute are one print (the dedupe).
    const print = (externalId: string, startedAt: string) =>
      syncer.recordPrint(integrationId, {
        print: {
          externalId,
          printerExternalId: "mock-1",
          title: "benchy",
          startedAt,
          outcome: "success",
          filaments: [{ slot: 0, material: "PLA", colorHex: "#ff8800", grams: 5 }],
        },
        partial: false,
        endSeen: true,
        job: {},
      });
    const usage = (externalId: string) => {
      const [p] = db
        .select()
        .from(schema.prints)
        .where(eq(schema.prints.externalId, externalId))
        .all();
      return usagesOf(p?.id ?? "");
    };
    // `always`: the sure spool is only suggested.
    expect(print("s1", at(0))).toBe(true);
    expect(usage("s1")).toMatchObject([{ spoolId: null, suggestedSpoolId: s.id }]);
    // `never` with tracking off: linked, nothing taken from the spool.
    await patch([{ type: "printerStatus", reviewPolicy: "never" }]);
    expect(print("s2", new Date(Date.UTC(2026, 10, 15, 11)).toISOString())).toBe(true);
    expect(usage("s2")).toMatchObject([{ spoolId: s.id, grams: 5 }]);
    const left = (await app.inject(`/api/filament/spools/${s.id}`)).json().remainingGrams;
    expect(left).toBe(1000);
  });

  it("estimated grams wait with the spool suggested; under the printer's `never` they are charged", async () => {
    const s = await spool("#ff8800");
    const totals = [{ slot: 0, grams: 4.35 }];
    const cut = { layer: 6, totalLayers: 45, progress: 40 };
    expect(record("cancelled", cut, totals)).toMatchObject([
      { spoolId: null, suggestedSpoolId: s.id, gramsEstimated: true, dismissed: false },
    ]);
    db.delete(schema.printFilamentUsages).run();
    db.delete(schema.prints).run();
    db.update(schema.printers).set({ reviewPolicy: "never" }).run();
    expect(record("cancelled", cut, totals)).toMatchObject([
      { spoolId: s.id, suggestedSpoolId: null, gramsEstimated: true },
    ]);
  });
});

describe("one printer, two sources (ADR-0015: Bambu Cloud and Bambu LAN)", () => {
  /** A second source of the same printer (same serial), its printers synced. */
  const second = async () => {
    const id = (
      await app.inject({
        method: "POST",
        url: "/api/integrations",
        payload: { adapterId: "mock", secrets: { token: "t" } },
      })
    ).json().id as string;
    await app.inject({
      method: "POST",
      url: `/api/integrations/${id}/sync`,
      payload: { type: "printers" },
    });
    return id;
  };
  const syncer = () => createSyncer(db, [mockAdapter(state)], loadKey(dataDir), app.log, dataDir);
  /** A print the second source's job tracker saw end. */
  const lan = (
    id: string,
    externalId: string,
    startedAt: string,
    peerId?: string,
    /** Null: it couldn't read the job file, nor find a plate. */
    grams: number | null = 4,
    /** Unknown: nobody saw it end, so the file's grams are a guess. */
    outcome: "success" | "unknown" = "success",
  ) =>
    syncer().recordPrint(id, {
      print: {
        externalId,
        ...(peerId && { peerId }),
        printerExternalId: "mock-1",
        title: "benchy",
        startedAt,
        outcome,
        filaments: [
          {
            slot: 0,
            material: "PLA",
            colorHex: "#ff8800",
            ...(grams != null && { grams }),
            ...(outcome === "unknown" && { gramsSource: "file" as const, gramsEstimated: true }),
          },
        ],
      },
      partial: false,
      endSeen: true,
      job: {},
    });
  const syncPrints = (id: string) =>
    app.inject({
      method: "POST",
      url: `/api/integrations/${id}/sync`,
      payload: { type: "prints" },
    });
  const printsOf = () => db.select().from(schema.prints).all();

  it("the second source of a serial is linked to the printer, not imported again", async () => {
    const lanId = await second();
    expect(db.select().from(schema.printers).all()).toHaveLength(1);
    const [printer] = db.select().from(schema.printers).all();
    expect(db.select().from(schema.printerSources).all()).toMatchObject([
      { printerId: printer?.id, integrationId: lanId, externalId: "mock-1" },
    ]);
    // Synced again: still linked, nothing new to import.
    await second();
    expect(db.select().from(schema.printers).all()).toHaveLength(1);
    // Its status shows on that printer.
    app.printerStatus.refresh();
    await reads([snap(0)]);
    expect((await statuses()).map((s) => [s.printerId, s.integrationId])).toContainEqual([
      printer?.id,
      lanId,
    ]);
  });

  it("each print once: the live one names the cloud's task id, whichever comes first", async () => {
    const lanId = await second();
    // The LAN saw job-1 end first and names the cloud's id. It joined half-way, so its start is
    // minutes off: only the id can tell.
    const job1 = state.prints[0];
    if (!job1) throw new Error("fixture");
    const late = new Date(Date.parse(job1.startedAt) + 300_000).toISOString();
    expect(lan(lanId, "100000001", late, job1.externalId)).toBe(true);
    await syncPrints(integrationId);
    expect(
      printsOf()
        .map((p) => p.externalId)
        .sort(),
    ).toEqual(["100000001", "job-2", "job-3"]);
    // The cloud had job-3 already: the LAN's copy isn't written.
    const job3 = state.prints[2];
    expect(lan(lanId, "100000003", job3?.startedAt ?? "", job3?.externalId)).toBe(false);
    expect(printsOf()).toHaveLength(3);
  });

  it("a print neither names is the same print when they started within a minute", async () => {
    const lanId = await second();
    const job2 = state.prints[1];
    const near = new Date(Date.parse(job2?.startedAt ?? "") - 50_000).toISOString();
    const far = new Date(Date.parse(job2?.startedAt ?? "") - 70_000).toISOString();
    await syncPrints(integrationId);
    expect(lan(lanId, "local-1", near)).toBe(false);
    expect(lan(lanId, "local-2", far)).toBe(true);
  });

  it("the other source's grams fill a slot that has none, by slot, and it is charged (Step 8h)", async () => {
    const lanId = await second();
    const s = await spool("#ff8800");
    const job1 = state.prints[0];
    if (!job1) throw new Error("fixture");
    lan(lanId, "100000001", job1.startedAt, job1.externalId, null);
    const [print] = printsOf();
    // Dropped by the review level before Step 8h: "Not tracked".
    db.update(schema.printFilamentUsages).set({ dismissed: true }).run();
    expect(usagesOf(print?.id ?? "")).toMatchObject([{ grams: null, spoolId: null }]);
    await syncPrints(integrationId);
    expect(printsOf()).toHaveLength(3);
    expect(usagesOf(print?.id ?? "")).toMatchObject([
      { grams: 10, gramsSource: "cloud", dismissed: false, spoolId: s.id },
    ]);
  });

  it("never over grams a slot has: the printer's, the file's, the plate's or a person's", async () => {
    const lanId = await second();
    const [j1, j2, j3] = state.prints;
    for (const [n, j] of [j1, j2, j3].entries())
      lan(lanId, `10000000${n + 1}`, j?.startedAt ?? "", j?.externalId, n ? null : 4);
    const usage = (externalId: string) =>
      usagesOf(printsOf().find((p) => p.externalId === externalId)?.id ?? "")[0];
    const set = (externalId: string, v: object) =>
      db
        .update(schema.printFilamentUsages)
        .set(v)
        .where(eq(schema.printFilamentUsages.id, usage(externalId)?.id ?? ""))
        .run();
    set("100000002", { grams: 5, gramsSource: "plate" });
    set("100000003", { grams: 7, gramsSource: null });
    await syncPrints(integrationId);
    expect(["100000001", "100000002", "100000003"].map(usage)).toMatchObject([
      { grams: 4, gramsSource: "printer" },
      { grams: 5, gramsSource: "plate" },
      { grams: 7, gramsSource: null },
    ]);
  });

  it("a ranged sync fills a print stored before it could (#623)", async () => {
    const lanId = await second();
    const job1 = state.prints[0];
    if (!job1) throw new Error("fixture");
    lan(lanId, "100000001", job1.startedAt, job1.externalId, null);
    await syncPrints(integrationId);
    // As before Step 8h: the twin left it with nothing.
    db.update(schema.printFilamentUsages)
      .set({ grams: null, gramsSource: null, spoolId: null, dismissed: true })
      .run();
    const day = job1.startedAt.slice(0, 10);
    await app.inject({
      method: "POST",
      url: `/api/integrations/${integrationId}/sync`,
      payload: { type: "prints", from: `${day}T00:00:00.000Z`, to: `${day}T23:59:00.000Z` },
    });
    const print = printsOf().find((p) => p.externalId === "100000001");
    expect(usagesOf(print?.id ?? "")).toMatchObject([
      { grams: 10, gramsSource: "cloud", dismissed: false },
    ]);
  });

  describe("a twin in a review (6.4.0 Step 7)", () => {
    const open = async () =>
      (
        await app.inject({
          method: "POST",
          url: `/api/import/integration/${integrationId}/prints?from=2000-01-01T00:00:00.000Z`,
        })
      ).json() as {
        uploadId: string;
        rows: {
          row: number;
          raw: Record<string, unknown>;
          status: string;
          action: string;
          auto?: string;
          targetId: string | null;
        }[];
      };
    const update = (r: Awaited<ReturnType<typeof open>>, row: number, targetId: string) =>
      app.inject({
        method: "POST",
        url: "/api/import/prints/apply",
        payload: {
          uploadId: r.uploadId,
          policy: "overwrite",
          decisions: [{ row, action: "update", targetId }],
        },
      });

    it("is a row on the stored print: Skip preselected, never waiting, and Update corrects it", async () => {
      const lanId = await second();
      const s = await spool("#ff8800");
      const job1 = state.prints[0];
      if (!job1) throw new Error("fixture");
      lan(lanId, "100000001", job1.startedAt, job1.externalId, 4);
      const stored = printsOf().find((p) => p.externalId === "100000001");
      const before = usagesOf(stored?.id ?? "");
      expect(before).toMatchObject([{ grams: 4, spoolId: s.id }]);

      const first = await open();
      const twin = first.rows.find((r) => r.targetId === stored?.id);
      expect(twin).toMatchObject({ status: "changed", action: "skip" });
      expect(twin?.auto).toBeUndefined();
      // The start never differs: the two sources name it up to a minute apart.
      expect(twin?.raw.startedAt).toBe(stored?.startedAt);
      expect(printsOf()).toHaveLength(1);

      expect((await update(first, twin?.row ?? 0, stored?.id ?? "")).statusCode).toBe(200);
      expect(printsOf()).toHaveLength(1);
      expect(printsOf().find((p) => p.id === stored?.id)).toMatchObject({
        title: "Mock print 1",
        durationSec: 3600,
        externalId: "100000001",
      });
      expect(usagesOf(stored?.id ?? "")).toMatchObject([
        { grams: 10, gramsSource: "cloud", spoolId: s.id, slot: 0 },
      ]);
      // Corrected: the same row is identical now.
      const again = await open();
      expect(again.rows.find((r) => r.targetId === stored?.id)).toMatchObject({
        status: "identical",
      });
    });

    it("a slot the other source doesn't have is kept by an update", async () => {
      const lanId = await second();
      const job1 = state.prints[0];
      if (!job1) throw new Error("fixture");
      syncer().recordPrint(lanId, {
        print: {
          externalId: "100000001",
          peerId: job1.externalId,
          printerExternalId: "mock-1",
          title: "benchy",
          startedAt: job1.startedAt,
          outcome: "success",
          filaments: [
            { slot: 0, material: "PLA", colorHex: "#ff8800", grams: 4 },
            { slot: 1, material: "PETG", colorHex: "#0000ff", grams: 6 },
          ],
        },
        partial: false,
        endSeen: true,
        job: {},
      });
      const stored = printsOf().find((p) => p.externalId === "100000001");
      // You chose not to track it: an update of another slot doesn't make it wait again.
      db.update(schema.printFilamentUsages)
        .set({ dismissed: true })
        .where(eq(schema.printFilamentUsages.slot, 1))
        .run();
      const r = await open();
      const twin = r.rows.find((x) => x.targetId === stored?.id);
      expect(twin?.raw.grams2).toBeUndefined();
      await update(r, twin?.row ?? 0, stored?.id ?? "");
      const bySlot = (n: number) => usagesOf(stored?.id ?? "").find((u) => u.slot === n);
      expect(bySlot(0)).toMatchObject({ grams: 10, gramsSource: "cloud" });
      expect(bySlot(1)).toMatchObject({ grams: 6, material: "PETG", dismissed: true });
    });

    it("a title-only update leaves the slots alone", async () => {
      const lanId = await second();
      const job1 = state.prints[0];
      if (!job1) throw new Error("fixture");
      lan(lanId, "100000001", job1.startedAt, job1.externalId, 10);
      const stored = printsOf().find((p) => p.externalId === "100000001");
      const before = usagesOf(stored?.id ?? "");
      const r = await open();
      const twin = r.rows.find((x) => x.targetId === stored?.id);
      expect(twin?.status).toBe("changed");
      await update(r, twin?.row ?? 0, stored?.id ?? "");
      expect(printsOf().find((p) => p.id === stored?.id)?.title).toBe("Mock print 1");
      expect(usagesOf(stored?.id ?? "")).toEqual(before);
    });

    it("an automatic sync still shows no twin and only fills empty grams", async () => {
      const lanId = await second();
      const job1 = state.prints[0];
      if (!job1) throw new Error("fixture");
      lan(lanId, "100000001", job1.startedAt, job1.externalId, 4);
      await syncPrints(integrationId);
      const stored = printsOf().find((p) => p.externalId === "100000001");
      expect(printsOf()).toHaveLength(3);
      expect(usagesOf(stored?.id ?? "")).toMatchObject([{ grams: 4, gramsSource: "printer" }]);
    });
  });

  it("the cloud's copy says how an Unknown print ended; a success's file grams are real (Step 15d)", async () => {
    const lanId = await second();
    const [done, broke] = state.prints;
    if (!done || !broke) throw new Error("fixture");
    lan(lanId, "100000001", done.startedAt, done.externalId, 4, "unknown");
    lan(lanId, "100000002", broke.startedAt, broke.externalId, 4, "unknown");
    await syncPrints(integrationId);
    const of = (externalId: string) => {
      const p = printsOf().find((x) => x.externalId === externalId);
      return { print: p, usage: usagesOf(p?.id ?? "")[0] };
    };
    expect(of("100000001").print?.outcome).toBe("success");
    expect(of("100000001").usage).toMatchObject({ grams: 4, gramsEstimated: false });
    expect(of("100000002").print?.outcome).toBe("failed");
    expect(of("100000002").usage).toMatchObject({ grams: 4, gramsEstimated: true });
  });

  it("both sources watching the same print record it once", async () => {
    await second();
    app.printerStatus.refresh();
    const end = snap(70, { state: "finished", job: { id: "j1" } });
    await reads([snap(10)], [end], [snap(80, { state: "idle", job: undefined })]);
    expect(tracked()).toHaveLength(1);
  });
});

describe("a spool's tag (Bambu AMS RFID)", () => {
  const record = (externalId: string, rfid: string, startedAt = at(0)) =>
    createSyncer(db, [mockAdapter(state)], loadKey(dataDir), app.log, dataDir).recordPrint(
      integrationId,
      {
        print: {
          externalId,
          printerExternalId: "mock-1",
          title: "benchy",
          startedAt,
          outcome: "success",
          filaments: [{ slot: 2, material: "PLA", colorHex: "#ff8800", grams: 5, rfid }],
        },
        partial: false,
        endSeen: true,
        job: {},
      },
    );
  const printUsages = (externalId: string) =>
    usagesOf(
      db.select().from(schema.prints).where(eq(schema.prints.externalId, externalId)).get()?.id ??
        "",
    );
  const tagOf = (id: string) =>
    db.select().from(schema.spools).where(eq(schema.spools.id, id)).get()?.rfid;

  it("is learned by the spool a sure match charged; that spool is then sure among look-alikes", async () => {
    const first = await spool("#ff8800");
    record("p1", "TAG-A");
    expect(printUsages("p1")).toMatchObject([{ spoolId: first.id, rfid: "TAG-A" }]);
    expect(tagOf(first.id)).toBe("TAG-A");
    // A second orange spool: colour alone is a guess now, the tag isn't.
    await spool("#ff8800");
    record("p2", "TAG-A", at(100));
    expect(printUsages("p2")).toMatchObject([{ spoolId: first.id }]);
  });

  it("a slot waiting for review gives its tag to the spool a person picks", async () => {
    const a = await spool("#ff8800");
    const b = await spool("#ff8800");
    record("p1", "TAG-B");
    const [waiting] = printUsages("p1");
    expect(waiting).toMatchObject({ spoolId: null, rfid: "TAG-B" });
    const res = await app.inject({
      method: "POST",
      url: `/api/prints/filament-review/${waiting?.id}/assign`,
      payload: { spoolId: b.id },
    });
    expect(res.statusCode).toBeLessThan(300);
    expect(tagOf(b.id)).toBe("TAG-B");
    expect(tagOf(a.id)).toBeNull();
    record("p2", "TAG-B", at(100));
    expect(printUsages("p2")).toMatchObject([{ spoolId: b.id }]);
  });

  it("can be forgotten on the spool; the next charge teaches it again", async () => {
    const a = await spool("#ff8800");
    record("p1", "TAG-C");
    expect(tagOf(a.id)).toBe("TAG-C");
    const res = await app.inject({ method: "DELETE", url: `/api/filament/spools/${a.id}/rfid` });
    expect(res.json()).toMatchObject({ id: a.id, rfid: null });
    expect(tagOf(a.id)).toBeNull();
    record("p2", "TAG-C", at(100));
    expect(tagOf(a.id)).toBe("TAG-C");
  });
});

describe("a print edited on its form (6.5.0 Step 11b)", () => {
  const colors = ["#ff8800", "#00aa00", "#0000ff"];
  // Slots 1-3: a line's place on the form (0-2) is never its slot.
  const recordThree = () =>
    createSyncer(db, [mockAdapter(state)], loadKey(dataDir), app.log, dataDir).recordPrint(
      integrationId,
      {
        print: {
          externalId: "p1",
          printerExternalId: "mock-1",
          title: "benchy",
          startedAt: at(0),
          outcome: "success",
          filaments: colors.map((colorHex, i) => ({
            slot: i + 1,
            material: "PLA",
            colorHex,
            grams: 5,
            rfid: `TAG-${i + 1}`,
          })),
        },
        partial: false,
        endSeen: true,
        job: {},
      },
    );
  const printId = () =>
    db.select().from(schema.prints).where(eq(schema.prints.externalId, "p1")).get()?.id ?? "";
  const lines = () =>
    usagesOf(printId())
      .map(({ spoolId, slot, rfid, material, colorHex }) => ({
        spoolId,
        slot,
        rfid,
        material,
        colorHex,
      }))
      .sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99));
  const tags = () =>
    db
      .select({ id: schema.spools.id, rfid: schema.spools.rfid })
      .from(schema.spools)
      .all()
      .filter((s) => s.rfid);
  const save = async (usages: { id?: string; spoolId: string; grams: number }[]) => {
    const res = await app.inject({
      method: "PATCH",
      url: `/api/prints/${printId()}`,
      payload: { usages },
    });
    expect(res.statusCode).toBe(200);
  };
  // What the form sends: each line's id, spool and grams.
  const asForm = async () =>
    (await app.inject(`/api/prints/${printId()}`))
      .json()
      .usages.filter((u: { spoolId: string | null }) => u.spoolId)
      .map((u: { id: string; spoolId: string; grams: number }) => ({
        id: u.id,
        spoolId: u.spoolId,
        grams: u.grams,
      }));

  it("saved without a change, keeps each line's slot, tag, material and colour; no tag moves", async () => {
    for (const c of colors) await spool(c);
    recordThree();
    const before = lines();
    const tagsBefore = tags();
    expect(before.map((l) => l.slot)).toEqual([1, 2, 3]);
    expect(before.every((l) => l.spoolId && l.rfid && l.material)).toBe(true);
    await save(await asForm());
    expect(lines()).toEqual(before);
    expect(tags()).toEqual(tagsBefore);
  });

  it("a changed spool keeps its line's slot and takes the tag; a new row has no slot or tag", async () => {
    const [a, b, c] = [await spool("#ff8800"), await spool("#00aa00"), await spool("#0000ff")];
    const other = await spool("#888888");
    recordThree();
    const rows = await asForm();
    const second = rows.find((r: { spoolId: string }) => r.spoolId === b.id);
    second.spoolId = other.id;
    await save([...rows, { spoolId: a.id, grams: 2 }]);
    expect(lines()).toEqual([
      expect.objectContaining({ spoolId: a.id, slot: 1, rfid: "TAG-1" }),
      expect.objectContaining({ spoolId: other.id, slot: 2, rfid: "TAG-2", colorHex: "#00aa00" }),
      expect.objectContaining({ spoolId: c.id, slot: 3, rfid: "TAG-3" }),
      { spoolId: a.id, slot: null, rfid: null, material: null, colorHex: null },
    ]);
    expect(tags()).toEqual(
      expect.arrayContaining([
        { id: other.id, rfid: "TAG-2" },
        { id: a.id, rfid: "TAG-1" },
      ]),
    );
    expect(tags().some((t) => t.id === b.id)).toBe(false);
  });
});

describe("sort and filter by Monitoring (6.1.0 Step 3)", () => {
  it("lists the printers by their live state, paged in SQL", async () => {
    const mine = (
      await app.inject({
        method: "POST",
        url: "/api/printers",
        payload: { name: "Plain", modelId: modelIdFor(db, "Bambu Lab", "P1S") },
      })
    ).json();
    await reads([snap(0)]);
    const names = async (query: string) =>
      ((await app.inject(`/api/printers?${query}`)).json().items as { id: string }[]).map(
        (p) => p.id,
      );
    const live = (await statuses())[0]?.printerId as string;
    // Printing is only the synced printer; the one nothing reads is not monitored.
    expect(await names("monitoring=printing")).toEqual([live]);
    expect(await names("monitoring=none")).toEqual([mine.id]);
    expect(await names("monitoring=printing,none")).toHaveLength(2);
    expect(await names("monitoring=offline")).toEqual([]);
    // Not monitored ranks first, printing after it; descending reverses.
    expect(await names("sort=monitoring")).toEqual([mine.id, live]);
    expect(await names("sort=-monitoring")).toEqual([live, mine.id]);
    expect((await app.inject("/api/printers?monitoring=bogus")).statusCode).toBe(400);
  });
});
