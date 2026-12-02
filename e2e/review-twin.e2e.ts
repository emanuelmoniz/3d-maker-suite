import { expect, test } from "./fixtures.ts";

// 6.4.0 Step 7: a print another source of the printer stored shows in a review, Skip preselected.
test("a review shows the print another source stored, Skip first, and Update corrects it", async ({
  page,
  app,
}) => {
  const source = async () => {
    const { id } = await app.api<{ id: string }>("POST", "/api/integrations", {
      adapterId: "mock",
      secrets: { token: "t" },
    });
    await app.api("POST", `/api/integrations/${id}/sync`, { type: "printers" });
    return id;
  };
  const cloud = await source();
  const lan = await source();
  // The second source recorded the prints; the first has none of its own.
  await app.api("POST", `/api/integrations/${lan}/sync`, { type: "prints" });
  const list = () =>
    app.api<{ items: { id: string; title: string; integrationId: string }[] }>(
      "GET",
      "/api/prints",
    );
  const stored = (await list()).items.find((p) => p.title === "Mock print 1");
  await app.api("PATCH", `/api/prints/${stored?.id}`, { title: "Benchy" });

  await page.goto(`/import/integration/${cloud}/prints?from=2026-01-01T00:00:00.000Z`);
  const action = page.getByRole("combobox", { name: /^Action for row/ }).first();
  await expect(page.getByText("Mock print 1").first()).toBeVisible();
  await expect(action).toHaveValue("Skip");
  // Nothing changes until you say so.
  expect((await list()).items.map((p) => p.title)).toContain("Benchy");

  await action.click();
  await page.getByRole("option", { name: "Update" }).click();
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Import \d+ rows?$/ })
    .click();
  await expect(page.getByText(/^Import finished/)).toBeVisible();
  const after = (await list()).items;
  expect(after.filter((p) => p.title === "Mock print 1")).toHaveLength(1);
  expect(after.map((p) => p.title)).not.toContain("Benchy");
});
