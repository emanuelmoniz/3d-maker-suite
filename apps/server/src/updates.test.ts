import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buffer } from "node:stream/consumers";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import yazl from "yazl";
import { testTimeout } from "../../../test-timeout.ts";
import { buildApp } from "./app.ts";
import { applyPendingRestore, createBackup } from "./backup/backup.ts";
import {
  backupBeforeMigrations,
  createUpdater,
  NEWER_DATA,
  newerDataMessage,
} from "./updates/updates.ts";

let dir: string;
let db: ReturnType<typeof openDb>;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "updates-"));
  db = openDb(":memory:");
});
afterEach(() => {
  db.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

const releases = async () => [
  { tag: "v1.0.0", prerelease: false, url: "u1" },
  { tag: "v1.1.0-alpha.1", prerelease: true, url: "u2" },
];
const updateAlerts = () =>
  db.select().from(schema.alerts).where(eq(schema.alerts.kind, "update_available")).all();

describe("update check", () => {
  it("offers the newest release on the channel and raises one alert for it", async () => {
    const app = await buildApp(db, false, "", {
      updater: { version: "1.0.0-alpha.9", install: "other", releases },
    });
    const view = (await app.inject("/api/updates")).json();
    expect(view).toMatchObject({ version: "1.0.0-alpha.9", install: "other", latest: null });

    const checked = (await app.inject({ method: "POST", url: "/api/updates/check" })).json();
    expect(checked.latest).toEqual({ tag: "v1.0.0", url: "u1" });
    // A manual check shows the release but raises no alert.
    expect(updateAlerts()).toEqual([]);
  });

  it("raises one alert per version from the schedule, none for what a manual check showed", async () => {
    let list = await releases();
    const updater = createUpdater(
      db,
      dir,
      { warn() {}, info() {} },
      {
        version: "1.0.0-alpha.9",
        install: "other",
        releases: async () => list,
      },
    );
    await updater.check("user");
    await updater.check();
    await updater.check();
    expect(updateAlerts()).toEqual([]);

    // A newer release alerts, once.
    list = [{ tag: "v1.1.0", prerelease: false, url: "u3" }, ...list];
    await updater.check();
    await updater.check();
    expect(updateAlerts()).toMatchObject([{ entityId: "v1.1.0", module: "system" }]);

    // A restart remembers what the user saw.
    const again = createUpdater(
      db,
      dir,
      { warn() {}, info() {} },
      {
        version: "1.0.0-alpha.9",
        install: "other",
        releases: async () => list,
      },
    );
    await again.check("user");
    db.delete(schema.alerts).run();
    await createUpdater(
      db,
      dir,
      { warn() {}, info() {} },
      {
        version: "1.0.0-alpha.9",
        install: "other",
        releases: async () => list,
      },
    ).check();
    expect(updateAlerts()).toEqual([]);
  });

  it("moves the alert when the channel changes", async () => {
    const updater = createUpdater(
      db,
      dir,
      { warn() {}, info() {} },
      {
        version: "1.0.0-alpha.9",
        install: "other",
        releases,
      },
    );
    await updater.check();
    expect(updateAlerts()).toMatchObject([{ entityId: "v1.0.0" }]);
    db.insert(schema.settings).values({ key: "updateChannel", value: "dev" }).run();
    await updater.check();
    const open = updateAlerts().filter((a) => !a.resolvedAt);
    expect(open.map((a) => a.entityId)).toEqual(["v1.1.0-alpha.1"]);
  });

  it("refuses to update an install that isn't git", async () => {
    const app = await buildApp(db, false, "", { updater: { install: "docker", releases } });
    const res = await app.inject({
      method: "POST",
      url: "/api/updates/apply",
      payload: { tag: "v9.0.0" },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("not_git");
  });
});

describe("update and rollback on a git install", () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

  it("backs up, fetches and hands over to the launcher; then rolls back with that backup", async () => {
    const origin = join(dir, "origin");
    mkdirSync(origin);
    git(origin, "init", "-q");
    git(origin, "config", "user.email", "t@t");
    git(origin, "config", "user.name", "t");
    writeFileSync(join(origin, ".gitignore"), ".update/\n");
    for (const v of ["1.0.0", "1.1.0"]) {
      writeFileSync(join(origin, "package.json"), JSON.stringify({ version: v }));
      git(origin, "add", ".");
      git(origin, "commit", "-qm", v);
      git(origin, "tag", `v${v}`);
    }
    const root = join(dir, "app");
    git(dir, "clone", "-q", "--no-tags", origin, root);
    git(root, "checkout", "-q", "--detach", "HEAD~1");
    const from = git(root, "rev-parse", "HEAD");
    const dataDir = join(dir, "data");
    mkdirSync(dataDir);
    const fileDb = openDb(join(dataDir, "app.sqlite"));
    const opts = { root, install: "git" as const, releases };
    let app = await buildApp(fileDb, false, dataDir, { updater: { ...opts, version: "1.0.0" } });
    const post = (url: string, payload: object) => app.inject({ method: "POST", url, payload });

    expect((await post("/api/updates/apply", { tag: "v1.0.0" })).json().error.code).toBe(
      "not_newer",
    );
    expect((await post("/api/updates/apply", { tag: "main" })).json().error.code).toBe("bad_tag");
    writeFileSync(join(root, "package.json"), "{}");
    expect((await post("/api/updates/apply", { tag: "v1.1.0" })).json().error.code).toBe("dirty");
    git(root, "checkout", "--", "package.json");

    expect((await post("/api/updates/apply", { tag: "v1.1.0" })).statusCode).toBe(202);
    const pending = JSON.parse(readFileSync(join(root, ".update", "pending.json"), "utf8"));
    expect(pending).toMatchObject({ action: "update", ref: "v1.1.0", from, fromVersion: "1.0.0" });
    expect(existsSync(join(dataDir, "backups", pending.backup))).toBe(true);
    // 1.1.0's start won't back up a second time.
    expect(JSON.parse(readFileSync(join(dataDir, "last-run.json"), "utf8"))).toEqual({
      version: "1.0.0",
      backupFor: "1.1.0",
    });
    expect(git(root, "tag", "-l", "v1.1.0")).toBe("v1.1.0");
    await app.close();

    // The launcher did its part; the new version starts and records it.
    rmSync(join(root, ".update", "pending.json"));
    writeFileSync(join(root, ".update", "result.json"), JSON.stringify({ ...pending, ok: true }));
    app = await buildApp(fileDb, false, dataDir, { updater: { ...opts, version: "1.1.0" } });
    const [entry] = (await app.inject("/api/updates")).json().history;
    expect(entry).toMatchObject({
      action: "update",
      fromSha: from,
      toVersion: "1.1.0",
      canRollBack: true,
    });
    expect(existsSync(join(root, ".update", "result.json"))).toBe(false);

    expect((await post("/api/updates/rollback", { backup: entry.backup })).statusCode).toBe(202);
    expect(JSON.parse(readFileSync(join(root, ".update", "pending.json"), "utf8"))).toMatchObject({
      action: "rollback",
      ref: from,
      toVersion: "1.0.0",
      restoreDir: join(dataDir, "restore-pending"),
    });
    expect(existsSync(join(dataDir, "restore-pending", "app.sqlite"))).toBe(true);
    await app.close();
    fileDb.$client.close();
  });
});

describe("update and rollback on a bundle", () => {
  const OS = { win32: "windows", darwin: "macos", linux: "linux" }[process.platform as "linux"];
  const asset = `3d-maker-suite-v1.1.0-app-${OS}-${process.arch}.zip`;
  const bundleReleases = async () => [
    { tag: "v1.1.0", prerelease: false, url: "https://gh/releases/tag/v1.1.0" },
  ];
  /** The release's app zip, and a fake GitHub serving it with SHA256SUMS. */
  const serve = async (pkg: object, sum?: string, name = asset) => {
    const zip = new yazl.ZipFile();
    zip.addBuffer(Buffer.from(JSON.stringify(pkg)), "package.json");
    zip.addBuffer(Buffer.from("x"), "apps/server/src/main.ts");
    zip.end();
    const body = await buffer(zip.outputStream);
    const files: Record<string, Buffer> = {
      [name]: body,
      SHA256SUMS: Buffer.from(
        `${sum ?? createHash("sha256").update(body).digest("hex")}  ${name}\n`,
      ),
    };
    return (async (url: string) => {
      const f = files[url.replace("https://gh/releases/download/v1.1.0/", "")];
      return new Response(f ? new Uint8Array(f) : null, { status: f ? 200 : 404 });
    }) as typeof fetch;
  };

  it("takes the zip of this machine's architecture (an ARM64 machine: arm64)", async () => {
    const arch = Object.getOwnPropertyDescriptor(process, "arch");
    if (!arch) throw new Error("no process.arch");
    Object.defineProperty(process, "arch", { ...arch, value: "arm64" });
    try {
      const installDir = join(dir, "install-arm");
      mkdirSync(join(installDir, "versions", "1.0.0"), { recursive: true });
      const dataDir = join(dir, "data-arm");
      mkdirSync(dataDir);
      const fileDb = openDb(join(dataDir, "app.sqlite"));
      const name = `3d-maker-suite-v1.1.0-app-${OS}-arm64.zip`;
      const download = await serve(
        { version: "1.1.0", engines: { node: ">=22" } },
        undefined,
        name,
      );
      const app = await buildApp(fileDb, false, dataDir, {
        updater: {
          install: "bundle",
          installDir,
          releases: bundleReleases,
          version: "1.0.0",
          download,
        },
      });
      const res = await app.inject({
        method: "POST",
        url: "/api/updates/apply",
        payload: { tag: "v1.1.0" },
      });
      expect(res.statusCode).toBe(202);
      expect(existsSync(join(installDir, "versions", "1.1.0", "package.json"))).toBe(true);
      await app.close();
      fileDb.$client.close();
    } finally {
      Object.defineProperty(process, "arch", arch);
    }
  });

  it("downloads, checks, unpacks and stages an undo; then rolls back", async () => {
    const installDir = join(dir, "install");
    mkdirSync(join(installDir, "versions", "1.0.0"), { recursive: true });
    const dataDir = join(dir, "data");
    mkdirSync(dataDir);
    const fileDb = openDb(join(dataDir, "app.sqlite"));
    const opts = { install: "bundle" as const, installDir, releases: bundleReleases };
    const start = async (version: string, download?: typeof fetch) =>
      buildApp(fileDb, false, dataDir, { updater: { ...opts, version, download } });
    const post = (a: Awaited<ReturnType<typeof start>>, url: string, payload: object) =>
      a.inject({ method: "POST", url, payload });

    // A damaged download and a release that needs a newer Node change nothing.
    let app = await start("1.0.0", await serve({ version: "1.1.0" }, "0".repeat(64)));
    let res = await post(app, "/api/updates/apply", { tag: "v1.1.0" });
    expect([res.statusCode, res.json().error.code]).toEqual([502, "bad_checksum"]);
    await app.close();
    app = await start("1.0.0", await serve({ version: "1.1.0", engines: { node: ">=99" } }));
    res = await post(app, "/api/updates/apply", { tag: "v1.1.0" });
    expect([res.statusCode, res.json().error.code]).toEqual([409, "needs_installer"]);
    expect(readdirSync(join(installDir, "versions"))).toEqual(["1.0.0"]);
    await app.close();

    app = await start("1.0.0", await serve({ version: "1.1.0", engines: { node: ">=22" } }));
    expect((await post(app, "/api/updates/apply", { tag: "v1.1.0" })).statusCode).toBe(202);
    expect(readdirSync(join(installDir, "versions")).sort()).toEqual(["1.0.0", "1.1.0"]);
    expect(existsSync(join(installDir, "versions", "1.1.0", "apps", "server", "src"))).toBe(true);
    const pending = JSON.parse(readFileSync(join(installDir, ".update", "pending.json"), "utf8"));
    expect(pending).toMatchObject({
      action: "update",
      from: "1.0.0",
      fromVersion: "1.0.0",
      toVersion: "1.1.0",
      undo: join(dataDir, "update-undo"),
    });
    expect(existsSync(join(dataDir, "backups", pending.backup))).toBe(true);
    expect(existsSync(join(dataDir, "update-undo", "app.sqlite"))).toBe(true);
    expect(existsSync(join(installDir, ".update", "download.zip"))).toBe(false);
    await app.close();

    // The launcher writes the result once the new version answers: collected on the next read.
    app = await start("1.1.0");
    rmSync(join(installDir, ".update", "pending.json"));
    rmSync(join(dataDir, "update-undo"), { recursive: true });
    writeFileSync(
      join(installDir, ".update", "result.json"),
      JSON.stringify({ ...pending, ok: true }),
    );
    const [entry] = (await app.inject("/api/updates")).json().history;
    expect(entry).toMatchObject({ action: "update", fromSha: "1.0.0", canRollBack: true });

    // A result nobody read yet joins the history before the next hand-over.
    const unread = { ...pending, action: "rollback", ok: false, failedStep: "start" };
    writeFileSync(join(installDir, ".update", "result.json"), JSON.stringify(unread));
    res = await post(app, "/api/updates/rollback", { backup: entry.backup });
    expect(res.json()).toEqual({ ok: true });
    expect(JSON.parse(readFileSync(join(dataDir, "updates.json"), "utf8"))).toHaveLength(2);
    expect(
      JSON.parse(readFileSync(join(installDir, ".update", "pending.json"), "utf8")),
    ).toMatchObject({ action: "rollback", fromVersion: "1.1.0", toVersion: "1.0.0" });
    expect(existsSync(join(dataDir, "restore-pending", "app.sqlite"))).toBe(true);
    expect(existsSync(join(dataDir, "update-undo", "app.sqlite"))).toBe(true);
    // The undo's own zip is gone; the update's backup stays.
    expect(readdirSync(join(dataDir, "backups"))).toEqual([pending.backup]);
    await app.close();

    // Without the old version's folder there is nothing to roll back to.
    rmSync(join(installDir, "versions", "1.0.0"), { recursive: true });
    app = await start("1.1.0");
    expect((await app.inject("/api/updates")).json().history[0].canRollBack).toBe(false);
    await app.close();
    fileDb.$client.close();
  });
});

describe("a backup before migrations, rollback in Docker (Plan 6.3.0 Step 8)", () => {
  const dataDir = () => {
    const d = join(dir, "data");
    mkdirSync(d, { recursive: true });
    return d;
  };
  /** A database an older version left: its newest migration not applied yet. */
  const older = (d: string) => {
    const fileDb = openDb(join(d, "app.sqlite"));
    fileDb.$client.exec(
      "DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)",
    );
    return fileDb;
  };
  const lastRun = (d: string, r: object) =>
    writeFileSync(join(d, "last-run.json"), JSON.stringify(r));
  const history = (d: string) => JSON.parse(readFileSync(join(d, "updates.json"), "utf8"));
  const backups = (d: string) => readdirSync(join(d, "backups"));

  it("a newer version on an older database backs up once and joins the history", async () => {
    const d = dataDir();
    const fileDb = older(d);
    lastRun(d, { version: "1.0.0" });
    await backupBeforeMigrations(fileDb, d, "1.1.0");
    await backupBeforeMigrations(fileDb, d, "1.1.0"); // the same version again: nothing new
    expect(backups(d)).toHaveLength(1);
    expect(history(d)).toMatchObject([
      {
        action: "update",
        fromVersion: "1.0.0",
        toVersion: "1.1.0",
        backup: backups(d)[0],
        ok: true,
      },
    ]);
    fileDb.$client.close();
  });

  it("the in-app update's backup counts; with no record it still backs up, with no rollback", async () => {
    const d = dataDir();
    const fileDb = older(d);
    lastRun(d, { version: "1.0.0", backupFor: "1.1.0" });
    await backupBeforeMigrations(fileDb, d, "1.1.0");
    expect(existsSync(join(d, "backups"))).toBe(false);

    rmSync(join(d, "last-run.json"));
    await backupBeforeMigrations(fileDb, d, "1.2.0");
    expect(backups(d)).toHaveLength(1);
    const updater = createUpdater(
      fileDb,
      d,
      { warn() {}, info() {} },
      { install: "docker", version: "1.2.0" },
    );
    expect(updater.view().history).toMatchObject([
      { fromVersion: "", toVersion: "1.2.0", canRollBack: false },
    ]);
    fileDb.$client.close();
  });

  it("no backup without pending migrations", async () => {
    const d = dataDir();
    const fileDb = openDb(join(d, "app.sqlite"));
    lastRun(d, { version: "1.0.0" });
    await backupBeforeMigrations(fileDb, d, "1.1.0");
    expect(existsSync(join(d, "backups"))).toBe(false);
    expect(JSON.parse(readFileSync(join(d, "last-run.json"), "utf8"))).toEqual({
      version: "1.1.0",
    });
    fileDb.$client.close();
  });

  it("Docker: a rollback waits for its version; cancel and a Backups restore drop it", async () => {
    const d = dataDir();
    let fileDb = openDb(join(d, "app.sqlite"));
    const { name } = await createBackup(fileDb, d, "update");
    const entry = { action: "update", at: "t", fromVersion: "1.0.0", toVersion: "1.1.0" };
    writeFileSync(
      join(d, "updates.json"),
      JSON.stringify([{ ...entry, fromSha: "1.0.0", backup: name, ok: true }]),
    );
    let restarted = false;
    const app = await buildApp(fileDb, false, d, {
      updater: { install: "docker", version: "1.1.0", releases, imageTagSuffix: "-slicer" },
      restart: () => {
        restarted = true;
      },
    });
    const view = async () => (await app.inject("/api/updates")).json();
    const rollBack = () =>
      app.inject({ method: "POST", url: "/api/updates/rollback", payload: { backup: name } });
    expect((await view()).history[0].canRollBack).toBe(true);

    expect((await rollBack()).statusCode).toBe(202);
    await new Promise((r) => setTimeout(r, 100));
    expect(restarted).toBe(false); // the user starts the older image
    expect((await view()).rollback).toEqual({
      version: "1.0.0",
      backup: name,
      tag: "1.0.0-slicer",
    });
    // A newer version that starts leaves it staged.
    expect(applyPendingRestore(d, "1.2.0")).toBeNull();
    expect(existsSync(join(d, "restore-pending", "app.sqlite"))).toBe(true);

    expect((await app.inject({ method: "DELETE", url: "/api/updates/rollback" })).statusCode).toBe(
      204,
    );
    expect((await view()).rollback).toBeNull();
    expect(existsSync(join(d, "restore-pending"))).toBe(false);

    // A restore from Backups is for whichever version starts next.
    await rollBack();
    const restore = await app.inject({
      method: "POST",
      url: `/api/backups/${name}/restore`,
      payload: { confirm: true },
    });
    expect(restore.statusCode).toBe(200);
    expect((await view()).rollback).toBeNull();
    expect(existsSync(join(d, "rollback.json"))).toBe(false);

    // Version 1.0.0 applies it, and joins the history at its start.
    await rollBack();
    await app.close();
    fileDb.$client.close();
    expect(applyPendingRestore(d, "1.0.0")).toBeTruthy();
    fileDb = openDb(join(d, "app.sqlite"), false);
    await backupBeforeMigrations(fileDb, d, "1.0.0");
    expect(history(d)[0]).toMatchObject({
      action: "rollback",
      fromVersion: "1.1.0",
      toVersion: "1.0.0",
      backup: name,
    });
    expect(existsSync(join(d, "rollback.json"))).toBe(false);
    expect(backups(d)).toEqual([name]); // the restored database needs no migration: no backup
    fileDb.$client.close();
  });
});

describe("a database from a newer version (Plan 6.3.0 Step 8c)", () => {
  it("names the version to go back to: installed, Docker, a staged rollback, unknown", () => {
    const d = join(dir, "data");
    mkdirSync(d, { recursive: true });
    const said = (install: "bundle" | "docker") => newerDataMessage(d, "1.0.0", install, "-slicer");
    expect(said("bundle")).toMatch(/newer version: .*Install the newer version or a later one/);
    expect(said("docker")).toContain("3d-maker-suite:latest-slicer, then run docker compose pull");
    writeFileSync(join(d, "last-run.json"), JSON.stringify({ version: "1.1.0" }));
    expect(said("bundle")).toBe(
      "This database was used by a newer version (1.1.0): it has changes 1.0.0 doesn't know, so the app won't open it. Install 1.1.0 or a later one, then start the app.",
    );
    expect(said("docker")).toContain(
      "Set the image back to ghcr.io/emanuelmoniz/3d-maker-suite:1.1.0-slicer",
    );
    // A rollback staged for another version: that's the one to start.
    writeFileSync(
      join(d, "rollback.json"),
      JSON.stringify({ version: "0.9.0", from: "1.1.0", backup: "b" }),
    );
    mkdirSync(join(d, "restore-pending"));
    expect(said("docker")).toContain(
      "A rollback to 0.9.0 is waiting: set the image to ghcr.io/emanuelmoniz/3d-maker-suite:0.9.0-slicer",
    );
  });

  it(
    "the app stops at start with the message and its own exit code, and doesn't touch the database",
    () => {
      const d = join(dir, "data");
      mkdirSync(d, { recursive: true });
      const fileDb = openDb(join(d, "app.sqlite"));
      fileDb.$client.exec(
        "INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('next', 99999999999999)",
      );
      fileDb.$client.close();
      const run = spawnSync(process.execPath, ["--import", "tsx", "src/main.ts"], {
        cwd: join(import.meta.dirname, ".."),
        env: { ...process.env, APP_DATA_DIR: d, APP_INSTALL: "" },
        encoding: "utf8",
      });
      expect(run.stderr).toContain("This database was used by a newer version");
      expect(run.status).toBe(NEWER_DATA);
      expect(existsSync(join(d, "last-run.json"))).toBe(false); // stopped before the backup step
      expect(existsSync(join(d, "backups"))).toBe(false);
    },
    testTimeout(30_000),
  );
});
