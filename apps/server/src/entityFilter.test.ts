import { openDb, schema } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";
import { insertPreset, QUOTE_BODY } from "./testSeed.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db, false, ".");
});

const send = (method: "GET" | "POST" | "PATCH" | "PUT", url: string, payload?: object) =>
  app.inject({ method, url, payload });

const made = async (url: string, payload: object) => {
  const res = await send("POST", url, payload);
  if (res.statusCode !== 201) throw new Error(`POST ${url}: ${res.body}`);
  return res.json() as { id: string };
};

/** A list's ids, sorted: a list sorts by its own field, not by the filter. */
const ids = async (url: string) =>
  (await send("GET", url))
    .json()
    .items.map((x: { id: string }) => x.id)
    .sort();

const print = (printerId: string, projectId: string) =>
  made("/api/prints", {
    printerId,
    projectId,
    title: "Part",
    startedAt: "2026-01-01T10:00:00.000Z",
    durationSec: 3600,
    outcome: "success",
  });

describe("entity filters", () => {
  it("orders and quotes take a client by text, and by ids as before", async () => {
    const ana = await made("/api/clients", { name: "Ana Pereira", mobile: "1" });
    const joana = await made("/api/clients", { name: "Joana Costa", mobile: "2" });
    const rui = await made("/api/clients", { name: "Rui Sá", mobile: "3" });
    const lamp = await made("/api/projects", { name: "Lamp" });
    const order = (clientId: string) =>
      made("/api/orders", { projectIds: [lamp.id], price: 10, clientId });
    const quote = (clientId: string) => made("/api/costs/quotes", { ...QUOTE_BODY, clientId });
    const [oa, ob, or] = [await order(ana.id), await order(joana.id), await order(rui.id)];
    const [qa, qb, qr] = [await quote(ana.id), await quote(joana.id), await quote(rui.id)];

    // "ANA" holds in "Ana Pereira" and in "Joana", any case; Rui is out.
    expect(await ids("/api/orders?clientId=~ANA")).toEqual([oa.id, ob.id].sort());
    expect(await ids("/api/costs/quotes?clientId=~ana")).toEqual([qa.id, qb.id].sort());
    expect((await send("GET", "/api/orders?clientId=~zzz")).json().total).toBe(0);
    // Ids as they were.
    expect(await ids(`/api/orders?clientId=${ana.id},${rui.id}`)).toEqual([oa.id, or.id].sort());
    expect(await ids(`/api/costs/quotes?clientId=${joana.id}`)).toEqual([qb.id]);
    expect(await ids(`/api/costs/quotes?clientId=${rui.id}`)).toEqual([qr.id]);
  });

  it("prints take a project by its name or its number, and a printer", async () => {
    const kitten = await made("/api/projects", { name: "Kitten" }); // 1-Kitten
    const dragon = await made("/api/projects", { name: "Dragon" }); // 2-Dragon
    const x1 = await made("/api/printers", {
      name: "X1",
      modelId: modelIdFor(db, "Acme", "X1"),
      powerW: 100,
    });
    const a1 = await made("/api/printers", {
      name: "A1",
      modelId: modelIdFor(db, "Acme", "A1"),
      powerW: 100,
    });
    const onX1 = await print(x1.id, kitten.id);
    const onA1 = await print(a1.id, dragon.id);

    expect(await ids("/api/prints?projectId=~dragon")).toEqual([onA1.id]);
    expect(await ids("/api/prints?projectId=~1-kitten")).toEqual([onX1.id]);
    expect(await ids("/api/prints?printerId=~x1")).toEqual([onX1.id]);
    expect((await send("GET", "/api/prints?projectId=~zzz")).json().total).toBe(0);
  });

  it("every other entity key takes a text", async () => {
    const brand = await made("/api/brands", { name: "Acme" });
    const model = await made("/api/printer-models", { brandId: brand.id, model: "X1" });
    const machine = insertPreset(db, "machinePresets", {
      name: "0.4 nozzle",
      printerModelId: model.id,
    });
    const process = insertPreset(db, "processPresets", {
      name: "0.2 fine",
      printerModelId: model.id,
    });
    const filamentBrand = await made("/api/filament-brands", { name: "Acme" });
    const material = await made("/api/filament-materials", { name: "PLA" });
    const preset = insertPreset(db, "filamentPresets", {
      brandId: filamentBrand.id,
      materialId: material.id,
      name: "Basic",
      densityGcm3: 1.24,
    });
    const printer = await made("/api/printers", {
      name: "X1",
      modelId: model.id,
      powerW: 100,
    });
    const accessory = await made("/api/accessories", {
      name: "AMS",
      type: "AMS",
      state: "working",
      install: { printerId: printer.id, installedAt: "2026-01-01T10:00:00.000Z" },
    });
    const spool = await made("/api/filament/spools", {
      brandId: filamentBrand.id,
      materialId: material.id,
      name: "Basic",
      initialGrams: 1000,
      pricePaid: 100,
    });
    const project = await made("/api/projects", { name: "Vase" });
    const onPrinter = await print(printer.id, project.id);
    const order = await made("/api/orders", { projectIds: [project.id], price: 1 });
    const quote = await made("/api/costs/quotes", { ...QUOTE_BODY, projectIds: [project.id] });
    const gift = await made("/api/tags", { name: "gift", color: "#00ff00" });
    for (const [type, id] of [
      ["printer", printer.id],
      ["accessory", accessory.id],
      ["spool", spool.id],
      ["project", project.id],
      ["print", onPrinter.id],
      ["order", order.id],
      ["quote", quote.id],
    ] as const)
      await send("PUT", `/api/tags/taggings/${type}/${id}`, { tagIds: [gift.id] });

    const cases: [string, string, string[]][] = [
      ["/api/accessories", "printerId=~x1", [accessory.id]],
      ["/api/accessories", "tagId=~gif", [accessory.id]],
      ["/api/printer-models", "brandId=~acme", [model.id]],
      ["/api/machine-presets", "printerModelId=~x1", [machine.id]],
      ["/api/machine-presets", "brandId=~acme", [machine.id]],
      ["/api/process-presets", "printerModelId=~x1", [process.id]],
      ["/api/process-presets", "brandId=~acme", [process.id]],
      ["/api/filament/presets", "brandId=~acme", [preset.id]],
      ["/api/filament/presets", "materialId=~pla", [preset.id]],
      ["/api/filament/spools", "brandId=~acme", [spool.id]],
      ["/api/filament/spools", "tagId=~gif", [spool.id]],
      ["/api/printers", "tagId=~gif", [printer.id]],
      ["/api/projects", "tagId=~gif", [project.id]],
      ["/api/prints", "tagId=~gif", [onPrinter.id]],
      ["/api/orders", "tagId=~gif", [order.id]],
      ["/api/costs/quotes", "tagId=~gif", [quote.id]],
    ];
    for (const [url, q, want] of cases) expect(await ids(`${url}?${q}`), q).toEqual(want);
  });

  it("a text matches more clients than the 100 ids a filter takes", async () => {
    const clientIds: string[] = [];
    for (let i = 0; i < 101; i++)
      clientIds.push(
        db
          .insert(schema.clients)
          .values({ name: `Ana ${i}`, mobile: `91${i}` })
          .returning()
          .get().id,
      );
    for (const [i, clientId] of clientIds.entries())
      db.insert(schema.orders)
        .values({ number: i + 1, clientId, price: 1, status: "open" })
        .run();
    expect((await send("GET", "/api/orders?clientId=~ana")).json().total).toBe(101);
  });
});
