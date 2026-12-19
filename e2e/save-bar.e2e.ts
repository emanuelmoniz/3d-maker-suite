import { expect, test } from "./fixtures.ts";

// 6.4.0 Step 18b: every form page saves with Save, and asks before it is left with edits.

test("save bar: a settings page saves only on Save, and asks before leaving with edits", async ({
  page,
  app,
}) => {
  const lowSpool = async () =>
    (await app.api<{ values: { lowSpoolGrams: number } }>("GET", "/api/preferences")).values
      .lowSpoolGrams;
  await page.goto("/filament/settings");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const field = page.getByLabel("Low spool warning (grams left)");
  const filament = page.getByRole("navigation", { name: "Main" }).first().getByRole("link", {
    name: "Filament",
    exact: true,
  });
  await expect(page.getByRole("status").filter({ hasText: "No changes" })).toBeVisible();
  await expect(save).toBeDisabled();

  // Leaving the field saves nothing.
  await field.fill("123");
  await field.blur();
  await expect(page.getByRole("status").filter({ hasText: "Unsaved changes" })).toBeVisible();
  expect(await lowSpool()).toBe(100);

  // Typed back to what is saved, nothing is unsaved.
  await field.fill("100");
  await expect(page.getByRole("status").filter({ hasText: "No changes" })).toBeVisible();

  // Another page asks first; Cancel stays with the edit.
  await field.fill("123");
  await filament.click();
  const leave = page.getByRole("dialog", { name: "Leave without saving?" });
  await leave.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/filament\/settings$/);
  await expect(field).toHaveValue("123");

  // An empty number is not saved: the field says what is missing.
  await field.fill("");
  await save.click();
  expect(await lowSpool()).toBe(100);

  await field.fill("123");
  await save.click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  expect(await lowSpool()).toBe(123);

  // Nothing unsaved: it leaves without asking.
  await filament.click();
  await expect(page).toHaveURL(/\/filament(\?|$)/);
  await expect(leave).toHaveCount(0);
});

test("save bar: Leave drops a form's edits, Cancel leaves without asking, Save goes on", async ({
  page,
  app,
}) => {
  const client = await app.api<{ id: string; name: string }>("POST", "/api/clients", {
    name: "Ana",
    mobile: "911",
  });
  const name = async () =>
    (await app.api<{ name: string }>("GET", `/api/clients/${client.id}`)).name;
  const nav = page.getByRole("navigation", { name: "Main" }).first();

  // Leave: the page goes, the edit with it.
  await page.goto(`/clients/${client.id}/edit`);
  await expect(page.getByRole("status").filter({ hasText: "No changes" })).toBeVisible();
  await page.getByLabel("Name").fill("Ana Maria");
  await expect(page.getByRole("status").filter({ hasText: "Unsaved changes" })).toBeVisible();
  await nav.getByRole("link", { name: "Printers" }).click();
  await page
    .getByRole("dialog", { name: "Leave without saving?" })
    .getByRole("button", { name: "Leave" })
    .click();
  await expect(page).toHaveURL(/\/printers$/);
  expect(await name()).toBe("Ana");

  // Cancel: back to where the form was opened from, not asked.
  await page.goto(`/clients/${client.id}`);
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("Ana Maria");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${client.id}$`));
  await expect(page.getByRole("dialog", { name: "Leave without saving?" })).toHaveCount(0);
  expect(await name()).toBe("Ana");

  // Save: stored, and on to the client without the question.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("Ana Maria");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/clients/${client.id}$`));
  await expect(page.getByRole("dialog", { name: "Leave without saving?" })).toHaveCount(0);
  expect(await name()).toBe("Ana Maria");
});

test("save bar: alert channels join the page's Save; Send test waits for it", async ({ page }) => {
  await page.goto("/alerts/settings");
  const ntfy = page.getByRole("region", { name: "ntfy" });
  await ntfy.getByRole("checkbox", { name: "Send alerts here" }).check();
  await ntfy.getByLabel("Server").fill("https://ntfy.example.com");
  await expect(ntfy.getByRole("button", { name: "Send test" })).toBeDisabled();
  await expect(ntfy.getByText("Save first")).toBeVisible();
  await ntfy.getByLabel("Topic").fill("farm");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(ntfy.getByRole("button", { name: "Send test" })).toBeEnabled();
});

test("save bar: it stays in view after a save, and says Saved", async ({ page, app }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  const bar = (text: string) =>
    page.getByRole("status").filter({ hasText: new RegExp(`^${text}$`) });
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  await app.api("PUT", "/api/alerts/channels/email", {
    enabled: false,
    config: { fromName: "BEKKAS" },
    secrets: {},
  });
  await page.goto("/settings/emails");
  const name = page.getByRole("region", { name: "Email (SMTP)" }).getByLabel("Sender name");
  await expect(name).toHaveValue("BEKKAS");

  // Nothing edited: the bar is not in view, as before.
  await top();
  await expect(bar("No changes")).not.toBeInViewport();

  // The first edit: it stays in view, and so does "Saved" after the save.
  await name.fill("{{company.name}}");
  await top();
  await expect(bar("Unsaved changes")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await top();
  await expect(bar("Saved")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  const channels = await app.api<{ id: string; config: Record<string, string> }[]>(
    "GET",
    "/api/alerts/channels",
  );
  expect(channels.find((c) => c.id === "email")?.config.fromName).toBe("{{company.name}}");

  // Typed back to what is saved: "No changes" in view too.
  await name.fill("Other");
  await name.fill("{{company.name}}");
  await top();
  await expect(bar("No changes")).toBeInViewport({ ratio: 1 });
});

test("save bar: it stays in view in the template editors", async ({ page }) => {
  const bar = (text: string) =>
    page.getByRole("status").filter({ hasText: new RegExp(`^${text}$`) });
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  for (const [path, label] of [
    ["/settings/emails/templates/builtin-alert", "Sender name"],
    ["/settings/documents/builtin-quote", "Name"],
  ] as const) {
    for (const [width, height] of [
      [1280, 500],
      [390, 600],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.getByLabel(label, { exact: true }).first().fill(`Desk ${width}`);
      await top();
      await expect(bar("Unsaved changes")).toBeInViewport({ ratio: 1 });
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await top();
      await expect(bar("Saved")).toBeInViewport({ ratio: 1 });
    }
  }
});

for (const [path, label] of [
  ["/printers/new", "Name"],
  ["/printers/accessories/new", "Name"],
  ["/filament/spools/new", "Color name"],
  ["/orders/new", "Notes"],
  ["/prints/new", "Notes"],
  ["/projects/settings/folders/new", "Folder path"],
] as const) {
  test(`save bar: it stays in view on ${path}`, async ({ page }) => {
    const bar = page.getByRole("status").filter({ hasText: /^Unsaved changes$/ });
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto(path);
    await page.getByLabel(label, { exact: true }).first().fill("X");
    for (const [width, height] of [
      [1280, 500],
      [390, 600],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(bar).toBeInViewport({ ratio: 1 });
      // The label of Save differs per form.
      await expect(bar.locator("..").locator("button[type=submit]")).toBeInViewport({ ratio: 1 });
    }
  });
}
