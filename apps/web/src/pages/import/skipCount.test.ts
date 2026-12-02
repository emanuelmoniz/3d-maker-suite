import { expect, it } from "vitest";
import { skippedCount, skippedNew } from "./skipCount.ts";

it("doesn't subtract fixed invalid rows from Skip", () => {
  const rows = [
    { status: "invalid", action: "create" }, // fixed by an edit
    { status: "invalid", action: "skip" },
    { status: "new", action: "skip" },
  ];
  expect(skippedCount(rows)).toBe(1);
});

it("remembers only new rows the person chose to skip", () => {
  const base = { status: "new", candidates: [], suggested: "create", chosen: "skip" };
  expect(
    skippedNew([
      { ...base, row: 1 },
      { ...base, row: 2, suggested: "skip" }, // out of scope: not their choice
      { ...base, row: 3, candidates: ["a"] }, // something you have matches
      { ...base, row: 4, deleted: true }, // marked already
      { ...base, row: 5, status: "changed" },
      { ...base, row: 6, chosen: "create" },
    ]),
  ).toEqual([1]);
});
