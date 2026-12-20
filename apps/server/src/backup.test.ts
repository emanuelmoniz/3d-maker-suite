import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { buffer } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { BUILT_IN_ROLE_IDS } from "@3d-maker-suite/core";
import { newerDatabase, openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import yazl from "yazl";
import { buildApp } from "./app.ts";
import {
  applyPendingRestore,
  createBackup,
  DIRS,
  discardStaged,
  FILES,
  NOT_BACKED_UP,
  previousData,
  prunePrevious,
  stageRestore,
  stageUndoRestore,
} from "./backup/backup.ts";
import { slicerConfigDir } from "./integrations/capabilities.ts";
import { repointWorkers } from "./integrations/managedSlicer.ts";
import { adapters } from "./integrations/registry.ts";
import { modelIdFor } from "./lib/catalog.ts";
import { emailFilePath, recordEmail } from "./lib/emailLog.ts";
import { hashPassword } from "./lib/password.ts";
import { savedPublicUrl, savePublicUrl } from "./lib/publicUrl.ts";
import { VERSION } from "./lib/version.ts";

let dir: string;
const opened: ReturnType<typeof openDb>[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "backup-"));
});
afterEach(() => {
  for (const d of opened.splice(0)) if (d.$client.open) d.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

const mk = async (name: string, opts: Parameters<typeof buildApp>[3] = {}) => {
  const dataDir = join(dir, name);
  mkdirSync(dataDir);
  const db = openDb(join(dataDir, "app.sqlite"));
  opened.push(db);
  return { dataDir, db, app: await buildApp(db, false, dataDir, opts) };
};

describe("backup", () => {
  it("backup → fresh install → upload → restore gives the same data", async () => {
    const a = await mk("a");
    const printer = (
      await a.app.inject({
        method: "POST",
        url: "/api/printers",
        payload: { name: "P1", modelId: modelIdFor(a.db, "Bambu Lab", "P1S") },
      })
    ).json();
    mkdirSync(join(a.dataDir, "photos"));
    writeFileSync(join(a.dataDir, "photos", "x.png"), "img");
    writeFileSync(join(a.dataDir, "secret.key"), "k".repeat(32));
    // A sent email comes back with its file (6.6.0 Step 27).
    recordEmail(a.db, a.dataDir, {
      type: "test",
      to: ["me@x.test"],
      cc: [],
      bcc: [],
      subject: "Kept",
      text: "Hi",
      from: { name: "", address: "app@x.test" },
      attachments: [{ filename: "a.txt", contentType: "text/plain", content: Buffer.from("abc") }],
    });

    const plain = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    expect(plain.versions).toBe(false);
    mkdirSync(join(a.dataDir, "versions", "r", "f"), { recursive: true });
    writeFileSync(join(a.dataDir, "versions", "r", "f", "1"), "old");
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    expect(made.versions).toBe(true);
    expect(made.name).toMatch(/^backup-\d{14}\.zip$/);
    const zip = (await a.app.inject(`/api/backups/${made.name}`)).rawPayload;
    expect(zip.subarray(0, 2).toString()).toBe("PK");
    await a.app.close();

    // Fresh install: upload the file, confirm, "restart".
    const b = await mk("b");
    const bad = await b.app.inject({
      method: "POST",
      url: "/api/backups/upload",
      headers: { "content-type": "application/zip" },
      payload: Buffer.from("not a zip"),
    });
    expect(bad.statusCode).toBe(400);

    const up = await b.app.inject({
      method: "POST",
      url: "/api/backups/upload",
      headers: { "content-type": "application/zip" },
      payload: zip,
    });
    expect(up.statusCode).toBe(201);
    const url = `/api/backups/${up.json().name}/restore`;
    expect((await b.app.inject({ method: "POST", url, payload: {} })).statusCode).toBe(400);
    expect(
      (await b.app.inject({ method: "POST", url, payload: { confirm: true } })).json(),
    ).toEqual({ restartRequired: true });
    await b.app.close();
    b.db.$client.close();

    expect(applyPendingRestore(b.dataDir)).toBeTruthy();
    const restored = openDb(join(b.dataDir, "app.sqlite"));
    opened.push(restored);
    const app = await buildApp(restored, false, b.dataDir);
    expect((await app.inject("/api/printers")).json().items).toMatchObject([{ id: printer.id }]);
    expect(readFileSync(join(b.dataDir, "photos", "x.png"), "utf8")).toBe("img");
    expect(existsSync(join(b.dataDir, "restore-pending"))).toBe(false);
    expect(restored.select().from(schema.emails).all()).toMatchObject([{ subject: "Kept" }]);
    const [kept] = restored.select().from(schema.emailAttachments).all();
    expect(readFileSync(emailFilePath(b.dataDir, kept?.sha256 ?? ""), "utf8")).toBe("abc");
    await app.close();
  });

  it("carries the public address, catalog images and zip user presets; host, port and slicers stay (6.3.0 Step 8b)", async () => {
    const a = await mk("a");
    savePublicUrl(a.db, a.dataDir, "https://maker.example.com");
    for (const d of ["models", "brands", "filament-brands"]) {
      mkdirSync(join(a.dataDir, d));
      writeFileSync(join(a.dataDir, d, "x.png"), d);
    }
    // Hub off: a real folder of user presets. Hub on: a junction to the library, not backed up.
    const user = join(a.dataDir, "slicers", "s1", "config", "user");
    mkdirSync(join(user, "filament"), { recursive: true });
    writeFileSync(join(user, "filament", "mine.json"), "{}");
    mkdirSync(join(a.dataDir, "presets", "lib"), { recursive: true });
    writeFileSync(join(a.dataDir, "presets", "lib", "shared.json"), "{}");
    mkdirSync(join(a.dataDir, "slicers", "s2", "config"), { recursive: true });
    symlinkSync(
      join(a.dataDir, "presets", "lib"),
      join(a.dataDir, "slicers", "s2", "config", "user"),
      "junction",
    );
    mkdirSync(join(a.dataDir, "slicers", "s1", "2.0.0"));
    writeFileSync(join(a.dataDir, "slicers", "s1", "2.0.0", "slicer.exe"), "big");
    writeFileSync(join(a.dataDir, "config.json"), JSON.stringify({ host: "0.0.0.0", port: 4400 }));
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    const file = join(a.dataDir, "backups", made.name);
    await a.app.close();

    const b = await mk("b");
    writeFileSync(
      join(b.dataDir, "config.json"),
      JSON.stringify({ host: "127.0.0.1", port: 4300 }),
    );
    const old = join(b.dataDir, "slicers", "s1", "config", "user");
    mkdirSync(old, { recursive: true });
    writeFileSync(join(old, "before.json"), "{}");
    await stageRestore(b.dataDir, file);
    await b.app.close();
    b.db.$client.close();
    expect(applyPendingRestore(b.dataDir)).toBeTruthy();

    const restored = openDb(join(b.dataDir, "app.sqlite"));
    opened.push(restored);
    expect(savedPublicUrl(restored)).toBe("https://maker.example.com");
    for (const d of ["models", "brands", "filament-brands"])
      expect(readFileSync(join(b.dataDir, d, "x.png"), "utf8")).toBe(d);
    expect(existsSync(join(old, "filament", "mine.json"))).toBe(true);
    expect(existsSync(join(old, "before.json"))).toBe(false);
    expect(
      existsSync(join(b.dataDir, "pre-restore", "slicers", "s1", "config", "user", "before.json")),
    ).toBe(true);
    // Only the user presets: no program, no junction's content.
    expect(existsSync(join(b.dataDir, "slicers", "s1", "2.0.0"))).toBe(false);
    expect(existsSync(join(b.dataDir, "slicers", "s2"))).toBe(false);
    expect(JSON.parse(readFileSync(join(b.dataDir, "config.json"), "utf8"))).toEqual({
      host: "127.0.0.1",
      port: 4300,
    });
  });

  it("carries a worker's zip system presets and points it at this data folder; junctions and device copies stay out (6.3.0 Step 8i)", async () => {
    const a = await mk("a");
    const own = (dataDir: string, id: string) => join(dataDir, "slicers", id, "config");
    for (const id of ["w1", "w3"])
      a.db
        .insert(schema.integrations)
        .values({ id, adapterId: "bambu-studio-worker", slicerConfigDir: own(a.dataDir, id) })
        .run();
    // A zip's system presets: a real folder. A server slicer's: a junction into its install.
    mkdirSync(join(own(a.dataDir, "w1"), "system", "machine"), { recursive: true });
    writeFileSync(join(own(a.dataDir, "w1"), "system", "machine", "x.json"), "{}");
    mkdirSync(join(a.dataDir, "slicers", "s2", "2.0.0", "profiles"), { recursive: true });
    mkdirSync(own(a.dataDir, "s2"), { recursive: true });
    symlinkSync(
      join(a.dataDir, "slicers", "s2", "2.0.0", "profiles"),
      join(own(a.dataDir, "s2"), "system"),
      "junction",
    );
    // A source device's copy: sent again on sync.
    mkdirSync(join(own(a.dataDir, "w3"), "system"), { recursive: true });
    writeFileSync(join(own(a.dataDir, "w3"), "system", ".from-device"), "dev");
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    const file = join(a.dataDir, "backups", made.name);
    await a.app.close();

    const b = await mk("b");
    await stageRestore(b.dataDir, file);
    await b.app.close();
    b.db.$client.close();
    expect(applyPendingRestore(b.dataDir)).toBeTruthy();
    expect(existsSync(join(own(b.dataDir, "w1"), "system", "machine", "x.json"))).toBe(true);
    expect(existsSync(join(own(b.dataDir, "s2"), "system"))).toBe(false);
    expect(existsSync(join(own(b.dataDir, "w3"), "system"))).toBe(false);

    const restored = openDb(join(b.dataDir, "app.sqlite"));
    opened.push(restored);
    const list = adapters({ mock: false });
    repointWorkers(restored, b.dataDir, list);
    const worker = list.find((x) => x.id === "bambu-studio-worker");
    for (const id of ["w1", "w3"]) {
      const row = restored
        .select()
        .from(schema.integrations)
        .where(eq(schema.integrations.id, id))
        .get();
      expect(row?.slicerConfigDir).toBe(own(b.dataDir, id));
      // w1 slices with the zip's presets; w3 waits for its device's copy.
      expect(!!(row && worker && slicerConfigDir(row, worker))).toBe(id === "w1");
    }
  });

  it("a waiting restore is listed until cancelled or applied, then the start reports it (6.3.0 Step 8d)", async () => {
    const a = await mk("a");
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    const status = async () => (await a.app.inject("/api/backups/restore")).json();
    expect(await status()).toEqual({ waiting: null, restored: null, previous: null });

    const restore = () =>
      a.app.inject({
        method: "POST",
        url: `/api/backups/${made.name}/restore`,
        payload: { confirm: true },
      });
    await restore();
    const waiting = (await status()).waiting;
    expect(waiting).toEqual({ backup: made.name, createdAt: expect.any(String), undo: false });
    expect((await a.app.inject({ method: "DELETE", url: "/api/backups/restore" })).statusCode).toBe(
      204,
    );
    expect((await status()).waiting).toBeNull();
    expect(existsSync(join(a.dataDir, "restore-pending"))).toBe(false);

    // A Docker rollback waits for another version: its own banner, not this one.
    await restore();
    writeFileSync(join(a.dataDir, "rollback.json"), JSON.stringify({ version: "0.1.0" }));
    expect((await status()).waiting).toBeNull();
    rmSync(join(a.dataDir, "rollback.json"));
    await a.app.close();
    a.db.$client.close();

    // The restart: applied before the database opens, and reported by the new process.
    const restored = applyPendingRestore(a.dataDir, VERSION);
    expect(restored).toEqual(waiting);
    const db = openDb(join(a.dataDir, "app.sqlite"));
    opened.push(db);
    const app = await buildApp(db, false, a.dataDir, { restored });
    expect((await app.inject("/api/backups/restore")).json()).toEqual({
      waiting: null,
      restored,
      previous: {
        backup: made.name,
        restoredAt: expect.any(String),
        until: expect.any(String),
        canUndo: true,
        undo: false,
      },
    });
    await app.close();
  });

  it("Undo restore puts the data from before the restore back; a cancelled undo keeps it (6.3.0 Step 8f)", async () => {
    const a = await mk("a");
    mkdirSync(join(a.dataDir, "photos"));
    const photo = join(a.dataDir, "photos", "x.png");
    const user = join(a.dataDir, "slicers", "s1", "config", "user");
    mkdirSync(user, { recursive: true });
    writeFileSync(photo, "backup");
    writeFileSync(join(user, "backup.json"), "{}");
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    writeFileSync(photo, "before");
    rmSync(join(user, "backup.json"));
    writeFileSync(join(user, "before.json"), "{}");
    await stageRestore(a.dataDir, join(a.dataDir, "backups", made.name));

    // A restart: the backup's data in, the data from before kept.
    let app = a.app;
    let db = a.db;
    const restart = async () => {
      await app.close();
      db.$client.close();
      const restored = applyPendingRestore(a.dataDir, VERSION);
      db = openDb(join(a.dataDir, "app.sqlite"));
      opened.push(db);
      app = await buildApp(db, false, a.dataDir, { restored });
      return restored;
    };
    await restart();
    expect(readFileSync(photo, "utf8")).toBe("backup");
    const status = async () => (await app.inject("/api/backups/restore")).json();
    expect((await status()).previous).toMatchObject({
      backup: made.name,
      canUndo: true,
      undo: false,
    });

    const undo = () =>
      app.inject({
        method: "POST",
        url: "/api/backups/pre-restore/restore",
        payload: { confirm: true },
      });
    expect((await undo()).json()).toEqual({ restartRequired: true });
    expect(await status()).toMatchObject({
      waiting: { backup: made.name, undo: true },
      previous: null,
    });
    // Cancel restore: nothing is lost, the undo is offered again.
    expect((await app.inject({ method: "DELETE", url: "/api/backups/restore" })).statusCode).toBe(
      204,
    );
    expect(await status()).toMatchObject({ waiting: null, previous: { canUndo: true } });
    expect(readFileSync(join(a.dataDir, "pre-restore", "photos", "x.png"), "utf8")).toBe("before");

    // A new restore over a staged undo puts it back first, then replaces it at the start as usual.
    await undo();
    await stageRestore(a.dataDir, join(a.dataDir, "backups", made.name));
    expect(existsSync(join(a.dataDir, "pre-restore", "photos", "x.png"))).toBe(true);
    discardStaged(a.dataDir);

    await undo();
    expect(await restart()).toMatchObject({ backup: made.name, undo: true });
    expect(readFileSync(photo, "utf8")).toBe("before");
    expect(existsSync(join(user, "before.json"))).toBe(true);
    expect(existsSync(join(user, "backup.json"))).toBe(false);
    // The undone restore's data is kept in turn, and can come back.
    expect((await status()).previous).toMatchObject({ canUndo: true, undo: true });
    expect(readFileSync(join(a.dataDir, "pre-restore", "photos", "x.png"), "utf8")).toBe("backup");
    await app.close();
  });

  it("keeps pre-restore 7 days, and offers no undo for a newer version's data (6.3.0 Step 8f)", async () => {
    const a = await mk("a");
    await a.app.close();
    a.db.$client.close();
    const prev = join(a.dataDir, "pre-restore");
    mkdirSync(prev);
    const restoredAt = Date.parse("2026-11-01T10:00:00Z");
    writeFileSync(
      join(prev, "manifest.json"),
      JSON.stringify({ source: "b.zip", restoredAt: new Date(restoredAt).toISOString() }),
    );
    expect(previousData(a.dataDir)).toMatchObject({
      until: "2026-11-08T10:00:00.000Z",
      canUndo: false, // no database in it
    });
    prunePrevious(a.dataDir, restoredAt + 6 * 86_400_000);
    expect(existsSync(prev)).toBe(true);
    prunePrevious(a.dataDir, restoredAt + 7 * 86_400_000);
    expect(existsSync(prev)).toBe(false);

    // A pre-restore from before this step has no manifest: the folder's date counts.
    mkdirSync(prev);
    expect(Date.parse(previousData(a.dataDir)?.restoredAt ?? "")).toBeGreaterThan(restoredAt);

    // A failed update's undo leaves the newer version's data: putting it back would stop the start.
    copyFileSync(join(a.dataDir, "app.sqlite"), join(prev, "app.sqlite"));
    expect(previousData(a.dataDir)?.canUndo).toBe(true);
    const newer = openDb(join(prev, "app.sqlite"), false);
    newer.$client.exec(
      "INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('next', 99999999999999)",
    );
    newer.$client.close();
    expect(previousData(a.dataDir)?.canUndo).toBe(false);
    expect(() => stageUndoRestore(a.dataDir)).toThrow(/Nothing to undo/);
  });

  // ponytail: finds joins on a `dataDir` variable and image route `dir:`s; a path built another way
  // slips past, so keep new data-folder paths in that form.
  it("guard: every entry the server writes in the data folder is backed up or says why not", () => {
    const roots = ["apps/server/src", "packages/host/src"].map((r) =>
      fileURLToPath(new URL(`../../../${r}`, import.meta.url)),
    );
    const found = new Set<string>();
    for (const root of roots)
      for (const f of readdirSync(root, { recursive: true, encoding: "utf8" })) {
        if (!f.endsWith(".ts") || /test/i.test(f)) continue;
        const src = readFileSync(join(root, f), "utf8");
        const consts = Object.fromEntries(
          [...src.matchAll(/const ([A-Z_]+) = "([^"]+)"/g)].map((m) => [m[1], m[2]]),
        );
        for (const m of src.matchAll(/join\(\s*[\w.]*[dD]ataDir\w*\s*,\s*(?:"([^"]+)"|([A-Z_]+))/g))
          found.add(m[1] ?? consts[m[2] ?? ""] ?? `${f}: ${m[2]}`);
        for (const m of src.matchAll(/\bdir: "([^"]+)"/g)) found.add(m[1] ?? "");
      }
    const marked = new Set([...DIRS, ...FILES, ...Object.keys(NOT_BACKED_UP)]);
    const unmarked = (names: Iterable<string>) => [...names].filter((n) => !marked.has(n));
    for (const n of [
      "photos",
      "models",
      "brands",
      "slicers",
      "thumbnails",
      "quote-files",
      "quote-docs",
      "email-files",
    ])
      expect(found).toContain(n);
    expect(unmarked(found)).toEqual([]);
    expect(unmarked([...found, "new-folder"])).toEqual(["new-folder"]);
  });

  const zipOf = async (manifest: object, sqlite: Buffer) => {
    const z = new yazl.ZipFile();
    z.addBuffer(
      Buffer.from(JSON.stringify({ app: "3d-maker-suite", ...manifest })),
      "manifest.json",
    );
    z.addBuffer(sqlite, "app.sqlite");
    z.end();
    return buffer(z.outputStream);
  };
  const upload = (app: Awaited<ReturnType<typeof mk>>["app"], payload: Buffer) =>
    app.inject({
      method: "POST",
      url: "/api/backups/upload",
      headers: { "content-type": "application/zip" },
      payload,
    });

  it("rejects a backup from a newer format", async () => {
    const a = await mk("a");
    const res = await upload(a.app, await zipOf({ format: 99 }, Buffer.from("x")));
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatchObject({ code: "newer_backup", details: { app: VERSION } });
  });

  it("refuses a database with a migration this app doesn't know, accepts an older one (6.3.0 Step 8c)", async () => {
    const a = await mk("a");
    const file = join(a.dataDir, "app.sqlite");
    const known = a.db.$client.prepare("SELECT max(created_at) AS at FROM __drizzle_migrations");
    const newest = (known.get() as { at: number }).at;
    a.db.$client.exec(
      `INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('next', ${newest + 1})`,
    );
    expect(newerDatabase(file)).toBe(true);

    // The manifest names its version: the message does too.
    const made = (await a.app.inject({ method: "POST", url: "/api/backups" })).json();
    const zip = readFileSync(join(a.dataDir, "backups", made.name));
    const b = await mk("b");
    const res = await upload(b.app, zip);
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatchObject({
      code: "newer_backup",
      message: `Made by ${VERSION}. This app is ${VERSION}. Update the app first.`,
      details: { version: VERSION, app: VERSION },
    });
    // A backup made before 6.3.0 has no version in its manifest.
    a.db.$client.pragma("wal_checkpoint(TRUNCATE)");
    const plain = await upload(b.app, await zipOf({ format: 1 }, readFileSync(file)));
    expect(plain.json().error).toMatchObject({ code: "newer_backup", details: { app: VERSION } });
    expect(plain.json().error.details.version).toBeUndefined();
    expect(existsSync(join(b.dataDir, "restore-pending"))).toBe(false);
    expect(readdirSync(join(b.dataDir, "backups"))).toEqual([]);

    // An older database (a migration still to run) is accepted.
    a.db.$client.exec(`DELETE FROM __drizzle_migrations WHERE created_at >= ${newest}`);
    expect(newerDatabase(file)).toBe(false);
    a.db.$client.pragma("wal_checkpoint(TRUNCATE)");
    expect((await upload(b.app, await zipOf({ format: 1 }, readFileSync(file)))).statusCode).toBe(
      201,
    );
  });
});

describe("restore from the first-run screen (6.3.0 Step 8e)", () => {
  it("lists, uploads and restores with the setup token; the backup's accounts sign in", async () => {
    const a = await mk("a");
    a.db
      .insert(schema.users)
      .values({
        email: "old@x.io",
        displayName: "Old",
        roleId: BUILT_IN_ROLE_IDS.admin,
        passwordHash: await hashPassword("password123"),
      })
      .run();
    const made = await createBackup(a.db, a.dataDir);
    const zip = readFileSync(join(a.dataDir, "backups", made.name));
    await a.app.close();

    let restarted = 0;
    const b = await mk("b", { setupToken: "tok", restart: () => restarted++ });
    // Dropped into the folder by hand (a Docker volume): listed without an upload.
    mkdirSync(join(b.dataDir, "backups"));
    copyFileSync(join(a.dataDir, "backups", made.name), join(b.dataDir, "backups", made.name));
    const call = (method: "GET" | "POST", url: string, token?: string, payload?: object) =>
      b.app.inject({
        method,
        url: `/api/auth/setup/backups${url}`,
        remoteAddress: "192.168.1.9",
        headers: token ? { "x-setup-token": token } : {},
        payload,
      });
    expect((await call("GET", "")).json().error.code).toBe("setup_token");
    expect((await call("GET", "", "nope")).statusCode).toBe(403);
    const list = await call("GET", "", "tok");
    expect(list.statusCode).toBe(200);
    expect(list.json()).toMatchObject([{ name: made.name }]);
    // On the server itself no token is needed.
    expect((await b.app.inject("/api/auth/setup/backups")).statusCode).toBe(200);

    const upload = (token?: string) =>
      b.app.inject({
        method: "POST",
        url: "/api/auth/setup/backups/upload",
        remoteAddress: "192.168.1.9",
        headers: { "content-type": "application/zip", ...(token && { "x-setup-token": token }) },
        payload: zip,
      });
    expect((await upload()).statusCode).toBe(403);
    const up = await upload("tok");
    expect(up.statusCode).toBe(201);
    expect(up.json().name).toMatch(/^uploaded-\d+\.zip$/);

    const restore = `/${made.name}/restore`;
    expect((await call("POST", restore, undefined, { confirm: true })).statusCode).toBe(403);
    expect((await call("POST", restore, "tok", { confirm: true })).statusCode).toBe(202);
    await new Promise((r) => setTimeout(r, 100));
    expect(restarted).toBe(1);
    await b.app.close();
    b.db.$client.close();

    expect(applyPendingRestore(b.dataDir)).toMatchObject({ backup: made.name });
    const db = openDb(join(b.dataDir, "app.sqlite"));
    opened.push(db);
    const app = await buildApp(db, false, b.dataDir, { setupToken: "tok" });
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "old@x.io", password: "password123" },
    });
    expect(login.statusCode).toBe(200);
    // A user exists now: the first-run restore is closed, even with the token.
    const closed = await app.inject({
      url: "/api/auth/setup/backups",
      headers: { "x-setup-token": "tok" },
    });
    expect(closed.json().error.code).toBe("setup_done");
    await app.close();
  });

  it("streams an upload over the old 2 GB limit to disk, without holding it in memory", async () => {
    const a = await mk("a");
    const chunk = Buffer.alloc(1024 ** 2);
    const size = 2 * 1024 ** 3 + chunk.length;
    let read = 0;
    const body = Readable.from(
      (function* () {
        for (; read < size; read += chunk.length) yield chunk;
      })(),
    );
    const before = process.memoryUsage().rss;
    let peak = before;
    const sample = setInterval(() => {
      peak = Math.max(peak, process.memoryUsage().rss);
    }, 50);
    const res = await a.app
      .inject({
        method: "POST",
        url: "/api/backups/upload",
        headers: { "content-type": "application/zip", "content-length": String(size) },
        payload: body,
      })
      .finally(() => clearInterval(sample));
    // Read to the end (not a 413), then refused as a zip: it's only zeros.
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("invalid_backup");
    expect(read).toBe(size);
    expect(peak - before).toBeLessThan(300 * 1024 ** 2);
    expect(readdirSync(join(a.dataDir, "backups"))).toEqual([]);
  }, 120_000);

  it("refuses an upload larger than the free disk space before reading it", async () => {
    const a = await mk("a");
    const res = await a.app.inject({
      method: "POST",
      url: "/api/backups/upload",
      headers: { "content-type": "application/zip", "content-length": String(1024 ** 5) },
      payload: Readable.from([Buffer.from("PK")]),
    });
    expect(res.statusCode).toBe(507);
    expect(res.json().error.code).toBe("insufficient_storage");
    expect(readdirSync(join(a.dataDir, "backups"))).toEqual([]);
  });
});
