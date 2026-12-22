// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { brandMark, tintedIcon } from "./branding.ts";

describe("brandMark", () => {
  it.each([
    [{ logo: "/api/branding/logo?v=1", showName: true }, "logo+name"],
    [{ logo: "/api/branding/logo?v=1", showName: false }, "logo"],
    [{ logo: undefined, showName: true }, "icon+name"],
    [{ logo: undefined, showName: false }, "wordmark"],
    // A missing version is no logo, whatever the name switch says.
    [{ logo: null, showName: false }, "wordmark"],
  ])("%j shows %s", (input, mark) => {
    expect(brandMark(input)).toBe(mark);
  });
});

describe("tintedIcon", () => {
  const prefix = "data:image/svg+xml,";
  it("swaps the icon's color, in a data URL", () => {
    const out = tintedIcon('<path style="fill: #4ba09d;"/>', "#9d4b5a");
    expect(out.startsWith(prefix)).toBe(true);
    expect(decodeURIComponent(out.slice(prefix.length))).toBe('<path style="fill: #9d4b5a;"/>');
  });
  it("swaps the uppercase color too", () => {
    const out = tintedIcon('<path style="fill: #4BA09D;"/>', "#9d4b5a");
    expect(decodeURIComponent(out.slice(prefix.length))).toBe('<path style="fill: #9d4b5a;"/>');
  });
});
