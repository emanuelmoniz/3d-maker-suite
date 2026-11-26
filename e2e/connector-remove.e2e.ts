// A real connector (apps/connector, from source) paired with the test's hub: Unpair on its own page
// takes the device off the hub (6.3.0 Step 7c). A source install can't remove itself, so it offers
// no Remove this computer.
import { testTimeout } from "../test-timeout.ts";
import { startConnector } from "./connectorProcess.ts";
import { expect, test } from "./fixtures.ts";

test("connector: Unpair removes the device from Hub management", async ({ page, app }) => {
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

  const connector = await startConnector(["--hub-url", app.url, "--pairing-code", code]);
  try {
    const devices = async () =>
      (await (await page.request.get("/api/hub/devices")).json()) as unknown[];
    await expect
      .poll(async () => (await devices()).length, { timeout: testTimeout(30_000, 0) })
      .toBe(1);

    await page.goto(`${connector.url}/local`);
    await expect(page.getByRole("button", { name: "Unpair" })).toBeVisible({
      timeout: testTimeout(30_000, 0),
    });
    await expect(page.getByRole("button", { name: "Remove this computer…" })).toHaveCount(0);
    await page.getByRole("button", { name: "Unpair" }).click();
    await expect(page.getByRole("heading", { name: "Unpair from the hub?" })).toBeVisible();
    await page.getByRole("button", { name: "Unpair" }).click();
    await expect(page.getByText("Unpaired. The hub removed this device.")).toBeVisible();

    expect(await devices()).toHaveLength(0);
    // Back on the pair screen after the notice.
    await expect(page.getByRole("heading", { name: "Pair with your hub" })).toBeVisible({
      timeout: testTimeout(15_000, 0),
    });
  } finally {
    await connector.stop();
  }
});
