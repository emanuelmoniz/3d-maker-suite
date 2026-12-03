import { describe, expect, it } from "vitest";
import { addDays, formatDayIn, formatMinorIn, formatPercentIn } from "./format.ts";

describe("format", () => {
  it("money from minor units in the locale", () => {
    expect(formatMinorIn("en", 12345, "EUR")).toBe("€123.45");
    expect(formatMinorIn("pt-PT", 12345, "EUR").replace(/\s/g, " ")).toBe("123,45 €");
    expect(formatMinorIn("en", -500, "USD")).toBe("-$5.00");
  });

  it("percent with up to three decimals", () => {
    expect(formatPercentIn("en", 23)).toBe("23%");
    expect(formatPercentIn("en", 12.345)).toBe("12.345%");
  });

  it("a day in the saved date format, the same in every time zone", () => {
    expect(formatDayIn("en", "DD/MM/YYYY", "2027-01-02")).toBe("02/01/2027");
    expect(formatDayIn("en", "YYYY-MM-DD", "2027-01-02")).toBe("2027-01-02");
  });

  it("adds calendar days across months, years and summer time", () => {
    expect(addDays("2026-12-03", 30)).toBe("2027-01-02");
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});
