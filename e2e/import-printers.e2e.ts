import { expect, test } from "./fixtures.ts";
import { lineMenu } from "./helpers.ts";

test("Review and import on the Printers line reviews the cloud's printers", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/integrations", { adapterId: "mock", secrets: { token: "t" } });

  await page.goto("/printers/settings/sources");
  await lineMenu(page, "Printers");
  await page.getByRole("link", { name: "Review and import" }).click();
  await expect(page.getByRole("cell", { name: "MOCK0001" })).toBeVisible();
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Import \d+ rows?$/ })
    .click();
  await expect(page.getByText(/^Import finished/)).toBeVisible();

  const printers = await app.api<{ items: { serial: string | null }[] }>("GET", "/api/printers");
  expect(printers.items.map((p) => p.serial)).toEqual(["MOCK0001"]);
});

test("a new row set to Skip is remembered, and shows as skipped next time", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/integrations", { adapterId: "mock", secrets: { token: "t" } });

  await page.goto("/printers/settings/sources");
  await lineMenu(page, "Printers");
  await page.getByRole("link", { name: "Review and import" }).click();
  await expect(page.getByRole("cell", { name: "MOCK0001" })).toBeVisible();
  await page.getByRole("combobox", { name: /^Action for row/ }).click();
  await page.getByRole("option", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Dismiss 1 row" }).click();
  await expect(page.getByText(/^Import finished/)).toBeVisible();

  await page.goto("/printers/settings/sources");
  await lineMenu(page, "Printers");
  await page.getByRole("link", { name: "Review and import" }).click();
  await expect(page.getByText("You skipped this")).toBeVisible();
  const printers = await app.api<{ items: unknown[] }>("GET", "/api/printers");
  expect(printers.items).toEqual([]);
});
