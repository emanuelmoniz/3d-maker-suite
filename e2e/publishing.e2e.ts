import { expect, test } from "./fixtures.ts";
import { seedProject } from "./helpers.ts";

// The seeded viewer role: reads everything, writes nothing.
const VIEWER = "00000000-0000-4000-8000-000000000003";
const PASSWORD = "correct horse";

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

test("publishing: add two projects, open one from its page, remove a listing", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const a = await seedProject(app.api, "Widget A");
  const b = await seedProject(app.api, "Widget B");
  await seedProject(app.api, "Widget C");

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/publishing");
  // The header's add, on the empty state too.
  await page.getByRole("button", { name: "Add projects" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add projects" });
  await expect(dialog.getByRole("combobox")).toHaveValue("MakerWorld");
  // Typed first: the typed text keeps the offer list open when Save is pressed, so the
  // button does not shift out from under the click (SearchPicker closes on blur otherwise).
  const projects = dialog.getByPlaceholder("Search…");
  await projects.fill("Widget");
  await dialog.getByRole("button", { name: "1-Widget A" }).click();
  await dialog.getByRole("button", { name: "2-Widget B" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();

  // Several stay on the list with the result.
  await expect(page.getByText("2 projects added.")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Widget A" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Widget B" })).toBeVisible();

  // The picker no longer offers them; the project without a listing is still there.
  await page.getByRole("button", { name: "Add projects" }).first().click();
  await projects.fill("Widget");
  await expect(dialog.getByRole("button", { name: "3-Widget C" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Widget A/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Widget B/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // The project's page opens its listing.
  await page.goto(`/projects/${a.id}`);
  const listing = page.getByRole("link", { name: "MakerWorld" });
  await expect(listing).toBeVisible();
  await listing.click();
  await expect(page).toHaveURL(/\/publishing\/[0-9a-f-]+$/);

  // Remove takes only the listing.
  await page.goto("/publishing");
  const rowA = page.getByRole("row").filter({ hasText: "Widget A" });
  await rowA.getByRole("button", { name: "Remove" }).click();
  const confirm = page.getByRole("dialog", { name: "Remove the listing?" });
  await expect(confirm).toContainText("The texts, image choices and checklist are deleted.");
  await confirm.getByRole("button", { name: "Confirm" }).click();
  await expect(rowA).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "Widget B" })).toHaveCount(1);

  // Back on the project's page, the listing can be prepared again.
  await page.goto(`/projects/${a.id}`);
  await expect(page.getByRole("link", { name: "MakerWorld" })).toHaveCount(0);
  await page.getByRole("button", { name: "Prepare for publishing" }).click();
  await expect(page).toHaveURL(/\/publishing\/[0-9a-f-]+$/);
});

test("publishing: a reader sees the listings and no buttons", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const project = await seedProject(app.api, "Widget");
  await app.api("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: PASSWORD },
  });
  await page.request.post("/api/users", {
    data: {
      displayName: "Vic Viewer",
      email: "vic@example.com",
      password: PASSWORD,
      roleId: VIEWER,
    },
  });
  await page.context().clearCookies();
  await page.request.post("/api/auth/login", {
    data: { email: "vic@example.com", password: PASSWORD },
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/publishing");
  await expect(page.getByRole("row").filter({ hasText: "Widget" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add projects" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
});
