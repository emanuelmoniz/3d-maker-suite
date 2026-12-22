import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { hasHorizontalScroll } from "./helpers.ts";

// Step 12 (ADR-0028): a list is one line per row while that fits, else cards with labelled
// fields; the table's roles are the same in both, and it never scrolls sideways.

const seed = async (api: (m: string, p: string, b?: unknown) => Promise<unknown>) => {
  await api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await api("POST", "/api/clients", {
    name: "Rui Costa",
    mobile: "922222222",
    email: "rui@example.com",
  });
};
const table = (page: Page) => page.getByRole("table", { name: "Clients" });
const layout = (page: Page) => table(page).getAttribute("data-layout");
/** What the roles find: a row count, the headers and the cells of the first row. */
const roles = async (page: Page) => ({
  rows: await table(page).getByRole("row").count(),
  headers: await table(page).getByRole("columnheader").allTextContents(),
  cells: await table(page).getByRole("row").nth(1).getByRole("cell").count(),
});

test("clients: one line at 1280 px, cards at 390 px, with the same roles", async ({
  page,
  app,
}) => {
  await seed(app.api);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/clients");
  await expect(table(page).getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect.poll(() => layout(page)).toBe("line");
  const wide = await roles(page);
  expect(wide.rows).toBe(3);

  // Pressing a header sorts.
  await table(page).getByRole("button", { name: "Name" }).click();
  await expect(table(page).getByRole("columnheader", { name: "Name" })).toHaveAttribute(
    "aria-sort",
    /ascending|descending/,
  );

  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(() => layout(page)).toBe("several");
  expect(await roles(page)).toEqual(wide);
  expect(await hasHorizontalScroll(page)).toBe(false);
  // The fields carry their labels; the title has none.
  const card = table(page).getByRole("row").filter({ hasText: "Ana Pereira" });
  await expect(card.getByText("ana@example.com")).toBeVisible();
  await expect(card.locator("[aria-hidden]", { hasText: "Email" })).toBeVisible();

  // Back to one line once there is room again.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => layout(page)).toBe("line");
});

test("clients: one very long email turns every card of the page to several lines", async ({
  page,
  app,
}) => {
  await seed(app.api);
  await app.api("POST", "/api/clients", {
    name: "Long Mail",
    mobile: "933333333",
    email: `${"a".repeat(64)}@${"b".repeat(60)}.${"c".repeat(60)}.example.com`,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/clients");
  await expect(table(page).getByRole("link", { name: "Long Mail" })).toBeVisible();
  await expect.poll(() => layout(page)).toBe("several");
  expect(await hasHorizontalScroll(page)).toBe(false);
  for (const name of ["Ana Pereira", "Rui Costa", "Long Mail"])
    await expect(
      table(page)
        .getByRole("row")
        .filter({ hasText: name })
        .locator("[aria-hidden]", { hasText: "Email" }),
    ).toBeVisible();
});
