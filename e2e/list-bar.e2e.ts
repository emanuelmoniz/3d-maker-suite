import { expect, test } from "./fixtures.ts";
import { openFilter, seedProject, sortBy } from "./helpers.ts";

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
