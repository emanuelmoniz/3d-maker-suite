import { expect, test } from "vitest";
import {
  decimalText,
  formatBytes,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDuration,
  formatEnergy,
  formatRelative,
  formatWeight,
  from12h,
  parseDateText,
  parseDecimal,
  setDateTimePrefs,
  to12h,
  typedDecimal,
} from "./format.ts";

test("formats base units for the en locale", () => {
  expect(formatWeight(850)).toBe("850 g");
  expect(formatWeight(12.34)).toBe("12 g");
  expect(formatWeight(1250)).toBe("1,250 g");
  expect(formatDuration(7500)).toBe("2h 5m");
  expect(formatDuration(45)).toBe("45s");
  expect(formatDuration(7200)).toBe("2h");
  expect(formatCurrency(12.5)).toBe("€12.50");
  expect(formatEnergy(1.234)).toBe("1.23 kWh");
  // Disks and memory: steps of 1024, as Explorer and Task Manager.
  expect(formatBytes(16 * 1024 ** 3)).toBe("16 GB");
  expect(formatBytes(7.44 * 1024 ** 3)).toBe("7.4 GB");
  expect(formatBytes(476 * 1024 ** 3)).toBe("476 GB");
  expect(formatBytes(1.8 * 1024 ** 4)).toBe("1.8 TB");
});

test("dates default to YYYY/MM/DD 24h and follow the preferences", () => {
  const d = new Date(2026, 2, 5, 14, 30);
  expect(formatDateTime(d)).toBe("2026/03/05 14:30");
  setDateTimePrefs({ dateFormat: "DD.MM.YYYY", timeFormat: "12h" });
  expect(formatDate(d)).toBe("05.03.2026");
  expect(formatDateTime(d)).toMatch(/^05\.03\.2026 2:30\sPM$/);
  setDateTimePrefs({ dateFormat: "YYYY/MM/DD", timeFormat: "24h" });
});

test("hours map between the 24- and 12-hour clock", () => {
  expect([0, 1, 11, 12, 13, 23].map(to12h)).toEqual([
    { hour: 12, pm: false },
    { hour: 1, pm: false },
    { hour: 11, pm: false },
    { hour: 12, pm: true },
    { hour: 1, pm: true },
    { hour: 11, pm: true },
  ]);
  for (let h = 0; h < 24; h++) expect(from12h(to12h(h).hour, to12h(h).pm)).toBe(h);
});

test("relative times use the largest whole unit", () => {
  const now = Date.UTC(2026, 9, 22, 12);
  const ago = (s: number) => formatRelative(now - s * 1000, now);
  expect(ago(20)).toBe("now");
  expect(ago(5 * 60)).toBe("5 min. ago");
  expect(ago(2 * 3600 + 59 * 60)).toBe("2 hr. ago");
  expect(ago(86400)).toBe("yesterday");
  expect(ago(400 * 86400)).toBe("last yr.");
});

test("number fields show and take a comma decimal", () => {
  expect(decimalText(12.5)).toBe("12,5");
  expect(decimalText(1234)).toBe("1234");
  expect(typedDecimal("12.5")).toBe("12,5");
  expect(typedDecimal("12,")).toBe("12,");
  expect(typedDecimal(",5")).toBe(",5");
  expect(typedDecimal("")).toBe("");
  expect(typedDecimal("1,2,3")).toBeNull();
  expect(typedDecimal("a")).toBeNull();
  expect(typedDecimal("-1")).toBeNull();
  expect(typedDecimal("1.234,56")).toBeNull();
  expect(parseDecimal("0,5")).toBe(0.5);
  expect(parseDecimal(",5")).toBe(0.5);
  expect(parseDecimal("")).toBeNull();
  expect(parseDecimal(",")).toBeNull();
});

test("parseDateText reads the saved format and rejects impossible days", () => {
  setDateTimePrefs({ dateFormat: "DD/MM/YYYY", timeFormat: "24h" });
  expect(parseDateText("05/03/2026")).toBe("2026-03-05");
  expect(parseDateText("5.3.2026")).toBe("2026-03-05");
  expect(parseDateText("31/02/2026")).toBeNull();
  expect(parseDateText("2026-03-05")).toBeNull();
  setDateTimePrefs({ dateFormat: "MM/DD/YYYY", timeFormat: "24h" });
  expect(parseDateText("03/05/2026")).toBe("2026-03-05");
  setDateTimePrefs({ dateFormat: "YYYY/MM/DD", timeFormat: "24h" });
});
