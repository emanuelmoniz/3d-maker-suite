import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUILT_IN_ROLE_IDS, emptyPresetLibrary } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { CONNECTOR_UPDATE_GRACE_MS, evaluateAlerts } from "./alerts/evaluate.ts";
import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { adapters } from "./integrations/registry.ts";
import { hashPassword } from "./lib/password.ts";
import { unzip } from "./testZip.ts";
import { VERSION } from "./updates/updates.ts";

const PW = "password123";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PW);
});

const setup = async (opts: Parameters<typeof buildApp>[3] = {}) => {
  const db = openDb(":memory:");
  // A data dir of its own: a device folder's cover lands in <dataDir>/thumbnails.
  const dataDir = mkdtempSync(join(tmpdir(), "hub-data-"));
  onTestFinished(() => rmSync(dataDir, { recursive: true, force: true }));
  const logged: string[] = [];
  const stream = { write: (line: string) => logged.push(line) > 0 };
  const app = await buildApp(db, { stream }, dataDir, opts);
  const user = (role: "admin" | "viewer") =>
    db
      .insert(schema.users)
      .values({
        email: `${role}@x.io`,
        displayName: role,
        roleId: BUILT_IN_ROLE_IDS[role],
        passwordHash: hash,
      })
      .returning()
      .get();
  const admin = user("admin");
  const viewer = user("viewer");
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: admin.email, password: PW },
  });
  const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
  const send = (
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    url: string,
    payload?: object,
  ) => app.inject({ method, url, payload, headers: { cookie } });
  const bearer = (token: string, url = "/api/auth/me") =>
    app.inject({ url, headers: { authorization: `Bearer ${token}` } });
  const pair = (code: string) =>
    app.inject({
      method: "POST",
      url: "/api/hub/pair",
      payload: { code, name: "Desk PC", os: "win32", connectorVersion: "5.0.0" },
    });
  return { db, app, admin, viewer, send, bearer, pair, logged };
};

describe("changing a device's user", () => {
  // A viewer's device, with one project in its folder and one in a hub root.
  const device = async () => {
    const s = await setup();
    await s.send("PATCH", "/api/preferences", { hubEnabled: true });
    const pairNew = async () => {
      const made = await s.send("POST", "/api/hub/pairing-codes", { userId: s.viewer.id });
      return (await s.pair(made.json().code)).json() as { token: string; deviceId: string };
    };
    const { token, deviceId } = await pairNew();
    const root = (location: string, name: string) =>
      s.db
        .insert(schema.roots)
        .values({ name, location, path: `/${name}`, position: 0 })
        .returning()
        .get().id;
    const project = (number: number, rootId: string) =>
      s.db
        .insert(schema.projects)
        .values({ number, name: `p${number}`, rootId, folder: "a", ownerId: s.viewer.id })
        .returning()
        .get().id;
    const onDevice = project(1, root(deviceId, "device"));
    const onHub = project(2, root("hub", "hub"));
    const ownerOf = (id: string) =>
      s.db.select().from(schema.projects).where(eq(schema.projects.id, id)).get()?.ownerId;
    const userCode = (id: string, userId: string) =>
      s.send("POST", `/api/hub/devices/${id}/user-code`, { userId });
    const codeFor = async (userId: string, id = deviceId) =>
      (await userCode(id, userId)).json().code as string;
    const call = (path: "/check" | "", payload: object, as = token) =>
      s.app.inject({
        method: "POST",
        url: `/api/hub/device/user${path}`,
        payload,
        headers: { authorization: `Bearer ${as}` },
      });
    return { ...s, token, deviceId, onDevice, onHub, ownerOf, userCode, codeFor, call, pairNew };
  };

  it("moves the device's folder projects to the new user, and only those", async () => {
    const d = await device();
    const code = await d.codeFor(d.admin.id);
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    // Checking tells who and how many, and doesn't use the code up. Typed any case, no dash.
    const check = await d.call("/check", { code: code.replace("-", "").toLowerCase() });
    expect(check.json()).toEqual({ userName: "admin", currentUserName: "viewer", projects: 1 });
    expect(d.ownerOf(d.onDevice)).toBe(d.viewer.id);

    const before = d.db.select().from(schema.devices).get();
    const done = await d.call("", { code, projects: "move" });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toEqual({ userName: "admin", moved: 1 });
    expect(d.ownerOf(d.onDevice)).toBe(d.admin.id);
    expect(d.ownerOf(d.onHub)).toBe(d.viewer.id);

    // Same device and token; the new user's rights apply on the next request.
    expect(d.db.select().from(schema.devices).get()).toMatchObject({
      id: d.deviceId,
      name: before?.name,
      tokenHash: before?.tokenHash,
      userId: d.admin.id,
    });
    expect((await d.bearer(d.token)).json().user.id).toBe(d.admin.id);
    expect((await d.bearer(d.token, "/api/hub/devices")).statusCode).toBe(200);
    // It reads its roots again: what it syncs goes by its user.
    expect(d.db.select().from(schema.hubEvents).all().at(-1)?.data).toEqual({
      type: "roots.changed",
    });

    // One use.
    expect((await d.call("", { code, projects: "move" })).statusCode).toBe(400);

    const line = d.logged.find((l) => l.includes("device user changed"));
    expect(JSON.parse(line ?? "{}")).toMatchObject({
      deviceId: d.deviceId,
      fromUserId: d.viewer.id,
      toUserId: d.admin.id,
      projects: "move",
      moved: 1,
    });
    expect(d.logged.join("\n")).not.toContain(code);
  });

  it("leaves the projects with their owner when asked", async () => {
    const d = await device();
    const done = await d.call("", { code: await d.codeFor(d.admin.id), projects: "stay" });
    expect(done.json()).toEqual({ userName: "admin", moved: 0 });
    expect(d.ownerOf(d.onDevice)).toBe(d.viewer.id);
    expect((await d.bearer(d.token)).json().user.id).toBe(d.admin.id);
  });

  it("keeps the two kinds of code apart, and a code to its own device", async () => {
    const d = await device();
    const other = await d.pairNew();
    const stay = (code: string, as?: string) => d.call("", { code, projects: "stay" }, as);

    // Another device's: refused, and it still works on its own.
    const mine = await d.codeFor(d.admin.id);
    expect((await stay(mine, other.token)).statusCode).toBe(400);
    expect((await d.call("/check", { code: mine }, other.token)).statusCode).toBe(400);
    // A user-change code never pairs a new device, and isn't used up trying.
    expect((await d.pair(mine)).statusCode).toBe(401);
    expect((await d.send("GET", "/api/hub/devices")).json()).toHaveLength(2);
    expect((await stay(mine)).statusCode).toBe(200);

    // A pairing code doesn't change a user, and still pairs.
    const made = await d.send("POST", "/api/hub/pairing-codes", { userId: d.admin.id });
    expect((await stay(made.json().code, other.token)).statusCode).toBe(400);
    expect((await d.pair(made.json().code)).statusCode).toBe(201);
  });

  it("refuses an expired, replaced or disabled target's code, and what no one should make", async () => {
    const d = await device();
    const stay = (code: string) => d.call("", { code, projects: "stay" });

    expect((await d.userCode(d.deviceId, d.viewer.id)).json().error.code).toBe("same_user");
    // Its user lists only their own machines (ADR-0021).
    expect(
      (await d.bearer(d.token, "/api/hub/devices")).json().map((x: { id: string }) => x.id),
    ).toEqual([d.deviceId]);
    expect(
      (
        await d.app.inject({
          method: "POST",
          url: `/api/hub/devices/${d.deviceId}/user-code`,
          payload: { userId: d.viewer.id },
          headers: { authorization: `Bearer ${d.token}` },
        })
      ).statusCode,
    ).toBe(403);

    const expired = await d.codeFor(d.admin.id);
    d.db
      .update(schema.pairingCodes)
      .set({ expiresAt: new Date(0).toISOString() })
      .run();
    expect((await stay(expired)).statusCode).toBe(400);

    // Only its latest code works.
    const first = await d.codeFor(d.admin.id);
    const second = await d.codeFor(d.admin.id);
    expect((await stay(first)).statusCode).toBe(400);

    // Disabled since the code was made (the user or the role): its token would be refused, which
    // would end the pairing, so the change is. The code stays for when it's enabled again.
    const { admin } = d;
    d.db.update(schema.users).set({ disabled: true }).where(eq(schema.users.id, admin.id)).run();
    expect((await stay(second)).statusCode).toBe(400);
    d.db.update(schema.users).set({ disabled: false }).where(eq(schema.users.id, admin.id)).run();
    d.db
      .update(schema.roles)
      .set({ disabled: true })
      .where(eq(schema.roles.id, BUILT_IN_ROLE_IDS.admin))
      .run();
    expect((await stay(second)).statusCode).toBe(400);
    expect(d.db.select().from(schema.devices).get()?.userId).toBe(d.viewer.id);
  });

  it("locks a device after 5 wrong codes, not the others", async () => {
    const d = await device();
    const other = await d.pairNew();
    for (let i = 0; i < 5; i++)
      expect((await d.call("/check", { code: "AAAA-AAAA" })).statusCode).toBe(400);
    const good = await d.codeFor(d.admin.id);
    expect((await d.call("/check", { code: good })).statusCode).toBe(429);
    expect((await d.call("", { code: good, projects: "stay" })).statusCode).toBe(429);
    expect((await d.call("/check", { code: "AAAA-AAAA" }, other.token)).statusCode).toBe(400);
  });

  it("an admin changes a headless connector's user without a code; a desktop keeps the code", async () => {
    const d = await device();
    const set = (payload: object, id = d.deviceId) =>
      d.send("POST", `/api/hub/devices/${id}/user`, payload);
    const install = (kind: "bundle" | "headless" | "docker" | null) =>
      d.db
        .update(schema.devices)
        .set({ install: kind })
        .where(eq(schema.devices.id, d.deviceId))
        .run();

    // A desktop, or one that never said: the code proves someone is at the machine.
    for (const kind of ["bundle", null] as const) {
      install(kind);
      const res = await set({ userId: d.admin.id, projects: "move" });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("device_has_screen");
    }
    install("docker");
    expect((await set({ userId: d.viewer.id, projects: "move" })).json().error.code).toBe(
      "same_user",
    );
    expect((await set({ userId: crypto.randomUUID(), projects: "move" })).statusCode).toBe(404);
    expect(
      (await set({ userId: d.admin.id, projects: "move" }, crypto.randomUUID())).statusCode,
    ).toBe(404);
    // Not for the device itself: its token isn't an admin's session.
    const byDevice = await d.app.inject({
      method: "POST",
      url: `/api/hub/devices/${d.deviceId}/user`,
      payload: { userId: d.admin.id, projects: "move" },
      headers: { authorization: `Bearer ${d.token}` },
    });
    expect(byDevice.statusCode).toBe(403);

    // A code made earlier goes: it would change the user again.
    const earlier = await d.codeFor(d.admin.id);
    const done = await set({ userId: d.admin.id, projects: "move" });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toEqual({ userName: "admin", moved: 1 });
    expect(d.ownerOf(d.onDevice)).toBe(d.admin.id);
    expect(d.ownerOf(d.onHub)).toBe(d.viewer.id);
    expect((await d.bearer(d.token)).json().user.id).toBe(d.admin.id);
    expect(d.db.select().from(schema.pairingCodes).all()).toEqual([]);
    expect((await d.call("", { code: earlier, projects: "stay" })).statusCode).toBe(400);
    expect(d.db.select().from(schema.hubEvents).all().at(-1)?.data).toEqual({
      type: "roots.changed",
    });
    expect(
      JSON.parse(d.logged.find((l) => l.includes("device user changed")) ?? "{}"),
    ).toMatchObject({
      deviceId: d.deviceId,
      fromUserId: d.viewer.id,
      toUserId: d.admin.id,
      moved: 1,
    });

    // Back to the viewer, projects staying; a disabled user is refused.
    install("headless");
    expect((await set({ userId: d.viewer.id, projects: "stay" })).json()).toEqual({
      userName: "viewer",
      moved: 0,
    });
    const gone = d.db
      .insert(schema.users)
      .values({
        email: "gone@x.io",
        displayName: "gone",
        roleId: BUILT_IN_ROLE_IDS.editor,
        passwordHash: hash,
        disabled: true,
      })
      .returning()
      .get();
    expect((await set({ userId: gone.id, projects: "stay" })).json().error.code).toBe(
      "user_disabled",
    );
  });

  it("revokes a device that has a live code, and the code goes with it", async () => {
    const d = await device();
    await d.codeFor(d.admin.id);
    expect((await d.send("DELETE", `/api/hub/devices/${d.deviceId}`)).statusCode).toBe(204);
    expect(d.db.select().from(schema.pairingCodes).all()).toEqual([]);
  });
});

describe("hub devices", () => {
  it("is not there while the hub is off", async () => {
    const { send, pair } = await setup();
    expect((await send("GET", "/api/hub/devices")).statusCode).toBe(404);
    expect((await pair("AAAA-AAAA")).statusCode).toBe(404);
  });

  it("pairs with a one-time code, renames, and revoking ends access at once", async () => {
    const { db, viewer, send, bearer, pair } = await setup();
    await send("PATCH", "/api/preferences", { hubEnabled: true });

    const made = await send("POST", "/api/hub/pairing-codes", { userId: viewer.id });
    expect(made.statusCode).toBe(201);
    const { code } = made.json();
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    // Typed any case, without the dash.
    const paired = await pair(code.replace("-", "").toLowerCase());
    expect(paired.statusCode).toBe(201);
    const { token, deviceId } = paired.json();
    expect((await pair(code)).statusCode).toBe(401); // used

    // The device acts as its user, under that user's role.
    expect((await bearer(token)).json().user.id).toBe(viewer.id);
    expect((await bearer(token, "/api/hub/versions")).statusCode).toBe(403);
    expect((await bearer("nope")).statusCode).toBe(401);

    const [listed] = (await send("GET", "/api/hub/devices")).json();
    expect(listed).toMatchObject({
      id: deviceId,
      name: "Desk PC",
      userName: "viewer",
      os: "win32",
      connectorVersion: "5.0.0",
      picks: [], // new machines receive nothing until picked, by default
      // Online = its event stream is open; a plain request doesn't make it so.
      online: false,
      port: null,
    });
    expect(JSON.stringify(listed)).not.toContain(token);

    expect(
      (await send("PATCH", `/api/hub/devices/${deviceId}`, { name: "Laptop" })).statusCode,
    ).toBe(204);
    expect((await send("GET", "/api/hub/devices")).json()[0].name).toBe("Laptop");

    expect((await send("DELETE", `/api/hub/devices/${deviceId}`)).statusCode).toBe(204);
    expect((await bearer(token)).statusCode).toBe(401);

    // New machines receive every hub project folder: a whole-root pick each, at Edit.
    const [root] = db
      .insert(schema.roots)
      .values({ name: "Models", location: "hub", path: "/models", position: 0 })
      .returning()
      .all();
    await send("PATCH", "/api/preferences", { hubDefaultSyncMode: "all" });
    await pair((await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json().code);
    expect((await send("GET", "/api/hub/devices")).json()[0].picks).toEqual([
      {
        id: expect.any(String),
        rootId: root?.id,
        rootName: "Models",
        path: "",
        level: "edit",
        paused: false,
      },
    ]);
    await send("PATCH", "/api/preferences", { hubDefaultSyncMode: "selected" });

    // Turning the hub off stops every device too, with hub_off rather than 401 (not a revoke).
    const again = await pair(
      (await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json().code,
    );
    await send("PATCH", "/api/preferences", { hubEnabled: false });
    expect((await bearer(again.json().token)).statusCode).toBe(404);
  });

  it("lets a device remove itself, and only itself (6.3.0 Step 7c)", async () => {
    const { app, viewer, send, bearer, pair } = await setup();
    await send("PATCH", "/api/preferences", { hubEnabled: true });
    const make = async () =>
      (
        await pair(
          (await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json().code,
        )
      ).json() as { token: string; deviceId: string };
    const mine = await make();
    const other = await make();
    const remove = (token?: string) =>
      app.inject({
        method: "DELETE",
        url: "/api/hub/device/me",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });

    expect((await remove()).statusCode).toBe(401); // no token
    expect((await remove("nope")).statusCode).toBe(401);
    expect((await send("DELETE", "/api/hub/device/me")).statusCode).toBe(403); // a session isn't a device
    expect((await send("GET", "/api/hub/devices")).json()).toHaveLength(2);

    expect((await remove(mine.token)).statusCode).toBe(204);
    const left = (await send("GET", "/api/hub/devices")).json();
    expect(left.map((d: { id: string }) => d.id)).toEqual([other.deviceId]);
    expect((await bearer(mine.token)).statusCode).toBe(401); // its token is gone too
    expect((await bearer(other.token)).statusCode).toBe(200);
    expect((await remove(mine.token)).statusCode).toBe(401); // a second try: unknown now
  });

  it("refuses expired codes and locks an IP after 5 wrong ones", async () => {
    const { db, viewer, send, pair } = await setup();
    await send("PATCH", "/api/preferences", { hubEnabled: true });
    const { code } = (await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json();
    db.update(schema.pairingCodes)
      .set({ expiresAt: new Date(0).toISOString() })
      .run();
    expect((await pair(code)).statusCode).toBe(401);

    for (let i = 0; i < 4; i++) expect((await pair("AAAA-AAAA")).statusCode).toBe(401);
    const fresh = (await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json();
    expect((await pair(fresh.code)).statusCode).toBe(429);
  });

  it("behind a trusted proxy, locks the client, not everyone", async () => {
    const { app, viewer, send } = await setup({ trustProxy: ["127.0.0.1"] });
    await send("PATCH", "/api/preferences", { hubEnabled: true });
    // What the proxy forwards: whatever the client sent in X-Forwarded-For, then the client's address.
    const pairVia = (forwardedFor: string, code: string) =>
      app.inject({
        method: "POST",
        url: "/api/hub/pair",
        remoteAddress: "127.0.0.1",
        headers: { "x-forwarded-for": forwardedFor },
        payload: { code, name: "PC" },
      });
    for (let i = 0; i < 5; i++) await pairVia("203.0.113.5", "AAAA-AAAA");
    const code = async () =>
      (await send("POST", "/api/hub/pairing-codes", { userId: viewer.id })).json().code;
    expect((await pairVia("203.0.113.5", await code())).statusCode).toBe(429);
    // Another client pairs; naming the locked one first in the header changes nothing.
    expect((await pairVia("203.0.113.5, 198.51.100.7", await code())).statusCode).toBe(201);
  });
});

describe("hub events", () => {
  let close: (() => Promise<unknown>) | undefined;
  afterEach(async () => {
    vi.useRealTimers();
    await close?.();
  });

  // A listening hub with one viewer device; `open` holds GET /api/hub/events like the connector.
  const live = async (opts: Parameters<typeof buildApp>[3] = {}) => {
    const s = await setup(opts);
    close = () => s.app.close();
    await s.send("PATCH", "/api/preferences", { hubEnabled: true });
    const { code } = (
      await s.send("POST", "/api/hub/pairing-codes", { userId: s.viewer.id })
    ).json();
    const { token, deviceId } = (await s.pair(code)).json();
    const base = await s.app.listen({ port: 0, host: "127.0.0.1" });
    const open = async (headers: Record<string, string> = {}) => {
      const res = await fetch(`${base}/api/hub/events`, {
        headers: { authorization: `Bearer ${token}`, ...headers },
      });
      const reader = (res.body as ReadableStream<Uint8Array>).getReader();
      const dec = new TextDecoder();
      let text = "";
      /** Reads until `text` contains `what` (or passes it); null once the hub ended the stream. */
      const until = async (what: string | ((text: string) => boolean)) => {
        while (typeof what === "string" ? !text.includes(what) : !what(text)) {
          const { done, value } = await reader.read();
          if (done) return null;
          text += dec.decode(value, { stream: true });
        }
        return text;
      };
      return { res, until, cancel: () => reader.cancel() };
    };
    return { ...s, token, deviceId, open };
  };

  it("is for devices only and records the connector's version", async () => {
    const { send, open, deviceId } = await live();
    expect((await send("GET", "/api/hub/events")).statusCode).toBe(403);
    const s = await open({
      "x-connector-version": "5.0.1",
      "x-connector-os": "linux x64",
      "x-connector-port": "4305",
    });
    expect(s.res.headers.get("content-type")).toBe("text/event-stream");
    expect(s.res.headers.get("x-accel-buffering")).toBe("no");
    await s.until(": open");
    const [d] = (await send("GET", "/api/hub/devices")).json();
    expect(d).toMatchObject({
      id: deviceId,
      connectorVersion: "5.0.1",
      os: "linux x64",
      online: true,
      // Its local page, for the machine page's link there.
      port: 4305,
    });
    await s.cancel();
  });

  it("marks an outdated connector, alerts admins, and Update now reaches it", async () => {
    const { send, open, deviceId } = await live();
    const update = () => send("POST", `/api/hub/devices/${deviceId}/update`);
    const alert = async () =>
      (await send("GET", "/api/alerts"))
        .json()
        .find((a: { kind: string }) => a.kind === "connector_outdated");
    expect((await update()).statusCode).toBe(409); // offline

    const failure = { version: VERSION, reason: "download", error: "HTTP 404" };
    const s = await open({
      "x-connector-version": "0.0.1",
      "x-connector-update": JSON.stringify(failure),
    });
    await s.until(": open");
    expect((await send("GET", "/api/hub/devices")).json()[0]).toMatchObject({
      outdated: true,
      updateFailed: failure,
    });
    await vi.waitFor(async () =>
      expect(await alert()).toMatchObject({ severity: "error", module: "hub", entityId: deviceId }),
    );
    // Asked once when it connected, and again by Update now.
    expect(await s.until("event: connector.update")).toBeTruthy();
    expect((await update()).statusCode).toBe(204);
    expect(
      await s.until((text) => text.split("event: connector.update").length === 3),
    ).toBeTruthy();
    await s.cancel();

    // Back on the hub's version: not outdated, and the alert resolves.
    const t = await open({ "x-connector-version": VERSION });
    await t.until(": open");
    expect((await send("GET", "/api/hub/devices")).json()[0]).toMatchObject({
      outdated: false,
      updateFailed: null,
    });
    await vi.waitFor(async () => expect(await alert()).toBeUndefined());
    await t.cancel();
  });

  describe("a connector on another version", () => {
    type Db = Awaited<ReturnType<typeof setup>>["db"];
    const row = (db: Db, id: string) =>
      db.select().from(schema.devices).where(eq(schema.devices.id, id)).get();
    const asked = (db: Db, id: string) =>
      db
        .select()
        .from(schema.hubEvents)
        .where(eq(schema.hubEvents.deviceId, id))
        .all()
        .filter((e) => e.type === "connector.update").length;
    const alerted = async (db: Db) => {
      await evaluateAlerts(db, Buffer.alloc(32), {
        warn: () => {},
        info: () => {},
        debug: () => {},
      });
      return db
        .select()
        .from(schema.alerts)
        .all()
        .find((a) => a.kind === "connector_outdated" && !a.resolvedAt);
    };
    /** Moves the first sighting `ms` into the past. */
    const age = (db: Db, id: string, ms: number, hubVersion = VERSION) =>
      db
        .update(schema.devices)
        .set({
          outdatedSince: { hubVersion, since: new Date(Date.now() - ms).toISOString() },
        })
        .where(eq(schema.devices.id, id))
        .run();
    const old = { "x-connector-version": "0.0.1" };

    it("alerts only after the grace period", async () => {
      const { db, open, deviceId } = await live();
      const s = await open(old);
      await s.until(": open");
      expect(await alerted(db)).toBeUndefined();
      age(db, deviceId, CONNECTOR_UPDATE_GRACE_MS - 60_000);
      expect(await alerted(db)).toBeUndefined();
      age(db, deviceId, CONNECTOR_UPDATE_GRACE_MS);
      expect(await alerted(db)).toMatchObject({ severity: "warning", entityId: deviceId });
      await s.cancel();
    });

    it("alerts at once when the update failed", async () => {
      const { db, open, deviceId } = await live();
      const failure = { version: VERSION, reason: "download", error: "HTTP 500" };
      const s = await open({ ...old, "x-connector-update": JSON.stringify(failure) });
      await s.until(": open");
      expect(await alerted(db)).toMatchObject({ severity: "error", entityId: deviceId });
      await s.cancel();
    });

    it("keeps the clock and asks no more over a hub restart", async () => {
      const { app, db, open, token, deviceId } = await live();
      const s = await open(old);
      await s.until(": open");
      age(db, deviceId, 60_000);
      const since = row(db, deviceId)?.outdatedSince?.since;
      await s.cancel();
      await app.close();

      const dataDir = mkdtempSync(join(tmpdir(), "hub-data-"));
      onTestFinished(() => rmSync(dataDir, { recursive: true, force: true }));
      const again = await buildApp(db, { stream: { write: () => true } }, dataDir, {});
      close = () => again.close();
      const base = await again.listen({ port: 0, host: "127.0.0.1" });
      const res = await fetch(`${base}/api/hub/events`, {
        headers: { authorization: `Bearer ${token}`, ...old },
      });
      const reader = (res.body as ReadableStream<Uint8Array>).getReader();
      await reader.read();
      expect(row(db, deviceId)?.outdatedSince?.since).toBe(since);
      expect(asked(db, deviceId)).toBe(1);
      expect(await alerted(db)).toBeUndefined();
      await reader.cancel();
    });

    it("asks it to update once per hub version", async () => {
      const { db, open, deviceId } = await live();
      for (const _ of [1, 2]) {
        const s = await open(old);
        await s.until(": open");
        await s.cancel();
      }
      expect(asked(db, deviceId)).toBe(1);

      // Found outdated against an older hub: this version is a new start.
      age(db, deviceId, CONNECTOR_UPDATE_GRACE_MS * 2, "0.0.2");
      const s = await open(old);
      await s.until(": open");
      expect(asked(db, deviceId)).toBe(2);
      expect(await alerted(db)).toBeUndefined();
      await s.cancel();
    });

    it("doesn't ask one that went back, or one newer than the hub", async () => {
      const back = await live();
      const failure = { version: VERSION, reason: "rollback" };
      const s = await back.open({ ...old, "x-connector-update": JSON.stringify(failure) });
      await s.until(": open");
      expect(asked(back.db, back.deviceId)).toBe(0);
      await s.cancel();
      await back.app.close();

      const newer = await live();
      const t = await newer.open({ "x-connector-version": "99.0.0" });
      await t.until(": open");
      expect(asked(newer.db, newer.deviceId)).toBe(0);
      await t.cancel();
    });

    it("needs an open stream: other device requests raise nothing", async () => {
      const { db, bearer, token, deviceId } = await live();
      await bearer(token);
      db.update(schema.devices)
        .set({ lastSeenAt: new Date().toISOString() })
        .where(eq(schema.devices.id, deviceId))
        .run();
      expect(await alerted(db)).toBeUndefined();
    });

    it("forgets the sighting once it is on the hub's version", async () => {
      const { db, open, deviceId } = await live();
      const s = await open(old);
      await s.until(": open");
      age(db, deviceId, CONNECTOR_UPDATE_GRACE_MS);
      expect(await alerted(db)).toBeTruthy();
      await s.cancel();

      const t = await open({ "x-connector-version": VERSION });
      await t.until(": open");
      expect(row(db, deviceId)?.outdatedSince).toBeNull();
      expect(await alerted(db)).toBeUndefined();
      await t.cancel();
    });
  });

  it("pushes events live, replays missed ones and deletes acked ones", async () => {
    const { db, send, open, deviceId } = await live();
    const rename = (name: string) => send("PATCH", `/api/hub/devices/${deviceId}`, { name });
    const a = await open();
    await a.until(": open");
    await rename("One");
    const text = await a.until('"One"');
    expect(text).toContain(`event: device.renamed\ndata: {"type":"device.renamed","name":"One"}`);
    const first = Number(/^id: (\d+)$/m.exec(text ?? "")?.[1]);
    await a.cancel();

    await rename("Two"); // while disconnected
    const b = await open({ "last-event-id": String(first) });
    const replay = await b.until('"Two"');
    expect(replay).not.toContain('"One"');
    expect(
      db
        .select()
        .from(schema.hubEvents)
        .all()
        .map((e) => e.data),
    ).toEqual([{ type: "device.renamed", name: "Two" }]);
    await b.cancel();
  });

  it("ends the stream on revoke", async () => {
    const { send, open, deviceId } = await live();
    const s = await open();
    await s.until(": open");
    await send("DELETE", `/api/hub/devices/${deviceId}`);
    expect(await s.until("never")).toBeNull();
  });

  describe("replacing a device with a new computer", () => {
    const replaceCode = async (
      send: (m: "POST", u: string, p?: object) => Promise<{ json: () => { code: string } }>,
      id: string,
      kind = "desktop",
    ) => (await send("POST", `/api/hub/devices/${id}/replace-code`, { kind })).json().code;
    const newPc = (app: Awaited<ReturnType<typeof setup>>["app"], code: string) =>
      app.inject({
        method: "POST",
        url: "/api/hub/pair",
        payload: {
          code,
          name: "New PC",
          os: "darwin",
          connectorVersion: VERSION,
          install: "bundle",
        },
      });

    it("takes the device over with every link, and the old token stops at once", async () => {
      const { db, app, send, bearer, open, token, deviceId, viewer, logged } = await live();
      const hubRoot = db
        .insert(schema.roots)
        .values({ name: "Hub", location: "hub", path: "/hub", position: 0 })
        .returning()
        .get();
      const mine = db
        .insert(schema.roots)
        .values({ name: "Acme", location: deviceId, path: "C:\\3D\\Acme", position: 1 })
        .returning()
        .get();
      db.insert(schema.devicePicks)
        .values({ deviceId, rootId: hubRoot.id, path: "", level: "edit" })
        .run();
      const folders = [{ path: "C:\\3D", paused: false }];
      db.update(schema.devices)
        .set({
          name: "Old PC",
          reachPrinters: true,
          shareCatalog: false,
          sharedFolders: folders,
          slicers: [{ id: "bambu-studio", version: "2.0.0", path: "C:\\Bambu" }],
          syncState: { ok: true, reportedAt: new Date().toISOString() } as never,
        })
        .where(eq(schema.devices.id, deviceId))
        .run();
      const old = await open();
      await old.until(": open");
      // Queued for the old machine: not replayed on the new one.
      await send("PATCH", `/api/hub/devices/${deviceId}`, { name: "Old PC" });
      db.insert(schema.hubEvents)
        .values({
          deviceId,
          type: "roots.changed",
          data: { type: "roots.changed" },
          createdAt: "x",
        })
        .run();

      const code = await replaceCode(send, deviceId);
      expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      const paired = await newPc(app, code);
      expect(paired.statusCode).toBe(201);
      const { token: fresh, ...rest } = paired.json();
      expect(rest).toEqual({ deviceId, name: "Old PC" });

      expect(await old.until("never")).toBeNull();
      expect((await bearer(token)).statusCode).toBe(401);
      expect((await bearer(fresh)).json().user.id).toBe(viewer.id);

      const devices = db.select().from(schema.devices).all();
      expect(devices).toHaveLength(1);
      expect(devices[0]).toMatchObject({
        id: deviceId,
        name: "Old PC",
        userId: viewer.id,
        reachPrinters: true,
        shareCatalog: false,
        sharedFolders: folders,
        os: "darwin",
        install: "bundle",
        slicers: [],
        syncState: null,
        pendingSetup: true,
      });
      expect(db.select().from(schema.devicePicks).all()).toHaveLength(1);
      expect(
        db.select().from(schema.roots).where(eq(schema.roots.id, mine.id)).get()?.location,
      ).toBe(deviceId);
      expect(db.select().from(schema.hubEvents).all()).toEqual([]);
      expect(logged.some((l) => l.includes("device replaced by a new computer"))).toBe(true);
      expect(logged.join("\n")).not.toContain(code);

      // One use: it can't pair a second computer.
      expect((await newPc(app, code)).statusCode).toBe(401);
      expect(db.select().from(schema.devices).all()).toHaveLength(1);
    });

    it("keeps replace codes apart from user codes, and only the latest works", async () => {
      const { app, send, token, deviceId, admin } = await live();
      const first = await replaceCode(send, deviceId, "headless");
      const second = await replaceCode(send, deviceId);
      // Not a user change, and not used up trying.
      const asUser = await app.inject({
        method: "POST",
        url: "/api/hub/device/user",
        payload: { code: second, projects: "stay" },
        headers: { authorization: `Bearer ${token}` },
      });
      expect(asUser.statusCode).toBe(400);
      // A user code made after it leaves it working, and doesn't pair.
      const user = await send("POST", `/api/hub/devices/${deviceId}/user-code`, {
        userId: admin.id,
      });
      expect((await newPc(app, user.json().code)).statusCode).toBe(401);
      expect((await newPc(app, first)).statusCode).toBe(401);
      expect((await newPc(app, second)).statusCode).toBe(201);
      // Not in the unused pairing codes, and none for a device that isn't there.
      expect((await send("GET", "/api/hub/pairing-codes")).json()).toEqual([]);
      const none = await send("POST", `/api/hub/devices/${crypto.randomUUID()}/replace-code`, {});
      expect(none.statusCode).toBe(404);
    });

    it("re-indexes a found folder with the same projects", async () => {
      const { db, app, send, open, token, deviceId } = await live();
      const root = db
        .insert(schema.roots)
        .values({ name: "WS", location: deviceId, path: "C:\\3D", position: 0 })
        .returning()
        .get();
      const dev = (as: string, method: "PUT", url: string, payload: object) =>
        app.inject({
          method,
          url: `/api/hub/device${url}`,
          payload,
          headers: { authorization: `Bearer ${as}` },
        });
      const folder = {
        rel: "001_Box",
        digest: "a",
        scan: {
          files: [{ path: "box.stl", kind: "model", size: 5, mtime: 1 }],
          models: [],
          mainFile: "box.stl",
          sourceUrl: null,
          hasModel: true,
          unreadable: 0,
        },
        texts: {},
        cover: null,
        previews: [],
        gallery: [],
        galleryLeftOut: [],
      };
      const index = { state: "ok", folders: [{ rel: "001_Box", digest: "a" }] };
      await dev(token, "PUT", `/roots/${root.id}/index`, index);
      expect((await dev(token, "PUT", `/roots/${root.id}/folders`, folder)).statusCode).toBe(204);
      const [before] = (await send("GET", "/api/projects")).json().items;
      // The old computer lost it; the new one has it at the same place.
      await dev(token, "PUT", `/roots/${root.id}/index`, { state: "missing" });
      const fresh = (await newPc(app, await replaceCode(send, deviceId))).json().token;
      expect((await dev(fresh, "PUT", `/roots/${root.id}/index`, index)).json()).toEqual({
        want: ["001_Box"],
      });
      expect((await dev(fresh, "PUT", `/roots/${root.id}/folders`, folder)).statusCode).toBe(204);
      const after = (await send("GET", "/api/projects")).json().items;
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({ id: before.id, number: before.number });
      // Online with the new token: the folder is there again.
      const s = await open({ authorization: `Bearer ${fresh}` });
      await s.until(": open");
      expect((await send("GET", `/api/projects/${before.id}`)).json().folderState).toBe("ok");
      await s.cancel();
    });

    it("checks the shared folders on the machine, and Change path moves a missing one with its roots", async () => {
      const { db, app, send, open, token, deviceId, logged } = await live();
      db.update(schema.devices)
        .set({
          sharedFolders: [
            { path: "C:\\3D", paused: false },
            { path: "E:\\Other", paused: true },
          ],
        })
        .where(eq(schema.devices.id, deviceId))
        .run();
      const root = db
        .insert(schema.roots)
        .values({ name: "Acme", location: deviceId, path: "C:\\3D\\Acme\\Parts", position: 0 })
        .returning()
        .get();
      const url = `/api/hub/devices/${deviceId}/folders`;
      expect((await send("GET", `${url}/check`)).json().error.code).toBe("device_offline");

      const s = await open();
      await s.until(": open");
      let seen = 0;
      /** Answers the next fs.list for `path`, with `ok` or not found. */
      const answer = async (path: string, ok: boolean) => {
        const lists = (t: string) => [
          ...t.matchAll(/"type":"fs\.list","requestId":"([^"]+)","path":"((?:[^"\\]|\\.)*)"/g),
        ];
        const text = (await s.until((t) => lists(t).length > seen)) ?? "";
        const [, requestId, sent] = lists(text)[seen++] ?? [];
        expect(JSON.parse(`"${sent}"`)).toBe(path);
        await app.inject({
          method: "POST",
          url: `/api/hub/device/replies/${requestId}`,
          payload: ok
            ? { ok: true, result: { path, parent: null, sep: "/", entries: [] } }
            : { ok: false, code: "ENOENT" },
          headers: { authorization: `Bearer ${token}` },
        });
      };

      const check = send("GET", `${url}/check`);
      await answer("C:\\3D", false);
      await answer("E:\\Other", true);
      expect((await check).json()).toEqual([
        { path: "C:\\3D", paused: false, found: false },
        { path: "E:\\Other", paused: true, found: true },
      ]);

      // Refused before the machine is asked: not listed, not absolute, inside another one.
      const move = (from: string, to: string) => send("POST", `${url}/move`, { from, to });
      expect((await move("D:\\3D", "/Users/me/3D")).statusCode).toBe(404);
      expect((await move("C:\\3D", "3D")).statusCode).toBe(400);
      expect((await move("C:\\3D", "E:\\Other\\3D")).json().error.code).toBe("folder_covered");
      // Not on the machine.
      const missing = move("C:\\3D", "/Users/me/Nope");
      await answer("/Users/me/Nope", false);
      expect((await missing).json().error.code).toBe("invalid_folder");

      const moving = move("C:\\3D", "/Users/me/3D");
      await answer("/Users/me/3D", true);
      expect((await moving).json()).toEqual([
        { path: "/Users/me/3D", paused: false },
        { path: "E:\\Other", paused: true },
      ]);
      expect(db.select().from(schema.roots).where(eq(schema.roots.id, root.id)).get()?.path).toBe(
        "/Users/me/3D/Acme/Parts",
      );
      // The new list first, then it reads its roots again.
      const queued = db
        .select()
        .from(schema.hubEvents)
        .all()
        .map((e) => (e.data as { type: string }).type);
      expect(queued.slice(-2)).toEqual(["folders.set", "roots.changed"]);
      expect(logged.some((l) => l.includes("roots moved with their shared folder"))).toBe(true);
      await s.cancel();
    });
  });

  it("keeps a device's system report in memory while it's online, for its machine page", async () => {
    const { app, db, send, open, token, deviceId } = await live();
    const report = {
      cpuPercent: 23.5,
      cores: 8,
      memory: { total: 16e9, used: 7e9 },
      disks: [{ label: "C:\\", paths: ["C:\\Prints"], total: 500e9, free: 100e9 }],
      addresses: ["192.168.1.20"],
      at: new Date().toISOString(),
    };
    const put = () =>
      app.inject({
        method: "PUT",
        url: "/api/hub/device/system",
        payload: report,
        headers: { authorization: `Bearer ${token}` },
      });
    const system = () => send("GET", `/api/hub/devices/${deviceId}/system`);
    const none = { system: null, seenFrom: null };

    // Offline: not kept.
    expect((await put()).statusCode).toBe(204);
    expect((await system()).json()).toEqual(none);

    const s = await open();
    await s.until(": open");
    expect((await put()).statusCode).toBe(204);
    expect((await system()).json()).toEqual({ system: report, seenFrom: "127.0.0.1" });

    // Someone else's machine is not there for another user.
    const other = db
      .insert(schema.users)
      .values({
        email: "other@x.io",
        displayName: "other",
        roleId: BUILT_IN_ROLE_IDS.viewer,
        passwordHash: hash,
      })
      .returning()
      .get();
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: other.email, password: PW },
    });
    const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
    const theirs = await app.inject({
      url: `/api/hub/devices/${deviceId}/system`,
      headers: { cookie },
    });
    expect(theirs.statusCode).toBe(404);

    // Disconnected: dropped, so a reconnect doesn't show stale numbers.
    await s.cancel();
    await vi.waitFor(async () => expect((await system()).json()).toEqual(none));

    // With the hub off, a device can't report.
    await send("PATCH", "/api/preferences", { hubEnabled: false });
    expect((await put()).statusCode).toBe(404);
  });

  it("beats every 15 s and ends once the user is disabled", async () => {
    const { db, open, viewer } = await live();
    vi.useFakeTimers({ toFake: ["setInterval"] });
    const s = await open();
    await s.until(": open");
    vi.advanceTimersByTime(15_000);
    await s.until(": hb");
    db.update(schema.users).set({ disabled: true }).where(eq(schema.users.id, viewer.id)).run();
    vi.advanceTimersByTime(15_000);
    expect(await s.until("never")).toBeNull();
  });

  it("tells the device its user's name on connect and when it changes, encoded and not stored", async () => {
    const { db, open, viewer } = await live();
    db.update(schema.users).set({ displayName: "Zoë" }).where(eq(schema.users.id, viewer.id)).run();
    vi.useFakeTimers({ toFake: ["setInterval"] });
    const s = await open();
    await s.until(": open");
    expect(s.res.headers.get("x-device-user")).toBe("Zo%C3%AB");

    // Nothing to tell yet.
    vi.advanceTimersByTime(15_000);
    expect(await s.until(": hb")).not.toContain("device.user");

    db.update(schema.users).set({ displayName: "Zoe" }).where(eq(schema.users.id, viewer.id)).run();
    vi.advanceTimersByTime(15_000);
    expect(await s.until('"Zoe"')).toContain(
      `event: device.user\ndata: {"type":"device.user","name":"Zoe"}`,
    );
    expect(db.select().from(schema.hubEvents).all()).toEqual([]);
    await s.cancel();
  });

  it("takes a device root's index and folders like a scan, and tells offline from missing", async () => {
    const { db, app, send, open, token, deviceId } = await live();
    const dev = (method: "GET" | "PUT" | "DELETE", url: string, payload?: object) =>
      app.inject({
        method,
        url: `/api/hub/device${url}`,
        payload,
        headers: { authorization: `Bearer ${token}` },
      });
    const root = (location: string) =>
      db
        .insert(schema.roots)
        .values({ name: "WS", location, path: "C:/models", position: 0 })
        .returning()
        .get();
    const mine = root(deviceId);
    const theirs = root("6f1c3f5e-7d4c-4c1e-9b1a-1a2b3c4d5e6f");
    const folder = (digest: string) => ({
      rel: "001_Box",
      digest,
      scan: {
        files: [
          { path: "box.stl", kind: "model", size: 5, mtime: 1 },
          { path: "README.md", kind: "doc", size: 9, mtime: 1 },
        ],
        models: [],
        mainFile: "box.stl",
        sourceUrl: null,
        hasModel: true,
        unreadable: 0,
      },
      texts: { "README.md": "A box." },
      cover: { ext: ".png", data: Buffer.from("png").toString("base64"), file: null },
      previews: [],
      gallery: [],
      galleryLeftOut: [],
    });
    const index = (digest: string) =>
      dev("PUT", `/roots/${mine.id}/index`, { state: "ok", folders: [{ rel: "001_Box", digest }] });
    const detail = async () => {
      const [p] = (await send("GET", "/api/projects")).json().items;
      return p && (await send("GET", `/api/projects/${p.id}`)).json();
    };

    const s = await open();
    await s.until(": open");
    expect((await dev("GET", "/roots")).json()).toEqual([
      {
        id: mine.id,
        path: mine.path,
        projectDepth: 1,
        filesDepth: null,
        maxFiles: expect.any(Number),
        folderMaxMb: 32,
        covers: {},
        galleries: {},
        projects: 0,
      },
    ]);
    expect((await index("a")).json()).toEqual({ want: ["001_Box"] });
    expect((await dev("PUT", `/roots/${mine.id}/folders`, folder("a"))).statusCode).toBe(204);
    expect(await detail()).toMatchObject({
      name: "Box",
      number: 1,
      filePath: "box.stl",
      folderState: "ok",
      thumbnailPath: expect.stringMatching(/\.png$/),
    });
    expect((await index("a")).json()).toEqual({ want: [] });
    expect((await index("b")).json()).toEqual({ want: ["001_Box"] });

    // Last saved by: the device's user on the device, at the time its scan saw.
    const device = db.select().from(schema.devices).get();
    const saved = await send("GET", `/api/projects/${(await detail()).id}/saved`);
    expect(saved.json()).toEqual(
      ["box.stl", "README.md"].map((file) => ({
        file,
        user: "viewer",
        device: device?.name,
        savedAt: new Date(1).toISOString(),
      })),
    );

    // Linking a doc reads the text the device sent.
    const { id } = await detail();
    await send("PATCH", `/api/projects/${id}`, { descriptionFile: "README.md" });
    expect((await detail()).description).toBe("A box.");

    // Not in the device's shared folders: last known data, like offline; nothing is forgotten.
    const mineNow = async () =>
      (await send("GET", "/api/roots")).json().find((r: { id: string }) => r.id === mine.id);
    expect((await dev("PUT", `/roots/${mine.id}/index`, { state: "unshared" })).json()).toEqual({
      want: [],
    });
    expect(await detail()).toMatchObject({ folderState: "offline", description: "A box." });
    expect((await send("GET", "/api/projects")).json().items[0].offline).toBe(true);
    expect(await mineNow()).toMatchObject({ state: "unshared" });
    expect((await dev("GET", "/roots")).json()[0].projects).toBe(1);
    expect((await index("a")).json()).toEqual({ want: [] });
    expect(await mineNow()).toMatchObject({ state: "ok" });
    expect((await detail()).folderState).toBe("ok");

    // Only its own roots; paths stay inside the root.
    expect((await dev("PUT", `/roots/${theirs.id}/index`, { state: "missing" })).statusCode).toBe(
      404,
    );
    expect(
      (await dev("PUT", `/roots/${mine.id}/folders`, { ...folder("c"), rel: "../x" })).statusCode,
    ).toBe(400);
    expect((await send("GET", "/api/hub/device/roots")).statusCode).toBe(403);

    // The size setting: over it 413, and a change makes the device read its roots and resend.
    const big = { ...folder("a"), texts: { "README.md": "x".repeat(60_000) } };
    expect((await send("PATCH", "/api/preferences", { deviceFolderMaxMb: 1 })).statusCode).toBe(
      200,
    );
    expect(
      (
        await dev("PUT", `/roots/${mine.id}/folders`, {
          ...big,
          previews: [
            { file: "box.stl", entry: "t.png", data: Buffer.alloc(900_000).toString("base64") },
            { file: "box.stl", entry: "u.png", data: Buffer.alloc(900_000).toString("base64") },
          ],
        })
      ).statusCode,
    ).toBe(413);
    expect((await s.until((t) => t.includes('"roots.changed"'))) ?? "").toContain("roots.changed");
    expect((await index("a")).json()).toEqual({ want: ["001_Box"] });
    await send("PATCH", "/api/preferences", { deviceFolderMaxMb: 32 });

    expect((await dev("DELETE", `/roots/${mine.id}/folders?rel=001_Box`)).statusCode).toBe(204);
    expect((await detail()).folderState).toBe("missing");
    await dev("PUT", `/roots/${mine.id}/index`, { state: "missing" });
    expect(
      (await send("GET", "/api/roots")).json().find((r: { id: string }) => r.id === mine.id),
    ).toMatchObject({ state: "missing", deviceName: "Desk PC" });

    // The stream ends: offline, with the last known data.
    await s.cancel();
    for (let i = 0; i < 100 && (await detail()).folderState !== "offline"; i++)
      await new Promise((r) => setTimeout(r, 20));
    expect(await detail()).toMatchObject({ folderState: "offline", name: "Box" });
    expect((await send("GET", "/api/projects")).json().items[0].offline).toBe(true);
    const add = await send("POST", "/api/roots", { path: "D:/more", location: deviceId });
    expect(add.json().error.code).toBe("device_offline");
  });

  it("shows a device root's sync in the scan status: discovering, its folders, idle; offline ends it", async () => {
    const { db, app, send, open, token, deviceId } = await live();
    const dev = (url: string, payload: object) =>
      app.inject({
        method: "PUT",
        url: `/api/hub/device${url}`,
        payload,
        headers: { authorization: `Bearer ${token}` },
      });
    const root = db
      .insert(schema.roots)
      .values({ name: "WS", location: deviceId, path: "C:/models", position: 0 })
      .returning()
      .get();
    const folder = (rel: string) => ({
      rel,
      digest: "a",
      scan: {
        files: [{ path: "box.stl", kind: "model", size: 5, mtime: 1 }],
        models: [],
        mainFile: "box.stl",
        sourceUrl: null,
        hasModel: true,
        unreadable: 0,
      },
      texts: {},
      cover: null,
      previews: [],
      gallery: [],
      galleryLeftOut: [],
    });
    const status = async () => (await send("GET", "/api/projects/scan")).json();
    const s = await open();
    await s.until(": open");
    expect(await status()).toMatchObject({ state: "idle" });

    // Scan asks the device: its root discovers until the index comes, then counts its folders.
    expect((await send("POST", "/api/projects/scan")).statusCode).toBe(202);
    expect(await status()).toMatchObject({ state: "running", phase: "discovering" });
    const rels = ["001_Box", "002_Cup"] as const;
    await dev(`/roots/${root.id}/index`, {
      state: "ok",
      folders: rels.map((rel) => ({ rel, digest: "a" })),
    });
    expect(await status()).toMatchObject({
      state: "running",
      phase: "scanning",
      total: 2,
      done: 0,
    });
    await dev(`/roots/${root.id}/folders`, folder(rels[0]));
    expect(await status()).toMatchObject({ state: "running", total: 2, done: 1 });
    await dev(`/roots/${root.id}/folders`, folder(rels[1]));
    expect(await status()).toMatchObject({ state: "idle" });

    // Nothing new to send: done at the index.
    await send("POST", "/api/projects/scan");
    await dev(`/roots/${root.id}/index`, {
      state: "ok",
      folders: rels.map((rel) => ({ rel, digest: "a" })),
    });
    expect(await status()).toMatchObject({ state: "idle" });

    // The device goes offline mid-sync: its progress is dropped.
    await send("POST", "/api/projects/scan");
    expect(await status()).toMatchObject({ state: "running" });
    await s.cancel();
    for (let i = 0; i < 100 && (await status()).state !== "idle"; i++)
      await new Promise((r) => setTimeout(r, 20));
    expect(await status()).toMatchObject({ state: "idle" });
  });

  it("tells a connector too old for a request from one that doesn't answer", async () => {
    const { app, send, open, token, deviceId } = await live();
    const s = await open();
    await s.until(": open");
    const listing = send("GET", `/api/fs/list?device=${deviceId}`);
    const text = (await s.until((t) => t.includes('"fs.list"'))) ?? "";
    const requestId = /"requestId":"([^"]+)"/.exec(text)?.[1];
    // What a connector answers for a request type it doesn't know.
    await app.inject({
      method: "POST",
      url: `/api/hub/device/replies/${requestId}`,
      payload: { ok: false, code: "ENOTSUP" },
      headers: { authorization: `Bearer ${token}` },
    });
    const res = await listing;
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("device_outdated");
    await s.cancel();
  });

  it("keeps a machine's shared folders: the connector's list once, then the hub's (ADR-0021)", async () => {
    const { app, db, send, viewer, token, deviceId, open, logged } = await live();
    const report = (payload: object) =>
      app.inject({
        method: "PUT",
        url: "/api/hub/device/folders",
        payload,
        headers: { authorization: `Bearer ${token}` },
      });
    const url = `/api/hub/devices/${deviceId}/folders`;
    const saved = () =>
      db.select().from(schema.devices).where(eq(schema.devices.id, deviceId)).get();

    // Nothing reported yet (an older connector): nothing to edit.
    expect((await send("POST", url, { path: "D:\\Models" })).json().error.code).toBe(
      "device_outdated",
    );
    const first = [{ path: "D:\\Models", paused: false }];
    expect((await report(first)).json()).toEqual(first);
    expect(saved()).toMatchObject({ sharedFolders: first, shareProjects: true });
    // The hub's list wins after.
    expect((await report([{ path: "E:\\Other", paused: false }])).json()).toEqual(first);
    expect((await send("GET", "/api/hub/devices")).json()[0].sharedFolders).toEqual(first);

    const s = await open();
    await s.until(": open");
    expect((await send("POST", url, { path: "d:\\models\\Acme" })).json().error.code).toBe(
      "folder_covered",
    );
    expect((await send("POST", url, { path: "models" })).statusCode).toBe(400);
    // A parent takes the place of the folders inside it, and the connector is told.
    expect((await send("POST", url, { path: "D:\\" })).json()).toEqual([
      { path: "D:\\", paused: false },
    ]);
    expect(await s.until('"folders.set"')).toContain('"type":"folders.set"');
    expect((await send("PATCH", url, { path: "E:\\", paused: true })).statusCode).toBe(404);
    expect((await send("PATCH", url, { path: "D:\\", paused: true })).json()).toEqual([
      { path: "D:\\", paused: true },
    ]);
    expect(logged.some((l) => l.includes("shared folder paused") && l.includes('"actor"'))).toBe(
      true,
    );

    // A project folder only inside an active shared folder; refused before the device is asked.
    const addRoot = (path: string) => send("POST", "/api/roots", { path, location: deviceId });
    expect((await addRoot("D:\\Models")).json().error.code).toBe("path_denied");
    await send("PATCH", url, { path: "D:\\", paused: false });
    expect((await addRoot("E:\\Models")).json().error.code).toBe("path_denied");
    const adding = addRoot("D:\\Models");
    const text = (await s.until((t) => t.includes('"fs.list"'))) ?? "";
    const requestId = /"requestId":"([^"]+)"/.exec(text)?.[1];
    await app.inject({
      method: "POST",
      url: `/api/hub/device/replies/${requestId}`,
      payload: { ok: true, result: { path: "D:\\Models", parent: "D:\\", sep: "\\", entries: [] } },
      headers: { authorization: `Bearer ${token}` },
    });
    expect((await adding).statusCode).toBe(201);
    // Share off: none of its folders takes a new project folder.
    db.update(schema.devices)
      .set({ shareProjects: false })
      .where(eq(schema.devices.id, deviceId))
      .run();
    expect((await addRoot("D:\\Other")).json().error.code).toBe("path_denied");

    // Removed with a project folder inside: allowed, it shows unshared once the connector says so.
    expect((await send("DELETE", url, { path: "D:\\" })).json()).toEqual([]);

    // Its own user: with machine.projects and projects write only, as on the machine page.
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: viewer.email, password: PW },
    });
    const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
    const mine = () =>
      app.inject({ method: "POST", url, payload: { path: "F:\\" }, headers: { cookie } });
    const browse = () =>
      app.inject({ url: `/api/fs/list?device=${deviceId}`, headers: { cookie } });
    expect((await mine()).statusCode).toBe(403);
    expect((await browse()).statusCode).toBe(403);
    db.update(schema.users)
      .set({ permissions: { "machine.projects": true, projects: "write" } })
      .where(eq(schema.users.id, viewer.id))
      .run();
    expect((await mine()).json()).toEqual([{ path: "F:\\", paused: false }]);
    await s.cancel();
    // Offline: its disk can't be listed, but the user got past the rights check.
    await vi.waitFor(async () => expect((await browse()).json().error.code).toBe("device_offline"));
  });

  it("Send presets and Install per slicer: offline on the next connect, online asked (ADR-0020)", async () => {
    const { app, send, open, token, deviceId, db } = await live({
      adapters: adapters({ mock: false }),
    });
    const url = (lib: string) => `/api/hub/devices/${deviceId}/slicers/${lib}`;
    const on = { user: { share: true } };
    expect((await send("PATCH", url("nope"), on)).statusCode).toBe(404);
    // Offline: stored, and told when it connects.
    expect((await send("PATCH", url("bambu-studio"), on)).statusCode).toBe(204);
    const s = await open();
    await s.until(": open");
    expect(JSON.parse(s.res.headers.get("x-preset-libraries") ?? "")).toEqual({
      "bambu-studio": { send: true, install: false },
    });
    // What a connector before per-slicer switches reads.
    expect(s.res.headers.get("x-share-presets")).toBe("1");
    expect(s.res.headers.get("x-install-presets")).toBe("0");

    // Online: asked first; one that doesn't know the request keeps its values.
    const patch = send("PATCH", url("orca-slicer"), { user: { receive: true } });
    const text = (await s.until((t) => t.includes('"presets.set"'))) ?? "";
    const requestId = /"requestId":"([^"]+)"/.exec(text)?.[1];
    await app.inject({
      method: "POST",
      url: `/api/hub/device/replies/${requestId}`,
      payload: { ok: false, code: "ENOTSUP" },
      headers: { authorization: `Bearer ${token}` },
    });
    const res = await patch;
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("device_outdated");
    const empty = emptyPresetLibrary();
    expect(db.select().from(schema.devices).get()?.presetLibraries).toEqual({
      "bambu-studio": { ...empty, user: { ...empty.user, share: true } },
    });
    await s.cancel();
  });

  it("shows a machine's page to its own user, who edits only the sections they may (ADR-0021)", async () => {
    const { app, db, send, viewer, deviceId } = await live({ adapters: adapters({ mock: false }) });
    // Another machine, paired to the admin.
    const { code } = (
      await send("POST", "/api/hub/pairing-codes", {
        userId: (await send("GET", "/api/auth/me")).json().user.id,
      })
    ).json();
    const theirs = (
      await app.inject({
        method: "POST",
        url: "/api/hub/pair",
        payload: { code, name: "Admin PC", os: "win32", connectorVersion: "5.0.0" },
      })
    ).json().deviceId;
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: viewer.email, password: PW },
    });
    const cookie = String(login.headers["set-cookie"]).split(";")[0] ?? "";
    const mine = (method: "GET" | "PATCH" | "POST" | "DELETE", url: string, payload?: object) =>
      app.inject({ method, url, payload, headers: { cookie } });
    const grant = (permissions: Record<string, unknown>) =>
      db.update(schema.users).set({ permissions }).where(eq(schema.users.id, viewer.id)).run();
    const lib = `/api/hub/devices/${deviceId}/slicers/bambu-studio`;

    expect((await mine("GET", "/api/hub/devices")).json().map((d: { id: string }) => d.id)).toEqual(
      [deviceId],
    );
    // Another's machine is unknown; its own is read-only without a switch.
    expect(
      (
        await mine("PATCH", `/api/hub/devices/${theirs}/slicers/bambu-studio`, {
          user: { share: true },
        })
      ).statusCode,
    ).toBe(404);
    expect((await mine("PATCH", lib, { user: { share: true } })).statusCode).toBe(403);
    expect((await mine("PATCH", lib, { system: { receive: true } })).statusCode).toBe(403);
    // The switch alone isn't enough: System and User presets also need catalog write (ADR-0023).
    grant({ "machine.catalog": true });
    expect((await mine("PATCH", lib, { user: { share: true } })).statusCode).toBe(403);
    grant({ "machine.catalog": true, catalog: "write" });
    expect((await mine("PATCH", lib, { user: { share: true } })).statusCode).toBe(204);
    expect(
      db.select().from(schema.devices).where(eq(schema.devices.id, deviceId)).get()
        ?.presetLibraries["bambu-studio"]?.user.share,
    ).toBe(true);
    // Renaming, Restart, Revoke and Update now aren't sections it has.
    expect((await mine("PATCH", `/api/hub/devices/${deviceId}`, { name: "Mine" })).statusCode).toBe(
      403,
    );
    expect((await mine("POST", `/api/hub/devices/${deviceId}/restart`)).statusCode).toBe(403);
    expect((await mine("DELETE", `/api/hub/devices/${deviceId}`)).statusCode).toBe(403);
    expect((await mine("POST", `/api/hub/devices/${deviceId}/update`)).statusCode).toBe(403);
    grant({ "machine.projects": true });
    expect(
      (await mine("PATCH", `/api/hub/devices/${deviceId}`, { receiveProjects: false })).statusCode,
    ).toBe(403);
    grant({ "machine.projects": true, projects: "write" });
    expect(
      (await mine("PATCH", `/api/hub/devices/${deviceId}`, { receiveProjects: false })).statusCode,
    ).toBe(204);

    // Slicers catalog: the catalog section's; Share to server off turns its slicers' Share off.
    const device = `/api/hub/devices/${deviceId}`;
    expect((await mine("PATCH", device, { shareCatalog: false })).statusCode).toBe(403);
    grant({ "machine.catalog": true, catalog: "write" });
    expect((await mine("PATCH", device, { shareCatalog: false })).statusCode).toBe(204);
    const row = () => db.select().from(schema.devices).where(eq(schema.devices.id, deviceId)).get();
    expect(row()?.shareCatalog).toBe(false);
    expect(row()?.presetLibraries["bambu-studio"]?.user.share).toBe(false);
    // Use slicer as server worker is Hub management's, as the name.
    expect((await mine("PATCH", device, { useAsWorker: true })).statusCode).toBe(403);
    expect((await send("PATCH", device, { useAsWorker: true })).statusCode).toBe(204);
    expect(row()?.useAsWorker).toBe(true);
    // Off: its worker installs leave Integrations, so it can't be set up as one.
    const worker = db
      .insert(schema.integrations)
      .values({ adapterId: "bambu-studio-worker", config: { deviceId, source: "installed" } })
      .returning()
      .get();
    expect((await send("PATCH", device, { useAsWorker: false })).statusCode).toBe(204);
    expect(
      db.select().from(schema.integrations).where(eq(schema.integrations.id, worker.id)).get(),
    ).toBeUndefined();
    expect(row()?.useAsWorker).toBe(false);
    // A Linux ARM machine can't slice (ADR-0024): refused, nothing saved. Turning it off still works.
    db.update(schema.devices)
      .set({ os: "Linux 6.6.31 arm64" })
      .where(eq(schema.devices.id, deviceId))
      .run();
    const arm = await send("PATCH", device, { useAsWorker: true });
    expect(arm.statusCode).toBe(409);
    expect(arm.json().error.code).toBe("slicing_unsupported");
    expect(row()?.useAsWorker).toBe(false);
    expect((await send("PATCH", device, { useAsWorker: false })).statusCode).toBe(204);
  });

  it("a machine's install is offered as it is; the hub's slicer receives no catalog", async () => {
    const { db, send, deviceId } = await live({ adapters: adapters({ mock: false }) });
    const lib = `/api/hub/devices/${deviceId}/slicers/bambu-studio`;
    expect(
      (
        await send("PATCH", `/api/hub/devices/${deviceId}/slicers/nope`, {
          system: { receive: true },
        })
      ).statusCode,
    ).toBe(404);
    // No Use as slicer switch any more (ADR-0022): a machine offers what it has.
    expect((await send("PATCH", lib, { slicer: true })).statusCode).toBe(400);
    const saved = () =>
      db.select().from(schema.devices).where(eq(schema.devices.id, deviceId)).get()
        ?.presetLibraries["bambu-studio"];

    const worker = db
      .insert(schema.integrations)
      .values({ adapterId: "bambu-studio-worker", config: { deviceId, source: "installed" } })
      .returning()
      .get();
    const listed = async () =>
      (await send("GET", "/api/hub/devices")).json()[0].libraries["bambu-studio"];
    // The only install: the hub's slicer by default, which receives no catalog.
    expect((await listed()).hubSlicer).toBe(true);
    expect((await send("PATCH", lib, { system: { receive: true } })).json().error.code).toBe(
      "hub_slicer",
    );

    const pick = (integrationId: string) =>
      send("PUT", "/api/integrations/slicers/bambu-studio", { integrationId });
    expect((await pick(worker.id)).statusCode).toBe(204);
    expect(saved()?.system.receive ?? false).toBe(false);
    expect((await pick(crypto.randomUUID())).json().error.code).toBe("not_an_option");
  });

  it("refuses a second install of a slicer on the same machine", async () => {
    const { send, deviceId } = await live({ adapters: adapters({ mock: false }) });
    const add = (adapterId: string, config?: object) =>
      send("POST", "/api/integrations", { adapterId, config });
    const worker = { deviceId, source: "managed" };
    expect((await add("bambu-studio-worker", worker)).statusCode).toBe(201);
    expect((await add("bambu-studio-worker", worker)).json().error.code).toBe("slicer_exists");
    // This server is one machine: installed or downloaded, not both.
    expect((await add("bambu-studio-server")).statusCode).toBe(201);
    expect((await add("bambu-studio")).json().error.code).toBe("slicer_exists");
    // Nor by moving a worker to a machine that has it (ADR-0022).
    const other = await add("bambu-studio-worker", {
      deviceId: crypto.randomUUID(),
      source: "managed",
    });
    expect(other.statusCode).toBe(201);
    const move = (config: object) =>
      send("PATCH", `/api/integrations/${other.json().id}`, { config });
    expect((await move(worker)).json().error.code).toBe("slicer_exists");
    expect((await move({ deviceId: crypto.randomUUID(), source: "installed" })).statusCode).toBe(
      200,
    );
  });

  it("Stop, the default slicer and Share reach the connector; an older one is outdated", async () => {
    const { app, db, send, open, token, deviceId } = await live();
    const url = `/api/hub/devices/${deviceId}`;
    const s = await open();
    await s.until(": open");
    expect(s.res.headers.get("x-share-projects")).toBe("1");
    let seen = 0;
    const answer = async (type: string, body: unknown) => {
      const ids = (t: string) => [...t.matchAll(/"requestId":"([^"]+)"/g)];
      const text = (await s.until((t) => ids(t).length > seen)) ?? "";
      const requestId = ids(text)[seen++]?.[1];
      expect(text).toContain(`"${type}"`);
      await app.inject({
        method: "POST",
        url: `/api/hub/device/replies/${requestId}`,
        payload: body as object,
        headers: { authorization: `Bearer ${token}` },
      });
    };
    const old = { ok: false, code: "ENOTSUP" };
    const code = async (res: Promise<{ json: () => { error: { code: string } } }>) =>
      (await res).json().error.code;

    const stopOld = send("POST", `${url}/stop`);
    await answer("connector.stop", old);
    expect(await code(stopOld)).toBe("device_outdated");
    const stop = send("POST", `${url}/stop`);
    await answer("connector.stop", { ok: true, result: null });
    expect((await stop).statusCode).toBe(204);

    const shared = () => db.select().from(schema.devices).get()?.shareProjects;
    const shareOld = send("PATCH", url, { shareProjects: false });
    await answer("projects.share", old);
    expect(await code(shareOld)).toBe("device_outdated");
    expect(shared()).toBe(true);
    const share = send("PATCH", url, { shareProjects: false });
    await answer("projects.share", { ok: true, result: null });
    expect((await share).statusCode).toBe(204);
    expect(shared()).toBe(false);

    // Receive off: its picks stay, the feed is empty (hubSync.test.ts).
    expect((await send("PATCH", url, { receiveProjects: false })).statusCode).toBe(204);
    await s.cancel();
  });

  it("edits a connector's settings and restarts it with live requests, never queued", async () => {
    const { app, send, open, token, deviceId } = await live();
    const url = `/api/hub/devices/${deviceId}`;
    for (const [method, path, payload] of [
      ["GET", "/settings"],
      ["PUT", "/settings", { port: 4400 }],
      ["POST", "/restart"],
    ] as const) {
      const res = await send(method, url + path, payload);
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("device_offline");
    }
    expect((await send("PUT", `${url}/settings`, { port: 80 })).statusCode).toBe(400);
    expect((await send("GET", `/api/hub/devices/${crypto.randomUUID()}/settings`)).statusCode).toBe(
      404,
    );

    const s = await open();
    await s.until(": open");
    let seen = 0;
    const answer = async (type: string, body: unknown) => {
      // Requests pile up in the stream's text: wait for one beyond those answered already.
      const ids = (t: string) => [...t.matchAll(/"requestId":"([^"]+)"/g)];
      const text = (await s.until((t) => ids(t).length > seen)) ?? "";
      const requestId = ids(text)[seen++]?.[1];
      expect(text).toContain(`"${type}"`);
      await app.inject({
        method: "POST",
        url: `/api/hub/device/replies/${requestId}`,
        payload: body as object,
        headers: { authorization: `Bearer ${token}` },
      });
    };
    const got = send("GET", `${url}/settings`);
    await answer("connector.settings.get", { ok: true, result: { port: 4301, autostart: true } });
    expect((await got).json()).toEqual({ port: 4301, autostart: true });

    const set = send("PUT", `${url}/settings`, { port: 4400, autostart: false });
    await answer("connector.settings.set", {
      ok: true,
      result: { port: 4400, autostart: false, restartRequired: true },
    });
    expect((await set).json()).toMatchObject({ port: 4400, restartRequired: true });

    const restart = send("POST", `${url}/restart`);
    await answer("connector.restart", { ok: true, result: null });
    expect((await restart).statusCode).toBe(204);

    const failing = send("POST", `${url}/restart`);
    await answer("connector.restart", { ok: false, code: "EIO" });
    expect((await failing).statusCode).toBe(502);
    await s.cancel();
  });

  it("answers a missing sync folder's held deletes from the hub, live only", async () => {
    const { app, db, send, open, token, deviceId, viewer } = await live();
    const url = `/api/hub/devices/${deviceId}/sync/held`;
    const rootId = crypto.randomUUID();
    const offline = await send("POST", url, { rootId, action: "restore" });
    expect(offline.json().error.code).toBe("device_offline");
    expect((await send("POST", url, { rootId, action: "drop" })).statusCode).toBe(400);
    expect(db.select().from(schema.hubEvents).all()).toEqual([]); // never queued

    const s = await open();
    await s.until(": open");
    const done = send("POST", url, { rootId, action: "confirm" });
    const text = (await s.until("event: sync.held")) ?? "";
    const event = JSON.parse(text.split("event: sync.held\ndata: ")[1]?.split("\n")[0] ?? "{}");
    expect(event).toMatchObject({ type: "sync.held", rootId, action: "confirm" });
    await app.inject({
      method: "POST",
      url: `/api/hub/device/replies/${event.requestId}`,
      payload: { ok: true, result: null },
      headers: { authorization: `Bearer ${token}` },
    });
    expect((await done).statusCode).toBe(204);

    // Its own user answers it too, with the machine's projects switch; nobody else sees the machine.
    const other = db
      .insert(schema.users)
      .values({
        email: "o@x.io",
        displayName: "o",
        roleId: BUILT_IN_ROLE_IDS.editor,
        passwordHash: hash,
      })
      .returning()
      .get();
    const as = async (email: string) => {
      const login = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { email, password: PW },
      });
      return String(login.headers["set-cookie"]).split(";")[0] ?? "";
    };
    const post = async (email: string) =>
      app.inject({
        method: "POST",
        url,
        payload: { rootId, action: "restore" },
        headers: { cookie: await as(email) },
      });
    expect((await post(other.email)).statusCode).toBe(404);
    expect((await post(viewer.email)).statusCode).toBe(403); // a viewer has no projects write
    await s.cancel();
  });

  it("records how the connector is installed, and leaves out a kind it doesn't know", async () => {
    const { send, open, deviceId } = await live();
    const s = await open({ "x-connector-version": VERSION, "x-connector-install": "docker" });
    await s.until(": open");
    expect((await send("GET", "/api/hub/devices")).json()[0]).toMatchObject({
      id: deviceId,
      install: "docker",
      connectorVersion: VERSION,
    });
    await s.cancel();
    const t = await open({ "x-connector-version": VERSION, "x-connector-install": "snap" });
    await t.until(": open");
    expect((await send("GET", "/api/hub/devices")).json()[0]).toMatchObject({
      install: "docker",
      connectorVersion: VERSION,
    });
    await t.cancel();
  });

  it("records the hub address a connector used, and tells a token's device (6.3.0 Step 7b)", async () => {
    const { send, open, deviceId, bearer, token } = await live();
    expect((await send("GET", "/api/hub/devices")).json()[0].hubUrl).toBeNull();
    const s = await open({ "x-connector-hub": "http://nas.lan:4300/" });
    await s.until(": open");
    // No network settings here: nothing to move to.
    expect(s.res.headers.get("x-hub-address")).toBeNull();
    expect((await send("GET", "/api/hub/devices")).json()[0].hubUrl).toBe("http://nas.lan:4300");
    await s.cancel();
    // Not an address: left out, the last one kept.
    const t = await open({ "x-connector-hub": "javascript:alert(1)" });
    await t.until(": open");
    expect((await send("GET", "/api/hub/devices")).json()[0].hubUrl).toBe("http://nas.lan:4300");
    await t.cancel();

    const me = await bearer(token, "/api/hub/device/me");
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({ id: deviceId });
    expect((await bearer("not-a-token", "/api/hub/device/me")).statusCode).toBe(401);
    expect((await send("GET", "/api/hub/device/me")).statusCode).toBe(403); // a user, not a device
    await send("PATCH", "/api/preferences", { hubEnabled: false });
    expect((await bearer(token, "/api/hub/device/me")).statusCode).toBe(404);
  });

  it("announces a new Public address or port to every connector, live and on connect", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "hub-net-"));
    onTestFinished(() => rmSync(dataDir, { recursive: true, force: true }));
    const { send, open } = await live({
      // Runs on 4300 as far as Settings knows; the test listens elsewhere.
      serverConfig: loadConfig({ APP_DATA_DIR: dataDir }, []),
    });
    const used = "http://192.168.1.10:4300";
    const s = await open({ "x-connector-hub": used });
    await s.until(": open");
    expect(s.res.headers.get("x-hub-address")).toBeNull();

    // A port for the next restart, no Public address: its own address with that port.
    await send("PATCH", "/api/server-config", { port: 4400 });
    expect(await s.until('"url":"http://192.168.1.10:4400"')).toContain('"type":"hub.address"');
    await send("PATCH", "/api/server-config", { publicUrl: "https://maker.example.com" });
    expect(await s.until('"url":"https://maker.example.com"')).toBeTruthy();
    await s.cancel();
    const t = await open({ "x-connector-hub": used });
    expect(t.res.headers.get("x-hub-address")).toBe("https://maker.example.com");
    await t.cancel();
    // Opened there already: nothing to say.
    const u = await open({ "x-connector-hub": "https://maker.example.com" });
    expect(u.res.headers.get("x-hub-address")).toBeNull();
    await u.cancel();
  });

  it("pulls a listed file from its device and keeps it only when its hash matches", async () => {
    const { db, app, send, open, token, deviceId } = await live();
    const root = db
      .insert(schema.roots)
      .values({ name: "WS", location: deviceId, path: "C:/models", position: 0 })
      .returning()
      .get();
    const dev = (method: "PUT", url: string, payload: object | Buffer, headers = {}) =>
      app.inject({
        method,
        url: `/api/hub/device${url}`,
        payload,
        headers: { authorization: `Bearer ${token}`, ...headers },
      });
    const s = await open();
    await s.until(": open");
    const file = { path: "box.stl", kind: "model", size: 5, mtime: 1_700_000_000_123 };
    await dev("PUT", `/roots/${root.id}/folders`, {
      rel: "001_Box",
      digest: "a",
      scan: {
        files: [file],
        models: [],
        mainFile: "box.stl",
        sourceUrl: null,
        hasModel: true,
        unreadable: 0,
      },
      texts: {},
      cover: null,
      previews: [],
      gallery: [],
      galleryLeftOut: [],
    });
    const [{ id }] = (await send("GET", "/api/projects")).json().items;
    const get = () => send("GET", `/api/projects/${id}/file?path=box.stl`);
    const uploads = (text: string) =>
      [...text.matchAll(/"type":"fs\.upload","requestId":"([^"]+)"/g)].map((m) => m[1] ?? "");
    let seen = 0;
    /** The next `fs.upload` request the device gets. */
    const asked = async () =>
      uploads((await s.until((t) => uploads(t).length > seen)) ?? "")[seen++] ?? "";
    const sha = (data: string) => createHash("sha256").update(data).digest("hex");
    const upload = (requestId: string, data: string, hash = sha(data)) =>
      dev("PUT", `/files/${requestId}`, Buffer.from(data), {
        "content-type": "application/octet-stream",
        "x-file-sha256": hash,
        "x-file-mtime": String(file.mtime),
      });

    // Damaged on the way: refused, and the download fails.
    let pending = get();
    let requestId = await asked();
    expect((await upload(requestId, "hello", sha("other"))).statusCode).toBe(502);
    expect((await pending).json().error.code).toBe("device_bad_file");
    // Nothing waits for it any more.
    expect((await upload(requestId, "hello")).statusCode).toBe(404);

    pending = get();
    requestId = await asked();
    expect((await upload(requestId, "hello")).statusCode).toBe(204);
    const res = await pending;
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe("hello");
    // Cached: no second pull.
    expect((await get()).body).toBe("hello");
    expect(seen).toBe(2);
    await s.cancel();
  });

  it("downloads from another user's device root: a file, a zip; refused offline", async () => {
    // The device is the viewer's; the admin downloads.
    const { db, app, send, open, token, deviceId } = await live();
    const root = db
      .insert(schema.roots)
      .values({ name: "WS", location: deviceId, path: "C:/models", position: 0 })
      .returning()
      .get();
    const dev = (url: string, payload: object | Buffer, headers = {}) =>
      app.inject({
        method: "PUT",
        url: `/api/hub/device${url}`,
        payload,
        headers: { authorization: `Bearer ${token}`, ...headers },
      });
    const s = await open();
    await s.until(": open");
    const data: Record<string, string> = { "box.stl": "box", "parts/a.stl": "a" };
    const files = Object.entries(data).map(([path, d]) => ({
      path,
      kind: "model",
      size: d.length,
      mtime: 1_700_000_000_000,
    }));
    const scan = { files, models: [], mainFile: null, sourceUrl: null, hasModel: true };
    await dev(`/roots/${root.id}/folders`, {
      rel: "001_Box",
      digest: "a",
      scan: { ...scan, unreadable: 0 },
      texts: {},
      cover: null,
      previews: [],
      gallery: [],
      galleryLeftOut: [],
    });
    const [{ id }] = (await send("GET", "/api/projects")).json().items;
    const download = (path: string) =>
      send("GET", `/api/projects/${id}/files/download?${new URLSearchParams({ path })}`);
    // Answers each `fs.upload` the device gets with the file it asks for.
    let seen = 0;
    const serve = async (count: number) => {
      for (let i = 0; i < count; i++) {
        const asks = (t: string) => [
          ...t.matchAll(
            /"type":"fs\.upload","requestId":"([^"]+)","rootId":"[^"]+","rel":"([^"]+)"/g,
          ),
        ];
        const m = asks((await s.until((t) => asks(t).length > seen)) ?? "")[seen++];
        const body = data[(m?.[2] ?? "").slice("001_Box/".length)] ?? "";
        await dev(`/files/${m?.[1]}`, Buffer.from(body), {
          "content-type": "application/octet-stream",
          "x-file-sha256": createHash("sha256").update(body).digest("hex"),
        });
      }
    };

    let pending = download("box.stl");
    await serve(1);
    const file = await pending;
    expect(file.statusCode).toBe(200);
    expect(file.body).toBe("box");
    expect(file.headers.etag).toBe(`"${createHash("sha256").update("box").digest("hex")}"`);

    // box.stl is cached: only parts/a.stl is pulled.
    pending = download("");
    await serve(1);
    const zip = await pending;
    expect(zip.headers["content-disposition"]).toBe("attachment; filename*=UTF-8''001_Box.zip");
    expect(await unzip(zip.rawPayload)).toEqual(data);
    pending = download("parts");
    expect(await unzip((await pending).rawPayload)).toEqual({ "a.stl": "a" });
    expect((await download("nothing")).statusCode).toBe(404);

    await s.cancel();
    await expect.poll(async () => (await download("box.stl")).statusCode).toBe(200);
    // Uncached and offline: a normal error, before anything is sent.
    db.update(schema.deviceRootFolders)
      .set({
        scan: {
          rel: "001_Box",
          digest: "b",
          scan: { ...scan, files: [{ ...files[0], size: 9 }], unreadable: 0 },
          texts: {},
          galleryLeftOut: [],
        },
      })
      .run();
    db.update(schema.projects)
      .set({
        meta: { files: [{ ...files[0], size: 9 }], models: [], multicolor: false, materials: [] },
      })
      .run();
    await expect.poll(async () => (await download("")).json().error?.code).toBe("device_offline");
  });
});
