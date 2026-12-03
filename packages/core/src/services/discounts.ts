import { type Discount, type Discounts, NO_DISCOUNT, QUOTE_TARGETS } from "../schemas/discounts.ts";

const same = (a: Discount, b: Discount) =>
  a.on === b.on && a.type === b.type && a.value === b.value;

/** Whether a client has a default discount: a switch on, on either target. */
export const hasDiscount = (d: Discounts | null | undefined): d is Discounts =>
  !!d && QUOTE_TARGETS.some((t) => d[t].on);

/** Whether any target of `current` is a discount the client gives by default. */
export const fromClient = (current: Discounts, client: Discounts | null | undefined) =>
  !!client && QUOTE_TARGETS.some((t) => client[t].on && same(current[t], client[t]));

/**
 * A quote's discounts after another client is picked (6.4.0 Step 21c). A client with a default
 * replaces both. Without one (or no client), a target still exactly the previous client's is
 * cleared; one typed or changed by hand stays.
 */
export function discountsForClient(
  current: Discounts,
  previous: Discounts | null | undefined,
  next: Discounts | null | undefined,
): Discounts {
  if (hasDiscount(next)) return next;
  const kept = (t: (typeof QUOTE_TARGETS)[number]) =>
    previous?.[t].on && same(current[t], previous[t]) ? NO_DISCOUNT : current[t];
  return { production: kept("production"), labour: kept("labour") };
}
