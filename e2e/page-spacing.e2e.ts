import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { type Api, filamentOf, ROUTES, seedFilament } from "./helpers.ts";

// Step 12g: the container spaces a page's cards. What the static check can't see: a card dropped
// in a page without a container (the error of Step 8b) touches the card under it. Every visible
// `main section` with a top and a bottom border, or on the page's level, is a card; two that are
// not inside one another, overlap sideways and have one starting below the other's end leave at
// least 12 px between them.

/** Seeds the item pages the sweep covers, with the publishing module on. */
const seedPages = async (api: Api) => {
  await api("PATCH", "/api/preferences", { publishingEnabled: true });
  const client = await api<{ id: string }>("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  // A description gives the project's page its info card, above the order's list.
  const project = await api<{ id: string }>("POST", "/api/projects", {
    name: "Spacing project",
    description: "A project to check the space between its cards.",
  });
  const listing = await api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project.id],
  });
  const preset = await seedFilament(api);
  const spool = await api<{ id: string }>("POST", "/api/filament/spools", {
    ...filamentOf(preset),
    colorHex: "#ff0000",
    initialGrams: 1000,
  });
  const order = await api<{ id: string }>("POST", "/api/orders", {
    projectIds: [project.id],
    price: 1500,
  });
  return [
    `/clients/${client.id}`,
    `/projects/${project.id}`,
    `/filament/spools/${spool.id}`,
    `/orders/${order.id}`,
    `/publishing/${listing.created[0]}`,
  ];
};

/** The tight pairs of cards on the page, each named by both cards' headings and the space. */
const touchingPairs = (page: Page) =>
  page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>("main section")].filter((el) => {
      const box = el.getBoundingClientRect();
      const css = getComputedStyle(el);
      const bordered = parseFloat(css.borderTopWidth) > 0 && parseFloat(css.borderBottomWidth) > 0;
      // A section with no border of its own on the page's level (a list's titled section, an
      // order's Prints) is spaced by the container too.
      const topLevel = !el.parentElement?.closest("main section");
      return box.width > 0 && box.height > 0 && (bordered || topLevel);
    });
    const name = (el: HTMLElement) =>
      (
        el.querySelector("h1, h2, h3, h4, h5, h6")?.textContent ??
        el.getAttribute("aria-label") ??
        ""
      ).trim() || "(no heading)";
    const bad: string[] = [];
    for (const a of cards)
      for (const b of cards) {
        if (a === b || a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        // Only pairs that overlap sideways and stand one below the other's end, each pair once.
        if (ra.right <= rb.left || rb.right <= ra.left || ra.top > rb.top) continue;
        if (rb.top < ra.bottom) continue;
        const gap = rb.top - ra.bottom;
        if (gap < 12) bad.push(`${name(a)} and ${name(b)}: ${Math.round(gap)} px`);
      }
    return bad;
  });

for (const width of [390, 1280]) {
  test(`no two cards touch at ${width} px`, async ({ page, app }) => {
    test.slow(); // Every route waits for the network to settle: the list doesn't fit the limit.
    const itemPages = await seedPages(app.api);
    await page.setViewportSize({ width, height: 900 });
    const bad: string[] = [];
    for (const route of [...ROUTES, ...itemPages]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      for (const pair of await touchingPairs(page)) bad.push(`${route}: ${pair}`);
    }
    expect(bad).toEqual([]);
  });
}
