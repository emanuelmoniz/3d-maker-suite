import { describe, expect, it } from "vitest";
import { type Discounts, NO_DISCOUNT, NO_DISCOUNTS } from "../schemas/discounts.ts";
import { discountsForClient, fromClient, hasDiscount } from "./discounts.ts";

const ten = { on: true, type: "percent" as const, value: 10 };
const five = { on: true, type: "amount" as const, value: 500 };
const ana: Discounts = { production: ten, labour: five };
const rui: Discounts = { production: NO_DISCOUNT, labour: ten };
const typed = { on: true, type: "percent" as const, value: 3 };

describe("a client's default discount on a quote", () => {
  it("replaces both targets, also one typed by hand", () => {
    expect(discountsForClient({ production: typed, labour: typed }, null, ana)).toEqual(ana);
    // Switching to another client with a default: that client's, off targets included.
    expect(discountsForClient(ana, ana, rui)).toEqual(rui);
  });

  it("is cleared by a client without one, or no client", () => {
    for (const next of [null, undefined, NO_DISCOUNTS])
      expect(discountsForClient(ana, ana, next)).toEqual(NO_DISCOUNTS);
  });

  it("stays where it was changed by hand", () => {
    expect(discountsForClient({ production: typed, labour: five }, ana, null)).toEqual({
      production: typed,
      labour: NO_DISCOUNT,
    });
    // Same numbers, switched off by hand.
    const off = { ...five, on: false };
    expect(discountsForClient({ production: ten, labour: off }, ana, null)).toEqual({
      production: NO_DISCOUNT,
      labour: off,
    });
  });

  it("stays when it was typed and the previous client gave none", () => {
    const hand = { production: typed, labour: NO_DISCOUNT };
    expect(discountsForClient(hand, null, null)).toEqual(hand);
    expect(discountsForClient(hand, rui, null)).toEqual(hand);
  });

  it("says whether a client has one, and whether the quote shows it", () => {
    expect([hasDiscount(null), hasDiscount(NO_DISCOUNTS), hasDiscount(rui)]).toEqual([
      false,
      false,
      true,
    ]);
    expect(fromClient(rui, rui)).toBe(true);
    expect(fromClient(NO_DISCOUNTS, rui)).toBe(false);
    expect(fromClient({ production: typed, labour: typed }, ana)).toBe(false);
  });
});
