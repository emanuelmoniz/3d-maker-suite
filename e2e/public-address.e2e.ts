import { expect, test } from "./fixtures.ts";
import { saveChanges } from "./helpers.ts";

test("public address: pick, refuse a bad value, go back to automatic", async ({ page }) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Public address" });
  const status = group.getByRole("status");
  await group.getByRole("radio", { name: /Domain or other address/ }).check();
  const field = group.getByRole("textbox", { name: "Address" });

  await field.fill("ftp://maker.example.com");
  await expect(group.getByRole("alert")).toContainText("http://");
  // A wrong address stops Save (6.4.0 Step 18b).
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Unsaved changes" })).toBeVisible();

  await field.fill("https://maker.example.com/");
  await saveChanges(page);
  await expect(status).toContainText("https://maker.example.com.");
  await expect(status).not.toContainText("com/.");

  await group.getByRole("button", { name: "Use this address" }).click();
  await saveChanges(page);
  await expect(status).toContainText(new URL(page.url()).origin);

  await group.getByRole("radio", { name: /Automatic/ }).check();
  await saveChanges(page);
  await expect(status).not.toContainText("maker.example.com");
});

test("public address: test reaches this server; a failed test warns but still saves", async ({
  page,
}) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Public address" });
  await group.getByRole("radio", { name: /Domain or other address/ }).check();
  await group.getByRole("button", { name: "Use this address" }).click();
  await saveChanges(page);
  await expect(page.getByRole("link", { name: "Open address" })).toHaveAttribute(
    "href",
    new URL(page.url()).origin,
  );
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText("Reached this server.")).toBeVisible();

  const field = group.getByRole("textbox", { name: "Address" });
  await field.fill("http://nope.invalid");
  await saveChanges(page);
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText("The name wasn't found.")).toBeVisible();
  await expect(page.getByText("you can still save it", { exact: false })).toBeVisible();
  await expect(page.getByText("Alerts link to http://nope.invalid.")).toBeVisible();

  await group.getByRole("radio", { name: /Automatic/ }).check();
  await saveChanges(page);
});
