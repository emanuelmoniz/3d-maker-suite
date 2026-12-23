import { describe, expect, it } from "vitest";
import { accessoryName } from "./accessories";
import { printerName } from "./printers";

// A stand-in for i18next's t: the app's `{{number}}-{{name}}` form.
const t = ((_key: string, o: { number: string; name: string }) => `${o.number}-${o.name}`) as never;

describe("printer and accessory names", () => {
  it("show the number without leading zeros", () => {
    expect(printerName(t, { number: 2, name: "Bambu A1" })).toBe("2-Bambu A1");
    expect(accessoryName(t, { number: 1, name: "AMS lite" })).toBe("1-AMS lite");
  });
});
