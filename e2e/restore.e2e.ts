import { expect, test } from "./fixtures.ts";

const backup = {
  name: "backup-20261101000000.zip",
  size: 1024,
  createdAt: "2026-11-01T00:00:00.000Z",
  auto: false,
  versions: false,
};
const info = { backup: backup.name, createdAt: backup.createdAt };

test("restore: one confirmation restores and restarts, then says what it restored (6.3.0 Step 8d)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  let server: "old" | "down" | "new" = "old";
  await page.route("**/api/health", (r) =>
    server === "down"
      ? r.fulfill({ status: 502, body: "" })
      : r.fulfill({
          json: { status: "ok", version: "1.0.0", startedAt: server === "old" ? "A" : "B" },
        }),
  );
  await page.route("**/api/backups", (r) => r.fulfill({ json: [backup] }));
  await page.route("**/api/backups/restore", (r) =>
    r.fulfill({ json: { waiting: null, restored: server === "new" ? info : null } }),
  );
  let staged = false;
  await page.route(`**/api/backups/${backup.name}/restore`, (r) => {
    staged = true;
    return r.fulfill({ json: { restartRequired: true } });
  });
  let restarted = false;
  await page.route("**/api/server-config/restart", (r) => {
    restarted = true;
    return r.fulfill({ status: 202, json: { ok: true } });
  });
  await page.goto("/settings");

  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore and restart" }).click();
  // The overlay says beforehand that the sign-in page may come next.
  const overlay = page.getByRole("dialog", { name: /Restoring the backup.*its own accounts/ });
  await expect(overlay).toBeVisible();
  expect(staged).toBe(true);
  await page.waitForRequest("**/api/health");
  expect(restarted).toBe(true);

  server = "down";
  await page.waitForRequest("**/api/health");
  const reloaded = page.waitForEvent("load");
  server = "new";
  await reloaded;
  await expect(overlay).toHaveCount(0);
  await expect(page.getByText(`Restored from backup ${backup.name} (made on`)).toBeVisible();
});

test("restore: Undo restore stages the data from before it and restarts (6.3.0 Step 8f)", async ({
  page,
}) => {
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { status: "ok", version: "1.0.0", startedAt: "A" } }),
  );
  await page.route("**/api/backups/restore", (r) =>
    r.fulfill({
      json: {
        waiting: null,
        restored: null,
        previous: {
          ...info,
          restoredAt: backup.createdAt,
          until: "2026-11-08T00:00:00.000Z",
          canUndo: true,
          undo: false,
        },
      },
    }),
  );
  let undone = false;
  await page.route("**/api/backups/pre-restore/restore", (r) => {
    undone = true;
    return r.fulfill({ json: { restartRequired: true } });
  });
  let restarted = false;
  await page.route("**/api/server-config/restart", (r) => {
    restarted = true;
    return r.fulfill({ status: 202, json: { ok: true } });
  });
  await page.goto("/settings");
  await expect(page.getByText(/The data from before the restore is kept until/)).toBeVisible();
  await page.getByRole("button", { name: "Undo restore" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Undo and restart" }).click();
  await expect(page.getByRole("dialog", { name: /Restoring the backup/ })).toBeVisible();
  expect(undone).toBe(true);
  await expect.poll(() => restarted).toBe(true);
});

test("restore: a waiting restore shows its banner in Settings until it is cancelled", async ({
  page,
}) => {
  let waiting = true;
  await page.route("**/api/backups/restore", (r) => {
    if (r.request().method() === "DELETE") waiting = false;
    return r.request().method() === "DELETE"
      ? r.fulfill({ status: 204 })
      : r.fulfill({ json: { waiting: waiting ? info : null, restored: null } });
  });
  await page.goto("/settings/logs");
  const banner = page.getByRole("status").filter({ hasText: "A restore is waiting" });
  await expect(banner).toContainText(backup.name);
  await expect(banner.getByRole("button", { name: "Restart now" })).toBeVisible();
  await banner.getByRole("button", { name: "Cancel restore" }).click();
  await expect(banner).toHaveCount(0);
  expect(waiting).toBe(false);
});

test("backups: Delete is busy until the backup is gone from the list", async ({ page }) => {
  let list = [
    backup,
    { ...backup, name: "backup-20261102000000.zip", createdAt: "2026-11-02T00:00:00.000Z" },
  ];
  let deletes = 0;
  let answer = () => {};
  const answered = new Promise<void>((r) => {
    answer = r;
  });
  let read = () => {};
  const reread = new Promise<void>((r) => {
    read = r;
  });
  await page.route("**/api/backups", async (r) => {
    if (deletes) await reread;
    return r.fulfill({ json: list });
  });
  await page.route(`**/api/backups/${backup.name}`, async (r) => {
    deletes++;
    await answered;
    list = list.slice(1);
    return r.fulfill({ status: 204 });
  });
  await page.goto("/settings");
  const rows = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "Download" }) });
  await expect(rows).toHaveCount(2);
  const del = rows.first().getByRole("button", { name: "Delete" });
  await del.click();
  // Disabled at once with aria-busy; the spinner has no width for its first second, so this waits.
  await expect(del).toBeDisabled();
  await expect(del).toHaveAttribute("aria-busy", "true");
  await expect(del.locator("svg")).toBeVisible();
  // The pressed row's Restore makes no sense now; the other row's Delete is disabled, no spinner.
  await expect(rows.first().getByRole("button", { name: "Restore" })).toBeDisabled();
  await expect(rows.nth(1).getByRole("button", { name: "Delete" })).toBeDisabled();
  await expect(rows.nth(1).getByRole("button", { name: "Delete" })).not.toHaveAttribute(
    "aria-busy",
  );
  await expect(rows.nth(1).getByRole("button", { name: "Restore" })).toBeEnabled();
  // A second press sends no second request.
  await del.click({ force: true });
  expect(deletes).toBe(1);
  // The server answered, but the list isn't read again yet: still busy.
  const again = page.waitForRequest((q) => q.url().endsWith("/api/backups"));
  answer();
  await again;
  await expect(del).toBeDisabled();
  await expect(del).toHaveAttribute("aria-busy", "true");
  read();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole("button", { name: "Delete" })).toBeEnabled();
});
