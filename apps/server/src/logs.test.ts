import { LOG_LEVELS, LOG_MODULES } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { createLogSink, moduleOf, pruneIfRotating, pruneLogs } from "./lib/logSink.ts";

const allTypes = [...LOG_LEVELS];

const setup = async () => {
  const db = openDb(":memory:");
  const out: string[] = [];
  const app = await buildApp(db, { stream: { write: (l: string) => out.push(l) } });
  const req = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
    app.inject({ method, url, payload });
  const rows = () => db.select().from(schema.logs).all();
  return { db, app, out, req, rows };
};

describe("logs", () => {
  it("inactive (the default outside pnpm dev) writes no rows", async () => {
    const { req, rows, out } = await setup();
    await req("POST", "/api/clients", { name: "Ana", mobile: "911" });
    expect(rows()).toEqual([]);
    expect(out.some((l) => l.includes("Created clients/"))).toBe(true); // console as before
    // The body, address and browser are stored only at Debug, never on the console.
    expect(out.some((l) => l.includes('"debug"'))).toBe(false);
  });

  it("keeps lines by type, detail and module, tagged from the URL", async () => {
    const { req, rows } = await setup();
    await req("PATCH", "/api/preferences", {
      logActive: true,
      logLevels: allTypes,
      logDetail: "normal",
    });
    await req("POST", "/api/clients", { name: "Ana", mobile: "911" });
    await req("GET", "/api/clients"); // a read is kept only at Debug
    await req("POST", "/api/clients", { name: "" }); // 400 -> warn
    const [prefs, created, refused] = rows();
    expect(prefs).toMatchObject({ level: "info", module: "settings" });
    expect(prefs?.message).toMatch(/^Updated preferences/);
    expect(created).toMatchObject({ level: "info", module: "clients" });
    expect(created?.message).toMatch(/^Created clients\/.+ "Ana"$/);
    expect(refused).toMatchObject({
      level: "warn",
      module: "clients",
      message: "POST clients refused (400 validation_error): Invalid request",
    });
    expect(created?.detail).toMatchObject({
      method: "POST",
      route: "/api/clients",
      status: 201,
      ms: expect.any(Number),
      changed: ["mobile", "name"],
      reqId: expect.any(String),
    });
    expect(created?.detail).not.toHaveProperty("debug");
    expect(refused?.detail).toMatchObject({
      code: "validation_error",
      issues: ["/name", "/mobile"],
    });
    expect(rows()).toHaveLength(3);

    await req("PATCH", "/api/preferences", { logDetail: "debug", logModules: ["printers"] });
    await req("GET", "/api/clients");
    await req("GET", "/api/printers");
    expect(rows().at(-1)).toMatchObject({ level: "info", module: "printers" });
    expect(rows()).toHaveLength(4);

    await req("PATCH", "/api/preferences", { logDetail: "minimum", logModules: [...LOG_MODULES] });
    await req("POST", "/api/clients", { name: "Bo", mobile: "912" });
    expect(
      rows()
        .filter((r) => r.id > 4)
        .map((r) => r.detail),
    ).toEqual([null, null]);

    await req("PATCH", "/api/preferences", { logActive: false });
    await req("GET", "/api/printers");
    expect(rows()).toHaveLength(6);
  });

  it("starts at Error and Minimum, with rotation on and a 100 MB size warning", async () => {
    const { req } = await setup();
    const p = (await req("GET", "/api/preferences")).json().values;
    expect(p).toMatchObject({
      logLevels: ["error"],
      logDetail: "minimum",
      logRotation: true,
      logSizeWarningMb: 100,
    });
  });

  it("detail levels shape each line", async () => {
    const { db, rows } = await setup();
    const out: string[] = [];
    const sink = createLogSink(db, { write: (l) => out.push(l) });
    const base = { logActive: true, logLevels: allTypes, logModules: [...LOG_MODULES] };
    const time = Date.parse("2026-01-01T00:00:00.000Z");
    const line = ({ level, ...o }: { level: number; [k: string]: unknown }) =>
      JSON.stringify({ level, time, ...o }); // pino writes the level first
    const failed = line({
      level: 40,
      msg: "sync failed",
      err: { type: "Error", message: "token expired", stack: "S" },
      integrationId: "i1",
      debug: { raw: 1 },
    });
    const size = (r: {
      time: string;
      level: string;
      module: string;
      message: string;
      detail: unknown;
    }) =>
      Buffer.byteLength(
        r.time + r.level + r.module + r.message + (r.detail ? JSON.stringify(r.detail) : ""),
      );

    sink.configure({ ...base, logDetail: "minimum" });
    sink.write(failed);
    sink.configure({ ...base, logDetail: "normal" });
    sink.write(failed);
    sink.configure({ ...base, logDetail: "debug" });
    sink.write(failed);
    const [min, normal, debug] = rows();
    for (const r of [min, normal, debug]) expect(r?.message).toBe("sync failed: token expired");
    expect(min?.detail).toBeNull();
    expect(normal?.detail).toEqual({
      err: { type: "Error", message: "token expired" },
      integrationId: "i1",
    });
    expect(debug?.detail).toEqual({
      err: { type: "Error", message: "token expired", stack: "S" },
      integrationId: "i1",
      debug: { raw: 1 },
    });
    for (const r of [min, normal, debug]) if (r) expect(r.size).toBe(size(r));

    // pino's debug call is an Info line kept only at Debug; a NORMAL line is never kept at Minimum.
    const debugLine = line({ level: 20, msg: "waits", x: 1 });
    const normalLine = line({ level: 30, msg: "started", tier: "normal", n: 2 });
    db.delete(schema.logs).run();
    sink.configure({ ...base, logDetail: "minimum" });
    sink.write(debugLine);
    sink.write(normalLine);
    sink.configure({ ...base, logDetail: "normal" });
    sink.write(debugLine);
    sink.write(normalLine);
    expect(rows().map((r) => [r.level, r.message, r.detail])).toEqual([
      ["info", "started", { n: 2 }],
    ]);
    sink.configure({ ...base, logDetail: "debug" });
    sink.write(debugLine);
    expect(rows().at(-1)).toMatchObject({ level: "info", message: "waits", detail: { x: 1 } });

    // Lines of tier debug stay out of the console too.
    out.length = 0;
    sink.write(line({ level: 30, msg: "read", tier: "debug" }));
    sink.write(debugLine);
    expect(out).toEqual([]);
  });

  it("never stores secrets", async () => {
    const { app, req, rows } = await setup();
    await req("PATCH", "/api/preferences", {
      logActive: true,
      logLevels: allTypes,
      logDetail: "debug",
    });
    app.log.warn({ cfg: { token: "s3cret", password: "pw" } }, "x");
    // A body with a token, at Debug: its value is replaced before it is stored.
    await req("PATCH", "/api/preferences", { logSecret: "s3cret-body", logToken: "t0ken" });
    await req("POST", "/api/auth/login", { email: "a@b.co", password: "hunter2" });
    const all = JSON.stringify(rows());
    expect(all).not.toContain("s3cret");
    expect(all).not.toContain('"pw"');
    expect(all).not.toContain("t0ken");
    expect(all).not.toContain("hunter2");
    expect(all).not.toContain("a@b.co");
  });

  it("statistics and delete follow the filters", async () => {
    const { db, req, rows } = await setup();
    db.insert(schema.logs)
      .values([
        {
          time: "2026-01-01T00:00:00.000Z",
          level: "info",
          module: "clients",
          message: "a",
          size: 10,
        },
        {
          time: "2026-01-02T00:00:00.000Z",
          level: "error",
          module: "system",
          message: "b",
          size: 20,
        },
        {
          time: "2026-01-03T00:00:00.000Z",
          level: "error",
          module: "system",
          message: "c",
          size: 30,
        },
      ])
      .run();
    const all = (await req("GET", "/api/logs/stats")).json();
    expect(all).toMatchObject({
      entries: 3,
      size: 60,
      oldest: "2026-01-01T00:00:00.000Z",
      newest: "2026-01-03T00:00:00.000Z",
      byLevel: { info: 1, success: 0, warn: 0, error: 2 },
    });
    const errs = (await req("GET", "/api/logs/stats?level=error")).json();
    expect(errs).toMatchObject({
      entries: 2,
      size: 50,
      byLevel: { info: 0, success: 0, warn: 0, error: 2 },
    });

    const gone = await req("POST", "/api/logs/delete?level=error", { expected: 2 });
    expect(gone.statusCode).toBe(200);
    expect(gone.json()).toEqual({ deleted: 2 });
    expect(rows().map((r) => r.message)).toEqual(["a"]);

    // Another number matches than was confirmed: nothing is deleted.
    const refused = await req("POST", "/api/logs/delete", { expected: 5 });
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe("logs_changed");
    expect(refused.json().error.details).toEqual({ count: 1 });
    expect(rows()).toHaveLength(1);

    expect((await req("DELETE", "/api/logs")).statusCode).toBe(404);
  });

  it("prunes by age, then by count", async () => {
    const { db, rows } = await setup();
    const day = 86_400_000;
    const at = (ago: number) => new Date(Date.now() - ago).toISOString();
    db.insert(schema.logs)
      .values([
        { time: at(20 * day), level: "info", module: "system", message: "old" },
        ...Array.from({ length: 5 }, (_, i) => ({
          time: at(5 - i),
          level: "info" as const,
          module: "system",
          message: `m${i}`,
        })),
      ])
      .run();
    expect(pruneLogs(db, { logRetentionDays: 14, logMaxEntries: 1000 })).toBe(1);
    expect(rows().map((r) => r.message)).toEqual(["m0", "m1", "m2", "m3", "m4"]);
    expect(pruneLogs(db, { logRetentionDays: 14, logMaxEntries: 2 })).toBe(3);
    expect(rows().map((r) => r.message)).toEqual(["m3", "m4"]);
  });

  it("the hourly prune does nothing while log rotation is off", async () => {
    const { db, req, rows } = await setup();
    db.insert(schema.logs)
      .values({ time: "2020-01-01T00:00:00.000Z", level: "info", module: "system", message: "old" })
      .run();
    await req("PATCH", "/api/preferences", { logRotation: false });
    expect(pruneIfRotating(db)).toBe(0);
    expect(rows()).toHaveLength(1);
    await req("PATCH", "/api/preferences", { logRotation: true });
    expect(pruneIfRotating(db)).toBe(1);
    expect(rows()).toHaveLength(0);
  });

  it("the sink keeps a running total of the stored sizes, read again after a recount (Step 46g)", async () => {
    const { db } = await setup();
    const sink = createLogSink(db, { write: () => {} });
    sink.configure({
      logActive: true,
      logLevels: allTypes,
      logDetail: "minimum",
      logModules: [...LOG_MODULES],
    });
    const sum = () =>
      db.select({ n: sql<number>`coalesce(sum(size), 0)` }).from(schema.logs).get()?.n;
    const write = (msg: string) =>
      sink.write(JSON.stringify({ level: 50, time: Date.parse("2026-01-01T00:00:00.000Z"), msg }));
    write("one");
    // Read for the first time: the sum of what is stored.
    expect(sink.bytes()).toBe(sum());
    write("two lines are longer");
    expect(sink.bytes()).toBe(sum());
    expect(sink.bytes()).toBeGreaterThan(0);
    // Rows removed behind its back: the total is old until it is told.
    db.delete(schema.logs).run();
    expect(sink.bytes()).toBeGreaterThan(0);
    sink.recount();
    expect(sink.bytes()).toBe(0);
    write("three");
    expect(sink.bytes()).toBe(sum());
  });

  it("a delete through the API makes the alert's total read the new sum (Step 46g)", async () => {
    const { db, app, req } = await setup();
    const big = 1024 * 1024;
    db.insert(schema.logs)
      .values([
        {
          time: "2026-01-01T00:00:00.000Z",
          level: "info",
          module: "system",
          message: "a",
          size: big,
        },
        {
          time: "2026-01-02T00:00:00.000Z",
          level: "error",
          module: "system",
          message: "b",
          size: 1,
        },
      ])
      .run();
    await req("PATCH", "/api/preferences", { logRotation: false, logSizeWarningMb: 1 });
    const open = () =>
      db
        .select()
        .from(schema.alerts)
        .all()
        .filter((a) => a.kind === "logs_large" && a.resolvedAt === null)
        .map((a) => a.entityId);
    await req("POST", "/api/alerts/evaluate");
    expect(open()).toEqual(["1"]);
    // The big entry is deleted through the API: the total is read again and the alert resolves.
    expect((await req("POST", "/api/logs/delete?level=info", { expected: 1 })).statusCode).toBe(
      200,
    );
    await req("POST", "/api/alerts/evaluate");
    expect(open()).toEqual([]);
    await app.close();
  });

  it("keeps No warning (null) instead of falling back to the default", async () => {
    const { req } = await setup();
    await req("PATCH", "/api/preferences", { logSizeWarningMb: null });
    const p = (await req("GET", "/api/preferences")).json().values;
    expect(p.logSizeWarningMb).toBeNull();
  });

  it("maps API prefixes to modules", () => {
    expect(moduleOf("/api/printer-models/x")).toBe("printers");
    expect(moduleOf("/api/costs?x=1")).toBe("quotes");
    expect(moduleOf("/api/preferences")).toBe("settings");
    expect(moduleOf("/anything")).toBe("system");
  });
});
