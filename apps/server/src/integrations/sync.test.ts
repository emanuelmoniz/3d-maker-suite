import { fixture, type MockState, mockAdapter } from "@3d-maker-suite/adapter-mock";
import { LOG_LEVELS, LOG_MODULES } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";

let db: ReturnType<typeof openDb>;
let state: MockState;
let app: Awaited<ReturnType<typeof buildApp>>;
let out: string[];

beforeEach(async () => {
  db = openDb(":memory:");
  state = fixture();
  out = [];
  app = await buildApp(db, { level: "debug", stream: { write: (l: string) => out.push(l) } }, "", {
    adapters: [mockAdapter(state)],
  });
});

/** Every console line as JSON, so its pino level, tier and fields can be asserted. */
const lines = () =>
  out.map((l) => JSON.parse(l) as Record<string, unknown> & { level: number; msg?: string });

const create = async () =>
  (
    await app.inject({
      method: "POST",
      url: "/api/integrations",
      payload: { adapterId: "mock", secrets: { token: "s3cr3t-token" } },
    })
  ).json<{ id: string }>();
const syncType = async (id: string, type: string) =>
  app.inject({ method: "POST", url: `/api/integrations/${id}/sync`, payload: { type } });

describe("sync log", () => {
  it("a run logs its start and its end with counts and duration", async () => {
    const { id } = await create();
    expect((await syncType(id, "printers")).json()).toMatchObject({ status: "ok" });
    await syncType(id, "prints");
    const ls = lines();
    expect(ls.find((l) => l.msg === "sync started" && l.type === "printers")).toMatchObject({
      level: 30,
      tier: "normal",
      trigger: "manual",
    });
    expect(ls.find((l) => l.msg === "sync done" && l.type === "printers")).toMatchObject({
      level: 35,
      ms: expect.any(Number),
    });
  });

  it("stores each item of a run at Debug detail", async () => {
    await app.inject({
      method: "PATCH",
      url: "/api/preferences",
      payload: {
        logActive: true,
        logLevels: [...LOG_LEVELS],
        logDetail: "debug",
        logModules: [...LOG_MODULES],
      },
    });
    const { id } = await create();
    await syncType(id, "printers");
    await syncType(id, "prints");
    // Debug lines never reach the console copy; only the logs table keeps them.
    const items = db
      .select()
      .from(schema.logs)
      .all()
      .filter((r) => r.message.startsWith("sync item "));
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]).toMatchObject({ level: "info", detail: { event: "created" } });
  });

  it("a failing run logs its failure at error level, with its duration", async () => {
    const { id } = await create();
    state.fail = "auth_expired";
    expect((await syncType(id, "printers")).json()).toMatchObject({
      status: "error",
      errorCode: "auth_expired",
    });
    expect(lines().find((l) => l.msg === "sync failed")).toMatchObject({
      level: 50,
      type: "printers",
      trigger: "manual",
      ms: expect.any(Number),
    });
  });
});
