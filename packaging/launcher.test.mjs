import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  beginPending,
  CRASH_RESET_MS,
  compareVersions,
  crashDelay,
  dataDir,
  exitCode,
  isHeadless,
  launchArgs,
  newest,
  nextFailures,
  product,
  relink,
  rotate,
  serverUrl,
  settle,
  takeHandoff,
  waitGone,
  writeLoader,
} from "./launcher.mjs";

describe("takeHandoff", () => {
  const at = () => {
    const root = mkdtempSync(join(tmpdir(), "handoff-"));
    return { install: join(root, "install"), dir: join(root, "data") };
  };

  it("moves the previous account's data in, over what this account had, and removes it", () => {
    const { install, dir } = at();
    mkdirSync(join(install, "handoff", "presets"), { recursive: true });
    writeFileSync(join(install, "handoff", "state.json"), '{"device":"d1"}');
    writeFileSync(join(install, "handoff", "secret.key"), "key");
    writeFileSync(join(install, "handoff", "presets", "a.json"), "{}");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "state.json"), '{"device":"old"}');
    writeFileSync(join(dir, "config.json"), '{"port":4301}');
    expect(takeHandoff(install, dir)).toBe(true);
    expect(readFileSync(join(dir, "state.json"), "utf8")).toBe('{"device":"d1"}');
    expect(readFileSync(join(dir, "secret.key"), "utf8")).toBe("key");
    expect(existsSync(join(dir, "presets", "a.json"))).toBe(true);
    expect(existsSync(join(dir, "config.json"))).toBe(true);
    expect(existsSync(join(install, "handoff"))).toBe(false);
  });

  it("does nothing without a handed over state", () => {
    const { install, dir } = at();
    expect(takeHandoff(install, dir)).toBe(false);
    mkdirSync(join(install, "handoff"), { recursive: true });
    expect(takeHandoff(install, dir)).toBe(false);
    expect(existsSync(dir)).toBe(false);
  });
});

describe("waitGone", () => {
  it("is true at once when nothing answers", async () => {
    expect(await waitGone("http://x/", 0, async () => false)).toBe(true);
  });
  it("is true once a program that still answers goes", async () => {
    let answers = 2;
    expect(await waitGone("http://x/", 5_000, async () => answers-- > 0)).toBe(true);
    expect(answers).toBe(-1);
  });
  it("is false while it still answers after the wait", async () => {
    expect(await waitGone("http://x/", 0, async () => true)).toBe(false);
  });
});

const install = (...versions) => {
  const dir = mkdtempSync(join(tmpdir(), "launcher-"));
  for (const v of versions) mkdirSync(join(dir, "versions", v), { recursive: true });
  return dir;
};

describe("newest", () => {
  it("orders like core's compareVersions", () => {
    expect(compareVersions("4.1.0-alpha.10", "4.1.0-alpha.9")).toBe(1);
    expect(compareVersions("4.1.0", "4.1.0-alpha.10")).toBe(1);
    expect(compareVersions("4.0.9", "4.1.0-alpha.1")).toBe(-1);
  });

  it("picks the highest finished folder", () => {
    const dir = install(
      "4.1.0-alpha.9",
      "4.1.0-alpha.10",
      "4.1.1.partial",
      "4.1.0-alpha.11.partial",
      "4.1.0-alpha.12.old",
      "4.0.2",
    );
    expect(newest(dir)?.version).toBe("4.1.0-alpha.10");
  });

  it("counts the version shipped inside the .app", () => {
    const dir = install("4.1.0");
    expect(newest(dir, { version: "4.1.1", app: "/app" })).toEqual({
      version: "4.1.1",
      app: "/app",
    });
    expect(newest(dir, { version: "4.0.0", app: "/app" })?.version).toBe("4.1.0");
  });

  it("finds nothing without versions/", () => {
    expect(newest(install())).toBeUndefined();
  });
});

describe("pending update or rollback", () => {
  /** An install with these versions, a data dir with an undo, and the server's pending.json. */
  const handOver = (versions, pending) => {
    const dir = install(...versions);
    const data = join(dir, "data");
    mkdirSync(join(data, "update-undo"), { recursive: true });
    writeFileSync(join(data, "update-undo", "manifest.json"), "{}");
    const p = {
      ...pending,
      backup: "update-1.zip",
      undo: join(data, "update-undo"),
      restoreDir: join(data, "restore-pending"),
    };
    mkdirSync(join(dir, ".update"));
    writeFileSync(join(dir, ".update", "pending.json"), JSON.stringify(p));
    const result = () => JSON.parse(readFileSync(join(dir, ".update", "result.json"), "utf8"));
    return { dir, data, result };
  };
  const update = { action: "update", fromVersion: "4.1.1", toVersion: "4.1.2" };
  const rollback = { action: "rollback", fromVersion: "4.1.0-alpha.2", toVersion: "4.1.0-alpha.1" };

  it("finds nothing without pending.json", () => {
    expect(beginPending(install("4.1.0"))).toBeNull();
  });

  it("a good update drops the undo and leftovers and keeps two versions", () => {
    const { dir, data, result } = handOver(["4.1.0", "4.1.1", "4.1.2", "4.1.3.partial"], update);
    const p = beginPending(dir);
    expect(newest(dir)?.version).toBe(p.toVersion);
    settle(dir, p, true);
    expect(readdirSync(join(dir, "versions")).sort()).toEqual(["4.1.1", "4.1.2"]);
    expect(existsSync(join(data, "update-undo"))).toBe(false);
    expect(existsSync(join(dir, ".update", "pending.json"))).toBe(false);
    expect(result()).toMatchObject({ ok: true, toVersion: "4.1.2" });
    expect(beginPending(dir)).toBeNull();
  });

  it("a failed update deletes the new version and stages the undo", () => {
    const { dir, data, result } = handOver(["4.1.1", "4.1.2"], update);
    settle(dir, beginPending(dir), false);
    expect(newest(dir)?.version).toBe("4.1.1");
    expect(existsSync(join(data, "restore-pending", "manifest.json"))).toBe(true);
    expect(existsSync(join(data, "update-undo"))).toBe(false);
    expect(result()).toMatchObject({ ok: false, failedStep: "start" });
  });

  it("a rollback hides the running version; failing puts it back", () => {
    const { dir, data } = handOver(["4.1.0-alpha.1", "4.1.0-alpha.2"], rollback);
    mkdirSync(join(data, "restore-pending"));
    const p = beginPending(dir);
    expect(newest(dir)?.version).toBe("4.1.0-alpha.1");
    expect(beginPending(dir)).toEqual(p); // after a crash: same again
    settle(dir, p, false);
    expect(newest(dir)?.version).toBe("4.1.0-alpha.2");
    expect(existsSync(join(data, "restore-pending", "manifest.json"))).toBe(true); // the undo
  });

  it("a good rollback deletes the newer version", () => {
    const { dir } = handOver(["4.1.0-alpha.1", "4.1.0-alpha.2"], rollback);
    settle(dir, beginPending(dir), true);
    expect(readdirSync(join(dir, "versions"))).toEqual(["4.1.0-alpha.1"]);
  });
});

describe("relink", () => {
  it("recreates the recorded links and keeps existing ones", () => {
    const app = install();
    mkdirSync(join(app, "packages", "core"), { recursive: true });
    writeFileSync(join(app, "packages", "core", "package.json"), '{"name":"core"}');
    writeFileSync(
      join(app, "links.json"),
      JSON.stringify([["node_modules/@3d-maker-suite/core", "../../packages/core"]]),
    );
    relink(app);
    relink(app); // a second start finds the link and leaves it
    const at = join(app, "node_modules", "@3d-maker-suite", "core");
    expect(lstatSync(at).isSymbolicLink()).toBe(true);
    expect(readFileSync(join(at, "package.json"), "utf8")).toBe('{"name":"core"}');
  });
});

describe("serverUrl", () => {
  it("follows flag > env > saved config > default", () => {
    const dir = install();
    expect(serverUrl(dir, {}, [])).toBe("http://127.0.0.1:4300/");
    writeFileSync(join(dir, "config.json"), '{"host":"0.0.0.0","port":5000}');
    expect(serverUrl(dir, {}, [])).toBe("http://127.0.0.1:5000/"); // wildcard -> loopback
    expect(serverUrl(dir, { PORT: "5100" }, [])).toBe("http://127.0.0.1:5100/");
    expect(serverUrl(dir, { PORT: "5100" }, ["--port", "5200", "--host", "::1"])).toBe(
      "http://[::1]:5200/",
    );
  });
});

describe("product", () => {
  it("is the app without product.json, and the connector with its own", () => {
    const here = install();
    expect(product(here)).toMatchObject({ id: "3d-maker-suite", app: "server", port: 4300 });
    const connector = { id: "3d-maker-suite-connector", name: "C", app: "connector", port: 4301 };
    writeFileSync(join(here, "product.json"), JSON.stringify(connector));
    const p = product(here);
    expect(p).toEqual(connector);
    expect(dataDir({ APPDATA: "A" }, "win32", p.id)).toBe(join("A", "3d-maker-suite-connector"));
    expect(serverUrl(here, {}, [], p.port)).toBe("http://127.0.0.1:4301/");
  });
});

describe("launchArgs", () => {
  it("takes --background out of the server's args", () => {
    expect(launchArgs([])).toEqual({ background: false, args: [] });
    expect(launchArgs(["--port", "4400", "--background"])).toEqual({
      background: true,
      args: ["--port", "4400"],
    });
  });
});

describe("writeLoader", () => {
  it("fills in the app's URL", () => {
    const out = join(install(), "starting.html");
    writeLoader(join(import.meta.dirname, "loader.html"), out, "http://[::1]:5200/");
    const html = readFileSync(out, "utf8");
    expect(html).toContain('const APP_URL = "http://[::1]:5200/";');
    expect(html).not.toContain("4300");
  });

  it("names the product", () => {
    const out = join(install(), "starting.html");
    writeLoader(join(import.meta.dirname, "loader.html"), out, "http://x/", "Connector");
    expect(readFileSync(out, "utf8")).toContain("<title>Starting Connector…</title>");
  });

  it("shows why the app stopped instead of waiting for it (6.3.0 Step 8c)", () => {
    const out = join(install(), "starting.html");
    const tpl = join(import.meta.dirname, "loader.html");
    writeLoader(tpl, out, "http://x/");
    expect(readFileSync(out, "utf8")).toContain('const STOPPED = "";');
    writeLoader(tpl, out, "http://x/", undefined, 'Install "1.1.0" </script>');
    expect(readFileSync(out, "utf8")).toContain(
      'const STOPPED = "Install \\"1.1.0\\" \\u003c/script>";',
    );
  });
});

describe("rotate", () => {
  it("moves a log over the limit to .1 and leaves a small one", () => {
    const file = join(install(), "server.log");
    writeFileSync(file, "x".repeat(10));
    rotate(file, 100);
    expect(existsSync(file)).toBe(true);
    rotate(file, 5);
    expect(existsSync(file)).toBe(false);
    expect(readFileSync(`${file}.1`, "utf8")).toHaveLength(10);
  });
});

describe("exitCode", () => {
  it("passes the program's own code on, 75 and 0 included", () => {
    expect(exitCode(0, null)).toBe(0);
    expect(exitCode(1, null)).toBe(1);
    expect(exitCode(75, null)).toBe(75);
  });

  it("reports a program killed by a signal as a crash, 128 plus the signal", () => {
    expect(exitCode(null, "SIGKILL")).toBe(137);
    expect(exitCode(null, "SIGSEGV")).toBe(139);
    expect(exitCode(null, "SIGTERM")).toBe(143);
  });

  it("calls the SIGTERM that follows the launcher's own SIGTERM a clean stop", () => {
    expect(exitCode(null, "SIGTERM", true)).toBe(0);
    expect(exitCode(null, "SIGKILL", true)).toBe(137);
  });
});

describe("headless restarts", () => {
  it("is headless with --headless or CONNECTOR_HEADLESS, as the connector reads it", () => {
    expect(isHeadless([], {})).toBe(false);
    expect(isHeadless(["--hub-url", "x", "--headless"], {})).toBe(true);
    expect(isHeadless([], { CONNECTOR_HEADLESS: "1" })).toBe(true);
    expect(isHeadless([], { CONNECTOR_HEADLESS: "TRUE" })).toBe(true);
    expect(isHeadless([], { CONNECTOR_HEADLESS: "off" })).toBe(false);
    expect(isHeadless([], { CONNECTOR_HEADLESS: "" })).toBe(false);
  });

  it("waits 5 s after a crash, doubling up to 5 min", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(crashDelay)).toEqual([
      5_000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000,
    ]);
    expect(crashDelay(50)).toBe(300_000);
  });

  it("starts over after a program that ran 10 minutes", () => {
    expect(nextFailures(0, 1_000)).toBe(1);
    expect(nextFailures(4, 1_000)).toBe(5);
    expect(nextFailures(4, CRASH_RESET_MS)).toBe(1);
  });
});
