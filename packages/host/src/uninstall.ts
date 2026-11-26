import { existsSync } from "node:fs";
import { join } from "node:path";
import { launch } from "./launch.ts";

export type UninstallChoices = { deleteData?: boolean; deleteSync?: boolean };

/**
 * The command that removes an installed app or connector (6.3.0 Step 7c), or undefined when there is
 * nothing to run: a source or Docker install (no `home`), or an install older than this step, whose
 * folder has no `install.sh` yet. `home` is `APP_HOME_DIR`, the folder of launcher.mjs the launcher
 * passes on. macOS and Linux run `install.sh --uninstall`, which waits for `pid` to end; Windows runs
 * the installer's own uninstaller, silently, with the answers it would ask (setup.iss).
 */
export function uninstallCommand(
  home: string | undefined,
  { deleteData, deleteSync }: UninstallChoices,
  pid = process.pid,
  platform: NodeJS.Platform = process.platform,
  exists: (path: string) => boolean = existsSync,
) {
  if (!home) return undefined;
  if (platform === "win32") {
    const cmd = join(home, "unins000.exe");
    const yn = (v?: boolean) => (v ? "yes" : "no");
    return exists(cmd)
      ? {
          cmd,
          args: [
            "/VERYSILENT",
            "/SUPPRESSMSGBOXES",
            `/DELETEDATA=${yn(deleteData)}`,
            `/DELETESYNC=${yn(deleteSync)}`,
          ],
        }
      : undefined;
  }
  const script = join(home, "install.sh");
  return exists(script)
    ? {
        cmd: "sh",
        args: [
          script,
          "--uninstall",
          "--yes",
          "--wait-pid",
          String(pid),
          ...(deleteData ? ["--delete-data"] : []),
          ...(deleteSync ? ["--delete-sync"] : []),
        ],
      }
    : undefined;
}

/** Starts that command detached, so it outlives this process; false when there is none. */
export async function startUninstall(home: string | undefined, choices: UninstallChoices) {
  const run = uninstallCommand(home, choices);
  if (!run) return false;
  await launch(run.cmd, run.args);
  return true;
}
