import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import {
  type Api,
  filamentOf,
  hasHorizontalScroll,
  seedFilament,
  seedPrinter,
  seedProject,
} from "./helpers.ts";

// Step 5f: tags never make a list break into several lines. In `line`, the tags column asks for
// no width of its own, shows as many tags as fit and puts the rest behind "+x" (hover, focus and
// press show them); in `several`, every tag shows, as today.

const WIDTHS = [1024, 1280, 1440];
const NAMES = [
  "Birthday gift",
  "Vacation home",
  "Weekend trip",
  "Kitchen tools",
  "Garden decor",
  "Office desk",
  "Kids toys",
  "Pet supplies",
];
const SOLO = "Solo run";
const COLORS = [
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
  "#64748b",
  "#ec4899",
];

/** Nine tags and the two rows: one carries all eight, the other only "Solo run". Returns the setter. */
const seed = async (api: Api, type: string, rows: [string, string]) => {
  const ids: string[] = [];
  for (const [i, name] of [...NAMES, SOLO].entries())
    ids.push((await api<{ id: string }>("POST", "/api/tags", { name, color: COLORS[i] })).id);
  const put = async () => {
    await api("PUT", `/api/tags/taggings/${type}/${rows[0]}`, { tagIds: ids.slice(0, 8) });
    await api("PUT", `/api/tags/taggings/${type}/${rows[1]}`, { tagIds: [ids[8]] });
  };
  await put();
  return put;
};

const row = (page: Page, name: string) =>
  page.locator("tbody tr").filter({ has: page.getByRole("link", { name, exact: true }) });
const tableOf = (r: Locator) => r.locator("xpath=ancestor::table");
const rowHeights = (page: Page) =>
  page
    .locator("tbody tr")
    .evaluateAll((trs) => trs.map((t) => Math.round(t.getBoundingClientRect().height)));
/** The chips of a cell that show (the hidden ones are invisible). */
const shownChips = async (root: Locator) => {
  let shown = 0;
  for (const chip of await root.locator("[data-chip]").all()) if (await chip.isVisible()) shown++;
  return shown;
};
/**
 * The layout once the data has loaded and the measure settled: the tags column shows up when the
 * tags arrive, and reading `data-layout` before that catches the pre-data moment.
 */
const settledLayout = async (page: Page, table: Locator) => {
  let last: string | null = null;
  for (let i = 0; i < 12; i++) {
    const now = await table.getAttribute("data-layout");
    if (now === last) return now;
    last = now;
    await page.waitForTimeout(250);
  }
  return last;
};

type List = {
  name: string;
  route: string;
  type: string;
  /** The first row's link name; most lists name rows after their own title. */
  title?: string;
  seed: (api: Api) => Promise<[string, string]>;
};

const LISTS: List[] = [
  {
    name: "Projects",
    route: "/projects",
    type: "project",
    seed: async (api) => [
      (await seedProject(api, "Eight Tags")).id,
      (await seedProject(api, "Solo Tag")).id,
    ],
  },
  {
    name: "Prints",
    route: "/prints",
    type: "print",
    seed: async (api) => {
      const printer = await seedPrinter(api);
      const print = async (title: string) =>
        (
          await api<{ id: string }>("POST", "/api/prints", {
            printerId: printer.id,
            startedAt: new Date().toISOString(),
            title,
            outcome: "success",
            usages: [],
          })
        ).id;
      return [await print("Eight Tags"), await print("Solo Tag")];
    },
  },
  {
    name: "Spools",
    route: "/filament",
    type: "spool",
    seed: async (api) => {
      const preset = await seedFilament(api);
      const spool = async (colorName: string, colorHex: string) =>
        (
          await api<{ id: string }>("POST", "/api/filament/spools", {
            ...filamentOf(preset),
            colorHex,
            colorName,
            initialGrams: 1000,
          })
        ).id;
      return [await spool("Eight Tags", "#ff0000"), await spool("Solo Tag", "#00ff00")];
    },
  },
  {
    name: "Printers",
    route: "/printers",
    type: "printer",
    seed: async (api) => [
      (await seedPrinter(api, "Eight Tags")).id,
      (await seedPrinter(api, "Solo Tag")).id,
    ],
  },
  {
    name: "Accessories",
    route: "/printers/accessories",
    type: "accessory",
    seed: async (api) => [
      (await api<{ id: string }>("POST", "/api/accessories", { name: "Eight Tags", type: "AMS" }))
        .id,
      (await api<{ id: string }>("POST", "/api/accessories", { name: "Solo Tag", type: "AMS" })).id,
    ],
  },
  {
    name: "Quotes",
    route: "/quotes",
    type: "quote",
    // A quote goes by its year and number (6.4.0 Step 22).
    title: `${new Date().getFullYear()}/1`,
    seed: async (api) => {
      const project = await seedProject(api, "Lamp");
      const body = {
        projectIds: [project.id],
        form: {},
        cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
        quote: {
          unitCost: 0,
          labor: 0,
          failureMargin: 0,
          subtotal: 0,
          markup: 0,
          unitPrice: 0,
          quantity: 1,
          total: 0,
        },
      };
      const quote = async () => (await api<{ id: string }>("POST", "/api/costs/quotes", body)).id;
      return [await quote(), await quote()];
    },
  },
  {
    name: "Orders",
    route: "/orders",
    type: "order",
    title: "1",
    seed: async (api) => {
      const project = await seedProject(api, "Lamp");
      const order = async () =>
        (
          await api<{ id: string }>("POST", "/api/orders", {
            projectIds: [project.id],
            price: 100,
          })
        ).id;
      return [await order(), await order()];
    },
  },
];

for (const list of LISTS) {
  test(`tags in ${list.name}: the layout never breaks, what fits shows, the rest behind "+x"`, async ({
    page,
    app,
  }) => {
    const [eight, one] = await list.seed(app.api);
    const put = await seed(app.api, list.type, [eight, one]);
    const linkName = list.title ?? "Eight Tags";

    // The layout with the tags, the rows' heights and no sideways scroll, at each width.
    const layouts: (string | null)[] = [];
    const heights: number[][] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(list.route);
      await expect(page.getByRole("link", { name: linkName, exact: true })).toBeVisible();
      await expect(row(page, linkName).locator("[data-fit]")).toBeVisible();
      layouts.push(await settledLayout(page, tableOf(row(page, linkName))));
      heights.push(await rowHeights(page));
      expect(await hasHorizontalScroll(page), `${list.name} at ${width} px`).toBe(false);
      const overflow = await page
        .locator("section[data-layout]")
        .evaluateAll((els) => els.map((e) => e.scrollWidth - e.clientWidth));
      expect(
        overflow.every((d) => d <= 0),
        `${list.name} at ${width} px scrolls sideways`,
      ).toBe(true);
    }

    // The same rows without the tags: the layout must not change, and in `line` the rows keep
    // their height.
    await app.api("PUT", `/api/tags/taggings/${list.type}/${eight}`, { tagIds: [] });
    await app.api("PUT", `/api/tags/taggings/${list.type}/${one}`, { tagIds: [] });
    for (let i = 0; i < WIDTHS.length; i++) {
      await page.setViewportSize({ width: WIDTHS[i], height: 900 });
      await page.goto(list.route);
      await expect(page.getByRole("link", { name: linkName, exact: true })).toBeVisible();
      expect(
        await settledLayout(page, tableOf(row(page, linkName))),
        `${list.name} at ${WIDTHS[i]} px: the tags changed the layout`,
      ).toBe(layouts[i]);
      if (layouts[i] === "line")
        expect(
          await rowHeights(page),
          `${list.name} at ${WIDTHS[i]} px: rows taller than without tags`,
        ).toEqual(heights[i]);
    }

    // Back with the tags: what fits shows, the rest behind "+x", which counts them; hovering the
    // first tag and pressing it each show the others, Escape closes.
    await put();
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto(list.route);
    const root = row(page, linkName).locator("[data-fit]");
    await expect(root).toBeVisible();
    const shown = await shownChips(root);
    const button = root.getByRole("button");
    if (shown === NAMES.length) {
      await expect(button).toHaveCount(0);
    } else {
      await expect(button).toHaveText(`+${NAMES.length - shown}`);
      await expect(button).toHaveAttribute("aria-label", /^Tags: /);
      const chips = await root.locator("[data-chip]").all();
      let first = chips[0];
      for (const c of chips)
        if (await c.isVisible()) {
          first = c;
          break;
        }
      // force: the cell's overlay (the button's `after`) receives the pointer — that is the
      // mechanism; the browser routes the event to the button.
      await first.hover({ force: true });
      const card = page.locator("[popover]:popover-open");
      await expect(card).toBeVisible();
      await expect(card.getByText(NAMES[shown], { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
      await first.click({ force: true });
      await expect(card).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
    }

    // At 390 px (cards) every tag shows and there is no "+x".
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(list.route);
    const phoneRoot = row(page, linkName).locator("[data-fit]");
    await expect(phoneRoot.locator("[data-chip]")).toHaveCount(NAMES.length);
    expect(await shownChips(phoneRoot)).toBe(NAMES.length);
    await expect(phoneRoot.getByRole("button")).toHaveCount(0);
  });
}

// Projects with short names at 1440 px and two short tags: both show whole.
test("tags in Projects: two short tags at 1440 px show whole", async ({ page, app }) => {
  const kit = await seedProject(app.api, "Kit");
  const a = await app.api<{ id: string }>("POST", "/api/tags", { name: "A", color: "#3b82f6" });
  const b = await app.api<{ id: string }>("POST", "/api/tags", { name: "B", color: "#22c55e" });
  await app.api("PUT", `/api/tags/taggings/project/${kit.id}`, { tagIds: [a.id, b.id] });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects");
  const root = row(page, "Kit").locator("[data-fit]");
  await expect(root.locator("[data-chip]")).toHaveCount(2);
  await expect(root.getByRole("button")).toHaveCount(0);
  // Whole: neither name is cut ("…").
  const whole = await root.evaluate((el) =>
    [...el.querySelectorAll("[data-chip]")].every((c) => {
      const inner = c.firstElementChild as HTMLElement;
      return inner.scrollWidth <= inner.clientWidth;
    }),
  );
  expect(whole).toBe(true);
});
