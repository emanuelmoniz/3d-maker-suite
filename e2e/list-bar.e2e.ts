import { expect, test } from "./fixtures.ts";
import { openFilter, sortBy } from "./helpers.ts";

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
