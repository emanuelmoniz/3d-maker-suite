import { expect, test } from "./fixtures.ts";
import { searchList } from "./helpers.ts";

test("searching a long list keeps the scroll position; a new page starts at the top", async ({
  page,
  app,
}) => {
  for (let i = 0; i < 40; i++) await app.api("POST", "/api/projects", { name: `Project ${i}` });
  await page.setViewportSize({ width: 1440, height: 400 });
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: /Project 39/ })).toBeVisible();

  // Scrolled a little, with the search box still on screen (as when a user types in it). An
  // offset below the page's max scroll: the layout's height moves, the intent does not.
  await page.evaluate(() => window.scrollTo(0, 50));
  await searchList(page, "Project", "Project");
  await expect(page).toHaveURL(/name=Project/);
  await expect(page.getByRole("link", { name: /Project 39/ })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(50);

  await page.getByRole("link", { name: "Prints" }).first().click();
  await expect(page).toHaveURL(/\/prints/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
