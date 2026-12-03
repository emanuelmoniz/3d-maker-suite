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
  await expect(page.getByLabel("Quote", { exact: true })).toHaveValue("001-Desk lamp");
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

test("quotes: tax on production and labour, kept after the tax is edited", async ({
  page,
  app,
}) => {
  const vat = { id: "vat", name: "VAT", percent: 23 };
  const low = { id: "low", name: "Reduced", percent: 6 };
  const prefs = (patch: object) => app.api("PATCH", "/api/preferences", patch);
  await prefs({
    currency: "EUR",
    taxesEnabled: true,
    taxes: [vat, low],
    taxProductionIncluded: true,
    markupPct: 0,
    failureMarginPct: 0,
  });

  // A print typed in by hand: 1 kg at 100.00, and an hour of labour at 50.00.
  await page.goto("/quotes/new");
  await page.getByLabel("Grams").fill("1000");
  await page.getByLabel("Price per kg").fill("100");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("50");
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).not.toContainText("Net");

  // A new quote starts with the settings' "Include tax in price".
  const production = page.getByRole("group", { name: "Tax on production" });
  const labour = page.getByRole("group", { name: "Tax on labor" });
  await production.getByRole("switch", { name: "Tax on production" }).click({ force: true });
  await expect(production.getByRole("combobox", { name: "Tax" })).toHaveValue("VAT (23%)");
  await expect(production.getByRole("switch", { name: "Include tax in price" })).toBeChecked();
  await labour.getByRole("switch", { name: "Tax on labor" }).click({ force: true });
  await pick(labour.getByRole("combobox", { name: "Tax" }), "Reduced (6%)");
  await expect(labour.getByRole("switch", { name: "Include tax in price" })).not.toBeChecked();
  // 100.00 holds 18.70 of tax; 50.00 gets 3.00 on top.
  const totals = async () => {
    await expect(price).toContainText("Net€131.30");
    await expect(price).toContainText("VAT (23%)€18.70");
    await expect(price).toContainText("Reduced (6%)€3.00");
    await expect(price).toContainText("Total with tax€153.00");
  };
  await totals();
  await page.getByLabel("Quote name").fill("Taxed");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: "001-Taxed", level: 1 })).toBeVisible();

  // Editing and removing the taxes leaves the quote as it was, also with "Use taxes" off.
  await prefs({ taxesEnabled: false, taxes: [{ ...vat, percent: 13 }] });
  await page.goto("/quotes");
  const row = page.getByRole("row").filter({ hasText: "001-Taxed" });
  await expect(row).toContainText("€153.00");
  await expect(row).toContainText("Net €131.30");
  await row.getByRole("link", { name: "001-Taxed" }).click();
  await expect(production.getByRole("combobox", { name: "Tax" })).toHaveValue("VAT (23%)");
  await expect(labour.getByRole("combobox", { name: "Tax" })).toHaveValue("Reduced (6%)");
  await totals();

  // With "Use taxes" off a new quote has no Taxes section.
  await page.goto("/quotes/new");
  await expect(page.getByRole("heading", { name: "Pricing" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Taxes" })).toHaveCount(0);
});

test("quotes: discount on production and labour, saved with the quote", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    taxesEnabled: true,
    taxes: [{ id: "vat", name: "VAT", percent: 23 }],
    markupPct: 0,
    failureMarginPct: 0,
  });

  // A print typed in by hand: 1 kg at 100.00 and an hour of labour at 50.00, printed twice.
  await page.goto("/quotes/new");
  await page.getByLabel("Grams").fill("1000");
  await page.getByLabel("Price per kg").fill("100");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("50");
  await page.getByLabel("Prints").fill("2");
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("Total for 2 prints€300.00");
  await expect(price).not.toContainText("before discount");

  // 10 % off production, and 15.00 off labour once for both prints. Taxes off.
  const production = page.getByRole("group", { name: "Discount on production" });
  const labour = page.getByRole("group", { name: "Discount on labor" });
  await production.getByRole("switch", { name: "Discount on production" }).click({ force: true });
  await production.getByLabel("Percentage (%)").fill("150");
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("100");
  await production.getByLabel("Percentage (%)").fill("10");
  await labour.getByRole("switch", { name: "Discount on labor" }).click({ force: true });
  await pick(labour.getByRole("combobox", { name: "Discount type" }), "Amount");
  await labour.getByLabel("Amount", { exact: true }).fill("15");
  await expect(price).toContainText("Price for 2 prints before discount€300.00");
  await expect(price).toContainText("Discount on production (10%)-€20.00");
  await expect(price).toContainText("Discount on labor-€15.00");
  await expect(price).toContainText("Total for 2 prints€265.00");

  // A tax added on production is worked out on the discounted 180.00.
  const taxOnProduction = page.getByRole("group", { name: "Tax on production" });
  await taxOnProduction.getByRole("switch", { name: "Tax on production" }).click({ force: true });
  const totals = async () => {
    await expect(price).toContainText("Price for 2 prints before discount€300.00");
    await expect(price).toContainText("Discount on production (10%)-€20.00");
    await expect(price).toContainText("Discount on labor-€15.00");
    await expect(price).toContainText("Net€265.00");
    await expect(price).toContainText("VAT (23%)€41.40");
    await expect(price).toContainText("Total with tax€306.40");
  };
  await totals();
  await page.getByLabel("Quote name").fill("Cheaper");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: "001-Cheaper", level: 1 })).toBeVisible();

  await page.reload();
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("10");
  await expect(labour.getByRole("combobox", { name: "Discount type" })).toHaveValue("Amount");
  await expect(labour.getByLabel("Amount", { exact: true })).toHaveValue("15");
  await totals();
  await page.goto("/quotes");
  await expect(page.getByRole("row").filter({ hasText: "001-Cheaper" })).toContainText("€306.40");
});

test("quotes: picking a client fills in its default discount", async ({ page, app }) => {
  const off = { on: false, type: "percent", value: 0 };
  const percent = (value: number) => ({ on: true, type: "percent", value });
  const client = (name: string, mobile: string, discounts?: object) =>
    app.api<{ id: string }>("POST", "/api/clients", { name, mobile, discounts });
  const ana = await client("Ana", "1", { production: percent(10), labour: percent(5) });
  await client("Bea", "2", { production: off, labour: percent(20) });
  await client("Rui", "3");

  await page.goto("/quotes/new");
  const picker = page.getByRole("combobox", { name: "Client" });
  const production = page.getByRole("group", { name: "Discount on production" });
  const labour = page.getByRole("group", { name: "Discount on labor" });
  const switchOf = (group: typeof production, name: string) => group.getByRole("switch", { name });
  const productionOn = switchOf(production, "Discount on production");
  const labourOn = switchOf(labour, "Discount on labor");
  const note = (name: string) => page.getByText(`Default discount of ${name}.`);

  await pick(picker, "Ana");
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("10");
  await expect(labour.getByLabel("Percentage (%)")).toHaveValue("5");
  await expect(note("Ana")).toBeVisible();

  // Another client with one replaces both.
  await pick(picker, "Bea");
  await expect(productionOn).not.toBeChecked();
  await expect(labour.getByLabel("Percentage (%)")).toHaveValue("20");
  await expect(note("Bea")).toBeVisible();

  // One without clears what is still the previous client's.
  await pick(picker, "Rui");
  await expect(labourOn).not.toBeChecked();
  await expect(note("Bea")).toHaveCount(0);

  // A discount changed by hand stays; the other one goes.
  await pick(picker, "Ana");
  await production.getByLabel("Percentage (%)").fill("15");
  await pick(picker, "No client");
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("15");
  await expect(labourOn).not.toBeChecked();

  // A client made without leaving the quote applies its discount too.
  await page.getByRole("button", { name: "New client" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("Zoe");
  await dialog.getByLabel("Mobile").fill("4");
  await dialog.getByRole("switch", { name: "Discount on labor" }).click({ force: true });
  await dialog
    .getByRole("group", { name: "Discount on labor" })
    .getByLabel("Percentage (%)")
    .fill("7");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(picker).toHaveValue("Zoe");
  await expect(productionOn).not.toBeChecked();
  await expect(labour.getByLabel("Percentage (%)")).toHaveValue("7");

  // A saved quote opens as saved, also after its client's discount changed.
  await pick(picker, "Ana");
  await page.getByLabel("Quote name").fill("Regular");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: "001-Regular", level: 1 })).toBeVisible();
  await app.api("PATCH", `/api/clients/${ana.id}`, {
    discounts: { production: percent(50), labour: percent(50) },
  });
  await page.reload();
  await expect(picker).toHaveValue("Ana");
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("10");
  await expect(labour.getByLabel("Percentage (%)")).toHaveValue("5");
  await expect(note("Ana")).toHaveCount(0);
});

test("quotes: the quote document is made from the saved quote and downloaded", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { quoteValidityDays: 10, dateFormat: "YYYY-MM-DD" });
  await page.goto("/quotes/new");
  await page.getByLabel("Grams").fill("100");
  await page.getByLabel("Price per kg").fill("20");
  await page.getByLabel("Quote name").fill("Vase");
  // Valid until starts at today plus the validity days.
  const day = new Date();
  day.setDate(day.getDate() + 10);
  const until = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  await expect(page.getByLabel("Valid until")).toHaveValue(until);
  // Nothing to make before the quote is saved.
  await expect(page.getByRole("button", { name: "Generate document" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: "001-Vase", level: 1 })).toBeVisible();
  const saved = (await app.api<{ items: { validUntil: string }[] }>("GET", "/api/costs/quotes"))
    .items[0];
  expect(saved?.validUntil).toBe(until);

  const doc = page.getByRole("region", { name: "Quote document" });
  await expect(doc).toContainText("No document yet.");
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate document" }).click();
  expect((await made).suggestedFilename()).toBe("001-Vase.pdf");
  await expect(doc).toContainText("Made on");
  const again = page.waitForEvent("download");
  await doc.getByRole("link", { name: "Download document" }).click();
  expect((await again).suggestedFilename()).toBe("001-Vase.pdf");

  // Unsaved changes: the document waits for a save.
  await page.getByLabel("Quote name").fill("Bowl");
  const generate = doc.getByRole("button", { name: "Generate again" });
  await expect(generate).toBeDisabled();
  await expect(doc).toContainText("Save first");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  // Saved after the document: it is stale until made again.
  await expect(doc).toContainText("The quote changed since its document was made");
  await expect(doc.getByRole("link", { name: "Download document" })).toHaveCount(0);
  await expect(generate).toBeEnabled();
  const third = page.waitForEvent("download");
  await generate.click();
  expect((await third).suggestedFilename()).toBe("001-Bowl.pdf");
  await expect(doc.getByRole("link", { name: "Download document" })).toBeVisible();
});
