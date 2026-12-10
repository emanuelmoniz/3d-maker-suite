import {
  type DocumentColor,
  type DocumentValue,
  fillTemplate,
  formatMinorIn,
  formatNumberIn,
  formatPercentIn,
  type UNIT_SYSTEMS,
} from "@3d-maker-suite/core";

/**
 * How a document writes its values (6.5.0 Step 6): the user's language, currency and units, and
 * the words the type's labels give for a quantity of hours ("{{hours}} h") and a tax a price holds
 * ("{{percent}} incl."). Units (g, oz, m, ft, h, min) come from `Intl`, like the app's own formats.
 */
export interface ValueFormat {
  locale: string;
  currency: string;
  /** Weights in grams or ounces, lengths in metres or feet (6.5.0 Step 9). */
  units: (typeof UNIT_SYSTEMS)[number];
  hours: string;
  taxIncluded: string;
}

const GRAMS_PER_OUNCE = 28.349523125;
const METRES_PER_FOOT = 0.3048;

/** Exactly `digits` decimals when they are set, else up to `max`. */
const digitsOf = (decimals: number | null, max: number): Intl.NumberFormatOptions =>
  decimals == null
    ? { maximumFractionDigits: max }
    : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };

// Narrow, as the app writes them ("120g"); feet short, as narrow writes a prime ("11.3′").
const unit = (locale: string, n: number, u: string, digits: Intl.NumberFormatOptions) =>
  formatNumberIn(locale, n, {
    style: "unit",
    unit: u,
    unitDisplay: u === "foot" ? "short" : "narrow",
    ...digits,
  });

/** Seconds as "2h 5m", as the app writes print times; under a minute, seconds. */
function duration(locale: string, seconds: number) {
  const s = Math.round(Math.abs(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts = [
    h ? unit(locale, h, "hour", {}) : "",
    m || (!h && s >= 60) ? unit(locale, m, "minute", {}) : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : unit(locale, s, "second", {});
}

/** "PLA, PETG": a list as the language writes one, without "and". */
const list = (locale: string, items: string[]) =>
  new Intl.ListFormat(locale, { style: "short", type: "unit" }).format(items);

const colorText = (c: DocumentColor) => c.name ?? c.hex ?? "";

/**
 * A cell's value in words; empty for none. `decimals` (a lines table column's, 6.5.0 Step 9) fixes
 * the decimals of a number, money, percent, weight or length, and writes a duration in hours.
 */
export function formatValue(
  v: DocumentValue | null,
  f: ValueFormat,
  decimals: number | null = null,
): string {
  if (!v) return "";
  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  const imperial = f.units === "imperial";
  switch (v.kind) {
    case "text":
      return v.value;
    case "number":
      return v.hours
        ? fill(f.hours, { hours: formatNumberIn(f.locale, v.value, digitsOf(decimals, 2)) })
        : formatNumberIn(f.locale, v.value, digitsOf(decimals, 3));
    case "money":
      return decimals == null
        ? formatMinorIn(f.locale, v.value, f.currency)
        : formatNumberIn(f.locale, v.value / 100, {
            style: "currency",
            currency: f.currency,
            ...digitsOf(decimals, decimals),
          });
    case "percent": {
      const percent =
        decimals == null
          ? formatPercentIn(f.locale, v.value)
          : formatNumberIn(f.locale, v.value / 100, { style: "percent", ...digitsOf(decimals, 0) });
      return v.included ? fill(f.taxIncluded, { percent }) : percent;
    }
    case "duration":
      return decimals == null
        ? duration(f.locale, v.value)
        : fill(f.hours, {
            hours: formatNumberIn(f.locale, v.value / 3600, digitsOf(decimals, decimals)),
          });
    case "weight":
      return imperial
        ? unit(f.locale, v.value / GRAMS_PER_OUNCE, "ounce", digitsOf(decimals, 1))
        : unit(f.locale, v.value, "gram", digitsOf(decimals, 0));
    case "length":
      return imperial
        ? unit(f.locale, v.value / METRES_PER_FOOT, "foot", digitsOf(decimals, 1))
        : unit(f.locale, v.value, "meter", digitsOf(decimals, 2));
    case "list":
      return list(f.locale, v.value);
    case "colors":
      return list(f.locale, v.value.map(colorText).filter(Boolean));
  }
}
