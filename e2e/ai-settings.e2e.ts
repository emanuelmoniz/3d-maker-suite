import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { asAdmin, pick, saveChanges } from "./helpers.ts";

const PASSWORD = "correct horse";
const KEY = "local-key";
const WRONG = "wrong-key";
const AUTH_ERROR = "Sign-in required. Check the credentials.";

type Connection = { id: string; name: string; isDefault: boolean; hasKey: boolean };

/**
 * A stub model server (ADR-0031, Step 2): OpenAI-compatible models and one streamed answer. A
 * request with a key other than `KEY` gets 401, so the test's "auth_required" message shows.
 */
async function modelServer() {
  const server = createServer((req, res) => {
    const url = req.url ?? "";
    if (url === "/v1/models") {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: [{ id: "llama3" }, { id: "qwen2.5" }] }));
    } else if (url === "/v1/chat/completions") {
      if (req.headers.authorization !== `Bearer ${KEY}`) {
        res.statusCode = 401;
        res.end();
        return;
      }
      res.setHeader("content-type", "text/event-stream");
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "OK" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** The connections through the page's session (the fixture's `api` has no sign-in). */
const connections = async (page: Page) =>
  (await page.request.get("/api/ai/connections")).json() as Promise<Connection[]>;

const row = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });

/** The text of `el` sits on one line: every client rect shares the same top. */
const lineCount = (el: Locator) =>
  el.evaluate((node) => {
    const r = document.createRange();
    r.selectNodeContents(node);
    return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size;
  });

/** The dialog doesn't scroll sideways. */
const noSidewaysScroll = (el: Locator) =>
  el.evaluate((node) => node.scrollWidth <= node.clientWidth);

test("ai settings: add a local connection, load its models, test it, and save it", async ({
  page,
}) => {
  const model = await modelServer();
  try {
    await asAdmin(page);
    await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
    await page.goto("/settings/ai");
    await page.getByRole("button", { name: "Add connection" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name", { exact: true }).fill("Local llama");
    // The empty Address takes the picked type's default, and the other type's value is replaced.
    await pick(dialog.getByLabel("Type", { exact: true }), "Claude");
    await expect(dialog.getByLabel("Address", { exact: true })).toHaveValue(
      "https://api.anthropic.com",
    );
    await pick(dialog.getByLabel("Type", { exact: true }), "OpenAI-compatible");
    await expect(dialog.getByLabel("Address", { exact: true })).toHaveValue(
      "http://localhost:11434/v1",
    );
    await dialog.getByLabel("Address", { exact: true }).fill(model.url);
    await dialog.getByRole("button", { name: "Load models" }).click();
    await pick(dialog.getByLabel("Model", { exact: true }), "llama3");
    // A wrong key answers the auth error; the right one answers "works".
    await dialog.getByLabel("Key", { exact: true }).fill(WRONG);
    await dialog.getByRole("button", { name: "Test connection" }).click();
    await expect(dialog.getByText(AUTH_ERROR)).toBeVisible();
    await dialog.getByLabel("Key", { exact: true }).fill(KEY);
    await dialog.getByRole("button", { name: "Test connection" }).click();
    await expect(dialog.getByText("The connection works.")).toBeVisible();
    await dialog.getByRole("button", { name: "Save", exact: true }).click();

    const line = row(page, "Local llama");
    await expect(line).toHaveCount(1);
    await expect(line).toContainText("OpenAI-compatible");
    await expect(line).toContainText("On your network");
    await expect(line).toContainText("Default");
    const list = await connections(page);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Local llama", isDefault: true, hasKey: true });
  } finally {
    await model.close();
  }
});

test("ai settings: the saved key stays, Make default moves the star, and Delete removes the row", async ({
  page,
}) => {
  const model = await modelServer();
  try {
    await asAdmin(page);
    await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
    const seeded = await page.request.post("/api/ai/connections", {
      data: {
        name: "Kept key",
        protocol: "openai",
        baseUrl: model.url,
        model: "llama3",
        readsImages: false,
        apiKey: KEY,
      },
    });
    const made = (await seeded.json()) as Connection;
    await page.goto("/settings/ai");
    const line = row(page, "Kept key");
    await line.getByRole("button", { name: "Edit Kept key" }).click();
    const dialog = page.getByRole("dialog");
    // The key field is empty with a note, and the test still answers with the stored key.
    await expect(dialog.getByLabel("Key", { exact: true })).toHaveValue("");
    await expect(dialog.getByText("A key is saved. Leave empty to keep it.")).toBeVisible();
    await dialog.getByRole("button", { name: "Test connection" }).click();
    await expect(dialog.getByText("The connection works.")).toBeVisible();
    await dialog.getByLabel("Name", { exact: true }).fill("Kept key 2");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();

    const list = await connections(page);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: made.id, name: "Kept key 2", hasKey: true });

    // Make default on a second connection moves the default: its own button goes, and the first
    // row (no longer the default) gets one.
    const second = await page.request.post("/api/ai/connections", {
      data: {
        name: "Second",
        protocol: "openai",
        baseUrl: model.url,
        model: "llama3",
        readsImages: false,
      },
    });
    const secondMade = (await second.json()) as Connection;
    // The API seed doesn't refresh the page's cache; reload so both rows are in the list.
    await page.reload();
    await row(page, "Second").getByRole("button", { name: "Make Second the default" }).click();
    await expect
      .poll(async () => (await connections(page)).find((c) => c.id === secondMade.id)?.isDefault)
      .toBe(true);
    await expect(
      row(page, "Second").getByRole("button", { name: "Make Second the default" }),
    ).toHaveCount(0);
    await expect(
      row(page, "Kept key 2").getByRole("button", { name: "Make Kept key 2 the default" }),
    ).toHaveCount(1);

    await row(page, "Kept key 2").getByRole("button", { name: "Delete Kept key 2" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm).toContainText("Delete Kept key 2?");
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(row(page, "Kept key 2")).toHaveCount(0);
    const left = await connections(page);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ name: "Second" });
  } finally {
    await model.close();
  }
});

for (const width of [1280, 390]) {
  test(`ai settings: the connection dialog's buttons stay on one line at ${width} px`, async ({
    page,
  }) => {
    const model = await modelServer();
    try {
      await asAdmin(page);
      await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
      await page.request.post("/api/ai/connections", {
        data: {
          name: "One line",
          protocol: "openai",
          baseUrl: model.url,
          model: "llama3",
          readsImages: false,
          apiKey: KEY,
        },
      });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/settings/ai");
      await row(page, "One line").getByRole("button", { name: "Edit One line" }).click();
      const dialog = page.getByRole("dialog");
      // The button keeps its text on one line; the field beside it gives up the space.
      expect(await lineCount(dialog.getByRole("button", { name: "Load models" }))).toBe(1);
      expect(await lineCount(dialog.getByRole("button", { name: "Remove key" }))).toBe(1);
      // The dialog doesn't scroll sideways.
      await expect(noSidewaysScroll(dialog)).resolves.toBe(true);
    } finally {
      await model.close();
    }
  });
}

test("ai settings: the tab is gone without the right", async ({ page }) => {
  await asAdmin(page);
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  const post = async (path: string, body: unknown) => {
    const r = await page.request.post(`/api${path}`, { data: body });
    if (!r.ok()) throw new Error(`POST ${path}: ${r.status()} ${await r.text()}`);
    return r.json() as Promise<{ id: string }>;
  };
  const role = await post("/roles", { name: "Nobody" });
  await post("/users", {
    displayName: "Nina None",
    email: "nina@example.com",
    password: PASSWORD,
    roleId: role.id,
  });
  await page.context().clearCookies();
  await post("/auth/login", { email: "nina@example.com", password: PASSWORD });
  await page.goto("/settings");
  const tabs = page.getByRole("navigation", { name: "Settings sections" });
  await expect(tabs.getByRole("link", { name: "AI", exact: true })).toHaveCount(0);
  // The switch is in General, and only for who has the right.
  await expect(page.getByRole("switch", { name: "AI", exact: true })).toHaveCount(0);
  await page.goto("/settings/ai");
  await expect(page.getByRole("heading", { name: "You can't open this" })).toBeVisible();
});

test("ai settings: the switch in General hides the tab; off keeps the connections", async ({
  page,
}) => {
  await asAdmin(page);
  await page.request.post("/api/ai/connections", {
    data: {
      name: "Kept",
      protocol: "openai",
      baseUrl: "http://127.0.0.1:1/v1",
      model: "m1",
      readsImages: false,
    },
  });
  // Off (the default): no tab, and the address lands on General.
  await page.goto("/settings");
  const tabs = page.getByRole("navigation", { name: "Settings sections" });
  await expect(tabs.getByRole("link", { name: "AI", exact: true })).toHaveCount(0);
  await page.goto("/settings/ai");
  await expect(page).toHaveURL(/\/settings\/?$/);
  // The switch sits between Hub and Accounting.
  const y = async (name: string) => {
    const box = await page.getByRole("switch", { name, exact: true }).boundingBox();
    expect(box).not.toBeNull();
    return box?.y ?? 0;
  };
  expect(await y("Hub")).toBeLessThan(await y("AI"));
  expect(await y("AI")).toBeLessThan(await y("Accounting"));
  // On and Save shows the tab, without a reload.
  await page.evaluate(() => {
    (window as unknown as { mark?: boolean }).mark = true;
  });
  await page.getByRole("switch", { name: "AI", exact: true }).click({ force: true });
  await saveChanges(page);
  expect(await page.evaluate(() => (window as unknown as { mark?: boolean }).mark)).toBe(true);
  await expect(tabs.getByRole("link", { name: "AI", exact: true })).toHaveCount(1);
  await page.goto("/settings/ai");
  await expect(row(page, "Kept")).toHaveCount(1);
  // Off and Save takes the tab away; the connection stays.
  await page.goto("/settings");
  await page.getByRole("switch", { name: "AI", exact: true }).click({ force: true });
  await saveChanges(page);
  await expect(tabs.getByRole("link", { name: "AI", exact: true })).toHaveCount(0);
  expect(await connections(page)).toHaveLength(1);
});
