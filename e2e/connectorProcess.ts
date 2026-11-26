// A real connector (apps/connector, from source) for the e2e specs that pair one with the test's hub.
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { testTimeout } from "../test-timeout.ts";
import { expect } from "./fixtures.ts";

export const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });

/**
 * The connector on a free port, in a folder of its own. Its home and app-data folders are in there
 * too, with a hub `config.json` naming the connector's own port: so it never finds a hub running on
 * this PC (one hub per machine) and never touches the real sync folder.
 */
export async function startConnector(args: string[]) {
  const root = mkdtempSync(join(tmpdir(), "3dms-connector-"));
  const port = await freePort();
  const env = {
    ...process.env,
    APP_DATA_DIR: join(root, "data"),
    APPDATA: join(root, "appdata"),
    XDG_DATA_HOME: join(root, "xdg"),
    HOME: join(root, "home"),
    USERPROFILE: join(root, "home"),
  };
  mkdirSync(env.APP_DATA_DIR, { recursive: true });
  writeFileSync(join(env.APP_DATA_DIR, "config.json"), JSON.stringify({ port }));
  for (const hubDir of [
    join(env.APPDATA, "3d-maker-suite"),
    join(env.XDG_DATA_HOME, "3d-maker-suite"),
    join(env.HOME, "Library", "Application Support", "3d-maker-suite"),
  ]) {
    mkdirSync(hubDir, { recursive: true });
    writeFileSync(join(hubDir, "config.json"), JSON.stringify({ port }));
  }
  const proc: ChildProcess = spawn(process.execPath, ["src/main.ts", ...args], {
    cwd: join(import.meta.dirname, "..", "apps", "connector"),
    env,
    stdio: "ignore",
  });
  const url = `http://127.0.0.1:${port}`;
  await expect
    .poll(
      () =>
        fetch(`${url}/api/health`).then(
          (r) => r.ok,
          () => false,
        ),
      {
        timeout: testTimeout(30_000, 0),
      },
    )
    .toBe(true);
  return {
    url,
    stop: async () => {
      const exited = new Promise((r) => (proc.exitCode !== null ? r(null) : proc.once("exit", r)));
      proc.kill();
      await exited;
      rmSync(root, { recursive: true, force: true });
    },
  };
}
