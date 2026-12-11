import { testTimeout } from "../test-timeout.ts";
import { expect, test } from "./fixtures.ts";
import { pick, seedSpool } from "./helpers.ts";

// Plan 6.0.0 Step 3: the mock printer prints in a loop (here every 20 s); its card on the
// dashboard and printer page shows it live, and each print it finishes lands in Prints.
test("the mock printer shows live and its print lands when it ends", async ({ page, app }) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });

  await page.goto("/");
  const card = page.getByRole("article", { name: "01-Mock printer" });
  // The server looks for new sources every 10 s.
  await expect(card).toBeVisible({ timeout: testTimeout(20_000, 0) });
  await expect(card.getByText("Printing")).toBeVisible({ timeout: testTimeout(25_000, 0) });
  const progress = card.getByRole("progressbar", { name: "Print progress" });
  await expect(progress).toHaveAttribute("aria-valuetext", /^Layer \d+ of 50$/);
  await expect(card.getByText(/left, done at/)).toBeVisible();
  await expect(card.getByText("Nozzle")).toBeVisible();
  // 6.4.0 Step 12: what the spool unit measures, here and on the printer's page; Step 15: the
  // unit is a section of its own, with its spools.
  const unit = card.getByRole("region", { name: "Unit 1" });
  await expect(unit).toContainText("32%");
  await expect(unit.getByRole("list", { name: "Filament" })).toContainText("PLA");
  // 6.5.0 Step 12: a unit that dries says so, with the target and the time left; the other doesn't.
  await expect(card.getByRole("region", { name: "Unit 2" })).toContainText("55°C · 3h 20m left");
  await expect(unit).not.toContainText("Drying");

  // A print ends every 20 s: it is recorded once, under its own title.
  await expect
    .poll(
      async () =>
        (await app.api<{ items: { title: string }[] }>("GET", "/api/prints")).items.filter(
          (p) => p.title === "Mock live print",
        ).length,
      { timeout: testTimeout(45_000, 0) },
    )
    .toBeGreaterThan(0);

  // The printer's own page has the same card; keyboard reaches its link from the dashboard.
  await card.getByRole("link", { name: "01-Mock printer" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/printers\/[0-9a-f-]+$/);
  await expect(page.getByRole("article", { name: "01-Mock printer" })).toBeVisible();
  await expect(unit).toContainText("24°C");
});

// Plan 6.0.0 Step 5: a red PLA spool loaded in slot 1 is charged for the mock's orange PLA print.
test("a spool loaded in a slot is charged for the next print there", async ({ page, app }) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const spool = await seedSpool(app.api);
  const spoolOf = () =>
    app.api<{ remainingGrams: number; loadedSlot: number | null }>(
      "GET",
      `/api/filament/spools/${spool.id}`,
    );
  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;

  await page.goto(`/printers/${printer?.id}`);
  await pick(page.getByRole("combobox", { name: "Spool in Slot 1" }), 1);
  // Opened straight on the printer: the picked spool reads by name, not by its translation key.
  await expect(page.getByRole("combobox", { name: "Spool in Slot 1" })).toHaveValue(
    /^\d{3}.* left$/,
  );
  await expect.poll(async () => (await spoolOf()).loadedSlot).toBe(0);
  await expect
    .poll(async () => (await spoolOf()).remainingGrams, { timeout: testTimeout(60_000, 0) })
    .toBeLessThan(1000);

  // The spool page says where it is, and links back.
  await page.goto(`/filament/spools/${spool.id}`);
  await page.getByRole("link", { name: "01-Mock printer · slot 1" }).click();
  await page.getByRole("button", { name: "Clear Slot 1" }).click();
  await expect.poll(async () => (await spoolOf()).loadedSlot).toBeNull();
});

// Plan 6.4.0 Step 11: the loaded spools card and Filament's Sync ask the printer to report again.
test("Read from printer asks the printer, from its card and from Filament's Sync", async ({
  page,
  app,
}) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;

  await page.goto(`/printers/${printer?.id}`);
  const card = page.getByRole("region", { name: "Loaded spools" });
  // The server looks for new sources every 10 s.
  const read = card.getByRole("button", { name: "Read from printer" });
  await expect(read).toBeVisible({ timeout: testTimeout(25_000, 0) });
  await read.focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("Read just now")).toBeVisible();

  await page.goto("/filament");
  await page.getByRole("button", { name: "Sync Spools" }).click();
  await expect(page.getByText("1 printer read.")).toBeVisible();
});

test("without a live source the dashboard says where to connect one", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No printer reports what it is doing yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect one in Integrations" })).toBeVisible();
});
