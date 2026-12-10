import type { PrintDetail } from "@3d-maker-suite/core";
import { expect, test } from "./fixtures.ts";
import { filamentOf, pick, seedFilament, seedPrinter } from "./helpers.ts";

// 6.5.0 Step 11b: the form sent each row's place as its slot, so a save moved a tray's tag to
// another spool. Each line now keeps its own slot; a row added on the form has none.
test("the print form keeps each line's slot", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  const filament = filamentOf(await seedFilament(app.api));
  const spool = () =>
    app.api<{ id: string }>("POST", "/api/filament/spools", {
      ...filament,
      colorHex: "#ff0000",
      initialGrams: 1000,
    });
  const [a, b] = [await spool(), await spool()];
  const print = await app.api<PrintDetail>("POST", "/api/prints", {
    printerId: printer.id,
    title: "Benchy",
    outcome: "success",
    startedAt: new Date().toISOString(),
    usages: [
      { spoolId: a.id, grams: 10, slot: 2 },
      { spoolId: b.id, grams: 5, slot: 4 },
    ],
  });
  const slots = async () =>
    (await app.api<PrintDetail>("GET", `/api/prints/${print.id}`)).usages.map((u) => u.slot).sort();

  // Saved with the lines as they were: each keeps its slot.
  await page.goto(`/prints/${print.id}/edit`);
  await page.getByLabel("Name", { exact: true }).fill("Benchy 2");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page).toHaveURL(new RegExp(`/prints/${print.id}$`));
  expect(await slots()).toEqual([2, 4]);

  // A row added on the form has no slot.
  await page.goto(`/prints/${print.id}/edit`);
  await page.getByRole("button", { name: "Add spool", exact: true }).click();
  await pick(page.getByRole("combobox", { name: "Spool" }).last(), 1);
  await page.getByLabel("Grams").last().fill("3");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page).toHaveURL(new RegExp(`/prints/${print.id}$`));
  expect(await slots()).toEqual([2, 4, null]);
});
