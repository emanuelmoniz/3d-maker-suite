import { describe, expect, it } from "vitest";
import { formatValue, type ValueFormat } from "./format.ts";

const EN: ValueFormat = {
  locale: "en",
  currency: "EUR",
  units: "metric",
  hours: "{{hours}} h",
  taxIncluded: "{{percent}} incl.",
};
const PT: ValueFormat = { ...EN, locale: "pt-PT" };

describe("formatValue", () => {
  it("gives an empty string for no value", () => {
    expect(formatValue(null, EN)).toBe("");
  });

  it("writes text and numbers, with hours when asked for", () => {
    expect(formatValue({ kind: "text", value: "Frame" }, EN)).toBe("Frame");
    expect(formatValue({ kind: "number", value: 1234.5 }, EN)).toBe("1,234.5");
    expect(formatValue({ kind: "number", value: 1.5, hours: true }, EN)).toBe("1.5 h");
    expect(formatValue({ kind: "number", value: 4.333333, hours: true }, EN)).toBe("4.33 h");
  });

  it("writes money in the user's currency, and a percent with or without its tax included", () => {
    expect(formatValue({ kind: "money", value: 1107 }, EN)).toBe("€11.07");
    expect(formatValue({ kind: "percent", value: 23 }, EN)).toBe("23%");
    expect(formatValue({ kind: "percent", value: 23, included: true }, EN)).toBe("23% incl.");
  });

  it("writes durations the way the app writes print times", () => {
    expect(formatValue({ kind: "duration", value: 8100 }, EN)).toBe("2h 15m");
    expect(formatValue({ kind: "duration", value: 3600 }, EN)).toBe("1h");
    expect(formatValue({ kind: "duration", value: 600 }, EN)).toBe("10m");
    expect(formatValue({ kind: "duration", value: 45 }, EN)).toBe("45s");
  });

  it("writes weight and length in units", () => {
    expect(formatValue({ kind: "weight", value: 120.4 }, EN)).toBe("120g");
    expect(formatValue({ kind: "length", value: 3.456 }, EN)).toBe("3.46m");
  });

  it("writes weight and length in the user's units (6.5.0 Step 9)", () => {
    const US: ValueFormat = { ...EN, units: "imperial" };
    expect(formatValue({ kind: "weight", value: 120.4 }, US)).toBe("4.2oz");
    expect(formatValue({ kind: "length", value: 3.456 }, US)).toBe("11.3 ft");
    expect(formatValue({ kind: "weight", value: 120.4 }, US, 2)).toBe("4.25oz");
  });

  it("fixes the decimals a column asks for; a duration in hours then (6.5.0 Step 9)", () => {
    expect(formatValue({ kind: "number", value: 2 }, EN, 2)).toBe("2.00");
    expect(formatValue({ kind: "number", value: 1.5, hours: true }, EN, 0)).toBe("2 h");
    expect(formatValue({ kind: "money", value: 1107 }, EN, 0)).toBe("€11");
    expect(formatValue({ kind: "money", value: 1107 }, EN, 3)).toBe("€11.070");
    expect(formatValue({ kind: "percent", value: 23 }, EN, 1)).toBe("23.0%");
    expect(formatValue({ kind: "percent", value: 23, included: true }, EN, 0)).toBe("23% incl.");
    expect(formatValue({ kind: "weight", value: 120.4 }, EN, 1)).toBe("120.4g");
    expect(formatValue({ kind: "length", value: 3.456 }, EN, 0)).toBe("3m");
    expect(formatValue({ kind: "duration", value: 8100 }, EN, 2)).toBe("2.25 h");
  });

  it("writes lists and colours as the language lists them; a colour by name, else hex", () => {
    expect(formatValue({ kind: "list", value: ["PLA", "PETG"] }, EN)).toBe("PLA, PETG");
    expect(
      formatValue(
        {
          kind: "colors",
          value: [
            { name: "Black", hex: "#000000" },
            { name: null, hex: "#2f6fd6" },
            { name: null, hex: null },
          ],
        },
        EN,
      ),
    ).toBe("Black, #2f6fd6");
  });

  it("follows the locale", () => {
    expect(formatValue({ kind: "money", value: 1107 }, PT)).toContain("11,07");
    expect(formatValue({ kind: "money", value: 1107 }, PT)).toContain("€");
    expect(formatValue({ kind: "length", value: 3.456 }, PT)).toContain("3,46");
  });
});
