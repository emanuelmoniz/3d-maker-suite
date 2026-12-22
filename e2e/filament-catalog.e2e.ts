import { expect, test } from "./fixtures.ts";
import { asAdmin, hasHorizontalScroll, pick } from "./helpers.ts";

test("filament names and colors are entered by hand, with the color's codes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  // The material a name needs; a name can have no brand.
  const material = await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  expect(material.ok(), `material ${material.status()}`).toBe(true);

  // A name by hand: no brand, material PLA, name "PLA Matte" (ADR-0029).
  await page.goto("/filament/names/new");
  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  await page.getByLabel("Name", { exact: true }).fill("PLA Matte");
  // Save goes back to the Catalog's Filament tab, at the table's anchor (CatalogForm's save).
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/filament#filament-names$/);

  // A color under it, with its swatch; the Codes card says to save first only before a save.
  await page.goto("/filament/colors/new");
  await pick(page.getByLabel("Filament name", { exact: true }), "PLA Matte");
  await page.getByLabel("Color name", { exact: true }).fill("Plum");
  await page.getByLabel("Color", { exact: true }).evaluate((el) => {
    (el as HTMLInputElement).value = "#950051";
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/filament#filament-colors$/);

  // The color's page: its codes, added by hand below the form.
  await page.getByRole("link", { name: "Plum" }).click();
  // A barcode reads as printed: stored with 14 digits, shown without its first when that is 0.
  await page.getByLabel("Code", { exact: true }).fill("6977252427500");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByRole("cell", { name: "6977252427500", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Barcode", exact: true })).toBeVisible();
  // A filament code, its kind picked.
  await pick(page.getByLabel("Kind", { exact: true }), "Filament code");
  await page.getByLabel("Code", { exact: true }).fill("11204");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByRole("cell", { name: "11204", exact: true })).toBeVisible();
  // A wrong check digit says so on the field.
  await pick(page.getByLabel("Kind", { exact: true }), "Barcode");
  await page.getByLabel("Code", { exact: true }).fill("6977252427501");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(
    page.getByText("This barcode's check digit is wrong: check the digits."),
  ).toBeVisible();
  // A code goes away on its own row, with a confirm.
  await page.getByRole("button", { name: "Delete 11204" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete 11204?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("cell", { name: "11204", exact: true })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "6977252427500", exact: true })).toBeVisible();

  // The two tables count what hangs under them: one color, one code left.
  await page.goto("/catalog/filament");
  await expect(page.locator("#filament-names").getByRole("cell", { name: /^1$/ })).toHaveCount(1);
  await expect(page.locator("#filament-colors").getByRole("cell", { name: /^1$/ })).toHaveCount(1);
  // Neither table scrolls sideways on a phone.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await hasHorizontalScroll(page)).toBe(false);
});
