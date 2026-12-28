import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { type Api, hasHorizontalScroll, pick, seedFilament } from "./helpers.ts";

/** A Catalog color ("Acme PLA Basic Plum") holding the barcode 6977252427500. */
const seedColor = async (api: Api) => {
  const { brandId, materialId } = await seedFilament(api);
  const name = await api<{ id: string }>("POST", "/api/filament-names", {
    brandId,
    materialId,
    name: "PLA Basic",
  });
  const color = await api<{ id: string }>("POST", "/api/filament-colors", {
    nameId: name.id,
    colorName: "Plum",
    colorHex: "#950051",
  });
  await api("POST", "/api/filament-codes", {
    colorId: color.id,
    kind: "gtin",
    code: "6977252427500",
  });
  return color;
};

/** Opens the scan page and looks one code up through the field's Search button. */
const scan = async (page: Page, code: string) => {
  await page.goto("/filament/spools/scan");
  await page.getByLabel("Enter barcode manually", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Search", exact: true }).click();
};

/** `scan` for codes that each add a line: the next one reloads the page, so wait for the line. */
const scanLines = async (page: Page, codes: string[]) => {
  for (const [i, code] of codes.entries()) {
    await scan(page, code);
    await expect(page.locator("tbody tr")).toHaveCount(i + 1);
  }
};

/** After the New spool window's Find: the fields are filled, no line is added yet; then Add. */
const addFound = async (page: Page) => {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toContainText("The fields are filled in.");
  await expect(dialog.getByLabel("Color name", { exact: true })).toHaveValue("Plum");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
};

// The button on Filament opens the page under its own name.
test("scan: the Bulk add spools link opens the page", async ({ page }) => {
  await page.goto("/filament");
  await page.getByRole("link", { name: "Bulk add spools" }).click();
  await expect(page).toHaveURL(/\/filament\/spools\/scan$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bulk add spools" })).toBeVisible();
});

// The list, the same code again, the shared fields and the one save.
test("scan: codes add lines, the same code again asks, and the list saves at once", async ({
  page,
  app,
}) => {
  const color = await seedColor(app.api);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Acme · PLA Basic · Plum");
  // The same code again: the question, and confirming adds 1 to that line's quantity.
  await scan(page, "6977252427500");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("This code is already in the list. Add one more spool?");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(row.getByLabel("Quantity", { exact: true })).toHaveValue("2");
  // The default fields (open first, it starts closed), then one save: back on Filament with the
  // toast and the spools.
  await page.getByRole("button", { name: "Default fields for bulk add" }).click();
  await page.getByLabel("Location", { exact: true }).fill("Shelf A");
  await page.getByRole("button", { name: "Save 2 spools" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  await expect(page.getByText("2 spools added")).toBeVisible();
  const list = await app.api<{ items: { colorId: string | null; location: string | null }[] }>(
    "GET",
    "/api/filament/spools",
  );
  expect(list.items).toHaveLength(2);
  for (const spool of list.items) {
    expect(spool.colorId).toBe(color.id);
    expect(spool.location).toBe("Shelf A");
  }
});

// Edit corrects a line: its title shows the change, a second Edit keeps it, the spool gets it.
test("scan: Edit corrects a line, and a second Edit keeps the change", async ({ page, app }) => {
  const color = await seedColor(app.api);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "PLA Basic" });
  const dialog = page.getByRole("dialog");
  await row.getByRole("button", { name: "Edit Acme · PLA Basic · Plum" }).click();
  await dialog.getByLabel("Color name", { exact: true }).fill("Deep purple");
  await dialog.getByLabel("Initial weight (g)", { exact: true }).fill("750");
  await dialog.getByLabel("Save to the Catalog too").uncheck();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row).toContainText("Acme · PLA Basic · Deep purple");
  await expect(row).toContainText("750 g");
  // A second Edit opens on the change; saving it untouched keeps it.
  await row.getByRole("button", { name: "Edit Acme · PLA Basic · Deep purple" }).click();
  await expect(dialog.getByLabel("Color name", { exact: true })).toHaveValue("Deep purple");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Save 1 spool" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  const [spool] = (
    await app.api<{
      items: { colorId: string | null; colorName: string | null; initialGrams: number | null }[];
    }>("GET", "/api/filament/spools")
  ).items;
  expect(spool).toMatchObject({ colorId: color.id, colorName: "Deep purple", initialGrams: 750 });
  // Save to the Catalog too was off: the Catalog's color keeps its name.
  const saved = await app.api<{ colorName: string }>("GET", `/api/filament-colors/${color.id}`);
  expect(saved.colorName).toBe("Plum");
});

/** A second Catalog color of the same name, with its own barcode. */
const seedSecondColor = async (api: Api, nameId: string) => {
  const color = await api<{ id: string }>("POST", "/api/filament-colors", {
    nameId,
    colorName: "Mint",
    colorHex: "#9be2b5",
  });
  await api("POST", "/api/filament-codes", {
    colorId: color.id,
    kind: "gtin",
    code: "6977252427517",
  });
  return color;
};

// The line's price: every line shows the default's, its own typed price wins over a changed
// default, and the save keeps each line's own value in cents.
test("scan: a line's price follows the default until it is changed on the line", async ({
  page,
  app,
}) => {
  const { brandId, materialId } = await seedFilament(app.api);
  const name = await app.api<{ id: string }>("POST", "/api/filament-names", {
    brandId,
    materialId,
    name: "PLA Basic",
  });
  await app.api("POST", "/api/filament-codes", {
    colorId: (
      await app.api<{ id: string }>("POST", "/api/filament-colors", {
        nameId: name.id,
        colorName: "Plum",
        colorHex: "#950051",
      })
    ).id,
    kind: "gtin",
    code: "6977252427500",
  });
  await seedSecondColor(app.api, name.id);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  await expect(row.getByLabel("Price", { exact: true })).toHaveValue("");
  // The default price shows on the line.
  await page.getByRole("button", { name: "Default fields for bulk add" }).click();
  await page.getByLabel("Price per spool", { exact: true }).fill("20");
  await expect(row.getByLabel("Price", { exact: true })).toHaveValue("20");
  // The line's own price, and a second line of another color.
  await row.getByLabel("Price", { exact: true }).fill("18.50");
  await scan(page, "6977252427517");
  const second = page.getByRole("row").filter({ hasText: "Mint" });
  await expect(second.getByLabel("Price", { exact: true })).toHaveValue("20");
  // The default changes: the line that follows it shows the new one, its own stays. (The scan's
  // navigation remounts the page, so the defaults card starts closed again.)
  await page.getByRole("button", { name: "Default fields for bulk add" }).click();
  await page.getByLabel("Price per spool", { exact: true }).fill("25");
  await expect(row.getByLabel("Price", { exact: true })).toHaveValue("18.50");
  await expect(second.getByLabel("Price", { exact: true })).toHaveValue("25");
  await page.getByRole("button", { name: "Save 2 spools" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  const list = await app.api<{ items: { pricePaid: number | null }[] }>(
    "GET",
    "/api/filament/spools",
  );
  expect(list.items.map((s) => s.pricePaid).sort()).toEqual([1850, 2500]);
});

// Edit's new fields: the barcode and the purchased date go on the spool and the color.
test("scan: Edit changes the barcode and the purchased date", async ({ page, app }) => {
  const color = await seedColor(app.api);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  const dialog = page.getByRole("dialog");
  await row.getByRole("button", { name: "Edit Acme · PLA Basic · Plum" }).click();
  await dialog.getByLabel("Barcode", { exact: true }).fill("6977252427517");
  await dialog.getByLabel("Purchased", { exact: true }).fill("2026/02/10");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Save 1 spool" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  const [spool] = (
    await app.api<{ items: { colorId: string; purchasedAt: string | null }[] }>(
      "GET",
      "/api/filament/spools",
    )
  ).items;
  expect(spool.purchasedAt).toBe("2026-02-10T12:00:00.000Z");
  // After the save the color has the new barcode.
  const codes = await app.api<{ kind: string; code: string }[]>(
    "GET",
    `/api/filament-codes?colorId=${color.id}`,
  );
  expect(codes.some((c) => c.kind === "gtin" && c.code === "06977252427517")).toBe(true);
});

// A barcode with a wrong check digit in Edit: the message under the field, the window stays open.
test("scan: a wrong barcode in Edit keeps the window open with its message", async ({
  page,
  app,
}) => {
  await seedColor(app.api);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  const dialog = page.getByRole("dialog");
  await row.getByRole("button", { name: "Edit Acme · PLA Basic · Plum" }).click();
  await dialog.getByLabel("Barcode", { exact: true }).fill("6977252427501");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("This isn't a valid barcode: check the digits.")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});

// A database line of a brand the Catalog doesn't have: its picks open empty (Material's hint says
// so), only its price is edited, and the save keeps the brand's name in its title.
test("scan: a database line of a brand the Catalog lacks is edited and saved", async ({
  page,
  app,
}) => {
  const stub = await ofdStub();
  try {
    await app.api("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await scan(page, "6977252400022");
    const which = page.getByRole("dialog");
    await which.getByRole("radio").nth(1).check();
    await which.getByRole("button", { name: "Add", exact: true }).click();
    const row = page.getByRole("row").filter({ hasText: "Grey" });
    await expect(row).toContainText("Bambu Lab · Basic · Grey");
    await row.getByRole("button", { name: "Edit Bambu Lab · Basic · Grey" }).click();
    const dialog = page.getByRole("dialog");
    // The empty pick's hint (behind its (i) icon); Save is not blocked by it.
    await dialog.getByRole("button", { name: "Hint" }).hover();
    await expect(dialog.getByRole("tooltip")).toContainText(
      "Leave it empty to add PLA to the Catalog on save.",
    );
    await dialog.getByLabel("Price paid", { exact: true }).fill("12");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(row).toContainText("Bambu Lab · Basic · Grey");
    await page.getByRole("button", { name: "Save 1 spool" }).click();
    await expect(page).toHaveURL(/\/filament(\?.*)?$/);
    const [spool] = (
      await app.api<{ items: { pricePaid: number | null }[] }>("GET", "/api/filament/spools")
    ).items;
    expect(spool.pricePaid).toBe(1200);
  } finally {
    await stub.close();
  }
});

// A stub of the database's public files (Step 22d): the e2e servers never call the real API.
// Step 24b's fixture: Bambu Lab PLA Matte Plum `#950051` with article `11204` and no gtin, and a
// gtin shared by two colors (Black and Grey of PLA Basic).
const OFD_ALL = {
  version: "9999.01.01",
  license: "MIT",
  brands: [{ id: "b1", name: "Bambu Lab", slug: "bambu-lab" }],
  materials: [{ id: "m1", slug: "pla" }],
  filaments: [
    {
      id: "f1",
      name: "Matte",
      slug: "matte",
      material: "PLA",
      material_id: "m1",
      brand_id: "b1",
    },
    {
      id: "f2",
      name: "Basic",
      slug: "basic",
      material: "PLA",
      material_id: "m1",
      brand_id: "b1",
    },
  ],
  variants: [
    { id: "v1", name: "Plum", slug: "plum", filament_id: "f1", color_hex: "#950051" },
    { id: "v2", name: "Black", slug: "black", filament_id: "f2", color_hex: "#101010" },
    { id: "v3", name: "Grey", slug: "grey", filament_id: "f2", color_hex: "#808080" },
  ],
  sizes: [
    {
      variant_id: "v1",
      filament_weight: 1000,
      spool_refill: false,
      gtin: null,
      article_number: "11204",
    },
    {
      variant_id: "v2",
      filament_weight: 1000,
      spool_refill: false,
      gtin: "6977252400022",
      article_number: null,
    },
    {
      variant_id: "v3",
      filament_weight: 1000,
      spool_refill: false,
      gtin: "6977252400022",
      article_number: null,
    },
  ],
};

/** A stub of the database's public files: the index's version, and the catalog gzipped. */
async function ofdStub() {
  const server = createServer((req, res) => {
    if (req.url === "/api/v1/index.json") {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ version: OFD_ALL.version }));
    } else if (req.url === "/json/all.json.gz") {
      res.setHeader("content-type", "application/gzip");
      res.end(gzipSync(Buffer.from(JSON.stringify(OFD_ALL))));
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    host: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

// A gtin two colors share: the dialog asks which one; the picked color is made in the Catalog.
test("scan: a shared gtin asks which color, and the picked one is made in the Catalog", async ({
  page,
  app,
}) => {
  const stub = await ofdStub();
  try {
    await app.api("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await scan(page, "6977252400022");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Which one is it?");
    await dialog.getByRole("radio").nth(1).check();
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("row").filter({ hasText: "Grey" })).toHaveCount(1);
    await page.getByRole("button", { name: "Save 1 spool" }).click();
    await expect(page).toHaveURL(/\/filament(\?.*)?$/);
    const [spool] = (
      await app.api<{ items: { colorId: string | null }[] }>("GET", "/api/filament/spools")
    ).items;
    expect(spool.colorId).toBeTruthy();
    const codes = await app.api<{ kind: string; code: string }[]>(
      "GET",
      `/api/filament-codes?colorId=${spool.colorId}`,
    );
    // The barcode is stored as 14 digits (ADR-0029): the scanned gtin padded with a zero.
    expect(codes.some((c) => c.kind === "gtin" && c.code === "06977252400022")).toBe(true);
  } finally {
    await stub.close();
  }
});

// A code found nowhere: the New spool window opens with it; the fold finds the color by brand and
// filament code, and the next scan of the scanned code finds it in the Catalog.
test("scan: a code not found is identified once, and the next scan finds it", async ({
  page,
  app,
}) => {
  const stub = await ofdStub();
  try {
    const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    // The stub's copy (its version is newer than the bundled one), and its brand imported: the
    // colors carry the source, as a sync would (Step 52's link keys on it; the scan's own save
    // makes no snapshot of its own).
    await app.api("POST", `/api/catalog/filament-databases/${id}/refresh`);
    await app.api("POST", `/api/import/catalog/${id}`, {
      brands: [],
      filamentBrands: ["Bambu Lab"],
    });
    await scan(page, "6977252427500");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("New spool");
    // Typed as 13 digits, stored as 14, shown as 13 (ADR-0029).
    await expect(dialog.getByLabel("Barcode", { exact: true })).toHaveValue("6977252427500");
    await expect(
      dialog.getByText(
        "Nothing has this code yet. Fill in the spool once; the next scan finds it.",
      ),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Find the color instead" }).click();
    // The window has a Brand and a Name of its own: the fold's are inside its region.
    const find = page.getByRole("region", { name: "Find the color instead" });
    await pick(find.getByRole("combobox", { name: "Brand" }), "Bambu Lab");
    await find.getByLabel("Filament code", { exact: true }).fill("11204");
    await find.getByRole("button", { name: "Find", exact: true }).click();
    await addFound(page);
    await expect(page.getByRole("row").filter({ hasText: "Plum" })).toHaveCount(1);
    await page.getByRole("button", { name: "Save 1 spool" }).click();
    await expect(page).toHaveURL(/\/filament(\?.*)?$/);
    // The next scan of the same code: the Catalog has it now, the line comes at once.
    await scan(page, "6977252427500");
    await expect(page.getByRole("row").filter({ hasText: "Plum" })).toHaveCount(1);
    // The color the database made has its page there (Step 52).
    await page.goto("/catalog/filament#filament-colors");
    await page.getByRole("link", { name: "Plum" }).click();
    const link = page.getByRole("link", { name: "View this color in Open Filament Database" });
    await expect(link).toHaveAttribute("href", /\/brands\/bambu-lab\/pla\/matte\/plum$/);
  } finally {
    await stub.close();
  }
});

// A barcode no database holds: the in-store range (prefix 2), which no product gets. A real one
// can appear in the bundled copy at any release.
const UNKNOWN_GTIN = "2000000000015";

// Step 5: an unknown barcode opens the New spool window with its barcode; its Add puts the line in
// the list, the same code again asks for one more spool, and after the save the next scan finds it.
test("scan: an unknown code opens the New spool window with its barcode", async ({ page }) => {
  await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  await scan(page, UNKNOWN_GTIN);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("New spool");
  await expect(dialog.getByLabel("Barcode", { exact: true })).toHaveValue(UNKNOWN_GTIN);
  // Cancel adds no line and keeps what was typed in the Code field.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("row")).toHaveCount(0);
  await expect(page.getByLabel("Enter barcode manually", { exact: true })).toHaveValue(
    UNKNOWN_GTIN,
  );
  // Filled in and added: the line has the code.
  await scan(page, UNKNOWN_GTIN);
  await pick(dialog.getByRole("combobox", { name: "Material" }), "PLA");
  // The fold's pick form also has a Name: the window's is its textbox.
  await dialog.getByRole("textbox", { name: "Name", exact: true }).fill("Test name");
  await dialog.getByLabel("Color name", { exact: true }).fill("Teal");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Teal" });
  await expect(row).toHaveCount(1);
  // The same code again asks for one more spool, not for everything again.
  await scan(page, UNKNOWN_GTIN);
  await expect(dialog).toContainText("This code is already in the list. Add one more spool?");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(row.getByLabel("Quantity", { exact: true })).toHaveValue("2");
  // The save keeps the code: the next scan finds the color at once.
  await page.getByRole("button", { name: "Save 2 spools" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  await scan(page, UNKNOWN_GTIN);
  await expect(page.getByRole("row").filter({ hasText: "Teal" })).toHaveCount(1);
});

// Search with nothing typed opens the New spool window to find the color by hand: the fold is open,
// with no code in Barcode, and the line it adds has none.
test("scan: Search with no barcode opens the window to find the color by its filament code", async ({
  page,
  app,
}) => {
  const stub = await ofdStub();
  try {
    const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await app.api("POST", `/api/catalog/filament-databases/${id}/refresh`);
    await scan(page, "");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("New spool");
    await expect(dialog.getByLabel("Barcode", { exact: true })).toHaveValue("");
    await expect(dialog.getByText("Nothing has this code yet.")).toHaveCount(0);
    const find = page.getByRole("region", { name: "Find the color", exact: true });
    const article = find.getByLabel("Filament code", { exact: true });
    await expect(article).toBeVisible();
    // The database is on, though no lookup has said so yet.
    await expect(find.getByText("Add the Open Filament Database")).toHaveCount(0);
    // A price typed before the find stays.
    await dialog.getByLabel("Price paid", { exact: true }).fill("19.5");
    await pick(find.getByRole("combobox", { name: "Brand" }), "Bambu Lab");
    await article.fill("11204");
    await find.getByRole("button", { name: "Find", exact: true }).click();
    await expect(dialog.getByRole("status")).toContainText("The fields are filled in.");
    // Nothing is added yet: the fields can be changed first, and Add makes the line.
    await expect(page.locator("tbody tr")).toHaveCount(0);
    await expect(dialog.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Matte");
    await expect(dialog.getByLabel("Price paid", { exact: true })).toHaveValue("19.5");
    await dialog.getByLabel("Initial weight (g)", { exact: true }).fill("750");
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("row").filter({ hasText: "Plum" })).toContainText("750 g");
    await expect(page.getByRole("row").filter({ hasText: "Plum" })).toHaveCount(1);
    await expect(dialog).toHaveCount(0);
    const saved = page.waitForRequest((r) => r.url().endsWith("/api/filament/spools/batch"));
    await page.getByRole("button", { name: "Save 1 spool" }).click();
    expect((await saved).postDataJSON().lines[0].code).toBeUndefined();
    await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  } finally {
    await stub.close();
  }
});

// A filament code two colors share: the window lists them, and the picked one fills the fields.
test("scan: Find lists the colors that share a filament code, and the pick fills the window", async ({
  page,
  app,
}) => {
  const first = await seedColor(app.api);
  const { nameId } = await app.api<{ nameId: string }>("GET", `/api/filament-colors/${first.id}`);
  const second = await app.api<{ id: string }>("POST", "/api/filament-colors", {
    nameId,
    colorName: "Moss",
    colorHex: "#4a5d23",
  });
  for (const { id } of [first, second])
    await app.api("POST", "/api/filament-codes", { colorId: id, kind: "article", code: "77001" });
  await scan(page, "");
  const dialog = page.getByRole("dialog");
  const find = page.getByRole("region", { name: "Find the color", exact: true });
  await pick(find.getByRole("combobox", { name: "Brand" }), "Acme");
  await find.getByLabel("Filament code", { exact: true }).fill("77001");
  await find.getByRole("button", { name: "Find", exact: true }).click();
  await find.getByRole("radio", { name: /Moss/ }).check();
  await find.getByRole("button", { name: "Use this color" }).first().click();
  await expect(dialog.getByLabel("Color name", { exact: true })).toHaveValue("Moss");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "Moss" })).toHaveCount(1);
});

// Suggest to the database (Step 26b): a code the copy lacks offers the action; the dialog shows the
// public notice and the details, the editor page's link, and pressing it marks the code suggested.
test("scan: suggest to the database opens its editor page and marks the code", async ({
  page,
  app,
}) => {
  const stub = await ofdStub();
  try {
    await app.api("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await scan(page, UNKNOWN_GTIN);
    const win = page.getByRole("dialog");
    await expect(win.getByLabel("Barcode", { exact: true })).toHaveValue(UNKNOWN_GTIN);
    await win.getByRole("button", { name: "Find the color instead" }).click();
    const find = page.getByRole("region", { name: "Find the color instead" });
    await pick(find.getByRole("combobox", { name: "Brand" }), "Bambu Lab");
    await find.getByLabel("Filament code", { exact: true }).fill("11204");
    await find.getByRole("button", { name: "Find", exact: true }).click();
    await addFound(page);
    const row = page.getByRole("row").filter({ hasText: "Plum" });
    await expect(row).toHaveCount(1);
    const suggest = row.getByRole("button", { name: "Suggest to the database", exact: true });
    await expect(suggest).toBeVisible();
    await suggest.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Contributions to the Open Filament Database are public.");
    // The details: the barcode as printed and the color's hex.
    const details = dialog.getByLabel("Details to copy");
    await expect(details).toHaveValue(new RegExp(`Barcode: ${UNKNOWN_GTIN}`));
    await expect(details).toHaveValue(/Color: #950051/);
    const link = dialog.getByRole("link", { name: "Open the database" });
    // The stub's slugs: brand "bambu-lab", material "pla", name "matte", color "plum".
    await expect(link).toHaveAttribute(
      "href",
      "https://openfilamentdatabase.org/brands/bambu-lab/pla/matte/plum",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noreferrer");
    // Pressing it answers the page locally (never the real site), marks the code and closes.
    await page.route("https://openfilamentdatabase.org/**", (r) =>
      r.fulfill({ status: 200, body: "" }),
    );
    await link.click();
    await expect(dialog).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Suggest to the database" })).toHaveCount(0);
    await page.getByRole("button", { name: "Save 1 spool" }).click();
    await expect(page).toHaveURL(/\/filament(\?.*)?$/);
    const [spool] = (await app.api<{ items: { colorId: string }[] }>("GET", "/api/filament/spools"))
      .items;
    // The barcode is stored as 14 digits (ADR-0029); the save stamped it suggested.
    const codes = await app.api<{ kind: string; code: string; suggestedAt: string | null }[]>(
      "GET",
      `/api/filament-codes?colorId=${spool.colorId}`,
    );
    expect(codes.find((c) => c.code === `0${UNKNOWN_GTIN}`)?.suggestedAt).toBeTruthy();
    // On the color's page the barcode shows "Suggested on …" and no longer offers the action
    // (the color's other code, the filament code, is untouched).
    await page.goto(`/filament/colors/${spool.colorId}/edit`);
    const codeRow = page.getByRole("row").filter({ hasText: UNKNOWN_GTIN });
    await expect(codeRow).toContainText(/Suggested on/);
    await expect(codeRow.getByRole("button", { name: "Suggest to the database" })).toHaveCount(0);
  } finally {
    await stub.close();
  }
});

// Offline: the action isn't offered (there is no connection to suggest from).
test("scan: offline, the suggest action isn't offered", async ({ page, app }) => {
  const stub = await ofdStub();
  try {
    await app.api("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await scan(page, UNKNOWN_GTIN);
    const win = page.getByRole("dialog");
    await expect(win.getByLabel("Barcode", { exact: true })).toHaveValue(UNKNOWN_GTIN);
    await win.getByRole("button", { name: "Find the color instead" }).click();
    const find = page.getByRole("region", { name: "Find the color instead" });
    await pick(find.getByRole("combobox", { name: "Brand" }), "Bambu Lab");
    await find.getByLabel("Filament code", { exact: true }).fill("11204");
    await find.getByRole("button", { name: "Find", exact: true }).click();
    await addFound(page);
    await expect(page.getByRole("row").filter({ hasText: "Plum" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Suggest to the database" })).toBeVisible();
    // Offline: the next render reads navigator.onLine, and the action is gone (no reload: the
    // page itself is served from the local server).
    await page.context().setOffline(true);
    await page.getByLabel("Enter barcode manually", { exact: true }).fill(" ");
    await expect(page.getByRole("button", { name: "Suggest to the database" })).toHaveCount(0);
    await page.context().setOffline(false);
  } finally {
    await stub.close();
  }
});

const PASSWORD = "correct horse";
// The seeded Editor role (migration 0086).
const EDITOR = "00000000-0000-4000-8000-000000000002";

/** Sets up the admin, adds an Editor and signs in as it. */
const asEditor = async (page: Page) => {
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: PASSWORD },
  });
  await page.request.post("/api/users", {
    data: {
      displayName: "Eva Editor",
      email: "eva@example.com",
      password: PASSWORD,
      roleId: EDITOR,
    },
  });
  await page.context().clearCookies();
  await page.request.post("/api/auth/login", {
    data: { email: "eva@example.com", password: PASSWORD },
  });
};

// An Editor without the right to manage: the window says nobody can add the color, and its Add
// saves the spool without one.
test("scan: an editor adds a spool without a color when nothing fits", async ({ page }) => {
  // The material in no-users mode, before the accounts exist.
  await page.request.post("/api/filament-materials", { data: { name: "PLA" } });
  await asEditor(page);
  await scan(page, "6977252427500");
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText(
      "Nobody can add this color without the right to manage the Catalog. You can still add the spool: its code won't be remembered.",
    ),
  ).toBeVisible();
  await pick(dialog.getByRole("combobox", { name: "Material" }), "PLA");
  await dialog.getByRole("textbox", { name: "Name", exact: true }).fill("Test name");
  await dialog.getByLabel("Color name", { exact: true }).fill("Teal");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Teal" });
  await expect(row).toHaveCount(1);
  // The line edits like any other before the save.
  await row.getByRole("button", { name: "Edit Test name · Teal" }).click();
  await dialog.getByLabel("Initial weight (g)", { exact: true }).fill("750");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row).toContainText("750 g");
  await page.getByRole("button", { name: "Save 1 spool" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  const list = await page.request
    .get("/api/filament/spools")
    .then(
      (r) => r.json() as Promise<{ items: { colorId: string | null; initialGrams: number }[] }>,
    );
  expect(list.items).toHaveLength(1);
  expect(list.items[0].colorId).toBeNull();
  expect(list.items[0].initialGrams).toBe(750);
});

// Without the database: the window's fold offers to add it (with the right) or asks an administrator.
test("scan: without the database the window offers to add it", async ({ page }) => {
  await scan(page, "6977252427500");
  await page.getByRole("dialog").getByRole("button", { name: "Find the color instead" }).click();
  const find = page.getByRole("region", { name: "Find the color instead" });
  await expect(
    find.getByText("Add the Open Filament Database to find the codes of most brands."),
  ).toBeVisible();
  const link = find.getByRole("link", { name: "Add it in Integrations", exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/settings/integrations#ofd");
  // An editor is asked instead.
  await asEditor(page);
  await scan(page, "6977252427500");
  await page.getByRole("dialog").getByRole("button", { name: "Find the color instead" }).click();
  const editorFind = page.getByRole("region", { name: "Find the color instead" });
  await expect(
    editorFind.getByText("Ask an administrator to add the Open Filament Database integration."),
  ).toBeVisible();
  await expect(editorFind.getByRole("link", { name: "Add it in Integrations" })).toHaveCount(0);
});

// A barcode whose check digit is wrong: the message under the field.
test("scan: a wrong check digit says so", async ({ page }) => {
  await scan(page, "6977252427501");
  await expect(page.getByText("This barcode's check digit is wrong.")).toBeVisible();
});

// The list lives in the browser: a reload keeps it.
test("scan: the list survives a reload", async ({ page, app }) => {
  await seedColor(app.api);
  await scan(page, "6977252427500");
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row").filter({ hasText: "Plum" })).toHaveCount(1);
});

// The default fields: the first card of the page, closed; what's typed survives a reload, and
// Clear list empties them with the list.
test("scan: the default fields come first, survive a reload and go with Clear list", async ({
  page,
  app,
}) => {
  await seedColor(app.api);
  await scan(page, "6977252427500");
  const fold = page.getByRole("button", { name: "Default fields for bulk add" });
  // The first card: above the barcode form.
  const foldBox = await fold.boundingBox();
  const codeBox = await page.getByLabel("Enter barcode manually", { exact: true }).boundingBox();
  expect(foldBox !== null && codeBox !== null && foldBox.y < codeBox.y).toBe(true);
  // Closed at first: its fields are not shown.
  await expect(page.getByLabel("Location", { exact: true })).toBeHidden();
  await fold.click();
  await page.getByLabel("Location", { exact: true }).fill("Shelf A");
  await page.reload();
  await fold.click();
  await expect(page.getByLabel("Location", { exact: true })).toHaveValue("Shelf A");
  await page.getByRole("button", { name: "Clear list" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("row")).toHaveCount(0);
  await expect(page.getByLabel("Location", { exact: true })).toHaveValue("");
});

/** Three Catalog colors of "PLA Basic", each with its barcode. */
const seedThree = async (api: Api) => {
  const { brandId, materialId } = await seedFilament(api);
  const name = await api<{ id: string }>("POST", "/api/filament-names", {
    brandId,
    materialId,
    name: "PLA Basic",
  });
  for (const [colorName, colorHex, code] of [
    ["Plum", "#950051", "6977252427500"],
    ["Mint", "#9be2b5", "6977252427517"],
    ["Blue", "#0000ff", "6977252427524"],
  ] as const) {
    const color = await api<{ id: string }>("POST", "/api/filament-colors", {
      nameId: name.id,
      colorName,
      colorHex,
    });
    await api("POST", "/api/filament-codes", { colorId: color.id, kind: "gtin", code });
  }
};

// Step 6: tick two lines, edit them together, and the rest stay as they were; the save keeps it.
test("scan: bulk edit changes the ticked lines at once", async ({ page, app }) => {
  await seedThree(app.api);
  await scanLines(page, ["6977252427500", "6977252427517", "6977252427524"]);
  const rows = page.getByRole("row").filter({ hasText: "Acme" });
  await expect(rows).toHaveCount(3);
  await rows.filter({ hasText: "Plum" }).getByRole("checkbox").check();
  await rows.filter({ hasText: "Mint" }).getByRole("checkbox").check();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Bulk edit…" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Bulk edit 2 rows");
  // Every field says "Don't change", and no value control is shown.
  const combos = dialog.getByRole("combobox");
  const n = await combos.count();
  for (let i = 0; i < n; i += 1) await expect(combos.nth(i)).toHaveValue("Don't change");
  await expect(dialog.getByLabel("Value for Price paid", { exact: true })).toHaveCount(0);
  // Price and Purchased on Set a value; Apply.
  await pick(dialog.getByRole("combobox", { name: "Price paid", exact: true }), "Set a value");
  await dialog.getByLabel("Value for Price paid", { exact: true }).fill("15");
  await pick(dialog.getByRole("combobox", { name: "Purchased", exact: true }), "Set a value");
  await dialog.getByLabel("Value for Purchased", { exact: true }).fill("2026-02-10");
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("2 rows changed.")).toBeVisible();
  // The third line is as it was, and the two keep their names.
  const blue = page.getByRole("row").filter({ hasText: "Blue" });
  await expect(blue).toContainText("Acme · PLA Basic · Blue");
  await expect(blue.getByLabel("Price", { exact: true })).toHaveValue("");
  await expect(page.getByRole("row").filter({ hasText: "Plum" })).toContainText(
    "Acme · PLA Basic · Plum",
  );
  await expect(page.getByRole("row").filter({ hasText: "Mint" })).toContainText(
    "Acme · PLA Basic · Mint",
  );
  await page.getByRole("button", { name: "Save 3 spools" }).click();
  await expect(page).toHaveURL(/\/filament(\?.*)?$/);
  const list = await app.api<{ items: { pricePaid: number | null; purchasedAt: string | null }[] }>(
    "GET",
    "/api/filament/spools",
  );
  expect(list.items).toHaveLength(3);
  const priced = list.items.filter((s) => s.pricePaid === 1500);
  expect(priced).toHaveLength(2);
  for (const spool of priced) expect(spool.purchasedAt).toBe("2026-02-10T12:00:00.000Z");
  expect(list.items.some((s) => s.pricePaid === null)).toBe(true);
});

// Step 6: the ticked lines go together after a question, and select all ticks every line.
test("scan: Delete 2 drops the ticked lines, and select all ticks every line", async ({
  page,
  app,
}) => {
  await seedThree(app.api);
  await scanLines(page, ["6977252427500", "6977252427517", "6977252427524"]);
  const rows = page.getByRole("row").filter({ hasText: "Acme" });
  await rows.filter({ hasText: "Plum" }).getByRole("checkbox").check();
  await rows.filter({ hasText: "Mint" }).getByRole("checkbox").check();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete 2" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete 2 lines from the list?");
  await expect(dialog).toContainText(
    "These lines aren't saved yet. Your spools and the Catalog don't change.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(rows).toHaveCount(1);
  // Select all ticks every line (the visible select-all: the header's in a line list).
  await page
    .getByLabel("Select all matching rows, on every page")
    .filter({ visible: true })
    .first()
    .check();
  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "Blue" }).getByRole("checkbox"),
  ).toBeChecked();
});

// The row's trash icon drops the line at once, without a question.
test("scan: the Remove icon drops the line", async ({ page, app }) => {
  await seedColor(app.api);
  await scan(page, "6977252427500");
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  await row.getByRole("button", { name: "Remove Acme · PLA Basic · Plum" }).click();
  await expect(page.getByRole("row")).toHaveCount(0);
});

// At 390 px the page does not scroll sideways.
test("scan: no sideways scroll at 390 px", async ({ page, app }) => {
  await seedColor(app.api);
  await page.setViewportSize({ width: 390, height: 900 });
  await scan(page, "6977252427500");
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});

// Take a photo and Upload a photo (Step 25): a picture of the box's Code 128 adds its line, as typing it does.
test("scan: a photo of the barcode adds the line", async ({ page, app }) => {
  await seedColor(app.api);
  // The writer lives in the web app's dependencies; its wasm loads from node_modules.
  const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
  const writer = web("zxing-wasm/writer");
  const wasm = readFileSync(web.resolve("zxing-wasm/writer/zxing_writer.wasm"));
  writer.prepareZXingModule({ overrides: { wasmBinary: wasm } });
  const out = await writer.writeBarcode("6977252427500", { format: "Code128", scale: 3 });
  const file = test.info().outputPath("code128.png");
  writeFileSync(file, Buffer.from(await (out.image as Blob).arrayBuffer()));
  await page.goto("/filament/spools/scan");
  await expect(page.getByRole("button", { name: "Upload a photo" })).toBeVisible();
  // The three buttons, the field and Search sit on one line on a desktop.
  const top = async (name: string) =>
    (await page.getByRole("button", { name, exact: true }).boundingBox())?.y;
  const row1 = await top("Scan with camera");
  expect(await top("Take a photo")).toBe(row1);
  expect(await top("Upload a photo")).toBe(row1);
  expect(await top("Search")).toBe(row1);
  // On a phone the field goes under the buttons.
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await top("Search")).toBeGreaterThan((await top("Upload a photo")) ?? Infinity);
  await page.setViewportSize({ width: 1280, height: 720 });
  // Each button opens its own file input; only Take a photo's asks a phone for its camera.
  const pick = async (name: string) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name }).click();
    return chooser;
  };
  const take = await pick("Take a photo");
  expect(await take.element().getAttribute("capture")).toBe("environment");
  await take.setFiles(file);
  const row = page.getByRole("row").filter({ hasText: "Plum" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Acme · PLA Basic · Plum");
  // The same picture uploaded is read too: its code is in the list already.
  const upload = await pick("Upload a photo");
  expect(await upload.element().getAttribute("capture")).toBeNull();
  await upload.setFiles(file);
  await expect(
    page.getByText("This code is already in the list. Add one more spool?"),
  ).toBeVisible();
});

test("scan: an address that isn't secure offers the two photo buttons, not the live camera", async ({
  page,
  app,
}) => {
  void app;
  await page.addInitScript(() =>
    Object.defineProperty(window, "isSecureContext", { value: false }),
  );
  await page.goto("/filament/spools/scan");
  await expect(page.getByRole("button", { name: "Take a photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload a photo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Scan with camera" })).toHaveCount(0);
});
