import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buffer } from "node:stream/consumers";
import { bambuStudioAdapter, bambuStudioWorkerAdapter } from "@3d-maker-suite/adapter-bambu";
import { fixture, mockAdapter } from "@3d-maker-suite/adapter-mock";
import { BUILT_IN_ROLE_IDS, type IntegrationAdapter } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, expect, it } from "vitest";
import yazl from "yazl";
import { buildApp } from "./app.ts";
import { hashPassword } from "./lib/password.ts";

const fixtures = join(import.meta.dirname, "../../../packages/3mf/fixtures");

const PW = "password123";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PW);
});
let close: (() => Promise<unknown>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

const TAG = "v02.08.02.61";
const DMG = "Bambu_Studio_mac-v02.08.02.61-20250901.dmg";
const releases = async () => [
  {
    tag: TAG,
    prerelease: false,
    url: "https://github.com/bambulab/BambuStudio/releases/tag/v02.08.02.61",
    assets: [
      {
        name: "Bambu_Studio_win-v02.08.02.61-20250901.zip",
        size: 9,
        digest: "sha256:a",
        url: "https://dl/win.zip",
      },
      { name: DMG, size: 10, digest: "sha256:b", url: "https://dl/mac.dmg" },
    ],
  },
];

// A listening hub with one paired device whose stream is open, reporting a Mac.
async function live(adapters: IntegrationAdapter[] = []) {
  const db = openDb(":memory:");
  const dataDir = mkdtempSync(join(tmpdir(), "worker-data-"));
  const app = await buildApp(db, { stream: { write: () => true } }, dataDir, {
    adapters: [bambuStudioWorkerAdapter(), ...adapters],
    slicerInstaller: { releases },
  });
  close = async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  };
  const admin = db
    .insert(schema.users)
    .values({
      email: "a@x.io",
      displayName: "admin",
      roleId: BUILT_IN_ROLE_IDS.admin,
      passwordHash: hash,
    })
    .returning()
    .get();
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
  await send("PATCH", "/api/preferences", { hubEnabled: true });
  const pair = async () => {
    const { code } = (await send("POST", "/api/hub/pairing-codes", { userId: admin.id })).json();
    return (
      await app.inject({ method: "POST", url: "/api/hub/pair", payload: { code, name: "Mac" } })
    ).json() as { token: string; deviceId: string };
  };
  const { token, deviceId } = await pair();
  const dev = (method: "GET" | "PUT" | "POST", url: string, payload?: object, as = token) =>
    app.inject({
      method,
      url: `/api/hub/device${url}`,
      payload,
      headers: { authorization: `Bearer ${as}` },
    });
  const base = await app.listen({ port: 0, host: "127.0.0.1" });
  const dec = new TextDecoder();
  let reader: ReadableStreamDefaultReader<Uint8Array>;
  let text = "";
  /** Opens the device's stream (again). */
  const connect = async (as = token) => {
    const res = await fetch(`${base}/api/hub/events`, {
      headers: {
        authorization: `Bearer ${as}`,
        "x-connector-system": JSON.stringify({ platform: "darwin", arch: "arm64" }),
      },
    });
    reader = (res.body as ReadableStream<Uint8Array>).getReader();
    text = "";
    return res.headers;
  };
  await connect();
  /** The next request of `type` on the stream: its requestId and data. */
  const next = async (type: string) => {
    for (;;) {
      const at = text.indexOf(`event: ${type}\n`);
      if (at >= 0) {
        const line = text.slice(at).split("\n")[1] ?? "";
        text = text.slice(at + type.length + 8);
        return JSON.parse(line.replace(/^data: /, ""));
      }
      const { done, value } = await reader.read();
      if (done) throw new Error("stream ended");
      text += dec.decode(value, { stream: true });
    }
  };
  const answer = (requestId: string, body: object) => dev("POST", `/replies/${requestId}`, body);
  /** Until the hub sees the device offline. */
  const cancel = async () => {
    await reader.cancel();
    for (let i = 0; i < 100; i++) {
      if (!(await send("GET", "/api/hub/devices")).json()[0].online) return;
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  return { app, db, send, dev, next, answer, deviceId, token, pair, cancel, connect };
}

it("a device slices for the hub while a worker names it; the device PATCH can't set it", async () => {
  const { db, send, next, answer, deviceId, pair } = await live();
  const flag = async (id = deviceId) =>
    (await send("GET", "/api/hub/devices")).json().find((d: { id: string }) => d.id === id)
      .sliceWorker;
  const add = async (id = deviceId) =>
    (
      await send("POST", "/api/integrations", {
        adapterId: "bambu-studio-worker",
        config: { deviceId: id, source: "installed" },
      })
    ).json();

  expect(
    (await send("PATCH", `/api/hub/devices/${deviceId}`, { sliceWorker: true })).statusCode,
  ).toBe(400);

  const a = await add();
  expect((await next("device.worker")).on).toBe(true);
  expect((await add()).error.code).toBe("slicer_exists");
  // An older database could have two on one device.
  const b = db
    .insert(schema.integrations)
    .values({ adapterId: "bambu-studio-worker", config: { deviceId, source: "installed" } })
    .returning()
    .get();
  const removed = send("DELETE", `/api/integrations/${a.id}`);
  await answer((await next("slicer.remove")).requestId, { ok: true, result: null });
  await removed;
  expect(await flag()).toBe(true);

  // Moved to another device: the flag follows.
  const other = await pair();
  await send("PATCH", `/api/integrations/${b.id}`, {
    config: { deviceId: other.deviceId, source: "installed" },
  });
  expect((await next("device.worker")).on).toBe(false);
  expect(await flag(other.deviceId)).toBe(true);
  await send("DELETE", `/api/integrations/${b.id}`);
  expect(await flag(other.deviceId)).toBe(false);

  // A flag set by hand before this step is put right at boot.
  db.update(schema.devices).set({ sliceWorker: true }).run();
  const { createWorkerSlicers } = await import("./integrations/workerSlicer.ts");
  const hub = { publish: () => {}, online: () => false } as never;
  createWorkerSlicers(db, [bambuStudioWorkerAdapter()], hub, {} as never).syncWorkers();
  expect(await flag()).toBe(false);
});

it("a device made a worker installs the hub's managed slicer for its system and reports it", async () => {
  const { send, dev, next, answer, deviceId, pair } = await live();
  const worker = (
    await send("POST", "/api/integrations", {
      adapterId: "bambu-studio-worker",
      config: { deviceId, source: "managed" },
    })
  ).json();
  expect(worker).toMatchObject({ kind: "worker", status: "unavailable" });
  // Adding the worker made the device one.
  expect((await next("device.worker")).on).toBe(true);
  expect((await send("GET", "/api/hub/devices")).json()[0].sliceWorker).toBe(true);

  // The device's build: the dmg, not the hub's own.
  const rel = await send("GET", `/api/integrations/${worker.id}/slicer/releases`);
  expect(rel.json()).toEqual([expect.objectContaining({ tag: TAG, size: 10 })]);

  const started = send("POST", `/api/integrations/${worker.id}/slicer/install`, { tag: TAG });
  const ask = await next("slicer.install");
  expect(ask).toMatchObject({
    integrationId: worker.id,
    target: {
      version: "02.08.02.61",
      exe: "BambuStudio.app/Contents/MacOS/BambuStudio",
      asset: { name: DMG, digest: "sha256:b", url: "https://dl/mac.dmg" },
    },
  });
  await answer(ask.requestId, { ok: true, result: null });
  expect((await started).json()).toMatchObject({ state: "running", phase: "download", total: 10 });

  const status = (state: string, extra = {}) => ({
    state,
    phase: state === "running" ? "download" : null,
    tag: null,
    received: 5,
    total: 10,
    error: null,
    detail: null,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    ...extra,
  });
  await dev("PUT", "/slicers/install", { integrationId: worker.id, status: status("running") });
  expect((await send("GET", `/api/integrations/${worker.id}/slicer/install`)).json()).toMatchObject(
    {
      state: "running",
      received: 5,
      tag: TAG,
    },
  );
  // Another device can't report this one's install.
  const other = await pair();
  expect(
    (
      await dev(
        "PUT",
        "/slicers/install",
        { integrationId: worker.id, status: status("done") },
        other.token,
      )
    ).statusCode,
  ).toBe(403);

  const exe = "/Users/me/Library/Application Support/x/slicers/BambuStudio";
  await dev("PUT", "/slicers/install", {
    integrationId: worker.id,
    status: status("done"),
    result: { path: exe, version: "02.08.02.61" },
  });
  expect((await send("GET", `/api/integrations/${worker.id}`)).json()).toMatchObject({
    slicerPath: exe,
    slicerVersion: "02.08.02.61",
  });
  expect((await dev("GET", "/slicers/managed")).json()).toEqual([worker.id]);

  // Remove: the device deletes it, the row forgets it.
  const removed = send("DELETE", `/api/integrations/${worker.id}/slicer`);
  const rm = await next("slicer.remove");
  expect(rm.integrationId).toBe(worker.id);
  await answer(rm.requestId, { ok: true, result: null });
  expect((await removed).statusCode).toBe(204);
  expect((await send("GET", `/api/integrations/${worker.id}`)).json().slicerPath).toBeNull();
});

it("slices on the hub's slicer, whatever install of its type a plate picks; offline, it waits", async () => {
  const mock = fixture();
  const { app, db, send, next, answer, deviceId, token, cancel, connect, pair } = await live([
    mockAdapter(mock),
  ]);
  const dir = mkdtempSync(join(tmpdir(), "worker-slice-"));
  try {
    mkdirSync(join(dir, "Benchy"));
    const file = join(dir, "Benchy", "benchy.3mf");
    cpSync(join(fixtures, "single_color.3mf"), file);
    await send("POST", "/api/roots", { path: dir });
    const projectId = (
      await send("POST", "/api/projects", { name: "Benchy", folderPath: join(dir, "Benchy") })
    ).json().id;

    // A worker with the hub's presets (a zip import) and the device's installed slicer.
    const worker = (
      await send("POST", "/api/integrations", {
        adapterId: "bambu-studio-worker",
        config: { deviceId, source: "installed" },
      })
    ).json();
    expect((await next("device.worker")).on).toBe(true);
    // Use as slicer: the machine offers it, so it is the hub's slicer (ADR-0022).
    await send("PATCH", `/api/hub/devices/${deviceId}/slicers/bambu-studio`, { slicer: true });
    db.update(schema.integrations)
      .set({ slicerConfigDir: dir })
      .where(eq(schema.integrations.id, worker.id))
      .run();
    const checked = send("POST", `/api/integrations/${worker.id}/slicer/check`, {
      slicer: "bambu-studio",
    });
    const check = await next("slicer.check");
    const app_ = "/Applications/BambuStudio.app";
    await answer(check.requestId, { ok: true, result: { path: app_, version: "02.08.02.61" } });
    await checked;
    expect((await send("GET", `/api/integrations/${worker.id}`)).json()).toMatchObject({
      deviceName: "Mac",
      capabilities: expect.arrayContaining(["slice"]),
    });

    // The plate picks another machine's Bambu Studio: a pick names a slicer type, and only the
    // hub's slicer slices it. A server slicer of another type (the mock) doesn't take it.
    const other = await pair();
    const otherWorker = (
      await send("POST", "/api/integrations", {
        adapterId: "bambu-studio-worker",
        config: { deviceId: other.deviceId, source: "installed" },
      })
    ).json();
    db.update(schema.integrations)
      .set({ slicerPath: "/x", slicerConfigDir: dir })
      .where(eq(schema.integrations.id, otherWorker.id))
      .run();
    const local = (
      await send("POST", "/api/integrations", { adapterId: "mock", secrets: { token: "t" } })
    ).json();
    await send("PATCH", `/api/integrations/${local.id}`, { slicerPath: process.execPath });
    expect(
      (await send("GET", `/api/integrations/${otherWorker.id}`)).json().capabilities,
    ).not.toContain("slice");
    const plate = {
      file: "benchy.3mf",
      plate: 1,
      processPresetId: null,
      filaments: [null],
      slicerIntegrationId: otherWorker.id,
    };
    await send("PUT", `/api/projects/${projectId}/slicing`, { plates: [plate] });
    const slicing = async () => (await send("GET", `/api/projects/${projectId}/slicing`)).json();
    const until = async (ok: (s: { plates: { job: string | null }[] }) => boolean) => {
      for (let i = 0; i < (process.env.TEST_TIMEOUT ? Infinity : 200); i++) {
        const s = await slicing();
        if (ok(s)) return s;
        await new Promise((r) => setTimeout(r, 20));
      }
      throw new Error("timed out");
    };

    // Offline: the plate waits for it; no other install takes the job.
    await cancel();
    await send("POST", `/api/projects/${projectId}/slicing/run`);
    expect(await until((s) => s.plates[0]?.job === "waiting")).toMatchObject({ canSlice: true });
    expect((await slicing()).plates[0]).toMatchObject({ job: "waiting", result: null });

    // Back online: it slices on the worker. The device pulls the 3MF and sends back what its
    // run wrote; the hub reads the result from it, as from its own slices.
    // Told on every connect too: an older connector skipped the `device.worker` event.
    expect((await connect()).get("x-slice-worker")).toBe("1");
    await send("POST", `/api/projects/${projectId}/slicing/run`);
    const job = await next("slice");
    expect(job).toMatchObject({
      program: app_,
      files: {},
      sha256: createHash("sha256").update(readFileSync(file)).digest("hex"),
    });
    expect(job.args).toContain("{dir}");
    const device = (method: "GET" | "PUT", url: string, payload?: Buffer) =>
      app.inject({
        method,
        url: `/api/hub/device/slices/${job.requestId}${url}`,
        payload,
        headers: {
          authorization: `Bearer ${token}`,
          ...(payload && { "content-type": "application/octet-stream" }),
        },
      });
    expect((await device("GET", "/file")).rawPayload.equals(readFileSync(file))).toBe(true);
    expect((await device("PUT", "/files/.config", Buffer.from("x"))).statusCode).toBe(400);
    const out = new yazl.ZipFile();
    out.addBuffer(Buffer.from("<model/>"), "3D/3dmodel.model");
    out.addBuffer(
      Buffer.from(`<config><plate><metadata key="index" value="1"/>
        <metadata key="prediction" value="1234"/><metadata key="weight" value="5.5"/>
        <filament id="1" type="PLA" used_g="5.5"/></plate></config>`),
      "Metadata/slice_info.config",
    );
    out.end();
    expect((await device("PUT", "/files/out.3mf", await buffer(out.outputStream))).statusCode).toBe(
      204,
    );
    await device("PUT", "/files/result.json", Buffer.from('{"return_code":0}'));
    await answer(job.requestId, { ok: true, result: { code: 0 } });
    const done = await until((s) => !s.plates[0]?.job);
    expect(done.plates[0]).toMatchObject({
      result: { printTimeSeconds: 1234, weightGrams: 5.5 },
      error: null,
      needsSlicing: false,
    });
    // Over: its files can't be asked for any more.
    expect((await device("GET", "/file")).statusCode).toBe(404);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("a new computer in a worker's place installs its managed slicer again and finds its installed one", async () => {
  const { app, db, send, dev, next, deviceId, connect } = await live([bambuStudioAdapter()]);
  const worker = (source: "managed" | "installed", slicerPath: string) =>
    db
      .insert(schema.integrations)
      .values({
        adapterId: "bambu-studio-worker",
        config: { deviceId, source },
        slicerPath,
        slicerVersion: "02.08.02.61",
      })
      .returning()
      .get().id;
  const managed = worker("managed", "/Users/old/slicers/BambuStudio");
  const installed = worker("installed", "/Applications/BambuStudio.app");
  db.update(schema.devices).set({ sliceWorker: true }).run();
  const row = (id: string) =>
    db.select().from(schema.integrations).where(eq(schema.integrations.id, id)).get();

  const { code } = (
    await send("POST", `/api/hub/devices/${deviceId}/replace-code`, { kind: "desktop" })
  ).json();
  const paired = await app.inject({
    method: "POST",
    url: "/api/hub/pair",
    payload: { code, name: "New Mac" },
  });
  const fresh = paired.json().token as string;
  // The managed one isn't on the new computer; its version stays, to install again.
  expect(row(managed)).toMatchObject({ slicerPath: null, slicerVersion: "02.08.02.61" });
  await connect(fresh);

  // Its first slicer report sets them up again.
  const found = {
    id: "bambu-studio",
    version: "02.08.02.61",
    path: "/Applications/BambuStudio.app",
  };
  expect((await dev("PUT", "/slicers", [found], fresh)).statusCode).toBe(204);
  const install = await next("slicer.install");
  expect(install).toMatchObject({ integrationId: managed, target: { version: "02.08.02.61" } });
  // As the new computer: the old token is refused.
  await dev("POST", `/replies/${install.requestId}`, { ok: true, result: null }, fresh);
  const check = await next("slicer.check");
  expect(check.slicer).toBe("bambu-studio");
  const result = { path: found.path, version: found.version };
  await dev("POST", `/replies/${check.requestId}`, { ok: true, result }, fresh);
  const settled = async (test: () => boolean) => {
    for (let i = 0; i < 100 && !test(); i++) await new Promise((r) => setTimeout(r, 20));
    expect(test()).toBe(true);
  };
  await settled(() => row(installed)?.slicerPath === found.path);
  expect(db.select().from(schema.devices).get()?.pendingSetup).toBe(false);

  // Taken over again by a computer without that slicer: reported missing (no path).
  db.update(schema.devices).set({ pendingSetup: true }).run();
  expect((await dev("PUT", "/slicers", [], fresh)).statusCode).toBe(204);
  await settled(() => row(installed)?.slicerPath === null);
});

it("an installed slicer becomes the worker's once it runs there; offline, nothing is sent", async () => {
  const { send, next, answer, deviceId, dev, cancel } = await live();
  const worker = (
    await send("POST", "/api/integrations", {
      adapterId: "bambu-studio-worker",
      config: { deviceId, source: "installed" },
    })
  ).json();
  expect((await send("POST", `/api/integrations/${worker.id}/slicer/check`, {})).statusCode).toBe(
    400,
  );

  const checked = send("POST", `/api/integrations/${worker.id}/slicer/check`, {
    slicer: "bambu-studio",
  });
  const ask = await next("slicer.check");
  expect(ask.slicer).toBe("bambu-studio");
  const found = { path: "/Applications/BambuStudio.app", version: "02.08.02.61" };
  await answer(ask.requestId, { ok: true, result: found });
  expect((await checked).json()).toEqual(found);
  expect((await send("GET", `/api/integrations/${worker.id}`)).json()).toMatchObject({
    slicerPath: found.path,
    slicerVersion: found.version,
  });
  // Installed, not managed: nothing of it to keep in the device's data folder.
  expect((await dev("GET", "/slicers/managed")).json()).toEqual([]);

  // A typed path that doesn't start there.
  const typed = send("POST", `/api/integrations/${worker.id}/slicer/check`, {
    path: "/opt/x.AppImage",
  });
  const ask2 = await next("slicer.check");
  await answer(ask2.requestId, { ok: false, code: "smoke_failed" });
  expect((await typed).json()).toMatchObject({ error: { code: "smoke_failed" } });
  // A connector older than the request.
  const old = send("POST", `/api/integrations/${worker.id}/slicer/check`, { path: "/opt/x" });
  await answer((await next("slicer.check")).requestId, { ok: false, code: "ENOTSUP" });
  expect((await old).json()).toMatchObject({ error: { code: "device_outdated" } });

  // Another device for it: its slicer is picked again.
  await send("PATCH", `/api/integrations/${worker.id}`, {
    config: { deviceId, source: "managed" },
  });
  expect((await send("GET", `/api/integrations/${worker.id}`)).json().slicerPath).toBeNull();

  await cancel();
  let res = await send("POST", `/api/integrations/${worker.id}/slicer/check`, {
    slicer: "bambu-studio",
  });
  for (let i = 0; i < 50 && res.statusCode !== 409; i++) {
    await new Promise((r) => setTimeout(r, 20));
    res = await send("POST", `/api/integrations/${worker.id}/slicer/check`, {
      slicer: "bambu-studio",
    });
  }
  expect(res.json()).toMatchObject({ error: { code: "device_offline" } });
});

it("Remove integration takes a slicer card's machine installs and turns the device's worker off", async () => {
  const { send, next, answer, deviceId } = await live();
  const worker = (
    await send("POST", "/api/integrations", {
      adapterId: "bambu-studio-worker",
      config: { deviceId, source: "managed" },
    })
  ).json();
  expect((await next("device.worker")).on).toBe(true);

  const removed = send("DELETE", "/api/integrations?library=bambu-studio");
  // The online device is asked to delete its managed slicer first.
  await answer((await next("slicer.remove")).requestId, { ok: true, result: null });
  const res = await removed;
  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({ removed: [worker.id] });
  expect((await send("GET", "/api/integrations")).json()).toEqual([]);
  // Its last install is gone: the device stops being a worker.
  expect((await next("device.worker")).on).toBe(false);
});
