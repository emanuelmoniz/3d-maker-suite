import { expect, test } from "./fixtures.ts";
import { seedProject } from "./helpers.ts";

test("publishing is off by default: its address sends home with the message", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/publishing");
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByText("Publishing is off. An admin can turn it on in Settings."),
  ).toBeVisible();
  // The item is gone from the nav while the module is off.
  await expect(page.getByRole("link", { name: "Publishing" })).toHaveCount(0);
});

test("publishing on: the list shows a listing made through the API", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const project = await seedProject(app.api, "Widget");
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/publishing");
  const row = page.getByRole("row").filter({ hasText: "Widget" });
  await expect(row).toContainText("Preparing");
  await expect(row.getByRole("link")).toBeVisible();

  await page.getByRole("link", { name: "Widget" }).click();
  await expect(page).toHaveURL(new RegExp(`/publishing/${created.created[0]}$`));
});
