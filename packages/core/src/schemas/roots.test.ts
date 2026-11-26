import { describe, expect, it } from "vitest";
import { devicePathIn, devicePathMoved } from "./roots.ts";

describe("devicePathIn", () => {
  it("compares Windows paths in any case and separator", () => {
    expect(devicePathIn("D:\\Models", "d:\\models\\Acme")).toBe(true);
    expect(devicePathIn("D:\\Models\\", "D:/Models")).toBe(true);
    expect(devicePathIn("D:\\", "D:\\Models")).toBe(true);
    expect(devicePathIn("\\\\nas\\share", "\\\\NAS\\Share\\x")).toBe(true);
  });

  it("refuses a sibling that only shares a prefix", () => {
    expect(devicePathIn("D:\\Mod", "D:\\Models")).toBe(false);
    expect(devicePathIn("/srv/mod", "/srv/models")).toBe(false);
  });

  it("is case-sensitive on posix", () => {
    expect(devicePathIn("/srv/models", "/srv/models/a")).toBe(true);
    expect(devicePathIn("/srv/models", "/srv/Models/a")).toBe(false);
    expect(devicePathIn("/", "/home")).toBe(true);
  });
});

describe("devicePathMoved", () => {
  it("keeps the place inside the folder", () => {
    expect(devicePathMoved("C:\\3D", "D:\\3D", "C:\\3D\\Acme\\Parts")).toBe("D:\\3D\\Acme\\Parts");
    expect(devicePathMoved("C:\\3D\\", "D:\\", "c:\\3d\\Acme")).toBe("D:\\Acme");
    expect(devicePathMoved("C:\\3D", "D:\\3D", "C:\\3D")).toBe("D:\\3D");
  });

  it("takes the new folder's separators", () => {
    expect(devicePathMoved("C:\\3D", "/Users/me/3D", "C:\\3D\\Acme\\Parts")).toBe(
      "/Users/me/3D/Acme/Parts",
    );
    expect(devicePathMoved("/srv/3d", "E:\\3D", "/srv/3d/Acme")).toBe("E:\\3D\\Acme");
    expect(devicePathMoved("/srv/3d", "/", "/srv/3d/Acme")).toBe("/Acme");
  });
});
