import { z } from "zod";

/**
 * What a quote discounts and charges tax on (6.4.0 Steps 21 and 21b): `production` is the price
 * less labour (production cost, failure margin and markup) and the Production lines added by hand,
 * `labour` is hours × rate and the Labor lines added by hand.
 */
export const QUOTE_TARGETS = ["production", "labour"] as const;

/**
 * What a quote charges tax on (6.5.0 Step 12b): the discount targets, and `other`, the lines added
 * by hand as Other, final values with no discount. Also the kinds a line added by hand can be.
 */
export const QUOTE_TAX_TARGETS = [...QUOTE_TARGETS, "other"] as const;

export const DISCOUNT_TYPES = ["percent", "amount"] as const;

export const discountFields = {
  type: z.enum(DISCOUNT_TYPES),
  /** A percent (0 to 100), or an amount in minor units. */
  value: z.number().nonnegative(),
};
export const percentInRange = (d: { type: string; value: number }) =>
  d.type !== "percent" || d.value <= 100;

/**
 * One target's discount (6.4.0 Step 21b). An amount comes off the whole quote, not each print, and
 * never more than its target.
 */
export const discountSchema = z
  .object({ on: z.boolean(), ...discountFields })
  .refine(percentInRange, { path: ["value"], message: "A percentage is at most 100" });

/** Both targets' discounts: a client's default (6.4.0 Step 21c) and what Pricing holds. */
export const discountsSchema = z.object({ production: discountSchema, labour: discountSchema });

export type QuoteTarget = (typeof QUOTE_TARGETS)[number];
export type QuoteTaxTarget = (typeof QUOTE_TAX_TARGETS)[number];
export type Discount = z.infer<typeof discountSchema>;
export type Discounts = z.infer<typeof discountsSchema>;

export const NO_DISCOUNT: Discount = { on: false, type: "percent", value: 0 };
export const NO_DISCOUNTS: Discounts = { production: NO_DISCOUNT, labour: NO_DISCOUNT };
