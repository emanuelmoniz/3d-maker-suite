import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { asAdmin, openSections, pick, saveChanges } from "./helpers.ts";

const KEY = "local-key";
const WRONG = "wrong-key";
const AUTH_MESSAGE = "The model server needs a key or sign-in. Check the connection.";

/** A body the stub received: what the model gets, to the letter. */
type StubBody = { messages?: { role: string; content: string }[] };

/**
 * A stub model server (ADR-0031, 6.9.0 Step 4): OpenAI-compatible, streaming `answer` in chunks
 * `delayMs` apart, and keeping every body it receives in `bodies` (Step 4e: the tests check what
 * the model gets). A request with a key other than `KEY` gets 401, so the "auth_required" message
 * shows.
 */
async function modelServer(answer: string[], delayMs = 0) {
  const bodies: StubBody[] = [];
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
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      bodies.push(JSON.parse(body) as StubBody);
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
        res.write(
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`,
        );
        res.write("data: [DONE]\n\n");
        res.end();
      };
      send();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    bodies,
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

/** The task's prompt window (Step 4e), before **Send**: nothing has gone to the model. */
const openPrompt = async (page: Page, task = "Write a README") => {
  await page.getByLabel("AI Info", { exact: true }).click();
  await page.getByRole("button", { name: task }).click();
  const prompt = page.getByRole("dialog");
  await expect(prompt.getByRole("textbox", { name: "Prompt" })).toBeVisible();
  return prompt;
};

/** Press **Send** in the prompt window and wait for the draft window to take its place. */
const sendDraft = async (page: Page, prompt: Locator) => {
  await prompt.getByRole("button", { name: "Send" }).click();
  // The prompt window unmounts; its Send button goes with it.
  await expect(prompt.getByRole("button", { name: "Send" })).toHaveCount(0);
  const draft = page.getByRole("dialog");
  await expect(draft).toBeVisible();
  return draft;
};

/** The prompt window with **Send** pressed: the draft window with the answer. */
const openDraft = async (page: Page, task = "Write a README") =>
  sendDraft(page, await openPrompt(page, task));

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
    // Cancel in the prompt window: nothing was sent and nothing was applied.
    const prompt = await openPrompt(page);
    await prompt.getByRole("button", { name: "Cancel" }).click();
    await expect(prompt).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Editor" })).toHaveValue("");
    expect(model.bodies).toHaveLength(0);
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
      // The picker's own button (**Add** with an empty field), the secondary Button of the row.
      const addBtn = page
        .getByRole("group", { name: "Tags" })
        .getByRole("button", { name: "Add", exact: true });
      expect(await look(info)).toEqual(await look(addBtn));
      expect(await look(tags)).toEqual(await look(addBtn));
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
  await asAdmin(page);
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  // One connection, so the buttons show (a page's AI button needs one).
  const made = await page.request.post("/api/ai/connections", {
    data: {
      name: "Local",
      protocol: "openai",
      baseUrl: "http://127.0.0.1:1/v1",
      model: "m1",
      readsImages: false,
    },
  });
  if (!made.ok()) throw new Error(`connection: ${made.status()}`);
  const project = await seed(page);
  await page.goto(`/projects/${project.id}/edit`);
  await openSections(page, "Project info");
  await openSections(page, "Details");
  await expect(page.getByLabel("AI Info", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "AI Tags" })).toHaveCount(1);
  // The switch off in General, saved: no reload in between, and the buttons go with it.
  await page.getByRole("complementary").getByRole("link", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "AI", exact: true }).click({ force: true });
  await saveChanges(page);
  await page.getByRole("complementary").getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Lamp" }).first().click();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await openSections(page, "Project info");
  await openSections(page, "Details");
  await expect(page.getByLabel("AI Info", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "AI Tags" })).toHaveCount(0);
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
    // The prompt window first; **Send** runs the task with what it shows.
    const prompt = page.getByRole("dialog");
    await expect(prompt.getByRole("textbox", { name: "Prompt" })).toBeVisible();
    expect(model.bodies).toHaveLength(0);
    await prompt.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("button", { name: "Add Kitchen", exact: true })).toBeVisible();
    // Nothing is added by itself: no pill on the item until Add.
    await expect(page.getByRole("button", { name: "Remove Kitchen" })).toHaveCount(0);
    await page.getByRole("button", { name: "Add Kitchen", exact: true }).click();
    await expect(page.getByRole("button", { name: "Remove Kitchen" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add Kitchen", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Add vase", exact: true }).click();
    await expect(page.getByRole("button", { name: "Remove vase" })).toBeVisible();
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

// Each task shows its whole prompt before anything goes to the model (Step 4e).
for (const [task, opening, needsText] of [
  ["Write a README", "Write the README", false],
  ["Improve", "Improve this text", true],
  ["Shorten", "Shorten this text", true],
  ["Translate…", "Translate this text into Portuguese", true],
] as const) {
  test(`ai project: ${task} shows its prompt and sends nothing before Send`, async ({ page }) => {
    const model = await modelServer([README]);
    try {
      await setup(page, model.url);
      const project = await seed(page);
      await page.goto(`/projects/${project.id}/edit`);
      await openSections(page, "Project info");
      if (needsText)
        await page
          .getByRole("textbox", { name: "Editor" })
          .fill("A lamp for the corner of the desk.");
      await page.getByLabel("AI Info", { exact: true }).click();
      await page.getByRole("button", { name: task }).click();
      if (task === "Translate…") {
        // Translate asks the language first (AiMenu), then shows the prompt.
        const asking = page.getByRole("dialog");
        await pick(asking.getByRole("combobox"), "Portuguese");
        await asking.getByRole("button", { name: "Translate…" }).click();
      }
      const prompt = page.getByRole("dialog");
      await expect(prompt.getByRole("textbox", { name: "Prompt" })).toHaveValue(
        new RegExp(`^${opening}`),
      );
      expect(model.bodies).toHaveLength(0);
      await prompt.getByRole("button", { name: "Cancel" }).click();
      expect(model.bodies).toHaveLength(0);
    } finally {
      await model.close();
    }
  });
}

test("ai project: an edited prompt and an edited rule arrive to the letter", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const prompt = await openPrompt(page);
    await prompt.getByRole("textbox", { name: "Prompt" }).fill("My edited prompt.\nTwo lines.");
    await prompt.getByRole("button", { name: "Rules for the AI" }).click();
    await prompt
      .getByRole("textbox", { name: "Rules for the AI" })
      .fill("Edited rules for the test.");
    await prompt.getByRole("button", { name: "Send" }).click();
    await expect.poll(() => model.bodies.length).toBe(1);
    expect(model.bodies[0].messages).toContainEqual({
      role: "user",
      content: "My edited prompt.\nTwo lines.",
    });
    expect(model.bodies[0].messages).toContainEqual({
      role: "system",
      content: "Edited rules for the test.",
    });
  } finally {
    await model.close();
  }
});

test("ai project: Reset brings the first text back", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const prompt = await openPrompt(page);
    const box = prompt.getByRole("textbox", { name: "Prompt" });
    const first = await box.inputValue();
    await box.fill("changed prompt");
    await prompt.getByRole("button", { name: "Rules for the AI" }).click();
    const rules = prompt.getByRole("textbox", { name: "Rules for the AI" });
    const firstRules = await rules.inputValue();
    await rules.fill("changed rules");
    const reset = prompt.getByRole("button", { name: "Reset" });
    await expect(reset).toBeVisible();
    await reset.click();
    await expect(box).toHaveValue(first);
    await expect(rules).toHaveValue(firstRules);
    await expect(reset).toHaveCount(0);
    expect(model.bodies).toHaveLength(0);
  } finally {
    await model.close();
  }
});

test("ai project: Edit prompt after an answer keeps the edit", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const prompt = await openPrompt(page);
    await prompt.getByRole("textbox", { name: "Prompt" }).fill("Edited prompt for the README.");
    const draft = await sendDraft(page, prompt);
    await expect(draft.getByRole("textbox")).toHaveValue(README);
    await draft.getByRole("button", { name: "Edit prompt" }).click();
    // Back in the prompt window, with the sent (edited) prompt kept.
    await expect(prompt.getByRole("textbox", { name: "Prompt" })).toHaveValue(
      "Edited prompt for the README.",
    );
    await prompt.getByRole("button", { name: "Send" }).click();
    await expect.poll(() => model.bodies.length).toBe(2);
    expect(model.bodies[1].messages).toContainEqual({
      role: "user",
      content: "Edited prompt for the README.",
    });
  } finally {
    await model.close();
  }
});

test("ai project: at 390 px neither window scrolls sideways", async ({ page }) => {
  const model = await modelServer([README]);
  try {
    await setup(page, model.url);
    await page.setViewportSize({ width: 390, height: 844 });
    const project = await seed(page);
    await page.goto(`/projects/${project.id}/edit`);
    await openSections(page, "Project info");
    const prompt = await openPrompt(page);
    expect(await prompt.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const draft = await sendDraft(page, prompt);
    expect(await draft.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  } finally {
    await model.close();
  }
});
