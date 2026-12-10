import { expect, test } from "./fixtures.ts";
import { type Api, saveChanges } from "./helpers.ts";
import { smtpSink } from "./smtpSink.ts";

type Template = { id: string; name: string; type: string; subject: string; isDefault: boolean };
/** The stored templates (6.5.0 Step 2: their own API; every change in the table saves at once). */
const templates = (api: Api) => api<Template[]>("GET", "/api/email-templates");
const subjectOf = async (api: Api, id: string) =>
  (await templates(api)).find((x) => x.id === id)?.subject;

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
  await smtp.getByLabel("Sender name").fill("BEKKAS");
  await smtp.getByLabel("To address").fill("me@example.com");
  await expect(smtp.getByRole("button", { name: "Send test" })).toBeDisabled();
  await saveChanges(page);
  const channels = await app.api<{ id: string; enabled: boolean; config: object }[]>(
    "GET",
    "/api/alerts/channels",
  );
  expect(channels.find((c) => c.id === "email")).toMatchObject({
    enabled: true,
    config: { host: "127.0.0.1", port: "1", from: "app@example.com", fromName: "BEKKAS" },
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
  // Saved at once, with no page Save (6.5.0 Step 2); the table shows the new subject.
  await expect(dialog).toHaveCount(0);
  expect(await subjectOf(app.api, "builtin-alert")).toBe("Hello {{company.name}}");
  await expect(page.getByRole("cell", { name: "Hello {{company.name}}" })).toBeVisible();

  // Reset brings back the shipped text.
  await page.getByRole("button", { name: "Reset Alert to as shipped" }).click();
  await expect.poll(() => subjectOf(app.api, "builtin-alert")).toBe("{{alert.title}}");
});

test("emails: duplicate, make default, filter by type and remove a template", async ({
  page,
  app,
}) => {
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Duplicate Alert", exact: true }).click();
  await page.getByRole("button", { name: "Make Alert (copy) the default" }).click();
  const alerts = async () =>
    (await templates(app.api)).filter((x) => x.type === "alert").map((x) => [x.name, x.isDefault]);
  await expect.poll(alerts).toEqual([
    ["Alert", false],
    ["Alert (copy)", true],
  ]);

  // The Type column's filter, in its header like every list's, leaves that type's templates.
  const edits = page.getByRole("button", { name: /^Edit / });
  await expect(edits).toHaveCount(4);
  await expect(page.getByRole("searchbox", { name: "Search templates" })).toHaveCount(0);
  await page.getByRole("button", { name: "Filter by Type" }).click();
  await page.getByRole("checkbox", { name: "Alert", exact: true }).check();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(edits).toHaveCount(2);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(edits).toHaveCount(4);

  // A built-in one can't be removed, only reset.
  await expect(page.getByRole("button", { name: "Remove Alert", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Remove Alert (copy)" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect.poll(alerts).toEqual([["Alert", true]]);
});

test("emails: the sender name shows in the mailbox, from the mail server and per template", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sink = await smtpSink();
  try {
    await app.api("PATCH", "/api/preferences", { companyName: "Acme" });
    await page.goto("/settings/emails");
    const smtp = page.getByRole("region", { name: "Email (SMTP)" });
    await smtp.getByRole("checkbox", { name: "Send alerts here" }).check();
    await smtp.getByLabel("SMTP server").fill("127.0.0.1");
    await smtp.getByLabel("Port").fill(String(sink.port));
    await smtp.getByLabel("From address").fill("app@example.com");
    await smtp.getByLabel("To address").fill("me@example.com");
    await smtp.getByLabel("Sender name").fill("{{company.name}} Prints");
    await saveChanges(page);

    const test = async (n: number) => {
      await smtp.getByRole("button", { name: "Send test" }).click();
      await expect.poll(() => sink.messages.length).toBe(n);
      return sink.messages[n - 1]?.data ?? "";
    };
    // The mail server's name, with the company filled in.
    expect(await test(1)).toContain("From: Acme Prints <app@example.com>");

    // A template's own name wins; it is saved with the template.
    await page.getByRole("button", { name: "Edit Test email", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Sender name").fill("Print desk");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await test(2)).toContain("From: Print desk <app@example.com>");
    expect(await app.api("GET", "/api/email-templates/builtin-test")).toMatchObject({
      senderName: "Print desk",
    });

    // A name the app can't send is refused in the editor, with the reason.
    await page.getByRole("button", { name: "Edit Test email", exact: true }).click();
    await dialog.getByLabel("Sender name").fill("{{appName}}");
    await expect(dialog.getByText(/^Use up to 100 characters on one line/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    // No name anywhere: the address alone.
    await app.api("PATCH", "/api/email-templates/builtin-test", { senderName: "" });
    await smtp.getByLabel("Sender name").fill("");
    await saveChanges(page);
    const header = (await test(3))
      .split(String.fromCharCode(10))
      .find((l) => l.startsWith("From:"));
    expect(header?.trim()).toBe("From: app@example.com");
  } finally {
    await sink.close().catch(() => {});
  }
});

test("emails: a quote template holds default To, Cc and Bcc", async ({ page, app }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/settings/emails");
  const dialog = page.getByRole("dialog");
  const field = (name: string) => dialog.getByLabel(name, { exact: true });

  // Alerts go to the user they are for: no fields there.
  await page.getByRole("button", { name: "Edit Alert", exact: true }).click();
  await expect(field("Subject")).toBeVisible();
  await expect(field("To")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit Quote", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Remove {{client.email}}" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cc: add {{company.email}}", exact: true }).click();
  await field("Bcc").fill("{{client.name}}");
  await field("Bcc").press("Enter");
  await expect(
    dialog.getByText("Not an address or a variable of this email: {{client.name}}"),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Remove {{client.name}}" }).click();
  await field("Bcc").fill("books@acme.test");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const lists = {
    to: ["{{client.email}}"],
    cc: ["{{company.email}}"],
    bcc: ["books@acme.test"],
  };
  expect(await app.api("GET", "/api/email-templates/builtin-quote")).toMatchObject(lists);

  // A copy takes them along.
  await page.getByRole("button", { name: "Duplicate Quote", exact: true }).click();
  await expect
    .poll(async () => (await templates(app.api)).find((x) => x.name === "Quote (copy)"))
    .toMatchObject(lists);
});
