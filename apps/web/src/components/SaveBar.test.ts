import { expect, test } from "vitest";
import { leaving } from "./SaveBar.tsx";

// The leave guard (6.4.0 Step 18b) asks only when the page itself would go.
const at = (pathname: string, search = {}) =>
  ({ pathname, search, routeId: pathname, fullPath: pathname, params: {} }) as never;

test("another page is leaving", () => {
  expect(leaving({ action: "PUSH", current: at("/quotes/settings"), next: at("/quotes") })).toBe(
    true,
  );
});

test("a search or fold change on the same page is not", () => {
  expect(
    leaving({
      action: "REPLACE",
      current: at("/settings/integrations"),
      next: at("/settings/integrations", { via: "d1" }),
    }),
  ).toBe(false);
});
