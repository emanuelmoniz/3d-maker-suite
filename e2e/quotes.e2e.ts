import { readFileSync } from "node:fs";
import { join } from "node:path";
import { emptyEmailContent, newEmailSection } from "../packages/core/src/schemas/emailSections.ts";
import { expect, test } from "./fixtures.ts";
import {
  filamentOf,
  hasHorizontalScroll,
  openFilter,
  openSections,
  pick,
  saveChanges,
  seedFilament,
  seedProject,
  uploadQuoteFile,
} from "./helpers.ts";
import { decodeMail, smtpSink } from "./smtpSink.ts";

const fixture = join(import.meta.dirname, "../packages/3mf/fixtures/single_color.3mf");
const multiFixture = join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf");
const Y = new Date().getFullYear();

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
  const picker = page.getByRole("combobox", { name: "Select a project", exact: true });
  const add = page.getByRole("button", { name: "Add project" });
  await expect(add).toBeDisabled();
  for (const name of ["1-Lamp", "2-Shade"]) {
    await pick(picker, name);
    await add.click();
    await expect(page.getByRole("region", { name: `(Project) ${name}` })).toBeVisible();
  }
  // An added project isn't offered again; a removed one is.
  await picker.click();
  await expect(page.getByRole("listbox").getByRole("option", { name: "2-Shade" })).toHaveCount(0);
  await picker.press("Escape");
  await page.getByRole("button", { name: "Remove 2-Shade" }).click();
  await expect(page.getByRole("region", { name: "(Project) 2-Shade" })).toHaveCount(0);
  await pick(picker, "2-Shade");
  await add.click();
  await uploadQuoteFile(page, "Hook.3mf", readFileSync(fixture));
  // One card per uploaded file, named after the file (Step 25b).
  await openSections(page, "(File) Hook.3mf");
  await expect(page.getByRole("region", { name: "(File) Hook.3mf" })).toBeVisible();
  await page.getByLabel("Prints", { exact: true }).fill("3");
  // A quote has no name: it goes by its year and number (6.4.0 Step 22).
  await expect(page.getByLabel("Quote name")).toHaveCount(0);
  await page.getByLabel("Notes").fill("Matte black");
  // The client's own reference (6.5.0 Step 6).
  await page.getByLabel("Client reference").fill("PO-1042");
  await page.getByRole("button", { name: "Save quote" }).click();
  // Saved: its own page.
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]{36}$/);

  // Edit it in place, then keep a copy as a second quote.
  await page.getByLabel("Notes").fill("Matte white");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/2`, level: 1 })).toBeVisible();

  // The list; opening the first again shows what was saved.
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/quotes$/);
  const table = page.getByRole("table", { name: "Saved quotes" });
  await expect(table.getByRole("link", { name: new RegExp(`^${Y}/\\d$`) })).toHaveCount(2);
  await expect(table.getByRole("link", { name: "Ana Silva" }).first()).toBeVisible();
  // The Projects column shows both.
  const row = table
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await expect(row.getByRole("link", { name: "1-Lamp" })).toBeVisible();
  await expect(row.getByRole("link", { name: "2-Shade" })).toBeVisible();
  await table.getByRole("link", { name: `${Y}/1` }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await expect(page.getByLabel("Notes")).toHaveValue("Matte white");
  await expect(page.getByLabel("Client reference")).toHaveValue("PO-1042");
  await expect(page.getByLabel("Prints", { exact: true })).toHaveValue("3");
  for (const name of ["(Project) 1-Lamp", "(Project) 2-Shade", "(File) Hook.3mf"])
    await expect(page.getByRole("region", { name })).toBeVisible();

  // An order from it takes every project.
  await page.getByRole("link", { name: "Create order" }).click();
  await expect(page.getByLabel("Quote", { exact: true })).toHaveValue(`${Y}/1`);
  for (const name of ["1-Lamp", "2-Shade"])
    await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();

  await page.goto("/quotes");
  await page.getByRole("button", { name: `Delete ${Y}/2` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(table.getByRole("link", { name: `${Y}/2` })).toHaveCount(0);

  // On each of its projects' pages.
  for (const id of [project.id, shade.id]) {
    await page.goto(`/projects/${id}`);
    await expect(
      page.getByRole("table", { name: "Saved quotes" }).getByRole("link", { name: `${Y}/1` }),
    ).toBeVisible();
  }

  await page.goto("/clients");
  await page.getByRole("link", { name: "Ana Silva" }).click();
  const clientQuotes = page.getByRole("table", { name: "Saved quotes" });
  await clientQuotes.getByRole("link", { name: `${Y}/1` }).click();
  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();

  // Old links to the costs page land on the quotes.
  await page.goto("/costs");
  await expect(page).toHaveURL(/\/quotes$/);
});

test("quotes: the page's sections, top to bottom", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/quotes/new");
  // Print by hand is a folding section (Step 26b); open it for the gram below.
  await openSections(page, "Print by hand");
  const names = ["Client", "Print Setup", "Pricing", "Overview", "Quote document"];
  for (const name of names)
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  const top = async (name: string, exact = true) =>
    (await page.getByRole("region", { name, exact }).boundingBox())?.y ?? -1;
  // Full-width sections, in the order people work.
  const ys: number[] = [];
  for (const name of names) ys.push(await top(name));
  expect(ys).toStrictEqual([...ys].sort((a, b) => a - b));
  // The production cost waits for a part: a gram typed in by hand, and then before Pricing.
  await expect(page.getByRole("region", { name: "Production cost of one print" })).toHaveCount(0);
  await page.getByLabel("Grams").fill("100");
  // Its heading carries the (i) icon, so its name is not exact.
  expect(await top("Production cost of one print", false)).toBeLessThan(await top("Pricing"));
  // A new quote takes a status: saved with Accepted, it opens as Accepted.
  await pick(page.getByRole("combobox", { name: "Status", exact: true }), "Accepted");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("Accepted");
  // At 1280 px the Client fields sit side by side, and the two save buttons on one line.
  const clientY = (await page.getByRole("combobox", { name: "Client" }).boundingBox())?.y ?? -1;
  const refY = (await page.getByLabel("Client reference").boundingBox())?.y ?? -1;
  expect(Math.abs(clientY - refY)).toBeLessThan(2);
  const saveY = (await page.getByRole("button", { name: "Save changes" }).boundingBox())?.y ?? -1;
  const copyY = (await page.getByRole("button", { name: "Save as new" }).boundingBox())?.y ?? -1;
  expect(Math.abs(saveY - copyY)).toBeLessThan(2);
  // A short column keeps its rows together next to a longer one: the heading stays one line high.
  const discounts = page.getByRole("heading", { name: "Discounts", exact: true });
  expect((await discounts.boundingBox())?.height).toBeLessThan(30);
  // Where the Price column is narrowest, the two buttons' text still fits on one line.
  await page.setViewportSize({ width: 1024, height: 900 });
  for (const name of ["Save changes", "Save as new"]) {
    const button = page.getByRole("button", { name });
    expect(await button.evaluate((b) => b.scrollHeight <= b.clientHeight)).toBe(true);
  }
  // At 375 px nothing scrolls sideways.
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await hasHorizontalScroll(page)).toBe(false);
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
    taxOtherIncluded: true,
    markupPct: 0,
    failureMarginPct: 0,
  });

  // A print typed in by hand: 1 kg at 100.00, and an hour of labour at 50.00.
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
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
  // The third target, for the lines added as Other (6.5.0 Step 12b): its own default too.
  const other = page.getByRole("group", { name: "Tax on other" });
  const otherSwitch = other.getByRole("switch", { name: "Tax on other" });
  await otherSwitch.click({ force: true });
  await expect(other.getByRole("switch", { name: "Include tax in price" })).toBeChecked();
  await otherSwitch.click({ force: true });
  await expect(otherSwitch).not.toBeChecked();
  // 100.00 holds 18.70 of tax; 50.00 gets 3.00 on top.
  const totals = async () => {
    await expect(price).toContainText("Net€131.30");
    await expect(price).toContainText("VAT (23%)€18.70");
    await expect(price).toContainText("Reduced (6%)€3.00");
    await expect(price).toContainText("Total with tax€153.00");
  };
  await totals();
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();

  // Editing and removing the taxes leaves the quote as it was, also with "Use taxes" off.
  await prefs({ taxesEnabled: false, taxes: [{ ...vat, percent: 13 }] });
  await page.goto("/quotes");
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await expect(row).toContainText("€153.00");
  await expect(row).toContainText("Net €131.30");
  await row.getByRole("link", { name: `${Y}/1` }).click();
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
  await openSections(page, "Print by hand");
  await page.getByLabel("Grams").fill("1000");
  await page.getByLabel("Price per kg").fill("100");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("50");
  await page.getByLabel("Prints", { exact: true }).fill("2");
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
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();

  await page.reload();
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("10");
  await expect(labour.getByRole("combobox", { name: "Discount type" })).toHaveValue("Amount");
  await expect(labour.getByLabel("Amount", { exact: true })).toHaveValue("15");
  await totals();
  await page.goto("/quotes");
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) }),
  ).toContainText("€306.40");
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
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await app.api("PATCH", `/api/clients/${ana.id}`, {
    discounts: { production: percent(50), labour: percent(50) },
  });
  await page.reload();
  await expect(picker).toHaveValue("Ana");
  await expect(production.getByLabel("Percentage (%)")).toHaveValue("10");
  await expect(labour.getByLabel("Percentage (%)")).toHaveValue("5");
  await expect(note("Ana")).toHaveCount(0);
});

test("quotes: the line overrides block — labour, a manual line, reset, saved with the quote", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  // A print typed in by hand: 100 g at 20.00 per kg (2.00), an hour of labour at 10.00.
  await page.getByLabel("Grams").fill("100");
  await page.getByLabel("Price per kg").fill("20");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("10");
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("Price per print€12.00");

  const lines = page.getByRole("group", { name: "Quote lines" });
  await expect(lines).toBeVisible();
  // The print typed in by hand has its own line, named and priced like the others (Step 25b);
  // labour is prefilled with the calculated total for the whole quote.
  await expect(lines.getByLabel("Name of Print by hand", { exact: true })).toHaveValue(
    "Print by hand",
  );
  await expect(lines.getByLabel("Price of Print by hand", { exact: true })).toHaveValue(
    /^2([.,]00)?$/,
  );
  await expect(lines.getByRole("button", { name: "Add line" })).toBeVisible();
  const labor = page.getByLabel("Labor (total)", { exact: true });
  await expect(labor).toHaveValue("10");

  // Typing a labour total overrides it, and the breakdown follows.
  await labor.fill("12.5");
  await expect(price).toContainText("Labor€12.50");
  await expect(price).toContainText("Total for 1 print€14.50");
  // Reset puts the calculated value back.
  await page.getByRole("button", { name: "Reset to the calculated value" }).click();
  await expect(labor).toHaveValue("10");
  await expect(price).toContainText("Price per print€12.00");

  // The labour line takes a name too, like a project's line, and the breakdown follows.
  const laborName = lines.getByLabel("Name of Labor", { exact: true });
  await laborName.fill("Setup fee");
  await expect(price).toContainText("Setup fee€10.00");

  // A manual line: it needs a name before the quote can be saved.
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(lines.getByText("Every added line needs a name.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save quote" })).toBeDisabled();
  const name = lines.getByLabel("Name of New line", { exact: true });
  await expect(lines.getByLabel("Price of New line", { exact: true })).toHaveValue("0");
  await name.fill("Assembly");
  // Typing the name renames the row, and with it the price field's label.
  await lines.getByLabel("Price of Assembly", { exact: true }).fill("7.5");
  await expect(lines.getByText("Every added line needs a name.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save quote" })).toBeEnabled();
  await expect(price).toContainText("Assembly€7.50");
  await expect(price).toContainText("Total for 1 print€19.50");
  // A new line is Production; each one can be Labor or Other (6.5.0 Step 12b).
  const assemblyKind = lines.getByRole("combobox", { name: "Kind of Assembly" });
  await expect(assemblyKind).toHaveValue("Production");
  await pick(assemblyKind, "Labor");
  await page.getByRole("button", { name: "Add line" }).click();
  await lines.getByLabel("Name of New line", { exact: true }).fill("Shipping");
  await expect(lines.getByRole("combobox", { name: "Kind of Shipping" })).toHaveValue("Production");
  await pick(lines.getByRole("combobox", { name: "Kind of Shipping" }), "Other");
  await lines.getByLabel("Price of Shipping", { exact: true }).fill("5");
  await expect(price).toContainText("Shipping€5.00");
  await expect(price).toContainText("Total for 1 print€24.50");

  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await page.goto("/quotes");
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await expect(row).toContainText("€24.50");

  // Reopened, the overrides are back; the labour is at its calculated value again, named as typed.
  await row.getByRole("link", { name: `${Y}/1` }).click();
  await expect(labor).toHaveValue("10");
  await expect(laborName).toHaveValue("Setup fee");
  await expect(lines.getByLabel("Name of Assembly", { exact: true })).toHaveValue("Assembly");
  await expect(lines.getByLabel("Price of Assembly", { exact: true })).toHaveValue("7,5");
  await expect(lines.getByRole("combobox", { name: "Kind of Assembly" })).toHaveValue("Labor");
  await expect(lines.getByRole("combobox", { name: "Kind of Shipping" })).toHaveValue("Other");
  // The document is made from the saved quote with its overrides.
  const doc = page.getByRole("region", { name: "Quote document", exact: true });
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate" }).click();
  expect((await made).suggestedFilename()).toBe(`${Y}-1.pdf`);
});

test("quotes: a calculated line is removed and restored", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  // A print typed in by hand: 100 g at 20.00 per kg (2.00), an hour of labour at 10.00.
  await page.getByLabel("Grams").fill("100");
  await page.getByLabel("Price per kg").fill("20");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("10");
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("Price per print€12.00");

  const lines = page.getByRole("group", { name: "Quote lines" });
  // Every row shows its type as text, not a field: Production, and Labor on the labour row.
  await expect(lines.getByText("Production", { exact: true })).toBeVisible();
  await expect(lines.getByText("Labor", { exact: true })).toBeVisible();

  // A typed price survives the remove and the restore of its line.
  await page.getByLabel("Price of Print by hand", { exact: true }).fill("3");
  await expect(price).toContainText("Print by hand€3.00");
  await page.getByRole("button", { name: "Remove Print by hand" }).click();
  await expect(lines).toContainText("Removed from the quote");
  await expect(price).toContainText("Total for 1 print€10.00");
  await page.getByRole("button", { name: "Restore Print by hand" }).click();
  await expect(lines.getByLabel("Price of Print by hand", { exact: true })).toHaveValue("3");
  await expect(price).toContainText("Total for 1 print€13.00");

  // Removing the labour: the row stays, struck through and disabled, and costs nothing.
  const labor = page.getByLabel("Labor (total)", { exact: true });
  await page.getByRole("button", { name: "Remove Labor" }).click();
  await expect(labor).toBeDisabled();
  await expect(labor).toHaveClass(/line-through/);
  await expect(price).toContainText("Total for 1 print€3.00");
  await expect(price).not.toContainText("Labor");

  // Saved, the quote costs what is left; reopened, the labour is still removed.
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await page.goto("/quotes");
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await expect(row).toContainText("€3.00");
  await row.getByRole("link", { name: `${Y}/1` }).click();
  await expect(labor).toBeDisabled();
  await expect(price).not.toContainText("Labor");

  // The document is made from the saved quote: the removed labour is not on it.
  const doc = page.getByRole("region", { name: "Quote document", exact: true });
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate" }).click();
  expect((await made).suggestedFilename()).toBe(`${Y}-1.pdf`);

  // Restore brings the labour back: the total is what it was.
  await page.getByRole("button", { name: "Restore Labor" }).click();
  await expect(price).toContainText("Total for 1 print€13.00");
  await expect(labor).toBeEnabled();
  await expect(labor).toHaveValue("10");
});

test("quotes: a print by hand takes a spool or a typed material", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  // A spool of 1000 g bought at 20.00: its price per kg is 2000 cents = 20.00.
  const filament = await seedFilament(app.api);
  await app.api("POST", "/api/filament/spools", {
    ...filamentOf(filament),
    colorHex: "#ff0000",
    initialGrams: 1000,
    pricePaid: 2000,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  const combo = page.getByRole("combobox", { name: "Spool or material" });
  await pick(combo, 0);
  // The spool fills in its price per kg: 20.00.
  await expect(page.getByLabel("Price per kg")).toHaveValue(/^20([.,]00)?$/);
  // More grams than the spool holds: the hint says so, and the price follows the grams.
  await page.getByLabel("Grams").fill("1500");
  await expect(page.getByText(/has 1,000 g left/)).toBeVisible();
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("Price per print€30.00");
  // The price stays editable: 10.00 per kg gives 15.00.
  await page.getByLabel("Price per kg").fill("10");
  await expect(price).toContainText("Price per print€15.00");
  // A second line: a typed material with its own price.
  await page.getByRole("button", { name: "Add filament" }).click();
  await combo.nth(1).fill("Resin");
  await page.getByLabel("Grams").nth(1).fill("100");
  await page.getByLabel("Price per kg").nth(1).fill("50");
  await expect(price).toContainText("Price per print€20.00");
  // The cost card names the spool: 1,500 g of it.
  const cost = page.getByRole("region", { name: "Production cost of one print" });
  await expect(cost).toContainText("1-Acme PLA Basic #ff0000");
  await expect(cost).toContainText("1,500 g");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await page.goto("/quotes");
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await row.getByRole("link", { name: `${Y}/1` }).click();
  // Reopened, the same: the spool's line keeps its spool, the typed one its name.
  await expect(combo.first()).toHaveValue(/1-Acme PLA Basic/);
  await expect(combo.nth(1)).toHaveValue("Resin");
  await expect(price).toContainText("Price per print€20.00");
});

test("quotes: labor for the whole quote is added to the labor per print", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  // A print typed in by hand: 100 g at 20.00 per kg (2.00), an hour of labour at 10.00 per print.
  await page.getByLabel("Grams").fill("100");
  await page.getByLabel("Price per kg").fill("20");
  await page.getByLabel("Labor (hours per print)").fill("1");
  await page.getByLabel("Labor rate per hour").fill("10");
  const prints = page.getByLabel("Prints", { exact: true });
  await prints.fill("2");
  const projectHours = page.getByLabel("Project labor (hours)");
  const projectRate = page.getByLabel("Project labor rate (per hour)");
  await projectHours.fill("1.5");
  await projectRate.fill("20");
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("Price per print€12.00");
  // The project labor is not in the price per print: it is a row of its own, counted once.
  await expect(price).toContainText("Project labor€30.00");
  await expect(price).toContainText("Total for 2 prints€54.00");
  // The labour line's calculated total holds both kinds of labor.
  const labor = page.getByLabel("Labor (total)", { exact: true });
  await expect(labor).toHaveValue("50");

  // One print: the total row still shows, the project labor is part of what the client pays.
  await prints.fill("1");
  await expect(price).toContainText("Total for 1 print€42.00");

  await prints.fill("2");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  await page.goto("/quotes");
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) });
  await expect(row).toContainText("€54.00");

  // Reopened, the fields and the price are the same; the document is made from the saved quote.
  await row.getByRole("link", { name: `${Y}/1` }).click();
  await expect(projectHours).toHaveValue("1,5");
  await expect(projectRate).toHaveValue("20");
  await expect(price).toContainText("Project labor€30.00");
  await expect(price).toContainText("Total for 2 prints€54.00");
  const doc = page.getByRole("region", { name: "Quote document", exact: true });
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate" }).click();
  expect((await made).suggestedFilename()).toBe(`${Y}-1.pdf`);
});

test("quotes settings: both labor rates start a new quote", async ({ page }) => {
  await page.goto("/quotes/settings");
  const labor = page.getByLabel("Labor rate (per hour)", { exact: true });
  const project = page.getByLabel("Project labor rate (per hour)");
  await expect(labor).toHaveValue("10");
  await expect(project).toHaveValue("35");
  await labor.fill("12");
  await project.fill("40");
  await saveChanges(page);
  await page.reload();
  await expect(labor).toHaveValue("12");
  await expect(project).toHaveValue("40");

  // A new quote starts from them, each from its own (6.7.0 Step 32b).
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  await expect(page.getByLabel("Labor rate per hour")).toHaveValue("12");
  await expect(page.getByLabel("Project labor rate (per hour)")).toHaveValue("40");
});

test("quotes: number fields can be emptied, and take a comma or a period", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  const price = page.getByRole("region", { name: "Price", exact: true });
  const rate = page.getByLabel("Labor rate per hour");
  // It can be emptied: the number in it is erased to type a new one, and a period becomes a comma.
  await rate.press("Control+A");
  await rate.press("Backspace");
  await expect(rate).toHaveValue("");
  await rate.pressSequentially("12.5");
  await expect(rate).toHaveValue("12,5");

  const hours = page.getByLabel("Labor (hours per print)");
  await hours.press("Control+A");
  await hours.pressSequentially("0,5");
  await expect(hours).toHaveValue("0,5");
  await expect(price).toContainText("Labor€6.25");

  // Labor (total) emptied is 0; its reset button brings the calculated value back.
  const labor = page.getByLabel("Labor (total)", { exact: true });
  await labor.press("Control+A");
  await labor.press("Backspace");
  await expect(price).toContainText("Labor€0.00");
  await page.getByRole("button", { name: "Reset to the calculated value" }).click();
  await expect(labor).toHaveValue("6,25");
  await expect(price).toContainText("Labor€6.25");

  // Hours emptied and left count as 0, and show 0 again.
  await hours.press("Control+A");
  await hours.press("Backspace");
  await hours.press("Tab");
  await expect(hours).toHaveValue("0");
  await expect(price).toContainText("Labor€0.00");

  // A letter typed changes nothing; leaving the field shows its value again.
  await rate.press("Control+A");
  await rate.pressSequentially("abc");
  await expect(price).toContainText("Labor€0.00");
  await rate.press("Tab");
  await expect(rate).toHaveValue("12,5");

  // Prints: a quote has at least one, so emptied and left it goes back to 1.
  const prints = page.getByLabel("Prints", { exact: true });
  await prints.press("Control+A");
  await prints.press("Backspace");
  await prints.press("Tab");
  await expect(prints).toHaveValue("1");

  // Price per kg stays empty when emptied: an unknown price.
  const perKg = page.getByLabel("Price per kg");
  await perKg.fill("20");
  await perKg.press("Control+A");
  await perKg.press("Backspace");
  await perKg.press("Tab");
  await expect(perKg).toHaveValue("");
});

test("quotes: the quote document is made from the saved quote and downloaded", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", { quoteValidityDays: 10, dateFormat: "YYYY-MM-DD" });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  await page.getByLabel("Grams").fill("100");
  await page.getByLabel("Price per kg").fill("20");
  // Valid until starts at today plus the validity days.
  const day = new Date();
  day.setDate(day.getDate() + 10);
  const until = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  await expect(page.getByLabel("Valid until")).toHaveValue(until);
  // Nothing to make before the quote is saved.
  await expect(page.getByRole("button", { name: "Generate" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  const saved = (await app.api<{ items: { validUntil: string }[] }>("GET", "/api/costs/quotes"))
    .items[0];
  expect(saved?.validUntil).toBe(until);

  const doc = page.getByRole("region", { name: "Quote document", exact: true });
  await expect(doc).toContainText("No document yet.");
  // The three buttons in order; without a document, Send and Download wait, and nothing shows.
  await expect(doc.getByRole("button", { name: "Generate" })).toBeVisible();
  await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(doc.getByRole("button", { name: "Download", exact: true })).toBeDisabled();
  await expect(doc.getByRole("img")).toHaveCount(0);
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate" }).click();
  expect((await made).suggestedFilename()).toBe(`${Y}-1.pdf`);
  await expect(doc).toContainText("Made on");
  // Send is pressed now, and the document shows on the page.
  await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await expect(doc.getByRole("img").first()).toBeVisible();
  // Download is a link now, and downloads it again.
  const again = page.waitForEvent("download");
  await doc.getByRole("link", { name: "Download", exact: true }).click();
  expect((await again).suggestedFilename()).toBe(`${Y}-1.pdf`);

  // Unsaved changes: the document waits for a save.
  await page.getByLabel("Notes").fill("Bowl");
  const generate = doc.getByRole("button", { name: "Generate again" });
  await expect(generate).toBeDisabled();
  await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(doc).toContainText("Save first");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  // Saved after the document: it is stale until made again. The preview stays, with the text above.
  await expect(doc).toContainText("The quote changed since its document was made");
  await expect(doc.getByRole("link", { name: "Download", exact: true })).toHaveCount(0);
  await expect(doc.getByRole("button", { name: "Download", exact: true })).toBeDisabled();
  await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(doc.getByRole("img").first()).toBeVisible();
  await expect(generate).toBeEnabled();
  const third = page.waitForEvent("download");
  await generate.click();
  expect((await third).suggestedFilename()).toBe(`${Y}-1.pdf`);
  await expect(doc.getByRole("link", { name: "Download", exact: true })).toBeVisible();
});

test("quotes: a quote is sent by email with its PDF, and shows when and to whom", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sink = await smtpSink();
  try {
    await app.api("PATCH", "/api/preferences", { companyName: "Acme" });
    // Templates have their own API since 6.5.0 Step 2; the server gives the id.
    const short = await app.api<{ id: string }>("POST", "/api/email-templates", {
      name: "Short",
      type: "quote",
      subject: "{{quote.number}} attached",
      // Built from sections since 6.5.0 Step 11: one text section.
      content: {
        ...emptyEmailContent(),
        sections: [
          {
            ...newEmailSection("text", "message"),
            content: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", text: "See " },
                    {
                      type: "variable",
                      attrs: { name: "quote.number" },
                      marks: [{ type: "bold" }],
                    },
                    { type: "text", text: ", " },
                    { type: "variable", attrs: { name: "client.name" } },
                    { type: "text", text: "." },
                  ],
                },
              ],
            },
          },
        ],
      },
      senderName: "Short desk",
      to: ["{{client.email}}", "desk@short.test"],
      cc: ["{{company.email}}"],
    });
    const ana = await app.api<{ id: string }>("POST", "/api/clients", {
      name: "Ana",
      mobile: "911",
      email: "ana@client.test",
    });
    const quote = {
      form: {},
      cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
      quote: {
        unitCost: 2,
        labor: 0,
        failureMargin: 0,
        subtotal: 2,
        markup: 0,
        unitPrice: 2,
        quantity: 1,
        total: 2,
      },
    };
    const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
      ...quote,
      clientId: ana.id,
    });
    const other = await app.api<{ id: string }>("POST", "/api/costs/quotes", quote);
    await page.goto(`/quotes/${q.id}`);
    const doc = page.getByRole("region", { name: "Quote document", exact: true });
    // Nothing to send before the document is made.
    await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
    const made = page.waitForEvent("download");
    await doc.getByRole("button", { name: "Generate" }).click();
    await made;

    // No mail server yet: the window says so and can't send.
    await doc.getByRole("button", { name: "Send", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Send quote" });
    await expect(dialog.getByText("Email isn't set up")).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Set it up in Settings, Emails" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Send" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);

    await app.api("PUT", "/api/alerts/channels/email", {
      enabled: true,
      config: {
        host: "127.0.0.1",
        port: String(sink.port),
        from: "quotes@acme.test",
        fromName: "{{company.name}} Quotes",
      },
      secrets: {},
    });
    await doc.getByRole("button", { name: "Send", exact: true }).click();
    // Filled from the client and the default template.
    await expect(dialog.getByText("ana@client.test")).toBeVisible();
    // The sender: the mail server's name (with the company filled in) and its address.
    await expect(dialog.getByText("Acme Quotes <quotes@acme.test>")).toBeVisible();
    await expect(dialog.getByLabel("Subject")).toHaveValue(`Quote ${Y}/1 from Acme`);
    const message = dialog.getByRole("textbox", { name: "Message", exact: true });
    await expect(message).toContainText("Hello Ana,");
    await expect(dialog.getByText(`Attached: ${Y}-1.pdf`)).toBeVisible();
    // The page was opened directly, so the window's email texts must come with it. The message
    // hint sits behind the (i) icon in its heading.
    await dialog.locator('h2:has-text("Message")').getByRole("button", { name: "Hint" }).hover();
    await expect(dialog.getByText(/^The quote's values are filled in\./)).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Preview", exact: true })).toBeVisible();
    const preview = dialog.frameLocator("iframe");
    await expect(preview.getByText("Hello Ana,")).toBeVisible();

    // Untouched, another template's recipients come with it (6.5.0 Step 4): the company has no
    // email here, so its variable is left out and named.
    const remove = (address: string) =>
      dialog.getByRole("button", { name: `Remove ${address}`, exact: true });
    const template = dialog.getByLabel("Template");
    const noValue = dialog.getByText("Left out, no value on this quote: {{company.email}}");
    await dialog.getByRole("button", { name: "Cc/Bcc" }).click();
    await pick(template, "Short");
    await expect(remove("desk@short.test")).toBeVisible();
    await expect(noValue).toBeVisible();
    await pick(template, "Quote (default)");
    await expect(remove("desk@short.test")).toHaveCount(0);
    await expect(noValue).toHaveCount(0);

    // Changed recipients are only replaced when the person says so.
    const to = dialog.getByLabel("To", { exact: true });
    await to.fill("extra@client.test");
    await to.press("Enter");
    await pick(template, "Short");
    await expect(dialog.getByText(/Replace them with those of Short\?/)).toBeVisible();
    await expect(remove("extra@client.test")).toBeVisible();
    await dialog.getByRole("button", { name: "Use the template's" }).click();
    await expect(remove("extra@client.test")).toHaveCount(0);
    await expect(remove("desk@short.test")).toBeVisible();
    await pick(template, "Quote (default)");
    await expect(remove("desk@short.test")).toHaveCount(0);

    // A wrong address is marked and blocks Send until it is removed.
    await to.fill("nope");
    await to.press("Enter");
    await expect(dialog.getByText("Not a valid address: nope")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Send" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Remove nope" }).click();
    await expect(dialog.getByRole("button", { name: "Send" })).toBeEnabled();
    // Two more by paste, then Cc and Bcc.
    await to.focus();
    await page.evaluate(() => {
      const el = document.activeElement as HTMLInputElement;
      const data = new DataTransfer();
      data.setData("text", "bo@client.test; cy@client.test");
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true }));
    });
    await expect(dialog.getByRole("button", { name: "Remove cy@client.test" })).toBeVisible();
    await dialog.getByLabel("Cc", { exact: true }).fill("boss@acme.test,");
    await dialog.getByLabel("Bcc", { exact: true }).fill("archive@acme.test");
    await dialog.getByLabel("Bcc", { exact: true }).press("Tab");
    await expect(dialog.getByRole("button", { name: "Remove archive@acme.test" })).toBeVisible();

    // Another template fills the subject and message again; Edit template opens it in Settings.
    // The recipients typed here stay.
    await pick(template, "Short");
    await dialog.getByRole("button", { name: "Keep mine" }).click();
    await expect(remove("bo@client.test")).toBeVisible();
    await expect(remove("desk@short.test")).toHaveCount(0);
    await expect(dialog.getByLabel("Subject")).toHaveValue(`${Y}/1 attached`);
    await expect(message).toHaveText(`See ${Y}/1, Ana.`);
    await expect(preview.locator("strong")).toHaveText(`${Y}/1`);
    await expect(dialog.getByRole("link", { name: "Edit template" })).toHaveAttribute(
      "href",
      `/settings/emails/templates/${short.id}`,
    );
    // The message is written here, with the values in; the preview follows.
    await message.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" Thanks!");
    await expect(preview.getByText(`See ${Y}/1, Ana. Thanks!`)).toBeVisible();
    // The template names its own sender; the name can be changed for this send only.
    await expect(dialog.getByText("Short desk <quotes@acme.test>")).toBeVisible();
    await dialog.getByRole("button", { name: "Change name" }).click();
    await dialog.getByLabel("Sender name").fill("Ana Desk");
    await expect(dialog.getByText("Ana Desk <quotes@acme.test>")).toBeVisible();
    await dialog.getByLabel("Sender name").fill("{{client.name}}");
    await expect(dialog.getByText(/^Use up to 100 characters on one line/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Send" })).toBeDisabled();
    await dialog.getByLabel("Sender name").fill("Ana Desk");
    await expect(dialog.getByRole("button", { name: "Send" })).toBeEnabled();

    await dialog.getByRole("button", { name: "Send" }).click();
    await expect(dialog).toHaveCount(0);
    expect(sink.messages).toHaveLength(1);
    const mail = sink.messages[0];
    expect(mail?.from).toBe("quotes@acme.test");
    expect(mail?.to.sort()).toEqual(
      [
        "ana@client.test",
        "bo@client.test",
        "cy@client.test",
        "boss@acme.test",
        "archive@acme.test",
      ].sort(),
    );
    expect(mail?.data).toContain("From: Ana Desk <quotes@acme.test>");
    expect(mail?.data).toContain(`Subject: ${Y}/1 attached`);
    expect(mail?.data).toContain(`filename=${Y}-1.pdf`);
    expect(mail?.data).toContain("Content-Type: application/pdf");
    // The message as written in the window, as HTML and as plain text.
    const sent = decodeMail(mail?.data ?? "");
    expect(sent).toContain("Content-Type: text/html");
    expect(sent).toContain("Content-Type: text/plain");
    expect(sent).toContain(`See ${Y}/1, Ana. Thanks!`);
    expect(mail?.data).not.toContain("archive@acme.test"); // Bcc stays out of the headers
    await expect(doc).toContainText(
      /Sent on .+ to ana@client\.test, bo@client\.test, and cy@client\.test\./,
    );

    // The Sent emails table (Step 27e): a row per send with its addresses, and its subject opens
    // the email's page.
    await expect(page.getByRole("heading", { name: "Sent emails" })).toBeVisible();
    const sentEmails = page.getByRole("table", { name: "Email history" });
    await expect(sentEmails.getByRole("row")).toHaveCount(2); // header and the one send
    const sentRow = sentEmails.getByRole("row").filter({ hasText: `${Y}/1 attached` });
    await expect(sentRow).toContainText("ana@client.test, bo@client.test, cy@client.test +2");
    await sentRow.getByRole("link", { name: `${Y}/1 attached` }).click();
    await expect(page.getByRole("heading", { level: 1, name: `${Y}/1 attached` })).toBeVisible();
    await page.goto(`/quotes/${q.id}`);

    // The log keeps the sender, and the template keeps its own name.
    const logged = await app.api<{ items: { fromName: string; fromAddress: string }[] }>(
      "GET",
      `/api/emails?quoteId=${q.id}`,
    );
    expect(logged.items).toMatchObject([{ fromName: "Ana Desk", fromAddress: "quotes@acme.test" }]);
    expect(await app.api("GET", `/api/email-templates/${short.id}`)).toMatchObject({
      senderName: "Short desk",
    });

    // A send the server refuses shows why and isn't logged.
    await sink.close();
    await doc.getByRole("button", { name: "Send", exact: true }).click();
    await dialog.getByRole("button", { name: "Send" }).click();
    await expect(dialog.getByText("The email wasn't sent:")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(sentEmails.getByRole("row")).toHaveCount(2); // the refused send isn't logged

    // The list: the send made the quote Sent (6.5.0 Step 6c), and the Status filter.
    await page.goto("/quotes");
    const table = page.getByRole("table");
    await expect(table.getByRole("columnheader", { name: /Status/ })).toBeVisible();
    const rowOf = (name: string) =>
      table.getByRole("row").filter({ has: page.getByRole("link", { name }) });
    await expect(rowOf(`${Y}/1`)).toContainText("Sent");
    await expect(rowOf(`${Y}/2`)).toContainText("Open");
    await openFilter(page, "Status");
    await page.getByRole("checkbox", { name: "Open" }).check();
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(table.getByRole("link", { name: `${Y}/2` })).toBeVisible();
    await expect(table.getByRole("link", { name: `${Y}/1` })).toHaveCount(0);

    // Set by hand on the form: Canceled. Never sent, so no Sent emails table.
    await page.goto(`/quotes/${other.id}`);
    await expect(page.getByRole("heading", { name: "Sent emails" })).toHaveCount(0);
    await pick(page.getByLabel("Status", { exact: true }), "Canceled");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    expect(await app.api("GET", `/api/costs/quotes/${other.id}`)).toMatchObject({
      status: "canceled",
    });
    await page.goto("/quotes");
    await expect(rowOf(`${Y}/2`)).toContainText("Canceled");

    // Changed after it was sent: the document is made again before the next send.
    await app.api("PATCH", `/api/costs/quotes/${q.id}`, { notes: "Matte" });
    await page.goto(`/quotes/${q.id}`);
    await expect(doc).toContainText("Changed since it was sent");
    await expect(doc.getByRole("button", { name: "Send", exact: true })).toBeDisabled();

    // The address Edit template had before 6.5.0 Step 11 opens the template's editor page.
    await page.goto(`/settings/emails?edit=${short.id}`);
    await expect(page).toHaveURL(new RegExp(`/settings/emails/templates/${short.id}$`));
    await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Short");
  } finally {
    await sink.close().catch(() => {});
  }
});

test("quotes: an opened quote keeps its saved price; a changed project is marked, kept or updated (6.5.0 Step 6b)", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  const vase = await app.api<{ id: string }>("POST", "/api/projects", { name: "Vase" });
  // Saved at 123.45; today's data makes the typed-in 1 kg at 100.00 cost 100.00.
  const quote = (validUntil: string) =>
    app.api<{ id: string }>("POST", "/api/costs/quotes", {
      projectIds: [vase.id],
      validUntil,
      form: {
        filaments: [{ label: "PLA", grams: 1000, price: 100 }],
        quantity: 1,
        laborHours: 0,
        laborRate: 0,
        failureMarginPct: 0,
        markupPct: 0,
      },
      cost: { material: 12345, energy: 0, wear: 0, maintenance: 0, total: 12345, unpricedGrams: 0 },
      quote: {
        unitCost: 12345,
        labor: 0,
        failureMargin: 0,
        subtotal: 12345,
        markup: 0,
        unitPrice: 12345,
        quantity: 1,
        total: 12345,
        production: [],
      },
    });
  const { id } = await quote(`${Y + 1}-12-31`);
  await quote("2000-01-01");
  const price = page.getByRole("region", { name: "Price", exact: true });

  // As saved, with Update at hand for prices the check doesn't follow.
  await page.goto(`/quotes/${id}`);
  await expect(price).toContainText("Price per print€123.45");
  await expect(page.getByText(/^Prices as saved on/)).toBeVisible();

  // The project renamed: the page says so; Keep leaves the saved price.
  await app.api("PATCH", `/api/projects/${vase.id}`, { name: "Tall vase" });
  await page.reload();
  const notice = page.getByRole("status").filter({ hasText: "changed after this quote was saved" });
  await expect(notice).toContainText("Tall vase changed after this quote was saved.");
  await notice.getByRole("button", { name: "Keep" }).click();
  await expect(notice).toBeHidden();
  await expect(price).toContainText("Price per print€123.45");

  // The table marks the valid quote only.
  await page.goto("/quotes");
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) }),
  ).toContainText("Outdated");
  await expect(page.getByRole("row").filter({ hasText: `${Y}/2` })).not.toContainText("Outdated");

  // Update works it out again with today's data; saved, the quote is current again.
  await page.goto(`/quotes/${id}`);
  await notice.getByRole("button", { name: "Update" }).click();
  await expect(price).toContainText("Price per print€100.00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.goto("/quotes");
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) }),
  ).toContainText("€100.00");
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) }),
  ).not.toContainText("Outdated");
});

test("quotes: a quote saved before per-file lines opens with its name and price on today's files", async ({
  page,
  app,
}) => {
  await app.api("PATCH", "/api/preferences", {
    currency: "EUR",
    markupPct: 0,
    failureMarginPct: 0,
  });
  await page.goto("/quotes/new");
  // Two files, each with its plate added (Step 25b: a card and a line per file; Step 26b: the
  // Upload file row, one file at a time, every plate ticked at once).
  await uploadQuoteFile(page, "Hook.3mf", readFileSync(fixture));
  await uploadQuoteFile(page, "Second.3mf", readFileSync(multiFixture));
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/1`, level: 1 })).toBeVisible();
  const id = page.url().split("/").pop() ?? "";
  // As a quote saved before Step 25b: one "Uploaded files" production line, its name and price
  // typed under `uploads`, the total 50.00.
  const saved = await app.api<{ form: Record<string, unknown>; quote: Record<string, unknown> }>(
    "GET",
    `/api/costs/quotes/${id}`,
  );
  await app.api("PATCH", `/api/costs/quotes/${id}`, {
    form: {
      ...saved.form,
      // Typed in and then hidden by the files: it never was in the price, and must not join it.
      minutes: 60,
      filaments: [{ label: "PLA", grams: 100, price: 20 }],
      overrides: { names: { uploads: "My files" }, prices: { uploads: 50 } },
    },
    quote: {
      ...saved.quote,
      production: [{ projectId: null, unitCost: 0 }],
      lines: [{ key: "uploads", kind: "uploads", unitPrice: 5000, quantity: 1 }],
      unitPrice: 5000,
      subtotal: 5000,
      total: 5000,
    },
  });
  await page.reload();
  // It opens with what it saved: the one line at its typed price, and the total as typed.
  const price = page.getByRole("region", { name: "Price", exact: true });
  await expect(price).toContainText("My files€50.00");
  await expect(price).toContainText("Total for 1 print€50.00");
  const lines = page.getByRole("group", { name: "Quote lines" });
  await expect(lines.getByLabel("Name of Uploaded files", { exact: true })).toHaveValue("My files");
  await expect(lines.getByLabel("Price of Uploaded files", { exact: true })).toHaveValue("50");
  // Update works the price out again with today's files: the typed price moves to the first file
  // and the other is left out, so the total stays 50.00.
  await page.getByRole("button", { name: "Update" }).click();
  await expect(price).toContainText("My files€50.00");
  await expect(price).toContainText("Total for 1 print€50.00");
  await expect(lines.getByLabel("Name of Hook.3mf", { exact: true })).toHaveValue("My files");
  await expect(lines.getByLabel("Price of Hook.3mf", { exact: true })).toHaveValue("50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.goto("/quotes");
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("link", { name: `${Y}/1`, exact: true }) }),
  ).toContainText("€50.00");
});
