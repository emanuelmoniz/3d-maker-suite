import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  type Api,
  addFile,
  addRoots,
  hasHorizontalScroll,
  pick,
  png,
  saveChanges,
  seedProject,
} from "./helpers.ts";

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
  await seedProject(app.api, "Widget B");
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

  // The project's page links the list, filtered to its own listings.
  await page.goto(`/projects/${a.id}`);
  const header = page.locator("main header");
  await expect(header.getByRole("link", { name: "Publishing" })).toBeVisible();
  await header.getByRole("link", { name: "Publishing" }).click();
  await expect(page).toHaveURL(/\/publishing\?number=/);
  await expect(page.getByRole("row").filter({ hasText: "Widget A" })).toHaveCount(1);
  await expect(page.getByRole("row").filter({ hasText: "Widget B" })).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "Widget C" })).toHaveCount(0);

  // The row's trash icon takes only the listing.
  await page.goto("/publishing");
  const rowA = page.getByRole("row").filter({ hasText: "Widget A" });
  await rowA.getByRole("button", { name: "Delete the listing of Widget A" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete the listing of Widget A?" });
  await expect(confirm).toContainText(
    "The listing's texts, image choices and checklist are deleted.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(rowA).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "Widget B" })).toHaveCount(1);

  // Back on the project's page, Publish starts a listing again.
  await page.goto(`/projects/${a.id}`);
  const publish = page.locator("main header").getByRole("button", {
    name: "Publish",
    exact: true,
  });
  await expect(publish).toBeVisible();
  await publish.click();
  await expect(page).toHaveURL(/\/publishing\/[0-9a-f-]+$/);
});

test("publishing: tick two listings and delete them together", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const a = await seedProject(app.api, "Widget A");
  const b = await seedProject(app.api, "Widget B");
  const c = await seedProject(app.api, "Widget C");
  for (const p of [a, b, c])
    await app.api("POST", "/api/publications", { platform: "makerworld", projectIds: [p.id] });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/publishing");
  for (const name of ["Widget A", "Widget B"])
    await page.getByRole("checkbox", { name: `Select ${name}` }).check();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete 2" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete 2 listings?" });
  await expect(confirm).toContainText(
    "The listings' texts, image choices and checklists are deleted.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted 2 of 2")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Widget A" })).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "Widget B" })).toHaveCount(0);
  // The unticked listing stays, and every project stays.
  await expect(page.getByRole("row").filter({ hasText: "Widget C" })).toHaveCount(1);
  const projects = await app.api<{ items: { id: string }[] }>("GET", "/api/projects");
  expect(projects.items).toHaveLength(3);
});

test("publishing: the project's link lists its own listings only, not the same name", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const widget = await seedProject(app.api, "Widget");
  const widgetB = await seedProject(app.api, "Widget B");
  for (const p of [widget, widgetB])
    await app.api("POST", "/api/publications", { platform: "makerworld", projectIds: [p.id] });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/projects/${widget.id}`);
  await page.locator("main header").getByRole("link", { name: "Publishing" }).click();
  // The exact project by its number: one row, "Widget B" stays out.
  await expect(page.getByRole("row").filter({ hasText: "Widget" })).toHaveCount(1);
});

test("publishing: the project page's header order is Edit, Publish, Archive", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const project = await seedProject(app.api, "Widget");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/projects/${project.id}`);
  const header = page.locator("main header");
  const edit = (await header.getByRole("link", { name: "Edit" }).boundingBox())!;
  const publish = (await header
    .getByRole("button", { name: "Publish", exact: true })
    .boundingBox())!;
  const archive = (await header.getByRole("button", { name: "Archive" }).boundingBox())!;
  expect(edit.x).toBeLessThan(publish.x);
  expect(publish.x).toBeLessThan(archive.x);
});

test("publishing: a reader sees the link on a project with a listing and nothing on one without", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const listed = await seedProject(app.api, "Listed");
  const plain = await seedProject(app.api, "Plain");
  await app.api("POST", "/api/publications", { platform: "makerworld", projectIds: [listed.id] });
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
  const header = page.locator("main header");
  await page.goto(`/projects/${listed.id}`);
  await expect(header.getByRole("link", { name: "Publishing" })).toBeVisible();
  await expect(header.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
  await page.goto(`/projects/${plain.id}`);
  await expect(header.getByRole("link", { name: "Publishing" })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
});

test("publishing: with the module off the project page shows no publishing button", async ({
  page,
  app,
}) => {
  const project = await seedProject(app.api, "Widget");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/projects/${project.id}`);
  const header = page.locator("main header");
  await expect(header.getByRole("link", { name: "Publishing" })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
});

/** A listing page with publishing on and one listing of `name`, opened. */
async function openListing(page: Page, app: { api: Api }, name = "Widget") {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const project = await seedProject(app.api, name);
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);
  return { project, id: created.created[0] };
}

test("publishing: the listing's texts save and a reload keeps them", async ({ page, app }) => {
  const { project } = await openListing(page, app);
  await page.getByRole("textbox", { name: "Title" }).fill("My widget");
  await page.getByRole("textbox", { name: "Description" }).fill("A sturdy widget.");
  await page.getByRole("textbox", { name: "Tags" }).fill("print");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await saveChanges(page);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("My widget");
  await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue("A sturdy widget.");
  await expect(page.getByText("print", { exact: true })).toBeVisible();
  // The project itself is untouched: its name is still the seeded one.
  const again = await app.api<{ items: { id: string; name: string }[] }>("GET", "/api/projects");
  expect(again.items.find((p) => p.id === project.id)?.name).toBe("Widget");
});

test("publishing: Remix shows the source model field", async ({ page, app }) => {
  await openListing(page, app);
  await expect(page.getByLabel("Source model")).toHaveCount(0);
  await pick(page.getByLabel("Source"), "Remix");
  await expect(page.getByLabel("Source model")).toBeVisible();
  await page.getByLabel("Source model").fill("https://example.com/model/1");
  await saveChanges(page);
  await page.reload();
  await expect(page.getByLabel("Source model")).toHaveValue("https://example.com/model/1");
});

test("publishing: Fill from the project puts its description and facts in, and asks first when typed", async ({
  page,
  app,
}) => {
  const { project } = await openListing(page, app);
  await app.api("PATCH", `/api/projects/${project.id}`, {
    description: "A widget that holds things.",
  });
  await page.reload();
  // Empty description: it fills straight away, and the empty title takes the project's name.
  await page.getByRole("button", { name: "Fill from the project" }).click();
  await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue(
    "A widget that holds things.",
  );
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Widget");
  // With text typed, it asks first, and Confirm replaces it.
  await page.getByRole("textbox", { name: "Description" }).fill("Mine.");
  await page.getByRole("button", { name: "Fill from the project" }).click();
  const ask = page.getByRole("dialog", { name: "Replace the description?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue(
    "A widget that holds things.",
  );
});

test("publishing: leaving with changes asks", async ({ page, app }) => {
  await openListing(page, app);
  await page.getByRole("textbox", { name: "Title" }).fill("Unsaved");
  await page.getByRole("link", { name: "Back" }).click();
  const ask = page.getByRole("dialog", { name: "Leave without saving?" });
  await expect(ask).toBeVisible();
  // Cancel stays on the page with the edit.
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Unsaved");
  await expect(ask).toHaveCount(0);
});

test("publishing: a listing's images are sorted into roles, uploaded, moved, ordered and saved", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const root = app.makeProjectDir("Widget");
  const dir = join(root, "Widget");
  for (const n of ["front.png", "back.png"]) writeFileSync(join(dir, n), png(30));
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(
      async () => (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items.length,
    )
    .toBe(1);
  const project = (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items[0];
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);

  const cover = page.getByRole("region", { name: /^Cover/ });
  const photos = page.getByRole("region", { name: /^Real photos/ });
  const renders = page.getByRole("region", { name: /^Renders/ });

  // From the project: the cover takes front.png; back.png stays for the photos.
  await cover.getByRole("button", { name: "Add images" }).click();
  await cover.getByLabel("Cover").fill("front");
  await cover.getByRole("button", { name: "front.png" }).click();
  await cover.getByRole("button", { name: "Add selected" }).click();
  await expect(cover.getByText("front.png")).toBeVisible();
  await expect(cover.getByText("1 of 1")).toBeVisible();

  // Real photos: back.png from the project, and an upload into the project's photos folder.
  await photos.getByRole("button", { name: "Add images" }).click();
  await photos.getByLabel("Real photos").fill("back");
  await photos.getByRole("button", { name: "back.png" }).click();
  await photos.getByRole("button", { name: "Add selected" }).click();
  // The panel closed with the add; open it again for the upload.
  await photos.getByRole("button", { name: "Add images" }).click();
  await photos.getByRole("button", { name: "Upload" }).click();
  await photos
    .getByLabel("Upload images")
    .setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: png(60) });
  await expect(photos.getByText("photos/shot.png")).toBeVisible();

  // Renders: upload one, move it to real photos and back.
  await renders.getByRole("button", { name: "Add images" }).click();
  await renders.getByRole("button", { name: "Upload" }).click();
  await renders
    .getByLabel("Upload images")
    .setInputFiles({ name: "art.png", mimeType: "image/png", buffer: png(90) });
  await expect(renders.getByText("renders/art.png")).toBeVisible();
  await page.getByLabel("Move renders/art.png", { exact: true }).click();
  await page.getByRole("button", { name: "Move to Real photos" }).click();
  await expect(photos.getByText("renders/art.png")).toBeVisible();
  await expect(renders.getByText("renders/art.png")).toHaveCount(0);
  await page.getByLabel("Move renders/art.png", { exact: true }).click();
  await page.getByRole("button", { name: "Move to Renders" }).click();
  await expect(renders.getByText("renders/art.png")).toBeVisible();

  // Order inside the group: shot.png moves left, before back.png.
  await photos.getByRole("button", { name: "Move left" }).nth(1).click();
  await expect(photos.getByRole("listitem").first()).toContainText("photos/shot.png");

  // Save and reload: the roles, the order and the uploads stay.
  await saveChanges(page);
  await page.reload();
  await expect(cover.getByText("front.png")).toBeVisible();
  await expect(photos.getByRole("listitem").first()).toContainText("photos/shot.png");
  await expect(renders.getByText("renders/art.png")).toBeVisible();
  // The files are on disk, not replaced: the project keeps its own two.
  const files = await app.api<{ meta: { files: { path: string }[] } }>(
    "GET",
    `/api/projects/${project.id}`,
  );
  expect(files.meta.files.some((f) => f.path === "photos/shot.png")).toBe(true);
  expect(files.meta.files.some((f) => f.path === "renders/art.png")).toBe(true);
});

test("publishing: the checklist runs from an empty listing to Ready, and a photo removed puts it back to Preparing", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const root = app.makeProjectDir("Widget");
  const dir = join(root, "Widget");
  writeFileSync(join(dir, "widget.stl"), "solid widget\nendsolid widget\n");
  for (const n of ["front.png", "p1.png", "p2.png", "p3.png"]) writeFileSync(join(dir, n), png(30));
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(
      async () => (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items.length,
    )
    .toBe(1);
  const project = (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items[0];
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);

  // The checklist is open while required lines are missing.
  await expect(page.getByRole("heading", { name: /Checklist/ })).toBeVisible();

  await page.getByRole("textbox", { name: "Title" }).fill("My widget");
  await page.getByRole("textbox", { name: "Description" }).fill("A sturdy widget.");
  await page.getByLabel("Category").fill("Decor");
  await pick(page.getByLabel("Licence"), "CC BY");
  await pick(page.getByLabel("Visibility"), "public");
  await addFile(page.getByRole("group", { name: "Files", exact: true }), "widget.stl");

  const cover = page.getByRole("region", { name: /^Cover/ });
  await cover.getByRole("button", { name: "Add images" }).click();
  await cover.getByLabel("Cover").fill("front");
  await cover.getByRole("button", { name: "front.png" }).click();
  await cover.getByRole("button", { name: "Add selected" }).click();

  const photos = page.getByRole("region", { name: /^Real photos/ });
  await photos.getByRole("button", { name: "Add images" }).click();
  await photos.getByLabel("Real photos").fill("p");
  // One pick at a time, each waited for: the picker's chips are the first list while the group
  // is empty, and a click only counts once its chip is there.
  const chips = photos.locator("ul").first().locator("li");
  for (const [i, n] of ["p1.png", "p2.png", "p3.png"].entries()) {
    await photos.getByRole("button", { name: n }).click();
    await expect(chips).toHaveCount(i + 1);
  }
  await photos.getByRole("button", { name: "Add selected" }).click();

  // The three required confirmations, ticked by hand. A click, not a check: once ticked the line
  // shows its done icon instead of the checkbox, so the checked state never settles on it.
  await page
    .getByRole("checkbox", {
      name: "The cover shows the complete model and looks like the real print.",
    })
    .click();
  await page
    .getByRole("checkbox", {
      name: "These are photos I took of my own print, from different angles.",
    })
    .click();
  await page
    .getByRole("checkbox", { name: "The photos are finished, complete and sharp, not cropped." })
    .click();

  await saveChanges(page);
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();

  // A photo out: the listing is preparing again.
  await photos.getByRole("button", { name: "Remove p1.png" }).click();
  await saveChanges(page);
  await expect(page.getByText("Preparing", { exact: true })).toBeVisible();
});

test("publishing: the listing's files are picked, added, removed and saved", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const root = app.makeProjectDir("Widget");
  const dir = join(root, "Widget");
  writeFileSync(join(dir, "widget.stl"), "solid widget\nendsolid widget\n");
  writeFileSync(join(dir, "bracket.stl"), "solid bracket\nendsolid bracket\n");
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(
      async () => (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items.length,
    )
    .toBe(1);
  const project = (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items[0];
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  // The listing starts with the project's main model file; the test starts from none added.
  await app.api("PATCH", `/api/publications/${created.created[0]}`, { files: [] });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);

  const files = page.getByRole("group", { name: "Files", exact: true });
  const pickField = files.getByRole("combobox", { name: "Pick a file" });
  const rows = files.getByRole("listitem");
  // Nothing added yet: the text stands, and the picker offers both of the project's model files.
  await expect(files.getByText("No files added yet.")).toBeVisible();
  await pickField.click();
  await expect(files.getByRole("option", { name: "widget.stl" })).toBeVisible();
  await expect(files.getByRole("option", { name: "bracket.stl" })).toBeVisible();

  // Added: it leaves the picker's options and stands as a row under it.
  await addFile(files, "widget.stl");
  await expect(rows).toHaveText(["widget.stl"]);
  await pickField.click();
  await expect(files.getByRole("option", { name: "widget.stl" })).toHaveCount(0);
  await expect(files.getByRole("option", { name: "bracket.stl" })).toBeVisible();

  // Removed: it is out of the rows and offered again.
  await files.getByRole("button", { name: "Remove widget.stl" }).click();
  await expect(rows.filter({ hasText: "widget.stl" })).toHaveCount(0);
  await pickField.click();
  await expect(files.getByRole("option", { name: "widget.stl" })).toBeVisible();

  // Saved and reloaded: the choice stays, and the other file is still not added.
  await addFile(files, "bracket.stl");
  await saveChanges(page);
  await page.reload();
  await expect(rows).toHaveText(["bracket.stl"]);
});

test("publishing: copy, download, mark as published, and mark again after the model changed", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const root = app.makeProjectDir("Widget");
  const dir = join(root, "Widget");
  writeFileSync(join(dir, "widget.stl"), "solid widget\nendsolid widget\n");
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(
      async () => (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items.length,
    )
    .toBe(1);
  const project = (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items[0];
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);

  await page.getByRole("textbox", { name: "Title" }).fill("My widget");
  await page
    .getByRole("textbox", { name: "Description" })
    .fill("A **sturdy** widget.\n\n- holds things");
  await addFile(page.getByRole("group", { name: "Files", exact: true }), "widget.stl");
  await saveChanges(page);

  const publish = page.getByRole("region", { name: "Publish", exact: true });
  // The open required items are a note, not a block: the copy works all the same.
  await expect(publish.getByText(/required items are still open/)).toBeVisible();

  // Copy the title: plain text. The copy button is found in its field's group.
  await publish
    .getByRole("group", { name: "Title", exact: true })
    .getByRole("button", { name: "Copy", exact: true })
    .click();
  await expect(publish.getByText("Copied")).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("My widget");

  // Copy the description with formatting: the rendered markdown, headings and list and all. The
  // copy is async, so the item is read once the write has landed (an early read sees the plain
  // copy's item, without the HTML).
  const readHtml = () =>
    page.evaluate(async () => {
      try {
        const [item] = await navigator.clipboard.read();
        return await item.getType("text/html").then((b) => b.text());
      } catch {
        return "";
      }
    });
  const desc = publish.getByRole("group", { name: "Description", exact: true });
  await desc.getByRole("button", { name: "Copy with formatting" }).click();
  await expect.poll(readHtml).toContain("<strong>sturdy</strong>");
  await expect.poll(readHtml).toContain("<li>");
  await desc.getByRole("button", { name: "Copy as Markdown" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("**sturdy**");

  // Download files: the zip named after the project.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    publish.getByRole("link", { name: "Download files" }).click(),
  ]);
  expect(download.suggestedFilename()).toContain("Widget");

  // Mark as published: the dialog asks the page's address, which can be left empty.
  await publish.getByRole("button", { name: "Mark as published" }).click();
  const ask = page.getByRole("dialog", { name: "Mark as published" });
  await ask.getByLabel("Address of the page").fill("https://makerworld.com/en/models/123");
  await ask.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
  await expect(publish.getByRole("link", { name: "Open the listing on the site" })).toBeVisible();

  // The model replaced: changed on the page and in the list, and marked again.
  writeFileSync(join(dir, "widget.stl"), "solid changed widget\nendsolid changed widget\n");
  await page.reload();
  await expect(page.getByText("Changed since published", { exact: true })).toBeVisible();
  await page.goto("/publishing");
  await expect(page.getByRole("row").filter({ hasText: "Widget" })).toContainText(
    "Changed since published",
  );
  await page.getByRole("link", { name: "Widget" }).click();
  await publish.getByRole("button", { name: "Mark this version as published" }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
});

test("publishing: the listing page's layout", async ({ page, app }) => {
  await openListing(page, app);
  const publish = page.getByRole("region", { name: "Publish", exact: true });

  // A listing without a description: the Description group shows, both its buttons disabled.
  const desc = publish.getByRole("group", { name: "Description", exact: true });
  await expect(desc).toBeVisible();
  await expect(desc.getByRole("button", { name: "Copy with formatting" })).toBeDisabled();
  await expect(desc.getByRole("button", { name: "Copy as Markdown" })).toBeDisabled();

  // 1280 px: Checklist takes the whole width under Listing, two columns of lines.
  const listing = page.getByRole("region", { name: "Listing", exact: true });
  // The region's name is the heading with its count ("Checklist 0 of 19 done").
  const checklist = page.getByRole("region", { name: /^Checklist/ });
  const lb = (await listing.boundingBox())!;
  const cb = (await checklist.boundingBox())!;
  expect(cb.x).toBe(lb.x);
  expect(cb.width).toBe(lb.width);
  expect(cb.y).toBeGreaterThanOrEqual(lb.y + lb.height);

  const lines = checklist.locator("ul").first().locator("li");
  const l1 = (await lines.nth(0).boundingBox())!;
  const l2 = (await lines.nth(1).boundingBox())!;
  expect(Math.abs(l2.y - l1.y)).toBeLessThan(1);

  // Title, Tags and Description sit on one line, above Download files.
  const groups = [
    publish.getByRole("group", { name: "Title", exact: true }),
    publish.getByRole("group", { name: "Tags", exact: true }),
    desc,
  ];
  const boxes = [];
  for (const g of groups) boxes.push((await g.boundingBox())!);
  for (const b of boxes.slice(1)) expect(Math.abs(b.y - boxes[0].y)).toBeLessThan(1);
  const download = await publish.getByRole("link", { name: "Download files" }).boundingBox();
  expect(download).not.toBeNull();
  expect(boxes[0].y).toBeLessThan(download!.y);

  // 390 px: the lines stand one under the other and nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  const n1 = (await lines.nth(0).boundingBox())!;
  const n2 = (await lines.nth(1).boundingBox())!;
  expect(n2.y).toBeGreaterThanOrEqual(n1.y + n1.height);
  expect(await hasHorizontalScroll(page)).toBe(false);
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
  // No trash icon and no checkbox: the reader can't delete a listing or a row of them.
  await expect(page.getByRole("button", { name: /Delete the listing of/ })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});
