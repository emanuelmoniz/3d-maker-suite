import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { type Api, hasHorizontalScroll, seedFilament } from "./helpers.ts";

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

/** Opens the scan page and adds one code through the field's Add button. */
const scan = async (page: Page, code: string) => {
  await page.goto("/filament/spools/scan");
  await page.getByLabel("Code", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Add", exact: true }).click();
};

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
  await expect(row.getByRole("spinbutton")).toHaveValue("2");
  // The shared fields, then one save: back on Filament with the toast and the spools.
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
  await row.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Color name", { exact: true }).fill("Deep purple");
  await dialog.getByLabel("Initial weight (g)", { exact: true }).fill("750");
  await dialog.getByLabel("Save to the Catalog too").uncheck();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row).toContainText("Acme · PLA Basic · Deep purple");
  await expect(row).toContainText("750 g");
  // A second Edit opens on the change; saving it untouched keeps it.
  await row.getByRole("button", { name: "Edit" }).click();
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

// A stub of the database's public files (Step 22d): the e2e servers never call the real API.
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
  ],
  variants: [{ id: "v1", name: "Plum", slug: "plum", filament_id: "f1", color_hex: "#950051" }],
  sizes: [
    {
      variant_id: "v1",
      filament_weight: 1000,
      spool_refill: false,
      gtin: "06977252400022",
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

// The database's color: saved, it is made in the Catalog with its codes.
test("scan: the database's color is made in the Catalog with its codes", async ({ page, app }) => {
  const stub = await ofdStub();
  try {
    await app.api("POST", "/api/integrations", {
      adapterId: "ofd",
      config: { host: stub.host },
    });
    await scan(page, "6977252400022");
    // One line (the quantity field is there); its color is the database's.
    await expect(page.getByRole("spinbutton").first()).toBeVisible();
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
    expect(codes.some((c) => c.kind === "gtin" && c.code === "06977252400022")).toBe(true);
  } finally {
    await stub.close();
  }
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

// At 390 px the page does not scroll sideways.
test("scan: no sideways scroll at 390 px", async ({ page, app }) => {
  await seedColor(app.api);
  await page.setViewportSize({ width: 390, height: 900 });
  await scan(page, "6977252427500");
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});
