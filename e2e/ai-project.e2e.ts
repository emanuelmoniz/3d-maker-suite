import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { asAdmin, openSections } from "./helpers.ts";

const KEY = "local-key";
const WRONG = "wrong-key";
const AUTH_MESSAGE = "The model server needs a key or sign-in. Check the connection.";

/**
 * A stub model server (ADR-0031, 6.9.0 Step 4): OpenAI-compatible, streaming `answer` in chunks
 * `delayMs` apart. A request with a key other than `KEY` gets 401, so the "auth_required" message
 * shows.
 */
async function modelServer(answer: string[], delayMs = 0) {
  const server = createServer((req, res) => {
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      res.end();
      return;
    }
    if (req.headers.authorization !== `Bearer ${KEY}`) {
      res.statusCode = 401;
      res.end();
      return;
    }
    res.setHeader("content-type", "text/event-stream");
    let i = 0;
    const send = () => {
      if (i < answer.length) {
        res.write(
          `data: ${JSON.stringify({ choices: [{ delta: { content: answer[i++] } }] })}\n\n`,
        );
        setTimeout(send, delayMs);
        return;
      }
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    };
    send();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Admin, AI on, one connection to the stub (its key, or `apiKey` for a failing run). */
async function setup(page: Page, url: string, apiKey = KEY) {
  await asAdmin(page);
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  const made = await page.request.post("/api/ai/connections", {
    data: {
      name: "Local llama",
      protocol: "openai",
      baseUrl: url,
      model: "llama3",
      readsImages: false,
      apiKey,
    },
  });
  if (!made.ok()) throw new Error(`connection: ${made.status()}`);
}

/** A project through the page's session (the fixture's `api` has no sign-in, and `asAdmin` adds one). */
const seed = async (page: Page) => {
  const made = await page.request.post("/api/projects", { data: { name: "Lamp" } });
  if (!made.ok()) throw new Error(`project: ${made.status()}`);
  return (await made.json()) as { id: string };
};

const openDraft = async (page: Page, task = "Write a README") => {
  await page.getByLabel("AI Info", { exact: true }).click();
  await page.getByRole("button", { name: task }).click();
  return page.getByRole("dialog");
};

const README = "# Lamp\n\nA warm desk lamp for the corner of the desk.";

test("ai project: write a README, replace the text and save it", async ({ page }) => {
  const model = await modelServer([
    "# Lamp\n\n",
    "A warm desk lamp ",
    "for the corner of the desk.",
  ]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const dialog = await openDraft(page);
    await expect(dialog.getByText("Local llama · On your network")).toBeVisible();
    const box = dialog.getByRole("textbox");
    await expect(box).toBeEnabled(); // the run ended
    await expect(box).toHaveValue(README);
    await dialog.getByRole("button", { name: "Replace text" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Editor" })).toHaveValue(README);
    // Saving the project's edit goes to its page.
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForURL(new RegExp(`/projects/${project.id}$`));
    await expect(page.getByText("A warm desk lamp for the corner of the desk.")).toBeVisible();
  } finally {
    await model.close();
  }
});

test("ai project: Stop keeps what came", async ({ page }) => {
  const model = await modelServer(["# Lamp\n\n", "Slow words ", "keep coming."], 3000);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const dialog = await openDraft(page);
    const box = dialog.getByRole("textbox");
    await expect(box).toHaveValue("# Lamp\n\n"); // the first chunk, while it runs
    await dialog.getByRole("button", { name: "Stop" }).click();
    await expect(box).toBeEnabled();
    await expect(box).toHaveValue("# Lamp\n\n"); // what came stays
    await expect(dialog.getByRole("button", { name: "Replace text" })).toBeEnabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await model.close();
  }
});

test("ai project: Cancel changes nothing", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const dialog = await openDraft(page);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Editor" })).toHaveValue("");
  } finally {
    await model.close();
  }
});

test("ai project: an error shows its message", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url, WRONG);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const dialog = await openDraft(page);
    await expect(dialog.getByText(AUTH_MESSAGE)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Try again" })).toBeEnabled();
  } finally {
    await model.close();
  }
});

test("ai project: AI Info and AI Tags look like the other secondary buttons", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/projects/${project.id}/edit`);
      await openSections(page, "Project info");
      await openSections(page, "Details");
      // The look the step compares: height, border, corners and background of a secondary Button.
      const look = async (loc: Locator) =>
        loc.evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            height: s.height,
            borderTopWidth: s.borderTopWidth,
            borderTopColor: s.borderTopColor,
            borderRadius: s.borderTopLeftRadius,
            backgroundColor: s.backgroundColor,
          };
        });
      const info = page.getByLabel("AI Info", { exact: true });
      const tags = page.getByRole("button", { name: "AI Tags" });
      expect(await look(info)).toEqual(
        await look(page.getByRole("button", { name: "Add tag", exact: true })),
      );
      expect(await look(tags)).toEqual(
        await look(page.getByRole("button", { name: "Add tag", exact: true })),
      );
      expect(await info.locator("svg").count()).toBeGreaterThan(0); // the Sparkles icon
      expect(await tags.locator("svg").count()).toBeGreaterThan(0);
      // Neither is stretched past its content: it is narrower than its container.
      const fits = async (loc: Locator) =>
        loc.evaluate((el) => [
          el.getBoundingClientRect().width,
          el.parentElement?.getBoundingClientRect().width ?? 0,
        ]);
      const [infoW, infoParent] = await fits(info);
      const [tagsW, tagsParent] = await fits(tags);
      expect(infoW).toBeLessThan(infoParent);
      expect(tagsW).toBeLessThan(tagsParent);
    }
  } finally {
    await model.close();
  }
});

test("ai project: with AI off there is no AI button", async ({ page }) => {
  await asAdmin(page); // aiEnabled stays off
  const project = await seed(page);
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Project info");
  await expect(page.getByLabel("AI Info", { exact: true })).toHaveCount(0);
});

test("ai project: suggest tags, add an existing and a new one, dismiss one, save", async ({
  page,
}) => {
  const model = await modelServer(["Kitchen\n", "vase\n", "- #Office\n"]);
  try {
    await setup(page, model.url);
    // "Kitchen" exists, so its Add picks it instead of making a twin.
    await page.request.post("/api/tags", { data: { name: "Kitchen", color: "#3b82f6" } });
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Details");
    await page.getByRole("button", { name: "AI Tags" }).click();
    await expect(page.getByRole("button", { name: "Add Kitchen", exact: true })).toBeVisible();
    // Nothing is added by itself: the tag stays unpressed until Add.
    await expect(page.getByRole("button", { name: "Kitchen", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.getByRole("button", { name: "Add Kitchen", exact: true }).click();
    await expect(page.getByRole("button", { name: "Kitchen", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("button", { name: "Add Kitchen", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Add vase", exact: true }).click();
    await expect(page.getByRole("button", { name: "vase", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: "Dismiss Office", exact: true }).click();
    await expect(page.getByRole("button", { name: "Add Office", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForURL(new RegExp(`/projects/${project.id}$`));
    await expect(page.getByText("Kitchen", { exact: true })).toBeVisible();
    await expect(page.getByText("vase", { exact: true })).toBeVisible();
    await expect(page.getByText("Office", { exact: true })).toHaveCount(0);
  } finally {
    await model.close();
  }
});
