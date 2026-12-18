import { describe, expect, it } from "vitest";
import { splitUsage } from "./splitUsage.ts";

const part = (spoolId: string, grams: number) => ({ spoolId, grams });

describe("splitUsage", () => {
  it("one spool with enough takes it all", () => {
    expect(splitUsage(30, [{ id: "a", remainingGrams: 100 }])).toEqual({
      parts: [part("a", 30)],
      short: 0,
      coveredBy: null,
      unknown: null,
    });
  });

  it("one spool short: the plain case, short is what it lacks", () => {
    expect(splitUsage(30, [{ id: "a", remainingGrams: 10 }])).toEqual({
      parts: [part("a", 30)],
      short: 20,
      coveredBy: null,
      unknown: null,
    });
  });

  it("two spools: the first gives all it holds, the last the rest", () => {
    expect(
      splitUsage(30, [
        { id: "a", remainingGrams: 5 },
        { id: "b", remainingGrams: 100 },
      ]),
    ).toEqual({
      parts: [part("a", 5), part("b", 25)],
      short: 0,
      coveredBy: null,
      unknown: null,
    });
  });

  it("a 0 g spool in the middle gives 0", () => {
    expect(
      splitUsage(30, [
        { id: "a", remainingGrams: 10 },
        { id: "b", remainingGrams: 0 },
        { id: "c", remainingGrams: 100 },
      ]),
    ).toEqual({
      parts: [part("a", 10), part("b", 0), part("c", 20)],
      short: 0,
      coveredBy: null,
      unknown: null,
    });
  });

  it("coveredBy: a spool before the last holds the rest", () => {
    expect(
      splitUsage(30, [
        { id: "a", remainingGrams: 50 },
        { id: "b", remainingGrams: 100 },
      ]),
    ).toEqual({
      parts: [part("a", 30), part("b", 0)],
      short: 0,
      coveredBy: "a",
      unknown: null,
    });
  });

  it("unknown: a spool before the last whose weight isn't known", () => {
    expect(
      splitUsage(30, [
        { id: "a", remainingGrams: null },
        { id: "b", remainingGrams: 100 },
      ]),
    ).toEqual({
      parts: [part("a", 0), part("b", 30)],
      short: 0,
      coveredBy: null,
      unknown: "a",
    });
  });

  it("the last spool with no known weight: nothing is short", () => {
    expect(
      splitUsage(30, [
        { id: "a", remainingGrams: 10 },
        { id: "b", remainingGrams: null },
      ]),
    ).toEqual({
      parts: [part("a", 10), part("b", 20)],
      short: 0,
      coveredBy: null,
      unknown: null,
    });
  });

  it("rounds every result", () => {
    expect(
      splitUsage(0.1 + 0.2, [
        { id: "a", remainingGrams: 0.1 },
        { id: "b", remainingGrams: 1 },
      ]),
    ).toEqual({
      parts: [part("a", 0.1), part("b", 0.2)],
      short: 0,
      coveredBy: null,
      unknown: null,
    });
  });
});
