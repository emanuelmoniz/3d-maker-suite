import { expect, test } from "./fixtures.ts";

// Uninstall… in Settings → About & updates (6.3.0 Step 8f). The removal itself is the installer's
// (packaging/uninstall.test.mjs, release.yml); here the dialog for each kind of install.
const mock = (kind: string) => ({ kind, dataDir: "/data/3d-maker-suite" });

test("uninstall: an installed app removes itself, keeping the data unless the box is ticked", async ({
  page,
}) => {
  await page.route("**/api/server-config/uninstall", (r) =>
    r.request().method() === "POST"
      ? r.fulfill({ status: 202, json: { ok: true } })
      : r.fulfill({ json: mock("self") }),
  );
  await page.goto("/settings#updates");
  await page.getByRole("button", { name: "Uninstall…" }).click();
  const dialog = page.getByRole("dialog", { name: "Uninstall the app" });
  await expect(dialog).toContainText("Start at login are removed");
  await expect(dialog.getByRole("button", { name: "Download a backup" })).toBeVisible();
  const box = dialog.getByRole("checkbox", { name: /Also delete my data/ });
  await expect(box).not.toBeChecked();
  await expect(dialog).toContainText("/data/3d-maker-suite");
  await box.check();
  const sent = page.waitForRequest(
    (r) => r.url().endsWith("/api/server-config/uninstall") && r.method() === "POST",
  );
  await dialog.getByRole("button", { name: "Uninstall", exact: true }).click();
  expect((await sent).postDataJSON()).toEqual({ deleteData: true });
  await expect(page.getByRole("dialog", { name: /is being removed/ })).toBeVisible();
});

test("uninstall: Docker shows the compose commands, a source install the steps; nothing to confirm", async ({
  page,
}) => {
  let kind = "docker";
  await page.route("**/api/server-config/uninstall", (r) => r.fulfill({ json: mock(kind) }));
  await page.goto("/settings#updates");
  const open = page.getByRole("button", { name: "Uninstall…" });
  const dialog = page.getByRole("dialog", { name: "Uninstall the app" });

  await open.click();
  await expect(dialog.getByText("docker compose down", { exact: true })).toBeVisible();
  await expect(dialog.getByText("docker compose down -v", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Uninstall", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();

  kind = "source";
  await page.reload();
  await open.click();
  await expect(dialog).toContainText("Delete the folder you cloned.");
  await expect(dialog.getByText("/data/3d-maker-suite", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Uninstall", exact: true })).toHaveCount(0);
});
