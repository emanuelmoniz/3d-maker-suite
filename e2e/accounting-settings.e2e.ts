import { expect, test } from "./fixtures.ts";
import { saveChanges, seedPrinter, seedProject } from "./helpers.ts";

test("accounting: the switch hides the module and brings it back", async ({ page, app }) => {
  const project = await seedProject(app.api, "Lamp");
  const printer = await seedPrinter(app.api);
  const order = await app.api<{ id: string }>("POST", "/api/orders", {
    projectIds: [project.id],
    price: 1000,
  });
  const print = await app.api<{ id: string }>("POST", "/api/prints", {
    printerId: printer.id,
    projectId: project.id,
    orderId: order.id,
    title: "Shade",
    startedAt: "2026-01-10T10:00:00.000Z",
    outcome: "success",
  });

  await page.goto("/settings");
  const nav = page.getByRole("navigation", { name: "Main" }).first();
  const tabs = page.getByRole("navigation", { name: "Settings sections" });
  const accounting = page.getByRole("switch", { name: "Accounting" });
  await expect(accounting).toBeChecked();
  await expect(nav.getByRole("link", { name: "Quotes" })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Accounting" })).toBeVisible();

  await accounting.click({ force: true });
  await expect(accounting).not.toBeChecked();
  // Nothing changes until Save (6.4.0 Step 18b).
  await expect(nav.getByRole("link", { name: "Quotes" })).toBeVisible();
  await saveChanges(page);
  for (const name of ["Quotes", "Orders", "Clients"])
    await expect(nav.getByRole("link", { name })).toHaveCount(0);
  await expect(nav.getByText("Accounting")).toHaveCount(0);
  await expect(tabs.getByRole("link", { name: "Accounting" })).toHaveCount(0);
  // Documents goes with it: its templates are the quotes' (6.5.0 Step 2).
  await expect(tabs.getByRole("link", { name: "Documents" })).toHaveCount(0);

  // Every page of the module goes home and says why; the tabs' addresses land on General.
  for (const path of [
    "/quotes",
    "/quotes/new",
    `/orders/${order.id}`,
    "/clients",
    "/orders/settings",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(`${app.url}/`);
    await expect(page.getByRole("alert")).toContainText("Accounting is off");
  }
  for (const path of ["/settings/accounting", "/settings/documents"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`${app.url}/settings`);
  }

  // The cost settings stay: every print's cost uses them. Currency and the energy price are on
  // Settings → General; wear and the pricing defaults stay in Quotes settings.
  await expect(page.getByLabel("Currency")).toBeVisible();
  await page.getByRole("link", { name: "Cost settings: wear and pricing" }).click();
  await expect(page).toHaveURL(/\/quotes\/settings$/);
  await expect(page.getByLabel("Labor rate per hour (pricing calculator)")).toBeVisible();

  // Project and print pages drop their accounting parts; saving the print keeps its order.
  await page.goto(`/projects/${project.id}`);
  await expect(page.getByRole("heading", { name: /Lamp/, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved quotes" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Orders" })).toHaveCount(0);
  await page.goto(`/prints/${print.id}/edit`);
  await expect(page.getByRole("combobox", { name: "Order" })).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("Shade 2");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page).toHaveURL(new RegExp(`/prints/${print.id}$`));
  expect((await app.api<{ orderId: string }>("GET", `/api/prints/${print.id}`)).orderId).toBe(
    order.id,
  );

  await page.goto("/settings");
  await accounting.click({ force: true });
  await expect(accounting).toBeChecked();
  await saveChanges(page);
  await expect(nav.getByRole("link", { name: "Quotes" })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Accounting" })).toBeVisible();
  await page.goto("/orders");
  await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
});

test("accounting: taxes and the quote validity are saved", async ({ page, app }) => {
  await page.goto("/settings/accounting");
  const use = page.getByRole("switch", { name: "Use taxes" });
  await expect(page.getByText("No taxes yet.")).toBeVisible();
  await use.click({ force: true });
  await expect(use).toBeChecked();

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Add tax" }).click();
  await dialog.getByLabel("Name").fill("VAT");
  await dialog.getByLabel("Percent").fill("23");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "VAT" })).toContainText("23%");
  await saveChanges(page);

  const values = async () =>
    (
      await app.api<{ values: { taxes: { id: string; name: string; percent: number }[] } }>(
        "GET",
        "/api/preferences",
      )
    ).values;
  const [{ id }] = (await values()).taxes;
  await page.getByRole("button", { name: "Edit VAT" }).click();
  await dialog.getByLabel("Percent").fill("13.5");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  // The list edits the page's draft: stored on Save.
  expect((await values()).taxes).toEqual([{ id, name: "VAT", percent: 23 }]);
  await saveChanges(page);
  expect((await values()).taxes).toEqual([{ id, name: "VAT", percent: 13.5 }]);

  await page.getByRole("switch", { name: "Include tax in price on labor" }).click({ force: true });
  await page.getByRole("switch", { name: "Include tax in price on other" }).click({ force: true });
  await page.getByLabel("Validity (days)").fill("15");
  await saveChanges(page);
  await expect.poll(values).toMatchObject({
    taxesEnabled: true,
    taxProductionIncluded: false,
    taxLabourIncluded: true,
    taxOtherIncluded: true,
    quoteValidityDays: 15,
  });

  await page.getByRole("button", { name: "Remove VAT" }).click();
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("No taxes yet.")).toBeVisible();
  await saveChanges(page);
  expect((await values()).taxes).toEqual([]);
});
