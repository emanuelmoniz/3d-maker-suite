import { expect, test } from "./fixtures.ts";
import { seedModel, seedPrinter, seedSpool } from "./helpers.ts";

test("maintenance alert: open it, mark as done, the alert resolves", async ({ page, app }) => {
  // Bought 8 days ago: 2 of 10 days left is inside the 5-day lead, a task done today is not.
  await app.api("POST", "/api/printers", {
    name: "Test Printer",
    modelId: (await seedModel(app.api)).id,
    state: "working",
    purchasedAt: new Date(Date.now() - 8 * 86_400_000).toISOString(),
  });
  await app.api("POST", "/api/maintenance/types", {
    name: "Clean nozzle",
    intervalDays: 10,
    warnLeadDays: 5,
  });
  await page.goto("/alerts");
  await page
    .getByRole("listitem")
    .filter({ hasText: /Clean nozzle/ })
    .getByRole("link", { name: /Clean nozzle/ })
    .click();

  await expect(page.getByRole("heading", { name: "Alert", exact: true })).toBeVisible();
  await expect(page.locator("dd", { hasText: /^Warning$/ })).toBeVisible();
  await expect(page.locator("dd", { hasText: /^Maintenance$/ })).toBeVisible();
  await expect(page.locator("dd", { hasText: /^Clean nozzle$/ })).toBeVisible();

  await expect(page.getByRole("link", { name: "View task" })).toHaveAttribute(
    "href",
    /\/maintenance\/types\//,
  );
  await page.getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/^Resolved on/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as done" })).toHaveCount(0);
});

test("maintenance alert: postpone hides it from the list", async ({ page, app }) => {
  await seedPrinter(app.api);
  await app.api("POST", "/api/maintenance/types", {
    name: "Clean nozzle",
    intervalDays: 10,
    warnLeadDays: 10,
  });
  await page.goto("/alerts");
  await page.getByRole("link", { name: /Clean nozzle/ }).click();
  await page.getByRole("button", { name: "Postpone 7 days" }).click();
  await expect(page).toHaveURL(/\/alerts$/);
  // Snoozed alerts leave "needs attention" and wait in the history; the snooze can be removed.
  await expect(page.getByRole("heading", { name: "Needs attention" })).toHaveCount(0);
  const row = page.getByRole("row").filter({ hasText: /Clean nozzle/ });
  await expect(row.getByRole("cell", { name: "Snoozed" })).toBeVisible();
  await row.getByRole("button", { name: "Remove snooze" }).click();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: /Clean nozzle/ })).toHaveCount(0);
});

test("alerts history: a long title is cut and shown whole on hover", async ({ page, app }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedPrinter(app.api);
  await app.api("POST", "/api/maintenance/types", {
    name: "Clean the nozzle and check the whole extruder for leftover filament",
    intervalDays: 10,
    warnLeadDays: 10,
  });
  await page.goto("/alerts");
  await page
    .getByRole("listitem")
    .filter({ hasText: /Clean the nozzle/ })
    .getByRole("button", { name: "Dismiss" })
    .click();
  // One link per layout: the one shown ends in "(...)", the cut title's whole text in its box.
  const link = page.getByRole("link", { name: /\(\.\.\.\)$/ });
  await expect(link).toHaveText(/\(\.\.\.\)$/);
  await expect(link).not.toContainText("leftover");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await link.hover();
  await expect(page.getByRole("tooltip")).toContainText("leftover filament");
  await page.mouse.move(0, 0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await link.focus();
  await expect(page.getByRole("tooltip")).toContainText("leftover filament");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // Focus that scrolls the link into view keeps its box; only Escape closes it, not any key.
  await link.blur();
  await page.setViewportSize({ width: 1440, height: 300 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(link).not.toBeInViewport();
  await link.focus();
  await expect(link).toBeInViewport();
  // Two frames: the focus scroll's event has fired by then.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await page.keyboard.press("Shift");
  await expect(page.getByRole("tooltip")).toBeVisible();
  // The table does not scroll sideways with the long title.
  const noScroll = await page
    .getByRole("table", { name: "Alerts history" })
    .locator("..")
    .evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(noScroll).toBe(true);
});

test("integration alert: a sync's log and a link to its Sources line", async ({ page, app }) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await page.goto("/alerts");
  await page.getByRole("link", { name: /synced/ }).click();
  await expect(page.getByText(/^New: /)).toBeVisible();
  // The counts are in the alert, not in its title.
  await expect(page.locator("dd", { hasText: /^\d+ new, \d+ updated$/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open sources" })).toBeVisible();
});

test("success alert: opening reads it, a read success moves to the history, unread brings it back", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await page.goto("/alerts");
  await expect(page.getByTitle("Unread")).toBeVisible();

  await page.getByRole("link", { name: /synced/ }).click();
  await expect(page.locator("dd", { hasText: /^Read$/ })).toBeVisible();
  // Unread sticks: opening does not read it again.
  await page.getByRole("button", { name: "Mark as unread" }).click();
  await expect(page.locator("dd", { hasText: /^Unread$/ })).toBeVisible();
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect(page.locator("dd", { hasText: /^Read$/ })).toBeVisible();

  await page.goto("/alerts");
  await expect(page.getByRole("heading", { name: "All clear" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: /synced/ });
  await expect(row.getByRole("cell", { name: "Read", exact: true })).toBeVisible();
  // The table has no read button: unread is done from the alert itself.
  await expect(row.getByRole("button")).toHaveCount(0);
  await row.getByRole("link").click();
  await page.getByRole("button", { name: "Mark as unread" }).click();
  await page.goto("/alerts");
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: /synced/ })).toHaveCount(0);
});

test("spool alert: short title, the weight in the alert, a way to the spool", async ({
  page,
  app,
}) => {
  const spool = await seedSpool(app.api);
  await app.api("POST", `/api/filament/spools/${spool.id}/adjust`, {
    kind: "manual",
    remainingGrams: 28,
  });
  await page.goto("/alerts");
  await expect(page.getByRole("link", { name: /is low$/ })).toBeVisible();
  await expect(page.getByText(/down to/)).toHaveCount(0);
  await page.getByRole("link", { name: /is low$/ }).click();
  await expect(page.getByText(/is now down to 28 g/)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await page
    .getByRole("row")
    .getByRole("link", { name: /is low$/ })
    .click();
  await expect(page.locator("dd", { hasText: /^Dismissed$/ })).toBeVisible();
  await page.getByRole("button", { name: "Restore alert" }).click();
  await expect(page.locator("dd", { hasText: /^Read$/ })).toBeVisible();
  await page.getByRole("link", { name: "View spool" }).click();
  await expect(page).toHaveURL(new RegExp(`/filament/spools/${spool.id}$`));
});

test("sync success alert: a button to the synced module, and to its Sources line", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  // The list has only the alert's own actions: read and dismiss.
  await page.goto("/alerts");
  const row = page.getByRole("listitem").filter({ hasText: /synced/ });
  await expect(row.getByRole("link", { name: "View printers" })).toHaveCount(0);
  await expect(row.getByRole("button")).toHaveCount(2);
  await expect(row.getByRole("button", { name: "Dismiss" })).toBeVisible();

  await page.goto("/alerts");
  await page.getByRole("link", { name: /synced/ }).click();
  await page.getByRole("link", { name: "View printers" }).click();
  await expect(page).toHaveURL(/\/printers$/);

  await page.goto("/alerts");
  await page.getByRole("link", { name: /synced/ }).click();
  await expect(page.getByRole("link", { name: "View printers" })).toHaveAttribute(
    "href",
    "/printers",
  );
  // ADR-0021: an account's printers are set on Printers settings → Sources.
  await page.getByRole("link", { name: "Open sources" }).click();
  await expect(page).toHaveURL(new RegExp(`/printers/settings/sources#source-${id}-printers$`));
  await expect(page.locator(`#source-${id}-printers`)).toBeInViewport();
});
