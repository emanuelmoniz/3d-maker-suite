import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// `break-all` splits words that would fit on the next line: use `wrap-anywhere` (6.7.0 Step 57)
const files = readdirSync(import.meta.dirname, { recursive: true })
  .map((f) => join(import.meta.dirname, f.toString()))
  .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
  .filter((f) => !/\.test\./.test(f));

test("no file under apps/web/src uses break-all", () => {
  expect(files.filter((f) => /\bbreak-all\b/.test(readFileSync(f, "utf8")))).toEqual([]);
});
