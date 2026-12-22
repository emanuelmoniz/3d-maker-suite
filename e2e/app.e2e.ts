import { expect, test } from "./fixtures.ts";
import {
  addRoots,
  hasHorizontalScroll,
  pick,
  ROUTES,
  saveChanges,
  seedPreset,
  seedPrinter,
  seedProject,
  seedSpool,
} from "./helpers.ts";

test("the page's content is at most 1280 px wide", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/clients");
  const wide = await page.locator("#main > div").first().boundingBox();
  expect(wide?.width).toBeGreaterThan(1279);
  expect(wide?.width).toBeLessThan(1281);
  await page.setViewportSize({ width: 1440, height: 900 });
  const narrow = await page.locator("#main > div").first().boundingBox();
  expect(narrow?.width).toBeGreaterThan(1151);
  expect(narrow?.width).toBeLessThan(1153);
});

test("cost settings persist across a reload", async ({ page }) => {
  await page.goto("/settings");
  const currency = page.getByRole("combobox", { name: "Currency" });
  const energy = page.getByLabel("Energy cost per kWh");
  await currency.click();
  await currency.fill("us dollar"); // type-to-filter the list
  await page.getByRole("option", { name: "US Dollar - USD" }).click();
  await energy.fill("0.4");
  await saveChanges(page);
  await expect(currency).toHaveValue("US Dollar - USD");
  await expect(energy).toHaveValue("0.4");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Currency" })).toHaveValue("US Dollar - USD");
  await expect(page.getByLabel("Energy cost per kWh")).toHaveValue("0.4");
});

test("add a brand, a model and a printer of that model", async ({ page }) => {
  await page.goto("/catalog/printers");
  await page.getByRole("link", { name: "Add brand" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Bambu Lab");
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("link", { name: "Add model" }).click();
  await page.getByLabel("Model", { exact: true }).fill("A1");
  await page.getByLabel("Typical power (W)").fill("95");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Bambu Lab A1" })).toBeVisible();

  await page.goto("/printers");
  await page.getByRole("link", { name: "Add printer" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Bambu A1");
  await pick(page.getByLabel("Model", { exact: true }), "A1");
  await expect(page.getByLabel("Typical power (W)")).toHaveValue("95"); // from the model
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Bambu A1" })).toBeVisible();
  await expect(page.getByText("Bambu Lab A1")).toBeVisible();
});

test("add a printer with a new brand and model without leaving the page", async ({ page, app }) => {
  // An existing brand and model, so a missed selection can't fall back to the only option.
  const { id } = await app.api<{ id: string }>("POST", "/api/brands", { name: "Aardvark" });
  await app.api("POST", "/api/printer-models", { brandId: id, model: "M0" });
  await page.goto("/printers/new");
  await page.getByLabel("Name", { exact: true }).fill("Chain");
  await page.getByRole("button", { name: "Add model" }).click();
  const modelDialog = page.getByRole("dialog", { name: "Add printer model" });
  await modelDialog.getByRole("button", { name: "Add brand" }).click();
  const brandDialog = page.getByRole("dialog", { name: "Add brand" });
  await brandDialog.getByLabel("Name", { exact: true }).fill("Acme");
  await brandDialog.getByRole("button", { name: "Save" }).click();
  await expect(brandDialog).toBeHidden();
  await expect(modelDialog.getByLabel("Brand")).toHaveValue("Acme");
  await modelDialog.getByLabel("Model", { exact: true }).fill("Z1");
  await modelDialog.getByLabel("Typical power (W)").fill("120");
  await modelDialog.getByRole("button", { name: "Save" }).click();
  await expect(modelDialog).toBeHidden();
  await expect(page).toHaveURL(/\/printers\/new$/);
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue("Z1");
  await expect(page.getByLabel("Typical power (W)")).toHaveValue("120");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Acme Z1")).toBeVisible();
});

test("add a spool", async ({ page, app }) => {
  await seedPreset(app);
  await page.goto("/filament/spools/new");
  // No preset needed: a material is all a spool must have.
  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  await page.getByLabel("Remaining weight (g)").fill("750");
  await page.getByRole("button", { name: "Save spool" }).click();
  await expect(page).toHaveURL(/\/filament(\?|$)/);
  await expect(page.getByText("750").first()).toBeVisible();
});

test("the spool form is two by two on a desktop, and Use today fills a date", async ({
  page,
  app,
}) => {
  await seedPreset(app);
  await page.goto("/filament/spools/new");
  // Number and Brand share a row; Material sits under Number.
  const number = await page.getByLabel("Number", { exact: true }).boundingBox();
  const brand = await page.getByLabel("Brand", { exact: true }).boundingBox();
  const material = await page.getByLabel("Material", { exact: true }).boundingBox();
  expect(number && brand && Math.abs(number.y - brand.y)).toBeLessThan(20);
  expect(number && material && material.y > number.y + number.height);
  // "Use today" under Purchased fills it with today's date.
  const d = new Date();
  const today = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
  await page.getByRole("button", { name: "Use today" }).first().click();
  await expect(page.getByLabel("Purchased", { exact: true })).toHaveValue(today);
});

test("a spool keeps the filament preset you pick; empty names the automatic match", async ({
  page,
  app,
}) => {
  const preset = await seedPreset(app);
  await page.goto("/filament/spools/new");
  await pick(page.getByLabel("Brand", { exact: true }), "Acme");
  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  // The hints sit behind the (i) icon next to the Filament preset label.
  const presetHint = page
    .locator('label:text-is("Filament preset") + span')
    .getByRole("button", { name: "Hint" });
  await presetHint.hover();
  await expect(page.getByText("Automatic: Basic")).toBeVisible();
  await pick(page.getByLabel("Filament preset"), "Basic");
  await presetHint.hover();
  await expect(page.getByText("The slice setup offers this preset first")).toBeVisible();
  await page.getByRole("button", { name: "Save spool" }).click();
  await expect(page).toHaveURL(/\/filament(\?|$)/);
  const [spool] = (
    await app.api<{ items: { id: string; presetId: string | null }[] }>(
      "GET",
      "/api/filament/spools",
    )
  ).items;
  expect(spool?.presetId).toBe(preset.id);
  await page.goto(`/filament/spools/${spool?.id}`);
  await expect(page.getByRole("link", { name: "Basic", exact: true })).toBeVisible();
});

test("a manual print deducts filament from the spool", async ({ page, app }) => {
  await seedPrinter(app.api);
  const spool = await seedSpool(app.api, 1000);
  await seedProject(app.api);
  await page.goto("/prints/new");
  await page.getByLabel("Name", { exact: true }).fill("Benchy");
  await pick(page.getByLabel("Project"), 1);
  await page.getByRole("button", { name: "Add spool" }).click();
  await pick(page.getByLabel("Spool", { exact: true }), 1);
  await page.getByLabel("Grams").fill("100");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page).toHaveURL(/\/prints$/);
  await expect(page.getByText("Benchy")).toBeVisible();
  const after = await app.api<{ remainingGrams: number }>(
    "GET",
    `/api/filament/spools/${spool.id}`,
  );
  expect(after.remainingGrams).toBe(900);
});

test("tables link to the show page, which holds Edit; filters live in the URL", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const base = { printerId: printer.id, startedAt: new Date().toISOString(), usages: [] };
  await app.api("POST", "/api/prints", { ...base, title: "Benchy", outcome: "success" });
  await app.api("POST", "/api/prints", { ...base, title: "Vase", outcome: "failed" });
  await page.goto("/prints?outcome=failed");
  const table = page.getByRole("table", { name: "Prints" });
  await expect(table.getByRole("link", { name: "Benchy" })).toHaveCount(0);
  await expect(table.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await table.getByRole("link", { name: "Vase" }).click();
  await expect(page.getByRole("heading", { name: "Vase", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page).toHaveURL(/\/prints\/[^/]+\/edit$/);
});

test("scanning project folders lists the projects", async ({ page, app }) => {
  const root = app.makeProjectDir("Dragon");
  await addRoots(app.api, root);
  await page.goto("/projects");
  await page.getByRole("button", { name: "Scan folders" }).click();
  await expect(page.getByText("Dragon").first()).toBeVisible();
});

test("stats can be filtered by outcome", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  const base = { printerId: printer.id, startedAt: new Date().toISOString(), durationSec: 3600 };
  await app.api("POST", "/api/prints", { ...base, title: "Good", outcome: "success", usages: [] });
  await app.api("POST", "/api/prints", { ...base, title: "Bad", outcome: "failed", usages: [] });
  await page.goto("/stats");
  const prints = page
    .locator("main")
    .getByText("Prints", { exact: true })
    .first()
    .locator("xpath=..");
  await expect(prints).toContainText("2");
  await pick(page.getByRole("combobox", { name: "Outcome" }), "Failed");
  await expect(prints).toContainText("1");
  await expect(prints).not.toContainText("2");
});

test("stats open on all time, with coloured filament rows and a bounded projects table", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const spool = await seedSpool(app.api);
  for (let i = 1; i <= 12; i++) {
    const project = await seedProject(app.api, `Project ${i}`);
    await app.api("POST", "/api/prints", {
      printerId: printer.id,
      projectId: project.id,
      title: `Print ${i}`,
      outcome: "success",
      // The first one is older than any preset but "All time".
      startedAt: new Date(Date.now() - (i === 1 ? 800 : i) * 86_400_000).toISOString(),
      durationSec: 3600,
      usages: [{ spoolId: spool.id, grams: 10 }],
    });
  }
  await page.goto("/stats");
  const prints = page
    .locator("main")
    .getByText("Prints", { exact: true })
    .first()
    .locator("xpath=..");
  await expect(prints).toContainText("12");
  const filament = page.getByRole("table", { name: "Filament" });
  await expect(filament.getByRole("row", { name: /Basic #ff0000/ })).toContainText("12h");
  await expect(filament.getByRole("columnheader", { name: "Material cost" })).toBeVisible();
  await expect(filament.getByRole("columnheader", { name: "Total cost" })).toHaveCount(0);
  const projects = page.getByRole("table", { name: "Project" });
  await expect(projects.getByRole("columnheader", { name: "Total cost" })).toBeVisible();
  await expect(projects.locator("tbody tr")).toHaveCount(10);
  await page.getByRole("button", { name: "Next" }).first().click();
  await expect(projects.locator("tbody tr")).toHaveCount(2);

  // Filters have visible labels; Tag only shows once there are tags.
  await expect(page.getByText("Material", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Tag", { exact: true })).toHaveCount(0);
  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  await expect(prints).toContainText("12");
});

test("create and list a backup", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Back up now" }).click();
  await expect(page.getByRole("link", { name: "Download" })).toBeVisible();
});

test("import spools from a CSV after reviewing the rows", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Upload a file").setInputFiles({
    name: "spools.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Brand;Material;Initial weight (g);Purchased\nAcme;PLA;750,5;2026-03-04\nAcme;PLA;abc;\n",
    ),
  });
  await expect(page.getByRole("button", { name: "New (1)" })).toBeVisible();
  await expect(page.getByText("Not a number")).toBeVisible();
  await page.getByRole("button", { name: "Import 1 row" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Import 1 row" }).click();
  await expect(page.getByText("Import finished: 1 created, 0 updated.")).toBeVisible();
  await page.getByRole("link", { name: "View spools" }).click();
  await expect(page.getByText("751 g").first()).toBeVisible();
});

test.describe("responsive", () => {
  for (const [name, width, height] of [
    ["mobile", 375, 800],
    ["tablet", 768, 1024],
    ["desktop", 1440, 900],
  ] as const) {
    test(`no horizontal scroll at ${name}`, async ({ page, app }) => {
      // Every route waits for the network to settle (~0.7 s each): 30 routes don't fit in 30 s.
      test.slow();
      await seedPrinter(app.api);
      await seedSpool(app.api);
      await page.setViewportSize({ width, height });
      const bad: string[] = [];
      for (const route of ROUTES) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        if (await hasHorizontalScroll(page)) bad.push(route);
      }
      expect(bad).toEqual([]);
    });
  }
});

test("reloading a client-side route serves the app, not a 404", async ({ page }) => {
  await page.goto("/printers");
  await expect(page.getByRole("heading", { name: "Printers", level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Printers", level: 1 })).toBeVisible();
});

test("mobile: the More sheet reaches secondary pages", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Stats" }).click();
  await expect(page).toHaveURL(/\/stats$/);
});

test("mobile: the bottom bar shows Projects, and More reaches Printers", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Main navigation" });
  for (const name of ["Filament", "Projects", "Prints", "Quotes", "More"]) {
    await expect(bar.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(bar.getByRole("link", { name: "Home" })).toHaveCount(0);
  await expect(bar.getByRole("link", { name: "Printers" })).toHaveCount(0);
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Printers" }).click();
  await expect(page).toHaveURL(/\/printers$/);
});

test("the logo goes home, in the sidebar and on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/printers");
  await page
    .getByRole("complementary")
    .getByRole("link", { name: "3D Maker Suite", exact: true })
    .click();
  await expect(page).toHaveURL(/\/$/);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/printers");
  await page.getByRole("main").getByRole("link", { name: "3D Maker Suite", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  // Home sits in the More sheet now: it is not the current page on /printers.
  await page.goto("/printers");
  await page.getByRole("button", { name: "More" }).click();
  const home = page.getByRole("dialog").getByRole("link", { name: "Home" });
  await expect(home).not.toHaveAttribute("data-status", "active");
  await home.click();
  await expect(page).toHaveURL(/\/$/);
});

test("mobile: with Accounting off the bottom bar has no Quotes", async ({ page, app }) => {
  await app.api("PATCH", "/api/preferences", { accountingEnabled: false });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Main navigation" });
  for (const name of ["Filament", "Projects", "Prints", "More"]) {
    await expect(bar.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(bar.getByRole("link", { name: "Quotes" })).toHaveCount(0);
});

test("hub switch: off by default, and waits for user accounts", async ({ page }) => {
  await page.goto("/settings");
  const hub = page.getByRole("switch", { name: "Hub" });
  await expect(hub).not.toBeChecked();
  await expect(hub).toBeDisabled();
  await expect(page.getByText("The hub needs user accounts")).toBeVisible();
});

// A LAN address over http is not a secure context: browsers leave out `crypto.randomUUID` there.
test("a dashboard widget can be added without a secure context", async ({ page, app }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, "randomUUID", { value: undefined }));
  const count = async () =>
    (await app.api<{ values: { dashboardLayout: unknown[] } }>("GET", "/api/preferences")).values
      .dashboardLayout.length;
  const before = await count();
  await page.goto("/");
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("button", { name: "Add widget" }).click();
  // Customize edits a draft: stored on Save (6.4.0 Step 18b).
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(count).toBe(before + 1);
});
