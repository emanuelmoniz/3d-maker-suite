import { expect, test } from "./fixtures.ts";
import { pick } from "./helpers.ts";

test("clients: create, edit, duplicates show an error on their field", async ({ page }) => {
  const add = async (name: string, mobile: string, extra: Record<string, string> = {}) => {
    await page.goto("/clients/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Mobile").fill(mobile);
    for (const [label, value] of Object.entries(extra)) await page.getByLabel(label).fill(value);
    await page.getByRole("button", { name: "Save" }).click();
  };

  await add("Ana Silva", "911", {
    VAT: "PT123",
    Email: "ana@example.com",
    "Address line 1": "Rua 1",
    "Postal code": "4000-000",
    City: "Porto",
  });
  await expect(page.getByRole("heading", { name: "Ana Silva" })).toBeVisible();
  await expect(page.locator("dl")).toContainText("Rua 1 4000-000 Porto");

  await add("Rui", "911");
  await expect(page.getByText("Another client has this mobile.")).toBeVisible();
  await page.getByLabel("Mobile").fill("912");
  await page.getByLabel("VAT").fill("PT123");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Another client has this VAT.")).toBeVisible();
  await page.getByLabel("VAT").fill("");
  await page.getByLabel("Email").fill("ANA@example.com");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Another client has this email.")).toBeVisible();
  await page.getByLabel("Email").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Rui" })).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Notes").fill("Prefers PETG");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Prefers PETG")).toBeVisible();

  // A default discount (6.4.0 Step 21c): the switch alone is a change the save bar sees.
  await page.getByRole("link", { name: "Edit" }).click();
  const production = page.getByRole("group", { name: "Discount on production" });
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  await production.getByRole("switch", { name: "Discount on production" }).click({ force: true });
  await production.getByLabel("Percentage (%)").fill("12.5");
  const labour = page.getByRole("group", { name: "Discount on labor" });
  await labour.getByRole("switch", { name: "Discount on labor" }).click({ force: true });
  await pick(labour.getByRole("combobox", { name: "Discount type" }), "Amount");
  await labour.getByLabel("Amount", { exact: true }).fill("2.3");
  await page.getByRole("button", { name: "Save" }).click();
  const details = page.locator("dl");
  await expect(details).toContainText("Discount on production12.5%");
  await expect(details).toContainText(/Discount on labor\D*2\.30/);
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("12.5");
  await expect(labour.getByLabel("Amount", { exact: true })).toHaveValue("2.3");
  await page.goBack();

  await page.goto("/clients");
  await expect(page.getByRole("link", { name: "Ana Silva" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Rui" })).toBeVisible();

  await page.getByRole("link", { name: "Rui" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/clients$/);
  await expect(page.getByRole("link", { name: "Rui" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ana Silva" })).toBeVisible();

  await page.goto("/clients");
  await page.getByRole("button", { name: "Delete Ana Silva" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Ana Silva" })).toHaveCount(0);
});
