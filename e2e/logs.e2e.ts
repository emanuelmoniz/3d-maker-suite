import { expect, test } from "./fixtures.ts";
import { clearFilters, openFilter, pick, saveChanges } from "./helpers.ts";

test("logs: settings in the gear page; off says so; on records entries by type and detail", async ({
  page,
  app,
}) => {
  const logsLink = page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("link", { name: "Logs" });

  // The tab shows while logging is off, with an empty state; General has no Logs section.
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 2, name: "Logs" })).toHaveCount(0);
  await logsLink.click();
  await expect(page.getByText("Logging is off")).toBeVisible();

  // The gear page: one card the full width of the page, its two columns side by side on a wide
  // screen (default width 1280 px), and one column on a phone.
  await page.getByRole("link", { name: "Logs settings" }).click();
  await expect(page).toHaveURL(/\/logs\/settings$/);
  const card = page.getByRole("region", { name: "Logs" });
  const cardBox = (await card.boundingBox()) ?? { width: 0 };
  const contentBox = (await page.locator("main > div").first().boundingBox()) ?? { width: 0 };
  expect(cardBox.width).toBeGreaterThanOrEqual(contentBox.width * 0.9);
  const activeX = (await page.getByLabel("Log active").boundingBox())?.x ?? -1;
  const modulesX = (await page.getByText("Modules to log").boundingBox())?.x ?? -1;
  expect(modulesX).toBeGreaterThan(activeX);
  await page.setViewportSize({ width: 390, height: 844 });
  const activeBox = (await page.getByLabel("Log active").boundingBox()) ?? { y: 0 };
  const modulesBox = (await page.getByText("Modules to log").boundingBox()) ?? { y: 0 };
  expect(modulesBox.y).toBeGreaterThan(activeBox.y);
  await page.setViewportSize({ width: 1280, height: 900 });

  // Log active is switched on the gear page; Info and Warning ticked (default is Error only),
  // Detail Normal so the rows carry details.
  await page.getByLabel("Log active").click();
  await expect(page.getByLabel("Log active")).toBeChecked();
  await page.getByLabel("Info", { exact: true }).click();
  await expect(page.getByLabel("Info", { exact: true })).toBeChecked();
  await page.getByLabel("Warning", { exact: true }).click();
  await expect(page.getByLabel("Warning", { exact: true })).toBeChecked();
  await pick(page.getByLabel("Detail", { exact: true }), "Normal");
  await saveChanges(page);

  await app.api("POST", "/api/clients", { name: "Ana", mobile: "911" });
  await app.api("POST", "/api/clients", { name: "Rui", mobile: "911" }).catch(() => {}); // 409 -> warn

  await page.goto("/settings/logs");
  const table = page.getByRole("table", { name: "Logs" });
  await expect(table.getByRole("columnheader", { name: "Type" })).toBeVisible();
  await expect(table.getByText("Created clients/", { exact: false }).first()).toBeVisible();
  await expect(table.getByText('"Ana"', { exact: false })).toBeVisible();
  const row = (text: string) => table.getByRole("row").filter({ hasText: text });
  await expect(row("refused (409")).toContainText("Warning");
  await expect(row("Created clients/")).toContainText("Clients");

  // Statistics under the table follow the filters (6.8.0 Step 46f), and the delete takes
  // exactly what they match: the warning entry, while the two info entries stay.
  await expect(page.getByText("Statistics")).toBeVisible();
  await expect(page.getByText("Entries", { exact: true })).toBeVisible();
  const remove = page.getByRole("button", { name: /^Delete \d+ (entry|entries)$/ });
  await expect(remove).toHaveText("Delete 3 entries");
  await openFilter(page, "Type");
  await page.getByRole("checkbox", { name: "Warning", exact: true }).check();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(remove).toHaveText("Delete 1 entry");
  await remove.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("1 log entry is deleted");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
  await expect(row("refused (409")).toHaveCount(0);

  // No filter: the dialog says the delete takes every entry. Cancel it; the info entries stay.
  await clearFilters(page);
  await expect(row("Created clients/")).toBeVisible();
  await expect(remove).toHaveText("Delete 2 entries");
  await remove.click();
  await expect(dialog).toContainText("No filter is on, so this deletes every entry.");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // Detail Minimum: the next POST's row holds no details, so it shows no arrow.
  await page.goto("/logs/settings");
  await pick(page.getByLabel("Detail", { exact: true }), "Minimum");
  await saveChanges(page);
  await app.api("POST", "/api/clients", { name: "Zé", mobile: "912" });
  await page.goto("/settings/logs");
  const rows = page.getByRole("table", { name: "Logs" }).getByRole("row");
  const plain = rows.filter({ hasText: "Created clients/" }).first();
  await expect(plain).toContainText("Clients");
  await expect(plain.locator("details")).toHaveCount(0);

  // Log rotation off: the two removal fields give way to the size warning (default Every 100 MB).
  await page.goto("/logs/settings");
  await expect(page.getByLabel("Keep for (days)")).toBeVisible();
  await expect(page.getByLabel("Maximum entries")).toBeVisible();
  await page.getByLabel("Log rotation").click();
  await expect(page.getByLabel("Log rotation")).not.toBeChecked();
  await expect(page.getByLabel("Keep for (days)")).toHaveCount(0);
  const size = page.getByLabel("Size warning", { exact: true });
  await expect(size).toHaveValue("Every 100 MB");
  await pick(size, "No warning");
  await expect(size).toHaveValue("No warning");
  await saveChanges(page);
  await page.reload();
  await expect(size).toHaveValue("No warning");
  const prefs = await app.api<{ values: { logSizeWarningMb: number | null } }>(
    "GET",
    "/api/preferences",
  );
  expect(prefs.values.logSizeWarningMb).toBeNull();
  await page.getByLabel("Log rotation").click();
  await expect(page.getByLabel("Log rotation")).toBeChecked();
  await saveChanges(page);

  // Logging off: nothing new is recorded.
  await page.goto("/logs/settings");
  await page.getByLabel("Log active").click();
  await expect(page.getByLabel("Log active")).not.toBeChecked();
  await saveChanges(page);
  const before = (await app.api<{ total: number }>("GET", "/api/logs")).total;
  await app.api("POST", "/api/clients", { name: "Eva", mobile: "913" });
  expect((await app.api<{ total: number }>("GET", "/api/logs")).total).toBe(before);
});
