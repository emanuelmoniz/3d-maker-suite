import { appendFileSync, copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./fixtures.ts";
import {
  addFile,
  addRoots,
  expandPlates,
  filamentOf,
  hasHorizontalScroll,
  insertPreset,
  openSections,
  pick,
  seedFilament,
  seedModel,
  seedPreset,
  seedSpool,
} from "./helpers.ts";

type Plate = { index: number; name: string | null };

test("project slicing setup: defaults from the default printer, saves, reloads, marks a changed file", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  const file = join(root, "Benchy", "benchy.3mf");
  copyFileSync(join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"), file);
  await addRoots(app.api, root);
  const project = await app.api<{ id: string; meta: { models: { plates: Plate[] }[] } }>(
    "POST",
    "/api/projects",
    { name: "Benchy", folderPath: join(root, "Benchy") },
  );
  const first = project.meta.models[0]?.plates[0] as Plate;
  const plateName = first.name ?? `Plate ${first.index}`;

  const model = await seedModel(app.api);
  const standard = insertPreset(app, "process_presets", {
    name: "0.20mm Standard",
    printerModelId: model.id,
  });
  insertPreset(app, "process_presets", { name: "0.12mm Fine", printerModelId: model.id });
  const printer = await app.api<{ id: string }>("POST", "/api/printers", {
    name: "Main",
    modelId: model.id,
    state: "working",
    processPresetId: standard.id,
  });
  await app.api("PATCH", "/api/preferences", { defaultPrinterId: printer.id });
  await seedPreset(app);

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  await addFile(section, "benchy.3mf");
  await expandPlates(section);
  const processPreset = section.getByRole("combobox", { name: `Process preset for ${plateName}` });
  // "Acme X1" isn't the A1 the file was made for: its default preset, and only its presets.
  await expect(section.getByRole("combobox", { name: `Printer for ${plateName}` })).toHaveValue(
    /Main/,
  );
  await expect(processPreset).toHaveValue("Default (0.20mm Standard)");

  await pick(processPreset, "0.12mm Fine");
  const slot1 = section.getByRole("combobox", { name: `Preset for ${plateName}, slot 1` });
  await pick(slot1, "Basic");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup");
  await expandPlates(section);
  await expect(processPreset).toHaveValue("0.12mm Fine");
  await expect(slot1).toHaveValue("Basic");
  await expect(section.getByText("The file changed since this setup was saved")).toHaveCount(0);

  appendFileSync(file, "changed");
  await page.reload();
  await openSections(page, "Print setup");
  // An outdated plate's file and card start open, with a mark on the file.
  await expect(
    section.getByText("The file changed since this setup was saved").first(),
  ).toBeVisible();
  await expect(section.getByText("A plate is outdated or missing")).toHaveCount(1);
  await expect(processPreset).toBeVisible();

  // Deep link: the project page opens the edit page at Print setup, already open; the rest is closed.
  await page.goto(`/projects/${project.id}`);
  await page.getByRole("link", { name: "Print setup" }).click();
  await expect(section.getByRole("checkbox", { name: /benchy\.3mf/ })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name" })).toBeHidden();
});

test("slicing a project with the mock slicer: results, estimate, list filter, re-slice", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  const file = join(root, "Benchy", "benchy.3mf");
  copyFileSync(join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"), file);
  // Auto slicing off: this test slices by hand (auto-slice.e2e.ts covers the other way).
  await addRoots(app.api, { path: root, autoSlice: false });
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Benchy",
    folderPath: join(root, "Benchy"),
  });
  // The mock slicer never runs its program, but slicing needs one that exists.
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${mock.id}`, {
    slicerPath: process.execPath,
    policies: [{ type: "printers", mode: "manual" }], // auto: a scheduler tick adds its printer mid-test
  });
  await seedSpool(app.api);

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  await addFile(section, "benchy.3mf");
  await expandPlates(section);
  // No printer: the file's own process preset, named after the 3MF's preset.
  await expect(section.getByRole("combobox", { name: /^Process preset for/ })).toHaveValue(
    "As saved in the file (0.20mm Standard @BBL A1)",
  );
  // Slot 1 from the spool (the first entry after "No spool").
  await pick(section.getByRole("combobox", { name: /^Spool for .*, slot 1$/ }), 1);
  const slice = section.getByRole("button", { name: "Slice" });
  await expect(slice).toBeEnabled(); // an unsaved setup: Slice saves it first
  await slice.click();
  // Plate 1 of the fixture: 1 h, 10 g per slot (see `fakeSlice`).
  await expect(section.getByText(/^1h · \d+ g$/).first()).toBeVisible();
  await expect(section.getByText("Every plate is sliced and up to date.")).toBeVisible();
  await expect(slice).toBeDisabled();

  // The project page shows the results: on the plate cards and in the estimate.
  await page.goto(`/projects/${project.id}`);
  const plates = page.getByRole("region", { name: "Plates" });
  await plates.getByRole("heading", { name: "Plates" }).click();
  await expect(plates.getByText(/^1h · \d+ g$/).first()).toBeVisible();
  await expect(plates.getByText("Not sliced")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Production cost of one print" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Material usage" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Aggregated cost" })).toBeVisible();
  await expect(
    page.getByRole("term").filter({ hasText: /^001-Acme PLA Basic #ff0000$/ }),
  ).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: /^Total PLA$/ })).toBeVisible();
  await expect(page.getByText(/^Left out on some plates/)).toHaveCount(0);

  // A plate that leaves energy out (Step 23d): the slice stays, and the estimate says so.
  const setup = await app.api<{ plates: Record<string, unknown>[] }>(
    "GET",
    `/api/projects/${project.id}/slicing`,
  );
  await app.api("PUT", `/api/projects/${project.id}/slicing`, {
    plates: setup.plates.map(({ state, result, error, needsSlicing, job, ...p }) => ({
      ...p,
      cost: { energy: false },
    })),
  });
  await page.reload();
  await expect(page.getByText("Left out on some plates: energy.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Aggregated cost" })).toBeVisible();

  await page.goto("/projects?slicing=done");
  await expect(page.getByRole("link", { name: /Benchy/ }).first()).toBeVisible();
  await page.goto("/projects?slicing=needed");
  await expect(page.getByText("No projects match these filters.")).toBeVisible();

  // The file changes on disk: that plate needs slicing again.
  appendFileSync(file, "changed");
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup");
  await expect(slice).toBeEnabled();
  await slice.click();
  await expect(section.getByText("Every plate is sliced and up to date.")).toBeVisible();
});

test("a plate and a file count several times in the production cost", async ({ page, app }) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  // One plate, sliced to 1 h (fakeSlice).
  copyFileSync(
    join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"),
    join(root, "Benchy", "benchy.3mf"),
  );
  // Auto slicing off: this test slices by hand.
  await addRoots(app.api, { path: root, autoSlice: false });
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Benchy",
    folderPath: join(root, "Benchy"),
  });
  // The mock slicer never runs its program, but slicing needs one that exists.
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${mock.id}`, {
    slicerPath: process.execPath,
    policies: [{ type: "printers", mode: "manual" }], // auto: a scheduler tick adds its printer mid-test
  });
  await seedSpool(app.api);

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  await addFile(section, "benchy.3mf");
  await expandPlates(section);
  const slice = section.getByRole("button", { name: "Slice" });
  await expect(slice).toBeEnabled();
  await slice.click();
  await expect(section.getByText("Every plate is sliced and up to date.")).toBeVisible();

  // One print of the file: its one plate slices to 1 h.
  await page.goto(`/projects/${project.id}`);
  await expect(page.getByText("Print time: 1h").first()).toBeVisible();

  // The plate printed 3 times, the whole file 2 times: 2 × 3 × 1 h = 6 h.
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup");
  await expandPlates(section);
  await section.getByLabel("Number of prints of Plate 1").fill("3");
  await section.getByLabel("Number of prints of benchy.3mf").fill("2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));
  await expect(page.getByText("Print time: 6h").first()).toBeVisible();
  // Changing a number needs no new slice.
  await page.goto("/projects?slicing=needed");
  await expect(page.getByText("No projects match these filters.")).toBeVisible();

  // The edit page opens with the numbers.
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup");
  await expandPlates(section);
  await expect(section.getByLabel("Number of prints of benchy.3mf")).toHaveValue("2");
  await expect(section.getByLabel("Number of prints of Plate 1")).toHaveValue("3");

  // An emptied field goes back to 1 on blur.
  const plate = section.getByLabel("Number of prints of Plate 1");
  await plate.fill("");
  await plate.blur();
  await expect(plate).toHaveValue("1");

  // On a phone the field and the trash icon stay inside the screen.
  await page.setViewportSize({ width: 375, height: 900 });
  await expect(section.getByLabel("Number of prints of benchy.3mf")).toBeVisible();
  await expect(section.getByRole("button", { name: "Remove benchy.3mf" })).toBeVisible();
  await expect(section.getByText("Plate 1", { exact: true })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("plate pickers list the slicer's presets, slots default to the file's, misfits warn", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  copyFileSync(
    join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"),
    join(root, "Benchy", "benchy.3mf"),
  );
  await addRoots(app.api, { path: root, autoSlice: false });
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Benchy",
    folderPath: join(root, "Benchy"),
  });
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${mock.id}`, {
    slicerPath: process.execPath,
    policies: [{ type: "printers", mode: "manual" }], // auto: a scheduler tick adds its printer mid-test
  });
  const model = await seedModel(app.api);
  // The mock slicer's preset, another slicer's, and an older hand-made one (no slicer's).
  for (const [name, sourcePreset] of [
    ["Fine", "mock:system/Fine"],
    ["Orca Fine", "orca-slicer:system/Fine"],
    ["Mine", null],
  ])
    insertPreset(app, "process_presets", { name, printerModelId: model.id, sourcePreset });
  const mine = await app.api<{ items: { id: string; name: string }[] }>(
    "GET",
    "/api/process-presets?name=Mine",
  );
  // Not the file's printer (an A1): it slices with its default preset, the hand-made one.
  await app.api("PATCH", "/api/preferences", {
    defaultPrinterId: (
      await app.api<{ id: string }>("POST", "/api/printers", {
        name: "Main",
        modelId: model.id,
        state: "working",
        processPresetId: mine.items[0]?.id,
      })
    ).id,
  });

  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  await addFile(section, "benchy.3mf");
  await expandPlates(section);
  await expect(section.getByRole("combobox", { name: /^Preset for .*, slot 1$/ })).toHaveValue(
    /^As saved in the file \(.+\)$/,
  );
  const warning = section.getByText(/has no preset for “Mine”, so this plate won't slice/).first();
  await expect(warning).toBeVisible();

  const processPreset = section.getByRole("combobox", { name: /^Process preset for/ }).first();
  await processPreset.click();
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.getByText("Fine", { exact: true })).toBeVisible();
  await expect(options.getByText("Orca Fine", { exact: true })).toHaveCount(0);
  await expect(options.getByText("Mine", { exact: true })).toHaveCount(0);
  await options.getByText("Fine", { exact: true }).click();
  await expect(warning).toHaveCount(0);
});

for (const width of [412, 1280])
  test(`a slot's spool suggests its preset and never changes it (${width}px)`, async ({
    page,
    app,
  }) => {
    const root = join(app.dataDir, "models");
    mkdirSync(join(root, "Benchy"), { recursive: true });
    copyFileSync(
      join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"),
      join(root, "Benchy", "benchy.3mf"),
    );
    await addRoots(app.api, { path: root, autoSlice: false });
    const project = await app.api<{ id: string }>("POST", "/api/projects", {
      name: "Benchy",
      folderPath: join(root, "Benchy"),
    });
    const brand = await app.api<{ id: string }>("POST", "/api/filament-brands", {
      name: "Bambu Lab",
    });
    const materials: Record<string, string> = {};
    for (const name of ["PLA", "PETG"])
      materials[name] = (
        await app.api<{ id: string }>("POST", "/api/filament-materials", { name })
      ).id;
    for (const [material, name] of [
      ["PLA", "Bambu PLA Matte"],
      ["PETG", "Bambu PETG Basic"],
    ] as const) {
      insertPreset(app, "filament_presets", {
        brandId: brand.id,
        materialId: materials[material],
        densityGcm3: 1.24,
        name,
      });
      await app.api("POST", "/api/filament/spools", {
        brandId: brand.id,
        materialId: materials[material],
        name: name.replace("Bambu ", ""),
        colorHex: "#ff0000",
        initialGrams: 1000,
      });
    }

    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Print setup", "Add files");
    const section = page.getByRole("region", { name: "Print setup" });
    await addFile(section, "benchy.3mf");
    await expandPlates(section);
    // Slot 2 of the file is "Bambu PLA Matte @BBL A1", a PLA.
    const preset = section.getByRole("combobox", { name: /^Preset for .*, slot 2$/ });
    const spool = section.getByRole("combobox", { name: /^Spool for .*, slot 2$/ });
    const fromFile = "As saved in the file (Bambu PLA Matte @BBL A1)";
    await expect(preset).toHaveValue(fromFile);

    // A PETG spool on a PLA slot: a warning with the PETG preset; Keep leaves the PLA one.
    const pickSpool = async (combo: typeof spool, name: RegExp) => {
      await combo.click();
      await page.getByRole("listbox").getByRole("option").filter({ hasText: name }).click();
    };
    await pickSpool(spool, /PETG Basic/);
    const warning = section.getByText(
      "This spool is PETG, the preset PLA. Best match: Bambu PETG Basic.",
    );
    await expect(warning).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
    await section.getByRole("button", { name: "Keep" }).click();
    await expect(warning).toHaveCount(0);
    await expect(preset).toHaveValue(fromFile);
    // Keep is saved with the setup.
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Print setup");
    await expandPlates(section);
    await expect(spool).toHaveValue(/PETG Basic/);
    await expect(preset).toHaveValue(fromFile);
    await expect(warning).toHaveCount(0);

    // A spool of the slot's brand and material: nothing to say, nothing changes.
    await pickSpool(spool, /PLA Matte/);
    await expect(section.getByRole("button", { name: "Use" })).toHaveCount(0);
    await expect(preset).toHaveValue(fromFile);

    // Kept stays kept; on another slot, Use puts the spool's preset on it.
    await pickSpool(spool, /PETG Basic/);
    await expect(warning).toHaveCount(0);
    await pickSpool(
      section.getByRole("combobox", { name: /^Spool for .*, slot 1$/ }),
      /PETG Basic/,
    );
    await expect(warning).toBeVisible();
    await section.getByRole("button", { name: "Use" }).click();
    await expect(section.getByRole("combobox", { name: /^Preset for .*, slot 1$/ })).toHaveValue(
      "Bambu PETG Basic",
    );
    await expect(warning).toHaveCount(0);
  });

for (const width of [412, 1280])
  test(`defaults for all plates, then one plate on its own (${width}px)`, async ({ page, app }) => {
    const root = join(app.dataDir, "models");
    mkdirSync(join(root, "Two"), { recursive: true });
    for (const f of ["multi_color", "single_color"])
      copyFileSync(
        join(import.meta.dirname, `../packages/3mf/fixtures/${f}.3mf`),
        join(root, "Two", `${f}.3mf`),
      );
    await addRoots(app.api, { path: root, autoSlice: false });
    const project = await app.api<{ id: string }>("POST", "/api/projects", {
      name: "Two",
      folderPath: join(root, "Two"),
    });
    const model = await seedModel(app.api);
    const standard = insertPreset(app, "process_presets", {
      name: "0.20mm Standard",
      printerModelId: model.id,
    });
    insertPreset(app, "process_presets", { name: "0.12mm Fine", printerModelId: model.id });
    const ids: string[] = [];
    for (const name of ["Main", "Second"])
      ids.push(
        (
          await app.api<{ id: string }>("POST", "/api/printers", {
            name,
            modelId: model.id,
            state: "working",
            purchasePrice: 60000,
            lifetimeHours: name === "Main" ? 3000 : 2000,
            ...(name === "Main" && { processPresetId: standard.id }),
          })
        ).id,
      );
    // An AMS on the second printer, with its own lifetime.
    const ams = await app.api<{ id: string }>("POST", "/api/accessories", {
      type: "AMS",
      name: "AMS",
      purchasePrice: 30000,
      lifetimeHours: 500,
    });
    await app.api("POST", `/api/accessories/${ams.id}/installs`, {
      printerId: ids[1],
      installedAt: "2026-01-01T00:00:00.000Z",
    });
    await seedSpool(app.api);

    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Print setup", "Add files");
    const section = page.getByRole("region", { name: "Print setup" });
    await addFile(section, "multi_color.3mf");
    await addFile(section, "single_color.3mf");
    await openSections(page, "Defaults", "Configurations", "Production cost");
    await expandPlates(section);
    const printers = section.getByRole("combobox", { name: /^Printer for/ });
    const presets = section.getByRole("combobox", { name: /^Process preset for/ });
    const spool = section.getByRole("combobox", { name: /^Spool for .*, slot 1$/ }).first();
    await pick(spool, 1);
    const picked = await spool.inputValue();

    // Second printer and Fine on both plates in one go.
    const defaults = section.getByRole("region", { name: "Defaults for all plates" });
    const pickPrinter = async (combo: typeof spool, name: RegExp) => {
      await combo.click();
      await page.getByRole("listbox").getByRole("option").filter({ hasText: name }).click();
    };
    await pickPrinter(defaults.getByRole("combobox", { name: "Printer" }), /Second/);
    await pick(defaults.getByRole("combobox", { name: "Process preset" }), "0.12mm Fine");
    await defaults.getByRole("button", { name: "Apply to 2 plates" }).click();
    for (const i of [0, 1]) {
      await expect(printers.nth(i)).toHaveValue(/Second/);
      await expect(presets.nth(i)).toHaveValue("0.12mm Fine");
    }
    expect(await hasHorizontalScroll(page)).toBe(false);

    // One plate on its own: a new printer resets its presets, keeps its spool.
    await pickPrinter(printers.first(), /Main/);
    await expect(presets.first()).toHaveValue("Default (0.20mm Standard)");
    await expect(presets.nth(1)).toHaveValue("0.12mm Fine");
    await expect(spool).toHaveValue(picked);

    // Production cost (Step 23d): the defaults start from their printer (Second and its AMS).
    const defaultsCost = defaults.getByRole("region", { name: "Production cost" });
    const hours = (where: typeof defaults, name: string) =>
      where.getByRole("spinbutton", { name: `${name}: lifetime in hours` });
    const energy = (where: typeof defaults) => where.getByRole("switch", { name: "Energy" });
    await expect(hours(defaultsCost, "Second")).toHaveValue("2000");
    await expect(hours(defaultsCost, "AMS")).toHaveValue("500");
    await expect(energy(defaultsCost)).toBeChecked();
    // Other hours and no energy, for every plate.
    await hours(defaultsCost, "Second").fill("4000");
    await energy(defaultsCost).click({ force: true });
    await defaults.getByRole("button", { name: "Apply to 2 plates" }).click();
    const plateCost = section.getByRole("region", { name: /^Production cost of / });
    await expect(plateCost).toHaveCount(2);
    for (const i of [0, 1]) {
      await expect(energy(plateCost.nth(i))).not.toBeChecked();
      await expect(hours(plateCost.nth(i), "Second")).toHaveValue("4000");
      await expect(hours(plateCost.nth(i), "AMS")).toHaveValue("500");
    }
    // One plate on Main: the hours edited stay, the AMS isn't there; the other plate is untouched.
    await pickPrinter(printers.first(), /Main/);
    await expect(hours(plateCost.first(), "Main")).toHaveValue("4000");
    await expect(plateCost.first().getByText("No accessories on this printer.")).toBeVisible();
    await hours(plateCost.nth(1), "AMS").fill("800");
    await plateCost.nth(1).getByRole("switch", { name: "Maintenance cost" }).click({ force: true });
    expect(await hasHorizontalScroll(page)).toBe(false);

    // Saved with the setup.
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Print setup");
    await expandPlates(section);
    await expect(hours(plateCost.first(), "Main")).toHaveValue("4000");
    await expect(hours(plateCost.nth(1), "AMS")).toHaveValue("800");
    await expect(energy(plateCost.nth(1))).not.toBeChecked();
    await expect(plateCost.nth(1).getByRole("switch", { name: "Maintenance cost" })).toBeChecked();
  });

test("defaults for all plates set the spools: matched by color, one spool, cleared", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Benchy"), { recursive: true });
  copyFileSync(
    join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"),
    join(root, "Benchy", "benchy.3mf"),
  );
  await addRoots(app.api, { path: root, autoSlice: false });
  const project = await app.api<{
    id: string;
    meta: { models: { plates: { filaments: { color: string }[] }[] }[] };
  }>("POST", "/api/projects", { name: "Benchy", folderPath: join(root, "Benchy") });
  // A spool of each color the file uses, and one of a color it doesn't.
  const colors = project.meta.models[0]?.plates.flatMap((p) =>
    p.filaments.map((f) => f.color.slice(0, 7).toLowerCase()),
  );
  const filament = filamentOf({ ...(await seedFilament(app.api)) });
  for (const colorHex of new Set(["#7f007f", ...(colors ?? [])]))
    await app.api("POST", "/api/filament/spools", { ...filament, colorHex, initialGrams: 1000 });

  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  await addFile(section, "benchy.3mf");
  await openSections(page, "Defaults", "Configurations");
  await expandPlates(section);
  const spools = section.getByRole("combobox", { name: /^Spool for .*, slot \d+$/ });
  const slots = section.locator("[data-slot-colors]");
  const total = await spools.count();
  expect(total).toBeGreaterThan(1);

  const defaults = section.getByRole("region", { name: "Defaults for all plates" });
  const choice = defaults.getByRole("combobox", { name: "Spool selection" });
  const apply = defaults.getByRole("button", { name: /^Apply to/ });
  const status = defaults.getByRole("status");
  await expect(choice).toHaveValue("Keep as they are");

  // Reset values defaults puts the section back, and applies nothing.
  await pick(choice, "Approximate color and material");
  await defaults.getByRole("button", { name: "Reset values defaults" }).click();
  await expect(choice).toHaveValue("Keep as they are");

  // Each slot gets the spool of its color: the two swatches match, and the line says all changed.
  await pick(choice, "Approximate color and material");
  await apply.click();
  for (let i = 0; i < total; i++) {
    const swatches = slots.nth(i).locator("span");
    await expect(swatches).toHaveCount(2);
    const file = await swatches.first().evaluate((e) => getComputedStyle(e).backgroundColor);
    await expect(swatches.nth(1)).toHaveCSS("background-color", file);
  }
  await expect(status).toHaveText(/All \d+ plates? and \d+ spool slots? were changed\./);

  // Keep leaves them, and the line says nothing changed.
  const matched = await spools.first().inputValue();
  await pick(choice, "Keep as they are");
  await apply.click();
  await expect(spools.first()).toHaveValue(matched);
  await expect(status).toHaveText("No plates were changed.");

  await pick(choice, "Specific spool");
  await defaults.getByRole("combobox", { name: "Spool for all plates" }).click();
  await page.getByRole("listbox").getByRole("option").filter({ hasText: "#7f007f" }).click();
  expect(await hasHorizontalScroll(page)).toBe(false);
  await apply.click();
  for (let i = 0; i < total; i++) await expect(spools.nth(i)).toHaveValue(/#7f007f/);
  await expect(status).toHaveText(/All \d+ plates? and \d+ spool slots? were changed\./);

  await pick(choice, "Clear spools");
  await apply.click();
  for (let i = 0; i < total; i++) await expect(spools.nth(i)).toHaveValue("No spool");
  await expect(status).toHaveText(/All \d+ plates? and \d+ spool slots? were changed\./);
});

test("files and plates fold; only a checkbox picks, and a picked spool shows its color", async ({
  page,
  app,
}) => {
  const root = join(app.dataDir, "models");
  mkdirSync(join(root, "Two"), { recursive: true });
  // Two plates.
  copyFileSync(
    join(import.meta.dirname, "../packages/3mf/fixtures/empty_plate.3mf"),
    join(root, "Two", "two.3mf"),
  );
  await addRoots(app.api, { path: root, autoSlice: false });
  const project = await app.api<{ id: string }>("POST", "/api/projects", {
    name: "Two",
    folderPath: join(root, "Two"),
  });
  await seedSpool(app.api);
  const model = await seedModel(app.api);
  await app.api("POST", "/api/printers", { name: "Main", modelId: model.id, state: "working" });

  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Print setup", "Add files");
  const section = page.getByRole("region", { name: "Print setup" });
  const file = section.getByRole("checkbox", { name: "Use all plates of two.3mf" });
  const plates = section.getByRole("checkbox", { name: /^Use (?!all)/ });
  const fileHeader = section.getByRole("button", { name: /^two\.3mf/ });
  // No file card before adding: the picker lists the file.
  await expect(fileHeader).toHaveCount(0);
  await addFile(section, "two.3mf");
  // No Files section: the file card stands under Defaults and its header is visible at once.
  await expect(section.getByRole("button", { name: "Files", exact: true })).toHaveCount(0);
  await expect(fileHeader).toBeVisible();
  // The card appears closed, with every plate ticked.
  await expect(fileHeader).toHaveAttribute("aria-expanded", "false");
  await expect(fileHeader).toContainText("2 of 2 plates");
  await expect(file).toBeChecked();
  // A click on its name or count folds and unfolds it, and picks nothing.
  await fileHeader.getByText("two.3mf").click();
  await expect(fileHeader).toHaveAttribute("aria-expanded", "true");
  await expect(plates).toHaveCount(2);
  await expect(file).toBeChecked();

  // A plate's name and info fold it and keep it ticked.
  const first = section
    .locator("li")
    .filter({ has: page.getByRole("checkbox") })
    .first();
  const header = first.locator("button[aria-expanded]").first();
  // The name and the info (its printer).
  const targets = [header.getByText("Plate 1", { exact: true }), header.getByText(/Main/)];
  for (const target of targets) {
    const was = await header.getAttribute("aria-expanded");
    await target.click();
    await expect(header).not.toHaveAttribute("aria-expanded", was ?? "");
    await expect(plates.first()).toBeChecked();
  }
  // The picture stands outside the button now: a click on it folds nothing and picks nothing.
  const picture = first.locator("img, span.size-16").first();
  const before = await header.getAttribute("aria-expanded");
  await picture.click();
  await expect(header).toHaveAttribute("aria-expanded", before ?? "");
  await expect(plates.first()).toBeChecked();

  // From some: a click ticks them all again.
  await plates.first().uncheck();
  await expect(file).toBeChecked({ indeterminate: true });
  await file.click();
  await expect(plates.first()).toBeChecked();
  await expect(plates.nth(1)).toBeChecked();
  // From all: none. The card stays, with no plate ticked, and a click ticks them all again.
  await file.click();
  await expect(file).not.toBeChecked();
  await expect(fileHeader).toContainText("0 of 2 plates");
  await file.click();
  await expect(file).toBeChecked();
  // Its remove button takes the file off; the picker adds it back.
  await section.getByRole("button", { name: "Remove two.3mf" }).click();
  await expect(fileHeader).toHaveCount(0);
  await addFile(section, "two.3mf");
  await expect(file).toBeChecked();

  await section.getByRole("button", { name: "Expand all" }).click();
  const slot = section.locator("[data-slot-colors]").first();
  await expect(slot.locator("span")).toHaveCount(1);
  await pick(section.getByRole("combobox", { name: /^Spool for .*, slot \d+$/ }).first(), 1);
  // File color, then the picked spool's (red).
  await expect(slot.locator("span")).toHaveCount(2);
  await expect(slot.locator("span").nth(1)).toHaveCSS("background-color", "rgb(255, 0, 0)");
  expect(await hasHorizontalScroll(page)).toBe(false);
  await section.getByRole("button", { name: "Collapse all" }).click();
  await expect(fileHeader).toHaveAttribute("aria-expanded", "false");
});
