import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { uninstallCommand } from "./uninstall.ts";

const yes = () => true;
const no = () => false;
const home = join("/x", "install");

describe("uninstallCommand", () => {
  it("is nothing for a source or Docker install, or one with no script yet", () => {
    expect(uninstallCommand(undefined, {}, 1, "linux", yes)).toBeUndefined();
    expect(uninstallCommand(home, {}, 1, "linux", no)).toBeUndefined();
    expect(uninstallCommand(home, {}, 1, "win32", no)).toBeUndefined();
  });

  it("runs install.sh --uninstall on macOS and Linux, waiting for this process", () => {
    expect(uninstallCommand(home, {}, 42, "linux", yes)).toEqual({
      cmd: "sh",
      args: [join(home, "install.sh"), "--uninstall", "--yes", "--wait-pid", "42"],
    });
    expect(
      uninstallCommand(home, { deleteData: true, deleteSync: true }, 42, "darwin", yes)?.args,
    ).toEqual([
      join(home, "install.sh"),
      "--uninstall",
      "--yes",
      "--wait-pid",
      "42",
      "--delete-data",
      "--delete-sync",
    ]);
  });

  it("runs the installer's uninstaller silently on Windows, with the answers", () => {
    expect(uninstallCommand(home, { deleteData: true }, 1, "win32", yes)).toEqual({
      cmd: join(home, "unins000.exe"),
      args: ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/DELETEDATA=yes", "/DELETESYNC=no"],
    });
  });
});
