import { expect, test } from "./fixtures.ts";
import { asAdmin, clearFilters, hasHorizontalScroll, pick, searchList, sortBy } from "./helpers.ts";

test("filament names and colors are entered by hand, with the color's codes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  // The material a name needs; a name can have no brand.
  const material = await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  expect(material.ok(), `material ${material.status()}`).toBe(true);

  // A name by hand: no brand, material PLA, name "PLA Matte" (ADR-0029).
  await page.goto("/filament/names/new");
  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  await page.getByLabel("Name", { exact: true }).fill("PLA Matte");
  // Save goes back to the Catalog's Filament tab, at the table's anchor (CatalogForm's save).
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/filament#filament-names$/);

  // A color under it, with its swatch; the Codes card says to save first only before a save.
  await page.goto("/filament/colors/new");
  await pick(page.getByLabel("Filament name", { exact: true }), "PLA Matte");
  await page.getByLabel("Color name", { exact: true }).fill("Plum");
  await page.getByLabel("Color", { exact: true }).evaluate((el) => {
    (el as HTMLInputElement).value = "#950051";
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/filament#filament-colors$/);

  // The color's page: its codes, added by hand below the form.
  await page.getByRole("link", { name: "Plum" }).click();
  // Three fields side by side on a wide screen (Step 52): one row, increasing x.
  const wide: { x: number; y: number }[] = [];
  for (const label of ["Filament name", "Color name", "Color"]) {
    const box = await page.getByLabel(label, { exact: true }).boundingBox();
    expect(box, `the ${label} field has a box`).not.toBeNull();
    wide.push(box!);
  }
  expect(Math.abs(wide[0].y - wide[1].y)).toBeLessThan(2);
  expect(Math.abs(wide[1].y - wide[2].y)).toBeLessThan(2);
  expect(wide[0].x).toBeLessThan(wide[1].x);
  expect(wide[1].x).toBeLessThan(wide[2].x);
  // The save bar is the page's last element: Save sits under the Codes card.
  const save = await page.getByRole("button", { name: "Save", exact: true }).boundingBox();
  const codes = await page.getByRole("heading", { name: "Codes" }).boundingBox();
  expect(save).not.toBeNull();
  expect(codes).not.toBeNull();
  expect(save!.y).toBeGreaterThan(codes!.y);
  // A hand-made color links to no database.
  await expect(page.getByRole("link", { name: /View this color in/ })).toHaveCount(0);
  // A barcode reads as printed: stored with 14 digits, shown without its first when that is 0.
  await page.getByLabel("Code", { exact: true }).fill("6977252427500");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByRole("cell", { name: "6977252427500", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Barcode", exact: true })).toBeVisible();
  // A filament code, its kind picked.
  await pick(page.getByLabel("Kind", { exact: true }), "Filament code");
  await page.getByLabel("Code", { exact: true }).fill("11204");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByRole("cell", { name: "11204", exact: true })).toBeVisible();
  // A wrong check digit says so on the field.
  await pick(page.getByLabel("Kind", { exact: true }), "Barcode");
  await page.getByLabel("Code", { exact: true }).fill("6977252427501");
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(
    page.getByText("This barcode's check digit is wrong: check the digits."),
  ).toBeVisible();
  // A code goes away on its own row, with a confirm.
  await page.getByRole("button", { name: "Delete 11204" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete 11204?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("cell", { name: "11204", exact: true })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "6977252427500", exact: true })).toBeVisible();
  // The pencil edits the code's weight and refill (Step 53); the code itself never changes.
  await page.getByRole("button", { name: "Edit 6977252427500" }).click();
  const edit = page.getByRole("dialog", { name: "Edit code 6977252427500" });
  await expect(edit).toBeVisible();
  await edit.getByLabel("Weight (g)", { exact: true }).fill("750");
  await edit.getByLabel("Refill", { exact: true }).check();
  await edit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "750 g", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Yes", exact: true })).toBeVisible();

  // The two tables count what hangs under them: one color, one code left.
  await page.goto("/catalog/filament");
  await expect(page.locator("#filament-names").getByRole("cell", { name: /^1$/ })).toHaveCount(1);
  await expect(page.locator("#filament-colors").getByRole("cell", { name: /^1$/ })).toHaveCount(1);

  // The Color column searches by color name and orders by it (the card's search box and Order).
  const names = await (await page.request.get("/api/filament-names")).json();
  const sky = await page.request.post("/api/filament-colors", {
    data: { nameId: names.items[0].id, colorName: "Sky", colorHex: "#87ceeb" },
  });
  expect(sky.ok(), `color ${sky.status()}`).toBe(true);
  const colors = page.locator("#filament-colors");
  await searchList(colors, "Color", "plu");
  await expect(colors.getByRole("link", { name: "Plum", exact: true })).toBeVisible();
  await expect(colors.getByRole("link", { name: "Sky", exact: true })).toHaveCount(0);
  await clearFilters(colors);
  await sortBy(colors, "Color", "descending");
  await expect(colors.getByRole("link").filter({ hasText: /^(Sky|Plum)$/ })).toHaveText([
    "Sky",
    "Plum",
  ]);

  // Neither table scrolls sideways on a phone.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await hasHorizontalScroll(page)).toBe(false);

  // The save bar sits outside the form (Step 52): it still saves, and goes back to the list.
  await page.getByRole("link", { name: "Plum" }).click();
  await page.getByLabel("Color name", { exact: true }).fill("Plum Two");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/filament#filament-colors$/);

  // On the phone the fields sit one under the other, and nothing scrolls sideways.
  await page.getByRole("link", { name: "Plum Two" }).click();
  const narrow: number[] = [];
  for (const label of ["Filament name", "Color name", "Color"]) {
    const box = await page.getByLabel(label, { exact: true }).boundingBox();
    expect(box, `the ${label} field has a box`).not.toBeNull();
    narrow.push(box!.y);
  }
  expect(narrow[0]).toBeLessThan(narrow[1]);
  expect(narrow[1]).toBeLessThan(narrow[2]);
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("a spool picks its filament from the Catalog's colors", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  // A name and a color through the API: no brand, so the option reads "name · color".
  const material = await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  expect(material.ok(), `material ${material.status()}`).toBe(true);
  const name = await page.request.post("/api/filament-names", {
    data: { materialId: (await material.json()).id, name: "PLA Matte" },
  });
  expect(name.ok(), `name ${name.status()}`).toBe(true);
  const color = await page.request.post("/api/filament-colors", {
    data: { nameId: (await name.json()).id, colorName: "Plum", colorHex: "#950051" },
  });
  expect(color.ok(), `color ${color.status()}`).toBe(true);
  const colorId = (await color.json()).id;
  // A second color of the same name: the edit picks it from the picker.
  const grape = await page.request.post("/api/filament-colors", {
    data: { nameId: (await name.json()).id, colorName: "Grape", colorHex: "#6f2da8" },
  });
  expect(grape.ok(), `grape ${grape.status()}`).toBe(true);
  const grapeId = (await grape.json()).id;

  // The color's codes: a barcode and a filament code; the spool's page shows them.
  const gtin = await page.request.post("/api/filament-codes", {
    data: { colorId, kind: "gtin", code: "6977252427500" },
  });
  expect(gtin.ok(), `gtin ${gtin.status()}`).toBe(true);
  const article = await page.request.post("/api/filament-codes", {
    data: { colorId, kind: "article", code: "11204" },
  });
  expect(article.ok(), `article ${article.status()}`).toBe(true);

  // Add spool: the pick fills the fields; every field stays editable (Brand is left empty).
  await page.goto("/filament/spools/new");
  await pick(page.getByLabel("Filament", { exact: true }), "PLA Matte · Plum");
  await expect(page.getByLabel("Brand", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Material", { exact: true })).toHaveValue("PLA");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("PLA Matte");
  await expect(page.getByLabel("Color", { exact: true })).toHaveValue("#950051");
  await expect(page.getByLabel("Color name", { exact: true })).toHaveValue("Plum");
  // The pick fills the code fields from the color's codes (Step 66), shown without leading zeros.
  await expect(page.getByLabel("Barcode", { exact: true })).toHaveValue("6977252427500");
  await expect(page.getByLabel("Filament code", { exact: true })).toHaveValue("11204");
  await page.getByRole("button", { name: "Save spool" }).click();
  // A new spool saves back to the list.
  await page.waitForURL(/\/filament$/);
  const spools = await (await page.request.get("/api/filament/spools")).json();
  const saved = spools.items[0];
  expect(saved.colorId).toBe(colorId);
  const spoolId = saved.id as string;

  // The spool's page: the color's codes, the color name linked to the Catalog color, and the hex copied.
  await page.goto(`/filament/spools/${spoolId}`);
  await expect(page.getByText("6977252427500", { exact: true })).toBeVisible();
  await expect(page.getByText("11204", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Plum", exact: true })).toHaveAttribute(
    "href",
    new RegExp(`/filament/colors/${colorId}/edit$`),
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy hex" }).click();
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();

  // Edit: pick the other color from the Catalog; the spool takes its hex and its link, and the
  // code fields empty: Grape has no codes of its own yet.
  await page.goto(`/filament/spools/${spoolId}/edit`);
  await pick(page.getByLabel("Color name", { exact: true }), "Grape");
  await expect(page.getByLabel("Color", { exact: true })).toHaveValue("#6f2da8");
  await expect(page.getByLabel("Barcode", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Filament code", { exact: true })).toHaveValue("");

  // A barcode the color lacks is offered on Save: Add codes adds it to Grape, and the spool saves.
  await page.getByLabel("Barcode", { exact: true }).fill("6975337030089");
  await page.getByRole("button", { name: "Save spool" }).click();
  const offer = page.getByRole("dialog", { name: "Add the codes to the Catalog?" });
  await expect(offer).toBeVisible();
  await expect(offer.getByText("Barcode: 6975337030089", { exact: true })).toBeVisible();
  await offer.getByRole("button", { name: "Add codes" }).click();
  await page.waitForURL(/\/filament\/spools\/[^/]+$/);
  const after = await (await page.request.get(`/api/filament/spools/${spoolId}`)).json();
  expect(after.colorId).toBe(grapeId);
  expect(after.colorName).toBe("Grape");
  const grapeCodes = (await (
    await page.request.get(`/api/filament-codes?colorId=${grapeId}`)
  ).json()) as {
    code: string;
  }[];
  expect(grapeCodes.map((c) => c.code)).toContain("06975337030089");
  await expect(page.getByRole("link", { name: "Grape", exact: true })).toHaveAttribute(
    "href",
    new RegExp(`/filament/colors/${grapeId}/edit$`),
  );

  // A second edit: a filament code the color lacks, answered Not now — the spool saves, no code added.
  await page.goto(`/filament/spools/${spoolId}/edit`);
  await expect(page.getByLabel("Color name", { exact: true })).toHaveValue("Grape");
  await page.getByLabel("Filament code", { exact: true }).fill("G1");
  await page.getByRole("button", { name: "Save spool" }).click();
  const skip = page.getByRole("dialog", { name: "Add the codes to the Catalog?" });
  await expect(skip).toBeVisible();
  await skip.getByRole("button", { name: "Not now" }).click();
  await page.waitForURL(/\/filament\/spools\/[^/]+$/);
  const codesAfter = (await (
    await page.request.get(`/api/filament-codes?colorId=${grapeId}`)
  ).json()) as {
    code: string;
  }[];
  expect(codesAfter.map((c) => c.code)).not.toContain("G1");

  // A barcode with a wrong check digit shows its message on the field and saves nothing.
  await page.goto(`/filament/spools/${spoolId}/edit`);
  await expect(page.getByLabel("Color name", { exact: true })).toHaveValue("Grape");
  await page.getByLabel("Barcode", { exact: true }).fill("6977252427501");
  await page.getByRole("button", { name: "Save spool" }).click();
  await expect(page.getByText("This isn't a valid barcode: check the digits.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/filament/spools/${spoolId}/edit$`));
});

test("the spool form adds a name and a color to the Catalog", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  const material = await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  expect(material.ok(), `material ${material.status()}`).toBe(true);
  const materialId = (await material.json()).id as string;

  await page.goto("/filament/spools/new");
  // No material picked: the Add buttons are greyed out.
  await expect(page.getByRole("button", { name: "Add filament name" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Add color" })).toBeDisabled();

  await pick(page.getByLabel("Material", { exact: true }), "PLA");
  await expect(page.getByRole("button", { name: "Add filament name" })).toBeEnabled();

  // Add a name to the Catalog: the picker shows it, and the API has it under PLA.
  await page.getByRole("button", { name: "Add filament name" }).click();
  const nameDialog = page.getByRole("dialog", { name: "Add filament name" });
  await nameDialog.getByLabel("Name", { exact: true }).fill("PLA Silk");
  await nameDialog.getByRole("button", { name: "Save" }).click();
  await expect(nameDialog).toBeHidden();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("PLA Silk");
  const names = await (await page.request.get("/api/filament-names")).json();
  const silk = names.items.find((n: { name: string; materialId: string }) => n.name === "PLA Silk");
  expect(silk?.materialId).toBe(materialId);

  // Add a color under it: the picker and the swatch show it.
  await page.getByRole("button", { name: "Add color" }).click();
  const colorDialog = page.getByRole("dialog", { name: "Add filament color" });
  await colorDialog.getByLabel("Color name", { exact: true }).fill("Gold");
  await colorDialog.getByLabel("Color", { exact: true }).evaluate((el) => {
    (el as HTMLInputElement).value = "#d4af37";
  });
  await colorDialog.getByRole("button", { name: "Save" }).click();
  await expect(colorDialog).toBeHidden();
  await expect(page.getByLabel("Color name", { exact: true })).toHaveValue("Gold");
  await expect(page.getByLabel("Color", { exact: true })).toHaveValue("#d4af37");

  // Save spool: it keeps the name and the new color's link.
  await page.getByRole("button", { name: "Save spool" }).click();
  await page.waitForURL(/\/filament$/);
  const spools = await (await page.request.get("/api/filament/spools")).json();
  const saved = spools.items[0];
  expect(saved.name).toBe("PLA Silk");
  const colors = await (await page.request.get("/api/filament-colors")).json();
  const gold = colors.items.find((c: { colorName: string }) => c.colorName === "Gold");
  expect(saved.colorId).toBe(gold?.id);
});
