import { expect, test } from "vitest";
import { cutText } from "./cutText.ts";

test("a text that fits is not cut", () => {
  expect(cutText("a".repeat(50))).toBeNull();
});

test("a longer text is cut to its first 50 characters", () => {
  expect(cutText("a".repeat(51))).toBe("a".repeat(50));
});

test("a space at the cut is trimmed", () => {
  // 49 letters, a space at position 50, then more: the cut ends in the space and trims it.
  expect(cutText(`${"a".repeat(49)} bbb`)).toBe("a".repeat(49));
});

test("emoji count as one character", () => {
  expect(cutText("😀".repeat(50))).toBeNull();
  expect(cutText("😀".repeat(51))).toBe("😀".repeat(50));
});
