import { testTimeout } from "../test-timeout.ts";
import { expect, test } from "./fixtures.ts";
import { seedPrinter } from "./helpers.ts";

test("accessories: create, install, remove, install again, delete a record", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);

  await page.goto("/printers/accessories");
  await page.locator("header").getByRole("link", { name: "Add accessory" }).click();
  await page.getByLabel("Name", { exact: true }).fill("AMS Unit");
  await page.getByLabel("Type", { exact: true }).fill("AMS");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "01-AMS Unit" })).toBeVisible();

  await page.goto(`/printers/${printer.id}`);
  const dialog = page.getByRole("dialog");
  const install = async (date: string) => {
    await page.getByRole("button", { name: "Add accessory" }).click();
    await dialog.getByLabel("Installed on").fill(date);
    await dialog.getByRole("button", { name: "Add" }).click();
  };
  await install("2026-01-10");
  const row = page.getByRole("link", { name: "01-AMS Unit" });
  await expect(row).toBeVisible();

  await page.getByRole("button", { name: "Remove 01-AMS Unit" }).click();
  await dialog.getByLabel("Removed on").fill("2026-01-05");
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(dialog.getByRole("alert")).toContainText("can't be before");
  await dialog.getByLabel("Removed on").fill("2026-01-15");
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(row).toHaveCount(0);

  await install("2026-01-12"); // inside the first period
  await expect(dialog.getByRole("alert")).toContainText("during that period");
  await dialog.getByLabel("Installed on").fill("2026-01-20");
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(row).toBeVisible();

  // Still on it: archiving the printer is refused.
  await page.getByRole("button", { name: "Archive" }).click();
  await dialog.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("alert")).toContainText("Remove its accessories first");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await row.click();
  const history = page.getByRole("listitem").filter({ hasText: "01-Test Printer" });
  await expect(history).toHaveCount(2);
  await history.last().getByRole("button", { name: "Delete record" }).click();
  await dialog.getByRole("button", { name: "Delete record" }).click();
  await expect(history).toHaveCount(1);

  // From the accessory page: take it off, then record a past period.
  await page.getByRole("button", { name: "Remove from printer" }).click();
  await dialog.getByLabel("Removed on").fill("2026-01-25");
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Not installed")).toBeVisible();
  await page.getByRole("button", { name: "Put on a printer" }).click();
  await dialog.getByLabel("Installed on").fill("2026-01-01");
  await dialog.getByLabel("Removed on").fill("2026-01-05");
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(history).toHaveCount(2);
  await expect(page.getByText("Not installed")).toBeVisible();
});

test("accessory usage and maintenance: due from its prints, logging resets it", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const ams = await app.api<{ id: string }>("POST", "/api/accessories", {
    name: "AMS Unit",
    type: "AMS",
  });
  await app.api("POST", `/api/accessories/${ams.id}/installs`, {
    printerId: printer.id,
    installedAt: "2026-01-01T00:00:00.000Z",
  });
  for (const day of [2, 3])
    await app.api("POST", "/api/prints", {
      title: `Day ${day}`,
      printerId: printer.id,
      startedAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
      durationSec: 3600,
      outcome: "success",
      usages: [],
    });

  await page.goto(`/printers/accessories/${ams.id}`);
  await expect(page.getByRole("definition").filter({ hasText: /^2h$/ })).toBeVisible();

  await page.goto("/maintenance/new");
  await page.getByLabel("Name", { exact: true }).fill("Clean rollers");
  await page.getByLabel("Every (prints)").fill("2");
  await page.getByLabel("Accessories").check();
  await page.getByLabel("Only for accessory types").fill("AM");
  await page.getByRole("button", { name: "AMS" }).click();
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page).toHaveURL(/\/printers\/maintenance$/);

  const row = page
    .getByRole("table", { name: "Maintenance due" })
    .getByRole("row")
    .filter({ hasText: "01-AMS Unit" });
  await expect(row).toContainText("Overdue");
  await row.getByRole("button", { name: "Log done" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("OK");
});

test("printers page: accessories have their own tab, old filter links land on it", async ({
  page,
}) => {
  await page.goto("/printers");
  const tabs = page.getByRole("navigation", { name: "Printers, accessories and maintenance" });
  await expect(tabs.getByRole("link", { name: "Printers" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: "Add accessory" })).toHaveCount(0);

  await tabs.getByRole("link", { name: "Accessories" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/printers\/accessories$/);
  await expect(page.getByText("No accessories yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Add printer" })).toHaveCount(0);

  await page.goto("/printers?accessories.name=ams&name=x");
  await expect(page).toHaveURL(/\/printers\/accessories\?accessories\.name=ams$/);
});

// 6.4.0 Step 13: the mock printer reports an AMS Lite no accessory has; its alert's Add fills the
// form, and saving puts it on that printer from today. Nothing exists before the click.
test("an AMS the printer reports: the alert's Add creates it on that printer", async ({
  page,
  app,
}) => {
  test.setTimeout(testTimeout(60_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { moduleSerial: "E2E-AMS-1" },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });

  await page.goto("/alerts");
  const alert = page.getByRole("link", {
    name: "New accessory found: AMS Lite (serial E2E-AMS-1) on 01-Mock printer",
  });
  // The server looks for new sources every 10 s; the list refreshes on each visit.
  await expect(async () => {
    await page.reload();
    await expect(alert).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: testTimeout(30_000, 0) });
  expect((await app.api<{ total: number }>("GET", "/api/accessories")).total).toBe(0);

  await alert.click();
  await page.getByRole("link", { name: "Add", exact: true }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("AMS Lite");
  await expect(page.getByLabel("Type", { exact: true })).toHaveValue("AMS");
  await expect(page.getByLabel("Serial number")).toHaveValue("E2E-AMS-1");
  await expect(page.getByLabel("Printer", { exact: true })).toHaveValue("01-Mock printer");
  // Today, in the date format the person picked.
  const [y, m, d] = new Date().toISOString().slice(0, 10).split("-");
  await expect(page.getByLabel("Installed on")).toHaveValue(new RegExp(`^${y}\\D${m}\\D${d}$`));
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "01-AMS Lite" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "01-Mock printer" })).toHaveCount(1);
  await expect(page.getByText("00.00.08.15")).toBeVisible();
  // 6.4.0 Step 15: its printer's live status here, the AMS under its own name, linked.
  const card = page.getByRole("article", { name: "01-Mock printer" });
  const unit = card.getByRole("region", { name: "01-AMS Lite" });
  await expect(unit).toContainText("32%");
  await expect(unit.getByRole("list", { name: "Filament" })).toContainText("PLA");
  await card.getByRole("link", { name: "01-Mock printer" }).click();
  await expect(page).toHaveURL(/\/printers\/[0-9a-f-]+$/);
  await unit.getByRole("link", { name: "01-AMS Lite" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "01-AMS Lite" })).toBeVisible();
  // On its printer now: the alert resolved.
  await expect
    .poll(async () =>
      (await app.api<{ kind: string }[]>("GET", "/api/alerts")).some(
        (a) => a.kind === "accessory_found",
      ),
    )
    .toBe(false);
});
