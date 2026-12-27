import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./fixtures.ts";
import { addRoots, hasHorizontalScroll, seedPrinter } from "./helpers.ts";

const VIEWPORTS = [
  { width: 375, height: 800 },
  { width: 1440, height: 900 },
];

for (const viewport of VIEWPORTS) {
  test(`project detail: no folder hides the Files card at ${viewport.width}px`, async ({
    page,
    app,
  }) => {
    const p = await app.api<{ id: string }>("POST", "/api/projects", { name: "No Folder" });
    await page.setViewportSize(viewport);
    await page.goto(`/projects/${p.id}`);
    await expect(page.getByRole("heading", { name: "No Folder" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Files" })).toHaveCount(0);
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  test(`project detail: no prints hides the Prints card at ${viewport.width}px`, async ({
    page,
    app,
  }) => {
    const root = join(app.dataDir, "models");
    mkdirSync(root, { recursive: true });
    await addRoots(app.api, root);
    const p = await app.api<{ id: string }>("POST", "/api/projects", {
      name: "No Prints",
      createFolder: true,
    });
    await page.setViewportSize(viewport);
    await page.goto(`/projects/${p.id}`);
    await expect(page.getByRole("region", { name: "Prints" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Files" })).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  test(`project detail: no 3D file drops the preview and moves the printed cost card to the left at ${viewport.width}px`, async ({
    page,
    app,
  }) => {
    const root = join(app.dataDir, "models");
    mkdirSync(root, { recursive: true });
    await addRoots(app.api, root);
    const p = await app.api<{ id: string }>("POST", "/api/projects", {
      name: "No Model",
      createFolder: true,
    });
    const printer = await seedPrinter(app.api);
    await app.api("POST", "/api/prints", {
      printerId: printer.id,
      projectId: p.id,
      startedAt: new Date().toISOString(),
      usages: [],
      title: "Calibration",
      outcome: "success",
    });

    await page.setViewportSize(viewport);
    await page.goto(`/projects/${p.id}`);
    const cost = page.getByRole("heading", { name: "Cost of printed copies" });
    await expect(cost).toBeVisible();
    await expect(page.getByRole("img", { name: "No Model", exact: true })).toHaveCount(0);
    if (viewport.width >= 1024) {
      const box = await cost.boundingBox();
      const half = viewport.width / 2;
      expect(box?.x ?? half).toBeLessThan(half);
    }
    expect(await hasHorizontalScroll(page)).toBe(false);
  });
}

// The project page's cards, in the order they draw: their space comes from the page's container
// (`grid grid-cols-1 gap-6`), never from a card's own margin. A card that draws nothing leaves
// no gap, so these four are always the neighbours here.
const CARDS = ["Project info", "Prints", "Saved quotes", "Files"];

for (const width of [375, 1440]) {
  test(`project page: the cards are 24 px apart at ${width}px`, async ({ page, app }) => {
    const root = join(app.dataDir, "root");
    const dir = join(root, "001_Bracket");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "README.md"), "# Bracket\n");
    await addRoots(app.api, root);
    const project = await app.api<{ id: string }>("POST", "/api/projects", {
      name: "Bracket",
      folderPath: dir,
    });
    await app.api("PATCH", `/api/projects/${project.id}`, {
      description: "A note about the bracket.",
    });
    const printer = await seedPrinter(app.api);
    await app.api("POST", "/api/prints", {
      printerId: printer.id,
      projectId: project.id,
      title: "Bracket v1",
      startedAt: "2026-12-01T10:00:00.000Z",
      outcome: "success",
      usages: [],
    });
    await app.api("POST", "/api/costs/quotes", {
      notes: "Bracket quote",
      projectIds: [project.id],
      form: {
        projectId: project.id,
        printerId: printer.id,
        plates: [
          {
            file: "bracket.3mf",
            plate: 1,
            printerId: printer.id,
            processPresetId: null,
            useDefaultProcessPreset: false,
            filaments: [],
            spools: [],
            slicerIntegrationId: null,
            result: null,
          },
        ],
      },
      cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
      quote: {
        unitCost: 2,
        labor: 0,
        failureMargin: 0,
        subtotal: 2,
        markup: 0,
        unitPrice: 2,
        quantity: 1,
        total: 2,
      },
    });

    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/projects/${project.id}`);

    const boxes = [];
    for (const name of CARDS) {
      // The card itself: a list's own region (its DataTable) shares the card's name.
      const box = await page.getByRole("region", { name, exact: true }).first().boundingBox();
      expect(box, name).not.toBeNull();
      boxes.push(box!);
    }
    for (let i = 0; i + 1 < boxes.length; i++) {
      const gap = boxes[i + 1].y - (boxes[i].y + boxes[i].height);
      expect(Math.abs(gap - 24), `${CARDS[i]} → ${CARDS[i + 1]}`).toBeLessThanOrEqual(1);
    }
  });
}
