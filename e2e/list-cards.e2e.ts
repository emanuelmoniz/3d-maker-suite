import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { emptyEmailContent } from "../packages/core/src/schemas/emailSections.ts";
import { TAGGABLE_TYPES } from "../packages/core/src/schemas/enums.ts";
import { expect, test } from "./fixtures.ts";
import {
  type Api,
  addRoots,
  asAdmin,
  filamentOf,
  hasHorizontalScroll,
  openListBar,
  searchList,
  seedFilament,
  seedModel,
  seedPrinter,
  seedProject,
  seedSpool,
} from "./helpers.ts";

// Step 12 (ADR-0028): a list is one line per row while that fits, else cards with labelled
// fields; the table's roles are the same in both, and it never scrolls sideways.

const seed = async (api: (m: string, p: string, b?: unknown) => Promise<unknown>) => {
  await api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await api("POST", "/api/clients", {
    name: "Rui Costa",
    mobile: "922222222",
    email: "rui@example.com",
  });
};
const table = (page: Page, name = "Clients") => page.getByRole("table", { name });
const layout = (t: Locator) => t.getAttribute("data-layout");
/** A card's field labels, which `DataTable` draws over each field but not over the title. */
const labels = (card: Locator, header: string) =>
  card.locator("[aria-hidden]", { hasText: header });
/** The card's title cell: the one holding the link that opens the row. */
const titleCell = (card: Locator, link: Locator) => card.getByRole("cell").filter({ has: link });
/** The title cell's link: the row's own link, not one of its actions. */
const titleLink = (card: Locator) => card.getByRole("cell").getByRole("link").first();
/** What the roles find: a row count, the headers and the cells of the first row. */
const roles = async (page: Page) => ({
  rows: await table(page).getByRole("row").count(),
  headers: await table(page).getByRole("columnheader").allTextContents(),
  cells: await table(page).getByRole("row").nth(1).getByRole("cell").count(),
});

test("clients: one line at 1280 px, cards at 390 px, with the same roles", async ({
  page,
  app,
}) => {
  await seed(app.api);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/clients");
  await expect(table(page).getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect.poll(() => layout(table(page))).toBe("line");
  const wide = await roles(page);
  expect(wide.rows).toBe(3);

  // Pressing a header sorts.
  await table(page).getByRole("button", { name: "Name" }).click();
  await expect(table(page).getByRole("columnheader", { name: "Name" })).toHaveAttribute(
    "aria-sort",
    /ascending|descending/,
  );

  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(() => layout(table(page))).toBe("several");
  expect(await roles(page)).toEqual(wide);
  expect(await hasHorizontalScroll(page)).toBe(false);
  // The fields carry their labels; the title has none.
  const card = table(page).getByRole("row").filter({ hasText: "Ana Pereira" });
  await expect(card.getByText("ana@example.com")).toBeVisible();
  await expect(card.locator("[aria-hidden]", { hasText: "Email" })).toBeVisible();

  // Back to one line once there is room again.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => layout(table(page))).toBe("line");
});

test("clients: one very long email turns every card of the page to several lines", async ({
  page,
  app,
}) => {
  await seed(app.api);
  await app.api("POST", "/api/clients", {
    name: "Long Mail",
    mobile: "933333333",
    email: `${"a".repeat(64)}@${"b".repeat(60)}.${"c".repeat(60)}.example.com`,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/clients");
  await expect(table(page).getByRole("link", { name: "Long Mail" })).toBeVisible();
  await expect.poll(() => layout(table(page))).toBe("several");
  expect(await hasHorizontalScroll(page)).toBe(false);
  for (const name of ["Ana Pereira", "Rui Costa", "Long Mail"])
    await expect(
      table(page)
        .getByRole("row")
        .filter({ hasText: name })
        .locator("[aria-hidden]", { hasText: "Email" }),
    ).toBeVisible();
});

// Step 13: on the main lists a card reads well at 390 px - a title with no label, the other fields
// with theirs, and the row's actions working from the card.

const phone = { width: 390, height: 800 };

test("prints: a card has its title, its fields' labels, and archives from it", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  await app.api("POST", "/api/prints", {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    usages: [],
    title: "Card print",
    outcome: "success",
  });
  await page.setViewportSize(phone);
  await page.goto("/prints");
  const prints = table(page, "Prints");
  await expect(prints.getByRole("link", { name: /Card print/ })).toBeVisible();
  await expect.poll(() => layout(prints)).toBe("several");
  const card = prints.getByRole("row").filter({ hasText: "Card print" });
  await expect(titleCell(card, titleLink(card)).locator("[aria-hidden]")).toHaveCount(0);
  await expect(labels(card, "Outcome")).toBeVisible();
  await expect(labels(card, "Started")).toBeVisible();
  // Step 36: no Duration, Filament or Cost on the card, and the printer's name opens its page.
  await expect(labels(card, "Duration")).toHaveCount(0);
  await expect(labels(card, "Filament")).toHaveCount(0);
  await expect(labels(card, "Cost")).toHaveCount(0);
  await expect(card.getByRole("link", { name: "Test Printer" })).toHaveAttribute(
    "href",
    new RegExp(`/printers/${printer.id}$`),
  );
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Step 34: the box sits in the middle of the card's height at its left, and the fields start under the title.
  const cardBox = await card.boundingBox();
  const boxBox = await card.getByRole("checkbox").boundingBox();
  // The title cell: the one holding the row's own text, with no label of its own.
  const titleBox = await card
    .getByRole("cell")
    .filter({ hasText: /Card print/ })
    .boundingBox();
  // The first field of the card (Step 58: "#" comes first): the fields start under the name.
  const firstFieldBox = await card.getByRole("cell").filter({ hasText: "#" }).boundingBox();
  expect(cardBox).not.toBeNull();
  expect(boxBox).not.toBeNull();
  expect(titleBox).not.toBeNull();
  expect(firstFieldBox).not.toBeNull();
  const cardMidY = (cardBox?.y ?? 0) + (cardBox?.height ?? 0) / 2;
  const boxMidY = (boxBox?.y ?? 0) + (boxBox?.height ?? 0) / 2;
  expect(Math.abs(boxMidY - cardMidY)).toBeLessThanOrEqual(2);
  expect(Math.abs((firstFieldBox?.x ?? 0) - (titleBox?.x ?? 0))).toBeLessThanOrEqual(1);
  expect((boxBox?.x ?? 0) + (boxBox?.width ?? 0)).toBeLessThan(titleBox?.x ?? 0);

  // Step 38: the title in the body size, and one 8 px gap from the title to the first field line
  // and from that line to the next, as between the fields' lines. The seeded print's card has 5
  // fields, 2 per line: # and Project, then Started and Printer, then Outcome.
  const projectCell = card.getByRole("cell").filter({ hasText: "No project" });
  const startedCell = card.getByRole("cell").filter({ hasText: "Started" });
  const projectBox = await projectCell.boundingBox();
  const startedBox = await startedCell.boundingBox();
  expect(projectBox).not.toBeNull();
  expect(startedBox).not.toBeNull();
  expect(
    Math.abs((projectBox?.y ?? 0) - ((titleBox?.y ?? 0) + (titleBox?.height ?? 0)) - 8),
  ).toBeLessThanOrEqual(1);
  // The lines are 8 px apart from the line's tallest field: "#" (44 px) is taller than Project.
  expect(
    Math.abs((startedBox?.y ?? 0) - ((firstFieldBox?.y ?? 0) + (firstFieldBox?.height ?? 0)) - 8),
  ).toBeLessThanOrEqual(1);
  const titleTd = card.getByRole("cell").filter({ hasText: /Card print/ });
  const titleFontSize = await titleTd.evaluate((el) => getComputedStyle(el).fontSize);
  expect(titleFontSize).toBe(await projectCell.evaluate((el) => getComputedStyle(el).fontSize));
  // In `line` (1280 px) the title is the body size too, the same value.
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await titleTd.evaluate((el) => getComputedStyle(el).fontSize)).toBe(titleFontSize);
  await page.setViewportSize(phone);

  await card.getByRole("button", { name: /^Archive / }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  // It leaves the list (the Archived filter finds it again).
  await expect(prints.getByRole("link", { name: /Card print/ })).toHaveCount(0);
});

// Step 59: a long file-style name breaks after each `_`, so it never splits mid-word on a phone.
test("prints: a long underscored name wraps after its underscores, not mid-word", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const title = "0707-senna_helmet_keychain_thick";
  await app.api("POST", "/api/prints", {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    usages: [],
    title,
    outcome: "success",
  });
  await page.setViewportSize(phone);
  await page.goto("/prints");
  const prints = table(page, "Prints");
  const link = prints.getByRole("link").filter({ hasText: title }).first();
  await expect(link).toContainText(title);
  // A break chance after each `_`: senna_, helmet_, keychain_ - three of them.
  await expect(link.locator("wbr")).toHaveCount(3);
});

// Step 36: the prints list lost its Duration, Filament and Cost columns, and the printer is a link.
test("prints: no Duration, Filament or Cost in the filters or the order, and the printer opens its page", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  await app.api("POST", "/api/prints", {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    usages: [],
    title: "Card print",
    outcome: "success",
    durationSec: 3600,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/prints");
  await expect(page.getByRole("columnheader", { name: "Duration" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Filament" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Cost" })).toHaveCount(0);

  await openListBar(page);
  await expect(page.getByRole("button", { name: /Duration/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Order" }).click();
  await expect(
    page.getByRole("listbox").getByRole("option").filter({ hasText: "Duration" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");

  await table(page, "Prints").getByRole("link", { name: "Test Printer" }).click();
  await expect(page).toHaveURL(new RegExp(`/printers/${printer.id}$`));
});

test("printers: a card has its title and its fields' labels", async ({ page, app }) => {
  await seedPrinter(app.api, "Card Printer");
  await page.setViewportSize(phone);
  await page.goto("/printers");
  const printers = table(page, "Printers");
  await expect(printers.getByRole("link", { name: "Card Printer" })).toBeVisible();
  await expect.poll(() => layout(printers)).toBe("several");
  const card = printers.getByRole("row").filter({ hasText: "Card Printer" });
  await expect(titleCell(card, titleLink(card)).locator("[aria-hidden]")).toHaveCount(0);
  await expect(labels(card, "State")).toBeVisible();
  await expect(labels(card, "Monitoring")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});

// Step 35: the projects list lost its Files and Last print columns.
test("projects: no Files or Last print in the cards, the filters or the order", async ({
  page,
  app,
}) => {
  await seedProject(app.api, "Card project");
  await page.setViewportSize(phone);
  await page.goto("/projects");
  const projects = table(page, "Projects");
  await expect(projects.getByRole("link", { name: "Card project" })).toBeVisible();
  const card = projects.getByRole("row").filter({ hasText: "Card project" });
  await expect(labels(card, "Files")).toHaveCount(0);
  await expect(labels(card, "Last print")).toHaveCount(0);

  await openListBar(page);
  await expect(page.getByRole("button", { name: /Last print/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Order" }).click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["#", "Project", "Cost"]);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("columnheader", { name: "Files" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Last print" })).toHaveCount(0);
});

test("quotes: a card has its title and its fields' labels", async ({ page, app }) => {
  const q = await app.api<{ number: number; year: number }>("POST", "/api/costs/quotes", {
    form: { grams: 120 },
    cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
    quote: {
      unitCost: 2,
      labor: 0,
      failureMargin: 0,
      subtotal: 2,
      markup: 0,
      unitPrice: 2,
      quantity: 3,
      total: 6,
    },
  });
  await page.setViewportSize(phone);
  await page.goto("/quotes");
  const quotes = table(page, "Saved quotes");
  // The name goes by the year and the number in that year ("2026/1", common:quoteName).
  const name = `${q.year}/${q.number}`;
  await expect(quotes.getByRole("link", { name })).toBeVisible();
  await expect.poll(() => layout(quotes)).toBe("several");
  const card = quotes.getByRole("row").filter({ hasText: name });
  await expect(titleCell(card, titleLink(card)).locator("[aria-hidden]")).toHaveCount(0);
  await expect(labels(card, "Created")).toBeVisible();
  await expect(labels(card, "Status")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("alerts: a card shows its whole title, and ends a snooze from it", async ({ page, app }) => {
  await seedPrinter(app.api);
  await app.api("POST", "/api/maintenance/types", {
    name: "Clean nozzle",
    intervalDays: 10,
    warnLeadDays: 10,
  });
  await page.setViewportSize(phone);
  await page.goto("/alerts");
  await page.getByRole("link", { name: /Clean nozzle/ }).click();
  await page.getByRole("button", { name: "Postpone 7 days" }).click();
  const history = table(page, "Alerts history");
  await expect(history.getByRole("link", { name: /Clean nozzle/ })).toBeVisible();
  await expect.poll(() => layout(history)).toBe("several");
  const card = history.getByRole("row").filter({ hasText: "Clean nozzle" });
  // The whole title, not the cut one of a line.
  await expect(titleLink(card)).not.toContainText(" (...)");
  await expect(labels(card, "Severity")).toBeVisible();
  await expect(labels(card, "Status")).toBeVisible();
  await expect(labels(card, "Last update")).toHaveCount(0);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Step 37: the history lost its Last update column, filter and order; it starts newest raised first.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("columnheader", { name: "Last update" })).toHaveCount(0);
  await openListBar(page);
  await expect(page.getByRole("button", { name: /^Last update/ })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Order" })).toHaveValue("Raised");
  await page.getByRole("combobox", { name: "Order" }).click();
  await expect(
    page.getByRole("listbox").getByRole("option").filter({ hasText: "Last update" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.setViewportSize(phone);

  await card.getByRole("button", { name: "Remove snooze" }).click();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(history.getByRole("row").filter({ hasText: "Clean nozzle" })).toHaveCount(0);
});

// Step 14b: the settings, hub and stats lists read well as cards at 390 px - the title with no
// label, the other fields with theirs, and the row's actions working from the card.

test("users: a card has its title, its fields' labels, and resets from it", async ({ page }) => {
  await asAdmin(page);
  await page.setViewportSize(phone);
  await page.goto("/users");
  const users = table(page, "Users");
  await expect(users.getByRole("link", { name: "Ana Admin" })).toBeVisible();
  await expect.poll(() => layout(users)).toBe("several");
  const card = users.getByRole("row").filter({ hasText: "Ana Admin" });
  await expect(titleCell(card, titleLink(card)).locator("[aria-hidden]")).toHaveCount(0);
  await expect(labels(card, "Email")).toBeVisible();
  await expect(labels(card, "Role")).toBeVisible();
  await expect(labels(card, "State")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Its one action: reset the password, from the card.
  await card.getByRole("button", { name: "Reset the password of Ana Admin" }).click();
  await expect(page.getByRole("dialog").first()).toContainText("New password");
});

// Step 34: a card without a checkbox keeps its fields at the card's left.
test("users: a card without checkboxes keeps its fields at the card's left", async ({ page }) => {
  await asAdmin(page);
  await page.setViewportSize(phone);
  await page.goto("/users");
  const users = table(page, "Users");
  await expect(users.getByRole("link", { name: "Ana Admin" })).toBeVisible();
  await expect.poll(() => layout(users)).toBe("several");
  const card = users.getByRole("row").filter({ hasText: "Ana Admin" });
  await expect(card.getByRole("checkbox")).toHaveCount(0);
  const cardBox = await card.boundingBox();
  // The title cell: the one holding the row's own text, with no label of its own.
  const titleBox = await card.getByRole("cell").filter({ hasText: "Ana Admin" }).boundingBox();
  const emailBox = await card
    .getByRole("cell")
    .filter({ has: page.locator("[aria-hidden]", { hasText: "Email" }) })
    .first()
    .boundingBox();
  expect(cardBox).not.toBeNull();
  expect(titleBox).not.toBeNull();
  expect(emailBox).not.toBeNull();
  // The first field starts at the title's left, and both sit border + p-3 (13 px) in from the card.
  expect(Math.abs((emailBox?.x ?? 0) - (titleBox?.x ?? 0))).toBeLessThanOrEqual(1);
  for (const b of [titleBox, emailBox])
    expect(Math.abs((b?.x ?? 0) - ((cardBox?.x ?? 0) + 13))).toBeLessThanOrEqual(1);
});

test("email templates: a card has its title, its fields' labels, and removes from it", async ({
  page,
}) => {
  await asAdmin(page);
  // A template that is not the default and not built-in: its four icons leave room for its name.
  await page.request.post("/api/email-templates", {
    data: { name: "Card template", type: "alert", subject: "Hi", content: emptyEmailContent() },
  });
  await page.setViewportSize(phone);
  await page.goto("/settings/emails");
  const templates = table(page, "Email templates");
  await expect(
    templates.getByRole("button", { name: "Edit Card template", exact: true }),
  ).toBeVisible();
  await expect.poll(() => layout(templates)).toBe("several");
  const card = templates.getByRole("row").filter({ hasText: "Card template" });
  // The title is the name, with no label of its own.
  await expect(
    card.getByRole("cell").filter({ hasText: "Card template" }).locator("[aria-hidden]"),
  ).toHaveCount(0);
  await expect(labels(card, "Type")).toBeVisible();
  await expect(labels(card, "Subject")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await card.getByRole("button", { name: "Remove Card template" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(templates.getByRole("row").filter({ hasText: "Card template" })).toHaveCount(0);
});

test("import: 20 columns don't scroll sideways at any width", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Upload a file").setInputFiles({
    name: "spools.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Number;Brand;Material;Name;Colour;Colour name;Initial weight (g);Remaining weight (g);Empty spool weight (g);Price paid;Purchased;Opened;Location;Status;Filament preset\n" +
        "1;Acme;PLA;Basic;#ff0000;Red;1000;900;200;25.5;2020-01-01;;Shelf A;;",
    ),
  });
  await expect(page.getByRole("heading", { name: "Review rows" })).toBeVisible();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => hasHorizontalScroll(page)).toBe(false);
  }
});

test("logs: a card has its title and its fields' labels", async ({ page }) => {
  await asAdmin(page);
  // Successful calls are kept at Info and above, not at the Error + Minimum default.
  await page.request.patch("/api/preferences", {
    data: { logActive: true, logLevels: ["info", "success", "warn", "error"] },
  });
  await page.request.post("/api/clients", { data: { name: "Ana", mobile: "911" } });
  await page.setViewportSize(phone);
  await page.goto("/settings/logs");
  const logs = table(page, "Logs");
  await expect(logs.getByText(/^Created clients\//)).toBeVisible();
  await expect.poll(() => layout(logs)).toBe("several");
  const card = logs.getByRole("row").filter({ hasText: "Created clients" });
  // The title is the message, with no label of its own.
  await expect(
    card.getByRole("cell").filter({ hasText: "Created clients" }).locator("[aria-hidden]"),
  ).toHaveCount(0);
  await expect(labels(card, "Time")).toBeVisible();
  await expect(labels(card, "Type")).toBeVisible();
  await expect(labels(card, "Module")).toBeVisible();
  await expect(labels(card, "User")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
});

// Step 33b: a color in a card is a ColorChip - a tile with a card on hover, a click copies the hex.
test("filament: a spool's color tile opens its card and copies the HEX", async ({
  page,
  app,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const preset = await seedFilament(app.api);
  await app.api("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#950051",
    colorName: "Plum",
    initialGrams: 1000,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/filament");
  const spools = table(page, "Spools");
  await expect(spools.getByRole("link").first()).toBeVisible();
  const tile = page.getByRole("button", { name: "Color: Plum, #950051" });
  const wide = await tile.boundingBox();
  expect(Math.abs((wide?.width ?? 0) - 28)).toBeLessThanOrEqual(1);
  await tile.hover();
  await expect(page.getByRole("tooltip")).toContainText("Click to copy HEX");
  await tile.click();
  await expect(page.getByRole("tooltip")).toContainText("HEX copied");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("#950051");
  // The click copies, it does not open the spool.
  expect(new URL(page.url()).pathname).toBe("/filament");
  await page.setViewportSize(phone);
  const narrow = await tile.boundingBox();
  expect(Math.abs((narrow?.width ?? 0) - 40)).toBeLessThanOrEqual(1);
});

// Step 50: the Spools list starts on Color (the colour alone, linking to the spool); Step 59:
// a # column (the plain number, linked to the spool) comes first, then Color; Brand and Name
// follow, and the Color search still finds any word of the whole name.
test("filament: the # column first, then the Color column", async ({ page, app }) => {
  const preset = await seedFilament(app.api);
  const spool = await app.api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    name: "Basic",
    colorHex: "#950051",
    colorName: "Plum",
    initialGrams: 1000,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/filament");
  const spools = table(page, "Spools");
  await expect(spools.getByRole("columnheader", { name: "#" })).toBeVisible();
  await expect(spools.getByRole("columnheader", { name: "Number" })).toHaveCount(0);
  // innerText skips each header's hidden `several`-mode span, so it reads one text per header.
  const headers = await spools
    .getByRole("columnheader")
    .evaluateAll((ths) => ths.map((th) => th.innerText.trim()));
  expect(headers.indexOf("#")).toBeLessThan(headers.indexOf("Color"));
  await expect(spools.getByRole("columnheader", { name: "Spool" })).toHaveCount(0);
  await expect(spools.getByRole("columnheader", { name: "Brand" })).toBeVisible();
  await expect(spools.getByRole("columnheader", { name: "Name" })).toBeVisible();
  const link = page.getByRole("link", { name: "Plum", exact: true });
  await expect(link).toBeVisible();
  const row = spools.getByRole("row").filter({ has: link });
  await expect(row).toContainText("Acme");
  await expect(row).toContainText("PLA Basic");
  await expect(row).not.toContainText("001");
  const number = spools.getByRole("link", { name: "1", exact: true });
  await expect(number).toBeVisible();
  await number.click();
  await expect(page).toHaveURL(new RegExp(`/filament/spools/${spool.id}$`));
  await page.goto("/filament");
  await searchList(page, "Color", "acme");
  await expect(link).toBeVisible();
  await page.setViewportSize(phone);
  const card = spools.getByRole("row").filter({ hasText: "Plum" });
  // The title is the Color column, not the first link: the # column comes before it.
  await expect(titleCell(card, page.getByRole("link", { name: "Plum", exact: true }))).toHaveText(
    "Plum",
  );
  await expect(labels(card, "#")).toBeVisible();
  await expect(card.getByRole("link", { name: "1", exact: true })).toBeVisible();
  await expect(card).not.toContainText("001");
  await expect(labels(card, "Brand")).toBeVisible();
  await expect(labels(card, "Name")).toBeVisible();
});

// Step 55: the Printers list starts with a # column; the name column shows the name alone, and
// both links open the printer's page.
test("printers: the # column and the name alone", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/printers");
  const printers = table(page, "Printers");
  await expect(printers.getByRole("columnheader", { name: "#" })).toBeVisible();
  const name = printers.getByRole("link", { name: "Test Printer", exact: true });
  await expect(name).toBeVisible();
  const number = printers.getByRole("link", { name: "1", exact: true });
  await expect(number).toBeVisible();
  await number.click();
  await expect(page).toHaveURL(new RegExp(`/printers/${printer.id}$`));
});

// Step 56: the Accessories tab starts with a # column; the name column shows the name alone, and
// both links open the accessory's page.
test("accessories: the # column and the name alone", async ({ page, app }) => {
  const ams = await app.api<{ id: string }>("POST", "/api/accessories", {
    name: "AMS Unit",
    type: "AMS",
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/printers/accessories");
  const accessories = table(page, "Accessories");
  await expect(accessories.getByRole("columnheader", { name: "#" })).toBeVisible();
  const name = accessories.getByRole("link", { name: "AMS Unit", exact: true });
  await expect(name).toBeVisible();
  const number = accessories.getByRole("link", { name: "1", exact: true });
  await expect(number).toBeVisible();
  await number.click();
  await expect(page).toHaveURL(new RegExp(`/printers/accessories/${ams.id}$`));
});

// Step 57: the Projects list starts with a # column; the Project column shows the name alone,
// and both links open the project's page.
test("projects: the # column and the name alone", async ({ page, app }) => {
  const project = await seedProject(app.api);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/projects");
  const projects = table(page, "Projects");
  await expect(projects.getByRole("columnheader", { name: "#" })).toBeVisible();
  const name = projects.getByRole("link", { name: "Test Project", exact: true });
  await expect(name).toBeVisible();
  const number = projects.getByRole("link", { name: "1", exact: true });
  await expect(number).toBeVisible();
  await number.click();
  await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));
});

// Step 58: the Prints list starts with a # column; the Print column shows the name alone, and
// both links open the print's page.
test("prints: the # column and the name alone", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  const print = await app.api<{ id: string }>("POST", "/api/prints", {
    printerId: printer.id,
    title: "Shade",
    startedAt: new Date().toISOString(),
    usages: [],
    outcome: "success",
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/prints");
  const prints = table(page, "Prints");
  await expect(prints.getByRole("columnheader", { name: "#" })).toBeVisible();
  const name = prints.getByRole("link", { name: "Shade", exact: true });
  await expect(name).toBeVisible();
  const number = prints.getByRole("link", { name: "1", exact: true });
  await expect(number).toBeVisible();
  await number.click();
  await expect(page).toHaveURL(new RegExp(`/prints/${print.id}$`));
});

// Step 41: in the one-line layout every header sits on the header row's middle - a plain
// header, a sort button and the Select all box, all in an h-9 box, centered.
test("line: every header sits on the header row's middle", async ({ page, app }) => {
  await seedPrinter(app.api, "P1");
  const preset = await seedFilament(app.api);
  await app.api("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#950051",
    colorName: "Plum",
    initialGrams: 1000,
  });
  await asAdmin(page);
  await page.setViewportSize({ width: 1600, height: 900 });
  for (const route of ["/printers", "/filament"]) {
    await page.goto(route);
    const firstTable = page.locator("table[data-layout]").first();
    await expect.poll(() => firstTable.getAttribute("data-layout")).toBe("line");
    const headers = await page.evaluate(() => {
      const row = document.querySelector("table[data-layout='line'] thead tr");
      if (!row) throw new Error("no header row");
      const rowBox = row.getBoundingClientRect();
      const rowMiddle = (rowBox.top + rowBox.bottom) / 2;
      const out: { header: string; off: number }[] = [];
      for (const th of row.querySelectorAll("th")) {
        // The middle of the th's first visible content: text, or the box when the
        // header is a control with none (the Select all checkbox).
        let box: DOMRect | undefined;
        const walker = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const r = range.getBoundingClientRect();
          if (r.height > 0) {
            box = r;
            break;
          }
        }
        if (!box) {
          for (const input of th.querySelectorAll("input")) {
            const r = input.getBoundingClientRect();
            if (r.height > 0) {
              box = r;
              break;
            }
          }
        }
        if (box)
          out.push({ header: th.textContent ?? "", off: (box.top + box.bottom) / 2 - rowMiddle });
      }
      return out;
    });
    expect(headers.length).toBeGreaterThan(0);
    for (const { header, off } of headers) {
      expect(
        Math.abs(off),
        `${route}: header "${header.trim()}" is ${off.toFixed(1)} px off the row's middle`,
      ).toBeLessThanOrEqual(1);
    }
  }
});

// Step 18: no list scrolls sideways at any width, with long values in every list. The page and
// each list are checked against their box (`scrollWidth > clientWidth`), named on failure.

const WIDTHS = [390, 768, 1280, 1440] as const;
const LONG = "a".repeat(60);
const LONG_MAIL = `${"b".repeat(40)}@${"c".repeat(30)}.example.com`;
/** A valid gtin on the seeded color, so the scan list's Code field types it and finds it. */
const SCAN_GTIN = "69012345678908";
/** Opens the bulk add page with one line, from a Catalog color holding `SCAN_GTIN`. */
const seedScanLine = async (page: Page) => {
  // The page's own requests: signed in after `asAdmin` in the sweep, open without a user in the
  // window tests below.
  const api = ((method: string, path: string, body?: unknown) =>
    page.request.fetch(path, { method, data: body }).then(async (r) => {
      if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${await r.text()}`);
      return r.json();
    })) as Api;
  // A Catalog color with the gtin of its own brand and material: the sweep's seedLong already
  // holds "Acme" and "PLA", and a name there is taken. One hit finds it.
  const brand = (await api("POST", "/api/filament-brands", { name: "Scan" })) as { id: string };
  const material = (await api("POST", "/api/filament-materials", {
    name: "Scan PLA",
  })) as { id: string };
  const name = (await api("POST", "/api/filament-names", {
    brandId: brand.id,
    materialId: material.id,
    name: "Scan Basic",
  })) as { id: string };
  const color = (await api("POST", "/api/filament-colors", {
    nameId: name.id,
    colorName: "Scan Plum",
    colorHex: "#950051",
  })) as { id: string };
  await api("POST", "/api/filament-codes", { colorId: color.id, kind: "gtin", code: SCAN_GTIN });
  await page.goto("/filament/spools/scan");
  await page.getByLabel("Enter barcode manually").fill(SCAN_GTIN);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  // The sweep's seedLong holds this gtin on its long color too, so there the lookup finds two
  // and **Which one is it?** opens; the window tests' seed is the only color holding it.
  const which = page.getByRole("dialog");
  await expect
    .poll(
      async () =>
        (await table(page, "Bulk add spools").getByRole("row").count()) > 1 ||
        (await which.isVisible()),
    )
    .toBe(true);
  if (await which.isVisible()) {
    // The sweep's line is the long color's (its values are long like the rest), so pick it.
    await which.getByRole("radio", { name: /^a{20}/ }).check();
    await which.getByRole("button", { name: "Add", exact: true }).click();
  }
  await expect
    .poll(() => table(page, "Bulk add spools").getByRole("row").count())
    .toBeGreaterThan(1);
};

// Every page with a list (a `<DataTable`), by route. Seeded with long values below.
const LIST_ROUTES = [
  "/clients",
  "/printers",
  "/printers/accessories",
  "/printers/maintenance",
  "/filament",
  "/filament/spools/scan",
  "/prints",
  "/prints/review",
  "/publishing",
  "/projects",
  "/quotes",
  "/orders",
  "/stats",
  "/alerts",
  "/catalog/printers",
  "/catalog/filament",
  "/users",
  "/settings/users/roles",
  "/settings/logs",
  "/settings/emails",
  "/settings/ai",
  "/settings/hub",
  "/settings/tags",
  "/settings/integrations",
  "/settings/documents",
  "/settings/data/import",
  "/catalog/settings/library",
  "/catalog/settings/sources",
  "/printers/settings/sources",
  "/filament/settings/sources",
  "/prints/settings/sources",
  "/projects/settings",
  "/projects/settings/sources",
];

/** Long rows for the lists the API can add without an admin, so each list has wide content. */
const seedLong = async <T = unknown>(
  api: (m: string, p: string, b?: unknown) => Promise<T>,
  dataDir: string,
) => {
  await api("POST", "/api/clients", { name: LONG, mobile: "911111111", email: LONG_MAIL });
  const printer = await seedPrinter(api, LONG);
  // In a folder with the long name, so the project's header has a long folder line.
  const root = join(dataDir, "models");
  mkdirSync(root, { recursive: true });
  await addRoots(api as Parameters<typeof addRoots>[0], root);
  const [{ id: rootId }] = (await api("GET", "/api/roots")) as [{ id: string }];
  const project = (await api("POST", "/api/projects", {
    name: LONG,
    createFolder: true,
    rootId,
  })) as { id: string };
  const preset = await seedFilament(api);
  const spool = await api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#ff0000",
    colorName: LONG,
    initialGrams: 1000,
  });
  const print = await api<{ id: string }>("POST", "/api/prints", {
    printerId: printer.id,
    projectId: project.id,
    startedAt: new Date().toISOString(),
    title: LONG,
    outcome: "success",
    usages: [],
  });
  const quote = await api<{ id: string }>("POST", "/api/costs/quotes", {
    form: { grams: 120 },
    cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
    quote: {
      unitCost: 2,
      labor: 0,
      failureMargin: 0,
      subtotal: 2,
      markup: 0,
      unitPrice: 2,
      quantity: 3,
      total: 6,
    },
  });
  const order = await api<{ id: string }>("POST", "/api/orders", {
    projectIds: [project.id],
    price: 1500,
  });
  // Step 5f: six tags on the project, the printer, the spool, the print, the quote and the order
  // (Step 5j), one with a long name, so the tags column's content is wide where the layout is judged.
  const tagIds: string[] = [];
  for (const name of ["Gift", "Home", LONG, "Kids", "Sale", "Pets"])
    tagIds.push((await api<{ id: string }>("POST", "/api/tags", { name, color: "#3b82f6" })).id);
  for (const [type, id] of [
    ["printer", printer.id],
    ["project", project.id],
    ["spool", spool.id],
    ["print", print.id],
    ["quote", quote.id],
    ["order", order.id],
  ] as [string, string][])
    await api("PUT", `/api/tags/taggings/${type}/${id}`, { tagIds });
  // Step 5h: the Tags list's row with the long name has every type but one, so its Used in cell
  // is wide (a list of seven names, not "Everywhere").
  await api("PATCH", `/api/tags/${tagIds[2]}`, {
    entityTypes: TAGGABLE_TYPES.filter((type) => type !== "user"),
  });
  await api("POST", "/api/brands", { name: LONG });
  await api("POST", "/api/maintenance/types", { name: LONG, intervalDays: 10, warnLeadDays: 10 });
  // Steps 20 and 22b: the Catalog's Filament names and colors tables get long rows too, and the
  // color carries the gtin the scan list's Code field types below, so its line is long as well.
  const longName = await api<{ id: string }>("POST", "/api/filament-names", {
    materialId: preset.materialId,
    name: LONG,
  });
  const longColor = await api<{ id: string }>("POST", "/api/filament-colors", {
    nameId: longName.id,
    colorName: LONG,
    colorHex: "#ff0000",
  });
  await api("POST", "/api/filament-codes", {
    colorId: longColor.id,
    kind: "gtin",
    code: SCAN_GTIN,
  });
  // 6.9.0 Steps 8 and 9: the publishing module on (Step 8's switch in Settings → General), and a
  // listing of the long-named project, so its list and its own page are checked too.
  await api("PATCH", "/api/preferences", { publishingEnabled: true });
  const listing = await api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  // An item's own page has lists too: a printer's maintenance history, a project's files, a
  // spool's prints, an order's prints, a listing.
  return {
    projectId: project.id,
    itemPages: [
      `/printers/${printer.id}`,
      `/projects/${project.id}`,
      // No list here, but its Tags field holds the long tag as a removable pill.
      `/projects/${project.id}/edit`,
      `/filament/spools/${spool.id}`,
      `/orders/${order.id}`,
      `/publishing/${listing.created[0]}`,
    ],
  };
};

/** The lists that need an admin: a user and an email template with long values. */
const seedLongAdmin = async (page: Page, projectId: string) => {
  const post = async (path: string, body: unknown) => {
    const r = await page.request.post(`/api${path}`, { data: body });
    if (!r.ok()) throw new Error(`POST ${path}: ${r.status()} ${await r.text()}`);
    return r.json() as Promise<Record<string, unknown>>;
  };
  const roles = await page.request
    .get("/api/roles")
    .then((r) => r.json() as Promise<{ id: string }[] | { items: { id: string }[] }>);
  const roleId = (Array.isArray(roles) ? roles : roles.items)[0]?.id;
  const user = (await post("/users", {
    email: LONG_MAIL,
    displayName: LONG,
    password: "correct horse",
    roleId,
  })) as { id: string };
  // Six long tags on the user, so its Tags column is wide content too (Step 5k).
  const tagIds: string[] = [];
  for (let i = 0; i < 6; i++)
    tagIds.push(
      ((await post("/tags", { name: `${LONG} ${i}`, color: "#3b82f6" })) as { id: string }).id,
    );
  await page.request.put(`/api/tags/taggings/user/${user.id}`, { data: { tagIds } });
  // The long-named user owns the project, so its header's folder line has the owner too.
  const owned = await page.request.patch(`/api/projects/${projectId}`, {
    data: { ownerId: user.id },
  });
  if (!owned.ok()) throw new Error(`PATCH owner: ${owned.status()} ${await owned.text()}`);
  await post("/email-templates", {
    name: LONG,
    type: "alert",
    subject: "Hi",
    content: emptyEmailContent(),
  });
  // The AI connections (6.9.0 Step 2): one with long values, so its card is wide too. The switch
  // in General (Step 5d) must be on, or /settings/ai lands on General.
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  await post("/ai/connections", {
    name: LONG,
    protocol: "openai",
    baseUrl: "http://127.0.0.1:9/v1",
    model: LONG,
    readsImages: false,
  });
  // No mock integration here: its account gives the printers' and spools' Sources tables rows,
  // and a table of a few rows without filters draws no bar (DataTable), which the sweep below
  // requires of every `several` section. /prints/review stays page-checked; the review specs
  // (review-tables, review-bulk-edit, review-fixes) cover its rows.
};

for (const width of WIDTHS) {
  test(`no list scrolls sideways at ${width} px, with long values`, async ({ page, app }) => {
    test.slow();
    const { projectId, itemPages } = await seedLong(app.api, app.dataDir);
    await asAdmin(page);
    await seedLongAdmin(page, projectId);
    await page.setViewportSize({ width, height: 900 });
    const bad: string[] = [];
    for (const route of [...LIST_ROUTES, ...itemPages]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      // The scan list lives in the browser: type the seeded color's gtin so its line has long
      // values, then tick the line (6.9.1 Step 7): the bar shows under the sticky Filters & Order
      // card, and the page must still not scroll sideways with it.
      if (route === "/filament/spools/scan") {
        await seedScanLine(page);
        await table(page, "Bulk add spools").getByRole("checkbox").first().check();
        await expect(page.getByRole("button", { name: /^Delete \d+/ })).toBeVisible();
      }
      if (await hasHorizontalScroll(page)) bad.push(`${route}: the page`);
      for (const section of await page.locator("section[data-layout]").all()) {
        const name = (await section.getAttribute("aria-label")) ?? "?";
        if (await section.evaluate((el) => el.scrollWidth > el.clientWidth))
          bad.push(`${route}: ${name}`);
        // In `several` the list keeps its bar, and every card keeps a title.
        if ((await section.getAttribute("data-layout")) === "several") {
          const root = section.locator("xpath=..");
          if ((await root.getByRole("button", { name: /^(Filters|Order)/ }).count()) === 0)
            bad.push(`${route}: ${name} has no bar`);
          // A card is a row with its cells' roles (the "no rows" line has none).
          const cards = section.locator("tbody tr:has(> td[data-role])");
          for (let i = 0; i < (await cards.count()); i++) {
            const title = cards.nth(i).locator("> td[data-role='title']");
            if (!(await title.count()) || !(await title.innerText()).trim())
              bad.push(`${route}: ${name} card ${i + 1} has no title`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
}

// 6.9.1 Step 7: the bulk add page's windows - Edit on a line, and Bulk edit… over the ticked
// lines - don't scroll sideways at 390 px. One test per window, so each fails by name.
for (const window of ["Edit", "Bulk edit"] as const) {
  test(`bulk add: the ${window} window doesn't scroll sideways at 390 px`, async ({ page }) => {
    await page.setViewportSize(phone);
    await seedScanLine(page);
    if (window === "Bulk edit") {
      // Bulk edit works on the ticked lines: tick the line, open the bar's window.
      await table(page, "Bulk add spools").getByRole("checkbox").first().check();
      await page.getByRole("button", { name: "Bulk edit…" }).click();
    } else {
      // The line's Edit icon: its label names the line ("Edit {{name}}").
      await page
        .getByRole("button", { name: /^Edit / })
        .first()
        .click();
    }
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(
      await hasHorizontalScroll(page),
      `${window}: the page behind the window scrolls sideways`,
    ).toBe(false);
    expect(
      await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
      `${window}: the window scrolls sideways`,
    ).toBe(false);
  });
}

// Step 33: no pictures in any list's cards - no thumbnail, logo or model picture at any width.
test("lists show no pictures", async ({ page, app }) => {
  await seedProject(app.api, "Card project");
  await seedModel(app.api);
  for (const width of [1280, phone.width]) {
    await page.setViewportSize({ width, height: 800 });

    await page.goto("/projects");
    const projects = table(page, "Projects");
    await expect(projects.getByRole("link", { name: "Card project" })).toBeVisible();
    for (const t of await page.getByRole("table").all())
      await expect(t.locator("img")).toHaveCount(0);
    // The folder icon that stood in for a missing picture is gone too.
    await expect(projects.locator(".lucide-folder-kanban")).toHaveCount(0);

    await page.goto("/catalog/printers");
    await expect(table(page, "Brands").getByRole("link", { name: "Acme" })).toBeVisible();
    await expect(table(page, "Printer models").getByRole("link").first()).toBeVisible();
    for (const t of await page.getByRole("table").all())
      await expect(t.locator("img")).toHaveCount(0);

    await page.goto("/catalog/filament");
    await expect(table(page, "Filament brands")).toBeVisible();
    for (const t of await page.getByRole("table").all())
      await expect(t.locator("img")).toHaveCount(0);
  }
});

// Step 44: resizing the window, the list goes from one line to cards once, never back. The layout
// is judged minus `shellBonus`, so the sidebar's shrinking never gives the list more room back.
test("resizing the window, a list goes from one line to cards once, never back", async ({
  page,
  app,
}) => {
  await seedPrinter(app.api, "P1");
  await seed(app.api);
  await seedSpool(app.api);
  await asAdmin(page);

  const widths: number[] = [];
  for (let w = 1400; w >= 360; w -= 16) widths.push(w);
  widths.push(1030, 1024, 1023, 1018, 774, 768, 767, 762);
  widths.sort((a, b) => b - a);

  for (const route of ["/printers", "/clients", "/filament", "/catalog/printers"]) {
    await page.goto(route);
    const first = page.locator("table[data-layout]").first();
    await expect(first.locator("tbody tr").first()).toBeVisible();
    let cardsSeen = false;
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      const current = await first.getAttribute("data-layout");
      if (cardsSeen)
        expect(current, `${route} at ${width} px went back to "line" after cards`).not.toBe("line");
      if (current === "several") cardsSeen = true;
    }
  }
});

// Step 55: resizing the window, a card's fields never go back to fewer lines. The fields per row
// are judged on the width minus `shellBonus` (Step 44), and the 130 px field rule sits under 680 px.
test("resizing the window, a card's fields never go back to fewer lines", async ({ page, app }) => {
  const printer = await seedPrinter(app.api);
  for (let i = 0; i < 3; i++)
    await app.api("POST", "/api/prints", {
      printerId: printer.id,
      startedAt: new Date().toISOString(),
      usages: [],
      title: `Print ${i}`,
      outcome: "success",
    });
  await seed(app.api);
  await asAdmin(page);

  const widths: number[] = [];
  for (let w = 1400; w >= 360; w -= 16) widths.push(w);
  widths.push(1030, 1024, 1023, 1018, 790, 782, 781, 774, 768, 767, 762, 700, 690, 680);
  widths.sort((a, b) => b - a);

  for (const route of ["/prints", "/printers"]) {
    await page.goto(route);
    const first = page.locator("table[data-layout]").first();
    await expect(first.locator("tbody tr").first()).toBeVisible();
    let before = 0;
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      // The lines the first card's fields take: its fields' distinct rounded tops, 0 in `line`.
      const lines = await first.evaluate((t) => {
        if (t.getAttribute("data-layout") !== "several") return 0;
        const fields = t.querySelectorAll("tbody tr:first-child > td[data-role='field']");
        return new Set([...fields].map((f) => Math.round(f.getBoundingClientRect().top))).size;
      });
      expect(
        lines,
        `${route} at ${width} px: ${before} → ${lines} lines of fields`,
      ).toBeGreaterThanOrEqual(before);
      before = lines;
    }
  }
});
