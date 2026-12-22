import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  addRoots,
  filamentOf,
  gotoIntegrations,
  hasHorizontalScroll,
  insertPreset,
  openSections,
  pick,
  roots,
  saveChanges,
  savedRoots,
  seedModel,
  seedPreset,
  seedPrinter,
  seedProject,
} from "./helpers.ts";

// exceljs is the server's dependency; the tests only borrow it to read a template.
const ExcelJS = createRequire(join(import.meta.dirname, "..", "apps", "server", "package.json"))(
  "exceljs",
) as typeof import("exceljs");

const dialog = (page: Page) => page.getByRole("dialog");

/** Makes `<tmp>/<name>/` with the given subfolders and files; returns the folder. */
const makeTree = (name: string, folders: string[], files: string[] = []) => {
  const root = join(mkdtempSync(join(tmpdir(), "3dms-pick-")), name);
  for (const f of folders) mkdirSync(join(root, f), { recursive: true });
  mkdirSync(root, { recursive: true });
  for (const f of files) writeFileSync(join(root, f), "x");
  return root;
};

test("every module page has a gear that opens its config page and links back", async ({ page }) => {
  // Filament has none: its settings were only catalog tables, now in Catalog (ADR-0020).
  for (const module of ["Quotes", "Prints", "Projects", "Alerts", "Printers"]) {
    await page.goto(`/${module.toLowerCase()}`);
    await page.getByRole("link", { name: `${module} settings` }).click();
    await expect(page).toHaveURL(new RegExp(`/${module.toLowerCase()}/settings$`));
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(new RegExp(`/${module.toLowerCase()}(\\?|$)`));
  }
});

test("the gear is reachable and activated from the keyboard", async ({ page }) => {
  await page.goto("/quotes");
  await page.getByRole("link", { name: "Quotes settings" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/quotes\/settings$/);
});

test("Catalog holds the tables; Printers settings keeps the default printer", async ({ page }) => {
  await page.goto("/printers");
  await expect(page.getByRole("heading", { name: "Brands", level: 2 })).toHaveCount(0);
  await page.goto("/catalog");
  await expect(page).toHaveURL(/\/catalog\/printers$/);
  for (const h of ["Brands", "Printer models", "Printer presets", "Process presets"])
    await expect(page.getByRole("heading", { name: h, level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Filament presets", level: 2 })).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Catalog sections" })
    .getByRole("link", { name: "Filament" })
    .click();
  for (const h of ["Filament brands", "Filament materials", "Filament presets"])
    await expect(page.getByRole("heading", { name: h, level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Printer presets", level: 2 })).toHaveCount(0);
  await page.goto("/printers/settings");
  await expect(page.getByLabel("Default printer")).toBeVisible();
  // The lifetimes are edited here, and Quotes settings links to them.
  await page.goto("/quotes/settings");
  await expect(page.getByLabel("Count accessories in costs")).toBeVisible();
  await expect(page.getByLabel("Printer lifetime (hours)")).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Printers settings" }).click();
  await page.getByLabel("Printer lifetime (hours)").fill("3000");
  await page.getByLabel("Accessory lifetime (hours)").fill("2000");
  await saveChanges(page);
  await page.reload();
  await expect(page.getByLabel("Printer lifetime (hours)")).toHaveValue("3000");
  await expect(page.getByLabel("Accessory lifetime (hours)")).toHaveValue("2000");
  await expect(page.getByRole("heading", { name: "Brands", level: 2 })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Catalog" })).toHaveAttribute(
    "href",
    "/catalog/printers",
  );
});

test("printer catalog tables show each row's slicer and source", async ({ page, app }) => {
  const model = await seedModel(app.api);
  insertPreset(app, "machine_presets", {
    name: "Acme X1 0.4 nozzle",
    printerModelId: model.id,
    nozzleDiameterMm: 0.4,
    sourcePreset: "bambu-studio:system/Acme X1 0.4 nozzle",
  });
  insertPreset(app, "process_presets", {
    name: "Mine",
    printerModelId: model.id,
    sourcePreset: null,
    archivedAt: "2026-01-01T00:00:00.000Z",
  });
  await page.goto("/catalog/printers");
  for (const table of ["Brands", "Printer models"]) {
    const t = page.getByRole("table", { name: table });
    await expect(t.getByRole("columnheader", { name: "Slicer" })).toBeVisible();
    // Brand and model: their presets' slicers; they were made by hand.
    await expect(t.getByRole("cell", { name: "Bambu Studio", exact: true })).toBeVisible();
    await expect(t.getByRole("cell", { name: "By hand" })).toBeVisible();
  }
  await page.goto("/presets/printer");
  const machines = page.getByRole("table", { name: "Printer presets" });
  await expect(machines.getByRole("columnheader", { name: "Source" })).toBeVisible();
  await expect(machines.getByRole("cell", { name: "Bambu Studio (system)" })).toBeVisible();
  await expect(machines.getByRole("cell", { name: "Unused" })).toBeVisible();
  // A hand-made preset from before 5.4 is archived as an older one.
  await page.goto("/presets/process?process-presets.archived=true");
  await expect(
    page.getByRole("table", { name: "Process presets" }).getByRole("row", { name: /Mine/ }),
  ).toContainText("By hand (older)");
});

test("path picker: project roots are filled by browsing, keyboard included", async ({
  page,
  app,
}) => {
  const root = makeTree("pick", ["alpha", "beta"]);
  await addRoots(app.api, root);
  // The Add folder page: Browse opens at the typed path.
  await page.goto("/projects/settings/folders/new");
  const path = page.getByRole("textbox", { name: "Folder path" });
  await path.fill(root);
  await page.getByRole("button", { name: /^Browse for/ }).click();
  await expect(dialog(page).getByRole("button", { name: "alpha" })).toBeVisible();
  // Focus moves into the list, so Enter on the first entry opens it.
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("navigation", { name: "Location" })).toContainText("alpha");
  await dialog(page).getByRole("button", { name: "Select this folder" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(path).toHaveValue(join(root, "alpha"));
  // Escape closes without choosing.
  await page.getByRole("button", { name: /^Browse for/ }).click();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(path).toHaveValue(join(root, "alpha"));
  await page.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(async () => await savedRoots(app.api))
    .toEqual(roots(root, join(root, "alpha")));
});

test("path picker: the slicer program and config folder come from the picker", async ({
  page,
  app,
}) => {
  const dir = makeTree("orca", ["presets"], ["old.exe", "new.exe"]);
  await app.api("POST", "/api/integrations", { adapterId: "orca-slicer" });
  const [orca] = await app.api<{ id: string }[]>("GET", "/api/integrations");
  await app.api("PATCH", `/api/integrations/${orca?.id}`, {
    slicerPath: join(dir, "old.exe"),
    slicerConfigDir: dir,
  });
  await gotoIntegrations(page);
  await page.getByText("Slicer", { exact: true }).click(); // closed by default

  await page.getByRole("button", { name: "Browse for Slicer program" }).click();
  await dialog(page).getByRole("button", { name: "new.exe" }).click();
  await expect(page.getByRole("textbox", { name: "Slicer program" })).toHaveValue(
    join(dir, "new.exe"),
  );

  await page.getByRole("button", { name: "Browse for Config folder" }).click();
  await dialog(page).getByRole("button", { name: "presets" }).click();
  await dialog(page).getByRole("button", { name: "Select this folder" }).click();
  await expect(page.getByRole("textbox", { name: "Config folder" })).toHaveValue(
    join(dir, "presets"),
  );
  // Both are stored with the page's Save (6.4.0 Step 18b).
  await saveChanges(page);
  const [saved] = await app.api<{ slicerPath: string; slicerConfigDir: string }[]>(
    "GET",
    "/api/integrations",
  );
  expect(saved).toMatchObject({
    slicerPath: join(dir, "new.exe"),
    slicerConfigDir: join(dir, "presets"),
  });
});

test("projects: add a project from a folder, link a description file, edit by hand unlinks", async ({
  page,
  app,
}) => {
  const parent = app.makeProjectDir("Bracket");
  const notes = "Hello **world**\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n![Pic](img/pic.png)\n";
  writeFileSync(join(parent, "Bracket", "notes.md"), notes);
  mkdirSync(join(parent, "Bracket", "img"));
  copyFileSync(
    join(import.meta.dirname, "../docs/images/dashboard.png"),
    join(parent, "Bracket", "img", "pic.png"),
  );
  // Rescan off: the minute tick would otherwise scan the root first and create the Bracket
  // project itself, so the POST below meets folder_in_use.
  await addRoots(app.api, {
    path: parent,
    rescan: {
      enabled: false,
      frequency: "1h",
      atMinute: null,
      atHour: null,
      atWeekday: null,
      atDay: null,
    },
  });

  await page.goto("/projects");
  await app.api("POST", "/api/projects", { name: "Bracket", folderPath: join(parent, "Bracket") });
  await page.reload();
  await expect(page.getByRole("link", { name: "Bracket" }).first()).toBeVisible();

  const list = await app.api<{ items: { id: string; description: string | null }[] }>(
    "GET",
    "/api/projects",
  );
  const project = list.items[0];
  expect(project?.description ?? "").toBe(""); // the scanner no longer fills it from the README

  await page.goto(`/projects/${project?.id}/edit`);
  await openSections(page, "Project info");
  await pick(page.getByLabel("Project info file"), "notes.md");
  // The file's text shows at once, in the editor and the preview.
  await expect(page.getByLabel("Editor", { exact: true })).toHaveValue(notes);
  await expect(
    page.getByRole("region", { name: "Preview" }).locator("strong", { hasText: "world" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto(`/projects/${project?.id}`);
  await expect(page.getByRole("heading", { name: "Project info" })).toBeVisible();
  await expect(page.getByText("Hello")).toBeVisible();
  // Tables and images next to the file (served from the project folder).
  await expect(page.getByRole("table")).toContainText("1");
  const pic = page.getByRole("img", { name: "Pic" });
  await expect(pic).toHaveAttribute("src", /\/file\?path=img%2Fpic\.png/);
  await expect.poll(() => pic.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator("strong", { hasText: "world" })).toBeVisible();

  await page.goto(`/projects/${project?.id}/edit`);
  await openSections(page, "Project info");
  await pick(page.getByLabel("Project info file"), "None");
  await page.getByLabel("Editor", { exact: true }).fill("By hand");
  await page.getByRole("button", { name: "Save" }).click();
  const after = await app.api<{ description: string; descriptionFile: string | null }>(
    "GET",
    `/api/projects/${project?.id}`,
  );
  expect(after).toMatchObject({ description: "By hand", descriptionFile: null });
});

test("projects: the description editor writes the .md file and the preview file choice sticks", async ({
  page,
  app,
}) => {
  const parent = app.makeProjectDir("Gadget");
  const dir = join(parent, "Gadget");
  mkdirSync(join(dir, "sub"));
  writeFileSync(join(dir, "sub", "extra.stl"), "solid");
  rmSync(join(dir, "README.md")); // so "New file…" suggests README.md
  await addRoots(app.api, parent);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(async () => (await app.api<{ items: unknown[] }>("GET", "/api/projects")).items.length)
    .toBe(1);
  const { items } = await app.api<{ items: { id: string }[] }>("GET", "/api/projects");
  const id = items[0]?.id;

  await page.goto(`/projects/${id}/edit`);
  await openSections(page, "Project info", "Preview and gallery");
  const editor = page.getByLabel("Editor", { exact: true });
  await editor.fill("# Gadget");
  await pick(page.getByLabel("Project info file"), "New file…");
  const create = dialog(page);
  await expect(create.getByLabel("File name")).toHaveValue("README.md");
  await create.getByLabel("File name").fill("notes");
  await pick(create.getByLabel("Folder"), "sub");
  await create.getByRole("button", { name: "Create file" }).click();
  // Made with the text so far, and picked.
  await expect(page.getByRole("combobox", { name: "Project info file" })).toHaveValue(
    "sub/notes.md",
  );
  expect(readFileSync(join(dir, "sub", "notes.md"), "utf8")).toBe("# Gadget");

  await editor.fill("# Gadget\n\nMade **fast**");
  await expect(page.locator("strong", { hasText: "fast" })).toBeVisible(); // live preview
  await pick(page.getByLabel("Preview file"), "sub/extra.stl");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL(new RegExp(`/projects/${id}$`));
  await page.goto(`/projects/${id}/edit`);
  await openSections(page, "Preview and gallery");
  await expect(page.getByLabel("Preview file")).toHaveValue("sub/extra.stl"); // survives a reload

  expect(readFileSync(join(dir, "sub", "notes.md"), "utf8")).toBe("# Gadget\n\nMade **fast**");
  await app.api("POST", "/api/projects/scan");
  const after = await app.api<{ description: string; filePath: string }>(
    "GET",
    `/api/projects/${id}`,
  );
  expect(after.description).toBe("# Gadget\n\nMade **fast**");
  expect(after.filePath).toBe("sub/extra.stl");
});

test("spools: automatic numbers, taken numbers are refused, color name shows in the name", async ({
  page,
  app,
}) => {
  const preset = await seedPreset(app);
  const make = (extra: object = {}) =>
    app.api<{ id: string; number: number }>("POST", "/api/filament/spools", {
      ...filamentOf(preset),
      colorHex: "#cc0000",
      initialGrams: 500,
      ...extra,
    });
  const first = await make();
  const second = await make({ colorName: "Scarlet Red" });
  expect([first.number, second.number]).toEqual([1, 2]);

  await page.goto(`/filament/spools/${second.id}/edit`);
  await page.getByLabel("Number").fill("1");
  await page.getByRole("button", { name: "Save spool" }).click();
  await expect(page.getByText("Another spool already has this number.")).toBeVisible();
  await page.getByLabel("Number").fill("7");
  await page.getByRole("button", { name: "Save spool" }).click();
  await expect(page).toHaveURL(new RegExp(`/filament/spools/${second.id}$`));
  await expect(page.getByText(/0*7-.*Scarlet Red/).first()).toBeVisible();

  // The import template's spool list uses the same display name.
  const res = await fetch(`${app.url}/api/import/prints/template`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      labels: {},
      sheets: { data: "Data", lists: "Lists", instructions: "Instructions" },
      instructions: [["x"]],
    }),
  });
  expect(res.ok, await res.clone().text()).toBe(true);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load((await res.arrayBuffer()) as never);
  const cells: string[] = [];
  for (const sheet of book.worksheets)
    sheet.eachRow((row) => row.eachCell((c) => cells.push(String(c.value))));
  expect(cells.some((c) => /^0*7-.*Scarlet Red$/.test(c))).toBe(true);
});

test("estimated duration: button fills it, list shows ~, a real value clears it", async ({
  page,
  app,
}) => {
  await seedPrinter(app.api);
  const preset = await seedPreset(app);
  const spool = await app.api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#00aa00",
    initialGrams: 1000,
  });
  await seedProject(app.api);
  await page.goto("/prints/new");
  await page.getByLabel("Name", { exact: true }).fill("Estimated");
  await pick(page.getByLabel("Project"), 1);
  await expect(page.getByRole("button", { name: "Estimate from filament" })).toBeDisabled();
  await page.getByRole("button", { name: "Add spool" }).click();
  await pick(page.getByLabel("Spool", { exact: true }), 1);
  await page.getByLabel("Grams").fill("60");
  await page.getByRole("button", { name: "Estimate from filament" }).click();
  await expect(page.getByLabel("Hours")).not.toHaveValue("");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page).toHaveURL(/\/prints$/);
  expect(spool.id).toBeTruthy();

  // The prints list has no Duration column (6.7.0 Step 36): the print's own page keeps the estimate.
  await page.getByRole("link", { name: "Estimated" }).click();
  await expect(page.getByText(/^~\d/)).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Hours").fill("2");
  await page.getByLabel("Minutes").fill("0");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page.getByText(/^~\d/)).toHaveCount(0);
  await expect(page.getByText("2h", { exact: false }).first()).toBeVisible();
});

test("filament_review alert: raised by an automatic run, opens the queue, resolves when it is empty", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  // No spool matches the mock prints' orange PLA: the run records them and their slots wait.
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });

  await page.goto("/alerts");
  const text = "3 prints have filament waiting for a spool";
  const row = page.getByRole("listitem").filter({ hasText: text });
  await expect(row).toHaveCount(1);
  // One alert for the whole queue, and no print is left for a review.
  await expect(page.getByRole("listitem").filter({ hasText: "for your review" })).toHaveCount(0);
  await row.getByRole("link").click();
  await page.getByRole("link", { name: text }).click();
  await expect(page).toHaveURL(/\/prints\/review/);

  const queue = await app.api<{ items: { usageId: string }[] }>(
    "GET",
    "/api/prints/filament-review",
  );
  await app.api("POST", "/api/prints/filament-review/dismiss", {
    usageIds: queue.items.map((i) => i.usageId),
  });
  await expect
    .poll(async () => {
      const list = await app.api<{ items?: { kind: string }[] } | { kind: string }[]>(
        "GET",
        "/api/alerts",
      );
      const items = Array.isArray(list) ? list : (list.items ?? []);
      return items.filter((a) => a.kind === "filament_review").length;
    })
    .toBe(0);
});

test.describe("v1.2 pages fit every viewport", () => {
  for (const width of [375, 768, 1440]) {
    test(`no horizontal scroll and a reachable gear at ${width}px`, async ({ page, app }) => {
      await seedPrinter(app.api);
      await seedPreset(app);
      await app.api("POST", "/api/integrations", { adapterId: "orca-slicer" });
      await page.setViewportSize({ width, height: 900 });
      const bad: string[] = [];
      for (const route of [
        "/quotes/settings",
        "/prints/settings",
        "/projects/settings",
        "/alerts/settings",
        "/printers/settings",
        "/catalog/printers",
        "/catalog/filament",
        "/projects",
        "/prints/new",
        "/filament/spools/new",
        "/integrations",
        "/alerts",
      ]) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        if (await hasHorizontalScroll(page)) bad.push(route);
      }
      expect(bad).toEqual([]);

      // The picker modal fits too.
      await page.goto("/projects/settings/folders/new");
      await page
        .getByRole("button", { name: /^Browse for/ })
        .first()
        .click();
      const box = await dialog(page).boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    });
  }
});

test("filament catalog tables show each row's slicer and source", async ({ page, app }) => {
  await seedPreset(app); // Acme / PLA, from Bambu Studio
  await app.api("POST", "/api/filament-brands", { name: "Handmade" });
  await app.api("POST", "/api/filament-materials", { name: "PETG" });
  await page.goto("/presets/filament");
  // Presets come from a slicer only: nothing adds one.
  await expect(page.getByRole("main").getByRole("link", { name: /^Add preset/ })).toHaveCount(0);
  await expect(
    page.getByRole("table", { name: "Filament presets" }).getByRole("row", { name: /Basic/ }),
  ).toContainText("Bambu Studio (system)");
  await page.goto("/catalog/filament");
  // Brand and material of the imported preset show its slicer; the hand-made ones none.
  for (const [table, name] of [
    ["Filament brands", /Acme/],
    ["Filament materials", /PLA/],
  ] as const)
    await expect(page.getByRole("table", { name: table }).getByRole("row", { name })).toContainText(
      "Bambu Studio",
    );
  for (const [table, name] of [
    ["Filament brands", /Handmade/],
    ["Filament materials", /PETG/],
  ] as const) {
    const row = page.getByRole("table", { name: table }).getByRole("row", { name });
    await expect(row).not.toContainText("Bambu Studio");
    await expect(row).toContainText("By hand");
  }
});
