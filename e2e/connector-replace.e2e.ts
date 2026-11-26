// Two real connectors (apps/connector, from source) and the test's hub: Replace with a new computer
// on the machine page gives a code that pairs a second connector in the first one's place
// (6.3.0 Step 7d). The device stays one, with its name; the old connector is removed.
import { testTimeout } from "../test-timeout.ts";
import { startConnector } from "./connectorProcess.ts";
import { expect, test } from "./fixtures.ts";

test("connector: Replace with a new computer keeps the device and removes the old one", async ({
  page,
  app,
}) => {
  test.setTimeout(testTimeout(120_000, 0));
  const post = async (path: string, data: object) =>
    (await page.request.post(path, { data })).json();
  const ana = await post("/api/auth/setup", {
    displayName: "Ana Admin",
    email: "ana@example.com",
    password: "correct horse",
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  const { code } = await post("/api/hub/pairing-codes", { userId: ana.user?.id ?? ana.id });
  const devices = async () =>
    (await (await page.request.get("/api/hub/devices")).json()) as {
      id: string;
      name: string;
      online: boolean;
    }[];

  const old = await startConnector([
    "--hub-url",
    app.url,
    "--pairing-code",
    code,
    "--name",
    "Old PC",
  ]);
  let fresh: Awaited<ReturnType<typeof startConnector>> | undefined;
  try {
    await expect
      .poll(async () => (await devices())[0]?.online, { timeout: testTimeout(30_000, 0) })
      .toBe(true);
    const [device] = await devices();

    await page.goto(`/hub/devices/${device?.id}`);
    await page.getByRole("button", { name: "Replace with a new computer" }).click();
    const dialog = page.getByRole("dialog", { name: "Replace Old PC with a new computer" });
    await expect(dialog.getByRole("link", { name: "Steps for the move" })).toHaveAttribute(
      "href",
      /Connector-Setup#move-to-a-new-computer$/,
    );
    await dialog.getByRole("button", { name: "Create code" }).click();
    const shown = page.getByRole("dialog", { name: "Code for the new computer" });
    const replace = (await shown.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).textContent()) ?? "";
    await shown.getByRole("button", { name: "Done" }).click();

    fresh = await startConnector([
      "--hub-url",
      app.url,
      "--pairing-code",
      replace,
      "--name",
      "New PC",
    ]);
    // Still one device, the same one, with its name, online through the new connector.
    await expect
      .poll(async () => (await devices()).map((d) => [d.id, d.name, d.online]), {
        timeout: testTimeout(30_000, 0),
      })
      .toEqual([[device?.id, "Old PC", true]]);

    await page.goto(`${old.url}/local`);
    await expect(
      page.getByText("This device was removed from the hub. Pair it again to reconnect."),
    ).toBeVisible({ timeout: testTimeout(30_000, 0) });
    await page.goto(`${fresh.url}/local`);
    await expect(page.getByRole("definition").filter({ hasText: "Old PC" })).toBeVisible({
      timeout: testTimeout(30_000, 0),
    });
  } finally {
    await old.stop();
    await fresh?.stop();
  }
});
