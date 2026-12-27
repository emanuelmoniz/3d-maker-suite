import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { deflateSync } from "node:zlib";
import type { RootRescan } from "@3d-maker-suite/core";
import { expect, type Locator, type Page } from "@playwright/test";

export type Api = <T = unknown>(method: string, path: string, body?: unknown) => Promise<T>;

type RootSettings = {
  path: string;
  projectDepth: number;
  filesDepth: number | null;
  autoSlice: boolean;
  rescan?: RootRescan;
};
/** Project roots with the default settings (as `ROOT_DEFAULTS` in core), as `savedRoots` reads them. */
export const roots = (...paths: string[]): RootSettings[] =>
  paths.map((path) => ({ path, projectDepth: 1, filesDepth: null, autoSlice: true }));

/** Adds project roots (a path, or a path with its settings), in order. */
export async function addRoots(api: Api, ...add: (string | Partial<RootSettings>)[]) {
  for (const r of add) await api("POST", "/api/roots", typeof r === "string" ? { path: r } : r);
}

/** The project roots as saved, in the shape of `roots`. */
export const savedRoots = async (api: Api) =>
  (await api<RootSettings[]>("GET", "/api/roots")).map(
    ({ path, projectDepth, filesDepth, autoSlice }) => ({
      path,
      projectDepth,
      filesDepth,
      autoSlice,
    }),
  );

/** A page's statuses other than its Save bar's, for `getByRole("status").filter(...)`. */
export const notSaveBar = { hasNotText: /^(Unsaved changes|No changes|Saved)$/ };

/** The admin, signed in, with the hub and logging on so that every settings tab shows. */
export async function asAdmin(page: Page) {
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: "correct horse" },
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true, logActive: true } });
}

/**
 * Presses the page's Save bar (6.4.0 Step 18b: settings and forms save only then) and waits until
 * nothing is left unsaved. `within`: where the bar is, when another Save is on the page.
 */
export async function saveChanges(page: Page, within: Page | Locator = page) {
  await within.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /^(Saved|No changes)$/ })).toBeVisible();
}

/** Opens every slicer card on the page (they start closed). */
export async function openIntegrationCards(page: Page) {
  const closed = page.locator(":is(h2, h3, h4) > button[aria-expanded=false]");
  await closed.first().waitFor();
  while (await closed.count()) await closed.first().click();
}

/** The Integrations page with every card open. */
export async function gotoIntegrations(page: Page) {
  await page.goto("/settings/integrations");
  await openIntegrationCards(page);
}

/**
 * Opens every card on a Catalog or Projects Sources or Consumers tab (they start closed). An
 * opened card stays open on that page for the rest of the test (the app remembers it).
 */
export async function openSources(page: Page) {
  await page.locator("li[aria-labelledby]").first().waitFor();
  const closed = page.locator("li[aria-labelledby] > div > div > h3 > button[aria-expanded=false]");
  while (await closed.count()) await closed.first().click();
}

/** The Sources tab an account's printers, prints or spools are set on (ADR-0021). */
export type SourcesTab = "printers" | "prints" | "filament";

/** Opens the Edit dialog of an account's line (`item`: "Printers", "Print history", "Spools"). */
export async function editLine(page: Page, tab: SourcesTab, item: string, nth = 0) {
  if (!page.url().endsWith(`/${tab}/settings/sources`)) await page.goto(`/${tab}/settings/sources`);
  await page
    .getByRole("button", { name: new RegExp(`^Edit ${item} from `) })
    .nth(nth)
    .click();
  return page.getByRole("dialog", { name: new RegExp(`^${item} from `) });
}

/** Opens the `⋯` of an account's line. */
export async function lineMenu(page: Page, item: string, nth = 0) {
  await page
    .getByLabel(new RegExp(`^More for ${item} from `))
    .nth(nth)
    .click();
}

/** The "Acme X1" printer model, created on first use. */
export const seedModel = async (api: Api) => {
  const found = await api<{ items: { id: string }[] }>(
    "GET",
    "/api/printer-models?model=Acme%20X1",
  );
  if (found.items[0]) return found.items[0];
  const brand = await api<{ id: string }>("POST", "/api/brands", { name: "Acme" });
  return api<{ id: string }>("POST", "/api/printer-models", { brandId: brand.id, model: "X1" });
};

export const seedPrinter = async (api: Api, name = "Test Printer") =>
  api<{ id: string }>("POST", "/api/printers", {
    name,
    modelId: (await seedModel(api)).id,
    state: "working",
  });

/** A project without a folder; a new print has to pick one. */
export const seedProject = (api: Api, name = "Test Project") =>
  api<{ id: string }>("POST", "/api/projects", { name });

let presets = 0;
/**
 * A preset as a slicer import leaves it (ADR-0020: no API makes one), written into the running
 * app's database: from `bambu-studio`'s system presets unless `values` names its `sourcePreset`.
 */
export function insertPreset<V extends Record<string, unknown>>(
  app: { dataDir: string },
  table: "machine_presets" | "process_presets" | "filament_presets",
  values: V,
): V & { id: string } {
  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    id: randomUUID(),
    sourcePreset: `bambu-studio:system/${values.name ?? "preset"} ${++presets}`,
    createdAt: now,
    updatedAt: now,
    ...(table === "filament_presets" && { name: "", densityGcm3: 1.24 }),
    ...values,
  };
  const columns = Object.keys(row).map((k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`));
  const db = new DatabaseSync(join(app.dataDir, "app.sqlite"), { timeout: 5000 });
  try {
    db.prepare(
      `insert into ${table} (${columns.join(", ")}) values (${columns.map(() => "?").join(", ")})`,
    ).run(...(Object.values(row) as (string | number | null)[]));
  } finally {
    db.close();
  }
  return row as V & { id: string };
}

/** The "Acme" brand and "PLA" material a spool or preset is of. Once per test. */
export const seedFilament = async (api: Api) => ({
  brandId: (await api<{ id: string }>("POST", "/api/filament-brands", { name: "Acme" })).id,
  materialId: (await api<{ id: string }>("POST", "/api/filament-materials", { name: "PLA" })).id,
});

/** The "Acme PLA Basic" filament preset with its brand and material. Once per test. */
export const seedPreset = async (app: { api: Api; dataDir: string }) =>
  insertPreset(app, "filament_presets", {
    ...(await seedFilament(app.api)),
    densityGcm3: 1.24,
    name: "Basic",
  });

/** A spool of the preset's filament: its brand and material, named "PLA Basic". */
export const filamentOf = (p: { brandId: string; materialId: string }) => ({
  brandId: p.brandId,
  materialId: p.materialId,
  name: "PLA Basic",
});

export const seedSpool = async (api: Api, grams = 1000) => {
  const preset = await seedFilament(api);
  return api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#ff0000",
    initialGrams: grams,
  });
};

/** Pages that must not scroll sideways at any viewport. */
export const ROUTES = [
  "/",
  "/printers",
  "/printers/new",
  "/printers/models/new",
  "/printers/accessories/new",
  "/printers/accessories",
  "/printers/maintenance",
  "/filament",
  "/filament/spools/new",
  "/prints",
  "/prints/new",
  "/projects",
  "/quotes",
  "/quotes/new",
  "/orders",
  "/orders/new",
  "/orders/settings",
  "/stats",
  "/alerts",
  "/quotes/settings",
  "/prints/settings",
  "/projects/settings",
  "/alerts/settings",
  "/printers/settings",
  "/printers/settings/sources",
  "/catalog/printers",
  "/catalog/filament",
  "/catalog/settings/sources",
  "/catalog/settings/consumers",
  "/settings/data/import",
  "/settings/data/export",
  "/settings",
  "/settings/integrations",
];

/** Picks an option in a Combobox: by its exact label, or by position (0 is the first option). */
export const pick = async (combo: Locator, option: string | number) => {
  await combo.click();
  // The open listbox's options, not those of native selects on the page.
  const options = combo.page().getByRole("listbox").getByRole("option");
  await (typeof option === "number"
    ? options.nth(option)
    : options.getByText(option, { exact: true })
  ).click();
};

/** Opens a list's **Filters & Order** card (Step 29 draws it above the list): clicks its toggle when closed. */
export async function openListBar(scope: Page | Locator) {
  // Waits for the toggle: the bar draws once the list's data has loaded.
  const toggle = scope
    .getByRole("button", { name: /^(Filters & Order|Filters|Order)( \(\d+\))?$/ })
    .first();
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
}

/**
 * Opens a list's filter (the **Filters & Order** card Step 29 draws above it): opens the card when
 * closed, presses the column's button and returns its open popover.
 */
export async function openFilter(scope: Page | Locator, column: string) {
  await openListBar(scope);
  const name = column.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await scope
    .getByRole("button", { name: new RegExp(`^Filter by ${name}`) })
    .first()
    .click();
  return scope.locator("[popover]:popover-open").first();
}

/** Types in a list's search box (the **Filters & Order** card opens it when closed). */
export async function searchList(scope: Page | Locator, column: string, text: string) {
  await openListBar(scope);
  await scope.getByRole("searchbox", { name: `Search by ${column}` }).fill(text);
}

/** Clears a list's filters (**Filters & Order** opens when closed, then **Clear**). */
export async function clearFilters(scope: Page | Locator) {
  await openListBar(scope);
  await scope.getByRole("button", { name: "Clear", exact: true }).click();
}

/**
 * Sets an `archivable` list's **Archived** filter (Step 9): opens it as `openFilter` does, picks
 * Not archived, Archived or All, and applies.
 */
export async function showArchived(
  scope: Page | Locator,
  choice: "Not archived" | "Archived" | "All",
) {
  const popover = await openFilter(scope, "Archived");
  await popover.getByRole("radio", { name: choice, exact: true }).check();
  await popover.getByRole("button", { name: "Apply" }).click();
  await expect(popover).toBeHidden();
}

/** Sorts a list through the **Filters & Order** card's Order combobox and its direction. */
export async function sortBy(
  scope: Page | Locator,
  column: string,
  dir: "ascending" | "descending",
) {
  await openListBar(scope);
  await pick(scope.getByRole("combobox", { name: "Order" }), column);
  const button = scope.getByRole("button", { name: /^(Ascending|Descending)$/ });
  // The button's label is the direction it is on, in capitals.
  if ((await button.getAttribute("aria-label"))?.toLowerCase() !== dir) await button.click();
}

/** Import review: ticks every row shown and opens the bulk form. */
export const openBulkEdit = async (page: Page) => {
  await page.getByRole("checkbox", { name: /^Select (all|the) / }).check();
  await page.getByRole("button", { name: "Bulk edit…" }).click();
  return page.getByRole("dialog");
};

export const hasHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

/** Visible controls that hang off the right edge (outside anything that scrolls on its own). */
export const offScreen = (page: Page) =>
  page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scrolls = (el: Element | null) => {
      for (; el && el !== document.body; el = el.parentElement) {
        const o = getComputedStyle(el).overflowX;
        if ((o === "auto" || o === "scroll") && el.scrollWidth > el.clientWidth) return true;
      }
      return false;
    };
    return [
      ...document.querySelectorAll<HTMLElement>(
        "a[href], button, input:not([type=hidden]), [role=combobox]",
      ),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > vw + 1 && !el.closest(".sr-only") && !scrolls(el);
      })
      .map(
        (el) =>
          `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`,
      );
  });

/** Opens the collapsible cards a spec names, if closed (some start open, e.g. the quote's project card). */
export const openSections = async (page: Page, ...names: string[]) => {
  for (const name of names) {
    // An uploaded file's heading ends with its plate count ("1 of 1 plate"), so match its start.
    const headings = page.getByRole("heading", { name, exact: !name.startsWith("(File) ") });
    // A card's title can change once its data loads (a project's name), so wait for it.
    await expect(headings.first()).toBeAttached();
    await expect
      .poll(async () => {
        for (let i = 0; i < (await headings.count()); i++) {
          const heading = headings.nth(i);
          if ((await heading.locator("button").getAttribute("aria-expanded")) === "false") {
            await heading.click();
            return false;
          }
        }
        return true;
      })
      .toBe(true);
  }
};

/** Opens every file and plate card; the file cards stand under **Defaults**, with no Files section (6.6.0 Step 30). */
export const expandPlates = async (within: Page | Locator) => {
  await within.getByRole("button", { name: "Expand all" }).click();
};

/** Adds one .3mf with the quote's Upload file row (Step 26b): pick it, set the number of prints, upload. */
export const uploadQuoteFile = async (
  page: Page,
  name: string,
  buffer: Buffer,
  prints?: number,
) => {
  const id = await page
    .getByRole("heading", { name: "Upload file", exact: true })
    .getAttribute("id");
  // The section's body: its fold button in the heading shares the title.
  const row = page.locator(`section[aria-labelledby="${id}"] .border-t`);
  // Disabled while the last file still uploads; that upload's end would clear this pick.
  const input = row.getByLabel("Select a 3MF file");
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name,
    mimeType: "application/octet-stream",
    buffer,
  });
  if (prints != null) await row.getByLabel("Nr. of prints", { exact: true }).fill(String(prints));
  await row.getByRole("button", { name: "Upload file", exact: true }).click();
  // The row empties once the file is on the quote.
  await expect(row.getByText("No file selected to upload")).toBeVisible();
};

/** Adds a file to a print setup with the picker: picks it by label, clicks Add (6.6.0 Step 4). */
export const addFile = async (within: Page | Locator, name: string) => {
  await pick(within.getByRole("combobox", { name: "Pick a file" }), name);
  // The picker is a group of its own, so another Add button on the page is not in the way.
  await within
    .getByRole("group", { name: "Pick a file", exact: true })
    .getByRole("button", { name: "Add", exact: true })
    .click();
};

/** A w×h gradient PNG, so the gallery has something to show. */
export const png = (hue: number) => {
  const [w, h] = [320, 240];
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = (hue + x) % 256;
      raw[o + 1] = (hue * 2 + y) % 256;
      raw[o + 2] = (hue * 3 + x + y) % 256;
    }
  const chunk = (type: string, data: Buffer) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, "latin1");
    data.copy(out, 8);
    let c = ~0;
    for (const b of out.subarray(4, 8 + data.length)) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    out.writeInt32BE(~c, 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

/** A project with a long name, 8 gallery images and a description that stresses the layout: a 200-char URL, a table and a code block. */
export const seedRichProject = async (api: Api, dataDir: string) => {
  const root = join(dataDir, "models");
  const dir = join(root, "Rich");
  mkdirSync(dir, { recursive: true });
  const images = Array.from({ length: 8 }, (_, i) => `image-${i + 1}.png`);
  for (const [i, n] of images.entries()) writeFileSync(join(dir, n), png(30 * i + 20));
  await addRoots(api, root);
  const project = await api<{ id: string }>("POST", "/api/projects", {
    name: "A project with a very long name that keeps going and going until it cannot fit a phone",
    folderPath: dir,
  });
  const description = [
    `https://example.com/${"long-path-segment/".repeat(12)}`,
    "",
    "| Part | Material | Weight | Print time | Notes |",
    "| --- | --- | --- | --- | --- |",
    "| Body | PLA | 120 g | 4 h | A long note that needs room to breathe on a narrow screen |",
    "",
    "```",
    `const line = "${"x".repeat(120)}";`,
    "```",
  ].join("\n");
  await api("PATCH", `/api/projects/${project.id}`, {
    description,
    gallery: { folders: [], images },
  });
  return project;
};
