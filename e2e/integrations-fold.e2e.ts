import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { hasHorizontalScroll } from "./helpers.ts";

/** An element's box, or a failure: the geometry tests below need one. */
const box = async (loc: Locator) => {
  const b = await loc.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
};

// 6.1.0 Step 8: cards fold, the state is remembered per browser, and a link to a row opens its card.
test("an integration card is folded by default, remembers it, and opens from a link", async ({
  page,
}) => {
  await page.goto("/integrations/new");
  await page.getByRole("radio", { name: "Demo data (mock)" }).check();
  await page.getByLabel("Label").fill("Fold test");
  await page.getByLabel(/^Token/).fill("ana");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForURL(/\/integrations#integration-/);
  const id = page.url().split("#integration-")[1];

  // Arrived by a link to the row: its card is open and shows it.
  const header = page.getByRole("button", { name: /Demo data/ });
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`#integration-${id}`)).toBeVisible();

  // Plain visit: folded (a healthy card), until it is opened; then it stays open after a reload.
  await page.goto("/integrations");
  await expect(header).toHaveAttribute("aria-expanded", "false");
  await header.focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await page.reload();
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await header.focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-expanded", "false");
});

// 6.1.0 Step 10: Remove integration takes the whole card, and Add integration brings it back.
test("Remove integration removes the card after a confirmation", async ({ page }) => {
  await page.goto("/integrations/new");
  await page.getByRole("radio", { name: "Demo data (mock)" }).check();
  await page.getByLabel("Label").fill("Remove test");
  await page.getByLabel(/^Token/).fill("ana");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForURL(/\/integrations#integration-/);

  // The ⋯ menu is a <summary>: found by its label, it has no button role.
  await page.getByLabel("More actions for Demo data (mock)", { exact: true }).click();
  await page.getByRole("button", { name: "Remove integration" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Stays: imported printers, prints and spools");
  await dialog.getByRole("button", { name: "Remove integration" }).click();
  await expect(page.getByRole("button", { name: /Demo data/ })).toHaveCount(0);
});

// 6.6.0 Step 31: on a phone the name takes the first line, its action under it, the ⋯ beside it.
test("an integration card keeps its name readable on a phone", async ({ page, app }) => {
  await app.api("POST", "/api/integrations", { adapterId: "mock-login" });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/integrations");
  const card = page.getByRole("region", { name: /Demo account with sign-in/ });
  const title = card.getByRole("button", { name: /Demo account with sign-in/ });
  await title.click(); // The card starts closed; its action shows only while open.
  const menu = page.getByLabel("More actions for Demo account with sign-in (mock)", {
    exact: true,
  });
  const add = page.getByRole("link", { name: "Add another account" });
  await expect(add).toBeVisible();

  const cardBox = await box(card);
  const titleBox = await box(title);
  const menuBox = await box(menu);
  const addBox = await box(add);

  // The name takes the first line, nearly the card's whole width.
  expect(titleBox.width).toBeGreaterThanOrEqual(cardBox.width - 72);
  // The ⋯ stays in the name's row.
  expect(menuBox.y + menuBox.height / 2).toBeGreaterThanOrEqual(titleBox.y);
  expect(menuBox.y + menuBox.height / 2).toBeLessThanOrEqual(titleBox.y + titleBox.height);
  // The action is under the name.
  expect(addBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // The ⋯ panel is fixed: it opens at the button even inside the card's container.
  await menu.click();
  const removeBox = await box(page.getByRole("button", { name: "Remove integration" }));
  expect(
    Math.abs(removeBox.y + removeBox.height - (menuBox.y + menuBox.height)),
  ).toBeLessThanOrEqual(80);

  // On a wide screen the action is back on the name's row.
  await page.setViewportSize({ width: 1280, height: 900 });
  const wideTitle = await box(title);
  const wideAdd = await box(add);
  expect(wideAdd.y + wideAdd.height / 2).toBeGreaterThanOrEqual(wideTitle.y);
  expect(wideAdd.y + wideAdd.height / 2).toBeLessThanOrEqual(wideTitle.y + wideTitle.height);
});
