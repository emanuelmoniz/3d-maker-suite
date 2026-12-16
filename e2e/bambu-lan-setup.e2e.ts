import { expect, test } from "./fixtures.ts";
import { pick, seedPrinter } from "./helpers.ts";

const NOT_HEARD = /The printer's announcement wasn't heard/;
const BUSY = /The printer answered but takes no more connections/;
const SAVE_ANYWAY = /you can save without a passing test/;

// Plan 6.3.0 Step 6: a serial alone is found by the printer's announce, which a container on a bridge
// network or another subnet never hears. The text asks for the IP, and only then.
test("Bambu LAN with a serial alone and no announce asks for the IP", async ({ page }) => {
  let host: string | undefined;
  await page.route("**/api/integrations/test", (route) => {
    host = route.request().postDataJSON().config.host;
    return route.fulfill({ json: { ok: false, code: "unreachable" } });
  });
  await page.goto("/integrations/new");
  await page.getByRole("radio", { name: "Bambu Lab printer (LAN)" }).check();
  await page.getByLabel(/^Serial number/).fill("01P00A000000000");
  await page.getByLabel(/^Access code/).fill("12345678");
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText(NOT_HEARD)).toBeVisible();
  expect(host).toBeUndefined();

  // With an address, the printer really can't be reached: the general text stays.
  await page.getByLabel(/^Printer IP/).fill("192.0.2.10");
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText("The vendor service can't be reached.")).toBeVisible();
  await expect(page.getByText(NOT_HEARD)).toHaveCount(0);
});

for (const width of [375, 1440])
  test(`Bambu LAN setup asks for the IP or the serial (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let posted = false;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/api/integrations")) posted = true;
    });
    await page.goto("/integrations/new");
    await page.getByRole("radio", { name: "Bambu Lab printer (LAN)" }).check();
    await page.getByLabel(/^Access code/).fill("12345678");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    const ip = page.getByLabel(/^Printer IP/);
    await expect(page.getByText("Enter the printer's IP or its serial number.")).toBeVisible();
    await expect(ip).toHaveAttribute("aria-invalid", "true");
    expect(posted).toBe(false);
    // Typing clears it.
    await ip.fill("192.0.2.10");
    await expect(page.getByText("Enter the printer's IP or its serial number.")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });

// Plan 6.4.0 Step 15c: a printer at its connection limit says so, and moving it doesn't wait for it.
test("Bambu LAN at its connection limit says so instead of unreachable", async ({ page }) => {
  await page.route("**/api/integrations/test", (route) =>
    route.fulfill({ json: { ok: false, code: "busy" } }),
  );
  await page.goto("/integrations/new");
  await page.getByRole("radio", { name: "Bambu Lab printer (LAN)" }).check();
  await page.getByLabel(/^Printer IP/).fill("192.0.2.10");
  await page.getByLabel(/^Access code/).fill("12345678");
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText(BUSY)).toBeVisible();
  // Nothing is being moved on the add form.
  await expect(page.getByText(SAVE_ANYWAY)).toHaveCount(0);
});

// A saved network printer (the mock one: saving a Bambu one needs a printer that answers).
test("moving a printer at its connection limit saves without a passing test", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  const mine = await seedPrinter(app.api, "Becas");
  await page.goto("/");
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: "correct horse" },
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  const me = await (await page.request.get("/api/auth/me")).json();
  const { code } = await (
    await page.request.post("/api/hub/pairing-codes", { data: { userId: me.user.id } })
  ).json();
  const { deviceId } = await app.api<{ deviceId: string }>("POST", "/api/hub/pair", {
    code,
    name: "WS-1",
    os: "win32",
  });
  await page.request.patch(`/api/hub/devices/${deviceId}`, { data: { reachPrinters: true } });
  const created = await page.request.post("/api/integrations", {
    data: {
      adapterId: "mock-host",
      config: { host: "voron.lan" },
      secrets: { token: "ana" },
      printer: mine.id,
    },
  });
  const { id } = await created.json();
  await page.route("**/api/integrations/test", (route) =>
    route.fulfill({ json: { ok: false, code: "busy" } }),
  );

  await page.goto(`/integrations/${id}/edit`);
  const testButton = page.getByRole("button", { name: "Test", exact: true });
  await testButton.click();
  await expect(page.getByText(BUSY)).toBeVisible();
  await expect(page.getByText(SAVE_ANYWAY)).toHaveCount(0);
  // The machine is the list's second option, after "This server".
  await pick(page.getByLabel("Reached from"), 1);
  await testButton.click();
  await expect(page.getByText(SAVE_ANYWAY)).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL(/\/integrations#integration-/);
  expect((await (await page.request.get(`/api/integrations/${id}`)).json()).deviceId).toBe(
    deviceId,
  );
});
