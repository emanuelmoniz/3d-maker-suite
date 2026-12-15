import { testTimeout } from "../test-timeout.ts";
import { expect, test } from "./fixtures.ts";
import { filamentOf, insertPreset, pick, seedFilament, seedSpool } from "./helpers.ts";

// Plan 6.0.0 Step 3: the mock printer prints in a loop (here every 20 s); its card on the
// dashboard and printer page shows it live, and each print it finishes lands in Prints.
test("the mock printer shows live and its print lands when it ends", async ({ page, app }) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });

  await page.goto("/");
  const card = page.getByRole("article", { name: "01-Mock printer" });
  // The server looks for new sources every 10 s.
  await expect(card).toBeVisible({ timeout: testTimeout(20_000, 0) });
  await expect(card.getByText("Printing")).toBeVisible({ timeout: testTimeout(25_000, 0) });
  const progress = card.getByRole("progressbar", { name: "Print progress" });
  await expect(progress).toHaveAttribute("aria-valuetext", /^Layer \d+ of 50$/);
  await expect(card.getByText(/left, done at/)).toBeVisible();
  await expect(card.getByText("Nozzle")).toBeVisible();
  // 6.4.0 Step 12: what the spool unit measures, here and on the printer's page; Step 15: the
  // unit is a section of its own, with its spools.
  const unit = card.getByRole("region", { name: "Unit 1" });
  await expect(unit).toContainText("32%");
  await expect(unit.getByRole("list", { name: "Filament" })).toContainText("PLA");
  // 6.6.0 Step 2: the unit's status on its heading; the printing one feeds its slot, the drying
  // one dries.
  await expect(unit).toContainText("In use");
  // 6.5.0 Step 12: a unit that dries says so, with the target and the time left; the other doesn't.
  const drying = card.getByRole("region", { name: "Unit 2" });
  await expect(drying).toContainText("55°C · 3h 20m left");
  await expect(drying).toContainText("Drying");
  await expect(unit).not.toContainText("Drying");

  // A print ends every 20 s: it is recorded once, under its own title.
  await expect
    .poll(
      async () =>
        (await app.api<{ items: { title: string }[] }>("GET", "/api/prints")).items.filter(
          (p) => p.title === "Mock live print",
        ).length,
      { timeout: testTimeout(45_000, 0) },
    )
    .toBeGreaterThan(0);

  // The printer's own page has the same card; keyboard reaches its link from the dashboard.
  await card.getByRole("link", { name: "01-Mock printer" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/printers\/[0-9a-f-]+$/);
  await expect(page.getByRole("article", { name: "01-Mock printer" })).toBeVisible();
  await expect(unit).toContainText("24°C");
});

// Plan 6.0.0 Step 5: a red PLA spool loaded in slot 1 is charged for the mock's orange PLA print.
test("a spool loaded in a slot is charged for the next print there", async ({ page, app }) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const spool = await seedSpool(app.api);
  const spoolOf = () =>
    app.api<{ remainingGrams: number; loadedSlot: number | null }>(
      "GET",
      `/api/filament/spools/${spool.id}`,
    );
  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;

  await page.goto(`/printers/${printer?.id}`);
  await pick(page.getByRole("combobox", { name: "Spool in Slot 1" }), 1);
  // Opened straight on the printer: the picked spool reads by name, not by its translation key.
  await expect(page.getByRole("combobox", { name: "Spool in Slot 1" })).toHaveValue(
    /^\d{3}.* left$/,
  );
  await expect.poll(async () => (await spoolOf()).loadedSlot).toBe(0);
  await expect
    .poll(async () => (await spoolOf()).remainingGrams, { timeout: testTimeout(60_000, 0) })
    .toBeLessThan(1000);

  // The spool page says where it is, and links back.
  await page.goto(`/filament/spools/${spool.id}`);
  await page.getByRole("link", { name: "01-Mock printer · slot 1" }).click();
  await page.getByRole("button", { name: "Clear Slot 1" }).click();
  await expect.poll(async () => (await spoolOf()).loadedSlot).toBeNull();
});

// Plan 6.4.0 Step 11: the loaded spools card and Filament's Sync ask the printer to report again.
test("Read from printer asks the printer, from its card and from Filament's Sync", async ({
  page,
  app,
}) => {
  test.setTimeout(testTimeout(90_000, 0));
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 20 },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;

  await page.goto(`/printers/${printer?.id}`);
  const card = page.getByRole("region", { name: "Loaded spools" });
  // The server looks for new sources every 10 s.
  const read = card.getByRole("button", { name: "Read from printer" });
  await expect(read).toBeVisible({ timeout: testTimeout(25_000, 0) });
  await read.focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("Read just now")).toBeVisible();

  await page.goto("/filament");
  await page.getByRole("button", { name: "Sync Spools" }).click();
  await expect(page.getByText("1 printer read.")).toBeVisible();
});

test("without a live source the dashboard says where to connect one", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No printer reports what it is doing yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect one in Integrations" })).toBeVisible();
});

// Plan 6.5.0 Step 12d: a spool swapped in the AMS leaves its slot, also one a person set; the slot
// then suggests the spools that fit, and one it reads with nothing that fits can add a new spool.
test("a spool swapped in a tray leaves its slot, and the slot asks", async ({ page, app }) => {
  test.setTimeout(testTimeout(120_000, 0));
  const tray = (slot: number, colorHex: string) => ({ slot, material: "PLA", colorHex });
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 3600, trays: [tray(0, "#ff0000")] },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const filament = await seedFilament(app.api);
  const add = (colorHex: string, colorName: string) =>
    app.api<{ id: string }>("POST", "/api/filament/spools", {
      ...filamentOf(filament),
      colorHex,
      colorName,
      initialGrams: 1000,
    });
  const red = await add("#ff0000", "Red");
  const green = await add("#00ff00", "Green");
  await add("#00ccff", "Ice Blue");
  await add("#00ccff", "Ice Blue");
  const placeOf = async (spoolId: string) => {
    const s = await app.api<{ loadedSlot: number | null; loadedBy: string | null }>(
      "GET",
      `/api/filament/spools/${spoolId}`,
    );
    return [s.loadedSlot, s.loadedBy];
  };
  const swap = (...trays: ReturnType<typeof tray>[]) =>
    app.api("PATCH", `/api/integrations/${id}`, { config: { liveCycleSec: 3600, trays } });
  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;
  // The server looks for new sources every 10 s; the only red spool is loaded with no click.
  await expect
    .poll(() => placeOf(red.id), { timeout: testTimeout(30_000, 0) })
    .toEqual([0, "printer"]);

  await page.goto(`/printers/${printer?.id}`);
  const card = page.getByRole("region", { name: "Loaded spools" });
  const slot1 = card.getByRole("combobox", { name: "Spool in Slot 1" });
  await expect(slot1).toHaveValue(/Red/);
  // A green spool in a slot that reads red: it may take the slot's colour; here it doesn't.
  await slot1.click();
  await page.getByRole("listbox").getByRole("option").filter({ hasText: "Green" }).click();
  const dialog = page.getByRole("dialog", { name: /^Load .*Green in Slot 1$/ });
  await expect(dialog).toBeVisible();
  const takeColor = dialog.getByRole("checkbox", { name: /Use the slot's colour/ });
  await expect(takeColor).toBeChecked();
  await takeColor.uncheck();
  await dialog.getByRole("button", { name: "Load" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => placeOf(green.id)).toEqual([0, "user"]);

  // Swapped for an ice blue spool: the green one leaves. Two fit, so one is only suggested.
  await swap(tray(0, "#00ccff"));
  await expect
    .poll(() => placeOf(green.id), { timeout: testTimeout(30_000, 0) })
    .toEqual([null, null]);
  await expect(slot1).toHaveValue("Nothing loaded");
  const accept = card.getByRole("button", { name: /^Accept .*Ice Blue in Slot 1$/ });
  await expect(card.getByText(/^Suggested: .*Ice Blue/)).toBeVisible();
  await accept.click();
  await expect(slot1).toHaveValue(/Ice Blue/);

  // A second tray with a colour no spool has: it can be added from there, and is loaded.
  await swap(tray(0, "#00ccff"), tray(1, "#123456"));
  const addNew = card.getByRole("button", { name: "Add as a new spool in Slot 2" });
  await expect(addNew).toBeVisible({ timeout: testTimeout(30_000, 0) });
  await addNew.click();
  const form = page.getByRole("dialog", { name: "Add spool" });
  await expect(form.getByLabel("Material", { exact: true })).toHaveValue("PLA");
  await form.getByLabel("Color name").fill("Navy");
  await form.getByRole("button", { name: "Save spool" }).click();
  await expect(form).toBeHidden();
  await expect(card.getByRole("combobox", { name: "Spool in Slot 2" })).toHaveValue(/Navy/);
});

// Plan 6.5.0 Step 12f: a spool loads by itself only when its filament preset is the one set for
// the slot (Bambu's `tray_info_idx`); a pick of another preset may take the slot's; a spool added
// from the slot starts with the Catalog's preset for it.
test("a slot's filament preset picks the spool of that preset", async ({ page, app }) => {
  test.setTimeout(testTimeout(120_000, 0));
  const tray = (slot: number, colorHex: string, presetCode: string) => ({
    slot,
    material: "PLA",
    colorHex,
    presetCode,
  });
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { liveCycleSec: 3600, trays: [tray(0, "#000000", "GFL99")] },
    secrets: { token: "t" },
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  const filament = await seedFilament(app.api);
  const basic = insertPreset(app, "filament_presets", {
    ...filament,
    name: "Basic",
    presetCode: "GFA00",
  });
  const generic = insertPreset(app, "filament_presets", {
    ...filament,
    name: "Generic PLA",
    presetCode: "GFL99",
  });
  const add = (presetId: string, colorName: string) =>
    app.api<{ id: string }>("POST", "/api/filament/spools", {
      ...filamentOf(filament),
      colorHex: "#000000",
      colorName,
      presetId,
      initialGrams: 1000,
    });
  const onBasic = await add(basic.id, "Basic Black");
  const onGeneric = await add(generic.id, "Generic Black");
  const spoolOf = (spoolId: string) =>
    app.api<{ loadedSlot: number | null; loadedBy: string | null; presetId: string | null }>(
      "GET",
      `/api/filament/spools/${spoolId}`,
    );
  const placeOf = async (spoolId: string) => {
    const s = await spoolOf(spoolId);
    return [s.loadedSlot, s.loadedBy];
  };
  // Two black PLA spools: the one of the slot's preset is loaded with no click.
  await expect
    .poll(() => placeOf(onGeneric.id), { timeout: testTimeout(30_000, 0) })
    .toEqual([0, "printer"]);
  expect(await placeOf(onBasic.id)).toEqual([null, null]);

  const [printer] = (await app.api<{ items: { id: string }[] }>("GET", "/api/printers")).items;
  await page.goto(`/printers/${printer?.id}`);
  const card = page.getByRole("region", { name: "Loaded spools" });
  const slot1 = card.getByRole("combobox", { name: "Spool in Slot 1" });
  await expect(slot1).toHaveValue(/Generic Black/);
  // The other preset's spool, picked by hand: it may take the slot's preset, not its colour.
  await slot1.click();
  await page.getByRole("listbox").getByRole("option").filter({ hasText: "Basic Black" }).click();
  const dialog = page.getByRole("dialog", { name: /^Load .*Basic Black in Slot 1$/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: /Use the slot's colour/ })).toHaveCount(0);
  const takePreset = dialog.getByRole("checkbox", {
    name: "Use the slot's filament preset (Generic PLA) on this spool",
  });
  await expect(takePreset).toBeChecked();
  await dialog.getByRole("button", { name: "Load" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => placeOf(onBasic.id)).toEqual([0, "user"]);
  expect((await spoolOf(onBasic.id)).presetId).toBe(generic.id);

  // A second tray set to Basic in a colour no spool has: added from there with that preset.
  await app.api("PATCH", `/api/integrations/${id}`, {
    config: {
      liveCycleSec: 3600,
      trays: [tray(0, "#000000", "GFL99"), tray(1, "#123456", "GFA00")],
    },
  });
  const addNew = card.getByRole("button", { name: "Add as a new spool in Slot 2" });
  await expect(addNew).toBeVisible({ timeout: testTimeout(30_000, 0) });
  await addNew.click();
  const form = page.getByRole("dialog", { name: "Add spool" });
  await expect(form.getByLabel("Material", { exact: true })).toHaveValue("PLA");
  await expect(form.getByLabel("Filament preset", { exact: true })).toHaveValue("Basic");
  await form.getByLabel("Color name").fill("Navy");
  await form.getByRole("button", { name: "Save spool" }).click();
  await expect(form).toBeHidden();
  await expect(card.getByRole("combobox", { name: "Spool in Slot 2" })).toHaveValue(/Navy/);
});
