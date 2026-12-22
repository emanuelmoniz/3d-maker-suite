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

test("the app's own logo takes the accent", async ({ page }) => {
  await page.goto("/");
  const mark = page.getByRole("img", { name: "3D Maker Suite" }).first();
  const paint = () =>
    page.evaluate(() => {
      const p = document.createElement("div");
      p.style.backgroundColor = "var(--accent)";
      document.body.append(p);
      const c = getComputedStyle(p).backgroundColor;
      p.remove();
      return c;
    });
  const bg = () => mark.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg()).toBe(await paint());
  expect(await mark.evaluate((el) => getComputedStyle(el).maskImage)).toContain("icon.svg");
  const teal = await bg();
  await page.goto("/settings");
  const accent = page.getByRole("combobox", { name: "Accent colour" });
  await accent.click();
  await page.getByRole("option", { name: "Rose" }).click();
  await expect(accent).toHaveValue("Rose");
  await page.goto("/");
  expect(await bg()).toBe(await paint());
  expect(await bg()).not.toBe(teal);
});

test("the tab's icon takes the accent", async ({ page }) => {
  await page.goto("/settings");
  const accent = page.getByRole("combobox", { name: "Accent colour" });
  const iconTinted = (light: string, dark: string) =>
    page.evaluate(
      ([l, d]) => {
        const href = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? "";
        return (
          href.startsWith("data:image/svg+xml,") &&
          decodeURIComponent(href).includes(
            document.documentElement.dataset.theme === "dark" ? d : l,
          )
        );
      },
      [light, dark],
    );
  await accent.click();
  await page.getByRole("option", { name: "Rose" }).click();
  await expect(accent).toHaveValue("Rose");
  await expect.poll(() => iconTinted("#9d4b5a", "#ed93a1")).toBe(true);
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
  await expect.poll(() => iconTinted("#aa3300", "#c4704d")).toBe(true);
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
