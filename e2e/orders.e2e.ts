import { expect, test } from "./fixtures.ts";
import { pick, saveChanges, seedPrinter, seedProject } from "./helpers.ts";
import { smtpSink } from "./smtpSink.ts";

// The seeded viewer role (migration 0086): reads everything, writes nothing.
const VIEWER = "00000000-0000-4000-8000-000000000003";
const PASSWORD = "correct horse";

test("orders: create, statuses, prints from both sides, project and client pages", async ({
  page,
  app,
}) => {
  const printer = await seedPrinter(app.api);
  const lamp = await seedProject(app.api, "Lamp");
  const vase = await seedProject(app.api, "Vase");
  await app.api("POST", "/api/clients", { name: "Ana", mobile: "911" });
  const base = {
    printerId: printer.id,
    startedAt: new Date().toISOString(),
    durationSec: 3600,
    outcome: "success",
    usages: [],
  };
  await app.api("POST", "/api/prints", { ...base, title: "Shade", projectId: lamp.id });
  const vasePrint = await app.api<{ id: string }>("POST", "/api/prints", {
    ...base,
    title: "Body",
    projectId: vase.id,
  });

  // Create: a project is needed before it saves.
  await page.goto("/orders/new");
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  await pick(page.getByLabel("Client"), "Ana");
  await pick(page.getByLabel("Projects"), "001-Lamp");
  await page.getByLabel("Price").fill("120");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Order 001" })).toBeVisible();

  // Statuses move from the order page.
  await pick(page.getByLabel("Status"), "In progress");
  await page.reload();
  await expect(page.getByLabel("Status")).toHaveValue("In progress");

  // A print of its project, from the order page; its cost shows next to the price.
  await pick(page.getByLabel("A print of this order's projects"), "0001-Shade");
  await page.getByRole("button", { name: "Add print" }).click();
  const prints = page.getByRole("table", { name: "Prints" });
  await expect(prints.getByRole("link", { name: "Shade", exact: true })).toBeVisible();
  await expect(page.getByText("Cost of 1 print")).toBeVisible();

  // A print of another project, from the print form: that project joins the order.
  await page.goto(`/prints/${vasePrint.id}/edit`);
  await pick(page.getByLabel("Order", { exact: true }), "Order 001");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Order 001" })).toBeVisible();
  await page.getByRole("link", { name: "Order 001" }).click();
  await expect(page.getByRole("link", { name: "002-Vase" }).first()).toBeVisible();
  await expect(page.getByText("Cost of 2 prints")).toBeVisible();

  // Its last print leaves: the project can go too.
  await page.getByRole("button", { name: "Remove 0002-Body from the order" }).click();
  await expect(page.getByRole("heading", { name: "Remove the project too?" })).toBeVisible();
  await page.getByRole("button", { name: "Remove project" }).click();
  await expect(page.getByText("Cost of 1 print")).toBeVisible();
  await expect(page.locator("dl").getByRole("link", { name: "002-Vase" })).toHaveCount(0);

  // Listed on its project's and its client's pages.
  await page.goto(`/projects/${lamp.id}`);
  await expect(
    page.getByRole("table", { name: "Orders" }).getByRole("link", { name: "001", exact: true }),
  ).toBeVisible();
  await page.getByRole("table", { name: "Orders" }).getByRole("link", { name: "Ana" }).click();
  await expect(page.getByRole("heading", { name: "Ana" })).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Orders" }).getByRole("link", { name: "001", exact: true }),
  ).toBeVisible();
});

test("orders: statuses come from the orders settings", async ({ page, app }) => {
  const project = await seedProject(app.api, "Lamp");
  const order = await app.api<{ id: string }>("POST", "/api/orders", {
    projectIds: [project.id],
    price: 1000,
  });
  await page.goto("/orders/settings");
  await page.getByLabel("Order statuses").fill("quoted\nprinting\nshipped");
  await saveChanges(page);
  await expect(page.getByLabel("Order statuses")).toHaveValue("quoted\nprinting\nshipped");

  await page.goto(`/orders/${order.id}`);
  await pick(page.getByLabel("Status"), "shipped");
  await page.reload();
  await expect(page.getByLabel("Status")).toHaveValue("shipped");
});

test("orders: create order from a quote fills client, project and price", async ({ page, app }) => {
  const project = await seedProject(app.api, "Lamp");
  const client = await app.api<{ id: string }>("POST", "/api/clients", {
    name: "Ana",
    mobile: "911",
  });
  const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
    projectIds: [project.id],
    clientId: client.id,
    form: { minutes: 60, filaments: [], quantity: 1 },
    cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
    quote: {
      unitCost: 0,
      labor: 0,
      failureMargin: 0,
      subtotal: 0,
      markup: 0,
      unitPrice: 12345,
      quantity: 1,
      total: 12345,
    },
  });

  await page.goto(`/quotes/${q.id}`);
  await page.getByRole("link", { name: "Create order" }).click();
  await expect(page.getByLabel("Quote", { exact: true })).toHaveValue(
    `${new Date().getFullYear()}/001`,
  );
  await expect(page.getByLabel("Client")).toHaveValue("Ana");
  await expect(page.getByRole("listitem").filter({ hasText: "001-Lamp" })).toBeVisible();
  await expect(page.getByLabel("Price")).toHaveValue("123.45");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Order 001" })).toBeVisible();
  // Its quote and its project.
  const details = page.locator("dl");
  await expect(
    details.getByRole("link", { name: `${new Date().getFullYear()}/001` }),
  ).toBeVisible();
  await expect(details.getByRole("link", { name: "001-Lamp" })).toBeVisible();
});

test("orders: an email per status is sent from the order's page and listed there", async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sink = await smtpSink();
  try {
    await app.api("PATCH", "/api/preferences", { companyName: "Acme" });
    await app.api("PUT", "/api/alerts/channels/email", {
      enabled: true,
      config: { host: "127.0.0.1", port: String(sink.port), from: "orders@acme.test" },
      secrets: {},
    });
    const ana = await app.api<{ id: string }>("POST", "/api/clients", {
      name: "Ana",
      mobile: "911",
      email: "ana@client.test",
    });
    const project = await seedProject(app.api, "Lamp");
    const order = await app.api<{ id: string }>("POST", "/api/orders", {
      projectIds: [project.id],
      price: 1000,
      clientId: ana.id,
    });

    await page.goto(`/orders/${order.id}`);
    // One button per status of Orders settings; the order's current one is the primary.
    await expect(page.getByRole("button", { name: /^Send “/ })).toHaveCount(4);
    await expect(page.getByRole("button", { name: "Send “Accepted” email" })).toHaveClass(
      /bg-accent/,
    );
    await expect(page.getByText("No emails sent for this order yet.")).toBeVisible();

    // The window for In progress opens with its subject and the client in To, from its template.
    await page.getByRole("button", { name: "Send “In progress” email" }).click();
    const dialog = page.getByRole("dialog", { name: "Send order email: In progress" });
    await expect(dialog.getByLabel("Subject")).toHaveValue("Order 001 from Acme: in progress");
    await expect(dialog.getByText("ana@client.test")).toBeVisible();
    await dialog.getByRole("button", { name: "Send" }).click();
    await expect(dialog).toHaveCount(0);
    expect(sink.messages).toHaveLength(1);
    expect(sink.messages[0]?.to).toContain("ana@client.test");
    expect(sink.messages[0]?.data).toContain("Subject: Order 001 from Acme: in progress");

    // Sending changes nothing on the order; the table lists the email, its subject opens it.
    await expect(page.getByLabel("Status")).toHaveValue("Accepted");
    const table = page.getByRole("table", { name: "Email history" });
    await expect(table.getByRole("row")).toHaveCount(2); // header and the one send
    const row = table.getByRole("row").filter({ hasText: "Order 001 from Acme: in progress" });
    await expect(row).toContainText("In progress"); // the status the email was about
    await row.getByRole("link", { name: "Order 001 from Acme: in progress" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Order 001 from Acme: in progress" }),
    ).toBeVisible();

    // A status added in Orders settings has its button, and its email names it.
    await app.api("PATCH", "/api/preferences", {
      orderStatuses: ["accepted", "in_progress", "done", "canceled", "printing"],
    });
    await page.goto(`/orders/${order.id}`);
    await page.getByRole("button", { name: "Send “printing” email" }).click();
    const other = page.getByRole("dialog", { name: "Send order email: printing" });
    await expect(other.getByLabel("Subject")).toHaveValue("Order 001 from Acme: printing");
    await other.getByRole("button", { name: "Cancel" }).click();
    await expect(other).toHaveCount(0);

    // A reader sees the table and no buttons.
    await page.request.post("/api/auth/setup", {
      data: { displayName: "Ana Admin", email: "ana@example.com", password: PASSWORD },
    });
    await page.request.post("/api/users", {
      data: {
        displayName: "Vic Viewer",
        email: "vic@example.com",
        password: PASSWORD,
        roleId: VIEWER,
      },
    });
    await page.context().clearCookies();
    await page.request.post("/api/auth/login", {
      data: { email: "vic@example.com", password: PASSWORD },
    });
    await page.goto(`/orders/${order.id}`);
    await expect(page.getByRole("table", { name: "Email history" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Send “/ })).toHaveCount(0);
  } finally {
    await sink.close().catch(() => {});
  }
});

test("orders: a new order from a quote and a changed status ask to email the client", async ({
  page,
  app,
}) => {
  const sink = await smtpSink();
  try {
    await app.api("PATCH", "/api/preferences", { companyName: "Acme" });
    await app.api("PUT", "/api/alerts/channels/email", {
      enabled: true,
      config: { host: "127.0.0.1", port: String(sink.port), from: "orders@acme.test" },
      secrets: {},
    });
    const ana = await app.api<{ id: string }>("POST", "/api/clients", {
      name: "Ana",
      mobile: "911",
      email: "ana@client.test",
    });
    const project = await seedProject(app.api, "Lamp");
    const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
      projectIds: [project.id],
      clientId: ana.id,
      form: { minutes: 60, filaments: [], quantity: 1 },
      cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
      quote: {
        unitCost: 0,
        labor: 0,
        failureMargin: 0,
        subtotal: 0,
        markup: 0,
        unitPrice: 12345,
        quantity: 1,
        total: 12345,
      },
    });

    const ask = page.getByRole("dialog", { name: "Send an email to the client?" });

    // From the quote: Create order and save; the order's page asks about the confirmation.
    await page.goto(`/quotes/${q.id}`);
    await page.getByRole("link", { name: "Create order" }).click();
    await expect(page.getByRole("heading", { name: "New order" })).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Order 001" })).toBeVisible();
    await expect(ask).toBeVisible();
    await expect(ask).toContainText(
      "Order 001 was created. Do you want to send the client the order confirmation?",
    );

    // Send email… opens the window for the order's status; nothing goes out until Send there.
    await ask.getByRole("button", { name: "Send email…" }).click();
    const window_ = page.getByRole("dialog", { name: "Send order email: Accepted" });
    await window_.getByRole("button", { name: "Send" }).click();
    await expect(window_).toHaveCount(0);
    expect(sink.messages).toHaveLength(1);
    expect(sink.messages[0]?.to).toContain("ana@client.test");
    await expect(page.getByRole("table", { name: "Email history" }).getByRole("row")).toHaveCount(
      2,
    ); // header and the one send

    // The keys are off the address, so a reload doesn't ask again.
    await page.reload();
    await expect(ask).toHaveCount(0);
    await expect(page.getByLabel("Status")).toHaveValue("Accepted");

    // A status changed on the page asks about it; Not now sends nothing and changes nothing else.
    await pick(page.getByLabel("Status"), "Done");
    await expect(ask).toBeVisible();
    await expect(ask).toContainText(
      "Order 001 is now “Done”. Do you want to send the client an email about it?",
    );
    await ask.getByRole("button", { name: "Not now" }).click();
    await expect(ask).toHaveCount(0);
    await expect(page.getByLabel("Status")).toHaveValue("Done");
    expect(sink.messages).toHaveLength(1);

    // The edit form asks the same when it saves another status.
    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: "Edit order" })).toBeVisible();
    await pick(page.getByLabel("Status"), "In progress");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(ask).toBeVisible();
    await expect(ask).toContainText("Order 001 is now “In progress”.");
    await ask.getByRole("button", { name: "Not now" }).click();
    await expect(ask).toHaveCount(0);
    expect(sink.messages).toHaveLength(1);

    // Saving the form without a status change doesn't ask.
    await page.getByRole("link", { name: "Edit" }).click();
    await page.getByLabel("Notes").fill("checked");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Order 001" })).toBeVisible();
    await expect(ask).toHaveCount(0);

    // An order made without a quote doesn't ask.
    await page.goto("/orders/new");
    await pick(page.getByLabel("Client"), "Ana");
    await pick(page.getByLabel("Projects"), "001-Lamp");
    await page.getByLabel("Price").fill("10");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Order 002" })).toBeVisible();
    await expect(ask).toHaveCount(0);
  } finally {
    await sink.close().catch(() => {});
  }
});
