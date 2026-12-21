import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  addFile,
  addRoots,
  expandPlates,
  hasHorizontalScroll,
  insertPreset,
  openSections,
  pick,
  seedModel,
  seedSpool,
  uploadQuoteFile,
} from "./helpers.ts";

const fixture = join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf");
const Y = new Date().getFullYear();

/** An element's box, or a failure: the geometry tests below need one. */
const box = async (loc: Locator) => {
  const b = await loc.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
};

test("quote from a project: filled, preset changed, sliced, file added, saved, reopened the same", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  copyFileSync(fixture, join(root, "Benchy", "benchy.3mf"));
  // 1 kW at 1 per kWh: an hour of printing is 1.00 of energy.
  await addRoots(app.api, root);
  await app.api("PATCH", "/api/preferences", { energyCostPerKwh: 1 });
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${mock.id}`, { slicerPath: process.execPath });
  // The printer the fixture was saved for, so the file's own settings slice it.
  const brand = await app.api<{ id: string }>("POST", "/api/brands", { name: "Bambu Lab" });
  const a1 = await app.api<{ id: string }>("POST", "/api/printer-models", {
    brandId: brand.id,
    model: "A1",
  });
  insertPreset(app, "process_presets", {
    name: "Fine",
    printerModelId: a1.id,
    sourcePreset: "mock:system/Fine",
  });
  const printer = await app.api<{ id: string }>("POST", "/api/printers", {
    name: "Main",
    modelId: a1.id,
    state: "working",
    powerW: 1000,
  });
  await app.api("PATCH", "/api/preferences", { defaultPrinterId: printer.id });
  const project = await app.api<{ id: string; meta: { models: { plates: unknown[] }[] } }>(
    "POST",
    "/api/projects",
    { name: "Benchy", folderPath: join(root, "Benchy") },
  );
  // The project's own setup, sliced: plate 1, 1 h (see `fakeSlice`).
  await app.api("PUT", `/api/projects/${project.id}/slicing`, {
    plates: [{ file: "benchy.3mf", plate: 1, processPresetId: null, filaments: [] }],
  });
  await app.api("POST", `/api/projects/${project.id}/slicing/run`);
  await expect
    .poll(async () => {
      const s = await app.api<{ plates: { result: unknown }[] }>(
        "GET",
        `/api/projects/${project.id}/slicing`,
      );
      return !!s.plates[0]?.result;
    })
    .toBe(true);

  // What the project page shows for one print: the quote made from it must match.
  const block = (title: string) =>
    page.locator("section.grid").filter({ has: page.getByRole("heading", { name: title }) });
  await page.goto(`/projects/${project.id}`);
  const projectUsage = await block("Material usage").textContent();
  const projectCost = await block("Aggregated cost").textContent();
  expect(projectUsage).toContain("Total PLA");

  await page.goto("/quotes/new");
  // Print by hand is a folding section (Step 26b); open it so its fields show.
  await openSections(page, "Print by hand");
  const cost = page.getByRole("region", { name: "Production cost of one print" });
  const energy = cost.getByText("Energy", { exact: true }).locator("xpath=following-sibling::dd");
  const plate = page.getByRole("checkbox", { name: /^Use / });
  await expect(page.getByLabel("Print time (minutes)")).toBeVisible();
  await pick(page.getByRole("combobox", { name: "Select a project", exact: true }), "001-Benchy");
  await page.getByRole("button", { name: "Add project" }).click();
  // The project is a folding card, closed at first; open it, then its Add files picker.
  await openSections(page, "(Project) 001-Benchy", "Add files");
  await expandPlates(page);
  await expect(plate).toBeChecked();
  await expect(page.getByText(/^1h · \d+ g$/).first()).toBeVisible();
  await expect(energy).toHaveText(/1[.,]00/);
  await expect(block("Material usage")).toHaveText(projectUsage ?? "");
  await expect(block("Aggregated cost")).toHaveText(projectCost ?? "");
  // The print typed in by hand stays beside the picked plates (Step 25b): it is always there.
  await expect(page.getByLabel("Print time (minutes)")).toBeVisible();

  // Unticked and ticked again, unchanged: the project's setup and slice come back. The card
  // stays while unticked.
  await plate.click();
  await expect(page.getByLabel("Print time (minutes)")).toBeVisible();
  await plate.click();
  await expect(page.getByText(/^1h · \d+ g$/).first()).toBeVisible();
  // So does removing the file and adding it back.
  await page.getByRole("button", { name: "Remove benchy.3mf", exact: true }).click();
  await expect(plate).toHaveCount(0);
  await addFile(page, "benchy.3mf");
  await expect(plate).toBeChecked();
  await expect(page.getByText(/^1h · \d+ g$/).first()).toBeVisible();
  await expect(page.getByText("Needs slicing", { exact: true })).toHaveCount(0);
  await expect(energy).toHaveText(/1[.,]00/);

  // Another process preset: that plate needs slicing again, and slices 1.5 h.
  await pick(page.getByRole("combobox", { name: /^Process preset for/ }).first(), "Fine");
  await expect(page.getByText("Needs slicing", { exact: true }).first()).toBeVisible();
  await expect(energy).toHaveText(/0[.,]00/);
  await page.getByRole("button", { name: "Slice" }).click();
  await expect(page.getByText("Every plate is sliced and up to date.")).toBeVisible();
  await expect(energy).toHaveText(/1[.,]50/);

  // A .3mf that isn't in the project: its plate 1 adds 1 h, ticked at once on upload.
  await uploadQuoteFile(page, "Second.3mf", readFileSync(fixture));
  await openSections(page, "(File) Second.3mf");
  // A project's file card has the tint of an uploaded file's card, not the project's (Step 34).
  const projectCard = page.getByRole("region", { name: "(Project) 001-Benchy", exact: true });
  const [projectFileBg, projectBg, uploadedBg] = await Promise.all([
    projectCard
      .getByRole("group", { name: "benchy.3mf", exact: true })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    projectCard.evaluate((el) => getComputedStyle(el).backgroundColor),
    page
      .getByRole("region", { name: "(File) Second.3mf" })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ]);
  expect(projectFileBg).toBe(uploadedBg);
  expect(projectFileBg).not.toBe(projectBg);
  // Both file cards carry the (FILE) tag and count their ticked plates.
  await expect(
    projectCard.getByRole("heading", { name: /^\(File\) benchy\.3mf 1 of \d+ plates?$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /^\(File\) Second\.3mf (\d+) of \1 plates?$/ }),
  ).toBeVisible();
  await expandPlates(page.getByRole("region", { name: "(File) Second.3mf" }));
  await page.getByRole("button", { name: "Slice" }).click();
  await expect(page.getByText("Every plate is sliced and up to date.")).toBeVisible();
  await expect(energy).toHaveText(/2[.,]50/);

  // That file's plates leave energy out (Step 23d): back to the project's 1.50, and said so.
  const second = page.getByRole("region", { name: "(File) Second.3mf" });
  for (const plate of await second.getByRole("region", { name: /^Production cost of / }).all())
    await plate.getByRole("switch", { name: "Energy" }).click({ force: true });
  await expect(energy).toHaveText(/1[.,]50/);
  await expect(cost.getByText("Left out on some plates: energy.")).toBeVisible();

  await page.getByLabel("Prints", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Save quote" }).click();
  const heading = page.getByRole("heading", { name: `${Y}/001`, level: 1 });
  await expect(heading).toBeVisible();
  const price = page.getByRole("region", { name: "Price" }).locator("dl");
  const saved = { cost: await cost.textContent(), price: await price.textContent() };

  // The list, then the saved quote again: the same numbers, without slicing again.
  await page.getByRole("link", { name: "Back" }).click();
  await page
    .getByRole("table", { name: "Saved quotes" })
    .getByRole("link", { name: `${Y}/001` })
    .click();
  await expect(heading).toBeVisible();
  await expect(page.getByLabel("Prints", { exact: true })).toHaveValue("2");
  await expect(cost).toHaveText(saved.cost ?? "");
  await expect(price).toHaveText(saved.price ?? "");
  await openSections(page, "(File) Second.3mf");
  await expandPlates(page.getByRole("region", { name: "(File) Second.3mf" }));
  // Every plate of the file came ticked on upload (Step 26b).
  const plates = page.getByRole("region", { name: "(File) Second.3mf" }).getByRole("checkbox");
  expect(await plates.count()).toBeGreaterThan(0);
  for (const plate of await plates.all()) await expect(plate).toBeChecked();
});

test("a quote's defaults set one spool on every slot, saved with the quote", async ({
  page,
  app,
}) => {
  await seedSpool(app.api);
  await page.goto("/quotes/new");
  await uploadQuoteFile(page, "Benchy.3mf", readFileSync(fixture));
  await openSections(page, "(File) Benchy.3mf");
  // The quote's print setup folds like a project's: the Defaults card holds Configurations,
  // and the Defaults card's body appears once a plate is on the list.
  await openSections(page, "Defaults", "Configurations");
  await expandPlates(page);
  const spools = page.getByRole("combobox", { name: /^Spool for .*, slot \d+$/ });
  const defaults = page.getByRole("region", { name: "Defaults for all plates" });
  await pick(defaults.getByRole("combobox", { name: "Spool selection" }), "Specific spool");
  await defaults.getByRole("button", { name: /^Apply to/ }).click();
  await expect(spools.first()).toHaveValue(/#ff0000/);

  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/001`, level: 1 })).toBeVisible();
  await page.reload();
  await openSections(page, "(File) Benchy.3mf", "Defaults", "Configurations");
  await expandPlates(page);
  await expect(spools.first()).toHaveValue(/#ff0000/);
  for (const spool of await spools.all()) await expect(spool).toHaveValue(/#ff0000/);

  await pick(defaults.getByRole("combobox", { name: "Spool selection" }), "Clear spools");
  await defaults.getByRole("button", { name: /^Apply to/ }).click();
  await expect(spools.first()).toHaveValue("No spool");
});

test("a print typed in by hand gets its printer's production cost options, saved with the quote", async ({
  page,
  app,
}) => {
  // 1 kW at 1 per kWh, and 600.00 over 600 h: an hour costs 1.00 of energy and 1.00 of wear.
  await app.api("PATCH", "/api/preferences", { energyCostPerKwh: 1 });
  await app.api("POST", "/api/printers", {
    name: "Main",
    modelId: (await seedModel(app.api)).id,
    state: "working",
    powerW: 1000,
    purchasePrice: 60000,
    lifetimeHours: 600,
  });
  await page.goto("/quotes/new");
  await openSections(page, "Print by hand");
  const options = page.getByRole("region", { name: "Production cost", exact: true });
  const cost = page.getByRole("region", { name: "Production cost of one print" });
  const line = (name: string) =>
    cost.getByText(name, { exact: true }).locator("xpath=following-sibling::dd");
  // No printer: nothing to switch.
  await expect(options).toHaveCount(0);
  await pick(page.getByRole("combobox", { name: "Printer", exact: true }), 1);
  await page.getByLabel("Print time (minutes)").fill("60");
  await expect(line("Energy")).toHaveText(/1[.,]00/);
  await expect(line("Printer wear")).toHaveText(/1[.,]00/);

  const hours = options.getByRole("spinbutton", { name: "Main: lifetime in hours" });
  await expect(hours).toHaveValue("600");
  await hours.fill("1200");
  await options.getByRole("switch", { name: "Energy" }).click({ force: true });
  await expect(line("Printer wear")).toHaveText(/0[.,]50/);
  await expect(line("Energy")).toHaveText(/0[.,]00/);
  await expect(cost.getByText("Left out of this print: energy.")).toBeVisible();

  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: `${Y}/001`, level: 1 })).toBeVisible();
  await page.reload();
  await expect(hours).toHaveValue("1200");
  await expect(options.getByRole("switch", { name: "Energy" })).not.toBeChecked();
  await expect(line("Printer wear")).toHaveText(/0[.,]50/);
});

test("quote with nothing picked: saves and reopens", async ({ page }) => {
  await page.goto("/quotes/new");
  await page.getByRole("button", { name: "Save quote" }).click();
  const heading = page.getByRole("heading", { name: `${Y}/001`, level: 1 });
  await expect(heading).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await page
    .getByRole("table", { name: "Saved quotes" })
    .getByRole("link", { name: `${Y}/001` })
    .click();
  await expect(heading).toBeVisible();
  await expect(page.getByLabel("Prints", { exact: true })).toHaveValue("1");
  // Nothing typed in, so Print by hand starts closed (Step 26b); open it to see its fields.
  await openSections(page, "Print by hand");
  await expect(page.getByLabel("Print time (minutes)")).toBeVisible();
});

test("a quote saved before plates opens with its numbers", async ({ page, app }) => {
  // The calculator's form as it was saved before Step 18.
  const form = {
    printerId: "",
    projectId: "",
    plate: "",
    powerW: 0,
    minutes: 60,
    filaments: [{ label: "PLA", grams: 100, price: 20 }],
    laborHours: 0,
    laborRate: 0,
    failureMarginPct: 0,
    markupPct: 0,
    quantity: 3,
  };
  const cost = { material: 200, energy: 0, wear: 0, maintenance: 0, total: 200, unpricedGrams: 0 };
  const quote = {
    unitCost: 200,
    labor: 0,
    failureMargin: 0,
    subtotal: 200,
    markup: 0,
    unitPrice: 200,
    quantity: 3,
    total: 600,
  };
  const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
    form,
    cost,
    quote,
  });
  // Old links (the page was "Costs") land on the quote too.
  await page.goto(`/costs?quote=${q.id}`);
  await expect(page).toHaveURL(new RegExp(`/quotes/${q.id}$`));
  await expect(page.getByRole("heading", { name: `${Y}/001`, level: 1 })).toBeVisible();
  await expect(page.getByLabel("Prints", { exact: true })).toHaveValue("3");
  await expect(page.getByLabel("Print time (minutes)")).toHaveValue("60");
  const price = page.getByRole("region", { name: "Price" });
  await expect(price.getByText("Total for 3 prints")).toBeVisible();
  await expect(price.getByRole("definition").last()).toHaveText(/6[.,]00/);
  // Its typed-in print has a line to name and price, as a new quote's (Step 25b).
  const line = page
    .getByRole("group", { name: "Quote lines" })
    .getByLabel("Price of Print by hand", { exact: true });
  await expect(line).toHaveValue("6");
  await line.fill("9");
  await expect(price.getByRole("definition").last()).toHaveText(/9[.,]00/);
});

test("a project, a file and a print by hand count their own number of times", async ({
  page,
  app,
}) => {
  // 1 kW at 1 per kWh: an hour of printing is 1.00 of energy per copy.
  await app.api("PATCH", "/api/preferences", {
    energyCostPerKwh: 1,
    markupPct: 0,
    failureMarginPct: 0,
  });
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${mock.id}`, { slicerPath: process.execPath });
  const brand = await app.api<{ id: string }>("POST", "/api/brands", { name: "Bambu Lab" });
  const a1 = await app.api<{ id: string }>("POST", "/api/printer-models", {
    brandId: brand.id,
    model: "A1",
  });
  await app.api("POST", "/api/printers", {
    name: "Main",
    modelId: a1.id,
    state: "working",
    powerW: 1000,
  });
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  copyFileSync(fixture, join(root, "Benchy", "benchy.3mf"));
  await addRoots(app.api, root);
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Benchy",
    folderPath: join(root, "Benchy"),
  });
  // The project's own setup, sliced: plate 1, 1 h (see `fakeSlice`).
  await app.api("PUT", `/api/projects/${project.id}/slicing`, {
    plates: [{ file: "benchy.3mf", plate: 1, processPresetId: null, filaments: [] }],
  });
  await app.api("POST", `/api/projects/${project.id}/slicing/run`);
  await expect
    .poll(async () => {
      const s = await app.api<{ plates: { result: unknown }[] }>(
        "GET",
        `/api/projects/${project.id}/slicing`,
      );
      return !!s.plates[0]?.result;
    })
    .toBe(true);

  await page.goto("/quotes/new");
  const cost = page.getByRole("region", { name: "Production cost of one print" });
  const energy = cost.getByText("Energy", { exact: true }).locator("xpath=following-sibling::dd");
  const price = page.getByRole("region", { name: "Price", exact: true });
  const perPrint = price
    .getByText("Price per print", { exact: true })
    .locator("xpath=following-sibling::dd");
  const lines = page.getByRole("group", { name: "Quote lines" });
  const setup = page.getByRole("region", { name: "Print Setup" });
  // A Print Setup folding section with this title (Step 26b).
  const section = async (name: string) => {
    const id = await page.getByRole("heading", { name, exact: true }).getAttribute("id");
    return page.locator(`section[aria-labelledby="${id}"]`);
  };
  // The project is printed twice per print: the number goes with the pick (Step 26b).
  await pick(page.getByRole("combobox", { name: "Select a project", exact: true }), "001-Benchy");
  await (await section("Project")).getByLabel("Nr. of prints", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Add project" }).click();
  await openSections(page, "(Project) 001-Benchy", "Add files");
  await expect(energy).toHaveText(/2[.,]00/);
  // A file outside the project: its plate 1 adds 1 h, ticked at once, printed three times.
  await uploadQuoteFile(page, "Second.3mf", readFileSync(fixture), 3);
  await openSections(page, "(File) Second.3mf");
  await page.getByRole("button", { name: "Slice" }).click();
  await expect(page.getByText("Every plate is sliced and up to date.")).toBeVisible();
  await expect(energy).toHaveText(/5[.,]00/);
  // The print typed in by hand: an hour on Main, twice.
  await openSections(page, "Print by hand");
  await pick(setup.getByRole("combobox", { name: "Printer", exact: true }), "01-Main");
  await page.getByLabel("Print time (minutes)").fill("60");
  await expect(energy).toHaveText(/6[.,]00/);
  await page.getByLabel("Number of prints of Print by hand", { exact: true }).fill("2");
  await expect(energy).toHaveText(/7[.,]00/);
  // Each part is a line at its own price, and they add up to the price per print.
  await expect(lines.getByLabel("Name of 001-Benchy", { exact: true })).toHaveValue("001-Benchy");
  await expect(lines.getByLabel("Price of 001-Benchy", { exact: true })).toHaveValue("2");
  await expect(lines.getByLabel("Name of Second.3mf", { exact: true })).toHaveValue("Second.3mf");
  await expect(lines.getByLabel("Price of Second.3mf", { exact: true })).toHaveValue("3");
  await expect(lines.getByLabel("Name of Print by hand", { exact: true })).toHaveValue(
    "Print by hand",
  );
  await expect(lines.getByLabel("Price of Print by hand", { exact: true })).toHaveValue("2");
  await expect(perPrint).toHaveText(/7[.,]00/);

  await page.getByRole("button", { name: "Save quote" }).click();
  const heading = page.getByRole("heading", { name: `${Y}/001`, level: 1 });
  await expect(heading).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await page
    .getByRole("table", { name: "Saved quotes" })
    .getByRole("link", { name: `${Y}/001` })
    .click();
  await expect(heading).toBeVisible();
  await expect(energy).toHaveText(/7[.,]00/);
  await expect(perPrint).toHaveText(/7[.,]00/);
  await expect(page.getByLabel("Number of prints of 001-Benchy", { exact: true })).toHaveValue("2");
  await expect(page.getByLabel("Number of prints of Second.3mf", { exact: true })).toHaveValue("3");
  await expect(page.getByLabel("Number of prints of Print by hand", { exact: true })).toHaveValue(
    "2",
  );
});

test("the Print Setup sections: a project and a file with their number of prints", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  copyFileSync(fixture, join(root, "Benchy", "benchy.3mf"));
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects", {
    name: "Benchy",
    folderPath: join(root, "Benchy"),
  });

  await page.goto("/quotes/new");
  const section = async (name: string) => {
    const id = await page.getByRole("heading", { name, exact: true }).getAttribute("id");
    return page.locator(`section[aria-labelledby="${id}"]`);
  };
  // The next button stands out (Step 33): Add project is primary, even before a project is picked.
  await expect(page.getByRole("button", { name: "Add project", exact: true })).toHaveClass(
    /bg-accent/,
  );
  // A project with 2 and a file with 3, printed with them (Step 26b).
  await pick(page.getByRole("combobox", { name: "Select a project", exact: true }), "001-Benchy");
  await (await section("Project")).getByLabel("Nr. of prints", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Add project" }).click();
  // Until a file is picked, Select a 3MF file is the primary one and Upload file is not (Step 33).
  const uploadRow = (await section("Upload file")).locator(".border-t");
  await expect(uploadRow.getByText("Select a 3MF file", { exact: true })).toHaveClass(/bg-accent/);
  await expect(uploadRow.getByRole("button", { name: "Upload file", exact: true })).not.toHaveClass(
    /bg-accent/,
  );
  await uploadRow.getByLabel("Select a 3MF file").setInputFiles({
    name: "Second.3mf",
    mimeType: "application/octet-stream",
    buffer: readFileSync(fixture),
  });
  // Picking a file turns it the other way round.
  await expect(uploadRow.getByText("Select a 3MF file", { exact: true })).not.toHaveClass(
    /bg-accent/,
  );
  await expect(uploadRow.getByRole("button", { name: "Upload file", exact: true })).toHaveClass(
    /bg-accent/,
  );
  await uploadQuoteFile(page, "Second.3mf", readFileSync(fixture), 3);
  // Both cards show their number of prints, and every plate of the file is ticked at once.
  await openSections(page, "(Project) 001-Benchy", "(File) Second.3mf");
  await expect(page.getByLabel("Number of prints of 001-Benchy", { exact: true })).toHaveValue("2");
  await expect(page.getByLabel("Number of prints of Second.3mf", { exact: true })).toHaveValue("3");
  // The cards are tinted with the accent color and tagged (Step 32): a project stands out more.
  const projectCard = page.getByRole("region", { name: "(Project) 001-Benchy", exact: true });
  const fileCard = page.getByRole("region", { name: "(File) Second.3mf" });
  await expect(projectCard.getByRole("heading").first()).toHaveText(/^\(Project\) 001-Benchy/);
  await expect(fileCard.getByRole("heading").first()).toHaveText(/^\(File\) Second.3mf/);
  const setup = page.getByRole("region", { name: "Print Setup" });
  const [projectBg, fileBg, surfaceBg] = await Promise.all([
    projectCard.evaluate((el) => getComputedStyle(el).backgroundColor),
    fileCard.evaluate((el) => getComputedStyle(el).backgroundColor),
    setup.evaluate((el) => getComputedStyle(el).backgroundColor),
  ]);
  expect(projectBg).not.toBe(fileBg);
  expect(projectBg).not.toBe(surfaceBg);
  expect(fileBg).not.toBe(surfaceBg);
  const filePlates = page.getByRole("region", { name: "(File) Second.3mf" }).getByRole("checkbox");
  expect(await filePlates.count()).toBeGreaterThan(0);
  for (const plate of await filePlates.all()) await expect(plate).toBeChecked();
  // The file's card has no Add files picker; the project's card has one.
  await expect(
    page
      .getByRole("region", { name: "(File) Second.3mf" })
      .getByRole("button", { name: "Add files" }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "(Project) 001-Benchy" })
      .getByRole("button", { name: "Add files" }),
  ).toHaveCount(1);
  // The same file again: it is not added twice; a line says so.
  await uploadQuoteFile(page, "Second.3mf", readFileSync(fixture));
  await expect((await section("Upload file")).getByRole("status")).toHaveText(
    "Second.3mf is already on this quote. Change its number of prints instead.",
  );
  await expect(page.getByRole("region", { name: "(File) Second.3mf" })).toHaveCount(1);
  // Removing both parts makes Files and plates go; Print by hand stays. The Overview's Quote
  // lines has its own remove buttons with the same names (Step 26d), so the cards are scoped.
  await page
    .getByRole("region", { name: "Second.3mf" })
    .getByRole("button", { name: "Remove Second.3mf", exact: true })
    .click();
  await page
    .getByRole("region", { name: "001-Benchy" })
    .getByRole("button", { name: "Remove 001-Benchy", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Files and plates", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Print by hand", exact: true })).toBeVisible();
});

// 6.6.0 Step 31: the quote's project, file and plate cards keep their names readable on a phone.
test("quotes: project, file and plate cards keep their names readable on a phone", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  const dir = join(root, "Robot arm for the workshop shelf");
  mkdirSync(dir, { recursive: true });
  copyFileSync(fixture, join(dir, "robot-arm.3mf"));
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects", {
    name: "Robot arm for the workshop shelf",
    folderPath: dir,
  });

  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/quotes/new");
  await pick(
    page.getByRole("combobox", { name: "Select a project", exact: true }),
    "001-Robot arm for the workshop shelf",
  );
  await page.getByRole("button", { name: "Add project" }).click();
  await uploadQuoteFile(page, "keychain_holder_large_v2.3mf", readFileSync(fixture));
  await openSections(
    page,
    "(Project) 001-Robot arm for the workshop shelf",
    "(File) keychain_holder_large_v2.3mf",
  );
  await expandPlates(page.getByRole("region", { name: "(File) keychain_holder_large_v2.3mf" }));

  const project = page.getByRole("region", {
    name: "(Project) 001-Robot arm for the workshop shelf",
    exact: true,
  });
  const file = page.getByRole("region", {
    name: "(File) keychain_holder_large_v2.3mf",
  });
  const projectHeader = await box(
    project.getByRole("button", {
      name: "(Project) 001-Robot arm for the workshop shelf",
      exact: true,
    }),
  );
  const projectRemove = await box(
    project.getByRole("button", {
      name: "Remove 001-Robot arm for the workshop shelf",
      exact: true,
    }),
  );
  const fileHeader = await box(
    file.getByRole("button", { name: "(File) keychain_holder_large_v2.3mf" }),
  );
  const fileRemove = await box(
    file.getByRole("button", { name: "Remove keychain_holder_large_v2.3mf", exact: true }),
  );
  // The first plate of the file: its checkbox sits under its name on a narrow card.
  const plate = file
    .locator("li")
    .filter({ has: page.getByRole("checkbox") })
    .first();
  const plateHeader = await box(plate.locator("button[aria-expanded]").first());
  const plateCheck = await box(plate.getByRole("checkbox").first());
  const byHand = page.getByRole("region", { name: "Print by hand", exact: true });
  const byHandHeader = await box(
    byHand.getByRole("button", { name: "Print by hand", exact: true }),
  );

  // Each card's name takes the first line, nearly its whole width; its remove is under it.
  expect(projectHeader.width).toBeGreaterThanOrEqual((await box(project)).width - 24);
  expect(projectRemove.y).toBeGreaterThanOrEqual(projectHeader.y + projectHeader.height - 1);
  expect(fileHeader.width).toBeGreaterThanOrEqual((await box(file)).width - 24);
  expect(fileRemove.y).toBeGreaterThanOrEqual(fileHeader.y + fileHeader.height - 1);
  expect(plateCheck.y).toBeGreaterThanOrEqual(plateHeader.y + plateHeader.height - 1);
  expect(byHandHeader.width).toBeGreaterThanOrEqual((await box(byHand)).width - 72);
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.setViewportSize({ width: 320, height: 900 });
  expect(await hasHorizontalScroll(page)).toBe(false);

  // On a wide screen the remove and the plate's checkbox are back on their names' rows.
  await page.setViewportSize({ width: 1280, height: 900 });
  const wideProjectHeader = await box(
    project.getByRole("button", {
      name: "(Project) 001-Robot arm for the workshop shelf",
      exact: true,
    }),
  );
  const wideProjectRemove = await box(
    project.getByRole("button", {
      name: "Remove 001-Robot arm for the workshop shelf",
      exact: true,
    }),
  );
  expect(wideProjectRemove.y + wideProjectRemove.height / 2).toBeGreaterThanOrEqual(
    wideProjectHeader.y,
  );
  expect(wideProjectRemove.y + wideProjectRemove.height / 2).toBeLessThanOrEqual(
    wideProjectHeader.y + wideProjectHeader.height,
  );
  const widePlate = file
    .locator("li")
    .filter({ has: page.getByRole("checkbox") })
    .first();
  const widePlateHeader = await box(widePlate.locator("button[aria-expanded]").first());
  const widePlateCheck = await box(widePlate.getByRole("checkbox").first());
  expect(widePlateCheck.y + widePlateCheck.height / 2).toBeGreaterThanOrEqual(widePlateHeader.y);
  expect(widePlateCheck.y + widePlateCheck.height / 2).toBeLessThanOrEqual(
    widePlateHeader.y + widePlateHeader.height,
  );
});
