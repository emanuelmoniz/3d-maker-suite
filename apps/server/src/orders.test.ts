import { openDb } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { modelIdFor } from "./lib/catalog.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db, false, ".");
});

const send = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url, payload });

async function setup() {
  const project = async (name: string) => (await send("POST", "/api/projects", { name })).json();
  const lamp = await project("Lamp");
  const vase = await project("Vase");
  const printer = (
    await send("POST", "/api/printers", {
      name: "P1S",
      modelId: modelIdFor(db, "Bambu Lab", "P1S"),
      powerW: 1000,
    })
  ).json();
  const print = async (projectId: string, orderId?: string) =>
    (
      await send("POST", "/api/prints", {
        printerId: printer.id,
        projectId,
        orderId,
        title: "Part",
        startedAt: "2026-01-01T10:00:00.000Z",
        durationSec: 3600,
        outcome: "success",
      })
    ).json();
  return { lamp, vase, print };
}

describe("orders", () => {
  it("create, edit and move through the statuses; needs a project", async () => {
    const { lamp } = await setup();
    const o = (await send("POST", "/api/orders", { projectIds: [lamp.id], price: 5000 })).json();
    expect(o).toMatchObject({ number: 1, status: "accepted", clientId: null, printCount: 0 });
    expect(o.projectIds).toEqual([lamp.id]);
    for (const status of ["in_progress", "done", "canceled"])
      expect((await send("PATCH", `/api/orders/${o.id}`, { status })).json().status).toBe(status);
    const bad = await send("PATCH", `/api/orders/${o.id}`, { status: "lost" });
    expect(bad.json().error.code).toBe("invalid_status");
    expect((await send("POST", "/api/orders", { projectIds: [], price: 1 })).statusCode).toBe(400);
    expect((await send("PATCH", `/api/orders/${o.id}`, { projectIds: [] })).statusCode).toBe(400);
    expect((await send("GET", `/api/orders?projectId=${lamp.id}`)).json().total).toBe(1);
  });

  it("filters by tag: one id, two ids, or the tag's name (6.9.0 Step 5j)", async () => {
    const { lamp } = await setup();
    const o = (await send("POST", "/api/orders", { projectIds: [lamp.id], price: 1 })).json();
    const other = (await send("POST", "/api/orders", { projectIds: [lamp.id], price: 2 })).json();
    const gift = (await send("POST", "/api/tags", { name: "Gift", color: "#ff0000" })).json();
    const rush = (await send("POST", "/api/tags", { name: "Rush", color: "#00ff00" })).json();
    expect(
      (await send("PUT", `/api/tags/taggings/order/${o.id}`, { tagIds: [gift.id] })).statusCode,
    ).toBe(200);
    expect(
      (await send("PUT", `/api/tags/taggings/order/${other.id}`, { tagIds: [gift.id, rush.id] }))
        .statusCode,
    ).toBe(200);
    const ids = async (q: string) =>
      (await send("GET", `/api/orders?${q}`)).json().items.map((x: { id: string }) => x.id);
    expect(new Set(await ids(`tagId=${gift.id}`))).toEqual(new Set([o.id, other.id]));
    expect(new Set(await ids(`tagId=${gift.id},${rush.id}`))).toEqual(new Set([o.id, other.id]));
    expect(await ids(`tagId=${rush.id}`)).toEqual([other.id]);
    expect(new Set(await ids("tagId=~gif"))).toEqual(new Set([o.id, other.id]));
    expect((await send("GET", "/api/orders?tagId=~zzz")).json().total).toBe(0);
  });

  it("linking a print of another project adds that project; one in use can't be dropped", async () => {
    const { lamp, vase, print } = await setup();
    const o = (await send("POST", "/api/orders", { projectIds: [lamp.id], price: 5000 })).json();
    const p = await print(vase.id, o.id);
    expect(p.orderId).toBe(o.id);
    const got = (await send("GET", `/api/orders/${o.id}`)).json();
    expect(new Set(got.projectIds)).toEqual(new Set([lamp.id, vase.id]));
    expect(got.printCount).toBe(1);
    expect(got.printsCost).toBe(p.cost.total);
    expect(got.printsCost).toBeGreaterThan(0);

    const drop = await send("PATCH", `/api/orders/${o.id}`, { projectIds: [lamp.id] });
    expect([drop.statusCode, drop.json().error.code]).toEqual([409, "order_project_in_use"]);
    await send("PATCH", `/api/prints/${p.id}`, { orderId: null });
    expect((await send("PATCH", `/api/orders/${o.id}`, { projectIds: [lamp.id] })).statusCode).toBe(
      200,
    );

    const noProject = await send("PATCH", `/api/prints/${p.id}`, {
      projectId: null,
      orderId: o.id,
    });
    expect(noProject.json().error.code).toBe("print_project_required");
  });

  it("an order with prints can't be deleted until they're gone", async () => {
    const { lamp, print } = await setup();
    const o = (await send("POST", "/api/orders", { projectIds: [lamp.id], price: 0 })).json();
    const p = await print(lamp.id, o.id);
    const refused = await send("DELETE", `/api/orders/${o.id}`);
    expect([refused.statusCode, refused.json().error.code]).toEqual([409, "in_use"]);
    expect((await send("GET", `/api/prints/${p.id}`)).json().orderId).toBe(o.id);
    await app.inject({ method: "DELETE", url: `/api/prints/${p.id}` });
    expect((await app.inject({ method: "DELETE", url: `/api/orders/${o.id}` })).statusCode).toBe(
      204,
    );
  });
});
