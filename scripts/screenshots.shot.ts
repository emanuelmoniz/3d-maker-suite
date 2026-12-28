import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { expect, test } from "../e2e/fixtures.ts";
import {
  addRoots,
  expandPlates,
  filamentOf,
  insertPreset,
  openSources,
  png,
  seedModel,
  seedPreset,
  seedPrinter,
} from "../e2e/helpers.ts";
import { BUILT_IN_ROLE_IDS } from "../packages/core/src/schemas/roles.ts";

const IMAGES = "docs/images";

/**
 * A stub model server for the shots (ADR-0031): OpenAI-compatible, streaming `answer` in chunks.
 * The AI windows' screenshots show a real answer, without a model on the machine.
 */
async function modelServer(answer: string[]) {
  const server = createServer((req, res) => {
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("content-type", "text/event-stream");
    let i = 0;
    const send = () => {
      if (i < answer.length) {
        res.write(
          `data: ${JSON.stringify({ choices: [{ delta: { content: answer[i++] } }] })}\n\n`,
        );
        setTimeout(send, 30);
        return;
      }
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    };
    send();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

// The app's wide logo in the sidebar and on the sign-in card (Show the app name off), the same
// logo, size and place as the documentation site's (site/.vitepress/theme/custom.css). Set before
// any account exists, so it needs no session.
test.beforeEach(async ({ app }) => {
  await app.api("PATCH", "/api/preferences", { brandShowName: false });
});

test("README screenshots", async ({ page, app }) => {
  test.setTimeout(180_000);
  const type = await app.api<{ id: string }>("POST", "/api/maintenance/types", {
    name: "Clean nozzle",
    intervalDays: 10,
    warnLeadDays: 10,
  });
  const preset = await seedPreset(app);
  const spools: { id: string }[] = [];
  for (const [colorHex, colorName] of [
    ["#e53935", "Red"],
    ["#1e88e5", "Blue"],
    ["#43a047", "Green"],
  ]) {
    spools.push(
      await app.api<{ id: string }>("POST", "/api/filament/spools", {
        ...filamentOf(preset),
        colorHex,
        colorName,
        initialGrams: 1000,
        pricePaid: 2000,
      }),
    );
  }
  // Steps 20c and 66: the first spool is made from the Catalog's color, with a barcode and a
  // filament code, so the spool page and its form show the codes (spool.png, spool-edit).
  const catalogName = await app.api<{ id: string }>("POST", "/api/filament-names", {
    materialId: preset.materialId,
    name: "PLA Basic",
  });
  const catalogColor = await app.api<{ id: string }>("POST", "/api/filament-colors", {
    nameId: catalogName.id,
    colorName: "Red",
    colorHex: "#e53935",
  });
  await app.api("POST", "/api/filament-codes", {
    colorId: catalogColor.id,
    kind: "gtin",
    code: "69012345678908",
  });
  await app.api("POST", "/api/filament-codes", {
    colorId: catalogColor.id,
    kind: "article",
    code: "AC-PLA-RED-01",
  });
  await app.api("PATCH", `/api/filament/spools/${spools[0]?.id}`, { colorId: catalogColor.id });

  // Dragon is the fully set up project: a 3MF with a sliced plate, gallery images and prints.
  const root = join(app.dataDir, "models");
  const dragonDir = join(root, "Dragon");
  mkdirSync(dragonDir, { recursive: true });
  copyFileSync(
    join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"),
    join(dragonDir, "dragon.3mf"),
  );
  const images = ["front.png", "side.png", "top.png"];
  for (const [i, n] of images.entries()) writeFileSync(join(dragonDir, n), png(60 * i + 20));
  await addRoots(app.api, root);
  const dragon = await app.api<{ id: string; meta: { models: { plates: { index: number }[] }[] } }>(
    "POST",
    "/api/projects",
    { name: "Dragon", folderPath: dragonDir },
  );
  const mock = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    // A one-minute live print loop, so the dashboard shows one printing.
    config: { label: "Workshop", liveCycleSec: 60 },
    secrets: { token: "workshop" },
  });
  // Reads the account's name and email for its card.
  await app.api("POST", `/api/integrations/${mock.id}/test`);
  await app.api("PATCH", `/api/integrations/${mock.id}`, { slicerPath: process.execPath });
  await app.api("POST", "/api/integrations", { adapterId: "bambu-studio-server" });
  await app.api("PUT", `/api/projects/${dragon.id}/slicing`, {
    plates: [
      {
        file: "dragon.3mf",
        plate: dragon.meta.models[0]?.plates[0]?.index ?? 1,
        printerId: null, // no printer exists yet, so the file's own preset is used
        processPresetId: null,
        useDefaultProcessPreset: false,
        filaments: [],
        spools: [spools[0]?.id ?? null],
      },
    ],
  });
  await app.api("POST", `/api/projects/${dragon.id}/slicing/run`);
  await expect
    .poll(async () => {
      const s = await app.api<{ plates: { result: unknown }[] }>(
        "GET",
        `/api/projects/${dragon.id}/slicing`,
      );
      return s.plates.every((p) => p.result);
    })
    .toBe(true);
  await app.api("PATCH", `/api/projects/${dragon.id}`, {
    description: "A dragon that guards the desk. Printed in three colours, no supports.",
    gallery: { folders: [], images },
  });

  // Created after the slicing above: slicing falls back to the first printer, which has no preset.
  const printer = await seedPrinter(app.api, "Workshop X1");
  await seedPrinter(app.api, "Desk Mini");
  const ams = await app.api<{ id: string }>("POST", "/api/accessories", {
    name: "AMS",
    type: "AMS",
  });
  await app.api("POST", `/api/accessories/${ams.id}/installs`, {
    printerId: printer.id,
    installedAt: new Date().toISOString(),
  });
  await app.api("POST", "/api/accessories", { name: "Spare hotend 0.6", type: "Hotend" });
  // After the seeded printers, so they keep their numbers. Its live status is on the dashboard.
  await app.api("POST", `/api/integrations/${mock.id}/sync`, { type: "printers" });
  // The printer page shows the mock printer: its connection and the spool its slot reads.
  const printers = await app.api<{ items: { id: string; name: string }[] }>("GET", "/api/printers");
  const mockPrinter = printers.items.find((p) => p.name.includes("Mock printer"));

  const others = [
    await app.api<{ id: string }>("POST", "/api/projects", { name: "Desk organizer" }),
    await app.api<{ id: string }>("POST", "/api/projects", { name: "Planter" }),
  ];
  const projects = [dragon, ...others];
  const day = 86_400_000;
  let lastPrint = "";
  for (let i = 0; i < 18; i++) {
    const p = await app.api<{ id: string }>("POST", "/api/prints", {
      printerId: printer.id,
      projectId: projects[i % 3]?.id,
      title: `${["Dragon body", "Organizer tray", "Planter pot"][i % 3]} #${i + 1}`,
      startedAt: new Date(Date.now() - (18 - i) * day).toISOString(),
      durationSec: 3600 * (1 + (i % 5)),
      outcome: i % 7 === 6 ? "failed" : "success",
      usages: [{ spoolId: spools[i % 3]?.id, grams: 20 + ((i * 13) % 80) }],
    });
    lastPrint = p.id;
  }

  const client = await app.api<{ id: string }>("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911222333",
    email: "ana@example.com",
    vat: "PT123456789",
    addressLine1: "Rua das Flores 10",
    postalCode: "4050-262",
    city: "Porto",
    discounts: {
      production: { on: true, type: "percent", value: 10 },
      labour: { on: false, type: "percent", value: 0 },
    },
  });
  const vat = { id: "vat", name: "VAT", percent: 23 };
  await app.api("PATCH", "/api/preferences", { taxesEnabled: true, taxes: [vat] });
  const taxed = { on: true, tax: vat, included: false };
  const taxLine = { ...vat, included: false };
  const discount = { type: "percent", value: 10 };
  const quote = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
    projectIds: [dragon.id],
    clientId: client.id,
    // The page works these out again, to the same price as `quote` below.
    form: {
      minutes: 240,
      filaments: [{ label: "PLA", grams: 300, price: 20 }],
      quantity: 1,
      laborHours: 0.5,
      laborRate: 8,
      failureMarginPct: 10,
      markupPct: 66.67,
      discounts: { production: { on: true, ...discount }, labour: { ...discount, on: false } },
      taxes: { production: taxed, labour: taxed, other: taxed },
      // An added line of kind Other (6.5.0 Step 12b): no discount, the tax on other.
      overrides: { manual: [{ id: "gift-box", name: "Gift box", price: 3, kind: "other" }] },
    },
    cost: { material: 300, energy: 100, wear: 100, maintenance: 100, total: 600, unpricedGrams: 0 },
    // Margin and markup on the production cost only: 600 + 60 + 400 = 1060, 10 % off = 954.
    quote: {
      unitCost: 600,
      labor: 400,
      failureMargin: 60,
      subtotal: 1060,
      markup: 400,
      unitPrice: 1460,
      quantity: 1,
      total: 2034,
      production: [],
      lines: [
        { key: "production", kind: "production", unitPrice: 1060, quantity: 1 },
        { key: "gift-box", kind: "manual", target: "other", unitPrice: 300, quantity: 1 },
      ],
      laborTotal: 400,
      discounts: [{ target: "production", ...discount, amount: 106 }],
      tax: {
        net: 1654,
        lines: [
          { ...taxLine, target: "production", amount: 219 },
          { ...taxLine, target: "labour", amount: 92 },
          { ...taxLine, target: "other", amount: 69 },
        ],
      },
    },
  });
  const order = await app.api<{ id: string }>("POST", "/api/orders", {
    projectIds: [dragon.id],
    quoteId: quote.id,
    clientId: client.id,
    price: 1500,
  });
  await app.api("POST", "/api/alerts/evaluate");
  // The last 30 days, not "This month": the prints above span 18 days, so on the 1st of a month
  // the dashboard would show none.
  const { values } = await app.api<{
    values: { dashboardLayout: { settings: Record<string, unknown> }[] };
  }>("GET", "/api/preferences");
  await app.api("PATCH", "/api/preferences", {
    dashboardLayout: values.dashboardLayout.map((w) =>
      "metric" in w.settings ? { ...w, settings: { ...w.settings, period: "30" } } : w,
    ),
  });
  const alerts = await app.api<{ id: string }[]>("GET", "/api/alerts");
  const presetId = preset.id;
  // Publishing (6.9.0 Step 8): the module on and one listing of the dragon, for the list's shot.
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  await app.api("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [dragon.id],
  });
  // Two tags on the dragon, so its page shows the pills under the name (6.9.0 Step 12e).
  const dragonTags: string[] = [];
  for (const [name, color] of [
    ["Gift", "#e53935"],
    ["Desk", "#1e88e5"],
  ])
    dragonTags.push((await app.api<{ id: string }>("POST", "/api/tags", { name, color })).id);
  await app.api("PUT", `/api/tags/taggings/project/${dragon.id}`, { tagIds: dragonTags });

  const shots: [string, string][] = [
    ["dashboard", "/"],
    ["printers", "/printers"],
    ["printer", `/printers/${mockPrinter?.id ?? printer.id}`],
    ["accessory", `/printers/accessories/${ams.id}`],
    ["maintenance", "/printers/maintenance"],
    ["maintenance-type", `/maintenance/types/${type.id}`],
    ["filament", "/filament"],
    ["spool", `/filament/spools/${spools[0]?.id}`],
    ["filament-preset", `/catalog/filament-presets/${presetId}`],
    ["prints", "/prints"],
    ["print", `/prints/${lastPrint}`],
    ["projects", "/projects"],
    ["project", `/projects/${dragon.id}`],
    ["quotes", "/quotes"],
    ["quote", `/quotes/${quote.id}`],
    ["quote-new", "/quotes/new"],
    ["orders", "/orders"],
    ["order", `/orders/${order.id}`],
    ["publishing", "/publishing"],
    ["clients", "/clients"],
    ["client", `/clients/${client.id}`],
    ["stats", "/stats"],
    ["alerts", "/alerts"],
    ...(alerts[0] ? ([["alert", `/alerts/${alerts[0].id}`]] as [string, string][]) : []),
    ["import", "/settings/data/import"],
    ["settings", "/settings"],
    ["integrations", "/settings/integrations"],
  ];
  for (const [name, path] of shots) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("main")).toBeVisible();
    if (name === "project") await page.waitForTimeout(2000); // the 3D view fits its camera after it loads
    // The mock printer, part-way through its print (the server looks for live sources every 10 s).
    if (name === "dashboard")
      await expect(page.getByRole("progressbar", { name: "Print progress" })).toHaveAttribute(
        "aria-valuetext",
        /^Layer (2[0-9]|3[0-9]) of 50$/,
        { timeout: 90_000 },
      );
    await page.screenshot({ path: `${IMAGES}/${name}.png` });
  }

  // A print setup with its cards open (6.4.0 Step 23b): the picked spool's color beside the file's.
  await page.goto(`/projects/${dragon.id}/edit`);
  await page.getByRole("heading", { name: "Print setup", exact: true }).click();
  const setup = page.getByRole("region", { name: "Print setup" });
  await expandPlates(setup);
  await page.waitForLoadState("networkidle");
  await setup.screenshot({ path: `${IMAGES}/wiki-print-setup.png` });

  // The quote document (6.4.0 Step 22), made from the quote page with company details and a logo,
  // its first page drawn by pdf.js (no PDF viewer in headless Chromium).
  await app.api("PATCH", "/api/preferences", {
    companyName: "Maker Studio",
    companyAddressLine1: "12 Workshop Lane",
    companyPostalCode: "1000-001",
    companyCity: "Lisbon",
    companyCountry: "Portugal",
    companyEmail: "hello@example.com",
    companyPhone: "+351 210 000 000",
    companyVat: "PT500000000",
  });
  await page.request.put("/api/branding/company-logo", {
    headers: { "content-type": "image/svg+xml" },
    data: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64"><rect width="64" height="64" rx="14" fill="#2563eb"/><path d="M16 46V18l16 16 16-16v28" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><text x="76" y="41" font-size="22" font-weight="bold" fill="#1f2937">Maker Studio</text></svg>`,
  });
  await page.goto(`/quotes/${quote.id}`);
  const made = page.waitForEvent("download");
  await page.getByRole("button", { name: "Generate" }).click();
  const pdfPath = await (await made).path();
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(pdfPath)) }).promise;
  const first = await pdf.getPage(1);
  const viewport = first.getViewport({ scale: 1.6 });
  const drawn = pdf.canvasFactory.create(viewport.width, viewport.height) as {
    canvas: { toBuffer(type: string): Buffer };
  };
  await first.render({ canvas: drawn.canvas as never, viewport, background: "white" }).promise;
  writeFileSync(`${IMAGES}/quote-document.png`, drawn.canvas.toBuffer("image/png"));

  // Accounts: the admin is created in this browser, so the users list is shown signed in.
  const password = "correct horse";
  await page.request.post("/api/auth/setup", {
    data: { email: "ana@example.com", displayName: "Ana Pereira", password },
  });
  await page.request.post("/api/users", {
    data: {
      email: "eva@example.com",
      displayName: "Eva Editor",
      password,
      roleId: BUILT_IN_ROLE_IDS.editor,
    },
  });
  await page.goto("/settings/users");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/users.png` });
  await page.goto("/settings/users/roles");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/roles.png` });

  await page.goto("/account");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/my-account.png` });

  await page.context().clearCookies();
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/login.png` });
});

test("hub screenshots", async ({ page, app }) => {
  test.setTimeout(180_000);
  // A hub root with versions on, one paired workstation that saves a 3MF twice.
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Pereira", email: "ana@example.com", password: "correct horse" },
  });
  await page.request.patch("/api/preferences", {
    data: { hubEnabled: true, hubVersions: true, hubDefaultSyncMode: "all" },
  });
  const hubDir = join(app.dataDir, "hub-models");
  mkdirSync(hubDir, { recursive: true });
  const root = await page.request
    .post("/api/roots", { data: { path: hubDir } })
    .then((r) => r.json() as Promise<{ id: string }>);
  const { user } = await page.request
    .get("/api/auth/me")
    .then((r) => r.json() as Promise<{ user: { id: string } }>);
  const { code } = await page.request
    .post("/api/hub/pairing-codes", { data: { userId: user.id } })
    .then((r) => r.json() as Promise<{ code: string }>);
  // The hub's own version: an older one shows "update the connector" on the presets page.
  const connectorVersion: string = JSON.parse(readFileSync("package.json", "utf8")).version;
  const { token, deviceId } = await fetch(`${app.url}/api/hub/pair`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, name: "Desk PC", os: "win32", connectorVersion }),
  }).then((r) => r.json() as Promise<{ token: string; deviceId: string }>);
  // Its slicer, and User presets Share on (ADR-0021) while it's offline: online, the hub would ask
  // this stand-in first.
  await fetch(`${app.url}/api/hub/device/slicers`, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify([
      { id: "bambu-studio", version: "1", path: "C:/Studio/bambu-studio.exe", default: true },
    ]),
  });
  await page.request.patch(`/api/hub/devices/${deviceId}/slicers/bambu-studio`, {
    data: { user: { share: true } },
  });
  // Online = its event stream is open, as a running connector holds it (the stream stays open).
  const events = await fetch(`${app.url}/api/hub/events`, {
    headers: {
      authorization: `Bearer ${token}`,
      "x-connector-version": connectorVersion,
      "x-connector-os": "win32 x64",
    },
  });
  // Read the body, so the stream stays open until the test ends.
  void events.body?.getReader().read();
  const save = (body: Buffer, base: number) =>
    fetch(
      `${app.url}/api/hub/device/sync/roots/${root.id}/file?path=${encodeURIComponent("Vase/vase.3mf")}&base=${base}`,
      {
        method: "PUT",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/octet-stream",
          "x-file-sha256": createHash("sha256").update(body).digest("hex"),
        },
        body,
      },
    ).then((r) => r.json());
  const model = readFileSync(join(import.meta.dirname, "../packages/3mf/fixtures/multi_color.3mf"));
  await save(model, 0);
  await save(Buffer.concat([model, Buffer.from("\n")]), 1);
  await page.request.post("/api/projects/scan");
  await expect
    .poll(async () => (await page.request.get("/api/projects/scan")).json().then((s) => s.state))
    .toBe("idle");
  const { items } = await page.request
    .get("/api/projects")
    .then((r) => r.json() as Promise<{ items: { id: string; name: string }[] }>);
  const vase = items.find((p) => p.name === "Vase");
  if (!vase) throw new Error("the scan did not find the Vase project");

  await page.goto("/settings/hub");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("tbody").getByText("Online", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await page.screenshot({ path: `${IMAGES}/hub.png` });

  await page.goto(`/projects/${vase.id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Files", exact: true }).click();
  await expect(page.getByText(/Last saved by Ana Pereira on Desk PC/)).toBeVisible();

  await page.getByRole("button", { name: "Versions of vase.3mf" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/file-history.png` });

  // Slicer presets: three presets, shared the way the connector sends them.
  const device = (method: string, path: string, body: unknown) =>
    fetch(`${app.url}/api/hub/device${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  await page.goto("/catalog/settings/library");
  for (const [name, cost] of [
    ["Farm PLA", "20"],
    ["Eco PETG", "24"],
    ["Silk PLA", "28"],
  ]) {
    await device("PUT", "/presets", {
      library: "bambu-studio",
      kind: "filament",
      name,
      base: 1,
      text: JSON.stringify({ name, filament_cost: [cost] }),
    });
  }
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Farm PLA")).toBeVisible();
  await page.screenshot({ path: `${IMAGES}/presets.png` });
});

// Every screen of the wiki's route map (packages/core/src/wikiRoutes.ts) that the README shots above
// do not cover: forms, settings tabs, catalog, presets, import and export, logs, the machine page.
// Files are named `wiki-<screen>.png`. Demo data only.
test("wiki screenshots", async ({ page, app }) => {
  test.setTimeout(300_000);
  const api = app.api;
  // Steps 46b and 46f: the Logs shot's statistics show figures, so the calls below are stored.
  await api("PATCH", "/api/preferences", {
    logActive: true,
    logLevels: ["info", "success", "warn", "error"],
  });
  const preset = await seedPreset(app);
  const spool = await api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#e53935",
    colorName: "Red",
    initialGrams: 1000,
    pricePaid: 2000,
  });
  // Steps 20c and 66: the spool is made from the Catalog's color, with a barcode and a filament
  // code, so the spool page and its form (spool-edit) show the codes.
  const catalogName = await api<{ id: string }>("POST", "/api/filament-names", {
    materialId: preset.materialId,
    name: "PLA Basic",
  });
  const catalogColor = await api<{ id: string }>("POST", "/api/filament-colors", {
    nameId: catalogName.id,
    colorName: "Red",
    colorHex: "#e53935",
  });
  await api("POST", "/api/filament-codes", {
    colorId: catalogColor.id,
    kind: "gtin",
    code: "69012345678908",
  });
  await api("POST", "/api/filament-codes", {
    colorId: catalogColor.id,
    kind: "article",
    code: "AC-PLA-RED-01",
  });
  await api("PATCH", `/api/filament/spools/${spool.id}`, { colorId: catalogColor.id });
  const printer = await seedPrinter(api, "Workshop X1");
  const model = await seedModel(api);
  const brands = await api<{ items: { id: string }[] }>("GET", "/api/brands");
  const filamentBrands = await api<{ items: { id: string }[] }>("GET", "/api/filament-brands");
  const materials = await api<{ items: { id: string }[] }>("GET", "/api/filament-materials");
  const machinePreset = insertPreset(app, "machine_presets", {
    name: "Workshop X1 0.4 nozzle",
    printerModelId: model.id,
  });
  const processPreset = insertPreset(app, "process_presets", {
    name: "0.20mm Standard",
    printerModelId: model.id,
  });
  const accessory = await api<{ id: string }>("POST", "/api/accessories", {
    name: "AMS",
    type: "AMS",
  });
  const task = await api<{ id: string }>("POST", "/api/maintenance/types", {
    name: "Clean nozzle",
    intervalDays: 10,
    warnLeadDays: 10,
  });
  const project = await api<{ id: string }>("POST", "/api/projects", { name: "Dragon" });
  const print = await api<{ id: string }>("POST", "/api/prints", {
    printerId: printer.id,
    projectId: project.id,
    title: "Dragon body #1",
    startedAt: new Date(Date.now() - 86_400_000).toISOString(),
    durationSec: 7200,
    outcome: "success",
    usages: [{ spoolId: spool.id, grams: 42 }],
  });
  const client = await api<{ id: string }>("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911222333",
    discounts: {
      production: { on: true, type: "percent", value: 10 },
      labour: { on: false, type: "percent", value: 0 },
    },
  });
  const order = await api<{ id: string }>("POST", "/api/orders", {
    projectIds: [project.id],
    clientId: client.id,
    price: 1500,
  });
  const mock = await api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    config: { label: "Workshop", liveCycleSec: 60 },
    secrets: { token: "workshop" },
  });
  await api("POST", `/api/integrations/${mock.id}/test`);

  await api("PATCH", "/api/preferences", {
    taxesEnabled: true,
    taxes: [
      { id: "vat", name: "VAT", percent: 23 },
      { id: "reduced", name: "VAT reduced", percent: 6 },
    ],
  });
  // The bulk add page's shots (6.9.1 Step 7) are prepared by hand below, like the listing's
  // cards: the defaults with a price and a date, two lines (one a date of its own, one ticked,
  // so the bar shows), the New spool window for an unknown barcode, and the bulk edit window
  // over the ticked lines.
  // The two shots' colors hold one valid barcode each, so scanning a code adds its color's
  // one line straight: no **Which one is it?** window in the pictures.
  const blueColor = await api<{ id: string }>("POST", "/api/filament-colors", {
    nameId: catalogName.id,
    colorName: "Blue",
    colorHex: "#1e88e5",
  });
  await api("POST", "/api/filament-codes", {
    colorId: blueColor.id,
    kind: "gtin",
    code: "69012345678915",
  });
  type Shot = [name: string, path: string];
  const shoot = async (shots: Shot[], fullPage = false) => {
    for (const [name, path] of shots) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main")).toBeVisible();
      await page.screenshot({ path: `${IMAGES}/wiki-${name}.png`, fullPage });
    }
  };
  // Sources and Consumers tabs: their cards start closed.
  const tabs = async (name: string, base: string, which: string[]) => {
    for (const tab of which) {
      await page.goto(`${base}/${tab}`);
      await page.waitForLoadState("networkidle");
      if (await page.locator("li[aria-labelledby]").count()) await openSources(page);
      await page.screenshot({ path: `${IMAGES}/wiki-${name}-${tab}.png` });
    }
  };

  await shoot([
    ["printer-new", "/printers/new"],
    ["printer-edit", `/printers/${printer.id}/edit`],
    ["printers-settings", "/printers/settings"],
    ["accessories", "/printers/accessories"],
    ["accessory-new", "/printers/accessories/new"],
    ["accessory-edit", `/printers/accessories/${accessory.id}/edit`],
    ["maintenance-new", "/maintenance/new"],
    ["maintenance-type-edit", `/maintenance/types/${task.id}/edit`],
    // wiki-scan leaves this plain list: the shot below prepares the page by hand.
    ["filament-settings", "/filament/settings"],
    ["catalog-printers", "/catalog/printers"],
    ["catalog-filament", "/catalog/filament"],
    ["printer-brand-new", "/printers/brands/new"],
    ["printer-brand-edit", `/printers/brands/${brands.items[0]?.id}/edit`],
    ["printer-model-new", "/printers/models/new"],
    ["printer-model-edit", `/printers/models/${model.id}/edit`],
    ["filament-brand-new", "/filament/brands/new"],
    ["filament-brand-edit", `/filament/brands/${filamentBrands.items[0]?.id}/edit`],
    ["filament-material-new", "/filament/materials/new"],
    ["filament-material-edit", `/filament/materials/${materials.items[0]?.id}/edit`],
    ["printer-preset", `/catalog/printer-presets/${machinePreset.id}`],
    ["process-preset", `/catalog/process-presets/${processPreset.id}`],
    ["catalog-settings", "/catalog/settings"],
    ["project-new", "/projects/new"],
    ["project-edit", `/projects/${project.id}/edit`],
    ["projects-settings", "/projects/settings"],
    ["folder-new", "/projects/settings/folders/new"],
    ["print-new", "/prints/new"],
    ["print-edit", `/prints/${print.id}/edit`],
    ["print-review", "/prints/review"],
    ["prints-settings", "/prints/settings"],
    ["quotes-settings", "/quotes/settings"],
    ["order-new", "/orders/new"],
    ["order-edit", `/orders/${order.id}/edit`],
    ["orders-settings", "/orders/settings"],
    ["client-new", "/clients/new"],
    ["client-edit", `/clients/${client.id}/edit`],
    ["alerts-settings", "/alerts/settings"],
    ["integration-new", "/integrations/new"],
    ["integration-edit", `/integrations/${mock.id}/edit`],
    ["accounting-settings", "/settings/accounting"],
    ["documents-settings", "/settings/documents"],
    ["emails-settings", "/settings/emails"],
    ["export", "/settings/data/export"],
    ["slicer-zip", "/import/slicer-zip"],
    ["logs", "/settings/logs"],
    ["logs-settings", "/logs/settings"],
    ["hub-off", "/settings/hub"],
    ["hub-settings-off", "/hub/settings"],
  ]);
  // The spool form in full (Steps 65 and 66): the Name and Color name pickers with their Add
  // buttons, and the Barcode and Filament code fields, below the viewport shot's fold.
  await shoot(
    [
      ["spool-new", "/filament/spools/new"],
      ["spool-edit", `/filament/spools/${spool.id}/edit`],
    ],
    true,
  );
  // The bulk add page (6.9.1 Step 7), prepared by hand: the defaults' price and date, the two
  // colors' codes adding one line each, the second line's own date, and the first line ticked,
  // so the bar shows.
  await page.goto("/filament/spools/scan");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Default fields for bulk add" }).click();
  const defaults = page.getByRole("region", { name: "Default fields for bulk add" });
  await defaults.getByLabel("Price per spool", { exact: true }).fill("22.99");
  await defaults.getByLabel("Purchased", { exact: true }).fill("2026/05/02");
  const scanRows = page.getByRole("table", { name: "Bulk add spools" }).getByRole("row");
  // One code per lookup: the page drops an Add while its lookup is pending, so each line's row
  // must be there before the next code goes in (header row plus the two lines).
  for (const [i, code] of ["69012345678908", "69012345678915"].entries()) {
    await page.getByLabel("Enter barcode manually").fill(code);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(scanRows).toHaveCount(2 + i);
  }
  // The second line keeps its own date; the first follows the default.
  await scanRows.nth(2).getByLabel("Purchased", { exact: true }).fill("2026/04/18");
  await scanRows.nth(1).getByRole("checkbox").check();
  await expect(page.getByText("1 selected")).toBeVisible();
  await page.screenshot({ path: `${IMAGES}/wiki-scan.png` });
  // The New spool window (Step 5): the unknown barcode 2000000000015 opens it with its Barcode.
  await page.getByLabel("Enter barcode manually").fill("2000000000015");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const newSpool = page.getByRole("dialog", { name: "New spool" });
  await expect(newSpool).toBeVisible();
  await expect(newSpool.getByLabel("Barcode", { exact: true })).toHaveValue("2000000000015");
  await page.screenshot({ path: `${IMAGES}/wiki-scan-new.png` });
  await newSpool.getByRole("button", { name: "Cancel" }).click();
  // The bulk edit window (Step 6): over the ticked line, every field on "Don't change".
  await page.getByRole("button", { name: "Bulk edit…" }).click();
  const bulkEdit = page.getByRole("dialog");
  await expect(bulkEdit).toContainText("Bulk edit 1 row");
  await page.screenshot({ path: `${IMAGES}/wiki-scan-bulk-edit.png` });
  // The list on a phone (Step 18): the Prints list at 390 x 844, its cards in several lines.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/prints");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("main")).toBeVisible();
  await page.screenshot({ path: `${IMAGES}/wiki-list-phone.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  await shoot([["settings", "/settings"]], true);
  // The document template's editor (6.5.0 Step 8): its sections, the title text's settings and
  // the preview drawn by pdf.js with that section outlined, with company details for it to show.
  await api("PATCH", "/api/preferences", {
    companyName: "Maker Studio",
    companyAddressLine1: "12 Workshop Lane",
    companyPostalCode: "1000-001",
    companyCity: "Lisbon",
    companyCountry: "Portugal",
    companyEmail: "hello@example.com",
    companyVat: "PT500000000",
  });
  await page.goto("/settings/documents/builtin-quote");
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(preview.getByRole("img", { name: /^Preview of Quote, page 1 of/ })).toBeVisible({
    timeout: 30_000,
  });
  await page
    .getByRole("region", { name: "Body", exact: true })
    .getByRole("button", { name: /^Text\s*Quote$/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Text", exact: true }).locator("[contenteditable='true']"),
  ).toBeVisible({ timeout: 30_000 });
  // Taller than the other shots: the sections and their settings, and the preview under them.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${IMAGES}/wiki-document-template.png` });
  // The lines table's settings (6.5.0 Step 9): its columns and look.
  await page
    .getByRole("region", { name: "Body", exact: true })
    .getByRole("button", { name: /^Lines table/ })
    .click();
  const lines = page.getByRole("region", { name: "Lines table", exact: true });
  // Each column folds (6.6.0 Step 5): the first is open at first.
  await expect(
    lines.getByRole("region", { name: "Column 1: Description", exact: true }),
  ).toBeVisible();
  await lines.screenshot({ path: `${IMAGES}/wiki-document-lines.png` });
  // An image placed on the first page (6.5.0 Step 10): its picture and its position. The draft
  // isn't saved.
  await page
    .getByRole("region", { name: "Header", exact: true })
    .getByRole("button", { name: /^Image/ })
    .click();
  const image = page.getByRole("region", { name: "Image", exact: true });
  // The section's settings fold into blocks (6.6.0 Step 5): open Position for the placement.
  await image.getByRole("button", { name: "Position", exact: true }).click();
  await image.getByRole("switch", { name: "Place on the first page" }).check({ force: true });
  await expect(image.getByLabel(/^From the left edge/)).toBeVisible();
  await image.screenshot({ path: `${IMAGES}/wiki-document-placing.png` });
  // The email template's editor (6.5.0 Step 11): the alert's sections, its button's settings and
  // the preview, the email's own HTML in a sandboxed frame, with its plain-text part under it.
  await page.goto("/settings/emails/templates/builtin-alert");
  await page
    .getByRole("region", { name: "Message", exact: true })
    .getByRole("button", { name: /^Button/ })
    .click();
  await expect(page.getByLabel("Button text")).toBeVisible();
  await expect(
    page
      .frameLocator('iframe[title="Preview of Alert"]')
      .getByRole("link", { name: "Open the alert" }),
  ).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${IMAGES}/wiki-email-template.png` });
  if (size) await page.setViewportSize(size);
  // Integrations with its cards open: an account's, and a slicer's install.
  await api("POST", "/api/integrations", { adapterId: "bambu-studio-server" });
  await page.goto("/settings/integrations");
  await page.evaluate(() =>
    localStorage.setItem("integrations.fold", JSON.stringify({ mock: true, "bambu-studio": true })),
  );
  await shoot([["integrations", "/settings/integrations"]], true);
  await tabs("printers-settings", "/printers/settings", ["sources"]);
  await tabs("filament-settings", "/filament/settings", ["sources"]);
  await tabs("catalog-settings", "/catalog/settings", ["sources", "consumers"]);
  await tabs("projects-settings", "/projects/settings", ["sources"]);
  await tabs("prints-settings", "/prints/settings", ["sources"]);

  // Accounts: the setup screen shows before the admin exists, the rest signed in.
  await page.goto("/setup");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/wiki-setup.png` });
  const password = "correct horse";
  await page.request.post("/api/auth/setup", {
    data: { email: "ana@example.com", displayName: "Ana Pereira", password },
  });
  const eva = await page.request
    .post("/api/users", {
      data: {
        email: "eva@example.com",
        displayName: "Eva Editor",
        password,
        roleId: BUILT_IN_ROLE_IDS.editor,
      },
    })
    .then((r) => r.json() as Promise<{ id: string }>);
  const roles = await page.request
    .get("/api/roles")
    .then((r) => r.json() as Promise<{ id: string }[] | { items: { id: string }[] }>);
  const role = (Array.isArray(roles) ? roles : roles.items)[0];
  await shoot([["my-account", "/account"]], true);
  await shoot([
    ["user", `/users/${eva.id}`],
    ["role-new", "/users/roles/new"],
    ["role", `/users/roles/${role?.id}`],
  ]);

  // The sign-in page needs no session; sign in again for the hub screens that follow.
  await page.context().clearCookies();
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${IMAGES}/wiki-login.png` });
  await page.request.post("/api/auth/login", { data: { email: "ana@example.com", password } });

  // The hub: on, with one paired workstation, and its machine page.
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  const { user } = await page.request
    .get("/api/auth/me")
    .then((r) => r.json() as Promise<{ user: { id: string } }>);
  const { code } = await page.request
    .post("/api/hub/pairing-codes", { data: { userId: user.id } })
    .then((r) => r.json() as Promise<{ code: string }>);
  const version: string = JSON.parse(readFileSync("package.json", "utf8")).version;
  const { deviceId, token } = await fetch(`${app.url}/api/hub/pair`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      code,
      name: "Desk PC",
      os: "Windows_NT 10.0.26100 x64",
      connectorVersion: version,
      install: "bundle",
    }),
  }).then((r) => r.json() as Promise<{ deviceId: string; token: string }>);
  // Slicer presets in the library, shared the way the connector sends them: the machine has a slicer
  // with User presets Share on.
  await fetch(`${app.url}/api/hub/device/slicers`, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify([
      { id: "bambu-studio", version: "1", path: "C:/Studio/bambu-studio.exe", default: true },
    ]),
  });
  await page.request.patch(`/api/hub/devices/${deviceId}/slicers/bambu-studio`, {
    data: { user: { share: true } },
  });
  for (const [name, cost] of [
    ["Farm PLA", "20"],
    ["Eco PETG", "24"],
    ["Silk PLA", "28"],
  ]) {
    await fetch(`${app.url}/api/hub/device/presets`, {
      method: "PUT",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        library: "bambu-studio",
        kind: "filament",
        name,
        base: 1,
        text: JSON.stringify({ name, filament_cost: [cost] }),
      }),
    });
  }
  await shoot([
    ["hub-settings", "/hub/settings"],
    ["catalog-library", "/catalog/settings/library"],
  ]);
  // Connected once, at a LAN address: the machine page shows the address it reaches the hub at.
  const once = new AbortController();
  const stream = await fetch(`${app.url}/api/hub/events`, {
    headers: {
      authorization: `Bearer ${token}`,
      "x-connector-version": version,
      "x-connector-hub": "http://192.168.1.20:4300",
    },
    signal: once.signal,
  });
  await stream.body?.getReader().read();
  once.abort();
  await expect
    .poll(async () => {
      const list = (await (await page.request.get("/api/hub/devices")).json()) as {
        online: boolean;
      }[];
      return list.some((d) => d.online);
    })
    .toBe(false);
  await shoot([["hub-machine", `/hub/devices/${deviceId}`]], true);
  // The pairing dialog for a NAS, server or container: the code and the lines to paste.
  await page.goto("/settings/hub");
  await page.getByRole("button", { name: "Pair a device" }).click();
  const pairing = page.getByRole("dialog", { name: "Pair a device" });
  await pairing.getByRole("radio", { name: /A NAS, server or container/ }).check();
  await pairing.getByLabel("User").click();
  await page.getByRole("option").first().click();
  await pairing.getByRole("button", { name: "Create code" }).click();
  await expect(page.getByRole("dialog", { name: "Pair a NAS or server" })).toBeVisible();
  await page.screenshot({ path: `${IMAGES}/wiki-hub-pair-nas.png` });
  await tabs("projects-settings", "/projects/settings", ["consumers"]);

  // 6.9.0's screens (Steps 2 to 12b): the Tags list, Settings → AI with a connection, the prompt
  // and draft windows, and a listing near ready. The stub model answers so the windows show an
  // answer; the pictures are the demo pngs, never a real site's.
  const stub = await modelServer(["A sturdy desk holder.", "Holder"]);
  await page.request.patch("/api/preferences", {
    data: { aiEnabled: true, publishingEnabled: true },
  });
  await page.request.post("/api/ai/connections", {
    data: {
      name: "Workshop model",
      protocol: "openai",
      baseUrl: stub.url,
      model: "llama3",
      readsImages: false,
    },
  });
  // A few tags in their colors, on the project and its print, so the lists show pills.
  const tagIds: string[] = [];
  for (const [name, color] of [
    ["Gift", "#e53935"],
    ["Home", "#1e88e5"],
    ["Kids", "#43a047"],
  ])
    tagIds.push(
      (
        (await (await page.request.post("/api/tags", { data: { name, color } })).json()) as {
          id: string;
        }
      ).id,
    );
  await page.request.put(`/api/tags/taggings/project/${project.id}`, { data: { tagIds } });
  await page.request.put(`/api/tags/taggings/print/${print.id}`, { data: { tagIds } });

  // A project with photos and a listing near ready: its texts, files, images and confirmations.
  const dir = join(app.dataDir, "models", "Holder");
  mkdirSync(dir, { recursive: true });
  for (const n of ["holder", "clip"])
    writeFileSync(join(dir, `${n}.stl`), `solid ${n}\nendsolid ${n}\n`);
  for (const n of ["front.png", "p1.png", "p2.png", "p3.png"]) writeFileSync(join(dir, n), png(30));
  // The session is Ana's here (the fixture's `api` has no sign-in), so the root goes through it.
  await page.request.post("/api/roots", { data: { path: join(app.dataDir, "models") } });
  await page.request.post("/api/projects/scan");
  await expect
    .poll(async () => (await page.request.get("/api/projects/scan")).json().then((s) => s.state))
    .toBe("idle");
  const projects = (await (await page.request.get("/api/projects")).json()) as {
    items: { id: string; name: string }[];
  };
  const holderId = projects.items.find((p) => p.name === "Holder")?.id;
  if (!holderId) throw new Error("the scan did not find the Holder project");
  const listing = (await (
    await page.request.post("/api/publications", {
      data: { platform: "makerworld", projectIds: [holderId] },
    })
  ).json()) as { created: string[] };
  await page.request.patch(`/api/publications/${listing.created[0]}`, {
    data: {
      title: "Desk holder",
      description: "A holder that keeps the desk tidy. Prints in one piece, no supports.",
      category: "Desk",
      licence: "cc-by",
      visibility: "public",
      tags: ["Home", "Desk"],
      files: ["holder.stl", "clip.stl"],
      images: [
        { path: "front.png", role: "cover", width: null, height: null },
        { path: "p1.png", role: "photo", width: null, height: null },
        { path: "p2.png", role: "photo", width: null, height: null },
        { path: "p3.png", role: "photo", width: null, height: null },
      ],
      confirmations: ["coverMatches", "photosReal", "photosComplete"],
    },
  });

  await shoot([
    ["tags", "/settings/tags"],
    ["ai-settings", "/settings/ai"],
    ["listing", `/publishing/${listing.created[0]}`],
  ]);
  // The listing's two cards, on their own: the images and the checklist.
  await page.goto(`/publishing/${listing.created[0]}`);
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("region", { name: /^Images/ })
    .screenshot({ path: `${IMAGES}/wiki-listing-images.png` });
  await page
    .getByRole("region", { name: /^Checklist/ })
    .screenshot({ path: `${IMAGES}/wiki-listing-checklist.png` });
  // The prompt window and the draft window, on the listing's AI Description: the prompt it will
  // send, then the answer it streams in.
  // The AI menu's trigger is a `summary` with its label (AiMenu), so it is found by its label.
  await page.getByLabel("AI Description", { exact: true }).click();
  await page.getByRole("button", { name: "Write a description" }).click();
  await expect(page.getByLabel("Prompt")).toBeVisible();
  await page.screenshot({ path: `${IMAGES}/wiki-ai-prompt.png` });
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("button", { name: "Replace text" })).toBeEnabled();
  await page.screenshot({ path: `${IMAGES}/wiki-ai-draft.png` });
  await stub.close();
});
