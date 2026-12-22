import { expect, test } from "./fixtures.ts";
import { openFilter, seedModel, seedProject, sortBy } from "./helpers.ts";

test("clients: search, filter, sort and clear in the bar, kept on reload", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await app.api("POST", "/api/clients", {
    name: "Rui Costa",
    mobile: "922222222",
    email: "rui@example.com",
  });
  await page.goto("/clients");
  const table = page.getByRole("table", { name: "Clients" });
  const search = page.getByRole("searchbox", { name: "Search by Name" });

  // Sort names the order the list is in from the first view; "As listed" is gone.
  await expect(page.getByRole("combobox", { name: "Sort" })).toHaveValue("Name");
  await expect(page.getByRole("option", { name: "As listed" })).toHaveCount(0);

  // The search is the Name column's filter, and filters while typing.
  await search.fill("ana");
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toHaveCount(0);
  await search.fill("");
  await expect(table.getByRole("link")).toHaveCount(2);

  // Sort both ways through the bar's Sort and its direction.
  await sortBy(page, "Name", "ascending");
  await expect(table.getByRole("row").nth(1).getByRole("link")).toHaveText("Ana Pereira");
  await sortBy(page, "Name", "descending");
  await expect(table.getByRole("row").nth(1).getByRole("link")).toHaveText("Rui Costa");

  // Filter by email; the button says the value it holds.
  const email = await openFilter(page, "Email");
  await email.getByLabel("Contains").fill("rui@");
  await email.getByRole("button", { name: "Apply" }).click();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Filter by Email/ })).toContainText("Email: rui@");

  // A reload keeps them; Clear filters leaves the sort and the page size.
  await page.reload();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(table.getByRole("link")).toHaveCount(2);
  await expect(page).toHaveURL(/sort=-name/);
});

test("clients: at 390 px the filters fold behind Filters, counting the ones on", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/clients");
  const fold = page.getByRole("button", { name: /^Filters\b/ });
  await expect(fold).toBeVisible();
  await expect(fold).toHaveText("Filters");

  const email = await openFilter(page, "Email");
  await email.getByLabel("Contains").fill("ana@");
  await email.getByRole("button", { name: "Apply" }).click();
  await expect(fold).toHaveText("Filters (1)");

  // The unfolded region holds the buttons (openFilter left it open).
  await expect(page.getByRole("button", { name: /^Filter by Email/ })).toBeVisible();
});

/** 40 clients, all on one page, so the list is longer than the window. */
async function longClientList(app: {
  api: (m: string, p: string, b?: unknown) => Promise<unknown>;
}) {
  for (let i = 1; i <= 40; i++)
    await app.api("POST", "/api/clients", {
      name: `Client ${String(i).padStart(2, "0")}`,
      mobile: `9${String(i).padStart(8, "0")}`,
      email: `c${i}@example.com`,
    });
}

test("clients: at 1280 x 600 the bar stays in view, with the selection's bar under it", async ({
  page,
  app,
}) => {
  await longClientList(app);
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/clients?pageSize=50");
  const table = page.getByRole("table", { name: "Clients" });
  const search = page.getByRole("searchbox", { name: "Search by Name" });
  await expect(table.getByRole("link", { name: "Client 40" })).toBeVisible();

  // Scrolled to the last row, the search is still on screen.
  await table.getByRole("row").last().scrollIntoViewIfNeeded();
  await expect(search).toBeInViewport();

  // A filter opened there shows below its button.
  const button = page.getByRole("button", { name: /^Filter by Email/ });
  const email = await openFilter(page, "Email");
  await expect(email).toBeVisible();
  const b = await button.boundingBox();
  const p = await email.boundingBox();
  expect(b && p && p.y >= b.y + b.height - 1).toBe(true);
  await page.keyboard.press("Escape");
  await expect(email).toBeHidden();

  // With a row ticked, both bars show and don't overlap.
  await table.getByRole("checkbox", { name: "Select Client 40" }).check();
  const selected = page.getByText("1 selected");
  await expect(selected).toBeInViewport();
  await expect(search).toBeInViewport();
  const listBar = await search
    .locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]")
    .boundingBox();
  const selectionBar = await selected.locator("..").boundingBox();
  expect(listBar && selectionBar && selectionBar.y >= listBar.y + listBar.height).toBe(true);
});

test("clients: at 390 x 800 with Filters closed the bar stays in view", async ({ page, app }) => {
  await longClientList(app);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/clients?pageSize=50");
  const table = page.getByRole("table", { name: "Clients" });
  const search = page.getByRole("searchbox", { name: "Search by Name" });
  await expect(page.getByRole("button", { name: /^Filters\b/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(table.getByRole("link", { name: "Client 40" })).toBeAttached();
  await table.getByRole("row").last().scrollIntoViewIfNeeded();
  await expect(search).toBeInViewport();
});

test("orders: type in Client, Apply without ticking lists every client with the text", async ({
  page,
  app,
}) => {
  const client = (name: string, mobile: string) =>
    app.api<{ id: string }>("POST", "/api/clients", { name, mobile });
  const [ana, joana, rui] = [
    await client("Ana Pereira", "911"),
    await client("Joana", "912"),
    await client("Rui", "913"),
  ];
  const project = await seedProject(app.api, "Lamp");
  for (const c of [ana, joana, rui])
    await app.api("POST", "/api/orders", { projectIds: [project.id], clientId: c.id, price: 1 });
  await page.goto("/orders");
  const table = page.getByRole("table", { name: "Orders" });
  await expect(table.getByRole("link", { name: "Rui" })).toBeVisible();

  // Typing narrows the names; Apply with nothing ticked takes the text itself.
  let filter = await openFilter(page, "Client");
  await filter.getByRole("searchbox", { name: "Type to search Client" }).fill("ana");
  await expect(filter.getByRole("checkbox", { name: "Ana Pereira" })).toBeVisible();
  await expect(filter.getByRole("checkbox", { name: "Joana" })).toBeVisible();
  await expect(filter.getByRole("checkbox", { name: "Rui" })).toBeHidden();
  await expect(filter.getByText('Apply shows everything with "ana".')).toBeVisible();
  await filter.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/clientId=(~|%7E)ana/i);
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Filter by Client/ })).toContainText(
    "Client: ana",
  );

  // A reload keeps it, and select all takes exactly those rows.
  await page.reload();
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui" })).toHaveCount(0);
  await table.getByRole("checkbox", { name: "Select all matching rows, on every page" }).click();
  await expect(page.getByText(/\d selected/)).toHaveText("2 selected");

  // Ticking one takes only theirs.
  filter = await openFilter(page, "Client");
  await expect(filter.getByRole("searchbox", { name: "Type to search Client" })).toHaveValue("ana");
  await filter.getByRole("checkbox", { name: "Joana" }).check();
  await filter.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(new RegExp(`clientId=${joana.id}`));
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
});

test("catalog and printers: Sort names the order the API sends at first", async ({ page, app }) => {
  // The filament presets route starts by its first sort key, brand; the name column is not first.
  await page.goto("/catalog/filament");
  await expect(
    page.locator("#filament-presets").getByRole("combobox", { name: "Sort" }),
  ).toHaveValue("Brand");
  // The printers page's empty state has no table, so one printer makes it draw.
  await app.api("POST", "/api/printers", {
    name: "Test Printer",
    modelId: (await seedModel(app.api)).id,
  });
  await page.goto("/printers");
  await expect(page.getByRole("combobox", { name: "Sort" })).toHaveValue("Name");
});

test("stats: the Project table keeps its order, costliest first", async ({ page, app }) => {
  // A printer that draws power, so the longer print's energy cost makes it the costliest.
  const printer = await app.api<{ id: string }>("POST", "/api/printers", {
    name: "Test Printer",
    modelId: (await seedModel(app.api)).id,
    state: "working",
    powerW: 200,
  });
  const costly = await seedProject(app.api, "Costly");
  const cheap = await seedProject(app.api, "Cheap");
  const base = {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    outcome: "success",
    usages: [],
  };
  await app.api("POST", "/api/prints", {
    ...base,
    projectId: costly.id,
    title: "Big",
    durationSec: 3600,
  });
  await app.api("POST", "/api/prints", {
    ...base,
    projectId: cheap.id,
    title: "Small",
    durationSec: 60,
  });
  await page.goto("/stats");
  const projects = page.getByRole("table", { name: "Project" });
  await expect(projects.locator("tbody tr").first()).toContainText("Costly");
});
