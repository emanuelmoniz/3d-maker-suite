import { expect, test } from "./fixtures.ts";
import {
  clearFilters,
  openFilter,
  openListBar,
  searchList,
  seedModel,
  seedPrinter,
  seedProject,
  sortBy,
} from "./helpers.ts";

test("clients: search, filter, sort and clear in the card, kept on reload", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await app.api("POST", "/api/clients", {
    name: "Rui Costa",
    mobile: "922222222",
    email: "rui@example.com",
  });
  await page.goto("/clients");
  const table = page.getByRole("table", { name: "Clients" });

  // Order names the order the list is in from the first view; "As listed" is gone.
  await openListBar(page);
  await expect(page.getByRole("combobox", { name: "Order" })).toHaveValue("Name");
  await expect(page.getByRole("option", { name: "As listed" })).toHaveCount(0);

  // The search is the Name column's filter, and filters while typing.
  await searchList(page, "Name", "ana");
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toHaveCount(0);
  await searchList(page, "Name", "");
  await expect(table.getByRole("link")).toHaveCount(2);

  // Sort both ways through the card's Order and its direction.
  await sortBy(page, "Name", "ascending");
  await expect(table.getByRole("row").nth(1).getByRole("link")).toHaveText("Ana Pereira");
  await sortBy(page, "Name", "descending");
  await expect(table.getByRole("row").nth(1).getByRole("link")).toHaveText("Rui Costa");

  // Filter by email; the button says the value it holds.
  const email = await openFilter(page, "Email");
  await email.getByLabel("Contains").fill("rui@");
  await email.getByRole("button", { name: "Apply" }).click();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Filter by Email/ })).toContainText("Email: rui@");

  // A reload keeps them; Clear leaves the sort and the page size.
  await page.reload();
  await expect(table.getByRole("link", { name: "Rui Costa" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
  await clearFilters(page);
  await expect(table.getByRole("link")).toHaveCount(2);
  await expect(page).toHaveURL(/sort=-name/);
});

test("clients: the Filters & Order card, closed at first, counting the filters on, and placing Order", async ({
  page,
  app,
}) => {
  await app.api("POST", "/api/clients", {
    name: "Ana Pereira",
    mobile: "911111111",
    email: "ana@example.com",
  });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/clients");
  const toggle = page.getByRole("button", { name: /^Filters & Order/ });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveText("Filters & Order");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // Closed, the body's controls are hidden.
  await expect(page.getByRole("searchbox", { name: "Search by Name" })).toBeHidden();
  await expect(page.getByRole("combobox", { name: "Order" })).toBeHidden();

  // Open, the Filters and Order labels show.
  await openListBar(page);
  await expect(page.getByRole("group", { name: "Filters" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Order" })).toBeVisible();

  // An email filter on; closed again, the toggle counts it.
  const email = await openFilter(page, "Email");
  await email.getByLabel("Contains").fill("ana@");
  await email.getByRole("button", { name: "Apply" }).click();
  await toggle.click(); // openFilter left the card open
  await expect(toggle).toHaveText("Filters & Order (1)");

  // At 390 px the groups do not fit on one line: Order is below Filters, at the same left.
  await openListBar(page);
  const filters = await page.getByRole("group", { name: "Filters" }).boundingBox();
  const order = await page.getByText("Order", { exact: true }).boundingBox();
  expect(filters && order && order.y > filters.y && Math.abs(order.x - filters.x) <= 1).toBe(true);

  // At 1280 px both fit on one line: the same top.
  await page.setViewportSize({ width: 1280, height: 800 });
  const wide = await page.getByRole("group", { name: "Filters" }).boundingBox();
  const wideOrder = await page.getByText("Order", { exact: true }).boundingBox();
  expect(wide && wideOrder && Math.abs(wideOrder.y - wide.y) <= 1).toBe(true);
  await expect(page.locator("[data-bar]")).toHaveAttribute("data-bar", "one");
});

test("clients: resizing the window, Order moves under Filters before the filters wrap, and never back", async ({
  page,
  app,
}) => {
  test.slow(); // Over 70 widths, each measured twice: about 30 s on a fast PC.
  for (const [name, mobile, email] of [
    ["Ana Pereira", "911111111", "ana@example.com"],
    ["Rui Costa", "922222222", "rui@example.com"],
    ["Joana Silva", "933333333", "joana@example.com"],
  ])
    await app.api("POST", "/api/clients", { name, mobile, email });
  const printer = await seedPrinter(app.api, "P1");
  await app.api("POST", "/api/prints", {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    usages: [],
    title: "Bar print",
    outcome: "success",
  });

  const widths: number[] = [];
  for (let w = 1400; w >= 360; w -= 16) widths.push(w);
  widths.push(1030, 1024, 1023, 1018, 774, 768, 767, 762);
  widths.sort((a, b) => b - a);

  /** The card's layout and its lines in one evaluate: the bar's `data-bar`, the two groups' tops,
   * the Filters controls' lines and the body's visible controls' lines, by their rounded middles
   * (the search box and the buttons differ by a pixel in height, so tops count one line as two). */
  const read = () =>
    page.evaluate(() => {
      const bar = document.querySelector<HTMLElement>("[data-bar]");
      const group = document.querySelector<HTMLElement>('[role="group"]');
      const order = document.querySelector<HTMLElement>("[data-bar-order]");
      if (!bar || !group || !order) throw new Error("no card");
      const r = (el: Element) => el.getBoundingClientRect();
      // The visible controls only; the hidden popovers have height 0 or are fixed.
      const middles = (els: Element[]) =>
        new Set(
          els
            .filter((el) => r(el).height > 0 && getComputedStyle(el).position !== "fixed")
            .map((el) => Math.round(r(el).top + r(el).height / 2)),
        ).size;
      return {
        bar: bar.getAttribute("data-bar") ?? "",
        filtersTop: r(group).top,
        orderTop: r(order).top,
        controlLines: middles([...document.querySelectorAll("[data-bar-filters] > *")]),
        lines: middles([...bar.querySelectorAll("button, input")]),
      };
    });

  for (const route of ["/clients", "/prints", "/printers"]) {
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.goto(route);
    await openListBar(page);
    let prevIndex = -1;
    let prevLines = 0;
    for (const [run, down] of [
      [widths, true],
      [[...widths].reverse(), false],
    ] as [number[], boolean][]) {
      for (const width of run) {
        await page.setViewportSize({ width, height: 800 });
        // Two frames, so the hook has measured the new width before the test reads it.
        await page.evaluate(
          () =>
            new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
        const m = await read();
        const way = down ? "narrowing" : "widening";
        if (m.controlLines > 1)
          expect(
            m.orderTop > m.filtersTop,
            `${route} at ${width} px, ${way}: the filters wrapped, so Order moved first`,
          ).toBe(true);
        if (m.bar === "one")
          expect(
            Math.abs(m.orderTop - m.filtersTop) <= 1 && m.controlLines === 1,
            `${route} at ${width} px, ${way}: one line, Order beside the Filters group`,
          ).toBe(true);
        const index = ["one", "below", "wrap"].indexOf(m.bar);
        expect(
          down
            ? index >= prevIndex && m.lines >= prevLines
            : index <= prevIndex && m.lines <= prevLines,
          `${route} at ${width} px, ${way}: the layout went backwards (was ${prevIndex}/${prevLines} lines, now ${index}/${m.lines})`,
        ).toBe(true);
        prevIndex = index;
        prevLines = m.lines;
      }
    }
  }
});

/** 40 clients, all on one page, so the list is longer than the window. */
async function longClientList(app: {
  api: (m: string, p: string, b?: unknown) => Promise<unknown>;
}) {
  for (let i = 1; i <= 40; i++)
    await app.api("POST", "/api/clients", {
      name: `Client ${String(i).padStart(2, "0")}`,
      mobile: `9${String(i).padStart(8, "0")}`,
      email: `c${i}@example.com`,
    });
}

test("clients: at 1280 x 600 the bar stays in view, with the selection's bar under it", async ({
  page,
  app,
}) => {
  await longClientList(app);
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/clients?pageSize=50");
  const table = page.getByRole("table", { name: "Clients" });
  const search = page.getByRole("searchbox", { name: "Search by Name" });
  // The sticky tests open the card first (Step 29 draws the controls inside it).
  await openListBar(page);
  await expect(table.getByRole("link", { name: "Client 40" })).toBeVisible();

  // Scrolled to the last row, the search is still on screen.
  await table.getByRole("row").last().scrollIntoViewIfNeeded();
  await expect(search).toBeInViewport();

  // A filter opened there shows below its button.
  const button = page.getByRole("button", { name: /^Filter by Email/ });
  const email = await openFilter(page, "Email");
  await expect(email).toBeVisible();
  const b = await button.boundingBox();
  const p = await email.boundingBox();
  expect(b && p && p.y >= b.y + b.height - 1).toBe(true);
  await page.keyboard.press("Escape");
  await expect(email).toBeHidden();

  // With a row ticked, both bars show and don't overlap.
  await table.getByRole("checkbox", { name: "Select Client 40" }).check();
  const selected = page.getByText("1 selected");
  await expect(selected).toBeInViewport();
  await expect(search).toBeInViewport();
  const listBar = await search
    .locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]")
    .boundingBox();
  const selectionBar = await selected.locator("..").boundingBox();
  expect(listBar && selectionBar && selectionBar.y >= listBar.y + listBar.height).toBe(true);
});

test("clients: at 390 x 800 the closed card stays in view", async ({ page, app }) => {
  await longClientList(app);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/clients?pageSize=50");
  const table = page.getByRole("table", { name: "Clients" });
  const toggle = page.getByRole("button", { name: /^Filters & Order/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(table.getByRole("link", { name: "Client 40" })).toBeAttached();
  await table.getByRole("row").last().scrollIntoViewIfNeeded();
  // The slim closed card sticks at every width, so its toggle is on screen at the last row.
  await expect(toggle).toBeInViewport();
});

test("orders: type in Client, Apply without ticking lists every client with the text", async ({
  page,
  app,
}) => {
  const client = (name: string, mobile: string) =>
    app.api<{ id: string }>("POST", "/api/clients", { name, mobile });
  const [ana, joana, rui] = [
    await client("Ana Pereira", "911"),
    await client("Joana", "912"),
    await client("Rui", "913"),
  ];
  const project = await seedProject(app.api, "Lamp");
  for (const c of [ana, joana, rui])
    await app.api("POST", "/api/orders", { projectIds: [project.id], clientId: c.id, price: 1 });
  await page.goto("/orders");
  const table = page.getByRole("table", { name: "Orders" });
  await expect(table.getByRole("link", { name: "Rui" })).toBeVisible();

  // Typing narrows the names; Apply with nothing ticked takes the text itself.
  let filter = await openFilter(page, "Client");
  await filter.getByRole("searchbox", { name: "Type to search Client" }).fill("ana");
  await expect(filter.getByRole("checkbox", { name: "Ana Pereira" })).toBeVisible();
  await expect(filter.getByRole("checkbox", { name: "Joana" })).toBeVisible();
  await expect(filter.getByRole("checkbox", { name: "Rui" })).toBeHidden();
  await expect(filter.getByText('Apply shows everything with "ana".')).toBeVisible();
  await filter.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/clientId=(~|%7E)ana/i);
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Filter by Client/ })).toContainText(
    "Client: ana",
  );

  // A reload keeps it, and select all takes exactly those rows.
  await page.reload();
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Rui" })).toHaveCount(0);
  await table.getByRole("checkbox", { name: "Select all matching rows, on every page" }).click();
  await expect(page.getByText(/\d selected/)).toHaveText("2 selected");

  // Ticking one takes only theirs.
  filter = await openFilter(page, "Client");
  await expect(filter.getByRole("searchbox", { name: "Type to search Client" })).toHaveValue("ana");
  await filter.getByRole("checkbox", { name: "Joana" }).check();
  await filter.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(new RegExp(`clientId=${joana.id}`));
  await expect(table.getByRole("link", { name: "Joana" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Ana Pereira" })).toHaveCount(0);
});

test("catalog and printers: Order names the order the API sends at first", async ({
  page,
  app,
}) => {
  // The filament presets route starts by its first sort key, brand; the name column is not first.
  await page.goto("/catalog/filament");
  await openListBar(page.locator("#filament-presets"));
  await expect(
    page.locator("#filament-presets").getByRole("combobox", { name: "Order" }),
  ).toHaveValue("Brand");
  // The printers page's empty state has no table, so one printer makes it draw.
  await app.api("POST", "/api/printers", {
    name: "Test Printer",
    modelId: (await seedModel(app.api)).id,
  });
  await page.goto("/printers");
  await openListBar(page);
  await expect(page.getByRole("combobox", { name: "Order" })).toHaveValue("#");
});

test("stats: the Project table keeps its order, costliest first", async ({ page, app }) => {
  // A printer that draws power, so the longer print's energy cost makes it the costliest.
  const printer = await app.api<{ id: string }>("POST", "/api/printers", {
    name: "Test Printer",
    modelId: (await seedModel(app.api)).id,
    state: "working",
    powerW: 200,
  });
  const costly = await seedProject(app.api, "Costly");
  const cheap = await seedProject(app.api, "Cheap");
  const base = {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    outcome: "success",
    usages: [],
  };
  await app.api("POST", "/api/prints", {
    ...base,
    projectId: costly.id,
    title: "Big",
    durationSec: 3600,
  });
  await app.api("POST", "/api/prints", {
    ...base,
    projectId: cheap.id,
    title: "Small",
    durationSec: 60,
  });
  await page.goto("/stats");
  const projects = page.getByRole("table", { name: "Project" });
  await expect(projects.locator("tbody tr").first()).toContainText("Costly");
});
