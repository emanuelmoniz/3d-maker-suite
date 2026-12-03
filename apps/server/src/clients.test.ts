import { openDb } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  app = await buildApp(openDb(":memory:"), false, ".");
});

const req = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const create = (payload: Record<string, unknown> = {}) =>
  req("POST", "/api/clients", { name: "Ana", mobile: "911", ...payload });

describe("clients", () => {
  it("CRUD; blank optional fields are stored as null", async () => {
    const c = (await create({ vat: "  ", email: "", address: "Rua 1" })).json();
    expect(c).toMatchObject({ name: "Ana", vat: null, email: null, address: "Rua 1" });
    expect((await req("PATCH", `/api/clients/${c.id}`, { notes: "VIP" })).json().notes).toBe("VIP");
    expect((await req("GET", "/api/clients?name=an")).json().total).toBe(1);
    expect((await create({ name: "" })).statusCode).toBe(400);
    expect((await create({ email: "nope" })).statusCode).toBe(400);
  });

  it("duplicate vat, mobile and email (any case) are 409s naming the field", async () => {
    await create({ vat: "PT1", email: "A@x.com" });
    const code = async (p: Record<string, unknown>) => (await create(p)).json().error?.code;
    expect(await code({ mobile: "912", vat: "PT1" })).toBe("client_vat_taken");
    expect(await code({ mobile: "911" })).toBe("client_mobile_taken");
    expect(await code({ mobile: "913", email: "a@X.COM" })).toBe("client_email_taken");
    // blanks never clash
    expect((await create({ mobile: "914" })).statusCode).toBe(201);
    expect((await create({ mobile: "915" })).statusCode).toBe(201);

    const other = (await create({ mobile: "916", vat: "PT2" })).json();
    const clash = await req("PATCH", `/api/clients/${other.id}`, { vat: "PT1" });
    expect([clash.statusCode, clash.json().error.code]).toEqual([409, "client_vat_taken"]);
    expect((await req("PATCH", `/api/clients/${other.id}`, { vat: "PT2" })).statusCode).toBe(200);
  });

  it("a default discount: saved, kept by a patch without it, and no saved quote follows it", async () => {
    const off = { on: false, type: "percent", value: 0 };
    const discounts = { production: { on: true, type: "percent", value: 10 }, labour: off };
    expect((await create({ mobile: "999" })).json().discounts).toBeNull();
    const c = (await create({ discounts })).json();
    expect(c.discounts).toEqual(discounts);
    const quote = (
      await req("POST", "/api/costs/quotes", {
        name: "Vase",
        form: { discounts },
        cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
        quote: {
          unitCost: 0,
          labor: 0,
          failureMargin: 0,
          subtotal: 0,
          markup: 0,
          unitPrice: 0,
          quantity: 1,
          total: 0,
        },
        clientId: c.id,
      })
    ).json();

    const patch = (body: object) => req("PATCH", `/api/clients/${c.id}`, body);
    expect((await patch({ notes: "VIP" })).json().discounts).toEqual(discounts);
    const labour = { on: true, type: "amount", value: 500 };
    expect((await patch({ discounts: { production: off, labour } })).json().discounts).toEqual({
      production: off,
      labour,
    });
    const over = { production: { on: true, type: "percent", value: 101 }, labour: off };
    expect((await patch({ discounts: over })).statusCode).toBe(400);
    expect((await patch({ discounts: null })).json().discounts).toBeNull();
    expect((await req("GET", `/api/costs/quotes/${quote.id}`)).json().form).toEqual({ discounts });
  });

  it("delete: quotes keep existing without a client; orders block it", async () => {
    const c = (await create()).json();
    const quote = (
      await req("POST", "/api/costs/quotes", {
        name: "Vase",
        form: { grams: 1 },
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
        clientId: c.id,
      })
    ).json();
    const quoted = await req("DELETE", `/api/clients/${c.id}`);
    expect([quoted.statusCode, quoted.json().error.code]).toEqual([409, "in_use"]);
    await req("DELETE", `/api/costs/quotes/${quote.id}`);
    expect((await req("DELETE", `/api/clients/${c.id}`)).statusCode).toBe(204);
    expect((await req("GET", `/api/clients/${c.id}`)).statusCode).toBe(404);

    const busy = (await create({ mobile: "922" })).json();
    const project = (await req("POST", "/api/projects", { name: "Lamp" })).json();
    await req("POST", "/api/orders", { projectIds: [project.id], price: 1, clientId: busy.id });
    const res = await req("DELETE", `/api/clients/${busy.id}`);
    expect([res.statusCode, res.json().error.code]).toEqual([409, "in_use"]);
  });
});
