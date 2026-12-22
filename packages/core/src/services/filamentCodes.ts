/**
 * The codes on a filament box, read and compared (ADR-0029). Pure: a scan hands over what the
 * camera read, these functions say what it is.
 */

/** A code as `parseCode` read it: a barcode (gtin), other text, or one that is not a code. */
export type ParsedCode =
  | { kind: "gtin"; code: string }
  | { kind: "other"; code: string }
  | { kind: "invalid" };

/**
 * The GS1 check digit of an 8, 12, 13 or 14 digit string (gtin): padded to 14 with zeros, the odd
 * positions from the left weigh 3 and the even 1; the code is right when the check
 * `(10 - sum of the first 13 % 10) % 10` is its last digit.
 */
export function gtinCheckOk(digits: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)) return false;
  const padded = digits.padStart(14, "0");
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(padded[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(padded[13]);
}

/**
 * An 8 digit UPC-E (number system 0 or 1) as its 12 digit UPC-A, `null` for anything else. The
 * 7th digit says how the manufacturer and check digits spread back out.
 */
export function upcEToUpcA(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [s, m1, m2, m3, m4, m5, d, c] = code;
  switch (d) {
    case "0":
    case "1":
    case "2":
      return `${s}${m1}${m2}${d}0000${m3}${m4}${m5}${c}`;
    case "3":
      return `${s}${m1}${m2}${m3}00000${m4}${m5}${c}`;
    case "4":
      return `${s}${m1}${m2}${m3}${m4}00000${m5}${c}`;
    default:
      return `${s}${m1}${m2}${m3}${m4}${m5}0000${d}${c}`;
  }
}

/**
 * What a scan's raw text is. A barcode (spaces and hyphens removed, 8, 12, 13 or 14 digits, check
 * digit right) is a `gtin`, stored padded to 14 digits; anything else readable (Code 128, a QR
 * code's text) is `other`, trimmed with inner runs of spaces made one. `format === "UPC-E"`
 * expands first. Empty or over 200 characters: `null`.
 */
export function parseCode(raw: string, format?: string): ParsedCode | null {
  let text = raw.trim();
  if (text.length === 0) return null;
  if (format === "UPC-E") {
    const expanded = upcEToUpcA(text);
    if (!expanded) return { kind: "invalid" };
    text = expanded;
  }
  const digits = text.replace(/[ -]/g, "");
  if (/^\d+$/.test(digits) && [8, 12, 13, 14].includes(digits.length)) {
    return gtinCheckOk(digits)
      ? { kind: "gtin", code: digits.padStart(14, "0") }
      : { kind: "invalid" };
  }
  if (text.length === 0 || text.length > 200) return null;
  return { kind: "other", code: text.replace(/ +/g, " ") };
}

/** A filament code (the OFD `article_number`) as compared: trimmed, upper case, spaces removed. */
export const articleKey = (raw: string) => raw.trim().toUpperCase().replace(/ +/g, "");
