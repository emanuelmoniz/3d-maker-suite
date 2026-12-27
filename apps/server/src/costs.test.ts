import { type CostContextPrinter, computeQuote, plateRates } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db);
});

const send = (method: "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });

describe("costs", () => {
  it("breaks a print down into material, energy and wear", async () => {
    await send("PATCH", "/api/preferences", {
      energyCostPerKwh: 0.3,
      printerLifetimeHours: 1000,
    });
    const printer = (
      await send("POST", "/api/printers", {
        name: "P1S",
        modelId: modelIdFor(db, "Bambu Lab", "P1S"),
        powerW: 200,
        purchasePrice: 50000,
      })
    ).json();
    const material = (
      await send("POST", "/api/filament-materials", { name: "PLA", pricePerKg: 2000 })
    ).json();
    await send("POST", "/api/filament-materials", { name: "PETG", pricePerKg: 2500 });
    const priced = (
      await send("POST", "/api/filament/spools", { materialId: material.id, initialGrams: 1000 })
    ).json();
    // Paid 15.00 for 500 g: 3000 per kg, beats the material's 2000.
    const paid = (
      await send("POST", "/api/filament/spools", {
        materialId: material.id,
        initialGrams: 500,
        pricePaid: 1500,
      })
    ).json();
    const print = (
      await send("POST", "/api/prints", {
        printerId: printer.id,
        title: "Benchy",
        startedAt: "2026-01-01T10:00:00.000Z",
        durationSec: 7200,
        outcome: "success",
        usages: [
          { spoolId: priced.id, grams: 100 },
          { spoolId: paid.id, grams: 50 },
        ],
      })
    ).json();
    // material 200 + 150, energy 0.4 kWh * 30, wear 2 h * 50000/1000
    expect(print.cost).toEqual({
      material: 350,
      energy: 12,
      wear: 100,
      maintenance: 0,
      total: 462,
      unpricedGrams: 0,
      unknownSlots: 0,
    });
    const list = (await app.inject("/api/prints")).json();
    expect(list.items[0].cost.total).toBe(462);

    const ctx = (await app.inject("/api/costs/context")).json();
    expect(ctx.rates.energyPerKwh).toBe(30);
    expect(ctx.printers[0]).toMatchObject({ id: printer.id, wearPerHour: 50 });
    // What your PLA spools cost on average (only one has a price paid), else the default.
    expect(ctx.materialPrices).toEqual({ PLA: 3000, PETG: 2500 });
  });

  it("device settings override the defaults; accessories count inside their install periods", async () => {
    await send("PATCH", "/api/preferences", {
      printerLifetimeHours: 1000,
      accessoryLifetimeHours: 100,
    });
    // 50000 over its own 500 h, not the default 1000: 100 per hour.
    const printer = (
      await send("POST", "/api/printers", {
        name: "P1S",
        modelId: modelIdFor(db, "Bambu Lab", "P1S"),
        purchasePrice: 50000,
        lifetimeHours: 500,
      })
    ).json();
    const accessory = async (body: object) =>
      (await send("POST", "/api/accessories", { type: "AMS", ...body })).json();
    const install = (a: { id: string }, installedAt: string, removedAt?: string) =>
      send("POST", `/api/accessories/${a.id}/installs`, {
        printerId: printer.id,
        installedAt,
        removedAt,
      });
    const ams = await accessory({ name: "AMS", purchasePrice: 10000 }); // default 100 h: 100/h
    const lid = await accessory({ name: "Lid", purchasePrice: 10000, countInCosts: false });
    const hotend = await accessory({ name: "Hotend", purchasePrice: 20000, lifetimeHours: 1000 });
    await install(lid, "2026-01-01T00:00:00.000Z");
    await install(ams, "2026-02-01T00:00:00.000Z", "2026-03-01T00:00:00.000Z");
    await install(hotend, "2026-03-01T00:00:00.000Z"); // 20/h, still on

    const wear = async (startedAt: string) =>
      (
        await send("POST", "/api/prints", {
          printerId: printer.id,
          title: startedAt,
          startedAt,
          durationSec: 3600,
          outcome: "success",
          usages: [],
        })
      ).json().cost.wear;
    expect(await wear("2026-01-15T00:00:00.000Z")).toBe(100); // lid not counted
    expect(await wear("2026-02-15T00:00:00.000Z")).toBe(200); // + AMS
    expect(await wear("2026-03-01T00:00:00.000Z")).toBe(120); // AMS off that day, hotend on

    const ctx = async (): Promise<CostContextPrinter> =>
      (await app.inject("/api/costs/context")).json().printers[0];
    expect(await ctx()).toMatchObject({ wearPerHour: 120 });
    // The parts a plate can switch (Step 23d): the printer alone, and each accessory on it now,
    // counted ones first; untouched, they add up to the same rate.
    const now = await ctx();
    expect(now.device).toMatchObject({ purchasePrice: 50000, lifetimeHours: 500, counts: true });
    expect(now.accessories.map((a) => [a.name, a.counts, a.lifetimeHours])).toEqual([
      ["Hotend", true, 1000],
      ["Lid", false, 100],
    ]);
    const wearWith = (cost: object) => plateRates(now, 0, cost).wearPerHour;
    expect(wearWith({})).toBe(now.wearPerHour);
    expect(wearWith({ accessoryWear: false })).toBe(100);
    expect(wearWith({ accessoryWear: true })).toBe(120); // the lid's own Off still wins
    expect(wearWith({ printerWear: false, accessoryHours: { [hotend.id]: 2000 } })).toBe(10);
    // Recorded prints keep the settings' cost.
    const printed = (await app.inject("/api/prints")).json().items;
    expect(printed.map((p: { cost: { wear: number } }) => p.cost.wear).sort()).toEqual([
      100, 120, 200,
    ]);
    // Back to the defaults: printer 50/h, and the lid counts (100/h).
    await send("PATCH", `/api/printers/${printer.id}`, { lifetimeHours: null });
    await send("PATCH", `/api/accessories/${lid.id}`, { countInCosts: null });
    expect(await ctx()).toMatchObject({ wearPerHour: 170 });
    // Printers left out of costs: only the accessories remain, and stats still count every print.
    await send("PATCH", "/api/preferences", { printerCountInCosts: false });
    expect(await ctx()).toMatchObject({ wearPerHour: 120 });
    const stats = (await app.inject("/api/stats")).json();
    // Jan: lid; Feb: lid + AMS; Mar: lid + hotend.
    expect(stats.totals).toMatchObject({ prints: 3, wear: 100 + 200 + 120 });
    // The printer's own setting beats the default: back in at 50/h.
    await send("PATCH", `/api/printers/${printer.id}`, { countInCosts: true });
    expect(await ctx()).toMatchObject({ wearPerHour: 170 });
  });

  it("saves, numbers, lists, patches and deletes quotes", async () => {
    const year = new Date().getFullYear();
    const body = {
      form: { grams: 120 },
      cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
      quote: {
        unitCost: 2,
        labor: 0,
        failureMargin: 0,
        subtotal: 2,
        markup: 0,
        unitPrice: 2,
        quantity: 3,
        total: 6,
      },
    };
    const list = async (q = "") => (await app.inject(`/api/costs/quotes${q}`)).json();
    const res = await send("POST", "/api/costs/quotes", { ...body, notes: "  " });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ number: 1, year, notes: null, clientId: null });
    expect((await list()).total).toBe(1);
    expect(
      (await send("POST", "/api/costs/quotes", { ...body, projectIds: [crypto.randomUUID()] }))
        .statusCode,
    ).toBe(400);
    expect(
      (await send("POST", "/api/costs/quotes", { ...body, clientId: crypto.randomUUID() }))
        .statusCode,
    ).toBe(400);
    // The server numbers a quote: a number or year sent along is left out.
    const old = (await send("POST", "/api/costs/quotes", body)).json();
    db.update(schema.quotes)
      .set({ year: year - 1, number: 7 })
      .where(eq(schema.quotes.id, old.id))
      .run();

    const client = (await send("POST", "/api/clients", { name: "Ana", mobile: "911" })).json();
    const project = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    const big = { ...body.quote, total: 99 };
    const second = (
      await send("POST", "/api/costs/quotes", {
        ...body,
        number: 9,
        year: 1999,
        clientId: client.id,
        projectIds: [project.id],
        quote: big,
      })
    ).json();
    // Numbered in this year, whatever an older year had.
    expect([second.year, second.number]).toEqual([year, 2]);
    expect((await list(`?clientId=${client.id}`)).items.map((q: { id: string }) => q.id)).toEqual([
      second.id,
    ]);
    expect((await list(`?projectId=${project.id}`)).total).toBe(1);
    expect((await list(`?name=${year}/2`)).total).toBe(1);
    expect((await list(`?name=${year - 1}/`)).total).toBe(1);
    // By year, then number: the last one first.
    const numbers = (r: { items: { year: number; number: number }[] }) =>
      r.items.map((q) => `${q.year}/${q.number}`);
    expect(numbers(await list())).toEqual([`${year}/2`, `${year}/1`, `${year - 1}/7`]);
    expect(numbers(await list("?sort=name"))).toEqual([`${year - 1}/7`, `${year}/1`, `${year}/2`]);
    expect((await list("?sort=-total")).items[0].id).toBe(second.id);
    expect((await list("?sort=client")).total).toBe(3);
    expect((await list("?sort=project")).total).toBe(3);

    const patched = await send("PATCH", `/api/costs/quotes/${res.json().id}`, {
      notes: "Rush",
      clientId: client.id,
    });
    expect(patched.json()).toMatchObject({ notes: "Rush", clientId: client.id, number: 1 });
    expect((await list(`?clientId=${client.id}`)).total).toBe(2);
    // A number can't be changed, and a quote has no name (6.4.0 Step 22).
    for (const field of [{ number: 2 }, { year: 2020 }, { name: "Vase" }])
      expect((await send("PATCH", `/api/costs/quotes/${res.json().id}`, field)).statusCode).toBe(
        400,
      );

    expect((await send("DELETE", `/api/costs/quotes/${res.json().id}`)).statusCode).toBe(204);
    expect((await list()).total).toBe(2);
  });

  it("filters quotes by tag, and tagging one leaves its outdated list empty (6.9.0 Step 5j)", async () => {
    const body = {
      form: {},
      cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
      quote: {
        unitCost: 2,
        labor: 0,
        failureMargin: 0,
        subtotal: 2,
        markup: 0,
        unitPrice: 2,
        quantity: 1,
        total: 2,
      },
      validUntil: "2999-12-31",
    };
    const q1 = (await send("POST", "/api/costs/quotes", body)).json();
    const q2 = (await send("POST", "/api/costs/quotes", body)).json();
    const gift = (await send("POST", "/api/tags", { name: "Gift", color: "#ff0000" })).json();
    const rush = (await send("POST", "/api/tags", { name: "Rush", color: "#00ff00" })).json();
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/tags/taggings/quote/${q1.id}`,
          payload: { tagIds: [gift.id] },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/tags/taggings/quote/${q2.id}`,
          payload: { tagIds: [gift.id, rush.id] },
        })
      ).statusCode,
    ).toBe(200);
    const ids = async (q: string) =>
      (await app.inject(`/api/costs/quotes?${q}`)).json().items.map((x: { id: string }) => x.id);
    expect(new Set(await ids(`tagId=${gift.id}`))).toEqual(new Set([q1.id, q2.id]));
    expect(new Set(await ids(`tagId=${gift.id},${rush.id}`))).toEqual(new Set([q1.id, q2.id]));
    expect(await ids(`tagId=${rush.id}`)).toEqual([q2.id]);
    expect(new Set(await ids("tagId=~gif"))).toEqual(new Set([q1.id, q2.id]));
    expect((await app.inject("/api/costs/quotes?tagId=~zzz")).json().total).toBe(0);
    // Tagging is no project change: both quotes stay up to date.
    for (const q of (await app.inject("/api/costs/quotes")).json().items)
      expect(q.outdated).toEqual([]);
  });

  it("keeps several projects in their order, and one print's cost per project (6.4.0 Step 20)", async () => {
    const [vase, lid, lamp] = await Promise.all(
      ["Vase", "Lid", "Lamp"].map(
        async (name) => (await send("POST", "/api/projects", { name })).json().id as string,
      ),
    );
    const production = [
      { projectId: lid, unitCost: 300 },
      { projectId: vase, unitCost: 100 },
      { projectId: null, unitCost: 50 },
    ];
    const quote = {
      unitCost: 450,
      labor: 0,
      failureMargin: 0,
      subtotal: 450,
      markup: 0,
      unitPrice: 450,
      quantity: 1,
      total: 450,
      production,
    };
    const body = {
      form: { plates: [], uploads: [{ id: "a".repeat(64), name: "Extra.3mf" }] },
      cost: { material: 450, energy: 0, wear: 0, maintenance: 0, total: 450, unpricedGrams: 0 },
      quote,
    };
    const res = await send("POST", "/api/costs/quotes", { ...body, projectIds: [lid, vase, lid] });
    expect(res.statusCode, res.body).toBe(201);
    const { id } = res.json();
    const reopened = (await app.inject(`/api/costs/quotes/${id}`)).json();
    expect(reopened).toMatchObject({ projectIds: [lid, vase], quote: { production } });
    const list = async (q: string) =>
      (await app.inject(`/api/costs/quotes${q}`)).json().items.map((x: { id: string }) => x.id);
    expect(await list(`?projectId=${vase}`)).toEqual([id]);
    expect(await list(`?projectId=${lid}`)).toEqual([id]);
    expect(await list(`?projectId=${lamp}`)).toEqual([]);
    expect((await app.inject("/api/costs/quotes")).json().items[0].projectIds).toEqual([lid, vase]);

    // A patch replaces the projects; one left out of the patch keeps them.
    const patch = (fields: object) => send("PATCH", `/api/costs/quotes/${id}`, fields);
    expect((await patch({ projectIds: [lamp, vase] })).json().projectIds).toEqual([lamp, vase]);
    expect((await patch({ notes: "Renamed" })).json().projectIds).toEqual([lamp, vase]);
    expect((await patch({ projectIds: [crypto.randomUUID()] })).statusCode).toBe(400);
    expect((await patch({ projectIds: [] })).json().projectIds).toEqual([]);

    // A quote from before keeps `production` empty.
    const old = await send("POST", "/api/costs/quotes", {
      ...body,
      quote: { ...quote, production: undefined },
    });
    expect(old.json().quote.production).toEqual([]);
  });

  it("keeps a quote's discounts, saved and reopened (6.4.0 Step 21b)", async () => {
    const settings = {
      laborHours: 1,
      laborRatePerHour: 500,
      failureMarginPct: 0,
      markupPct: 0,
      quantity: 1,
    };
    const cost = { material: 1000, energy: 0, wear: 0, maintenance: 0, total: 1000 };
    const production = { on: true, type: "percent" as const, value: 10 };
    const labour = { on: true, type: "amount" as const, value: 200 };
    const quote = computeQuote(1000, { ...settings, discounts: { production, labour } });
    const body = {
      form: { discounts: { production, labour } },
      cost: { ...cost, unpricedGrams: 0 },
      quote,
    };
    const saved = (await send("POST", "/api/costs/quotes", body)).json();
    const read = (await app.inject(`/api/costs/quotes/${saved.id}`)).json();
    expect(read.form).toEqual(body.form);
    expect(read.quote).toEqual(quote);
    expect(read.quote).toMatchObject({
      total: 1200,
      discounts: [
        { target: "production", type: "percent", value: 10, amount: 100 },
        { target: "labour", type: "amount", value: 200, amount: 200 },
      ],
    });
    const tooMuch = { ...quote, discounts: [{ ...quote.discounts?.[0], value: 120 }] };
    expect((await send("POST", "/api/costs/quotes", { ...body, quote: tooMuch })).statusCode).toBe(
      400,
    );
  });

  it("keeps a quote's line overrides, saved and reopened", async () => {
    const lamp = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    const settings = {
      laborHours: 1,
      laborRatePerHour: 1000,
      failureMarginPct: 10,
      markupPct: 20,
      quantity: 2,
    };
    // Minor-unit finals for the maths, as `computeQuote` takes them.
    const quote = computeQuote(600, settings, [{ projectId: lamp.id, unitCost: 600 }], {
      prices: { [lamp.id]: 5000 },
      labor: 2500,
      manual: [{ id: "m1", price: 700, kind: "labour" }],
    });
    // What the form types: major units, in the quote's `form.overrides`.
    const form = {
      overrides: {
        names: { [lamp.id]: "Table lamp" },
        prices: { [lamp.id]: 50 },
        labor: 25,
        manual: [{ id: "m1", name: "Assembly", price: 7, kind: "labour" }],
      },
    };
    const body = {
      projectIds: [lamp.id],
      form,
      cost: { material: 600, energy: 0, wear: 0, maintenance: 0, total: 600, unpricedGrams: 0 },
      quote,
    };
    const saved = (await send("POST", "/api/costs/quotes", body)).json();
    const read = (await app.inject(`/api/costs/quotes/${saved.id}`)).json();
    expect(read.form.overrides).toEqual(form.overrides);
    // As sent, plus the project as it was saved (6.5.0 Step 6).
    const { details, ...rest } = read.quote;
    expect(rest).toEqual(quote);
    expect(details[lamp.id].project).toMatchObject({ name: "Lamp", number: lamp.number });
    // The overridden line is flat, the labour the typed total, the manual line adds its own.
    expect(read.quote).toMatchObject({
      lines: [
        { key: lamp.id, kind: "project", unitPrice: 5000, quantity: 1 },
        { key: "m1", kind: "manual", target: "labour", unitPrice: 700, quantity: 1 },
      ],
      // The labour line's own total; the Labor line joins its target beside it (Step 12b).
      laborTotal: 2500,
      total: 5000 + 700 + 2500,
    });
  });

  it("keeps the tax a quote was saved with, and sorts the list by the total with tax (6.4.0 Step 21)", async () => {
    const vat = { id: "vat", name: "VAT", percent: 23 };
    await send("PATCH", "/api/preferences", {
      taxesEnabled: true,
      taxes: [vat],
      taxLabourIncluded: true,
      taxOtherIncluded: true,
    });
    expect((await app.inject("/api/costs/context")).json().quoteDefaults).toMatchObject({
      taxProductionIncluded: false,
      taxLabourIncluded: true,
      taxOtherIncluded: true,
    });
    const settings = {
      laborHours: 0,
      laborRatePerHour: 0,
      failureMarginPct: 0,
      markupPct: 0,
      quantity: 1,
    };
    const cost = { material: 1000, energy: 0, wear: 0, maintenance: 0, total: 1000 };
    const save = async (notes: string, unitCost: number, on: boolean) => {
      const quote = computeQuote(unitCost, {
        ...settings,
        taxes: { production: { on, tax: vat, included: false } },
      });
      const body = { notes, form: {}, cost: { ...cost, unpricedGrams: 0 }, quote };
      return (await send("POST", "/api/costs/quotes", body)).json();
    };
    const taxed = await save("Taxed", 1000, true);
    const plain = await save("Plain", 1100, false);
    expect(taxed.quote).toMatchObject({
      total: 1230,
      tax: { net: 1000, lines: [{ ...vat, target: "production", included: false, amount: 230 }] },
    });
    expect(plain.quote.tax).toBeUndefined();
    const sorted = (await app.inject("/api/costs/quotes?sort=-total")).json().items;
    expect(sorted.map((q: { notes: string }) => q.notes)).toEqual(["Taxed", "Plain"]);

    await send("PATCH", "/api/preferences", { taxes: [{ ...vat, percent: 6 }] });
    expect((await app.inject(`/api/costs/quotes/${taxed.id}`)).json().quote).toEqual(taxed.quote);
  });

  it("the labor rates start at 10 and 35, each from its own setting (6.7.0 Step 32)", async () => {
    const defaults = (await app.inject("/api/costs/context")).json().quoteDefaults;
    expect(defaults).toMatchObject({ laborRatePerHour: 1000, projectLaborRatePerHour: 3500 });
    await send("PATCH", "/api/preferences", {
      laborRatePerHour: 12,
      projectLaborRatePerHour: 40,
    });
    expect((await app.inject("/api/costs/context")).json().quoteDefaults).toMatchObject({
      laborRatePerHour: 1200,
      projectLaborRatePerHour: 4000,
    });
  });
});
