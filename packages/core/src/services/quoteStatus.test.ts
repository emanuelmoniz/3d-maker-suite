import { describe, expect, it } from "vitest";
import { quoteStatusSchema } from "../schemas/cost.ts";
import {
  earnedQuoteStatus,
  newQuoteStatus,
  quoteStatusOnDateChange,
  quoteStatusOnOrder,
  quoteStatusOnSend,
} from "./quoteStatus.ts";

const today = "2026-12-10";

describe("quote status", () => {
  it("accepts the five statuses and refuses others", () => {
    for (const s of ["open", "sent", "accepted", "canceled", "expired"])
      expect(quoteStatusSchema.parse(s)).toBe(s);
    expect(quoteStatusSchema.safeParse("notSent").success).toBe(false);
    expect(quoteStatusSchema.safeParse("").success).toBe(false);
  });

  it("earns accepted from an order, sent from a send, else open", () => {
    expect(earnedQuoteStatus({ order: true, send: true })).toBe("accepted");
    expect(earnedQuoteStatus({ order: false, send: true })).toBe("sent");
    expect(earnedQuoteStatus({ order: false, send: false })).toBe("open");
  });

  it("starts a new quote open, or expired past its date", () => {
    expect(newQuoteStatus(null, today)).toBe("open");
    expect(newQuoteStatus(today, today)).toBe("open");
    expect(newQuoteStatus("2026-12-09", today)).toBe("expired");
  });

  describe("on a date change", () => {
    const earned = () => "sent" as const;
    it("brings an expired quote back to what it earned with a date today or later", () => {
      expect(quoteStatusOnDateChange("expired", today, today, earned)).toBe("sent");
      expect(quoteStatusOnDateChange("expired", "2027-01-01", today, earned)).toBe("sent");
      expect(quoteStatusOnDateChange("expired", null, today, earned)).toBe("sent");
    });
    it("keeps an expired quote expired with a past date", () => {
      expect(quoteStatusOnDateChange("expired", "2026-12-01", today, earned)).toBe("expired");
    });
    it("expires an open or sent quote with a past date", () => {
      expect(quoteStatusOnDateChange("open", "2026-12-09", today, earned)).toBe("expired");
      expect(quoteStatusOnDateChange("sent", "2026-12-09", today, earned)).toBe("expired");
      expect(quoteStatusOnDateChange("open", today, today, earned)).toBe("open");
    });
    it("leaves accepted and canceled alone", () => {
      for (const s of ["accepted", "canceled"] as const) {
        expect(quoteStatusOnDateChange(s, "2026-12-01", today, earned)).toBe(s);
        expect(quoteStatusOnDateChange(s, "2027-01-01", today, earned)).toBe(s);
      }
    });
  });

  it("moves open, and expired with a valid date, to sent on a send", () => {
    expect(quoteStatusOnSend("open", null, today)).toBe("sent");
    expect(quoteStatusOnSend("open", "2026-12-01", today)).toBe("sent");
    expect(quoteStatusOnSend("expired", today, today)).toBe("sent");
    expect(quoteStatusOnSend("expired", "2026-12-01", today)).toBe("expired");
    for (const s of ["sent", "accepted", "canceled"] as const)
      expect(quoteStatusOnSend(s, null, today)).toBe(s);
  });

  it("accepts on an order unless canceled", () => {
    for (const s of ["open", "sent", "expired", "accepted"] as const)
      expect(quoteStatusOnOrder(s)).toBe("accepted");
    expect(quoteStatusOnOrder("canceled")).toBe("canceled");
  });
});
