import type { Page } from "@playwright/test";
import { emptyEmailContent } from "../packages/core/src/schemas/emailSections.ts";
import { expect, test } from "./fixtures.ts";
import { type Api, png, saveChanges } from "./helpers.ts";
import { decodeMail, smtpSink } from "./smtpSink.ts";

type Template = { id: string; name: string; type: string; subject: string; isDefault: boolean };
/** The stored templates (6.5.0 Step 2: their own API; every change in the table saves at once). */
const templates = (api: Api) => api<Template[]>("GET", "/api/email-templates");
const subjectOf = async (api: Api, id: string) =>
  (await templates(api)).find((x) => x.id === id)?.subject;

/** The editor page's Save (6.5.0 Step 11), then its "Saved". */
const saveTemplate = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
};
/** Adds a section of `type` to the message, after the selected one. */
const addSection = async (page: Page, type: string) => {
  await page.getByLabel("Add section", { exact: true }).click();
  await page.getByRole("button", { name: type, exact: true }).click();
};
/** Selects the message's section number `n` (from 0) in the editor's list. */
const selectSection = (page: Page, n: number) =>
  page
    .getByRole("region", { name: "Message", exact: true })
    .getByRole("listitem")
    .nth(n)
    .locator("button[aria-pressed]:not([aria-label])")
    .click();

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

test("emails: the mail server card says what is wrong with a value, and Save stops there", async ({
  page,
  app,
}) => {
  await page.goto("/settings/emails");
  const smtp = page.getByRole("region", { name: "Email (SMTP)" });
  const status = page.getByRole("status");
  const name = smtp.getByLabel("Sender name");

  // A name the app can't use, with the channel off: marked, and Save stops at the field.
  await name.fill("{{client.name}}");
  await expect(smtp.getByText(/^Use up to 100 characters on one line/)).toBeVisible();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(smtp.getByText("Fix the marked fields first")).toBeVisible();
  await expect(smtp.getByRole("button", { name: "Send test" })).toBeDisabled();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(name).toBeFocused();
  await expect(status.filter({ hasText: /^Unsaved changes$/ })).toBeVisible();
  const channels = await app.api<{ id: string; config: Record<string, string> }[]>(
    "GET",
    "/api/alerts/channels",
  );
  expect(channels.find((c) => c.id === "email")?.config).not.toHaveProperty("fromName");

  // Corrected: the error and the fix-first text go, and "Save first" shows.
  await name.fill("{{app.name}} alerts");
  await expect(smtp.getByText(/^Use up to 100 characters on one line/)).toHaveCount(0);
  await expect(smtp.getByText("Fix the marked fields first")).toHaveCount(0);
  await expect(smtp.getByText("Save first")).toBeVisible();

  await smtp.getByLabel("Port").fill("abc");
  await expect(smtp.getByText("Use digits only, such as 587.")).toBeVisible();
  await smtp.getByLabel("Port").fill("1");
  await expect(smtp.getByText("Use digits only, such as 587.")).toHaveCount(0);
  await smtp.getByLabel("From address").fill("BEKKAS <app@example.com>");
  await expect(smtp.getByText(/^Use the address only/)).toBeVisible();
  await smtp.getByLabel("From address").fill("app@example.com");
  await expect(smtp.getByText(/^Use the address only/)).toHaveCount(0);

  // With the channel on and a required field empty, the server refuses; the next edit clears it.
  await smtp.getByRole("checkbox", { name: "Send alerts here" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Fill in all required fields to turn this on.")).toBeVisible();
  await smtp.getByLabel("SMTP server").fill("127.0.0.1");
  await expect(page.getByText("Fill in all required fields to turn this on.")).toHaveCount(0);
  await saveChanges(page);
  await expect(smtp.getByRole("button", { name: "Send test" })).toBeEnabled();
});

test("emails: a template is edited on its page, with variables and a live preview", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await app.api("PATCH", "/api/preferences", { companyName: "Acme Prints" });
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Edit Alert", exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/emails\/templates\/builtin-alert$/);

  const subject = page.getByLabel("Subject", { exact: true });
  await subject.fill("Hello ");
  await page.getByRole("button", { name: "Insert company.name" }).click();
  await expect(subject).toHaveValue("Hello {{company.name}}");
  await subject.press("End");
  await subject.pressSequentially(" {{nope}}");
  await expect(page.getByText("Unknown variable, sent as written: nope")).toBeVisible();
  await subject.fill("Hello {{company.name}}");

  // The message's first text section, with a variable from the editor's menu.
  await selectSection(page, 0);
  const text = page.getByRole("textbox", { name: "Text of Text" });
  await text.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Check ");
  await page.keyboard.type("{{alert.title");
  await page.keyboard.press("Enter");
  await expect(text.locator("[data-variable]")).toHaveCount(4);

  // The preview: the email's own HTML in a sandboxed frame, filled with sample values.
  const preview = page.getByRole("region", { name: "Preview of Alert" });
  await expect(preview).toContainText("Hello Acme Prints");
  const mail = page.frameLocator('iframe[title="Preview of Alert"]');
  await expect(mail.getByText("Check Spool running low")).toBeVisible();
  await expect(mail.getByRole("link", { name: "Open the alert" })).toBeVisible();
  await expect(preview.locator("iframe")).toHaveAttribute("sandbox", "");

  await saveTemplate(page);
  expect(await subjectOf(app.api, "builtin-alert")).toBe("Hello {{company.name}}");
  await page.getByRole("link", { name: /Back/ }).click();
  await expect(page).toHaveURL(/\/settings\/emails$/);
  await expect(page.getByRole("cell", { name: "Hello {{company.name}}" })).toBeVisible();

  // Reset brings back the shipped one.
  await page.getByRole("button", { name: "Reset Alert to as shipped" }).click();
  await expect.poll(() => subjectOf(app.api, "builtin-alert")).toBe("{{alert.title}}");
});

test("emails: a link to the company's website shows the address and opens it", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await app.api("PATCH", "/api/preferences", { companyWebsite: "www.acme.test" });
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Edit Alert", exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/emails\/templates\/builtin-alert$/);

  await selectSection(page, 0);
  const text = page.getByRole("textbox", { name: "Text of Text" });
  await text.click();
  await page.keyboard.press("Control+End");
  await expect(text.locator("[data-variable]")).toHaveCount(3);

  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Link address", { exact: true }).fill("{{company.website}}");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(text.locator("[data-variable]")).toHaveCount(4);

  // The preview fills the variable: the address as its link, with the scheme added.
  const mail = page.frameLocator('iframe[title="Preview of Alert"]');
  await expect(mail.getByRole("link", { name: "www.acme.test" })).toHaveAttribute(
    "href",
    "https://www.acme.test",
  );
  await expect(mail.getByText("{{company.website}}")).toHaveCount(0);

  await saveTemplate(page);
  await page.reload();
  await selectSection(page, 0);
  await expect(text.locator("[data-variable]")).toHaveCount(4);
  await expect(mail.getByRole("link", { name: "www.acme.test" })).toHaveAttribute(
    "href",
    "https://www.acme.test",
  );
});

test("emails: edit, preview and send the test email, with the logo inline", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sink = await smtpSink();
  try {
    await app.api("PATCH", "/api/preferences", { companyName: "Acme" });
    const put = await fetch(`${app.url}/api/branding/company-logo`, {
      method: "PUT",
      headers: { "content-type": "image/png" },
      body: png(40),
    });
    expect(put.ok).toBe(true);
    await page.goto("/settings/emails");
    const smtp = page.getByRole("region", { name: "Email (SMTP)" });
    await smtp.getByRole("checkbox", { name: "Send alerts here" }).check();
    await smtp.getByLabel("SMTP server").fill("127.0.0.1");
    await smtp.getByLabel("Port").fill(String(sink.port));
    await smtp.getByLabel("From address").fill("app@example.com");
    await smtp.getByLabel("To address").fill("me@example.com");
    await saveChanges(page);

    // The logo and a button, added after the message.
    await page.getByRole("button", { name: "Edit Test email", exact: true }).click();
    await expect(page).toHaveURL(/\/settings\/emails\/templates\/builtin-test$/);
    await selectSection(page, 0);
    await addSection(page, "Image");
    await addSection(page, "Button");
    await page.getByLabel("Button text").fill("Open the app");
    await page.getByLabel("Link", { exact: true }).fill("https://example.com/app");

    const preview = page.getByRole("region", { name: "Preview of Test email" });
    const frame = preview.locator("iframe");
    const mail = page.frameLocator('iframe[title="Preview of Test email"]');
    await expect(mail.getByRole("img", { name: "Acme" })).toBeVisible();
    await expect(mail.getByRole("link", { name: "Open the app" })).toHaveAttribute(
      "href",
      "https://example.com/app",
    );
    await expect(frame).toHaveAttribute("data-width", "desktop");
    await preview.getByRole("button", { name: "Phone" }).click();
    await expect(frame).toHaveAttribute("data-width", "phone");
    await expect(page.getByLabel("Plain-text part")).toHaveValue(
      /This is a test email from 3D Maker Suite\. Email works\.[\s\S]*Open the app: https:\/\/example\.com\/app/,
    );
    await saveTemplate(page);

    // Sent: HTML and plain text, the logo as an inline part the HTML names by cid.
    await page.goto("/settings/emails");
    await smtp.getByRole("button", { name: "Send test" }).click();
    await expect.poll(() => sink.messages.length).toBe(1);
    const sent = decodeMail(sink.messages[0]?.data ?? "");
    expect(sent).toContain("Subject: 3D Maker Suite: test email");
    expect(sent).toMatch(/Content-Type: multipart\/related/i);
    expect(sent).toContain('src="cid:company-logo"');
    expect(sent).toContain("Content-ID: <company-logo>");
    expect(sent).toMatch(/Content-Disposition: inline/i);
    expect(sent).toContain("Content-Type: text/plain");
    expect(sent).toContain("Open the app: https://example.com/app");
  } finally {
    await sink.close().catch(() => {});
  }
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
    // The mail server card has a "Sender name" too: wait for the editor before filling.
    await expect(page.getByRole("heading", { name: "Test email", level: 1 })).toBeVisible();
    const name = page.getByLabel("Sender name");
    await name.fill("Print desk");
    await saveTemplate(page);
    expect(await app.api("GET", "/api/email-templates/builtin-test")).toMatchObject({
      senderName: "Print desk",
    });

    // A name the app can't send is refused in the editor, with the reason, and isn't saved.
    await name.fill("{{client.name}}");
    await expect(page.getByText(/^Use up to 100 characters on one line/)).toBeVisible();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("The email has a setting that isn't valid.", { exact: false }),
    ).toBeVisible();
    // The app's name is accepted, and the mailbox shows it (the default one, no branding name set).
    await name.fill("{{app.name}} alerts");
    await expect(page.getByText(/^Use up to 100 characters on one line/)).toBeHidden();
    await saveTemplate(page);
    await page.goto("/settings/emails");
    expect(await test(2)).toContain("From: 3D Maker Suite alerts <app@example.com>");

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
  const field = (name: string) => page.getByLabel(name, { exact: true });

  // Alerts go to the user they are for: no fields there.
  await page.goto("/settings/emails/templates/builtin-alert");
  await expect(field("Subject")).toBeVisible();
  await expect(field("To")).toHaveCount(0);

  await page.goto("/settings/emails/templates/builtin-quote");
  await expect(page.getByRole("button", { name: "Remove {{client.email}}" })).toBeVisible();
  await page.getByRole("button", { name: "Cc: add {{company.email}}", exact: true }).click();
  await field("Bcc").fill("{{client.name}}");
  await field("Bcc").press("Enter");
  await expect(
    page.getByText("Not an address or a variable of this email: {{client.name}}"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("The email has a setting that isn't valid.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove {{client.name}}" }).click();
  await field("Bcc").fill("books@acme.test");
  await field("Bcc").press("Enter");
  await saveTemplate(page);
  const lists = {
    to: ["{{client.email}}"],
    cc: ["{{company.email}}"],
    bcc: ["books@acme.test"],
  };
  expect(await app.api("GET", "/api/email-templates/builtin-quote")).toMatchObject(lists);

  // A copy takes them along.
  await page.goto("/settings/emails");
  await page.getByRole("button", { name: "Duplicate Quote", exact: true }).click();
  await expect
    .poll(async () => (await templates(app.api)).find((x) => x.name === "Quote (copy)"))
    .toMatchObject(lists);
});

test("emails: the history lists what was sent, its statistics follow the filters, and cleaning asks first", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sink = await smtpSink();
  try {
    // The mail server, then one test email through it.
    await page.goto("/settings/emails");
    const smtp = page.getByRole("region", { name: "Email (SMTP)" });
    await smtp.getByRole("checkbox", { name: "Send alerts here" }).check();
    await smtp.getByLabel("SMTP server").fill("127.0.0.1");
    await smtp.getByLabel("Port").fill(String(sink.port));
    await smtp.getByLabel("From address").fill("app@example.com");
    await smtp.getByLabel("To address").fill("me@example.com");
    await saveChanges(page);
    await smtp.getByRole("button", { name: "Send test" }).click();
    await expect.poll(() => sink.messages.length).toBe(1);

    // Two quotes, each with its PDF sent by email.
    const ana = await app.api<{ id: string }>("POST", "/api/clients", {
      name: "Ana",
      mobile: "911",
      email: "ana@client.test",
    });
    const quote = {
      form: {},
      cost: { material: 1, energy: 1, wear: 0, maintenance: 0, total: 2, unpricedGrams: 0 },
      quote: {
        unitCost: 2,
        labor: 0,
        failureMargin: 0,
        subtotal: 2,
        markup: 0,
        unitPrice: 2,
        quantity: 1,
        total: 2,
      },
    };
    for (const extra of [{ clientId: ana.id }, {}]) {
      const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", { ...quote, ...extra });
      await page.goto(`/quotes/${q.id}`);
      const made = page.waitForEvent("download");
      await page
        .getByRole("region", { name: "Quote document", exact: true })
        .getByRole("button", { name: "Generate" })
        .click();
      await made;
      await app.api("POST", `/api/costs/quotes/${q.id}/send`, {
        to: ["ana@client.test"],
        subject: "Quote attached",
        content: emptyEmailContent(),
      });
    }
    await expect.poll(() => sink.messages.length).toBe(3);

    // The history sits below the mail server card, with the three emails.
    await page.goto("/settings/emails");
    // The section and its table wrapper share the name; the section is the outer one.
    const history = page.getByRole("region", { name: "Email history", exact: true }).first();
    await expect(history).toBeVisible();
    const smtpBox = await smtp.boundingBox();
    const historyBox = await history.boundingBox();
    expect(historyBox?.y ?? 0).toBeGreaterThan(smtpBox?.y ?? 0);
    const table = history.getByRole("table");
    await expect(table.getByRole("row")).toHaveCount(4); // header + three emails
    const dl = history.locator("dl");
    const stat = (label: string) => dl.locator(`dt:text-is("${label}") + dd`);
    await expect(stat("Emails")).toHaveText("3");
    await expect(stat("Attachments")).toHaveText("2");
    // The test email's row, to compare after the cleanings. Body rows only: the header's hidden
    // filter options name every type.
    const bodyRows = table.locator("tbody tr");
    const testRow = await bodyRows.filter({ hasText: "Test email" }).textContent();

    // The Type filter: two quote rows, and the statistics follow it.
    await history.getByRole("button", { name: "Filter by Type" }).click();
    await history.getByRole("checkbox", { name: "Quote", exact: true }).check();
    await history.getByRole("button", { name: "Apply" }).click();
    await expect(table.getByRole("row")).toHaveCount(3);
    await expect(stat("Emails")).toHaveText("2");
    const size = await stat("Messages size").textContent();
    expect(size).toBeTruthy();

    // Delete attachments: the dialog says what goes and how many; Cancel changes nothing.
    await history.getByRole("button", { name: "Delete attachments (2)" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("The attachments of 2 emails are deleted.");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(table.getByText("Deleted", { exact: true })).toHaveCount(0);

    // Confirmed: both quote rows say Deleted; the test email is as it was.
    await history.getByRole("button", { name: "Delete attachments (2)" }).click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(table.getByText("Deleted", { exact: true })).toHaveCount(2);
    await history.getByRole("button", { name: "Clear filters" }).click();
    await expect(table.getByRole("row")).toHaveCount(4);
    await expect(bodyRows.filter({ hasText: "Test email" })).toHaveText(testRow ?? "");
    await expect(table.getByText("Deleted", { exact: true })).toHaveCount(2);

    // Delete emails with the Type filter on: the test email stays.
    await history.getByRole("button", { name: "Filter by Type" }).click();
    await history.getByRole("checkbox", { name: "Quote", exact: true }).check();
    await history.getByRole("button", { name: "Apply" }).click();
    await history.getByRole("button", { name: "Delete emails (2)" }).click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(table.getByRole("row")).toHaveCount(2); // header and the empty list
    await expect(stat("Emails")).toHaveText("0");
    await history.getByRole("button", { name: "Clear filters" }).click();
    await expect(table.getByRole("row")).toHaveCount(2);
    await expect(stat("Emails")).toHaveText("1");
    await expect(bodyRows.filter({ hasText: "Test email" })).toHaveCount(1);

    // No sideways scroll on a phone.
    await page.setViewportSize({ width: 375, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
  } finally {
    await sink.close().catch(() => {});
  }
});
