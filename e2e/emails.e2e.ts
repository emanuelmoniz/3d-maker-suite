import { expect, test } from "./fixtures.ts";
import { type Api, saveChanges } from "./helpers.ts";

type Template = { id: string; name: string; subject: string; isDefault: boolean };
const templates = async (api: Api) =>
  (await api<{ values: { emailTemplates: Template[] } }>("GET", "/api/preferences")).values
    .emailTemplates;

test("emails: the mail server is set up and tested from Settings → Emails", async ({
  page,
  app,
}) => {
  await page.goto("/alerts/settings");
  await expect(page.getByRole("region", { name: "Email (SMTP)" })).toHaveCount(0);
  await page.getByRole("link", { name: "Settings → Emails" }).click();
  await expect(page).toHaveURL(/\/settings\/emails$/);

  const smtp = page.getByRole("region", { name: "Email (SMTP)" });
  await smtp.getByRole("checkbox", { name: "Send alerts here" }).check();
  await smtp.getByLabel("SMTP server").fill("127.0.0.1");
  await smtp.getByLabel("Port").fill("1");
  await smtp.getByLabel("From address").fill("app@example.com");
  await smtp.getByLabel("To address").fill("me@example.com");
  await expect(smtp.getByRole("button", { name: "Send test" })).toBeDisabled();
  await saveChanges(page);
  const channels = await app.api<{ id: string; enabled: boolean; config: object }[]>(
    "GET",
    "/api/alerts/channels",
  );
  expect(channels.find((c) => c.id === "email")).toMatchObject({
    enabled: true,
    config: { host: "127.0.0.1", port: "1", from: "app@example.com" },
  });
  // Nothing listens on port 1: the test runs and says it failed.
  await smtp.getByRole("button", { name: "Send test" }).click();
  await expect(smtp.getByText("Test failed. Check the settings.")).toBeVisible();
});

test("emails: a template is edited with variables and a preview, then saved", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await app.api("PATCH", "/api/preferences", { companyName: "Acme Prints" });
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Edit Alert", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Subject").fill("Hello ");
  await dialog.getByRole("button", { name: "Insert company.name" }).click();
  await expect(dialog.getByLabel("Subject")).toHaveValue("Hello {{company.name}}");
  await dialog.getByRole("textbox", { name: "Message" }).fill("**{{alert.title}}** {{nope}}");
  const preview = dialog.getByRole("region", { name: "Preview" });
  await expect(preview).toContainText("Hello Acme Prints");
  await expect(preview.locator("strong")).toHaveText("Spool running low");
  await expect(dialog.getByText("Unknown variable, sent as written: nope")).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  // The list edits the page's draft: stored on Save.
  expect((await templates(app.api)).find((x) => x.id === "builtin-alert")?.subject).toBe(
    "{{alert.title}}",
  );
  await saveChanges(page);
  expect((await templates(app.api)).find((x) => x.id === "builtin-alert")?.subject).toBe(
    "Hello {{company.name}}",
  );

  // Reset brings back the shipped text.
  await page.getByRole("button", { name: "Reset Alert to default" }).click();
  await saveChanges(page);
  expect((await templates(app.api)).find((x) => x.id === "builtin-alert")?.subject).toBe(
    "{{alert.title}}",
  );
});

test("emails: duplicate, make default and remove a template", async ({ page, app }) => {
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Duplicate Alert", exact: true }).click();
  await page.getByRole("button", { name: "Make Alert (copy) the default" }).click();
  await saveChanges(page);
  const alerts = async () =>
    (await templates(app.api))
      .filter((x) => x.subject === "{{alert.title}}")
      .map((x) => [x.name, x.isDefault]);
  expect(await alerts()).toEqual([
    ["Alert", false],
    ["Alert (copy)", true],
  ]);
  // A built-in one can't be removed, only reset.
  await expect(page.getByRole("button", { name: "Remove Alert", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Remove Alert (copy)" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await saveChanges(page);
  expect(await alerts()).toEqual([["Alert", true]]);
});
