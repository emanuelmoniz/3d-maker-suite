import { mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  editLine,
  gotoIntegrations,
  hasHorizontalScroll,
  insertPreset,
  openBulkEdit,
  pick,
  saveChanges,
  seedPreset,
  seedPrinter,
  seedSpool,
} from "./helpers.ts";

// yazl is the server's dependency (it reads the zips); the tests only borrow it to build one.
const yazl = createRequire(join(import.meta.dirname, "..", "apps", "server", "package.json"))(
  "yazl",
) as typeof import("yazl");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** The block (heading + table + pager) of one section on a page with several tables. */
const block = (page: Page, title: string) =>
  page.locator("section", { has: page.getByRole("heading", { name: title, level: 2 }) }).last();

const zipOf = (files: Record<string, unknown>) =>
  new Promise<Buffer>((resolve) => {
    const z = new yazl.ZipFile();
    for (const [name, data] of Object.entries(files))
      z.addBuffer(Buffer.from(JSON.stringify(data)), name);
    const chunks: Buffer[] = [];
    z.outputStream.on("data", (c: Buffer) => chunks.push(c));
    z.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
    z.end();
  });

test("catalog tables page, filter and keep their state in the URL", async ({ page, app }) => {
  for (let i = 1; i <= 30; i++)
    await app.api("POST", "/api/brands", { name: `Brand ${String(i).padStart(2, "0")}` });
  await page.goto("/catalog/printers");
  const brands = block(page, "Brands");
  await expect(brands.getByText("1–25 of 30")).toBeVisible();
  await brands.getByRole("button", { name: "Next" }).click();
  await expect(brands.getByText("26–30 of 30")).toBeVisible();
  await expect(page).toHaveURL(/brands\.page=2/);
  await page.reload();
  await expect(block(page, "Brands").getByText("26–30 of 30")).toBeVisible();

  await block(page, "Brands").getByRole("button", { name: "Filter by Name" }).click();
  const popover = page.locator("[popover]:popover-open");
  await popover.getByPlaceholder("Contains").fill("Brand 07");
  await popover.getByRole("button", { name: "Apply" }).click();
  await expect(block(page, "Brands").getByText("1–1 of 1")).toBeVisible();
  await expect(block(page, "Brands").getByRole("link", { name: "Brand 07" })).toBeVisible();
});

test("the back link returns to the parent page", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  await page.goto(`/printers/${printer.id}`);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/printers$/);
  await page.goto("/printers/brands/new");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/catalog\/printers#brands$/);
});

test("branding: app name, logo and favicon, and the company", async ({ page }) => {
  await page.goto("/settings");
  const name = page.getByRole("textbox", { name: "App name" });
  await name.fill("Print Farm");
  await saveChanges(page);
  await expect(page).toHaveTitle(/Print Farm/);
  const logo = page.locator("input[type=file]").first();
  await logo.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("img", { name: "Current logo" })).toBeVisible();
  await expect(
    page.getByRole("complementary").getByRole("img", { name: "Print Farm" }),
  ).toBeVisible();
  await page.reload();
  await expect(page).toHaveTitle(/Print Farm/);
  await page.getByRole("button", { name: "Reset to default" }).first().click();
  await expect(page.getByRole("img", { name: "Current logo" })).toHaveCount(0);

  const company = page.getByRole("textbox", { name: "Company name" });
  await company.fill("Acme Prints");
  const city = page.getByRole("textbox", { name: "City" });
  await city.fill("Porto");
  await saveChanges(page);
  // All branding inputs take the same types (6.4.1), so pick the company logo by position:
  // logo, favicon, then company logo.
  await page
    .locator("input[type=file]")
    .nth(2)
    .setInputFiles({
      name: "company.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
    });
  const companyLogo = page.getByRole("img", { name: "Current company logo" });
  await expect(companyLogo).toBeVisible();
  await page.reload();
  await expect(company).toHaveValue("Acme Prints");
  await expect(city).toHaveValue("Porto");
  await page.getByRole("button", { name: "Remove image" }).click();
  await expect(companyLogo).toHaveCount(0);
});

test("maintenance task for models and a specific printer shows on each matching printer", async ({
  page,
  app,
}) => {
  const a = await seedPrinter(app.api, "Alpha");
  const other = await app.api<{ id: string }>("POST", "/api/printer-models", {
    brandId: (await app.api<{ items: { id: string }[] }>("GET", "/api/brands")).items[0]?.id,
    model: "Z9",
  });
  await app.api("POST", "/api/printers", { name: "Beta", modelId: other.id, state: "working" });
  await app.api("POST", "/api/printers", { name: "Gamma", modelId: other.id, state: "working" });
  expect(a.id).toBeTruthy();

  await page.goto("/maintenance/new");
  await page.getByLabel("Name", { exact: true }).fill("Lube rods");
  await page.getByLabel("Every (days)").fill("30");
  await page.getByLabel("Only for models").fill("X1");
  await page.getByRole("button", { name: /Acme X1/ }).click();
  await page.getByLabel("Only for printers").fill("Beta");
  await page.getByRole("button", { name: "Beta" }).click();
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page).toHaveURL(/\/printers\/maintenance$/);
  const due = page.getByRole("table", { name: "Maintenance due" });
  await expect(due.getByRole("cell", { name: "Alpha" })).toBeVisible();
  await expect(due.getByRole("cell", { name: "Beta" })).toBeVisible();
  await expect(due.getByRole("cell", { name: "Gamma" })).toHaveCount(0);
});

test("printer model by hand; a printer preset from a file is read-only and archives", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/brands", { name: "Acme" });
  await page.goto("/printers/models/new");
  await pick(page.getByLabel("Brand"), "Acme");
  await page.getByLabel("Model", { exact: true }).fill("Q1");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/catalog\/printers#printer-models$/);
  await expect(block(page, "Printer models").getByRole("link", { name: "Acme Q1" })).toBeVisible();

  const { items } = await app.api<{ items: { id: string }[] }>("GET", "/api/printer-models");
  insertPreset(app, "machine_presets", {
    name: "Q1 0.4",
    printerModelId: items[0]?.id,
    nozzleDiameterMm: 0.4,
  });
  // ADR-0023: an old Presets link lands on the Catalog table.
  await page.goto("/presets/printer");
  const presetsBlock = block(page, "Printer presets");
  await expect(presetsBlock.getByRole("link", { name: "Add preset" })).toHaveCount(0);
  // Read-only, but it has a page: its settings.
  await expect(presetsBlock.getByRole("link", { name: "Q1 0.4" })).toHaveAttribute(
    "href",
    /\/catalog\/printer-presets\//,
  );
  const row = presetsBlock.getByRole("row", { name: /Q1 0\.4/ });
  await expect(row).toContainText("Bambu Studio (system)");
  await expect(row).toContainText("Unused");
  await row.getByRole("button", { name: "Archive Q1 0.4" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(block(page, "Printer presets").getByText("No results")).toBeVisible();
});

test("an archived preset leaves the list; the spool keeps its own filament", async ({
  page,
  app,
}) => {
  const spool = await seedSpool(app.api);
  const { materialId } = (
    await app.api<{ items: { materialId: string }[] }>("GET", "/api/filament/spools")
  ).items[0] ?? { materialId: "" };
  const filament = insertPreset(app, "filament_presets", { materialId, name: "Basic" });
  await page.goto(`/catalog/filament-presets/${filament.id}`);
  await expect(page.getByText("Bambu Studio (system)")).toBeVisible();
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived", { exact: true }).first()).toBeVisible();
  await page.goto("/presets/filament");
  await expect(page.getByRole("table", { name: "Filament presets" })).not.toContainText("Basic");
  await page.goto(`/filament/spools/${spool.id}`);
  await expect(page.getByText("Basic").first()).toBeVisible();
});

test("integrations hub groups by account and slicer and edits the per-type policy", async ({
  page,
  app,
}) => {
  const dir = mkdtempSync(join(tmpdir(), "orca-"));
  await app.api("POST", "/api/integrations", { adapterId: "mock", secrets: { token: "t" } });
  await app.api("POST", "/api/integrations", { adapterId: "orca-slicer" });
  const list = await app.api<{ id: string; adapterId: string }[]>("GET", "/api/integrations");
  const orca = list.find((i) => i.adapterId === "orca-slicer");
  await app.api("PATCH", `/api/integrations/${orca?.id}`, { slicerConfigDir: dir });

  await gotoIntegrations(page);
  await expect(page.getByRole("heading", { name: "Demo data (mock)", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "OrcaSlicer", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "This server", level: 4 })).toBeVisible();

  // The account's print history is set on Prints settings → Sources (ADR-0021).
  let dialog = await editLine(page, "prints", "Print history");
  const auto = dialog.getByRole("switch", { name: "Auto sync: Print history" });
  const frequency = dialog.getByLabel("Frequency: Print history");
  // The input is sr-only under the drawn track.
  const flip = () => auto.click({ force: true });
  await expect(frequency).toBeVisible();
  await flip();
  await expect(auto).not.toBeChecked();
  await expect(frequency).toBeHidden();
  await flip();
  await expect(frequency).toBeVisible();
  await flip();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("cell", { name: "Manual" })).toBeVisible();
  await page.reload();
  dialog = await editLine(page, "prints", "Print history");
  await expect(auto).not.toBeChecked();
  await flip();
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.reload();
  dialog = await editLine(page, "prints", "Print history");
  await expect(auto).toBeChecked();
});

test("import: template download, XLSX upload, bulk action, apply and export round trip", async ({
  page,
  app,
}) => {
  await seedSpool(app.api, 800);
  await page.goto("/import");
  const dataTabs = page.getByRole("navigation", { name: "Import and export" });
  await expect(dataTabs.getByRole("link", { name: "Import" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const [template] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download template" }).click(),
  ]);
  expect(template.suggestedFilename()).toBe("Spools template.xlsx");

  await dataTabs.getByRole("link", { name: "Export" }).click();
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  const file = join(mkdtempSync(join(tmpdir(), "3dms-xlsx-")), "spools.xlsx");
  await exported.saveAs(file);

  // The file we just exported matches what is in the database.
  await dataTabs.getByRole("link", { name: "Import" }).click();
  await page.getByLabel("Upload a file").setInputFiles(file);
  await expect(page.getByRole("button", { name: "Identical (1)" })).toBeVisible();

  // Same file, but bulk: import everything as new.
  const form = await openBulkEdit(page);
  await pick(form.getByRole("combobox", { name: "Action", exact: true }), "Create");
  await form.getByRole("button", { name: "Apply", exact: true }).click();
  await page.getByRole("button", { name: "Import 1 row" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Import 1 row" }).click();
  await expect(page.getByText("Import finished: 1 created, 0 updated.")).toBeVisible();
  const spools = await app.api<{ items: unknown[] }>("GET", "/api/filament/spools");
  expect(spools.items).toHaveLength(2);
});

test("import a slicer catalog from a zip, then a changed preset updates its preset", async ({
  page,
  app,
}) => {
  const preset = (temp: string) => ({
    "user/default/filament/Mine.json": {
      name: "Mine",
      filament_type: ["PETG"],
      filament_vendor: ["Acme"],
      nozzle_temperature: [temp],
    },
  });
  const importZip = async (temp: string) => {
    await page.goto("/import/slicer-zip");
    await page.locator("input[type=file]").setInputFiles({
      name: "orca.zip",
      mimeType: "application/zip",
      buffer: await zipOf(preset(temp)),
    });
    await page.getByRole("link", { name: "Filament presets", exact: true }).click();
    await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Import \d+ rows?$/ })
      .click();
    await expect(page.getByText(/Import finished: 1 created/)).toBeVisible();
  };
  await importZip("230");
  const first = await app.api<{ items: { id: string; name: string }[] }>(
    "GET",
    "/api/filament/presets",
  );
  expect(first.items.map((p) => p.name)).toEqual(["Mine"]);

  await page.goto("/import/slicer-zip");
  await page.locator("input[type=file]").setInputFiles({
    name: "orca.zip",
    mimeType: "application/zip",
    buffer: await zipOf(preset("250")),
  });
  await page.getByRole("link", { name: "Filament presets", exact: true }).click();
  // A zip's presets are system and user ones together: the review goes by the kind alone.
  await expect(page.getByRole("heading", { name: "Filament presets", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Changed (1)" })).toBeVisible();
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Import \d+ rows?$/ })
    .click();
  await expect(page.getByText(/Import finished/)).toBeVisible();

  const active = await app.api<{ items: { id: string }[] }>("GET", "/api/filament/presets");
  const all = await app.api<{ items: { id: string }[] }>(
    "GET",
    "/api/filament/presets?archived=true",
  );
  // In place: no spool or print points at a preset (ADR-0020).
  expect(active.items).toHaveLength(1);
  expect(active.items[0]?.id).toBe(first.items[0]?.id);
  expect(all.items).toHaveLength(0);
});

test.describe("new pages fit every viewport", () => {
  for (const width of [375, 768, 1440]) {
    test(`no horizontal scroll at ${width}px`, async ({ page, app }) => {
      await seedPrinter(app.api);
      await seedPreset(app);
      await app.api("POST", "/api/integrations", { adapterId: "mock", secrets: { token: "t" } });
      await page.setViewportSize({ width, height: 900 });
      const bad: string[] = [];
      for (const route of [
        "/printers",
        "/filament",
        "/integrations",
        "/integrations/new",
        "/import/slicer-zip",
        "/catalog/printers",
        "/maintenance/new",
        "/catalog/filament",
      ]) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        if (await hasHorizontalScroll(page)) bad.push(route);
      }
      expect(bad).toEqual([]);
    });
  }
});
