import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./fixtures.ts";

test("setup: restore a backup instead of creating the admin, from backups/ or an upload (6.3.0 Step 8e)", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // A backup already in the data folder's backups/ (a Docker user drops one into the volume).
  const made = await app.api<{ name: string }>("POST", "/api/backups");
  const zip = readFileSync(join(app.dataDir, "backups", made.name));

  await page.goto("/setup");
  const section = page.getByRole("region", { name: "Restore from a backup" });
  await expect(section.getByText(made.name)).toBeVisible();

  // Upload: streamed to the server, then listed next to it.
  await section
    .getByLabel("Upload a backup")
    .setInputFiles({ name: "old.zip", mimeType: "application/zip", buffer: zip });
  await expect(section.getByText(/uploaded-\d+\.zip/)).toBeVisible();

  // Restore and restart: a real restart would leave the fixture's process, so it's mocked here.
  let server: "old" | "down" | "new" = "old";
  await page.route("**/api/health", (r) =>
    server === "down"
      ? r.fulfill({ status: 502, body: "" })
      : r.fulfill({
          json: { status: "ok", version: "1.0.0", startedAt: server === "old" ? "A" : "B" },
        }),
  );
  let staged = "";
  await page.route("**/api/auth/setup/backups/*/restore", (r) => {
    staged = r.request().url();
    return r.fulfill({ status: 202, json: { ok: true, docker: false } });
  });
  await section
    .getByRole("listitem")
    .filter({ hasText: made.name })
    .getByRole("button", { name: "Restore" })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore and restart" }).click();
  const overlay = page.getByRole("dialog", { name: /Restoring the backup.*its own accounts/ });
  await expect(overlay).toBeVisible();
  expect(staged).toContain(`/${made.name}/restore`);

  server = "down";
  await page.waitForRequest("**/api/health");
  server = "new";
  // The backup's accounts sign in next.
  await expect(page).toHaveURL(/\/login$/);
});
