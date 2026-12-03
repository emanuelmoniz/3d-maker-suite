import { expect, test } from "./fixtures.ts";
import { saveChanges } from "./helpers.ts";

test("hub: change a connector's user with a code from the hub", async ({ page, app }) => {
  await page.goto("/");
  const post = async (path: string, data: object) =>
    (await page.request.post(path, { data })).json();
  const ana = await post("/api/auth/setup", {
    displayName: "Ana Admin",
    email: "ana@example.com",
    password: "correct horse",
  });
  const anaId: string = ana.user?.id ?? ana.id;
  await post("/api/users", {
    displayName: "Ben Bench",
    email: "ben@example.com",
    password: "correct horse",
    roleId: "00000000-0000-4000-8000-000000000003",
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });

  // What the connector does: no session, only the code, then its token.
  const pairAna = async (name: string) => {
    const { code } = await post("/api/hub/pairing-codes", { userId: anaId });
    return app.api<{ token: string; deviceId: string }>("POST", "/api/hub/pair", { code, name });
  };
  const desk = await pairAna("Desk PC");
  const other = await pairAna("Other PC");
  const asDevice = (token: string, path: string, body?: object) =>
    fetch(`${app.url}${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
  const whoIs = async () =>
    (await (await asDevice(desk.token, "/api/auth/me")).json()).user.displayName;

  // On the machine page: a code for anyone enabled but the current user.
  const newCode = async (user: string, current: string) => {
    await page.goto(`/hub/devices/${desk.deviceId}`);
    const identity = page.getByRole("region", { name: "Identity" });
    await expect(identity).toContainText(`User: ${current}`);
    await identity.getByRole("button", { name: "Change user" }).click();
    const dialog = page.getByRole("dialog", { name: "Change this connector's user" });
    await dialog.getByLabel("User").click();
    await expect(page.getByRole("option", { name: current })).toHaveCount(0);
    await page.getByRole("option", { name: user }).click();
    await dialog.getByRole("button", { name: "Create code" }).click();
    const shown = page.getByRole("dialog").filter({ hasText: "Code for Desk PC" });
    const code = (await shown.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).textContent()) ?? "";
    await shown.getByRole("button", { name: "Done" }).click();
    await expect(shown).toBeHidden();
    return code;
  };

  const toBen = await newCode("Ben Bench", "Ana Admin");
  // Another device can't use it, and that doesn't use it up. Nothing has changed yet.
  const change = (token: string, code: string, projects: "move" | "stay") =>
    asDevice(token, "/api/hub/device/user", { code, projects });
  expect((await change(other.token, toBen, "move")).status).toBe(400);
  expect(await whoIs()).toBe("Ana Admin");

  const check = await asDevice(desk.token, "/api/hub/device/user/check", { code: toBen });
  expect(await check.json()).toEqual({
    userName: "Ben Bench",
    currentUserName: "Ana Admin",
    projects: 0,
  });
  expect((await change(desk.token, toBen, "stay")).status).toBe(200);
  expect(await whoIs()).toBe("Ben Bench");
  expect((await change(desk.token, toBen, "stay")).status).toBe(400); // used

  // The same token, no new pairing; both hub pages show it.
  await page.goto("/hub");
  const rows = page.getByRole("region", { name: "Devices" }).getByRole("row");
  await expect(rows.filter({ hasText: " PC" })).toHaveCount(2);
  await expect(rows.filter({ hasText: "Desk PC" })).toContainText("Ben Bench");
  await expect(rows.filter({ hasText: "Other PC" })).toContainText("Ana Admin");

  const back = await newCode("Ana Admin", "Ben Bench");
  expect((await change(desk.token, back, "move")).status).toBe(200);
  expect(await whoIs()).toBe("Ana Admin");
  await page.reload();
  await expect(page.getByRole("region", { name: "Identity" })).toContainText("User: Ana Admin");
});

test("hub: pair a device, edit it, revoke it", async ({ page, app }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // No page before setup: its auth check could answer after it and redirect a later page to login.
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: "correct horse" },
  });

  // Hub management is a tab of Settings only while the hub is on.
  await page.goto("/settings");
  const nav = page.getByRole("link", { name: "Hub management" });
  await expect(nav).toHaveCount(0);
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  await page.reload();
  await nav.click();
  await expect(page.getByText("No devices yet")).toBeVisible();

  await page.getByRole("button", { name: "Pair a device" }).click();
  const pair = page.getByRole("dialog", { name: "Pair a device" });
  await pair.getByLabel("User").click();
  await page.getByRole("option", { name: "Ana Admin" }).click();
  await pair.getByRole("button", { name: "Create code" }).click();
  const shown = page.getByRole("dialog").filter({ hasText: "Pairing code" });
  const code = (await shown.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).textContent()) ?? "";
  await shown.getByRole("button", { name: "Done" }).click();

  // What the connector does: no session, only the code.
  const { token } = await app.api<{ token: string }>("POST", "/api/hub/pair", {
    code,
    name: "Desk PC",
    os: "win32",
    connectorVersion: "5.0.0",
  });
  const asDevice = () =>
    fetch(`${app.url}/api/auth/me`, { headers: { authorization: `Bearer ${token}` } });
  expect((await asDevice()).status).toBe(200);
  // Online = its event stream is open, as a running connector holds it.
  const stream = new AbortController();
  const events = await fetch(`${app.url}/api/hub/events`, {
    headers: { authorization: `Bearer ${token}` },
    signal: stream.signal,
  });
  expect(events.status).toBe(200);

  await page.reload();
  const table = page.getByRole("region", { name: "Devices" });
  const row = table.getByRole("row").filter({ has: page.getByRole("link") });
  await expect(row).toContainText("Desk PC");
  await expect(row).toContainText("Online");
  await expect(row).toContainText("Ana Admin");
  // Its base OS, from what the connector reports (`win32`).
  await expect(row).toContainText("Windows");
  await expect(row).toContainText("5.0.0");
  for (const name of ["Status", "User", "Base OS", "Connector version"])
    await expect(table.getByRole("columnheader", { name })).toBeVisible();

  // Ticked, it gets Restart and Revoke; one at a time, its actions are on the machine page.
  await row.getByRole("checkbox", { name: "Select Desk PC" }).check();
  await expect(page.getByRole("button", { name: "Restart", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Revoke", exact: true })).toBeVisible();
  await row.getByRole("checkbox", { name: "Select Desk PC" }).uncheck();
  await row.getByRole("link", { name: "Desk PC" }).click();
  await expect(page.getByRole("heading", { name: "Desk PC" })).toBeVisible();
  await expect(page.getByText("Online", { exact: true })).toBeVisible();

  // What the connector does with a live request: answer on /replies/:id.
  const reader = events.body?.getReader();
  const dec = new TextDecoder();
  void (async () => {
    let text = "";
    while (reader) {
      const { done, value } = await reader.read().catch(() => ({ done: true, value: undefined }));
      if (done) return;
      text += dec.decode(value, { stream: true });
      for (const block of text.split("\n\n")) {
        const id = /"requestId":"([^"]+)"/.exec(block)?.[1];
        // Settings as a 5.5.0 connector; Stop as one before it, which doesn't know it.
        const answer = block.includes("connector.settings.get")
          ? { ok: true, result: { port: 4301, autostart: true } }
          : block.includes("connector.stop")
            ? { ok: false, code: "ENOTSUP" }
            : null;
        if (!id || !answer) continue;
        text = "";
        await fetch(`${app.url}/api/hub/device/replies/${id}`, {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify(answer),
        });
      }
    }
  })();
  await expect(page.getByLabel("Local page port")).toHaveValue("4301");
  await expect(page.getByLabel("Start with the computer")).toBeChecked();

  const identity = page.getByRole("region", { name: "Identity" });
  await expect(identity).toContainText("User: Ana Admin");
  // Both pages follow a rename of the user.
  await page.request.patch("/api/auth/me", { data: { displayName: "Ana Renamed" } });
  await page.reload();
  await expect(identity).toContainText("User: Ana Renamed");
  await identity.getByLabel("Name").fill("Laptop");
  await saveChanges(page);
  await expect(page.getByRole("heading", { name: "Laptop" })).toBeVisible();

  // An older connector doesn't know Stop: the page says it's too old.
  const actions = page;
  await actions.getByRole("button", { name: "Stop connector" }).click();
  await page
    .getByRole("dialog")
    .filter({ hasText: "Stop the connector on Laptop?" })
    .getByRole("button", { name: "Stop connector" })
    .click();
  await expect(page.getByRole("alert").first()).toContainText(
    "This connector is too old for this.",
  );

  // Offline: what needs the connector says so, the hub-side settings stay editable.
  stream.abort();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByText("Offline: changes apply when it reconnects.")).toBeVisible();
  await expect(
    page.getByText("The connector is offline. This can only be changed").first(),
  ).toBeVisible();
  await expect(actions.getByRole("button", { name: "Restart connector" })).toBeDisabled();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(row).toContainText("Laptop");
  await expect(row).toContainText("Ana Renamed");

  await row.getByRole("link", { name: "Laptop" }).click();
  const deviceId = page.url().split("/").pop();
  // No slicer on it yet. Add integration offers it only once it's a server worker.
  const slicers = page.getByRole("region", { name: "Slicers", exact: true });
  const install = slicers.getByRole("link", { name: "Set up Bambu Studio on this machine" });
  await expect(install).toHaveCount(0);
  // A card only when set up (6.1.0 Step 9): a paired machine adds no slicer card.
  await page.goto("/integrations");
  const card = page.getByRole("region", { name: "Bambu Studio" });
  await expect(
    page.getByRole("heading", { name: "Integrations", level: 2, exact: true }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
  // Switch off: Add integration's Where says so and links to the machine page.
  await page.goto("/integrations/new?product=bambu-studio");
  const where = page.getByRole("group", { name: "Where" });
  await expect(where.getByRole("radio", { name: /Laptop/ })).toBeDisabled();
  await expect(where.getByText("Use slicer as server worker is off")).toBeVisible();
  await where.getByRole("link", { name: "Open its machine page" }).click();
  await expect(page).toHaveURL(new RegExp(`/hub/devices/${deviceId}$`));
  const worker = slicers.getByRole("switch", { name: "Use slicer as server worker" });
  await worker.click({ force: true });
  await expect(worker).toBeChecked();
  await saveChanges(page);
  await expect(page.getByRole("region", { name: "Slicers catalog" })).toHaveCount(0);
  // Its slicer is set up from Add integration, the machine preselected (ADR-0022): none found on
  // it, so the hub installs one.
  await install.click();
  await expect(where.getByRole("radio", { name: /Laptop/ })).toBeChecked();
  await expect(where.getByText("Not found on this machine")).toBeVisible();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(card.getByRole("heading", { name: "Laptop", level: 4 })).toBeVisible();
  // Set up there: the machine page links to its card, and Where says it's taken.
  await page.goto(`/hub/devices/${deviceId}`);
  await expect(slicers.getByRole("link", { name: "Bambu Studio in Integrations" })).toHaveAttribute(
    "href",
    `/settings/integrations?via=${deviceId}#bambu-studio`,
  );
  await page.goto(`/integrations/new?product=bambu-studio&via=${deviceId}`);
  await expect(where.getByRole("radio", { name: /Laptop/ })).toBeDisabled();
  await expect(where.getByText("Already set up on this machine.")).toBeVisible();
  // On the machine page it is listed, with no switches: its presets are set up on Catalog
  // settings → Sources (ADR-0023).
  await page.goto(`/hub/devices/${deviceId}`);
  await expect(slicers.getByText("Bambu Studio", { exact: true })).toBeVisible();
  await expect(slicers.getByRole("switch")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Slicers catalog" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Catalog sources" })).toHaveAttribute(
    "href",
    `/catalog/settings/sources#machine-${deviceId}`,
  );
  await expect(page.getByRole("link", { name: "Catalog consumers" })).toHaveAttribute(
    "href",
    `/catalog/settings/consumers#receive-${deviceId}`,
  );
  // Once per machine, from the API too.
  const again = await page.request.post("/api/integrations", {
    data: { adapterId: "bambu-studio-worker", config: { deviceId, source: "managed" } },
  });
  expect((await again.json()).error.code).toBe("slicer_exists");
  // Use slicer as server worker off, confirmed on Save: its install leaves Integrations.
  await worker.click({ force: true });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page
    .getByRole("dialog")
    .filter({ hasText: "Stop using Laptop as a server worker?" })
    .getByRole("button", { name: "Stop using as worker" })
    .click();
  await expect(worker).not.toBeChecked();
  await expect(install).toHaveCount(0);
  // Its last install gone, so is the card.
  await page.goto("/integrations");
  await expect(
    page.getByRole("heading", { name: "Integrations", level: 2, exact: true }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
  await page.goto(`/hub/devices/${deviceId}`);
  // Reach sections link by what exists (6.1.0 Step 11): nothing through it yet, so Set up.
  for (const [name, on] of [
    ["Printers", "Reach printers"],
    ["Spool libraries", "Reach spool libraries"],
  ] as const) {
    const reach = page.getByRole("region", { name, exact: true });
    await reach.getByRole("switch", { name: on }).click({ force: true });
    await saveChanges(page);
    await expect(reach.getByRole("link", { name: "Set up in Integrations" })).toHaveAttribute(
      "href",
      `/integrations/new?via=${deviceId}`,
    );
    await expect(reach.getByRole("link", { name: "Open in Integrations" })).toHaveCount(0);
  }
  await actions.getByRole("button", { name: "Revoke" }).click();
  await page
    .getByRole("dialog")
    .filter({ hasText: "Revoke Laptop?" })
    .getByRole("button", { name: "Revoke" })
    .click();
  await expect(page.getByText("No devices yet")).toBeVisible();
  expect((await asDevice()).status).toBe(401);
});

test("hub: a machine's own user sees its slicers and edits only what their switches allow", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const post = async (path: string, data: object) =>
    (await page.request.post(path, { data })).json();
  await post("/api/auth/setup", {
    displayName: "Ana Admin",
    email: "ana@example.com",
    password: "correct horse",
  });
  // A viewer, with the Catalog section of their own machines (and catalog write it needs).
  const ben = await post("/api/users", {
    displayName: "Ben Bench",
    email: "ben@example.com",
    password: "correct horse",
    roleId: "00000000-0000-4000-8000-000000000003",
    permissions: { "machine.catalog": true, catalog: "write" },
  });
  await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
  const pair = async (userId: string, name: string) => {
    const { code } = await post("/api/hub/pairing-codes", { userId });
    return app.api<{ token: string; deviceId: string }>("POST", "/api/hub/pair", {
      code,
      name,
      os: "win32",
      connectorVersion: "5.5.0",
    });
  };
  const bens = await pair(ben.id, "Ben PC");
  const anas = await pair(
    (await (await page.request.get("/api/auth/me")).json()).user.id,
    "Ana PC",
  );
  // What its connector reports: the slicers it found.
  await fetch(`${app.url}/api/hub/device/slicers`, {
    method: "PUT",
    headers: { authorization: `Bearer ${bens.token}`, "content-type": "application/json" },
    body: JSON.stringify([{ id: "orca-slicer", version: "2.3.0", path: "C:/Orca/orca.exe" }]),
  });

  await page.context().clearCookies();
  await page.request.post("/api/auth/login", {
    data: { email: "ben@example.com", password: "correct horse" },
  });
  await page.goto(`/hub/devices/${bens.deviceId}`);
  await expect(page.getByRole("heading", { name: "Ben PC" })).toBeVisible();
  // Its slicer is listed with no switches: System and User presets are theirs to change on Catalog
  // settings → Sources (ADR-0023). Projects and the actions are not.
  const slicers = page.getByRole("region", { name: "Slicers", exact: true });
  await expect(slicers.getByText("OrcaSlicer", { exact: true })).toBeVisible();
  await expect(slicers.getByRole("switch")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Catalog sources" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Get projects from server" })).toHaveCount(0);
  await expect(page.getByText("Get projects from server: on")).toBeVisible();
  await expect(page.getByRole("button", { name: "Revoke" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Actions" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Change user" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Hub management" })).toHaveCount(0);
  // Not page-wide: the phone layout scrolls only down.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // Someone else's machine isn't theirs to see.
  await page.goto(`/hub/devices/${anas.deviceId}`);
  // The same text as a missing one (6.2.0 Step 3f): it doesn't tell that the machine exists.
  await expect(page.getByText("This doesn't exist, or you can't open it.")).toBeVisible();
});
