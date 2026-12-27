import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  addRoots,
  asAdmin,
  hasHorizontalScroll,
  openFilter,
  openSections,
  pick,
  saveChanges,
  seedPrinter,
  seedProject,
  seedSpool,
} from "./helpers.ts";

/** The field's input: one searchable field to find, add or create a tag. */
const field = (page: Page) => page.getByLabel("Find or create a tag", { exact: true });

/** The row's button: **Add** for a tag that exists, **Create** for a name nobody uses. */
const act = (page: Page) =>
  page.getByRole("group", { name: "Tags" }).getByRole("button", { name: /^(Add|Create)$/ });

/** The color input takes a value React sees (a controlled input, set through its native setter). */
const setColor = (page: Page, hex: string) =>
  page.getByLabel("Tag color", { exact: true }).evaluate((el, hex) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, hex);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, hex);

test("tags edit: a project shows its own tags as pills; add, create with a color, remove, Save", async ({
  page,
  app,
}) => {
  const project = await seedProject(app.api, "Lamp");
  const all: { id: string }[] = [];
  for (let i = 0; i < 60; i++)
    all.push(
      await app.api<{ id: string }>("POST", "/api/tags", { name: `Tag ${i}`, color: "#3b82f6" }),
    );
  await app.api("PUT", `/api/tags/taggings/project/${project.id}`, {
    tagIds: [all[0].id, all[1].id],
  });

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  // Only the item's two tags show, however many exist.
  await expect(page.locator("[data-chip]")).toHaveCount(2);

  // Add an existing one: type its name, pick it from the list, Add.
  await field(page).fill("Tag 3");
  await pick(field(page), "Tag 3");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Tag 3" })).toBeVisible();

  // Create one with a color: the button says Create.
  await setColor(page, "#ff0000");
  await field(page).fill("Fresh");
  await expect(act(page)).toHaveText("Create");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Fresh" })).toBeVisible();

  // Remove one with its x: Tag 1, Tag 3 and Fresh are left.
  await page.getByRole("button", { name: "Remove Tag 0" }).click();
  await expect(page.locator("[data-chip]")).toHaveCount(3);

  // Nothing on the item changed before Save.
  const before = await app.api<{ entityId: string; tagId: string }[]>(
    "GET",
    "/api/tags/taggings?entityType=project",
  );
  expect(
    before
      .filter((g) => g.entityId === project.id)
      .map((g) => g.tagId)
      .sort(),
  ).toEqual([all[0].id, all[1].id].sort());

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(new RegExp(`/projects/${project.id}$`));

  const fresh = (
    await app.api<{ name: string; color: string; entityTypes: string[]; id: string }[]>(
      "GET",
      "/api/tags",
    )
  ).find((x) => x.name === "Fresh");
  expect(fresh).toBeDefined();
  expect(fresh?.color).toBe("#ff0000");
  expect(fresh?.entityTypes).toEqual(["project"]);
  const after = await app.api<{ entityId: string; tagId: string }[]>(
    "GET",
    "/api/tags/taggings?entityType=project",
  );
  expect(
    after
      .filter((g) => g.entityId === project.id)
      .map((g) => g.tagId)
      .sort(),
  ).toEqual([all[1].id, all[3].id, fresh?.id].sort());
});

test("tags edit: a tag not allowed here is offered as Use here too, and Save allows it for both", async ({
  page,
  app,
}) => {
  const project = await seedProject(app.api, "Lamp");
  await app.api("POST", "/api/tags", {
    name: "PrintOnly",
    color: "#3b82f6",
    entityTypes: ["print"],
  });

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  // It is not in the field's list.
  await field(page).click();
  await expect(page.getByRole("option", { name: "PrintOnly" })).toHaveCount(0);
  // Typing its name offers to use it here too.
  await field(page).fill("PrintOnly");
  await expect(page.getByText('Use "PrintOnly" here too')).toBeVisible();
  await pick(field(page), "PrintOnly");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove PrintOnly" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(new RegExp(`/projects/${project.id}$`));
  // The server allowed it for this kind on Save.
  const tag = (await app.api<{ name: string; entityTypes: string[] }[]>("GET", "/api/tags")).find(
    (x) => x.name === "PrintOnly",
  );
  expect(tag?.entityTypes).toContain("project");
  expect(tag?.entityTypes).toContain("print");
});

test("tags edit: Enter in the closed field adds the tag and does not save the form", async ({
  page,
  app,
}) => {
  const project = await seedProject(app.api, "Lamp");
  await app.api("POST", "/api/tags", { name: "Gift", color: "#3b82f6" });
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  await field(page).fill("Gift"); // the list opens; Gift is the first match
  await field(page).press("Enter"); // picks it, the list closes, the field holds Gift
  await expect(field(page)).toHaveValue("Gift");
  await field(page).press("Enter"); // closed: presses the button
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  // The form did not save: still on the edit page, nothing on the item yet.
  await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/edit$`));
  const tagged = await app.api<{ entityId: string }[]>(
    "GET",
    "/api/tags/taggings?entityType=project",
  );
  expect(tagged.filter((g) => g.entityId === project.id)).toHaveLength(0);
});

test("tags edit: leaving the field with a typed name creates nothing", async ({ page, app }) => {
  const project = await seedProject(app.api, "Lamp");
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  await field(page).fill("Ghost");
  await page.getByLabel("Name", { exact: true }).click(); // leave the field
  // No tag was made and nothing is on the item.
  const tags = await app.api<{ name: string }[]>("GET", "/api/tags");
  expect(tags.some((x) => x.name === "Ghost")).toBe(false);
  await expect(page.locator("[data-chip]")).toHaveCount(0);
});

test("tags edit: an order gets a tag on the new form and on an existing one", async ({
  page,
  app,
}) => {
  const lamp = await seedProject(app.api, "Lamp");
  await app.api("POST", "/api/tags", { name: "Gift", color: "#3b82f6" });

  // The new form: the tag is saved with the order.
  await page.goto("/orders/new");
  await pick(page.getByLabel("Projects"), "1-Lamp");
  await page.getByLabel("Price").fill("100");
  await field(page).fill("Gift");
  await pick(field(page), "Gift");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Order 1" })).toBeVisible();

  // An existing one: the edit page holds its tags, and the detail page lists them.
  const order = await app.api<{ id: string }>("POST", "/api/orders", {
    projectIds: [lamp.id],
    price: 200,
  });
  await page.goto(`/orders/${order.id}/edit`);
  await field(page).fill("Gift");
  await pick(field(page), "Gift");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await page.waitForURL(new RegExp(`/orders/${order.id}$`));
  await expect(page.locator("dl").getByText("Gift", { exact: true })).toBeVisible();

  // The API: exactly one tagging per order.
  const tagged = await app.api<{ entityId: string }[]>(
    "GET",
    "/api/tags/taggings?entityType=order",
  );
  expect(tagged).toHaveLength(2);
});

test("tags edit: a quote gets a tag by Save changes; Save as new keeps it, and the document stays open", async ({
  page,
  app,
}) => {
  const lamp = await seedProject(app.api, "Lamp");
  await app.api("POST", "/api/tags", { name: "Gift", color: "#3b82f6" });
  const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
    projectIds: [lamp.id],
    form: {},
    cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
    quote: {
      unitCost: 0,
      labor: 0,
      failureMargin: 0,
      subtotal: 0,
      markup: 0,
      unitPrice: 0,
      quantity: 1,
      total: 0,
    },
  });

  await page.goto(`/quotes/${q.id}`);
  await field(page).fill("Gift");
  await pick(field(page), "Gift");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  const taggings = async () =>
    await app.api<{ entityId: string }[]>("GET", "/api/tags/taggings?entityType=quote");
  await expect
    .poll(async () => (await taggings()).filter((g) => g.entityId === q.id).length)
    .toBe(1);

  // Only a tag changed: the document does not wait for a save, so Generate stays enabled.
  await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeEnabled();

  // Save as new: the new quote gets the tags on the screen.
  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(
    page.getByRole("heading", { name: `${new Date().getFullYear()}/2`, level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await expect
    .poll(async () => (await taggings()).filter((g) => g.entityId !== q.id).length)
    .toBe(1);
});

// One test each: every kind of form adds a tag through the field.
for (const [kind, saveLabel, list, seed] of [
  [
    "print",
    "Save print",
    "/prints",
    async (api: Awaited<Parameters<typeof seedPrinter>[0]>) => {
      const printer = await seedPrinter(api);
      return api<{ id: string }>("POST", "/api/prints", {
        printerId: printer.id,
        startedAt: new Date().toISOString(),
        title: "Benchy",
        outcome: "success",
        usages: [],
      });
    },
  ],
  ["spool", "Save spool", "/filament/spools", seedSpool],
  ["printer", "Save", "/printers", seedPrinter],
  [
    "accessory",
    "Save",
    "/printers/accessories",
    async (api: Awaited<Parameters<typeof seedPrinter>[0]>) =>
      api<{ id: string }>("POST", "/api/accessories", { name: "AMS Unit", type: "AMS" }),
  ],
] as const) {
  test(`tags edit: the ${kind} form adds a tag`, async ({ page, app }) => {
    await app.api("POST", "/api/tags", { name: "Gift", color: "#3b82f6" });
    const item = await seed(app.api);
    await page.goto(`${list}/${item.id}/edit`);
    await field(page).fill("Gift");
    await pick(field(page), "Gift");
    await act(page).click();
    await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
    await page.getByRole("button", { name: saveLabel, exact: true }).click();
    // The API has exactly that tag on the item.
    await expect
      .poll(
        async () =>
          (
            await app.api<{ entityId: string; tagId: string }[]>(
              "GET",
              `/api/tags/taggings?entityType=${kind}`,
            )
          ).filter((g) => g.entityId === item.id).length,
      )
      .toBe(1);
  });
}

test("tags edit: a user gets tags on their page, the list shows and filters them", async ({
  page,
}) => {
  await asAdmin(page);
  await page.request.post("/api/tags", { data: { name: "Gift", color: "#3b82f6" } });
  const roles = await page.request
    .get("/api/roles")
    .then(
      (r) =>
        r.json() as Promise<
          { items: { id: string; builtIn?: string }[] } | { id: string; builtIn?: string }[]
        >,
    );
  const all = Array.isArray(roles) ? roles : roles.items;
  // A non-admin role: an admin reads every tag, and the last check needs one that can't.
  const roleId = (all.find((r) => r.builtIn === "editor") ?? all[0]).id;
  const user = await page.request
    .post("/api/users", {
      data: {
        displayName: "Eva Editor",
        email: "eva@example.com",
        password: "correct horse",
        roleId,
      },
    })
    .then((r) => r.json() as Promise<{ id: string }>);

  // The user's page: add an existing tag and create a new one, then Save.
  await page.goto(`/users/${user.id}`);
  await field(page).fill("Gift");
  await pick(field(page), "Gift");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await field(page).fill("Fresh");
  await expect(act(page)).toHaveText("Create");
  await act(page).click();
  await expect(page.getByRole("button", { name: "Remove Fresh" })).toBeVisible();
  await saveChanges(page);
  await expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible();

  // A reload shows both.
  await page.reload();
  await expect(page.getByRole("button", { name: "Remove Gift" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Fresh" })).toBeVisible();

  // The list shows them, and the filter keeps only that user.
  await page.goto("/settings/users");
  const rowOf = (name: string) =>
    page.locator("tbody tr").filter({ has: page.getByRole("link", { name, exact: true }) });
  await expect(rowOf("Eva Editor").locator("[data-chip]")).toHaveCount(2);
  const popover = await openFilter(page, "Tags");
  await popover.getByRole("checkbox", { name: "Gift", exact: true }).check();
  await popover.getByRole("button", { name: "Apply" }).click();
  await expect(rowOf("Eva Editor")).toBeVisible();
  await expect(rowOf("Ana Admin")).toHaveCount(0);

  // A tag made on a user's page is user-only: not listed on a project's form.
  const project = await page.request
    .post("/api/projects", { data: { name: "Lamp" } })
    .then((r) => r.json() as Promise<{ id: string }>);
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  await field(page).click();
  await expect(page.getByRole("option", { name: "Fresh" })).toHaveCount(0);

  // An editor's GET /api/tags does not have it: user tags are private to who manages users.
  await page.request.post("/api/users", {
    data: {
      displayName: "Vic Viewer",
      email: "vic@example.com",
      password: "correct horse",
      roleId,
    },
  });
  await page.request.post("/api/auth/login", {
    data: { email: "vic@example.com", password: "correct horse" },
  });
  const tags = await page.request
    .get("/api/tags")
    .then((r) => r.json() as Promise<{ name: string }[]>);
  expect(tags.some((t) => t.name === "Fresh")).toBe(false);
  expect(tags.some((t) => t.name === "Gift")).toBe(true);
});

test("tags edit: at 390 px nothing scrolls sideways", async ({ page, app }) => {
  const project = await seedProject(app.api, "Lamp");
  const tag = await app.api<{ id: string }>("POST", "/api/tags", {
    name: "Gift",
    color: "#3b82f6",
  });
  await app.api("PUT", `/api/tags/taggings/project/${project.id}`, { tagIds: [tag.id] });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Details");
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("tags edit: the project page puts the tags under the name and the owner on the folder's line", async ({
  page,
  app,
}) => {
  await addRoots(app.api, app.makeProjectDir("Lamp"));
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Lamp",
    createFolder: true,
  });
  const ids: string[] = [];
  for (const [name, color] of [
    ["Cozy", "#3b82f6"],
    ["Warm", "#f97316"],
  ])
    ids.push((await app.api<{ id: string }>("POST", "/api/tags", { name, color })).id);
  await app.api("PUT", `/api/tags/taggings/project/${project.id}`, { tagIds: ids });
  // The user is made last: creating one turns accounts on, and the owner patch (only an admin
  // changes it) then goes through the page's signed-in session.
  const user = await app.api<{ id: string }>("POST", "/api/users", {
    displayName: "Vic",
    email: "vic@example.com",
    password: "correct horse",
    roleId: "00000000-0000-4000-8000-000000000001",
  });
  await page.request.post("/api/auth/login", {
    data: { email: "vic@example.com", password: "correct horse" },
  });
  await page.request.patch(`/api/projects/${project.id}`, { data: { ownerId: user.id } });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/projects/${project.id}`);
  // The tags stand under the name, in the header's description.
  const header = page.locator("main header");
  await expect(header.getByText("Cozy", { exact: true })).toBeVisible();
  await expect(header.getByText("Warm", { exact: true })).toBeVisible();
  const tagsBox = (await header.getByText("Cozy", { exact: true }).boundingBox())!;
  const nameBox = (await header.locator("h1").boundingBox())!;
  expect(tagsBox.y).toBeGreaterThan(nameBox.y);
  // The folder and the owner stand on one line, under the tags.
  const line = page.locator("main p").filter({ hasText: "Owner: Vic" });
  await expect(line).toBeVisible();
  const folderBox = (await line.locator("span").first().boundingBox())!;
  const ownerBox = (await line.locator("span").last().boundingBox())!;
  expect(tagsBox.y).toBeLessThan(folderBox.y);
  expect(Math.abs(ownerBox.y - folderBox.y)).toBeLessThan(2);

  // Phone: nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await hasHorizontalScroll(page)).toBe(false);
});
