import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  filamentOf,
  hasHorizontalScroll,
  openBulkEdit,
  openFilter,
  pick,
  seedFilament,
  seedProject,
  seedSpool,
  sortBy,
} from "./helpers.ts";

/** Opens the column's filter popover in the bar and applies a minimum. */
const filterBy = async (page: Page, column: string, min: string) => {
  const popover = await openFilter(page, column);
  await popover.getByLabel("Min").fill(min);
  await popover.getByRole("button", { name: "Apply" }).click();
};

test("print review: sort and filter the queue, an empty result keeps the table", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });

  // The run records the prints at once: no spool is theirs, so their filament waits in the queue.
  await page.goto("/prints/review");
  const rows = page.getByRole("region", { name: /./ }).getByRole("row");
  await expect(rows).toHaveCount(4); // header + the three mock prints (10, 20 and 30 g)
  await sortBy(page, "Used", "ascending");
  await expect(rows.nth(1)).toContainText("10");
  await sortBy(page, "Used", "descending");
  await expect(rows.nth(1)).toContainText("30");

  await filterBy(page, "Used", "15");
  await expect(rows).toHaveCount(3);
  await filterBy(page, "Used", "500");
  await expect(page.getByText("No results")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(4);
});

test("print review: a viewer sees the queue without the spool picker or buttons", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  const password = "correct horse";
  await app.api("POST", "/api/auth/setup", {
    displayName: "Ana Admin",
    email: "ana@example.com",
    password,
  });
  await page.request.post("/api/auth/login", { data: { email: "ana@example.com", password } });
  await page.request.post("/api/users", {
    data: {
      displayName: "Vic Viewer",
      email: "vic@example.com",
      password,
      roleId: "00000000-0000-4000-8000-000000000003",
    },
  });
  await page.context().clearCookies();
  await page.request.post("/api/auth/login", { data: { email: "vic@example.com", password } });

  await page.goto("/prints/review");
  const rows = page.getByRole("region", { name: /./ }).getByRole("row");
  await expect(rows).toHaveCount(4);
  await expect(page.getByRole("columnheader", { name: "Used" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Spool" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Assign" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add new spool" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Don't track" })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});

test("print review: prints can be imported with no project (calibration prints)", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await seedProject(app.api);

  // Reviewed by hand, before any run: no project matches their titles, so each asks for one.
  await page.goto(`/import/integration/${id}/prints`);
  await expect(page.getByText("Pick a project, or No project").first()).toBeVisible();
  const form = await openBulkEdit(page);
  await pick(form.getByRole("combobox", { name: "Project", exact: true }), "Set a value");
  await pick(
    form.getByRole("combobox", { name: "Value for Project" }),
    "No project (e.g. a calibration print)",
  );
  await form.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByText("Pick a project, or No project")).toHaveCount(0);
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Import \d+ rows?$/ })
    .click();
  await expect(page.getByText(/^Import finished/)).toBeVisible();
  const prints = await app.api<{ items: { projectId: string | null }[] }>("GET", "/api/prints");
  expect(prints.items.length).toBe(3);
  expect(prints.items.every((p) => p.projectId === null)).toBe(true);
});

test("import review: sort, filter and page cover every row", async ({ page }) => {
  const lines = ["Brand;Material;Initial weight (g)"];
  for (let i = 1; i <= 30; i++) lines.push(`Acme;PLA;${i * 10}`);
  await page.goto("/import");
  await page.getByLabel("Upload a file").setInputFiles({
    name: "spools.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(lines.join("\n")),
  });
  const rows = page.getByRole("region", { name: /./ }).getByRole("row");
  await expect(page.getByText("1–25 of 30")).toBeVisible();

  // Sorting runs over all 30 rows, not just the visible page.
  await sortBy(page, "Initial weight (g)", "ascending");
  await sortBy(page, "Initial weight (g)", "descending");
  await expect(rows.nth(1)).toContainText("300");

  await filterBy(page, "Initial weight (g)", "250");
  await expect(page.getByText("1–6 of 6")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("1–25 of 30")).toBeVisible();
});

test("choice filters search as you type and work from the keyboard", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Upload a file").setInputFiles({
    name: "spools.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Brand;Material;Initial weight (g)\nAcme;PLA;100"),
  });
  const popover = await openFilter(page, "Action");
  const search = popover.getByRole("searchbox", { name: "Search Action" });
  await search.fill("sk");
  await expect(popover.getByLabel("Skip")).toBeVisible();
  await expect(popover.getByLabel("Create")).toBeHidden();
  await search.fill("zzz");
  await expect(popover.getByText("No matches")).toBeVisible();
  await search.fill("cre");
  await search.press("ArrowDown");
  await expect(popover.getByLabel("Create")).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter"); // submits the form: applies the filter
  await expect(page.getByText("1–1 of 1")).toBeVisible();
  await page.getByRole("button", { name: /^Filter by Action/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox", { name: "Search Action" })).toBeHidden();
});

test("print review: a short spool splits the print over spools, or its weight is corrected", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  // One brand and material for all three spools: seedFilament is once per test.
  const filament = await seedFilament(app.api);
  const spool = (grams: number) =>
    app.api<{ id: string }>("POST", "/api/filament/spools", {
      ...filamentOf(filament),
      colorHex: "#ff0000",
      initialGrams: grams,
    });
  await spool(5);
  await spool(100);
  await spool(2);

  // The mock prints are 10, 20 and 30 g; sort by grams so the 10 g slot is first.
  await page.goto("/prints/review");
  const rows = page.getByRole("region", { name: /./ }).getByRole("row");
  // The review list is too wide for one line, so it shows cards: sort with the bar.
  await sortBy(page, "Used", "ascending");
  await expect(rows.nth(1)).toContainText("10");

  // Row 1: the 5 g spool is too short; the dialog offers to split over the 100 g spool.
  await rows.nth(1).getByRole("combobox").click();
  await page
    .getByRole("listbox")
    .getByText(/· 5 g left$/)
    .click();
  await rows.nth(1).getByRole("button", { name: "Assign" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Not enough filament on the spool")).toBeVisible();
  await expect(dialog.getByRole("tooltip")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Hint" }).first().hover();
  await expect(dialog.getByRole("tooltip")).toContainText(
    "Recorded weights are often a little off",
  );
  await page.mouse.move(0, 0);
  await expect(dialog.getByRole("tooltip")).toHaveCount(0);
  await expect(dialog.getByText("Other spools finished the print")).toBeVisible();
  await dialog.getByRole("combobox", { name: "Next spool" }).click();
  await page
    .getByRole("listbox")
    .getByText(/· 100 g left$/)
    .click();
  await expect(dialog.getByText("gives its last 5 g and is marked empty")).toBeVisible();
  await expect(dialog.getByText("takes 5 g")).toBeVisible();
  await dialog.getByRole("button", { name: "Assign", exact: true }).click();
  // 2 rows left: the 20 g and 30 g slots.
  await expect(rows).toHaveCount(3);
  const spools = await app.api<{ items: { remainingGrams: number | null; status: string }[] }>(
    "GET",
    "/api/filament/spools?pageSize=100",
  );
  const empty = spools.items.find((s) => s.remainingGrams === 0);
  expect(empty?.status).toBe("empty"); // the 5 g spool: empty after giving its last
  expect(spools.items.some((s) => s.remainingGrams === 95)).toBe(true); // the 100 g spool: took 5

  // Row 2 (20 g): the 2 g spool, corrected instead.
  await rows.nth(1).getByRole("combobox").click();
  await page
    .getByRole("listbox")
    .getByText(/· 2 g left$/)
    .click();
  await rows.nth(1).getByRole("button", { name: "Assign" }).click();
  await dialog.getByText("The spool had more than recorded: correct its weight").click();
  await expect(dialog.getByRole("button", { name: "Assign", exact: true })).toBeDisabled();
  await dialog.getByText("No, keep it in use. It can still be picked at 0 g.").click();
  await dialog.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(rows).toHaveCount(2); // one row left
  const after = await app.api<{ items: { remainingGrams: number; status: string }[] }>(
    "GET",
    "/api/filament/spools?pageSize=100",
  );
  const twoGram = after.items.find((s) => s.status === "in_use" && s.remainingGrams === 0);
  expect(twoGram).toBeDefined();
  // The corrected spool is still offered on the last row, at 0 g.
  await rows.nth(1).getByRole("combobox").click();
  await expect(page.getByRole("listbox").getByText("· 0 g left")).toBeVisible();
  await page.keyboard.press("Escape");
});

test("print review: select all, assign one spool and report the rows it can't take, then stop tracking", async ({
  page,
  app,
}) => {
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  await seedSpool(app.api, 15); // takes the 10 g slot, not the 20 and 30 g ones

  await page.goto("/prints/review");
  await page.getByRole("checkbox", { name: "Select all matching rows, on every page" }).click();
  await expect(page.getByText("3 selected")).toBeVisible();

  await page.getByRole("button", { name: "Assign a spool…" }).click();
  const dialog = page.getByRole("dialog");
  await pick(dialog.getByRole("combobox", { name: "Spool" }), 1);
  await dialog.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(page.getByText("Assigned 1 of 3")).toBeVisible();
  // The two it couldn't take stay selected.
  await expect(page.getByText("2 selected")).toBeVisible();

  await page.getByRole("button", { name: "Don't track", exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Don't track" }).click();
  await expect(page.getByText("Nothing to review")).toBeVisible();
});

test("print review: on a phone a card is picked and assigned without scrolling sideways", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  await seedSpool(app.api, 100); // holds the 10 g slot's grams

  await page.goto("/prints/review");
  const region = page.getByRole("region", { name: /./ });
  const rows = region.getByRole("row");
  await expect(rows).toHaveCount(4);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Picking a spool can make the card wider: the layout holds while the picker keeps the focus.
  const before = await region.getAttribute("data-layout");
  const combo = rows.nth(1).getByRole("combobox");
  await pick(combo, 1);
  await expect(combo).toHaveValue(/Acme/);
  expect(await region.getAttribute("data-layout")).toBe(before);
  // The picked spool's whole name shows in the card, whole on a phone.
  // The closed listbox holds the same text; only the card's line is visible.
  await expect(
    rows
      .nth(1)
      .getByText("001-Acme PLA Basic #ff0000 · 100 g left")
      .locator("visible=true")
      .first(),
  ).toBeVisible();

  await rows.nth(1).getByRole("button", { name: "Assign" }).click();
  await expect(rows).toHaveCount(3); // the slot is assigned and leaves the queue
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("print review: two rows ticked and assigned together on a wide screen", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
    adapterId: "mock",
    secrets: { token: "t" },
  });
  await app.api("PATCH", `/api/integrations/${id}`, {
    policies: [{ type: "prints", mode: "auto", frequency: "1h" }],
  });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
  await app.api("POST", `/api/integrations/${id}/sync`, { type: "prints" });
  await seedSpool(app.api, 100);

  await page.goto("/prints/review");
  const rows = page.getByRole("region", { name: /./ }).getByRole("row");
  await expect(rows).toHaveCount(4);
  await rows.nth(1).getByRole("checkbox").check();
  await rows.nth(2).getByRole("checkbox").check();
  await expect(page.getByText("2 selected")).toBeVisible();

  await page.getByRole("button", { name: "Assign a spool…" }).click();
  const dialog = page.getByRole("dialog");
  await pick(dialog.getByRole("combobox", { name: "Spool" }), 1);
  await dialog.getByRole("button", { name: "Assign", exact: true }).click();
  // Both take from the spool, so no row is blocked and none is reported: the queue keeps one row.
  await expect(rows).toHaveCount(2);
  await expect(page.getByText("2 selected")).toHaveCount(0);
  expect(await hasHorizontalScroll(page)).toBe(false);
});
