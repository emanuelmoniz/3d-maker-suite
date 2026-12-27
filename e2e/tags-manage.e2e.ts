import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { asAdmin, openFilter, seedPrinter, seedProject } from "./helpers.ts";

const PASSWORD = "correct horse";
// The seeded Editor role (migration 0086).
const EDITOR = "00000000-0000-4000-8000-000000000002";

const tabs = (page: Page) => page.getByRole("navigation", { name: "Settings sections" });
const table = (page: Page) => page.getByRole("table", { name: "Tags" });
const row = (page: Page, name: string) => table(page).getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");

/** A print of the project, tagged with the tag. */
async function seedTaggedPrint(
  api: <T = unknown>(m: string, p: string, b?: unknown) => Promise<T>,
  printerId: string,
  projectId: string,
  tagId: string,
  title: string,
) {
  const print = await api<{ id: string }>("POST", "/api/prints", {
    printerId,
    projectId,
    title,
    startedAt: new Date().toISOString(),
    outcome: "success",
    usages: [],
  });
  await api("PUT", `/api/tags/taggings/print/${print.id}`, { tagIds: [tagId] });
  return print;
}

test("tags manage: add waits for a place, then the tag is in the list", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.goto("/settings/tags");
  await page.getByRole("button", { name: "Add tag" }).click();
  const save = dialog(page).getByRole("button", { name: "Save" });
  // A new tag starts with no place ticked, so Save waits for one.
  await expect(save).toBeDisabled();
  await dialog(page).getByLabel("Name", { exact: true }).fill("Gift");
  await expect(save).toBeDisabled();
  await dialog(page).getByRole("checkbox", { name: "Projects", exact: true }).check();
  await expect(save).toBeEnabled();
  await save.click();
  await expect(dialog(page)).toBeHidden();
  await expect(row(page, "Gift")).toBeVisible();
  await expect(row(page, "Gift").getByText("Projects", { exact: true })).toBeVisible();
});

test("tags manage: rename and recolor, and a project's list shows it", async ({ page, app }) => {
  const project = await seedProject(app.api, "Gift One");
  const tag = await app.api<{ id: string }>("POST", "/api/tags", {
    name: "Gift",
    color: "#3b82f6",
    entityTypes: ["project", "print"],
  });
  await app.api("PUT", `/api/tags/taggings/project/${project.id}`, { tagIds: [tag.id] });
  await asAdmin(page);

  await page.goto("/settings/tags");
  await page.getByRole("button", { name: "Edit Gift" }).click();
  await dialog(page).getByLabel("Name", { exact: true }).fill("Gift2");
  await dialog(page).getByLabel("Color", { exact: true }).fill("#ff0000");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(row(page, "Gift2")).toBeVisible();

  await page.goto("/projects");
  const pill = page.getByText("Gift2", { exact: true }).last().locator("xpath=..");
  await expect(pill).toHaveCSS("background-color", "rgb(255, 0, 0)");
});

test("tags manage: untick a used type warns, and Save takes the tag off them", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const project = await seedProject(app.api, "Keeps It");
  const tag = await app.api<{ id: string }>("POST", "/api/tags", {
    name: "Gift",
    color: "#3b82f6",
    entityTypes: ["project", "print"],
  });
  await seedTaggedPrint(app.api, printer.id, project.id, tag.id, "P1");
  await seedTaggedPrint(app.api, printer.id, project.id, tag.id, "P2");
  await app.api("PUT", `/api/tags/taggings/project/${project.id}`, { tagIds: [tag.id] });
  await asAdmin(page);

  await page.goto("/settings/tags");
  await page.getByRole("button", { name: "Edit Gift" }).click();
  await dialog(page).getByRole("checkbox", { name: "Prints", exact: true }).uncheck();
  await expect(dialog(page).getByText("Saving also takes this tag off 2 prints.")).toBeVisible();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  const prints = await page.request
    .get("/api/tags/taggings?entityType=print")
    .then((r) => r.json());
  expect(prints.filter((g) => g.tagId === tag.id)).toHaveLength(0);
  const projects = await page.request
    .get("/api/tags/taggings?entityType=project")
    .then((r) => r.json());
  expect(projects.filter((g) => g.tagId === tag.id)).toHaveLength(1);
});

test("tags manage: delete says how many items use it, and removes it for good", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const project = await seedProject(app.api, "Gone");
  const tag = await app.api<{ id: string }>("POST", "/api/tags", {
    name: "Gift",
    color: "#3b82f6",
    entityTypes: ["print"],
  });
  await seedTaggedPrint(app.api, printer.id, project.id, tag.id, "P1");
  await asAdmin(page);

  await page.goto("/settings/tags");
  await page.getByRole("button", { name: "Delete Gift" }).click();
  await expect(dialog(page)).toContainText("Used by 1 print. The tag is removed from all of them.");
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await expect(row(page, "Gift")).toHaveCount(0);
  const prints = await page.request
    .get("/api/tags/taggings?entityType=print")
    .then((r) => r.json());
  expect(prints.filter((g) => g.tagId === tag.id)).toHaveLength(0);
});

test("tags manage: tick three and delete them with the sums", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  const project = await seedProject(app.api, "Three");
  const ids: string[] = [];
  for (const name of ["Gift", "Home", "Kids"]) {
    const tag = await app.api<{ id: string }>("POST", "/api/tags", {
      name,
      color: "#3b82f6",
      entityTypes: ["print"],
    });
    ids.push(tag.id);
    await seedTaggedPrint(app.api, printer.id, project.id, tag.id, name);
  }
  await asAdmin(page);

  await page.goto("/settings/tags");
  for (const name of ["Gift", "Home", "Kids"])
    await table(page)
      .getByRole("checkbox", { name: `Select ${name}` })
      .check();
  await expect(page.getByText("3 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete 3" }).click();
  await expect(dialog(page)).toContainText("Delete 3 tags?");
  await expect(dialog(page)).toContainText(
    "Used by 3 prints. The tag is removed from all of them.",
  );
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Deleted 3 of 3")).toBeVisible();
  for (const name of ["Gift", "Home", "Kids"]) await expect(row(page, name)).toHaveCount(0);
});

test("tags manage: the Used in filter keeps the tags of one type", async ({ page, app }) => {
  await app.api("POST", "/api/tags", {
    name: "Prints only",
    color: "#3b82f6",
    entityTypes: ["print"],
  });
  await app.api("POST", "/api/tags", {
    name: "Projects only",
    color: "#3b82f6",
    entityTypes: ["project"],
  });
  await asAdmin(page);

  await page.goto("/settings/tags");
  const popover = await openFilter(page, "Used in");
  await popover.getByRole("checkbox", { name: "Prints", exact: true }).check();
  await popover.getByRole("button", { name: "Apply" }).click();
  await expect(row(page, "Prints only")).toBeVisible();
  await expect(row(page, "Projects only")).toHaveCount(0);
});

test("tags manage: the tab is gone while Tags is off and without the right", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/settings");
  await expect(tabs(page).getByRole("link", { name: "Tags", exact: true })).toBeVisible();

  await page.request.patch("/api/preferences", { data: { tagsEnabled: false } });
  await page.goto("/settings/tags");
  // The tab's right is its route's, and the switch off hides it: the address lands on General.
  await expect(page).toHaveURL(/\/settings$/);
  await expect(tabs(page).getByRole("link", { name: "Tags", exact: true })).toHaveCount(0);

  await page.request.patch("/api/preferences", { data: { tagsEnabled: true } });
  await page.request.post("/api/users", {
    data: {
      displayName: "Eva Editor",
      email: "eva@example.com",
      password: PASSWORD,
      roleId: EDITOR,
    },
  });
  await page.context().clearCookies();
  await page.request.post("/api/auth/login", {
    data: { email: "eva@example.com", password: PASSWORD },
  });
  await page.goto("/settings/tags");
  await expect(page.getByRole("heading", { name: "You can't open this" })).toBeVisible();
});
