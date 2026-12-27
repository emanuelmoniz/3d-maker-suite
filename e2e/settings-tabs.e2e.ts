import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { asAdmin, pick } from "./helpers.ts";

const PASSWORD = "correct horse";
// The seeded Viewer role (migration 0086).
const VIEWER = "00000000-0000-4000-8000-000000000003";
const EDITOR = "00000000-0000-4000-8000-000000000002";

const tabs = (page: Page) => page.getByRole("navigation", { name: "Settings sections" });

const ALL_TABS = [
  "General",
  "Hub",
  "Tags",
  "Integrations",
  "Users and roles",
  "Accounting",
  "Documents",
  "Emails",
  "AI",
  "Data",
  "Logs",
];

test("settings tabs: each opens at its address, and the sidebar has none of them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  await page.goto("/settings");
  await expect(tabs(page).getByRole("link")).toHaveText(ALL_TABS);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");

  for (const [name, path] of [
    ["Hub", /\/settings\/hub$/],
    ["Tags", /\/settings\/tags$/],
    ["Integrations", /\/settings\/integrations$/],
    ["Users and roles", /\/settings\/users$/],
    ["Accounting", /\/settings\/accounting$/],
    ["Documents", /\/settings\/documents$/],
    ["Emails", /\/settings\/emails$/],
    ["Data", /\/settings\/data\/import$/],
    ["Logs", /\/settings\/logs$/],
  ] as const) {
    const tab = tabs(page).getByRole("link", { name, exact: true });
    await tab.click();
    await expect(page).toHaveURL(path);
    await expect(tab).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  }

  const side = page.getByRole("complementary");
  for (const name of ["Hub", "Integrations", "Import | Export", "Logs"])
    await expect(side.getByRole("link", { name, exact: true })).toHaveCount(0);
  await expect(side.getByRole("link", { name: "Settings" })).toBeVisible();

  // A tab's sub-page keeps its address and goes back to its tab.
  await page.goto("/integrations/new");
  await expect(side.getByRole("link", { name: "Settings" })).toHaveAttribute(
    "data-status",
    "active",
  );
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/settings\/integrations$/);
});

test("settings tabs: old addresses land on their tab with search and hash", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  for (const [from, to] of [
    ["/hub", "/settings/hub"],
    ["/integrations", "/settings/integrations"],
    ["/integrations?via=abc#bambu-studio", "/settings/integrations?via=abc#bambu-studio"],
    ["/import", "/settings/data/import"],
    ["/settings/data", "/settings/data/import"],
    ["/logs", "/settings/logs"],
    ["/users", "/settings/users"],
    ["/users/roles", "/settings/users/roles"],
    ["/settings/roles", "/settings/users/roles"],
    ["/settings/roles?x=1#roles", "/settings/users/roles?x=1#roles"],
  ]) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(tabs(page)).toBeVisible();
  }
});

test("settings tabs: a viewer sees only theirs, and a hidden tab's address can't open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.request.post("/api/users", {
    data: {
      displayName: "Vic Viewer",
      email: "vic@example.com",
      password: PASSWORD,
      roleId: VIEWER,
    },
  });
  await page.context().clearCookies();
  await page.request.post("/api/auth/login", {
    data: { email: "vic@example.com", password: PASSWORD },
  });

  await page.goto("/settings");
  await expect(tabs(page).getByRole("link", { name: "General" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(tabs(page).getByRole("link")).toHaveText(["General"]);

  for (const path of [
    "/settings/hub",
    "/settings/tags",
    "/settings/integrations",
    "/settings/users",
    "/settings/users/roles",
    "/settings/roles",
    "/settings/accounting",
    "/settings/documents",
    "/settings/emails",
    "/settings/data/import",
    "/settings/data/export",
    "/settings/logs",
    "/hub",
    "/logs",
  ]) {
    // An admin area without the right says so (6.2.0 Step 3f); the old addresses land on their tab.
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "You can't open this" }), path).toBeVisible();
    await expect(page, path).toHaveURL(/\/settings\/[a-z/]+$/);
    await expect(page.getByRole("link", { name: "Go to the dashboard" })).toBeVisible();
  }
});

test("settings tabs: Integrations is for integrations.manage, whatever an editor may sync", async ({
  page,
}) => {
  // 6.3.0 Step 8g: an editor's slicer tasks are on Catalog → Sources, the card had nothing for them.
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  const { id } = await (
    await page.request.post("/api/integrations", { data: { adapterId: "orca-slicer" } })
  ).json();
  await page.request.patch(`/api/integrations/${id}`, {
    data: { policies: [{ type: "brands", editorSync: true, editorReview: true }] },
  });
  await page.goto("/settings");
  await expect(tabs(page).getByRole("link", { name: "Integrations" })).toBeVisible();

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
  await page.goto("/settings");
  await expect(tabs(page).getByRole("link", { name: "General" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(tabs(page).getByRole("link", { name: "Integrations" })).toHaveCount(0);
  // The address lands on General, as for any hidden tab.
  await page.goto("/settings/integrations");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(tabs(page).getByRole("link", { name: "General" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("settings tabs: a switch's (i) sits level with its label, at 1280 and 390 px", async ({
  page,
}) => {
  // Start at login is hidden in a dev run (no launch command): the route answers as supported.
  await page.route("**/api/server-config/autostart", (route) =>
    route.fulfill({ json: { supported: true, enabled: false } }),
  );
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await asAdmin(page);
    await page.goto("/settings");
    const names = ["Start at login", "Hub", "AI", "Accounting", "User accounts"];
    for (const name of names)
      await expect(page.getByRole("switch", { name, exact: true })).toBeVisible();
    for (const name of names) {
      const mid = await page.evaluate((name) => {
        const labelEl = [...document.querySelectorAll("label")].find(
          (l) => l.textContent?.trim() === name,
        ) as HTMLElement | undefined;
        const hintEl = labelEl?.parentElement?.querySelector("[data-hint]") as HTMLElement | null;
        if (!labelEl || !hintEl) return null;
        const midY = (el: HTMLElement) => {
          const b = el.getBoundingClientRect();
          return b.y + b.height / 2;
        };
        return { label: midY(labelEl), hint: midY(hintEl) };
      }, name);
      expect(mid, `${name} has a switch and a (i) beside it`).not.toBeNull();
      const gap = mid ? Math.abs(mid.label - mid.hint) : Number.POSITIVE_INFINITY;
      expect(gap, `${name}: the (i) is not level with the label`).toBeLessThanOrEqual(1);
    }
  }
});

test("settings tabs: work by keyboard and scroll inside their row at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await asAdmin(page);
  await page.goto("/settings/logs");
  const logs = tabs(page).getByRole("link", { name: "Logs" });
  await expect(logs).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  const data = tabs(page).getByRole("link", { name: "Data" });
  await data.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/settings\/data\/import$/);
  await expect(data).toHaveAttribute("aria-current", "page");
  await expect(data).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("settings tabs: Users and roles has a Users and a Roles tab", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.goto("/settings/users");
  const inner = page.getByRole("navigation", { name: "Users and roles" });
  await expect(inner.getByRole("link")).toHaveText(["Users", "Roles"]);
  const users = inner.getByRole("link", { name: "Users" });
  const roles = inner.getByRole("link", { name: "Roles" });
  await expect(users).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("table", { name: "Users" })).toBeVisible();

  await roles.click();
  await expect(page).toHaveURL(/\/settings\/users\/roles$/);
  await expect(roles).toHaveAttribute("aria-current", "page");
  await expect(users).not.toHaveAttribute("aria-current", "page");
  await expect(tabs(page).getByRole("link", { name: "Users and roles" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("table", { name: "Roles" })).toBeVisible();
});

test("settings tabs: Data has an Import and an Export tab, with no page title or zip card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.goto("/settings/data");
  await expect(page).toHaveURL(/\/settings\/data\/import$/);
  const data = page.getByRole("navigation", { name: "Import and export" });
  await expect(data.getByRole("link")).toHaveText(["Import", "Export"]);
  await expect(page.getByRole("region", { name: "Import" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Export" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Import | Export" })).toHaveCount(0);
  await expect(page.getByText("Printer and filament presets from a slicer")).toHaveCount(0);

  await data.getByRole("link", { name: "Export" }).click();
  await expect(page).toHaveURL(/\/settings\/data\/export$/);
  await expect(page.getByRole("region", { name: "Export" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Import" })).toHaveCount(0);
});

test("settings tabs: the Export tab offers Email templates as one file, without a Format", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.goto("/settings/data/export");
  await pick(page.getByRole("combobox", { name: "What to export" }), "Email templates");
  await expect(page.getByRole("combobox", { name: "Format" })).toHaveCount(0);
  await expect(
    page.getByText("One .json file with every template and its pictures."),
  ).toBeVisible();
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  expect(exported.suggestedFilename()).toBe("Email templates export.json");
});

test("settings tabs: the Export tab offers the emails as one zip, and the Import tab too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await asAdmin(page);
  await page.goto("/settings/data/export");
  await pick(page.getByRole("combobox", { name: "What to export" }), "Emails");
  await expect(page.getByRole("combobox", { name: "Format" })).toHaveCount(0);
  await expect(
    page.getByText("One .zip file with every email you may see, its message and its attachments."),
  ).toBeVisible();
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  expect(exported.suggestedFilename()).toBe("Emails export.zip");

  // The import is offered as well (6.7.0 Step 5c): admin has the Emails switch and Costs at Write.
  await page.getByRole("link", { name: "Import" }).click();
  await expect(page).toHaveURL(/\/settings\/data\/import$/);
  await page.getByRole("combobox", { name: "What to import" }).click();
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.getByText("Emails", { exact: true })).toBeVisible();
  await expect(options.getByText("Email templates", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
});
