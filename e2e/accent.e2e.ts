import { expect, test } from "./fixtures.ts";

test("settings: the accent selector shows the picked color at once and after a reload", async ({
  page,
}) => {
  await page.goto("/settings");
  const accent = page.getByRole("combobox", { name: "Accent colour" });
  await accent.click();
  await page.getByRole("option", { name: "Rose" }).click();
  await expect(accent).toHaveValue("Rose");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Accent colour" })).toHaveValue("Rose");
});

test("settings: your own color applies at once, survives a reload, and a name hides the box", async ({
  page,
}) => {
  await page.goto("/settings");
  const accent = page.getByRole("combobox", { name: "Accent colour" });
  await accent.click();
  await page.getByRole("option", { name: "Custom" }).click();
  const box = page.getByLabel("Your own color");
  await expect(box).toBeVisible();
  const [patch] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes("/api/preferences") && r.request().method() === "PATCH",
    ),
    box.fill("#aa3300"),
  ]);
  expect(patch.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("data-accent", "custom");
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
      ),
    )
    .toBe("#aa3300");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "custom");
  await expect(box).toBeVisible();
  await accent.click();
  await page.getByRole("option", { name: "Rose" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-accent", "rose");
});
