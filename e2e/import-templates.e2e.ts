import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { pick } from "./helpers.ts";

// The Import tab's templates flow (6.7.0 Step 4c): a file exported on the Export tab is uploaded on
// the Import tab, each template of it offers its choices, and nothing changes before the confirm.
// The built-in template is changed through the API first, so the file differs from what is here
// after the reset; the other built-ins are the same and start on Skip.

const BUILTIN_SUBJECT = "Quote {{quote.number}} from {{company.name}}";
const CHANGED_SUBJECT = "Quote {{quote.number}} from {{company.name}} (changed)";

/** Exports one file kind on the Export tab and reads the downloaded file. */
async function exportTemplates(page: Page, kind: string) {
  await page.goto("/settings/data/export");
  await pick(page.getByRole("combobox", { name: "What to export" }), kind);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  return JSON.parse(readFileSync(await download.path(), "utf8")) as {
    templates: { id: string; name: string }[];
  };
}

/** Uploads the file on the Import tab, with the kind picked, and waits for its table. */
async function uploadOnImport(page: Page, kind: string, file: unknown) {
  await page.goto("/settings/data/import");
  await pick(page.getByRole("combobox", { name: "What to import" }), kind);
  await page.locator('input[type="file"]').setInputFiles({
    name: `${kind}.json`,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(page.getByRole("table", { name: "Templates in the file" })).toBeVisible();
}

test("import templates: update mine and create a new one, email templates", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await app.api("PATCH", "/api/email-templates/builtin-quote", { subject: CHANGED_SUBJECT });
  const file = await exportTemplates(page, "Email templates");
  // Reset the built-in: here it is as shipped, the file's Quote differs.
  await app.api("POST", "/api/email-templates/builtin-quote/reset");

  await uploadOnImport(page, "Email templates", file);
  // Quote: here and different, so Create; the other built-ins: the same, so Skip.
  await expect(page.getByRole("combobox", { name: "What to do with Quote" })).toHaveValue(
    "Create a new one",
  );
  await expect(page.getByRole("combobox", { name: "What to do with Test email" })).toHaveValue(
    "Skip",
  );
  await expect(page.getByText("The same as yours").first()).toBeVisible();

  // Update mine: the subject is back, and the default stays.
  await pick(page.getByRole("combobox", { name: "What to do with Quote" }), "Update mine");
  await page.getByRole("button", { name: "Import 1 template" }).click();
  await expect(page.getByRole("dialog")).toContainText("Import the templates?");
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Import finished: 0 created, 1 updated.")).toBeVisible();
  const quote = await app.api<{ subject: string; isDefault: boolean }>(
    "GET",
    "/api/email-templates/builtin-quote",
  );
  expect(quote.subject).toBe(CHANGED_SUBJECT);
  expect(quote.isDefault).toBe(true);

  // Another reset, then Create a new one: the name is taken, so it is imported as "(imported)".
  // The reset is outside the app, so the tab reloads to read the built-in as shipped again.
  await app.api("POST", "/api/email-templates/builtin-quote/reset");
  await uploadOnImport(page, "Email templates", file);
  await expect(page.getByRole("combobox", { name: "What to do with Quote" })).toHaveValue(
    "Create a new one",
  );
  await page.getByRole("button", { name: "Import 1 template" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Import finished: 1 created, 0 updated.")).toBeVisible();
  const shipped = await app.api<{ subject: string }>("GET", "/api/email-templates/builtin-quote");
  expect(shipped.subject).toBe(BUILTIN_SUBJECT);
  // "Quote (imported)" is in the templates table.
  await page.getByRole("link", { name: "View templates" }).click();
  await expect(page.getByRole("table", { name: "Email templates" })).toContainText(
    "Quote (imported)",
  );
});

test("import templates: update mine and create a new one, document templates", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const NAME = "My quote";
  await app.api("PATCH", "/api/document-templates/builtin-quote", { name: NAME });
  const file = await exportTemplates(page, "Document templates");
  await app.api("POST", "/api/document-templates/builtin-quote/reset");

  await uploadOnImport(page, "Document templates", file);
  // The file's template is here under another name: different, so Create.
  await expect(page.getByRole("combobox", { name: `What to do with ${NAME}` })).toHaveValue(
    "Create a new one",
  );
  await pick(page.getByRole("combobox", { name: `What to do with ${NAME}` }), "Update mine");
  await page.getByRole("button", { name: "Import 1 template" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Import finished: 0 created, 1 updated.")).toBeVisible();
  const quote = await app.api<{ name: string; isDefault: boolean }>(
    "GET",
    "/api/document-templates/builtin-quote",
  );
  expect(quote.name).toBe(NAME);
  expect(quote.isDefault).toBe(true);

  // Another reset, then Create a new one: the built-in is as shipped, the new one keeps the name.
  // The reset is outside the app, so the tab reloads to read the built-in as shipped again.
  await app.api("POST", "/api/document-templates/builtin-quote/reset");
  await uploadOnImport(page, "Document templates", file);
  await expect(page.getByRole("combobox", { name: `What to do with ${NAME}` })).toHaveValue(
    "Create a new one",
  );
  await page.getByRole("button", { name: "Import 1 template" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Import finished: 1 created, 0 updated.")).toBeVisible();
  const shipped = await app.api<{ name: string }>("GET", "/api/document-templates/builtin-quote");
  expect(shipped.name).toBe("Quote");
  await page.getByRole("link", { name: "View templates" }).click();
  await expect(page.getByRole("table", { name: "Document templates" })).toContainText(NAME);
});
