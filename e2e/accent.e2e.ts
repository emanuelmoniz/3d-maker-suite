import { expect, test } from "./fixtures.ts";
import { asAdmin, pick, saveChanges } from "./helpers.ts";

const COMPANY_ACCENT = "Accent color of emails and documents";
const APP_ACCENT = "Accent colour";

test("company accent: no field without accounts", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("combobox", { name: COMPANY_ACCENT })).toHaveCount(0);
});

test("company accent: the admin sets it, it stays, the app's own stays", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/settings");
  const combo = page.getByRole("combobox", { name: COMPANY_ACCENT });
  await expect(combo).toHaveValue("Teal");
  await pick(combo, "Blue");
  await saveChanges(page);
  await page.reload();
  await expect(combo).toHaveValue("Blue");
  // The app's own accent (Appearance) doesn't change.
  await expect(page.getByRole("combobox", { name: APP_ACCENT, exact: true })).toHaveValue("Teal");
});
