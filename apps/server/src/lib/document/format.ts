import {
  type DocumentColor,
  type DocumentValue,
  fillTemplate,
  formatMinorIn,
  formatNumberIn,
  formatPercentIn,
} from "@3d-maker-suite/core";

/**
 * How a document writes its values (6.5.0 Step 6): the user's language and currency, and the
 * words the type's labels give for a quantity of hours ("{{hours}} h") and a tax a price holds
 * ("{{percent}} incl."). Units (g, m, h, min) come from `Intl`, like the app's own formats.
 */
export interface ValueFormat {
  locale: string;
  currency: string;
  hours: string;
  taxIncluded: string;
}

const unit = (locale: string, n: number, u: string, digits = 0) =>
  formatNumberIn(locale, n, {
    style: "unit",
    unit: u,
    unitDisplay: "narrow",
    maximumFractionDigits: digits,
  });

/** Seconds as "2h 5m", as the app writes print times; under a minute, seconds. */
function duration(locale: string, seconds: number) {
  const s = Math.round(Math.abs(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts = [
    h ? unit(locale, h, "hour") : "",
    m || (!h && s >= 60) ? unit(locale, m, "minute") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : unit(locale, s, "second");
}

/** "PLA, PETG": a list as the language writes one, without "and". */
const list = (locale: string, items: string[]) =>
  new Intl.ListFormat(locale, { style: "short", type: "unit" }).format(items);

const colorText = (c: DocumentColor) => c.name ?? c.hex ?? "";

/** A cell's value in words; empty for none. */
export function formatValue(v: DocumentValue | null, f: ValueFormat): string {
  if (!v) return "";
  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  switch (v.kind) {
    case "text":
      return v.value;
    case "number":
      return v.hours
        ? fill(f.hours, {
            hours: formatNumberIn(f.locale, v.value, { maximumFractionDigits: 2 }),
          })
        : formatNumberIn(f.locale, v.value);
    case "money":
      return formatMinorIn(f.locale, v.value, f.currency);
    case "percent":
      return v.included
        ? fill(f.taxIncluded, { percent: formatPercentIn(f.locale, v.value) })
        : formatPercentIn(f.locale, v.value);
    case "duration":
      return duration(f.locale, v.value);
    case "weight":
      return unit(f.locale, v.value, "gram");
    case "length":
      return unit(f.locale, v.value, "meter", 2);
    case "list":
      return list(f.locale, v.value);
    case "colors":
      return list(f.locale, v.value.map(colorText).filter(Boolean));
  }
}
