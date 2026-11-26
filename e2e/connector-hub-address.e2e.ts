// A real connector (apps/connector, from source) paired with the test's hub through another address,
// which then goes away: the hub "moved". Change hub address on the connector's own page brings it
// back without pairing again (6.3.0 Step 7b).
import { tcpProxy } from "../apps/connector/src/testProxy.ts";
import { testTimeout } from "../test-timeout.ts";
import { startConnector } from "./connectorProcess.ts";
import { expect, test } from "./fixtures.ts";

test("connector: the hub moved, Change hub address keeps the pairing", async ({ page, app }) => {
  test.setTimeout(testTimeout(90_000, 0));
  const post = async (path: string, data: object) =>
    (await page.request.post(path, { data })).json();
  const ana = await post("/api/auth/setup", {
    displayName: "Ana Admin",
    email: "ana@example.com",
    password: "correct horse",
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  const { code } = await post("/api/hub/pairing-codes", { userId: ana.user?.id ?? ana.id });

  // Paired at an address that is about to go away.
  const old = await tcpProxy(app.url);
  const connector = await startConnector(["--hub-url", old.url, "--pairing-code", code]);
  try {
    type Device = { id: string; online: boolean; hubUrl: string | null };
    const device = async () =>
      ((await (await page.request.get("/api/hub/devices")).json()) as Device[])[0];
    await expect
      .poll(async () => (await device())?.hubUrl, { timeout: testTimeout(30_000, 0) })
      .toBe(old.url);
    const { id } = await device();

    await old.close(); // the hub "moved"
    await page.goto(`${connector.url}/local`);
    // The page reloads itself every 5 s.
    await expect(page.getByText("Offline, retrying")).toBeVisible({
      timeout: testTimeout(30_000, 0),
    });

    await page.getByRole("link", { name: "Change hub address" }).click();
    await expect(page.getByRole("heading", { name: "Change hub address" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Hub address" })).toHaveValue(old.url);
    await page.getByRole("textbox", { name: "Hub address" }).fill(app.url);
    await page.getByRole("button", { name: "Change address" }).click();
    await expect(page).toHaveURL(`${connector.url}/local`);
    await expect(page.getByText("Online", { exact: true })).toBeVisible({
      timeout: testTimeout(30_000, 0),
    });
    await expect(page.getByRole("link", { name: app.url })).toBeVisible();

    // The machine page says which address it uses now; it is still the same device.
    await page.goto(`${app.url}/hub/devices/${id}`);
    await expect(page.getByRole("region", { name: "Connection" })).toContainText(
      `Reaches the hub at ${app.url}`,
    );
    expect(await (await page.request.get("/api/hub/devices")).json()).toHaveLength(1);
  } finally {
    await connector.stop();
    await old.close();
  }
});
