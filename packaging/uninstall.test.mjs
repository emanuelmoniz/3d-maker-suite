// `install.sh --uninstall` on a temp HOME (6.3.0 Step 7c). macOS and Linux only: it's a sh script.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const mac = process.platform === "darwin";
let home;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "uninstall-"));
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

/** An installed product under `home`, with every entry an install makes, and its data and sync folders. */
function install(id, name) {
  const data = mac
    ? join(home, "Library", "Application Support", id)
    : join(home, ".local", "share", id);
  const dir = join(data, "install");
  mkdirSync(join(dir, "node", "bin"), { recursive: true });
  symlinkSync(process.execPath, join(dir, "node", "bin", "node"));
  writeFileSync(join(dir, "product.json"), JSON.stringify({ id, name }));
  copyFileSync(join(import.meta.dirname, "install.sh"), join(dir, "install.sh"));
  // What the connector's own `--unpair` would do: leave a mark.
  writeFileSync(
    join(dir, "launcher.mjs"),
    `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(join(home, "unpaired"))}, process.argv.slice(2).join(" "));`,
  );
  writeFileSync(join(data, "state.json"), "{}");
  const entries = [
    join(home, ".local", "share", "applications", `${id}.desktop`),
    join(home, ".config", "autostart", `${id}.desktop`),
    join(home, ".config", "systemd", "user", `${id}.service`),
    join(
      home,
      "Library",
      "LaunchAgents",
      `${id === "3d-maker-suite" ? "com.3dmakersuite.login" : "com.3dmakersuite.connector.login"}.plist`,
    ),
  ];
  for (const f of entries) {
    mkdirSync(join(f, ".."), { recursive: true });
    writeFileSync(f, "x");
  }
  const sync = join(home, "3D Maker Suite");
  // A second install in one test finds the folder the first uninstall kept.
  mkdirSync(sync, { recursive: true });
  writeFileSync(join(sync, "model.3mf"), "x");
  return { data, dir, entries, sync, script: join(dir, "install.sh") };
}

const run = (script, ...args) =>
  spawnSync("sh", [script, "--uninstall", "--yes", ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: home,
      XDG_DATA_HOME: join(home, ".local", "share"),
      XDG_CONFIG_HOME: join(home, ".config"),
      APP_DATA_DIR: "",
    },
  });

describe.skipIf(process.platform === "win32")("install.sh --uninstall", () => {
  it("removes the program and every entry, unpairs the connector, and keeps data and sync folders", () => {
    const c = install("3d-maker-suite-connector", "3D Maker Suite Connector");
    const done = run(c.script);
    expect(done.status, done.stderr).toBe(0);
    for (const f of [
      c.dir,
      ...c.entries.filter((e) => e.endsWith(".desktop") || e.endsWith(".service")),
    ])
      expect(existsSync(f), f).toBe(false);
    if (mac) expect(existsSync(c.entries[3])).toBe(false);
    expect(existsSync(join(home, "unpaired"))).toBe(true);
    expect(existsSync(join(c.data, "state.json"))).toBe(true);
    expect(existsSync(join(c.sync, "model.3mf"))).toBe(true);
  });

  it("deletes the data and the sync folder only when asked", () => {
    const c = install("3d-maker-suite-connector", "3D Maker Suite Connector");
    expect(run(c.script, "--delete-data").status).toBe(0);
    expect(existsSync(c.data)).toBe(false);
    expect(existsSync(c.sync)).toBe(true);

    const d = install("3d-maker-suite-connector", "3D Maker Suite Connector");
    expect(run(d.script, "--delete-sync").status).toBe(0);
    expect(existsSync(d.sync)).toBe(false);
    expect(existsSync(d.data)).toBe(true);
  });

  it("removes the app the same way, never unpairs, and leaves a sync folder alone", () => {
    const a = install("3d-maker-suite", "3D Maker Suite");
    const done = run(a.script, "--delete-data", "--delete-sync");
    expect(done.status, done.stderr).toBe(0);
    expect(existsSync(a.data)).toBe(false);
    expect(existsSync(join(home, "unpaired"))).toBe(false);
    expect(existsSync(a.sync)).toBe(true); // the connector's folder, not the app's
  });

  it("removes the app's Start at login entry also when XDG_CONFIG_HOME is elsewhere (6.3.0 Step 8f)", () => {
    const a = install("3d-maker-suite", "3D Maker Suite");
    const done = spawnSync("sh", [a.script, "--uninstall", "--yes"], {
      encoding: "utf8",
      env: {
        ...process.env,
        HOME: home,
        XDG_DATA_HOME: join(home, ".local", "share"),
        XDG_CONFIG_HOME: join(home, "xdg"),
        APP_DATA_DIR: "",
      },
    });
    expect(done.status, done.stderr).toBe(0);
    expect(existsSync(a.entries[1])).toBe(false); // ~/.config/autostart, where autostart.ts writes it
  });

  it("refuses an unknown flag", () => {
    const c = install("3d-maker-suite-connector", "3D Maker Suite Connector");
    expect(
      spawnSync("sh", [c.script, "--uninstall", "--nope"], { env: { ...process.env, HOME: home } })
        .status,
    ).toBe(2);
    expect(existsSync(c.dir)).toBe(true);
  });
});
