import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "@3d-maker-suite/db";
import { describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import {
  connectorAddress,
  dataDir,
  linkBase,
  loadConfig,
  readSavedConfig,
  writeSavedConfig,
} from "./config.ts";
import { savedPublicUrl, savePublicUrl, syncPublicUrl } from "./lib/publicUrl.ts";
import { uninstallKind } from "./routes/serverConfig.ts";

describe("config", () => {
  it("binds to loopback on 4300 by default", () => {
    const APP_DATA_DIR = mkdtempSync(join(tmpdir(), "cfg-"));
    expect(loadConfig({ APP_DATA_DIR }, [])).toMatchObject({ host: "127.0.0.1", port: 4300 });
  });
  it("APP_DATA_DIR overrides the OS default", () => {
    expect(dataDir({ APP_DATA_DIR: "/x" }, "win32")).toBe("/x");
  });
  it("uses XDG on linux", () => {
    expect(dataDir({ XDG_DATA_HOME: "/xdg" }, "linux")).toBe(join("/xdg", "3d-maker-suite"));
  });

  describe("APP_ALLOWED_HOSTS", () => {
    const hosts = (v?: string) =>
      loadConfig({ APP_DATA_DIR: mkdtempSync(join(tmpdir(), "cfg-")), APP_ALLOWED_HOSTS: v }, [])
        .allowedHosts;

    it("trims, lowercases, dedupes and drops empties", () => {
      expect(hosts(" A.Example.com, b.test ,,a.example.com,[2001:db8::1],10.0.0.2")).toEqual([
        "a.example.com",
        "b.test",
        "[2001:db8::1]",
        "10.0.0.2",
      ]);
    });
    it("is empty when unset or blank", () => {
      expect(hosts()).toEqual([]);
      expect(hosts(" , ")).toEqual([]);
    });
    it.each(["*.example.com", "https://x", "x:443", "x/path", "2001:db8::1"])("rejects %s", (v) => {
      expect(() => hosts(v)).toThrow(/APP_ALLOWED_HOSTS/);
    });
  });

  describe("APP_TRUST_PROXY", () => {
    const trust = (v?: string) =>
      loadConfig({ APP_DATA_DIR: mkdtempSync(join(tmpdir(), "cfg-")), APP_TRUST_PROXY: v }, [])
        .trustProxy;

    it("takes the proxies' IPs/CIDRs, and is off when unset or blank", () => {
      expect(trust()).toBeUndefined();
      expect(trust(" , ")).toBeUndefined();
      expect(trust(" 127.0.0.1, 172.16.0.0/12,::1 ")).toEqual([
        "127.0.0.1",
        "172.16.0.0/12",
        "::1",
      ]);
    });
    it.each(["true", "1", "proxy.example", "10.0.0.0/33", "10.0.0.1/8/1"])("rejects %s", (v) => {
      expect(() => trust(v)).toThrow(/APP_TRUST_PROXY/);
    });
  });

  describe("host and port", () => {
    const dir = () => mkdtempSync(join(tmpdir(), "cfg-"));

    it("defaults to 127.0.0.1:4300", () => {
      expect(loadConfig({ APP_DATA_DIR: dir() }, [])).toMatchObject({
        host: "127.0.0.1",
        port: 4300,
        hostSource: "default",
        portSource: "default",
      });
    });
    it("reads the config file", () => {
      const d = dir();
      writeSavedConfig(d, { host: "0.0.0.0", port: 5000 });
      expect(loadConfig({ APP_DATA_DIR: d }, [])).toMatchObject({
        host: "0.0.0.0",
        port: 5000,
        hostSource: "file",
        portSource: "file",
      });
    });
    it("env beats the file, CLI beats env", () => {
      const d = dir();
      writeSavedConfig(d, { port: 5000 });
      const env = { APP_DATA_DIR: d, PORT: "6000", HOST: "10.0.0.2" };
      expect(loadConfig(env, [])).toMatchObject({
        port: 6000,
        portSource: "env",
        host: "10.0.0.2",
      });
      expect(loadConfig(env, ["--port", "7000", "--host=::1"])).toMatchObject({
        port: 7000,
        portSource: "cli",
        host: "::1",
        hostSource: "cli",
      });
    });
    it("rejects ports out of range", () => {
      for (const bad of ["0", "65536", "abc", "4300.5"])
        expect(() => loadConfig({ APP_DATA_DIR: dir() }, ["--port", bad])).toThrow(/Invalid port/);
      expect(() => loadConfig({ APP_DATA_DIR: dir(), PORT: "99999" }, [])).toThrow(/env/);
    });
    it("ignores a damaged config file and unknown flags", () => {
      const d = dir();
      writeSavedConfig(d, { port: 70000 });
      expect(loadConfig({ APP_DATA_DIR: d }, ["--other", "x"])).toMatchObject({ port: 4300 });
    });
    it("keeps the password with a non-loopback host", () => {
      expect(
        loadConfig({ APP_DATA_DIR: dir(), APP_PASSWORD: "pw" }, ["--host", "0.0.0.0"]),
      ).toMatchObject({ host: "0.0.0.0", password: "pw" });
    });
  });

  it("saves host/port through the API without changing the running values", async () => {
    const d = mkdtempSync(join(tmpdir(), "cfg-"));
    const config = loadConfig({ APP_DATA_DIR: d }, []);
    const app = await buildApp(openDb(":memory:"), false, d, { serverConfig: config });
    const patch = (payload: object) =>
      app.inject({ method: "PATCH", url: "/api/server-config", payload });
    expect((await patch({ port: 70000 })).statusCode).toBe(400);
    const res = (await patch({ port: 5000, host: "0.0.0.0" })).json();
    expect(res.saved).toEqual({ host: "0.0.0.0", port: 5000 });
    expect(res.effective).toMatchObject({ port: 4300, portSource: "default" });
    expect((await patch({ port: null })).json().saved).toEqual({ host: "0.0.0.0" });
  });

  it("stops through the API only when the host allows it", async () => {
    const d = mkdtempSync(join(tmpdir(), "cfg-"));
    const config = loadConfig({ APP_DATA_DIR: d }, []);
    const post = (app: Awaited<ReturnType<typeof buildApp>>) =>
      app.inject({ method: "POST", url: "/api/server-config/stop" });
    expect(
      (await post(await buildApp(openDb(":memory:"), false, d, { serverConfig: config })))
        .statusCode,
    ).toBe(404);
    const stop = vi.fn();
    const app = await buildApp(openDb(":memory:"), false, d, { serverConfig: config, stop });
    expect((await post(app)).statusCode).toBe(202);
    await vi.waitFor(() => expect(stop).toHaveBeenCalled());
  });

  it("Uninstall… removes an installed app, and only says how for Docker and source (6.3.0 Step 8f)", async () => {
    expect(uninstallKind(true, false, "docker")).toBe("docker");
    expect(uninstallKind(false, true, "bundle")).toBe("self");
    expect(uninstallKind(false, false, "bundle")).toBe("installer"); // installed before 6.3.0
    for (const t of ["git", "dev", "other"] as const)
      expect(uninstallKind(false, false, t)).toBe("source");

    const d = mkdtempSync(join(tmpdir(), "cfg-"));
    const serverConfig = loadConfig({ APP_DATA_DIR: d }, []);
    const stop = vi.fn();
    const start = vi.fn(async () => true);
    let removable = true;
    const app = await buildApp(openDb(":memory:"), false, d, {
      serverConfig,
      stop,
      removal: { removable: () => removable, start },
    });
    expect((await app.inject("/api/server-config/uninstall")).json()).toEqual({
      kind: "self",
      dataDir: d,
    });
    const post = (deleteData: boolean) =>
      app.inject({ method: "POST", url: "/api/server-config/uninstall", payload: { deleteData } });
    const done = await post(true);
    expect(done.statusCode).toBe(202);
    expect(start).toHaveBeenCalledWith({ deleteData: true });
    await vi.waitFor(() => expect(stop).toHaveBeenCalled());

    // It can't start: nothing stops.
    start.mockResolvedValueOnce(false);
    stop.mockClear();
    expect((await post(false)).statusCode).toBe(409);
    removable = false;
    expect((await post(false)).statusCode).toBe(409);
    expect(stop).not.toHaveBeenCalled();
    expect(start).toHaveBeenCalledTimes(2);
  });

  describe("the address connectors move to (6.3.0 Step 7b)", () => {
    const d = () => mkdtempSync(join(tmpdir(), "cfg-"));
    it("is the Public address for every connector, unless it uses that already", () => {
      const pub = "https://maker.example.com";
      const dir = d();
      const config = loadConfig({ APP_DATA_DIR: dir }, []);
      expect(connectorAddress(config, "http://192.168.1.10:4300", undefined)).toBeUndefined();
      expect(connectorAddress(config, "http://192.168.1.10:4300", pub)).toBe(
        "https://maker.example.com",
      );
      expect(connectorAddress(config, undefined, pub)).toBe("https://maker.example.com");
      expect(connectorAddress(config, pub, pub)).toBeUndefined();
      const env = loadConfig({ APP_DATA_DIR: dir, APP_PUBLIC_URL: "http://nas.lan/" }, []);
      expect(connectorAddress(env, pub, pub)).toBe("http://nas.lan");
    });
    it("without one, a saved port for the next restart, only for an address on the port in use", () => {
      const dir = d();
      const config = loadConfig({ APP_DATA_DIR: dir }, []);
      writeSavedConfig(dir, { port: 4400 });
      expect(connectorAddress(config, "http://192.168.1.10:4300", undefined)).toBe(
        "http://192.168.1.10:4400",
      );
      expect(connectorAddress(config, "http://[fe80::1]:4300/maker", undefined)).toBe(
        "http://[fe80::1]:4400/maker",
      );
      // Behind a reverse proxy, or on another port: not this port's address.
      expect(connectorAddress(config, "https://maker.example.com", undefined)).toBeUndefined();
      expect(connectorAddress(config, "http://192.168.1.10:8080", undefined)).toBeUndefined();
      expect(connectorAddress(config, undefined, undefined)).toBeUndefined();
      // Saved back to the port in use: nothing changes.
      writeSavedConfig(dir, { port: 4300 });
      expect(connectorAddress(config, "http://192.168.1.10:4300", undefined)).toBeUndefined();
      writeSavedConfig(dir, { port: 4400 });
      // A flag or env port wins at the restart; Docker maps its own port.
      expect(
        connectorAddress(
          loadConfig({ APP_DATA_DIR: dir }, ["--port", "4300"]),
          "http://h:4300",
          undefined,
        ),
      ).toBeUndefined();
      expect(
        connectorAddress(
          loadConfig({ APP_DATA_DIR: dir, PORT: "4300" }, []),
          "http://h:4300",
          undefined,
        ),
      ).toBeUndefined();
      const docker = loadConfig({ APP_DATA_DIR: dir, APP_INSTALL: "docker" }, []);
      expect(connectorAddress(docker, "http://h:4400", undefined)).toBeUndefined();
    });
  });

  describe("link address", () => {
    const d = () => mkdtempSync(join(tmpdir(), "cfg-"));
    const link = (
      env: Record<string, string>,
      argv: string[] = [],
      ips = ["192.168.1.5", "10.0.0.2"],
    ) => linkBase(loadConfig({ APP_DATA_DIR: d(), ...env }, argv), ips, undefined);

    it("1: the public address wins, env over saved, without a restart", () => {
      const dir = d();
      const config = loadConfig({ APP_DATA_DIR: dir }, ["--host", "0.0.0.0"]);
      expect(linkBase(config, ["1.1.1.1"], undefined)).toBe("http://1.1.1.1:4300");
      expect(linkBase(config, ["1.1.1.1"], "https://maker.example.com")).toBe(
        "https://maker.example.com",
      );
      const env = loadConfig({ APP_DATA_DIR: dir, APP_PUBLIC_URL: "http://nas.lan:80/" }, []);
      expect(linkBase(env, [], "https://maker.example.com")).toBe("http://nas.lan:80");
    });
    it("2: a specific host", () => {
      expect(link({ HOST: "10.0.0.9", PORT: "5000" })).toBe("http://10.0.0.9:5000");
    });
    it("3: a wildcard host takes the first detected IP; none in Docker", () => {
      expect(link({ HOST: "0.0.0.0" })).toBe("http://192.168.1.5:4300");
      expect(link({ HOST: "0.0.0.0" }, [], [])).toBeUndefined();
      expect(link({ HOST: "0.0.0.0", APP_INSTALL: "docker" })).toBeUndefined();
    });
    it("4: loopback is 127.0.0.1, no link behind a reverse proxy", () => {
      expect(link({})).toBe("http://127.0.0.1:4300");
      expect(link({ APP_ALLOWED_HOSTS: "maker.example.com" })).toBeUndefined();
    });
    it("refuses a non-http(s) address", async () => {
      expect(() => link({ APP_PUBLIC_URL: "ftp://x" })).toThrow(/APP_PUBLIC_URL/);
      const dir = d();
      const app = await buildApp(openDb(":memory:"), false, dir, {
        serverConfig: loadConfig({ APP_DATA_DIR: dir }, []),
      });
      const patch = (publicUrl: string | null) =>
        app.inject({ method: "PATCH", url: "/api/server-config", payload: { publicUrl } });
      for (const bad of ["ftp://x", "javascript:alert(1)", "maker.example.com", "http://"])
        expect((await patch(bad)).statusCode).toBe(400);
      const ok = (await patch("https://maker.example.com//")).json();
      expect(ok.saved.publicUrl).toBe("https://maker.example.com");
      expect(ok).toMatchObject({
        effective: { publicUrlSource: "file" },
        link: "https://maker.example.com",
      });
    });
  });

  describe("the Public address lives in the database, with a copy in config.json (6.3.0 Steps 8b, 8j)", () => {
    it("at start, a missing row takes the file's copy; a row wins and the file follows it", () => {
      const dir = mkdtempSync(join(tmpdir(), "cfg-"));
      const db = openDb(":memory:");
      writeSavedConfig(dir, { host: "0.0.0.0", port: 4400, publicUrl: "https://old.example.com" });
      syncPublicUrl(db, dir);
      expect(savedPublicUrl(db)).toBe("https://old.example.com");
      expect(readSavedConfig(dir)).toEqual({
        host: "0.0.0.0",
        port: 4400,
        publicUrl: "https://old.example.com",
      });
      // A restored backup's row is not overwritten by this machine's file.
      savePublicUrl(db, dir, "https://new.example.com");
      writeSavedConfig(dir, { port: 4400, publicUrl: "https://stale.example.com" });
      syncPublicUrl(db, dir);
      expect(savedPublicUrl(db)).toBe("https://new.example.com");
      expect(readSavedConfig(dir)).toEqual({ port: 4400, publicUrl: "https://new.example.com" });
      // Neither: nothing is written.
      const empty = openDb(":memory:");
      const none = mkdtempSync(join(tmpdir(), "cfg-"));
      syncPublicUrl(empty, none);
      expect(savedPublicUrl(empty)).toBeUndefined();
      expect(readSavedConfig(none)).toEqual({});
    });

    it("saves to both, clears both, keeps the port; APP_PUBLIC_URL still wins", async () => {
      const dir = mkdtempSync(join(tmpdir(), "cfg-"));
      const db = openDb(":memory:");
      const app = await buildApp(db, false, dir, {
        serverConfig: loadConfig({ APP_DATA_DIR: dir }, []),
      });
      const patch = (payload: object) =>
        app.inject({ method: "PATCH", url: "/api/server-config", payload });
      await patch({ port: 4400 });
      await patch({ publicUrl: "https://maker.example.com" });
      expect(savedPublicUrl(db)).toBe("https://maker.example.com");
      expect(readSavedConfig(dir)).toEqual({ port: 4400, publicUrl: "https://maker.example.com" });
      await patch({ port: 4500 }); // a port save keeps the copy
      expect(readSavedConfig(dir)).toEqual({ port: 4500, publicUrl: "https://maker.example.com" });
      expect((await patch({ publicUrl: null })).json().saved.publicUrl).toBeUndefined();
      expect(savedPublicUrl(db)).toBeUndefined();
      expect(readSavedConfig(dir)).toEqual({ port: 4500 });

      savePublicUrl(db, dir, "https://maker.example.com");
      const env = await buildApp(db, false, dir, {
        serverConfig: loadConfig({ APP_DATA_DIR: dir, APP_PUBLIC_URL: "http://nas.lan" }, []),
      });
      expect((await env.inject("/api/server-config")).json()).toMatchObject({
        effective: { publicUrl: "http://nas.lan", publicUrlSource: "env" },
        saved: { publicUrl: "https://maker.example.com" },
      });
    });
  });
});
