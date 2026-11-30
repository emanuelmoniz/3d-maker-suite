import { expect, test } from "./fixtures.ts";

// The browser reaches the server's 127.0.0.1 by another name, as a phone or PC on the network
// would: the Host isn't loopback, so the app treats it as another device (6.3.0 Step 1b).
test.use({ launchOptions: { args: ["--host-resolver-rules=MAP setup.test 127.0.0.1"] } });

test("first admin from another device: the setup page opens and needs the token (6.3.0 Step 1b)", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const remote = app.url.replace("127.0.0.1", "setup.test");
  // Any page goes to the first-run screen: every other call is refused until the admin exists.
  await page.goto(`${remote}/printers`);
  await expect(page).toHaveURL(`${remote}/setup`);
  await expect(page.getByRole("heading", { name: "Create the admin account" })).toBeVisible();
  const token = page.getByLabel("Setup token");
  await expect(token).toBeVisible();

  await page.getByLabel("Name").fill("Remote Admin");
  await page.getByLabel("Email").fill("remote@example.test");
  await page.getByLabel("New password").fill("correct horse");
  await page.getByLabel("Repeat the password").fill("correct horse");
  await token.fill("wrong-token");
  await token.blur();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter the setup token from the server's console.")).toBeVisible();

  await expect.poll(app.setupToken).not.toBe("");
  await token.fill(app.setupToken());
  await token.blur();
  const made = page.waitForResponse((r) => r.url().endsWith("/api/auth/setup"));
  await page.getByRole("button", { name: "Create account" }).click();
  expect((await made).status()).toBe(201);
  // This test server listens on 127.0.0.1 only, so from now on its host guard turns setup.test
  // away; a server on 0.0.0.0 takes the new session from any address (apps/server/src/auth.test.ts).
  const me = await fetch(`${app.url}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "remote@example.test", password: "correct horse" }),
  });
  expect(me.status).toBe(200);
});

test("an address the app refuses gets a page that says what to do (6.3.0 Step 1b)", async ({
  page,
  app,
}) => {
  // Users exist and the accounts switch is off: the host guard as before.
  await app.api("POST", "/api/auth/setup", {
    email: "me@example.test",
    displayName: "Me",
    password: "correct horse",
  });
  const cookie = await fetch(`${app.url}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "me@example.test", password: "correct horse" }),
  }).then((r) => r.headers.get("set-cookie")?.split(";")[0] ?? "");
  await fetch(`${app.url}/api/preferences`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ accountsEnabled: false }),
  });
  const remote = app.url.replace("127.0.0.1", "setup.test");
  await page.goto(`${remote}/printers`);
  await expect(page).toHaveURL(`${remote}/blocked`);
  await expect(page.getByRole("heading", { name: "This address isn't allowed" })).toBeVisible();
  await expect(page.getByText(/APP_ALLOWED_HOSTS/)).toBeVisible();
});
