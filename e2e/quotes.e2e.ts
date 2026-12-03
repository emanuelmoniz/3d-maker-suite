import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./fixtures.ts";
import { pick, seedProject } from "./helpers.ts";

const fixture = join(import.meta.dirname, "../packages/3mf/fixtures/single_color.3mf");

test("quotes: list, new quote page with a client made in place, edit page, shown on project and client", async ({
  page,
  app,
}) => {
  const project = await seedProject(app.api, "Lamp");
  const shade = await seedProject(app.api, "Shade");
  await page.goto("/quotes");
  await expect(page.getByRole("heading", { name: "Quotes", level: 1 })).toBeVisible();
  await expect(page.getByText("No saved quotes yet.")).toBeVisible();
  await page.getByRole("link", { name: "New quote" }).click();
  await expect(page).toHaveURL(/\/quotes\/new$/);

  // A client created without leaving the form.
  await page.getByRole("button", { name: "New client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("Ana Silva");
  await dialog.getByLabel("Mobile").fill("911");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("combobox", { name: "Client" })).toHaveValue("Ana Silva");

  // Two projects, each with its own group of plates, and an uploaded file (6.4.0 Step 20).
  const picker = page.getByRole("combobox", { name: "Project", exact: true });
  const add = page.getByRole("button", { name: "Add project" });
  await expect(add).toBeDisabled();
  for (const name of ["001-Lamp", "002-Shade"]) {
    await pick(picker, name);
    await add.click();
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  // An added project isn't offered again; a removed one is.
  await picker.click();
  await expect(page.getByRole("listbox").getByRole("option", { name: "002-Shade" })).toHaveCount(0);
  await picker.press("Escape");
  await page.getByRole("button", { name: "Remove 002-Shade" }).click();
  await expect(page.getByRole("region", { name: "002-Shade" })).toHaveCount(0);
  await pick(picker, "002-Shade");
  await add.click();
  await page.getByLabel("Add .3mf files").setInputFiles({
    name: "Hook.3mf",
    mimeType: "application/octet-stream",
    buffer: readFileSync(fixture),
  });
  const uploads = page.getByRole("region", { name: "Uploaded files" });
  await expect(uploads.getByText("Hook.3mf").first()).toBeVisible();
  await page.getByLabel("Prints").fill("3");
  await page.getByLabel("Quote name").fill("Desk lamp");
  await page.getByLabel("Notes").fill("Matte black");
  await page.getByRole("button", { name: "Save quote" }).click();
  // Saved: its own page.
  await expect(page.getByRole("heading", { name: "001-Desk lamp", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]{36}$/);

  // Edit it in place, then keep a copy as a second quote.
  await page.getByLabel("Notes").fill("Matte white");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.getByLabel("Quote name").fill("Desk lamp v2");
  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(page.getByRole("heading", { name: "002-Desk lamp v2", level: 1 })).toBeVisible();

  // The list; opening the first again shows what was saved.
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/quotes$/);
  const table = page.getByRole("table", { name: "Saved quotes" });
  await expect(table.getByRole("link", { name: /^00\d-Desk lamp/ })).toHaveCount(2);
  await expect(table.getByRole("link", { name: "Ana Silva" }).first()).toBeVisible();
  // The Projects column shows both.
  const row = table.getByRole("row").filter({ hasText: "001-Desk lamp" });
  await expect(row.getByRole("link", { name: "001-Lamp" })).toBeVisible();
  await expect(row.getByRole("link", { name: "002-Shade" })).toBeVisible();
  await table.getByRole("link", { name: "001-Desk lamp" }).click();
  await expect(page.getByRole("heading", { name: "001-Desk lamp", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Notes")).toHaveValue("Matte white");
  await expect(page.getByLabel("Prints")).toHaveValue("3");
  for (const name of ["001-Lamp", "002-Shade", "Uploaded files"])
    await expect(page.getByRole("region", { name })).toBeVisible();

  // An order from it takes every project.
  await page.getByRole("link", { name: "Create order" }).click();
  await expect(page.getByLabel("Quote")).toHaveValue("001-Desk lamp");
  for (const name of ["001-Lamp", "002-Shade"])
    await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();

  await page.goto("/quotes");
  await page.getByRole("button", { name: "Delete 002-Desk lamp v2" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(table.getByRole("link", { name: "002-Desk lamp v2" })).toHaveCount(0);

  // On each of its projects' pages.
  for (const id of [project.id, shade.id]) {
    await page.goto(`/projects/${id}`);
    await expect(
      page
        .getByRole("table", { name: "Saved quotes" })
        .getByRole("link", { name: "001-Desk lamp" }),
    ).toBeVisible();
  }

  await page.goto("/clients");
  await page.getByRole("link", { name: "Ana Silva" }).click();
  const clientQuotes = page.getByRole("table", { name: "Saved quotes" });
  await clientQuotes.getByRole("link", { name: "001-Desk lamp" }).click();
  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "001-Desk lamp", level: 1 })).toBeVisible();

  // Old links to the costs page land on the quotes.
  await page.goto("/costs");
  await expect(page).toHaveURL(/\/quotes$/);
});
