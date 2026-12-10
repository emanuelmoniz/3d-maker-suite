import type { QuoteStatus } from "../schemas/cost.ts";

/**
 * How a quote's status moves by itself (6.5.0 Step 6c). Days are `YYYY-MM-DD` in the server's
 * local time (`localDay`); a quote without Valid until never expires. Accepted and Canceled stick:
 * nothing but the user moves them.
 */

/** Valid until has passed: the day after it has begun. */
export const quotePastDate = (validUntil: string | null, today: string) =>
  !!validUntil && validUntil < today;

/** What a quote has earned by what happened to it: an order, else a send, else nothing. */
export const earnedQuoteStatus = (has: { order: boolean; send: boolean }): QuoteStatus =>
  has.order ? "accepted" : has.send ? "sent" : "open";

/** A new quote with no status given: Open, or Expired when its date has already passed. */
export const newQuoteStatus = (validUntil: string | null, today: string): QuoteStatus =>
  quotePastDate(validUntil, today) ? "expired" : "open";

/**
 * Valid until was changed (and the status wasn't set in the same save): an Expired quote with a
 * date today or later goes back to what it earned; an Open or Sent one with a past date expires.
 */
export function quoteStatusOnDateChange(
  status: QuoteStatus,
  validUntil: string | null,
  today: string,
  earned: () => QuoteStatus,
): QuoteStatus {
  const past = quotePastDate(validUntil, today);
  if (status === "expired") return past ? status : earned();
  if ((status === "open" || status === "sent") && past) return "expired";
  return status;
}

/** It was emailed: Open becomes Sent; so does Expired while its date holds. The rest stay. */
export const quoteStatusOnSend = (
  status: QuoteStatus,
  validUntil: string | null,
  today: string,
): QuoteStatus =>
  status === "open" || (status === "expired" && !quotePastDate(validUntil, today))
    ? "sent"
    : status;

/** An order was made from it: Accepted, unless it was Canceled. */
export const quoteStatusOnOrder = (status: QuoteStatus): QuoteStatus =>
  status === "canceled" ? status : "accepted";
