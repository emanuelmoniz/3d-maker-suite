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

// 6.5.0 Step 12e: a line without a spool (waiting, or not tracked) shows on the form.
test("the print form shows a line without a spool and books it", async ({ page, app }) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  // No spool matches the mock prints' orange PLA: their slots wait.
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  const spool = await app.api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(await seedFilament(app.api)),
    colorHex: "#00aa00",
    initialGrams: 1000,
  });
  const queue = async () =>
    (
      await app.api<{ items: { usageId: string; printId: string }[] }>(
        "GET",
        "/api/prints/filament-review",
      )
    ).items;
  const [waiting, untracked] = await queue();
  if (!waiting || !untracked) throw new Error("expected two waiting slots");
  await app.api("POST", "/api/prints/filament-review/dismiss", { usageIds: [untracked.usageId] });
  const usages = async (printId: string) =>
    (await app.api<PrintDetail>("GET", `/api/prints/${printId}`)).usages;
  const picker = page.getByRole("combobox", { name: "Spool" });
  const save = async (printId: string) => {
    await page.getByRole("button", { name: "Save print" }).click();
    await expect(page).toHaveURL(new RegExp(`/prints/${printId}$`));
  };

  // Left empty, the waiting line is kept. The line's hint sits behind the (i) icon by Spool.
  const spoolHint = page
    .locator('label:text-is("Spool") + span')
    .getByRole("button", { name: "Hint" });
  await page.goto(`/prints/${waiting.printId}/edit`);
  await spoolHint.hover();
  await expect(page.getByText("Waiting for review")).toBeVisible();
  await expect(page.getByLabel("Grams")).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Kept");
  await save(waiting.printId);
  expect(await usages(waiting.printId)).toMatchObject([{ spoolId: null, dismissed: false }]);

  // A spool picked books it and takes it off the queue.
  await page.goto(`/prints/${waiting.printId}/edit`);
  await pick(picker, 1);
  await save(waiting.printId);
  expect(await usages(waiting.printId)).toMatchObject([{ spoolId: spool.id }]);
  expect((await queue()).map((q) => q.usageId)).not.toContain(waiting.usageId);

  // A line not tracked shows too; removing its row removes it.
  await page.goto(`/prints/${untracked.printId}/edit`);
  await spoolHint.hover();
  await expect(page.getByText("Not tracked")).toBeVisible();
  await page.getByRole("button", { name: "Remove spool" }).click();
  await save(untracked.printId);
  expect(await usages(untracked.printId)).toEqual([]);
});
