import type { DateFormat } from "./schemas/preferences.ts";

// Locale-aware formatting shared by the web app (its `lib/format.ts` passes the UI language) and the
// server (the quote document, in the language of whoever makes it).

export const formatNumberIn = (locale: string, n: number, opts?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(locale, opts).format(n);

/** `amount` in major units (12.5 EUR). */
export const formatCurrencyIn = (locale: string, amount: number, currency: string) =>
  formatNumberIn(locale, amount, { style: "currency", currency });

/** Minor units (1250) as money (12.50 EUR). */
export const formatMinorIn = (locale: string, minor: number, currency: string) =>
  formatCurrencyIn(locale, minor / 100, currency);

/** 23 → "23%", with up to the three decimals a tax can have. */
export const formatPercentIn = (locale: string, percent: number) =>
  formatNumberIn(locale, percent / 100, { style: "percent", maximumFractionDigits: 3 });

/** A moment in the saved date format ("DD/MM/YYYY"), with the locale's digits, in local time. */
export function formatDateIn(locale: string, dateFormat: DateFormat, d: Date | string | number) {
  const parts = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(d));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return dateFormat
    .replace("YYYY", get("year"))
    .replace("MM", get("month"))
    .replace("DD", get("day"));
}

/** A day ("2026-12-03") in the saved date format; noon UTC, so no time zone moves it a day. */
export const formatDayIn = (locale: string, dateFormat: DateFormat, day: string) =>
  formatDateIn(locale, dateFormat, `${day}T12:00:00Z`);

/** "YYYY-MM-DD" plus whole days, as a calendar day (no time zone or summer time in between). */
export function addDays(day: string, days: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
